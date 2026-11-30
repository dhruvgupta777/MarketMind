import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { apiClient } from '@/services/api';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
}

type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated' | 'error';

interface AuthContextValue {
  user: AuthUser | null;
  status: AuthStatus;
  sessionError: unknown;
  refreshSession: () => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  signup: (name: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

interface AuthResponse {
  user: AuthUser | null;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [sessionError, setSessionError] = useState<unknown>(null);

  const refreshSession = useCallback(async () => {
    setStatus('loading');
    try {
      const { data } = await apiClient.get<AuthResponse>('/auth/me');
      setUser(data.user);
      setSessionError(null);
      setStatus(data.user ? 'authenticated' : 'unauthenticated');
    } catch (error) {
      setUser(null);
      setSessionError(error);
      setStatus('error');
    }
  }, []);

  useEffect(() => {
    const handleExpiredSession = () => {
      setUser(null);
      setSessionError(null);
      setStatus('unauthenticated');
    };
    window.addEventListener('marketmind:auth-expired', handleExpiredSession);
    void refreshSession();
    return () => window.removeEventListener('marketmind:auth-expired', handleExpiredSession);
  }, [refreshSession]);

  const login = async (email: string, password: string) => {
    const { data } = await apiClient.post<AuthResponse>('/auth/login', { email, password });
    if (!data.user) throw new Error('The server did not return an account after sign-in.');
    setUser(data.user);
    setSessionError(null);
    setStatus('authenticated');
  };

  const signup = async (name: string, email: string, password: string) => {
    const { data } = await apiClient.post<AuthResponse>('/auth/signup', { name, email, password });
    if (!data.user) throw new Error('The server did not return an account after sign-up.');
    setUser(data.user);
    setSessionError(null);
    setStatus('authenticated');
  };

  const logout = async () => {
    await apiClient.post('/auth/logout');
    setUser(null);
    setSessionError(null);
    setStatus('unauthenticated');
  };

  return (
    <AuthContext.Provider value={{ user, status, sessionError, refreshSession, login, signup, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
