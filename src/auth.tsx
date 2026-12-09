import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api, clearSession, readSession, storeSession, UNAUTHORIZED_EVENT, type ProfilePatch } from './api';
import type { User } from './types';

interface AuthValue {
  user: User | null;
  token: string | null;
  ready: boolean;
  login: (username: string, password: string) => Promise<void>;
  register: (input: { username: string; email: string; password: string }) => Promise<void>;
  logout: () => Promise<void>;
  updateProfile: (patch: ProfilePatch) => Promise<void>;
}

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState(() => readSession());
  const [ready, setReady] = useState(false);

  const token = session?.token ?? null;
  const userId = session?.user.id ?? null;

  useEffect(() => {
    if (!token || userId === null) {
      setReady(true);
      return;
    }
    let active = true;
    api
      .me(token, userId)
      .then((current) => {
        if (!active) return;
        const next = { token, user: current };
        storeSession(next);
        setSession(next);
      })
      .catch((cause: unknown) => {
        if (!active) return;
        // Transient failures keep the cached session; a bad token is cleared by the API layer.
        const status = cause instanceof Error && 'status' in cause ? (cause as { status: number }).status : -1;
        if (status === 0 || status === 504) return;
        clearSession();
        setSession(null);
      })
      .finally(() => {
        if (active) setReady(true);
      });
    return () => {
      active = false;
    };
  }, [token, userId]);

  useEffect(() => {
    const onUnauthorized = () => setSession(null);
    window.addEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
  }, []);

  const login = useCallback(async (username: string, password: string) => {
    const next = await api.login(username, password);
    setSession(next);
  }, []);

  const register = useCallback(async (input: { username: string; email: string; password: string }) => {
    const next = await api.register(input);
    setSession(next);
  }, []);

  const logout = useCallback(async () => {
    await api.logout();
    setSession(null);
  }, []);

  const updateProfile = useCallback(
    async (patch: ProfilePatch) => {
      if (!session) throw new Error('You are not signed in.');
      const current = await api.updateProfile(session.token, session.user.id, patch);
      const next = { token: session.token, user: current };
      storeSession(next);
      setSession(next);
    },
    [session],
  );

  const value = useMemo(
    () => ({
      user: session?.user ?? null,
      token: session?.token ?? null,
      ready,
      login,
      register,
      logout,
      updateProfile,
    }),
    [session, ready, login, register, logout, updateProfile],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside AuthProvider');
  return value;
}
