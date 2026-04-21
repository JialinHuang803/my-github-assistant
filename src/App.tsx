import React, { useEffect } from "react";
import {
  HashRouter as Router,
  Routes,
  Route,
} from "react-router-dom";
import { useAuth } from "./hooks/useAuth";
import { useGitHub } from "./hooks/useGitHub";
import { useNotifications } from "./hooks/useNotifications";
import { AuthScreen } from "./components/AuthScreen";
import { Layout } from "./components/Layout";
import { Dashboard } from "./pages/Dashboard";
import { IssuesPage } from "./pages/IssuesPage";
import { PullRequestsPage } from "./pages/PullRequestsPage";
import { SettingsPage } from "./pages/SettingsPage";
import { NotificationsPage } from "./pages/NotificationsPage";
import { TodosPage } from "./pages/TodosPage";
import { QuickLinksPage } from "./pages/QuickLinksPage";

export default function App() {
  const auth = useAuth();
  const github = useGitHub();
  const notifs = useNotifications();

  // Fetch data when logged in
  useEffect(() => {
    if (auth.loggedIn) {
      github.fetchAll();
    }
  }, [auth.loggedIn]);

  if (auth.loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gray-50">
        <div className="animate-spin w-8 h-8 border-2 border-gray-300 border-t-blue-600 rounded-full" />
      </div>
    );
  }

  if (!auth.loggedIn) {
    return (
      <AuthScreen
        onLogin={auth.login}
        loading={auth.loginInProgress}
        error={auth.error}
      />
    );
  }

  return (
    <Router>
      <Routes>
        <Route
          element={
            <Layout
              username={auth.username}
              onLogout={auth.logout}
              onRefresh={github.refresh}
              loading={github.loading}
              lastRefresh={github.lastRefresh}
              unreadCount={notifs.unreadCount}
            />
          }
        >
          <Route
            index
            element={
              <Dashboard
                issues={github.issues}
                pullRequests={github.pullRequests}
                loading={github.loading}
                error={github.error}
              />
            }
          />
          <Route
            path="issues"
            element={
              <IssuesPage
                issues={github.issues}
                loading={github.loading}
                error={github.error}
              />
            }
          />
          <Route
            path="pulls"
            element={
              <PullRequestsPage
                pullRequests={github.pullRequests}
                loading={github.loading}
                error={github.error}
              />
            }
          />
          <Route path="settings" element={<SettingsPage />} />
          <Route
            path="notifications"
            element={
              <NotificationsPage
                notifications={notifs.notifications}
                onDismiss={notifs.dismiss}
                onDismissAll={notifs.dismissAll}
              />
            }
          />
          <Route path="todos" element={<TodosPage />} />
          <Route path="quicklinks" element={<QuickLinksPage />} />
        </Route>
      </Routes>
    </Router>
  );
}
