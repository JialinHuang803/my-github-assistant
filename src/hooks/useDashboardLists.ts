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
    async (label: string, repo: string, role: DashboardListRole, type: DashboardListType, hideApproved?: boolean) => {
      const res = await window.electronAPI.addDashboardList({ label, repo, role, type, hideApproved });
      if (res.success && res.data) {
        setLists((prev) => [...prev, res.data!]);
      }
      return res;
    },
    []
  );

  const updateList = useCallback(async (id: string, updates: Partial<Omit<DashboardList, "id">>) => {
    const res = await window.electronAPI.updateDashboardList(id, updates);
    if (res.success) {
      setLists((prev) =>
        prev.map((l) => (l.id === id ? { ...l, ...updates } : l))
      );
    }
    return res;
  }, []);

  const removeList = useCallback(async (id: string) => {
    const res = await window.electronAPI.removeDashboardList(id);
    if (res.success) {
      setLists((prev) => prev.filter((l) => l.id !== id));
    }
    return res;
  }, []);

  return { lists, loading, addList, updateList, removeList, refetch: fetchLists };
}
