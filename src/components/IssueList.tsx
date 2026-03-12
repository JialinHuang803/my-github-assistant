import React from "react";
import type { GitHubIssue } from "../types/github";
import { StatusBadge, InvolvementBadge } from "./StatusBadge";

interface IssueListProps {
  issues: GitHubIssue[];
  onAddTodo?: (issue: GitHubIssue) => void;
  todoLinkedKeys?: Set<string>;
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

export function IssueList({ issues, onAddTodo, todoLinkedKeys }: IssueListProps) {
  if (issues.length === 0) {
    return (
      <div className="text-center py-12 text-gray-500">
        <p className="text-lg">No issues found</p>
        <p className="text-sm mt-1">
          Issues you're involved with will appear here
        </p>
      </div>
    );
  }

  return (
    <div className="divide-y divide-gray-200">
      {issues.map((issue) => (
        <div
          key={issue.id}
          onClick={() => window.electronAPI.openExternal(issue.url)}
          className="block px-4 py-3 hover:bg-gray-50 transition-colors cursor-pointer"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1">
                <StatusBadge state={issue.state} />
                <span className="text-xs text-gray-500 font-mono">
                  {issue.repo}#{issue.number}
                </span>
              </div>
              <h3 className="text-sm font-medium text-gray-900 truncate">
                {issue.title}
              </h3>
              <div className="flex items-center gap-3 mt-1.5">
                <InvolvementBadge involvement={issue.involvement} />
                {issue.labels.length > 0 && (
                  <div className="flex gap-1 flex-wrap">
                    {issue.labels.slice(0, 3).map((label) => (
                      <span
                        key={label}
                        className="px-1.5 py-0.5 text-xs rounded bg-gray-100 text-gray-600"
                      >
                        {label}
                      </span>
                    ))}
                    {issue.labels.length > 3 && (
                      <span className="text-xs text-gray-400">
                        +{issue.labels.length - 3}
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>
            <div className="text-right flex-shrink-0">
              <span className="text-xs text-gray-400">
                {timeAgo(issue.updatedAt)}
              </span>
              <div className="flex items-center gap-2 mt-1 justify-end">
                {issue.comments > 0 && (
                  <span className="text-xs text-gray-500">
                    💬 {issue.comments}
                  </span>
                )}
                {onAddTodo && !todoLinkedKeys?.has(`issue:${issue.repo}:${issue.number}`) && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onAddTodo(issue);
                    }}
                    className="text-xs text-gray-400 hover:text-blue-600 transition-colors"
                    title="Add to To-Do"
                  >
                    📌
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
