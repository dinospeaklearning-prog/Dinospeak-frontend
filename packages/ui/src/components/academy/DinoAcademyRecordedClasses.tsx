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
  View,
} from 'react-native';
import { useResponsive } from '../../hooks/useResponsive';
import { useLanguage } from '../../theme/LanguageContext';
import { useStudentAuth } from '../../theme/StudentAuthContext';
import { getSubjectThumbnailUri } from './AcademyArtwork';
import {
  AcademyClassThumbnail,
  AcademyWoodHeader,
  AcademyXpUnlockModal,
} from './AcademyShared';
import {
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

export function DinoAcademyRecordedClasses({
  apiUrl,
  initialClassId,
  onNavigate,
  onNavigateTab,
}: DinoAcademyRecordedClassesProps) {
  const { width } = useResponsive();
  const { mode: lang } = useLanguage();
  const { sessionToken, handleUnauthorized } = useStudentAuth();

  const [landing, setLanding] = useState<AcademyLandingResponse | null>(null);
  const [assignments, setAssignments] = useState<AcademyAssignmentOut[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(initialClassId ?? null);
  const [activeTab, setActiveTab] = useState<'materials' | 'notes' | 'homework' | 'quiz'>('materials');
  const [loading, setLoading] = useState(true);

  // Protected video streaming & custom player controls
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

  const isDesktop = width >= 940;
  const isTablet = width >= 760;

  const loadData = useCallback(async () => {
    if (!sessionToken) return;
    setLoading(true);
    try {
      const [lRes, aRes] = await Promise.all([
        fetch(`${apiUrl}/student/academy/landing`, {
          headers: { Authorization: `Bearer ${sessionToken}` },
        }),
        fetch(`${apiUrl}/student/academy/assignments`, {
          headers: { Authorization: `Bearer ${sessionToken}` },
        }),
      ]);
      if (lRes.status === 401 || aRes.status === 401) {
        handleUnauthorized();
        return;
      }
      if (lRes.ok) {
        const body: AcademyLandingResponse = await lRes.json();
        setLanding(body);
        if (body.recorded_classes.length > 0) {
          setSelectedId((prev) => {
            if (initialClassId && body.recorded_classes.some((c) => c.id === initialClassId)) {
              return initialClassId;
            }
            if (prev && body.recorded_classes.some((c) => c.id === prev)) {
              return prev;
            }
            const firstUnlocked = body.recorded_classes.find((c) => c.is_unlocked || c.required_xp === 0);
            return (firstUnlocked || body.recorded_classes[0]).id;
          });
        }
      }
      if (aRes.ok) {
        setAssignments(await aRes.json());
      }
    } finally {
      setLoading(false);
    }
  }, [apiUrl, sessionToken, initialClassId, handleUnauthorized]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const recordedList = landing?.recorded_classes || [];
  const activeClass = useMemo(
    () => recordedList.find((c) => c.id === selectedId) || recordedList[0] || null,
    [recordedList, selectedId],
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
            return {
              ...prev,
              available_xp: upd.available_xp ?? prev.available_xp,
              total_earned_xp: upd.total_earned_xp ?? prev.total_earned_xp,
              recorded_classes: prev.recorded_classes.map(patchItem),
              continue_watching: prev.continue_watching.map(patchItem),
            };
          });
        }
      } catch {
        // ignore transient network glitches during heartbeat
      }
    },
    [apiUrl, sessionToken],
  );

  // Fetch protected HMAC stream token whenever unlocked class changes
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
            setVideoNotice('Protected video stream is not uploaded yet for this lesson.');
          }
          return;
        }
        const tokData = await res.json();
        if (cancelled) return;
        const base = apiUrl.replace(/\/+$/, '');
        const full = `${base}${tokData.stream_url}`;
        setStreamFullUrl(full);
        setInitialResumeSec(Number(tokData.last_position_sec || 0));
      } catch {
        if (!cancelled) setVideoNotice('Could not load protected video stream.');
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [activeClass?.id, activeClass?.is_unlocked, activeClass?.required_xp, apiUrl, sessionToken]);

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
      setUnlockTarget(null);
      await loadData();
    } catch {
      setUnlockErr('Network error while unlocking.');
    } finally {
      setUnlockBusy(false);
    }
  };

  const togglePlay = () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) {
      v.play().catch(() => {});
    } else {
      v.pause();
    }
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
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else if (playerBoxRef.current.requestFullscreen) {
      playerBoxRef.current.requestFullscreen().catch(() => {});
    }
  };

  const classAssignments = useMemo(() => {
    if (!activeClass) return [];
    const kind = activeTab === 'homework' ? 'homework' : 'quiz';
    return assignments.filter(
      (a) => a.kind === kind && (a.academy_class_id === activeClass.id || a.subject.toLowerCase() === activeClass.subject.toLowerCase()),
    );
  }, [assignments, activeClass, activeTab]);

  const pct = totalSec > 0
    ? Math.min(100, Math.round((currentSec / totalSec) * 100))
    : activeClass?.watch_progress_percent ?? 0;

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.scrollContent}>
      <AcademyWoodHeader
        title="Dino Academy"
        subtitle={lang === 'ta' ? 'பதிவு செய்யப்பட்ட வகுப்புகள்' : 'Recorded Classes'}
        tagline={lang === 'ta' ? 'எப்போது வேண்டுமானாலும் சிறந்த பாடங்களைப் பாருங்கள்!' : 'Learn anytime, anywhere with expert lessons!'}
        availableXp={landing?.available_xp ?? 0}
        totalEarnedXp={landing?.total_earned_xp ?? 0}
        compact
        isWide={isTablet}
      />

      {loading && !landing ? (
        <View style={styles.emptyCard}>
          <ActivityIndicator size="large" color="#16A34A" />
          <Text style={{ color: '#15803D', fontWeight: '800' }}>Loading Recorded Classes...</Text>
        </View>
      ) : !activeClass ? (
        <View style={styles.emptyCard}>
          <Text style={{ fontSize: 38 }}>🎬</Text>
          <Text style={styles.emptyTitle}>
            {lang === 'ta' ? 'பதிவு செய்யப்பட்ட வகுப்புகள் எதுவும் இல்லை' : 'No Recorded Classes Published Yet'}
          </Text>
          <Text style={styles.emptySub}>
            {lang === 'ta'
              ? 'உங்கள் வகுப்பிற்கான பதிவு செய்யப்பட்ட பாடங்களை ஆசிரியர் பதிவேற்றும்போது இங்கே தோன்றும்.'
              : 'Recorded MP4/WebM lessons uploaded and published by your teachers will appear here.'}
          </Text>
        </View>
      ) : (
        <View style={[styles.mainRow, !isDesktop && { flexDirection: 'column' }]}>
          {/* Main Video Player + Details Column */}
          <View style={styles.centerCol}>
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
                    ⭐ {lang === 'ta' ? `${activeClass.required_xp} XP கொடுத்து வீடியோவைத் திற` : `Unlock Lesson for ${activeClass.required_xp} XP`}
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
                <div style={{ position: 'relative', width: '100%', aspectRatio: '16 / 9', maxHeight: 430, backgroundColor: '#020617' }}>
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
                        if (v) saveProgress(activeClass.id, v.currentTime, v.duration || totalSec, true);
                      }}
                      onEnded={() => {
                        setIsPlaying(false);
                        const v = videoRef.current;
                        if (v) {
                          const d = v.duration || totalSec || 10;
                          saveProgress(activeClass.id, d, d, true);
                        }
                      }}
                      onTimeUpdate={() => {
                        const v = videoRef.current;
                        if (!v) return;
                        setCurrentSec(v.currentTime);
                        if (v.duration) setTotalSec(v.duration);
                        saveProgress(activeClass.id, v.currentTime, v.duration || totalSec, false);
                      }}
                      style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                    />
                  ) : (
                    <View style={{ flex: 1, height: '100%', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
                      <Text style={{ color: '#F8FAFC', fontWeight: '800', textAlign: 'center' }}>
                        {videoNotice || 'Preparing protected stream...'}
                      </Text>
                    </View>
                  )}
                </div>

                {/* Custom Player Bar matching Reference Image 3 */}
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

                  {/* Interactive Seek Progress Track */}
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
                      minWidth: 80,
                      height: 8,
                      backgroundColor: '#334155',
                      borderRadius: 999,
                      cursor: 'pointer',
                      position: 'relative',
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

            {/* Metadata + Description + Progress Card matching Reference Image 3 */}
            <View style={styles.infoCard}>
              <View style={styles.titleBar}>
                <Text style={styles.lessonTitle}>
                  📖 {lang === 'ta' && activeClass.tamil_title ? activeClass.tamil_title : activeClass.title}
                </Text>
                <Text style={styles.teacherTag}>
                  👨‍🏫 {lang === 'ta' ? 'ஆசிரியர்' : 'Teacher'} : {activeClass.teacher_name}
                </Text>
              </View>

              <View style={styles.metaPillsRow}>
                <View style={[styles.metaChip, { backgroundColor: '#EDE9FE' }]}>
                  <Text style={[styles.metaChipTxt, { color: '#6D28D9' }]}>Subject : {activeClass.subject}</Text>
                </View>
                <View style={[styles.metaChip, { backgroundColor: '#DBEAFE' }]}>
                  <Text style={[styles.metaChipTxt, { color: '#1D4ED8' }]}>Class : {activeClass.class_level}</Text>
                </View>
                <View style={[styles.metaChip, { backgroundColor: '#DCFCE7' }]}>
                  <Text style={[styles.metaChipTxt, { color: '#15803D' }]}>
                    Language : {activeClass.language === 'ta' ? 'Tamil' : activeClass.language === 'both' ? 'EN + TA' : 'English'}
                  </Text>
                </View>
                {activeClass.chapter ? (
                  <View style={[styles.metaChip, { backgroundColor: '#FEF3C7' }]}>
                    <Text style={[styles.metaChipTxt, { color: '#92400E' }]}>Chapter : {activeClass.chapter}</Text>
                  </View>
                ) : null}
                {activeClass.topic ? (
                  <View style={[styles.metaChip, { backgroundColor: '#FCE7F3' }]}>
                    <Text style={[styles.metaChipTxt, { color: '#9D174D' }]}>Topic : {activeClass.topic}</Text>
                  </View>
                ) : null}
              </View>

              <View style={[styles.descAndStatusGrid, !isTablet && { flexDirection: 'column' }]}>
                <View style={styles.descBox}>
                  <Text style={styles.descHeading}>📄 {lang === 'ta' ? 'விளக்கம்' : 'Description'}</Text>
                  <Text style={styles.descBody}>
                    {(lang === 'ta' && activeClass.tamil_description) ||
                      activeClass.description ||
                      'Complete video lesson covering key textbook concepts and examples.'}
                  </Text>
                </View>

                <View style={styles.statusRightBox}>
                  <View style={styles.contBox}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Text style={{ fontSize: 12.5, fontWeight: '900', color: '#0F172A' }}>
                        ▶️ {lang === 'ta' ? 'பார்த்த அளவு' : 'Continue Watching'}
                      </Text>
                      <Text style={{ fontSize: 13, fontWeight: '900', color: '#15803D' }}>{pct}%</Text>
                    </View>
                    <View style={styles.barTrack}>
                      <View style={[styles.barFill, { width: `${Math.max(3, pct)}%` }]} />
                    </View>
                    <Text style={{ fontSize: 11, color: '#64748B', fontWeight: '700' }}>
                      Last watched : {formatDurationClock(currentSec || activeClass.watch_position_sec)} /{' '}
                      {formatDurationClock(totalSec || activeClass.duration_minutes * 60)}
                    </Text>
                  </View>

                  <View style={styles.xpStatusBox}>
                    <Text style={{ fontSize: 12.5, fontWeight: '900', color: '#0F172A' }}>
                      ⭐ {lang === 'ta' ? 'XP நிலை' : 'XP Unlock Status'}
                    </Text>
                    <Text style={{ fontSize: 12.5, fontWeight: '900', color: activeClass.is_unlocked ? '#16A34A' : '#7C3AED' }}>
                      {activeClass.is_unlocked
                        ? `✅ Unlocked • Spent : ${activeClass.xp_paid} XP`
                        : activeClass.required_xp === 0
                        ? '✅ Free Lesson (+' + activeClass.reward_xp + ' XP reward)'
                        : `🔒 Cost : ${activeClass.required_xp} XP`}
                    </Text>
                    <Pressable
                      onPress={() => {
                        if (videoRef.current) {
                          videoRef.current.currentTime = 0;
                          videoRef.current.play().catch(() => {});
                        }
                      }}
                      style={styles.watchAgainBtn}
                    >
                      <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '900' }}>
                        ▶ {pct >= 95 ? (lang === 'ta' ? 'மீண்டும் பார்' : 'Watch Again') : (lang === 'ta' ? 'இப்போது இயக்கு' : 'Play / Replay')}
                      </Text>
                    </Pressable>
                  </View>
                </View>
              </View>

              {/* Bottom 4 Interactive Tabs */}
              <View style={styles.tabsRow}>
                {(
                  [
                    { key: 'materials', icon: '📚', en: 'Class Materials', ta: 'பாடக் கோப்புகள்' },
                    { key: 'notes', icon: '📘', en: 'Notes', ta: 'குறிப்புகள்' },
                    { key: 'homework', icon: '📝', en: 'Homework', ta: 'வீட்டுப்பாடம்' },
                    { key: 'quiz', icon: '🏆', en: 'Quiz', ta: 'வினாடி வினா' },
                  ] as const
                ).map((tb) => (
                  <Pressable
                    key={tb.key}
                    onPress={() => setActiveTab(tb.key)}
                    style={[styles.tabBtn, activeTab === tb.key && styles.tabBtnActive]}
                  >
                    <Text style={[styles.tabBtnTxt, activeTab === tb.key && { color: '#FFFFFF' }]}>
                      {tb.icon} {lang === 'ta' ? tb.ta : tb.en}
                    </Text>
                  </Pressable>
                ))}
              </View>

              {activeTab === 'materials' ? (
                <View style={{ gap: 7 }}>
                  {activeClass.materials_json.length === 0 ? (
                    <Text style={{ fontSize: 12.5, color: '#64748B' }}>No downloadable files attached to this recording.</Text>
                  ) : (
                    activeClass.materials_json.map((m, idx) => (
                      <Pressable
                        key={idx}
                        onPress={() => {
                          const u = resolveAcademyAssetUrl(apiUrl, m.file_url);
                          if (u) Linking.openURL(u);
                        }}
                        style={styles.matRow}
                      >
                        <View style={styles.matTag}>
                          <Text style={{ color: '#FFFFFF', fontSize: 10, fontWeight: '900' }}>
                            {(m.file_type || 'PDF').toUpperCase()}
                          </Text>
                        </View>
                        <Text style={styles.matName}>{m.title}</Text>
                        <Text style={{ color: '#2563EB', fontSize: 16, fontWeight: '900' }}>⬇</Text>
                      </Pressable>
                    ))
                  )}
                </View>
              ) : activeTab === 'notes' ? (
                <Text style={styles.descBody}>
                  {(lang === 'ta' && activeClass.tamil_description) || activeClass.description || 'Lesson notes unavailable.'}
                </Text>
              ) : (
                <View style={{ gap: 7 }}>
                  {classAssignments.length === 0 ? (
                    <Text style={{ fontSize: 12.5, color: '#64748B' }}>No {activeTab} for this topic yet.</Text>
                  ) : (
                    classAssignments.map((a) => (
                      <View key={a.id} style={styles.matRow}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.matName}>{a.title}</Text>
                          <Text style={{ fontSize: 11, color: '#64748B', fontWeight: '700' }}>
                            Status: {a.submission_status} • +{a.xp_reward} XP
                          </Text>
                        </View>
                        <Pressable onPress={() => onNavigate('academy_homework')} style={styles.openTaskPill}>
                          <Text style={{ color: '#FFFFFF', fontSize: 11.5, fontWeight: '900' }}>Open →</Text>
                        </Pressable>
                      </View>
                    ))
                  )}
                </View>
              )}
            </View>
          </View>

          {/* Right Recorded Sidebar matching Reference Image 3 */}
          <View style={[styles.rightCol, !isDesktop && { width: '100%' }]}>
            <View style={styles.sidePanel}>
              <View style={styles.purpleHdr}>
                <Text style={styles.purpleHdrTxt}>
                  🏅 {lang === 'ta' ? 'பரிந்துரைக்கப்பட்ட பதிவுகள்' : 'Recommended Recorded Classes'}
                </Text>
              </View>
              <View style={styles.sideList}>
                {(landing?.recommendations || recordedList).filter((c) => c.class_type === 'recorded').slice(0, 4).map((cls) => (
                  <Pressable key={cls.id} onPress={() => setSelectedId(cls.id)} style={styles.recItem}>
                    <Image
                      source={{ uri: resolveAcademyAssetUrl(apiUrl, cls.thumbnail_url) || getSubjectThumbnailUri(cls.subject, cls.title) }}
                      style={styles.recImg}
                      resizeMode="cover"
                    />
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text numberOfLines={1} style={styles.recTitle}>{cls.title}</Text>
                      <Text numberOfLines={1} style={styles.recMeta}>
                        Class {cls.class_level} | {cls.chapter || cls.subject}
                      </Text>
                      <Text style={{ fontSize: 11.5, fontWeight: '900', color: '#D97706' }}>
                        ⭐ {cls.is_unlocked ? 'Unlocked' : `${cls.required_xp} XP`}
                      </Text>
                    </View>
                    <View style={styles.playRoundBtn}>
                      <Text style={{ color: '#FFFFFF', fontSize: 11 }}>▶</Text>
                    </View>
                  </Pressable>
                ))}
              </View>
            </View>

            <View style={styles.sidePanel}>
              <View style={styles.purpleHdr}>
                <Text style={styles.purpleHdrTxt}>
                  🎬 {lang === 'ta' ? 'என் பதிவு வகுப்புகள்' : 'My Recorded Classes'}
                </Text>
                <Pressable onPress={() => onNavigate('academy_my_classes')}>
                  <Text style={{ color: '#E0E7FF', fontSize: 11.5, fontWeight: '800' }}>View All</Text>
                </Pressable>
              </View>
              <View style={styles.sideList}>
                {recordedList.slice(0, 5).map((cls) => (
                  <Pressable
                    key={cls.id}
                    onPress={() => setSelectedId(cls.id)}
                    style={[styles.recItem, cls.id === activeClass.id && { borderColor: '#16A34A', backgroundColor: '#F0FDF4' }]}
                  >
                    <Image
                      source={{ uri: resolveAcademyAssetUrl(apiUrl, cls.thumbnail_url) || getSubjectThumbnailUri(cls.subject, cls.title) }}
                      style={styles.recImg}
                      resizeMode="cover"
                    />
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text numberOfLines={1} style={styles.recTitle}>{cls.title}</Text>
                      <Text style={{ fontSize: 11, fontWeight: '800', color: '#15803D' }}>
                        {cls.watch_progress_percent}% | {formatMinutesLabel(cls.duration_minutes, lang)}
                      </Text>
                    </View>
                    <View style={styles.playRoundBtn}>
                      <Text style={{ color: '#FFFFFF', fontSize: 11 }}>▶</Text>
                    </View>
                  </Pressable>
                ))}
              </View>
            </View>
          </View>
        </View>
      )}

      <AcademyXpUnlockModal
        visible={Boolean(unlockTarget)}
        targetClass={unlockTarget}
        availableXp={landing?.available_xp ?? 0}
        totalEarnedXp={landing?.total_earned_xp ?? 0}
        busy={unlockBusy}
        errorMsg={unlockErr}
        onConfirm={handleConfirmUnlock}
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
  root: { flex: 1 },
  scrollContent: { paddingBottom: 24 },
  emptyCard: {
    backgroundColor: 'rgba(255,255,255,0.96)',
    borderRadius: 20,
    padding: 32,
    alignItems: 'center',
    gap: 10,
    borderWidth: 2,
    borderColor: '#BBF7D0',
  },
  emptyTitle: { fontSize: 18, fontWeight: '900', color: '#0F172A', textAlign: 'center' },
  emptySub: { fontSize: 13, color: '#475569', fontWeight: '600', textAlign: 'center', maxWidth: 460 },
  mainRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  centerCol: { flex: 1.75, gap: 12, minWidth: 0 },
  rightCol: { width: 288, gap: 12 },
  lockedBox: {
    backgroundColor: 'rgba(255,255,255,0.96)',
    borderRadius: 18,
    padding: 22,
    alignItems: 'center',
    gap: 10,
    borderWidth: 2,
    borderColor: '#DDD6FE',
  },
  lockedTitle: { fontSize: 17, fontWeight: '900', color: '#0F172A', textAlign: 'center' },
  lockedDesc: { fontSize: 13, color: '#475569', fontWeight: '700' },
  unlockMainBtn: {
    backgroundColor: '#7C3AED',
    borderRadius: 999,
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  unlockMainTxt: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '900' },
  playerControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: 'rgba(15,23,42,0.94)',
    flexWrap: 'wrap',
  },
  playCircleBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#16A34A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  skipBtn: { paddingHorizontal: 7, paddingVertical: 4, borderRadius: 6, backgroundColor: '#1E293B' },
  skipTxt: { color: '#E2E8F0', fontSize: 11.5, fontWeight: '800' },
  clockTxt: { color: '#F8FAFC', fontSize: 11.5, fontWeight: '800' },
  speedPill: { backgroundColor: '#7C3AED', borderRadius: 6, paddingHorizontal: 8, paddingVertical: 4 },
  infoCard: {
    backgroundColor: 'rgba(255,255,255,0.96)',
    borderRadius: 18,
    padding: 14,
    gap: 10,
    borderWidth: 1.5,
    borderColor: '#BBF7D0',
  },
  titleBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  lessonTitle: { fontSize: 17, fontWeight: '900', color: '#0F172A' },
  teacherTag: { fontSize: 12.5, fontWeight: '800', color: '#334155' },
  metaPillsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  metaChip: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  metaChipTxt: { fontSize: 11.5, fontWeight: '800' },
  descAndStatusGrid: { flexDirection: 'row', gap: 10 },
  descBox: { flex: 1.2, backgroundColor: '#F8FAFC', borderRadius: 14, padding: 11, borderWidth: 1, borderColor: '#E2E8F0', gap: 4 },
  descHeading: { fontSize: 13, fontWeight: '900', color: '#0F172A' },
  descBody: { fontSize: 12.5, color: '#334155', fontWeight: '600', lineHeight: 19 },
  statusRightBox: { flex: 1, gap: 8 },
  contBox: { backgroundColor: '#F0FDF4', borderRadius: 14, padding: 10, borderWidth: 1, borderColor: '#BBF7D0', gap: 5 },
  barTrack: { height: 8, backgroundColor: '#CBD5E1', borderRadius: 999, overflow: 'hidden' },
  barFill: { height: '100%', backgroundColor: '#16A34A', borderRadius: 999 },
  xpStatusBox: { backgroundColor: '#FEFCE8', borderRadius: 14, padding: 10, borderWidth: 1, borderColor: '#FDE047', gap: 5, alignItems: 'flex-start' },
  watchAgainBtn: { backgroundColor: '#16A34A', borderRadius: 999, paddingHorizontal: 14, paddingVertical: 6, marginTop: 2 },
  tabsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  tabBtn: { flex: 1, minWidth: 110, backgroundColor: '#F1F5F9', borderRadius: 12, paddingVertical: 9, alignItems: 'center' },
  tabBtnActive: { backgroundColor: '#16A34A' },
  tabBtnTxt: { fontSize: 12, fontWeight: '800', color: '#1E293B' },
  matRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  matTag: { backgroundColor: '#DC2626', borderRadius: 6, paddingHorizontal: 7, paddingVertical: 3 },
  matName: { flex: 1, fontSize: 13, fontWeight: '800', color: '#0F172A' },
  openTaskPill: { backgroundColor: '#7C3AED', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  sidePanel: {
    backgroundColor: 'rgba(255,255,255,0.96)',
    borderRadius: 18,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: '#D8B4FE',
  },
  purpleHdr: {
    backgroundColor: '#8B5CF6',
    paddingHorizontal: 12,
    paddingVertical: 9,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  purpleHdrTxt: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '900' },
  sideList: { padding: 10, gap: 8 },
  recItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 7,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  recImg: { width: 58, height: 42, borderRadius: 8 },
  recTitle: { fontSize: 12.5, fontWeight: '800', color: '#0F172A' },
  recMeta: { fontSize: 11, fontWeight: '600', color: '#64748B' },
  playRoundBtn: { width: 26, height: 26, borderRadius: 13, backgroundColor: '#16A34A', alignItems: 'center', justifyContent: 'center' },
});
