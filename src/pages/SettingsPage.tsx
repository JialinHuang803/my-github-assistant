import React, { useState, useEffect } from "react";
import { useDashboardLists } from "../hooks/useDashboardLists";
import { useSync } from "../hooks/useSync";
import type { DashboardListRole, DashboardListType, NativeNotifPrefs, NotificationType } from "../types/github";

const ROLE_OPTIONS: { value: DashboardListRole; label: string }[] = [
  { value: "any", label: "Any involvement" },
  { value: "author", label: "Author" },
  { value: "assignee", label: "Assignee" },
  { value: "reviewer", label: "Reviewer" },
  { value: "mentioned", label: "Mentioned" },
];

const TYPE_OPTIONS: { value: DashboardListType; label: string }[] = [
  { value: "both", label: "Issues & PRs" },
  { value: "issues", label: "Issues only" },
  { value: "pulls", label: "PRs only" },
];

export function SettingsPage() {
  const [repos, setRepos] = useState<string[]>([]);
  const [newRepo, setNewRepo] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [configPath, setConfigPath] = useState<string>("");

  // Validation state
  const [validating, setValidating] = useState(false);
  const [validationResults, setValidationResults] = useState<
    Record<string, { valid: boolean; error?: string }>
  >({});

  // PAT update state
  const [newToken, setNewToken] = useState("");
  const [tokenSaving, setTokenSaving] = useState(false);
  const [tokenError, setTokenError] = useState<string | null>(null);
  const [tokenSuccess, setTokenSuccess] = useState<string | null>(null);

  // Dashboard lists
  const dashLists = useDashboardLists();
  const [dlLabel, setDlLabel] = useState("");
  const [dlRepo, setDlRepo] = useState("");
  const [dlRole, setDlRole] = useState<DashboardListRole>("any");
  const [dlType, setDlType] = useState<DashboardListType>("both");
  const [dlHideApproved, setDlHideApproved] = useState(false);
  const [dlAdding, setDlAdding] = useState(false);

  // Cloud sync
  const sync = useSync();

  // Native notification preferences
  const [notifPrefs, setNotifPrefs] = useState<NativeNotifPrefs>({
    enabled: true,
    types: ["assign", "mention", "review_requested", "ci_update"],
  });
  const [notifPrefsLoading, setNotifPrefsLoading] = useState(true);

  const NOTIF_TYPE_OPTIONS: { value: NotificationType; label: string; emoji: string }[] = [
    { value: "assign", label: "Assigned to me", emoji: "👤" },
    { value: "mention", label: "Mentioned", emoji: "💬" },
    { value: "review_requested", label: "Review requested", emoji: "👀" },
    { value: "ci_update", label: "CI/Pipeline updates", emoji: "🔄" },
  ];

  useEffect(() => {
    Promise.all([
      window.electronAPI.getRepos(),
      window.electronAPI.getReposConfigPath(),
    ]).then(([reposRes, pathRes]) => {
      if (reposRes.success && reposRes.data) setRepos(reposRes.data);
      if (pathRes.success && pathRes.data) setConfigPath(pathRes.data);
      setLoading(false);
    });

    window.electronAPI.getNativeNotifPrefs().then((res) => {
      if (res.success && res.data) setNotifPrefs(res.data);
      setNotifPrefsLoading(false);
    });
  }, []);

  // Listen for external config file changes
  useEffect(() => {
    const unsub = window.electronAPI.onReposChanged((updatedRepos) => {
      setRepos(updatedRepos);
      setValidationResults({});
      setSuccess("Repos updated from config file.");
    });
    return unsub;
  }, []);

  const save = async (updated: string[]) => {
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await window.electronAPI.setRepos(updated);
      if (res.success) {
        setRepos(updated);
        setSuccess("Saved. Refresh data to see changes.");
      } else {
        setError(res.error || "Failed to save");
      }
    } catch (err: any) {
      setError(err.message || "Unexpected error");
    } finally {
      setSaving(false);
    }
  };

  const addRepo = async () => {
    if (saving) return;
    const trimmed = newRepo.trim();
    if (!trimmed) return;

    if (!/^[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+$/.test(trimmed)) {
      setError("Format must be owner/repo (e.g. Azure/azure-sdk-for-js)");
      return;
    }

    if (repos.includes(trimmed)) {
      setError("This repository is already in the list");
      return;
    }

    setSaving(true);
    setError(null);
    setSuccess(null);

    try {
      const validation = await window.electronAPI.validateRepo(trimmed);
      if (!validation.success) {
        setError(validation.error || "Invalid repository");
        return;
      }

      const updated = [...repos, trimmed];
      const res = await window.electronAPI.setRepos(updated);
      if (res.success) {
        setRepos(updated);
        setNewRepo("");
        setSuccess("Repository added. Refresh data to see changes.");
      } else {
        setError(res.error || "Failed to save");
      }
    } catch (err: any) {
      setError(err.message || "Unexpected error");
    } finally {
      setSaving(false);
    }
  };

  const removeRepo = async (repo: string) => {
    const updated = repos.filter((r) => r !== repo);
    await save(updated);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      addRepo();
    }
  };

  const validateAll = async () => {
    if (validating) return;
    setValidating(true);
    setValidationResults({});
    const results: Record<string, { valid: boolean; error?: string }> = {};
    for (const repo of repos) {
      try {
        const res = await window.electronAPI.validateRepo(repo);
        results[repo] = res.success
          ? { valid: true }
          : { valid: false, error: res.error || "Invalid" };
      } catch (err: any) {
        results[repo] = { valid: false, error: err.message || "Error" };
      }
      // Update progressively
      setValidationResults({ ...results });
    }
    setValidating(false);
  };

  const openConfig = async () => {
    await window.electronAPI.openReposConfig();
  };

  const updateToken = async () => {
    if (tokenSaving) return;
    const trimmed = newToken.trim();
    if (!trimmed) return;

    setTokenSaving(true);
    setTokenError(null);
    setTokenSuccess(null);

    try {
      const res = await window.electronAPI.updateToken(trimmed);
      if (res.success) {
        setNewToken("");
        setTokenSuccess(`Token updated. Signed in as @${res.username}`);
      } else {
        setTokenError(res.error || "Invalid token");
      }
    } catch (err: any) {
      setTokenError(err.message || "Unexpected error");
    } finally {
      setTokenSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="animate-spin w-6 h-6 border-2 border-gray-300 border-t-blue-600 rounded-full" />
      </div>
    );
  }

  return (
    <div className="p-6 max-w-3xl">
      <h2 className="text-xl font-bold text-gray-900 mb-6">Settings</h2>

      {error && (
        <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          {error}
        </div>
      )}
      {success && (
        <div className="mb-4 p-3 bg-green-50 border border-green-200 rounded-lg text-sm text-green-700">
          {success}
        </div>
      )}

      {/* Repositories */}
      <div className="bg-white rounded-lg border border-gray-200 p-5">
        <div className="flex items-center justify-between mb-1">
          <h3 className="text-sm font-semibold text-gray-700">
            Repositories
          </h3>
          <div className="flex gap-2">
            <button
              onClick={validateAll}
              disabled={validating || repos.length === 0}
              className="px-3 py-1 text-xs font-medium text-blue-600 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 disabled:opacity-50 transition-colors"
            >
              {validating ? "Validating..." : "Validate All"}
            </button>
            <button
              onClick={openConfig}
              className="px-3 py-1 text-xs font-medium text-gray-600 bg-gray-50 border border-gray-200 rounded-lg hover:bg-gray-100 transition-colors"
            >
              Open Config File
            </button>
          </div>
        </div>
        <p className="text-xs text-gray-400 mb-1">
          Issues and pull requests will be fetched from these repositories.
        </p>
        {configPath && (
          <p className="text-[11px] text-gray-300 mb-4 font-mono break-all">
            Config: {configPath}
          </p>
        )}

        {/* Current repos */}
        <div className="space-y-2 mb-4">
          {repos.map((repo) => (
            <div
              key={repo}
              className="flex items-center justify-between px-3 py-2 bg-gray-50 rounded-lg"
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-sm">📦</span>
                <a
                  onClick={() =>
                    window.electronAPI.openExternal(
                      `https://github.com/${repo}`
                    )
                  }
                  className="text-sm text-blue-600 hover:underline cursor-pointer font-mono truncate"
                >
                  {repo}
                </a>
                {validationResults[repo] && (
                  <span
                    className={`text-xs flex-shrink-0 ${
                      validationResults[repo].valid
                        ? "text-green-600"
                        : "text-red-500"
                    }`}
                    title={validationResults[repo].error || "Valid"}
                  >
                    {validationResults[repo].valid
                      ? "✅"
                      : `❌ ${validationResults[repo].error}`}
                  </span>
                )}
              </div>
              <button
                onClick={() => removeRepo(repo)}
                disabled={saving}
                className="text-xs text-red-500 hover:text-red-700 disabled:opacity-50 flex-shrink-0 ml-2"
              >
                Remove
              </button>
            </div>
          ))}
          {repos.length === 0 && (
            <p className="text-sm text-gray-400 py-2">
              No repositories configured. Add one below.
            </p>
          )}
        </div>

        {/* Add repo */}
        <div className="flex gap-2">
          <input
            type="text"
            value={newRepo}
            onChange={(e) => {
              setNewRepo(e.target.value);
              setError(null);
              setSuccess(null);
            }}
            onKeyDown={handleKeyDown}
            placeholder="owner/repo (e.g. Azure/azure-sdk-for-js)"
            className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 font-mono"
            disabled={saving}
          />
          <button
            onClick={addRepo}
            disabled={saving || !newRepo.trim()}
            className="px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors"
          >
            {saving ? "Validating..." : "Add"}
          </button>
        </div>
      </div>

      {/* Dashboard Lists */}
      <div className="bg-white rounded-lg border border-gray-200 p-5 mt-6">
        <h3 className="text-sm font-semibold text-gray-700 mb-1">
          Dashboard Lists
        </h3>
        <p className="text-xs text-gray-400 mb-4">
          Configure which lists appear as tabs on the Dashboard. Each list filters by repository and your role.
        </p>

        {/* Current lists */}
        <div className="space-y-2 mb-4">
          {dashLists.lists.map((list) => (
            <div
              key={list.id}
              className="flex items-center justify-between px-3 py-2 bg-gray-50 rounded-lg"
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-sm">📌</span>
                <span className="text-sm font-medium text-gray-900 truncate">
                  {list.label}
                </span>
                <span className="text-xs text-gray-400 font-mono">
                  {list.repo}
                </span>
                <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-blue-100 text-blue-700">
                  {list.role}
                </span>
                <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-gray-100 text-gray-600">
                  {list.type === "both" ? "issues & PRs" : list.type === "issues" ? "issues" : "PRs"}
                </span>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0 ml-2">
                {list.type !== "issues" && (
                  <button
                    onClick={() => dashLists.updateList(list.id, { hideApproved: !list.hideApproved })}
                    className={`text-xs px-2 py-0.5 rounded transition-colors ${
                      list.hideApproved
                        ? "bg-green-100 text-green-700 hover:bg-green-200"
                        : "bg-gray-100 text-gray-500 hover:bg-gray-200"
                    }`}
                    title={list.hideApproved ? "Showing: hiding approved PRs" : "Click to hide approved PRs"}
                  >
                    {list.hideApproved ? "✓ Hide approved" : "Hide approved"}
                  </button>
                )}
                <button
                  onClick={() => dashLists.removeList(list.id)}
                  className="text-xs text-red-500 hover:text-red-700"
                >
                  Remove
                </button>
              </div>
            </div>
          ))}
          {dashLists.lists.length === 0 && (
            <p className="text-sm text-gray-400 py-2">
              No dashboard lists configured. Add one below to see it as a tab on the Dashboard.
            </p>
          )}
        </div>

        {/* Add list form */}
        <div className="space-y-2">
          <div className="flex gap-2">
            <input
              type="text"
              value={dlLabel}
              onChange={(e) => setDlLabel(e.target.value)}
              placeholder="Label (e.g. My SDK PRs)"
              className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <select
              value={dlRepo}
              onChange={(e) => setDlRepo(e.target.value)}
              className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">Select repo...</option>
              {repos.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>
          <div className="flex gap-2">
            <select
              value={dlRole}
              onChange={(e) => setDlRole(e.target.value as DashboardListRole)}
              className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              {ROLE_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
            <select
              value={dlType}
              onChange={(e) => setDlType(e.target.value as DashboardListType)}
              className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              {TYPE_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
            <button
              onClick={async () => {
                if (!dlLabel.trim() || !dlRepo) return;
                setDlAdding(true);
                await dashLists.addList(dlLabel.trim(), dlRepo, dlRole, dlType, dlHideApproved || undefined);
                setDlLabel("");
                setDlRepo("");
                setDlRole("any");
                setDlType("both");
                setDlHideApproved(false);
                setDlAdding(false);
              }}
              disabled={!dlLabel.trim() || !dlRepo || dlAdding}
              className="px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors"
            >
              {dlAdding ? "Adding..." : "Add"}
            </button>
          </div>
          {dlType !== "issues" && (
            <label className="flex items-center gap-2 text-sm text-gray-600 cursor-pointer">
              <input
                type="checkbox"
                checked={dlHideApproved}
                onChange={(e) => setDlHideApproved(e.target.checked)}
                className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
              />
              Hide PRs I've already approved
            </label>
          )}
        </div>
      </div>

      {/* Native Notifications */}
      <div className="bg-white rounded-lg border border-gray-200 p-5 mt-6">
        <h3 className="text-sm font-semibold text-gray-700 mb-1">
          🔔 Desktop Notifications
        </h3>
        <p className="text-xs text-gray-400 mb-4">
          Show native Windows notifications when important GitHub events occur.
        </p>

        {notifPrefsLoading ? (
          <div className="flex items-center gap-2 text-sm text-gray-400">
            <span className="animate-spin inline-block w-3.5 h-3.5 border-2 border-gray-300 border-t-blue-600 rounded-full" />
            Loading...
          </div>
        ) : (
          <div className="space-y-3">
            {/* Master toggle */}
            <label className="flex items-center justify-between cursor-pointer">
              <span className="text-sm text-gray-700 font-medium">Enable desktop notifications</span>
              <button
                onClick={async () => {
                  const updated = { ...notifPrefs, enabled: !notifPrefs.enabled };
                  setNotifPrefs(updated);
                  await window.electronAPI.setNativeNotifPrefs(updated);
                }}
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                  notifPrefs.enabled ? "bg-blue-600" : "bg-gray-300"
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                    notifPrefs.enabled ? "translate-x-6" : "translate-x-1"
                  }`}
                />
              </button>
            </label>

            {/* Per-type toggles */}
            {notifPrefs.enabled && (
              <div className="space-y-2 pl-1">
                <p className="text-xs text-gray-400">Notify me when:</p>
                {NOTIF_TYPE_OPTIONS.map((opt) => {
                  const isChecked = notifPrefs.types.includes(opt.value);
                  return (
                    <label key={opt.value} className="flex items-center gap-2 text-sm text-gray-600 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={async () => {
                          const types = isChecked
                            ? notifPrefs.types.filter((t) => t !== opt.value)
                            : [...notifPrefs.types, opt.value];
                          const updated = { ...notifPrefs, types };
                          setNotifPrefs(updated);
                          await window.electronAPI.setNativeNotifPrefs(updated);
                        }}
                        className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                      />
                      <span>{opt.emoji}</span>
                      <span>{opt.label}</span>
                    </label>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Cloud Sync */}
      <div className="bg-white rounded-lg border border-gray-200 p-5 mt-6">
        <h3 className="text-sm font-semibold text-gray-700 mb-1">
          ☁️ Cloud Sync
        </h3>
        <p className="text-xs text-gray-400 mb-4">
          Sync your todos, dashboard lists, and repo configuration across devices using a private GitHub repository.
        </p>

        {sync.error && (
          <div className="mb-3 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
            {sync.error}
          </div>
        )}

        {!sync.status.enabled ? (
          <div>
            <p className="text-sm text-gray-500 mb-3">
              When enabled, a private repository <span className="font-mono text-xs">.github-assistant-sync</span> will be created in your GitHub account to store your settings.
            </p>
            <button
              onClick={sync.enableSync}
              disabled={sync.enabling}
              className="px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors"
            >
              {sync.enabling ? (
                <span className="flex items-center gap-2">
                  <span className="animate-spin inline-block w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full" />
                  Creating sync repository...
                </span>
              ) : (
                "Enable Cloud Sync"
              )}
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex items-center justify-between px-3 py-2 bg-gray-50 rounded-lg">
              <div className="flex items-center gap-2 text-sm">
                <span>📦</span>
                <span className="text-gray-500">Sync repo:</span>
                <span
                  onClick={() => sync.status.repoName && window.electronAPI.openExternal(`https://github.com/${sync.status.repoName}`)}
                  className="text-blue-600 hover:underline cursor-pointer font-mono text-xs"
                >
                  {sync.status.repoName}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs text-gray-400">
                  {sync.status.lastSync
                    ? `Last synced: ${new Date(sync.status.lastSync).toLocaleString()}`
                    : "Never synced"}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={sync.syncNow}
                disabled={sync.syncing}
                className="px-3 py-1.5 text-xs font-medium text-blue-600 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 disabled:opacity-50 transition-colors"
              >
                {sync.syncing ? (
                  <span className="flex items-center gap-1.5">
                    <span className="animate-spin inline-block w-3 h-3 border-2 border-blue-600 border-t-transparent rounded-full" />
                    Syncing...
                  </span>
                ) : (
                  "Sync Now"
                )}
              </button>
              <button
                onClick={sync.disableSync}
                className="px-3 py-1.5 text-xs font-medium text-red-500 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100 transition-colors"
              >
                Disable Sync
              </button>
            </div>

            <p className="text-[11px] text-gray-300">
              Data syncs automatically 5 minutes after your last change, batching rapid edits into a single push. Use "Sync Now" to push immediately. The sync repository will not be deleted when you disable sync.
            </p>
          </div>
        )}
      </div>

      {/* Personal Access Token */}
      <div className="bg-white rounded-lg border border-gray-200 p-5 mt-6">
        <h3 className="text-sm font-semibold text-gray-700 mb-1">
          Personal Access Token
        </h3>
        <p className="text-xs text-gray-400 mb-4">
          Update your GitHub PAT. The token needs <strong>repo</strong> and <strong>read:user</strong> scopes.
        </p>

        {tokenError && (
          <div className="mb-3 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
            {tokenError}
          </div>
        )}
        {tokenSuccess && (
          <div className="mb-3 p-3 bg-green-50 border border-green-200 rounded-lg text-sm text-green-700">
            {tokenSuccess}
          </div>
        )}

        <div className="flex gap-2">
          <input
            type="password"
            value={newToken}
            onChange={(e) => {
              setNewToken(e.target.value);
              setTokenError(null);
              setTokenSuccess(null);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                updateToken();
              }
            }}
            placeholder="ghp_xxxxxxxxxxxxxxxxxxxx"
            className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 font-mono"
            disabled={tokenSaving}
          />
          <button
            onClick={updateToken}
            disabled={tokenSaving || !newToken.trim()}
            className="px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors"
          >
            {tokenSaving ? "Verifying..." : "Update"}
          </button>
        </div>
      </div>
    </div>
  );
}
