import { contextBridge, ipcRenderer } from "electron";

contextBridge.exposeInMainWorld("electronAPI", {
  // Auth
  authLogin: (token: string) => ipcRenderer.invoke("auth:login", token),
  authLogout: () => ipcRenderer.invoke("auth:logout"),
  authStatus: () => ipcRenderer.invoke("auth:status"),

  // Data
  fetchIssues: () => ipcRenderer.invoke("github:issues"),
  fetchPullRequests: () => ipcRenderer.invoke("github:pulls"),
  refresh: () => ipcRenderer.invoke("github:refresh"),
  openExternal: (url: string) => ipcRenderer.invoke("shell:open-external", url),

  // Settings
  getRepos: () => ipcRenderer.invoke("settings:get-repos"),
  setRepos: (repos: string[]) => ipcRenderer.invoke("settings:set-repos", repos),
  validateRepo: (repo: string) => ipcRenderer.invoke("settings:validate-repo", repo),
  getReposConfigPath: () => ipcRenderer.invoke("settings:get-repos-path"),
  openReposConfig: () => ipcRenderer.invoke("settings:open-repos-config"),
  updateToken: (token: string) => ipcRenderer.invoke("auth:update-token", token),

  // Notifications
  getNotifications: () => ipcRenderer.invoke("notifications:get"),
  dismissNotification: (id: string) => ipcRenderer.invoke("notifications:dismiss", id),
  dismissAllNotifications: () => ipcRenderer.invoke("notifications:dismiss-all"),

  // Events
  onAuthStateChanged: (callback: (loggedIn: boolean) => void) => {
    const handler = (_event: any, loggedIn: boolean) => callback(loggedIn);
    ipcRenderer.on("auth:state-changed", handler);
    return () => ipcRenderer.removeListener("auth:state-changed", handler);
  },
  onDeviceCode: (callback: (data: { userCode: string; verificationUri: string }) => void) => {
    const handler = (_event: any, data: { userCode: string; verificationUri: string }) => callback(data);
    ipcRenderer.on("auth:device-code", handler);
    return () => ipcRenderer.removeListener("auth:device-code", handler);
  },
  onNotificationsUpdate: (callback: (notifications: any[]) => void) => {
    const handler = (_event: any, notifications: any[]) => callback(notifications);
    ipcRenderer.on("notifications:update", handler);
    return () => ipcRenderer.removeListener("notifications:update", handler);
  },
  onReposChanged: (callback: (repos: string[]) => void) => {
    const handler = (_event: any, repos: string[]) => callback(repos);
    ipcRenderer.on("settings:repos-changed", handler);
    return () => ipcRenderer.removeListener("settings:repos-changed", handler);
  },
});
