from sqlalchemy import (
    Column,
    Integer,
    String,
    Boolean,
    DateTime,
    Numeric,
    ForeignKey,
    Text,
    UniqueConstraint,
)
from sqlalchemy.sql import func
from app.database import Base


# =====================================
# USER MODEL
# =====================================

class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String(100), unique=True, nullable=False)
    email = Column(String(150), unique=True, nullable=False)
    hashed_password = Column(String(255), nullable=False)
    role = Column(String(30), nullable=False)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())


# =====================================
# PRODUCT MODEL
# =====================================

class Product(Base):
    __tablename__ = "products"

    id = Column(Integer, primary_key=True, index=True)
    product_code = Column(String(100), unique=True, nullable=False)
    product_name = Column(String(200), nullable=False)
    category = Column(String(100), nullable=False)
    description = Column(Text, nullable=True)

    wholesale_price = Column(Numeric(12, 2), nullable=False)
    retail_price = Column(Numeric(12, 2), nullable=False)

    stock_quantity = Column(Integer, default=0)
    reorder_level = Column(Integer, default=10)

    is_active = Column(Boolean, default=True)

    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now()
    )


# =====================================
# STOCK MOVEMENT MODEL
# =====================================

class StockMovement(Base):
    __tablename__ = "stock_movements"

    id = Column(Integer, primary_key=True, index=True)

    product_id = Column(Integer, ForeignKey("products.id"), nullable=False)

    movement_type = Column(String(30), nullable=False)
    quantity = Column(Integer, nullable=False)

    previous_stock = Column(Integer, nullable=False)
    new_stock = Column(Integer, nullable=False)

    reference = Column(String(150), nullable=True)
    notes = Column(Text, nullable=True)

    performed_by = Column(Integer, ForeignKey("users.id"), nullable=True)

    created_at = Column(DateTime(timezone=True), server_default=func.now())


# =====================================
# DEALER MODEL
# =====================================

class Dealer(Base):
    __tablename__ = "dealers"

    id = Column(Integer, primary_key=True, index=True)

    dealer_code = Column(String(100), unique=True, nullable=False)
    dealer_name = Column(String(200), nullable=False)

    contact_person = Column(String(150), nullable=True)
    email = Column(String(150), nullable=True)
    phone = Column(String(30), nullable=True)

    address = Column(Text, nullable=True)
    city = Column(String(100), nullable=True)
    state = Column(String(100), nullable=True)
    pincode = Column(String(20), nullable=True)

    gst_number = Column(String(50), nullable=True)

    credit_limit = Column(Numeric(14, 2), default=0)
    outstanding_balance = Column(Numeric(14, 2), default=0)

    is_active = Column(Boolean, default=True)

    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now()
    )


# =====================================
# WHOLESALE ORDER MODEL
# =====================================

class WholesaleOrder(Base):
    __tablename__ = "wholesale_orders"

    id = Column(Integer, primary_key=True, index=True)

    order_number = Column(String(100), unique=True, nullable=False)

    dealer_id = Column(Integer, ForeignKey("dealers.id"), nullable=False)

    order_status = Column(String(30), default="PENDING")

    subtotal = Column(Numeric(14, 2), default=0)
    discount = Column(Numeric(14, 2), default=0)
    tax_amount = Column(Numeric(14, 2), default=0)
    grand_total = Column(Numeric(14, 2), default=0)

    notes = Column(Text, nullable=True)

    created_by = Column(Integer, ForeignKey("users.id"), nullable=True)

    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now()
    )


# =====================================
# WHOLESALE ORDER ITEMS
# =====================================

class WholesaleOrderItem(Base):
    __tablename__ = "wholesale_order_items"

    id = Column(Integer, primary_key=True, index=True)

    order_id = Column(
        Integer,
        ForeignKey("wholesale_orders.id"),
        nullable=False
    )

    product_id = Column(Integer, ForeignKey("products.id"), nullable=False)

    product_code = Column(String(100), nullable=False)
    product_name = Column(String(200), nullable=False)

    quantity = Column(Integer, nullable=False)
    unit_price = Column(Numeric(12, 2), nullable=False)
    line_total = Column(Numeric(14, 2), nullable=False)

    created_at = Column(DateTime(timezone=True), server_default=func.now())


# =====================================
# BULK PURCHASE MODEL
# =====================================

class BulkPurchase(Base):
    __tablename__ = "bulk_purchases"

    id = Column(Integer, primary_key=True, index=True)

    purchase_number = Column(String(100), unique=True, nullable=False)

    supplier_name = Column(String(200), nullable=False)
    supplier_contact = Column(String(100), nullable=True)
    supplier_invoice = Column(String(100), nullable=True)

    purchase_date = Column(DateTime(timezone=True), server_default=func.now())

    subtotal = Column(Numeric(14, 2), default=0)
    tax_amount = Column(Numeric(14, 2), default=0)
    grand_total = Column(Numeric(14, 2), default=0)

    payment_status = Column(String(30), default="UNPAID")
    notes = Column(Text, nullable=True)

    created_by = Column(Integer, ForeignKey("users.id"), nullable=True)

    created_at = Column(DateTime(timezone=True), server_default=func.now())


# =====================================
# BULK PURCHASE ITEMS
# =====================================

class BulkPurchaseItem(Base):
    __tablename__ = "bulk_purchase_items"

    id = Column(Integer, primary_key=True, index=True)

    purchase_id = Column(
        Integer,
        ForeignKey("bulk_purchases.id"),
        nullable=False
    )

    product_id = Column(Integer, ForeignKey("products.id"), nullable=False)

    product_code = Column(String(100), nullable=False)
    product_name = Column(String(200), nullable=False)

    quantity = Column(Integer, nullable=False)
    unit_cost = Column(Numeric(12, 2), nullable=False)
    line_total = Column(Numeric(14, 2), nullable=False)


# =====================================
# WHOLESALE INVOICE MODEL
# =====================================

class WholesaleInvoice(Base):
    __tablename__ = "wholesale_invoices"

    id = Column(Integer, primary_key=True, index=True)

    invoice_number = Column(String(100), unique=True, nullable=False)

    order_id = Column(
        Integer,
        ForeignKey("wholesale_orders.id"),
        unique=True,
        nullable=False
    )

    dealer_id = Column(Integer, ForeignKey("dealers.id"), nullable=False)

    invoice_date = Column(DateTime(timezone=True), server_default=func.now())
    due_date = Column(DateTime(timezone=True), nullable=True)

    subtotal = Column(Numeric(14, 2), default=0)
    discount = Column(Numeric(14, 2), default=0)
    tax_amount = Column(Numeric(14, 2), default=0)
    grand_total = Column(Numeric(14, 2), default=0)

    amount_paid = Column(Numeric(14, 2), default=0)
    balance_due = Column(Numeric(14, 2), default=0)

    invoice_status = Column(String(30), default="UNPAID")

    notes = Column(Text, nullable=True)

    created_by = Column(Integer, ForeignKey("users.id"), nullable=True)

    created_at = Column(DateTime(timezone=True), server_default=func.now())


# =====================================
# DEALER PAYMENT MODEL
# =====================================

class DealerPayment(Base):
    __tablename__ = "dealer_payments"

    id = Column(Integer, primary_key=True, index=True)

    payment_reference = Column(String(100), unique=True, nullable=False)

    dealer_id = Column(Integer, ForeignKey("dealers.id"), nullable=False)

    invoice_id = Column(
        Integer,
        ForeignKey("wholesale_invoices.id"),
        nullable=True
    )

    amount = Column(Numeric(14, 2), nullable=False)

    payment_method = Column(String(50), nullable=False)
    payment_date = Column(DateTime(timezone=True), server_default=func.now())

    transaction_reference = Column(String(150), nullable=True)
    notes = Column(Text, nullable=True)

    recorded_by = Column(Integer, ForeignKey("users.id"), nullable=True)


# =====================================
# DEALER CREDIT TRANSACTION MODEL
# =====================================

class DealerCreditTransaction(Base):
    __tablename__ = "dealer_credit_transactions"

    id = Column(Integer, primary_key=True, index=True)

    dealer_id = Column(Integer, ForeignKey("dealers.id"), nullable=False)

    transaction_type = Column(String(30), nullable=False)
    reference = Column(String(150), nullable=True)

    debit = Column(Numeric(14, 2), default=0)
    credit = Column(Numeric(14, 2), default=0)

    balance_after = Column(Numeric(14, 2), default=0)

    description = Column(Text, nullable=True)

    created_at = Column(DateTime(timezone=True), server_default=func.now())
    created_by = Column(Integer, ForeignKey("users.id"), nullable=True)


# =====================================
# RETAIL SALES MODEL
# =====================================

class RetailSale(Base):
    __tablename__ = "retail_sales"

    id = Column(Integer, primary_key=True, index=True)

    sale_number = Column(String(100), unique=True, nullable=False)

    customer_name = Column(String(200), nullable=True)
    customer_phone = Column(String(30), nullable=True)

    subtotal = Column(Numeric(14, 2), default=0)
    discount = Column(Numeric(14, 2), default=0)
    tax_amount = Column(Numeric(14, 2), default=0)
    grand_total = Column(Numeric(14, 2), default=0)

    amount_paid = Column(Numeric(14, 2), default=0)
    balance_due = Column(Numeric(14, 2), default=0)

    payment_method = Column(String(50), nullable=False)
    payment_status = Column(String(30), default="PAID")

    sale_status = Column(String(30), default="COMPLETED")

    notes = Column(Text, nullable=True)

    created_by = Column(Integer, ForeignKey("users.id"), nullable=True)

    created_at = Column(DateTime(timezone=True), server_default=func.now())


# =====================================
# RETAIL SALE ITEMS MODEL
# =====================================

class RetailSaleItem(Base):
    __tablename__ = "retail_sale_items"

    id = Column(Integer, primary_key=True, index=True)

    sale_id = Column(
        Integer,
        ForeignKey("retail_sales.id"),
        nullable=False
    )

    product_id = Column(
        Integer,
        ForeignKey("products.id"),
        nullable=False
    )

    product_code = Column(String(100), nullable=False)
    product_name = Column(String(200), nullable=False)

    quantity = Column(Integer, nullable=False)

    unit_price = Column(Numeric(12, 2), nullable=False)
    line_total = Column(Numeric(14, 2), nullable=False)

    created_at = Column(DateTime(timezone=True), server_default=func.now())
    # =====================================================
# RETAIL CUSTOMER MANAGEMENT
# =====================================================

class Customer(Base):
    __tablename__ = "customers"

    id = Column(Integer, primary_key=True, index=True)
    customer_code = Column(String(50), unique=True, nullable=False)
    customer_name = Column(String(200), nullable=False)
    phone = Column(String(30), unique=True, nullable=False)
    email = Column(String(150), nullable=True)
    address = Column(Text, nullable=True)

    credit_limit = Column(Numeric(14, 2), default=0)
    outstanding_balance = Column(Numeric(14, 2), default=0)

    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class CustomerCreditTransaction(Base):
    __tablename__ = "customer_credit_transactions"

    id = Column(Integer, primary_key=True, index=True)
    customer_id = Column(Integer, ForeignKey("customers.id"), nullable=False)

    transaction_type = Column(String(30), nullable=False)
    amount = Column(Numeric(14, 2), nullable=False)

    reference = Column(String(100), nullable=True)
    description = Column(Text, nullable=True)

    created_at = Column(DateTime(timezone=True), server_default=func.now())
    