import { useEffect, useState } from "react";
import axios from "axios";
import {
  RefreshCw, Download, CalendarDays, TrendingUp,
  Receipt, Wallet, Package, IndianRupee, Filter
} from "lucide-react";
import {
  ResponsiveContainer, BarChart, Bar, LineChart, Line,
  PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid,
  Tooltip, Legend
} from "recharts";
import "./RetailModules.css";

const API = "http://127.0.0.1:8000";
const auth = () => ({ Authorization: `Bearer ${localStorage.getItem("vivo_token")}` });
const money = v => `₹${Number(v || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const arr = d => Array.isArray(d) ? d : d?.items || d?.results || d?.sales || [];
const COLORS = ["#8b5cf6", "#06b6d4", "#34d399", "#f59e0b", "#f472b6", "#60a5fa"];

const isoDate = (date) => {
  const d = new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

export default function RetailReports() {
  const [startDate, setStartDate] = useState(isoDate(new Date(new Date().getFullYear(), new Date().getMonth(), 1)));
  const [endDate, setEndDate] = useState(isoDate(new Date()));
  const [report, setReport] = useState(null);
  const [sales, setSales] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [exporting, setExporting] = useState(false);

  const loadReport = async () => {
    setLoading(true);
    setError("");
    try {
      const params = { start_date: startDate, end_date: endDate };
      const [r, s] = await Promise.all([
        axios.get(`${API}/api/retail/reports/sales`, { headers: auth(), params }),
        axios.get(`${API}/api/retail/sales`, { headers: auth() })
      ]);
      setReport(r.data);
      const allSales = arr(s.data);
      const from = new Date(`${startDate}T00:00:00`);
      const to = new Date(`${endDate}T23:59:59`);
      setSales(allSales.filter(x => {
        if (!x.created_at) return false;
        const d = new Date(x.created_at);
        return d >= from && d <= to;
      }));
    } catch (e) {
      setError(e.response?.data?.detail || "Unable to generate the retail report.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadReport(); }, []);

  const activeSales = sales.filter(s => (s.sale_status || "").toLowerCase() !== "cancelled");
  const revenue = Number(report?.total_revenue ?? report?.revenue ?? activeSales.reduce((a, s) => a + Number(s.grand_total || 0), 0));
  const collected = Number(report?.total_collected ?? report?.collected ?? activeSales.reduce((a, s) => a + Number(s.amount_paid || 0), 0));
  const outstanding = Number(report?.outstanding_amount ?? report?.outstanding ?? activeSales.reduce((a, s) => a + Number(s.balance_due || 0), 0));
  const transactions = Number(report?.total_transactions ?? report?.transaction_count ?? activeSales.length);
  const unitsSold = Number(report?.products_sold ?? report?.total_units_sold ?? 0);
  const discounts = Number(report?.total_discount ?? report?.discounts ?? activeSales.reduce((a, s) => a + Number(s.discount || 0), 0));
  const tax = Number(report?.total_tax ?? report?.tax ?? activeSales.reduce((a, s) => a + Number(s.tax_amount || 0), 0));

  const dailyMap = {};
  activeSales.forEach(s => {
    const key = s.created_at ? new Date(s.created_at).toLocaleDateString("en-IN", { day: "2-digit", month: "short" }) : "Unknown";
    dailyMap[key] = (dailyMap[key] || 0) + Number(s.grand_total || 0);
  });
  const dailyData = Object.entries(dailyMap).map(([date, amount]) => ({ date, amount }));

  const paymentMap = {};
  activeSales.forEach(s => {
    const key = s.payment_method || "Other";
    paymentMap[key] = (paymentMap[key] || 0) + Number(s.amount_paid || 0);
  });
  const paymentData = Object.entries(paymentMap).map(([name, value]) => ({ name, value }));

  const bestSellerSource = report?.best_sellers || report?.top_products || report?.top_selling_products || [];
  const bestSellers = Array.isArray(bestSellerSource) ? bestSellerSource : [];

  const exportCsv = async () => {
    setExporting(true);
    try {
      const response = await axios.get(`${API}/api/retail/reports/export`, {
        headers: auth(),
        params: { start_date: startDate, end_date: endDate },
        responseType: "blob"
      });
      const url = URL.createObjectURL(new Blob([response.data], { type: "text/csv" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = `retail-report-${startDate}-to-${endDate}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      setError(e.response?.data?.detail || "CSV export failed.");
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="retail-module">
      <div className="retail-page-heading">
        <div><div className="retail-eyebrow">PERFORMANCE & INSIGHTS</div><h1>Retail Reports</h1><p>Monitor sales performance, collections and product movement.</p></div>
        <button className="rm-btn rm-btn-secondary" onClick={loadReport}><RefreshCw size={16}/> Refresh Report</button>
      </div>

      <section className="rm-panel rm-report-filter">
        <div className="rm-panel-heading"><div><h2><Filter size={17}/> Report Filters</h2><p>Select a reporting period to update the metrics and charts.</p></div></div>
        <div className="rm-filter-row">
          <label>From Date<input type="date" value={startDate} max={endDate} onChange={e => setStartDate(e.target.value)}/></label>
          <label>To Date<input type="date" value={endDate} min={startDate} onChange={e => setEndDate(e.target.value)}/></label>
          <button className="rm-btn rm-btn-primary" onClick={loadReport} disabled={loading}><CalendarDays size={16}/>{loading ? "Generating..." : "Apply Filters"}</button>
          <button className="rm-btn rm-btn-secondary" onClick={exportCsv} disabled={exporting}><Download size={16}/>{exporting ? "Exporting..." : "Export CSV"}</button>
        </div>
      </section>

      {error && <div className="rm-alert error">{error}</div>}

      <div className="rm-kpis">
        <div className="rm-kpi"><span>Total Revenue</span><strong>{money(revenue)}</strong><small><TrendingUp size={13}/> Sales value in selected period</small></div>
        <div className="rm-kpi"><span>Amount Collected</span><strong>{money(collected)}</strong><small><Wallet size={13}/> Payments received</small></div>
        <div className="rm-kpi"><span>Outstanding</span><strong>{money(outstanding)}</strong><small>Pending customer payments</small></div>
        <div className="rm-kpi"><span>Transactions</span><strong>{transactions}</strong><small><Receipt size={13}/> Completed transactions</small></div>
        <div className="rm-kpi"><span>Units Sold</span><strong>{unitsSold || "—"}</strong><small><Package size={13}/> Product quantity sold</small></div>
        <div className="rm-kpi"><span>Discounts Given</span><strong>{money(discounts)}</strong><small>Discount value</small></div>
        <div className="rm-kpi"><span>Tax Collected</span><strong>{money(tax)}</strong><small>Tax amount recorded</small></div>
        <div className="rm-kpi"><span>Average Sale</span><strong>{money(transactions ? revenue / transactions : 0)}</strong><small>Revenue per transaction</small></div>
      </div>

      <div className="rm-chart-grid">
        <section className="rm-panel">
          <div className="rm-panel-heading"><div><h2>Daily Revenue Trend</h2><p>Revenue generated across the selected period.</p></div><span className="rm-chart-tag">REVENUE</span></div>
          <div className="rm-chart">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={dailyData}><CartesianGrid strokeDasharray="3 3" stroke="#29364d"/><XAxis dataKey="date" stroke="#94a3b8"/><YAxis stroke="#94a3b8"/><Tooltip formatter={v => money(v)} contentStyle={{ background: "#111c30", border: "1px solid #465477", borderRadius: 10 }}/><Line type="monotone" dataKey="amount" stroke="#a78bfa" strokeWidth={3} dot={{ r: 4, fill: "#a78bfa" }}/></LineChart>
            </ResponsiveContainer>
            {!dailyData.length && <div className="rm-chart-empty">No daily sales data for this period.</div>}
          </div>
        </section>

        <section className="rm-panel">
          <div className="rm-panel-heading"><div><h2>Payment Collection</h2><p>Collected amount by payment method.</p></div></div>
          <div className="rm-chart">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart><Pie data={paymentData} dataKey="value" nameKey="name" innerRadius={58} outerRadius={88} paddingAngle={4}>{paymentData.map((x, i) => <Cell key={x.name} fill={COLORS[i % COLORS.length]}/>)}</Pie><Tooltip formatter={v => money(v)}/><Legend/></PieChart>
            </ResponsiveContainer>
            {!paymentData.length && <div className="rm-chart-empty">No payment data available.</div>}
          </div>
        </section>
      </div>

      <div className="rm-chart-grid">
        <section className="rm-panel">
          <div className="rm-panel-heading"><div><h2>Sales by Day</h2><p>Compare daily sales value.</p></div></div>
          <div className="rm-chart">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dailyData}><CartesianGrid strokeDasharray="3 3" stroke="#29364d"/><XAxis dataKey="date" stroke="#94a3b8"/><YAxis stroke="#94a3b8"/><Tooltip formatter={v => money(v)}/><Bar dataKey="amount" fill="#06b6d4" radius={[6,6,0,0]}/></BarChart>
            </ResponsiveContainer>
            {!dailyData.length && <div className="rm-chart-empty">No sales data available.</div>}
          </div>
        </section>

        <section className="rm-panel">
          <div className="rm-panel-heading"><div><h2>Best-Selling Products</h2><p>Product performance returned by the reports API.</p></div></div>
          <div className="rm-ranking-list">
            {bestSellers.slice(0, 7).map((p, i) => <div className="rm-ranking-row" key={p.product_id || p.id || i}>
              <span className="rm-rank">{String(i + 1).padStart(2, "0")}</span>
              <div><strong>{p.product_name || p.name || "Product"}</strong><small>{p.quantity_sold ?? p.units_sold ?? p.quantity ?? 0} units sold</small></div>
              <strong>{money(p.revenue || p.total_revenue || p.sales_amount || 0)}</strong>
            </div>)}
            {!bestSellers.length && <div className="rm-empty">The reports endpoint has not returned best-seller data.</div>}
          </div>
        </section>
      </div>

      <section className="rm-panel">
        <div className="rm-panel-heading"><div><h2>Transaction Report</h2><p>Individual sales within the selected date range.</p></div><span className="rm-count">{sales.length} records</span></div>
        <div className="rm-table-wrap">
          <table className="rm-table">
            <thead><tr><th>Sale ID</th><th>Date</th><th>Customer</th><th>Subtotal</th><th>Discount</th><th>Tax</th><th>Total</th><th>Collected</th><th>Balance</th><th>Status</th></tr></thead>
            <tbody>
              {sales.map(s => <tr key={s.id}>
                <td><strong>{s.sale_number || `#${s.id}`}</strong></td>
                <td>{s.created_at ? new Date(s.created_at).toLocaleDateString("en-IN") : "—"}</td>
                <td>{s.customer_name || "Walk-in Customer"}</td>
                <td>{money(s.subtotal)}</td><td>{money(s.discount)}</td><td>{money(s.tax_amount)}</td><td>{money(s.grand_total)}</td><td>{money(s.amount_paid)}</td><td>{money(s.balance_due)}</td>
                <td><span className={`rm-status ${(s.sale_status || "completed").toLowerCase()}`}>{s.sale_status || "Completed"}</span></td>
              </tr>)}
              {!sales.length && <tr><td colSpan="10" className="rm-empty">No transactions for the selected dates.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
