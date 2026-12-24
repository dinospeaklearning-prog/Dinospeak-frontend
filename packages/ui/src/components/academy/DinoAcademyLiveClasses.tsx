/// <reference path="../../assets.d.ts" />
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Linking,
  Modal,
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
  ACADEMY_BOOKS_STACK_URI,
  LIVE_WOOD_SIGN_URI,
  QA_HOMEWORK_URI,
  QA_MATERIALS_URI,
  QA_NOTES_URI,
  QA_QUIZ_URI,
  STAT_COINS_ICON_URI,
  STAT_PROGRESS_ICON_URI,
  STAT_XP_ICON_URI,
  getLiveClassThumbUri,
} from './AcademyArtwork';
import { DinoLiveClassroomStage } from './DinoLiveClassroomStage';
import { AcademyXpUnlockModal } from './AcademyShared';
import {
  AcademyClassOut,
  AcademyLandingResponse,
  AcademyLiveDoubtOut,
  AcademySectionKey,
  formatLocalSchedule,
  resolveAcademyAssetUrl,
} from './AcademyTypes';

export interface DinoAcademyLiveClassesProps {
  apiUrl: string;
  initialClassId?: number | null;
  onNavigate: (sec: AcademySectionKey, classId?: number) => void;
  onNavigateTab?: (tabKey: string) => void;
  onLiveRoomActiveChange?: (active: boolean) => void;
  onExitLiveRoom?: (endedNormally?: boolean, isCourseBatch?: boolean) => void;
}

// Instant module-level cache so revisiting Live Classes displays immediately without blocking
const liveClassesLandingCache = new Map<string, AcademyLandingResponse>();

export function DinoAcademyLiveClasses({
  apiUrl,
  initialClassId,
  onNavigate,
  onNavigateTab,
  onLiveRoomActiveChange,
  onExitLiveRoom,
}: DinoAcademyLiveClassesProps) {
  const { width } = useResponsive();
  const { mode: lang, t } = useLanguage();
  const { sessionToken, student, profileLoading, handleUnauthorized } = useStudentAuth();

  const cacheKey = `${apiUrl}:${student?.id ?? 0}`;
  const [landing, setLanding] = useState<AcademyLandingResponse | null>(
    () => liveClassesLandingCache.get(cacheKey) ?? null
  );
  const [loading, setLoading] = useState<boolean>(
    () => !liveClassesLandingCache.has(cacheKey)
  );
  const [activeTab, setActiveTab] = useState<'upcoming' | 'completed'>('upcoming');

  const [waitingClassId, setWaitingClassId] = useState<number | null>(null);
  const [joinedRoomId, setJoinedRoomId] = useState<number | null>(null);
  const [handledInitialId, setHandledInitialId] = useState<number | null>(null);

  const [unlockTarget, setUnlockTarget] = useState<AcademyClassOut | null>(null);
  const [unlockBusy, setUnlockBusy] = useState(false);
  const [unlockErr, setUnlockErr] = useState<string | null>(null);

  // Quick Access modals for Class Materials & Notes (keeps listing page uncluttered)
  const [quickModal, setQuickModal] = useState<'materials' | 'notes' | null>(null);

  // Optional Waiting Room doubt box & live session meta
  const [doubts, setDoubts] = useState<AcademyLiveDoubtOut[]>([]);
  const [doubtText, setDoubtText] = useState('');
  const [sendingDoubt, setSendingDoubt] = useState(false);
  const [waitingMeta, setWaitingMeta] = useState<{
    live_started: boolean;
    can_join: boolean;
    join_blocked_reason?: string | null;
    participant_count: number;
    max_live_capacity: number;
    teacher_name: string;
    teacher_photo_url?: string | null;
    scheduled_date_ist: string;
    start_time_ist: string;
    end_time_ist: string;
    status: string;
    is_course_batch_class?: boolean;
    course_name?: string;
    batch_name?: string;
    class_label?: string;
    assigned_count?: number;
  } | null>(null);

  const isWide = width >= 740;
  const isTightPhone = width < 370;

  const loadData = useCallback(
    async (silent = false) => {
      if (!sessionToken) return;
      if (!silent && !liveClassesLandingCache.has(cacheKey)) {
        setLoading(true);
      }
      try {
        const res = await fetch(`${apiUrl}/student/academy/landing`, {
          headers: { Authorization: `Bearer ${sessionToken}` },
        });
        if (res.status === 401) {
          handleUnauthorized();
          return;
        }
        if (res.ok) {
          const body = (await res.json()) as AcademyLandingResponse;
          liveClassesLandingCache.set(cacheKey, body);
          setLanding(body);
        }
      } catch {
        // Keep visible cached state on transient offline hiccup
      } finally {
        setLoading(false);
      }
    },
    [apiUrl, cacheKey, sessionToken, handleUnauthorized]
  );

  useEffect(() => {
    void loadData(false);
  }, [loadData]);

  const liveClasses = useMemo(() => landing?.live_classes || [], [landing]);

  // Handle explicit deep-link class entry once when landing data is ready
  useEffect(() => {
    if (!initialClassId || handledInitialId === initialClassId || liveClasses.length === 0) {
      return;
    }
    const matched = liveClasses.find((c) => c.id === initialClassId);
    setHandledInitialId(initialClassId);
    if (!matched) return;
    if (!matched.is_unlocked && matched.required_xp > 0) {
      setUnlockErr(null);
      setUnlockTarget(matched);
    } else if (matched.status === 'live') {
      setWaitingClassId(null);
      setJoinedRoomId(matched.id);
    } else if (matched.status === 'scheduled' || matched.status === 'published') {
      setWaitingClassId(matched.id);
    } else {
      setActiveTab('completed');
    }
  }, [initialClassId, handledInitialId, liveClasses]);

  const upcomingClasses = useMemo(() => {
    const active = liveClasses.filter(
      (c) => c.status !== 'ended' && c.status !== 'completed' && c.status !== 'cancelled'
    );
    // Prioritize Live Now first, then scheduled/published by nearest scheduled_at
    return [...active].sort((a, b) => {
      const aLive = a.status === 'live' ? 0 : 1;
      const bLive = b.status === 'live' ? 0 : 1;
      if (aLive !== bLive) return aLive - bLive;
      const ta = a.scheduled_at || '9999';
      const tb = b.scheduled_at || '9999';
      return ta.localeCompare(tb);
    });
  }, [liveClasses]);

  const completedClasses = useMemo(
    () =>
      liveClasses.filter(
        (c) => c.status === 'ended' || c.status === 'completed' || c.status === 'cancelled'
      ),
    [liveClasses]
  );

  const attendedCount: number | null = landing
    ? liveClasses.filter((c) => c.attended).length
    : null;

  const activeRoomClass = useMemo(
    () => (joinedRoomId !== null ? liveClasses.find((c) => c.id === joinedRoomId) || null : null),
    [joinedRoomId, liveClasses]
  );

  const waitingClass = useMemo(
    () => (waitingClassId !== null ? liveClasses.find((c) => c.id === waitingClassId) || null : null),
    [waitingClassId, liveClasses]
  );

  const isInActiveLiveRoom = Boolean(
    activeRoomClass && (activeRoomClass.status === 'live' || waitingMeta?.live_started)
  );

  useEffect(() => {
    onLiveRoomActiveChange?.(isInActiveLiveRoom);
    return () => {
      onLiveRoomActiveChange?.(false);
    };
  }, [isInActiveLiveRoom, onLiveRoomActiveChange]);

  useRegisterBackStep(
    waitingClassId !== null && !isInActiveLiveRoom,
    `live-waiting-room-${waitingClassId ?? 'none'}`,
    () => setWaitingClassId(null)
  );

  useRegisterBackStep(
    quickModal !== null,
    `live-quick-modal-${quickModal ?? 'none'}`,
    () => setQuickModal(null)
  );

  // Background refresh every 10s when viewing list so LIVE NOW status stays synced
  useEffect(() => {
    if (!sessionToken || joinedRoomId !== null || waitingClassId !== null) return;
    const timer = setInterval(() => {
      void loadData(true);
    }, 10000);
    return () => clearInterval(timer);
  }, [joinedRoomId, waitingClassId, loadData, sessionToken]);

  // Dedicated Waiting Room live polling (checks every 3s whether teacher started the class)
  useEffect(() => {
    if (!sessionToken || !waitingClass || joinedRoomId !== null) {
      setWaitingMeta(null);
      return;
    }
    let cancelled = false;
    const checkWait = async () => {
      try {
        const res = await fetch(`${apiUrl}/student/live/${waitingClass.id}/waiting-status`, {
          headers: { Authorization: `Bearer ${sessionToken}` },
        });
        if (!res.ok || cancelled) return;
        const body = await res.json();
        if (!cancelled) {
          setWaitingMeta(body);
        }
      } catch {
        // Ignore transient network check errors
      }
    };
    void checkWait();
    const timer = setInterval(() => {
      void checkWait();
    }, 3000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [apiUrl, joinedRoomId, sessionToken, waitingClass]);

  const loadDoubts = useCallback(async () => {
    if (!sessionToken || !waitingClass) return;
    try {
      const res = await fetch(`${apiUrl}/student/academy/live/${waitingClass.id}/doubts`, {
        headers: { Authorization: `Bearer ${sessionToken}` },
      });
      if (res.ok) {
        setDoubts(await res.json());
      }
    } catch {
      // Ignore
    }
  }, [apiUrl, sessionToken, waitingClass]);

  useEffect(() => {
    if (waitingClass) {
      void loadDoubts();
    }
  }, [loadDoubts, waitingClass]);

  const handleSubmitDoubt = async () => {
    const q = doubtText.trim();
    if (!q || !waitingClass || !sessionToken) return;
    setSendingDoubt(true);
    try {
      const res = await fetch(`${apiUrl}/student/academy/live/${waitingClass.id}/doubts`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${sessionToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ question_text: q }),
      });
      if (res.ok) {
        setDoubtText('');
        await loadDoubts();
      }
    } finally {
      setSendingDoubt(false);
    }
  };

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
        setUnlockErr(body.message || body.detail || 'Unlock failed.');
        return;
      }
      const target = unlockTarget;
      setUnlockTarget(null);
      await loadData(false);
      if (target.status === 'live') {
        setJoinedRoomId(target.id);
      } else if (target.status === 'scheduled' || target.status === 'published') {
        setWaitingClassId(target.id);
      }
    } catch {
      setUnlockErr(lang === 'ta' ? 'பிணையப் பிழை ஏற்பட்டது.' : 'Network error while unlocking.');
    } finally {
      setUnlockBusy(false);
    }
  };

  const handleEnterClassroom = (c: AcademyClassOut) => {
    if (!c.is_unlocked && c.required_xp > 0) {
      setUnlockErr(null);
      setUnlockTarget(c);
      return;
    }
    setWaitingClassId(null);
    setJoinedRoomId(c.id);
  };

  const handleOpenWaitingRoom = (c: AcademyClassOut) => {
    if (!c.is_unlocked && c.required_xp > 0) {
      setUnlockErr(null);
      setUnlockTarget(c);
      return;
    }
    setWaitingClassId(c.id);
  };

  // 1. ACTIVE LIVE CLASSROOM STAGE (Preserves complete WebRTC/Chat/Quiz/Audio classroom)
  if (isInActiveLiveRoom && activeRoomClass) {
    const inferredCourseBatch = Boolean(
      waitingMeta?.is_course_batch_class ||
        (activeRoomClass.board && activeRoomClass.board.includes('—'))
    );
    const resolvedLabel =
      waitingMeta?.class_label ||
      (inferredCourseBatch
        ? activeRoomClass.board
        : `Class ${activeRoomClass.class_level} • ${activeRoomClass.subject}`);

    return (
      <View style={[styles.root, { paddingBottom: 12 }]}>
        <DinoLiveClassroomStage
          apiUrl={apiUrl}
          token={sessionToken || ''}
          role="student"
          classId={activeRoomClass.id}
          classTitle={
            lang === 'ta' && activeRoomClass.tamil_title
              ? activeRoomClass.tamil_title
              : activeRoomClass.title
          }
          classLevel={activeRoomClass.class_level}
          classLabel={resolvedLabel}
          isCourseBatchClass={inferredCourseBatch}
          courseName={
            waitingMeta?.course_name || (inferredCourseBatch ? activeRoomClass.subject : undefined)
          }
          batchName={waitingMeta?.batch_name}
          subject={activeRoomClass.subject}
          board={activeRoomClass.board}
          chapter={activeRoomClass.chapter}
          topic={activeRoomClass.topic}
          descriptionText={
            (lang === 'ta' && activeRoomClass.tamil_description) || activeRoomClass.description
          }
          materialsJson={activeRoomClass.materials_json}
          teacherName={waitingMeta?.teacher_name || activeRoomClass.teacher_name}
          teacherPhotoUrl={waitingMeta?.teacher_photo_url || activeRoomClass.teacher_photo_url}
          scheduledDateIst={waitingMeta?.scheduled_date_ist || activeRoomClass.scheduled_date_ist || ''}
          startTimeIst={waitingMeta?.start_time_ist || activeRoomClass.start_time_ist || ''}
          endTimeIst={waitingMeta?.end_time_ist || activeRoomClass.end_time_ist || ''}
          durationMinutes={activeRoomClass.duration_minutes}
          maxParticipants={
            waitingMeta?.assigned_count && waitingMeta.assigned_count > 0
              ? waitingMeta.assigned_count
              : (waitingMeta?.max_live_capacity ?? activeRoomClass.max_participants ?? 12)
          }
          initialStatus="live"
          onSessionExpired={handleUnauthorized}
          onExitClassroom={(endedNormally) => {
            setJoinedRoomId(null);
            setWaitingClassId(null);
            onLiveRoomActiveChange?.(false);
            if (onExitLiveRoom) {
              onExitLiveRoom(endedNormally, inferredCourseBatch);
            } else {
              void loadData(false);
            }
          }}
        />
      </View>
    );
  }

  // 2. DEDICATED COMPACT WAITING ROOM PAGE (Opened only when clicking Waiting Room)
  if (waitingClass) {
    const canEnterNow = Boolean(waitingMeta?.live_started && waitingMeta?.can_join);
    const waitingSchedText =
      waitingMeta?.scheduled_date_ist && waitingMeta?.start_time_ist
        ? `${waitingMeta.scheduled_date_ist}, ${waitingMeta.start_time_ist}`
        : formatLocalSchedule(waitingClass.scheduled_at, lang);

    return (
      <ScrollView
        style={styles.root}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.centerShell}>
          <Pressable
            accessibilityRole="button"
            onPress={() => setWaitingClassId(null)}
            style={({ pressed }) => [styles.backBarBtn, pressed && { opacity: 0.8 }]}
          >
            <Text style={styles.backBarTxt}>← {t('Back to Live Classes', 'நேரலை வகுப்புகளுக்குத் திரும்பு')}</Text>
          </Pressable>

          <View style={styles.waitingCard}>
            <View style={styles.waitingTopBadge}>
              <Text style={styles.waitingTopBadgeTxt}>
                {canEnterNow
                  ? `🔴 ${t('LIVE NOW', 'தற்போது நேரலை')}`
                  : `⏳ ${t('Class Waiting Room', 'வகுப்பு காத்திருப்பு அறை')}`}
              </Text>
            </View>

            <Image source={dinoLiveTablet} style={styles.waitingMascot} resizeMode="contain" />

            <Text style={styles.waitingTitle}>
              {lang === 'ta' && waitingClass.tamil_title ? waitingClass.tamil_title : waitingClass.title}
            </Text>
            <Text style={styles.waitingTopic}>
              {waitingClass.topic || waitingClass.chapter || waitingClass.subject}
            </Text>

            <View style={styles.waitingMetaBox}>
              <Text style={styles.waitingMetaTxt}>
                📅 {waitingSchedText}
              </Text>
              <Text style={styles.waitingMetaTxt}>
                👤 {waitingMeta?.teacher_name || waitingClass.teacher_name}
              </Text>
            </View>

            {canEnterNow ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => handleEnterClassroom(waitingClass)}
                style={({ pressed }) => [styles.waitingJoinBtn, pressed && { opacity: 0.88 }]}
              >
                <Text style={styles.waitingJoinTxt}>
                  ▶ {t('Teacher Started! Join Class', 'ஆசிரியர் தொடங்கிவிட்டார்! வகுப்பில் சேர்')}
                </Text>
              </Pressable>
            ) : (
              <View style={styles.waitingStatusBox}>
                <ActivityIndicator size="small" color="#7C3AED" />
                <View style={{ flex: 1 }}>
                  <Text style={styles.waitingStatusTitle}>
                    {waitingMeta?.join_blocked_reason ||
                      t('Waiting for teacher to start the live session...', 'ஆசிரியர் வகுப்பைத் தொடங்க காத்திருக்கவும்...')}
                  </Text>
                  <Text style={styles.waitingStatusSub}>
                    {t(
                      'Status checks automatically every few seconds. Join Class unlocks as soon as class begins.',
                      'வகுப்பு நிலை தானாகப் புதுப்பிக்கப்படும். ஆசிரியர் தொடங்கியதும் சேரலாம்.'
                    )}
                  </Text>
                </View>
              </View>
            )}

            {/* Compact Ask Doubt form inside Waiting Room */}
            <View style={styles.waitingDoubtWrap}>
              <Text style={styles.waitingDoubtTitle}>
                💬 {t('Ask a Pre-Class Question', 'முன்கூட்டிய கேள்வி கேளுங்கள்')}
              </Text>
              {doubts.slice(0, 3).map((d) => (
                <View key={d.id} style={styles.waitingDoubtItem}>
                  <Text style={styles.waitingDoubtQ}>{d.question_text}</Text>
                  {d.teacher_reply ? (
                    <Text style={styles.waitingDoubtR}>👩‍🏫 {d.teacher_reply}</Text>
                  ) : null}
                </View>
              ))}
              <View style={styles.waitingDoubtInputRow}>
                <TextInput
                  value={doubtText}
                  onChangeText={setDoubtText}
                  placeholder={t('Type your doubt for the teacher...', 'ஆசிரியரிடம் கேள்வி கேளுங்கள்...')}
                  placeholderTextColor="#94A3B8"
                  style={styles.waitingDoubtInput}
                />
                <Pressable
                  accessibilityRole="button"
                  onPress={() => void handleSubmitDoubt()}
                  disabled={sendingDoubt || !doubtText.trim()}
                  style={[
                    styles.waitingDoubtSendBtn,
                    (!doubtText.trim() || sendingDoubt) && { opacity: 0.55 },
                  ]}
                >
                  <Text style={{ color: '#FFFFFF', fontWeight: '900', fontSize: 13 }}>➤</Text>
                </Pressable>
              </View>
            </View>
          </View>
        </View>
      </ScrollView>
    );
  }

  // Real student XP & Dino Coins (lightweight '...' while unhydrated, zero fake defaults)
  const displayXp: number | null =
    landing?.total_earned_xp ?? (student && !profileLoading ? student.totalXp : student?.totalXp ?? null);
  const displayCoins: number | null =
    landing?.coins_balance ?? (student && !profileLoading ? student.coinsBalance : student?.coinsBalance ?? null);

  const visibleList = activeTab === 'upcoming' ? upcomingClasses : completedClasses;

  const formatCardSchedule = (c: AcademyClassOut) => {
    if (c.scheduled_at) {
      return formatLocalSchedule(c.scheduled_at, lang);
    }
    if (c.scheduled_date_ist && c.start_time_ist) {
      return `${c.scheduled_date_ist}, ${c.start_time_ist}`;
    }
    return t('Scheduled', 'திட்டமிடப்பட்டது');
  };

  // Materials / Notes aggregated across authorized live classes for Quick Access modals
  const allMaterials = liveClasses.flatMap((c) =>
    (c.materials_json || []).map((m) => ({
      classTitle: lang === 'ta' && c.tamil_title ? c.tamil_title : c.title,
      ...m,
    }))
  );
  const classesWithNotes = liveClasses.filter(
    (c) => Boolean((lang === 'ta' && c.tamil_description) || c.description || c.topic)
  );

  // 3. CLEAN LIVE CLASSES LISTING VIEW (Faithful Replica of Reference Image)
  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.centerShell}>
        {/* JUNGLE HERO BANNER: HEADPHONES+TABLET DINO + WOOD "LIVE CLASSES" SIGN + BOOKS */}
        <View style={[styles.bannerOuter, isWide && styles.bannerOuterWide]}>
          <Image source={forestBannerBg} style={styles.forestBgImg} resizeMode="cover" />
          <View style={styles.bannerGrassEdge} />

          <View style={[styles.heroRow, isTightPhone && styles.heroRowTight]}>
            <View
              style={[
                styles.mascotBox,
                {
                  width: isWide ? 142 : isTightPhone ? 90 : 108,
                  height: isWide ? 156 : isTightPhone ? 106 : 124,
                },
              ]}
            >
              <Image source={dinoLiveTablet} style={styles.mascotImg} resizeMode="contain" />
            </View>

            <View style={[styles.boardCol, isWide && { paddingRight: 60 }]}>
              {/* Top Eyebrow + ((o)) LIVE Badges */}
              <View style={styles.boardTopBadges}>
                <View style={styles.eyebrowPill}>
                  <Text style={styles.eyebrowTxt}>{t('Dino Academy', 'டைனோ அகாடமி')}</Text>
                </View>
                <View style={styles.bannerLivePill}>
                  <Text style={styles.bannerLiveSignal}>((•))</Text>
                  <Text style={styles.bannerLiveTxt}>LIVE</Text>
                </View>
              </View>

              {/* Wooden Board */}
              <View style={[styles.woodBoardBox, isWide && styles.woodBoardBoxWide]}>
                <Image source={{ uri: LIVE_WOOD_SIGN_URI }} style={styles.woodSignImg} resizeMode="stretch" />
                <View style={styles.woodTitleInner}>
                  <Text
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.78}
                    style={[styles.woodTitleTxt, isWide && styles.woodTitleTxtWide]}
                  >
                    {t('Live Classes', 'நேரலை வகுப்புகள்')}
                  </Text>
                </View>
              </View>

              {/* Bottom Cream Tagline Ribbon */}
              <View style={styles.taglinePill}>
                <Text style={styles.taglineTxt}>
                  {t('Learn with Expert Teachers in Real Time!', 'நிபுணர் ஆசிரியர்களுடன் நேரலையில் கற்க!')}
                </Text>
              </View>
            </View>
          </View>

          {isWide ? (
            <Image
              source={{ uri: ACADEMY_BOOKS_STACK_URI }}
              style={styles.cornerBooks}
              resizeMode="contain"
            />
          ) : null}
        </View>

        {/* COMPACT 3-STAT SUMMARY BAR: MY XP | DINO COINS | LIVE CLASSES ATTENDED */}
        <View style={styles.summaryCard}>
          {/* My XP */}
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

          {/* Dino Coins */}
          <View style={styles.summaryCol}>
            <View style={styles.summaryLabelRow}>
              <Image source={{ uri: STAT_COINS_ICON_URI }} style={styles.summaryIcon} resizeMode="contain" />
              <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72} style={styles.summaryLabel}>
                {t('Dino Coins', 'டைனோ நாணயம்')}
              </Text>
            </View>
            <View style={styles.coinsPill}>
              <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={styles.coinsPillTxt}>
                {displayCoins !== null ? displayCoins.toLocaleString() : '...'}
              </Text>
            </View>
          </View>

          <View style={styles.summaryDivider} />

          {/* Live Classes Attended */}
          <View style={styles.summaryCol}>
            <View style={styles.summaryLabelRow}>
              <Image source={{ uri: STAT_PROGRESS_ICON_URI }} style={styles.summaryIcon} resizeMode="contain" />
              <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.68} style={styles.summaryLabel}>
                {t('Live Classes Attended', 'பங்கேற்ற வகுப்புகள்')}
              </Text>
            </View>
            <View style={styles.attendedPill}>
              <Text style={styles.attendedPillTxt}>
                {attendedCount !== null ? attendedCount : '...'}
              </Text>
            </View>
          </View>
        </View>

        {/* SEGMENTED TABS: UPCOMING CLASSES (COUNT) | COMPLETED CLASSES (COUNT) */}
        <View style={styles.tabSwitchCard}>
          <Pressable
            accessibilityRole="button"
            onPress={() => setActiveTab('upcoming')}
            style={[styles.tabHalfBtn, activeTab === 'upcoming' && styles.tabHalfBtnActive]}
          >
            <View style={[styles.tabSignalDot, activeTab === 'upcoming' && { backgroundColor: 'rgba(255,255,255,0.22)' }]}>
              <Text style={[styles.tabSignalTxt, activeTab === 'upcoming' && { color: '#FFFFFF' }]}>((•))</Text>
            </View>
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.75}
              style={[styles.tabHalfTxt, activeTab === 'upcoming' && styles.tabHalfTxtActive]}
            >
              {t('Upcoming Classes', 'வரவிருக்கும் வகுப்புகள்')} ({upcomingClasses.length})
            </Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            onPress={() => setActiveTab('completed')}
            style={[styles.tabHalfBtn, activeTab === 'completed' && styles.tabHalfBtnActive]}
          >
            <View
              style={[
                styles.tabCheckCircle,
                activeTab === 'completed' && { backgroundColor: '#FFFFFF' },
              ]}
            >
              <Text
                style={{
                  color: activeTab === 'completed' ? '#16A34A' : '#FFFFFF',
                  fontSize: 10,
                  fontWeight: '900',
                }}
              >
                ✓
              </Text>
            </View>
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.75}
              style={[styles.tabHalfTxt, activeTab === 'completed' && styles.tabHalfTxtActive]}
            >
              {t('Completed Classes', 'முடிந்த வகுப்புகள்')} ({completedClasses.length})
            </Text>
          </Pressable>
        </View>

        {/* CLASS CARDS LIST */}
        <View style={styles.cardsStack}>
          {loading && !landing ? (
            <View style={styles.loadingCard}>
              <ActivityIndicator size="small" color="#16A34A" />
              <Text style={styles.loadingTxt}>
                {t('Loading live classes...', 'நேரலை வகுப்புகள் ஏற்றப்படுகின்றன...')}
              </Text>
            </View>
          ) : visibleList.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyEmoji}>{activeTab === 'upcoming' ? '📡' : '✅'}</Text>
              <Text style={styles.emptyTitle}>
                {activeTab === 'upcoming'
                  ? t('No Upcoming Live Classes', 'வரவிருக்கும் நேரலை வகுப்புகள் இல்லை')
                  : t('No Completed Live Classes Yet', 'முடிந்த நேரலை வகுப்புகள் இன்னும் இல்லை')}
              </Text>
              <Text style={styles.emptySub}>
                {activeTab === 'upcoming'
                  ? t(
                      'When your teacher schedules or starts a live class for your batch, it will appear right here.',
                      'உங்கள் ஆசிரியர் நேரலை வகுப்பைத் திட்டமிட்டவுடன் இங்கே தோன்றும்.'
                    )
                  : t(
                      'Your completed live sessions will appear here after class ends.',
                      'நீங்கள் பங்கேற்ற முடிந்த நேரலை வகுப்புகள் இங்கே தோன்றும்.'
                    )}
              </Text>
              {activeTab === 'upcoming' ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => onNavigate('academy_recorded')}
                  style={({ pressed }) => [styles.browseRecBtn, pressed && { opacity: 0.85 }]}
                >
                  <Text style={styles.browseRecTxt}>
                    {t('Browse Recorded Classes →', 'பதிவு வகுப்புகளைப் பார்க்க →')}
                  </Text>
                </Pressable>
              ) : null}
            </View>
          ) : (
            visibleList.map((c) => {
              const isLive = c.status === 'live';
              const isUpcoming = c.status === 'scheduled' || c.status === 'published';
              const isCancelled = c.status === 'cancelled';
              const isCompleted = c.status === 'ended' || c.status === 'completed';
              const needsUnlock = !c.is_unlocked && c.required_xp > 0;
              const thumbUri =
                resolveAcademyAssetUrl(apiUrl, c.thumbnail_url) ||
                getLiveClassThumbUri(c.subject, c.title, c.topic || c.chapter);

              return (
                <View
                  key={c.id}
                  style={[
                    styles.classCard,
                    isLive && styles.classCardLive,
                    isWide && styles.classCardWide,
                  ]}
                >
                  {/* Thumbnail */}
                  <View style={[styles.cardThumbBox, isWide && styles.cardThumbBoxWide]}>
                    <Image source={{ uri: thumbUri }} style={styles.cardThumbImg} resizeMode="cover" />
                  </View>

                  {/* Middle Info */}
                  <View style={styles.cardInfoCol}>
                    <Text style={[styles.cardTitle, isWide && styles.cardTitleWide]}>
                      {lang === 'ta' && c.tamil_title ? c.tamil_title : c.title}
                    </Text>
                    <Text style={styles.cardTopic}>
                      {c.topic || c.chapter || c.subject}
                    </Text>

                    <View style={styles.cardMetaRow}>
                      <Text style={styles.cardMetaTxt}>
                        📅 {formatCardSchedule(c)}
                      </Text>
                      <Text style={styles.cardMetaSep}>|</Text>
                      <Text style={styles.cardMetaTxt}>
                        👤 {c.teacher_name}
                      </Text>
                    </View>

                    {/* Status Pill */}
                    <View style={styles.statusRow}>
                      {isLive ? (
                        <View style={styles.statusLivePill}>
                          <Text style={styles.statusLiveSignal}>((•))</Text>
                          <Text style={styles.statusLiveTxt}>{t('Live Now', 'தற்போது நேரலை')}</Text>
                        </View>
                      ) : isUpcoming ? (
                        <View style={styles.statusUpcomingPill}>
                          <Text style={styles.statusUpcomingTxt}>🕒 {t('Upcoming', 'வரவிருக்கும்')}</Text>
                        </View>
                      ) : isCancelled ? (
                        <View style={styles.statusCancelledPill}>
                          <Text style={styles.statusCancelledTxt}>✕ {t('Cancelled', 'ரத்து')}</Text>
                        </View>
                      ) : isCompleted ? (
                        <View style={styles.statusCompletedPill}>
                          <Text style={styles.statusCompletedTxt}>✓ {t('Completed', 'முடிந்தது')}</Text>
                        </View>
                      ) : null}
                    </View>
                  </View>

                  {/* Action Button (Only shown for actionable Upcoming / Live classes) */}
                  {!isCompleted && !isCancelled ? (
                    <View style={styles.cardActionCol}>
                      {needsUnlock ? (
                        <Pressable
                          accessibilityRole="button"
                          onPress={() => {
                            setUnlockErr(null);
                            setUnlockTarget(c);
                          }}
                          style={({ pressed }) => [styles.unlockBtn, pressed && { opacity: 0.85 }]}
                        >
                          <Text style={styles.unlockBtnTxt}>⭐ {c.required_xp} XP</Text>
                        </Pressable>
                      ) : isLive ? (
                        <Pressable
                          accessibilityRole="button"
                          onPress={() => handleEnterClassroom(c)}
                          style={({ pressed }) => [styles.joinGreenBtn, pressed && { opacity: 0.88 }]}
                        >
                          <Text style={styles.joinGreenTxt}>▶ {t('Join Class', 'வகுப்பில் சேர்')}</Text>
                        </Pressable>
                      ) : (
                        <Pressable
                          accessibilityRole="button"
                          onPress={() => handleOpenWaitingRoom(c)}
                          style={({ pressed }) => [styles.waitingPurpleBtn, pressed && { opacity: 0.88 }]}
                        >
                          <Text style={styles.waitingPurpleTxt}>
                            🔔 {t('Waiting\nRoom', 'காத்திருப்பு\nஅறை')}
                          </Text>
                        </Pressable>
                      )}
                    </View>
                  ) : null}
                </View>
              );
            })
          )}
        </View>

        {/* COMPACT QUICK ACCESS STRIP */}
        <View style={styles.quickCard}>
          <View style={styles.quickLeftCol}>
            <Text style={styles.quickBolt}>⚡</Text>
            <View>
              <Text style={styles.quickHdrTxt}>{t('Quick\nAccess', 'விரைவு\nஅணுகல்')}</Text>
            </View>
          </View>

          <View style={styles.quickDivider} />

          <View style={styles.quickIconsRow}>
            <Pressable
              accessibilityRole="button"
              onPress={() => setQuickModal('materials')}
              style={({ pressed }) => [styles.quickItemBtn, pressed && { opacity: 0.78 }]}
            >
              <Image source={{ uri: QA_MATERIALS_URI }} style={styles.quickItemIcon} resizeMode="contain" />
              <Text numberOfLines={2} style={styles.quickItemTxt}>
                {t('Class\nMaterials', 'பாட\nகோப்புகள்')}
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              onPress={() => setQuickModal('notes')}
              style={({ pressed }) => [styles.quickItemBtn, pressed && { opacity: 0.78 }]}
            >
              <Image source={{ uri: QA_NOTES_URI }} style={styles.quickItemIcon} resizeMode="contain" />
              <Text numberOfLines={2} style={styles.quickItemTxt}>
                {t('Notes', 'குறிப்புகள்')}
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              onPress={() => {
                if (onNavigateTab) onNavigateTab('homework');
                else onNavigate('academy_homework');
              }}
              style={({ pressed }) => [styles.quickItemBtn, pressed && { opacity: 0.78 }]}
            >
              <Image source={{ uri: QA_HOMEWORK_URI }} style={styles.quickItemIcon} resizeMode="contain" />
              <Text numberOfLines={2} style={styles.quickItemTxt}>
                {t('Homework', 'வீட்டுப்பாடம்')}
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              onPress={() => {
                if (onNavigateTab) onNavigateTab('quiz');
                else onNavigate('academy_homework');
              }}
              style={({ pressed }) => [styles.quickItemBtn, pressed && { opacity: 0.78 }]}
            >
              <Image source={{ uri: QA_QUIZ_URI }} style={styles.quickItemIcon} resizeMode="contain" />
              <Text numberOfLines={2} style={styles.quickItemTxt}>
                {t('Quiz', 'வினாடி வினா')}
              </Text>
            </Pressable>
          </View>
        </View>
      </View>

      {/* COMPACT QUICK ACCESS MODAL (Class Materials or Notes) */}
      <Modal
        visible={quickModal !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setQuickModal(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {quickModal === 'materials'
                  ? `📚 ${t('Class Materials', 'பாடக் கோப்புகள்')}`
                  : `📘 ${t('Class Notes', 'வகுப்பு குறிப்புகள்')}`}
              </Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => setQuickModal(null)}
                style={styles.modalCloseBtn}
              >
                <Text style={styles.modalCloseTxt}>✕</Text>
              </Pressable>
            </View>

            <ScrollView style={{ maxHeight: 340 }} contentContainerStyle={{ gap: 8 }}>
              {quickModal === 'materials' ? (
                allMaterials.length === 0 ? (
                  <Text style={styles.modalEmptyTxt}>
                    {t(
                      'No downloadable materials uploaded for your live classes yet.',
                      'உங்கள் நேரலை வகுப்புகளுக்கு இன்னும் பாடக் கோப்புகள் பதிவேற்றப்படவில்லை.'
                    )}
                  </Text>
                ) : (
                  allMaterials.map((m, i) => (
                    <Pressable
                      key={`${m.title}-${i}`}
                      onPress={() => {
                        const url = resolveAcademyAssetUrl(apiUrl, m.file_url);
                        if (url) void Linking.openURL(url);
                      }}
                      style={styles.modalItemRow}
                    >
                      <View style={styles.modalFileTag}>
                        <Text style={styles.modalFileTagTxt}>{(m.file_type || 'PDF').toUpperCase()}</Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text numberOfLines={1} style={styles.modalItemTitle}>{m.title}</Text>
                        <Text numberOfLines={1} style={styles.modalItemSub}>{m.classTitle}</Text>
                      </View>
                      <Text style={{ color: '#2563EB', fontSize: 16, fontWeight: '900' }}>⬇</Text>
                    </Pressable>
                  ))
                )
              ) : (
                <>
                  {classesWithNotes.length === 0 ? (
                    <Text style={styles.modalEmptyTxt}>
                      {t('No live lesson summaries posted yet.', 'நேரலை வகுப்பு குறிப்புகள் இன்னும் சேர்க்கப்படவில்லை.')}
                    </Text>
                  ) : (
                    classesWithNotes.map((c) => (
                      <View key={c.id} style={styles.modalNoteCard}>
                        <Text style={styles.modalItemTitle}>
                          {lang === 'ta' && c.tamil_title ? c.tamil_title : c.title}
                        </Text>
                        <Text style={styles.modalNoteBody}>
                          {(lang === 'ta' && c.tamil_description) || c.description || c.topic}
                        </Text>
                      </View>
                    ))
                  )}
                  {onNavigateTab ? (
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => {
                        setQuickModal(null);
                        onNavigateTab('notes');
                      }}
                      style={({ pressed }) => [styles.smartNotesJumpBtn, pressed && { opacity: 0.85 }]}
                    >
                      <Text style={styles.smartNotesJumpTxt}>
                        📒 {t('Open Smart Notes Library →', 'ஸ்மார்ட் குறிப்புகளைத் திற →')}
                      </Text>
                    </Pressable>
                  ) : null}
                </>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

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
  root: {
    flex: 1,
    width: '100%',
    backgroundColor: 'transparent',
  },
  scrollContent: {
    paddingHorizontal: 4,
    paddingTop: 4,
    paddingBottom: 24,
    alignItems: 'center',
  },
  centerShell: {
    width: '100%',
    maxWidth: 880,
    gap: 10,
  },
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
    paddingHorizontal: 10,
  },
  bannerOuterWide: {
    paddingTop: 12,
    paddingBottom: 20,
    paddingHorizontal: 16,
  },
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
  heroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
    zIndex: 2,
  },
  heroRowTight: {
    gap: 4,
  },
  mascotBox: {
    alignItems: 'center',
    justifyContent: 'flex-end',
    flexShrink: 0,
    marginBottom: -4,
  },
  mascotImg: {
    width: '100%',
    height: '100%',
  },
  boardCol: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  boardTopBadges: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    position: 'relative',
    zIndex: 4,
  },
  eyebrowPill: {
    backgroundColor: '#FEF3C7',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 3,
    borderWidth: 2,
    borderColor: '#582C0B',
  },
  eyebrowTxt: {
    fontSize: 11,
    fontWeight: '900',
    color: '#582C0B',
  },
  bannerLivePill: {
    position: 'absolute',
    right: 0,
    top: 0,
    backgroundColor: '#DC2626',
    borderRadius: 999,
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  bannerLiveSignal: {
    color: '#FEF2F2',
    fontSize: 8.5,
    fontWeight: '900',
  },
  bannerLiveTxt: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '900',
  },
  woodBoardBox: {
    position: 'relative',
    width: '100%',
    maxWidth: 400,
    minHeight: 70,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 22,
    paddingVertical: 11,
  },
  woodBoardBoxWide: {
    maxWidth: 440,
    minHeight: 84,
    paddingVertical: 13,
  },
  woodSignImg: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    height: '100%',
  },
  woodTitleInner: {
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    zIndex: 2,
  },
  woodTitleTxt: {
    fontSize: 22,
    lineHeight: 27,
    fontWeight: '900',
    color: '#FDE047',
    textAlign: 'center',
    textShadowColor: '#451A03',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 3,
  },
  woodTitleTxtWide: {
    fontSize: 27,
    lineHeight: 32,
  },
  taglinePill: {
    backgroundColor: '#FEF9E7',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 4.5,
    borderWidth: 1.5,
    borderColor: '#86EFAC',
    maxWidth: '100%',
    zIndex: 4,
  },
  taglineTxt: {
    fontSize: 11,
    lineHeight: 15,
    fontWeight: '900',
    color: '#451A03',
    textAlign: 'center',
  },
  cornerBooks: {
    position: 'absolute',
    right: 8,
    bottom: 2,
    width: 62,
    height: 40,
    zIndex: 3,
  },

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
  summaryCol: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
    gap: 4,
  },
  summaryLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    maxWidth: '100%',
  },
  summaryIcon: {
    width: 17,
    height: 17,
    flexShrink: 0,
  },
  summaryLabel: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#1E293B',
  },
  xpPill: {
    backgroundColor: '#7C3AED',
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 4,
    minWidth: 64,
    alignItems: 'center',
  },
  xpPillTxt: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '900',
  },
  coinsPill: {
    backgroundColor: '#FACC15',
    borderRadius: 999,
    paddingHorizontal: 13,
    paddingVertical: 4,
    minWidth: 58,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#EAB308',
  },
  coinsPillTxt: {
    color: '#451A03',
    fontSize: 13,
    fontWeight: '900',
  },
  attendedPill: {
    backgroundColor: '#BBF7D0',
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 4,
    minWidth: 54,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#86EFAC',
  },
  attendedPillTxt: {
    color: '#14532D',
    fontSize: 13,
    fontWeight: '900',
  },
  summaryDivider: {
    width: 1,
    height: 36,
    backgroundColor: '#E2E8F0',
  },

  tabSwitchCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: '#BBF7D0',
    padding: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    shadowColor: '#0F172A',
    shadowOpacity: 0.05,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 2 },
  },
  tabHalfBtn: {
    flex: 1,
    minWidth: 0,
    borderRadius: 999,
    paddingVertical: 8,
    paddingHorizontal: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  tabHalfBtnActive: {
    backgroundColor: '#16A34A',
  },
  tabSignalDot: {
    backgroundColor: '#DCFCE7',
    borderRadius: 999,
    paddingHorizontal: 5,
    paddingVertical: 2,
  },
  tabSignalTxt: {
    fontSize: 9.5,
    fontWeight: '900',
    color: '#15803D',
  },
  tabCheckCircle: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#16A34A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabHalfTxt: {
    fontSize: 12.5,
    fontWeight: '900',
    color: '#1E293B',
  },
  tabHalfTxtActive: {
    color: '#FFFFFF',
  },

  cardsStack: {
    gap: 10,
    width: '100%',
  },
  loadingCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: '#BBF7D0',
    padding: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  loadingTxt: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#15803D',
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: '#BBF7D0',
    padding: 20,
    alignItems: 'center',
    gap: 6,
  },
  emptyEmoji: { fontSize: 32 },
  emptyTitle: { fontSize: 15, fontWeight: '900', color: '#0F172A', textAlign: 'center' },
  emptySub: { fontSize: 12.5, color: '#64748B', textAlign: 'center', maxWidth: 420 },
  browseRecBtn: {
    marginTop: 6,
    backgroundColor: '#7C3AED',
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 9,
  },
  browseRecTxt: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '900' },

  classCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: '#BAE6FD',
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
  classCardLive: {
    borderColor: '#4ADE80',
    backgroundColor: '#FAFFFC',
  },
  classCardWide: {
    padding: 13,
    gap: 14,
  },
  cardThumbBox: {
    width: 84,
    height: 76,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: '#0F172A',
    flexShrink: 0,
  },
  cardThumbBoxWide: {
    width: 104,
    height: 88,
  },
  cardThumbImg: {
    width: '100%',
    height: '100%',
  },
  cardInfoCol: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  cardTitle: {
    fontSize: 14.5,
    fontWeight: '900',
    color: '#0F172A',
  },
  cardTitleWide: {
    fontSize: 16,
  },
  cardTopic: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748B',
  },
  cardMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
    flexWrap: 'wrap',
  },
  cardMetaTxt: {
    fontSize: 11,
    fontWeight: '800',
    color: '#334155',
    flexShrink: 1,
  },
  cardMetaSep: {
    fontSize: 11,
    color: '#CBD5E1',
    fontWeight: '800',
  },
  statusRow: {
    flexDirection: 'row',
    marginTop: 3,
  },
  statusLivePill: {
    backgroundColor: '#FEF9C3',
    borderColor: '#FDE047',
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  statusLiveSignal: { color: '#EA580C', fontSize: 10, fontWeight: '900' },
  statusLiveTxt: { color: '#9A3412', fontSize: 11, fontWeight: '900' },
  statusUpcomingPill: {
    backgroundColor: '#EFF6FF',
    borderColor: '#93C5FD',
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2.5,
  },
  statusUpcomingTxt: { color: '#1D4ED8', fontSize: 11, fontWeight: '900' },
  statusCompletedPill: {
    backgroundColor: '#DCFCE7',
    borderColor: '#86EFAC',
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  statusCompletedTxt: { color: '#15803D', fontSize: 11, fontWeight: '900' },
  statusCancelledPill: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  statusCancelledTxt: { color: '#B91C1C', fontSize: 11, fontWeight: '900' },

  cardActionCol: {
    flexShrink: 0,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  joinGreenBtn: {
    backgroundColor: '#16A34A',
    borderRadius: 999,
    paddingHorizontal: 13,
    paddingVertical: 9,
    shadowColor: '#14532D',
    shadowOpacity: 0.2,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
  },
  joinGreenTxt: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '900',
  },
  waitingPurpleBtn: {
    backgroundColor: '#7C3AED',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
    shadowColor: '#4C1D95',
    shadowOpacity: 0.2,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
  },
  waitingPurpleTxt: {
    color: '#FFFFFF',
    fontSize: 11.5,
    lineHeight: 14,
    fontWeight: '900',
    textAlign: 'center',
  },
  unlockBtn: {
    backgroundColor: '#6D28D9',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  unlockBtnTxt: { color: '#FFFFFF', fontSize: 12, fontWeight: '900' },

  quickCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: '#BBF7D0',
    paddingVertical: 10,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    shadowColor: '#0F172A',
    shadowOpacity: 0.05,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 2 },
  },
  quickLeftCol: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flexShrink: 0,
    paddingHorizontal: 4,
  },
  quickBolt: { fontSize: 18 },
  quickHdrTxt: {
    fontSize: 12.5,
    lineHeight: 15,
    fontWeight: '900',
    color: '#0F172A',
  },
  quickDivider: {
    width: 1,
    height: 44,
    backgroundColor: '#E2E8F0',
  },
  quickIconsRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-around',
    gap: 4,
  },
  quickItemBtn: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    gap: 3,
    paddingVertical: 2,
  },
  quickItemIcon: {
    width: 30,
    height: 30,
  },
  quickItemTxt: {
    fontSize: 10.5,
    lineHeight: 12.5,
    fontWeight: '800',
    color: '#1E293B',
    textAlign: 'center',
  },

  // Dedicated Waiting Room page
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
  waitingCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    borderWidth: 2,
    borderColor: '#86EFAC',
    padding: 18,
    alignItems: 'center',
    gap: 10,
    shadowColor: '#14532D',
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
  },
  waitingTopBadge: {
    backgroundColor: '#F3E8FF',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: '#C084FC',
  },
  waitingTopBadgeTxt: { fontSize: 12, fontWeight: '900', color: '#6B21A8' },
  waitingMascot: { width: 112, height: 112 },
  waitingTitle: { fontSize: 18, fontWeight: '900', color: '#0F172A', textAlign: 'center' },
  waitingTopic: { fontSize: 13.5, fontWeight: '700', color: '#475569', textAlign: 'center' },
  waitingMetaBox: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 12,
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  waitingMetaTxt: { fontSize: 12.5, fontWeight: '800', color: '#334155' },
  waitingJoinBtn: {
    marginTop: 4,
    backgroundColor: '#16A34A',
    borderRadius: 999,
    paddingHorizontal: 22,
    paddingVertical: 12,
  },
  waitingJoinTxt: { color: '#FFFFFF', fontSize: 14, fontWeight: '900' },
  waitingStatusBox: {
    width: '100%',
    backgroundColor: '#F5F3FF',
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#DDD6FE',
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  waitingStatusTitle: { fontSize: 13, fontWeight: '900', color: '#4C1D95' },
  waitingStatusSub: { fontSize: 11.5, color: '#64748B', marginTop: 2 },
  waitingDoubtWrap: {
    width: '100%',
    marginTop: 6,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    paddingTop: 12,
    gap: 8,
  },
  waitingDoubtTitle: { fontSize: 13, fontWeight: '900', color: '#0F172A' },
  waitingDoubtItem: {
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    padding: 8,
    gap: 3,
  },
  waitingDoubtQ: { fontSize: 12.5, fontWeight: '700', color: '#1E293B' },
  waitingDoubtR: { fontSize: 12, fontWeight: '800', color: '#15803D' },
  waitingDoubtInputRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  waitingDoubtInput: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
    fontSize: 13,
    color: '#0F172A',
  },
  waitingDoubtSendBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#7C3AED',
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Quick Access Modal
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  modalCard: {
    width: '100%',
    maxWidth: 460,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 2,
    borderColor: '#BBF7D0',
    padding: 16,
    gap: 12,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalTitle: { fontSize: 16, fontWeight: '900', color: '#0F172A' },
  modalCloseBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCloseTxt: { fontSize: 14, fontWeight: '900', color: '#475569' },
  modalEmptyTxt: { fontSize: 13, color: '#64748B', textAlign: 'center', paddingVertical: 14 },
  modalItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  modalFileTag: {
    backgroundColor: '#2563EB',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  modalFileTagTxt: { color: '#FFFFFF', fontSize: 10, fontWeight: '900' },
  modalItemTitle: { fontSize: 13.5, fontWeight: '900', color: '#0F172A' },
  modalItemSub: { fontSize: 11.5, color: '#64748B', fontWeight: '700' },
  modalNoteCard: {
    backgroundColor: '#EFF6FF',
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: '#BFDBFE',
    gap: 4,
  },
  modalNoteBody: { fontSize: 12.5, color: '#334155', lineHeight: 17 },
  smartNotesJumpBtn: {
    backgroundColor: '#16A34A',
    borderRadius: 999,
    paddingVertical: 10,
    paddingHorizontal: 14,
    alignItems: 'center',
    marginTop: 4,
  },
  smartNotesJumpTxt: { color: '#FFFFFF', fontSize: 13, fontWeight: '900' },
});
