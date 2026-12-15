import { useEffect, useMemo, useState } from "react";
import axios from "axios";
import {
  RefreshCw,
  TrendingUp,
  Package,
  Wallet,
  AlertTriangle,
  Lightbulb,
  Target,
  BarChart3,
} from "lucide-react";

import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";

import "./RetailModules.css";

const API = "http://127.0.0.1:8000";

const auth = () => ({
  Authorization: `Bearer ${localStorage.getItem("vivo_token")}`,
});

const money = (value) =>
  `₹${Number(value || 0).toLocaleString("en-IN", {
    maximumFractionDigits: 2,
  })}`;

const arr = (data) =>
  Array.isArray(data)
    ? data
    : data?.items ||
      data?.results ||
      data?.sales ||
      data?.products ||
      [];

const COLORS = [
  "#8b5cf6",
  "#06b6d4",
  "#34d399",
  "#f59e0b",
  "#f472b6",
  "#60a5fa",
];

export default function RetailBusinessAnalysis() {
  const [summary, setSummary] = useState({});
  const [sales, setSales] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadData = async () => {
    setLoading(true);
    setError("");

    try {
      const results = await Promise.allSettled([
        axios.get(`${API}/api/retail/analytics/summary`, {
          headers: auth(),
        }),
        axios.get(`${API}/api/retail/sales`, {
          headers: auth(),
        }),
        axios.get(`${API}/api/retail/products`, {
          headers: auth(),
        }),
      ]);

      if (results[0].status === "fulfilled") {
        setSummary(results[0].value.data || {});
      } else {
        throw results[0].reason;
      }

      setSales(
        results[1].status === "fulfilled"
          ? arr(results[1].value.data)
          : []
      );

      setProducts(
        results[2].status === "fulfilled"
          ? arr(results[2].value.data)
          : []
      );

      if (results.slice(1).some((r) => r.status === "rejected")) {
        setError(
          "Some supporting sales or product data could not be loaded. Available analytics are shown."
        );
      }
    } catch (e) {
      setError(
        e.response?.data?.detail ||
          "Unable to load retail business analysis."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const activeSales = sales.filter(
    (sale) =>
      (sale.sale_status || "").toLowerCase() !== "cancelled"
  );

  const totalRevenue = Number(
    summary.total_revenue ??
      summary.revenue ??
      activeSales.reduce(
        (total, sale) =>
          total + Number(sale.grand_total || 0),
        0
      )
  );

  const totalCollected = Number(
    summary.total_collected ??
      summary.collected ??
      activeSales.reduce(
        (total, sale) =>
          total + Number(sale.amount_paid || 0),
        0
      )
  );

  const outstanding = Number(
    summary.outstanding_amount ??
      summary.outstanding ??
      activeSales.reduce(
        (total, sale) =>
          total + Number(sale.balance_due || 0),
        0
      )
  );

  const transactionCount = Number(
    summary.total_transactions ??
      summary.transaction_count ??
      activeSales.length
  );

  const averageOrder = Number(
    summary.average_order_value ??
      (transactionCount
        ? totalRevenue / transactionCount
        : 0)
  );

  const totalUnits = products.reduce(
    (total, product) =>
      total + Number(product.stock_quantity || 0),
    0
  );

  const lowStock = products.filter(
    (product) =>
      Number(product.stock_quantity || 0) <=
      Number(product.reorder_level || 0)
  );

  const stockValue = products.reduce(
    (total, product) =>
      total +
      Number(product.stock_quantity || 0) *
        Number(product.wholesale_price || 0),
    0
  );

  const dailyRevenue = useMemo(() => {
    const map = {};

    activeSales.forEach((sale) => {
      if (!sale.created_at) return;

      const date = new Date(sale.created_at);

      const key = date.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
      });

      map[key] =
        (map[key] || 0) +
        Number(sale.grand_total || 0);
    });

    return Object.entries(map)
      .map(([date, revenue]) => ({ date, revenue }))
      .slice(-14);
  }, [sales]);

  const paymentData = useMemo(() => {
    const map = {};

    activeSales.forEach((sale) => {
      const key = sale.payment_method || "Other";

      map[key] =
        (map[key] || 0) +
        Number(sale.amount_paid || 0);
    });

    return Object.entries(map).map(([name, value]) => ({
      name,
      value,
    }));
  }, [sales]);

  const topProducts =
    summary.top_products ||
    summary.best_sellers ||
    summary.top_selling_products ||
    [];

  const topProductRows = Array.isArray(topProducts)
    ? topProducts
    : [];

  const insights = [
    {
      icon: TrendingUp,
      title: "Revenue Performance",
      text:
        totalRevenue > 0
          ? `Retail sales have generated ${money(
              totalRevenue
            )} across ${transactionCount} completed transactions.`
          : "No completed retail revenue is available yet. Record sales to begin tracking performance.",
      type: "purple",
    },
    {
      icon: Wallet,
      title: "Collection Position",
      text:
        outstanding > 0
          ? `${money(
              outstanding
            )} remains outstanding. Follow up on unpaid and partially paid transactions.`
          : "No outstanding balance is currently recorded in the available sales data.",
      type: outstanding > 0 ? "warning" : "success",
    },
    {
      icon: AlertTriangle,
      title: "Inventory Attention",
      text:
        lowStock.length > 0
          ? `${lowStock.length} product(s) are at or below their reorder level. Review replenishment before stock runs out.`
          : "No products are currently at or below their recorded reorder level.",
      type: lowStock.length > 0 ? "warning" : "success",
    },
    {
      icon: Target,
      title: "Average Transaction",
      text:
        transactionCount > 0
          ? `The average transaction value is ${money(
              averageOrder
            )}. Consider relevant product bundles and accessories to increase basket value.`
          : "Average transaction value will be available after retail sales are recorded.",
      type: "cyan",
    },
  ];

  return (
    <div className="retail-module">

      {/* PAGE DESCRIPTION - MAIN TITLE REMOVED TO AVOID DUPLICATION */}

      <div className="retail-page-heading">
        <div>
          <div className="retail-eyebrow">
            STRATEGY & PERFORMANCE
          </div>

          <p>
            Understand revenue, payment performance,
            inventory health and business opportunities.
          </p>
        </div>

        <button
          className="rm-btn rm-btn-secondary"
          onClick={loadData}
          disabled={loading}
        >
          <RefreshCw size={16} />
          {loading ? "Refreshing..." : "Refresh Analysis"}
        </button>
      </div>

      {error && (
        <div className="rm-alert error">
          {error}
        </div>
      )}

      {/* OVERVIEW BANNER */}

      <div className="rm-analysis-banner">
        <div>
          <span>RETAIL BUSINESS OVERVIEW</span>
          <h2>Performance at a glance</h2>
          <p>
            Analysis based on the retail sales, products
            and analytics data currently available.
          </p>
        </div>

        <div className="rm-analysis-banner-icon">
          <BarChart3 size={38} />
        </div>
      </div>

      {/* KPI CARDS */}

      <div className="rm-kpis">

        <div className="rm-kpi">
          <span>Total Retail Revenue</span>
          <strong>{money(totalRevenue)}</strong>
          <small>
            <TrendingUp size={13} />
            Recorded sales value
          </small>
        </div>

        <div className="rm-kpi">
          <span>Collected Revenue</span>
          <strong>{money(totalCollected)}</strong>
          <small>
            <Wallet size={13} />
            Payments received
          </small>
        </div>

        <div className="rm-kpi">
          <span>Outstanding</span>
          <strong>{money(outstanding)}</strong>
          <small>Uncollected balance</small>
        </div>

        <div className="rm-kpi">
          <span>Average Order Value</span>
          <strong>{money(averageOrder)}</strong>
          <small>Revenue per transaction</small>
        </div>

        <div className="rm-kpi">
          <span>Transactions</span>
          <strong>{transactionCount}</strong>
          <small>Completed retail sales</small>
        </div>

        <div className="rm-kpi">
          <span>Units in Inventory</span>
          <strong>{totalUnits.toLocaleString("en-IN")}</strong>
          <small>Current product stock</small>
        </div>

        <div className="rm-kpi">
          <span>Low Stock Products</span>
          <strong>{lowStock.length}</strong>
          <small>Replenishment attention</small>
        </div>

        <div className="rm-kpi">
          <span>Inventory Cost Value</span>
          <strong>{money(stockValue)}</strong>
          <small>Stock × wholesale price</small>
        </div>

      </div>

      {/* REVENUE AND PAYMENT CHARTS */}

      <div className="rm-chart-grid">

        <section className="rm-panel">
          <div className="rm-panel-heading">
            <div>
              <h2>Retail Revenue Trend</h2>
              <p>
                Daily revenue from recorded completed sales.
              </p>
            </div>

            <span className="rm-chart-tag">
              LAST 14 SALES DATES
            </span>
          </div>

          <div className="rm-chart rm-chart-tall">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={dailyRevenue}>
                <defs>
                  <linearGradient
                    id="retailRevenueFill"
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop
                      offset="0%"
                      stopColor="#8b5cf6"
                      stopOpacity={0.42}
                    />
                    <stop
                      offset="100%"
                      stopColor="#8b5cf6"
                      stopOpacity={0.02}
                    />
                  </linearGradient>
                </defs>

                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="#29364d"
                />

                <XAxis
                  dataKey="date"
                  stroke="#94a3b8"
                />

                <YAxis stroke="#94a3b8" />

                <Tooltip
                  formatter={(value) => money(value)}
                  contentStyle={{
                    background: "#111c30",
                    border: "1px solid #465477",
                    borderRadius: 10,
                  }}
                />

                <Area
                  type="monotone"
                  dataKey="revenue"
                  stroke="#a78bfa"
                  strokeWidth={3}
                  fill="url(#retailRevenueFill)"
                />
              </AreaChart>
            </ResponsiveContainer>

            {!dailyRevenue.length && (
              <div className="rm-chart-empty">
                Revenue trends will appear when sales are recorded.
              </div>
            )}
          </div>
        </section>

        <section className="rm-panel">
          <div className="rm-panel-heading">
            <div>
              <h2>Payment Mix</h2>
              <p>
                Collected value by payment method.
              </p>
            </div>
          </div>

          <div className="rm-chart rm-chart-tall">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={paymentData}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={60}
                  outerRadius={95}
                  paddingAngle={4}
                >
                  {paymentData.map((item, index) => (
                    <Cell
                      key={item.name}
                      fill={COLORS[index % COLORS.length]}
                    />
                  ))}
                </Pie>

                <Tooltip
                  formatter={(value) => money(value)}
                />

                <Legend />
              </PieChart>
            </ResponsiveContainer>

            {!paymentData.length && (
              <div className="rm-chart-empty">
                Payment analysis will appear when transactions exist.
              </div>
            )}
          </div>
        </section>

      </div>

      {/* INVENTORY AND TOP PRODUCTS */}

      <div className="rm-chart-grid">

        <section className="rm-panel">
          <div className="rm-panel-heading">
            <div>
              <h2>Product Inventory Health</h2>
              <p>
                Current stock quantity by product.
              </p>
            </div>
          </div>

          <div className="rm-chart rm-chart-tall">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={products.slice(0, 10)}
                layout="vertical"
                margin={{ left: 15, right: 15 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="#29364d"
                />

                <XAxis
                  type="number"
                  stroke="#94a3b8"
                />

                <YAxis
                  type="category"
                  dataKey="product_name"
                  width={110}
                  stroke="#94a3b8"
                />

                <Tooltip />

                <Bar
                  dataKey="stock_quantity"
                  fill="#06b6d4"
                  radius={[0, 6, 6, 0]}
                />
              </BarChart>
            </ResponsiveContainer>

            {!products.length && (
              <div className="rm-chart-empty">
                No product inventory data available.
              </div>
            )}
          </div>
        </section>

        <section className="rm-panel">
          <div className="rm-panel-heading">
            <div>
              <h2>Top Products</h2>
              <p>
                Best sellers returned by analytics.
              </p>
            </div>
          </div>

          <div className="rm-ranking-list">
            {topProductRows.slice(0, 7).map((product, index) => (
              <div
                className="rm-ranking-row"
                key={
                  product.product_id ||
                  product.id ||
                  index
                }
              >
                <span className="rm-rank">
                  {String(index + 1).padStart(2, "0")}
                </span>

                <div>
                  <strong>
                    {product.product_name ||
                      product.name ||
                      "Product"}
                  </strong>

                  <small>
                    {product.quantity_sold ??
                      product.units_sold ??
                      product.quantity ??
                      0}{" "}
                    units sold
                  </small>
                </div>

                <strong>
                  {money(
                    product.revenue ||
                      product.total_revenue ||
                      0
                  )}
                </strong>
              </div>
            ))}

            {!topProductRows.length && (
              <div className="rm-empty">
                No top-product ranking was returned by the analytics endpoint.
              </div>
            )}
          </div>
        </section>

      </div>

      {/* INVENTORY REPLENISHMENT */}

      <section className="rm-panel">
        <div className="rm-panel-heading">
          <div>
            <h2>Inventory Replenishment Monitor</h2>
            <p>
              Products at or below their reorder thresholds.
            </p>
          </div>

          <span
            className={`rm-status ${
              lowStock.length ? "pending" : "paid"
            }`}
          >
            {lowStock.length} require attention
          </span>
        </div>

        <div className="rm-table-wrap">
          <table className="rm-table">
            <thead>
              <tr>
                <th>Product</th>
                <th>Code</th>
                <th>Category</th>
                <th>Available Stock</th>
                <th>Reorder Level</th>
                <th>Wholesale Price</th>
                <th>Stock Status</th>
              </tr>
            </thead>

            <tbody>
              {lowStock.map((product) => (
                <tr key={product.id}>
                  <td>
                    <strong>{product.product_name}</strong>
                  </td>

                  <td>{product.product_code}</td>
                  <td>{product.category}</td>
                  <td>{product.stock_quantity}</td>
                  <td>{product.reorder_level}</td>
                  <td>{money(product.wholesale_price)}</td>

                  <td>
                    <span className="rm-status pending">
                      {Number(product.stock_quantity) <= 0
                        ? "Out of stock"
                        : "Low stock"}
                    </span>
                  </td>
                </tr>
              ))}

              {!lowStock.length && (
                <tr>
                  <td colSpan="7" className="rm-empty">
                    No products currently require replenishment.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* BUSINESS INSIGHTS */}

      <section className="rm-panel">
        <div className="rm-panel-heading">
          <div>
            <h2>
              <Lightbulb size={19} />
              Business Insights & Recommendations
            </h2>

            <p>
              Operational observations generated from the available retail data.
            </p>
          </div>
        </div>

        <div className="rm-insights-grid">
          {insights.map((item, index) => {
            const Icon = item.icon;

            return (
              <div
                className={`rm-insight ${item.type}`}
                key={index}
              >
                <div className="rm-insight-icon">
                  <Icon size={19} />
                </div>

                <div>
                  <h3>{item.title}</h3>
                  <p>{item.text}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {loading && (
        <div className="rm-loading">
          Updating business analysis...
        </div>
      )}

    </div>
  );
}
