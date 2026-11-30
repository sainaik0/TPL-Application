import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { authService } from '../services/authService';
import { clearStoredToken, getStoredToken, setStoredToken } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [admin, setAdmin] = useState(null);
  const [loading, setLoading] = useState(true);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [connectionError, setConnectionError] = useState('');

  const bootstrap = useCallback(async () => {
    setLoading(true);
    setConnectionError('');
    try {
      const status = await authService.getSetupStatus();
      setNeedsSetup(Boolean(status.needsSetup));

      const token = getStoredToken();
      if (token && !status.needsSetup) {
        const res = await authService.me();
        setAdmin(res.admin);
      } else {
        setAdmin(null);
      }
    } catch (err) {
      clearStoredToken();
      setAdmin(null);
      setConnectionError(err.message || 'Unable to reach backend database.');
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
    setAdmin(res.admin);
    setNeedsSetup(false);
    setConnectionError('');
    return res.admin;
  };

  const setupInitialAdmin = async ({ username, fullName, password }) => {
    const res = await authService.setupInitialAdmin({ username, fullName, password });
    setStoredToken(res.token, true);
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
