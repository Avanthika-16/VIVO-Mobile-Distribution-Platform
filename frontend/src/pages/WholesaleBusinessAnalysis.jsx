import { useEffect, useState } from "react";
import axios from "axios";

const API = "http://127.0.0.1:8000";

function WholesaleBusinessAnalysis() {
  const [summary, setSummary] = useState({});
  const [topDealers, setTopDealers] = useState([]);
  const [report, setReport] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const getHeaders = () => ({
    Authorization: `Bearer ${localStorage.getItem("vivo_token")}`,
  });

  const getNumber = (value) => Number(value || 0);

  const formatCurrency = (value) =>
    `₹${getNumber(value).toLocaleString("en-IN", {
      maximumFractionDigits: 2,
    })}`;

  // LOAD ANALYTICS

  const loadAnalytics = async () => {
    setLoading(true);
    setError("");

    try {
      const [summaryResponse, dealersResponse, reportResponse] =
        await Promise.all([
          axios.get(`${API}/api/wholesale/analytics/summary`, {
            headers: getHeaders(),
          }),

          axios.get(`${API}/api/wholesale/analytics/top-dealers`, {
            headers: getHeaders(),
          }),

          axios.get(`${API}/api/wholesale/reports/summary`, {
            headers: getHeaders(),
            params: {
              start_date: startDate || undefined,
              end_date: endDate || undefined,
            },
          }),
        ]);

      setSummary(summaryResponse.data || {});

      const dealerData = dealersResponse.data;

      setTopDealers(
        Array.isArray(dealerData)
          ? dealerData
          : dealerData?.top_dealers ||
            dealerData?.dealers ||
            []
      );

      setReport(reportResponse.data || {});
    } catch (err) {
      console.error("Wholesale analytics error:", err);

      setError(
        err.response?.data?.detail ||
          err.message ||
          "Unable to load wholesale business analytics."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAnalytics();
  }, []);

  // DATA PROCESSING

  const reportSummary = report.summary || report;

  const salesTrend =
    report.monthly_sales || report.sales_trend || [];

  const purchaseTrend =
    report.monthly_purchases || report.purchase_trend || [];

  const topProducts =
    report.top_products || report.product_performance || [];

  const paymentStatus =
    report.payment_status || report.invoice_status || [];

  const totalRevenue = getNumber(
    summary.total_revenue ??
      reportSummary.total_revenue ??
      reportSummary.sales_revenue
  );

  const totalExpenses = getNumber(
    summary.total_expenses ??
      reportSummary.total_purchases ??
      reportSummary.purchase_total
  );

  const grossProfit = getNumber(
    summary.gross_profit ??
      summary.net_profit ??
      reportSummary.gross_profit ??
      reportSummary.net_profit
  );

  const profitMargin = getNumber(summary.profit_margin);

  const totalOrders = getNumber(
    summary.total_orders ??
      reportSummary.total_orders ??
      reportSummary.order_count
  );

  const totalPurchases = getNumber(
    summary.total_purchases ??
      reportSummary.total_purchases
  );

  const totalDealers = getNumber(summary.total_dealers);

  const outstanding = getNumber(
    summary.outstanding_receivables ??
      reportSummary.outstanding_balance ??
      reportSummary.total_outstanding
  );

  const averageOrderValue = getNumber(
    summary.average_order_value
  );

  // METRIC CARD

  const Metric = ({ title, value }) => (
    <div className="wba-metric">
      <p>{title}</p>
      <h2>{value}</h2>
    </div>
  );

  // REUSABLE SECTION CARD

  const SectionCard = ({ title, children }) => (
    <section className="wba-section-card">
      <h3 className="wba-section-title">{title}</h3>
      <div className="wba-section-content">
        {children}
      </div>
    </section>
  );

  // LOADING

  if (loading) {
    return (
      <div className="wholesale-business-analysis">
        <div className="wba-loading">
          Loading wholesale business analytics...
        </div>
      </div>
    );
  }

  // MAIN PAGE

  return (
    <div className="wholesale-business-analysis">

      {/* PAGE HEADING */}

      <div className="wba-heading">
        <div>
          <span className="wba-eyebrow">
            WHOLESALE PERFORMANCE
          </span>

          <h2>Wholesale Business Analysis</h2>

          <p>
            Analyse revenue, profitability, dealers, purchases
            and sales trends.
          </p>
        </div>

        <button
          className="wba-refresh"
          onClick={loadAnalytics}
        >
          Refresh Analytics
        </button>
      </div>

      {/* ERROR */}

      {error && (
        <div className="wba-error">
          {error}
        </div>
      )}

      {/* DATE FILTER */}

      <div className="wba-filter">
        <label>
          Start Date
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
          />
        </label>

        <label>
          End Date
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
          />
        </label>

        <button
          className="wba-apply"
          onClick={loadAnalytics}
        >
          Apply Filter
        </button>
      </div>

      {/* BUSINESS PERFORMANCE */}

      <div className="wba-metric-section">
        <h3 className="wba-section-title">
          Business Performance
        </h3>

        <div className="wba-metric-grid">
          <Metric
            title="Total Revenue"
            value={formatCurrency(totalRevenue)}
          />

          <Metric
            title="Total Expenses"
            value={formatCurrency(totalExpenses)}
          />

          <Metric
            title="Gross Profit"
            value={formatCurrency(grossProfit)}
          />

          <Metric
            title="Profit Margin"
            value={`${profitMargin.toFixed(2)}%`}
          />
        </div>
      </div>

      {/* SALES AND OPERATIONS */}

      <div className="wba-metric-section">
        <h3 className="wba-section-title">
          Sales & Operations
        </h3>

        <div className="wba-metric-grid">
          <Metric title="Total Orders" value={totalOrders} />

          <Metric
            title="Total Purchases"
            value={totalPurchases}
          />

          <Metric
            title="Total Dealers"
            value={totalDealers}
          />

          <Metric
            title="Average Order Value"
            value={formatCurrency(averageOrderValue)}
          />

          <Metric
            title="Outstanding Receivables"
            value={formatCurrency(outstanding)}
          />
        </div>
      </div>

      {/* SALES TREND */}

      <SectionCard title="Sales Trend">
        {salesTrend.length === 0 ? (
          <p className="wba-empty">
            No sales trend data available.
          </p>
        ) : (
          <table className="wba-table">
            <thead>
              <tr>
                <th>Month</th>
                <th>Revenue</th>
              </tr>
            </thead>

            <tbody>
              {salesTrend.map((item, index) => (
                <tr key={index}>
                  <td>
                    {item.month ||
                      item.date ||
                      `Period ${index + 1}`}
                  </td>

                  <td>
                    {formatCurrency(
                      item.revenue ??
                        item.sales ??
                        item.total
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </SectionCard>

      {/* PURCHASE TREND */}

      <SectionCard title="Purchase Trend">
        {purchaseTrend.length === 0 ? (
          <p className="wba-empty">
            No purchase trend data available.
          </p>
        ) : (
          <table className="wba-table">
            <thead>
              <tr>
                <th>Month</th>
                <th>Purchase Amount</th>
              </tr>
            </thead>

            <tbody>
              {purchaseTrend.map((item, index) => (
                <tr key={index}>
                  <td>
                    {item.month ||
                      item.date ||
                      `Period ${index + 1}`}
                  </td>

                  <td>
                    {formatCurrency(
                      item.amount ??
                        item.purchases ??
                        item.total
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </SectionCard>

      {/* TOP DEALERS */}

      <SectionCard title="Top Performing Dealers">
        {topDealers.length === 0 ? (
          <p className="wba-empty">
            No dealer performance data available.
          </p>
        ) : (
          <table className="wba-table">
            <thead>
              <tr>
                <th>Dealer Name</th>
                <th>Dealer Code</th>
                <th>Total Orders</th>
                <th>Total Sales</th>
                <th>Outstanding Balance</th>
              </tr>
            </thead>

            <tbody>
              {topDealers.map((dealer, index) => (
                <tr key={dealer.dealer_id || index}>
                  <td>{dealer.dealer_name || "—"}</td>
                  <td>{dealer.dealer_code || "—"}</td>
                  <td>{dealer.total_orders || 0}</td>
                  <td>
                    {formatCurrency(dealer.total_sales)}
                  </td>
                  <td>
                    {formatCurrency(dealer.outstanding_balance)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </SectionCard>

      {/* TOP PRODUCTS */}

      <SectionCard title="Top Performing Products">
        {topProducts.length === 0 ? (
          <p className="wba-empty">
            No product performance data available.
          </p>
        ) : (
          <table className="wba-table">
            <thead>
              <tr>
                <th>Product</th>
                <th>Quantity Sold</th>
                <th>Revenue</th>
              </tr>
            </thead>

            <tbody>
              {topProducts.map((product, index) => (
                <tr key={product.product_id || index}>
                  <td>
                    {product.product_name ||
                      product.name ||
                      "—"}
                  </td>

                  <td>
                    {product.quantity_sold ??
                      product.quantity ??
                      0}
                  </td>

                  <td>
                    {formatCurrency(
                      product.revenue ??
                        product.total_sales ??
                        product.total
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </SectionCard>

      {/* PAYMENT STATUS */}

      <SectionCard title="Payment Status">
        {paymentStatus.length === 0 ? (
          <p className="wba-empty">
            No payment status data available.
          </p>
        ) : (
          <table className="wba-table">
            <thead>
              <tr>
                <th>Status</th>
                <th>Count</th>
                <th>Amount</th>
              </tr>
            </thead>

            <tbody>
              {paymentStatus.map((item, index) => (
                <tr key={index}>
                  <td>
                    {item.status ||
                      item.payment_status ||
                      "—"}
                  </td>

                  <td>
                    {item.count ??
                      item.total_count ??
                      0}
                  </td>

                  <td>
                    {formatCurrency(
                      item.amount ??
                        item.total_amount ??
                        0
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </SectionCard>

    </div>
  );
}

export default WholesaleBusinessAnalysis;
