import { BrowserWindow, Notification, shell } from "electron";
import { getNativeNotifPrefs } from "./store";
import type { NotificationType } from "./notifications";

const MAX_INDIVIDUAL = 5;

export async function showNativeNotification(
  title: string,
  body: string,
  url?: string,
  type?: NotificationType
): Promise<void> {
  if (!Notification.isSupported()) return;

  // Check user preferences
  const prefs = await getNativeNotifPrefs();
  if (!prefs.enabled) return;
  if (type && !prefs.types.includes(type)) return;

  const notif = new Notification({ title, body });

  notif.on("click", () => {
    // Focus the main window
    const wins = BrowserWindow.getAllWindows();
    if (wins.length > 0) {
      const win = wins[0];
      if (win.isMinimized()) win.restore();
      win.focus();
    }
    // Open the URL in the default browser
    if (url) shell.openExternal(url);
  });

  notif.show();
}

export async function showBatchNotifications(
  items: Array<{ title: string; body: string; url?: string; type?: NotificationType }>
): Promise<void> {
  if (!Notification.isSupported()) return;

  const prefs = await getNativeNotifPrefs();
  if (!prefs.enabled) return;

  // Filter by allowed types
  const allowed = items.filter((item) => !item.type || prefs.types.includes(item.type));
  if (allowed.length === 0) return;

  if (allowed.length <= MAX_INDIVIDUAL) {
    for (const item of allowed) {
      const notif = new Notification({ title: item.title, body: item.body });
      notif.on("click", () => {
        const wins = BrowserWindow.getAllWindows();
        if (wins.length > 0) {
          const win = wins[0];
          if (win.isMinimized()) win.restore();
          win.focus();
        }
        if (item.url) shell.openExternal(item.url);
      });
      notif.show();
    }
  } else {
    // Summary toast to avoid spamming
    const notif = new Notification({
      title: "GitHub Assistant",
      body: `${allowed.length} new notifications`,
    });
    notif.on("click", () => {
      const wins = BrowserWindow.getAllWindows();
      if (wins.length > 0) {
        const win = wins[0];
        if (win.isMinimized()) win.restore();
        win.focus();
      }
    });
    notif.show();
  }
}
