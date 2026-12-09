import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authService } from '../services';
import { setUnauthorizedHandler, TOKEN_STORAGE_KEY, USER_STORAGE_KEY } from '../services/api';
import type { AuthUser } from '../types/api';

interface AuthContextValue {
  user: AuthUser | null;
  token: string | null;
  initializing: boolean;
  isAdmin: boolean;
  login: (identifier: string, password: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const ALLOWED_ROLES = new Set(['ADMIN', 'STAFF']);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem(TOKEN_STORAGE_KEY));
  const [user, setUser] = useState<AuthUser | null>(() => {
    try {
      const raw = localStorage.getItem(USER_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as AuthUser) : null;
    } catch {
      return null;
    }
  });
  const [initializing, setInitializing] = useState(true);

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    localStorage.removeItem(USER_STORAGE_KEY);
    setToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setToken(null);
      setUser(null);
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  useEffect(() => {
    let active = true;
    async function verifySession() {
      const savedToken = localStorage.getItem(TOKEN_STORAGE_KEY);
      if (!savedToken) {
        if (active) setInitializing(false);
        return;
      }
      try {
        const me = await authService.me();
        if (!ALLOWED_ROLES.has(me.role)) {
          logout();
        } else if (active) {
          setUser(me);
          setToken(savedToken);
          localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(me));
        }
      } catch {
        logout();
      } finally {
        if (active) setInitializing(false);
      }
    }
    void verifySession();
    return () => {
      active = false;
    };
  }, [logout]);

  const login = useCallback(async (identifier: string, password: string) => {
    const result = await authService.login(identifier, password);
    if (!ALLOWED_ROLES.has(result.user.role)) {
      throw new Error('Tài khoản này không có quyền truy cập trang quản trị & thu ngân.');
    }
    localStorage.setItem(TOKEN_STORAGE_KEY, result.token);
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(result.user));
    setToken(result.token);
    setUser(result.user);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        initializing,
        isAdmin: user?.role === 'ADMIN',
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
