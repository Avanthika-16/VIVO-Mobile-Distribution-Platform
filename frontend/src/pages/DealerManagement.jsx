import React, { useEffect, useState } from "react";
import axios from "axios";

const API = "http://127.0.0.1:8000";

const DealerManagement = () => {
  const token = localStorage.getItem("vivo_token");
  const headers = { Authorization: `Bearer ${token}` };

  const [dealers, setDealers] = useState([]);
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [selectedDealer, setSelectedDealer] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const emptyForm = {
    dealer_code: "",
    dealer_name: "",
    contact_person: "",
    email: "",
    phone: "",
    address: "",
    city: "",
    state: "",
    pincode: "",
    gst_number: "",
    credit_limit: 0,
  };

  const [form, setForm] = useState(emptyForm);

  useEffect(() => {
    fetchDealers();
  }, []);

  const fetchDealers = async () => {
    try {
      const response = await axios.get(`${API}/api/dealers`, { headers });
      setDealers(
        Array.isArray(response.data)
          ? response.data
          : response.data.dealers || []
      );
    } catch (err) {
      setError(err.response?.data?.detail || "Unable to load dealers.");
    }
  };

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (!form.dealer_code.trim() || !form.dealer_name.trim()) {
      setError("Dealer code and dealer name are required.");
      return;
    }

    if (Number(form.credit_limit) < 0) {
      setError("Credit limit cannot be negative.");
      return;
    }

    try {
      setLoading(true);

      const payload = {
        ...form,
        credit_limit: Number(form.credit_limit || 0),
      };

      await axios.post(`${API}/api/dealers`, payload, { headers });

      setSuccess("Dealer registered successfully!");
      setForm(emptyForm);
      setShowForm(false);
      await fetchDealers();
    } catch (err) {
      setError(
        err.response?.data?.detail || "Unable to register dealer."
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

  const filteredDealers = dealers.filter((dealer) =>
    [
      dealer.dealer_name,
      dealer.dealer_code,
      dealer.contact_person,
      dealer.phone,
      dealer.city,
      dealer.email,
    ]
      .join(" ")
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  const totalOutstanding = dealers.reduce(
    (sum, dealer) => sum + Number(dealer.outstanding_balance || 0),
    0
  );

  const totalCredit = dealers.reduce(
    (sum, dealer) => sum + Number(dealer.credit_limit || 0),
    0
  );

  const activeDealers = dealers.filter(
    (dealer) => dealer.is_active !== false
  ).length;

  return (
    <div className="dealer-management">
      <div className="dealer-header">
        <div>
          <h1>Dealer Management</h1>
          <p>Manage wholesale dealers and their business accounts.</p>
        </div>

        <button
          className="dealer-add-btn"
          onClick={() => {
            setShowForm(!showForm);
            setError("");
            setSuccess("");
          }}
        >
          {showForm ? "Close Form" : "+ Add New Dealer"}
        </button>
      </div>

      {error && <div className="dealer-alert error">{error}</div>}
      {success && <div className="dealer-alert success">{success}</div>}

      <div className="dealer-stats">
        <div className="dealer-stat">
          <span>Total Dealers</span>
          <h2>{dealers.length}</h2>
        </div>

        <div className="dealer-stat">
          <span>Active Dealers</span>
          <h2>{activeDealers}</h2>
        </div>

        <div className="dealer-stat">
          <span>Total Credit Limits</span>
          <h2>{currency(totalCredit)}</h2>
        </div>

        <div className="dealer-stat">
          <span>Outstanding Balance</span>
          <h2>{currency(totalOutstanding)}</h2>
        </div>
      </div>

      {showForm && (
        <form className="dealer-form" onSubmit={handleSubmit}>
          <h2>Register New Dealer</h2>

          <div className="dealer-form-grid">
            <div>
              <label>Dealer Code *</label>
              <input
                name="dealer_code"
                value={form.dealer_code}
                onChange={handleChange}
                placeholder="Example: DLR001"
                required
              />
            </div>

            <div>
              <label>Dealer Name *</label>
              <input
                name="dealer_name"
                value={form.dealer_name}
                onChange={handleChange}
                placeholder="Enter business name"
                required
              />
            </div>

            <div>
              <label>Contact Person</label>
              <input
                name="contact_person"
                value={form.contact_person}
                onChange={handleChange}
                placeholder="Contact person"
              />
            </div>

            <div>
              <label>Email</label>
              <input
                type="email"
                name="email"
                value={form.email}
                onChange={handleChange}
                placeholder="dealer@example.com"
              />
            </div>

            <div>
              <label>Phone Number</label>
              <input
                name="phone"
                value={form.phone}
                onChange={handleChange}
                placeholder="Phone number"
              />
            </div>

            <div>
              <label>GST Number</label>
              <input
                name="gst_number"
                value={form.gst_number}
                onChange={handleChange}
                placeholder="GST identification number"
              />
            </div>

            <div>
              <label>City</label>
              <input
                name="city"
                value={form.city}
                onChange={handleChange}
                placeholder="City"
              />
            </div>

            <div>
              <label>State</label>
              <input
                name="state"
                value={form.state}
                onChange={handleChange}
                placeholder="State"
              />
            </div>

            <div>
              <label>Pincode</label>
              <input
                name="pincode"
                value={form.pincode}
                onChange={handleChange}
                placeholder="Pincode"
              />
            </div>

            <div>
              <label>Credit Limit (₹)</label>
              <input
                type="number"
                min="0"
                step="0.01"
                name="credit_limit"
                value={form.credit_limit}
                onChange={handleChange}
              />
            </div>

            <div className="dealer-full-width">
              <label>Business Address</label>
              <textarea
                name="address"
                value={form.address}
                onChange={handleChange}
                placeholder="Enter complete address"
                rows="3"
              />
            </div>
          </div>

          <button
            className="dealer-submit"
            type="submit"
            disabled={loading}
          >
            {loading ? "Registering..." : "Register Dealer"}
          </button>
        </form>
      )}

      <div className="dealer-list">
        <div className="dealer-list-header">
          <div>
            <h2>Registered Dealers</h2>
            <p>{filteredDealers.length} dealer records found</p>
          </div>

          <input
            className="dealer-search"
            placeholder="Search dealers..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="dealer-table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Dealer</th>
                <th>Contact</th>
                <th>Location</th>
                <th>Credit Limit</th>
                <th>Outstanding</th>
                <th>Status</th>
                <th>Details</th>
              </tr>
            </thead>

            <tbody>
              {filteredDealers.length === 0 ? (
                <tr>
                  <td colSpan="7" className="dealer-empty">
                    No dealers found.
                  </td>
                </tr>
              ) : (
                filteredDealers.map((dealer) => (
                  <tr key={dealer.id}>
                    <td>
                      <strong>{dealer.dealer_name}</strong>
                      <small>{dealer.dealer_code}</small>
                    </td>

                    <td>
                      {dealer.contact_person || "-"}
                      <small>{dealer.phone || dealer.email || "-"}</small>
                    </td>

                    <td>
                      {dealer.city || "-"}
                      <small>{dealer.state || ""}</small>
                    </td>

                    <td>{currency(dealer.credit_limit)}</td>

                    <td className="dealer-outstanding">
                      {currency(dealer.outstanding_balance)}
                    </td>

                    <td>
                      <span
                        className={`dealer-status ${
                          dealer.is_active === false ? "inactive" : "active"
                        }`}
                      >
                        {dealer.is_active === false ? "Inactive" : "Active"}
                      </span>
                    </td>

                    <td>
                      <button
                        className="dealer-view-btn"
                        onClick={() => setSelectedDealer(dealer)}
                      >
                        View
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {selectedDealer && (
        <div
          className="dealer-modal-overlay"
          onClick={() => setSelectedDealer(null)}
        >
          <div
            className="dealer-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="dealer-modal-heading">
              <h2>Dealer Details</h2>
              <button onClick={() => setSelectedDealer(null)}>×</button>
            </div>

            <h3>{selectedDealer.dealer_name}</h3>
            <p className="dealer-modal-code">
              {selectedDealer.dealer_code}
            </p>

            <div className="dealer-detail-grid">
              {[
                ["Contact Person", selectedDealer.contact_person],
                ["Email", selectedDealer.email],
                ["Phone", selectedDealer.phone],
                ["GST Number", selectedDealer.gst_number],
                ["Address", selectedDealer.address],
                ["City", selectedDealer.city],
                ["State", selectedDealer.state],
                ["Pincode", selectedDealer.pincode],
                ["Credit Limit", currency(selectedDealer.credit_limit)],
                ["Outstanding", currency(selectedDealer.outstanding_balance)],
              ].map(([label, value]) => (
                <div key={label}>
                  <span>{label}</span>
                  <strong>{value || "-"}</strong>
                </div>
              ))}
            </div>

            <button
              className="dealer-modal-close"
              onClick={() => setSelectedDealer(null)}
            >
              Close
            </button>
          </div>
        </div>
      )}

      <style>{`
        .dealer-management {
          padding: 24px;
          color: #e8eaf5;
        }

        .dealer-header,
        .dealer-list-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 16px;
          margin-bottom: 24px;
        }

        .dealer-management h1 {
          font-size: 28px;
          margin: 0 0 8px;
        }

        .dealer-management p {
          color: #9ca3b8;
          margin: 0;
        }

        .dealer-add-btn,
        .dealer-submit {
          background: #7c3aed;
          color: white;
          border: none;
          padding: 12px 18px;
          border-radius: 8px;
          cursor: pointer;
          font-weight: 600;
        }

        .dealer-stats {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 16px;
          margin-bottom: 24px;
        }

        .dealer-stat,
        .dealer-form,
        .dealer-list {
          background: #151a2c;
          border: 1px solid #29304a;
          border-radius: 14px;
          padding: 20px;
        }

        .dealer-stat span {
          color: #a6acc1;
          font-size: 13px;
        }

        .dealer-stat h2 {
          color: #a78bfa;
          font-size: 23px;
          margin: 12px 0 0;
        }

        .dealer-form {
          margin-bottom: 24px;
        }

        .dealer-form h2,
        .dealer-list h2 {
          margin: 0 0 18px;
        }

        .dealer-form-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 17px;
        }

        .dealer-management label {
          display: block;
          color: #b9bfd2;
          font-size: 13px;
          margin-bottom: 8px;
        }

        .dealer-management input,
        .dealer-management textarea {
          width: 100%;
          box-sizing: border-box;
          padding: 12px;
          background: #0e1323;
          color: white;
          border: 1px solid #343c59;
          border-radius: 8px;
          outline: none;
        }

        .dealer-management input:focus,
        .dealer-management textarea:focus {
          border-color: #8b5cf6;
        }

        .dealer-full-width {
          grid-column: 1 / -1;
        }

        .dealer-submit {
          width: 100%;
          margin-top: 20px;
          padding: 14px;
        }

        .dealer-search {
          max-width: 280px;
        }

        .dealer-list-header p {
          font-size: 13px;
        }

        .dealer-table-wrapper {
          overflow-x: auto;
        }

        .dealer-list table {
          width: 100%;
          min-width: 850px;
          border-collapse: collapse;
        }

        .dealer-list th,
        .dealer-list td {
          padding: 15px 12px;
          text-align: left;
          border-bottom: 1px solid #29304a;
          font-size: 13px;
        }

        .dealer-list th {
          color: #aeb5ca;
        }

        .dealer-list td strong,
        .dealer-list td small {
          display: block;
        }

        .dealer-list td small {
          color: #929ab0;
          margin-top: 5px;
        }

        .dealer-outstanding {
          color: #fbbf24;
          font-weight: 600;
        }

        .dealer-status {
          padding: 6px 10px;
          border-radius: 20px;
          font-size: 11px;
        }

        .dealer-status.active {
          background: #12372d;
          color: #6ee7b7;
        }

        .dealer-status.inactive {
          background: #40252b;
          color: #fda4af;
        }

        .dealer-view-btn {
          background: #29223e;
          color: #c4b5fd;
          border: 1px solid #59418c;
          padding: 7px 13px;
          border-radius: 7px;
          cursor: pointer;
        }

        .dealer-empty {
          text-align: center !important;
          color: #9ca3b8;
          padding: 30px !important;
        }

        .dealer-alert {
          padding: 13px;
          border-radius: 8px;
          margin-bottom: 16px;
        }

        .dealer-alert.error {
          background: #40252b;
          color: #fda4af;
        }

        .dealer-alert.success {
          background: #12372d;
          color: #6ee7b7;
        }

        .dealer-modal-overlay {
          position: fixed;
          inset: 0;
          background: rgba(0, 0, 0, .7);
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 20px;
          z-index: 1000;
        }

        .dealer-modal {
          width: min(650px, 100%);
          max-height: 85vh;
          overflow-y: auto;
          background: #151a2c;
          border: 1px solid #343c59;
          border-radius: 14px;
          padding: 24px;
        }

        .dealer-modal-heading {
          display: flex;
          justify-content: space-between;
          align-items: center;
        }

        .dealer-modal-heading button {
          background: transparent;
          color: white;
          border: none;
          font-size: 28px;
          cursor: pointer;
        }

        .dealer-modal h3 {
          margin-bottom: 5px;
        }

        .dealer-modal-code {
          margin-bottom: 22px !important;
        }

        .dealer-detail-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 16px;
          margin: 20px 0;
        }

        .dealer-detail-grid div {
          padding: 12px;
          background: #0e1323;
          border-radius: 8px;
          overflow-wrap: anywhere;
        }

        .dealer-detail-grid span,
        .dealer-detail-grid strong {
          display: block;
        }

        .dealer-detail-grid span {
          color: #9ca3b8;
          font-size: 12px;
          margin-bottom: 7px;
        }

        .dealer-modal-close {
          width: 100%;
          padding: 12px;
          background: #7c3aed;
          border: none;
          color: white;
          border-radius: 8px;
          cursor: pointer;
        }

        @media (max-width: 900px) {
          .dealer-stats {
            grid-template-columns: repeat(2, 1fr);
          }
        }

        @media (max-width: 600px) {
          .dealer-header,
          .dealer-list-header {
            align-items: stretch;
            flex-direction: column;
          }

          .dealer-form-grid,
          .dealer-detail-grid,
          .dealer-stats {
            grid-template-columns: 1fr;
          }

          .dealer-search {
            max-width: none;
          }
        }
      `}</style>
    </div>
  );
};

export default DealerManagement;
