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

export type TodoPriority = "low" | "medium" | "high";

export interface TodoLinkedItem {
  url: string;
  repo: string;
  number: number;
  type: "issue" | "pr";
}

export interface TodoItem {
  id: string;
  title: string;
  description: string;
  priority: TodoPriority;
  done: boolean;
  createdAt: string;
  linked?: TodoLinkedItem;
}

export type DashboardListRole = "author" | "assignee" | "reviewer" | "mentioned" | "any";
export type DashboardListType = "issues" | "pulls" | "both";

export interface DashboardList {
  id: string;
  label: string;
  repo: string;
  role: DashboardListRole;
  type: DashboardListType;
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
      // Todos
      getTodos: () => Promise<ApiResponse<TodoItem[]>>;
      addTodo: (title: string, description: string, priority: TodoPriority, linked?: TodoLinkedItem) => Promise<ApiResponse<TodoItem>>;
      toggleTodo: (id: string) => Promise<{ success: boolean; error?: string }>;
      updateTodo: (id: string, updates: Partial<Pick<TodoItem, "title" | "description" | "priority">>) => Promise<{ success: boolean; error?: string }>;
      deleteTodo: (id: string) => Promise<{ success: boolean; error?: string }>;
      // Dashboard Lists
      getDashboardLists: () => Promise<ApiResponse<DashboardList[]>>;
      addDashboardList: (list: Omit<DashboardList, "id">) => Promise<ApiResponse<DashboardList>>;
      removeDashboardList: (id: string) => Promise<{ success: boolean; error?: string }>;
    };
  }
}
