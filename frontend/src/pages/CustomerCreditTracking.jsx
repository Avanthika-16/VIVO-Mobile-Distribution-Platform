import { useEffect, useState } from "react";
import axios from "axios";

const API = "http://127.0.0.1:8000/api/retail";

const api = axios.create({ baseURL: API });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("vivo_token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

const money = (value) =>
  `₹${Number(value || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

export default function CustomerCreditTracking() {
  const [customers, setCustomers] = useState([]);
  const [summary, setSummary] = useState({});
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [history, setHistory] = useState([]);

  const [search, setSearch] = useState("");
  const [activeTab, setActiveTab] = useState("overview");

  const [creditAmount, setCreditAmount] = useState("");
  const [creditDescription, setCreditDescription] = useState("");

  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("Cash");
  const [paymentDescription, setPaymentDescription] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const loadCustomers = async () => {
    try {
      setLoading(true);
      setError("");

      const [customerResponse, summaryResponse] = await Promise.all([
        api.get("/customers"),
        api.get("/credit/summary"),
      ]);

      setCustomers(
        Array.isArray(customerResponse.data)
          ? customerResponse.data
          : []
      );

      setSummary(summaryResponse.data || {});
    } catch (err) {
      setError(
        err.response?.data?.detail ||
        "Unable to load customer credit information."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCustomers();
  }, []);

  const loadHistory = async (customer) => {
    try {
      setError("");
      setMessage("");

      setSelectedCustomer(customer);

      const response = await api.get(
        `/customers/${customer.id}/credit-history`
      );

      setHistory(
        Array.isArray(response.data)
          ? response.data
          : response.data.transactions || []
      );

      setActiveTab("history");
    } catch (err) {
      setError(
        err.response?.data?.detail ||
        "Unable to load credit history."
      );
    }
  };

  const recordCredit = async (event) => {
    event.preventDefault();

    if (!selectedCustomer) return;

    const amount = Number(creditAmount);

    if (!Number.isFinite(amount) || amount <= 0) {
      setError("Enter a valid credit amount.");
      return;
    }

    try {
      setError("");
      setMessage("");

      await api.post(`/customers/${selectedCustomer.id}/credit`, {
        amount,
        description: creditDescription || "Customer credit transaction",
        reference: `CREDIT-${Date.now()}`,
      });

      setMessage("Credit transaction recorded successfully.");

      setCreditAmount("");
      setCreditDescription("");

      await loadCustomers();
      await loadHistory(selectedCustomer);
    } catch (err) {
      setError(
        err.response?.data?.detail ||
        "Unable to record credit transaction."
      );
    }
  };

  const recordPayment = async (event) => {
    event.preventDefault();

    if (!selectedCustomer) return;

    const amount = Number(paymentAmount);

    if (!Number.isFinite(amount) || amount <= 0) {
      setError("Enter a valid payment amount.");
      return;
    }

    try {
      setError("");
      setMessage("");

      await api.post(`/customers/${selectedCustomer.id}/payments`, {
        amount,
        payment_method: paymentMethod,
        description: paymentDescription || "Customer payment",
        reference: `PAY-${Date.now()}`,
      });

      setMessage("Customer payment recorded successfully.");

      setPaymentAmount("");
      setPaymentDescription("");

      await loadCustomers();
      await loadHistory(selectedCustomer);
    } catch (err) {
      setError(
        err.response?.data?.detail ||
        "Unable to record payment."
      );
    }
  };

  const filteredCustomers = customers.filter((customer) => {
    const term = search.toLowerCase();

    return (
      String(customer.customer_name || "").toLowerCase().includes(term) ||
      String(customer.customer_code || "").toLowerCase().includes(term) ||
      String(customer.phone || "").toLowerCase().includes(term)
    );
  });

  const totalLimit =
    Number(summary.total_credit_limit) ||
    customers.reduce(
      (sum, customer) => sum + Number(customer.credit_limit || 0),
      0
    );

  const totalOutstanding =
    Number(summary.total_outstanding) ||
    customers.reduce(
      (sum, customer) => sum + Number(customer.outstanding_balance || 0),
      0
    );

  const availableCredit = Math.max(0, totalLimit - totalOutstanding);

  const customersWithDues = customers.filter(
    (customer) => Number(customer.outstanding_balance || 0) > 0
  ).length;

  const customersOverLimit = customers.filter(
    (customer) =>
      Number(customer.outstanding_balance || 0) >
      Number(customer.credit_limit || 0)
  ).length;

  const getAmount = (transaction) =>
    transaction.amount ?? transaction.transaction_amount ?? 0;

  return (
    <div className="customer-credit-tracking">

      <h1>Customer Credit Tracking</h1>
      <p>Monitor customer credit limits, outstanding balances and repayments.</p>

      {error && (
        <p style={{ color: "red" }}>{error}</p>
      )}

      {message && (
        <p style={{ color: "green" }}>{message}</p>
      )}

      <div style={{ display: "flex", gap: 25, flexWrap: "wrap" }}>
        <div>
          <h3>Total Credit Limit</h3>
          <h2>{money(totalLimit)}</h2>
        </div>

        <div>
          <h3>Total Outstanding</h3>
          <h2>{money(totalOutstanding)}</h2>
        </div>

        <div>
          <h3>Available Credit</h3>
          <h2>{money(availableCredit)}</h2>
        </div>

        <div>
          <h3>Customers With Dues</h3>
          <h2>{customersWithDues}</h2>
        </div>

        <div>
          <h3>Over Limit</h3>
          <h2>{customersOverLimit}</h2>
        </div>
      </div>

      <hr />

      <div style={{ display: "flex", gap: 12, margin: "20px 0" }}>
        <button onClick={() => setActiveTab("overview")}>
          Credit Overview
        </button>

        <button
          onClick={() => {
            setSelectedCustomer(null);
            setActiveTab("payments");
          }}
        >
          Record Payment
        </button>

        <button
          onClick={() => {
            setSelectedCustomer(null);
            setActiveTab("credit");
          }}
        >
          Add Credit
        </button>
      </div>

      {activeTab === "overview" && (
        <>
          <h2>Customer Credit Accounts</h2>

          <input
            placeholder="Search customer name, phone or code"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          <button onClick={loadCustomers} disabled={loading}>
            {loading ? "Loading..." : "Refresh"}
          </button>

          <div style={{ overflowX: "auto" }}>
            <table border="1" cellPadding="10" style={{ width: "100%", marginTop: 15 }}>
              <thead>
                <tr>
                  <th>Customer Code</th>
                  <th>Customer Name</th>
                  <th>Phone</th>
                  <th>Credit Limit</th>
                  <th>Outstanding</th>
                  <th>Available Credit</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>
                {filteredCustomers.map((customer) => {
                  const limit = Number(customer.credit_limit || 0);
                  const outstanding = Number(customer.outstanding_balance || 0);
                  const available = Math.max(0, limit - outstanding);

                  return (
                    <tr key={customer.id}>
                      <td>{customer.customer_code}</td>
                      <td>{customer.customer_name}</td>
                      <td>{customer.phone}</td>
                      <td>{money(limit)}</td>
                      <td>{money(outstanding)}</td>
                      <td>{money(available)}</td>

                      <td>
                        {outstanding > limit
                          ? "Exceeded Limit"
                          : outstanding > 0
                          ? "Outstanding"
                          : "Clear"}
                      </td>

                      <td>
                        <button
                          onClick={() => loadHistory(customer)}
                        >
                          View History
                        </button>

                        <button
                          onClick={() => {
                            setSelectedCustomer(customer);
                            setActiveTab("payments");
                          }}
                        >
                          Pay
                        </button>

                        <button
                          onClick={() => {
                            setSelectedCustomer(customer);
                            setActiveTab("credit");
                          }}
                        >
                          Add Credit
                        </button>
                      </td>
                    </tr>
                  );
                })}

                {filteredCustomers.length === 0 && (
                  <tr>
                    <td colSpan="8">No customers found.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      )}

      {(activeTab === "payments" || activeTab === "credit") && (
        <div style={{ maxWidth: 550 }}>

          <h2>
            {activeTab === "payments"
              ? "Record Customer Payment"
              : "Add Customer Credit"}
          </h2>

          <label>Select Customer</label>

          <select
            value={selectedCustomer?.id || ""}
            onChange={(e) => {
              const customer = customers.find(
                (item) => String(item.id) === e.target.value
              );
              setSelectedCustomer(customer || null);
            }}
          >
            <option value="">Select Customer</option>

            {customers.map((customer) => (
              <option key={customer.id} value={customer.id}>
                {customer.customer_name} - {customer.phone}
              </option>
            ))}
          </select>

          {selectedCustomer && (
            <div style={{ margin: "15px 0" }}>
              <p>Customer: {selectedCustomer.customer_name}</p>
              <p>Credit Limit: {money(selectedCustomer.credit_limit)}</p>
              <p>Outstanding: {money(selectedCustomer.outstanding_balance)}</p>
            </div>
          )}

          {activeTab === "credit" && (
            <form onSubmit={recordCredit}>
              <label>Credit Amount</label>
              <br />

              <input
                type="number"
                min="0.01"
                step="0.01"
                value={creditAmount}
                onChange={(e) => setCreditAmount(e.target.value)}
                required
              />

              <br />

              <label>Description</label>
              <br />

              <textarea
                value={creditDescription}
                onChange={(e) => setCreditDescription(e.target.value)}
                placeholder="Enter credit description"
              />

              <br />

              <button
                type="submit"
                disabled={!selectedCustomer}
              >
                Save Credit
              </button>
            </form>
          )}

          {activeTab === "payments" && (
            <form onSubmit={recordPayment}>
              <label>Payment Amount</label>
              <br />

              <input
                type="number"
                min="0.01"
                step="0.01"
                value={paymentAmount}
                onChange={(e) => setPaymentAmount(e.target.value)}
                required
              />

              <br />

              <label>Payment Method</label>
              <br />

              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
              >
                <option value="Cash">Cash</option>
                <option value="UPI">UPI</option>
                <option value="Card">Card</option>
                <option value="Bank Transfer">Bank Transfer</option>
              </select>

              <br />

              <label>Description</label>
              <br />

              <textarea
                value={paymentDescription}
                onChange={(e) => setPaymentDescription(e.target.value)}
                placeholder="Enter payment details"
              />

              <br />

              <button
                type="submit"
                disabled={!selectedCustomer}
              >
                Record Payment
              </button>
            </form>
          )}
        </div>
      )}

      {activeTab === "history" && selectedCustomer && (
        <div>
          <button onClick={() => setActiveTab("overview")}>
            Back
          </button>

          <h2>Credit History</h2>

          <p>Customer: {selectedCustomer.customer_name}</p>
          <p>Phone: {selectedCustomer.phone}</p>
          <p>Outstanding: {money(selectedCustomer.outstanding_balance)}</p>

          <table border="1" cellPadding="10" style={{ width: "100%" }}>
            <thead>
              <tr>
                <th>Transaction ID</th>
                <th>Type</th>
                <th>Amount</th>
                <th>Reference</th>
                <th>Description</th>
                <th>Date</th>
              </tr>
            </thead>

            <tbody>
              {history.map((transaction, index) => (
                <tr key={transaction.id || index}>
                  <td>{transaction.id || "-"}</td>
                  <td>{transaction.transaction_type || transaction.type || "-"}</td>
                  <td>{money(getAmount(transaction))}</td>
                  <td>{transaction.reference || "-"}</td>
                  <td>{transaction.description || "-"}</td>
                  <td>
                    {transaction.created_at
                      ? new Date(transaction.created_at).toLocaleString()
                      : "-"}
                  </td>
                </tr>
              ))}

              {history.length === 0 && (
                <tr>
                  <td colSpan="6">No credit transactions found.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

    </div>
  );
}
