import React from "react";
import { NavLink, Outlet } from "react-router-dom";

interface LayoutProps {
  username: string | null;
  onLogout: () => void;
  onRefresh: () => void;
  loading: boolean;
  lastRefresh: Date | null;
  unreadCount: number;
}

export function Layout({
  username,
  onLogout,
  onRefresh,
  loading,
  lastRefresh,
  unreadCount,
}: LayoutProps) {
  const navItems = [
    { to: "/", label: "Dashboard", icon: "📊" },
    { to: "/issues", label: "Issues", icon: "📋" },
    { to: "/pulls", label: "Pull Requests", icon: "🔀" },
    { to: "/notifications", label: "Notifications", icon: "🔔" },
    { to: "/todos", label: "To-Do", icon: "✅" },
    { to: "/quicklinks", label: "Quick Links", icon: "🔗" },
    { to: "/settings", label: "Settings", icon: "⚙️" },
  ];

  return (
    <div className="flex h-screen bg-gray-50">
      {/* Sidebar */}
      <aside className="w-56 bg-white border-r border-gray-200 flex flex-col">
        <div className="p-4 border-b border-gray-200">
          <h1 className="text-lg font-bold text-gray-900 flex items-center gap-2">
            🐙 GitHub Assistant
          </h1>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {navItems.map(({ to, label, icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === "/"}
              className={({ isActive }) =>
                `flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-blue-50 text-blue-700"
                    : "text-gray-600 hover:bg-gray-100 hover:text-gray-900"
                }`
              }
            >
              <span>{icon}</span>
              {label}
              {label === "Notifications" && unreadCount > 0 && (
                <span className="ml-auto px-1.5 py-0.5 bg-red-500 text-white text-[10px] font-bold rounded-full leading-none">
                  {unreadCount > 9 ? "9+" : unreadCount}
                </span>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="p-3 border-t border-gray-200 space-y-2">
          <button
            onClick={onRefresh}
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-gray-600 bg-gray-100 rounded-lg hover:bg-gray-200 disabled:opacity-50 transition-colors"
          >
            <span className={loading ? "animate-spin" : ""}>🔄</span>
            {loading ? "Refreshing..." : "Refresh"}
          </button>
          {lastRefresh && (
            <p className="text-xs text-gray-400 text-center">
              Last: {lastRefresh.toLocaleTimeString()}
            </p>
          )}
          <div className="flex items-center justify-between pt-1">
            <span className="text-xs text-gray-500 truncate">
              @{username}
            </span>
            <button
              onClick={onLogout}
              className="text-xs text-red-500 hover:text-red-700"
            >
              Sign out
            </button>
          </div>
          <p className="text-[10px] text-gray-300 text-center">
            v{__APP_VERSION__}
          </p>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-auto">
        <Outlet />
      </main>
    </div>
  );
}
