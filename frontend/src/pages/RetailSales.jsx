
import { useEffect, useMemo, useState } from "react";
import axios from "axios";
import {
  Search, ShoppingCart, Plus, Minus, Trash2, X, Receipt,
  RefreshCw, CreditCard, Banknote, Smartphone, Eye,
  Ban, Package, User, CheckCircle, AlertCircle
} from "lucide-react";
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis,
  Tooltip, CartesianGrid
} from "recharts";
import "./RetailModules.css";

const API = "http://127.0.0.1:8000";
const money = (v) => `₹${Number(v || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const token = () => localStorage.getItem("vivo_token");
const auth = () => ({ Authorization: `Bearer ${token()}` });

const getArray = (data) => Array.isArray(data) ? data : data?.items || data?.results || data?.sales || data?.products || [];

export default function RetailSales() {
  const [products, setProducts] = useState([]);
  const [sales, setSales] = useState([]);
  const [cart, setCart] = useState([]);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [discount, setDiscount] = useState(0);
  const [taxRate, setTaxRate] = useState(0);
  const [amountPaid, setAmountPaid] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("Cash");
  const [notes, setNotes] = useState("");
  const [activeTab, setActiveTab] = useState("pos");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [selectedSale, setSelectedSale] = useState(null);
  const [showCheckout, setShowCheckout] = useState(false);

  const fetchData = async () => {
    setLoading(true);
    setError("");
    try {
      const [p, s] = await Promise.all([
        axios.get(`${API}/api/retail/products`, { headers: auth() }),
        axios.get(`${API}/api/retail/sales`, { headers: auth() })
      ]);
      setProducts(getArray(p.data));
      setSales(getArray(s.data));
    } catch (e) {
      setError(e.response?.data?.detail || "Unable to load retail data. Check your backend connection.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchData(); }, []);

  const categories = useMemo(
    () => ["All", ...new Set(products.map(p => p.category).filter(Boolean))],
    [products]
  );

  const filteredProducts = products.filter(p => {
    const q = search.toLowerCase();
    const matches = `${p.product_name} ${p.product_code} ${p.category}`.toLowerCase().includes(q);
    return matches && (category === "All" || p.category === category);
  });

  const subtotal = cart.reduce((sum, item) => sum + item.unit_price * item.quantity, 0);
  const discountAmount = Math.min(Math.max(Number(discount) || 0, 0), subtotal);
  const taxableAmount = Math.max(0, subtotal - discountAmount);
  const taxAmount = taxableAmount * (Math.max(0, Number(taxRate) || 0) / 100);
  const total = taxableAmount + taxAmount;
  const paid = Math.min(Math.max(Number(amountPaid) || 0, 0), total);
  const balance = Math.max(0, total - paid);

  const addToCart = (product) => {
    if (Number(product.stock_quantity) <= 0) {
      setError(`${product.product_name} is out of stock.`);
      return;
    }
    setError("");
    setCart(current => {
      const existing = current.find(x => x.product_id === product.id);
      if (existing) {
        if (existing.quantity >= Number(product.stock_quantity)) {
          setError("You cannot add more than the available stock.");
          return current;
        }
        return current.map(x => x.product_id === product.id ? { ...x, quantity: x.quantity + 1 } : x);
      }
      return [...current, {
        product_id: product.id,
        product_name: product.product_name,
        product_code: product.product_code,
        unit_price: Number(product.retail_price || 0),
        quantity: 1,
        stock_quantity: Number(product.stock_quantity || 0)
      }];
    });
  };

  const changeQuantity = (id, amount) => {
    setCart(current => current.map(item => {
      if (item.product_id !== id) return item;
      const next = Math.min(item.stock_quantity, Math.max(1, item.quantity + amount));
      return { ...item, quantity: next };
    }));
  };

  const updateQuantity = (id, value) => {
    const qty = Math.max(1, Number(value) || 1);
    setCart(current => current.map(item =>
      item.product_id === id
        ? { ...item, quantity: Math.min(qty, item.stock_quantity) }
        : item
    ));
  };

  const removeItem = (id) => setCart(current => current.filter(x => x.product_id !== id));

  const resetSale = () => {
    setCart([]);
    setCustomerName("");
    setCustomerPhone("");
    setDiscount(0);
    setTaxRate(0);
    setAmountPaid("");
    setPaymentMethod("Cash");
    setNotes("");
    setShowCheckout(false);
  };

  const completeSale = async () => {
    if (!cart.length) return setError("Add at least one product to the cart.");
    if (Number(amountPaid || 0) > total) return setError("Amount paid cannot exceed the total.");
    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const payload = {
        customer_name: customerName.trim() || "Walk-in Customer",
        customer_phone: customerPhone.trim(),
        discount: Number(discountAmount.toFixed(2)),
        tax_amount: Number(taxAmount.toFixed(2)),
        amount_paid: Number(paid.toFixed(2)),
        payment_method: paymentMethod,
        notes,
        items: cart.map(item => ({
          product_id: item.product_id,
          quantity: item.quantity
        }))
      };

      const response = await axios.post(`${API}/api/retail/sales`, payload, { headers: auth() });
      const saleNumber = response.data?.sale_number || response.data?.sale?.sale_number || "";
      setSuccess(`Sale completed successfully${saleNumber ? ` — ${saleNumber}` : ""}.`);
      resetSale();
      await fetchData();
      setActiveTab("history");
    } catch (e) {
      setError(e.response?.data?.detail || "Unable to complete sale. Please verify stock and payment details.");
    } finally {
      setSaving(false);
    }
  };

  const viewSale = async (sale) => {
    try {
      const id = sale.id || sale.sale_id;
      const response = await axios.get(`${API}/api/retail/sales/${id}`, { headers: auth() });
      setSelectedSale(response.data);
    } catch {
      setSelectedSale(sale);
    }
  };

  const cancelSale = async (sale) => {
    if (!window.confirm(`Cancel sale ${sale.sale_number || `#${sale.id}`}? This may restore the stock.`)) return;
    try {
      await axios.post(`${API}/api/retail/sales/${sale.id}/cancel`, {}, { headers: auth() });
      setSuccess("Sale cancelled successfully.");
      await fetchData();
      setSelectedSale(null);
    } catch (e) {
      setError(e.response?.data?.detail || "Unable to cancel this sale.");
    }
  };

  const todaySales = sales.filter(s => {
    const d = new Date(s.created_at);
    return !Number.isNaN(d.getTime()) && d.toDateString() === new Date().toDateString();
  });
  const todayRevenue = todaySales
    .filter(s => (s.sale_status || "completed").toLowerCase() !== "cancelled")
    .reduce((sum, s) => sum + Number(s.grand_total || 0), 0);
  const todayCollected = todaySales.reduce((sum, s) => sum + Number(s.amount_paid || 0), 0);

  const chartData = Object.values(sales.reduce((acc, sale) => {
    const date = sale.created_at ? new Date(sale.created_at).toLocaleDateString("en-IN", { day: "2-digit", month: "short" }) : "Unknown";
    if (!acc[date]) acc[date] = { date, revenue: 0 };
    if ((sale.sale_status || "").toLowerCase() !== "cancelled") acc[date].revenue += Number(sale.grand_total || 0);
    return acc;
  }, {})).slice(-7);

  return (
    <div className="retail-module">
      <div className="retail-page-heading">
        <div>
          <div className="retail-eyebrow">RETAIL OPERATIONS</div>
          <h1>Retail Sales</h1>
          <p>Point of sale, checkout and transaction management.</p>
        </div>
        <button className="rm-btn rm-btn-secondary" onClick={fetchData}><RefreshCw size={16}/> Refresh</button>
      </div>

      <div className="rm-kpis">
        <div className="rm-kpi"><span>Today's Sales</span><strong>{todaySales.length}</strong><small>Transactions today</small></div>
        <div className="rm-kpi"><span>Today's Revenue</span><strong>{money(todayRevenue)}</strong><small>Completed sales</small></div>
        <div className="rm-kpi"><span>Amount Collected</span><strong>{money(todayCollected)}</strong><small>Payments received</small></div>
        <div className="rm-kpi"><span>Products Available</span><strong>{products.length}</strong><small>In retail catalogue</small></div>
      </div>

      <div className="rm-tabs">
        <button className={activeTab === "pos" ? "active" : ""} onClick={() => setActiveTab("pos")}><ShoppingCart size={16}/> Point of Sale</button>
        <button className={activeTab === "history" ? "active" : ""} onClick={() => setActiveTab("history")}><Receipt size={16}/> Sales History</button>
      </div>

      {error && <div className="rm-alert error"><AlertCircle size={17}/>{String(error)}</div>}
      {success && <div className="rm-alert success"><CheckCircle size={17}/>{success}<button onClick={() => setSuccess("")}><X size={15}/></button></div>}

      {activeTab === "pos" && (
        <div className="rm-pos-layout">
          <section className="rm-panel rm-catalogue">
            <div className="rm-panel-heading">
              <div><h2>Product Catalogue</h2><p>Select products to add to the sale.</p></div>
              <span className="rm-count">{filteredProducts.length} products</span>
            </div>
            <div className="rm-filter-row">
              <div className="rm-search"><Search size={17}/><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search product name or code..."/></div>
              <select value={category} onChange={e => setCategory(e.target.value)}>
                {categories.map(c => <option key={c}>{c}</option>)}
              </select>
            </div>
            {loading ? <div className="rm-empty">Loading products...</div> : (
              <div className="rm-product-grid">
                {filteredProducts.map(product => (
                  <button className="rm-product-tile" key={product.id} onClick={() => addToCart(product)} disabled={Number(product.stock_quantity) <= 0}>
                    <div className="rm-product-icon"><Package size={24}/></div>
                    <div className="rm-product-name">{product.product_name}</div>
                    <small>{product.product_code} · {product.category}</small>
                    <strong>{money(product.retail_price)}</strong>
                    <span className={Number(product.stock_quantity) <= Number(product.reorder_level) ? "rm-stock low" : "rm-stock"}>
                      {Number(product.stock_quantity) <= 0 ? "Out of stock" : `${product.stock_quantity} in stock`}
                    </span>
                    <span className="rm-add-product"><Plus size={14}/> Add to cart</span>
                  </button>
                ))}
                {!filteredProducts.length && <div className="rm-empty">No products match your search.</div>}
              </div>
            )}
          </section>

          <aside className="rm-panel rm-cart">
            <div className="rm-panel-heading">
              <div><h2>Current Sale</h2><p>{cart.length} line items</p></div>
              <ShoppingCart size={21}/>
            </div>

            <div className="rm-customer-fields">
              <label>Customer Name<input value={customerName} onChange={e => setCustomerName(e.target.value)} placeholder="Walk-in customer"/></label>
              <label>Phone Number<input value={customerPhone} onChange={e => setCustomerPhone(e.target.value)} placeholder="Customer phone"/></label>
            </div>

            <div className="rm-cart-items">
              {!cart.length ? <div className="rm-empty"><ShoppingCart size={30}/><p>Your cart is empty.</p><small>Select products to start a sale.</small></div> :
                cart.map(item => (
                  <div className="rm-cart-item" key={item.product_id}>
                    <div className="rm-cart-item-info"><strong>{item.product_name}</strong><small>{money(item.unit_price)} each</small></div>
                    <div className="rm-quantity">
                      <button onClick={() => changeQuantity(item.product_id, -1)}><Minus size={13}/></button>
                      <input type="number" min="1" max={item.stock_quantity} value={item.quantity} onChange={e => updateQuantity(item.product_id, e.target.value)}/>
                      <button onClick={() => changeQuantity(item.product_id, 1)}><Plus size={13}/></button>
                    </div>
                    <strong>{money(item.unit_price * item.quantity)}</strong>
                    <button className="rm-icon-danger" onClick={() => removeItem(item.product_id)}><Trash2 size={15}/></button>
                  </div>
                ))
              }
            </div>

            <div className="rm-cart-adjustments">
              <label>Discount (₹)<input type="number" min="0" max={subtotal} value={discount} onChange={e => setDiscount(e.target.value)}/></label>
              <label>Tax (%)<input type="number" min="0" max="100" value={taxRate} onChange={e => setTaxRate(e.target.value)}/></label>
            </div>

            <div className="rm-total-lines">
              <div><span>Subtotal</span><strong>{money(subtotal)}</strong></div>
              <div><span>Discount</span><strong className="rm-green">− {money(discountAmount)}</strong></div>
              <div><span>Tax</span><strong>{money(taxAmount)}</strong></div>
              <div className="grand"><span>Grand Total</span><strong>{money(total)}</strong></div>
            </div>

            <div className="rm-cart-actions">
              <button className="rm-btn rm-btn-secondary" onClick={resetSale} disabled={!cart.length}>Clear Cart</button>
              <button className="rm-btn rm-btn-primary" onClick={() => setShowCheckout(true)} disabled={!cart.length}>Proceed to Payment <Receipt size={16}/></button>
            </div>
          </aside>
        </div>
      )}

      {activeTab === "history" && (
        <div className="rm-panel">
          <div className="rm-panel-heading"><div><h2>Sales Transactions</h2><p>Review, inspect and cancel sales.</p></div><span className="rm-count">{sales.length} records</span></div>
          <div className="rm-table-wrap">
            <table className="rm-table">
              <thead><tr><th>Sale Number</th><th>Customer</th><th>Date</th><th>Total</th><th>Paid</th><th>Balance</th><th>Payment</th><th>Status</th><th>Actions</th></tr></thead>
              <tbody>
                {sales.map(s => <tr key={s.id}>
                  <td><strong>{s.sale_number || `#${s.id}`}</strong></td>
                  <td>{s.customer_name || "Walk-in Customer"}<small>{s.customer_phone || ""}</small></td>
                  <td>{s.created_at ? new Date(s.created_at).toLocaleString("en-IN") : "—"}</td>
                  <td>{money(s.grand_total)}</td><td>{money(s.amount_paid)}</td><td>{money(s.balance_due)}</td>
                  <td>{s.payment_method || "—"}</td>
                  <td><span className={`rm-status ${(s.sale_status || "completed").toLowerCase()}`}>{s.sale_status || "Completed"}</span></td>
                  <td><div className="rm-actions">
                    <button title="View sale" onClick={() => viewSale(s)}><Eye size={15}/></button>
                    {(s.sale_status || "").toLowerCase() !== "cancelled" && <button title="Cancel sale" className="danger" onClick={() => cancelSale(s)}><Ban size={15}/></button>}
                  </div></td>
                </tr>)}
                {!sales.length && <tr><td colSpan="9" className="rm-empty">No sales recorded yet.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {showCheckout && (
        <div className="rm-overlay">
          <div className="rm-modal">
            <div className="rm-modal-heading"><div><h2>Complete Checkout</h2><p>Confirm payment details for this sale.</p></div><button onClick={() => setShowCheckout(false)}><X/></button></div>
            <div className="rm-checkout-total"><span>Amount Due</span><strong>{money(total)}</strong></div>
            <label>Payment Method
              <select value={paymentMethod} onChange={e => setPaymentMethod(e.target.value)}>
                <option>Cash</option><option>UPI</option><option>Card</option><option>Bank Transfer</option><option>Credit</option>
              </select>
            </label>
            <label>Amount Received (₹)<input type="number" min="0" max={total} step="0.01" value={amountPaid} onChange={e => setAmountPaid(e.target.value)} placeholder={total.toFixed(2)}/></label>
            <label>Notes<textarea value={notes} onChange={e => setNotes(e.target.value)} placeholder="Optional sale notes"/></label>
            <div className="rm-payment-summary"><div><span>Received</span><strong>{money(paid)}</strong></div><div><span>Balance Due</span><strong>{money(balance)}</strong></div></div>
            <div className="rm-modal-actions">
              <button className="rm-btn rm-btn-secondary" onClick={() => setShowCheckout(false)}>Back</button>
              <button className="rm-btn rm-btn-primary" onClick={completeSale} disabled={saving}>{saving ? "Processing..." : "Confirm Sale"} <CheckCircle size={16}/></button>
            </div>
            <small className="rm-help">The backend calculates the final sale amount and updates stock.</small>
          </div>
        </div>
      )}

      {selectedSale && (
        <div className="rm-overlay">
          <div className="rm-modal rm-wide-modal">
            <div className="rm-modal-heading"><div><h2>Sale Details</h2><p>{selectedSale.sale_number || `Sale #${selectedSale.id}`}</p></div><button onClick={() => setSelectedSale(null)}><X/></button></div>
            <div className="rm-detail-grid">
              <div><small>Customer</small><strong>{selectedSale.customer_name || "Walk-in Customer"}</strong></div>
              <div><small>Phone</small><strong>{selectedSale.customer_phone || "—"}</strong></div>
              <div><small>Date</small><strong>{selectedSale.created_at ? new Date(selectedSale.created_at).toLocaleString("en-IN") : "—"}</strong></div>
              <div><small>Payment Status</small><strong>{selectedSale.payment_status || "—"}</strong></div>
            </div>
            <div className="rm-table-wrap"><table className="rm-table"><thead><tr><th>Product</th><th>Qty</th><th>Unit Price</th><th>Total</th></tr></thead><tbody>
              {(selectedSale.items || selectedSale.sale_items || []).map((item, i) => <tr key={item.id || i}><td>{item.product_name}</td><td>{item.quantity}</td><td>{money(item.unit_price)}</td><td>{money(item.line_total || item.quantity * item.unit_price)}</td></tr>)}
            </tbody></table></div>
            <div className="rm-total-lines"><div><span>Grand Total</span><strong>{money(selectedSale.grand_total)}</strong></div><div><span>Paid</span><strong>{money(selectedSale.amount_paid)}</strong></div><div><span>Balance</span><strong>{money(selectedSale.balance_due)}</strong></div></div>
            <div className="rm-modal-actions"><button className="rm-btn rm-btn-secondary" onClick={() => setSelectedSale(null)}>Close</button></div>
          </div>
        </div>
      )}
    </div>
  );
}
