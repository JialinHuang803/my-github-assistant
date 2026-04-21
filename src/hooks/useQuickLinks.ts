import { useState, useEffect, useCallback, useMemo } from "react";
import type { QuickLink } from "../types/github";

export function useQuickLinks() {
  const [links, setLinks] = useState<QuickLink[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchLinks = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await window.electronAPI.getQuickLinks();
      if (res.success) {
        setLinks(res.data || []);
      } else {
        setError(res.error || "Failed to load quick links");
      }
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchLinks();
  }, [fetchLinks]);

  const addLink = useCallback(
    async (link: Omit<QuickLink, "id" | "createdAt">) => {
      const res = await window.electronAPI.addQuickLink(link);
      if (res.success && res.data) {
        setLinks((prev) => [...prev, res.data!]);
      }
      return res;
    },
    []
  );

  const updateLink = useCallback(
    async (id: string, updates: Partial<Omit<QuickLink, "id" | "createdAt">>) => {
      const res = await window.electronAPI.updateQuickLink(id, updates);
      if (res.success) {
        setLinks((prev) =>
          prev.map((l) => (l.id === id ? { ...l, ...updates } : l))
        );
      }
      return res;
    },
    []
  );

  const deleteLink = useCallback(async (id: string) => {
    const res = await window.electronAPI.deleteQuickLink(id);
    if (res.success) {
      setLinks((prev) => prev.filter((l) => l.id !== id));
    }
    return res;
  }, []);

  const categories = useMemo(() => {
    const cats = new Set<string>();
    for (const link of links) {
      if (link.category) cats.add(link.category);
    }
    return Array.from(cats).sort();
  }, [links]);

  const subcategories = useMemo(() => {
    const subs = new Set<string>();
    for (const link of links) {
      if (link.subcategory) subs.add(link.subcategory);
    }
    return Array.from(subs).sort();
  }, [links]);

  const subcategoriesFor = useCallback(
    (category: string) => {
      const subs = new Set<string>();
      for (const link of links) {
        if (link.category === category && link.subcategory) {
          subs.add(link.subcategory);
        }
      }
      return Array.from(subs).sort();
    },
    [links]
  );

  return {
    links,
    loading,
    error,
    addLink,
    updateLink,
    deleteLink,
    categories,
    subcategories,
    subcategoriesFor,
  };
}
