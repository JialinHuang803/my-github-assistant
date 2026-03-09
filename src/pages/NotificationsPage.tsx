import React, { useState, useMemo } from "react";
import type { AppNotification } from "../types/github";

interface NotificationsPageProps {
  notifications: AppNotification[];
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
  if (days < 30) return `${days}d ago`;
  const months = Math.floor(days / 30);
  return `${months}mo ago`;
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

const FILTER_OPTIONS = [
  { value: "all", label: "All" },
  { value: "assign", label: "Assigned" },
  { value: "mention", label: "Mentioned" },
  { value: "review_requested", label: "Review Requested" },
  { value: "ci_update", label: "CI Updates" },
] as const;

export function NotificationsPage({
  notifications,
  onDismiss,
  onDismissAll,
}: NotificationsPageProps) {
  const [filter, setFilter] = useState<string>("all");
  const [showRead, setShowRead] = useState(false);

  const filtered = useMemo(() => {
    return notifications.filter((n) => {
      if (filter !== "all" && n.type !== filter) return false;
      if (!showRead && n.read) return false;
      return true;
    });
  }, [notifications, filter, showRead]);

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div className="p-6 max-w-5xl">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-xl font-bold text-gray-900">Notifications</h2>
        <div className="flex items-center gap-3">
          <span className="text-sm text-gray-500">
            {unreadCount} unread · {filtered.length} shown
          </span>
          {unreadCount > 0 && (
            <button
              onClick={onDismissAll}
              className="px-3 py-1 text-xs font-medium text-blue-600 bg-blue-50 rounded-lg hover:bg-blue-100 transition-colors"
            >
              Mark all read
            </button>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="space-y-3 mb-4">
        <div className="flex items-center gap-2">
          {FILTER_OPTIONS.map(({ value, label }) => (
            <button
              key={value}
              onClick={() => setFilter(value)}
              className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors ${
                filter === value
                  ? "bg-gray-800 text-white border-gray-800"
                  : "bg-white text-gray-600 border-gray-300 hover:border-gray-400"
              }`}
            >
              {label}
            </button>
          ))}
          <span className="mx-2 border-l border-gray-300 h-5" />
          <button
            onClick={() => setShowRead(!showRead)}
            className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors ${
              showRead
                ? "bg-gray-800 text-white border-gray-800"
                : "bg-white text-gray-600 border-gray-300 hover:border-gray-400"
            }`}
          >
            {showRead ? "Showing read" : "Hide read"}
          </button>
        </div>
      </div>

      {/* List */}
      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
        {filtered.length === 0 ? (
          <div className="text-center py-12 text-gray-500">
            <div className="text-4xl mb-3">🔔</div>
            <p className="text-lg">No notifications</p>
            <p className="text-sm mt-1">
              {filter !== "all"
                ? "Try changing the filter"
                : showRead
                ? "You're all caught up!"
                : "Toggle 'Hide read' to see past notifications"}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-gray-200">
            {filtered.map((n) => (
              <div
                key={n.id}
                onClick={() => {
                  window.electronAPI.openExternal(n.url);
                  if (!n.read) onDismiss(n.id);
                }}
                className={`flex items-start gap-3 px-4 py-3 cursor-pointer transition-colors hover:bg-gray-50 ${
                  n.read ? "opacity-60" : ""
                }`}
              >
                <span className="text-base flex-shrink-0 mt-0.5">
                  {notifIcon(n.type, n.ciConclusion)}
                </span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-0.5">
                    <span
                      className={`text-sm ${
                        n.read ? "text-gray-600" : "text-gray-900 font-medium"
                      } truncate`}
                    >
                      {n.title}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center px-1.5 py-0.5 rounded text-xs font-medium bg-gray-100 text-gray-600">
                      {n.type === "assign"
                        ? "assigned"
                        : n.type === "mention"
                        ? "mentioned"
                        : n.type === "review_requested"
                        ? "review"
                        : "CI"}
                    </span>
                    <span className="text-xs text-gray-500">{n.reason}</span>
                    <span className="text-xs text-gray-300">·</span>
                    <span className="text-xs text-gray-400 font-mono">
                      {n.repo}
                    </span>
                  </div>
                </div>
                <div className="flex flex-col items-end flex-shrink-0">
                  <span className="text-xs text-gray-400">
                    {timeAgo(n.time)}
                  </span>
                  {!n.read && (
                    <div className="w-2 h-2 bg-blue-600 rounded-full mt-1" />
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
