import { ipcMain, shell } from "electron";
import { Octokit } from "@octokit/rest";
import { triggerSyncPush, initSyncRepo, pullRemoteData, applyRemoteData, pushAllData, setSyncSkip, performStartupSync } from "./cloud-sync";
import { getToken, getUsername, getRepos, setRepos, getTodos, setTodos, getDashboardLists, setDashboardLists, getQuickLinks, setQuickLinks, getSyncEnabled, setSyncEnabled, getSyncRepoName, getLastSyncTimestamp, setSyncRepoName, setSyncFileShas, setLastSyncTimestamp } from "./store";
import { getReposConfigPath } from "./repos-config";
import { randomUUID } from "crypto";
import { triggerNotificationPoll } from "./notifications";

function parseRepo(fullName: string): { owner: string; repo: string } {
  const [owner, repo] = fullName.split("/");
  return { owner, repo };
}

async function getOctokit(): Promise<Octokit> {
  const token = await getToken();
  if (!token) throw new Error("Not authenticated");
  return new Octokit({ auth: token });
}

interface FetchOptions {
  state?: "open" | "closed" | "all";
}

async function fetchMyIssues(opts: FetchOptions = {}) {
  const octokit = await getOctokit();
  const username = await getUsername();
  if (!username) throw new Error("Username not available");

  const repos = await getRepos();
  const allIssues: any[] = [];

  for (const fullName of repos) {
    const { owner, repo } = parseRepo(fullName);
    try {
      // Fetch issues where user is involved (assigned, mentioned, created)
      const { data: issues } = await octokit.issues.listForRepo({
        owner,
        repo,
        state: opts.state || "open",
        per_page: 100,
      });

      // Filter to only actual issues (not PRs) involving the user
      const userIssues = issues
        .filter((issue) => !issue.pull_request)
        .filter(
          (issue) =>
            issue.user?.login === username ||
            issue.assignees?.some((a) => a.login === username) ||
            issue.body?.includes(`@${username}`)
        )
        .map((issue) => ({
          id: issue.id,
          number: issue.number,
          title: issue.title,
          state: issue.state,
          repo: `${owner}/${repo}`,
          url: issue.html_url,
          user: issue.user?.login,
          assignees: issue.assignees?.map((a) => a.login) || [],
          labels: issue.labels.map((l: any) =>
            typeof l === "string" ? l : l.name
          ),
          createdAt: issue.created_at,
          updatedAt: issue.updated_at,
          comments: issue.comments,
          involvement: getInvolvement(issue, username),
        }));

      allIssues.push(...userIssues);
    } catch (error: any) {
      console.error(`Error fetching issues from ${owner}/${repo}:`, error.message);
    }
  }

  return allIssues.sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );
}

async function fetchMyPullRequests(opts: FetchOptions = {}) {
  const octokit = await getOctokit();
  const username = await getUsername();
  if (!username) throw new Error("Username not available");

  const repos = await getRepos();
  const allPRs: any[] = [];

  for (const fullName of repos) {
    const { owner, repo } = parseRepo(fullName);
    try {
      const { data: pulls } = await octokit.pulls.list({
        owner,
        repo,
        state: opts.state || "open",
        per_page: 100,
      });

      const userPRs = pulls
        .filter(
          (pr) =>
            pr.user?.login === username ||
            pr.assignees?.some((a) => a.login === username) ||
            pr.requested_reviewers?.some((r: any) => r.login === username)
        )
        .map((pr) => ({
          id: pr.id,
          number: pr.number,
          title: pr.title,
          state: pr.state,
          draft: pr.draft,
          merged: pr.merged_at !== null,
          repo: `${owner}/${repo}`,
          url: pr.html_url,
          user: pr.user?.login,
          assignees: pr.assignees?.map((a) => a.login) || [],
          reviewers:
            pr.requested_reviewers
              ?.filter((r: any) => r.login)
              .map((r: any) => r.login) || [],
          labels: pr.labels.map((l: any) =>
            typeof l === "string" ? l : l.name
          ),
          createdAt: pr.created_at,
          updatedAt: pr.updated_at,
          head: pr.head.ref,
          base: pr.base.ref,
          involvement: getPRInvolvement(pr, username),
          myReviewState: null as string | null,
        }));

      // Fetch review state for each PR to support "hide approved" filtering
      await Promise.all(
        userPRs.map(async (pr) => {
          try {
            const { data: reviews } = await octokit.pulls.listReviews({
              owner,
              repo,
              pull_number: pr.number,
              per_page: 100,
            });
            // Find the latest review by the current user
            const myReviews = reviews
              .filter((r: any) => r.user?.login === username && r.state !== "COMMENTED")
              .reverse();
            if (myReviews.length > 0) {
              pr.myReviewState = myReviews[0].state;
            }
          } catch {
            // Ignore review fetch errors
          }
        })
      );

      allPRs.push(...userPRs);
    } catch (error: any) {
      console.error(`Error fetching PRs from ${owner}/${repo}:`, error.message);
    }
  }

  return allPRs.sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );
}

function getInvolvement(issue: any, username: string): string[] {
  const roles: string[] = [];
  if (issue.user?.login === username) roles.push("author");
  if (issue.assignees?.some((a: any) => a.login === username))
    roles.push("assignee");
  if (issue.body?.includes(`@${username}`)) roles.push("mentioned");
  return roles;
}

function getPRInvolvement(pr: any, username: string): string[] {
  const roles: string[] = [];
  if (pr.user?.login === username) roles.push("author");
  if (pr.assignees?.some((a: any) => a.login === username))
    roles.push("assignee");
  if (pr.requested_reviewers?.some((r: any) => r.login === username))
    roles.push("reviewer");
  return roles;
}

// Cache for reducing API calls
let issuesCache: { data: any[]; timestamp: number } | null = null;
let prsCache: { data: any[]; timestamp: number } | null = null;
const CACHE_TTL = 2 * 60 * 1000; // 2 minutes

export function registerDataIpc() {
  ipcMain.handle("github:issues", async () => {
    try {
      if (issuesCache && Date.now() - issuesCache.timestamp < CACHE_TTL) {
        return { success: true, data: issuesCache.data };
      }
      const issues = await fetchMyIssues();
      issuesCache = { data: issues, timestamp: Date.now() };
      return { success: true, data: issues };
    } catch (error: any) {
      return { success: false, error: error.message, data: [] };
    }
  });

  ipcMain.handle("github:pulls", async () => {
    try {
      if (prsCache && Date.now() - prsCache.timestamp < CACHE_TTL) {
        return { success: true, data: prsCache.data };
      }
      const prs = await fetchMyPullRequests();
      prsCache = { data: prs, timestamp: Date.now() };
      return { success: true, data: prs };
    } catch (error: any) {
      return { success: false, error: error.message, data: [] };
    }
  });

  ipcMain.handle("github:refresh", async () => {
    try {
      issuesCache = null;
      prsCache = null;
      const [issues, prs] = await Promise.all([
        fetchMyIssues(),
        fetchMyPullRequests(),
      ]);
      issuesCache = { data: issues, timestamp: Date.now() };
      prsCache = { data: prs, timestamp: Date.now() };

      // Also trigger notification + CI poll on manual refresh
      triggerNotificationPoll().catch((err) =>
        console.error("Notification poll on refresh failed:", err.message)
      );

      return { success: true, issues, prs };
    } catch (error: any) {
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle("settings:get-repos", async () => {
    return { success: true, data: await getRepos() };
  });

  ipcMain.handle("settings:set-repos", async (_event: any, repos: string[]) => {
    try {
      await setRepos(repos);
      // Invalidate caches when repos change
      issuesCache = null;
      prsCache = null;
      triggerSyncPush("repos");
      return { success: true };
    } catch (error: any) {
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle("settings:validate-repo", async (_event: any, repoFullName: string) => {
    try {
      const octokit = await getOctokit();
      const { owner, repo } = parseRepo(repoFullName);
      await octokit.repos.get({ owner, repo });
      return { success: true };
    } catch (error: any) {
      if (error.status === 404) {
        return { success: false, error: "Repository not found" };
      }
      if (error.status === 401 || error.status === 403) {
        return { success: false, error: "No access to this repository" };
      }
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle("settings:get-repos-path", async () => {
    return { success: true, data: getReposConfigPath() };
  });

  ipcMain.handle("settings:open-repos-config", async () => {
    try {
      const configPath = getReposConfigPath();
      await shell.openPath(configPath);
      return { success: true };
    } catch (error: any) {
      return { success: false, error: error.message };
    }
  });

  // --- Todos ---

  ipcMain.handle("todos:list", async () => {
    try {
      const todos = await getTodos();
      return { success: true, data: todos };
    } catch (error: any) {
      return { success: false, error: error.message, data: [] };
    }
  });

  ipcMain.handle("todos:add", async (_event: any, title: string, description: string, priority: string, linked?: any) => {
    try {
      const todos = await getTodos();
      const newTodo: any = {
        id: randomUUID(),
        title,
        description: description || "",
        priority: priority || "medium",
        done: false,
        createdAt: new Date().toISOString(),
      };
      if (linked) {
        newTodo.linked = linked;
      }
      todos.push(newTodo);
      await setTodos(todos);
      triggerSyncPush("todos");
      return { success: true, data: newTodo };
    } catch (error: any) {
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle("todos:toggle", async (_event: any, id: string) => {
    try {
      const todos = await getTodos();
      const todo = todos.find((t: any) => t.id === id);
      if (!todo) return { success: false, error: "Todo not found" };
      todo.done = !todo.done;
      await setTodos(todos);
      triggerSyncPush("todos");
      return { success: true };
    } catch (error: any) {
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle("todos:update", async (_event: any, id: string, updates: Record<string, any>) => {
    try {
      const todos = await getTodos();
      const todo = todos.find((t: any) => t.id === id);
      if (!todo) return { success: false, error: "Todo not found" };
      if (updates.title !== undefined) todo.title = updates.title;
      if (updates.description !== undefined) todo.description = updates.description;
      if (updates.priority !== undefined) todo.priority = updates.priority;
      await setTodos(todos);
      triggerSyncPush("todos");
      return { success: true };
    } catch (error: any) {
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle("todos:delete", async (_event: any, id: string) => {
    try {
      let todos = await getTodos();
      todos = todos.filter((t: any) => t.id !== id);
      await setTodos(todos);
      triggerSyncPush("todos");
      return { success: true };
    } catch (error: any) {
      return { success: false, error: error.message };
    }
  });

  // --- Dashboard Lists ---

  ipcMain.handle("dashboard-lists:get", async () => {
    try {
      const lists = await getDashboardLists();
      return { success: true, data: lists };
    } catch (error: any) {
      return { success: false, error: error.message, data: [] };
    }
  });

  ipcMain.handle("dashboard-lists:add", async (_event: any, list: { label: string; repo: string; role: string; type: string; hideApproved?: boolean }) => {
    try {
      const lists = await getDashboardLists();
      const newList = { id: randomUUID(), ...list };
      lists.push(newList);
      await setDashboardLists(lists);
      triggerSyncPush("dashboardLists");
      return { success: true, data: newList };
    } catch (error: any) {
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle("dashboard-lists:update", async (_event: any, id: string, updates: Record<string, any>) => {
    try {
      const lists = await getDashboardLists();
      const list = lists.find((l: any) => l.id === id);
      if (!list) return { success: false, error: "List not found" };
      Object.assign(list, updates);
      await setDashboardLists(lists);
      triggerSyncPush("dashboardLists");
      return { success: true };
    } catch (error: any) {
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle("dashboard-lists:remove", async (_event: any, id: string) => {
    try {
      let lists = await getDashboardLists();
      lists = lists.filter((l: any) => l.id !== id);
      await setDashboardLists(lists);
      triggerSyncPush("dashboardLists");
      return { success: true };
    } catch (error: any) {
      return { success: false, error: error.message };
    }
  });

  // --- Quick Links ---

  ipcMain.handle("quicklinks:list", async () => {
    try {
      const links = await getQuickLinks();
      return { success: true, data: links };
    } catch (error: any) {
      return { success: false, error: error.message, data: [] };
    }
  });

  ipcMain.handle("quicklinks:add", async (_event: any, link: { label: string; url: string; category?: string; subcategory?: string }) => {
    try {
      const links = await getQuickLinks();
      const newLink = {
        id: randomUUID(),
        ...link,
        createdAt: new Date().toISOString(),
      };
      links.push(newLink);
      await setQuickLinks(links);
      triggerSyncPush("quickLinks");
      return { success: true, data: newLink };
    } catch (error: any) {
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle("quicklinks:update", async (_event: any, id: string, updates: Record<string, any>) => {
    try {
      const links = await getQuickLinks();
      const link = links.find((l: any) => l.id === id);
      if (!link) return { success: false, error: "Link not found" };
      if (updates.label !== undefined) link.label = updates.label;
      if (updates.url !== undefined) link.url = updates.url;
      if (updates.category !== undefined) link.category = updates.category;
      if (updates.subcategory !== undefined) link.subcategory = updates.subcategory;
      await setQuickLinks(links);
      triggerSyncPush("quickLinks");
      return { success: true };
    } catch (error: any) {
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle("quicklinks:delete", async (_event: any, id: string) => {
    try {
      let links = await getQuickLinks();
      links = links.filter((l: any) => l.id !== id);
      await setQuickLinks(links);
      triggerSyncPush("quickLinks");
      return { success: true };
    } catch (error: any) {
      return { success: false, error: error.message };
    }
  });
}

export function registerSyncIpc() {
  ipcMain.handle("sync:get-status", async () => {
    try {
      const enabled = await getSyncEnabled();
      const repoName = await getSyncRepoName();
      const lastSync = await getLastSyncTimestamp();
      return { success: true, data: { enabled, repoName, lastSync, syncing: false } };
    } catch (error: any) {
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle("sync:enable", async () => {
    try {
      const repoName = await initSyncRepo();
      await setSyncEnabled(true);
      // Check if remote repo already has data (second device scenario)
      try {
        const remote = await pullRemoteData();
        const hasRemoteData = remote.todos !== null || remote.dashboardLists !== null || remote.repos !== null;
        if (hasRemoteData) {
          // Second device: pull remote data first
          setSyncSkip(true);
          try {
            await applyRemoteData(remote);
          } finally {
            setSyncSkip(false);
          }
        } else {
          // First device: push local data
          await pushAllData();
        }
      } catch {
        // If pull fails, just push local data
        await pushAllData();
      }
      return { success: true, repoName };
    } catch (error: any) {
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle("sync:disable", async () => {
    try {
      await setSyncEnabled(false);
      await setSyncRepoName(null);
      await setSyncFileShas({});
      await setLastSyncTimestamp(null);
      return { success: true };
    } catch (error: any) {
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle("sync:pull-now", async () => {
    try {
      const remote = await pullRemoteData();
      setSyncSkip(true);
      try {
        await applyRemoteData(remote);
      } finally {
        setSyncSkip(false);
      }
      await setLastSyncTimestamp(new Date().toISOString());
      return { success: true };
    } catch (error: any) {
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle("sync:push-now", async () => {
    try {
      await pushAllData();
      return { success: true };
    } catch (error: any) {
      return { success: false, error: error.message };
    }
  });
}
