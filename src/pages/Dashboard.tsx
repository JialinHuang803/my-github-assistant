import React, { useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import type { GitHubIssue, GitHubPullRequest, DashboardList, TodoLinkedItem } from "../types/github";
import { StatusBadge } from "../components/StatusBadge";
import { useDashboardLists } from "../hooks/useDashboardLists";
import { useTodos } from "../hooks/useTodos";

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
  const dashLists = useDashboardLists();
  const [activeTab, setActiveTab] = useState<string | null>(null);
  const { todos, addTodo } = useTodos();

  const todoLinkedKeys = useMemo(() => {
    const keys = new Set<string>();
    for (const t of todos) {
      if (t.linked) keys.add(`${t.linked.type}:${t.linked.repo}:${t.linked.number}`);
    }
    return keys;
  }, [todos]);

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

  // Select first tab if none selected yet
  const effectiveTab = activeTab && dashLists.lists.some((l) => l.id === activeTab)
    ? activeTab
    : dashLists.lists[0]?.id ?? null;

  const activeList = dashLists.lists.find((l) => l.id === effectiveTab) ?? null;

  const tabItems = useMemo(() => {
    if (!activeList) return [];
    const matchRole = (involvement: string[]) =>
      activeList.role === "any" || involvement.includes(activeList.role);

    const result: (GitHubIssue | GitHubPullRequest)[] = [];

    if (activeList.type !== "pulls") {
      result.push(
        ...issues.filter(
          (i) => i.repo === activeList.repo && matchRole(i.involvement)
        )
      );
    }
    if (activeList.type !== "issues") {
      result.push(
        ...pullRequests.filter(
          (p) =>
            p.repo === activeList.repo &&
            matchRole(p.involvement) &&
            !(activeList.hideApproved && (p as GitHubPullRequest).myReviewState === "APPROVED")
        )
      );
    }

    return result.sort(
      (a, b) =>
        new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    );
  }, [activeList, issues, pullRequests]);

  const getListCount = (list: DashboardList) => {
    const matchRole = (involvement: string[]) =>
      list.role === "any" || involvement.includes(list.role);
    let count = 0;
    if (list.type !== "pulls") {
      count += issues.filter((i) => i.repo === list.repo && matchRole(i.involvement)).length;
    }
    if (list.type !== "issues") {
      count += pullRequests.filter(
        (p) =>
          p.repo === list.repo &&
          matchRole(p.involvement) &&
          !(list.hideApproved && (p as GitHubPullRequest).myReviewState === "APPROVED")
      ).length;
    }
    return count;
  };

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

      {/* Dashboard Lists (tabs) */}
      {dashLists.lists.length > 0 && (
        <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
          {/* Tabs */}
          <div className="flex border-b border-gray-200 overflow-x-auto">
            {dashLists.lists.map((list) => (
              <button
                key={list.id}
                onClick={() => setActiveTab(list.id)}
                className={`px-4 py-2.5 text-sm font-medium whitespace-nowrap border-b-2 transition-colors ${
                  effectiveTab === list.id
                    ? "border-blue-600 text-blue-600"
                    : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
                }`}
              >
                {list.label}
                <span className="ml-1.5 text-xs text-gray-400">
                  ({getListCount(list)})
                </span>
              </button>
            ))}
          </div>

          {/* Tab content */}
          {activeList && (
            <div>
              <div className="px-4 py-2 bg-gray-50 border-b border-gray-100 flex items-center gap-2">
                <span className="text-xs text-gray-400 font-mono">{activeList.repo}</span>
                <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-blue-100 text-blue-700">
                  {activeList.role}
                </span>
                <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-gray-100 text-gray-600">
                  {activeList.type === "both" ? "issues & PRs" : activeList.type === "issues" ? "issues" : "PRs"}
                </span>
              </div>
              {tabItems.length === 0 ? (
                <div className="px-4 py-8 text-center text-sm text-gray-400">
                  No items match this filter
                </div>
              ) : (
                <div className="divide-y divide-gray-100">
                  {tabItems.map((item) => {
                    const isPR = "draft" in item;
                    return (
                      <div
                        key={item.id}
                        onClick={() => window.electronAPI.openExternal(item.url)}
                        className="flex items-center justify-between px-4 py-2.5 hover:bg-gray-50 cursor-pointer transition-colors"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <StatusBadge
                            state={item.state}
                            {...(isPR ? { draft: (item as GitHubPullRequest).draft, merged: (item as GitHubPullRequest).merged } : {})}
                          />
                          <span className="text-xs">{isPR ? "🔀" : "📋"}</span>
                          <span className="text-xs text-gray-400 font-mono flex-shrink-0">
                            #{item.number}
                          </span>
                          <span className="text-sm text-gray-900 truncate">
                            {item.title}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 flex-shrink-0 ml-2">
                          <span className="text-xs text-gray-400">
                            {new Date(item.updatedAt).toLocaleDateString()}
                          </span>
                          {!todoLinkedKeys.has(`${isPR ? "pr" : "issue"}:${item.repo}:${item.number}`) && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                const linked: TodoLinkedItem = {
                                  url: item.url,
                                  repo: item.repo,
                                  number: item.number,
                                  type: isPR ? "pr" : "issue",
                                };
                                addTodo(item.title, `${item.repo}#${item.number}`, "medium", linked);
                              }}
                              className="text-xs text-gray-400 hover:text-blue-600 transition-colors"
                              title="Add to To-Do"
                            >
                              📌
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {dashLists.lists.length === 0 && (
        <div className="bg-white rounded-lg border border-gray-200 p-6 text-center">
          <p className="text-sm text-gray-500">
            📌 No dashboard lists configured.{" "}
            <span
              onClick={() => navigate("/settings")}
              className="text-blue-600 hover:underline cursor-pointer"
            >
              Configure in Settings
            </span>
          </p>
        </div>
      )}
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
