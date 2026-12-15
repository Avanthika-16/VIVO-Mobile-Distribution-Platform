import React, { useEffect, useMemo, useState } from "react";
import axios from "axios";

const API = "http://127.0.0.1:8000";

const money = (value) =>
  Number(value || 0).toLocaleString("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  });

const styles = {
  page: { padding: "28px", color: "#e8eaf3", background: "#0b1020", minHeight: "100vh", fontFamily: "Arial, sans-serif" },
  heading: { fontSize: "27px", fontWeight: 700, marginBottom: "6px" },
  muted: { color: "#929bb3", fontSize: "13px" },
  cards: { display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(160px,1fr))", gap: "14px", margin: "24px 0" },
  card: { background: "#151d32", border: "1px solid #27324d", borderRadius: "12px", padding: "18px" },
  panel: { background: "#151d32", border: "1px solid #27324d", borderRadius: "12px", padding: "20px", marginBottom: "20px" },
  input: { background: "#0d1528", color: "#fff", border: "1px solid #35415e", borderRadius: "7px", padding: "11px", width: "100%", boxSizing: "border-box", outline: "none" },
  label: { display: "block", color: "#aeb8d0", fontSize: "12px", marginBottom: "7px" },
  button: { background: "#7655e8", color: "#fff", border: 0, borderRadius: "7px", padding: "10px 15px", cursor: "pointer", fontWeight: 600 },
  secondary: { background: "#263451", color: "#e8eaf3", border: "1px solid #3b4b6d", borderRadius: "7px", padding: "9px 13px", cursor: "pointer" },
  table: { width: "100%", borderCollapse: "collapse", minWidth: "750px" },
  th: { textAlign: "left", color: "#9eabc7", fontSize: "12px", padding: "13px", borderBottom: "1px solid #34405a" },
  td: { padding: "14px 13px", borderBottom: "1px solid #27324a", fontSize: "13px" },
  grid: { display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))", gap: "14px", marginBottom: "15px" },
};

export default function WholesaleOrders() {
  const [token] = useState(localStorage.getItem("vivo_token"));
  const [orders, setOrders] = useState([]);
  const [products, setProducts] = useState([]);
  const [dealers, setDealers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("ALL");
  const [showOrderForm, setShowOrderForm] = useState(false);
  const [showDealerForm, setShowDealerForm] = useState(false);
  const [expandedOrder, setExpandedOrder] = useState(null);

  const [dealerId, setDealerId] = useState("");
  const [discount, setDiscount] = useState(0);
  const [tax, setTax] = useState(0);
  const [notes, setNotes] = useState("");
  const [cart, setCart] = useState([]);

  const [dealerForm, setDealerForm] = useState({
    dealer_code: "",
    dealer_name: "",
    contact_person: "",
    email: "",
    phone: "",
    city: "",
    state: "",
    address: "",
    pincode: "",
    gst_number: "",
    credit_limit: 0,
  });

  const headers = { Authorization: `Bearer ${token}` };

  const loadData = async () => {
    setLoading(true);
    setError("");
    try {
      const [orderRes, productRes, dealerRes] = await Promise.all([
        axios.get(`${API}/api/wholesale/orders`, { headers }),
        axios.get(`${API}/api/products`, { headers }),
        axios.get(`${API}/api/dealers`, { headers }),
      ]);
      setOrders(orderRes.data);
      setProducts(productRes.data);
      setDealers(dealerRes.data);
    } catch (err) {
      setError(err.response?.data?.detail || "Unable to load wholesale orders data.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const filteredOrders = useMemo(() => {
    return orders.filter((order) => {
      const matchesStatus = status === "ALL" || order.order_status === status;
      const text = search.toLowerCase();
      const matchesSearch =
        order.order_number?.toLowerCase().includes(text) ||
        order.dealer_name?.toLowerCase().includes(text) ||
        order.dealer_code?.toLowerCase().includes(text);
      return matchesStatus && matchesSearch;
    });
  }, [orders, status, search]);

  const subtotal = cart.reduce(
    (sum, item) => sum + item.quantity * item.unit_price,
    0
  );
  const grandTotal = Math.max(0, subtotal - Number(discount || 0) + Number(tax || 0));

  const addProduct = (productId) => {
    const product = products.find((p) => p.id === Number(productId));
    if (!product) return;

    setCart((previous) => {
      const existing = previous.find((item) => item.product_id === product.id);
      if (existing) return previous;
      return [
        ...previous,
        {
          product_id: product.id,
          product_name: product.product_name,
          product_code: product.product_code,
          quantity: 1,
          unit_price: Number(product.wholesale_price || 0),
          stock_quantity: Number(product.stock_quantity || 0),
        },
      ];
    });
  };

  const updateQuantity = (productId, quantity) => {
    setCart((previous) =>
      previous.map((item) =>
        item.product_id === productId
          ? { ...item, quantity: Math.max(1, Number(quantity) || 1) }
          : item
      )
    );
  };

  const createOrder = async (event) => {
    event.preventDefault();
    setError("");
    setMessage("");

    if (!dealerId) {
      setError("Please select a dealer.");
      return;
    }
    if (!cart.length) {
      setError("Please add at least one product.");
      return;
    }
    if (Number(discount) > subtotal) {
      setError("Discount cannot exceed the subtotal.");
      return;
    }

    try {
      const payload = {
        dealer_id: Number(dealerId),
        items: cart.map((item) => ({
          product_id: item.product_id,
          quantity: item.quantity,
        })),
        discount: Number(discount || 0),
        tax_amount: Number(tax || 0),
        notes,
      };

      await axios.post(`${API}/api/wholesale/orders`, payload, { headers });

      setMessage("Wholesale order created successfully.");
      setShowOrderForm(false);
      setCart([]);
      setDealerId("");
      setDiscount(0);
      setTax(0);
      setNotes("");
      await loadData();
    } catch (err) {
      setError(err.response?.data?.detail || "Could not create the order.");
    }
  };

  const createDealer = async (event) => {
    event.preventDefault();
    setError("");
    setMessage("");

    try {
      await axios.post(`${API}/api/dealers`, {
        ...dealerForm,
        credit_limit: Number(dealerForm.credit_limit || 0),
      }, { headers });

      setMessage("Dealer added successfully.");
      setShowDealerForm(false);
      setDealerForm({
        dealer_code: "",
        dealer_name: "",
        contact_person: "",
        email: "",
        phone: "",
        city: "",
        state: "",
        address: "",
        pincode: "",
        gst_number: "",
        credit_limit: 0,
      });
      await loadData();
    } catch (err) {
      setError(err.response?.data?.detail || "Could not create dealer.");
    }
  };

  const performAction = async (orderId, action) => {
    setError("");
    setMessage("");

    const actionNames = {
      confirm: "confirm this order",
      complete: "mark this order as completed",
      cancel: "cancel this order",
    };

    if (!window.confirm(`Are you sure you want to ${actionNames[action]}?`)) return;

    try {
      const response = await axios.post(
        `${API}/api/wholesale/orders/${orderId}/${action}`,
        {},
        { headers }
      );
      setMessage(response.data.message || "Order updated successfully.");
      await loadData();
    } catch (err) {
      setError(err.response?.data?.detail || "Unable to update the order.");
    }
  };

  const stat = (title, value) => (
    <div style={styles.card}>
      <div style={styles.muted}>{title}</div>
      <div style={{ fontSize: "25px", fontWeight: 700, marginTop: "9px" }}>{value}</div>
    </div>
  );

  const field = (label, value, onChange, type = "text", required = false) => (
    <div>
      <label style={styles.label}>{label}</label>
      <input
        style={styles.input}
        type={type}
        value={value}
        onChange={onChange}
        required={required}
      />
    </div>
  );

  if (loading) {
    return <div style={styles.page}>Loading wholesale orders...</div>;
  }

  return (
    <div style={styles.page}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px" }}>
        <div>
          <div style={styles.heading}>Wholesale Orders / Sales</div>
          <div style={styles.muted}>Create, manage and track dealer orders.</div>
        </div>
        <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
          <button style={styles.secondary} onClick={() => setShowDealerForm(!showDealerForm)}>+ Add Dealer</button>
          <button style={styles.button} onClick={() => setShowOrderForm(!showOrderForm)}>+ Create Order</button>
        </div>
      </div>

      {error && <div style={{ background: "#512b3b", padding: "12px", borderRadius: "8px", marginTop: "15px", color: "#ffd5df" }}>{String(error)}</div>}
      {message && <div style={{ background: "#174b3e", padding: "12px", borderRadius: "8px", marginTop: "15px", color: "#c5ffe9" }}>{message}</div>}

      <div style={styles.cards}>
        {stat("Total Orders", orders.length)}
        {stat("Pending", orders.filter((o) => o.order_status === "PENDING").length)}
        {stat("Confirmed", orders.filter((o) => o.order_status === "CONFIRMED").length)}
        {stat("Completed", orders.filter((o) => o.order_status === "COMPLETED").length)}
        {stat("Total Order Value", money(orders.reduce((sum, o) => sum + Number(o.grand_total || 0), 0)))}
      </div>

      {showDealerForm && (
        <form style={styles.panel} onSubmit={createDealer}>
          <h3 style={{ marginTop: 0 }}>Register New Dealer</h3>
          <div style={styles.grid}>
            {field("Dealer Code *", dealerForm.dealer_code, (e) => setDealerForm({ ...dealerForm, dealer_code: e.target.value }), "text", true)}
            {field("Dealer Name *", dealerForm.dealer_name, (e) => setDealerForm({ ...dealerForm, dealer_name: e.target.value }), "text", true)}
            {field("Contact Person", dealerForm.contact_person, (e) => setDealerForm({ ...dealerForm, contact_person: e.target.value }))}
            {field("Phone", dealerForm.phone, (e) => setDealerForm({ ...dealerForm, phone: e.target.value }))}
            {field("Email", dealerForm.email, (e) => setDealerForm({ ...dealerForm, email: e.target.value }, "text"))}
            {field("City", dealerForm.city, (e) => setDealerForm({ ...dealerForm, city: e.target.value }))}
            {field("State", dealerForm.state, (e) => setDealerForm({ ...dealerForm, state: e.target.value }))}
            {field("Pincode", dealerForm.pincode, (e) => setDealerForm({ ...dealerForm, pincode: e.target.value }))}
            {field("GST Number", dealerForm.gst_number, (e) => setDealerForm({ ...dealerForm, gst_number: e.target.value }))}
            {field("Credit Limit", dealerForm.credit_limit, (e) => setDealerForm({ ...dealerForm, credit_limit: e.target.value }, "number"))}
          </div>
          <div style={{ marginBottom: "15px" }}>
            <label style={styles.label}>Address</label>
            <textarea style={{ ...styles.input, minHeight: "65px" }} value={dealerForm.address} onChange={(e) => setDealerForm({ ...dealerForm, address: e.target.value })} />
          </div>
          <button style={styles.button} type="submit">Save Dealer</button>
          <button style={{ ...styles.secondary, marginLeft: "10px" }} type="button" onClick={() => setShowDealerForm(false)}>Close</button>
        </form>
      )}

      {showOrderForm && (
        <form style={styles.panel} onSubmit={createOrder}>
          <h3 style={{ marginTop: 0 }}>Create Wholesale Order</h3>

          <div style={styles.grid}>
            <div>
              <label style={styles.label}>Select Dealer *</label>
              <select style={styles.input} value={dealerId} onChange={(e) => setDealerId(e.target.value)} required>
                <option value="">Choose dealer</option>
                {dealers.map((dealer) => (
                  <option key={dealer.id} value={dealer.id}>{dealer.dealer_code} — {dealer.dealer_name}</option>
                ))}
              </select>
              {dealers.length === 0 && <div style={{ ...styles.muted, marginTop: "6px" }}>Add a dealer before creating an order.</div>}
            </div>
            <div>
              <label style={styles.label}>Add Product</label>
              <select style={styles.input} value="" onChange={(e) => addProduct(e.target.value)}>
                <option value="">Choose product</option>
                {products.filter((p) => p.is_active).map((product) => (
                  <option key={product.id} value={product.id}>
                    {product.product_name} — {product.product_code}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div style={{ overflowX: "auto", marginTop: "15px" }}>
            <table style={styles.table}>
              <thead>
                <tr>
                  <th style={styles.th}>Product</th>
                  <th style={styles.th}>Available Stock</th>
                  <th style={styles.th}>Unit Price</th>
                  <th style={styles.th}>Quantity</th>
                  <th style={styles.th}>Amount</th>
                  <th style={styles.th}>Action</th>
                </tr>
              </thead>
              <tbody>
                {cart.map((item) => (
                  <tr key={item.product_id}>
                    <td style={styles.td}>{item.product_name}<div style={styles.muted}>{item.product_code}</div></td>
                    <td style={styles.td}>{item.stock_quantity}</td>
                    <td style={styles.td}>{money(item.unit_price)}</td>
                    <td style={styles.td}>
                      <input style={{ ...styles.input, width: "85px" }} type="number" min="1" value={item.quantity} onChange={(e) => updateQuantity(item.product_id, e.target.value)} />
                    </td>
                    <td style={styles.td}>{money(item.quantity * item.unit_price)}</td>
                    <td style={styles.td}>
                      <button type="button" style={styles.secondary} onClick={() => setCart(cart.filter((p) => p.product_id !== item.product_id))}>Remove</button>
                    </td>
                  </tr>
                ))}
                {cart.length === 0 && <tr><td style={styles.td} colSpan="6">No products added yet.</td></tr>}
              </tbody>
            </table>
          </div>

          <div style={styles.grid}>
            {field("Discount", discount, (e) => setDiscount(e.target.value), "number")}
            {field("Tax Amount", tax, (e) => setTax(e.target.value), "number")}
          </div>

          <div style={{ marginBottom: "15px" }}>
            <label style={styles.label}>Order Notes</label>
            <textarea style={{ ...styles.input, minHeight: "65px" }} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>

          <div style={{ background: "#0d1528", padding: "16px", borderRadius: "9px", marginBottom: "16px", maxWidth: "360px", marginLeft: "auto" }}>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "8px" }}><span>Subtotal</span><strong>{money(subtotal)}</strong></div>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "8px" }}><span>Discount</span><strong>{money(discount)}</strong></div>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "8px" }}><span>Tax</span><strong>{money(tax)}</strong></div>
            <hr style={{ borderColor: "#35415e" }} />
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "18px" }}><strong>Grand Total</strong><strong>{money(grandTotal)}</strong></div>
          </div>

          <button style={styles.button} type="submit" disabled={!dealers.length || !cart.length}>Create Order</button>
          <button style={{ ...styles.secondary, marginLeft: "10px" }} type="button" onClick={() => setShowOrderForm(false)}>Close</button>
        </form>
      )}

      <div style={styles.panel}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px", marginBottom: "18px" }}>
          <h3 style={{ margin: 0 }}>Order Records</h3>
          <button style={styles.secondary} onClick={loadData}>Refresh</button>
        </div>

        <div style={styles.grid}>
          <input style={styles.input} placeholder="Search order number or dealer..." value={search} onChange={(e) => setSearch(e.target.value)} />
          <select style={styles.input} value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="ALL">All Statuses</option>
            <option value="PENDING">Pending</option>
            <option value="CONFIRMED">Confirmed</option>
            <option value="COMPLETED">Completed</option>
            <option value="CANCELLED">Cancelled</option>
          </select>
        </div>

        <div style={{ overflowX: "auto" }}>
          <table style={styles.table}>
            <thead>
              <tr>
                <th style={styles.th}>Order Number</th>
                <th style={styles.th}>Dealer</th>
                <th style={styles.th}>Date</th>
                <th style={styles.th}>Items</th>
                <th style={styles.th}>Total</th>
                <th style={styles.th}>Status</th>
                <th style={styles.th}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredOrders.map((order) => (
                <React.Fragment key={order.id}>
                  <tr>
                    <td style={styles.td}>
                      <button style={{ background: "none", border: 0, color: "#a995ff", cursor: "pointer" }} onClick={() => setExpandedOrder(expandedOrder === order.id ? null : order.id)}>
                        {order.order_number}
                      </button>
                    </td>
                    <td style={styles.td}>{order.dealer_name}<div style={styles.muted}>{order.dealer_code}</div></td>
                    <td style={styles.td}>{order.created_at ? new Date(order.created_at).toLocaleDateString("en-IN") : "—"}</td>
                    <td style={styles.td}>{order.items?.length || 0}</td>
                    <td style={styles.td}>{money(order.grand_total)}</td>
                    <td style={styles.td}>
                      <span style={{ background: order.order_status === "COMPLETED" ? "#174b3e" : order.order_status === "CONFIRMED" ? "#183c61" : order.order_status === "CANCELLED" ? "#512b3b" : "#51431f", padding: "5px 9px", borderRadius: "20px", fontSize: "11px" }}>
                        {order.order_status}
                      </span>
                    </td>
                    <td style={styles.td}>
                      <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                        {order.order_status === "PENDING" && <>
                          <button style={styles.button} onClick={() => performAction(order.id, "confirm")}>Confirm</button>
                          <button style={styles.secondary} onClick={() => performAction(order.id, "cancel")}>Cancel</button>
                        </>}
                        {order.order_status === "CONFIRMED" && (
                          <button style={styles.button} onClick={() => performAction(order.id, "complete")}>Complete</button>
                        )}
                        {["COMPLETED", "CANCELLED"].includes(order.order_status) && <span style={styles.muted}>No actions</span>}
                      </div>
                    </td>
                  </tr>
                  {expandedOrder === order.id && (
                    <tr>
                      <td colSpan="7" style={{ ...styles.td, background: "#0d1528" }}>
                        <strong>Order Items</strong>
                        {(order.items || []).map((item) => (
                          <div key={item.id} style={{ display: "flex", justifyContent: "space-between", padding: "9px 0", borderBottom: "1px solid #27324a", gap: "15px" }}>
                            <span>{item.product_name} ({item.product_code}) × {item.quantity}</span>
                            <strong>{money(item.line_total)}</strong>
                          </div>
                        ))}
                        {order.notes && <p style={styles.muted}>Notes: {order.notes}</p>}
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              ))}
              {filteredOrders.length === 0 && <tr><td style={styles.td} colSpan="7">No orders found.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}