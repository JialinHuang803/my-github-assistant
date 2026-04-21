import { useState, useEffect, useCallback } from "react";
import type { SyncStatus } from "../types/github";

export function useSync() {
  const [status, setStatus] = useState<SyncStatus>({
    enabled: false,
    repoName: null,
    lastSync: null,
    syncing: false,
  });
  const [enabling, setEnabling] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    window.electronAPI.getSyncStatus().then((res) => {
      if (res.success && res.data) {
        setStatus(res.data);
      }
    });
  }, []);

  useEffect(() => {
    const unsub = window.electronAPI.onSyncStatusChanged((newStatus) => {
      setStatus(newStatus);
    });
    return unsub;
  }, []);

  const enableSync = useCallback(async () => {
    setEnabling(true);
    setError(null);
    try {
      const res = await window.electronAPI.enableSync();
      if (res.success) {
        setStatus((prev) => ({ ...prev, enabled: true, repoName: res.repoName || null }));
      } else {
        setError(res.error || "Failed to enable sync");
      }
    } catch (err: any) {
      setError(err.message || "Unexpected error");
    } finally {
      setEnabling(false);
    }
  }, []);

  const disableSync = useCallback(async () => {
    setError(null);
    try {
      const res = await window.electronAPI.disableSync();
      if (res.success) {
        setStatus({ enabled: false, repoName: null, lastSync: null, syncing: false });
      }
    } catch (err: any) {
      setError(err.message || "Unexpected error");
    }
  }, []);

  const syncNow = useCallback(async () => {
    setSyncing(true);
    setError(null);
    try {
      const pushRes = await window.electronAPI.syncPushNow();
      if (!pushRes.success) {
        setError(pushRes.error || "Sync failed");
      } else {
        // Refresh status after sync
        const statusRes = await window.electronAPI.getSyncStatus();
        if (statusRes.success && statusRes.data) {
          setStatus(statusRes.data);
        }
      }
    } catch (err: any) {
      setError(err.message || "Unexpected error");
    } finally {
      setSyncing(false);
    }
  }, []);

  return { status, enabling, syncing, error, enableSync, disableSync, syncNow };
}
