import { app } from "electron";
import * as fs from "fs";
import * as path from "path";

const CONFIG_FILENAME = "repos.json";

interface ReposConfig {
  repos: string[];
}

function getConfigPath(): string {
  return path.join(app.getPath("userData"), CONFIG_FILENAME);
}

function readConfig(): ReposConfig {
  const configPath = getConfigPath();
  try {
    const raw = fs.readFileSync(configPath, "utf-8");
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed.repos)) {
      return { repos: parsed.repos.filter((r: any) => typeof r === "string") };
    }
    return { repos: [] };
  } catch {
    return { repos: [] };
  }
}

function writeConfig(config: ReposConfig): void {
  const configPath = getConfigPath();
  fs.writeFileSync(configPath, JSON.stringify(config, null, 2), "utf-8");
}

export function getReposConfigPath(): string {
  return getConfigPath();
}

export function getReposFromFile(): string[] {
  return readConfig().repos;
}

export function setReposToFile(repos: string[]): void {
  writeConfig({ repos });
}

/**
 * On first launch, migrate repos from electron-store to repos.json if the file doesn't exist.
 * Pass current repos from electron-store as the argument.
 */
export function migrateIfNeeded(electronStoreRepos: string[]): void {
  const configPath = getConfigPath();
  if (!fs.existsSync(configPath)) {
    writeConfig({ repos: electronStoreRepos });
  }
}

type WatchCallback = (repos: string[]) => void;
let watcher: fs.FSWatcher | null = null;

export function watchReposConfig(callback: WatchCallback): void {
  const configPath = getConfigPath();

  // Ensure the file exists before watching
  if (!fs.existsSync(configPath)) {
    writeConfig({ repos: [] });
  }

  let debounceTimer: NodeJS.Timeout | null = null;

  watcher = fs.watch(configPath, (eventType) => {
    if (eventType === "change") {
      // Debounce: wait 300ms for file writes to settle
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        try {
          const repos = getReposFromFile();
          callback(repos);
        } catch {
          // File may be mid-write; ignore
        }
      }, 300);
    }
  });
}

export function stopWatching(): void {
  if (watcher) {
    watcher.close();
    watcher = null;
  }
}
