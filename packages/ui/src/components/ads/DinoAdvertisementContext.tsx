import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Linking, Platform } from 'react-native';
import { useStudentAuth } from '../../theme/StudentAuthContext';
import {
  DinoAdvertisementOverlay,
  DisplayAdvertisementItem,
  resolveAdMediaUrl,
} from './DinoAdvertisementOverlay';

export interface StudentAdConfig {
  global_enabled: boolean;
  min_gap_seconds: number;
  display_probability_percent: number;
  max_ads_per_session: number;
  max_ads_per_day: number;
  avoid_consecutive_repeat: boolean;
}

export interface AdFrequencySnapshot {
  lastShownAtMs: number;
  dailyDate: string;
  dailyCount: number;
  sessionCount: number;
  lastAdId: number | null;
}

export type AdTransitionReason =
  | 'page_nav'
  | 'module_open'
  | 'dashboard_return'
  | 'activity_complete'
  | 'screen_transition';

interface EligibleAdsPayload {
  config_version: number;
  config: StudentAdConfig;
  ads: DisplayAdvertisementItem[];
}

export interface DinoAdvertisementContextValue {
  acquireBusyLock: (reason: string) => () => void;
  notifyEligibleTransition: (reason?: AdTransitionReason) => void;
  refreshAdsPool: () => Promise<void>;
  isAdOpen: boolean;
}

const DEFAULT_AD_CONFIG: StudentAdConfig = {
  global_enabled: true,
  min_gap_seconds: 300,
  display_probability_percent: 25,
  max_ads_per_session: 3,
  max_ads_per_day: 5,
  avoid_consecutive_repeat: true,
};

const CLOSE_COOLDOWN_MS = 8000;
const AD_POOL_TTL_MS = 45000;
const AD_LIVE_CHECK_INTERVAL_MS = 4000;

const DinoAdvertisementContext = createContext<DinoAdvertisementContextValue | null>(null);

export function localDateKey(nowMs: number = Date.now()): string {
  const d = new Date(nowMs);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * Pure randomized selection & frequency gate used by the Global Advertisement Engine.
 */
export function selectEligibleRandomAd(params: {
  ads: DisplayAdvertisementItem[];
  config: StudentAdConfig;
  freq: AdFrequencySnapshot;
  nowMs: number;
  lastClosedAtMs: number;
  busyLockCount: number;
  randomValue?: number;
  pickIndexRandom?: number;
}): DisplayAdvertisementItem | null {
  const {
    ads,
    config,
    freq,
    nowMs,
    lastClosedAtMs,
    busyLockCount,
    randomValue = Math.random(),
    pickIndexRandom = Math.random(),
  } = params;

  if (!config.global_enabled) return null;
  if (!ads || ads.length === 0) return null;
  if (busyLockCount > 0) return null;
  if (lastClosedAtMs > 0 && nowMs - lastClosedAtMs < CLOSE_COOLDOWN_MS) return null;

  const todayKey = localDateKey(nowMs);
  const effectiveDaily = freq.dailyDate === todayKey ? freq.dailyCount : 0;
  if (config.max_ads_per_day > 0 && effectiveDaily >= config.max_ads_per_day) return null;
  if (config.max_ads_per_day === 0) return null;

  if (config.max_ads_per_session > 0 && freq.sessionCount >= config.max_ads_per_session) return null;
  if (config.max_ads_per_session === 0) return null;

  if (freq.lastShownAtMs > 0 && config.min_gap_seconds > 0) {
    const gapMs = config.min_gap_seconds * 1000;
    if (nowMs - freq.lastShownAtMs < gapMs) return null;
  }

  const prob = Math.max(0, Math.min(100, config.display_probability_percent));
  if (prob <= 0 || randomValue * 100 >= prob) return null;

  let pool = ads;
  if (config.avoid_consecutive_repeat && ads.length > 1 && freq.lastAdId != null) {
    const filtered = ads.filter((a) => a.id !== freq.lastAdId);
    if (filtered.length > 0) pool = filtered;
  }
  const idx = Math.min(pool.length - 1, Math.max(0, Math.floor(pickIndexRandom * pool.length)));
  return pool[idx] ?? null;
}

function isNonStudentRoutePath(): boolean {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return false;
  const p = (window.location?.pathname || '/').toLowerCase();
  return p.startsWith('/admin') || p.startsWith('/teacher') || p.startsWith('/register');
}

function loadFrequencyState(studentId: number): AdFrequencySnapshot {
  const today = localDateKey();
  const base: AdFrequencySnapshot = {
    lastShownAtMs: 0,
    dailyDate: today,
    dailyCount: 0,
    sessionCount: 0,
    lastAdId: null,
  };
  if (Platform.OS !== 'web' || typeof window === 'undefined') return base;
  try {
    const rawDaily = window.localStorage.getItem(`dinospeak_ad_freq_v1:${studentId}`);
    if (rawDaily) {
      const parsed = JSON.parse(rawDaily);
      base.lastShownAtMs = Number(parsed?.lastShownAtMs || 0);
      base.dailyDate = String(parsed?.dailyDate || today);
      base.dailyCount = base.dailyDate === today ? Number(parsed?.dailyCount || 0) : 0;
      base.lastAdId = typeof parsed?.lastAdId === 'number' ? parsed.lastAdId : null;
    }
    const rawSess = window.sessionStorage.getItem(`dinospeak_ad_sess_v1:${studentId}`);
    if (rawSess) {
      const parsedS = JSON.parse(rawSess);
      base.sessionCount = Number(parsedS?.sessionCount || 0);
    }
  } catch {
    // storage disabled fallback
  }
  return base;
}

function saveFrequencyState(studentId: number, state: AdFrequencySnapshot): void {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      `dinospeak_ad_freq_v1:${studentId}`,
      JSON.stringify({
        lastShownAtMs: state.lastShownAtMs,
        dailyDate: state.dailyDate,
        dailyCount: state.dailyCount,
        lastAdId: state.lastAdId,
      })
    );
    window.sessionStorage.setItem(
      `dinospeak_ad_sess_v1:${studentId}`,
      JSON.stringify({ sessionCount: state.sessionCount })
    );
  } catch {
    // ignore storage quota errors
  }
}

export interface DinoAdvertisementProviderProps {
  apiUrl: string;
  onNavigateInternal?: (routePath: string) => void;
  children: React.ReactNode;
}

export function DinoAdvertisementProvider({
  apiUrl,
  onNavigateInternal,
  children,
}: DinoAdvertisementProviderProps) {
  const { student, sessionToken, hydrated } = useStudentAuth();

  const [poolState, setPoolState] = useState<{
    version: number;
    fetchedAtMs: number;
    config: StudentAdConfig;
    ads: DisplayAdvertisementItem[];
  }>({
    version: 0,
    fetchedAtMs: 0,
    config: DEFAULT_AD_CONFIG,
    ads: [],
  });

  const [activeDisplay, setActiveDisplay] = useState<{
    ad: DisplayAdvertisementItem;
    displayInstanceId: string;
    resolvedUrl: string;
  } | null>(null);

  const busyLocksRef = useRef<Map<string, number>>(new Map());
  const inMemoryFreqRef = useRef<AdFrequencySnapshot>({
    lastShownAtMs: 0,
    dailyDate: localDateKey(),
    dailyCount: 0,
    sessionCount: 0,
    lastAdId: null,
  });
  const lastClosedAtMsRef = useRef(0);
  const fetchInFlightRef = useRef<Promise<void> | null>(null);
  const prefetchedUrlsRef = useRef<Set<string>>(new Set());
  const sentTrackingRef = useRef<Set<string>>(new Set());
  const deferredReadyRef = useRef(false);

  const sendTrackEvent = useCallback(
    async (
      adId: number,
      displayInstanceId: string,
      eventType: 'impression' | 'click' | 'skip' | 'video_complete'
    ) => {
      if (!sessionToken || !adId || !displayInstanceId) return;
      const dedupKey = `${adId}:${displayInstanceId}:${eventType}`;
      if (sentTrackingRef.current.has(dedupKey)) return;
      sentTrackingRef.current.add(dedupKey);
      if (sentTrackingRef.current.size > 200) {
        sentTrackingRef.current.clear();
        sentTrackingRef.current.add(dedupKey);
      }
      try {
        await fetch(`${apiUrl}/student/ads/track`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${sessionToken}`,
          },
          body: JSON.stringify({
            ad_id: adId,
            display_instance_id: displayInstanceId,
            event_type: eventType,
          }),
        });
      } catch {
        // non-blocking telemetry failure must never impact learning
      }
    },
    [apiUrl, sessionToken]
  );

  const refreshAdsPool = useCallback(async () => {
    if (!hydrated || !sessionToken || !student?.id) return;
    if (isNonStudentRoutePath()) return;
    if (fetchInFlightRef.current) return fetchInFlightRef.current;

    const job = (async () => {
      try {
        const res = await fetch(`${apiUrl}/student/ads/eligible`, {
          headers: { Authorization: `Bearer ${sessionToken}` },
        });
        if (!res.ok) return;
        const body = (await res.json()) as EligibleAdsPayload;
        const nextAds = Array.isArray(body.ads) ? body.ads : [];
        const nextConfig = body.config ?? DEFAULT_AD_CONFIG;
        setPoolState({
          version: Number(body.config_version || 1),
          fetchedAtMs: Date.now(),
          config: nextConfig,
          ads: nextAds,
        });

        // Background-prefetch ONE eligible image only (never preload videos)
        if (
          Platform.OS === 'web' &&
          typeof window !== 'undefined' &&
          nextConfig.global_enabled
        ) {
          const imgCandidates = nextAds.filter((a) => a.media_type === 'image' && a.media_url);
          if (imgCandidates.length > 0) {
            const pick = imgCandidates[Math.floor(Math.random() * imgCandidates.length)];
            const fullUrl = resolveAdMediaUrl(apiUrl, pick.media_url);
            if (fullUrl && !prefetchedUrlsRef.current.has(fullUrl)) {
              prefetchedUrlsRef.current.add(fullUrl);
              const img = new window.Image();
              img.decoding = 'async';
              img.src = fullUrl;
            }
          }
        }
      } catch {
        // never block student experience on ad fetch error
      } finally {
        fetchInFlightRef.current = null;
      }
    })();

    fetchInFlightRef.current = job;
    return job;
  }, [apiUrl, hydrated, sessionToken, student?.id]);

  // Initial lazy hydrate when student session is active
  useEffect(() => {
    if (!hydrated) return;
    if (!sessionToken || !student?.id) {
      setActiveDisplay(null);
      setPoolState({
        version: 0,
        fetchedAtMs: 0,
        config: DEFAULT_AD_CONFIG,
        ads: [],
      });
      return;
    }
    inMemoryFreqRef.current = loadFrequencyState(student.id);
    if (isNonStudentRoutePath()) return;
    const t = setTimeout(() => {
      void refreshAdsPool();
    }, 900);
    return () => clearTimeout(t);
  }, [hydrated, refreshAdsPool, sessionToken, student?.id]);

  // Live check: if currently displayed ad gets deactivated/disabled by Admin, close overlay right away
  useEffect(() => {
    if (!activeDisplay || !sessionToken) return;
    const adId = activeDisplay.ad.id;
    const timer = setInterval(async () => {
      try {
        const r = await fetch(`${apiUrl}/student/ads/${adId}/status`, {
          headers: { Authorization: `Bearer ${sessionToken}` },
        });
        if (!r.ok) return;
        const body = await r.json();
        if (!body?.still_eligible || !body?.global_enabled) {
          lastClosedAtMsRef.current = Date.now();
          setActiveDisplay(null);
          void refreshAdsPool();
        }
      } catch {
        // ignore network hiccup
      }
    }, AD_LIVE_CHECK_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [activeDisplay, apiUrl, refreshAdsPool, sessionToken]);

  const acquireBusyLock = useCallback((reason: string) => {
    const cur = busyLocksRef.current.get(reason) ?? 0;
    busyLocksRef.current.set(reason, cur + 1);
    return () => {
      const latest = busyLocksRef.current.get(reason) ?? 0;
      if (latest <= 1) {
        busyLocksRef.current.delete(reason);
      } else {
        busyLocksRef.current.set(reason, latest - 1);
      }
    };
  }, []);

  const notifyEligibleTransition = useCallback(
    (_reason: AdTransitionReason = 'screen_transition') => {
      if (!hydrated || !sessionToken || !student?.id) return;
      if (isNonStudentRoutePath()) return;
      if (activeDisplay !== null) return;

      const nowMs = Date.now();
      if (nowMs - poolState.fetchedAtMs > AD_POOL_TTL_MS) {
        void refreshAdsPool();
      }

      if (busyLocksRef.current.size > 0) {
        deferredReadyRef.current = true;
        return;
      }

      deferredReadyRef.current = false;
      const freq = loadFrequencyState(student.id);
      inMemoryFreqRef.current = freq;

      const selected = selectEligibleRandomAd({
        ads: poolState.ads,
        config: poolState.config,
        freq,
        nowMs,
        lastClosedAtMs: lastClosedAtMsRef.current,
        busyLockCount: busyLocksRef.current.size,
      });
      if (!selected) return;

      const resolvedUrl = resolveAdMediaUrl(apiUrl, selected.media_url);
      if (!resolvedUrl) return;

      const displayInstanceId = `ad_${student.id}_${nowMs}_${Math.random().toString(36).slice(2, 8)}`;
      const today = localDateKey(nowMs);
      const updatedFreq: AdFrequencySnapshot = {
        lastShownAtMs: nowMs,
        dailyDate: today,
        dailyCount: (freq.dailyDate === today ? freq.dailyCount : 0) + 1,
        sessionCount: freq.sessionCount + 1,
        lastAdId: selected.id,
      };
      inMemoryFreqRef.current = updatedFreq;
      saveFrequencyState(student.id, updatedFreq);

      setActiveDisplay({
        ad: selected,
        displayInstanceId,
        resolvedUrl,
      });
    },
    [
      activeDisplay,
      apiUrl,
      hydrated,
      poolState.ads,
      poolState.config,
      poolState.fetchedAtMs,
      refreshAdsPool,
      sessionToken,
      student?.id,
    ]
  );

  const handleCloseOverlay = useCallback(
    (trackSkip: boolean) => {
      if (!activeDisplay) return;
      const { ad, displayInstanceId } = activeDisplay;
      lastClosedAtMsRef.current = Date.now();
      setActiveDisplay(null);
      if (trackSkip) {
        void sendTrackEvent(ad.id, displayInstanceId, 'skip');
      }
    },
    [activeDisplay, sendTrackEvent]
  );

  const handleActionClick = useCallback(() => {
    if (!activeDisplay) return;
    const { ad, displayInstanceId } = activeDisplay;
    const target = (ad.redirect_url || '').trim();
    if (!target) return;

    void sendTrackEvent(ad.id, displayInstanceId, 'click');
    lastClosedAtMsRef.current = Date.now();
    setActiveDisplay(null);

    if (ad.redirect_kind === 'internal_route' || target.startsWith('/')) {
      if (onNavigateInternal) {
        onNavigateInternal(target);
      } else if (Platform.OS === 'web' && typeof window !== 'undefined') {
        window.location.assign(target);
      }
      return;
    }

    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.open(target, '_blank', 'noopener,noreferrer');
    } else {
      void Linking.openURL(target);
    }
  }, [activeDisplay, onNavigateInternal, sendTrackEvent]);

  const value = useMemo<DinoAdvertisementContextValue>(
    () => ({
      acquireBusyLock,
      notifyEligibleTransition,
      refreshAdsPool,
      isAdOpen: activeDisplay !== null,
    }),
    [acquireBusyLock, activeDisplay, notifyEligibleTransition, refreshAdsPool]
  );

  return (
    <DinoAdvertisementContext.Provider value={value}>
      {children}
      <DinoAdvertisementOverlay
        visible={Boolean(activeDisplay)}
        ad={activeDisplay?.ad ?? null}
        resolvedMediaUrl={activeDisplay?.resolvedUrl ?? ''}
        onMediaLoaded={() => {
          if (activeDisplay) {
            void sendTrackEvent(activeDisplay.ad.id, activeDisplay.displayInstanceId, 'impression');
          }
        }}
        onMediaError={() => {
          // Broken/failed ad media skips cleanly without recording an impression or blocking UI
          handleCloseOverlay(false);
        }}
        onSkip={() => handleCloseOverlay(true)}
        onActionClick={handleActionClick}
        onVideoEnded={() => {
          if (activeDisplay) {
            void sendTrackEvent(activeDisplay.ad.id, activeDisplay.displayInstanceId, 'video_complete');
          }
        }}
      />
    </DinoAdvertisementContext.Provider>
  );
}

export function useAdvertisementEngine(): DinoAdvertisementContextValue | null {
  return useContext(DinoAdvertisementContext);
}

/**
 * Registers an active-learning protection lock while `isBusy` is true so ads
 * never interrupt live classes, quizzes, speech recording, audio/video lessons,
 * drawing/tracing, active game rounds, or payment checkouts.
 */
export function useAdBusyGuard(reasonKey: string, isBusy: boolean): void {
  const ctx = useAdvertisementEngine();
  useEffect(() => {
    if (!ctx || !isBusy) return;
    return ctx.acquireBusyLock(reasonKey);
  }, [ctx, isBusy, reasonKey]);
}
