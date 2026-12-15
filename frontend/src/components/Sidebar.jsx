import {
  LayoutDashboard,
  Smartphone,
  Package,
  ShoppingCart,
  Store,
  ShoppingBag,
  Users,
  Handshake,
  Contact,
  Receipt,
  Wallet,
  FileBarChart,
  ChartNoAxesCombined
} from "lucide-react";

const menuItems = [
  { name: "Dashboard", icon: LayoutDashboard },
  { name: "Product Management", icon: Smartphone },
  { name: "Inventory Management", icon: Package },
  { name: "Retail Sales", icon: ShoppingCart },
  { name: "Wholesale Sales", icon: Store },
  { name: "Purchases", icon: ShoppingBag },
  { name: "Customers", icon: Users },
  { name: "Dealer Management", icon: Handshake },
  { name: "CRM", icon: Contact },
  { name: "Billing", icon: Receipt },
  { name: "Credit Tracking", icon: Wallet },
  { name: "Reports", icon: FileBarChart },
  { name: "Business Analysis", icon: ChartNoAxesCombined }
];

export default function Sidebar({ activePage, setActivePage }) {
  return (
    <aside className="sidebar">
      <div className="brand">
        <div className="brand-logo">V</div>
        <div>
          <h2>VIVO</h2>
          <span>Distribution ERP</span>
        </div>
      </div>

      <div className="menu-label">MAIN MENU</div>

      <nav className="sidebar-nav">
        {menuItems.map((item) => {
          const Icon = item.icon;

          return (
            <button
              key={item.name}
              className={`nav-item ${
                activePage === item.name ? "active" : ""
              }`}
              onClick={() => setActivePage(item.name)}
            >
              <Icon size={19} strokeWidth={1.8} />
              <span>{item.name}</span>
            </button>
          );
        })}
      </nav>

      <div className="sidebar-footer">
        <div className="status-dot"></div>
        System Online
      </div>
    </aside>
  );
}