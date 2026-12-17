import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';

interface StoredAdminSession {
  token: string;
  username: string;
  expiresAt: number | null;
}

export interface AdminAuthContextValue {
  adminToken: string | null;
  adminUsername: string | null;
  hydrated: boolean;
  adminNotice: string | null;
  clearAdminNotice: () => void;
  signInAdmin: (
    apiUrl: string,
    username: string,
    password: string
  ) => Promise<{ ok: boolean; error?: string }>;
  signOutAdmin: (apiUrl?: string) => Promise<void>;
  handleAdminUnauthorized: (reason?: string) => void;
}

const ADMIN_STORAGE_KEY = 'dinospeak_admin_session_v1';
let memoryAdminSession: StoredAdminSession | null = null;

function readStoredAdminSession(): StoredAdminSession | null {
  if (Platform.OS === 'web' && typeof window !== 'undefined' && window.sessionStorage) {
    try {
      const raw = window.sessionStorage.getItem(ADMIN_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as StoredAdminSession;
      if (!parsed || typeof parsed.token !== 'string' || typeof parsed.username !== 'string') {
        return null;
      }
      if (parsed.expiresAt && Date.now() >= parsed.expiresAt) {
        window.sessionStorage.removeItem(ADMIN_STORAGE_KEY);
        return null;
      }
      return parsed;
    } catch {
      return null;
    }
  }
  if (memoryAdminSession?.expiresAt && Date.now() >= memoryAdminSession.expiresAt) {
    memoryAdminSession = null;
  }
  return memoryAdminSession;
}

function writeStoredAdminSession(session: StoredAdminSession | null): void {
  memoryAdminSession = session;
  if (Platform.OS === 'web' && typeof window !== 'undefined' && window.sessionStorage) {
    try {
      if (session) {
        window.sessionStorage.setItem(ADMIN_STORAGE_KEY, JSON.stringify(session));
      } else {
        window.sessionStorage.removeItem(ADMIN_STORAGE_KEY);
      }
    } catch {
      // Ignore storage quota / private-mode errors
    }
  }
}

const AdminAuthContext = createContext<AdminAuthContextValue>({
  adminToken: null,
  adminUsername: null,
  hydrated: true,
  adminNotice: null,
  clearAdminNotice: () => {},
  signInAdmin: async () => ({ ok: false, error: 'AdminAuthProvider not mounted.' }),
  signOutAdmin: async () => {},
  handleAdminUnauthorized: () => {},
});

export function AdminAuthProvider({
  children,
  apiUrl,
}: {
  children: React.ReactNode;
  apiUrl?: string;
}) {
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [adminUsername, setAdminUsername] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [adminNotice, setAdminNotice] = useState<string | null>(null);
  const expiresAtRef = useRef<number | null>(null);

  const clearAdminSession = useCallback((notice: string | null = null) => {
    setAdminToken(null);
    setAdminUsername(null);
    expiresAtRef.current = null;
    writeStoredAdminSession(null);
    if (notice) {
      setAdminNotice(notice);
    }
  }, []);

  const persistAdminSession = useCallback(
    (token: string, username: string, expiresIn?: number | null) => {
      const expiresAt =
        typeof expiresIn === 'number' && expiresIn > 0
          ? Date.now() + expiresIn * 1000
          : expiresAtRef.current;
      expiresAtRef.current = expiresAt ?? null;
      setAdminToken(token);
      setAdminUsername(username);
      setAdminNotice(null);
      writeStoredAdminSession({
        token,
        username,
        expiresAt: expiresAt ?? null,
      });
    },
    []
  );

  useEffect(() => {
    let cancelled = false;
    async function hydrate() {
      const saved = readStoredAdminSession();
      if (!saved) {
        if (!cancelled) setHydrated(true);
        return;
      }
      expiresAtRef.current = saved.expiresAt;
      if (!cancelled) {
        setAdminToken(saved.token);
        setAdminUsername(saved.username);
      }
      if (apiUrl) {
        try {
          const res = await fetch(`${apiUrl}/admin/me`, {
            headers: { Authorization: `Bearer ${saved.token}` },
          });
          if (res.status === 401 || res.status === 403) {
            if (!cancelled) {
              clearAdminSession('Your admin session expired. Please sign in again.');
            }
          }
        } catch {
          // Keep current token on transient offline check
        }
      }
      if (!cancelled) setHydrated(true);
    }
    void hydrate();
    return () => {
      cancelled = true;
    };
  }, [apiUrl, clearAdminSession]);

  const signInAdmin = useCallback(
    async (
      targetApiUrl: string,
      username: string,
      password: string
    ): Promise<{ ok: boolean; error?: string }> => {
      const cleanUser = username.trim();
      if (!cleanUser || !password) {
        return { ok: false, error: 'Enter both admin username and password.' };
      }
      try {
        const res = await fetch(`${targetApiUrl}/admin/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username: cleanUser, password }),
        });
        const body = await res.json().catch(() => null);
        if (!res.ok) {
          return {
            ok: false,
            error:
              body?.error?.message ||
              body?.detail ||
              'Invalid administrator username or password.',
          };
        }
        const token = String(body.access_token || '');
        const resolvedUser = String(body.username || cleanUser);
        const expiresIn = typeof body.expires_in === 'number' ? body.expires_in : null;
        if (!token) {
          return { ok: false, error: 'Invalid authentication response from server.' };
        }
        persistAdminSession(token, resolvedUser, expiresIn);
        return { ok: true };
      } catch {
        return {
          ok: false,
          error: `Unable to reach DinoSpeak server at ${targetApiUrl}.`,
        };
      }
    },
    [persistAdminSession]
  );

  const signOutAdmin = useCallback(
    async (targetApiUrl?: string) => {
      const activeToken = adminToken;
      const urlToUse = targetApiUrl || apiUrl;
      clearAdminSession('You have signed out cleanly.');
      if (activeToken && urlToUse) {
        try {
          await fetch(`${urlToUse}/admin/logout`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${activeToken}` },
          });
        } catch {
          // Best-effort revocation
        }
      }
    },
    [adminToken, apiUrl, clearAdminSession]
  );

  const handleAdminUnauthorized = useCallback(
    (reason?: string) => {
      clearAdminSession(reason || 'Your admin session expired. Please sign in again.');
    },
    [clearAdminSession]
  );

  return (
    <AdminAuthContext.Provider
      value={{
        adminToken,
        adminUsername,
        hydrated,
        adminNotice,
        clearAdminNotice: () => setAdminNotice(null),
        signInAdmin,
        signOutAdmin,
        handleAdminUnauthorized,
      }}
    >
      {children}
    </AdminAuthContext.Provider>
  );
}

export function useAdminAuth(): AdminAuthContextValue {
  return useContext(AdminAuthContext);
}
