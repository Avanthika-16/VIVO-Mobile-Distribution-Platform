import { useEffect, useState } from "react";
import axios from "axios";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";

const API = "http://127.0.0.1:8000";

const COLORS = ["#8b5cf6", "#06b6d4", "#10b981", "#f59e0b", "#f43f5e"];

export default function WholesaleReports() {
  const token = localStorage.getItem("vivo_token");

  const [report, setReport] = useState({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [period, setPeriod] = useState("month");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const headers = {
    Authorization: `Bearer ${token}`,
  };

  const money = (value) =>
    new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    }).format(Number(value || 0));

  const getDates = () => {
    const end = new Date();
    const start = new Date();

    if (period === "week") {
      start.setDate(end.getDate() - 7);
    } else if (period === "month") {
      start.setDate(1);
    } else if (period === "3months") {
      start.setMonth(end.getMonth() - 3);
    } else if (period === "year") {
      start.setMonth(0, 1);
    }

    const format = (date) => {
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, "0");
      const day = String(date.getDate()).padStart(2, "0");
      return `${year}-${month}-${day}`;
    };

    return {
      start_date: period === "all" ? "" : format(start),
      end_date: format(end),
    };
  };

  const loadReports = async () => {
    setLoading(true);
    setError("");

    try {
      let dates;

      if (period === "custom") {
        dates = {
          start_date: startDate,
          end_date: endDate,
        };
      } else {
        dates = getDates();
      }

      const response = await axios.get(
        `${API}/api/wholesale/reports/summary`,
        {
          headers,
          params: dates,
        }
      );

      setReport(response.data || {});
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          "Unable to load reports. Check whether the wholesale reports API is available."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReports();
  }, [period]);

  const summary = report.summary || report;

  const monthlySales =
    report.monthly_sales || report.sales_trend || [];

  const monthlyPurchases =
    report.monthly_purchases || report.purchase_trend || [];

  const topProducts =
    report.top_products || report.product_performance || [];

  const topDealers =
    report.top_dealers || report.dealer_performance || [];

  const paymentStatus =
    report.payment_status || report.invoice_status || [];

  const salesPurchaseData = monthlySales.map((item, index) => ({
    month: item.month || item.label || `Period ${index + 1}`,
    sales: Number(item.revenue ?? item.sales ?? item.total ?? 0),
    purchases: Number(
      monthlyPurchases[index]?.amount ??
        monthlyPurchases[index]?.purchases ??
        monthlyPurchases[index]?.total ??
        0
    ),
  }));

  const invoiceStatusData = paymentStatus.map((item) => ({
    name: item.status || item.name || "Other",
    value: Number(item.count ?? item.value ?? 0),
  }));

  const cards = [
    {
      title: "Total Orders",
      value: summary.total_orders ?? summary.order_count ?? 0,
      type: "number",
    },
    {
      title: "Sales Revenue",
      value: summary.total_revenue ?? summary.sales_revenue ?? 0,
      type: "money",
    },
    {
      title: "Bulk Purchases",
      value: summary.total_purchases ?? summary.purchase_total ?? 0,
      type: "money",
    },
    {
      title: "Payments Received",
      value: summary.total_payments ?? summary.payments_received ?? 0,
      type: "money",
    },
    {
      title: "Outstanding Credit",
      value: summary.outstanding_balance ?? summary.total_outstanding ?? 0,
      type: "money",
    },
    {
      title: "Gross Profit",
      value: summary.gross_profit ?? summary.net_profit ?? 0,
      type: "money",
    },
  ];

  const exportCSV = () => {
    const rows = [
      ["WHOLESALE BUSINESS REPORT"],
      ["Generated", new Date().toLocaleString("en-IN")],
      [],
      ["Metric", "Value"],
      ...cards.map((card) => [
        card.title,
        card.value,
      ]),
      [],
      ["TOP DEALERS"],
      ["Dealer", "Revenue"],
      ...topDealers.map((dealer) => [
        dealer.dealer_name || dealer.name || "Dealer",
        dealer.revenue ?? dealer.total_sales ?? dealer.amount ?? 0,
      ]),
      [],
      ["TOP PRODUCTS"],
      ["Product", "Quantity Sold"],
      ...topProducts.map((product) => [
        product.product_name || product.name || "Product",
        product.quantity_sold ?? product.quantity ?? product.total_quantity ?? 0,
      ]),
    ];

    const csv = rows
      .map((row) =>
        row
          .map((cell) => `"${String(cell ?? "").replaceAll('"', '""')}"`)
          .join(",")
      )
      .join("\n");

    const blob = new Blob([csv], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "VIVO_Wholesale_Report.csv";
    link.click();

    URL.revokeObjectURL(url);
  };

  return (
    <div className="wholesale-reports">
      <div className="wr-header">
        <div>
          <h1>Wholesale Reports</h1>
          <p>Sales, purchases, dealer performance and financial overview.</p>
        </div>

        <div className="wr-actions">
          <button onClick={loadReports} disabled={loading}>
            {loading ? "Loading..." : "Refresh"}
          </button>
          <button className="wr-export" onClick={exportCSV}>
            Export CSV
          </button>
        </div>
      </div>

      {error && <div className="wr-error">{error}</div>}

      <div className="wr-filters">
        <div>
          <label>Report Period</label>
          <select
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
          >
            <option value="week">Last 7 Days</option>
            <option value="month">This Month</option>
            <option value="3months">Last 3 Months</option>
            <option value="year">This Year</option>
            <option value="all">All Time</option>
            <option value="custom">Custom Range</option>
          </select>
        </div>

        {period === "custom" && (
          <>
            <div>
              <label>Start Date</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>

            <div>
              <label>End Date</label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </div>

            <button
              className="wr-apply"
              onClick={loadReports}
              disabled={!startDate || !endDate || startDate > endDate}
            >
              Apply Filters
            </button>
          </>
        )}
      </div>

      <div className="wr-summary">
        {cards.map((card) => (
          <div className="wr-card" key={card.title}>
            <span>{card.title}</span>
            <h2>
              {card.type === "money"
                ? money(card.value)
                : Number(card.value).toLocaleString("en-IN")}
            </h2>
          </div>
        ))}
      </div>

      {loading ? (
        <div className="wr-loading">Loading report data...</div>
      ) : (
        <>
          <div className="wr-chart-grid">
            <section className="wr-panel wr-wide">
              <h3>Sales vs Purchases</h3>
              <p>Monthly revenue and bulk purchase comparison</p>

              {salesPurchaseData.length ? (
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={salesPurchaseData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#30364d" />
                    <XAxis dataKey="month" stroke="#aeb5ca" />
                    <YAxis stroke="#aeb5ca" />
                    <Tooltip
                      formatter={(value) => money(value)}
                      contentStyle={{
                        background: "#151a2c",
                        border: "1px solid #343c59",
                        color: "#fff",
                      }}
                    />
                    <Legend />
                    <Bar dataKey="sales" fill="#8b5cf6" name="Sales" />
                    <Bar
                      dataKey="purchases"
                      fill="#06b6d4"
                      name="Purchases"
                    />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="wr-empty">No monthly sales data available.</div>
              )}
            </section>

            <section className="wr-panel wr-wide">
              <h3>Monthly Sales Trend</h3>
              <p>Revenue performance over time</p>

              {monthlySales.length ? (
                <ResponsiveContainer width="100%" height={300}>
                  <LineChart data={monthlySales}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#30364d" />
                    <XAxis
                      dataKey="month"
                      stroke="#aeb5ca"
                    />
                    <YAxis stroke="#aeb5ca" />
                    <Tooltip
                      formatter={(value) => money(value)}
                      contentStyle={{
                        background: "#151a2c",
                        border: "1px solid #343c59",
                        color: "#fff",
                      }}
                    />
                    <Line
                      type="monotone"
                      dataKey="revenue"
                      name="Revenue"
                      stroke="#a78bfa"
                      strokeWidth={3}
                      activeDot={{ r: 7 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <div className="wr-empty">No sales trend data available.</div>
              )}
            </section>

            <section className="wr-panel">
              <h3>Invoice Payment Status</h3>
              <p>Distribution of invoice statuses</p>

              {invoiceStatusData.length ? (
                <ResponsiveContainer width="100%" height={280}>
                  <PieChart>
                    <Pie
                      data={invoiceStatusData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      outerRadius={90}
                      label
                    >
                      {invoiceStatusData.map((entry, index) => (
                        <Cell
                          key={entry.name}
                          fill={COLORS[index % COLORS.length]}
                        />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        background: "#151a2c",
                        border: "1px solid #343c59",
                        color: "#fff",
                      }}
                    />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div className="wr-empty">No invoice status data available.</div>
              )}
            </section>

            <section className="wr-panel">
              <h3>Top-Selling Products</h3>
              <p>Products ranked by quantity sold</p>

              {topProducts.length ? (
                <ResponsiveContainer width="100%" height={280}>
                  <BarChart data={topProducts} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" stroke="#30364d" />
                    <XAxis type="number" stroke="#aeb5ca" />
                    <YAxis
                      type="category"
                      dataKey="product_name"
                      stroke="#aeb5ca"
                      width={110}
                    />
                    <Tooltip
                      contentStyle={{
                        background: "#151a2c",
                        border: "1px solid #343c59",
                        color: "#fff",
                      }}
                    />
                    <Bar
                      dataKey="quantity_sold"
                      name="Quantity Sold"
                      fill="#06b6d4"
                      radius={[0, 5, 5, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="wr-empty">No product sales data available.</div>
              )}
            </section>

            <section className="wr-panel wr-wide">
              <h3>Dealer Performance</h3>
              <p>Revenue generated by wholesale dealers</p>

              {topDealers.length ? (
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={topDealers}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#30364d" />
                    <XAxis dataKey="dealer_name" stroke="#aeb5ca" />
                    <YAxis stroke="#aeb5ca" />
                    <Tooltip
                      formatter={(value) => money(value)}
                      contentStyle={{
                        background: "#151a2c",
                        border: "1px solid #343c59",
                        color: "#fff",
                      }}
                    />
                    <Bar
                      dataKey="revenue"
                      name="Dealer Revenue"
                      fill="#10b981"
                      radius={[5, 5, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="wr-empty">No dealer performance data available.</div>
              )}
            </section>
          </div>

          <section className="wr-panel wr-table-panel">
            <h3>Top Dealers Report</h3>

            <div className="wr-table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Dealer</th>
                    <th>Orders</th>
                    <th>Revenue</th>
                    <th>Outstanding</th>
                  </tr>
                </thead>
                <tbody>
                  {topDealers.length ? (
                    topDealers.map((dealer, index) => (
                      <tr key={dealer.dealer_id || index}>
                        <td>
                          {dealer.dealer_name || dealer.name || "Dealer"}
                        </td>
                        <td>{dealer.order_count ?? dealer.total_orders ?? 0}</td>
                        <td>{money(dealer.revenue ?? dealer.total_sales)}</td>
                        <td>
                          {money(
                            dealer.outstanding_balance ??
                              dealer.outstanding ??
                              0
                          )}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan="4" className="wr-empty">
                        No dealer records available.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      <style>{`
        .wholesale-reports {
          width: 100%;
          min-width: 0;
          color: #e8eaf5;
          box-sizing: border-box;
        }

        .wholesale-reports * {
          box-sizing: border-box;
        }

        .wr-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 15px;
          margin-bottom: 22px;
        }

        .wr-header h1 {
          font-size: 25px;
          margin: 0 0 7px;
        }

        .wr-header p,
        .wr-panel p {
          color: #9ca3b8;
          font-size: 13px;
          margin: 0;
        }

        .wr-actions {
          display: flex;
          gap: 10px;
        }

        .wr-actions button,
        .wr-apply {
          background: #252c43;
          color: white;
          border: 1px solid #39425f;
          padding: 10px 15px;
          border-radius: 7px;
          cursor: pointer;
        }

        .wr-actions .wr-export,
        .wr-apply {
          background: #7c3aed;
          border-color: #7c3aed;
        }

        .wr-filters {
          display: flex;
          flex-wrap: wrap;
          align-items: end;
          gap: 14px;
          padding: 17px;
          background: #151a2c;
          border: 1px solid #29304a;
          border-radius: 11px;
          margin-bottom: 20px;
        }

        .wr-filters div {
          display: flex;
          flex-direction: column;
          gap: 7px;
        }

        .wr-filters label {
          font-size: 12px;
          color: #aeb5ca;
        }

        .wr-filters input,
        .wr-filters select {
          background: #0e1323;
          color: white;
          border: 1px solid #343c59;
          padding: 10px;
          border-radius: 7px;
        }

        .wr-summary {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(175px, 1fr));
          gap: 14px;
          margin-bottom: 22px;
        }

        .wr-card,
        .wr-panel {
          background: #151a2c;
          border: 1px solid #29304a;
          border-radius: 12px;
          padding: 19px;
          min-width: 0;
        }

        .wr-card span {
          color: #a6acc1;
          font-size: 12px;
        }

        .wr-card h2 {
          color: #c4b5fd;
          font-size: 21px;
          margin: 12px 0 0;
          overflow-wrap: anywhere;
        }

        .wr-chart-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 18px;
        }

        .wr-panel h3 {
          margin: 0 0 7px;
          font-size: 17px;
        }

        .wr-panel p {
          margin-bottom: 18px;
        }

        .wr-wide {
          grid-column: span 2;
        }

        .wr-empty,
        .wr-loading {
          display: flex;
          align-items: center;
          justify-content: center;
          min-height: 220px;
          color: #9ca3b8;
          font-size: 13px;
          text-align: center;
        }

        .wr-table-panel {
          margin-top: 20px;
        }

        .wr-table-scroll {
          width: 100%;
          overflow-x: auto;
        }

        .wr-table-scroll table {
          width: 100%;
          min-width: 600px;
          border-collapse: collapse;
        }

        .wr-table-scroll th,
        .wr-table-scroll td {
          padding: 13px;
          text-align: left;
          font-size: 12px;
          border-bottom: 1px solid #29304a;
        }

        .wr-table-scroll th {
          color: #aeb5ca;
          background: #111629;
        }

        .wr-table-scroll td {
          color: #d6daea;
        }

        .wr-error {
          background: #40252b;
          color: #fda4af;
          padding: 13px;
          border-radius: 8px;
          margin-bottom: 18px;
        }

        @media(max-width: 850px) {
          .wr-chart-grid {
            grid-template-columns: 1fr;
          }

          .wr-wide {
            grid-column: span 1;
          }
        }

        @media(max-width: 600px) {
          .wr-header {
            align-items: flex-start;
            flex-direction: column;
          }

          .wr-actions {
            width: 100%;
          }
        }
      `}</style>
    </div>
  );
}
