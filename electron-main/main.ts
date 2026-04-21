import { app, BrowserWindow, ipcMain, shell } from "electron";
import * as path from "path";
import { registerAuthIpc } from "./auth";
import { registerDataIpc, registerSyncIpc } from "./ipc";
import { performStartupSync } from "./cloud-sync";
import { registerNotificationIpc, startNotificationPolling } from "./notifications";
import { getToken, DEFAULT_REPOS } from "./store";
import { migrateIfNeeded, watchReposConfig } from "./repos-config";

function registerShellIpc() {
  ipcMain.handle("shell:open-external", async (_event: any, url: string) => {
    await shell.openExternal(url);
  });
}

let mainWindow: BrowserWindow | null = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    title: "GitHub Assistant",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  const isDev = !app.isPackaged;
  if (isDev) {
    mainWindow.loadURL("http://localhost:5173");
    mainWindow.webContents.openDevTools();
  } else {
    mainWindow.loadFile(path.join(__dirname, "../dist/index.html"));
  }

  mainWindow.on("closed", () => {
    mainWindow = null;
  });
}

app.whenReady().then(async () => {
  // Migrate repos from electron-store to repos.json on first launch
  migrateIfNeeded(DEFAULT_REPOS);

  registerAuthIpc();
  registerDataIpc();
  registerShellIpc();
  registerNotificationIpc();
  registerSyncIpc();

  // Watch repos.json for external changes and notify renderer
  watchReposConfig((repos) => {
    BrowserWindow.getAllWindows().forEach((win) => {
      win.webContents.send("settings:repos-changed", repos);
    });
  });

  // Pull remote sync data before creating window (non-fatal)
  await performStartupSync();

  // Start notification polling if already authenticated
  getToken().then((token) => {
    if (token) startNotificationPolling();
  });
  createWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});
