import React, { useState, useMemo } from "react";
import { useTodos } from "../hooks/useTodos";
import type { TodoItem, TodoPriority } from "../types/github";

const PRIORITY_COLORS: Record<TodoPriority, string> = {
  high: "bg-red-100 text-red-700",
  medium: "bg-yellow-100 text-yellow-700",
  low: "bg-green-100 text-green-700",
};

const PRIORITY_ICONS: Record<TodoPriority, string> = {
  high: "🔴",
  medium: "🟡",
  low: "🟢",
};

type StatusFilter = "all" | "pending" | "done";
type PriorityFilter = "all" | TodoPriority;

export function TodosPage() {
  const { todos, loading, error, addTodo, toggleTodo, updateTodo, deleteTodo } =
    useTodos();

  // Add form state
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<TodoPriority>("medium");
  const [adding, setAdding] = useState(false);

  // Filters
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [priorityFilter, setPriorityFilter] = useState<PriorityFilter>("all");

  // Edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editPriority, setEditPriority] = useState<TodoPriority>("medium");

  const filtered = useMemo(() => {
    return todos.filter((t) => {
      if (statusFilter === "pending" && t.done) return false;
      if (statusFilter === "done" && !t.done) return false;
      if (priorityFilter !== "all" && t.priority !== priorityFilter) return false;
      return true;
    });
  }, [todos, statusFilter, priorityFilter]);

  const counts = useMemo(() => {
    const pending = todos.filter((t) => !t.done).length;
    return { total: todos.length, pending, done: todos.length - pending };
  }, [todos]);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setAdding(true);
    await addTodo(title.trim(), description.trim(), priority);
    setTitle("");
    setDescription("");
    setPriority("medium");
    setAdding(false);
  }

  function startEdit(todo: TodoItem) {
    setEditingId(todo.id);
    setEditTitle(todo.title);
    setEditDescription(todo.description);
    setEditPriority(todo.priority);
  }

  async function saveEdit() {
    if (!editingId || !editTitle.trim()) return;
    await updateTodo(editingId, {
      title: editTitle.trim(),
      description: editDescription.trim(),
      priority: editPriority,
    });
    setEditingId(null);
  }

  function cancelEdit() {
    setEditingId(null);
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin w-8 h-8 border-2 border-gray-300 border-t-blue-600 rounded-full" />
      </div>
    );
  }

  return (
    <div className="p-6 max-w-3xl">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-xl font-bold text-gray-900">To-Do List</h2>
        <span className="text-sm text-gray-500">
          {counts.pending} pending · {counts.done} done
        </span>
      </div>

      {error && (
        <div className="mb-4 px-4 py-2 bg-red-50 text-red-700 text-sm rounded-lg border border-red-200">
          {error}
        </div>
      )}

      {/* Add form */}
      <form
        onSubmit={handleAdd}
        className="mb-6 bg-white rounded-lg border border-gray-200 p-4 space-y-3"
      >
        <div className="flex gap-2">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="What needs to be done?"
            className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          />
          <select
            value={priority}
            onChange={(e) => setPriority(e.target.value as TodoPriority)}
            className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="low">🟢 Low</option>
            <option value="medium">🟡 Medium</option>
            <option value="high">🔴 High</option>
          </select>
          <button
            type="submit"
            disabled={!title.trim() || adding}
            className="px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors"
          >
            {adding ? "Adding..." : "Add"}
          </button>
        </div>
        <input
          type="text"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Description (optional)"
          className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
        />
      </form>

      {/* Filters */}
      <div className="flex items-center gap-2 mb-4 flex-wrap">
        {(["all", "pending", "done"] as StatusFilter[]).map((s) => (
          <button
            key={s}
            onClick={() => setStatusFilter(s)}
            className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors ${
              statusFilter === s
                ? "bg-gray-800 text-white border-gray-800"
                : "bg-white text-gray-600 border-gray-300 hover:border-gray-400"
            }`}
          >
            {s === "all" ? "All" : s === "pending" ? "Pending" : "Done"}
          </button>
        ))}
        <span className="mx-1 border-l border-gray-300 h-5" />
        {(["all", "high", "medium", "low"] as PriorityFilter[]).map((p) => (
          <button
            key={p}
            onClick={() => setPriorityFilter(p)}
            className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors ${
              priorityFilter === p
                ? "bg-gray-800 text-white border-gray-800"
                : "bg-white text-gray-600 border-gray-300 hover:border-gray-400"
            }`}
          >
            {p === "all" ? "All priorities" : `${PRIORITY_ICONS[p]} ${p[0].toUpperCase() + p.slice(1)}`}
          </button>
        ))}
      </div>

      {/* List */}
      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
        {filtered.length === 0 ? (
          <div className="text-center py-12 text-gray-500">
            <div className="text-4xl mb-3">✅</div>
            <p className="text-lg">
              {todos.length === 0 ? "No to-dos yet" : "No matching to-dos"}
            </p>
            <p className="text-sm mt-1">
              {todos.length === 0
                ? "Add your first to-do above"
                : "Try changing the filters"}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-gray-200">
            {filtered.map((todo) => (
              <div key={todo.id} className="px-4 py-3">
                {editingId === todo.id ? (
                  /* Edit mode */
                  <div className="space-y-2">
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        className="flex-1 px-3 py-1.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                        autoFocus
                      />
                      <select
                        value={editPriority}
                        onChange={(e) =>
                          setEditPriority(e.target.value as TodoPriority)
                        }
                        className="px-2 py-1.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                      >
                        <option value="low">🟢 Low</option>
                        <option value="medium">🟡 Medium</option>
                        <option value="high">🔴 High</option>
                      </select>
                    </div>
                    <input
                      type="text"
                      value={editDescription}
                      onChange={(e) => setEditDescription(e.target.value)}
                      placeholder="Description (optional)"
                      className="w-full px-3 py-1.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                    <div className="flex gap-2">
                      <button
                        onClick={saveEdit}
                        disabled={!editTitle.trim()}
                        className="px-3 py-1 text-xs font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors"
                      >
                        Save
                      </button>
                      <button
                        onClick={cancelEdit}
                        className="px-3 py-1 text-xs font-medium text-gray-600 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  /* Display mode */
                  <div className="flex items-start gap-3">
                    <button
                      onClick={() => toggleTodo(todo.id)}
                      className={`mt-0.5 w-5 h-5 rounded border-2 flex items-center justify-center flex-shrink-0 transition-colors ${
                        todo.done
                          ? "bg-blue-600 border-blue-600 text-white"
                          : "border-gray-300 hover:border-blue-400"
                      }`}
                    >
                      {todo.done && (
                        <svg
                          className="w-3 h-3"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={3}
                            d="M5 13l4 4L19 7"
                          />
                        </svg>
                      )}
                    </button>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`text-sm ${
                            todo.done
                              ? "text-gray-400 line-through"
                              : "text-gray-900 font-medium"
                          }`}
                        >
                          {todo.title}
                        </span>
                        <span
                          className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium ${
                            PRIORITY_COLORS[todo.priority]
                          }`}
                        >
                          {todo.priority}
                        </span>
                        {todo.linked && (
                          <span
                            onClick={(e) => {
                              e.stopPropagation();
                              window.electronAPI.openExternal(todo.linked!.url);
                            }}
                            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium bg-blue-50 text-blue-600 hover:bg-blue-100 cursor-pointer transition-colors"
                            title={`Open ${todo.linked.type === "pr" ? "PR" : "issue"} in browser`}
                          >
                            {todo.linked.type === "pr" ? "🔀" : "📋"}
                            {todo.linked.repo}#{todo.linked.number}
                          </span>
                        )}
                      </div>
                      {todo.description && (
                        <p
                          className={`text-xs mt-0.5 ${
                            todo.done ? "text-gray-300" : "text-gray-500"
                          }`}
                        >
                          {todo.description}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-1 flex-shrink-0">
                      <button
                        onClick={() => startEdit(todo)}
                        className="p-1 text-gray-400 hover:text-blue-600 transition-colors"
                        title="Edit"
                      >
                        ✏️
                      </button>
                      <button
                        onClick={() => deleteTodo(todo.id)}
                        className="p-1 text-gray-400 hover:text-red-600 transition-colors"
                        title="Delete"
                      >
                        🗑️
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
