import React from "react";
import type { AppNotification } from "../types/github";

interface NotificationPanelProps {
  notifications: AppNotification[];
  open: boolean;
  onClose: () => void;
  onDismiss: (id: string) => void;
  onDismissAll: () => void;
}

function timeAgo(dateStr: string): string {
  const seconds = Math.floor(
    (Date.now() - new Date(dateStr).getTime()) / 1000
  );
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

function notifIcon(type: string, ciConclusion?: string | null): string {
  switch (type) {
    case "assign":
      return "👤";
    case "mention":
      return "💬";
    case "review_requested":
      return "👀";
    case "ci_update":
      if (ciConclusion === "success") return "✅";
      if (ciConclusion === "failure") return "❌";
      if (ciConclusion === "pending") return "🟡";
      return "🔵";
    default:
      return "🔔";
  }
}

function isToday(dateStr: string): boolean {
  const d = new Date(dateStr);
  const now = new Date();
  return (
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate()
  );
}

export function NotificationPanel({
  notifications,
  open,
  onClose,
  onDismiss,
  onDismissAll,
}: NotificationPanelProps) {
  if (!open) return null;

  const unread = notifications.filter((n) => !n.read);
  const todayNotifs = notifications.filter((n) => isToday(n.time));
  const earlierNotifs = notifications.filter((n) => !isToday(n.time));

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/20 z-40"
        onClick={onClose}
      />

      {/* Panel */}
      <div className="fixed right-0 top-0 h-full w-96 bg-white shadow-xl z-50 flex flex-col border-l border-gray-200">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200">
          <h2 className="text-sm font-bold text-gray-900">
            Notifications
            {unread.length > 0 && (
              <span className="ml-2 px-1.5 py-0.5 bg-blue-600 text-white text-xs rounded-full">
                {unread.length}
              </span>
            )}
          </h2>
          <div className="flex items-center gap-2">
            {unread.length > 0 && (
              <button
                onClick={onDismissAll}
                className="text-xs text-blue-600 hover:text-blue-800"
              >
                Mark all read
              </button>
            )}
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-gray-600 text-lg leading-none"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-auto">
          {notifications.length === 0 ? (
            <div className="text-center py-16 text-gray-400">
              <div className="text-4xl mb-3">🔔</div>
              <p className="text-sm">No notifications yet</p>
            </div>
          ) : (
            <div>
              {todayNotifs.length > 0 && (
                <div>
                  <div className="px-4 py-2 text-xs font-semibold text-gray-500 bg-gray-50 uppercase tracking-wider">
                    Today
                  </div>
                  {todayNotifs.map((n) => (
                    <NotificationItem
                      key={n.id}
                      notification={n}
                      onDismiss={onDismiss}
                    />
                  ))}
                </div>
              )}
              {earlierNotifs.length > 0 && (
                <div>
                  <div className="px-4 py-2 text-xs font-semibold text-gray-500 bg-gray-50 uppercase tracking-wider">
                    Earlier
                  </div>
                  {earlierNotifs.map((n) => (
                    <NotificationItem
                      key={n.id}
                      notification={n}
                      onDismiss={onDismiss}
                    />
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </>
  );
}

function NotificationItem({
  notification,
  onDismiss,
}: {
  notification: AppNotification;
  onDismiss: (id: string) => void;
}) {
  const handleClick = () => {
    window.electronAPI.openExternal(notification.url);
    if (!notification.read) onDismiss(notification.id);
  };

  return (
    <div
      onClick={handleClick}
      className={`flex items-start gap-3 px-4 py-3 border-b border-gray-100 cursor-pointer transition-colors hover:bg-gray-50 ${
        notification.read ? "opacity-60" : ""
      }`}
    >
      <span className="text-base flex-shrink-0 mt-0.5">
        {notifIcon(notification.type, notification.ciConclusion)}
      </span>
      <div className="flex-1 min-w-0">
        <p
          className={`text-sm truncate ${
            notification.read
              ? "text-gray-600"
              : "text-gray-900 font-medium"
          }`}
        >
          {notification.title}
        </p>
        <div className="flex items-center gap-2 mt-0.5">
          <span className="text-xs text-gray-500">{notification.reason}</span>
          <span className="text-xs text-gray-300">·</span>
          <span className="text-xs text-gray-400 font-mono">
            {notification.repo}
          </span>
        </div>
      </div>
      <div className="flex flex-col items-end flex-shrink-0">
        <span className="text-xs text-gray-400">{timeAgo(notification.time)}</span>
        {!notification.read && (
          <div className="w-2 h-2 bg-blue-600 rounded-full mt-1" />
        )}
      </div>
    </div>
  );
}
