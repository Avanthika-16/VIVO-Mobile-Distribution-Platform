import { useEffect, useState } from "react";
import axios from "axios";

const API = "http://127.0.0.1:8000";

export default function InventoryManagement({ role }) {
  const [products, setProducts] = useState([]);
  const [movements, setMovements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("ALL");

  const [selectedProduct, setSelectedProduct] = useState("");
  const [movementType, setMovementType] = useState("STOCK_IN");
  const [quantity, setQuantity] = useState("");
  const [reference, setReference] = useState("");
  const [notes, setNotes] = useState("");

  const token = localStorage.getItem("vivo_token");

  const api = axios.create({
    baseURL: API,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
  });

  const loadInventory = async () => {
    try {
      setLoading(true);
      setError("");

      const [productResponse, movementResponse] = await Promise.all([
        api.get("/api/products"),
        api.get("/api/inventory/movements"),
      ]);

      const productData = productResponse.data;
      const movementData = movementResponse.data;

      setProducts(
        Array.isArray(productData)
          ? productData
          : productData.products || []
      );

      setMovements(
        Array.isArray(movementData)
          ? movementData
          : movementData.movements || []
      );
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          "Unable to load inventory. Check that the backend is running."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadInventory();
  }, []);

  const activeProducts = products.filter(
    (product) => product.is_active !== false
  );

  const totalStock = activeProducts.reduce(
    (total, product) => total + Number(product.stock_quantity || 0),
    0
  );

  const lowStock = activeProducts.filter(
    (product) =>
      Number(product.stock_quantity || 0) > 0 &&
      Number(product.stock_quantity || 0) <=
        Number(product.reorder_level || 10)
  );

  const outOfStock = activeProducts.filter(
    (product) => Number(product.stock_quantity || 0) <= 0
  );

  const filteredProducts = activeProducts.filter((product) => {
    const name = `${product.product_name || ""} ${
      product.model || ""
    } ${product.sku || ""}`.toLowerCase();

    const matchesSearch = name.includes(search.toLowerCase());
    const stock = Number(product.stock_quantity || 0);
    const reorder = Number(product.reorder_level || 10);

    let matchesFilter = true;

    if (filter === "LOW") {
      matchesFilter = stock > 0 && stock <= reorder;
    } else if (filter === "OUT") {
      matchesFilter = stock <= 0;
    } else if (filter === "AVAILABLE") {
      matchesFilter = stock > reorder;
    }

    return matchesSearch && matchesFilter;
  });

  const submitMovement = async (event) => {
    event.preventDefault();

    if (role !== "wholesale") {
      setError("Only wholesale users can modify stock.");
      return;
    }

    if (!selectedProduct || !quantity || Number(quantity) <= 0) {
      setError("Select a product and enter a valid quantity.");
      return;
    }

    try {
      setError("");
      setMessage("");

      const payload = {
        quantity: Number(quantity),
        reference,
        notes,
      };

      const endpoint =
        movementType === "STOCK_IN"
          ? `/api/inventory/stock-in/${selectedProduct}`
          : movementType === "STOCK_OUT"
          ? `/api/inventory/stock-out/${selectedProduct}`
          : `/api/inventory/adjustment/${selectedProduct}`;

      await api.post(endpoint, payload);

      setMessage("Inventory updated successfully.");
      setQuantity("");
      setReference("");
      setNotes("");
      setSelectedProduct("");

      await loadInventory();
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          "Unable to update stock. Please check the entered details."
      );
    }
  };

  const cardStyle = {
    background: "#171c2e",
    border: "1px solid #29314b",
    borderRadius: "12px",
    padding: "20px",
    color: "#fff",
  };

  const inputStyle = {
    width: "100%",
    padding: "11px 12px",
    background: "#101629",
    border: "1px solid #343d59",
    borderRadius: "7px",
    color: "#fff",
    outline: "none",
    boxSizing: "border-box",
  };

  if (loading) {
    return (
      <div style={{ color: "#fff", padding: "30px" }}>
        Loading inventory...
      </div>
    );
  }

  return (
    <div style={{ color: "#fff", padding: "25px" }}>
      <div style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        flexWrap: "wrap",
        gap: "15px",
        marginBottom: "25px"
      }}>
        <div>
          <h1 style={{ margin: 0, fontSize: "27px" }}>
            Inventory Management
          </h1>
          <p style={{ color: "#929bb5", marginTop: "7px" }}>
            Monitor stock levels and manage inventory movements.
          </p>
        </div>

        <button
          onClick={loadInventory}
          style={{
            background: "#6658e8",
            color: "#fff",
            border: "none",
            padding: "11px 18px",
            borderRadius: "7px",
            cursor: "pointer",
          }}
        >
          Refresh Inventory
        </button>
      </div>

      {error && (
        <div style={{
          background: "#4a202b",
          color: "#ffb7c1",
          padding: "12px",
          borderRadius: "7px",
          marginBottom: "15px"
        }}>
          {error}
        </div>
      )}

      {message && (
        <div style={{
          background: "#173e35",
          color: "#8df0c3",
          padding: "12px",
          borderRadius: "7px",
          marginBottom: "15px"
        }}>
          {message}
        </div>
      )}

      {/* Inventory Summary */}
      <div style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
        gap: "15px",
        marginBottom: "25px"
      }}>
        <div style={cardStyle}>
          <p style={{ color: "#9da8c4", margin: 0 }}>Total Products</p>
          <h2>{activeProducts.length}</h2>
        </div>

        <div style={cardStyle}>
          <p style={{ color: "#9da8c4", margin: 0 }}>Total Stock Units</p>
          <h2>{totalStock.toLocaleString("en-IN")}</h2>
        </div>

        <div style={cardStyle}>
          <p style={{ color: "#f6c66b", margin: 0 }}>Low Stock</p>
          <h2>{lowStock.length}</h2>
        </div>

        <div style={cardStyle}>
          <p style={{ color: "#ff8290", margin: 0 }}>Out of Stock</p>
          <h2>{outOfStock.length}</h2>
        </div>
      </div>

      {/* Stock Movement Form */}
      {role === "wholesale" && (
        <div style={{ ...cardStyle, marginBottom: "25px" }}>
          <h3 style={{ marginTop: 0 }}>Update Stock</h3>

          <form onSubmit={submitMovement}>
            <div style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
              gap: "15px"
            }}>
              <div>
                <label>Movement Type</label>
                <select
                  style={inputStyle}
                  value={movementType}
                  onChange={(e) => setMovementType(e.target.value)}
                >
                  <option value="STOCK_IN">Stock In</option>
                  <option value="STOCK_OUT">Stock Out</option>
                  <option value="ADJUSTMENT">Stock Adjustment</option>
                </select>
              </div>

              <div>
                <label>Select Product</label>
                <select
                  style={inputStyle}
                  value={selectedProduct}
                  onChange={(e) => setSelectedProduct(e.target.value)}
                  required
                >
                  <option value="">Choose product</option>
                  {activeProducts.map((product) => (
                    <option key={product.id} value={product.id}>
                      {product.product_name} - {product.model || product.sku}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label>Quantity</label>
                <input
                  style={inputStyle}
                  type="number"
                  min="1"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  placeholder="Enter quantity"
                  required
                />
              </div>

              <div>
                <label>Reference</label>
                <input
                  style={inputStyle}
                  value={reference}
                  onChange={(e) => setReference(e.target.value)}
                  placeholder="Purchase / Sales reference"
                />
              </div>
            </div>

            <div style={{ marginTop: "15px" }}>
              <label>Notes</label>
              <input
                style={inputStyle}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Add movement notes"
              />
            </div>

            <button
              type="submit"
              style={{
                marginTop: "18px",
                background: "#6658e8",
                color: "#fff",
                border: "none",
                padding: "12px 25px",
                borderRadius: "7px",
                cursor: "pointer",
                fontWeight: "600"
              }}
            >
              Update Inventory
            </button>
          </form>
        </div>
      )}

      {/* Product Stock Table */}
      <div style={{ ...cardStyle, marginBottom: "25px" }}>
        <h3 style={{ marginTop: 0 }}>Current Stock Levels</h3>

        <div style={{
          display: "flex",
          gap: "12px",
          flexWrap: "wrap",
          marginBottom: "18px"
        }}>
          <input
            style={{ ...inputStyle, maxWidth: "300px" }}
            placeholder="Search product, model or SKU..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          <select
            style={{ ...inputStyle, maxWidth: "200px" }}
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="ALL">All Products</option>
            <option value="AVAILABLE">Available Stock</option>
            <option value="LOW">Low Stock</option>
            <option value="OUT">Out of Stock</option>
          </select>
        </div>

        <div style={{ overflowX: "auto" }}>
          <table style={{
            width: "100%",
            borderCollapse: "collapse",
            minWidth: "650px"
          }}>
            <thead>
              <tr style={{ color: "#9da8c4", textAlign: "left" }}>
                {["Product", "SKU", "Category", "Current Stock", "Reorder Level", "Status"].map((heading) => (
                  <th key={heading} style={{
                    padding: "13px",
                    borderBottom: "1px solid #343d59"
                  }}>
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody>
              {filteredProducts.map((product) => {
                const stock = Number(product.stock_quantity || 0);
                const reorder = Number(product.reorder_level || 10);

                const status =
                  stock <= 0
                    ? "Out of Stock"
                    : stock <= reorder
                    ? "Low Stock"
                    : "Available";

                return (
                  <tr key={product.id}>
                    <td style={{ padding: "14px", borderBottom: "1px solid #29314b" }}>
                      {product.product_name}
                    </td>
                    <td style={{ padding: "14px", borderBottom: "1px solid #29314b" }}>
                      {product.sku || "-"}
                    </td>
                    <td style={{ padding: "14px", borderBottom: "1px solid #29314b" }}>
                      {product.category || "-"}
                    </td>
                    <td style={{ padding: "14px", borderBottom: "1px solid #29314b" }}>
                      {stock}
                    </td>
                    <td style={{ padding: "14px", borderBottom: "1px solid #29314b" }}>
                      {reorder}
                    </td>
                    <td style={{ padding: "14px", borderBottom: "1px solid #29314b" }}>
                      <span style={{
                        color:
                          status === "Available"
                            ? "#8df0c3"
                            : status === "Low Stock"
                            ? "#f6c66b"
                            : "#ff8290"
                      }}>
                        {status}
                      </span>
                    </td>
                  </tr>
                );
              })}

              {filteredProducts.length === 0 && (
                <tr>
                  <td colSpan="6" style={{
                    padding: "25px",
                    textAlign: "center",
                    color: "#929bb5"
                  }}>
                    No products found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Stock Movement History */}
      <div style={cardStyle}>
        <h3 style={{ marginTop: 0 }}>Stock Movement History</h3>

        <div style={{ overflowX: "auto" }}>
          <table style={{
            width: "100%",
            borderCollapse: "collapse",
            minWidth: "650px"
          }}>
            <thead>
              <tr style={{ color: "#9da8c4", textAlign: "left" }}>
                {["Date", "Product ID", "Movement", "Quantity", "Reference", "Notes"].map((heading) => (
                  <th key={heading} style={{
                    padding: "13px",
                    borderBottom: "1px solid #343d59"
                  }}>
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody>
              {movements.map((movement) => (
                <tr key={movement.id}>
                  <td style={{ padding: "13px", borderBottom: "1px solid #29314b" }}>
                    {movement.created_at
                      ? new Date(movement.created_at).toLocaleString("en-IN")
                      : "-"}
                  </td>
                  <td style={{ padding: "13px", borderBottom: "1px solid #29314b" }}>
                    {movement.product_id}
                  </td>
                  <td style={{ padding: "13px", borderBottom: "1px solid #29314b" }}>
                    {movement.movement_type}
                  </td>
                  <td style={{ padding: "13px", borderBottom: "1px solid #29314b" }}>
                    {movement.quantity}
                  </td>
                  <td style={{ padding: "13px", borderBottom: "1px solid #29314b" }}>
                    {movement.reference || "-"}
                  </td>
                  <td style={{ padding: "13px", borderBottom: "1px solid #29314b" }}>
                    {movement.notes || "-"}
                  </td>
                </tr>
              ))}

              {movements.length === 0 && (
                <tr>
                  <td colSpan="6" style={{
                    padding: "25px",
                    textAlign: "center",
                    color: "#929bb5"
                  }}>
                    No stock movements recorded yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
