export interface GitHubIssue {
  id: number;
  number: number;
  title: string;
  state: string;
  repo: string;
  url: string;
  user: string;
  assignees: string[];
  labels: string[];
  createdAt: string;
  updatedAt: string;
  comments: number;
  involvement: string[];
}

export interface GitHubPullRequest {
  id: number;
  number: number;
  title: string;
  state: string;
  draft: boolean;
  merged: boolean;
  repo: string;
  url: string;
  user: string;
  assignees: string[];
  reviewers: string[];
  labels: string[];
  createdAt: string;
  updatedAt: string;
  head: string;
  base: string;
  involvement: string[];
}

export interface AuthStatus {
  loggedIn: boolean;
  username: string | null;
}

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
}

export type NotificationType = "assign" | "mention" | "review_requested" | "ci_update";

export interface AppNotification {
  id: string;
  type: NotificationType;
  title: string;
  repo: string;
  url: string;
  reason: string;
  time: string;
  read: boolean;
  ciConclusion?: string | null; // success, failure, neutral, cancelled, etc.
}

// Extend Window to include electronAPI
declare global {
  interface Window {
    electronAPI: {
      authLogin: (token: string) => Promise<{ success: boolean; username?: string; error?: string }>;
      authLogout: () => Promise<{ success: boolean }>;
      authStatus: () => Promise<AuthStatus>;
      fetchIssues: () => Promise<ApiResponse<GitHubIssue[]>>;
      fetchPullRequests: () => Promise<ApiResponse<GitHubPullRequest[]>>;
      refresh: () => Promise<{ success: boolean; issues?: GitHubIssue[]; prs?: GitHubPullRequest[] }>;
      openExternal: (url: string) => Promise<void>;
      getRepos: () => Promise<ApiResponse<string[]>>;
      setRepos: (repos: string[]) => Promise<{ success: boolean; error?: string }>;
      validateRepo: (repo: string) => Promise<{ success: boolean; error?: string }>;
      getReposConfigPath: () => Promise<{ success: boolean; data?: string }>;
      openReposConfig: () => Promise<{ success: boolean; error?: string }>;
      updateToken: (token: string) => Promise<{ success: boolean; username?: string; error?: string }>;
      getNotifications: () => Promise<ApiResponse<AppNotification[]>>;
      dismissNotification: (id: string) => Promise<{ success: boolean }>;
      dismissAllNotifications: () => Promise<{ success: boolean }>;
      onAuthStateChanged: (callback: (loggedIn: boolean) => void) => () => void;
      onDeviceCode: (callback: (data: { userCode: string; verificationUri: string }) => void) => () => void;
      onNotificationsUpdate: (callback: (notifications: AppNotification[]) => void) => () => void;
      onReposChanged: (callback: (repos: string[]) => void) => () => void;
    };
  }
}
