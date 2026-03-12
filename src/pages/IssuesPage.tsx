import React, { useState, useMemo, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import type { GitHubIssue, TodoLinkedItem } from "../types/github";
import { IssueList } from "../components/IssueList";
import { RepoFilter } from "../components/RepoFilter";
import { useTodos } from "../hooks/useTodos";

interface IssuesPageProps {
  issues: GitHubIssue[];
  loading: boolean;
  error: string | null;
}

export function IssuesPage({ issues, loading, error }: IssuesPageProps) {
  const [searchParams, setSearchParams] = useSearchParams();
  const [allRepos, setAllRepos] = useState<string[]>([]);
  const [selectedRepos, setSelectedRepos] = useState<string[]>([]);
  const { todos, addTodo } = useTodos();

  const todoLinkedKeys = useMemo(() => {
    const keys = new Set<string>();
    for (const t of todos) {
      if (t.linked) keys.add(`${t.linked.type}:${t.linked.repo}:${t.linked.number}`);
    }
    return keys;
  }, [todos]);

  useEffect(() => {
    window.electronAPI.getRepos().then((res) => {
      if (res.success && res.data) {
        setAllRepos(res.data);
        const repoParam = searchParams.get("repo");
        if (repoParam && res.data.includes(repoParam)) {
          setSelectedRepos([repoParam]);
        } else {
          setSelectedRepos(res.data);
        }
      }
    });
  }, [searchParams]);
  const [involvementFilter, setInvolvementFilter] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState<"updated" | "created">("updated");
  const [sortOrder, setSortOrder] = useState<"newest" | "oldest">("newest");

  const filteredIssues = useMemo(() => {
    const filtered = issues.filter((issue) => {
      if (!selectedRepos.includes(issue.repo)) return false;
      if (
        involvementFilter !== "all" &&
        !issue.involvement.includes(involvementFilter)
      )
        return false;
      if (search) {
        const q = search.toLowerCase();
        const matchesNumber = issue.number.toString() === q || `#${issue.number}` === q;
        const matchesTitle = issue.title.toLowerCase().includes(q);
        const matchesLabel = issue.labels.some((l) => l.toLowerCase().includes(q));
        if (!matchesNumber && !matchesTitle && !matchesLabel) return false;
      }
      return true;
    });

    const dateKey = sortBy === "updated" ? "updatedAt" : "createdAt";
    const dir = sortOrder === "newest" ? -1 : 1;
    return filtered.sort(
      (a, b) => dir * (new Date(a[dateKey]).getTime() - new Date(b[dateKey]).getTime())
    );
  }, [issues, selectedRepos, involvementFilter, search, sortBy, sortOrder]);

  return (
    <div className="p-6 max-w-5xl">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-xl font-bold text-gray-900">Issues</h2>
        <span className="text-sm text-gray-500">
          {filteredIssues.length} issue{filteredIssues.length !== 1 ? "s" : ""}
        </span>
      </div>

      {error && (
        <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Filters */}
      <div className="space-y-3 mb-4">
        <input
          type="text"
          placeholder="Search issues..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
        />
        <div className="flex items-center gap-4">
          <RepoFilter
            repos={allRepos}
            selected={selectedRepos}
            onChange={setSelectedRepos}
          />
        </div>
        <div className="flex gap-2">
          {["all", "author", "assignee", "mentioned"].map((filter) => (
            <button
              key={filter}
              onClick={() => setInvolvementFilter(filter)}
              className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors ${
                involvementFilter === filter
                  ? "bg-gray-800 text-white border-gray-800"
                  : "bg-white text-gray-600 border-gray-300 hover:border-gray-400"
              }`}
            >
              {filter === "all" ? "All roles" : filter}
            </button>
          ))}
          <span className="mx-2 border-l border-gray-300" />
          <span className="text-xs text-gray-500 self-center">Sort:</span>
          {(["updated", "created"] as const).map((s) => (
            <button
              key={s}
              onClick={() => setSortBy(s)}
              className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors ${
                sortBy === s
                  ? "bg-gray-800 text-white border-gray-800"
                  : "bg-white text-gray-600 border-gray-300 hover:border-gray-400"
              }`}
            >
              {s}
            </button>
          ))}
          {(["newest", "oldest"] as const).map((o) => (
            <button
              key={o}
              onClick={() => setSortOrder(o)}
              className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors ${
                sortOrder === o
                  ? "bg-gray-800 text-white border-gray-800"
                  : "bg-white text-gray-600 border-gray-300 hover:border-gray-400"
              }`}
            >
              {o}
            </button>
          ))}
        </div>
      </div>

      {/* List */}
      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
        {loading && issues.length === 0 ? (
          <div className="p-12 text-center">
            <div className="animate-spin inline-block w-6 h-6 border-2 border-gray-300 border-t-blue-600 rounded-full mb-2" />
            <p className="text-sm text-gray-500">Loading issues...</p>
          </div>
        ) : (
          <IssueList
            issues={filteredIssues}
            todoLinkedKeys={todoLinkedKeys}
            onAddTodo={(issue) => {
              const linked: TodoLinkedItem = {
                url: issue.url,
                repo: issue.repo,
                number: issue.number,
                type: "issue",
              };
              addTodo(issue.title, `${issue.repo}#${issue.number}`, "medium", linked);
            }}
          />
        )}
      </div>
    </div>
  );
}
