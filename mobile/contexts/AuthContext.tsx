import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { setAuthToken } from '../services/api';
import { authService } from '../services/auth.service';
import { queryClient } from '../lib/query-client';
import { storage } from '../utils/storage';
import type { User } from '../types';

const TOKEN_KEY = 'aln_auth_token';
const USER_KEY = 'aln_auth_user';

interface AuthContextValue {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  signIn: (identifier: string, password: string, rememberMe?: boolean) => Promise<void>;
  signUp: (name: string, email: string, password: string, phone?: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Restore saved JWT session on app/page reload
  useEffect(() => {
    let active = true;
    async function restoreSession() {
      try {
        const [savedToken, savedUserRaw] = await Promise.all([
          storage.getItem(TOKEN_KEY),
          storage.getItem(USER_KEY),
        ]);

        if (!active || !savedToken) {
          return;
        }

        setAuthToken(savedToken);
        setToken(savedToken);

        if (savedUserRaw) {
          try {
            setUser(JSON.parse(savedUserRaw) as User);
          } catch {
            // Ignore malformed cached user JSON
          }
        }

        // Verify token freshness against backend when reachable
        try {
          const freshUser = await authService.me();
          if (active) {
            setUser(freshUser);
            await storage.setItem(USER_KEY, JSON.stringify(freshUser));
          }
        } catch (err: unknown) {
          const message = err instanceof Error ? err.message : '';
          const isAuthRejection =
            message.includes('Unauthorized') ||
            message.includes('Invalid token') ||
            message.includes('User not found');

          if (isAuthRejection && active) {
            setAuthToken(null);
            setToken(null);
            setUser(null);
            await Promise.all([storage.removeItem(TOKEN_KEY), storage.removeItem(USER_KEY)]);
          }
        }
      } finally {
        if (active) setIsLoading(false);
      }
    }

    void restoreSession();
    return () => {
      active = false;
    };
  }, []);

  const persistSession = useCallback(
    async (authTokenValue: string, authUser: User, persistToDisk = true) => {
      setAuthToken(authTokenValue);
      setToken(authTokenValue);
      setUser(authUser);
      if (persistToDisk) {
        await Promise.all([
          storage.setItem(TOKEN_KEY, authTokenValue),
          storage.setItem(USER_KEY, JSON.stringify(authUser)),
        ]);
      } else {
        await Promise.all([storage.removeItem(TOKEN_KEY), storage.removeItem(USER_KEY)]);
      }
    },
    []
  );

  const signIn = useCallback(
    async (identifier: string, password: string, rememberMe = true) => {
      setIsLoading(true);
      try {
        const authData = await authService.login(identifier, password);
        await persistSession(authData.token, authData.user, rememberMe);
      } finally {
        setIsLoading(false);
      }
    },
    [persistSession]
  );

  const signUp = useCallback(
    async (name: string, email: string, password: string, phone?: string) => {
      setIsLoading(true);
      try {
        const authData = await authService.register(name, email, password, phone);
        await persistSession(authData.token, authData.user, true);
      } finally {
        setIsLoading(false);
      }
    },
    [persistSession]
  );

  const signOut = useCallback(async () => {
    setAuthToken(null);
    setToken(null);
    setUser(null);
    queryClient.clear();
    await Promise.all([storage.removeItem(TOKEN_KEY), storage.removeItem(USER_KEY)]);
  }, []);

  const value = useMemo(
    () => ({ user, token, isLoading, signIn, signUp, signOut }),
    [user, token, isLoading, signIn, signUp, signOut]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
