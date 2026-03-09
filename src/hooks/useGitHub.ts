import { useState, useEffect, useCallback, useRef } from "react";
import type { GitHubIssue, GitHubPullRequest } from "../types/github";

const AUTO_REFRESH_INTERVAL = 5 * 60 * 1000; // 5 minutes

export function useGitHub() {
  const [issues, setIssues] = useState<GitHubIssue[]>([]);
  const [pullRequests, setPullRequests] = useState<GitHubPullRequest[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastRefresh, setLastRefresh] = useState<Date | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [issuesRes, prsRes] = await Promise.all([
        window.electronAPI.fetchIssues(),
        window.electronAPI.fetchPullRequests(),
      ]);

      if (issuesRes.success && issuesRes.data) {
        setIssues(issuesRes.data);
      } else if (!issuesRes.success) {
        setError(issuesRes.error || "Failed to fetch issues");
      }

      if (prsRes.success && prsRes.data) {
        setPullRequests(prsRes.data);
      } else if (!prsRes.success) {
        setError((prev) =>
          prev
            ? `${prev}; ${prsRes.error}`
            : prsRes.error || "Failed to fetch PRs"
        );
      }

      setLastRefresh(new Date());
    } catch (err: any) {
      setError(err.message || "Unknown error");
    } finally {
      setLoading(false);
    }
  }, []);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await window.electronAPI.refresh();
      if (result.success) {
        if (result.issues) setIssues(result.issues);
        if (result.prs) setPullRequests(result.prs);
        setLastRefresh(new Date());
      } else {
        setError(result.error || "Refresh failed");
      }
    } catch (err: any) {
      setError(err.message || "Unknown error");
    } finally {
      setLoading(false);
    }
  }, []);

  // Auto-refresh
  useEffect(() => {
    intervalRef.current = setInterval(fetchAll, AUTO_REFRESH_INTERVAL);
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [fetchAll]);

  return { issues, pullRequests, loading, error, lastRefresh, fetchAll, refresh };
}
