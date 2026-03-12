import React from "react";
import type { GitHubPullRequest } from "../types/github";
import { StatusBadge, InvolvementBadge } from "./StatusBadge";

interface PullRequestListProps {
  pullRequests: GitHubPullRequest[];
  onAddTodo?: (pr: GitHubPullRequest) => void;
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

export function PullRequestList({ pullRequests, onAddTodo, todoLinkedKeys }: PullRequestListProps) {
  if (pullRequests.length === 0) {
    return (
      <div className="text-center py-12 text-gray-500">
        <p className="text-lg">No pull requests found</p>
        <p className="text-sm mt-1">
          PRs you're involved with will appear here
        </p>
      </div>
    );
  }

  return (
    <div className="divide-y divide-gray-200">
      {pullRequests.map((pr) => (
        <div
          key={pr.id}
          onClick={() => window.electronAPI.openExternal(pr.url)}
          className="block px-4 py-3 hover:bg-gray-50 transition-colors cursor-pointer"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1">
                <StatusBadge
                  state={pr.state}
                  draft={pr.draft}
                  merged={pr.merged}
                />
                <span className="text-xs text-gray-500 font-mono">
                  {pr.repo}#{pr.number}
                </span>
                <span className="text-xs text-gray-400">
                  {pr.head} → {pr.base}
                </span>
              </div>
              <h3 className="text-sm font-medium text-gray-900 truncate">
                {pr.title}
              </h3>
              <div className="flex items-center gap-3 mt-1.5">
                <InvolvementBadge involvement={pr.involvement} />
                {pr.reviewers.length > 0 && (
                  <span className="text-xs text-gray-500">
                    👀 {pr.reviewers.join(", ")}
                  </span>
                )}
                {pr.labels.length > 0 && (
                  <div className="flex gap-1 flex-wrap">
                    {pr.labels.slice(0, 3).map((label) => (
                      <span
                        key={label}
                        className="px-1.5 py-0.5 text-xs rounded bg-gray-100 text-gray-600"
                      >
                        {label}
                      </span>
                    ))}
                    {pr.labels.length > 3 && (
                      <span className="text-xs text-gray-400">
                        +{pr.labels.length - 3}
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>
            <div className="text-right flex-shrink-0">
              <span className="text-xs text-gray-400">
                {timeAgo(pr.updatedAt)}
              </span>
              {onAddTodo && !todoLinkedKeys?.has(`pr:${pr.repo}:${pr.number}`) && (
                <div className="mt-1 flex justify-end">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onAddTodo(pr);
                    }}
                    className="text-xs text-gray-400 hover:text-blue-600 transition-colors"
                    title="Add to To-Do"
                  >
                    📌
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
