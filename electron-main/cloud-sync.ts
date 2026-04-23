import { Octokit } from "@octokit/rest";
import {
  getDashboardLists,
  getQuickLinks,
  getRepos,
  getSyncEnabled,
  getSyncFileShas,
  getSyncRepoName,
  getTodos,
  getToken,
  getUsername,
  setDashboardLists,
  setLastSyncTimestamp,
  setQuickLinks,
  setRepos,
  setSyncFileShas,
  setSyncRepoName,
  setTodos,
} from "./store";

export const SYNC_REPO_NAME = ".github-assistant-sync";

export type SyncDataType = "todos" | "dashboardLists" | "repos" | "quickLinks";

const DATA_TYPE_FILE: Record<SyncDataType, string> = {
  todos: "todos.json",
  dashboardLists: "dashboard-lists.json",
  quickLinks: "quick-links.json",
  repos: "repos.json",
};

interface SyncPayload {
  todos: any[] | null;
  dashboardLists: any[] | null;
  quickLinks: any[] | null;
  repos: string[] | null;
}

const debounceTimers: Record<string, NodeJS.Timeout> = {};
const inFlight: Record<string, boolean> = {};
let _skipSync = false;

const SYNC_DEBOUNCE_MS = 5 * 60 * 1000; // 5 minutes — batch rapid edits into one push

async function getOctokit(): Promise<Octokit> {
  const token = await getToken();
  if (!token) throw new Error("Not authenticated");
  return new Octokit({ auth: token });
}

function parseFullRepoName(fullName: string): { owner: string; repo: string } {
  const [owner, repo] = fullName.split("/");
  if (!owner || !repo) {
    throw new Error(`Invalid sync repo name: ${fullName}`);
  }
  return { owner, repo };
}

function asOctokitError(err: unknown): { status?: number; message?: string } {
  if (typeof err === "object" && err !== null) {
    return err as { status?: number; message?: string };
  }
  return {};
}

async function fetchFile(
  octokit: Octokit,
  owner: string,
  repo: string,
  path: string
): Promise<{ content: any; sha: string } | null> {
  const { data } = await octokit.repos.getContent({ owner, repo, path });
  if (Array.isArray(data)) {
    throw new Error(`[cloud-sync] Expected file at ${path}, received directory`);
  }
  if (!("content" in data) || !data.content || !data.sha) {
    throw new Error(`[cloud-sync] Invalid content response for ${path}`);
  }
  const raw = Buffer.from(data.content, "base64").toString("utf-8");
  return { content: JSON.parse(raw), sha: data.sha };
}

export async function initSyncRepo(): Promise<string> {
  const octokit = await getOctokit();
  const username = await getUsername();
  if (!username) throw new Error("Username not available");

  const fullName = `${username}/${SYNC_REPO_NAME}`;
  try {
    await octokit.repos.get({ owner: username, repo: SYNC_REPO_NAME });
    console.log(`[cloud-sync] Sync repo exists: ${fullName}`);
  } catch (err: unknown) {
    const error = asOctokitError(err);
    if (error.status !== 404) throw err;
    console.log(`[cloud-sync] Creating sync repo: ${fullName}`);
    await octokit.repos.createForAuthenticatedUser({
      name: SYNC_REPO_NAME,
      private: true,
      description: "GitHub Assistant sync data",
      auto_init: true,
    });
  }

  await setSyncRepoName(fullName);
  return fullName;
}

export async function pullRemoteData(): Promise<SyncPayload> {
  const octokit = await getOctokit();
  const syncRepoName = await getSyncRepoName();
  if (!syncRepoName) throw new Error("Sync repo not configured");
  const { owner, repo } = parseFullRepoName(syncRepoName);

  const payload: SyncPayload = {
    todos: null,
    dashboardLists: null,
    quickLinks: null,
    repos: null,
  };

  const nextShas = await getSyncFileShas();
  const entries: Array<[SyncDataType, string]> = Object.entries(DATA_TYPE_FILE) as Array<
    [SyncDataType, string]
  >;

  for (const [dataType, filePath] of entries) {
    try {
      const file = await fetchFile(octokit, owner, repo, filePath);
      if (!file) continue;
      payload[dataType] = file.content;
      nextShas[filePath] = file.sha;
    } catch (err: unknown) {
      const error = asOctokitError(err);
      if (error.status === 404) {
        payload[dataType] = null;
        delete nextShas[filePath];
        continue;
      }
      throw err;
    }
  }

  await setSyncFileShas(nextShas);
  return payload;
}

export async function pushFile(dataType: SyncDataType, content: any): Promise<void> {
  const octokit = await getOctokit();
  const syncRepoName = await getSyncRepoName();
  if (!syncRepoName) throw new Error("Sync repo not configured");
  const { owner, repo } = parseFullRepoName(syncRepoName);
  const filePath = DATA_TYPE_FILE[dataType];
  const syncFileShas = await getSyncFileShas();

  const encodeContent = Buffer.from(JSON.stringify(content, null, 2)).toString("base64");

  const doPush = async (sha?: string): Promise<string> => {
    const response = await octokit.repos.createOrUpdateFileContents({
      owner,
      repo,
      path: filePath,
      message: `sync: update ${filePath}`,
      content: encodeContent,
      ...(sha ? { sha } : {}),
    });
    const nextSha = response.data.content?.sha || response.data.commit?.sha;
    if (!nextSha) {
      throw new Error(`[cloud-sync] Missing SHA in createOrUpdateFileContents response for ${filePath}`);
    }
    return nextSha;
  };

  try {
    const nextSha = await doPush(syncFileShas[filePath]);
    syncFileShas[filePath] = nextSha;
    await setSyncFileShas(syncFileShas);
    return;
  } catch (err: unknown) {
    const error = asOctokitError(err);
    if (error.status !== 409) throw err;
    console.log(`[cloud-sync] SHA conflict for ${filePath}, retrying once`);
  }

  const latest = await octokit.repos.getContent({ owner, repo, path: filePath });
  if (Array.isArray(latest.data) || !("sha" in latest.data) || !latest.data.sha) {
    throw new Error(`[cloud-sync] Could not resolve latest SHA for ${filePath}`);
  }

  const retriedSha = await doPush(latest.data.sha);
  syncFileShas[filePath] = retriedSha;
  await setSyncFileShas(syncFileShas);
}

export async function pushSingleDataType(dataType: SyncDataType): Promise<void> {
  let data: any;
  if (dataType === "todos") {
    data = await getTodos();
  } else if (dataType === "dashboardLists") {
    data = await getDashboardLists();
  } else if (dataType === "quickLinks") {
    data = await getQuickLinks();
  } else {
    data = await getRepos();
  }

  await pushFile(dataType, data);
  await setLastSyncTimestamp(new Date().toISOString());
}

export async function pushAllData(): Promise<void> {
  await pushSingleDataType("todos");
  await pushSingleDataType("dashboardLists");
  await pushSingleDataType("quickLinks");
  await pushSingleDataType("repos");
  await setLastSyncTimestamp(new Date().toISOString());
}

export async function applyRemoteData(payload: SyncPayload): Promise<void> {
  if (payload.todos !== null) {
    await setTodos(payload.todos);
  }
  if (payload.dashboardLists !== null) {
    await setDashboardLists(payload.dashboardLists);
  }
  if (payload.quickLinks !== null) {
    await setQuickLinks(payload.quickLinks);
  }
  if (payload.repos !== null) {
    await setRepos(payload.repos);
  }
}

export function setSyncSkip(skip: boolean): void {
  _skipSync = skip;
}

export function triggerSyncPush(dataType: SyncDataType): void {
  if (_skipSync) return;

  getSyncEnabled()
    .then((enabled) => {
      if (!enabled) return;

      if (debounceTimers[dataType]) {
        clearTimeout(debounceTimers[dataType]);
      }

      debounceTimers[dataType] = setTimeout(async () => {
        if (inFlight[dataType]) return;
        inFlight[dataType] = true;
        try {
          await pushSingleDataType(dataType);
          console.log(`[cloud-sync] Pushed ${dataType}`);
        } catch (err) {
          console.error(`[cloud-sync] Push failed for ${dataType}:`, err);
        } finally {
          inFlight[dataType] = false;
        }
      }, SYNC_DEBOUNCE_MS);
    })
    .catch((err) => {
      console.error("[cloud-sync] Failed to check sync status:", err);
    });
}

export async function performStartupSync(): Promise<void> {
  try {
    const enabled = await getSyncEnabled();
    if (!enabled) {
      console.log("[cloud-sync] Startup sync skipped (disabled)");
      return;
    }

    const remote = await pullRemoteData();
    const localTodos = await getTodos();
    const localDashboardLists = await getDashboardLists();
    const localQuickLinks = await getQuickLinks();
    const localRepos = await getRepos();

    const hasRemoteData =
      remote.todos !== null ||
      remote.dashboardLists !== null ||
      remote.quickLinks !== null ||
      remote.repos !== null;

    const changedTodos =
      remote.todos !== null && JSON.stringify(remote.todos) !== JSON.stringify(localTodos);
    const changedDashboardLists =
      remote.dashboardLists !== null &&
      JSON.stringify(remote.dashboardLists) !== JSON.stringify(localDashboardLists);
    const changedQuickLinks =
      remote.quickLinks !== null &&
      JSON.stringify(remote.quickLinks) !== JSON.stringify(localQuickLinks);
    const changedRepos =
      remote.repos !== null && JSON.stringify(remote.repos) !== JSON.stringify(localRepos);

    if (!hasRemoteData || (!changedTodos && !changedDashboardLists && !changedQuickLinks && !changedRepos)) {
      console.log("[cloud-sync] Startup sync: no remote changes");
      return;
    }

    console.log("[cloud-sync] Applying remote data at startup");
    _skipSync = true;
    try {
      await applyRemoteData(remote);
      console.log("[cloud-sync] Startup sync applied");
    } finally {
      _skipSync = false;
    }
  } catch (err) {
    console.error("[cloud-sync] Startup sync failed:", err);
  }
}

