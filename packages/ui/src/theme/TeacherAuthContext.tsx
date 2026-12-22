import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { Platform } from 'react-native';

export interface TeacherSessionUser {
  id: number;
  teacher_code?: string;
  username: string;
  email: string;
  full_name: string;
  subject_specialty: string;
  eligible_classes?: number[];
  assigned_classes_label: string;
  board_preference: string;
  phone_number?: string | null;
  photo_url?: string | null;
  bio: string;
  preferred_language: 'en' | 'ta';
  is_active: boolean;
  must_change_password: boolean;
  last_login_at?: string | null;
  created_at?: string | null;
}

interface StoredTeacherSession {
  token: string;
  rememberMe: boolean;
  expiresAt: number | null;
  teacher: TeacherSessionUser;
}

export interface TeacherAuthContextValue {
  teacherToken: string | null;
  teacher: TeacherSessionUser | null;
  hydrated: boolean;
  teacherNotice: string | null;
  clearTeacherNotice: () => void;
  signInTeacher: (
    apiUrl: string,
    identifier: string,
    password: string,
    rememberMe?: boolean
  ) => Promise<{ ok: boolean; error?: string }>;
  signOutTeacher: (apiUrl?: string) => Promise<void>;
  refreshTeacherProfile: (apiUrl: string) => Promise<boolean>;
  updateLocalTeacher: (next: TeacherSessionUser) => void;
  handleTeacherUnauthorized: (reason?: string) => void;
}

const TEACHER_STORAGE_KEY = 'dinospeak_teacher_session_v1';
let memoryTeacherSession: StoredTeacherSession | null = null;

function readStorageCandidate(
  storage: Storage | undefined
): StoredTeacherSession | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(TEACHER_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredTeacherSession;
    if (!parsed || typeof parsed.token !== 'string' || !parsed.teacher) {
      return null;
    }
    if (parsed.expiresAt && Date.now() >= parsed.expiresAt) {
      storage.removeItem(TEACHER_STORAGE_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function readPersistedTeacherSession(): StoredTeacherSession | null {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    const persistent = readStorageCandidate(window.localStorage);
    if (persistent) return persistent;
    const transient = readStorageCandidate(window.sessionStorage);
    if (transient) return transient;
    return null;
  }
  if (
    memoryTeacherSession?.expiresAt &&
    Date.now() >= memoryTeacherSession.expiresAt
  ) {
    memoryTeacherSession = null;
  }
  return memoryTeacherSession;
}

function writePersistedTeacherSession(
  session: StoredTeacherSession | null,
  rememberMe = true
): void {
  memoryTeacherSession = session;
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    try {
      if (!session) {
        window.localStorage?.removeItem(TEACHER_STORAGE_KEY);
        window.sessionStorage?.removeItem(TEACHER_STORAGE_KEY);
      } else if (rememberMe) {
        window.localStorage?.setItem(TEACHER_STORAGE_KEY, JSON.stringify(session));
        window.sessionStorage?.removeItem(TEACHER_STORAGE_KEY);
      } else {
        window.sessionStorage?.setItem(TEACHER_STORAGE_KEY, JSON.stringify(session));
        window.localStorage?.removeItem(TEACHER_STORAGE_KEY);
      }
    } catch {
      // Ignore private browsing or storage quota errors
    }
  }
}

const TeacherAuthContext = createContext<TeacherAuthContextValue>({
  teacherToken: null,
  teacher: null,
  hydrated: true,
  teacherNotice: null,
  clearTeacherNotice: () => {},
  signInTeacher: async () => ({
    ok: false,
    error: 'TeacherAuthProvider not mounted.',
  }),
  signOutTeacher: async () => {},
  refreshTeacherProfile: async () => false,
  updateLocalTeacher: () => {},
  handleTeacherUnauthorized: () => {},
});

export function TeacherAuthProvider({
  children,
  apiUrl,
}: {
  children: React.ReactNode;
  apiUrl?: string;
}) {
  const [teacherToken, setTeacherToken] = useState<string | null>(null);
  const [teacher, setTeacher] = useState<TeacherSessionUser | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [teacherNotice, setTeacherNotice] = useState<string | null>(null);
  const expiresAtRef = useRef<number | null>(null);
  const rememberMeRef = useRef<boolean>(true);

  const clearTeacherSession = useCallback((notice: string | null = null) => {
    setTeacherToken(null);
    setTeacher(null);
    expiresAtRef.current = null;
    writePersistedTeacherSession(null);
    if (notice) {
      setTeacherNotice(notice);
    }
  }, []);

  const persistTeacherState = useCallback(
    (
      token: string,
      nextTeacher: TeacherSessionUser,
      expiresIn?: number | null,
      rememberOverride?: boolean
    ) => {
      const expiresAt =
        typeof expiresIn === 'number' && expiresIn > 0
          ? Date.now() + expiresIn * 1000
          : expiresAtRef.current;
      const remember =
        typeof rememberOverride === 'boolean'
          ? rememberOverride
          : rememberMeRef.current;
      expiresAtRef.current = expiresAt ?? null;
      rememberMeRef.current = remember;
      setTeacherToken(token);
      setTeacher(nextTeacher);
      setTeacherNotice(null);
      writePersistedTeacherSession(
        {
          token,
          rememberMe: remember,
          expiresAt: expiresAt ?? null,
          teacher: nextTeacher,
        },
        remember
      );
    },
    []
  );

  useEffect(() => {
    let cancelled = false;
    async function hydrate() {
      const saved = readPersistedTeacherSession();
      if (!saved) {
        if (!cancelled) setHydrated(true);
        return;
      }
      expiresAtRef.current = saved.expiresAt;
      rememberMeRef.current = saved.rememberMe;
      if (!cancelled) {
        setTeacherToken(saved.token);
        setTeacher(saved.teacher);
      }
      if (apiUrl) {
        try {
          const res = await fetch(`${apiUrl}/teacher/me`, {
            headers: { Authorization: `Bearer ${saved.token}` },
          });
          if (res.status === 401 || res.status === 403) {
            // Try silent refresh if rememberMe is true before clearing
            if (saved.rememberMe) {
              const refRes = await fetch(
                `${apiUrl}/teacher/refresh?remember_me=true`,
                {
                  method: 'POST',
                  headers: { Authorization: `Bearer ${saved.token}` },
                }
              );
              if (refRes.ok) {
                const refBody = await refRes.json().catch(() => null);
                if (!cancelled && refBody?.access_token && refBody?.teacher) {
                  persistTeacherState(
                    refBody.access_token,
                    refBody.teacher,
                    refBody.expires_in,
                    true
                  );
                  setHydrated(true);
                  return;
                }
              }
            }
            if (!cancelled) {
              clearTeacherSession(
                'Your Teacher Portal session expired. Please sign in again.'
              );
            }
          } else if (res.ok) {
            const prof = (await res.json().catch(() => null)) as
              | TeacherSessionUser
              | null;
            if (!cancelled && prof) {
              persistTeacherState(saved.token, prof, null, saved.rememberMe);
            }
          }
        } catch {
          // Preserve cached session during brief offline check
        }
      }
      if (!cancelled) setHydrated(true);
    }
    void hydrate();
    return () => {
      cancelled = true;
    };
  }, [apiUrl, clearTeacherSession, persistTeacherState]);

  const signInTeacher = useCallback(
    async (
      targetApiUrl: string,
      identifier: string,
      password: string,
      rememberMe = false
    ) => {
      try {
        const res = await fetch(`${targetApiUrl}/teacher/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            identifier: identifier.trim(),
            password,
            remember_me: rememberMe,
          }),
        });
        const body = await res.json().catch(() => null);
        if (!res.ok) {
          return {
            ok: false,
            error:
              body?.error?.message ||
              body?.detail ||
              'Invalid email/username or password.',
          };
        }
        persistTeacherState(
          body.access_token,
          body.teacher as TeacherSessionUser,
          body.expires_in,
          rememberMe
        );
        return { ok: true };
      } catch {
        return {
          ok: false,
          error: 'Could not reach DinoSpeak server. Check your connection.',
        };
      }
    },
    [persistTeacherState]
  );

  const signOutTeacher = useCallback(
    async (targetApiUrl?: string) => {
      const tok = teacherToken;
      clearTeacherSession(null);
      if (targetApiUrl && tok) {
        try {
          await fetch(`${targetApiUrl}/teacher/logout`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${tok}` },
          });
        } catch {
          // Token already cleared locally
        }
      }
    },
    [teacherToken, clearTeacherSession]
  );

  const refreshTeacherProfile = useCallback(
    async (targetApiUrl: string) => {
      if (!teacherToken) return false;
      try {
        const res = await fetch(`${targetApiUrl}/teacher/me`, {
          headers: { Authorization: `Bearer ${teacherToken}` },
        });
        if (res.status === 401 || res.status === 403) {
          clearTeacherSession('Session expired. Please sign in again.');
          return false;
        }
        if (!res.ok) return false;
        const prof = (await res.json().catch(() => null)) as
          | TeacherSessionUser
          | null;
        if (!prof) return false;
        persistTeacherState(teacherToken, prof, null, rememberMeRef.current);
        return true;
      } catch {
        return false;
      }
    },
    [teacherToken, clearTeacherSession, persistTeacherState]
  );

  const updateLocalTeacher = useCallback(
    (next: TeacherSessionUser) => {
      if (!teacherToken) return;
      persistTeacherState(teacherToken, next, null, rememberMeRef.current);
    },
    [teacherToken, persistTeacherState]
  );

  const handleTeacherUnauthorized = useCallback(
    (reason?: string) => {
      clearTeacherSession(
        reason || 'Your Teacher Portal session expired. Please sign in again.'
      );
    },
    [clearTeacherSession]
  );

  return (
    <TeacherAuthContext.Provider
      value={{
        teacherToken,
        teacher,
        hydrated,
        teacherNotice,
        clearTeacherNotice: () => setTeacherNotice(null),
        signInTeacher,
        signOutTeacher,
        refreshTeacherProfile,
        updateLocalTeacher,
        handleTeacherUnauthorized,
      }}
    >
      {children}
    </TeacherAuthContext.Provider>
  );
}

export function useTeacherAuth(): TeacherAuthContextValue {
  return useContext(TeacherAuthContext);
}
