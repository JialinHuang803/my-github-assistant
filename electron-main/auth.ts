import { ipcMain, BrowserWindow } from "electron";
import { getToken, setToken, setUsername, clearAuth, getUsername } from "./store";
import { Octokit } from "@octokit/rest";
import { startNotificationPolling, stopNotificationPolling } from "./notifications";

export function registerAuthIpc() {
  ipcMain.handle("auth:login", async (_event: any, token: string) => {
    try {
      const octokit = new Octokit({ auth: token });
      const { data: user } = await octokit.users.getAuthenticated();

      await setToken(token);
      await setUsername(user.login);

      BrowserWindow.getAllWindows().forEach((w) =>
        w.webContents.send("auth:state-changed", true)
      );

      return { success: true, username: user.login };
    } catch (error: any) {
      return { success: false, error: error.message || "Invalid token" };
    }
  });

  ipcMain.handle("auth:logout", async () => {
    await clearAuth();
    stopNotificationPolling();
    BrowserWindow.getAllWindows().forEach((w) =>
      w.webContents.send("auth:state-changed", false)
    );
    return { success: true };
  });

  ipcMain.handle("auth:status", async () => {
    const token = await getToken();
    const username = await getUsername();
    return {
      loggedIn: !!token,
      username,
    };
  });

  ipcMain.handle("auth:update-token", async (_event: any, token: string) => {
    try {
      const octokit = new Octokit({ auth: token });
      const { data: user } = await octokit.users.getAuthenticated();

      await setToken(token);
      await setUsername(user.login);

      // Restart notification polling with new token
      stopNotificationPolling();
      startNotificationPolling();

      return { success: true, username: user.login };
    } catch (error: any) {
      return { success: false, error: error.message || "Invalid token" };
    }
  });
}
