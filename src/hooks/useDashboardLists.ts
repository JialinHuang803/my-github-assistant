import { useState, useEffect, useCallback } from "react";
import type { DashboardList, DashboardListRole, DashboardListType } from "../types/github";

export function useDashboardLists() {
  const [lists, setLists] = useState<DashboardList[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchLists = useCallback(async () => {
    setLoading(true);
    try {
      const res = await window.electronAPI.getDashboardLists();
      if (res.success) {
        setLists(res.data || []);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchLists();
  }, [fetchLists]);

  const addList = useCallback(
    async (label: string, repo: string, role: DashboardListRole, type: DashboardListType) => {
      const res = await window.electronAPI.addDashboardList({ label, repo, role, type });
      if (res.success && res.data) {
        setLists((prev) => [...prev, res.data!]);
      }
      return res;
    },
    []
  );

  const removeList = useCallback(async (id: string) => {
    const res = await window.electronAPI.removeDashboardList(id);
    if (res.success) {
      setLists((prev) => prev.filter((l) => l.id !== id));
    }
    return res;
  }, []);

  return { lists, loading, addList, removeList, refetch: fetchLists };
}
