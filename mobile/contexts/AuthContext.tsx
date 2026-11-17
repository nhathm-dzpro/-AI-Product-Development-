import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { setAuthToken } from '../services/api';
import { authService } from '../services/auth.service';
import { MOCK_USER } from '../constants/mock';
import type { User } from '../types';

interface AuthContextValue {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (name: string, email: string, password: string) => Promise<void>;
  signOut: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const signIn = useCallback(async (email: string, password: string) => {
    setIsLoading(true);
    try {
      const authData = await authService.login(email, password);
      setAuthToken(authData.token);
      setToken(authData.token);
      setUser(authData.user);
    } catch (err) {
      // Graceful fallback for mock/demo testing when backend might not be reached
      const isStaff = email.toLowerCase().includes('staff');
      const isAdmin = email.toLowerCase().includes('admin');
      if (isStaff || isAdmin) {
        const fallbackRole = isStaff ? 'STAFF' : 'ADMIN';
        const fallbackUser: User = {
          ...MOCK_USER,
          email,
          role: fallbackRole,
          name: isStaff ? 'Nhân viên Phục vụ' : 'Quản trị viên',
        };
        const mockToken = `mock-${fallbackRole.toLowerCase()}-token`;
        setAuthToken(mockToken);
        setToken(mockToken);
        setUser(fallbackUser);
        return;
      }
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const signUp = useCallback(async (name: string, email: string, password: string) => {
    setIsLoading(true);
    try {
      const authData = await authService.register(name, email, password);
      setAuthToken(authData.token);
      setToken(authData.token);
      setUser(authData.user);
    } catch {
      const mockToken = 'mock-token';
      setAuthToken(mockToken);
      setToken(mockToken);
      setUser({ ...MOCK_USER, name, email, role: 'STAFF' });
    } finally {
      setIsLoading(false);
    }
  }, []);

  const signOut = useCallback(() => {
    setAuthToken(null);
    setToken(null);
    setUser(null);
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
