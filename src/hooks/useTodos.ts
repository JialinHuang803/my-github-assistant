import { useState, useEffect, useCallback } from "react";
import type { TodoItem, TodoPriority, TodoLinkedItem } from "../types/github";

export function useTodos() {
  const [todos, setTodos] = useState<TodoItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchTodos = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await window.electronAPI.getTodos();
      if (res.success) {
        setTodos(res.data || []);
      } else {
        setError(res.error || "Failed to load todos");
      }
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTodos();
  }, [fetchTodos]);

  const addTodo = useCallback(
    async (title: string, description: string, priority: TodoPriority, linked?: TodoLinkedItem) => {
      const res = await window.electronAPI.addTodo(title, description, priority, linked);
      if (res.success && res.data) {
        setTodos((prev) => [...prev, res.data!]);
      }
      return res;
    },
    []
  );

  const toggleTodo = useCallback(async (id: string) => {
    const res = await window.electronAPI.toggleTodo(id);
    if (res.success) {
      setTodos((prev) =>
        prev.map((t) => (t.id === id ? { ...t, done: !t.done } : t))
      );
    }
    return res;
  }, []);

  const updateTodo = useCallback(
    async (
      id: string,
      updates: Partial<Pick<TodoItem, "title" | "description" | "priority">>
    ) => {
      const res = await window.electronAPI.updateTodo(id, updates);
      if (res.success) {
        setTodos((prev) =>
          prev.map((t) => (t.id === id ? { ...t, ...updates } : t))
        );
      }
      return res;
    },
    []
  );

  const deleteTodo = useCallback(async (id: string) => {
    const res = await window.electronAPI.deleteTodo(id);
    if (res.success) {
      setTodos((prev) => prev.filter((t) => t.id !== id));
    }
    return res;
  }, []);

  return { todos, loading, error, addTodo, toggleTodo, updateTodo, deleteTodo };
}
