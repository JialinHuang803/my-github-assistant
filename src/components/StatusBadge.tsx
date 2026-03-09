import React from "react";

interface StatusBadgeProps {
  state: string;
  draft?: boolean;
  merged?: boolean;
}

export function StatusBadge({ state, draft, merged }: StatusBadgeProps) {
  let label: string;
  let colorClass: string;

  if (merged) {
    label = "Merged";
    colorClass = "bg-purple-100 text-purple-800";
  } else if (draft) {
    label = "Draft";
    colorClass = "bg-gray-100 text-gray-600";
  } else if (state === "open") {
    label = "Open";
    colorClass = "bg-green-100 text-green-800";
  } else if (state === "closed") {
    label = "Closed";
    colorClass = "bg-red-100 text-red-800";
  } else {
    label = state;
    colorClass = "bg-gray-100 text-gray-800";
  }

  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${colorClass}`}
    >
      {label}
    </span>
  );
}

interface InvolvementBadgeProps {
  involvement: string[];
}

export function InvolvementBadge({ involvement }: InvolvementBadgeProps) {
  const colors: Record<string, string> = {
    author: "bg-blue-100 text-blue-800",
    assignee: "bg-yellow-100 text-yellow-800",
    reviewer: "bg-indigo-100 text-indigo-800",
    mentioned: "bg-orange-100 text-orange-800",
  };

  return (
    <div className="flex gap-1 flex-wrap">
      {involvement.map((role) => (
        <span
          key={role}
          className={`inline-flex items-center px-1.5 py-0.5 rounded text-xs font-medium ${
            colors[role] || "bg-gray-100 text-gray-700"
          }`}
        >
          {role}
        </span>
      ))}
    </div>
  );
}
