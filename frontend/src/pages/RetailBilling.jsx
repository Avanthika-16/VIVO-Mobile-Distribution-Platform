
import { useEffect, useMemo, useState } from "react";
import axios from "axios";
import { Search, RefreshCw, Printer, Receipt, Eye, X, Download, FileText } from "lucide-react";
import "./RetailModules.css";

const API = "http://127.0.0.1:8000";
const auth = () => ({ Authorization: `Bearer ${localStorage.getItem("vivo_token")}` });
const money = v => `₹${Number(v || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const arr = d => Array.isArray(d) ? d : d?.items || d?.results || d?.sales || [];

export default function RetailBilling() {
  const [sales, setSales] = useState([]);
  const [selected, setSelected] = useState(null);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("All");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadSales = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await axios.get(`${API}/api/retail/sales`, { headers: auth() });
      setSales(arr(res.data));
    } catch (e) {
      setError(e.response?.data?.detail || "Unable to load invoices.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadSales(); }, []);

  const invoices = useMemo(() => sales.filter(s => {
    const q = search.toLowerCase();
    const matches = `${s.sale_number || ""} ${s.customer_name || ""} ${s.customer_phone || ""} ${s.id}`.toLowerCase().includes(q);
    const payment = (s.payment_status || "Pending").toLowerCase();
    return matches && (status === "All" || payment === status.toLowerCase());
  }), [sales, search, status]);

  const openInvoice = async (sale) => {
    setError("");
    try {
      const res = await axios.get(`${API}/api/retail/billing/${sale.id}`, { headers: auth() });
      setSelected(res.data);
    } catch (e) {
      setError(e.response?.data?.detail || "Could not retrieve invoice details.");
    }
  };

  const invoiceItems = selected?.items || selected?.sale_items || selected?.products || [];
  const invoiceSale = selected?.sale || selected;
  const invoiceNumber = invoiceSale?.sale_number || `INV-${invoiceSale?.id || ""}`;

  const printInvoice = () => window.print();

  const downloadInvoice = () => {
    if (!selected) return;
    const rows = invoiceItems.map(item =>
      `<tr><td>${item.product_name || ""}</td><td>${item.quantity || 0}</td><td>${money(item.unit_price)}</td><td>${money(item.line_total || item.quantity * item.unit_price)}</td></tr>`
    ).join("");
    const html = `
      <html><head><title>${invoiceNumber}</title>
      <style>
      body{font-family:Arial,sans-serif;padding:35px;color:#172033}
      h1{margin-bottom:5px} .muted{color:#64748b}
      .row{display:flex;justify-content:space-between;margin:8px 0}
      table{width:100%;border-collapse:collapse;margin-top:25px}
      th,td{padding:12px;border-bottom:1px solid #ddd;text-align:left}
      .totals{width:320px;margin:25px 0 0 auto}
      .grand{font-size:20px;font-weight:bold}
      </style></head><body>
      <h1>VIVO RETAIL</h1><p class="muted">Retail Sales Invoice</p>
      <hr/><div class="row"><strong>Invoice: ${invoiceNumber}</strong><span>${invoiceSale?.created_at ? new Date(invoiceSale.created_at).toLocaleString("en-IN") : ""}</span></div>
      <p><strong>Customer:</strong> ${invoiceSale?.customer_name || "Walk-in Customer"}<br/>
      <strong>Phone:</strong> ${invoiceSale?.customer_phone || "—"}</p>
      <table><thead><tr><th>Product</th><th>Qty</th><th>Price</th><th>Amount</th></tr></thead><tbody>${rows}</tbody></table>
      <div class="totals">
      <div class="row"><span>Subtotal</span><strong>${money(invoiceSale?.subtotal)}</strong></div>
      <div class="row"><span>Discount</span><strong>${money(invoiceSale?.discount)}</strong></div>
      <div class="row"><span>Tax</span><strong>${money(invoiceSale?.tax_amount)}</strong></div>
      <div class="row grand"><span>Total</span><strong>${money(invoiceSale?.grand_total)}</strong></div>
      <div class="row"><span>Paid</span><strong>${money(invoiceSale?.amount_paid)}</strong></div>
      <div class="row"><span>Balance</span><strong>${money(invoiceSale?.balance_due)}</strong></div>
      </div><p class="muted">Thank you for shopping with VIVO.</p></body></html>`;
    const w = window.open("", "_blank", "width=900,height=700");
    if (!w) return setError("Allow pop-ups to download the invoice.");
    w.document.write(html);
    w.document.close();
    w.focus();
    w.print();
  };

  const paidCount = sales.filter(s => (s.payment_status || "").toLowerCase() === "paid").length;
  const pendingCount = sales.filter(s => (s.payment_status || "").toLowerCase() !== "paid").length;

  return (
    <div className="retail-module">
      <div className="retail-page-heading">
        <div><div className="retail-eyebrow">RETAIL OPERATIONS</div><h1>Retail Billing</h1><p>Invoice management and customer billing records.</p></div>
        <button className="rm-btn rm-btn-secondary" onClick={loadSales}><RefreshCw size={16}/> Refresh</button>
      </div>

      <div className="rm-kpis">
        <div className="rm-kpi"><span>Total Invoices</span><strong>{sales.length}</strong><small>All recorded sales</small></div>
        <div className="rm-kpi"><span>Paid Invoices</span><strong>{paidCount}</strong><small>Fully settled</small></div>
        <div className="rm-kpi"><span>Pending / Partial</span><strong>{pendingCount}</strong><small>Require follow-up</small></div>
        <div className="rm-kpi"><span>Total Billed</span><strong>{money(sales.reduce((a, s) => a + Number(s.grand_total || 0), 0))}</strong><small>Invoice value</small></div>
      </div>

      {error && <div className="rm-alert error">{error}</div>}

      <section className="rm-panel">
        <div className="rm-panel-heading"><div><h2>Invoice Register</h2><p>Search invoices and open a printable bill.</p></div><span className="rm-count">{invoices.length} invoices</span></div>
        <div className="rm-filter-row">
          <div className="rm-search"><Search size={17}/><input placeholder="Search invoice, customer or phone..." value={search} onChange={e => setSearch(e.target.value)}/></div>
          <select value={status} onChange={e => setStatus(e.target.value)}><option>All</option><option>Paid</option><option>Pending</option><option>Partial</option></select>
        </div>
        <div className="rm-table-wrap">
          <table className="rm-table">
            <thead><tr><th>Invoice No.</th><th>Customer</th><th>Invoice Date</th><th>Grand Total</th><th>Paid</th><th>Balance</th><th>Payment Status</th><th>Action</th></tr></thead>
            <tbody>
              {invoices.map(s => <tr key={s.id}>
                <td><strong>{s.sale_number || `INV-${s.id}`}</strong></td>
                <td>{s.customer_name || "Walk-in Customer"}<small>{s.customer_phone || ""}</small></td>
                <td>{s.created_at ? new Date(s.created_at).toLocaleDateString("en-IN") : "—"}</td>
                <td>{money(s.grand_total)}</td><td>{money(s.amount_paid)}</td><td>{money(s.balance_due)}</td>
                <td><span className={`rm-status ${(s.payment_status || "pending").toLowerCase()}`}>{s.payment_status || "Pending"}</span></td>
                <td><button className="rm-btn rm-btn-small rm-btn-primary" onClick={() => openInvoice(s)}><Eye size={14}/> View Bill</button></td>
              </tr>)}
              {!loading && !invoices.length && <tr><td colSpan="8" className="rm-empty">No invoices found.</td></tr>}
              {loading && <tr><td colSpan="8" className="rm-empty">Loading invoices...</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      {selected && (
        <div className="rm-overlay">
          <div className="rm-modal rm-invoice-modal">
            <div className="rm-modal-heading no-print">
              <div><h2>Invoice Preview</h2><p>Review and print the retail invoice.</p></div>
              <button onClick={() => setSelected(null)}><X/></button>
            </div>
            <div className="rm-invoice-paper" id="retail-invoice">
              <div className="rm-invoice-brand"><div><div className="rm-invoice-logo">V</div><div><h2>VIVO</h2><small>RETAIL DISTRIBUTION</small></div></div><span>SALES INVOICE</span></div>
              <div className="rm-invoice-meta">
                <div><small>INVOICE NUMBER</small><strong>{invoiceNumber}</strong></div>
                <div><small>INVOICE DATE</small><strong>{invoiceSale?.created_at ? new Date(invoiceSale.created_at).toLocaleString("en-IN") : "—"}</strong></div>
                <div><small>PAYMENT STATUS</small><strong>{invoiceSale?.payment_status || "Pending"}</strong></div>
              </div>
              <div className="rm-invoice-customer"><small>BILLED TO</small><h3>{invoiceSale?.customer_name || "Walk-in Customer"}</h3><p>{invoiceSale?.customer_phone || "No phone number provided"}</p></div>
              <div className="rm-table-wrap"><table className="rm-table"><thead><tr><th>Product Description</th><th>Quantity</th><th>Unit Price</th><th>Amount</th></tr></thead><tbody>
                {invoiceItems.map((item, i) => <tr key={item.id || i}><td><strong>{item.product_name}</strong><small>{item.product_code || ""}</small></td><td>{item.quantity}</td><td>{money(item.unit_price)}</td><td>{money(item.line_total ?? item.quantity * item.unit_price)}</td></tr>)}
                {!invoiceItems.length && <tr><td colSpan="4" className="rm-empty">No line items were returned by the billing API.</td></tr>}
              </tbody></table></div>
              <div className="rm-invoice-totals">
                <div><span>Subtotal</span><strong>{money(invoiceSale?.subtotal)}</strong></div>
                <div><span>Discount</span><strong>{money(invoiceSale?.discount)}</strong></div>
                <div><span>Tax</span><strong>{money(invoiceSale?.tax_amount)}</strong></div>
                <div className="grand"><span>Grand Total</span><strong>{money(invoiceSale?.grand_total)}</strong></div>
                <div><span>Amount Paid</span><strong>{money(invoiceSale?.amount_paid)}</strong></div>
                <div><span>Balance Due</span><strong>{money(invoiceSale?.balance_due)}</strong></div>
              </div>
              <div className="rm-invoice-footer">Thank you for choosing VIVO. We appreciate your business.</div>
            </div>
            <div className="rm-modal-actions no-print">
              <button className="rm-btn rm-btn-secondary" onClick={() => setSelected(null)}>Close</button>
              <button className="rm-btn rm-btn-secondary" onClick={downloadInvoice}><Download size={16}/> Print / Save PDF</button>
              <button className="rm-btn rm-btn-primary" onClick={printInvoice}><Printer size={16}/> Print Invoice</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
