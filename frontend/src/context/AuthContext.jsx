import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { authService } from '../services/authService';
import {
  clearStoredToken,
  getCachedAdmin,
  getStoredToken,
  isNetworkError,
  setCachedAdmin,
  setStoredToken,
} from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [admin, setAdmin] = useState(() => (getStoredToken() ? getCachedAdmin() : null));
  const [loading, setLoading] = useState(true);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [connectionError, setConnectionError] = useState('');

  const bootstrap = useCallback(async () => {
    setLoading(true);
    setConnectionError('');
    const token = getStoredToken();
    const cachedAdmin = getCachedAdmin();

    // If completely offline and already signed in, preserve offline admin session
    if (typeof navigator !== 'undefined' && navigator.onLine === false && token && cachedAdmin) {
      setAdmin(cachedAdmin);
      setNeedsSetup(false);
      setLoading(false);
      return;
    }

    try {
      const status = await authService.getSetupStatus();
      setNeedsSetup(Boolean(status.needsSetup));

      if (token && !status.needsSetup) {
        const res = await authService.me();
        setAdmin(res.admin);
        setCachedAdmin(res.admin, Boolean(localStorage.getItem('tpl_token')));
      } else {
        setAdmin(null);
      }
    } catch (err) {
      if (isNetworkError(err) && token && cachedAdmin) {
        // Offline fallback: stay logged in with cached admin profile
        setAdmin(cachedAdmin);
        setNeedsSetup(false);
        setConnectionError('');
      } else {
        if (err?.status === 401) {
          clearStoredToken();
        }
        setAdmin(null);
        setConnectionError(err.message || 'Unable to reach backend database.');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    bootstrap();
  }, [bootstrap]);

  const login = async ({ username, password, keepSignedIn }) => {
    const res = await authService.login({ username, password, keepSignedIn });
    setStoredToken(res.token, keepSignedIn);
    setCachedAdmin(res.admin, keepSignedIn);
    setAdmin(res.admin);
    setNeedsSetup(false);
    setConnectionError('');
    return res.admin;
  };

  const setupInitialAdmin = async ({ username, fullName, password }) => {
    const res = await authService.setupInitialAdmin({ username, fullName, password });
    setStoredToken(res.token, true);
    setCachedAdmin(res.admin, true);
    setAdmin(res.admin);
    setNeedsSetup(false);
    setConnectionError('');
    return res.admin;
  };

  const logout = () => {
    clearStoredToken();
    setAdmin(null);
  };

  return (
    <AuthContext.Provider
      value={{
        admin,
        loading,
        needsSetup,
        connectionError,
        isAuthenticated: Boolean(admin),
        login,
        setupInitialAdmin,
        logout,
        refreshAuth: bootstrap,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
