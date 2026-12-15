import { useState, useEffect, useMemo } from "react";

import {
  LayoutDashboard,
  Package,
  Warehouse,
  ShoppingCart,
  Users,
  Truck,
  Receipt,
  CreditCard,
  BarChart3,
  TrendingUp,
  LogOut,
  Menu,
  Bell,
  Search,
  Activity,
  Boxes,
  CalendarDays,
  ArrowUpRight,
  ArrowDownRight,
  IndianRupee,
  AlertTriangle,
  Clock,
  RefreshCw,
  XCircle,
  CheckCircle2,
  Wallet,
  ChartNoAxesCombined,
} from "lucide-react";

// ==========================================
// WHOLESALE MODULES
// ==========================================

import ProductManagement from "./ProductManagement";
import InventoryManagement from "./InventoryManagement";
import WholesaleOrders from "./WholesaleOrders";
import DealerManagement from "./DealerManagement";
import BulkPurchases from "./BulkPurchases";
import WholesaleBilling from "./WholesaleBilling";
import DealerCreditTracking from "./DealerCreditTracking";
import WholesaleReports from "./WholesaleReports";
import WholesaleBusinessAnalysis from "./WholesaleBusinessAnalysis";

// ==========================================
// RETAIL MODULES
// ==========================================

import RetailSales from "./RetailSales";
import Customers from "./Customers";
import RetailBilling from "./RetailBilling";
import CustomerCreditTracking from "./CustomerCreditTracking";
import RetailReports from "./RetailReports";
import RetailBusinessAnalysis from "./RetailBusinessAnalysis";

const API = "http://127.0.0.1:8000";

// ==========================================
// HELPERS
// ==========================================

const currency = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number(value || 0));

const numberFormat = (value) =>
  new Intl.NumberFormat("en-IN").format(Number(value || 0));

const formatDate = (value) => {
  if (!value) return "—";

  return new Date(value).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

const getDateRange = (period) => {
  const end = new Date();
  const start = new Date();

  if (period === "today") {
    start.setHours(0, 0, 0, 0);
  } else if (period === "7days") {
    start.setDate(start.getDate() - 6);
  } else if (period === "30days") {
    start.setDate(start.getDate() - 29);
  } else if (period === "3months") {
    start.setMonth(start.getMonth() - 3);
  } else if (period === "1year") {
    start.setFullYear(start.getFullYear() - 1);
  }

  return {
    start_date: start.toISOString().split("T")[0],
    end_date: end.toISOString().split("T")[0],
  };
};

const getErrorMessage = (error) =>
  error?.message || "Unable to load dashboard data.";

// ==========================================
// DASHBOARD COMPONENT
// ==========================================

export default function DistributionDashboard({
  role,
  username,
  onLogout,
}) {
  const isWholesale = role === "wholesale";

  const dashboardPage = isWholesale
    ? "Wholesale Dashboard"
    : "Retail Dashboard";

  const [activePage, setActivePage] = useState(dashboardPage);
  const [sidebarOpen, setSidebarOpen] = useState(true);

  const [period, setPeriod] = useState("30days");
  const [chartMetric, setChartMetric] = useState("revenue");

  const [dashboardData, setDashboardData] = useState({
    summary: {},
    reportSummary: {},
    inventory: {},
    credit: {},
    sales: [],
    products: [],
    topPerformers: [],
    lowStock: [],
  });

  const [loading, setLoading] = useState(true);
  const [dashboardError, setDashboardError] = useState("");

  const [lastUpdated, setLastUpdated] = useState(null);

  // ==========================================
  // WHOLESALE MENU
  // ==========================================

  const wholesaleMenu = [
    { title: "Wholesale Dashboard", icon: LayoutDashboard },
    { title: "Product Management", icon: Package },
    { title: "Inventory Management", icon: Warehouse },
    { title: "Wholesale Orders / Sales", icon: ShoppingCart },
    { title: "Dealer Management", icon: Users },
    { title: "Bulk Purchases", icon: Truck },
    { title: "Wholesale Billing", icon: Receipt },
    { title: "Dealer Credit Tracking", icon: CreditCard },
    { title: "Wholesale Reports", icon: BarChart3 },
    { title: "Wholesale Business Analysis", icon: TrendingUp },
  ];

  // ==========================================
  // RETAIL MENU
  // ==========================================

  const retailMenu = [
    { title: "Retail Dashboard", icon: LayoutDashboard },
    { title: "Product Catalogue", icon: Package },
    { title: "Inventory Management", icon: Warehouse },
    { title: "Retail Sales", icon: ShoppingCart },
    { title: "Customer Management", icon: Users },
    { title: "Retail Billing", icon: Receipt },
    { title: "Customer Credit Tracking", icon: CreditCard },
    { title: "Retail Reports", icon: BarChart3 },
    { title: "Retail Business Analysis", icon: TrendingUp },
  ];

  const menuItems = isWholesale ? wholesaleMenu : retailMenu;

  // ==========================================
  // DASHBOARD DATA
  // ==========================================

  const loadDashboard = async () => {
    setLoading(true);
    setDashboardError("");

    const token = localStorage.getItem("vivo_token");

    if (!token) {
      setDashboardError("Your login session could not be found.");
      setLoading(false);
      return;
    }

    const headers = {
      Authorization: `Bearer ${token}`,
    };

    const dateRange = getDateRange(period);

    const query = new URLSearchParams(dateRange).toString();

    const request = async (endpoint) => {
      const response = await fetch(`${API}${endpoint}`, {
        headers,
      });

      if (!response.ok) {
        throw new Error(`Request failed: ${endpoint}`);
      }

      return response.json();
    };

    try {
      const commonRequests = [
        request("/api/inventory/summary"),
        request("/api/products/low-stock"),
      ];

      const roleRequests = isWholesale
        ? [
            request(`/api/wholesale/analytics/summary?${query}`),
            request(`/api/wholesale/reports/summary?${query}`),
            request("/api/wholesale/orders"),
            request("/api/dealer-credit/summary"),
            request("/api/wholesale/analytics/top-dealers"),
            request("/api/wholesale/reports/products"),
          ]
        : [
            request(`/api/retail/analytics/summary?${query}`),
            request(`/api/retail/reports/summary?${query}`),
            request(`/api/retail/sales?${query}`),
            request("/api/retail/credit/summary"),
            request("/api/retail/products"),
          ];

      const results = await Promise.allSettled([
        ...commonRequests,
        ...roleRequests,
      ]);

      const getResult = (index, fallback = {}) => {
        const result = results[index];

        return result?.status === "fulfilled"
          ? result.value
          : fallback;
      };

      const inventory = getResult(0);
      const lowStock = getResult(1, []);

      const summary = getResult(2);
      const reportSummary = getResult(3);

      const sales = getResult(4, []);
      const credit = getResult(5);

      let topPerformers = [];
      let products = [];

      if (isWholesale) {
        topPerformers = getResult(6, []);
        products = getResult(7, []);
      } else {
        topPerformers = summary?.top_products || [];
        products = getResult(6, []);
      }

      // Handle APIs that return objects containing arrays.

      const salesList = Array.isArray(sales)
        ? sales
        : sales?.items || sales?.sales || [];

      const lowStockList = Array.isArray(lowStock)
        ? lowStock
        : lowStock?.items || lowStock?.products || [];

      const performerList = Array.isArray(topPerformers)
        ? topPerformers
        : topPerformers?.items || topPerformers?.dealers || [];

      const productList = Array.isArray(products)
        ? products
        : products?.items || products?.products || [];

      setDashboardData({
        summary: summary || {},
        reportSummary: reportSummary || {},
        inventory: inventory || {},
        credit: credit || {},
        sales: salesList,
        products: productList,
        topPerformers: performerList,
        lowStock: lowStockList,
      });

      setLastUpdated(new Date());

      if (
        results.some((result) => result.status === "rejected")
      ) {
        setDashboardError(
          "Some dashboard information could not be loaded. Check your backend and API permissions."
        );
      }
    } catch (error) {
      console.error("Dashboard loading error:", error);

      setDashboardError(getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (activePage === dashboardPage) {
      loadDashboard();
    }
  }, [period, role, activePage]);

  // ==========================================
  // DASHBOARD VALUES
  // ==========================================

  const summary = dashboardData.summary;
  const report = dashboardData.reportSummary;
  const inventory = dashboardData.inventory;
  const credit = dashboardData.credit;

  const revenue = isWholesale
    ? summary.total_revenue ?? report.sales_revenue ?? 0
    : summary.total_revenue ?? report.total_sales ?? 0;

  const transactions = isWholesale
    ? summary.total_orders ?? report.total_orders ?? 0
    : summary.total_transactions ?? report.total_transactions ?? 0;

  const outstanding = isWholesale
    ? credit.total_outstanding ?? summary.outstanding_receivables ?? 0
    : credit.total_outstanding ?? summary.outstanding_amount ?? 0;

  const totalProducts = inventory.total_products || 0;
  const totalStock = inventory.total_stock_units || 0;
  const lowStockCount = inventory.low_stock_products || 0;
  const outOfStockCount = inventory.out_of_stock_products || 0;

  const averageValue = isWholesale
    ? summary.average_order_value ?? report.average_order_value ?? 0
    : summary.average_sale_value ?? report.average_sale_value ?? 0;

  // ==========================================
  // SALES TREND
  // ==========================================

  const chartData = useMemo(() => {
    const records = dashboardData.sales || [];

    const buckets = {};

    records.forEach((sale) => {
      const dateValue = sale.created_at;

      if (!dateValue) return;

      const date = new Date(dateValue);

      if (Number.isNaN(date.getTime())) return;

      let key;

      if (period === "today") {
        key = date.getHours().toString().padStart(2, "0") + ":00";
      } else if (period === "1year" || period === "3months") {
        key = `${date.getFullYear()}-${date.getMonth()}`;
      } else {
        key = date.toISOString().split("T")[0];
      }

      if (!buckets[key]) {
        buckets[key] = {
          key,
          revenue: 0,
          transactions: 0,
          label:
            period === "today"
              ? key
              : date.toLocaleDateString("en-IN", {
                  day: "numeric",
                  month: "short",
                }),
        };
      }

      buckets[key].revenue += Number(
        sale.grand_total || sale.total_amount || 0
      );

      buckets[key].transactions += 1;
    });

    return Object.values(buckets).sort((a, b) =>
      a.key.localeCompare(b.key)
    );
  }, [dashboardData.sales, period]);

  const maxChartValue = Math.max(
    1,
    ...chartData.map((item) =>
      chartMetric === "revenue"
        ? item.revenue
        : item.transactions
    )
  );

  // ==========================================
  // RECENT TRANSACTIONS
  // ==========================================

  const recentTransactions = [...dashboardData.sales]
    .sort(
      (a, b) =>
        new Date(b.created_at || 0) -
        new Date(a.created_at || 0)
    )
    .slice(0, 6);

  // ==========================================
  // TOP PERFORMERS
  // ==========================================

  const topItems = [...dashboardData.topPerformers]
    .sort((a, b) => {
      const valueA = isWholesale
        ? Number(a.total_sales || a.sales_value || 0)
        : Number(a.revenue || 0);

      const valueB = isWholesale
        ? Number(b.total_sales || b.sales_value || 0)
        : Number(b.revenue || 0);

      return valueB - valueA;
    })
    .slice(0, 5);

  // ==========================================
  // STAT CARD
  // ==========================================

  const StatCard = ({
    title,
    value,
    subtitle,
    icon: Icon,
    color,
    isCurrency = false,
  }) => (
    <div style={styles.statCard}>
      <div style={styles.statTop}>
        <div>
          <p style={styles.statLabel}>{title}</p>

          <h2 style={styles.statValue}>
            {isCurrency ? currency(value) : numberFormat(value)}
          </h2>
        </div>

        <div
          style={{
            ...styles.statIcon,
            background: `${color}18`,
            color,
            border: `1px solid ${color}35`,
          }}
        >
          <Icon size={21} />
        </div>
      </div>

      <div style={styles.statFooter}>
        <span style={styles.statSubtitle}>{subtitle}</span>
        <ArrowUpRight size={15} color={color} />
      </div>
    </div>
  );

  // ==========================================
  // DASHBOARD OVERVIEW
  // ==========================================

  const renderDashboard = () => (
    <div style={styles.dashboardOverview}>

      {/* DASHBOARD INTRO */}

      <div style={styles.overviewIntro}>
        <div>
          <h2 style={styles.overviewTitle}>
            {isWholesale
              ? "Wholesale Business Overview"
              : "Retail Business Overview"}
          </h2>

          <p style={styles.overviewDescription}>
            {isWholesale
              ? "Monitor distribution performance, dealer activity and warehouse operations."
              : "Monitor store performance, customer activity and retail operations."}
          </p>
        </div>

        <div style={styles.introRight}>
          <span style={styles.systemBadge}>
            <Activity size={15} />
            System Active
          </span>

          <button
            style={styles.refreshButton}
            onClick={loadDashboard}
            disabled={loading}
          >
            <RefreshCw
              size={15}
              style={{
                animation: loading ? "spin 1s linear infinite" : "none",
              }}
            />
            Refresh
          </button>
        </div>
      </div>

      {/* FILTERS */}

      <div style={styles.filterBar}>
        <div style={styles.filterLabel}>
          <CalendarDays size={16} />
          <span>Business Period</span>
        </div>

        <div style={styles.periodButtons}>
          {[
            ["today", "Today"],
            ["7days", "7 Days"],
            ["30days", "30 Days"],
            ["3months", "3 Months"],
            ["1year", "1 Year"],
          ].map(([value, label]) => (
            <button
              key={value}
              onClick={() => setPeriod(value)}
              style={{
                ...styles.periodButton,
                ...(period === value
                  ? styles.activePeriodButton
                  : {}),
              }}
            >
              {label}
            </button>
          ))}
        </div>

        <span style={styles.updatedText}>
          {lastUpdated
            ? `Updated ${lastUpdated.toLocaleTimeString("en-IN", {
                hour: "2-digit",
                minute: "2-digit",
              })}`
            : "Loading data"}
        </span>
      </div>

      {/* ERROR MESSAGE */}

      {dashboardError && (
        <div style={styles.errorBanner}>
          <AlertTriangle size={17} />
          <span>{dashboardError}</span>
        </div>
      )}

      {/* LOADING */}

      {loading && (
        <div style={styles.loadingBanner}>
          <RefreshCw size={17} />
          Loading your business information...
        </div>
      )}

      {/* KPI CARDS */}

      <div style={styles.statsGrid}>
        <StatCard
          title="Total Revenue"
          value={revenue}
          subtitle="Revenue for selected period"
          icon={IndianRupee}
          color="#a78bfa"
          isCurrency
        />

        <StatCard
          title={isWholesale ? "Total Orders" : "Transactions"}
          value={transactions}
          subtitle="Completed business activity"
          icon={ShoppingCart}
          color="#38bdf8"
        />

        <StatCard
          title="Outstanding Payments"
          value={outstanding}
          subtitle="Pending customer/dealer payments"
          icon={Wallet}
          color="#fb923c"
          isCurrency
        />

        <StatCard
          title="Total Products"
          value={totalProducts}
          subtitle={`${numberFormat(totalStock)} units in stock`}
          icon={Package}
          color="#4ade80"
        />
      </div>

      {/* SECONDARY METRICS */}

      <div style={styles.secondaryGrid}>
        <div style={styles.secondaryCard}>
          <div style={styles.secondaryIcon}>
            <Boxes size={18} />
          </div>
          <div>
            <p style={styles.secondaryLabel}>Total Stock Units</p>
            <h3 style={styles.secondaryValue}>
              {numberFormat(totalStock)}
            </h3>
          </div>
        </div>

        <div style={styles.secondaryCard}>
          <div style={{ ...styles.secondaryIcon, color: "#fbbf24" }}>
            <AlertTriangle size={18} />
          </div>
          <div>
            <p style={styles.secondaryLabel}>Low Stock Products</p>
            <h3 style={styles.secondaryValue}>
              {numberFormat(lowStockCount)}
            </h3>
          </div>
        </div>

        <div style={styles.secondaryCard}>
          <div style={{ ...styles.secondaryIcon, color: "#f87171" }}>
            <XCircle size={18} />
          </div>
          <div>
            <p style={styles.secondaryLabel}>Out of Stock</p>
            <h3 style={styles.secondaryValue}>
              {numberFormat(outOfStockCount)}
            </h3>
          </div>
        </div>

        <div style={styles.secondaryCard}>
          <div style={{ ...styles.secondaryIcon, color: "#38bdf8" }}>
            <TrendingUp size={18} />
          </div>
          <div>
            <p style={styles.secondaryLabel}>
              Average {isWholesale ? "Order" : "Sale"} Value
            </p>
            <h3 style={styles.secondaryValue}>
              {currency(averageValue)}
            </h3>
          </div>
        </div>
      </div>

      {/* CHART AND INVENTORY */}

      <div style={styles.mainGrid}>

        {/* SALES CHART */}

        <div style={styles.panel}>
          <div style={styles.panelHeader}>
            <div>
              <h3 style={styles.panelTitle}>
                <ChartNoAxesCombined
                  size={18}
                  color="#a78bfa"
                />
                Sales Performance
              </h3>

              <p style={styles.panelDescription}>
                {isWholesale
                  ? "Wholesale order performance over time"
                  : "Retail transaction performance over time"}
              </p>
            </div>

            <div style={styles.chartToggle}>
              <button
                onClick={() => setChartMetric("revenue")}
                style={{
                  ...styles.chartToggleButton,
                  ...(chartMetric === "revenue"
                    ? styles.chartToggleActive
                    : {}),
                }}
              >
                Revenue
              </button>

              <button
                onClick={() => setChartMetric("transactions")}
                style={{
                  ...styles.chartToggleButton,
                  ...(chartMetric === "transactions"
                    ? styles.chartToggleActive
                    : {}),
                }}
              >
                Orders
              </button>
            </div>
          </div>

          <div style={styles.chartSummary}>
            <h2>
              {chartMetric === "revenue"
                ? currency(revenue)
                : numberFormat(transactions)}
            </h2>

            <span>
              {chartMetric === "revenue"
                ? "Total revenue"
                : "Total transactions"}
            </span>
          </div>

          {chartData.length > 0 ? (
            <div style={styles.chartArea}>
              <div style={styles.chartYAxis}>
                <span>{chartMetric === "revenue" ? "High" : "High"}</span>
                <span>Medium</span>
                <span>Low</span>
                <span>0</span>
              </div>

              <div style={styles.chartBars}>
                {chartData.slice(-14).map((item, index) => {
                  const value =
                    chartMetric === "revenue"
                      ? item.revenue
                      : item.transactions;

                  const height = Math.max(
                    4,
                    (value / maxChartValue) * 100
                  );

                  return (
                    <div
                      key={`${item.key}-${index}`}
                      style={styles.chartColumn}
                      title={
                        chartMetric === "revenue"
                          ? `${item.label}: ${currency(value)}`
                          : `${item.label}: ${value} transactions`
                      }
                    >
                      <div style={styles.barTrack}>
                        <div
                          style={{
                            ...styles.chartBar,
                            height: `${height}%`,
                          }}
                        />
                      </div>

                      <span style={styles.chartLabel}>
                        {item.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div style={styles.emptyChart}>
              <BarChart3 size={35} />
              <p>No sales activity available for this period.</p>
            </div>
          )}
        </div>

        {/* INVENTORY INTELLIGENCE */}

        <div style={styles.panel}>
          <div style={styles.panelHeader}>
            <div>
              <h3 style={styles.panelTitle}>
                <Warehouse size={18} color="#38bdf8" />
                Inventory Intelligence
              </h3>

              <p style={styles.panelDescription}>
                Current stock health
              </p>
            </div>

            <span style={styles.liveBadge}>LIVE</span>
          </div>

          <div style={styles.inventoryMain}>
            <div style={styles.inventoryCircle}>
              <div>
                <h2>{numberFormat(totalStock)}</h2>
                <span>Stock Units</span>
              </div>
            </div>
          </div>

          <div style={styles.inventoryLegend}>
            <div>
              <span style={{ ...styles.legendDot, background: "#4ade80" }} />
              <span>Healthy inventory</span>
              <strong>
                {Math.max(
                  0,
                  totalProducts - lowStockCount - outOfStockCount
                )}
              </strong>
            </div>

            <div>
              <span style={{ ...styles.legendDot, background: "#fbbf24" }} />
              <span>Low stock</span>
              <strong>{lowStockCount}</strong>
            </div>

            <div>
              <span style={{ ...styles.legendDot, background: "#f87171" }} />
              <span>Out of stock</span>
              <strong>{outOfStockCount}</strong>
            </div>
          </div>

          <div style={styles.inventoryFooter}>
            <span>Products requiring attention</span>
            <strong>{lowStockCount + outOfStockCount}</strong>
          </div>
        </div>
      </div>

      {/* TOP PERFORMERS AND ALERTS */}

      <div style={styles.bottomGrid}>

        {/* TOP PERFORMERS */}

        <div style={styles.panel}>
          <div style={styles.panelHeader}>
            <div>
              <h3 style={styles.panelTitle}>
                <TrendingUp size={18} color="#4ade80" />
                {isWholesale
                  ? "Top Performing Dealers"
                  : "Top Selling Products"}
              </h3>

              <p style={styles.panelDescription}>
                {isWholesale
                  ? "Dealer sales performance"
                  : "Products ranked by sales revenue"}
              </p>
            </div>
          </div>

          {topItems.length > 0 ? (
            <div style={styles.performerList}>
              {topItems.map((item, index) => {
                const name = isWholesale
                  ? item.dealer_name || item.product_name || "Dealer"
                  : item.product_name || "Product";

                const amount = isWholesale
                  ? item.total_sales || item.sales_value || 0
                  : item.revenue || 0;

                const maxAmount = Math.max(
                  1,
                  ...topItems.map((entry) =>
                    Number(
                      isWholesale
                        ? entry.total_sales || entry.sales_value || 0
                        : entry.revenue || 0
                    )
                  )
                );

                return (
                  <div key={item.dealer_id || item.product_id || index}>
                    <div style={styles.performerRow}>
                      <div style={styles.performerLeft}>
                        <span style={styles.rankNumber}>
                          {index + 1}
                        </span>

                        <span style={styles.performerName}>
                          {name}
                        </span>
                      </div>

                      <strong style={styles.performerAmount}>
                        {currency(amount)}
                      </strong>
                    </div>

                    <div style={styles.performerTrack}>
                      <div
                        style={{
                          ...styles.performerProgress,
                          width: `${(Number(amount) / maxAmount) * 100}%`,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div style={styles.emptyState}>
              <TrendingUp size={28} />
              <p>No performance records available yet.</p>
            </div>
          )}
        </div>

        {/* STOCK ALERTS */}

        <div style={styles.panel}>
          <div style={styles.panelHeader}>
            <div>
              <h3 style={styles.panelTitle}>
                <AlertTriangle size={18} color="#fbbf24" />
                Stock Alerts
              </h3>

              <p style={styles.panelDescription}>
                Products that may need replenishment
              </p>
            </div>

            <span style={styles.alertCount}>
              {lowStockCount + outOfStockCount}
            </span>
          </div>

          {dashboardData.lowStock.length > 0 ? (
            <div style={styles.alertList}>
              {dashboardData.lowStock.slice(0, 5).map((product, index) => {
                const stock = Number(
                  product.stock_quantity ?? product.quantity ?? 0
                );

                const isOut = stock <= 0;

                return (
                  <div
                    key={product.id || product.product_id || index}
                    style={styles.alertItem}
                  >
                    <div
                      style={{
                        ...styles.alertIcon,
                        color: isOut ? "#f87171" : "#fbbf24",
                        background: isOut
                          ? "rgba(248,113,113,0.10)"
                          : "rgba(251,191,36,0.10)",
                      }}
                    >
                      {isOut ? (
                        <XCircle size={17} />
                      ) : (
                        <AlertTriangle size={17} />
                      )}
                    </div>

                    <div style={styles.alertInfo}>
                      <strong>
                        {product.product_name || product.name || "Product"}
                      </strong>

                      <span>
                        {product.product_code || "No product code"}
                      </span>
                    </div>

                    <span
                      style={{
                        ...styles.stockStatus,
                        color: isOut ? "#f87171" : "#fbbf24",
                      }}
                    >
                      {isOut ? "Out of stock" : `${stock} left`}
                    </span>
                  </div>
                );
              })}
            </div>
          ) : (
            <div style={styles.emptyState}>
              <CheckCircle2 size={28} color="#4ade80" />
              <p>No low-stock products reported.</p>
            </div>
          )}
        </div>
      </div>

      {/* RECENT TRANSACTIONS */}

      <div style={styles.panel}>
        <div style={styles.panelHeader}>
          <div>
            <h3 style={styles.panelTitle}>
              <Clock size={18} color="#38bdf8" />
              Recent {isWholesale ? "Wholesale Orders" : "Retail Transactions"}
            </h3>

            <p style={styles.panelDescription}>
              Latest business activity
            </p>
          </div>

          <span style={styles.recordCount}>
            {recentTransactions.length} recent records
          </span>
        </div>

        {recentTransactions.length > 0 ? (
          <div style={styles.tableWrapper}>
            <table style={styles.table}>
              <thead>
                <tr>
                  <th>{isWholesale ? "Order Number" : "Sale Number"}</th>
                  <th>{isWholesale ? "Dealer" : "Customer"}</th>
                  <th>Date</th>
                  <th>Amount</th>
                  <th>Status</th>
                </tr>
              </thead>

              <tbody>
                {recentTransactions.map((item, index) => {
                  const status = isWholesale
                    ? item.order_status || "Pending"
                    : item.payment_status || item.sale_status || "Pending";

                  return (
                    <tr key={item.id || index}>
                      <td>
                        <strong>
                          {item.order_number ||
                            item.sale_number ||
                            `TRX-${item.id}`}
                        </strong>
                      </td>

                      <td>
                        {isWholesale
                          ? item.dealer_name || "Dealer"
                          : item.customer_name || "Walk-in Customer"}
                      </td>

                      <td>{formatDate(item.created_at)}</td>

                      <td style={styles.amountCell}>
                        {currency(item.grand_total)}
                      </td>

                      <td>
                        <span
                          style={{
                            ...styles.statusBadge,
                            ...(String(status).toLowerCase().includes("paid") ||
                            String(status).toLowerCase().includes("completed")
                              ? styles.successStatus
                              : String(status).toLowerCase().includes("cancel")
                              ? styles.dangerStatus
                              : styles.pendingStatus),
                          }}
                        >
                          {status}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div style={styles.emptyState}>
            <Receipt size={28} />
            <p>No transactions available for the selected period.</p>
          </div>
        )}
      </div>

      {/* FOOTER */}

      <div style={styles.dashboardFooter}>
        <div>
          <Activity size={16} />
          <span>VIVO Distribution Management System</span>
        </div>

        <span>
          {isWholesale ? "Wholesale Portal" : "Retail Portal"}
          {" · "}
          {new Date().getFullYear()}
        </span>
      </div>
    </div>
  );

  // ==========================================
  // PAGE ROUTING
  // ==========================================

  const renderPage = () => {
    if (activePage === dashboardPage) {
      return renderDashboard();
    }

    // COMMON MODULES

    if (
      activePage === "Product Management" ||
      activePage === "Product Catalogue"
    ) {
      return <ProductManagement role={role} />;
    }

    if (activePage === "Inventory Management") {
      return <InventoryManagement role={role} />;
    }

    // WHOLESALE MODULES

    if (isWholesale) {
      switch (activePage) {
        case "Wholesale Orders / Sales":
          return <WholesaleOrders />;

        case "Dealer Management":
          return <DealerManagement />;

        case "Bulk Purchases":
          return <BulkPurchases />;

        case "Wholesale Billing":
          return <WholesaleBilling />;

        case "Dealer Credit Tracking":
          return <DealerCreditTracking />;

        case "Wholesale Reports":
          return <WholesaleReports />;

        case "Wholesale Business Analysis":
          return <WholesaleBusinessAnalysis />;

        default:
          return (
            <div style={styles.notFound}>
              <Boxes size={35} />
              <h2>Module Not Found</h2>
              <p>Please select a valid wholesale module.</p>
            </div>
          );
      }
    }

    // RETAIL MODULES

    switch (activePage) {
      case "Retail Sales":
        return <RetailSales />;

      case "Customer Management":
        return <Customers />;

      case "Retail Billing":
        return <RetailBilling />;

      case "Customer Credit Tracking":
        return <CustomerCreditTracking />;

      case "Retail Reports":
        return <RetailReports />;

      case "Retail Business Analysis":
        return <RetailBusinessAnalysis />;

      default:
        return (
          <div style={styles.notFound}>
            <Boxes size={35} />
            <h2>Module Not Found</h2>
            <p>Please select a valid retail module.</p>
          </div>
        );
    }
  };

  // ==========================================
  // MAIN RETURN
  // ==========================================

  return (
    <div style={styles.app}>

      {/* SIDEBAR */}

      <aside
        style={{
          ...styles.sidebar,
          width: sidebarOpen ? "265px" : "82px",
        }}
      >
        <div style={styles.logoContainer}>
          <div style={styles.logoIcon}>
            <span>V</span>
          </div>

          {sidebarOpen && (
            <div>
              <h2 style={styles.logoText}>VIVO</h2>
              <p style={styles.logoSubtext}>Distribution Platform</p>
            </div>
          )}
        </div>

        {sidebarOpen && (
          <div style={styles.roleBadge}>
            <span style={styles.roleDot}></span>
            {isWholesale ? "WHOLESALE PORTAL" : "RETAIL PORTAL"}
          </div>
        )}

        <div style={styles.menuHeading}>
          {sidebarOpen && "MAIN MENU"}
        </div>

        <nav style={styles.navigation}>
          {menuItems.map((item, index) => {
            const Icon = item.icon;
            const selected = activePage === item.title;

            return (
              <button
                key={index}
                onClick={() => setActivePage(item.title)}
                title={!sidebarOpen ? item.title : ""}
                style={{
                  ...styles.navItem,
                  ...(selected ? styles.activeNavItem : {}),
                  justifyContent: sidebarOpen ? "flex-start" : "center",
                }}
              >
                <Icon
                  size={19}
                  style={{
                    flexShrink: 0,
                    color: selected ? "#c4b5fd" : "#94a3b8",
                  }}
                />

                {sidebarOpen && (
                  <span style={styles.navLabel}>{item.title}</span>
                )}

                {selected && sidebarOpen && (
                  <span style={styles.activeIndicator}></span>
                )}
              </button>
            );
          })}
        </nav>

        <div style={styles.sidebarFooter}>
          <div style={styles.userAvatar}>
            {username ? username.charAt(0).toUpperCase() : "U"}
          </div>

          {sidebarOpen && (
            <div style={styles.userDetails}>
              <p style={styles.userName}>{username || "User"}</p>
              <p style={styles.userRole}>
                {isWholesale ? "Wholesale Admin" : "Retail Admin"}
              </p>
            </div>
          )}

          {sidebarOpen && (
            <button
              onClick={onLogout}
              title="Logout"
              style={styles.logoutButton}
            >
              <LogOut size={18} />
            </button>
          )}
        </div>
      </aside>

      {/* MAIN SECTION */}

      <main style={styles.main}>
        <header style={styles.topbar}>
          <div style={styles.topbarLeft}>
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              style={styles.menuButton}
              title="Toggle Sidebar"
            >
              <Menu size={21} />
            </button>

            <div style={styles.breadcrumb}>
              <span>VIVO</span>
              <span style={styles.breadcrumbDivider}>/</span>
              <strong>{activePage}</strong>
            </div>
          </div>

          <div style={styles.topbarRight}>
            <div style={styles.searchBox}>
              <Search size={16} />

              <input
                type="text"
                placeholder="Search modules..."
                style={styles.searchInput}
              />
            </div>

            <button
              style={styles.notificationButton}
              title="Notifications"
            >
              <Bell size={19} />
              <span style={styles.notificationDot}></span>
            </button>

            <div style={styles.topbarAvatar}>
              {username ? username.charAt(0).toUpperCase() : "U"}
            </div>
          </div>
        </header>

        {/* PAGE CONTENT */}

        <section style={styles.content}>
          {activePage === dashboardPage && (
            <div style={styles.heading}>
              <div>
                <div style={styles.pageEyebrow}>
                  DISTRIBUTION MANAGEMENT
                </div>

                <h1 style={styles.pageTitle}>{activePage}</h1>

                <p style={styles.welcomeText}>
                  Welcome back, {username || "User"}. Here's your{" "}
                  {isWholesale ? "wholesale" : "retail"} overview.
                </p>
              </div>

              <span style={styles.date}>
                {new Date().toLocaleDateString("en-IN", {
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                })}
              </span>
            </div>
          )}

          {renderPage()}
        </section>
      </main>
    </div>
  );
}

// ==========================================
// STYLES
// ==========================================

const styles = {
  app: {
    display: "flex",
    minHeight: "100vh",
    width: "100%",
    background: "#0b1120",
    color: "#f8fafc",
    fontFamily: "'DM Sans', sans-serif",
    overflow: "hidden",
  },

  sidebar: {
    minHeight: "100vh",
    background: "#0f172a",
    borderRight: "1px solid rgba(148,163,184,0.13)",
    display: "flex",
    flexDirection: "column",
    transition: "width 0.25s ease",
    flexShrink: 0,
    overflow: "hidden",
    position: "relative",
    zIndex: 10,
  },

  logoContainer: {
    height: "85px",
    display: "flex",
    alignItems: "center",
    gap: "12px",
    padding: "0 22px",
    borderBottom: "1px solid rgba(148,163,184,0.12)",
    flexShrink: 0,
  },

  logoIcon: {
    width: "42px",
    height: "42px",
    minWidth: "42px",
    borderRadius: "13px",
    background: "linear-gradient(135deg,#7c3aed,#4f46e5)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "25px",
    fontWeight: "800",
    color: "#ffffff",
    boxShadow: "0 5px 20px rgba(124,58,237,0.3)",
  },

  logoText: {
    fontSize: "21px",
    fontWeight: "800",
    letterSpacing: "2px",
    margin: 0,
    color: "#ffffff",
    fontFamily: "'Outfit', sans-serif",
  },

  logoSubtext: {
    fontSize: "10px",
    color: "#94a3b8",
    margin: "3px 0 0",
    whiteSpace: "nowrap",
  },

  roleBadge: {
    margin: "22px 18px 15px",
    padding: "10px 12px",
    borderRadius: "8px",
    background: "rgba(124,58,237,0.12)",
    border: "1px solid rgba(139,92,246,0.2)",
    color: "#c4b5fd",
    fontSize: "10px",
    fontWeight: "800",
    letterSpacing: "1px",
    display: "flex",
    alignItems: "center",
    gap: "9px",
    whiteSpace: "nowrap",
  },

  roleDot: {
    width: "7px",
    height: "7px",
    borderRadius: "50%",
    background: "#a78bfa",
    boxShadow: "0 0 8px #a78bfa",
  },

  menuHeading: {
    padding: "15px 23px 10px",
    color: "#64748b",
    fontSize: "10px",
    fontWeight: "800",
    letterSpacing: "1.5px",
    whiteSpace: "nowrap",
  },

  navigation: {
    display: "flex",
    flexDirection: "column",
    gap: "5px",
    padding: "0 12px",
    flex: 1,
    overflowY: "auto",
  },

  navItem: {
    width: "100%",
    minHeight: "45px",
    display: "flex",
    alignItems: "center",
    gap: "12px",
    padding: "0 12px",
    border: "1px solid transparent",
    borderRadius: "9px",
    background: "transparent",
    color: "#94a3b8",
    cursor: "pointer",
    fontSize: "12px",
    fontWeight: "600",
    textAlign: "left",
    position: "relative",
    whiteSpace: "nowrap",
    transition: "all 0.2s ease",
  },

  activeNavItem: {
    background: "linear-gradient(90deg,rgba(124,58,237,0.22),rgba(79,70,229,0.10))",
    border: "1px solid rgba(139,92,246,0.25)",
    color: "#ffffff",
  },

  navLabel: {
    flex: 1,
    overflow: "hidden",
    textOverflow: "ellipsis",
  },

  activeIndicator: {
    width: "4px",
    height: "22px",
    borderRadius: "5px",
    position: "absolute",
    right: 0,
    background: "#a78bfa",
  },

  sidebarFooter: {
    display: "flex",
    alignItems: "center",
    gap: "11px",
    padding: "17px 16px",
    borderTop: "1px solid rgba(148,163,184,0.13)",
    flexShrink: 0,
  },

  userAvatar: {
    width: "36px",
    height: "36px",
    minWidth: "36px",
    borderRadius: "50%",
    background: "linear-gradient(135deg,#7c3aed,#2563eb)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontWeight: "800",
    fontSize: "14px",
    color: "#ffffff",
  },

  userDetails: {
    flex: 1,
    minWidth: 0,
  },

  userName: {
    margin: 0,
    color: "#f8fafc",
    fontSize: "12px",
    fontWeight: "700",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },

  userRole: {
    margin: "3px 0 0",
    color: "#64748b",
    fontSize: "10px",
  },

  logoutButton: {
    background: "transparent",
    border: "none",
    color: "#94a3b8",
    cursor: "pointer",
    padding: "7px",
    display: "flex",
    alignItems: "center",
  },

  main: {
    flex: 1,
    minWidth: 0,
    display: "flex",
    flexDirection: "column",
    minHeight: "100vh",
  },

  topbar: {
    height: "72px",
    minHeight: "72px",
    background: "#0f172a",
    borderBottom: "1px solid rgba(148,163,184,0.13)",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    padding: "0 30px",
    gap: "20px",
  },

  topbarLeft: {
    display: "flex",
    alignItems: "center",
    gap: "18px",
    minWidth: 0,
  },

  menuButton: {
    width: "38px",
    height: "38px",
    borderRadius: "9px",
    border: "1px solid rgba(148,163,184,0.15)",
    background: "#172238",
    color: "#cbd5e1",
    cursor: "pointer",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },

  breadcrumb: {
    display: "flex",
    alignItems: "center",
    gap: "11px",
    fontSize: "12px",
    color: "#64748b",
    whiteSpace: "nowrap",
    overflow: "hidden",
  },

  breadcrumbDivider: {
    color: "#475569",
  },

  topbarRight: {
    display: "flex",
    alignItems: "center",
    gap: "17px",
  },

  searchBox: {
    width: "205px",
    height: "37px",
    borderRadius: "8px",
    border: "1px solid rgba(148,163,184,0.16)",
    background: "#172238",
    display: "flex",
    alignItems: "center",
    gap: "9px",
    padding: "0 11px",
    color: "#64748b",
  },

  searchInput: {
    width: "100%",
    border: "none",
    outline: "none",
    background: "transparent",
    color: "#e2e8f0",
    fontSize: "11px",
  },

  notificationButton: {
    width: "37px",
    height: "37px",
    position: "relative",
    border: "1px solid rgba(148,163,184,0.15)",
    borderRadius: "9px",
    background: "#172238",
    color: "#94a3b8",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    cursor: "pointer",
  },

  notificationDot: {
    position: "absolute",
    top: "7px",
    right: "8px",
    width: "6px",
    height: "6px",
    borderRadius: "50%",
    background: "#a78bfa",
  },

  topbarAvatar: {
    width: "36px",
    height: "36px",
    borderRadius: "50%",
    background: "linear-gradient(135deg,#7c3aed,#2563eb)",
    color: "#ffffff",
    fontSize: "14px",
    fontWeight: "800",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },

  content: {
    flex: 1,
    padding: "30px",
    overflowY: "auto",
    minWidth: 0,
  },

  heading: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-end",
    gap: "20px",
    marginBottom: "25px",
    flexWrap: "wrap",
  },

  pageEyebrow: {
    color: "#a78bfa",
    fontSize: "10px",
    fontWeight: "800",
    letterSpacing: "1.8px",
    marginBottom: "8px",
  },

  pageTitle: {
    fontFamily: "'Outfit', sans-serif",
    color: "#f8fafc",
    fontSize: "28px",
    fontWeight: "700",
    margin: 0,
  },

  welcomeText: {
    color: "#94a3b8",
    fontSize: "13px",
    marginTop: "8px",
    marginBottom: 0,
  },

  date: {
    color: "#94a3b8",
    fontSize: "12px",
    padding: "9px 13px",
    background: "#172238",
    border: "1px solid rgba(148,163,184,0.13)",
    borderRadius: "8px",
  },

  dashboardOverview: {
    display: "flex",
    flexDirection: "column",
    gap: "20px",
    width: "100%",
  },

  overviewIntro: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "15px",
    flexWrap: "wrap",
  },

  overviewTitle: {
    color: "#f8fafc",
    fontSize: "19px",
    fontWeight: "700",
    fontFamily: "'Outfit', sans-serif",
    margin: 0,
  },

  overviewDescription: {
    color: "#94a3b8",
    fontSize: "12px",
    margin: "7px 0 0",
  },

  introRight: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    flexWrap: "wrap",
  },

  systemBadge: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    padding: "8px 12px",
    borderRadius: "20px",
    color: "#86efac",
    background: "rgba(34,197,94,0.09)",
    border: "1px solid rgba(34,197,94,0.2)",
    fontSize: "11px",
    fontWeight: "700",
  },

  refreshButton: {
    display: "flex",
    alignItems: "center",
    gap: "7px",
    padding: "9px 13px",
    border: "1px solid rgba(139,92,246,0.25)",
    borderRadius: "8px",
    background: "rgba(124,58,237,0.12)",
    color: "#c4b5fd",
    cursor: "pointer",
    fontSize: "11px",
    fontWeight: "700",
  },

  filterBar: {
    display: "flex",
    alignItems: "center",
    gap: "15px",
    flexWrap: "wrap",
    padding: "13px 16px",
    background: "#111c30",
    border: "1px solid rgba(148,163,184,0.13)",
    borderRadius: "11px",
  },

  filterLabel: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    color: "#cbd5e1",
    fontSize: "11px",
    fontWeight: "700",
  },

  periodButtons: {
    display: "flex",
    gap: "6px",
    flexWrap: "wrap",
  },

  periodButton: {
    padding: "7px 11px",
    borderRadius: "7px",
    border: "1px solid rgba(148,163,184,0.13)",
    background: "#172238",
    color: "#94a3b8",
    cursor: "pointer",
    fontSize: "10px",
    fontWeight: "600",
  },

  activePeriodButton: {
    color: "#ffffff",
    background: "linear-gradient(135deg,#7c3aed,#4f46e5)",
    border: "1px solid #8b5cf6",
  },

  updatedText: {
    marginLeft: "auto",
    color: "#64748b",
    fontSize: "10px",
  },

  errorBanner: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    padding: "12px 15px",
    borderRadius: "9px",
    background: "rgba(248,113,113,0.09)",
    border: "1px solid rgba(248,113,113,0.2)",
    color: "#fca5a5",
    fontSize: "11px",
  },

  loadingBanner: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    color: "#c4b5fd",
    fontSize: "11px",
    padding: "5px 2px",
  },

  statsGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit,minmax(205px,1fr))",
    gap: "15px",
  },

  statCard: {
    padding: "19px",
    borderRadius: "12px",
    background: "linear-gradient(145deg,#152139,#101a2e)",
    border: "1px solid rgba(148,163,184,0.14)",
    minWidth: 0,
  },

  statTop: {
    display: "flex",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: "10px",
  },

  statLabel: {
    margin: 0,
    color: "#94a3b8",
    fontSize: "11px",
    fontWeight: "600",
  },

  statValue: {
    margin: "11px 0 0",
    color: "#f8fafc",
    fontSize: "23px",
    fontFamily: "'Outfit', sans-serif",
    fontWeight: "700",
    overflowWrap: "anywhere",
  },

  statIcon: {
    width: "42px",
    height: "42px",
    minWidth: "42px",
    borderRadius: "11px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },

  statFooter: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: "16px",
    paddingTop: "12px",
    borderTop: "1px solid rgba(148,163,184,0.10)",
  },

  statSubtitle: {
    color: "#64748b",
    fontSize: "10px",
  },

  secondaryGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))",
    gap: "12px",
  },

  secondaryCard: {
    display: "flex",
    alignItems: "center",
    gap: "12px",
    padding: "15px",
    background: "#111c30",
    border: "1px solid rgba(148,163,184,0.12)",
    borderRadius: "10px",
  },

  secondaryIcon: {
    width: "37px",
    height: "37px",
    borderRadius: "9px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    color: "#a78bfa",
    background: "rgba(124,58,237,0.12)",
  },

  secondaryLabel: {
    color: "#94a3b8",
    fontSize: "10px",
    margin: 0,
  },

  secondaryValue: {
    color: "#f8fafc",
    fontSize: "16px",
    margin: "5px 0 0",
    fontWeight: "700",
  },

  mainGrid: {
    display: "grid",
    gridTemplateColumns: "minmax(0,1.65fr) minmax(270px,1fr)",
    gap: "17px",
  },

  bottomGrid: {
    display: "grid",
    gridTemplateColumns: "minmax(0,1.2fr) minmax(0,1fr)",
    gap: "17px",
  },

  panel: {
    minWidth: 0,
    padding: "20px",
    borderRadius: "12px",
    background: "linear-gradient(145deg,#131f35,#10192b)",
    border: "1px solid rgba(148,163,184,0.14)",
  },

  panelHeader: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "12px",
    flexWrap: "wrap",
  },

  panelTitle: {
    display: "flex",
    alignItems: "center",
    gap: "9px",
    color: "#f8fafc",
    fontSize: "14px",
    fontWeight: "700",
    margin: 0,
  },

  panelDescription: {
    color: "#64748b",
    fontSize: "10px",
    margin: "7px 0 0",
  },

  chartToggle: {
    display: "flex",
    padding: "3px",
    borderRadius: "7px",
    background: "#0b1425",
  },

  chartToggleButton: {
    padding: "6px 9px",
    border: "none",
    borderRadius: "5px",
    color: "#94a3b8",
    background: "transparent",
    cursor: "pointer",
    fontSize: "10px",
  },

  chartToggleActive: {
    background: "#433078",
    color: "#ffffff",
  },

  chartSummary: {
    display: "flex",
    alignItems: "baseline",
    gap: "10px",
    marginTop: "22px",
  },

  chartArea: {
    display: "flex",
    height: "190px",
    marginTop: "15px",
    gap: "10px",
  },

  chartYAxis: {
    display: "flex",
    flexDirection: "column",
    justifyContent: "space-between",
    color: "#64748b",
    fontSize: "9px",
    paddingBottom: "24px",
  },

  chartBars: {
    flex: 1,
    minWidth: 0,
    display: "flex",
    alignItems: "stretch",
    gap: "9px",
    borderBottom: "1px solid rgba(148,163,184,0.15)",
    overflowX: "auto",
  },

  chartColumn: {
    flex: "1 0 20px",
    minWidth: "20px",
    display: "flex",
    flexDirection: "column",
    justifyContent: "flex-end",
    alignItems: "center",
    gap: "7px",
  },

  barTrack: {
    height: "145px",
    width: "100%",
    display: "flex",
    alignItems: "flex-end",
    justifyContent: "center",
    background: "rgba(148,163,184,0.035)",
    borderRadius: "5px 5px 0 0",
  },

  chartBar: {
    width: "70%",
    minHeight: "3px",
    borderRadius: "5px 5px 0 0",
    background: "linear-gradient(180deg,#a78bfa,#6d28d9)",
    transition: "height 0.3s ease",
  },

  chartLabel: {
    color: "#64748b",
    fontSize: "9px",
    whiteSpace: "nowrap",
  },

  emptyChart: {
    height: "190px",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    gap: "10px",
    color: "#64748b",
    fontSize: "11px",
  },

  liveBadge: {
    color: "#4ade80",
    background: "rgba(34,197,94,0.10)",
    border: "1px solid rgba(34,197,94,0.2)",
    padding: "5px 9px",
    borderRadius: "20px",
    fontSize: "9px",
    fontWeight: "800",
  },

  inventoryMain: {
    display: "flex",
    justifyContent: "center",
    padding: "22px 0",
  },

  inventoryCircle: {
    width: "145px",
    height: "145px",
    borderRadius: "50%",
    border: "9px solid rgba(124,58,237,0.18)",
    borderTopColor: "#a78bfa",
    borderRightColor: "#38bdf8",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    textAlign: "center",
  },

  inventoryLegend: {
    display: "flex",
    flexDirection: "column",
    gap: "12px",
  },

  inventoryFooter: {
    display: "flex",
    justifyContent: "space-between",
    marginTop: "17px",
    paddingTop: "13px",
    borderTop: "1px solid rgba(148,163,184,0.12)",
    color: "#94a3b8",
    fontSize: "10px",
  },

  legendDot: {
    width: "8px",
    height: "8px",
    borderRadius: "50%",
    display: "inline-block",
    marginRight: "9px",
  },

  performerList: {
    display: "flex",
    flexDirection: "column",
    gap: "16px",
    marginTop: "22px",
  },

  performerRow: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "10px",
    marginBottom: "8px",
  },

  performerLeft: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    minWidth: 0,
  },

  rankNumber: {
    width: "23px",
    height: "23px",
    minWidth: "23px",
    borderRadius: "7px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    color: "#c4b5fd",
    background: "rgba(124,58,237,0.16)",
    fontSize: "10px",
    fontWeight: "800",
  },

  performerName: {
    color: "#cbd5e1",
    fontSize: "11px",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },

  performerAmount: {
    color: "#f8fafc",
    fontSize: "11px",
    whiteSpace: "nowrap",
  },

  performerTrack: {
    height: "5px",
    borderRadius: "10px",
    background: "#202d43",
    overflow: "hidden",
  },

  performerProgress: {
    height: "100%",
    borderRadius: "10px",
    background: "linear-gradient(90deg,#7c3aed,#38bdf8)",
  },

  alertCount: {
    padding: "5px 9px",
    borderRadius: "20px",
    background: "rgba(251,191,36,0.12)",
    color: "#fbbf24",
    fontSize: "11px",
    fontWeight: "800",
  },

  alertList: {
    display: "flex",
    flexDirection: "column",
    marginTop: "15px",
  },

  alertItem: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    padding: "12px 0",
    borderBottom: "1px solid rgba(148,163,184,0.09)",
  },

  alertIcon: {
    width: "32px",
    height: "32px",
    minWidth: "32px",
    borderRadius: "8px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },

  alertInfo: {
    flex: 1,
    minWidth: 0,
    display: "flex",
    flexDirection: "column",
    gap: "4px",
  },

  stockStatus: {
    fontSize: "10px",
    fontWeight: "700",
    whiteSpace: "nowrap",
  },

  recordCount: {
    color: "#64748b",
    fontSize: "10px",
  },

  tableWrapper: {
    width: "100%",
    overflowX: "auto",
    marginTop: "17px",
  },

  table: {
    width: "100%",
    borderCollapse: "collapse",
    textAlign: "left",
    fontSize: "11px",
  },

  amountCell: {
    color: "#c4b5fd",
    fontWeight: "700",
  },

  statusBadge: {
    display: "inline-block",
    padding: "5px 9px",
    borderRadius: "20px",
    fontSize: "9px",
    fontWeight: "700",
    whiteSpace: "nowrap",
  },

  successStatus: {
    color: "#86efac",
    background: "rgba(34,197,94,0.10)",
  },

  dangerStatus: {
    color: "#fca5a5",
    background: "rgba(248,113,113,0.10)",
  },

  pendingStatus: {
    color: "#fcd34d",
    background: "rgba(251,191,36,0.10)",
  },

  emptyState: {
    minHeight: "150px",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    gap: "10px",
    color: "#64748b",
    fontSize: "11px",
    textAlign: "center",
  },

  dashboardFooter: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: "10px",
    padding: "16px 2px 5px",
    color: "#64748b",
    fontSize: "10px",
  },

  notFound: {
    minHeight: "350px",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    color: "#94a3b8",
    textAlign: "center",
    gap: "10px",
  },
};
