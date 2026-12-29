import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Platform } from 'react-native';
import { useStudentAuth } from '../../theme/StudentAuthContext';
import {
  AchievementSyncPayload,
  PrivacyNameMode,
  StudentAchievementItem,
  StudentAchievementsPayload,
} from './achievementTypes';
import { DinoAchievementCelebrationModal } from './DinoAchievementCelebrationModal';
import { DinoAchievementShareModal } from './DinoAchievementShareModal';

export interface DinoAchievementContextValue {
  achievements: StudentAchievementItem[];
  loading: boolean;
  privacyFirstName: string;
  refreshAchievements: () => Promise<void>;
  syncAndCelebrateNewAchievements: () => Promise<void>;
  openSharePreview: (achievement: StudentAchievementItem) => void;
  openAchievementByKey: (achievementKey: string) => void;
  acquireCelebrationPause: (reason: string) => () => void;
}

const DinoAchievementContext = createContext<DinoAchievementContextValue | null>(null);

function isStudentPortalRoute(): boolean {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return true;
  const p = (window.location?.pathname || '/').toLowerCase();
  return !p.startsWith('/admin') && !p.startsWith('/teacher') && !p.startsWith('/register');
}

export function DinoAchievementProvider({
  apiUrl,
  children,
}: {
  apiUrl: string;
  children: React.ReactNode;
}) {
  const { student, sessionToken, hydrated } = useStudentAuth();
  const [achievements, setAchievements] = useState<StudentAchievementItem[]>([]);
  const [celebrationQueue, setCelebrationQueue] = useState<StudentAchievementItem[]>([]);
  const [privacyFirstName, setPrivacyFirstName] = useState<string>('Champion');
  const [loading, setLoading] = useState(false);

  const [shareTarget, setShareTarget] = useState<StudentAchievementItem | null>(null);
  const [pauseReasons, setPauseReasons] = useState<Record<string, number>>({});

  const pauseCount = useMemo(
    () => Object.values(pauseReasons).reduce((sum, n) => sum + (n > 0 ? 1 : 0), 0),
    [pauseReasons]
  );

  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const acquireCelebrationPause = useCallback((reason: string) => {
    setPauseReasons((prev) => ({ ...prev, [reason]: (prev[reason] || 0) + 1 }));
    return () => {
      setPauseReasons((prev) => {
        const nextVal = Math.max(0, (prev[reason] || 1) - 1);
        const copy = { ...prev };
        if (nextVal === 0) delete copy[reason];
        else copy[reason] = nextVal;
        return copy;
      });
    };
  }, []);

  const refreshAchievements = useCallback(async () => {
    if (!sessionToken || !student?.id || !isStudentPortalRoute()) return;
    setLoading(true);
    try {
      const res = await fetch(`${apiUrl}/student/achievements`, {
        headers: { Authorization: `Bearer ${sessionToken}` },
      });
      if (!res.ok) return;
      const data = (await res.json()) as StudentAchievementsPayload;
      if (!mountedRef.current) return;
      setAchievements(data.achievements || []);
      setPrivacyFirstName(data.privacy_first_name || 'Champion');
      setCelebrationQueue((prev) => {
        const byId = new Map<number, StudentAchievementItem>();
        for (const item of prev) byId.set(item.id, item);
        for (const qItem of data.uncelebrated_queue || []) byId.set(qItem.id, qItem);
        return Array.from(byId.values());
      });
    } catch {
      // Non-fatal network guard
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  }, [apiUrl, sessionToken, student?.id]);

  const syncAndCelebrateNewAchievements = useCallback(async () => {
    if (!sessionToken || !student?.id || !isStudentPortalRoute()) return;
    try {
      const res = await fetch(`${apiUrl}/student/achievements/sync`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${sessionToken}` },
      });
      if (!res.ok) return;
      const data = (await res.json()) as AchievementSyncPayload;
      if (!mountedRef.current) return;
      if (data.newly_unlocked_count > 0 || data.uncelebrated_queue.length > 0) {
        await refreshAchievements();
      }
    } catch {
      // ignore non-critical background check
    }
  }, [apiUrl, sessionToken, student?.id, refreshAchievements]);

  // Load verified achievements once on student session hydrate (does NOT block UI startup)
  useEffect(() => {
    if (!hydrated || !sessionToken || !student?.id) {
      setAchievements([]);
      setCelebrationQueue([]);
      setShareTarget(null);
      return;
    }
    const timer = setTimeout(() => {
      void refreshAchievements();
    }, 650);
    return () => clearTimeout(timer);
  }, [hydrated, sessionToken, student?.id, refreshAchievements]);

  const markCelebratedOnServer = useCallback(
    async (achievementId: number) => {
      if (!sessionToken) return;
      try {
        await fetch(`${apiUrl}/student/achievements/${achievementId}/celebrate`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${sessionToken}` },
        });
      } catch {
        // ignore
      }
    },
    [apiUrl, sessionToken]
  );

  const activeCelebration =
    pauseCount === 0 && !shareTarget && isStudentPortalRoute()
      ? celebrationQueue[0] || null
      : null;

  const dismissCurrentCelebration = useCallback(
    (clearAll: boolean) => {
      const cur = celebrationQueue[0];
      if (!cur) return;
      if (clearAll) {
        const toAck = [...celebrationQueue];
        setCelebrationQueue([]);
        toAck.forEach((a) => void markCelebratedOnServer(a.id));
        setAchievements((prev) =>
          prev.map((p) =>
            toAck.some((t) => t.id === p.id) && !p.celebrated_at
              ? { ...p, celebrated_at: new Date().toISOString() }
              : p
          )
        );
      } else {
        void markCelebratedOnServer(cur.id);
        setCelebrationQueue((prev) => prev.slice(1));
        setAchievements((prev) =>
          prev.map((p) =>
            p.id === cur.id && !p.celebrated_at
              ? { ...p, celebrated_at: new Date().toISOString() }
              : p
          )
        );
      }
    },
    [celebrationQueue, markCelebratedOnServer]
  );

  const openSharePreview = useCallback(
    (ach: StudentAchievementItem) => {
      if (!ach.celebrated_at) {
        void markCelebratedOnServer(ach.id);
        setCelebrationQueue((prev) => prev.filter((item) => item.id !== ach.id));
      }
      setShareTarget(ach);
    },
    [markCelebratedOnServer]
  );

  const openAchievementByKey = useCallback(
    (achievementKey: string) => {
      const match = achievements.find((a) => a.achievement_key === achievementKey);
      if (match) {
        openSharePreview(match);
      } else {
        void refreshAchievements();
      }
    },
    [achievements, openSharePreview, refreshAchievements]
  );

  const handleShareLogged = useCallback(
    async (achievementId: number, platform: string, nameMode: PrivacyNameMode) => {
      if (!sessionToken) return;
      try {
        const res = await fetch(`${apiUrl}/student/achievements/${achievementId}/shared`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${sessionToken}`,
          },
          body: JSON.stringify({ platform, name_mode: nameMode }),
        });
        if (res.ok) {
          const payload = await res.json();
          if (payload?.achievement && mountedRef.current) {
            setAchievements((prev) =>
              prev.map((a) => (a.id === achievementId ? payload.achievement : a))
            );
          }
        }
      } catch {
        // ignore telemetry failure
      }
    },
    [apiUrl, sessionToken]
  );

  const ctxValue = useMemo<DinoAchievementContextValue>(
    () => ({
      achievements,
      loading,
      privacyFirstName,
      refreshAchievements,
      syncAndCelebrateNewAchievements,
      openSharePreview,
      openAchievementByKey,
      acquireCelebrationPause,
    }),
    [
      achievements,
      loading,
      privacyFirstName,
      refreshAchievements,
      syncAndCelebrateNewAchievements,
      openSharePreview,
      openAchievementByKey,
      acquireCelebrationPause,
    ]
  );

  return (
    <DinoAchievementContext.Provider value={ctxValue}>
      {children}

      <DinoAchievementCelebrationModal
        visible={Boolean(activeCelebration)}
        achievement={activeCelebration}
        queueRemainingCount={Math.max(0, celebrationQueue.length - 1)}
        onShare={(ach) => openSharePreview(ach)}
        onContinue={() => dismissCurrentCelebration(false)}
        onClose={() => dismissCurrentCelebration(true)}
      />

      <DinoAchievementShareModal
        visible={Boolean(shareTarget)}
        achievement={shareTarget}
        studentFullName={student?.fullName || privacyFirstName}
        studentFirstName={privacyFirstName}
        onShareLogged={(id, plat, mode) => void handleShareLogged(id, plat, mode)}
        onClose={() => setShareTarget(null)}
      />
    </DinoAchievementContext.Provider>
  );
}

export function useAchievementEngine(): DinoAchievementContextValue | null {
  return useContext(DinoAchievementContext);
}

/** Pause automatic celebration popups while actively inside Live Classroom, quizzes, recordings, etc. */
export function useCelebrationPauseGuard(reason: string, active: boolean): void {
  const engine = useAchievementEngine();
  useEffect(() => {
    if (!engine || !active) return;
    return engine.acquireCelebrationPause(reason);
  }, [engine, reason, active]);
}
