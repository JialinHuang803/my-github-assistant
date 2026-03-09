import { useState, useEffect, useCallback } from "react";
import type { AuthStatus } from "../types/github";

export function useAuth() {
  const [authStatus, setAuthStatus] = useState<AuthStatus>({
    loggedIn: false,
    username: null,
  });
  const [loading, setLoading] = useState(true);
  const [loginInProgress, setLoginInProgress] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    window.electronAPI.authStatus().then((status) => {
      setAuthStatus(status);
      setLoading(false);
    });

    const unsubscribe = window.electronAPI.onAuthStateChanged((loggedIn) => {
      if (loggedIn) {
        window.electronAPI.authStatus().then(setAuthStatus);
      } else {
        setAuthStatus({ loggedIn: false, username: null });
      }
      setLoginInProgress(false);
    });

    return () => {
      unsubscribe();
    };
  }, []);

  const login = useCallback(async (token: string) => {
    setLoginInProgress(true);
    setError(null);
    const result = await window.electronAPI.authLogin(token);
    if (!result.success) {
      setError(result.error || "Login failed");
    }
    setLoginInProgress(false);
  }, []);

  const logout = useCallback(async () => {
    await window.electronAPI.authLogout();
  }, []);

  return { ...authStatus, loading, loginInProgress, error, login, logout };
}
