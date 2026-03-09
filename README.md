# GitHub Assistant

A desktop app that aggregates your GitHub issues, pull requests, and notifications across multiple repositories in one place.

Built with **Electron + React + TypeScript + TailwindCSS**.

![Platform: Windows](https://img.shields.io/badge/platform-Windows-blue)

## Features

- **Dashboard** — Summary cards (open issues, open PRs, review requests, drafts), repo breakdown, recent activity
- **Issues** — List all issues you're involved with across repos, with filters for repo, involvement role (author/assignee/mentioned), search by title/number/label, and sort by created/updated
- **Pull Requests** — Same filtering and search capabilities as Issues, plus review status and branch info
- **Notifications** — Real-time polling for assigned, mentioned, review requested, and CI status changes. Filterable by type with read/unread tracking
- **Settings** — Add/remove repos with validation, update your GitHub PAT
- **Cross-repo** — All data is fetched across your configured repositories and presented in a unified view

## Prerequisites

- [Node.js](https://nodejs.org/) v18+
- A GitHub **Personal Access Token** (classic) with `repo` and `read:user` scopes
  - Create one at https://github.com/settings/tokens

## Getting Started

```bash
# Install dependencies
npm install

# Run in development mode (Vite + Electron)
npm run dev
```

On first launch, you'll be prompted to enter your PAT. The token is stored locally with encryption.

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start in dev mode (Vite hot-reload + Electron) |
| `npm run build` | Build renderer and Electron main for production |
| `npm start` | Launch the built app |
| `npm run pack` | Package as Windows `.exe` installer |

## Project Structure

```
github-assistant/
├── electron-main/          # Electron main process (TypeScript)
│   ├── main.ts             # App entry, window management
│   ├── preload.ts          # Context bridge (renderer ↔ main IPC)
│   ├── auth.ts             # PAT authentication + validation
│   ├── ipc.ts              # GitHub API service (issues, PRs, repos)
│   ├── notifications.ts    # Notification polling (GitHub API + CI check runs)
│   └── store.ts            # Persistent storage (electron-store, encrypted)
├── src/                    # React renderer (Vite)
│   ├── App.tsx             # Root component, routing
│   ├── main.tsx            # React entry point
│   ├── index.css           # TailwindCSS import
│   ├── components/
│   │   ├── Layout.tsx      # Sidebar + content shell
│   │   ├── AuthScreen.tsx  # Login screen (PAT input)
│   │   ├── IssueList.tsx   # Issue list items
│   │   ├── PullRequestList.tsx  # PR list items
│   │   ├── RepoFilter.tsx  # Repo toggle buttons
│   │   ├── StatusBadge.tsx # State badges (open/closed/merged/draft)
│   │   └── NotificationPanel.tsx  # Notification slide-out panel
│   ├── hooks/
│   │   ├── useAuth.ts      # Auth state management
│   │   ├── useGitHub.ts    # Issues/PRs data + auto-refresh
│   │   └── useNotifications.ts  # Notification state + IPC subscription
│   ├── pages/
│   │   ├── Dashboard.tsx   # Summary dashboard
│   │   ├── IssuesPage.tsx  # Issues with filters
│   │   ├── PullRequestsPage.tsx  # PRs with filters
│   │   ├── NotificationsPage.tsx # Notifications with type filters
│   │   └── SettingsPage.tsx     # Repos + PAT management
│   └── types/
│       └── github.ts       # Shared TypeScript types + window.electronAPI
├── index.html              # Vite HTML entry
├── vite.config.ts          # Vite config (React + TailwindCSS)
├── tsconfig.json           # TypeScript config (renderer)
├── tsconfig.electron.json  # TypeScript config (Electron main)
└── package.json            # Dependencies + scripts + electron-builder config
```

## Architecture

- **Main process** handles all GitHub API calls (security: no token in renderer), persistent storage, and notification polling
- **Renderer** communicates via IPC through a `contextBridge` preload script
- **Data refresh**: Auto-refreshes every 5 minutes + manual refresh button
- **Notification polling**: GitHub Notifications API every 2 min, CI Check Runs every 3 min
- **Caching**: 2-minute TTL on issues/PRs to minimize API calls (5,000/hr rate limit)

## Tech Stack

- [Electron](https://www.electronjs.org/) — Desktop shell
- [React 19](https://react.dev/) — UI framework
- [Vite](https://vitejs.dev/) — Build tool with HMR
- [TypeScript](https://www.typescriptlang.org/) — Type safety throughout
- [TailwindCSS v4](https://tailwindcss.com/) — Utility-first styling
- [@octokit/rest](https://github.com/octokit/rest.js) — GitHub API client
- [electron-store](https://github.com/sindresorhus/electron-store) — Encrypted local storage
- [react-router-dom](https://reactrouter.com/) — Client-side routing

## Notes

- Changes to `electron-main/` require restarting the app (`Ctrl+C` → `npm run dev`). Only the React renderer has hot-reload.
- The PAT is stored locally with encryption via `electron-store`. It never leaves your machine.
- GitHub API rate limit is 5,000 requests/hour with a PAT — more than sufficient for normal usage.
