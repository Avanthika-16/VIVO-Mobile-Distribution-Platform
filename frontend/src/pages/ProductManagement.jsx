import { useEffect, useState } from "react";
import axios from "axios";
import {
  Search,
  Plus,
  Package,
  AlertTriangle,
  X,
  Boxes,
} from "lucide-react";

const API_URL = "http://127.0.0.1:8000";

const initialForm = {
  product_code: "",
  product_name: "",
  category: "",
  description: "",
  wholesale_price: "",
  retail_price: "",
  stock_quantity: "",
  reorder_level: "10",
};

function ProductManagement({ role }) {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(initialForm);

  const token = localStorage.getItem("vivo_token");
  const isWholesale = role === "wholesale";

  const pageTitle = isWholesale
    ? "Product Management"
    : "Product Catalogue";

  const pageDescription = isWholesale
    ? "Manage your Vivo product catalogue, pricing and inventory."
    : "Explore available Vivo products, pricing and stock information.";

  const fetchProducts = async () => {
    setLoading(true);
    setError("");

    try {
      const response = await axios.get(`${API_URL}/api/products`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      setProducts(Array.isArray(response.data) ? response.data : []);
    } catch (err) {
      setError(
        err.response?.data?.detail || "Unable to load products."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProducts();
  }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSaving(true);

    try {
      await axios.post(
        `${API_URL}/api/products`,
        {
          ...form,
          wholesale_price: Number(form.wholesale_price),
          retail_price: Number(form.retail_price),
          stock_quantity: Number(form.stock_quantity),
          reorder_level: Number(form.reorder_level),
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      setShowForm(false);
      setForm(initialForm);

      await fetchProducts();
    } catch (err) {
      setError(
        err.response?.data?.detail || "Unable to add product."
      );
    } finally {
      setSaving(false);
    }
  };

  const filteredProducts = products.filter((product) =>
    `${product.product_name || ""} ${product.product_code || ""} ${
      product.category || ""
    }`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  const lowStock = products.filter(
    (product) =>
      Number(product.stock_quantity) <= Number(product.reorder_level)
  ).length;

  const totalUnits = products.reduce(
    (total, product) => total + Number(product.stock_quantity || 0),
    0
  );

  const formatPrice = (price) =>
    `₹${Number(price || 0).toLocaleString("en-IN")}`;

  return (
    <div className="product-page">

      {/* PAGE HEADING */}

      <div className="product-page-heading">
        <div>
          <span className="product-page-eyebrow">
            VIVO DISTRIBUTION PLATFORM
          </span>

          <h1>{pageTitle}</h1>

          <p>{pageDescription}</p>
        </div>

        <div className="product-heading-badge">
          <Package size={19} />
          <span>Inventory</span>
        </div>
      </div>

      {/* PRODUCT STATISTICS */}

      <div className="product-stats">

        <div className="product-stat-card">
          <Package size={25} />
          <div>
            <span>Total Products</span>
            <h3>{products.length}</h3>
          </div>
        </div>

        <div className="product-stat-card">
          <AlertTriangle size={25} />
          <div>
            <span>Low Stock Products</span>
            <h3>{lowStock}</h3>
          </div>
        </div>

        <div className="product-stat-card">
          <Boxes size={25} />
          <div>
            <span>Total Units in Stock</span>
            <h3>{totalUnits.toLocaleString("en-IN")}</h3>
          </div>
        </div>

      </div>

      {/* SEARCH AND ACTIONS */}

      <div className="product-toolbar">

        <div className="product-search">
          <Search size={18} />

          <input
            type="text"
            placeholder="Search by product name, code or category..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        {isWholesale && (
          <button
            type="button"
            className="add-product-btn"
            onClick={() => {
              setError("");
              setShowForm(true);
            }}
          >
            <Plus size={18} />
            Add Product
          </button>
        )}

      </div>

      {/* ERROR MESSAGE */}

      {error && (
        <div className="product-error">
          {error}
        </div>
      )}

      {/* PRODUCT TABLE */}

      <div className="product-table-card">

        <div className="product-table-header">
          <div>
            <h3>Product Catalogue</h3>
            <p>Manage and monitor your Vivo product inventory.</p>
          </div>

          <span className="product-count">
            {filteredProducts.length} products
          </span>
        </div>

        {loading ? (
          <div className="product-message">
            Loading products...
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="product-message">
            <Package size={35} />
            <h3>No products found</h3>
            <p>
              {search
                ? "Try changing your search."
                : "Products will appear here once added."}
            </p>
          </div>
        ) : (
          <div className="table-wrapper">

            <table className="product-table">

              <thead>
                <tr>
                  <th>Product Code</th>
                  <th>Product Name</th>
                  <th>Category</th>
                  <th>Wholesale Price</th>
                  <th>Retail Price</th>
                  <th>Stock</th>
                  <th>Status</th>
                </tr>
              </thead>

              <tbody>
                {filteredProducts.map((product) => {
                  const isLow =
                    Number(product.stock_quantity) <=
                    Number(product.reorder_level);

                  return (
                    <tr key={product.id}>

                      <td>{product.product_code}</td>

                      <td>
                        <div className="product-name">
                          <Package size={17} />
                          {product.product_name}
                        </div>
                      </td>

                      <td>{product.category}</td>

                      <td className="revenue-cell">
                        {formatPrice(product.wholesale_price)}
                      </td>

                      <td>
                        {formatPrice(product.retail_price)}
                      </td>

                      <td>
                        {Number(product.stock_quantity || 0)}
                      </td>

                      <td>
                        <span
                          className={`stock-status ${
                            isLow ? "low" : "available"
                          }`}
                        >
                          {isLow ? "Low Stock" : "In Stock"}
                        </span>
                      </td>

                    </tr>
                  );
                })}
              </tbody>

            </table>

          </div>
        )}

      </div>

      {/* ADD PRODUCT MODAL */}

      {showForm && (
        <div
          className="product-modal-overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !saving) {
              setShowForm(false);
            }
          }}
        >

          <form
            className="product-modal"
            onSubmit={handleSubmit}
          >

            <div className="modal-heading">
              <div>
                <h3>Add New Product</h3>
                <p>Enter the Vivo product details below.</p>
              </div>

              <button
                type="button"
                onClick={() => setShowForm(false)}
                disabled={saving}
                aria-label="Close modal"
              >
                <X size={21} />
              </button>
            </div>

            {/* FORM FIELDS */}

            {[
              ["product_code", "Product Code", "e.g. VIVO-X200"],
              ["product_name", "Product Name", "e.g. Vivo X200 Pro"],
              ["category", "Category", "e.g. X Series"],
              ["description", "Description", "Product description"],
              ["wholesale_price", "Wholesale Price (₹)", "Enter amount"],
              ["retail_price", "Retail Price (₹)", "Enter amount"],
              ["stock_quantity", "Stock Quantity", "Enter units"],
              ["reorder_level", "Reorder Level", "Minimum stock"],
            ].map(([name, label, placeholder]) => {

              const isNumber = [
                "wholesale_price",
                "retail_price",
                "stock_quantity",
                "reorder_level",
              ].includes(name);

              const isPrice = [
                "wholesale_price",
                "retail_price",
              ].includes(name);

              return (
                <div className="form-field" key={name}>

                  <label htmlFor={name}>
                    {label}
                  </label>

                  <input
                    id={name}
                    name={name}
                    type={isNumber ? "number" : "text"}
                    min={isNumber ? "0" : undefined}
                    step={isPrice ? "0.01" : undefined}
                    placeholder={placeholder}
                    value={form[name]}
                    onChange={handleChange}
                    required={name !== "description"}
                  />

                </div>
              );
            })}

            {/* FORM ACTIONS */}

            <div className="product-form-actions">

              <button
                type="button"
                className="product-cancel-btn"
                onClick={() => setShowForm(false)}
                disabled={saving}
              >
                Cancel
              </button>

              <button
                type="submit"
                className="save-product-btn"
                disabled={saving}
              >
                {saving ? "Saving..." : "Save Product"}
              </button>

            </div>

          </form>

        </div>
      )}

    </div>
  );
}

export default ProductManagement;
