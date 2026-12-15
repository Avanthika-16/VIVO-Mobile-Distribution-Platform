import { useEffect, useState, useCallback } from "react";

const API = "http://127.0.0.1:8000/api/retail";

// Get the correct authentication headers
const getHeaders = () => {
  const token = localStorage.getItem("vivo_token");

  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
};

// Reusable API request handler
const apiRequest = async (url, options = {}) => {
  const response = await fetch(url, {
    ...options,
    headers: {
      ...getHeaders(),
      ...(options.headers || {}),
    },
  });

  const data = await response.json().catch(() => ({}));

  if (response.status === 401) {
    throw new Error("Session expired. Please logout and login again.");
  }

  if (!response.ok) {
    throw new Error(
      data.detail || data.message || "Something went wrong. Please try again."
    );
  }

  return data;
};

export default function Customers() {
  const [customers, setCustomers] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [history, setHistory] = useState(null);

  const [form, setForm] = useState({
    customer_name: "",
    phone: "",
    email: "",
    address: "",
    credit_limit: 0,
  });

  const formatMoney = (amount) =>
    `₹${Number(amount || 0).toLocaleString("en-IN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;

  // Load customers
  const loadCustomers = useCallback(async () => {
    try {
      setLoading(true);

      const data = await apiRequest(
        `${API}/customers?search=${encodeURIComponent(search)}`
      );

      setCustomers(Array.isArray(data) ? data : data.customers || []);
    } catch (error) {
      console.error("Customer loading error:", error);
      setCustomers([]);
      alert(error.message);
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    loadCustomers();
  }, [loadCustomers]);

  // Handle form input
  const handleChange = (e) => {
    const { name, value } = e.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  // Open add customer form
  const openAddForm = () => {
    setEditingId(null);

    setForm({
      customer_name: "",
      phone: "",
      email: "",
      address: "",
      credit_limit: 0,
    });

    setShowForm(true);
  };

  // Open edit customer form
  const openEditForm = (customer) => {
    setEditingId(customer.id);

    setForm({
      customer_name: customer.customer_name || "",
      phone: customer.phone || "",
      email: customer.email || "",
      address: customer.address || "",
      credit_limit: customer.credit_limit || 0,
    });

    setShowForm(true);
  };

  // Save customer
  const saveCustomer = async (e) => {
    e.preventDefault();

    try {
      const url = editingId
        ? `${API}/customers/${editingId}`
        : `${API}/customers`;

      const payload = {
        ...form,
        credit_limit: Number(form.credit_limit),
      };

      await apiRequest(url, {
        method: editingId ? "PUT" : "POST",
        body: JSON.stringify(payload),
      });

      alert(editingId ? "Customer updated successfully!" : "Customer added successfully!");

      setShowForm(false);
      setEditingId(null);

      await loadCustomers();
    } catch (error) {
      console.error("Save customer error:", error);
      alert(error.message);
    }
  };

  // Deactivate customer
  const deactivateCustomer = async (id) => {
    if (!window.confirm("Are you sure you want to deactivate this customer?")) {
      return;
    }

    try {
      await apiRequest(`${API}/customers/${id}`, {
        method: "DELETE",
      });

      alert("Customer deactivated successfully!");

      await loadCustomers();
    } catch (error) {
      console.error("Deactivate customer error:", error);
      alert(error.message);
    }
  };

  // View purchase history
  const viewHistory = async (customer) => {
    try {
      const data = await apiRequest(
        `${API}/customers/${customer.id}/purchase-history`
      );

      setHistory({
        customer,
        sales: Array.isArray(data) ? data : data.sales || [],
      });
    } catch (error) {
      console.error("Purchase history error:", error);
      alert(error.message);
    }
  };

  // Statistics
  const totalOutstanding = customers.reduce(
    (sum, customer) =>
      sum + Number(customer.outstanding_balance || 0),
    0
  );

  const totalCredit = customers.reduce(
    (sum, customer) =>
      sum + Number(customer.credit_limit || 0),
    0
  );

  const customersWithDues = customers.filter(
    (customer) => Number(customer.outstanding_balance || 0) > 0
  ).length;

  return (
    <div className="customer-page">

      {/* HEADER */}
      <div className="customer-header">
        <div>
          <h1>Customer Management</h1>
          <p>Manage retail customers and their purchase records.</p>
        </div>

        <button
          className="customer-primary-btn"
          onClick={openAddForm}
        >
          + Add Customer
        </button>
      </div>

      {/* STATISTICS */}
      <div className="customer-stats">

        <div className="customer-stat-card">
          <span>Total Customers</span>
          <h2>{customers.length}</h2>
        </div>

        <div className="customer-stat-card">
          <span>Total Credit Limit</span>
          <h2>{formatMoney(totalCredit)}</h2>
        </div>

        <div className="customer-stat-card">
          <span>Outstanding Credit</span>
          <h2>{formatMoney(totalOutstanding)}</h2>
        </div>

        <div className="customer-stat-card">
          <span>Customers With Dues</span>
          <h2>{customersWithDues}</h2>
        </div>

      </div>

      {/* CUSTOMER DIRECTORY */}
      <div className="customer-table-container">

        <div className="customer-toolbar">
          <h2>Customer Directory</h2>

          <input
            type="text"
            placeholder="Search name, phone or customer ID..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="customer-table-scroll">

          <table className="customer-table">

            <thead>
              <tr>
                <th>Customer ID</th>
                <th>Customer</th>
                <th>Phone</th>
                <th>Credit Limit</th>
                <th>Outstanding</th>
                <th>Available Credit</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>

              {loading ? (
                <tr>
                  <td colSpan="7">Loading customers...</td>
                </tr>
              ) : customers.length === 0 ? (
                <tr>
                  <td colSpan="7">No customers found.</td>
                </tr>
              ) : (
                customers.map((customer) => {

                  const availableCredit =
                    customer.available_credit !== undefined
                      ? customer.available_credit
                      : Number(customer.credit_limit || 0) -
                        Number(customer.outstanding_balance || 0);

                  return (
                    <tr key={customer.id}>

                      <td>{customer.customer_code || `CUS-${customer.id}`}</td>

                      <td>
                        <strong>{customer.customer_name}</strong>
                        <small>
                          {customer.email || "No email"}
                        </small>
                      </td>

                      <td>{customer.phone || "-"}</td>

                      <td>{formatMoney(customer.credit_limit)}</td>

                      <td className="customer-danger">
                        {formatMoney(customer.outstanding_balance)}
                      </td>

                      <td>{formatMoney(availableCredit)}</td>

                      <td>
                        <div className="customer-actions">

                          <button onClick={() => openEditForm(customer)}>
                            Edit
                          </button>

                          <button onClick={() => viewHistory(customer)}>
                            History
                          </button>

                          <button
                            className="customer-delete"
                            onClick={() => deactivateCustomer(customer.id)}
                          >
                            Deactivate
                          </button>

                        </div>
                      </td>

                    </tr>
                  );
                })
              )}

            </tbody>

          </table>

        </div>
      </div>

      {/* ADD / EDIT CUSTOMER MODAL */}
      {showForm && (

        <div className="customer-modal-overlay">

          <form
            className="customer-modal"
            onSubmit={saveCustomer}
          >

            <h2>
              {editingId ? "Edit Customer" : "Add New Customer"}
            </h2>

            <label>Customer Name *</label>

            <input
              name="customer_name"
              value={form.customer_name}
              onChange={handleChange}
              required
            />

            <label>Phone Number *</label>

            <input
              name="phone"
              value={form.phone}
              onChange={handleChange}
              required
            />

            <label>Email</label>

            <input
              type="email"
              name="email"
              value={form.email}
              onChange={handleChange}
            />

            <label>Address</label>

            <textarea
              name="address"
              value={form.address}
              onChange={handleChange}
            />

            <label>Credit Limit (₹)</label>

            <input
              type="number"
              min="0"
              step="0.01"
              name="credit_limit"
              value={form.credit_limit}
              onChange={handleChange}
            />

            <div className="customer-modal-actions">

              <button
                type="button"
                onClick={() => setShowForm(false)}
              >
                Cancel
              </button>

              <button
                type="submit"
                className="customer-primary-btn"
              >
                {editingId ? "Update Customer" : "Save Customer"}
              </button>

            </div>

          </form>

        </div>
      )}

      {/* PURCHASE HISTORY MODAL */}
      {history && (

        <div className="customer-modal-overlay">

          <div className="customer-modal customer-history-modal">

            <h2>{history.customer.customer_name}</h2>

            <p>Purchase History</p>

            {history.sales.length === 0 ? (

              <p>No purchases recorded yet.</p>

            ) : (

              <div className="customer-history-list">

                {history.sales.map((sale) => (

                  <div
                    key={sale.id}
                    className="customer-history-item"
                  >

                    <div>
                      <strong>{sale.sale_number}</strong>

                      <small>
                        {sale.created_at
                          ? new Date(sale.created_at).toLocaleDateString()
                          : ""}
                      </small>
                    </div>

                    <strong>{formatMoney(sale.grand_total)}</strong>

                  </div>

                ))}

              </div>
            )}

            <button
              className="customer-primary-btn"
              onClick={() => setHistory(null)}
            >
              Close
            </button>

          </div>

        </div>
      )}

    </div>
  );
}
