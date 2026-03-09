# Changelog

All notable changes to GitHub Assistant will be documented in this file.

## [1.0.0] - 2026-03-09

### Features

- **Dashboard** — Summary cards (open issues, open PRs, total repos), repo breakdowns, and recent activity feed
- **Quick Search** — Search issues and PRs by title or `#number` directly from the dashboard
- **Issues Page** — Full issues list with repo filter, involvement filter (assigned, authored, mentioned), text/number/label search, and sort controls
- **Pull Requests Page** — Full PR list with the same filtering, search, and sort capabilities
- **Notifications Page** — GitHub notifications and CI check run updates with type filters (assigned, mentioned, review requested, CI updates) and show/hide read toggle
- **Settings Page** — Manage repository subscriptions (add with validation, remove) and update PAT
- **Repo Filter Dropdown** — Multi-select dropdown showing full `owner/repo` names, solving duplicate names for forks
- **Plain-text Config File** — Repos stored in `repos.json` (in app userData directory) for easy direct editing; file watcher auto-reloads changes
- **Validate All** — Check all configured repos against the GitHub API from Settings
- **Open Config File** — Open `repos.json` in system text editor from Settings
- **PAT Authentication** — Personal Access Token login with `repo` and `read:user` scopes
- **Notification Polling** — GitHub Notifications API (2 min) + CI Check Runs API (3 min) with smart diffing
- **Auto-refresh** — Data refreshes every 5 minutes with manual refresh button
- **Open in Browser** — All issue/PR/notification links open in the default browser
- **Cross-page Navigation** — Click repo names in dashboard to jump to filtered Issues/PRs pages

### Architecture

- Electron main process handles all GitHub API calls, auth, storage, and notification polling
- React 19 renderer with TailwindCSS v4, react-router-dom (HashRouter)
- IPC bridge via `contextBridge` for secure main↔renderer communication
- `electron-store` v11 (ESM) for encrypted token/auth storage
- Plain-text `repos.json` for repository configuration
