# GitHub Assistant — Copilot Instructions

## Project Overview
This is an Electron + React + TypeScript desktop app that displays GitHub issues, PRs, and notifications across multiple repos. It uses PAT-based authentication and the GitHub REST API via Octokit.

## Architecture
- **Electron main process** (`electron-main/`): All GitHub API calls, auth, storage, notification polling. Compiled with `tsc -p tsconfig.electron.json` into `dist-electron/`.
- **React renderer** (`src/`): UI built with React 19 + TailwindCSS v4 + react-router-dom (HashRouter). Bundled by Vite into `dist/`.
- **IPC bridge**: `preload.ts` exposes `window.electronAPI` via `contextBridge`. All new IPC channels must be registered in preload, have a handler in the main process, and have a type declaration in `src/types/github.ts`.

## Key Patterns

### Adding a new IPC channel
1. Add the `ipcMain.handle("channel:name", ...)` in the appropriate main process file
2. Expose it in `electron-main/preload.ts` via `contextBridge`
3. Add the type signature in `src/types/github.ts` under `window.electronAPI`

### Adding a new page
1. Create the page component in `src/pages/`
2. Add a route in `src/App.tsx`
3. Add a nav item in `src/components/Layout.tsx` (`navItems` array)

### Data flow
- GitHub API calls happen ONLY in the main process (security)
- Renderer requests data via `window.electronAPI.*` IPC calls
- Real-time updates (notifications, auth state) are pushed from main → renderer via `ipcRenderer.on` listeners exposed in preload

### Storage
- `electron-store` v11 (ESM-only) — accessed via async dynamic import in `store.ts`
- All store functions are async (return Promises)
- Encrypted with a static key

## Build & Dev
- `npm run dev` — Starts Vite (renderer) + compiles Electron + launches app
- Renderer has hot-reload; Electron main/preload changes require full restart
- `npx tsc -p tsconfig.electron.json` — Recompile Electron main only
- `npx vite build` — Rebuild renderer only
- `npm run build` — Full production build (renderer + Electron)

## Important Notes
- electron-store v11 is ESM: use dynamic `import()` not `require()`. See `store.ts` for pattern.
- TailwindCSS v4: uses `@import "tailwindcss"` in CSS, configured via `@tailwindcss/vite` plugin (no `tailwind.config.js`).
- Default repos are defined in `store.ts` (`DEFAULT_REPOS`) and used as electron-store defaults.
- Notification polling starts on app launch (if token exists) or after login. Stops on logout.
- CI check run notifications compare previous vs current poll state — the first poll establishes a baseline (no notifications).
