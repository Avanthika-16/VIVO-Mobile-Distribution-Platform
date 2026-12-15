import { Search, Bell, CalendarDays } from "lucide-react";

export default function Header({ activePage }) {
  return (
    <header className="top-header">
      <div>
        <h1>{activePage}</h1>
        <p>Vivo Distribution Management System</p>
      </div>

      <div className="header-actions">
        <div className="search-box">
          <Search size={18} />
          <input placeholder="Search anything..." />
        </div>

        <button className="header-icon">
          <CalendarDays size={20} />
        </button>

        <button className="header-icon notification">
          <Bell size={20} />
          <span></span>
        </button>

        <div className="profile">
          <div className="profile-avatar">AD</div>
          <div>
            <strong>Administrator</strong>
            <small>System Admin</small>
          </div>
        </div>
      </div>
    </header>
  );
}