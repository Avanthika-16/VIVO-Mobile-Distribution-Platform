import os
import csv
import io
from contextlib import asynccontextmanager
from typing import Optional, List
from datetime import datetime, date, timedelta
from uuid import uuid4
from decimal import Decimal, ROUND_HALF_UP

from dotenv import load_dotenv
from fastapi import FastAPI, Depends, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session
from sqlalchemy import or_, func
from jose import jwt, JWTError

from app.database import Base, engine, get_db
from app.models import (
    User,
    Product,
    StockMovement,
    Dealer,
    WholesaleOrder,
    WholesaleOrderItem,
    BulkPurchase,
    BulkPurchaseItem,
    WholesaleInvoice,
    DealerPayment,
    DealerCreditTransaction,
    RetailSale,
    RetailSaleItem,
    Customer,
    CustomerCreditTransaction
)
from app.auth import (
    verify_password,
    hash_password,
    create_access_token,
    SECRET_KEY,
    ALGORITHM
)

load_dotenv()

security = HTTPBearer()


# =========================================================
# DATABASE STARTUP
# =========================================================

@asynccontextmanager
async def lifespan(app: FastAPI):

    Base.metadata.create_all(bind=engine)

    db = next(get_db())

    try:
        accounts = [
            {
                "username": "wholesale_admin",
                "email": "wholesale@vivo.com",
                "password": os.getenv("WHOLESALE_PASSWORD"),
                "role": "wholesale"
            },
            {
                "username": "retail_admin",
                "email": "retail@vivo.com",
                "password": os.getenv("RETAIL_PASSWORD"),
                "role": "retail"
            }
        ]

        for account in accounts:

            existing_user = db.query(User).filter(
                User.email == account["email"]
            ).first()

            if not existing_user and account["password"]:

                db.add(User(
                    username=account["username"],
                    email=account["email"],
                    hashed_password=hash_password(account["password"]),
                    role=account["role"],
                    is_active=True
                ))

        db.commit()

    finally:
        db.close()

    yield


app = FastAPI(
    title="Vivo Mobile Distribution Platform",
    description="Wholesale and retail distribution management system",
    version="3.0",
    lifespan=lifespan
)


# =========================================================
# CORS
# =========================================================

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"]
)


# =========================================================
# COMMON HELPERS
# =========================================================

def make_number(prefix):
    return f"{prefix}-{datetime.now().strftime('%Y%m%d')}-{uuid4().hex[:6].upper()}"


def money(value):
    return round(float(value or 0), 2)


def date_filter(query, column, start_date=None, end_date=None):

    if start_date:
        query = query.filter(column >= datetime.combine(
            start_date, datetime.min.time()
        ))

    if end_date:
        query = query.filter(column <= datetime.combine(
            end_date, datetime.max.time()
        ))

    return query


def product_response(product):

    return {
        "id": product.id,
        "product_code": product.product_code,
        "product_name": product.product_name,
        "category": product.category,
        "description": product.description,
        "wholesale_price": money(product.wholesale_price),
        "retail_price": money(product.retail_price),
        "stock_quantity": product.stock_quantity,
        "reorder_level": product.reorder_level,
        "is_active": product.is_active,
        "created_at": product.created_at,
        "updated_at": product.updated_at
    }


def movement_response(movement):

    return {
        "id": movement.id,
        "product_id": movement.product_id,
        "movement_type": movement.movement_type,
        "quantity": movement.quantity,
        "previous_stock": movement.previous_stock,
        "new_stock": movement.new_stock,
        "reference": movement.reference,
        "notes": movement.notes,
        "performed_by": movement.performed_by,
        "created_at": movement.created_at
    }


def dealer_response(dealer):

    return {
        "id": dealer.id,
        "dealer_code": dealer.dealer_code,
        "dealer_name": dealer.dealer_name,
        "contact_person": dealer.contact_person,
        "email": dealer.email,
        "phone": dealer.phone,
        "address": dealer.address,
        "city": dealer.city,
        "state": dealer.state,
        "pincode": dealer.pincode,
        "gst_number": dealer.gst_number,
        "credit_limit": money(dealer.credit_limit),
        "outstanding_balance": money(dealer.outstanding_balance),
        "available_credit": money(
            max(
                0,
                float(dealer.credit_limit or 0)
                - float(dealer.outstanding_balance or 0)
            )
        ),
        "is_active": dealer.is_active,
        "created_at": dealer.created_at
    }


def wholesale_order_response(order, db):

    dealer = db.query(Dealer).filter(
        Dealer.id == order.dealer_id
    ).first()

    items = db.query(WholesaleOrderItem).filter(
        WholesaleOrderItem.order_id == order.id
    ).all()

    return {
        "id": order.id,
        "order_number": order.order_number,
        "dealer_id": order.dealer_id,
        "dealer_name": dealer.dealer_name if dealer else "Unknown Dealer",
        "dealer_code": dealer.dealer_code if dealer else "",
        "order_status": order.order_status,
        "subtotal": money(order.subtotal),
        "discount": money(order.discount),
        "tax_amount": money(order.tax_amount),
        "grand_total": money(order.grand_total),
        "notes": order.notes,
        "created_by": order.created_by,
        "created_at": order.created_at,
        "updated_at": order.updated_at,
        "items": [
            {
                "id": item.id,
                "product_id": item.product_id,
                "product_code": item.product_code,
                "product_name": item.product_name,
                "quantity": item.quantity,
                "unit_price": money(item.unit_price),
                "line_total": money(item.line_total)
            }
            for item in items
        ]
    }


def purchase_response(purchase, db):

    items = db.query(BulkPurchaseItem).filter(
        BulkPurchaseItem.purchase_id == purchase.id
    ).all()

    return {
        "id": purchase.id,
        "purchase_number": purchase.purchase_number,
        "supplier_name": purchase.supplier_name,
        "supplier_contact": purchase.supplier_contact,
        "supplier_invoice": purchase.supplier_invoice,
        "purchase_date": purchase.purchase_date,
        "subtotal": money(purchase.subtotal),
        "tax_amount": money(purchase.tax_amount),
        "grand_total": money(purchase.grand_total),
        "payment_status": purchase.payment_status,
        "notes": purchase.notes,
        "created_at": purchase.created_at,
        "items": [
            {
                "id": item.id,
                "product_id": item.product_id,
                "product_code": item.product_code,
                "product_name": item.product_name,
                "quantity": item.quantity,
                "unit_cost": money(item.unit_cost),
                "line_total": money(item.line_total)
            }
            for item in items
        ]
    }


def invoice_response(invoice, db):

    dealer = db.query(Dealer).filter(
        Dealer.id == invoice.dealer_id
    ).first()

    order = db.query(WholesaleOrder).filter(
        WholesaleOrder.id == invoice.order_id
    ).first()

    return {
        "id": invoice.id,
        "invoice_number": invoice.invoice_number,
        "order_id": invoice.order_id,
        "order_number": order.order_number if order else None,
        "dealer_id": invoice.dealer_id,
        "dealer_name": dealer.dealer_name if dealer else None,
        "dealer_code": dealer.dealer_code if dealer else None,
        "invoice_date": invoice.invoice_date,
        "due_date": invoice.due_date,
        "subtotal": money(invoice.subtotal),
        "discount": money(invoice.discount),
        "tax_amount": money(invoice.tax_amount),
        "grand_total": money(invoice.grand_total),
        "amount_paid": money(invoice.amount_paid),
        "balance_due": money(invoice.balance_due),
        "invoice_status": invoice.invoice_status,
        "notes": invoice.notes,
        "created_at": invoice.created_at
    }


def payment_response(payment, db):

    dealer = db.query(Dealer).filter(
        Dealer.id == payment.dealer_id
    ).first()

    invoice = None

    if payment.invoice_id:
        invoice = db.query(WholesaleInvoice).filter(
            WholesaleInvoice.id == payment.invoice_id
        ).first()

    return {
        "id": payment.id,
        "payment_reference": payment.payment_reference,
        "dealer_id": payment.dealer_id,
        "dealer_name": dealer.dealer_name if dealer else None,
        "invoice_id": payment.invoice_id,
        "invoice_number": invoice.invoice_number if invoice else None,
        "amount": money(payment.amount),
        "payment_method": payment.payment_method,
        "payment_date": payment.payment_date,
        "transaction_reference": payment.transaction_reference,
        "notes": payment.notes,
        "recorded_by": payment.recorded_by
    }


# =========================================================
# AUTHENTICATION
# =========================================================

class LoginRequest(BaseModel):
    email: str
    password: str


def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: Session = Depends(get_db)
):

    try:

        payload = jwt.decode(
            credentials.credentials,
            SECRET_KEY,
            algorithms=[ALGORITHM]
        )

        user_id = int(payload.get("sub"))

    except (JWTError, TypeError, ValueError):

        raise HTTPException(
            status_code=401,
            detail="Invalid or expired token"
        )

    user = db.query(User).filter(
        User.id == user_id,
        User.is_active == True
    ).first()

    if not user:

        raise HTTPException(
            status_code=401,
            detail="User not found or inactive"
        )

    return user


def require_wholesale_user(
    current_user: User = Depends(get_current_user)
):

    if current_user.role != "wholesale":

        raise HTTPException(
            status_code=403,
            detail="Only wholesale users can perform this action"
        )

    return current_user


@app.get("/")
def home():

    return {
        "message": "Vivo Mobile Distribution Platform API is running",
        "status": "success"
    }


@app.post("/api/auth/login")
def login(
    request: LoginRequest,
    db: Session = Depends(get_db)
):

    user = db.query(User).filter(
        User.email == request.email
    ).first()

    if not user or not verify_password(
        request.password,
        user.hashed_password
    ):

        raise HTTPException(
            status_code=401,
            detail="Invalid email or password"
        )

    if not user.is_active:

        raise HTTPException(
            status_code=403,
            detail="Account is inactive"
        )

    token = create_access_token({
        "sub": str(user.id),
        "role": user.role
    })

    return {
        "access_token": token,
        "token_type": "bearer",
        "user": {
            "id": user.id,
            "username": user.username,
            "email": user.email,
            "role": user.role
        }
    }


# =========================================================
# PRODUCT MANAGEMENT
# =========================================================

class ProductCreate(BaseModel):
    product_code: str
    product_name: str
    category: str
    description: Optional[str] = None
    wholesale_price: float = Field(gt=0)
    retail_price: float = Field(gt=0)
    stock_quantity: int = Field(default=0, ge=0)
    reorder_level: int = Field(default=10, ge=0)


class ProductUpdate(BaseModel):
    product_name: Optional[str] = None
    category: Optional[str] = None
    description: Optional[str] = None
    wholesale_price: Optional[float] = Field(default=None, gt=0)
    retail_price: Optional[float] = Field(default=None, gt=0)
    reorder_level: Optional[int] = Field(default=None, ge=0)


@app.get("/api/products")
def get_products(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    products = db.query(Product).filter(
        Product.is_active == True
    ).order_by(Product.id.desc()).all()

    return [product_response(p) for p in products]


@app.post("/api/products")
def create_product(
    request: ProductCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_wholesale_user)
):

    existing = db.query(Product).filter(
        Product.product_code == request.product_code
    ).first()

    if existing:
        raise HTTPException(400, "Product code already exists")

    product = Product(**request.model_dump())

    db.add(product)
    db.commit()
    db.refresh(product)

    return {
        "message": "Product added successfully",
        "product": product_response(product)
    }


@app.get("/api/products/search")
def search_products(
    keyword: str = Query(..., min_length=1),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    products = db.query(Product).filter(
        Product.is_active == True,
        or_(
            Product.product_name.ilike(f"%{keyword}%"),
            Product.product_code.ilike(f"%{keyword}%"),
            Product.category.ilike(f"%{keyword}%")
        )
    ).all()

    return [product_response(p) for p in products]


@app.get("/api/products/category/{category}")
def get_products_by_category(
    category: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    products = db.query(Product).filter(
        Product.category.ilike(category),
        Product.is_active == True
    ).all()

    return [product_response(p) for p in products]


@app.get("/api/products/low-stock")
def get_low_stock_products(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    products = db.query(Product).filter(
        Product.is_active == True,
        Product.stock_quantity <= Product.reorder_level
    ).all()

    return [product_response(p) for p in products]


@app.get("/api/products/{product_id}")
def get_product(
    product_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    product = db.query(Product).filter(
        Product.id == product_id,
        Product.is_active == True
    ).first()

    if not product:
        raise HTTPException(404, "Product not found")

    return product_response(product)


@app.put("/api/products/{product_id}")
def update_product(
    product_id: int,
    request: ProductUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_wholesale_user)
):

    product = db.query(Product).filter(
        Product.id == product_id,
        Product.is_active == True
    ).first()

    if not product:
        raise HTTPException(404, "Product not found")

    for key, value in request.model_dump(exclude_unset=True).items():
        setattr(product, key, value)

    db.commit()
    db.refresh(product)

    return {
        "message": "Product updated successfully",
        "product": product_response(product)
    }


@app.delete("/api/products/{product_id}")
def delete_product(
    product_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_wholesale_user)
):

    product = db.query(Product).filter(
        Product.id == product_id,
        Product.is_active == True
    ).first()

    if not product:
        raise HTTPException(404, "Product not found")

    product.is_active = False
    db.commit()

    return {"message": "Product deactivated successfully"}


# =========================================================
# INVENTORY MANAGEMENT
# =========================================================

class StockMovementRequest(BaseModel):
    quantity: int = Field(gt=0)
    reference: Optional[str] = None
    notes: Optional[str] = None


class StockAdjustmentRequest(BaseModel):
    new_stock: int = Field(ge=0)
    reference: Optional[str] = None
    notes: Optional[str] = None


@app.get("/api/inventory/summary")
def inventory_summary(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    products = db.query(Product).filter(
        Product.is_active == True
    ).all()

    return {
        "total_products": len(products),
        "total_stock_units": sum(p.stock_quantity for p in products),
        "low_stock_products": sum(
            1 for p in products
            if p.stock_quantity <= p.reorder_level
        ),
        "out_of_stock_products": sum(
            1 for p in products
            if p.stock_quantity == 0
        )
    }


def change_stock(
    product_id,
    quantity,
    movement_type,
    reference,
    notes,
    current_user,
    db
):

    product = db.query(Product).filter(
        Product.id == product_id,
        Product.is_active == True
    ).with_for_update().first()

    if not product:
        raise HTTPException(404, "Product not found")

    previous = product.stock_quantity

    if movement_type == "STOCK_IN":
        new_stock = previous + quantity

    else:
        if quantity > previous:
            raise HTTPException(400, "Insufficient stock available")

        new_stock = previous - quantity

    product.stock_quantity = new_stock

    movement = StockMovement(
        product_id=product.id,
        movement_type=movement_type,
        quantity=quantity,
        previous_stock=previous,
        new_stock=new_stock,
        reference=reference,
        notes=notes,
        performed_by=current_user.id
    )

    db.add(movement)

    return {
        "product_id": product.id,
        "previous_stock": previous,
        "new_stock": new_stock,
        "movement": movement
    }


@app.post("/api/inventory/stock-in/{product_id}")
def stock_in(
    product_id: int,
    request: StockMovementRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_wholesale_user)
):

    try:

        result = change_stock(
            product_id,
            request.quantity,
            "STOCK_IN",
            request.reference,
            request.notes,
            current_user,
            db
        )

        db.commit()
        db.refresh(result["movement"])

        return {
            "message": "Stock added successfully",
            "product_id": result["product_id"],
            "previous_stock": result["previous_stock"],
            "added_quantity": request.quantity,
            "new_stock": result["new_stock"],
            "movement": movement_response(result["movement"])
        }

    except Exception:
        db.rollback()
        raise


@app.post("/api/inventory/stock-out/{product_id}")
def stock_out(
    product_id: int,
    request: StockMovementRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_wholesale_user)
):

    try:

        result = change_stock(
            product_id,
            request.quantity,
            "STOCK_OUT",
            request.reference,
            request.notes,
            current_user,
            db
        )

        db.commit()
        db.refresh(result["movement"])

        return {
            "message": "Stock removed successfully",
            "product_id": result["product_id"],
            "previous_stock": result["previous_stock"],
            "removed_quantity": request.quantity,
            "new_stock": result["new_stock"],
            "movement": movement_response(result["movement"])
        }

    except Exception:
        db.rollback()
        raise


@app.post("/api/inventory/adjustment/{product_id}")
def adjust_stock(
    product_id: int,
    request: StockAdjustmentRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_wholesale_user)
):

    try:

        product = db.query(Product).filter(
            Product.id == product_id,
            Product.is_active == True
        ).with_for_update().first()

        if not product:
            raise HTTPException(404, "Product not found")

        previous = product.stock_quantity
        difference = request.new_stock - previous

        if difference == 0:
            raise HTTPException(400, "New stock is the same as current stock")

        product.stock_quantity = request.new_stock

        movement = StockMovement(
            product_id=product.id,
            movement_type="ADJUSTMENT",
            quantity=difference,
            previous_stock=previous,
            new_stock=request.new_stock,
            reference=request.reference,
            notes=request.notes,
            performed_by=current_user.id
        )

        db.add(movement)
        db.commit()
        db.refresh(movement)

        return {
            "message": "Stock adjusted successfully",
            "product_id": product.id,
            "previous_stock": previous,
            "adjustment": difference,
            "new_stock": request.new_stock,
            "movement": movement_response(movement)
        }

    except Exception:
        db.rollback()
        raise


@app.get("/api/inventory/movements")
def get_stock_movements(
    product_id: Optional[int] = None,
    movement_type: Optional[str] = None,
    limit: int = Query(default=100, ge=1, le=500),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    query = db.query(StockMovement)

    if product_id is not None:
        query = query.filter(StockMovement.product_id == product_id)

    if movement_type:
        query = query.filter(
            StockMovement.movement_type == movement_type.upper()
        )

    movements = query.order_by(
        StockMovement.created_at.desc()
    ).limit(limit).all()

    return [movement_response(m) for m in movements]


@app.get("/api/inventory/movements/{product_id}")
def get_product_stock_history(
    product_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    product = db.query(Product).filter(
        Product.id == product_id
    ).first()

    if not product:
        raise HTTPException(404, "Product not found")

    movements = db.query(StockMovement).filter(
        StockMovement.product_id == product_id
    ).order_by(StockMovement.created_at.desc()).all()

    return {
        "product_id": product.id,
        "product_name": product.product_name,
        "current_stock": product.stock_quantity,
        "movements": [movement_response(m) for m in movements]
    }


# =========================================================
# DEALER MANAGEMENT
# =========================================================

class DealerCreate(BaseModel):
    dealer_code: str
    dealer_name: str
    contact_person: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    address: Optional[str] = None
    city: Optional[str] = None
    state: Optional[str] = None
    pincode: Optional[str] = None
    gst_number: Optional[str] = None
    credit_limit: float = Field(default=0, ge=0)


class DealerUpdate(BaseModel):
    dealer_name: Optional[str] = None
    contact_person: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    address: Optional[str] = None
    city: Optional[str] = None
    state: Optional[str] = None
    pincode: Optional[str] = None
    gst_number: Optional[str] = None
    credit_limit: Optional[float] = Field(default=None, ge=0)


@app.get("/api/dealers")
def list_dealers(
    search: Optional[str] = None,
    include_inactive: bool = False,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_wholesale_user)
):

    query = db.query(Dealer)

    if not include_inactive:
        query = query.filter(Dealer.is_active == True)

    if search:
        query = query.filter(
            or_(
                Dealer.dealer_name.ilike(f"%{search}%"),
                Dealer.dealer_code.ilike(f"%{search}%"),
                Dealer.phone.ilike(f"%{search}%"),
                Dealer.city.ilike(f"%{search}%")
            )
        )

    dealers = query.order_by(Dealer.dealer_name.asc()).all()

    return [dealer_response(d) for d in dealers]


@app.post("/api/dealers")
def create_dealer(
    request: DealerCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_wholesale_user)
):

    existing = db.query(Dealer).filter(
        Dealer.dealer_code == request.dealer_code
    ).first()

    if existing:
        raise HTTPException(400, "Dealer code already exists")

    dealer = Dealer(**request.model_dump())

    db.add(dealer)
    db.commit()
    db.refresh(dealer)

    return dealer_response(dealer)


@app.get("/api/dealers/{dealer_id}")
def get_dealer(
    dealer_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_wholesale_user)
):

    dealer = db.query(Dealer).filter(
        Dealer.id == dealer_id
    ).first()

    if not dealer:
        raise HTTPException(404, "Dealer not found")

    return dealer_response(dealer)


@app.put("/api/dealers/{dealer_id}")
def update_dealer(
    dealer_id: int,
    request: DealerUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_wholesale_user)
):

    dealer = db.query(Dealer).filter(
        Dealer.id == dealer_id
    ).first()

    if not dealer:
        raise HTTPException(404, "Dealer not found")

    for key, value in request.model_dump(exclude_unset=True).items():
        setattr(dealer, key, value)

    db.commit()
    db.refresh(dealer)

    return {
        "message": "Dealer updated successfully",
        "dealer": dealer_response(dealer)
    }


@app.patch("/api/dealers/{dealer_id}/status")
def update_dealer_status(
    dealer_id: int,
    is_active: bool,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_wholesale_user)
):

    dealer = db.query(Dealer).filter(
        Dealer.id == dealer_id
    ).first()

    if not dealer:
        raise HTTPException(404, "Dealer not found")

    dealer.is_active = is_active
    db.commit()

    return {
        "message": "Dealer status updated",
        "dealer": dealer_response(dealer)
    }


@app.get("/api/dealers/{dealer_id}/history")
def dealer_history(
    dealer_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_wholesale_user)
):

    dealer = db.query(Dealer).filter(
        Dealer.id == dealer_id
    ).first()

    if not dealer:
        raise HTTPException(404, "Dealer not found")

    orders = db.query(WholesaleOrder).filter(
        WholesaleOrder.dealer_id == dealer_id
    ).order_by(WholesaleOrder.created_at.desc()).all()

    invoices = db.query(WholesaleInvoice).filter(
        WholesaleInvoice.dealer_id == dealer_id
    ).order_by(WholesaleInvoice.invoice_date.desc()).all()

    payments = db.query(DealerPayment).filter(
        DealerPayment.dealer_id == dealer_id
    ).order_by(DealerPayment.payment_date.desc()).all()

    return {
        "dealer": dealer_response(dealer),
        "orders": [wholesale_order_response(o, db) for o in orders],
        "invoices": [invoice_response(i, db) for i in invoices],
        "payments": [payment_response(p, db) for p in payments]
    }


# =========================================================
# WHOLESALE ORDERS / SALES
# =========================================================

class WholesaleOrderItemCreate(BaseModel):
    product_id: int
    quantity: int = Field(gt=0)


class WholesaleOrderCreate(BaseModel):
    dealer_id: int
    items: List[WholesaleOrderItemCreate] = Field(min_length=1)
    discount: float = Field(default=0, ge=0)
    tax_amount: float = Field(default=0, ge=0)
    notes: Optional[str] = None


@app.post("/api/wholesale/orders")
def create_wholesale_order(
    request: WholesaleOrderCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_wholesale_user)
):

    try:

        dealer = db.query(Dealer).filter(
            Dealer.id == request.dealer_id,
            Dealer.is_active == True
        ).first()

        if not dealer:
            raise HTTPException(404, "Active dealer not found")

        product_ids = [line.product_id for line in request.items]

        if len(product_ids) != len(set(product_ids)):
            raise HTTPException(
                400,
                "A product can appear only once in an order"
            )

        order_items = []
        subtotal = 0

        for line in request.items:

            product = db.query(Product).filter(
                Product.id == line.product_id,
                Product.is_active == True
            ).first()

            if not product:
                raise HTTPException(
                    404,
                    f"Active product {line.product_id} not found"
                )

            unit_price = money(product.wholesale_price)
            line_total = round(unit_price * line.quantity, 2)

            subtotal += line_total

            order_items.append({
                "product": product,
                "quantity": line.quantity,
                "unit_price": unit_price,
                "line_total": line_total
            })

        subtotal = round(subtotal, 2)
        discount = round(request.discount, 2)
        tax_amount = round(request.tax_amount, 2)

        if discount > subtotal:
            raise HTTPException(400, "Discount cannot exceed subtotal")

        grand_total = round(subtotal - discount + tax_amount, 2)

        order = WholesaleOrder(
            order_number=make_number("VWO"),
            dealer_id=dealer.id,
            order_status="PENDING",
            subtotal=subtotal,
            discount=discount,
            tax_amount=tax_amount,
            grand_total=grand_total,
            notes=request.notes,
            created_by=current_user.id
        )

        db.add(order)
        db.flush()

        for line in order_items:

            product = line["product"]

            db.add(WholesaleOrderItem(
                order_id=order.id,
                product_id=product.id,
                product_code=product.product_code,
                product_name=product.product_name,
                quantity=line["quantity"],
                unit_price=line["unit_price"],
                line_total=line["line_total"]
            ))

        db.commit()
        db.refresh(order)

        return wholesale_order_response(order, db)

    except Exception:
        db.rollback()
        raise


@app.get("/api/wholesale/orders")
def list_wholesale_orders(
    status: Optional[str] = None,
    search: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_wholesale_user)
):

    query = db.query(WholesaleOrder)

    if status:
        query = query.filter(
            WholesaleOrder.order_status == status.upper()
        )

    if search:
        query = query.join(
            Dealer,
            Dealer.id == WholesaleOrder.dealer_id
        ).filter(
            or_(
                WholesaleOrder.order_number.ilike(f"%{search}%"),
                Dealer.dealer_name.ilike(f"%{search}%"),
                Dealer.dealer_code.ilike(f"%{search}%")
            )
        )

    orders = query.order_by(
        WholesaleOrder.created_at.desc()
    ).all()

    return [wholesale_order_response(o, db) for o in orders]


@app.get("/api/wholesale/orders/{order_id}")
def get_wholesale_order(
    order_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_wholesale_user)
):

    order = db.query(WholesaleOrder).filter(
        WholesaleOrder.id == order_id
    ).first()

    if not order:
        raise HTTPException(404, "Order not found")

    return wholesale_order_response(order, db)


@app.post("/api/wholesale/orders/{order_id}/confirm")
def confirm_wholesale_order(
    order_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_wholesale_user)
):

    try:

        order = db.query(WholesaleOrder).filter(
            WholesaleOrder.id == order_id
        ).with_for_update().first()

        if not order:
            raise HTTPException(404, "Order not found")

        if order.order_status != "PENDING":
            raise HTTPException(400, "Only pending orders can be confirmed")

        items = db.query(WholesaleOrderItem).filter(
            WholesaleOrderItem.order_id == order.id
        ).all()

        locked_products = {}

        for item in items:

            product = db.query(Product).filter(
                Product.id == item.product_id,
                Product.is_active == True
            ).with_for_update().first()

            if not product:
                raise HTTPException(
                    404,
                    f"Product {item.product_name} is unavailable"
                )

            if product.stock_quantity < item.quantity:
                raise HTTPException(
                    400,
                    f"Insufficient stock for {product.product_name}. "
                    f"Available: {product.stock_quantity}, required: {item.quantity}"
                )

            locked_products[product.id] = product

        for item in items:

            product = locked_products[item.product_id]
            previous = product.stock_quantity
            product.stock_quantity -= item.quantity

            db.add(StockMovement(
                product_id=product.id,
                movement_type="STOCK_OUT",
                quantity=item.quantity,
                previous_stock=previous,
                new_stock=product.stock_quantity,
                reference=order.order_number,
                notes=f"Stock deducted for order {order.order_number}",
                performed_by=current_user.id
            ))

        order.order_status = "CONFIRMED"

        db.commit()
        db.refresh(order)

        return {
            "message": "Order confirmed and stock deducted successfully",
            "order": wholesale_order_response(order, db)
        }

    except Exception:
        db.rollback()
        raise


@app.post("/api/wholesale/orders/{order_id}/complete")
def complete_wholesale_order(
    order_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_wholesale_user)
):

    order = db.query(WholesaleOrder).filter(
        WholesaleOrder.id == order_id
    ).with_for_update().first()

    if not order:
        raise HTTPException(404, "Order not found")

    if order.order_status != "CONFIRMED":
        raise HTTPException(400, "Only confirmed orders can be completed")

    order.order_status = "COMPLETED"

    db.commit()
    db.refresh(order)

    return {
        "message": "Order marked as completed",
        "order": wholesale_order_response(order, db)
    }


@app.post("/api/wholesale/orders/{order_id}/cancel")
def cancel_wholesale_order(
    order_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_wholesale_user)
):

    order = db.query(WholesaleOrder).filter(
        WholesaleOrder.id == order_id
    ).with_for_update().first()

    if not order:
        raise HTTPException(404, "Order not found")

    if order.order_status != "PENDING":
        raise HTTPException(
            400,
            "Only pending orders can be cancelled"
        )

    order.order_status = "CANCELLED"

    db.commit()
    db.refresh(order)

    return {
        "message": "Order cancelled successfully",
        "order": wholesale_order_response(order, db)
    }


# =========================================================
# BULK PURCHASES
# =========================================================

class BulkPurchaseItemCreate(BaseModel):
    product_id: int
    quantity: int = Field(gt=0)
    unit_cost: float = Field(gt=0)


class BulkPurchaseCreate(BaseModel):
    supplier_name: str
    supplier_contact: Optional[str] = None
    supplier_invoice: Optional[str] = None
    tax_amount: float = Field(default=0, ge=0)
    payment_status: str = "UNPAID"
    notes: Optional[str] = None
    items: List[BulkPurchaseItemCreate] = Field(min_length=1)


@app.post("/api/bulk-purchases")
def create_bulk_purchase(
    request: BulkPurchaseCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_wholesale_user)
):

    try:

        product_ids = [item.product_id for item in request.items]

        if len(product_ids) != len(set(product_ids)):
            raise HTTPException(
                400,
                "A product can appear only once in a purchase"
            )

        purchase_number = make_number("VBP")
        subtotal = 0
        purchase_items = []

        for line in request.items:

            product = db.query(Product).filter(
                Product.id == line.product_id,
                Product.is_active == True
            ).with_for_update().first()

            if not product:
                raise HTTPException(
                    404,
                    f"Product {line.product_id} not found"
                )

            line_total = round(line.quantity * line.unit_cost, 2)
            subtotal += line_total

            purchase_items.append({
                "product": product,
                "quantity": line.quantity,
                "unit_cost": line.unit_cost,
                "line_total": line_total
            })

        subtotal = round(subtotal, 2)
        tax_amount = round(request.tax_amount, 2)
        grand_total = round(subtotal + tax_amount, 2)

        status = request.payment_status.upper()

        if status not in ["PAID", "UNPAID", "PARTIALLY_PAID"]:
            raise HTTPException(400, "Invalid purchase payment status")

        purchase = BulkPurchase(
            purchase_number=purchase_number,
            supplier_name=request.supplier_name,
            supplier_contact=request.supplier_contact,
            supplier_invoice=request.supplier_invoice,
            purchase_date=datetime.now(),
            subtotal=subtotal,
            tax_amount=tax_amount,
            grand_total=grand_total,
            payment_status=status,
            notes=request.notes,
            created_by=current_user.id
        )

        db.add(purchase)
        db.flush()

        for line in purchase_items:

            product = line["product"]
            previous = product.stock_quantity
            product.stock_quantity += line["quantity"]

            db.add(BulkPurchaseItem(
                purchase_id=purchase.id,
                product_id=product.id,
                product_code=product.product_code,
                product_name=product.product_name,
                quantity=line["quantity"],
                unit_cost=line["unit_cost"],
                line_total=line["line_total"]
            ))

            db.add(StockMovement(
                product_id=product.id,
                movement_type="STOCK_IN",
                quantity=line["quantity"],
                previous_stock=previous,
                new_stock=product.stock_quantity,
                reference=purchase_number,
                notes=f"Bulk purchase from {request.supplier_name}",
                performed_by=current_user.id
            ))

        db.commit()
        db.refresh(purchase)

        return {
            "message": "Bulk purchase recorded and inventory updated",
            "purchase": purchase_response(purchase, db)
        }

    except Exception:
        db.rollback()
        raise


@app.get("/api/bulk-purchases")
def list_bulk_purchases(
    search: Optional[str] = None,
    payment_status: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_wholesale_user)
):

    query = db.query(BulkPurchase)

    if search:
        query = query.filter(
            or_(
                BulkPurchase.purchase_number.ilike(f"%{search}%"),
                BulkPurchase.supplier_name.ilike(f"%{search}%"),
                BulkPurchase.supplier_invoice.ilike(f"%{search}%")
            )
        )

    if payment_status:
        query = query.filter(
            BulkPurchase.payment_status == payment_status.upper()
        )

    purchases = query.order_by(
        BulkPurchase.purchase_date.desc()
    ).all()

    return [purchase_response(p, db) for p in purchases]


@app.get("/api/bulk-purchases/{purchase_id}")
def get_bulk_purchase(
    purchase_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_wholesale_user)
):

    purchase = db.query(BulkPurchase).filter(
        BulkPurchase.id == purchase_id
    ).first()

    if not purchase:
        raise HTTPException(404, "Purchase not found")

    return purchase_response(purchase, db)


# =========================================================
# WHOLESALE BILLING
# =========================================================

class InvoiceCreate(BaseModel):
    due_date: Optional[date] = None
    notes: Optional[str] = None


@app.post("/api/wholesale/invoices/from-order/{order_id}")
def create_invoice_from_order(
    order_id: int,
    request: InvoiceCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_wholesale_user)
):

    try:

        order = db.query(WholesaleOrder).filter(
            WholesaleOrder.id == order_id
        ).with_for_update().first()

        if not order:
            raise HTTPException(404, "Order not found")

        if order.order_status not in ["CONFIRMED", "COMPLETED"]:
            raise HTTPException(
                400,
                "Only confirmed or completed orders can be invoiced"
            )

        existing = db.query(WholesaleInvoice).filter(
            WholesaleInvoice.order_id == order.id
        ).first()

        if existing:
            raise HTTPException(400, "An invoice already exists for this order")

        dealer = db.query(Dealer).filter(
            Dealer.id == order.dealer_id
        ).with_for_update().first()

        if not dealer:
            raise HTTPException(404, "Dealer not found")

        invoice = WholesaleInvoice(
            invoice_number=make_number("VIV"),
            order_id=order.id,
            dealer_id=dealer.id,
            invoice_date=datetime.now(),
            due_date=request.due_date,
            subtotal=order.subtotal,
            discount=order.discount,
            tax_amount=order.tax_amount,
            grand_total=order.grand_total,
            amount_paid=0,
            balance_due=order.grand_total,
            invoice_status="UNPAID",
            notes=request.notes,
            created_by=current_user.id
        )

        dealer.outstanding_balance = (
            float(dealer.outstanding_balance or 0)
            + float(order.grand_total or 0)
        )

        db.add(invoice)
        db.flush()

        db.add(DealerCreditTransaction(
            dealer_id=dealer.id,
            transaction_type="INVOICE",
            reference=invoice.invoice_number,
            debit=order.grand_total,
            credit=0,
            balance_after=dealer.outstanding_balance,
            description=f"Invoice generated for order {order.order_number}",
            created_by=current_user.id
        ))

        db.commit()
        db.refresh(invoice)

        return {
            "message": "Invoice generated successfully",
            "invoice": invoice_response(invoice, db)
        }

    except Exception:
        db.rollback()
        raise


@app.get("/api/wholesale/invoices")
def list_invoices(
    status: Optional[str] = None,
    dealer_id: Optional[int] = None,
    search: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_wholesale_user)
):

    query = db.query(WholesaleInvoice)

    if status:
        query = query.filter(
            WholesaleInvoice.invoice_status == status.upper()
        )

    if dealer_id:
        query = query.filter(
            WholesaleInvoice.dealer_id == dealer_id
        )

    if search:
        query = query.join(
            Dealer,
            Dealer.id == WholesaleInvoice.dealer_id
        ).filter(
            or_(
                WholesaleInvoice.invoice_number.ilike(f"%{search}%"),
                Dealer.dealer_name.ilike(f"%{search}%"),
                Dealer.dealer_code.ilike(f"%{search}%")
            )
        )

    invoices = query.order_by(
        WholesaleInvoice.invoice_date.desc()
    ).all()

    return [invoice_response(i, db) for i in invoices]


@app.get("/api/wholesale/invoices/{invoice_id}")
def get_invoice(
    invoice_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_wholesale_user)
):

    invoice = db.query(WholesaleInvoice).filter(
        WholesaleInvoice.id == invoice_id
    ).first()

    if not invoice:
        raise HTTPException(404, "Invoice not found")

    result = invoice_response(invoice, db)

    order = db.query(WholesaleOrder).filter(
        WholesaleOrder.id == invoice.order_id
    ).first()

    result["items"] = []

    if order:
        result["items"] = wholesale_order_response(order, db)["items"]

    return result


# =========================================================
# DEALER CREDIT TRACKING AND PAYMENTS
# =========================================================

class DealerPaymentCreate(BaseModel):
    dealer_id: int
    invoice_id: Optional[int] = None
    amount: float = Field(gt=0)
    payment_method: str
    transaction_reference: Optional[str] = None
    notes: Optional[str] = None


@app.get("/api/dealer-credit/summary")
def dealer_credit_summary(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_wholesale_user)
):

    dealers = db.query(Dealer).filter(
        Dealer.is_active == True
    ).all()

    total_credit_limit = sum(
        float(d.credit_limit or 0) for d in dealers
    )

    total_outstanding = sum(
        float(d.outstanding_balance or 0) for d in dealers
    )

    return {
        "total_dealers": len(dealers),
        "total_credit_limit": money(total_credit_limit),
        "total_outstanding": money(total_outstanding),
        "total_available_credit": money(
            total_credit_limit - total_outstanding
        ),
        "overdue_or_over_limit_dealers": sum(
            1 for d in dealers
            if float(d.outstanding_balance or 0)
            > float(d.credit_limit or 0)
        ),
        "dealers": [dealer_response(d) for d in dealers]
    }


@app.get("/api/dealer-credit/transactions")
def list_credit_transactions(
    dealer_id: Optional[int] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_wholesale_user)
):

    query = db.query(DealerCreditTransaction)

    if dealer_id:
        query = query.filter(
            DealerCreditTransaction.dealer_id == dealer_id
        )

    transactions = query.order_by(
        DealerCreditTransaction.created_at.desc()
    ).all()

    return [
        {
            "id": t.id,
            "dealer_id": t.dealer_id,
            "transaction_type": t.transaction_type,
            "reference": t.reference,
            "debit": money(t.debit),
            "credit": money(t.credit),
            "balance_after": money(t.balance_after),
            "description": t.description,
            "created_at": t.created_at
        }
        for t in transactions
    ]


@app.post("/api/dealer-payments")
def record_dealer_payment(
    request: DealerPaymentCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_wholesale_user)
):

    try:

        dealer = db.query(Dealer).filter(
            Dealer.id == request.dealer_id
        ).with_for_update().first()

        if not dealer:
            raise HTTPException(404, "Dealer not found")

        invoice = None

        if request.invoice_id:

            invoice = db.query(WholesaleInvoice).filter(
                WholesaleInvoice.id == request.invoice_id
            ).with_for_update().first()

            if not invoice:
                raise HTTPException(404, "Invoice not found")

            if invoice.dealer_id != dealer.id:
                raise HTTPException(
                    400,
                    "Invoice does not belong to this dealer"
                )

            if request.amount > float(invoice.balance_due):
                raise HTTPException(
                    400,
                    "Payment exceeds the invoice balance"
                )

        else:

            if request.amount > float(dealer.outstanding_balance or 0):
                raise HTTPException(
                    400,
                    "Payment exceeds dealer outstanding balance"
                )

        payment = DealerPayment(
            payment_reference=make_number("VPAY"),
            dealer_id=dealer.id,
            invoice_id=invoice.id if invoice else None,
            amount=request.amount,
            payment_method=request.payment_method,
            payment_date=datetime.now(),
            transaction_reference=request.transaction_reference,
            notes=request.notes,
            recorded_by=current_user.id
        )

        dealer.outstanding_balance = max(
            0,
            float(dealer.outstanding_balance or 0) - request.amount
        )

        if invoice:

            invoice.amount_paid = (
                float(invoice.amount_paid or 0) + request.amount
            )

            invoice.balance_due = max(
                0,
                float(invoice.grand_total) - float(invoice.amount_paid)
            )

            if float(invoice.balance_due) == 0:
                invoice.invoice_status = "PAID"
            else:
                invoice.invoice_status = "PARTIALLY_PAID"

        db.add(payment)
        db.flush()

        db.add(DealerCreditTransaction(
            dealer_id=dealer.id,
            transaction_type="PAYMENT",
            reference=payment.payment_reference,
            debit=0,
            credit=request.amount,
            balance_after=dealer.outstanding_balance,
            description=f"Payment received through {request.payment_method}",
            created_by=current_user.id
        ))

        db.commit()
        db.refresh(payment)

        return {
            "message": "Payment recorded successfully",
            "payment": payment_response(payment, db),
            "dealer_outstanding_balance": money(dealer.outstanding_balance),
            "invoice": invoice_response(invoice, db) if invoice else None
        }

    except Exception:
        db.rollback()
        raise


@app.get("/api/dealer-payments")
def list_dealer_payments(
    dealer_id: Optional[int] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_wholesale_user)
):

    query = db.query(DealerPayment)

    if dealer_id:
        query = query.filter(
            DealerPayment.dealer_id == dealer_id
        )

    payments = query.order_by(
        DealerPayment.payment_date.desc()
    ).all()

    return [payment_response(p, db) for p in payments]


# =========================================================
# WHOLESALE REPORTS
# =========================================================

@app.get("/api/wholesale/reports/summary")
def wholesale_reports_summary(
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_wholesale_user)
):

    orders_query = db.query(WholesaleOrder).filter(
        WholesaleOrder.order_status.in_(["CONFIRMED", "COMPLETED"])
    )

    orders_query = date_filter(
        orders_query,
        WholesaleOrder.created_at,
        start_date,
        end_date
    )

    orders = orders_query.all()

    purchases_query = db.query(BulkPurchase)
    purchases_query = date_filter(
        purchases_query,
        BulkPurchase.purchase_date,
        start_date,
        end_date
    )

    purchases = purchases_query.all()

    invoices_query = db.query(WholesaleInvoice)
    invoices_query = date_filter(
        invoices_query,
        WholesaleInvoice.invoice_date,
        start_date,
        end_date
    )

    invoices = invoices_query.all()

    payments_query = db.query(DealerPayment)
    payments_query = date_filter(
        payments_query,
        DealerPayment.payment_date,
        start_date,
        end_date
    )

    payments = payments_query.all()

    revenue = sum(float(o.grand_total or 0) for o in orders)
    purchase_cost = sum(float(p.grand_total or 0) for p in purchases)
    collections = sum(float(p.amount or 0) for p in payments)
    outstanding = sum(float(i.balance_due or 0) for i in invoices)

    return {
        "total_orders": len(orders),
        "total_purchases": len(purchases),
        "total_invoices": len(invoices),
        "total_payments": len(payments),
        "sales_revenue": money(revenue),
        "purchase_cost": money(purchase_cost),
        "payments_received": money(collections),
        "outstanding_amount": money(outstanding),
        "gross_difference": money(revenue - purchase_cost),
        "average_order_value": money(
            revenue / len(orders) if orders else 0
        )
    }


@app.get("/api/wholesale/reports/sales")
def wholesale_sales_report(
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_wholesale_user)
):

    query = db.query(WholesaleOrder).filter(
        WholesaleOrder.order_status.in_(["CONFIRMED", "COMPLETED"])
    )

    query = date_filter(
        query,
        WholesaleOrder.created_at,
        start_date,
        end_date
    )

    orders = query.order_by(
        WholesaleOrder.created_at.desc()
    ).all()

    return [wholesale_order_response(o, db) for o in orders]


@app.get("/api/wholesale/reports/purchases")
def wholesale_purchase_report(
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_wholesale_user)
):

    query = db.query(BulkPurchase)

    query = date_filter(
        query,
        BulkPurchase.purchase_date,
        start_date,
        end_date
    )

    purchases = query.order_by(
        BulkPurchase.purchase_date.desc()
    ).all()

    return [purchase_response(p, db) for p in purchases]


@app.get("/api/wholesale/reports/dealers")
def dealer_performance_report(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_wholesale_user)
):

    dealers = db.query(Dealer).all()

    result = []

    for dealer in dealers:

        orders = db.query(WholesaleOrder).filter(
            WholesaleOrder.dealer_id == dealer.id,
            WholesaleOrder.order_status.in_(["CONFIRMED", "COMPLETED"])
        ).all()

        result.append({
            **dealer_response(dealer),
            "total_orders": len(orders),
            "total_sales": money(
                sum(float(o.grand_total or 0) for o in orders)
            )
        })

    return result


@app.get("/api/wholesale/reports/products")
def product_performance_report(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_wholesale_user)
):

    products = db.query(Product).all()
    result = []

    for product in products:

        items = db.query(WholesaleOrderItem).join(
            WholesaleOrder,
            WholesaleOrder.id == WholesaleOrderItem.order_id
        ).filter(
            WholesaleOrderItem.product_id == product.id,
            WholesaleOrder.order_status.in_(["CONFIRMED", "COMPLETED"])
        ).all()

        quantity_sold = sum(item.quantity for item in items)
        sales_value = sum(float(item.line_total or 0) for item in items)

        result.append({
            "product_id": product.id,
            "product_code": product.product_code,
            "product_name": product.product_name,
            "category": product.category,
            "stock_quantity": product.stock_quantity,
            "quantity_sold": quantity_sold,
            "sales_value": money(sales_value)
        })

    return result


@app.get("/api/wholesale/reports/export")
def export_wholesale_report(
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_wholesale_user)
):

    query = db.query(WholesaleOrder).filter(
        WholesaleOrder.order_status.in_(["CONFIRMED", "COMPLETED"])
    )

    query = date_filter(
        query,
        WholesaleOrder.created_at,
        start_date,
        end_date
    )

    orders = query.order_by(
        WholesaleOrder.created_at.desc()
    ).all()

    output = io.StringIO()

    writer = csv.writer(output)

    writer.writerow([
        "Order Number",
        "Dealer",
        "Status",
        "Subtotal",
        "Discount",
        "Tax",
        "Grand Total",
        "Date"
    ])

    for order in orders:

        dealer = db.query(Dealer).filter(
            Dealer.id == order.dealer_id
        ).first()

        writer.writerow([
            order.order_number,
            dealer.dealer_name if dealer else "",
            order.order_status,
            money(order.subtotal),
            money(order.discount),
            money(order.tax_amount),
            money(order.grand_total),
            order.created_at
        ])

    output.seek(0)

    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={
            "Content-Disposition": "attachment; filename=wholesale_sales_report.csv"
        }
    )


# =========================================================
# WHOLESALE BUSINESS ANALYSIS
# =========================================================

@app.get("/api/wholesale/analytics/summary")
def wholesale_analytics_summary(
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_wholesale_user)
):

    orders_query = db.query(WholesaleOrder).filter(
        WholesaleOrder.order_status.in_(["CONFIRMED", "COMPLETED"])
    )

    orders_query = date_filter(
        orders_query,
        WholesaleOrder.created_at,
        start_date,
        end_date
    )

    orders = orders_query.all()

    purchases_query = db.query(BulkPurchase)

    purchases_query = date_filter(
        purchases_query,
        BulkPurchase.purchase_date,
        start_date,
        end_date
    )

    purchases = purchases_query.all()

    revenue = sum(float(o.grand_total or 0) for o in orders)
    expenses = sum(float(p.grand_total or 0) for p in purchases)

    profit = revenue - expenses

    margin = (
        (profit / revenue) * 100
        if revenue > 0 else 0
    )

    dealers = db.query(Dealer).filter(
        Dealer.is_active == True
    ).all()

    invoices = db.query(WholesaleInvoice).all()

    outstanding = sum(
        float(i.balance_due or 0) for i in invoices
    )

    return {
        "total_revenue": money(revenue),
        "total_expenses": money(expenses),
        "gross_profit": money(profit),
        "profit_margin": round(margin, 2),
        "total_orders": len(orders),
        "total_purchases": len(purchases),
        "total_dealers": len(dealers),
        "outstanding_receivables": money(outstanding),
        "average_order_value": money(
            revenue / len(orders) if orders else 0
        )
    }


@app.get("/api/wholesale/analytics/top-dealers")
def analytics_top_dealers(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_wholesale_user)
):

    dealers = db.query(Dealer).all()
    result = []

    for dealer in dealers:

        orders = db.query(WholesaleOrder).filter(
            WholesaleOrder.dealer_id == dealer.id,
            WholesaleOrder.order_status.in_(["CONFIRMED", "COMPLETED"])
        ).all()

        total_sales = sum(
            float(o.grand_total or 0) for o in orders
        )

        result.append({
            "dealer_id": dealer.id,
            "dealer_name": dealer.dealer_name,
            "dealer_code": dealer.dealer_code,
            "total_orders": len(orders),
            "total_sales": money(total_sales),
            "outstanding_balance": money(dealer.outstanding_balance)
        })

    return sorted(
        result,
        key=lambda x: x["total_sales"],
        reverse=True
    )
# ============================================================
# RETAIL MODULE
# ============================================================

from decimal import Decimal
from pydantic import BaseModel, Field


# ---------------- RETAIL AUTHORIZATION ----------------

def require_retail_user(
    current_user: User = Depends(get_current_user)
):
    if current_user.role != "retail":
        raise HTTPException(
            status_code=403,
            detail="Retail access only"
        )
    return current_user


# ---------------- REQUEST MODELS ----------------

class RetailSaleItemCreate(BaseModel):
    product_id: int
    quantity: int = Field(gt=0)


class RetailSaleCreate(BaseModel):
    customer_name: Optional[str] = None
    customer_phone: Optional[str] = None
    items: List[RetailSaleItemCreate] = Field(min_length=1)
    discount: Decimal = Field(default=Decimal("0"), ge=0)
    tax_amount: Decimal = Field(default=Decimal("0"), ge=0)
    amount_paid: Optional[Decimal] = Field(default=None, ge=0)
    payment_method: str = "CASH"
    notes: Optional[str] = None


# ---------------- RESPONSE HELPER ----------------

def retail_sale_response(sale: RetailSale, db: Session):
    items = (
        db.query(RetailSaleItem)
        .filter(RetailSaleItem.sale_id == sale.id)
        .all()
    )

    return {
        "id": sale.id,
        "sale_number": sale.sale_number,
        "customer_name": sale.customer_name,
        "customer_phone": sale.customer_phone,
        "subtotal": float(sale.subtotal or 0),
        "discount": float(sale.discount or 0),
        "tax_amount": float(sale.tax_amount or 0),
        "grand_total": float(sale.grand_total or 0),
        "amount_paid": float(sale.amount_paid or 0),
        "balance_due": float(sale.balance_due or 0),
        "payment_method": sale.payment_method,
        "payment_status": sale.payment_status,
        "sale_status": sale.sale_status,
        "notes": sale.notes,
        "created_at": sale.created_at,
        "items": [
            {
                "id": item.id,
                "product_id": item.product_id,
                "product_code": item.product_code,
                "product_name": item.product_name,
                "quantity": item.quantity,
                "unit_price": float(item.unit_price),
                "line_total": float(item.line_total)
            }
            for item in items
        ]
    }


# ---------------- RETAIL PRODUCTS ----------------

@app.get("/api/retail/products")
def retail_get_products(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_retail_user)
):
    products = (
        db.query(Product)
        .filter(
            Product.is_active == True,
            Product.stock_quantity > 0
        )
        .order_by(Product.product_name)
        .all()
    )

    return [product_response(product) for product in products]


# ---------------- CREATE RETAIL SALE ----------------

@app.post("/api/retail/sales")
def create_retail_sale(
    request: RetailSaleCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_retail_user)
):
    try:
        product_ids = [item.product_id for item in request.items]

        if len(product_ids) != len(set(product_ids)):
            raise HTTPException(
                status_code=400,
                detail="Duplicate products are not allowed in one sale"
            )

        subtotal = Decimal("0")
        sale_items = []
        products = {}

        for item in request.items:
            product = (
                db.query(Product)
                .filter(Product.id == item.product_id)
                .with_for_update()
                .first()
            )

            if not product or not product.is_active:
                raise HTTPException(
                    status_code=404,
                    detail=f"Product {item.product_id} not found or inactive"
                )

            if product.stock_quantity < item.quantity:
                raise HTTPException(
                    status_code=400,
                    detail=f"Insufficient stock for {product.product_name}"
                )

            unit_price = Decimal(str(product.retail_price))
            line_total = unit_price * item.quantity

            subtotal += line_total

            products[product.id] = product

            sale_items.append({
                "product": product,
                "quantity": item.quantity,
                "unit_price": unit_price,
                "line_total": line_total
            })

        discount = Decimal(str(request.discount))
        tax_amount = Decimal(str(request.tax_amount))

        if discount > subtotal:
            raise HTTPException(
                status_code=400,
                detail="Discount cannot exceed subtotal"
            )

        grand_total = subtotal - discount + tax_amount

        amount_paid = (
            grand_total
            if request.amount_paid is None
            else Decimal(str(request.amount_paid))
        )

        if amount_paid > grand_total:
            raise HTTPException(
                status_code=400,
                detail="Amount paid cannot exceed grand total"
            )

        balance_due = grand_total - amount_paid

        if balance_due == 0:
            payment_status = "PAID"
        elif amount_paid > 0:
            payment_status = "PARTIALLY_PAID"
        else:
            payment_status = "UNPAID"

        sale_number = make_number("VRS")

        sale = RetailSale(
            sale_number=sale_number,
            customer_name=request.customer_name or "Walk-in Customer",
            customer_phone=request.customer_phone,
            subtotal=subtotal,
            discount=discount,
            tax_amount=tax_amount,
            grand_total=grand_total,
            amount_paid=amount_paid,
            balance_due=balance_due,
            payment_method=request.payment_method.upper(),
            payment_status=payment_status,
            sale_status="COMPLETED",
            notes=request.notes,
            created_by=current_user.id
        )

        db.add(sale)
        db.flush()

        for item in sale_items:
            product = item["product"]
            previous_stock = product.stock_quantity

            product.stock_quantity -= item["quantity"]

            sale_item = RetailSaleItem(
                sale_id=sale.id,
                product_id=product.id,
                product_code=product.product_code,
                product_name=product.product_name,
                quantity=item["quantity"],
                unit_price=item["unit_price"],
                line_total=item["line_total"]
            )

            db.add(sale_item)

            movement = StockMovement(
                product_id=product.id,
                movement_type="STOCK_OUT",
                quantity=item["quantity"],
                previous_stock=previous_stock,
                new_stock=product.stock_quantity,
                reference=sale_number,
                notes="Retail sale",
                performed_by=current_user.id
            )

            db.add(movement)

        db.commit()
        db.refresh(sale)

        return retail_sale_response(sale, db)

    except Exception:
        db.rollback()
        raise


# ---------------- LIST RETAIL SALES ----------------

@app.get("/api/retail/sales")
def retail_get_sales(
    search: Optional[str] = None,
    status: Optional[str] = None,
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_retail_user)
):
    query = db.query(RetailSale)

    if search:
        query = query.filter(
            or_(
                RetailSale.sale_number.ilike(f"%{search}%"),
                RetailSale.customer_name.ilike(f"%{search}%"),
                RetailSale.customer_phone.ilike(f"%{search}%")
            )
        )

    if status:
        query = query.filter(
            RetailSale.sale_status == status.upper()
        )

    if start_date:
        query = query.filter(
            RetailSale.created_at >= datetime.combine(
                start_date, datetime.min.time()
            )
        )

    if end_date:
        query = query.filter(
            RetailSale.created_at < datetime.combine(
                end_date + timedelta(days=1), datetime.min.time()
            )
        )

    sales = query.order_by(RetailSale.created_at.desc()).all()

    return [retail_sale_response(sale, db) for sale in sales]


# ---------------- GET SINGLE SALE ----------------

@app.get("/api/retail/sales/{sale_id}")
def retail_get_sale(
    sale_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_retail_user)
):
    sale = db.query(RetailSale).filter(
        RetailSale.id == sale_id
    ).first()

    if not sale:
        raise HTTPException(
            status_code=404,
            detail="Retail sale not found"
        )

    return retail_sale_response(sale, db)


# ---------------- CANCEL SALE ----------------

@app.post("/api/retail/sales/{sale_id}/cancel")
def cancel_retail_sale(
    sale_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_retail_user)
):
    try:
        sale = (
            db.query(RetailSale)
            .filter(RetailSale.id == sale_id)
            .with_for_update()
            .first()
        )

        if not sale:
            raise HTTPException(
                status_code=404,
                detail="Retail sale not found"
            )

        if sale.sale_status != "COMPLETED":
            raise HTTPException(
                status_code=400,
                detail="Only completed sales can be cancelled"
            )

        items = db.query(RetailSaleItem).filter(
            RetailSaleItem.sale_id == sale.id
        ).all()

        for item in items:
            product = (
                db.query(Product)
                .filter(Product.id == item.product_id)
                .with_for_update()
                .first()
            )

            if product:
                previous_stock = product.stock_quantity
                product.stock_quantity += item.quantity

                movement = StockMovement(
                    product_id=product.id,
                    movement_type="STOCK_IN",
                    quantity=item.quantity,
                    previous_stock=previous_stock,
                    new_stock=product.stock_quantity,
                    reference=sale.sale_number,
                    notes="Cancelled retail sale - stock restored",
                    performed_by=current_user.id
                )

                db.add(movement)

        sale.sale_status = "CANCELLED"

        db.commit()
        db.refresh(sale)

        return {
            "message": "Sale cancelled and stock restored",
            "sale": retail_sale_response(sale, db)
        }

    except Exception:
        db.rollback()
        raise


# ---------------- RETAIL BILLING ----------------

@app.get("/api/retail/billing/{sale_id}")
def retail_get_billing(
    sale_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_retail_user)
):
    sale = db.query(RetailSale).filter(
        RetailSale.id == sale_id
    ).first()

    if not sale:
        raise HTTPException(
            status_code=404,
            detail="Bill not found"
        )

    return retail_sale_response(sale, db)


# ---------------- RETAIL REPORT SUMMARY ----------------

@app.get("/api/retail/reports/summary")
def retail_report_summary(
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_retail_user)
):
    query = db.query(RetailSale).filter(
        RetailSale.sale_status == "COMPLETED"
    )

    if start_date:
        query = query.filter(
            RetailSale.created_at >= datetime.combine(
                start_date, datetime.min.time()
            )
        )

    if end_date:
        query = query.filter(
            RetailSale.created_at < datetime.combine(
                end_date + timedelta(days=1), datetime.min.time()
            )
        )

    sales = query.all()

    total_sales = sum(
        (Decimal(str(s.grand_total or 0)) for s in sales),
        Decimal("0")
    )

    collected = sum(
        (Decimal(str(s.amount_paid or 0)) for s in sales),
        Decimal("0")
    )

    outstanding = sum(
        (Decimal(str(s.balance_due or 0)) for s in sales),
        Decimal("0")
    )

    total_discount = sum(
        (Decimal(str(s.discount or 0)) for s in sales),
        Decimal("0")
    )

    total_tax = sum(
        (Decimal(str(s.tax_amount or 0)) for s in sales),
        Decimal("0")
    )

    units_sold = (
        db.query(func.coalesce(func.sum(RetailSaleItem.quantity), 0))
        .join(RetailSale, RetailSale.id == RetailSaleItem.sale_id)
        .filter(RetailSale.sale_status == "COMPLETED")
        .scalar()
    )

    return {
        "total_sales": float(total_sales),
        "total_transactions": len(sales),
        "units_sold": int(units_sold or 0),
        "total_discount": float(total_discount),
        "total_tax": float(total_tax),
        "collected": float(collected),
        "outstanding": float(outstanding),
        "average_sale_value": (
            float(total_sales / len(sales)) if sales else 0
        ),
        "paid_transactions": sum(
            1 for s in sales if s.payment_status == "PAID"
        ),
        "partial_transactions": sum(
            1 for s in sales if s.payment_status == "PARTIALLY_PAID"
        ),
        "unpaid_transactions": sum(
            1 for s in sales if s.payment_status == "UNPAID"
        )
    }


# ---------------- RETAIL SALES REPORT ----------------

@app.get("/api/retail/reports/sales")
def retail_sales_report(
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_retail_user)
):
    query = db.query(RetailSale).filter(
        RetailSale.sale_status == "COMPLETED"
    )

    if start_date:
        query = query.filter(
            RetailSale.created_at >= datetime.combine(
                start_date, datetime.min.time()
            )
        )

    if end_date:
        query = query.filter(
            RetailSale.created_at < datetime.combine(
                end_date + timedelta(days=1), datetime.min.time()
            )
        )

    sales = query.order_by(
        RetailSale.created_at.desc()
    ).all()

    return [retail_sale_response(sale, db) for sale in sales]


# ---------------- EXPORT RETAIL REPORT CSV ----------------

@app.get("/api/retail/reports/export")
def export_retail_report(
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_retail_user)
):
    query = db.query(RetailSale)

    if start_date:
        query = query.filter(
            RetailSale.created_at >= datetime.combine(
                start_date, datetime.min.time()
            )
        )

    if end_date:
        query = query.filter(
            RetailSale.created_at < datetime.combine(
                end_date + timedelta(days=1), datetime.min.time()
            )
        )

    sales = query.order_by(RetailSale.created_at.desc()).all()

    output = io.StringIO()
    writer = csv.writer(output)

    writer.writerow([
        "Sale Number",
        "Customer",
        "Phone",
        "Subtotal",
        "Discount",
        "Tax",
        "Grand Total",
        "Amount Paid",
        "Balance Due",
        "Payment Method",
        "Payment Status",
        "Sale Status",
        "Date"
    ])

    for sale in sales:
        writer.writerow([
            sale.sale_number,
            sale.customer_name,
            sale.customer_phone,
            sale.subtotal,
            sale.discount,
            sale.tax_amount,
            sale.grand_total,
            sale.amount_paid,
            sale.balance_due,
            sale.payment_method,
            sale.payment_status,
            sale.sale_status,
            sale.created_at
        ])

    output.seek(0)

    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={
            "Content-Disposition": "attachment; filename=retail_sales_report.csv"
        }
    )


# ---------------- RETAIL BUSINESS ANALYTICS ----------------

@app.get("/api/retail/analytics/summary")
def retail_analytics_summary(
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_retail_user)
):
    query = db.query(RetailSale).filter(
        RetailSale.sale_status == "COMPLETED"
    )

    if start_date:
        query = query.filter(
            RetailSale.created_at >= datetime.combine(
                start_date, datetime.min.time()
            )
        )

    if end_date:
        query = query.filter(
            RetailSale.created_at < datetime.combine(
                end_date + timedelta(days=1), datetime.min.time()
            )
        )

    sales = query.all()

    revenue = sum(
        (Decimal(str(s.grand_total or 0)) for s in sales),
        Decimal("0")
    )

    collected = sum(
        (Decimal(str(s.amount_paid or 0)) for s in sales),
        Decimal("0")
    )

    outstanding = sum(
        (Decimal(str(s.balance_due or 0)) for s in sales),
        Decimal("0")
    )

    top_products_query = (
        db.query(
            RetailSaleItem.product_id,
            RetailSaleItem.product_name,
            func.sum(RetailSaleItem.quantity).label("quantity_sold"),
            func.sum(RetailSaleItem.line_total).label("revenue")
        )
        .join(RetailSale, RetailSale.id == RetailSaleItem.sale_id)
        .filter(RetailSale.sale_status == "COMPLETED")
    )

    if start_date:
        top_products_query = top_products_query.filter(
            RetailSale.created_at >= datetime.combine(
                start_date, datetime.min.time()
            )
        )

    if end_date:
        top_products_query = top_products_query.filter(
            RetailSale.created_at < datetime.combine(
                end_date + timedelta(days=1), datetime.min.time()
            )
        )

    top_products = (
        top_products_query
        .group_by(
            RetailSaleItem.product_id,
            RetailSaleItem.product_name
        )
        .order_by(func.sum(RetailSaleItem.quantity).desc())
        .limit(10)
        .all()
    )

    units_sold = sum(
        int(row.quantity_sold or 0) for row in top_products
    )

    return {
        "total_revenue": float(revenue),
        "total_collected": float(collected),
        "outstanding_amount": float(outstanding),
        "total_transactions": len(sales),
        "average_sale_value": (
            float(revenue / len(sales)) if sales else 0
        ),
        "top_products": [
            {
                "product_id": row.product_id,
                "product_name": row.product_name,
                "quantity_sold": int(row.quantity_sold or 0),
                "revenue": float(row.revenue or 0)
            }
            for row in top_products
        ]
    }
# ============================================================
# RETAIL CUSTOMER MANAGEMENT
# ============================================================

class CustomerCreate(BaseModel):
    customer_name: str
    phone: str
    email: Optional[str] = None
    address: Optional[str] = None
    credit_limit: Decimal = Field(default=Decimal("0"), ge=0)


class CustomerUpdate(BaseModel):
    customer_name: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[str] = None
    address: Optional[str] = None
    credit_limit: Optional[Decimal] = Field(default=None, ge=0)


class CustomerPaymentCreate(BaseModel):
    amount: Decimal = Field(gt=0)
    payment_method: str = "CASH"
    description: Optional[str] = None


def customer_response(customer):
    return {
        "id": customer.id,
        "customer_code": customer.customer_code,
        "customer_name": customer.customer_name,
        "phone": customer.phone,
        "email": customer.email,
        "address": customer.address,
        "credit_limit": float(customer.credit_limit or 0),
        "outstanding_balance": float(customer.outstanding_balance or 0),
        "available_credit": float(
            (customer.credit_limit or 0) -
            (customer.outstanding_balance or 0)
        ),
        "is_active": customer.is_active,
        "created_at": customer.created_at
    }


# ---------------- CREATE CUSTOMER ----------------

@app.post("/api/retail/customers")
def create_customer(
    request: CustomerCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_retail_user)
):
    existing = db.query(Customer).filter(
        Customer.phone == request.phone
    ).first()

    if existing:
        raise HTTPException(
            status_code=400,
            detail="Customer phone number already exists"
        )

    customer = Customer(
        customer_code=make_number("CUS"),
        customer_name=request.customer_name,
        phone=request.phone,
        email=request.email,
        address=request.address,
        credit_limit=request.credit_limit,
        outstanding_balance=0
    )

    db.add(customer)
    db.commit()
    db.refresh(customer)

    return customer_response(customer)


# ---------------- LIST CUSTOMERS ----------------

@app.get("/api/retail/customers")
def get_customers(
    search: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_retail_user)
):
    query = db.query(Customer).filter(
        Customer.is_active == True
    )

    if search:
        query = query.filter(
            or_(
                Customer.customer_name.ilike(f"%{search}%"),
                Customer.phone.ilike(f"%{search}%"),
                Customer.customer_code.ilike(f"%{search}%")
            )
        )

    customers = query.order_by(
        Customer.customer_name
    ).all()

    return [customer_response(c) for c in customers]


# ---------------- GET CUSTOMER ----------------

@app.get("/api/retail/customers/{customer_id}")
def get_customer(
    customer_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_retail_user)
):
    customer = db.query(Customer).filter(
        Customer.id == customer_id
    ).first()

    if not customer:
        raise HTTPException(404, "Customer not found")

    return customer_response(customer)


# ---------------- UPDATE CUSTOMER ----------------

@app.put("/api/retail/customers/{customer_id}")
def update_customer(
    customer_id: int,
    request: CustomerUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_retail_user)
):
    customer = db.query(Customer).filter(
        Customer.id == customer_id
    ).first()

    if not customer:
        raise HTTPException(404, "Customer not found")

    data = request.model_dump(exclude_unset=True)

    if "phone" in data and data["phone"]:
        existing = db.query(Customer).filter(
            Customer.phone == data["phone"],
            Customer.id != customer_id
        ).first()

        if existing:
            raise HTTPException(400, "Phone number already exists")

    for key, value in data.items():
        setattr(customer, key, value)

    db.commit()
    db.refresh(customer)

    return customer_response(customer)


# ---------------- DELETE CUSTOMER ----------------

@app.delete("/api/retail/customers/{customer_id}")
def delete_customer(
    customer_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_retail_user)
):
    customer = db.query(Customer).filter(
        Customer.id == customer_id
    ).first()

    if not customer:
        raise HTTPException(404, "Customer not found")

    if customer.outstanding_balance and customer.outstanding_balance > 0:
        raise HTTPException(
            400,
            "Cannot deactivate a customer with outstanding credit"
        )

    customer.is_active = False
    db.commit()

    return {"message": "Customer deactivated successfully"}


# ============================================================
# CUSTOMER CREDIT TRACKING
# ============================================================

# ---------------- RECORD CUSTOMER CREDIT ----------------

@app.post("/api/retail/customers/{customer_id}/credit")
def add_customer_credit(
    customer_id: int,
    request: CustomerPaymentCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_retail_user)
):
    customer = (
        db.query(Customer)
        .filter(Customer.id == customer_id)
        .with_for_update()
        .first()
    )

    if not customer:
        raise HTTPException(404, "Customer not found")

    new_balance = (
        Decimal(str(customer.outstanding_balance or 0))
        + request.amount
    )

    if new_balance > Decimal(str(customer.credit_limit or 0)):
        raise HTTPException(
            400,
            "Customer credit limit exceeded"
        )

    customer.outstanding_balance = new_balance

    transaction = CustomerCreditTransaction(
        customer_id=customer.id,
        transaction_type="CREDIT",
        amount=request.amount,
        description=request.description or "Customer credit added"
    )

    db.add(transaction)
    db.commit()
    db.refresh(customer)

    return {
        "message": "Credit added successfully",
        "customer": customer_response(customer)
    }


# ---------------- RECORD CREDIT PAYMENT ----------------

@app.post("/api/retail/customers/{customer_id}/payments")
def customer_credit_payment(
    customer_id: int,
    request: CustomerPaymentCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_retail_user)
):
    try:
        customer = (
            db.query(Customer)
            .filter(Customer.id == customer_id)
            .with_for_update()
            .first()
        )

        if not customer:
            raise HTTPException(404, "Customer not found")

        outstanding = Decimal(
            str(customer.outstanding_balance or 0)
        )

        if request.amount > outstanding:
            raise HTTPException(
                400,
                "Payment exceeds outstanding balance"
            )

        customer.outstanding_balance = outstanding - request.amount

        transaction = CustomerCreditTransaction(
            customer_id=customer.id,
            transaction_type="PAYMENT",
            amount=request.amount,
            description=(
                f"{request.payment_method.upper()} payment. "
                f"{request.description or ''}"
            )
        )

        db.add(transaction)
        db.commit()
        db.refresh(customer)

        return {
            "message": "Payment recorded successfully",
            "customer": customer_response(customer)
        }

    except Exception:
        db.rollback()
        raise


# ---------------- CUSTOMER CREDIT HISTORY ----------------

@app.get("/api/retail/customers/{customer_id}/credit-history")
def customer_credit_history(
    customer_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_retail_user)
):
    customer = db.query(Customer).filter(
        Customer.id == customer_id
    ).first()

    if not customer:
        raise HTTPException(404, "Customer not found")

    transactions = (
        db.query(CustomerCreditTransaction)
        .filter(
            CustomerCreditTransaction.customer_id == customer_id
        )
        .order_by(CustomerCreditTransaction.created_at.desc())
        .all()
    )

    return [
        {
            "id": t.id,
            "transaction_type": t.transaction_type,
            "amount": float(t.amount),
            "reference": t.reference,
            "description": t.description,
            "created_at": t.created_at
        }
        for t in transactions
    ]


# ---------------- CUSTOMER PURCHASE HISTORY ----------------

@app.get("/api/retail/customers/{customer_id}/purchase-history")
def customer_purchase_history(
    customer_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_retail_user)
):
    customer = db.query(Customer).filter(
        Customer.id == customer_id
    ).first()

    if not customer:
        raise HTTPException(404, "Customer not found")

    sales = (
        db.query(RetailSale)
        .filter(
            RetailSale.customer_phone == customer.phone
        )
        .order_by(RetailSale.created_at.desc())
        .all()
    )

    return [
        retail_sale_response(sale, db)
        for sale in sales
    ]


# ---------------- CREDIT SUMMARY ----------------

@app.get("/api/retail/credit/summary")
def retail_credit_summary(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_retail_user)
):
    customers = db.query(Customer).filter(
        Customer.is_active == True
    ).all()

    total_credit = sum(
        (Decimal(str(c.credit_limit or 0)) for c in customers),
        Decimal("0")
    )

    total_outstanding = sum(
        (Decimal(str(c.outstanding_balance or 0)) for c in customers),
        Decimal("0")
    )

    return {
        "total_customers": len(customers),
        "total_credit_limit": float(total_credit),
        "total_outstanding": float(total_outstanding),
        "available_credit": float(
            total_credit - total_outstanding
        ),
        "customers_with_dues": sum(
            1 for c in customers
            if (c.outstanding_balance or 0) > 0
        )
    }
