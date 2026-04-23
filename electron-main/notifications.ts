import { BrowserWindow, ipcMain } from "electron";
import { Octokit } from "@octokit/rest";
import {
  getToken,
  getUsername,
  getRepos,
  getLastNotificationCheck,
  setLastNotificationCheck,
  getDismissedNotifications,
  setDismissedNotifications,
  getLastCheckRunStates,
  setLastCheckRunStates,
  getNativeNotifPrefs,
  setNativeNotifPrefs,
} from "./store";
import { showBatchNotifications } from "./native-notify";

export type NotificationType = "assign" | "mention" | "review_requested" | "ci_update";

interface AppNotification {
  id: string;
  type: "assign" | "mention" | "review_requested" | "ci_update";
  title: string;
  repo: string;
  url: string;
  reason: string;
  time: string;
  read: boolean;
  ciConclusion?: string | null;
}

let notificationsCache: AppNotification[] = [];
let notifInterval: ReturnType<typeof setInterval> | null = null;
let ciInterval: ReturnType<typeof setInterval> | null = null;
let isFirstNotifPoll = true;
let isFirstCIPoll = true;

const POLL_MS = 3 * 60 * 1000; // 3 minutes for both

async function getOctokit(): Promise<Octokit | null> {
  const token = await getToken();
  if (!token) return null;
  return new Octokit({ auth: token });
}

// Fetch GitHub notifications (assigned, mentioned, review_requested)
async function fetchGitHubNotifications(): Promise<AppNotification[]> {
  const octokit = await getOctokit();
  if (!octokit) return [];

  const repos = await getRepos();
  const repoSet = new Set(repos.map((r) => r.toLowerCase()));
  const since = await getLastNotificationCheck();
  const dismissed = new Set(await getDismissedNotifications());

  try {
    const params: any = { participating: true, per_page: 50 };
    if (since) params.since = since;

    const { data: notifications } = await octokit.activity.listNotificationsForAuthenticatedUser(params);

    await setLastNotificationCheck(new Date().toISOString());

    const validReasons = new Set(["assign", "mention", "review_requested"]);

    return notifications
      .filter((n: any) => {
        const repoName = n.repository?.full_name?.toLowerCase();
        return repoName && repoSet.has(repoName) && validReasons.has(n.reason);
      })
      .map((n: any) => ({
        id: `gh-${n.id}`,
        type: n.reason as AppNotification["type"],
        title: n.subject?.title || "Unknown",
        repo: n.repository?.full_name || "",
        url: convertApiUrlToHtml(n.subject?.url || "", n.subject?.type),
        reason: formatReason(n.reason),
        time: n.updated_at,
        read: dismissed.has(`gh-${n.id}`),
        ciConclusion: null,
      }));
  } catch (error: any) {
    console.error("Error fetching notifications:", error.message);
    return [];
  }
}

// Fetch CI check run updates for user's open PRs
async function fetchCIUpdates(): Promise<AppNotification[]> {
  const octokit = await getOctokit();
  if (!octokit) return [];

  const username = await getUsername();
  const repos = await getRepos();
  const previousStates = await getLastCheckRunStates();
  const dismissed = new Set(await getDismissedNotifications());
  const newStates: Record<string, string> = {};
  const ciNotifications: AppNotification[] = [];

  for (const fullName of repos) {
    const [owner, repo] = fullName.split("/");
    try {
      const { data: pulls } = await octokit.pulls.list({
        owner,
        repo,
        state: "open",
        per_page: 30,
      });

      const myPRs = pulls.filter((pr) => pr.user?.login === username);

      for (const pr of myPRs) {
        try {
          const { data: checkRuns } = await octokit.checks.listForRef({
            owner,
            repo,
            ref: pr.head.sha,
            per_page: 100,
          });

          // Build a summary status from all check runs
          const summary = summarizeCheckRuns(checkRuns.check_runs);
          const stateKey = `${fullName}#${pr.number}`;
          newStates[stateKey] = summary.status;

          // If status changed from previous poll, create a notification
          const prev = previousStates[stateKey];
          if (prev && prev !== summary.status) {
            const notifId = `ci-${stateKey}-${Date.now()}`;
            ciNotifications.push({
              id: notifId,
              type: "ci_update",
              title: `CI ${summary.label}: ${pr.title}`,
              repo: fullName,
              url: pr.html_url,
              reason: `${summary.passed}/${summary.total} checks passed`,
              time: new Date().toISOString(),
              read: dismissed.has(notifId),
              ciConclusion: summary.status,
            });
          }
        } catch {
          // Skip individual PR check failures
        }
      }
    } catch (error: any) {
      console.error(`Error fetching CI for ${fullName}:`, error.message);
    }
  }

  await setLastCheckRunStates(newStates);
  return ciNotifications;
}

function summarizeCheckRuns(checkRuns: any[]): {
  status: string;
  label: string;
  passed: number;
  total: number;
} {
  if (checkRuns.length === 0) return { status: "none", label: "no checks", passed: 0, total: 0 };

  const completed = checkRuns.filter((c) => c.status === "completed");
  const passed = completed.filter((c) => c.conclusion === "success").length;
  const failed = completed.filter(
    (c) => c.conclusion === "failure" || c.conclusion === "timed_out"
  ).length;
  const pending = checkRuns.filter((c) => c.status !== "completed").length;
  const total = checkRuns.length;

  let status: string;
  let label: string;

  if (failed > 0) {
    status = "failure";
    label = `failed (${failed} failed)`;
  } else if (pending > 0) {
    status = "pending";
    label = `in progress (${pending} pending)`;
  } else if (passed === total) {
    status = "success";
    label = "passed";
  } else {
    status = "neutral";
    label = "completed";
  }

  return { status, label, passed, total };
}

function convertApiUrlToHtml(apiUrl: string, subjectType?: string): string {
  if (!apiUrl) return "";
  // Convert API URLs like https://api.github.com/repos/owner/repo/pulls/123
  // to HTML URLs like https://github.com/owner/repo/pull/123
  return apiUrl
    .replace("api.github.com/repos", "github.com")
    .replace("/pulls/", "/pull/")
    .replace("/issues/", "/issues/");
}

function formatReason(reason: string): string {
  switch (reason) {
    case "assign":
      return "You were assigned";
    case "mention":
      return "You were mentioned";
    case "review_requested":
      return "Review requested";
    default:
      return reason;
  }
}

function broadcastNotifications() {
  BrowserWindow.getAllWindows().forEach((w) =>
    w.webContents.send("notifications:update", notificationsCache)
  );
}

async function pollNotifications() {
  try {
    const ghNotifs = await fetchGitHubNotifications();

    // Merge new GitHub notifications with existing (avoid duplicates)
    const existingIds = new Set(notificationsCache.map((n) => n.id));
    const newGhNotifs = ghNotifs.filter((n) => !existingIds.has(n.id));

    if (newGhNotifs.length > 0) {
      notificationsCache = [...newGhNotifs, ...notificationsCache];
      broadcastNotifications();

      // Fire native notifications (skip first poll = baseline)
      if (!isFirstNotifPoll) {
        const unread = newGhNotifs.filter((n) => !n.read);
        if (unread.length > 0) {
          showBatchNotifications(
            unread.map((n) => ({
              title: `${n.reason} — ${n.repo}`,
              body: n.title,
              url: n.url,
              type: n.type as NotificationType,
            }))
          );
        }
      }
    }
    isFirstNotifPoll = false;
  } catch (error: any) {
    console.error("Notification poll error:", error.message);
  }
}

async function pollCI() {
  try {
    const ciNotifs = await fetchCIUpdates();

    if (ciNotifs.length > 0) {
      notificationsCache = [...ciNotifs, ...notificationsCache];
      broadcastNotifications();

      // Fire native notifications (skip first poll = baseline)
      if (!isFirstCIPoll) {
        const unread = ciNotifs.filter((n) => !n.read);
        if (unread.length > 0) {
          showBatchNotifications(
            unread.map((n) => ({
              title: n.title,
              body: `${n.repo} — ${n.reason}`,
              url: n.url,
              type: "ci_update" as NotificationType,
            }))
          );
        }
      }
    }
    isFirstCIPoll = false;
  } catch (error: any) {
    console.error("CI poll error:", error.message);
  }
}

// Keep only last 100 notifications to avoid unbounded growth
function trimCache() {
  if (notificationsCache.length > 100) {
    notificationsCache = notificationsCache.slice(0, 100);
  }
}

export function startNotificationPolling() {
  // Initial fetch (baseline — no native toasts)
  pollNotifications().then(trimCache);
  pollCI().then(trimCache);

  // Set up intervals
  notifInterval = setInterval(() => pollNotifications().then(trimCache), POLL_MS);
  ciInterval = setInterval(() => pollCI().then(trimCache), POLL_MS);
}

export function stopNotificationPolling() {
  if (notifInterval) clearInterval(notifInterval);
  if (ciInterval) clearInterval(ciInterval);
  notifInterval = null;
  ciInterval = null;
  isFirstNotifPoll = true;
  isFirstCIPoll = true;
}

// Exposed for manual refresh integration
export async function triggerNotificationPoll() {
  await pollNotifications();
  await pollCI();
  trimCache();
}

export function registerNotificationIpc() {
  ipcMain.handle("notifications:get", async () => {
    return { success: true, data: notificationsCache };
  });

  ipcMain.handle("notifications:dismiss", async (_event: any, id: string) => {
    notificationsCache = notificationsCache.map((n) =>
      n.id === id ? { ...n, read: true } : n
    );
    const dismissed = await getDismissedNotifications();
    if (!dismissed.includes(id)) {
      await setDismissedNotifications([...dismissed, id].slice(-200));
    }
    broadcastNotifications();
    return { success: true };
  });

  ipcMain.handle("notifications:dismiss-all", async () => {
    const ids = notificationsCache.filter((n) => !n.read).map((n) => n.id);
    notificationsCache = notificationsCache.map((n) => ({ ...n, read: true }));
    const dismissed = await getDismissedNotifications();
    const merged = [...new Set([...dismissed, ...ids])].slice(-200);
    await setDismissedNotifications(merged);
    broadcastNotifications();
    return { success: true };
  });

  ipcMain.handle("notifications:get-native-prefs", async () => {
    return { success: true, data: await getNativeNotifPrefs() };
  });

  ipcMain.handle("notifications:set-native-prefs", async (_event: any, prefs: { enabled: boolean; types: string[] }) => {
    await setNativeNotifPrefs(prefs);
    return { success: true };
  });
}
