import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut as firebaseSignOut } from 'firebase/auth';
import { auth, googleAuthProvider } from './firebase.ts';
import type { AuthUser, PatientRecord } from './types.ts';

interface AuthContextValue {
  user: AuthUser | null;
  patient: PatientRecord | null;
  token: string | null;
  loading: boolean;
  setLocalSession: (token: string, user: AuthUser) => void;
  loginWithGoogle: () => Promise<AuthUser>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  apiFetch: <T>(url: string, options?: RequestInit) => Promise<T>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [patient, setPatient] = useState<PatientRecord | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  const apiFetch = useCallback(
    async <T,>(url: string, options: RequestInit = {}, overrideToken?: string): Promise<T> => {
      const headers = new Headers(options.headers || {});
      const activeToken = overrideToken ?? token;
      if (activeToken) {
        headers.set('Authorization', `Bearer ${activeToken}`);
      }
      if (options.body && !headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json');
      }

      const res = await fetch(url, { ...options, headers });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || `Request failed (${res.status})`);
      }
      return data as T;
    },
    [token]
  );

  const fetchMe = useCallback(async (activeToken: string) => {
    const res = await fetch('/api/auth/me', {
      headers: { Authorization: `Bearer ${activeToken}` },
    });
    if (!res.ok) {
      throw new Error('Session expired');
    }
    const data = await res.json();
    setUser(data.user);
    setPatient(data.patient ?? null);
    return data.user as AuthUser;
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser) {
        try {
          const idToken = await fbUser.getIdToken();
          setToken(idToken);
          await fetchMe(idToken);
        } catch {
          setToken(null);
          setUser(null);
          setPatient(null);
        }
      }
      setLoading(false);
    });
    return () => unsubscribe();
  }, [fetchMe]);

  const setLocalSession = useCallback(
    (newToken: string, newUser: AuthUser) => {
      setToken(newToken);
      setUser(newUser);
      void fetchMe(newToken).catch(() => {
        // Ignore background refresh error right after login
      });
    },
    [fetchMe]
  );

  const loginWithGoogle = useCallback(async (): Promise<AuthUser> => {
    const cred = await signInWithPopup(auth, googleAuthProvider);
    const idToken = await cred.user.getIdToken();
    setToken(idToken);
    const syncedUser = await fetchMe(idToken);
    return syncedUser;
  }, [fetchMe]);

  const logout = useCallback(async () => {
    setToken(null);
    setUser(null);
    setPatient(null);
    if (auth.currentUser) {
      await firebaseSignOut(auth);
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!token) return;
    await fetchMe(token);
  }, [fetchMe, token]);

  return (
    <AuthContext.Provider
      value={{
        user,
        patient,
        token,
        loading,
        setLocalSession,
        loginWithGoogle,
        logout,
        refreshProfile,
        apiFetch,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
