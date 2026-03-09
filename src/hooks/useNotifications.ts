import { useState, useEffect, useCallback } from "react";
import type { AppNotification } from "../types/github";

export function useNotifications() {
  const [notifications, setNotifications] = useState<AppNotification[]>([]);

  useEffect(() => {
    // Load existing notifications
    window.electronAPI.getNotifications().then((res) => {
      if (res.success && res.data) setNotifications(res.data);
    });

    // Subscribe to updates from main process
    const unsubscribe = window.electronAPI.onNotificationsUpdate(
      (updated: AppNotification[]) => {
        setNotifications(updated);
      }
    );

    return unsubscribe;
  }, []);

  const dismiss = useCallback(async (id: string) => {
    await window.electronAPI.dismissNotification(id);
  }, []);

  const dismissAll = useCallback(async () => {
    await window.electronAPI.dismissAllNotifications();
  }, []);

  const unreadCount = notifications.filter((n) => !n.read).length;

  return { notifications, unreadCount, dismiss, dismissAll };
}
