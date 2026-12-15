import React, { useEffect, useState } from "react";
import axios from "axios";

const API = "http://127.0.0.1:8000";

const BulkPurchases = () => {
  const token = localStorage.getItem("vivo_token");

  const headers = {
    Authorization: `Bearer ${token}`,
  };

  const [products, setProducts] = useState([]);
  const [purchases, setPurchases] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [form, setForm] = useState({
    supplier_name: "",
    supplier_contact: "",
    supplier_invoice: "",
    purchase_date: new Date().toISOString().split("T")[0],
    payment_status: "UNPAID",
    notes: "",
  });

  const [items, setItems] = useState([
    { product_id: "", quantity: 1, unit_cost: "" },
  ]);

  useEffect(() => {
    fetchProducts();
    fetchPurchases();
  }, []);

  const fetchProducts = async () => {
    try {
      const response = await axios.get(`${API}/api/products`, { headers });
      setProducts(Array.isArray(response.data) ? response.data : []);
    } catch (err) {
      setError("Unable to load products.");
    }
  };

  const fetchPurchases = async () => {
    try {
      const response = await axios.get(`${API}/api/bulk-purchases`, {
        headers,
      });

      setPurchases(
        Array.isArray(response.data)
          ? response.data
          : response.data.purchases || []
      );
    } catch (err) {
      setError("Unable to load purchase history.");
    }
  };

  const updateForm = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const updateItem = (index, field, value) => {
    const updated = [...items];
    updated[index][field] = value;
    setItems(updated);
  };

  const addItem = () => {
    setItems([
      ...items,
      { product_id: "", quantity: 1, unit_cost: "" },
    ]);
  };

  const removeItem = (index) => {
    if (items.length === 1) return;
    setItems(items.filter((_, i) => i !== index));
  };

  const total = items.reduce((sum, item) => {
    return (
      sum +
      Number(item.quantity || 0) * Number(item.unit_cost || 0)
    );
  }, 0);

  const submitPurchase = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (!form.supplier_name.trim()) {
      setError("Please enter the supplier name.");
      return;
    }

    if (
      items.some(
        (item) =>
          !item.product_id ||
          Number(item.quantity) <= 0 ||
          Number(item.unit_cost) <= 0
      )
    ) {
      setError("Select a product and enter valid quantities and prices.");
      return;
    }

    const payload = {
      ...form,
      items: items.map((item) => ({
        product_id: Number(item.product_id),
        quantity: Number(item.quantity),
        unit_cost: Number(item.unit_cost),
      })),
    };

    try {
      setLoading(true);

      await axios.post(`${API}/api/bulk-purchases`, payload, {
        headers,
      });

      setSuccess(
        "Bulk purchase recorded successfully. Inventory has been updated."
      );

      setForm({
        supplier_name: "",
        supplier_contact: "",
        supplier_invoice: "",
        purchase_date: new Date().toISOString().split("T")[0],
        payment_status: "UNPAID",
        notes: "",
      });

      setItems([{ product_id: "", quantity: 1, unit_cost: "" }]);

      await Promise.all([fetchProducts(), fetchPurchases()]);
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          "Failed to record purchase. Please check the details."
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

  return (
    <div className="bulk-purchases">
      <div className="page-heading">
        <div>
          <h1>Bulk Purchases</h1>
          <p>Manage supplier purchases and incoming inventory.</p>
        </div>
      </div>

      <div className="purchase-stats">
        <div className="purchase-stat-card">
          <span>Total Purchases</span>
          <h2>{purchases.length}</h2>
        </div>

        <div className="purchase-stat-card">
          <span>Total Purchase Value</span>
          <h2>
            {currency(
              purchases.reduce(
                (sum, purchase) =>
                  sum + Number(purchase.grand_total || 0),
                0
              )
            )}
          </h2>
        </div>

        <div className="purchase-stat-card">
          <span>Suppliers</span>
          <h2>
            {
              new Set(
                purchases.map((purchase) => purchase.supplier_name)
              ).size
            }
          </h2>
        </div>
      </div>

      {error && <div className="purchase-alert error">{error}</div>}
      {success && <div className="purchase-alert success">{success}</div>}

      <form className="purchase-form" onSubmit={submitPurchase}>
        <h2>Record New Purchase</h2>

        <div className="purchase-form-grid">
          <div>
            <label>Supplier Name *</label>
            <input
              name="supplier_name"
              value={form.supplier_name}
              onChange={updateForm}
              placeholder="Enter supplier name"
              required
            />
          </div>

          <div>
            <label>Supplier Contact</label>
            <input
              name="supplier_contact"
              value={form.supplier_contact}
              onChange={updateForm}
              placeholder="Phone or email"
            />
          </div>

          <div>
            <label>Supplier Invoice Number</label>
            <input
              name="supplier_invoice"
              value={form.supplier_invoice}
              onChange={updateForm}
              placeholder="Invoice reference"
            />
          </div>

          <div>
            <label>Purchase Date</label>
            <input
              type="date"
              name="purchase_date"
              value={form.purchase_date}
              onChange={updateForm}
              required
            />
          </div>

          <div>
            <label>Payment Status</label>
            <select
              name="payment_status"
              value={form.payment_status}
              onChange={updateForm}
            >
              <option value="UNPAID">Unpaid</option>
              <option value="PAID">Paid</option>
              <option value="PARTIALLY_PAID">Partially Paid</option>
            </select>
          </div>

          <div>
            <label>Notes</label>
            <input
              name="notes"
              value={form.notes}
              onChange={updateForm}
              placeholder="Additional details"
            />
          </div>
        </div>

        <div className="purchase-items-heading">
          <h3>Purchase Items</h3>
          <button type="button" onClick={addItem}>
            + Add Product
          </button>
        </div>

        {items.map((item, index) => (
          <div className="purchase-item-row" key={index}>
            <div>
              <label>Product</label>
              <select
                value={item.product_id}
                onChange={(e) =>
                  updateItem(index, "product_id", e.target.value)
                }
                required
              >
                <option value="">Select product</option>
                {products
                  .filter((product) => product.is_active !== false)
                  .map((product) => (
                    <option key={product.id} value={product.id}>
                      {product.product_name} ({product.product_code})
                    </option>
                  ))}
              </select>
            </div>

            <div>
              <label>Quantity</label>
              <input
                type="number"
                min="1"
                value={item.quantity}
                onChange={(e) =>
                  updateItem(index, "quantity", e.target.value)
                }
                required
              />
            </div>

            <div>
              <label>Unit Cost (₹)</label>
              <input
                type="number"
                min="0.01"
                step="0.01"
                value={item.unit_cost}
                onChange={(e) =>
                  updateItem(index, "unit_cost", e.target.value)
                }
                placeholder="Enter cost"
                required
              />
            </div>

            <div>
              <label>Line Total</label>
              <div className="purchase-line-total">
                {currency(
                  Number(item.quantity || 0) *
                    Number(item.unit_cost || 0)
                )}
              </div>
            </div>

            <button
              type="button"
              className="remove-purchase-item"
              onClick={() => removeItem(index)}
              disabled={items.length === 1}
            >
              Remove
            </button>
          </div>
        ))}

        <div className="purchase-total">
          <span>Purchase Total</span>
          <strong>{currency(total)}</strong>
        </div>

        <button
          type="submit"
          className="purchase-submit"
          disabled={loading}
        >
          {loading ? "Saving Purchase..." : "Record Purchase"}
        </button>
      </form>

      <div className="purchase-history">
        <h2>Purchase History</h2>

        <div className="purchase-table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Purchase Number</th>
                <th>Supplier</th>
                <th>Date</th>
                <th>Items</th>
                <th>Total Amount</th>
                <th>Payment Status</th>
              </tr>
            </thead>

            <tbody>
              {purchases.length === 0 ? (
                <tr>
                  <td colSpan="6">No purchase records available.</td>
                </tr>
              ) : (
                purchases.map((purchase) => (
                  <tr key={purchase.id}>
                    <td>{purchase.purchase_number || "-"}</td>
                    <td>{purchase.supplier_name}</td>
                    <td>
                      {purchase.purchase_date
                        ? String(purchase.purchase_date).slice(0, 10)
                        : "-"}
                    </td>
                    <td>
                      {purchase.items?.length ??
                        purchase.item_count ??
                        "-"}
                    </td>
                    <td>{currency(purchase.grand_total)}</td>
                    <td>
                      <span
                        className={`purchase-status ${String(
                          purchase.payment_status || "UNPAID"
                        ).toLowerCase()}`}
                      >
                        {purchase.payment_status || "UNPAID"}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <style>{`
        .bulk-purchases {
          padding: 24px;
          color: #e8eaf5;
        }

        .bulk-purchases .page-heading {
          margin-bottom: 24px;
        }

        .bulk-purchases h1 {
          font-size: 28px;
          margin: 0 0 8px;
        }

        .bulk-purchases p {
          color: #9ca3b8;
          margin: 0;
        }

        .purchase-stats {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 18px;
          margin-bottom: 24px;
        }

        .purchase-stat-card,
        .purchase-form,
        .purchase-history {
          background: #151a2c;
          border: 1px solid #29304a;
          border-radius: 14px;
          padding: 22px;
        }

        .purchase-stat-card span {
          color: #a6acc1;
          font-size: 13px;
        }

        .purchase-stat-card h2 {
          margin: 12px 0 0;
          color: #a78bfa;
          font-size: 25px;
        }

        .purchase-form h2,
        .purchase-history h2 {
          margin-top: 0;
          margin-bottom: 22px;
        }

        .purchase-form-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 18px;
        }

        .bulk-purchases label {
          display: block;
          color: #b9bfd2;
          font-size: 13px;
          margin-bottom: 8px;
        }

        .bulk-purchases input,
        .bulk-purchases select {
          width: 100%;
          box-sizing: border-box;
          padding: 12px;
          background: #0e1323;
          color: #fff;
          border: 1px solid #343c59;
          border-radius: 8px;
          outline: none;
        }

        .bulk-purchases input:focus,
        .bulk-purchases select:focus {
          border-color: #8b5cf6;
        }

        .purchase-items-heading {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin: 28px 0 16px;
        }

        .purchase-items-heading h3 {
          margin: 0;
        }

        .purchase-items-heading button,
        .purchase-submit {
          background: #7c3aed;
          color: white;
          border: none;
          padding: 11px 18px;
          border-radius: 8px;
          cursor: pointer;
          font-weight: 600;
        }

        .purchase-item-row {
          display: grid;
          grid-template-columns: 2fr 1fr 1fr 1fr auto;
          gap: 12px;
          align-items: end;
          margin-bottom: 16px;
          padding: 15px;
          background: #101527;
          border: 1px solid #29304a;
          border-radius: 10px;
        }

        .purchase-line-total {
          padding: 12px 0;
          font-weight: 600;
        }

        .remove-purchase-item {
          background: #3b1c2b;
          color: #fda4af;
          border: none;
          border-radius: 8px;
          padding: 11px;
          cursor: pointer;
        }

        .remove-purchase-item:disabled {
          opacity: 0.4;
          cursor: not-allowed;
        }

        .purchase-total {
          display: flex;
          justify-content: flex-end;
          align-items: center;
          gap: 25px;
          padding: 20px 0;
          font-size: 16px;
        }

        .purchase-total strong {
          font-size: 24px;
          color: #a78bfa;
        }

        .purchase-submit {
          width: 100%;
          padding: 14px;
          margin-top: 8px;
        }

        .purchase-submit:disabled {
          opacity: 0.6;
          cursor: wait;
        }

        .purchase-history {
          margin-top: 24px;
        }

        .purchase-table-wrapper {
          overflow-x: auto;
        }

        .purchase-history table {
          width: 100%;
          border-collapse: collapse;
          min-width: 700px;
        }

        .purchase-history th,
        .purchase-history td {
          padding: 14px;
          text-align: left;
          border-bottom: 1px solid #29304a;
          font-size: 13px;
        }

        .purchase-history th {
          color: #aeb5ca;
          font-weight: 600;
        }

        .purchase-status {
          display: inline-block;
          padding: 6px 10px;
          border-radius: 20px;
          background: #28223d;
          color: #c4b5fd;
          font-size: 11px;
        }

        .purchase-status.paid {
          background: #12372d;
          color: #6ee7b7;
        }

        .purchase-status.unpaid {
          background: #40252b;
          color: #fda4af;
        }

        .purchase-alert {
          padding: 13px;
          border-radius: 8px;
          margin-bottom: 16px;
        }

        .purchase-alert.error {
          background: #40252b;
          color: #fda4af;
        }

        .purchase-alert.success {
          background: #12372d;
          color: #6ee7b7;
        }

        @media (max-width: 850px) {
          .purchase-item-row {
            grid-template-columns: 1fr 1fr;
          }

          .purchase-stats,
          .purchase-form-grid {
            grid-template-columns: 1fr;
          }
        }
      `}</style>
    </div>
  );
};

export default BulkPurchases;
