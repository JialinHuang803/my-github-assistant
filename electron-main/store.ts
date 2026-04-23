import { getReposFromFile, setReposToFile } from "./repos-config";

const DEFAULT_REPOS = [
  "Azure/autorest.typescript",
  "Azure/azure-sdk-for-js",
  "Azure/azure-sdk-tools",
  "Azure/azure-sdk-pr",
  "Azure/sdk-release-request",
];

// electron-store v11 is ESM - use dynamic import and cache the instance
let storeInstance: any = null;

async function getStore(): Promise<any> {
  if (storeInstance) return storeInstance;
  const mod = await import("electron-store");
  const Store = mod.default;
  storeInstance = new Store({
    defaults: {
      githubToken: null,
      username: null,
      repos: DEFAULT_REPOS,
      lastNotificationCheck: null as string | null,
      dismissedNotifications: [] as string[],
      lastCheckRunStates: {} as Record<string, string>,
      todos: [] as any[],
      dashboardLists: [] as any[],
      quickLinks: [] as any[],
      syncEnabled: false,
      syncRepoName: null as string | null,
      syncFileShas: {} as Record<string, string>,
      lastSyncTimestamp: null as string | null,
      nativeNotifPrefs: { enabled: true, types: ["assign", "mention", "review_requested", "ci_update"] },
    },
    encryptionKey: "github-assistant-v1",
  });
  return storeInstance;
}

export async function getToken(): Promise<string | null> {
  const store = await getStore();
  return store.get("githubToken");
}

export async function setToken(token: string): Promise<void> {
  const store = await getStore();
  store.set("githubToken", token);
}

export async function getUsername(): Promise<string | null> {
  const store = await getStore();
  return store.get("username");
}

export async function setUsername(username: string): Promise<void> {
  const store = await getStore();
  store.set("username", username);
}

export async function clearAuth(): Promise<void> {
  const store = await getStore();
  store.set("githubToken", null);
  store.set("username", null);
}

export async function getRepos(): Promise<string[]> {
  return getReposFromFile();
}

export async function setRepos(repos: string[]): Promise<void> {
  setReposToFile(repos);
}

export { DEFAULT_REPOS };

export async function getLastNotificationCheck(): Promise<string | null> {
  const store = await getStore();
  return store.get("lastNotificationCheck") as string | null;
}

export async function setLastNotificationCheck(timestamp: string): Promise<void> {
  const store = await getStore();
  store.set("lastNotificationCheck", timestamp);
}

export async function getDismissedNotifications(): Promise<string[]> {
  const store = await getStore();
  return store.get("dismissedNotifications") as string[];
}

export async function setDismissedNotifications(ids: string[]): Promise<void> {
  const store = await getStore();
  store.set("dismissedNotifications", ids);
}

export async function getLastCheckRunStates(): Promise<Record<string, string>> {
  const store = await getStore();
  return store.get("lastCheckRunStates") as Record<string, string>;
}

export async function setLastCheckRunStates(states: Record<string, string>): Promise<void> {
  const store = await getStore();
  store.set("lastCheckRunStates", states);
}

export async function getTodos(): Promise<any[]> {
  const store = await getStore();
  return store.get("todos") as any[];
}

export async function setTodos(todos: any[]): Promise<void> {
  const store = await getStore();
  store.set("todos", todos);
}

export async function getDashboardLists(): Promise<any[]> {
  const store = await getStore();
  return store.get("dashboardLists") as any[];
}

export async function setDashboardLists(lists: any[]): Promise<void> {
  const store = await getStore();
  store.set("dashboardLists", lists);
}

export async function getQuickLinks(): Promise<any[]> {
  const store = await getStore();
  return store.get("quickLinks") as any[];
}

export async function setQuickLinks(links: any[]): Promise<void> {
  const store = await getStore();
  store.set("quickLinks", links);
}

export async function getSyncEnabled(): Promise<boolean> {
  const store = await getStore();
  return store.get("syncEnabled") as boolean;
}

export async function setSyncEnabled(enabled: boolean): Promise<void> {
  const store = await getStore();
  store.set("syncEnabled", enabled);
}

export async function getSyncRepoName(): Promise<string | null> {
  const store = await getStore();
  return store.get("syncRepoName") as string | null;
}

export async function setSyncRepoName(name: string | null): Promise<void> {
  const store = await getStore();
  store.set("syncRepoName", name);
}

export async function getSyncFileShas(): Promise<Record<string, string>> {
  const store = await getStore();
  return store.get("syncFileShas") as Record<string, string>;
}

export async function setSyncFileShas(shas: Record<string, string>): Promise<void> {
  const store = await getStore();
  store.set("syncFileShas", shas);
}

// Native notification preferences
export interface NativeNotifPrefs {
  enabled: boolean;
  types: string[];
}

const DEFAULT_NATIVE_NOTIF_PREFS: NativeNotifPrefs = {
  enabled: true,
  types: ["assign", "mention", "review_requested", "ci_update"],
};

export async function getNativeNotifPrefs(): Promise<NativeNotifPrefs> {
  const store = await getStore();
  const prefs = store.get("nativeNotifPrefs") as NativeNotifPrefs | undefined;
  return prefs || DEFAULT_NATIVE_NOTIF_PREFS;
}

export async function setNativeNotifPrefs(prefs: NativeNotifPrefs): Promise<void> {
  const store = await getStore();
  store.set("nativeNotifPrefs", prefs);
}

export async function getLastSyncTimestamp(): Promise<string | null> {
  const store = await getStore();
  return store.get("lastSyncTimestamp") as string | null;
}

export async function setLastSyncTimestamp(timestamp: string | null): Promise<void> {
  const store = await getStore();
  store.set("lastSyncTimestamp", timestamp);
}
