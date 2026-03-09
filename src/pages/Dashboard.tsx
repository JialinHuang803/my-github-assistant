import React, { useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import type { GitHubIssue, GitHubPullRequest } from "../types/github";
import { StatusBadge } from "../components/StatusBadge";

interface DashboardProps {
  issues: GitHubIssue[];
  pullRequests: GitHubPullRequest[];
  loading: boolean;
  error: string | null;
}

export function Dashboard({
  issues,
  pullRequests,
  loading,
  error,
}: DashboardProps) {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");

  const searchResults = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return null;

    const matchItem = (item: { number: number; title: string }) => {
      const matchesNumber = item.number.toString() === q || `#${item.number}` === q;
      const matchesTitle = item.title.toLowerCase().includes(q);
      return matchesNumber || matchesTitle;
    };

    return {
      issues: issues.filter(matchItem),
      prs: pullRequests.filter(matchItem),
    };
  }, [search, issues, pullRequests]);

  const openIssues = issues.filter((i) => i.state === "open");
  const openPRs = pullRequests.filter((p) => p.state === "open");
  const draftPRs = pullRequests.filter((p) => p.draft);
  const reviewRequested = pullRequests.filter((p) =>
    p.involvement.includes("reviewer")
  );

  // Group by repo
  const issuesByRepo = new Map<string, number>();
  const prsByRepo = new Map<string, number>();
  openIssues.forEach((i) =>
    issuesByRepo.set(i.repo, (issuesByRepo.get(i.repo) || 0) + 1)
  );
  openPRs.forEach((p) =>
    prsByRepo.set(p.repo, (prsByRepo.get(p.repo) || 0) + 1)
  );

  // Recent activity (last 10 items across both)
  const recentActivity = [...issues, ...pullRequests]
    .sort(
      (a, b) =>
        new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    )
    .slice(0, 10);

  if (loading && issues.length === 0 && pullRequests.length === 0) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center">
          <div className="animate-spin inline-block w-8 h-8 border-2 border-gray-300 border-t-blue-600 rounded-full mb-3" />
          <p className="text-gray-500">Loading your GitHub data...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-5xl">
      <h2 className="text-xl font-bold text-gray-900 mb-4">Dashboard</h2>

      {/* Quick Search */}
      <div className="mb-6">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Quick search issues & PRs by title or #number..."
          className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
        />
      </div>

      {error && (
        <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          {error}
        </div>
      )}

      {searchResults ? (
        /* Search results */
        <div className="space-y-6">
          {/* Matched Issues */}
          <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
            <div className="px-4 py-2 bg-gray-50 border-b border-gray-200 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-gray-700">
                📋 Issues
              </h3>
              <span className="text-xs text-gray-500">
                {searchResults.issues.length} result{searchResults.issues.length !== 1 ? "s" : ""}
              </span>
            </div>
            {searchResults.issues.length === 0 ? (
              <div className="px-4 py-6 text-center text-sm text-gray-400">
                No matching issues
              </div>
            ) : (
              <div className="divide-y divide-gray-100">
                {searchResults.issues.map((issue) => (
                  <div
                    key={issue.id}
                    onClick={() => window.electronAPI.openExternal(issue.url)}
                    className="flex items-center justify-between px-4 py-2.5 hover:bg-gray-50 cursor-pointer transition-colors"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <StatusBadge state={issue.state} />
                      <span className="text-xs text-gray-400 font-mono flex-shrink-0">
                        {issue.repo}#{issue.number}
                      </span>
                      <span className="text-sm text-gray-900 truncate">
                        {issue.title}
                      </span>
                    </div>
                    <span className="text-xs text-gray-400 flex-shrink-0 ml-2">
                      {new Date(issue.updatedAt).toLocaleDateString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Matched PRs */}
          <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
            <div className="px-4 py-2 bg-gray-50 border-b border-gray-200 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-gray-700">
                🔀 Pull Requests
              </h3>
              <span className="text-xs text-gray-500">
                {searchResults.prs.length} result{searchResults.prs.length !== 1 ? "s" : ""}
              </span>
            </div>
            {searchResults.prs.length === 0 ? (
              <div className="px-4 py-6 text-center text-sm text-gray-400">
                No matching pull requests
              </div>
            ) : (
              <div className="divide-y divide-gray-100">
                {searchResults.prs.map((pr) => (
                  <div
                    key={pr.id}
                    onClick={() => window.electronAPI.openExternal(pr.url)}
                    className="flex items-center justify-between px-4 py-2.5 hover:bg-gray-50 cursor-pointer transition-colors"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <StatusBadge state={pr.state} draft={pr.draft} merged={pr.merged} />
                      <span className="text-xs text-gray-400 font-mono flex-shrink-0">
                        {pr.repo}#{pr.number}
                      </span>
                      <span className="text-sm text-gray-900 truncate">
                        {pr.title}
                      </span>
                    </div>
                    <span className="text-xs text-gray-400 flex-shrink-0 ml-2">
                      {new Date(pr.updatedAt).toLocaleDateString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
      /* Normal dashboard */
      <>

      {/* Summary cards */}
      <div className="grid grid-cols-4 gap-4 mb-8">
        <SummaryCard
          label="Open Issues"
          value={openIssues.length}
          icon="📋"
          color="text-green-600"
        />
        <SummaryCard
          label="Open PRs"
          value={openPRs.length}
          icon="🔀"
          color="text-blue-600"
        />
        <SummaryCard
          label="Review Requested"
          value={reviewRequested.length}
          icon="👀"
          color="text-purple-600"
        />
        <SummaryCard
          label="Draft PRs"
          value={draftPRs.length}
          icon="📝"
          color="text-gray-600"
        />
      </div>

      {/* Repo breakdown */}
      <div className="grid grid-cols-2 gap-6 mb-8">
        <div className="bg-white rounded-lg border border-gray-200 p-4">
          <h3 className="text-sm font-semibold text-gray-700 mb-3">
            Issues by Repository
          </h3>
          {issuesByRepo.size === 0 ? (
            <p className="text-sm text-gray-400">No open issues</p>
          ) : (
            <div className="space-y-2">
              {Array.from(issuesByRepo.entries()).map(([repo, count]) => (
                <div
                  key={repo}
                  onClick={() => navigate(`/issues?repo=${encodeURIComponent(repo)}`)}
                  className="flex items-center justify-between text-sm cursor-pointer hover:bg-gray-50 -mx-2 px-2 py-1 rounded transition-colors"
                >
                  <span className="text-blue-600 font-mono text-xs hover:underline">
                    {repo}
                  </span>
                  <span className="font-medium text-gray-900">{count}</span>
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="bg-white rounded-lg border border-gray-200 p-4">
          <h3 className="text-sm font-semibold text-gray-700 mb-3">
            PRs by Repository
          </h3>
          {prsByRepo.size === 0 ? (
            <p className="text-sm text-gray-400">No open PRs</p>
          ) : (
            <div className="space-y-2">
              {Array.from(prsByRepo.entries()).map(([repo, count]) => (
                <div
                  key={repo}
                  onClick={() => navigate(`/pulls?repo=${encodeURIComponent(repo)}`)}
                  className="flex items-center justify-between text-sm cursor-pointer hover:bg-gray-50 -mx-2 px-2 py-1 rounded transition-colors"
                >
                  <span className="text-blue-600 font-mono text-xs hover:underline">
                    {repo}
                  </span>
                  <span className="font-medium text-gray-900">{count}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recent activity */}
      <div className="bg-white rounded-lg border border-gray-200 p-4">
        <h3 className="text-sm font-semibold text-gray-700 mb-3">
          Recent Activity
        </h3>
        <div className="divide-y divide-gray-100">
          {recentActivity.map((item) => (
            <div
              key={item.id}
              onClick={() => window.electronAPI.openExternal(item.url)}
              className="flex items-center justify-between py-2 hover:bg-gray-50 transition-colors -mx-2 px-2 rounded cursor-pointer"
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-xs">
                  {"draft" in item ? "🔀" : "📋"}
                </span>
                <span className="text-xs text-gray-400 font-mono flex-shrink-0">
                  {item.repo}#{item.number}
                </span>
                <span className="text-sm text-gray-900 truncate">
                  {item.title}
                </span>
              </div>
              <span className="text-xs text-gray-400 flex-shrink-0 ml-2">
                {new Date(item.updatedAt).toLocaleDateString()}
              </span>
            </div>
          ))}
        </div>
      </div>
      </>
      )}
    </div>
  );
}

function SummaryCard({
  label,
  value,
  icon,
  color,
}: {
  label: string;
  value: number;
  icon: string;
  color: string;
}) {
  return (
    <div className="bg-white rounded-lg border border-gray-200 p-4">
      <div className="flex items-center gap-2 mb-1">
        <span>{icon}</span>
        <span className="text-xs text-gray-500">{label}</span>
      </div>
      <span className={`text-2xl font-bold ${color}`}>{value}</span>
    </div>
  );
}
