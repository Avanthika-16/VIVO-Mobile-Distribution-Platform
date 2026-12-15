import React, { useEffect, useState } from "react";
import axios from "axios";

const API = "http://127.0.0.1:8000";

const DealerCreditTracking = () => {
  const token = localStorage.getItem("vivo_token");
  const headers = { Authorization: `Bearer ${token}` };

  const [dealers, setDealers] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [payments, setPayments] = useState([]);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [activeTab, setActiveTab] = useState("dealers");
  const [search, setSearch] = useState("");

  const [form, setForm] = useState({
    dealer_id: "",
    invoice_id: "",
    amount: "",
    payment_method: "BANK_TRANSFER",
    transaction_reference: "",
    notes: "",
  });

  const [selectedDealer, setSelectedDealer] = useState(null);

  const currency = (value) =>
    new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 2,
    }).format(Number(value || 0));

  const extractList = (data, keys = []) => {
    if (Array.isArray(data)) return data;

    for (const key of keys) {
      if (Array.isArray(data?.[key])) return data[key];
    }

    return [];
  };

  const loadData = async () => {
    setLoading(true);
    setError("");

    try {
      const results = await Promise.allSettled([
        axios.get(`${API}/api/dealers`, { headers }),
        axios.get(`${API}/api/wholesale/invoices`, { headers }),
        axios.get(`${API}/api/dealer-credit/transactions`, { headers }),
        axios.get(`${API}/api/dealer-payments`, { headers }),
      ]);

      const failures = results.filter((result) => result.status === "rejected");

      if (results[0].status === "fulfilled") {
        setDealers(extractList(results[0].value.data, ["dealers"]));
      }

      if (results[1].status === "fulfilled") {
        setInvoices(extractList(results[1].value.data, ["invoices"]));
      }

      if (results[2].status === "fulfilled") {
        setTransactions(
          extractList(results[2].value.data, ["transactions"])
        );
      }

      if (results[3].status === "fulfilled") {
        setPayments(extractList(results[3].value.data, ["payments"]));
      }

      if (failures.length) {
        setError(
          "Some credit information could not be loaded. Check that all credit and payment backend endpoints are available."
        );
      }
    } catch (err) {
      setError(
        err.response?.data?.detail || "Unable to load dealer credit information."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const outstandingTotal = dealers.reduce(
    (sum, dealer) => sum + Number(dealer.outstanding_balance || 0),
    0
  );

  const creditLimitTotal = dealers.reduce(
    (sum, dealer) => sum + Number(dealer.credit_limit || 0),
    0
  );

  const availableCredit = dealers.reduce(
    (sum, dealer) =>
      sum +
      Math.max(
        0,
        Number(dealer.credit_limit || 0) -
          Number(dealer.outstanding_balance || 0)
      ),
    0
  );

  const paidTotal = payments.reduce(
    (sum, payment) => sum + Number(payment.amount || 0),
    0
  );

  const dealerInvoices = invoices.filter(
    (invoice) =>
      String(invoice.dealer_id) === String(form.dealer_id) &&
      Number(invoice.balance_due || 0) > 0
  );

  const handleDealerChange = (dealerId) => {
    setForm({
      ...form,
      dealer_id: dealerId,
      invoice_id: "",
    });
  };

  const recordPayment = async (e) => {
    e.preventDefault();

    setError("");
    setSuccess("");

    if (!form.dealer_id || !form.amount || Number(form.amount) <= 0) {
      setError("Please select a dealer and enter a valid payment amount.");
      return;
    }

    const payload = {
      dealer_id: Number(form.dealer_id),
      invoice_id: form.invoice_id ? Number(form.invoice_id) : null,
      amount: Number(form.amount),
      payment_method: form.payment_method,
      transaction_reference: form.transaction_reference,
      notes: form.notes,
    };

    try {
      setLoading(true);

      const response = await axios.post(
        `${API}/api/dealer-payments`,
        payload,
        { headers }
      );

      setSuccess(
        response.data.message || "Dealer payment recorded successfully."
      );

      setForm({
        dealer_id: "",
        invoice_id: "",
        amount: "",
        payment_method: "BANK_TRANSFER",
        transaction_reference: "",
        notes: "",
      });

      await loadData();
    } catch (err) {
      setError(
        err.response?.data?.detail || "Unable to record dealer payment."
      );
    } finally {
      setLoading(false);
    }
  };

  const filteredDealers = dealers.filter((dealer) => {
    const searchText = [
      dealer.dealer_name,
      dealer.dealer_code,
      dealer.contact_person,
      dealer.phone,
      dealer.email,
    ]
      .join(" ")
      .toLowerCase();

    return searchText.includes(search.toLowerCase());
  });

  const filteredTransactions = transactions.filter((transaction) =>
    [
      transaction.dealer_name,
      transaction.reference,
      transaction.transaction_type,
      transaction.description,
    ]
      .join(" ")
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  const filteredPayments = payments.filter((payment) =>
    [
      payment.dealer_name,
      payment.payment_reference,
      payment.transaction_reference,
      payment.payment_method,
    ]
      .join(" ")
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  const getStatus = (dealer) => {
    const outstanding = Number(dealer.outstanding_balance || 0);
    const limit = Number(dealer.credit_limit || 0);

    if (outstanding <= 0) return "CLEAR";
    if (limit > 0 && outstanding >= limit) return "LIMIT REACHED";
    return "OUTSTANDING";
  };

  return (
    <div className="dealer-credit">
      <div className="dc-header">
        <div>
          <h1>Dealer Credit Tracking</h1>
          <p>Manage dealer balances, credit limits and payment records.</p>
        </div>

        <button className="dc-refresh" onClick={loadData} disabled={loading}>
          {loading ? "Loading..." : "Refresh"}
        </button>
      </div>

      {error && <div className="dc-alert error">{error}</div>}
      {success && <div className="dc-alert success">{success}</div>}

      {/* CREDIT SUMMARY */}

      <div className="dc-stats">
        <div className="dc-stat">
          <span>Total Dealers</span>
          <h2>{dealers.length}</h2>
          <small>Registered wholesale dealers</small>
        </div>

        <div className="dc-stat">
          <span>Total Credit Limit</span>
          <h2>{currency(creditLimitTotal)}</h2>
          <small>Combined dealer limits</small>
        </div>

        <div className="dc-stat">
          <span>Outstanding Credit</span>
          <h2 className="dc-warning">{currency(outstandingTotal)}</h2>
          <small>Amount pending collection</small>
        </div>

        <div className="dc-stat">
          <span>Available Credit</span>
          <h2 className="dc-green">{currency(availableCredit)}</h2>
          <small>Unused credit capacity</small>
        </div>

        <div className="dc-stat">
          <span>Payments Recorded</span>
          <h2>{currency(paidTotal)}</h2>
          <small>Total recorded payment history</small>
        </div>
      </div>

      {/* RECORD PAYMENT */}

      <section className="dc-section">
        <div className="dc-section-heading">
          <div>
            <h2>Record Dealer Payment</h2>
            <p>Record a payment against a dealer's outstanding balance.</p>
          </div>
        </div>

        <form className="dc-form" onSubmit={recordPayment}>
          <div className="dc-form-grid">
            <div className="dc-field">
              <label>Select Dealer *</label>

              <select
                value={form.dealer_id}
                onChange={(e) => handleDealerChange(e.target.value)}
                required
              >
                <option value="">Choose dealer</option>

                {dealers.map((dealer) => (
                  <option key={dealer.id} value={dealer.id}>
                    {dealer.dealer_name} ({dealer.dealer_code})
                  </option>
                ))}
              </select>
            </div>

            <div className="dc-field">
              <label>Apply to Invoice</label>

              <select
                value={form.invoice_id}
                onChange={(e) =>
                  setForm({ ...form, invoice_id: e.target.value })
                }
                disabled={!form.dealer_id}
              >
                <option value="">General dealer payment</option>

                {dealerInvoices.map((invoice) => (
                  <option key={invoice.id} value={invoice.id}>
                    {invoice.invoice_number} — Due:{" "}
                    {currency(invoice.balance_due)}
                  </option>
                ))}
              </select>
            </div>

            <div className="dc-field">
              <label>Payment Amount *</label>

              <input
                type="number"
                min="0.01"
                step="0.01"
                placeholder="Enter amount"
                value={form.amount}
                onChange={(e) =>
                  setForm({ ...form, amount: e.target.value })
                }
                required
              />
            </div>

            <div className="dc-field">
              <label>Payment Method *</label>

              <select
                value={form.payment_method}
                onChange={(e) =>
                  setForm({ ...form, payment_method: e.target.value })
                }
              >
                <option value="BANK_TRANSFER">Bank Transfer</option>
                <option value="UPI">UPI</option>
                <option value="CASH">Cash</option>
                <option value="CHEQUE">Cheque</option>
                <option value="CARD">Card</option>
                <option value="OTHER">Other</option>
              </select>
            </div>

            <div className="dc-field">
              <label>Transaction Reference</label>

              <input
                type="text"
                placeholder="UTR / Transaction ID"
                value={form.transaction_reference}
                onChange={(e) =>
                  setForm({
                    ...form,
                    transaction_reference: e.target.value,
                  })
                }
              />
            </div>

            <div className="dc-field">
              <label>Notes</label>

              <input
                type="text"
                placeholder="Payment remarks"
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
              />
            </div>
          </div>

          <button className="dc-submit" type="submit" disabled={loading}>
            {loading ? "Processing..." : "Record Payment"}
          </button>
        </form>
      </section>

      {/* DEALER CREDIT TABLE */}

      <section className="dc-section">
        <div className="dc-section-heading">
          <div>
            <h2>Dealer Credit Accounts</h2>
            <p>Current outstanding balances and available credit.</p>
          </div>
        </div>

        <div className="dc-search">
          <input
            placeholder="Search dealer name, code or phone..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="dc-table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Dealer Code</th>
                <th>Dealer Name</th>
                <th>Contact</th>
                <th>Credit Limit</th>
                <th>Outstanding</th>
                <th>Available Credit</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>

            <tbody>
              {filteredDealers.length === 0 ? (
                <tr>
                  <td colSpan="8" className="dc-empty">
                    No dealer accounts found.
                  </td>
                </tr>
              ) : (
                filteredDealers.map((dealer) => {
                  const limit = Number(dealer.credit_limit || 0);
                  const outstanding = Number(dealer.outstanding_balance || 0);
                  const available = Math.max(0, limit - outstanding);
                  const status = getStatus(dealer);

                  return (
                    <tr key={dealer.id}>
                      <td>{dealer.dealer_code}</td>
                      <td>{dealer.dealer_name}</td>
                      <td>{dealer.phone || dealer.email || "-"}</td>
                      <td>{currency(limit)}</td>
                      <td className="dc-warning">
                        {currency(outstanding)}
                      </td>
                      <td className="dc-green">{currency(available)}</td>
                      <td>
                        <span
                          className={`dc-status ${status
                            .toLowerCase()
                            .replaceAll(" ", "-")}`}
                        >
                          {status}
                        </span>
                      </td>
                      <td>
                        <button
                          className="dc-view"
                          onClick={() => setSelectedDealer(dealer)}
                        >
                          View
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* HISTORY TABS */}

      <section className="dc-section">
        <div className="dc-section-heading">
          <div>
            <h2>Credit & Payment History</h2>
            <p>Review dealer credit transactions and payment records.</p>
          </div>
        </div>

        <div className="dc-tabs">
          <button
            className={activeTab === "dealers" ? "active" : ""}
            onClick={() => setActiveTab("dealers")}
          >
            Credit Transactions
          </button>

          <button
            className={activeTab === "payments" ? "active" : ""}
            onClick={() => setActiveTab("payments")}
          >
            Payment History
          </button>
        </div>

        {activeTab === "dealers" && (
          <div className="dc-table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Dealer</th>
                  <th>Type</th>
                  <th>Reference</th>
                  <th>Debit</th>
                  <th>Credit</th>
                  <th>Balance After</th>
                  <th>Description</th>
                </tr>
              </thead>

              <tbody>
                {filteredTransactions.length === 0 ? (
                  <tr>
                    <td colSpan="8" className="dc-empty">
                      No credit transactions found.
                    </td>
                  </tr>
                ) : (
                  filteredTransactions.map((transaction) => (
                    <tr key={transaction.id}>
                      <td>
                        {String(transaction.created_at || "").slice(0, 10)}
                      </td>
                      <td>{transaction.dealer_name || "-"}</td>
                      <td>{transaction.transaction_type || "-"}</td>
                      <td>{transaction.reference || "-"}</td>
                      <td className="dc-warning">
                        {currency(transaction.debit)}
                      </td>
                      <td className="dc-green">
                        {currency(transaction.credit)}
                      </td>
                      <td>{currency(transaction.balance_after)}</td>
                      <td>{transaction.description || "-"}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {activeTab === "payments" && (
          <div className="dc-table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>Payment Reference</th>
                  <th>Dealer</th>
                  <th>Invoice</th>
                  <th>Amount</th>
                  <th>Method</th>
                  <th>Transaction ID</th>
                  <th>Date</th>
                </tr>
              </thead>

              <tbody>
                {filteredPayments.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="dc-empty">
                      No payment records found.
                    </td>
                  </tr>
                ) : (
                  filteredPayments.map((payment) => (
                    <tr key={payment.id}>
                      <td>{payment.payment_reference || "-"}</td>
                      <td>{payment.dealer_name || "-"}</td>
                      <td>{payment.invoice_number || "-"}</td>
                      <td className="dc-green">
                        {currency(payment.amount)}
                      </td>
                      <td>{payment.payment_method || "-"}</td>
                      <td>{payment.transaction_reference || "-"}</td>
                      <td>
                        {String(payment.payment_date || "").slice(0, 10)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* DEALER DETAILS MODAL */}

      {selectedDealer && (
        <div
          className="dc-overlay"
          onClick={() => setSelectedDealer(null)}
        >
          <div className="dc-modal" onClick={(e) => e.stopPropagation()}>
            <div className="dc-modal-heading">
              <h2>Dealer Credit Details</h2>
              <button onClick={() => setSelectedDealer(null)}>×</button>
            </div>

            <h3>{selectedDealer.dealer_name}</h3>
            <p>{selectedDealer.dealer_code}</p>

            <div className="dc-detail-grid">
              <div>
                <span>Contact Person</span>
                <strong>{selectedDealer.contact_person || "-"}</strong>
              </div>

              <div>
                <span>Phone</span>
                <strong>{selectedDealer.phone || "-"}</strong>
              </div>

              <div>
                <span>Email</span>
                <strong>{selectedDealer.email || "-"}</strong>
              </div>

              <div>
                <span>Credit Limit</span>
                <strong>{currency(selectedDealer.credit_limit)}</strong>
              </div>

              <div>
                <span>Outstanding Balance</span>
                <strong className="dc-warning">
                  {currency(selectedDealer.outstanding_balance)}
                </strong>
              </div>

              <div>
                <span>Available Credit</span>
                <strong className="dc-green">
                  {currency(
                    Math.max(
                      0,
                      Number(selectedDealer.credit_limit || 0) -
                        Number(selectedDealer.outstanding_balance || 0)
                    )
                  )}
                </strong>
              </div>
            </div>

            <button
              className="dc-submit"
              onClick={() => {
                setForm({
                  ...form,
                  dealer_id: String(selectedDealer.id),
                  invoice_id: "",
                });
                setSelectedDealer(null);
              }}
            >
              Record Payment for This Dealer
            </button>
          </div>
        </div>
      )}

      <style>{`
        .dealer-credit {
          width: 100%;
          min-width: 0;
          box-sizing: border-box;
          color: #e8eaf5;
        }

        .dealer-credit * {
          box-sizing: border-box;
        }

        .dc-header,
        .dc-section-heading {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 15px;
          margin-bottom: 20px;
        }

        .dc-header h1 {
          font-size: 26px;
          margin: 0 0 8px;
        }

        .dealer-credit p {
          color: #9ca3b8;
          margin: 0;
        }

        .dc-refresh,
        .dc-submit {
          background: #7c3aed;
          color: white;
          border: none;
          padding: 11px 17px;
          border-radius: 8px;
          cursor: pointer;
          font-weight: 600;
        }

        .dc-refresh:disabled,
        .dc-submit:disabled {
          opacity: .6;
          cursor: not-allowed;
        }

        .dc-stats {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(175px, 1fr));
          gap: 14px;
          margin-bottom: 24px;
        }

        .dc-stat,
        .dc-section {
          background: #151a2c;
          border: 1px solid #29304a;
          border-radius: 13px;
          padding: 19px;
        }

        .dc-stat span {
          color: #a6acc1;
          font-size: 13px;
        }

        .dc-stat h2 {
          font-size: 21px;
          color: #a78bfa;
          margin: 12px 0 7px;
          overflow-wrap: anywhere;
        }

        .dc-stat small {
          color: #8992aa;
          font-size: 11px;
        }

        .dc-warning {
          color: #fbbf24 !important;
        }

        .dc-green {
          color: #6ee7b7 !important;
        }

        .dc-section {
          margin-bottom: 22px;
        }

        .dc-section h2 {
          margin: 0 0 7px;
          font-size: 19px;
        }

        .dc-form-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 17px;
        }

        .dc-field {
          display: flex;
          flex-direction: column;
          gap: 8px;
        }

        .dc-field label {
          color: #cbd0df;
          font-size: 12px;
        }

        .dc-field input,
        .dc-field select,
        .dc-search input {
          width: 100%;
          background: #0e1323;
          color: white;
          border: 1px solid #343c59;
          border-radius: 7px;
          padding: 12px;
          outline: none;
        }

        .dc-field input:focus,
        .dc-field select:focus,
        .dc-search input:focus {
          border-color: #8b5cf6;
        }

        .dc-submit {
          margin-top: 18px;
        }

        .dc-search {
          max-width: 380px;
          margin-bottom: 18px;
        }

        .dc-table-wrapper {
          width: 100%;
          overflow-x: auto;
        }

        .dc-table-wrapper table {
          width: 100%;
          min-width: 850px;
          border-collapse: collapse;
        }

        .dc-table-wrapper th,
        .dc-table-wrapper td {
          text-align: left;
          padding: 13px 11px;
          border-bottom: 1px solid #29304a;
          font-size: 12px;
          white-space: nowrap;
        }

        .dc-table-wrapper th {
          color: #aeb5ca;
          background: #111629;
        }

        .dc-table-wrapper td {
          color: #d6daea;
        }

        .dc-status {
          display: inline-block;
          padding: 6px 9px;
          border-radius: 20px;
          font-size: 10px;
          background: #40351c;
          color: #fcd34d;
        }

        .dc-status.clear {
          background: #12372d;
          color: #6ee7b7;
        }

        .dc-status.limit-reached {
          background: #40252b;
          color: #fda4af;
        }

        .dc-view {
          background: #29223e;
          color: #c4b5fd;
          border: 1px solid #59418c;
          padding: 7px 12px;
          border-radius: 6px;
          cursor: pointer;
        }

        .dc-empty {
          text-align: center !important;
          padding: 25px !important;
          color: #9ca3b8 !important;
        }

        .dc-alert {
          padding: 13px;
          border-radius: 8px;
          margin-bottom: 16px;
        }

        .dc-alert.error {
          background: #40252b;
          color: #fda4af;
        }

        .dc-alert.success {
          background: #12372d;
          color: #6ee7b7;
        }

        .dc-tabs {
          display: flex;
          gap: 10px;
          margin-bottom: 18px;
          border-bottom: 1px solid #29304a;
        }

        .dc-tabs button {
          padding: 12px 15px;
          color: #9ca3b8;
          background: transparent;
          border: none;
          border-bottom: 2px solid transparent;
          cursor: pointer;
        }

        .dc-tabs button.active {
          color: #c4b5fd;
          border-bottom-color: #8b5cf6;
        }

        .dc-overlay {
          position: fixed;
          inset: 0;
          z-index: 1000;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 20px;
          background: rgba(0,0,0,.7);
        }

        .dc-modal {
          width: min(550px, 100%);
          max-height: 85vh;
          overflow-y: auto;
          background: #151a2c;
          border: 1px solid #343c59;
          border-radius: 14px;
          padding: 24px;
        }

        .dc-modal-heading {
          display: flex;
          justify-content: space-between;
          align-items: center;
        }

        .dc-modal-heading button {
          background: transparent;
          color: white;
          border: none;
          font-size: 27px;
          cursor: pointer;
        }

        .dc-modal h3 {
          margin-bottom: 6px;
        }

        .dc-detail-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 12px;
          margin: 22px 0;
        }

        .dc-detail-grid div {
          background: #0e1323;
          padding: 13px;
          border-radius: 8px;
          min-width: 0;
          overflow-wrap: anywhere;
        }

        .dc-detail-grid span,
        .dc-detail-grid strong {
          display: block;
        }

        .dc-detail-grid span {
          color: #9ca3b8;
          font-size: 11px;
          margin-bottom: 8px;
        }

        @media(max-width: 650px) {
          .dc-form-grid,
          .dc-detail-grid {
            grid-template-columns: 1fr;
          }

          .dc-header,
          .dc-section-heading {
            align-items: flex-start;
            flex-direction: column;
          }
        }
      `}</style>
    </div>
  );
};

export default DealerCreditTracking;
