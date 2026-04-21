import React, { useMemo, useState } from "react";
import { useQuickLinks } from "../hooks/useQuickLinks";
import type { QuickLink } from "../types/github";

type CategoryFilter = "all" | "__uncategorized__" | string;

const UNCATEGORIZED = "Uncategorized";
const GENERAL = "General";

function normalizeOptional(value: string) {
  const trimmed = value.trim();
  return trimmed ? trimmed : undefined;
}

export function QuickLinksPage() {
  const {
    links,
    loading,
    error,
    addLink,
    updateLink,
    deleteLink,
    categories,
    subcategories,
    subcategoriesFor,
  } = useQuickLinks();

  const [label, setLabel] = useState("");
  const [url, setUrl] = useState("");
  const [category, setCategory] = useState("");
  const [subcategory, setSubcategory] = useState("");
  const [adding, setAdding] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>("all");

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editLabel, setEditLabel] = useState("");
  const [editUrl, setEditUrl] = useState("");
  const [editCategory, setEditCategory] = useState("");
  const [editSubcategory, setEditSubcategory] = useState("");
  const [saving, setSaving] = useState(false);

  const addSubcategoryOptions = useMemo(() => {
    const currentCategory = category.trim();
    return currentCategory ? subcategoriesFor(currentCategory) : subcategories;
  }, [category, subcategories, subcategoriesFor]);

  const filteredLinks = useMemo(() => {
    return links.filter((link) => {
      if (categoryFilter === "all") return true;
      if (categoryFilter === "__uncategorized__") return !link.category;
      return link.category === categoryFilter;
    });
  }, [links, categoryFilter]);

  const groupedLinks = useMemo(() => {
    const grouped = new Map<string, Map<string, QuickLink[]>>();

    for (const link of filteredLinks) {
      const categoryName = link.category || UNCATEGORIZED;
      const subcategoryName = link.subcategory || GENERAL;

      if (!grouped.has(categoryName)) {
        grouped.set(categoryName, new Map<string, QuickLink[]>());
      }

      const subgroups = grouped.get(categoryName)!;
      if (!subgroups.has(subcategoryName)) {
        subgroups.set(subcategoryName, []);
      }

      subgroups.get(subcategoryName)!.push(link);
    }

    const categoryNames = Array.from(grouped.keys()).sort((a, b) => {
      if (a === UNCATEGORIZED) return -1;
      if (b === UNCATEGORIZED) return 1;
      return a.localeCompare(b);
    });

    return categoryNames.map((categoryName) => {
      const subgroups = grouped.get(categoryName)!;
      const subcategoryNames = Array.from(subgroups.keys()).sort((a, b) => {
        if (a === GENERAL) return -1;
        if (b === GENERAL) return 1;
        return a.localeCompare(b);
      });

      return {
        categoryName,
        subgroups: subcategoryNames.map((subcategoryName) => ({
          subcategoryName,
          links: subgroups.get(subcategoryName)!,
        })),
      };
    });
  }, [filteredLinks]);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!label.trim() || !url.trim()) return;
    setAdding(true);
    setActionError(null);

    const res = await addLink({
      label: label.trim(),
      url: url.trim(),
      category: normalizeOptional(category),
      subcategory: normalizeOptional(subcategory),
    });

    if (!res.success) {
      setActionError(res.error || "Failed to add quick link");
    } else {
      setLabel("");
      setUrl("");
      setCategory("");
      setSubcategory("");
    }

    setAdding(false);
  }

  function startEdit(link: QuickLink) {
    setEditingId(link.id);
    setEditLabel(link.label);
    setEditUrl(link.url);
    setEditCategory(link.category || "");
    setEditSubcategory(link.subcategory || "");
    setActionError(null);
  }

  async function saveEdit() {
    if (!editingId || !editLabel.trim() || !editUrl.trim()) return;
    setSaving(true);
    setActionError(null);

    const res = await updateLink(editingId, {
      label: editLabel.trim(),
      url: editUrl.trim(),
      category: normalizeOptional(editCategory),
      subcategory: normalizeOptional(editSubcategory),
    });

    if (!res.success) {
      setActionError(res.error || "Failed to update quick link");
    } else {
      setEditingId(null);
    }

    setSaving(false);
  }

  function cancelEdit() {
    setEditingId(null);
  }

  async function handleDelete(id: string) {
    setActionError(null);
    const res = await deleteLink(id);
    if (!res.success) {
      setActionError(res.error || "Failed to delete quick link");
    }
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
        <h2 className="text-xl font-bold text-gray-900">Quick Links</h2>
        <span className="text-sm text-gray-500">
          {links.length} {links.length === 1 ? "link" : "links"}
        </span>
      </div>

      {(error || actionError) && (
        <div className="mb-4 px-4 py-2 bg-red-50 text-red-700 text-sm rounded-lg border border-red-200">
          {error || actionError}
        </div>
      )}

      <form
        onSubmit={handleAdd}
        className="mb-6 bg-white rounded-lg border border-gray-200 p-4 space-y-3"
      >
        <div className="flex gap-2">
          <input
            type="text"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="Label"
            className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          />
          <input
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://example.com"
            className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          />
        </div>
        <div className="flex gap-2">
          <input
            type="text"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            placeholder="Category (optional)"
            list="quick-links-categories"
            className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          />
          <datalist id="quick-links-categories">
            {categories.map((cat) => (
              <option key={cat} value={cat} />
            ))}
          </datalist>

          <input
            type="text"
            value={subcategory}
            onChange={(e) => setSubcategory(e.target.value)}
            placeholder="Subcategory (optional)"
            list="quick-links-subcategories"
            className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          />
          <datalist id="quick-links-subcategories">
            {addSubcategoryOptions.map((sub) => (
              <option key={sub} value={sub} />
            ))}
          </datalist>

          <button
            type="submit"
            disabled={!label.trim() || !url.trim() || adding}
            className="px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors"
          >
            {adding ? "Adding..." : "Add"}
          </button>
        </div>
      </form>

      <div className="flex items-center gap-2 mb-4 flex-wrap">
        <button
          onClick={() => setCategoryFilter("all")}
          className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors ${
            categoryFilter === "all"
              ? "bg-gray-800 text-white border-gray-800"
              : "bg-white text-gray-600 border-gray-300 hover:border-gray-400"
          }`}
        >
          All
        </button>
        {categories.map((cat) => (
          <button
            key={cat}
            onClick={() => setCategoryFilter(cat)}
            className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors ${
              categoryFilter === cat
                ? "bg-gray-800 text-white border-gray-800"
                : "bg-white text-gray-600 border-gray-300 hover:border-gray-400"
            }`}
          >
            {cat}
          </button>
        ))}
        <button
          onClick={() => setCategoryFilter("__uncategorized__")}
          className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors ${
            categoryFilter === "__uncategorized__"
              ? "bg-gray-800 text-white border-gray-800"
              : "bg-white text-gray-600 border-gray-300 hover:border-gray-400"
          }`}
        >
          Uncategorized
        </button>
      </div>

      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
        {filteredLinks.length === 0 ? (
          <div className="text-center py-12 text-gray-500">
            <div className="text-4xl mb-3">🔗</div>
            <p className="text-lg">
              {links.length === 0 ? "No quick links yet" : "No matching quick links"}
            </p>
            <p className="text-sm mt-1">
              {links.length === 0 ? "Add your first link above" : "Try changing the filter"}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-gray-200">
            {groupedLinks.map((categoryGroup) => (
              <div key={categoryGroup.categoryName} className="px-4 py-3">
                <h3 className="text-sm font-semibold text-gray-900 mb-2">
                  {categoryGroup.categoryName}
                </h3>

                <div className="space-y-3">
                  {categoryGroup.subgroups.map((subcategoryGroup) => (
                    <div key={`${categoryGroup.categoryName}-${subcategoryGroup.subcategoryName}`}>
                      <h4 className="text-xs font-medium text-gray-500 ml-3 mb-1">
                        {subcategoryGroup.subcategoryName}
                      </h4>

                      <div className="ml-3 border-l border-gray-200">
                        {subcategoryGroup.links.map((link) => {
                          const isEditing = editingId === link.id;
                          const editSubcategoryOptions = editCategory.trim()
                            ? subcategoriesFor(editCategory.trim())
                            : subcategories;

                          return (
                            <div key={link.id} className="px-3 py-2">
                              {isEditing ? (
                                <div className="space-y-2">
                                  <div className="flex gap-2">
                                    <input
                                      type="text"
                                      value={editLabel}
                                      onChange={(e) => setEditLabel(e.target.value)}
                                      className="flex-1 px-3 py-1.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                                      autoFocus
                                    />
                                    <input
                                      type="url"
                                      value={editUrl}
                                      onChange={(e) => setEditUrl(e.target.value)}
                                      className="flex-1 px-3 py-1.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                                    />
                                  </div>
                                  <div className="flex gap-2">
                                    <input
                                      type="text"
                                      value={editCategory}
                                      onChange={(e) => setEditCategory(e.target.value)}
                                      placeholder="Category (optional)"
                                      list="quick-links-edit-categories"
                                      className="flex-1 px-3 py-1.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                                    />
                                    <datalist id="quick-links-edit-categories">
                                      {categories.map((cat) => (
                                        <option key={cat} value={cat} />
                                      ))}
                                    </datalist>

                                    <input
                                      type="text"
                                      value={editSubcategory}
                                      onChange={(e) =>
                                        setEditSubcategory(e.target.value)
                                      }
                                      placeholder="Subcategory (optional)"
                                      list="quick-links-edit-subcategories"
                                      className="flex-1 px-3 py-1.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                                    />
                                    <datalist id="quick-links-edit-subcategories">
                                      {editSubcategoryOptions.map((sub) => (
                                        <option key={sub} value={sub} />
                                      ))}
                                    </datalist>
                                  </div>
                                  <div className="flex gap-2">
                                    <button
                                      onClick={saveEdit}
                                      disabled={
                                        !editLabel.trim() || !editUrl.trim() || saving
                                      }
                                      className="px-3 py-1 text-xs font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors"
                                    >
                                      {saving ? "Saving..." : "Save"}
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
                                <div
                                  onClick={() => window.electronAPI.openExternal(link.url)}
                                  className="flex items-start gap-3 rounded-lg px-2 py-2 cursor-pointer hover:bg-gray-50 transition-colors"
                                >
                                  <span className="text-base leading-5">🔗</span>
                                  <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-2 flex-wrap">
                                      <span className="text-sm font-medium text-gray-900">
                                        {link.label}
                                      </span>
                                      {link.category && (
                                        <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-gray-100 text-gray-700">
                                          {link.category}
                                        </span>
                                      )}
                                      {link.subcategory && (
                                        <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-blue-50 text-blue-600">
                                          {link.subcategory}
                                        </span>
                                      )}
                                    </div>
                                    <p className="text-xs text-gray-500 font-mono truncate mt-0.5">
                                      {link.url}
                                    </p>
                                  </div>
                                  <div className="flex items-center gap-1 flex-shrink-0">
                                    <button
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        startEdit(link);
                                      }}
                                      className="p-1 text-gray-400 hover:text-blue-600 transition-colors"
                                      title="Edit"
                                    >
                                      ✏️
                                    </button>
                                    <button
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleDelete(link.id);
                                      }}
                                      className="p-1 text-gray-400 hover:text-red-600 transition-colors"
                                      title="Delete"
                                    >
                                      🗑️
                                    </button>
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
