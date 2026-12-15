import React, { useEffect, useState } from "react";
import axios from "axios";

const API = "http://127.0.0.1:8000";

const WholesaleBilling = () => {
  const token = localStorage.getItem("vivo_token");
  const headers = { Authorization: `Bearer ${token}` };

  const [invoices, setInvoices] = useState([]);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [dueDates, setDueDates] = useState({});

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    setError("");

    try {
      const [invoiceResponse, orderResponse] = await Promise.all([
        axios.get(`${API}/api/wholesale/invoices`, { headers }),
        axios.get(`${API}/api/wholesale/orders`, { headers }),
      ]);

      setInvoices(
        Array.isArray(invoiceResponse.data)
          ? invoiceResponse.data
          : invoiceResponse.data.invoices || []
      );

      setOrders(
        Array.isArray(orderResponse.data)
          ? orderResponse.data
          : orderResponse.data.orders || []
      );
    } catch (err) {
      setError(
        err.response?.data?.detail || "Unable to load billing information."
      );
    } finally {
      setLoading(false);
    }
  };

  const currency = (value) =>
    new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 2,
    }).format(Number(value || 0));

  const generateInvoice = async (orderId) => {
    setError("");
    setSuccess("");

    try {
      setLoading(true);

      const due_date = dueDates[orderId] || null;

      const response = await axios.post(
        `${API}/api/wholesale/invoices/from-order/${orderId}`,
        { due_date },
        { headers }
      );

      setSuccess(
        `Invoice ${response.data.invoice_number || ""} generated successfully.`
      );

      await loadData();
    } catch (err) {
      setError(
        err.response?.data?.detail || "Unable to generate invoice."
      );
    } finally {
      setLoading(false);
    }
  };

  const printInvoice = (invoice) => {
    const items = invoice.items || invoice.order_items || [];

    const itemRows = items.length
      ? items
          .map(
            (item) => `
              <tr>
                <td>${item.product_name || "-"}</td>
                <td>${item.quantity || 0}</td>
                <td>₹${Number(item.unit_price || 0).toFixed(2)}</td>
                <td>₹${Number(item.line_total || 0).toFixed(2)}</td>
              </tr>
            `
          )
          .join("")
      : `<tr><td colspan="4">Order item details are available in the order record.</td></tr>`;

    const printWindow = window.open("", "_blank");

    if (!printWindow) {
      setError("Please allow pop-ups to print the invoice.");
      return;
    }

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>Invoice ${invoice.invoice_number || ""}</title>
        <style>
          body { font-family: Arial, sans-serif; padding: 35px; color: #222; }
          h1 { margin-bottom: 5px; }
          .muted { color: #666; }
          .row { display: flex; justify-content: space-between; gap: 20px; }
          table { width: 100%; border-collapse: collapse; margin-top: 25px; }
          th, td { border: 1px solid #ddd; padding: 12px; text-align: left; }
          th { background: #f3f0ff; }
          .totals { width: 320px; margin: 25px 0 0 auto; }
          .totals div { display: flex; justify-content: space-between; padding: 7px 0; }
          .grand { font-size: 19px; font-weight: bold; border-top: 2px solid #333; }
          .footer { margin-top: 50px; text-align: center; color: #777; }
        </style>
      </head>
      <body>
        <h1>VIVO DISTRIBUTION</h1>
        <p class="muted">Wholesale Tax Invoice</p>
        <hr />
        <div class="row">
          <div>
            <h3>Bill To</h3>
            <strong>${invoice.dealer_name || "Dealer"}</strong>
            <p>${invoice.dealer_code || ""}</p>
          </div>
          <div>
            <h3>Invoice Details</h3>
            <p>Invoice: ${invoice.invoice_number || "-"}</p>
            <p>Date: ${String(invoice.invoice_date || "").slice(0, 10)}</p>
            <p>Due: ${String(invoice.due_date || "-").slice(0, 10)}</p>
            <p>Status: ${invoice.invoice_status || "UNPAID"}</p>
          </div>
        </div>
        <table>
          <thead>
            <tr>
              <th>Product</th><th>Quantity</th><th>Unit Price</th><th>Amount</th>
            </tr>
          </thead>
          <tbody>${itemRows}</tbody>
        </table>
        <div class="totals">
          <div><span>Subtotal</span><span>₹${Number(invoice.subtotal || 0).toFixed(2)}</span></div>
          <div><span>Discount</span><span>₹${Number(invoice.discount || 0).toFixed(2)}</span></div>
          <div><span>Tax</span><span>₹${Number(invoice.tax_amount || 0).toFixed(2)}</span></div>
          <div class="grand"><span>Total</span><span>₹${Number(invoice.grand_total || 0).toFixed(2)}</span></div>
          <div><span>Paid</span><span>₹${Number(invoice.amount_paid || 0).toFixed(2)}</span></div>
          <div><strong>Balance Due</strong><strong>₹${Number(invoice.balance_due || 0).toFixed(2)}</strong></div>
        </div>
        <div class="footer">Thank you for your business.</div>
        <script>window.onload = () => window.print();</script>
      </body>
      </html>
    `);

    printWindow.document.close();
  };

  const filteredInvoices = invoices.filter((invoice) => {
    const text = [
      invoice.invoice_number,
      invoice.dealer_name,
      invoice.dealer_code,
      invoice.invoice_status,
    ]
      .join(" ")
      .toLowerCase();

    const matchesSearch = text.includes(search.toLowerCase());

    const matchesStatus =
      statusFilter === "ALL" ||
      String(invoice.invoice_status || "").toUpperCase() === statusFilter;

    return matchesSearch && matchesStatus;
  });

  const invoicedOrderIds = new Set(
    invoices.map((invoice) => Number(invoice.order_id))
  );

  const eligibleOrders = orders.filter(
    (order) =>
      ["CONFIRMED", "COMPLETED"].includes(
        String(order.order_status || "").toUpperCase()
      ) && !invoicedOrderIds.has(Number(order.id))
  );

  const totalInvoiced = invoices.reduce(
    (sum, invoice) => sum + Number(invoice.grand_total || 0),
    0
  );

  const totalPaid = invoices.reduce(
    (sum, invoice) => sum + Number(invoice.amount_paid || 0),
    0
  );

  const totalDue = invoices.reduce(
    (sum, invoice) => sum + Number(invoice.balance_due || 0),
    0
  );

  return (
    <div className="wholesale-billing">
      <div className="billing-header">
        <div>
          <h1>Wholesale Billing</h1>
          <p>Generate invoices and manage wholesale billing records.</p>
        </div>

        <button className="billing-refresh" onClick={loadData}>
          Refresh
        </button>
      </div>

      {error && <div className="billing-alert error">{error}</div>}
      {success && <div className="billing-alert success">{success}</div>}

      <div className="billing-stats">
        <div className="billing-stat">
          <span>Total Invoices</span>
          <h2>{invoices.length}</h2>
        </div>

        <div className="billing-stat">
          <span>Total Invoiced</span>
          <h2>{currency(totalInvoiced)}</h2>
        </div>

        <div className="billing-stat">
          <span>Amount Received</span>
          <h2>{currency(totalPaid)}</h2>
        </div>

        <div className="billing-stat">
          <span>Outstanding</span>
          <h2>{currency(totalDue)}</h2>
        </div>
      </div>

      <section className="billing-section">
        <div className="billing-section-heading">
          <div>
            <h2>Orders Ready for Invoicing</h2>
            <p>Confirmed and completed orders without invoices.</p>
          </div>
          <span className="billing-count">{eligibleOrders.length} orders</span>
        </div>

        <div className="billing-table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Order Number</th>
                <th>Dealer</th>
                <th>Order Date</th>
                <th>Amount</th>
                <th>Due Date</th>
                <th>Action</th>
              </tr>
            </thead>

            <tbody>
              {eligibleOrders.length === 0 ? (
                <tr>
                  <td colSpan="6" className="billing-empty">
                    No orders are currently waiting for invoices.
                  </td>
                </tr>
              ) : (
                eligibleOrders.map((order) => (
                  <tr key={order.id}>
                    <td>{order.order_number || `ORD-${order.id}`}</td>
                    <td>
                      {order.dealer_name || order.dealer_code || "-"}
                    </td>
                    <td>
                      {String(order.created_at || "").slice(0, 10) || "-"}
                    </td>
                    <td>{currency(order.grand_total)}</td>
                    <td>
                      <input
                        type="date"
                        className="billing-date-input"
                        value={dueDates[order.id] || ""}
                        onChange={(e) =>
                          setDueDates({
                            ...dueDates,
                            [order.id]: e.target.value,
                          })
                        }
                      />
                    </td>
                    <td>
                      <button
                        className="generate-invoice-btn"
                        disabled={loading}
                        onClick={() => generateInvoice(order.id)}
                      >
                        Generate Invoice
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="billing-section">
        <div className="billing-section-heading">
          <div>
            <h2>Invoice Records</h2>
            <p>All generated wholesale invoices.</p>
          </div>
        </div>

        <div className="billing-filters">
          <input
            placeholder="Search invoice or dealer..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="ALL">All Statuses</option>
            <option value="PAID">Paid</option>
            <option value="UNPAID">Unpaid</option>
            <option value="PARTIALLY_PAID">Partially Paid</option>
          </select>
        </div>

        <div className="billing-table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Invoice Number</th>
                <th>Dealer</th>
                <th>Invoice Date</th>
                <th>Due Date</th>
                <th>Total</th>
                <th>Paid</th>
                <th>Balance</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>

            <tbody>
              {filteredInvoices.length === 0 ? (
                <tr>
                  <td colSpan="9" className="billing-empty">
                    No invoices found.
                  </td>
                </tr>
              ) : (
                filteredInvoices.map((invoice) => (
                  <tr key={invoice.id}>
                    <td>{invoice.invoice_number}</td>
                    <td>
                      {invoice.dealer_name || invoice.dealer_code || "-"}
                    </td>
                    <td>
                      {String(invoice.invoice_date || "").slice(0, 10)}
                    </td>
                    <td>
                      {invoice.due_date
                        ? String(invoice.due_date).slice(0, 10)
                        : "-"}
                    </td>
                    <td>{currency(invoice.grand_total)}</td>
                    <td>{currency(invoice.amount_paid)}</td>
                    <td className="billing-balance">
                      {currency(invoice.balance_due)}
                    </td>
                    <td>
                      <span
                        className={`billing-status ${String(
                          invoice.invoice_status || "UNPAID"
                        ).toLowerCase()}`}
                      >
                        {String(invoice.invoice_status || "UNPAID").replace(
                          "_",
                          " "
                        )}
                      </span>
                    </td>
                    <td>
                      <button
                        className="billing-view-btn"
                        onClick={() => setSelectedInvoice(invoice)}
                      >
                        View
                      </button>
                      <button
                        className="billing-print-btn"
                        onClick={() => printInvoice(invoice)}
                      >
                        Print
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {selectedInvoice && (
        <div
          className="billing-modal-overlay"
          onClick={() => setSelectedInvoice(null)}
        >
          <div
            className="billing-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="billing-modal-header">
              <h2>Invoice Details</h2>
              <button onClick={() => setSelectedInvoice(null)}>×</button>
            </div>

            <h3>{selectedInvoice.invoice_number}</h3>
            <p>{selectedInvoice.dealer_name || "Dealer"}</p>

            <div className="billing-detail-grid">
              <div>
                <span>Invoice Date</span>
                <strong>
                  {String(selectedInvoice.invoice_date || "").slice(0, 10)}
                </strong>
              </div>
              <div>
                <span>Due Date</span>
                <strong>
                  {String(selectedInvoice.due_date || "-").slice(0, 10)}
                </strong>
              </div>
              <div>
                <span>Subtotal</span>
                <strong>{currency(selectedInvoice.subtotal)}</strong>
              </div>
              <div>
                <span>Discount</span>
                <strong>{currency(selectedInvoice.discount)}</strong>
              </div>
              <div>
                <span>Tax</span>
                <strong>{currency(selectedInvoice.tax_amount)}</strong>
              </div>
              <div>
                <span>Total</span>
                <strong>{currency(selectedInvoice.grand_total)}</strong>
              </div>
              <div>
                <span>Amount Paid</span>
                <strong>{currency(selectedInvoice.amount_paid)}</strong>
              </div>
              <div>
                <span>Balance Due</span>
                <strong className="billing-modal-due">
                  {currency(selectedInvoice.balance_due)}
                </strong>
              </div>
            </div>

            <button
              className="billing-modal-print"
              onClick={() => printInvoice(selectedInvoice)}
            >
              Print Invoice
            </button>
          </div>
        </div>
      )}

      <style>{`
        .wholesale-billing {
          padding: 24px;
          color: #e8eaf5;
        }

        .billing-header,
        .billing-section-heading {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 15px;
          margin-bottom: 20px;
        }

        .billing-header h1 {
          font-size: 28px;
          margin: 0 0 8px;
        }

        .wholesale-billing p {
          color: #9ca3b8;
          margin: 0;
        }

        .billing-refresh,
        .generate-invoice-btn,
        .billing-modal-print {
          background: #7c3aed;
          color: white;
          border: none;
          padding: 10px 15px;
          border-radius: 8px;
          cursor: pointer;
          font-weight: 600;
        }

        .billing-stats {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 16px;
          margin-bottom: 24px;
        }

        .billing-stat,
        .billing-section {
          background: #151a2c;
          border: 1px solid #29304a;
          border-radius: 14px;
          padding: 20px;
        }

        .billing-stat span {
          color: #a6acc1;
          font-size: 13px;
        }

        .billing-stat h2 {
          color: #a78bfa;
          font-size: 22px;
          margin: 12px 0 0;
        }

        .billing-section {
          margin-bottom: 24px;
        }

        .billing-section h2 {
          margin: 0 0 7px;
        }

        .billing-count {
          color: #c4b5fd;
          background: #29223e;
          border-radius: 20px;
          padding: 8px 12px;
          font-size: 12px;
        }

        .billing-table-wrapper {
          overflow-x: auto;
        }

        .billing-table-wrapper table {
          width: 100%;
          min-width: 900px;
          border-collapse: collapse;
        }

        .billing-table-wrapper th,
        .billing-table-wrapper td {
          padding: 14px 12px;
          text-align: left;
          border-bottom: 1px solid #29304a;
          font-size: 13px;
        }

        .billing-table-wrapper th {
          color: #aeb5ca;
        }

        .billing-date-input,
        .billing-filters input,
        .billing-filters select {
          background: #0e1323;
          border: 1px solid #343c59;
          color: white;
          padding: 10px;
          border-radius: 7px;
          outline: none;
        }

        .billing-date-input {
          max-width: 150px;
        }

        .billing-filters {
          display: flex;
          gap: 12px;
          margin-bottom: 18px;
        }

        .billing-filters input {
          width: min(350px, 100%);
        }

        .billing-filters select {
          min-width: 170px;
        }

        .billing-status {
          padding: 6px 9px;
          border-radius: 20px;
          font-size: 10px;
          white-space: nowrap;
          background: #40252b;
          color: #fda4af;
        }

        .billing-status.paid {
          background: #12372d;
          color: #6ee7b7;
        }

        .billing-status.partially_paid {
          background: #40351c;
          color: #fcd34d;
        }

        .billing-balance {
          color: #fbbf24;
          font-weight: 600;
        }

        .billing-view-btn,
        .billing-print-btn {
          border: 1px solid #59418c;
          background: #29223e;
          color: #c4b5fd;
          padding: 7px 10px;
          border-radius: 6px;
          cursor: pointer;
          margin-right: 5px;
        }

        .billing-print-btn {
          background: #12372d;
          color: #6ee7b7;
          border-color: #23634f;
        }

        .billing-empty {
          text-align: center !important;
          color: #9ca3b8;
          padding: 25px !important;
        }

        .billing-alert {
          padding: 13px;
          border-radius: 8px;
          margin-bottom: 16px;
        }

        .billing-alert.error {
          background: #40252b;
          color: #fda4af;
        }

        .billing-alert.success {
          background: #12372d;
          color: #6ee7b7;
        }

        .billing-modal-overlay {
          position: fixed;
          inset: 0;
          z-index: 1000;
          background: rgba(0,0,0,.7);
          display: flex;
          justify-content: center;
          align-items: center;
          padding: 20px;
        }

        .billing-modal {
          width: min(600px, 100%);
          max-height: 85vh;
          overflow-y: auto;
          background: #151a2c;
          border: 1px solid #343c59;
          border-radius: 14px;
          padding: 24px;
        }

        .billing-modal-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
        }

        .billing-modal-header button {
          color: white;
          background: none;
          border: none;
          font-size: 28px;
          cursor: pointer;
        }

        .billing-detail-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 12px;
          margin: 22px 0;
        }

        .billing-detail-grid div {
          padding: 13px;
          background: #0e1323;
          border-radius: 8px;
        }

        .billing-detail-grid span,
        .billing-detail-grid strong {
          display: block;
        }

        .billing-detail-grid span {
          color: #9ca3b8;
          font-size: 12px;
          margin-bottom: 8px;
        }

        .billing-modal-due {
          color: #fbbf24;
        }

        .billing-modal-print {
          width: 100%;
          padding: 13px;
        }

        @media(max-width: 900px) {
          .billing-stats {
            grid-template-columns: repeat(2, 1fr);
          }
        }

        @media(max-width: 600px) {
          .billing-header,
          .billing-section-heading {
            align-items: stretch;
            flex-direction: column;
          }

          .billing-stats,
          .billing-detail-grid {
            grid-template-columns: 1fr;
          }

          .billing-filters {
            flex-direction: column;
          }
        }
      `}</style>
    </div>
  );
};

export default WholesaleBilling;
