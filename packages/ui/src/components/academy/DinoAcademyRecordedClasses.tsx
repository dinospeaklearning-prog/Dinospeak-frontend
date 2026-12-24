/// <reference path="../../assets.d.ts" />
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import forestBannerBg from '../../assets/funzone-forest-banner.webp';
import dinoLiveTablet from '../../assets/dino-live-tablet.webp';
import { useResponsive } from '../../hooks/useResponsive';
import { useLanguage } from '../../theme/LanguageContext';
import { useRegisterBackStep } from '../../theme/NavigationHistoryContext';
import { useStudentAuth } from '../../theme/StudentAuthContext';
import {
  ICON_RECORDED_CLASSES_URI,
  LIVE_WOOD_SIGN_URI,
  STAT_COINS_ICON_URI,
  STAT_PROGRESS_ICON_URI,
  STAT_XP_ICON_URI,
  getLiveClassThumbUri,
} from './AcademyArtwork';
import { AcademyClassThumbnail, AcademyXpUnlockModal } from './AcademyShared';
import {
  ACADEMY_SUBJECTS,
  AcademyAssignmentOut,
  AcademyClassOut,
  AcademyLandingResponse,
  AcademySectionKey,
  formatDurationClock,
  formatMinutesLabel,
  resolveAcademyAssetUrl,
} from './AcademyTypes';

export interface DinoAcademyRecordedClassesProps {
  apiUrl: string;
  initialClassId?: number | null;
  onNavigate: (sec: AcademySectionKey, classId?: number) => void;
  onNavigateTab?: (tabKey: string) => void;
}

const recordedLandingCache = new Map<string, AcademyLandingResponse>();
const recordedAssignCache = new Map<string, AcademyAssignmentOut[]>();

export function DinoAcademyRecordedClasses({
  apiUrl,
  initialClassId,
  onNavigate,
  onNavigateTab,
}: DinoAcademyRecordedClassesProps) {
  const { width } = useResponsive();
  const { mode: lang, t } = useLanguage();
  const { sessionToken, student, profileLoading, handleUnauthorized } = useStudentAuth();

  const cacheKey = `${apiUrl}:${student?.id ?? 0}`;
  const [landing, setLanding] = useState<AcademyLandingResponse | null>(
    () => recordedLandingCache.get(cacheKey) ?? null
  );
  const [assignments, setAssignments] = useState<AcademyAssignmentOut[]>(
    () => recordedAssignCache.get(cacheKey) ?? []
  );
  const [loading, setLoading] = useState<boolean>(
    () => !recordedLandingCache.has(cacheKey)
  );
  const [loadErr, setLoadErr] = useState<string | null>(null);

  // If initialClassId is passed explicitly (e.g., clicking "Watch Recording"), open player; otherwise show library
  const [playingId, setPlayingId] = useState<number | null>(initialClassId ?? null);
  const [searchText, setSearchText] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('all');
  const [sortMode, setSortMode] = useState<'all' | 'recent' | 'watched' | 'watchlist'>('all');
  const [showFiltersRow, setShowFiltersRow] = useState(true);

  const [watchlistIds, setWatchlistIds] = useState<number[]>(() => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      try {
        const raw = window.localStorage.getItem(`dino_watchlist_${student?.id ?? 0}`);
        return raw ? (JSON.parse(raw) as number[]) : [];
      } catch {
        return [];
      }
    }
    return [];
  });

  // Protected video streaming & custom player state
  const [activeTab, setActiveTab] = useState<'materials' | 'notes' | 'homework' | 'quiz'>('materials');
  const [streamFullUrl, setStreamFullUrl] = useState<string | null>(null);
  const [initialResumeSec, setInitialResumeSec] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [currentSec, setCurrentSec] = useState(0);
  const [totalSec, setTotalSec] = useState(0);
  const [videoNotice, setVideoNotice] = useState<string | null>(null);

  const [unlockTarget, setUnlockTarget] = useState<AcademyClassOut | null>(null);
  const [unlockBusy, setUnlockBusy] = useState(false);
  const [unlockErr, setUnlockErr] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const playerBoxRef = useRef<HTMLDivElement | null>(null);
  const lastSavedSecRef = useRef<number>(0);

  const isWide = width >= 760;
  const isDesktop = width >= 940;
  const isTightPhone = width < 370;

  useEffect(() => {
    if (initialClassId) {
      setPlayingId(initialClassId);
    }
  }, [initialClassId]);

  const loadData = useCallback(
    async (silent = false) => {
      if (!sessionToken) return;
      if (!silent && !recordedLandingCache.has(cacheKey)) {
        setLoading(true);
      }
      setLoadErr(null);
      try {
        const lRes = await fetch(`${apiUrl}/student/academy/landing`, {
          headers: { Authorization: `Bearer ${sessionToken}` },
        });
        if (lRes.status === 401) {
          handleUnauthorized();
          return;
        }
        if (lRes.ok) {
          const body = (await lRes.json()) as AcademyLandingResponse;
          recordedLandingCache.set(cacheKey, body);
          setLanding(body);
        } else {
          setLoadErr(t('Could not load recorded lessons.', 'பதிவு வகுப்புகளை ஏற்ற முடியவில்லை.'));
        }
      } catch {
        if (!recordedLandingCache.has(cacheKey)) {
          setLoadErr(t('Network error. Please retry.', 'பிணையப் பிழை. மீண்டும் முயல்க.'));
        }
      } finally {
        setLoading(false);
      }
    },
    [apiUrl, cacheKey, sessionToken, handleUnauthorized, t]
  );

  // Lazy-fetch assignments only when the video player is opened
  useEffect(() => {
    if (!playingId || !sessionToken || recordedAssignCache.has(cacheKey)) return;
    fetch(`${apiUrl}/student/academy/assignments`, {
      headers: { Authorization: `Bearer ${sessionToken}` },
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((rows) => {
        if (Array.isArray(rows)) {
          recordedAssignCache.set(cacheKey, rows);
          setAssignments(rows);
        }
      })
      .catch(() => {});
  }, [playingId, apiUrl, cacheKey, sessionToken]);

  useEffect(() => {
    void loadData(false);
  }, [loadData]);

  useRegisterBackStep(
    playingId !== null,
    `recorded-player-${playingId ?? 0}`,
    () => setPlayingId(null)
  );

  const toggleWatchlist = (id: number) => {
    setWatchlistIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        try {
          window.localStorage.setItem(`dino_watchlist_${student?.id ?? 0}`, JSON.stringify(next));
        } catch {
          // ignore
        }
      }
      return next;
    });
  };

  const recordedList = useMemo(() => landing?.recorded_classes || [], [landing]);
  const activeClass = useMemo(
    () => (playingId !== null ? recordedList.find((c) => c.id === playingId) || null : null),
    [recordedList, playingId]
  );

  const saveProgress = useCallback(
    async (classId: number, posSec: number, durSec: number, force = false) => {
      const safePos = Number.isFinite(posSec) ? Math.max(0, posSec) : 0;
      const safeDur = Number.isFinite(durSec) && durSec > 0 ? durSec : 1;
      if (!sessionToken || safePos <= 0) return;
      if (!force && Math.abs(safePos - lastSavedSecRef.current) < 4) return;
      lastSavedSecRef.current = safePos;
      try {
        const res = await fetch(`${apiUrl}/student/academy/videos/${classId}/progress`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${sessionToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ position_sec: safePos, duration_sec: safeDur }),
        });
        if (res.ok) {
          const upd = await res.json();
          setLanding((prev) => {
            if (!prev) return prev;
            const patchItem = (c: AcademyClassOut) =>
              c.id === classId
                ? {
                    ...c,
                    watch_position_sec: posSec,
                    watch_duration_sec: durSec,
                    watch_progress_percent: upd.progress_percent ?? c.watch_progress_percent,
                    watch_completed: Boolean(upd.completed),
                  }
                : c;
            const updated: AcademyLandingResponse = {
              ...prev,
              available_xp: upd.available_xp ?? prev.available_xp,
              total_earned_xp: upd.total_earned_xp ?? prev.total_earned_xp,
              recorded_classes: prev.recorded_classes.map(patchItem),
              continue_watching: prev.continue_watching.map(patchItem),
            };
            recordedLandingCache.set(cacheKey, updated);
            return updated;
          });
        }
      } catch {
        // ignore transient network glitches
      }
    },
    [apiUrl, cacheKey, sessionToken]
  );

  // Fetch protected HMAC stream token whenever player opens on unlocked lesson
  useEffect(() => {
    let cancelled = false;
    setStreamFullUrl(null);
    setVideoNotice(null);
    setIsPlaying(false);
    setCurrentSec(0);
    setTotalSec(0);
    lastSavedSecRef.current = 0;

    if (!activeClass || !sessionToken) return;
    if (!activeClass.is_unlocked && activeClass.required_xp > 0) return;

    (async () => {
      try {
        const res = await fetch(`${apiUrl}/student/academy/videos/${activeClass.id}/play-token`, {
          headers: { Authorization: `Bearer ${sessionToken}` },
        });
        if (!res.ok) {
          if (!cancelled) {
            setVideoNotice(
              t('Protected video stream is not uploaded yet for this lesson.', 'இந்த பாடத்திற்கு வீடியோ இன்னும் பதிவேற்றப்படவில்லை.')
            );
          }
          return;
        }
        const tokData = await res.json();
        if (cancelled) return;
        const full = resolveAcademyAssetUrl(apiUrl, tokData.stream_url) || tokData.stream_url;
        setStreamFullUrl(full);
        setInitialResumeSec(Number(tokData.last_position_sec || 0));
      } catch {
        if (!cancelled) setVideoNotice(t('Could not load protected video stream.', 'வீடியோவை ஏற்ற முடியவில்லை.'));
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [activeClass?.id, activeClass?.is_unlocked, activeClass?.required_xp, apiUrl, sessionToken, t]);

  const handleConfirmUnlock = async () => {
    if (!unlockTarget || !sessionToken) return;
    setUnlockBusy(true);
    setUnlockErr(null);
    try {
      const res = await fetch(`${apiUrl}/student/academy/classes/${unlockTarget.id}/unlock`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${sessionToken}` },
      });
      if (res.status === 401) {
        handleUnauthorized();
        return;
      }
      const body = await res.json();
      if (!res.ok || !body.unlocked) {
        setUnlockErr(body.message || body.detail || 'Could not unlock.');
        return;
      }
      const target = unlockTarget;
      setUnlockTarget(null);
      await loadData(false);
      setPlayingId(target.id);
    } catch {
      setUnlockErr(t('Network error while unlocking.', 'பிணையப் பிழை ஏற்பட்டது.'));
    } finally {
      setUnlockBusy(false);
    }
  };

  const togglePlay = () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) v.play().catch(() => {});
    else v.pause();
  };

  const seekBy = (delta: number) => {
    const v = videoRef.current;
    if (!v) return;
    v.currentTime = Math.max(0, Math.min(v.duration || 99999, v.currentTime + delta));
  };

  const cycleSpeed = () => {
    const speeds = [0.75, 1, 1.25, 1.5];
    const next = speeds[(speeds.indexOf(playbackRate) + 1) % speeds.length];
    setPlaybackRate(next);
    if (videoRef.current) videoRef.current.playbackRate = next;
  };

  const toggleFullscreen = () => {
    if (Platform.OS !== 'web' || !playerBoxRef.current) return;
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else if (playerBoxRef.current.requestFullscreen) playerBoxRef.current.requestFullscreen().catch(() => {});
  };

  const filteredRecordings = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    let list = recordedList.filter((c) => {
      if (subjectFilter !== 'all') {
        const sub = (c.subject || '').toLowerCase();
        const key = subjectFilter.toLowerCase();
        if (key === 'mathematics') {
          if (!sub.includes('math')) return false;
        } else if (sub !== key) {
          return false;
        }
      }
      if (sortMode === 'watchlist' && !watchlistIds.includes(c.id)) return false;
      if (q) {
        const hay = `${c.title} ${c.tamil_title} ${c.subject} ${c.chapter} ${c.topic} ${c.teacher_name}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    if (sortMode === 'recent') {
      list = [...list].sort((a, b) => b.id - a.id);
    } else if (sortMode === 'watched') {
      list = [...list].sort((a, b) => (b.watch_progress_percent || 0) - (a.watch_progress_percent || 0));
    }
    return list;
  }, [recordedList, subjectFilter, sortMode, searchText, watchlistIds]);

  const classAssignments = useMemo(() => {
    if (!activeClass) return [];
    const kind = activeTab === 'homework' ? 'homework' : 'quiz';
    return assignments.filter(
      (a) =>
        a.kind === kind &&
        (a.academy_class_id === activeClass.id ||
          a.subject.toLowerCase() === activeClass.subject.toLowerCase())
    );
  }, [assignments, activeClass, activeTab]);

  // ── DEDICATED RECORDED VIDEO PLAYER VIEW ──────────────────────────────────
  if (activeClass) {
    const pct =
      totalSec > 0
        ? Math.min(100, Math.round((currentSec / totalSec) * 100))
        : activeClass.watch_progress_percent ?? 0;

    return (
      <ScrollView
        style={styles.root}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.centerShell}>
          <Pressable
            accessibilityRole="button"
            onPress={() => setPlayingId(null)}
            style={({ pressed }) => [styles.backBarBtn, pressed && { opacity: 0.8 }]}
          >
            <Text style={styles.backBarTxt}>
              ← {t('Back to Recorded Classes', 'பதிவு வகுப்புகளுக்குத் திரும்பு')}
            </Text>
          </Pressable>

          <View style={[styles.playerMainRow, !isDesktop && { flexDirection: 'column' }]}>
            <View style={{ flex: 1.65, minWidth: 0, gap: 12 }}>
              {!activeClass.is_unlocked && activeClass.required_xp > 0 ? (
                <View style={styles.lockedBox}>
                  <View style={{ width: '100%', maxWidth: 380 }}>
                    <AcademyClassThumbnail apiUrl={apiUrl} item={activeClass} height={190} />
                  </View>
                  <Text style={styles.lockedTitle}>
                    🔒 {lang === 'ta' && activeClass.tamil_title ? activeClass.tamil_title : activeClass.title}
                  </Text>
                  <Text style={styles.lockedDesc}>
                    {activeClass.teacher_name} • {formatMinutesLabel(activeClass.duration_minutes, lang)}
                  </Text>
                  <Pressable
                    onPress={() => {
                      setUnlockErr(null);
                      setUnlockTarget(activeClass);
                    }}
                    style={styles.unlockMainBtn}
                  >
                    <Text style={styles.unlockMainTxt}>
                      ⭐ {t(`Unlock Lesson for ${activeClass.required_xp} XP`, `${activeClass.required_xp} XP கொடுத்துத் திற`)}
                    </Text>
                  </Pressable>
                </View>
              ) : (
                <div
                  ref={playerBoxRef}
                  style={{
                    backgroundColor: '#0F172A',
                    borderRadius: 18,
                    overflow: 'hidden',
                    border: '2px solid #22C55E',
                  }}
                >
                  <div
                    style={{
                      position: 'relative',
                      width: '100%',
                      aspectRatio: '16 / 9',
                      maxHeight: 430,
                      backgroundColor: '#020617',
                    }}
                  >
                    {streamFullUrl && Platform.OS === 'web' ? (
                      <video
                        ref={videoRef}
                        src={streamFullUrl}
                        controlsList="nodownload"
                        onContextMenu={(e) => e.preventDefault()}
                        playsInline
                        onLoadedMetadata={() => {
                          const v = videoRef.current;
                          if (!v) return;
                          setTotalSec(v.duration || activeClass.duration_minutes * 60);
                          if (initialResumeSec > 1 && initialResumeSec < (v.duration || 99999) - 2) {
                            v.currentTime = initialResumeSec;
                            setCurrentSec(initialResumeSec);
                          }
                        }}
                        onPlay={() => setIsPlaying(true)}
                        onPause={() => {
                          setIsPlaying(false);
                          const v = videoRef.current;
                          if (v) void saveProgress(activeClass.id, v.currentTime, v.duration || totalSec, true);
                        }}
                        onEnded={() => {
                          setIsPlaying(false);
                          const v = videoRef.current;
                          if (v) {
                            const d = v.duration || totalSec || 10;
                            void saveProgress(activeClass.id, d, d, true);
                          }
                        }}
                        onTimeUpdate={() => {
                          const v = videoRef.current;
                          if (!v) return;
                          setCurrentSec(v.currentTime);
                          if (v.duration) setTotalSec(v.duration);
                          void saveProgress(activeClass.id, v.currentTime, v.duration || totalSec, false);
                        }}
                        style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                      />
                    ) : (
                      <View style={{ flex: 1, height: '100%', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
                        <Text style={{ color: '#F8FAFC', fontWeight: '800', textAlign: 'center' }}>
                          {videoNotice || t('Preparing protected video stream...', 'வீடியோ தயாராகிறது...')}
                        </Text>
                      </View>
                    )}
                  </div>

                  <View style={styles.playerControls}>
                    <Pressable onPress={togglePlay} style={styles.playCircleBtn}>
                      <Text style={{ color: '#FFFFFF', fontWeight: '900', fontSize: 13 }}>
                        {isPlaying ? '⏸' : '▶'}
                      </Text>
                    </Pressable>
                    <Pressable onPress={() => seekBy(-10)} style={styles.skipBtn}>
                      <Text style={styles.skipTxt}>↺10</Text>
                    </Pressable>
                    <Pressable onPress={() => seekBy(10)} style={styles.skipBtn}>
                      <Text style={styles.skipTxt}>10↻</Text>
                    </Pressable>
                    <div
                      onClick={(e) => {
                        const rect = e.currentTarget.getBoundingClientRect();
                        const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
                        if (videoRef.current && videoRef.current.duration) {
                          videoRef.current.currentTime = ratio * videoRef.current.duration;
                        }
                      }}
                      style={{
                        flex: 1,
                        minWidth: 70,
                        height: 8,
                        backgroundColor: '#334155',
                        borderRadius: 999,
                        cursor: 'pointer',
                      }}
                    >
                      <div
                        style={{
                          width: `${pct}%`,
                          height: '100%',
                          backgroundColor: '#EF4444',
                          borderRadius: 999,
                        }}
                      />
                    </div>
                    <Text style={styles.clockTxt}>
                      {formatDurationClock(currentSec)} / {formatDurationClock(totalSec || activeClass.duration_minutes * 60)}
                    </Text>
                    <Pressable
                      onPress={() => {
                        const next = !isMuted;
                        setIsMuted(next);
                        if (videoRef.current) videoRef.current.muted = next;
                      }}
                      style={styles.skipBtn}
                    >
                      <Text style={styles.skipTxt}>{isMuted ? '🔇' : '🔊'}</Text>
                    </Pressable>
                    <Pressable onPress={cycleSpeed} style={styles.speedPill}>
                      <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '900' }}>{playbackRate}x</Text>
                    </Pressable>
                    <Pressable onPress={toggleFullscreen} style={styles.skipBtn}>
                      <Text style={styles.skipTxt}>⛶</Text>
                    </Pressable>
                  </View>
                </div>
              )}

              {/* Lesson Info + Materials / Notes / Homework / Quiz */}
              <View style={styles.infoCard}>
                <Text style={styles.lessonTitle}>
                  📖 {lang === 'ta' && activeClass.tamil_title ? activeClass.tamil_title : activeClass.title}
                </Text>
                <Text style={styles.teacherTag}>
                  👤 {activeClass.teacher_name} • {activeClass.subject} • {pct}% {t('Watched', 'பார்த்தது')}
                </Text>

                <View style={styles.playerTabRow}>
                  {(
                    [
                      { key: 'materials', icon: '📚', en: 'Materials', ta: 'கோப்புகள்' },
                      { key: 'notes', icon: '📘', en: 'Notes', ta: 'குறிப்புகள்' },
                      { key: 'homework', icon: '📝', en: 'Homework', ta: 'வீட்டுப்பாடம்' },
                      { key: 'quiz', icon: '🏆', en: 'Quiz', ta: 'வினாடி வினா' },
                    ] as const
                  ).map((tb) => {
                    const active = activeTab === tb.key;
                    return (
                      <Pressable
                        key={tb.key}
                        onPress={() => setActiveTab(tb.key)}
                        style={[styles.playerTabPill, active && styles.playerTabPillActive]}
                      >
                        <Text style={[styles.playerTabTxt, active && { color: '#FFFFFF' }]}>
                          {tb.icon} {lang === 'ta' ? tb.ta : tb.en}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                {activeTab === 'materials' ? (
                  activeClass.materials_json.length === 0 ? (
                    <Text style={styles.emptyTabTxt}>{t('No materials attached to this lesson.', 'இந்த பாடத்திற்கு கோப்புகள் இல்லை.')}</Text>
                  ) : (
                    activeClass.materials_json.map((m, idx) => (
                      <Pressable
                        key={idx}
                        onPress={() => {
                          const u = resolveAcademyAssetUrl(apiUrl, m.file_url);
                          if (u) void Linking.openURL(u);
                        }}
                        style={styles.matRow}
                      >
                        <Text style={styles.matTitle} numberOfLines={1}>📄 {m.title}</Text>
                        <Text style={{ color: '#2563EB', fontWeight: '900' }}>⬇</Text>
                      </Pressable>
                    ))
                  )
                ) : activeTab === 'notes' ? (
                  <Text style={styles.descBody}>
                    {(lang === 'ta' && activeClass.tamil_description) ||
                      activeClass.description ||
                      t('Complete video lesson covering key textbook concepts and examples.', 'முக்கிய பாடக் கருத்துகளை விளக்கும் வீடியோ பாடம்.')}
                  </Text>
                ) : classAssignments.length === 0 ? (
                  <Text style={styles.emptyTabTxt}>
                    {t('No linked tasks for this subject yet.', 'இந்தப் பாடத்திற்கான பணிகள் இல்லை.')}
                  </Text>
                ) : (
                  classAssignments.map((a) => (
                    <View key={a.id} style={styles.matRow}>
                      <Text style={styles.matTitle}>{a.title}</Text>
                      <Pressable onPress={() => onNavigate('academy_homework')} style={styles.openTaskBtn}>
                        <Text style={{ color: '#FFFFFF', fontSize: 11.5, fontWeight: '900' }}>
                          {t('Open →', 'திற →')}
                        </Text>
                      </Pressable>
                    </View>
                  ))
                )}
              </View>
            </View>
          </View>
        </View>
      </ScrollView>
    );
  }

  // Real student XP, Coins, Classes Watched
  const displayXp: number | null =
    landing?.total_earned_xp ?? (student && !profileLoading ? student.totalXp : student?.totalXp ?? null);
  const displayCoins: number | null =
    landing?.coins_balance ?? (student && !profileLoading ? student.coinsBalance : student?.coinsBalance ?? null);
  const watchedCount: number | null = landing
    ? recordedList.filter((c) => c.watch_completed || c.watch_progress_percent > 0).length
    : null;

  const formatRecDate = (c: AcademyClassOut) => {
    if (c.scheduled_at) {
      const dt = new Date(c.scheduled_at);
      if (!Number.isNaN(dt.getTime())) {
        return dt.toLocaleDateString(lang === 'ta' ? 'ta-IN' : 'en-GB', {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        });
      }
    }
    return c.scheduled_date_ist || t(`Class ${c.class_level}`, `வகுப்பு ${c.class_level}`);
  };

  // ── LIBRARY LISTING VIEW (MATCHING RECORDED CLASSES REFERENCE IMAGE) ───────
  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.centerShell}>
        {/* 1. JUNGLE HERO BANNER: HEADPHONES+TABLET DINO + WOOD "RECORDED CLASSES" + CLAPPERBOARD */}
        <View style={[styles.bannerOuter, isWide && styles.bannerOuterWide]}>
          <Image source={forestBannerBg} style={styles.forestBgImg} resizeMode="cover" />
          <View style={styles.bannerGrassEdge} />

          <View style={[styles.heroRow, isTightPhone && styles.heroRowTight]}>
            <View
              style={[
                styles.mascotBox,
                {
                  width: isWide ? 132 : isTightPhone ? 80 : 96,
                  height: isWide ? 144 : isTightPhone ? 96 : 112,
                },
              ]}
            >
              <Image source={dinoLiveTablet} style={styles.mascotImg} resizeMode="contain" />
            </View>

            <View style={[styles.boardCol, width >= 540 && { paddingRight: 64 }]}>
              <View style={styles.eyebrowPill}>
                <Text style={styles.eyebrowTxt}>{t('Dino Academy', 'டைனோ அகாடமி')}</Text>
              </View>

              <View style={[styles.woodBoardBox, isWide && styles.woodBoardBoxWide]}>
                <Image
                  source={{ uri: LIVE_WOOD_SIGN_URI }}
                  style={styles.woodSignImg}
                  resizeMode="stretch"
                />
                <View style={styles.woodTitleInner}>
                  <Text
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.76}
                    style={[styles.woodTitleTxt, isWide && styles.woodTitleTxtWide]}
                  >
                    {t('Recorded Classes', 'பதிவு வகுப்புகள்')}
                  </Text>
                </View>
              </View>

              <View style={styles.taglinePill}>
                <Text style={styles.taglineTxt}>
                  {t('Learn Anytime, Anywhere with Expert Lessons!', 'எப்போது வேண்டுமானாலும் சிறந்த பாடங்களைப் பாருங்கள்!')}
                </Text>
              </View>
            </View>
          </View>

          {width >= 540 ? (
            <Image
              source={{ uri: ICON_RECORDED_CLASSES_URI }}
              style={styles.cornerClapper}
              resizeMode="contain"
            />
          ) : null}
        </View>

        {/* 2. COMPACT WHITE 3-STAT SUMMARY BAR */}
        <View style={styles.summaryCard}>
          <View style={styles.summaryCol}>
            <View style={styles.summaryLabelRow}>
              <Image source={{ uri: STAT_XP_ICON_URI }} style={styles.summaryIcon} resizeMode="contain" />
              <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72} style={styles.summaryLabel}>
                {t('My XP', 'என் XP')}
              </Text>
            </View>
            <View style={styles.xpPill}>
              <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={styles.xpPillTxt}>
                {displayXp !== null ? `${displayXp.toLocaleString()} XP` : '...'}
              </Text>
            </View>
          </View>

          <View style={styles.summaryDivider} />

          <View style={styles.summaryCol}>
            <View style={styles.summaryLabelRow}>
              <Image source={{ uri: STAT_COINS_ICON_URI }} style={styles.summaryIcon} resizeMode="contain" />
              <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72} style={styles.summaryLabel}>
                {t('Dino Coins', 'நாணயங்கள்')}
              </Text>
            </View>
            <View style={styles.coinsPill}>
              <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={styles.coinsPillTxt}>
                {displayCoins !== null ? displayCoins.toLocaleString() : '...'}
              </Text>
            </View>
          </View>

          <View style={styles.summaryDivider} />

          <View style={styles.summaryCol}>
            <View style={styles.summaryLabelRow}>
              <Image source={{ uri: STAT_PROGRESS_ICON_URI }} style={styles.summaryIcon} resizeMode="contain" />
              <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.68} style={styles.summaryLabel}>
                {t('Classes Watched', 'பார்த்த வகுப்புகள்')}
              </Text>
            </View>
            <View style={styles.watchedPill}>
              <Text style={styles.watchedPillTxt}>
                {watchedCount !== null ? watchedCount : '...'}
              </Text>
            </View>
          </View>
        </View>

        {/* 3. SEARCH INPUT + FILTER TOGGLE BUTTON */}
        <View style={styles.searchRow}>
          <View style={styles.searchBox}>
            <Text style={styles.searchIcon}>🔍</Text>
            <TextInput
              value={searchText}
              onChangeText={setSearchText}
              placeholder={t('Search recorded classes...', 'பதிவு வகுப்புகளைத் தேடுங்கள்...')}
              placeholderTextColor="#64748B"
              style={styles.searchInput}
            />
            {searchText ? (
              <Pressable onPress={() => setSearchText('')}>
                <Text style={{ color: '#64748B', fontWeight: '900', paddingHorizontal: 4 }}>✕</Text>
              </Pressable>
            ) : null}
          </View>
          <Pressable
            accessibilityRole="button"
            onPress={() => setShowFiltersRow((s) => !s)}
            style={[styles.filterToggleCircle, showFiltersRow && { borderColor: '#16A34A' }]}
          >
            <Text style={{ fontSize: 16 }}>🎛️</Text>
          </Pressable>
        </View>

        {/* 4. SUBJECT FILTER CHIPS + SORT SUB-TABS */}
        {showFiltersRow ? (
          <>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipsRow}
              style={styles.chipsScroll}
            >
              {ACADEMY_SUBJECTS.slice(0, 6).map((s) => {
                const active = subjectFilter === s.key;
                const displayLabel =
                  s.key === 'Mathematics'
                    ? lang === 'ta'
                      ? 'கணிதம்'
                      : 'Maths'
                    : lang === 'ta'
                      ? s.labelTa
                      : s.labelEn;
                return (
                  <Pressable
                    key={s.key}
                    accessibilityRole="button"
                    onPress={() => setSubjectFilter(s.key)}
                    style={[styles.subjPill, active && styles.subjPillActive]}
                  >
                    <Text style={styles.subjIcon}>{s.icon}</Text>
                    <Text style={[styles.subjTxt, active && styles.subjTxtActive]}>{displayLabel}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipsRow}
              style={styles.chipsScroll}
            >
              {(
                [
                  { k: 'all', en: 'All', ta: 'அனைத்தும்' },
                  { k: 'recent', en: 'Recently Added', ta: 'புதியவை' },
                  { k: 'watched', en: 'Most Watched', ta: 'அதிகம் பார்த்தவை' },
                  { k: 'watchlist', en: 'My Watchlist', ta: 'என் பட்டியல்' },
                ] as const
              ).map((sm) => {
                const active = sortMode === sm.k;
                return (
                  <Pressable
                    key={sm.k}
                    accessibilityRole="button"
                    onPress={() => setSortMode(sm.k)}
                    style={[styles.sortPill, active && styles.sortPillActive]}
                  >
                    <Text style={[styles.sortTxt, active && styles.sortTxtActive]}>
                      {lang === 'ta' ? sm.ta : sm.en}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </>
        ) : null}

        {loadErr ? (
          <View style={styles.errCard}>
            <Text style={styles.errTxt}>{loadErr}</Text>
            <Pressable onPress={() => void loadData(false)} style={styles.retryBtn}>
              <Text style={styles.retryBtnTxt}>{t('Retry', 'மீண்டும் முயல்க')}</Text>
            </Pressable>
          </View>
        ) : null}

        {/* 5. RECORDED LESSON CARDS */}
        {loading && recordedList.length === 0 ? (
          <View style={styles.loadingCard}>
            <ActivityIndicator size="small" color="#16A34A" />
            <Text style={styles.loadingTxt}>
              {t('Loading recorded classes...', 'பதிவு வகுப்புகள் ஏற்றப்படுகின்றன...')}
            </Text>
          </View>
        ) : filteredRecordings.length === 0 ? (
          <View style={styles.emptyCard}>
            <Image source={dinoLiveTablet} style={styles.emptyDino} resizeMode="contain" />
            <Text style={styles.emptyTitle}>
              {recordedList.length === 0
                ? t('No Recorded Classes Published Yet', 'பதிவு வகுப்புகள் இன்னும் வெளியிடப்படவில்லை')
                : t('No Recordings Match Your Filter', 'தேர்ந்தெடுத்த வடிப்பானுக்குப் பாடங்கள் இல்லை')}
            </Text>
            <Text style={styles.emptySub}>
              {t(
                'Authorized MP4/WebM recorded lessons published by your teachers will appear here.',
                'ஆசிரியர்கள் வெளியிடும் பதிவு செய்யப்பட்ட பாடங்கள் இங்கே தோன்றும்.'
              )}
            </Text>
            {subjectFilter !== 'all' || searchText || sortMode !== 'all' ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  setSubjectFilter('all');
                  setSortMode('all');
                  setSearchText('');
                }}
                style={styles.emptyCtaBtn}
              >
                <Text style={styles.emptyCtaTxt}>{t('Clear Filters', 'வடிப்பான்களை நீக்கு')}</Text>
              </Pressable>
            ) : null}
          </View>
        ) : (
          <View style={[styles.cardsGrid, isWide && styles.cardsGridWide]}>
            {filteredRecordings.map((cls, idx) => {
              const cardTheme =
                idx % 3 === 0
                  ? styles.recCardGreen
                  : idx % 3 === 1
                    ? styles.recCardYellow
                    : styles.recCardPurple;
              const locked = !cls.is_unlocked && cls.required_xp > 0;
              const inWatchlist = watchlistIds.includes(cls.id);
              const thumbUri =
                resolveAcademyAssetUrl(apiUrl, cls.thumbnail_url) ||
                getLiveClassThumbUri(cls.subject, cls.title, cls.topic || cls.chapter);

              const cardTitle = lang === 'ta' && cls.tamil_title ? cls.tamil_title : cls.title;
              const rawTopic = cls.topic || cls.chapter || cls.subject || '';
              const showTopic =
                rawTopic && !cardTitle.toLowerCase().includes(rawTopic.toLowerCase())
                  ? rawTopic
                  : '';

              return (
                <View key={cls.id} style={[styles.recCard, cardTheme, isWide && styles.recCardHalf]}>
                  <View style={styles.recThumbBox}>
                    <Image source={{ uri: thumbUri }} style={styles.recThumbImg} resizeMode="cover" />
                    <View style={styles.thumbPlayBadge}>
                      <Text style={styles.thumbPlayIcon}>▶</Text>
                    </View>
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => toggleWatchlist(cls.id)}
                      style={styles.thumbBookmarkBtn}
                    >
                      <Text style={{ fontSize: 11 }}>{inWatchlist ? '🔖' : '📑'}</Text>
                    </Pressable>
                  </View>

                  <View style={styles.recMidCol}>
                    <Text style={styles.recTitle}>{cardTitle}</Text>
                    {showTopic ? <Text style={styles.recTopic}>{showTopic}</Text> : null}
                    <View style={styles.recMetaRow}>
                      <Text style={styles.recMetaTxt}>📅 {formatRecDate(cls)}</Text>
                      {cls.duration_minutes > 0 ? (
                        <Text style={styles.recMetaTxt}>🕒 {cls.duration_minutes} {t('mins', 'நிமி')}</Text>
                      ) : null}
                    </View>
                    <Text style={styles.recMetaTxt}>👤 {cls.teacher_name}</Text>

                    {cls.watch_progress_percent > 0 && !cls.watch_completed ? (
                      <View style={styles.resumeBarRow}>
                        <View style={styles.resumeTrack}>
                          <View style={[styles.resumeFill, { width: `${cls.watch_progress_percent}%` }]} />
                        </View>
                        <Text style={styles.resumePct}>{cls.watch_progress_percent}%</Text>
                      </View>
                    ) : null}
                  </View>

                  <View style={styles.recActionCol}>
                    {locked ? (
                      <Pressable
                        accessibilityRole="button"
                        onPress={() => {
                          setUnlockErr(null);
                          setUnlockTarget(cls);
                        }}
                        style={({ pressed }) => [styles.unlockPillBtn, pressed && { opacity: 0.85 }]}
                      >
                        <Text style={styles.unlockPillTxt}>⭐ {cls.required_xp} XP</Text>
                      </Pressable>
                    ) : cls.watch_progress_percent > 0 && !cls.watch_completed ? (
                      <Pressable
                        accessibilityRole="button"
                        onPress={() => setPlayingId(cls.id)}
                        style={({ pressed }) => [styles.resumeBtn, pressed && { opacity: 0.86 }]}
                      >
                        <Text style={styles.watchGreenTxt}>▶ {t('Resume\nPlayback', 'தொடர்ந்து\nபார்')}</Text>
                      </Pressable>
                    ) : (
                      <Pressable
                        accessibilityRole="button"
                        onPress={() => setPlayingId(cls.id)}
                        style={({ pressed }) => [styles.watchGreenBtn, pressed && { opacity: 0.86 }]}
                      >
                        <Text style={styles.watchGreenTxt}>▶ {t('Watch\nRecording', 'பதிவைப்\nபார்')}</Text>
                      </Pressable>
                    )}
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </View>

      <AcademyXpUnlockModal
        visible={Boolean(unlockTarget)}
        targetClass={unlockTarget}
        availableXp={landing?.available_xp ?? student?.totalXp ?? 0}
        totalEarnedXp={landing?.total_earned_xp ?? student?.totalXp ?? 0}
        busy={unlockBusy}
        errorMsg={unlockErr}
        onConfirm={() => void handleConfirmUnlock()}
        onClose={() => setUnlockTarget(null)}
        onGoEarnXp={() => {
          setUnlockTarget(null);
          if (onNavigateTab) onNavigateTab('quizzes');
          else onNavigate('academy_homework');
        }}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, width: '100%', backgroundColor: 'transparent' },
  scrollContent: {
    paddingHorizontal: 4,
    paddingTop: 4,
    paddingBottom: 26,
    alignItems: 'center',
  },
  centerShell: { width: '100%', maxWidth: 960, gap: 10 },

  bannerOuter: {
    position: 'relative',
    width: '100%',
    borderRadius: 20,
    overflow: 'hidden',
    backgroundColor: '#BAE6FD',
    borderWidth: 2,
    borderColor: '#86EFAC',
    paddingTop: 8,
    paddingBottom: 18,
    paddingHorizontal: 8,
  },
  bannerOuterWide: { paddingTop: 12, paddingBottom: 20, paddingHorizontal: 18 },
  forestBgImg: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    height: '100%',
  },
  bannerGrassEdge: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 16,
    backgroundColor: '#4ADE80',
    opacity: 0.45,
  },
  heroRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6, zIndex: 2 },
  heroRowTight: { gap: 4 },
  mascotBox: { alignItems: 'center', justifyContent: 'flex-end', flexShrink: 0 },
  mascotImg: { width: '100%', height: '100%' },
  boardCol: { flex: 1, minWidth: 0, alignItems: 'center', justifyContent: 'center', gap: 5 },
  eyebrowPill: {
    backgroundColor: '#FEF3C7',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 3,
    borderWidth: 2,
    borderColor: '#582C0B',
  },
  eyebrowTxt: { fontSize: 11, fontWeight: '900', color: '#582C0B' },
  woodBoardBox: {
    position: 'relative',
    width: '100%',
    maxWidth: 420,
    minHeight: 70,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingVertical: 11,
  },
  woodBoardBoxWide: { maxWidth: 460, minHeight: 84, paddingVertical: 13 },
  woodSignImg: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    height: '100%',
  },
  woodTitleInner: { alignItems: 'center', justifyContent: 'center', width: '100%', zIndex: 2 },
  woodTitleTxt: {
    fontSize: 21,
    lineHeight: 26,
    fontWeight: '900',
    color: '#FDE047',
    textAlign: 'center',
    textShadowColor: '#451A03',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 3,
  },
  woodTitleTxtWide: { fontSize: 26, lineHeight: 31 },
  taglinePill: {
    backgroundColor: '#FEF9E7',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 4.5,
    borderWidth: 1.5,
    borderColor: '#CA8A04',
    maxWidth: '100%',
  },
  taglineTxt: { fontSize: 10.5, lineHeight: 14, fontWeight: '900', color: '#451A03', textAlign: 'center' },
  cornerClapper: { position: 'absolute', right: 10, bottom: 6, width: 58, height: 48, zIndex: 3 },

  summaryCard: {
    marginTop: -12,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 2,
    borderColor: '#D1FAE5',
    paddingVertical: 9,
    paddingHorizontal: 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    shadowColor: '#14532D',
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
    zIndex: 4,
  },
  summaryCol: { flex: 1, minWidth: 0, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3, gap: 4 },
  summaryLabelRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, maxWidth: '100%' },
  summaryIcon: { width: 17, height: 17, flexShrink: 0 },
  summaryLabel: { fontSize: 11.5, fontWeight: '800', color: '#1E293B' },
  xpPill: { backgroundColor: '#7C3AED', borderRadius: 999, paddingHorizontal: 11, paddingVertical: 4, minWidth: 64, alignItems: 'center' },
  xpPillTxt: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '900' },
  coinsPill: { backgroundColor: '#FACC15', borderRadius: 999, paddingHorizontal: 13, paddingVertical: 4, minWidth: 58, alignItems: 'center', borderWidth: 1, borderColor: '#EAB308' },
  coinsPillTxt: { color: '#451A03', fontSize: 13, fontWeight: '900' },
  watchedPill: { backgroundColor: '#BBF7D0', borderRadius: 999, paddingHorizontal: 16, paddingVertical: 4, minWidth: 54, alignItems: 'center', borderWidth: 1, borderColor: '#86EFAC' },
  watchedPillTxt: { color: '#14532D', fontSize: 13, fontWeight: '900' },
  summaryDivider: { width: 1, height: 36, backgroundColor: '#E2E8F0' },

  searchRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: '#BBF7D0',
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  searchIcon: { fontSize: 15 },
  searchInput: { flex: 1, fontSize: 13.5, fontWeight: '700', color: '#0F172A', paddingVertical: 2 },
  filterToggleCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
  },

  chipsScroll: { width: '100%', flexGrow: 0 },
  chipsRow: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingVertical: 2 },
  subjPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: '#BBF7D0',
    paddingHorizontal: 12,
    paddingVertical: 6.5,
  },
  subjPillActive: { backgroundColor: '#16A34A', borderColor: '#15803D' },
  subjIcon: { fontSize: 12.5 },
  subjTxt: { fontSize: 12.5, fontWeight: '900', color: '#1E293B' },
  subjTxtActive: { color: '#FFFFFF' },
  sortPill: {
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    paddingHorizontal: 13,
    paddingVertical: 6,
  },
  sortPillActive: { backgroundColor: '#7C3AED', borderColor: '#6D28D9' },
  sortTxt: { fontSize: 12, fontWeight: '900', color: '#334155' },
  sortTxtActive: { color: '#FFFFFF' },

  errCard: {
    backgroundColor: '#FEF3C7',
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: '#F59E0B',
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  errTxt: { flex: 1, fontSize: 12.5, fontWeight: '800', color: '#92400E' },
  retryBtn: { backgroundColor: '#16A34A', borderRadius: 999, paddingHorizontal: 14, paddingVertical: 7 },
  retryBtnTxt: { color: '#FFFFFF', fontSize: 12, fontWeight: '900' },

  loadingCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: '#BBF7D0',
    padding: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  loadingTxt: { fontSize: 13.5, fontWeight: '800', color: '#15803D' },

  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 2,
    borderColor: '#BBF7D0',
    padding: 22,
    alignItems: 'center',
    gap: 8,
  },
  emptyDino: { width: 96, height: 96 },
  emptyTitle: { fontSize: 16, fontWeight: '900', color: '#0F172A', textAlign: 'center' },
  emptySub: { fontSize: 12.5, color: '#64748B', textAlign: 'center', maxWidth: 440 },
  emptyCtaBtn: { marginTop: 4, backgroundColor: '#16A34A', borderRadius: 999, paddingHorizontal: 18, paddingVertical: 9 },
  emptyCtaTxt: { color: '#FFFFFF', fontSize: 13, fontWeight: '900' },

  cardsGrid: { gap: 10, width: '100%' },
  cardsGridWide: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12, columnGap: 12 },
  recCard: {
    width: '100%',
    borderRadius: 18,
    borderWidth: 2,
    padding: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    shadowColor: '#0F172A',
    shadowOpacity: 0.06,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  recCardHalf: { width: '49%' },
  recCardGreen: { backgroundColor: '#F0FDF4', borderColor: '#4ADE80' },
  recCardYellow: { backgroundColor: '#FFFBEB', borderColor: '#FBBF24' },
  recCardPurple: { backgroundColor: '#F5F3FF', borderColor: '#C084FC' },

  recThumbBox: {
    position: 'relative',
    width: 84,
    height: 78,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: '#0F172A',
    flexShrink: 0,
  },
  recThumbImg: { width: '100%', height: '100%' },
  thumbPlayBadge: {
    position: 'absolute',
    right: 4,
    bottom: 4,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(15,23,42,0.78)',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbPlayIcon: { color: '#FFFFFF', fontSize: 9.5, marginLeft: 1 },
  thumbBookmarkBtn: {
    position: 'absolute',
    top: 3,
    left: 3,
    backgroundColor: 'rgba(255,255,255,0.88)',
    borderRadius: 8,
    paddingHorizontal: 4,
    paddingVertical: 1,
  },

  recMidCol: { flex: 1, minWidth: 0, gap: 2 },
  recTitle: { fontSize: 14.5, fontWeight: '900', color: '#0F172A' },
  recTopic: { fontSize: 12, fontWeight: '700', color: '#475569' },
  recMetaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 2 },
  recMetaTxt: { fontSize: 11.5, fontWeight: '800', color: '#1E293B' },
  resumeBarRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 3 },
  resumeTrack: { flex: 1, height: 6, backgroundColor: '#CBD5E1', borderRadius: 999, overflow: 'hidden' },
  resumeFill: { height: '100%', backgroundColor: '#7C3AED', borderRadius: 999 },
  resumePct: { fontSize: 10.5, fontWeight: '900', color: '#6D28D9' },

  recActionCol: { flexShrink: 0, alignItems: 'flex-end', justifyContent: 'center' },
  watchGreenBtn: { backgroundColor: '#16A34A', borderRadius: 999, paddingHorizontal: 13, paddingVertical: 8 },
  resumeBtn: { backgroundColor: '#7C3AED', borderRadius: 999, paddingHorizontal: 13, paddingVertical: 8 },
  watchGreenTxt: { color: '#FFFFFF', fontSize: 12, lineHeight: 14.5, fontWeight: '900', textAlign: 'center' },
  unlockPillBtn: { backgroundColor: '#6D28D9', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8 },
  unlockPillTxt: { color: '#FFFFFF', fontSize: 12, fontWeight: '900' },

  // Player screen styles
  backBarBtn: {
    alignSelf: 'flex-start',
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: '#86EFAC',
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  backBarTxt: { fontSize: 12.5, fontWeight: '900', color: '#14532D' },
  playerMainRow: { flexDirection: 'row', gap: 12 },
  lockedBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 20,
    alignItems: 'center',
    gap: 10,
    borderWidth: 2,
    borderColor: '#A78BFA',
  },
  lockedTitle: { fontSize: 17, fontWeight: '900', color: '#0F172A', textAlign: 'center' },
  lockedDesc: { fontSize: 13, color: '#475569', fontWeight: '700' },
  unlockMainBtn: { backgroundColor: '#6D28D9', borderRadius: 999, paddingHorizontal: 22, paddingVertical: 11 },
  unlockMainTxt: { color: '#FFFFFF', fontSize: 14, fontWeight: '900' },
  playerControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#0F172A',
    paddingHorizontal: 10,
    paddingVertical: 8,
    flexWrap: 'wrap',
  },
  playCircleBtn: { width: 32, height: 32, borderRadius: 16, backgroundColor: '#16A34A', alignItems: 'center', justifyContent: 'center' },
  skipBtn: { paddingHorizontal: 6, paddingVertical: 4 },
  skipTxt: { color: '#E2E8F0', fontSize: 12, fontWeight: '900' },
  clockTxt: { color: '#CBD5E1', fontSize: 11.5, fontWeight: '800' },
  speedPill: { backgroundColor: '#334155', borderRadius: 8, paddingHorizontal: 7, paddingVertical: 3 },
  infoCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 14,
    gap: 8,
    borderWidth: 1.5,
    borderColor: '#BBF7D0',
  },
  lessonTitle: { fontSize: 16, fontWeight: '900', color: '#0F172A' },
  teacherTag: { fontSize: 12.5, fontWeight: '800', color: '#15803D' },
  playerTabRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
  playerTabPill: {
    backgroundColor: '#F1F5F9',
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  playerTabPillActive: { backgroundColor: '#16A34A' },
  playerTabTxt: { fontSize: 12, fontWeight: '800', color: '#334155' },
  emptyTabTxt: { fontSize: 12.5, color: '#64748B', fontStyle: 'italic' },
  descBody: { fontSize: 13, color: '#334155', lineHeight: 19 },
  matRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 9,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  matTitle: { flex: 1, fontSize: 13, fontWeight: '800', color: '#0F172A' },
  openTaskBtn: { backgroundColor: '#7C3AED', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 5 },
});
