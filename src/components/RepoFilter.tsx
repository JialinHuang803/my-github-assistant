import React, { useState, useRef, useEffect } from "react";

interface RepoFilterProps {
  repos: string[];
  selected: string[];
  onChange: (selected: string[]) => void;
}

export function RepoFilter({ repos, selected, onChange }: RepoFilterProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  // Close on click outside
  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  const allSelected = selected.length === repos.length;
  const noneSelected = selected.length === 0;

  const toggleRepo = (repo: string) => {
    if (selected.includes(repo)) {
      onChange(selected.filter((r) => r !== repo));
    } else {
      onChange([...selected, repo]);
    }
  };

  const toggleAll = () => {
    onChange(allSelected ? [] : [...repos]);
  };

  const label = allSelected
    ? "All repos"
    : noneSelected
    ? "No repos selected"
    : `${selected.length} of ${repos.length} repos`;

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen(!open)}
        className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-gray-300 rounded-lg bg-white hover:bg-gray-50 transition-colors"
      >
        <span className="text-gray-700">{label}</span>
        <svg
          className={`w-3.5 h-3.5 text-gray-400 transition-transform ${open ? "rotate-180" : ""}`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {open && (
        <div className="absolute z-50 mt-1 w-72 bg-white border border-gray-200 rounded-lg shadow-lg py-1">
          {/* Select All / Deselect All */}
          <label className="flex items-center gap-2 px-3 py-1.5 hover:bg-gray-50 cursor-pointer border-b border-gray-100">
            <input
              type="checkbox"
              checked={allSelected}
              onChange={toggleAll}
              className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
            />
            <span className="text-xs font-semibold text-gray-700">
              {allSelected ? "Deselect All" : "Select All"}
            </span>
          </label>

          {/* Repo list */}
          <div className="max-h-60 overflow-y-auto">
            {repos.map((repo) => {
              const isSelected = selected.includes(repo);
              const [owner, name] = repo.split("/");
              return (
                <label
                  key={repo}
                  className="flex items-center gap-2 px-3 py-1.5 hover:bg-gray-50 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={isSelected}
                    onChange={() => toggleRepo(repo)}
                    className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                  />
                  <span className="text-xs text-gray-400 font-mono">{owner}/</span>
                  <span className="text-xs text-gray-800 font-mono font-medium">{name}</span>
                </label>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
