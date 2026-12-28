import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';

export interface EquippedAccessory {
  code: string;
  title: string;
  category: string;
  icon_emoji: string;
  visual_key: string;
  color_hex: string;
  image_url?: string | null;
  fit_config?: Record<string, any>;
}

export interface StudentSessionUser {
  id: number;
  fullName: string;
  email?: string | null;
  phoneNumber: string;
  classLevel: number;
  classLabel: string;
  location: string;
  accountStatus?: string;
  lastLoginAt?: string | null;
  totalXp: number;
  coinsBalance: number;
  streakDays: number;
  lessonsCompleted: number;
  lessonsTotal: number;
  practiceCompleted: number;
  practiceTarget: number;
  level: number;
  levelTitle: string;
  unlockedBadgesCount?: number;
  totalBadgesCount?: number;
  equippedAccessories?: EquippedAccessory[];
}

export interface PostRegistrationBanner {
  message: string;
  email?: string;
}

interface StoredStudentSession {
  token: string;
  expiresAt: number | null;
  rememberMe?: boolean;
  student: StudentSessionUser;
}

export interface StudentAuthContextValue {
  sessionToken: string | null;
  student: StudentSessionUser | null;
  hydrated: boolean;
  profileLoading: boolean;
  sessionNotice: string | null;
  postRegistrationBanner: PostRegistrationBanner | null;
  clearSessionNotice: () => void;
  setPostRegistrationBanner: (banner: PostRegistrationBanner | null) => void;
  clearPostRegistrationBanner: () => void;
  signInWithEmail: (
    apiUrl: string,
    email: string,
    password: string,
    rememberMe?: boolean
  ) => Promise<{ ok: boolean; error?: string }>;
  signInWithCredentials: (
    apiUrl: string,
    phoneNumber: string,
    passcode: string,
    rememberMe?: boolean
  ) => Promise<{ ok: boolean; error?: string }>;
  completeStudentProfile: (
    apiUrl: string,
    email: string,
    location?: string
  ) => Promise<{ ok: boolean; error?: string }>;
  updateStudentProfile: (
    apiUrl: string,
    payload: {
      fullName: string;
      email: string;
      phoneNumber: string;
      currentPassword?: string;
    }
  ) => Promise<{ ok: boolean; error?: string }>;
  setRegisteredSession: (payload: {
    token: string;
    expiresIn?: number | null;
    student: Omit<
      StudentSessionUser,
      | 'totalXp'
      | 'coinsBalance'
      | 'streakDays'
      | 'lessonsCompleted'
      | 'lessonsTotal'
      | 'practiceCompleted'
      | 'practiceTarget'
      | 'level'
      | 'levelTitle'
    >;
  }) => void;
  signOut: (apiUrl?: string) => Promise<void>;
  handleUnauthorized: (reason?: string) => void;
  refreshProfile: (apiUrl: string) => Promise<boolean>;
}

const STORAGE_KEY = 'dinospeak_student_session_v1';
let memoryFallbackSession: StoredStudentSession | null = null;

function readStorageCandidate(storage: Storage | undefined): StoredStudentSession | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredStudentSession;
    if (!parsed || typeof parsed.token !== 'string' || !parsed.student) {
      return null;
    }
    if (parsed.expiresAt && Date.now() >= parsed.expiresAt) {
      storage.removeItem(STORAGE_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function readPersistedSession(): StoredStudentSession | null {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    const persistent = readStorageCandidate(window.localStorage);
    if (persistent) return persistent;
    const transient = readStorageCandidate(window.sessionStorage);
    if (transient) return transient;
    return null;
  }
  if (
    memoryFallbackSession?.expiresAt &&
    Date.now() >= memoryFallbackSession.expiresAt
  ) {
    memoryFallbackSession = null;
  }
  return memoryFallbackSession;
}

function writePersistedSession(
  session: StoredStudentSession | null,
  rememberMe = true
): void {
  memoryFallbackSession = session;
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    try {
      if (!session) {
        window.localStorage?.removeItem(STORAGE_KEY);
        window.sessionStorage?.removeItem(STORAGE_KEY);
      } else if (rememberMe) {
        window.localStorage?.setItem(STORAGE_KEY, JSON.stringify(session));
        window.sessionStorage?.removeItem(STORAGE_KEY);
      } else {
        window.sessionStorage?.setItem(STORAGE_KEY, JSON.stringify(session));
        window.localStorage?.removeItem(STORAGE_KEY);
      }
    } catch {
      // Ignore storage quota or private browsing errors cleanly
    }
  }
}

const StudentAuthContext = createContext<StudentAuthContextValue>({
  sessionToken: null,
  student: null,
  hydrated: true,
  profileLoading: false,
  sessionNotice: null,
  postRegistrationBanner: null,
  clearSessionNotice: () => {},
  setPostRegistrationBanner: () => {},
  clearPostRegistrationBanner: () => {},
  signInWithEmail: async () => ({ ok: false, error: 'AuthProvider not mounted.' }),
  signInWithCredentials: async () => ({ ok: false, error: 'AuthProvider not mounted.' }),
  completeStudentProfile: async () => ({ ok: false, error: 'AuthProvider not mounted.' }),
  updateStudentProfile: async () => ({ ok: false, error: 'AuthProvider not mounted.' }),
  setRegisteredSession: () => {},
  signOut: async () => {},
  handleUnauthorized: () => {},
  refreshProfile: async () => false,
});

export function StudentAuthProvider({
  children,
  apiUrl,
}: {
  children: React.ReactNode;
  apiUrl?: string;
}) {
  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const [student, setStudent] = useState<StudentSessionUser | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [profileLoading, setProfileLoading] = useState(false);
  const [sessionNotice, setSessionNotice] = useState<string | null>(null);
  const [postRegistrationBanner, setPostRegistrationBanner] =
    useState<PostRegistrationBanner | null>(null);
  const expiresAtRef = useRef<number | null>(null);
  const rememberMeRef = useRef<boolean>(true);
  const refreshInFlightRef = useRef<Promise<string | null> | null>(null);

  const clearSessionState = useCallback((notice: string | null = null) => {
    setSessionToken(null);
    setStudent(null);
    expiresAtRef.current = null;
    writePersistedSession(null);
    if (notice) {
      setSessionNotice(notice);
    }
  }, []);

  const persistSessionState = useCallback(
    (
      token: string,
      nextStudent: StudentSessionUser,
      expiresIn?: number | null,
      rememberMeOverride?: boolean
    ) => {
      const expiresAt =
        typeof expiresIn === 'number' && expiresIn > 0
          ? Date.now() + expiresIn * 1000
          : expiresAtRef.current;
      const remember =
        typeof rememberMeOverride === 'boolean'
          ? rememberMeOverride
          : rememberMeRef.current;
      expiresAtRef.current = expiresAt ?? null;
      rememberMeRef.current = remember;
      setSessionToken(token);
      setStudent(nextStudent);
      setSessionNotice(null);
      writePersistedSession(
        {
          token,
          expiresAt: expiresAt ?? null,
          rememberMe: remember,
          student: nextStudent,
        },
        remember
      );
    },
    []
  );

  const attemptSilentRefresh = useCallback(
    async (baseApiUrl: string, currentToken: string): Promise<string | null> => {
      if (refreshInFlightRef.current) {
        return refreshInFlightRef.current;
      }
      const task = (async () => {
        try {
          const qs = rememberMeRef.current ? '?remember_me=true' : '';
          const res = await fetch(`${baseApiUrl}/student/refresh${qs}`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${currentToken}` },
          });
          if (!res.ok) {
            return null;
          }
          const body = await res.json().catch(() => null);
          if (!body?.access_token) return null;
          const nextToken = String(body.access_token);
          const nextExpiresIn = typeof body.expires_in === 'number' ? body.expires_in : null;
          const nextExpiresAt =
            nextExpiresIn && nextExpiresIn > 0
              ? Date.now() + nextExpiresIn * 1000
              : expiresAtRef.current;
          expiresAtRef.current = nextExpiresAt ?? null;
          setSessionToken(nextToken);
          setStudent((prev) => {
            if (!prev) return prev;
            const updated = {
              ...prev,
              classLevel: Number(body.class_level ?? prev.classLevel),
              classLabel: String(body.class_label ?? prev.classLabel),
              fullName: String(body.student_name ?? prev.fullName),
            };
            writePersistedSession(
              {
                token: nextToken,
                expiresAt: nextExpiresAt ?? null,
                rememberMe: rememberMeRef.current,
                student: updated,
              },
              rememberMeRef.current
            );
            return updated;
          });
          return nextToken;
        } catch {
          return null;
        } finally {
          refreshInFlightRef.current = null;
        }
      })();
      refreshInFlightRef.current = task;
      return task;
    },
    []
  );

  const verifyTokenAgainstApi = useCallback(
    async (baseApiUrl: string, token: string): Promise<boolean> => {
      setProfileLoading(true);
      try {
        let activeToken = token;
        let res = await fetch(`${baseApiUrl}/student/me`, {
          headers: { Authorization: `Bearer ${activeToken}` },
        });
        if (res.status === 401) {
          const renewed = await attemptSilentRefresh(baseApiUrl, activeToken);
          if (renewed) {
            activeToken = renewed;
            res = await fetch(`${baseApiUrl}/student/me`, {
              headers: { Authorization: `Bearer ${activeToken}` },
            });
          }
        }
        if (res.status === 401 || res.status === 403) {
          clearSessionState('Your session has expired. Please log in again.');
          return false;
        }
        if (!res.ok) {
          // Never log out on temporary 5xx/network hiccups
          return true;
        }
        const profile = (await res.json()) as {
          id: number;
          full_name: string;
          email?: string | null;
          phone_number: string;
          class_level: number;
          class_label: string;
          location?: string;
          account_status?: string;
          last_login_at?: string | null;
          total_xp?: number;
          coins_balance?: number;
          streak_days?: number;
          lessons_completed?: number;
          lessons_total?: number;
          practice_completed?: number;
          practice_target?: number;
          level?: number;
          level_title?: string;
          unlocked_badges_count?: number;
          total_badges_count?: number;
          equipped_accessories?: EquippedAccessory[];
        };
        persistSessionState(activeToken, {
          id: profile.id,
          fullName: profile.full_name,
          email: profile.email ?? null,
          phoneNumber: profile.phone_number,
          classLevel: profile.class_level,
          classLabel: profile.class_label,
          location: profile.location ?? '',
          accountStatus: profile.account_status ?? 'active',
          lastLoginAt: profile.last_login_at ?? null,
          totalXp: Number(profile.total_xp ?? 0),
          coinsBalance: Number(profile.coins_balance ?? 0),
          streakDays: Number(profile.streak_days ?? 0),
          lessonsCompleted: Number(profile.lessons_completed ?? 0),
          lessonsTotal: Number(profile.lessons_total ?? 0),
          practiceCompleted: Number(profile.practice_completed ?? 0),
          practiceTarget: Number(profile.practice_target ?? 10),
          level: Number(profile.level ?? 1),
          levelTitle: String(profile.level_title ?? 'Hatchling Explorer'),
          unlockedBadgesCount: Number(profile.unlocked_badges_count ?? 0),
          totalBadgesCount: Number(profile.total_badges_count ?? 15),
          equippedAccessories: Array.isArray(profile.equipped_accessories)
            ? profile.equipped_accessories
            : [],
        });

        // Proactively renew token in the background if approaching expiry
        if (
          expiresAtRef.current &&
          expiresAtRef.current - Date.now() < 12 * 3600 * 1000
        ) {
          void attemptSilentRefresh(baseApiUrl, activeToken);
        }
        return true;
      } catch {
        return true;
      } finally {
        setProfileLoading(false);
      }
    },
    [attemptSilentRefresh, clearSessionState, persistSessionState]
  );

  useEffect(() => {
    let cancelled = false;
    async function hydrate() {
      const saved = readPersistedSession();
      if (!saved) {
        if (!cancelled) setHydrated(true);
        return;
      }
      expiresAtRef.current = saved.expiresAt;
      rememberMeRef.current = saved.rememberMe ?? true;
      if (!cancelled) {
        setSessionToken(saved.token);
        setStudent({
          ...saved.student,
          totalXp: Number(saved.student.totalXp ?? 0),
          coinsBalance: Number(saved.student.coinsBalance ?? 0),
          streakDays: Number(saved.student.streakDays ?? 0),
          lessonsCompleted: Number(saved.student.lessonsCompleted ?? 0),
          lessonsTotal: Number(saved.student.lessonsTotal ?? 0),
          practiceCompleted: Number(saved.student.practiceCompleted ?? 0),
          practiceTarget: Number(saved.student.practiceTarget ?? 10),
          level: Number(saved.student.level ?? 1),
          levelTitle: String(saved.student.levelTitle ?? 'Hatchling Explorer'),
        });
      }
      if (apiUrl) {
        await verifyTokenAgainstApi(apiUrl, saved.token);
      }
      if (!cancelled) {
        setHydrated(true);
      }
    }
    void hydrate();
    return () => {
      cancelled = true;
    };
  }, [apiUrl, verifyTokenAgainstApi]);

  const executeAccessLogin = useCallback(
    async (
      targetApiUrl: string,
      payload: Record<string, unknown>,
      rememberMe: boolean
    ): Promise<{ ok: boolean; error?: string }> => {
      try {
        const res = await fetch(`${targetApiUrl}/student/access`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...payload, remember_me: rememberMe }),
        });
        const body = await res.json().catch(() => null);
        if (!res.ok) {
          return {
            ok: false,
            error:
              body?.error?.message ||
              body?.detail ||
              'Invalid email address or password.',
          };
        }
        const token = body.access_token as string;
        const expiresIn = typeof body.expires_in === 'number' ? body.expires_in : null;
        setProfileLoading(true);
        rememberMeRef.current = rememberMe;
        expiresAtRef.current =
          expiresIn && expiresIn > 0 ? Date.now() + expiresIn * 1000 : null;
        persistSessionState(
          token,
          {
            id: Number(body.student_id),
            fullName: String(body.student_name),
            email: body.email ?? null,
            phoneNumber: String(body.phone_number ?? ''),
            classLevel: Number(body.class_level),
            classLabel: String(body.class_label ?? `Class ${body.class_level}`),
            location: String(body.location ?? ''),
            accountStatus: String(body.account_status ?? 'active'),
            lastLoginAt: body.last_login_at ?? null,
            totalXp: 0,
            coinsBalance: 0,
            streakDays: 0,
            lessonsCompleted: 0,
            lessonsTotal: 0,
            practiceCompleted: 0,
            practiceTarget: 10,
            level: 1,
            levelTitle: 'Hatchling Explorer',
          },
          expiresIn,
          rememberMe
        );
        setPostRegistrationBanner(null);
        await verifyTokenAgainstApi(targetApiUrl, token);
        return { ok: true };
      } catch {
        return {
          ok: false,
          error: `Unable to reach DinoSpeak server at ${targetApiUrl}.`,
        };
      }
    },
    [persistSessionState, verifyTokenAgainstApi]
  );

  const signInWithEmail = useCallback(
    async (
      targetApiUrl: string,
      email: string,
      password: string,
      rememberMe = true
    ): Promise<{ ok: boolean; error?: string }> => {
      const cleanedEmail = email.trim().toLowerCase();
      const trimmedPass = password.trim();
      if (!cleanedEmail) {
        return { ok: false, error: 'Enter your registered email address.' };
      }
      if (trimmedPass.length < 4) {
        return { ok: false, error: 'Enter your valid password.' };
      }
      return executeAccessLogin(
        targetApiUrl,
        { email: cleanedEmail, password: trimmedPass },
        rememberMe
      );
    },
    [executeAccessLogin]
  );

  const signInWithCredentials = useCallback(
    async (
      targetApiUrl: string,
      phoneNumber: string,
      passcode: string,
      rememberMe = true
    ): Promise<{ ok: boolean; error?: string }> => {
      const cleaned = phoneNumber.trim();
      const trimmedCode = passcode.trim();
      if (!cleaned) {
        return { ok: false, error: 'Enter your registered email or mobile number.' };
      }
      if (trimmedCode.length < 4) {
        return { ok: false, error: 'Enter your valid password.' };
      }
      const isEmailInput = cleaned.includes('@');
      return executeAccessLogin(
        targetApiUrl,
        isEmailInput
          ? { email: cleaned.toLowerCase(), password: trimmedCode }
          : { phone_number: cleaned, passcode: trimmedCode },
        rememberMe
      );
    },
    [executeAccessLogin]
  );

  const completeStudentProfile = useCallback(
    async (
      targetApiUrl: string,
      email: string,
      location?: string
    ): Promise<{ ok: boolean; error?: string }> => {
      if (!sessionToken) {
        return { ok: false, error: 'Sign in required.' };
      }
      try {
        const res = await fetch(`${targetApiUrl}/student/profile/complete`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${sessionToken}`,
          },
          body: JSON.stringify({
            email: email.trim().toLowerCase(),
            ...(location !== undefined ? { location: location.trim() } : {}),
          }),
        });
        const body = await res.json().catch(() => null);
        if (!res.ok) {
          return {
            ok: false,
            error: body?.error?.message || body?.detail || 'Could not update profile.',
          };
        }
        await verifyTokenAgainstApi(targetApiUrl, sessionToken);
        return { ok: true };
      } catch {
        return { ok: false, error: 'Network error updating profile.' };
      }
    },
    [sessionToken, verifyTokenAgainstApi]
  );

  const updateStudentProfile = useCallback(
    async (
      targetApiUrl: string,
      payload: {
        fullName: string;
        email: string;
        phoneNumber: string;
        currentPassword?: string;
      }
    ): Promise<{ ok: boolean; error?: string }> => {
      if (!sessionToken) {
        return { ok: false, error: 'Sign in required.' };
      }
      try {
        const res = await fetch(`${targetApiUrl}/student/profile`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${sessionToken}`,
          },
          body: JSON.stringify({
            full_name: payload.fullName.trim().replace(/\s+/g, ' '),
            email: payload.email.trim().toLowerCase(),
            phone_number: payload.phoneNumber.trim(),
            ...(payload.currentPassword?.trim()
              ? { current_password: payload.currentPassword.trim() }
              : {}),
          }),
        });
        const body = await res.json().catch(() => null);
        if (!res.ok) {
          return {
            ok: false,
            error:
              body?.error?.message ||
              body?.detail ||
              'Could not update profile details.',
          };
        }
        await verifyTokenAgainstApi(targetApiUrl, sessionToken);
        return { ok: true };
      } catch {
        return { ok: false, error: 'Network error updating profile details.' };
      }
    },
    [sessionToken, verifyTokenAgainstApi]
  );

  const setRegisteredSession = useCallback(
    ({
      token,
      expiresIn,
      student: registeredStudent,
    }: {
      token: string;
      expiresIn?: number | null;
      student: Omit<
        StudentSessionUser,
        | 'totalXp'
        | 'coinsBalance'
        | 'streakDays'
        | 'lessonsCompleted'
        | 'lessonsTotal'
        | 'practiceCompleted'
        | 'practiceTarget'
        | 'level'
        | 'levelTitle'
      >;
    }) => {
      persistSessionState(
        token,
        {
          ...registeredStudent,
          totalXp: 0,
          coinsBalance: 0,
          streakDays: 0,
          lessonsCompleted: 0,
          lessonsTotal: 0,
          practiceCompleted: 0,
          practiceTarget: 10,
          level: 1,
          levelTitle: 'Hatchling Explorer',
        },
        expiresIn,
        true
      );
    },
    [persistSessionState]
  );

  const signOut = useCallback(
    async (targetApiUrl?: string) => {
      const activeToken = sessionToken;
      const urlToUse = targetApiUrl || apiUrl;
      clearSessionState('You have logged out cleanly.');
      if (activeToken && urlToUse) {
        try {
          await fetch(`${urlToUse}/student/logout`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${activeToken}` },
          });
        } catch {
          // Best-effort server token revocation
        }
      }
    },
    [apiUrl, clearSessionState, sessionToken]
  );

  const handleUnauthorized = useCallback(
    (reason?: string) => {
      if (apiUrl && sessionToken) {
        void attemptSilentRefresh(apiUrl, sessionToken).then((renewed) => {
          if (!renewed) {
            clearSessionState(reason || 'Your session expired. Please log in again.');
          }
        });
        return;
      }
      clearSessionState(reason || 'Your session expired. Please log in again.');
    },
    [apiUrl, attemptSilentRefresh, clearSessionState, sessionToken]
  );

  const refreshProfile = useCallback(
    async (targetApiUrl: string): Promise<boolean> => {
      if (!sessionToken) return false;
      return verifyTokenAgainstApi(targetApiUrl, sessionToken);
    },
    [sessionToken, verifyTokenAgainstApi]
  );

  return (
    <StudentAuthContext.Provider
      value={{
        sessionToken,
        student,
        hydrated,
        profileLoading,
        sessionNotice,
        postRegistrationBanner,
        clearSessionNotice: () => setSessionNotice(null),
        setPostRegistrationBanner,
        clearPostRegistrationBanner: () => setPostRegistrationBanner(null),
        signInWithEmail,
        signInWithCredentials,
        completeStudentProfile,
        updateStudentProfile,
        setRegisteredSession,
        signOut,
        handleUnauthorized,
        refreshProfile,
      }}
    >
      {children}
    </StudentAuthContext.Provider>
  );
}

export function useStudentAuth(): StudentAuthContextValue {
  return useContext(StudentAuthContext);
}
