import {
  IndianRupee,
  ShoppingCart,
  Package,
  TrendingUp,
  ArrowUpRight,
  ArrowDownRight,
  Smartphone,
  AlertTriangle,
  Users,
  Truck
} from "lucide-react";

import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell
} from "recharts";

const salesData = [
  { month: "Jan", retail: 320000, wholesale: 520000 },
  { month: "Feb", retail: 410000, wholesale: 610000 },
  { month: "Mar", retail: 380000, wholesale: 570000 },
  { month: "Apr", retail: 490000, wholesale: 720000 },
  { month: "May", retail: 560000, wholesale: 810000 },
  { month: "Jun", retail: 620000, wholesale: 920000 },
  { month: "Jul", retail: 580000, wholesale: 850000 },
  { month: "Aug", retail: 710000, wholesale: 1050000 },
  { month: "Sep", retail: 680000, wholesale: 980000 },
  { month: "Oct", retail: 790000, wholesale: 1120000 },
  { month: "Nov", retail: 850000, wholesale: 1250000 },
  { month: "Dec", retail: 940000, wholesale: 1380000 }
];

const categoryData = [
  { name: "Smartphones", value: 72 },
  { name: "Accessories", value: 18 },
  { name: "Other", value: 10 }
];

const products = [
  { name: "Vivo X200 Pro", category: "Premium", sold: 145, revenue: 10150000 },
  { name: "Vivo V60", category: "Mid-range", sold: 238, revenue: 8330000 },
  { name: "Vivo Y29", category: "Budget", sold: 312, revenue: 4680000 },
  { name: "Vivo T4", category: "Performance", sold: 186, revenue: 4464000 }
];

const transactions = [
  { id: "INV-2026-001", customer: "Sri Mobile Hub", type: "Wholesale", amount: 245000, status: "Paid" },
  { id: "INV-2026-002", customer: "Ravi Communications", type: "Retail", amount: 45999, status: "Pending" },
  { id: "INV-2026-003", customer: "Mobile World", type: "Wholesale", amount: 185000, status: "Paid" },
  { id: "INV-2026-004", customer: "Arun Mobiles", type: "Retail", amount: 32999, status: "Pending" }
];

const formatCurrency = (value) =>
  "₹" + Number(value).toLocaleString("en-IN");

function StatCard({ title, value, change, icon: Icon, positive = true }) {
  return (
    <div className="stat-card">
      <div className="stat-top">
        <span>{title}</span>
        <div className="stat-icon">
          <Icon size={21} />
        </div>
      </div>

      <h2>{value}</h2>

      <div className={`stat-change ${positive ? "positive" : "negative"}`}>
        {positive ? <ArrowUpRight size={16} /> : <ArrowDownRight size={16} />}
        <span>{change}</span>
        <small>vs last month</small>
      </div>
    </div>
  );
}

export default function Dashboard() {
  return (
    <div className="dashboard">

      <div className="welcome-section">
        <div>
          <h2>Welcome back, Administrator 👋</h2>
          <p>Here's what's happening with your distribution business today.</p>
        </div>

        <button className="date-filter">This Year ▾</button>
      </div>

      <div className="stats-grid">
        <StatCard
          title="Total Revenue"
          value="₹84.52L"
          change="+12.8%"
          icon={IndianRupee}
        />

        <StatCard
          title="Total Sales"
          value="2,481"
          change="+8.4%"
          icon={ShoppingCart}
        />

        <StatCard
          title="Inventory Value"
          value="₹32.65L"
          change="+5.2%"
          icon={Package}
        />

        <StatCard
          title="Gross Profit"
          value="₹12.84L"
          change="+15.6%"
          icon={TrendingUp}
        />
      </div>

      <div className="chart-grid">

        <div className="panel sales-panel">
          <div className="panel-header">
            <div>
              <h3>Sales Performance</h3>
              <p>Monthly retail and wholesale revenue</p>
            </div>
            <span className="panel-tag">2026</span>
          </div>

          <div className="chart-legend">
            <span><i className="legend-dot blue"></i> Retail Sales</span>
            <span><i className="legend-dot cyan"></i> Wholesale Sales</span>
          </div>

          <div className="chart-container">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={salesData}>
                <defs>
                  <linearGradient id="retailGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2563eb" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#2563eb" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="wholesaleGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#06b6d4" stopOpacity={0} />
                  </linearGradient>
                </defs>

                <CartesianGrid strokeDasharray="3 3" stroke="#edf0f5" />
                <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `${v / 100000}L`} />
                <Tooltip formatter={(v) => formatCurrency(v)} />

                <Area
                  type="monotone"
                  dataKey="retail"
                  stroke="#2563eb"
                  fill="url(#retailGradient)"
                  strokeWidth={2.5}
                />

                <Area
                  type="monotone"
                  dataKey="wholesale"
                  stroke="#06b6d4"
                  fill="url(#wholesaleGradient)"
                  strokeWidth={2.5}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="panel category-panel">
          <div className="panel-header">
            <div>
              <h3>Sales by Category</h3>
              <p>Product category distribution</p>
            </div>
          </div>

          <div className="pie-container">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={categoryData}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={65}
                  outerRadius={95}
                  paddingAngle={4}
                >
                  <Cell fill="#2563eb" />
                  <Cell fill="#06b6d4" />
                  <Cell fill="#a5b4fc" />
                </Pie>
                <Tooltip formatter={(value) => `${value}%`} />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div className="category-legend">
            {categoryData.map((item, index) => (
              <div key={item.name}>
                <span className={`legend-dot category-${index}`}></span>
                {item.name}
                <strong>{item.value}%</strong>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="bottom-grid">

        <div className="panel products-panel">
          <div className="panel-header">
            <div>
              <h3>Top Selling Products</h3>
              <p>Best performing Vivo models</p>
            </div>
            <button className="view-all">View All →</button>
          </div>

          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Category</th>
                  <th>Units Sold</th>
                  <th>Revenue</th>
                </tr>
              </thead>

              <tbody>
                {products.map((product) => (
                  <tr key={product.name}>
                    <td>
                      <div className="product-name">
                        <Smartphone size={18} />
                        {product.name}
                      </div>
                    </td>
                    <td>{product.category}</td>
                    <td>{product.sold}</td>
                    <td className="revenue-cell">{formatCurrency(product.revenue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="panel alerts-panel">
          <div className="panel-header">
            <div>
              <h3>Inventory Alerts</h3>
              <p>Items requiring attention</p>
            </div>
            <AlertTriangle size={20} color="#f59e0b" />
          </div>

          <div className="alert-item">
            <div className="alert-icon"><Smartphone size={20} /></div>
            <div>
              <strong>Vivo X200 Pro</strong>
              <p>Only 4 units remaining</p>
            </div>
            <span className="alert-badge">Low Stock</span>
          </div>

          <div className="alert-item">
            <div className="alert-icon"><Package size={20} /></div>
            <div>
              <strong>Vivo V60</strong>
              <p>Only 8 units remaining</p>
            </div>
            <span className="alert-badge">Low Stock</span>
          </div>

          <div className="alert-item">
            <div className="alert-icon"><Truck size={20} /></div>
            <div>
              <strong>Pending Purchase</strong>
              <p>3 purchase orders awaiting receipt</p>
            </div>
            <span className="pending-badge">Pending</span>
          </div>

          <div className="alert-item">
            <div className="alert-icon"><Users size={20} /></div>
            <div>
              <strong>Dealer Payments</strong>
              <p>5 payments overdue</p>
            </div>
            <span className="alert-badge">Overdue</span>
          </div>
        </div>
      </div>

      <div className="panel transactions-panel">
        <div className="panel-header">
          <div>
            <h3>Recent Transactions</h3>
            <p>Latest sales activity</p>
          </div>
          <button className="view-all">View All →</button>
        </div>

        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Invoice ID</th>
                <th>Customer / Dealer</th>
                <th>Sale Type</th>
                <th>Amount</th>
                <th>Payment Status</th>
              </tr>
            </thead>

            <tbody>
              {transactions.map((item) => (
                <tr key={item.id}>
                  <td>{item.id}</td>
                  <td>{item.customer}</td>
                  <td>{item.type}</td>
                  <td className="revenue-cell">{formatCurrency(item.amount)}</td>
                  <td>
                    <span className={`status-badge ${item.status.toLowerCase()}`}>
                      {item.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

    </div>
  );
}
