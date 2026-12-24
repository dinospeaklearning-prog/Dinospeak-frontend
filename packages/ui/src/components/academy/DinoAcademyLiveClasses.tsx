import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import dinoTeacherLaptop from '../../assets/dino-teacher-laptop.webp';
import { useResponsive } from '../../hooks/useResponsive';
import { useLanguage } from '../../theme/LanguageContext';
import { useRegisterBackStep } from '../../theme/NavigationHistoryContext';
import { useStudentAuth } from '../../theme/StudentAuthContext';
import { DinoLiveClassroomStage } from './DinoLiveClassroomStage';
import {
  AcademyClassThumbnail,
  AcademyWoodHeader,
  AcademyXpUnlockModal,
} from './AcademyShared';
import {
  AcademyAssignmentOut,
  AcademyClassOut,
  AcademyLandingResponse,
  AcademyLiveDoubtOut,
  AcademySectionKey,
  formatLocalSchedule,
  formatMinutesLabel,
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

export function DinoAcademyLiveClasses({
  apiUrl,
  initialClassId,
  onNavigate,
  onNavigateTab,
  onLiveRoomActiveChange,
  onExitLiveRoom,
}: DinoAcademyLiveClassesProps) {
  const { width } = useResponsive();
  const { mode: lang } = useLanguage();
  const { sessionToken, handleUnauthorized } = useStudentAuth();

  const [landing, setLanding] = useState<AcademyLandingResponse | null>(null);
  const [assignments, setAssignments] = useState<AcademyAssignmentOut[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(initialClassId ?? null);
  const [doubts, setDoubts] = useState<AcademyLiveDoubtOut[]>([]);
  const [doubtText, setDoubtText] = useState('');
  const [sendingDoubt, setSendingDoubt] = useState(false);
  const [activeTab, setActiveTab] = useState<'materials' | 'notes' | 'homework' | 'quiz'>('materials');
  const [participantCount, setParticipantCount] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  const [unlockTarget, setUnlockTarget] = useState<AcademyClassOut | null>(null);
  const [unlockBusy, setUnlockBusy] = useState(false);
  const [unlockErr, setUnlockErr] = useState<string | null>(null);
  const [joinedRoomId, setJoinedRoomId] = useState<number | null>(null);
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
        const nonEnded = body.live_classes.filter(
          (c) => c.status !== 'ended' && c.status !== 'completed' && c.status !== 'cancelled',
        );
        if (body.live_classes.length > 0) {
          setSelectedId((prev) => {
            if (initialClassId && body.live_classes.some((c) => c.id === initialClassId)) {
              return initialClassId;
            }
            if (prev && nonEnded.some((c) => c.id === prev)) {
              return prev;
            }
            const currentlyLive = nonEnded.find((c) => c.status === 'live');
            if (currentlyLive) return currentlyLive.id;
            if (nonEnded.length > 0) return nonEnded[0].id;
            return body.live_classes[0].id;
          });
          if (initialClassId) {
            const matched = body.live_classes.find((c) => c.id === initialClassId);
            if (matched && matched.status === 'live' && (matched.is_unlocked || matched.required_xp === 0)) {
              setJoinedRoomId(matched.id);
            }
          }
        }
      }
      if (aRes.ok) {
        setAssignments(await aRes.json());
      }
    } catch {
      // keep existing state
    } finally {
      setLoading(false);
    }
  }, [apiUrl, sessionToken, initialClassId, handleUnauthorized]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const liveClasses = landing?.live_classes || [];
  const activeUpcomingClasses = useMemo(
    () => liveClasses.filter((c) => c.status !== 'ended' && c.status !== 'completed' && c.status !== 'cancelled'),
    [liveClasses],
  );
  const completedClasses = useMemo(
    () => liveClasses.filter((c) => c.status === 'ended' || c.status === 'completed'),
    [liveClasses],
  );
  const activeClass = useMemo(
    () =>
      activeUpcomingClasses.find((c) => c.id === selectedId) ||
      liveClasses.find((c) => c.id === selectedId) ||
      activeUpcomingClasses[0] ||
      liveClasses[0] ||
      null,
    [activeUpcomingClasses, liveClasses, selectedId],
  );

  const isInActiveLiveRoom = Boolean(
    activeClass &&
      joinedRoomId === activeClass.id &&
      (activeClass.status === 'live' || waitingMeta?.live_started),
  );

  useEffect(() => {
    onLiveRoomActiveChange?.(isInActiveLiveRoom);
    return () => {
      onLiveRoomActiveChange?.(false);
    };
  }, [isInActiveLiveRoom, onLiveRoomActiveChange]);

  useRegisterBackStep(
    joinedRoomId !== null && !isInActiveLiveRoom,
    `academy-waiting-${joinedRoomId ?? 'none'}`,
    () => setJoinedRoomId(null),
  );

  const formatClassLabelText = useCallback((c: AcademyClassOut) => {
    if (c.board && (c.board.includes('— Batch') || c.board.includes('Batch '))) {
      return c.board;
    }
    return `Class ${c.class_level} • ${c.subject}`;
  }, []);

  const loadDoubts = useCallback(async () => {
    if (!sessionToken || !activeClass) return;
    try {
      const res = await fetch(`${apiUrl}/student/academy/live/${activeClass.id}/doubts`, {
        headers: { Authorization: `Bearer ${sessionToken}` },
      });
      if (res.ok) {
        setDoubts(await res.json());
      }
    } catch {
      // ignore
    }
  }, [apiUrl, sessionToken, activeClass]);

  useEffect(() => {
    loadDoubts();
    setParticipantCount(activeClass?.live_participants_count ?? 0);
  }, [loadDoubts, activeClass?.id, activeClass?.live_participants_count]);

  // Periodically sync Academy live class cards so LIVE NOW badge appears automatically
  useEffect(() => {
    if (!sessionToken || joinedRoomId !== null) return;
    const id = setInterval(() => {
      void loadData();
    }, 8000);
    return () => clearInterval(id);
  }, [joinedRoomId, loadData, sessionToken]);

  // Waiting Room live polling: checks every 3s whether Teacher has started LIVE class
  useEffect(() => {
    if (
      !sessionToken ||
      !activeClass ||
      joinedRoomId !== null ||
      activeClass.status === 'ended' ||
      activeClass.status === 'completed' ||
      activeClass.status === 'cancelled'
    ) {
      setWaitingMeta(null);
      return;
    }
    let cancelled = false;
    const checkWait = async () => {
      try {
        const res = await fetch(`${apiUrl}/student/live/${activeClass.id}/waiting-status`, {
          headers: { Authorization: `Bearer ${sessionToken}` },
        });
        if (!res.ok || cancelled) return;
        const body = await res.json();
        if (!cancelled) {
          setWaitingMeta(body);
          if (body.live_started && body.can_join && activeClass.status === 'live') {
            // Keep cards updated; student can click Join Live Class or auto-enter if already selected live
          }
        }
      } catch {
        // ignore transient network check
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
  }, [activeClass, apiUrl, joinedRoomId, sessionToken]);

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
      setUnlockTarget(null);
      await loadData();
    } catch {
      setUnlockErr('Network error while unlocking.');
    } finally {
      setUnlockBusy(false);
    }
  };

  const handleSubmitDoubt = async () => {
    const q = doubtText.trim();
    if (!q || !activeClass || !sessionToken) return;
    setSendingDoubt(true);
    try {
      const res = await fetch(`${apiUrl}/student/academy/live/${activeClass.id}/doubts`, {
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

  const classAssignments = useMemo(() => {
    if (!activeClass) return [];
    const kind = activeTab === 'homework' ? 'homework' : 'quiz';
    const linked = assignments.filter(
      (a) => a.kind === kind && (a.academy_class_id === activeClass.id || a.subject.toLowerCase() === activeClass.subject.toLowerCase()),
    );
    return linked;
  }, [assignments, activeClass, activeTab]);

  if (isInActiveLiveRoom && activeClass) {
    const inferredCourseBatch = Boolean(
      waitingMeta?.is_course_batch_class || (activeClass.board && activeClass.board.includes('—')),
    );
    const resolvedLabel =
      waitingMeta?.class_label ||
      (inferredCourseBatch ? activeClass.board : `Class ${activeClass.class_level} • ${activeClass.subject}`);
    return (
      <View style={[styles.root, { paddingBottom: 12 }]}>
        <DinoLiveClassroomStage
          apiUrl={apiUrl}
          token={sessionToken || ''}
          role="student"
          classId={activeClass.id}
          classTitle={lang === 'ta' && activeClass.tamil_title ? activeClass.tamil_title : activeClass.title}
          classLevel={activeClass.class_level}
          classLabel={resolvedLabel}
          isCourseBatchClass={inferredCourseBatch}
          courseName={waitingMeta?.course_name || (inferredCourseBatch ? activeClass.subject : undefined)}
          batchName={waitingMeta?.batch_name}
          subject={activeClass.subject}
          board={activeClass.board}
          chapter={activeClass.chapter}
          topic={activeClass.topic}
          descriptionText={(lang === 'ta' && activeClass.tamil_description) || activeClass.description}
          materialsJson={activeClass.materials_json}
          teacherName={waitingMeta?.teacher_name || activeClass.teacher_name}
          teacherPhotoUrl={waitingMeta?.teacher_photo_url || activeClass.teacher_photo_url}
          scheduledDateIst={waitingMeta?.scheduled_date_ist || activeClass.scheduled_date_ist || ''}
          startTimeIst={waitingMeta?.start_time_ist || activeClass.start_time_ist || ''}
          endTimeIst={waitingMeta?.end_time_ist || activeClass.end_time_ist || ''}
          durationMinutes={activeClass.duration_minutes}
          maxParticipants={
            waitingMeta?.assigned_count && waitingMeta.assigned_count > 0
              ? waitingMeta.assigned_count
              : (waitingMeta?.max_live_capacity ?? activeClass.max_participants ?? 12)
          }
          initialStatus="live"
          onSessionExpired={handleUnauthorized}
          onExitClassroom={(endedNormally) => {
            setJoinedRoomId(null);
            onLiveRoomActiveChange?.(false);
            if (onExitLiveRoom) {
              onExitLiveRoom(endedNormally, inferredCourseBatch);
            } else {
              void loadData();
            }
          }}
        />
      </View>
    );
  }

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.scrollContent}>
      <AcademyWoodHeader
        title="Dino Academy"
        subtitle={lang === 'ta' ? 'நேரலை வகுப்புகள்' : 'Live Classes'}
        tagline={lang === 'ta' ? 'நிபுணர் ஆசிரியர்களுடன் நேரலையில் கற்க!' : 'Learn with Expert Teachers in Real Time!'}
        availableXp={landing?.available_xp ?? 0}
        totalEarnedXp={landing?.total_earned_xp ?? 0}
        compact
        isWide={isTablet}
      />

      {activeUpcomingClasses.length > 0 && joinedRoomId === null ? (
        <View style={{ gap: 10, marginBottom: 14 }}>
          <Text style={{ fontSize: 16, fontWeight: '900', color: '#064E3B' }}>
            📡 {lang === 'ta' ? 'என் நேரலை வகுப்புகள்' : 'My Live Classes'} ({activeUpcomingClasses.length})
          </Text>
          {activeUpcomingClasses.map((c) => {
            const isLive = c.status === 'live';
            const sel = activeClass?.id === c.id;
            const tPhoto = resolveAcademyAssetUrl(apiUrl, c.teacher_photo_url);
            return (
              <Pressable
                key={c.id}
                onPress={() => setSelectedId(c.id)}
                style={[styles.liveClassCard, sel && styles.liveClassCardActive]}
              >
                <View style={styles.liveCardLeft}>
                  {tPhoto ? (
                    <Image source={{ uri: tPhoto }} style={styles.liveTeacherPhoto} />
                  ) : (
                    <View style={styles.liveTeacherAvatar}>
                      <Text style={{ fontSize: 22 }}>👩‍🏫</Text>
                    </View>
                  )}
                  <View style={{ flex: 1, gap: 3 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      {isLive ? (
                        <View style={styles.miniLiveTag}>
                          <Text style={{ color: '#FFFFFF', fontSize: 10.5, fontWeight: '900' }}>● LIVE NOW</Text>
                        </View>
                      ) : (
                        <View style={[styles.miniLiveTag, { backgroundColor: '#0284C7' }]}>
                          <Text style={{ color: '#FFFFFF', fontSize: 10.5, fontWeight: '900' }}>
                            {c.status.toUpperCase()}
                          </Text>
                        </View>
                      )}
                      <Text style={{ fontSize: 12, fontWeight: '800', color: '#4F46E5' }}>
                        {formatClassLabelText(c)}
                      </Text>
                    </View>
                    <Text style={{ fontSize: 14.5, fontWeight: '900', color: '#0F172A' }}>
                      {lang === 'ta' && c.tamil_title ? c.tamil_title : c.title}
                    </Text>
                    <Text style={{ fontSize: 12, fontWeight: '700', color: '#475569' }}>
                      👩‍🏫 {c.teacher_name} • 📅 {c.scheduled_date_ist || formatLocalSchedule(c.scheduled_at, lang)} {c.start_time_ist ? `| ${c.start_time_ist} – ${c.end_time_ist || ''}` : ''}
                    </Text>
                  </View>
                </View>

                <Pressable
                  onPress={() => {
                    setSelectedId(c.id);
                    if (!c.is_unlocked && c.required_xp > 0) {
                      setUnlockErr(null);
                      setUnlockTarget(c);
                    } else if (isLive) {
                      setJoinedRoomId(c.id);
                    }
                  }}
                  style={[
                    styles.joinCardBtn,
                    !isLive && c.is_unlocked && { backgroundColor: '#0284C7' },
                  ]}
                >
                  <Text style={styles.joinCardBtnTxt}>
                    {!c.is_unlocked && c.required_xp > 0
                      ? `⭐ ${c.required_xp} XP`
                      : isLive
                        ? `▶ ${lang === 'ta' ? 'நேரலை வகுப்பில் சேர்' : 'Join Live Class'}`
                        : `⏳ ${lang === 'ta' ? 'காத்திருப்பு அறை' : 'Waiting Room'}`}
                  </Text>
                </Pressable>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      {completedClasses.length > 0 && joinedRoomId === null ? (
        <View style={{ gap: 8, marginBottom: 14 }}>
          <Text style={{ fontSize: 14, fontWeight: '900', color: '#334155' }}>
            ✅ {lang === 'ta' ? 'முடிந்த வகுப்புகள்' : 'Completed Live Classes'} ({completedClasses.length})
          </Text>
          {completedClasses.slice(0, 4).map((c) => (
            <View key={c.id} style={[styles.liveClassCard, { opacity: 0.9, borderColor: '#CBD5E1' }]}>
              <View style={styles.liveCardLeft}>
                <View style={[styles.liveTeacherAvatar, { backgroundColor: '#DCFCE7' }]}>
                  <Text style={{ fontSize: 20 }}>✅</Text>
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={{ fontSize: 11.5, fontWeight: '800', color: '#15803D' }}>
                    {formatClassLabelText(c)}
                  </Text>
                  <Text style={{ fontSize: 14, fontWeight: '900', color: '#0F172A' }}>
                    {lang === 'ta' && c.tamil_title ? c.tamil_title : c.title}
                  </Text>
                  <Text style={{ fontSize: 11.5, fontWeight: '600', color: '#64748B' }}>
                    👩‍🏫 {c.teacher_name} • 📅 {c.scheduled_date_ist || formatLocalSchedule(c.scheduled_at, lang)}
                  </Text>
                </View>
              </View>
              <View style={[styles.miniLiveTag, { backgroundColor: '#15803D' }]}>
                <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '900' }}>
                  ✓ {lang === 'ta' ? 'முடிந்தது' : 'Completed'}
                </Text>
              </View>
            </View>
          ))}
        </View>
      ) : null}

      {loading && !landing ? (
        <View style={styles.emptyHero}>
          <ActivityIndicator size="large" color="#16A34A" />
          <Text style={{ color: '#15803D', fontWeight: '800' }}>Loading Live Classroom...</Text>
        </View>
      ) : !activeClass ? (
        <View style={styles.emptyHero}>
          <Text style={{ fontSize: 38 }}>📡</Text>
          <Text style={styles.emptyHeroTitle}>
            {lang === 'ta' ? 'தற்போது நேரலை வகுப்புகள் எதுவும் இல்லை' : 'No Live Classes Scheduled Right Now'}
          </Text>
          <Text style={styles.emptyHeroSub}>
            {lang === 'ta'
              ? 'ஆசிரியர்கள் புதிய நேரலை வகுப்பைத் திட்டமிடும்போது இங்கே சேரலாம். அதுவரை பதிவு செய்யப்பட்ட வகுப்புகளைப் பார்க்கவும்!'
              : 'When your teacher schedules or starts a live interactive class in the Admin Portal, you can join live video, whiteboard, and doubt Q&A right here.'}
          </Text>
          <Pressable onPress={() => onNavigate('academy_recorded')} style={styles.goRecBtn}>
            <Text style={styles.goRecBtnTxt}>
              {lang === 'ta' ? 'பதிவு வகுப்புகளுக்குச் செல் →' : 'Browse Recorded Classes →'}
            </Text>
          </Pressable>
        </View>
      ) : (
        <View style={[styles.mainRow, !isDesktop && { flexDirection: 'column' }]}>
          {/* Left Classroom Stage + Tabs */}
          <View style={styles.centerCol}>
            {!activeClass.is_unlocked && activeClass.required_xp > 0 ? (
              <View style={styles.lockedCard}>
                <View style={{ width: '100%', maxWidth: 360 }}>
                  <AcademyClassThumbnail apiUrl={apiUrl} item={activeClass} height={180} />
                </View>
                <Text style={styles.lockedTitle}>
                  🔒 {lang === 'ta' && activeClass.tamil_title ? activeClass.tamil_title : activeClass.title}
                </Text>
                <Text style={styles.lockedSub}>
                  {activeClass.teacher_name} • 📅 {formatLocalSchedule(activeClass.scheduled_at, lang)}
                </Text>
                <Pressable
                  onPress={() => {
                    setUnlockErr(null);
                    setUnlockTarget(activeClass);
                  }}
                  style={styles.unlockBigBtn}
                >
                  <Text style={styles.unlockBigTxt}>
                    ⭐ {lang === 'ta' ? `${activeClass.required_xp} XP கொடுத்து வகுப்பைத் திற` : `Unlock Live Class (${activeClass.required_xp} XP)`}
                  </Text>
                </Pressable>
              </View>
            ) : activeClass.status === 'ended' || activeClass.status === 'completed' ? (
              <View style={styles.waitingRoomCard}>
                <Image source={dinoTeacherLaptop} style={styles.waitingDino} resizeMode="contain" />
                <View style={{ flex: 1, alignItems: 'center', gap: 6 }}>
                  <Text style={styles.waitingHeading}>
                    ✅ {lang === 'ta' ? 'வகுப்பு நிறைவடைந்தது' : 'Live Class Completed'}
                  </Text>
                  <Text style={styles.waitingSubTitle}>{formatClassLabelText(activeClass)}</Text>
                  <Text style={styles.waitingLesson}>
                    {activeClass.chapter || activeClass.topic || activeClass.title}
                  </Text>
                  <Text style={styles.waitingMetaLine}>
                    👩‍🏫 {activeClass.teacher_name} • {lang === 'ta' ? 'இந்த வகுப்பு முடிந்துவிட்டது' : 'This session has already ended.'}
                  </Text>
                </View>
              </View>
            ) : (
              /* CLASS WAITING ROOM matching Reference Image 2 top-right */
              <View style={styles.waitingRoomCard}>
                <Image source={dinoTeacherLaptop} style={styles.waitingDino} resizeMode="contain" />
                <View style={{ flex: 1, alignItems: 'center', gap: 6 }}>
                  <Text style={styles.waitingHeading}>
                    📹 {lang === 'ta' ? 'வகுப்பு காத்திருப்பு அறை' : 'Class Waiting Room'}
                  </Text>
                  <Text style={styles.waitingSubTitle}>
                    {waitingMeta?.class_label || formatClassLabelText(activeClass)}
                  </Text>
                  <Text style={styles.waitingLesson}>
                    {activeClass.chapter || activeClass.topic || activeClass.title}
                  </Text>
                  <Text style={styles.waitingMetaLine}>
                    👩‍🏫 {waitingMeta?.teacher_name || activeClass.teacher_name} • 📅 {waitingMeta?.scheduled_date_ist || activeClass.scheduled_date_ist || formatLocalSchedule(activeClass.scheduled_at, lang)} {waitingMeta?.start_time_ist ? `| ${waitingMeta.start_time_ist} – ${waitingMeta.end_time_ist}` : ''}
                  </Text>

                  {waitingMeta?.live_started && waitingMeta?.can_join ? (
                    <Pressable
                      onPress={() => setJoinedRoomId(activeClass.id)}
                      style={[styles.joinCardBtn, { paddingHorizontal: 24, paddingVertical: 12, marginTop: 6 }]}
                    >
                      <Text style={[styles.joinCardBtnTxt, { fontSize: 15 }]}>
                        🔴 {lang === 'ta' ? 'ஆசிரியர் வகுப்பைத் தொடங்கிவிட்டார்! இணையவும் →' : 'Class is LIVE NOW! Join Classroom →'}
                      </Text>
                    </Pressable>
                  ) : (
                    <View style={styles.waitingPillBox}>
                      <ActivityIndicator size="small" color="#15803D" />
                      <View style={{ flex: 1 }}>
                        <Text style={styles.waitingPillTitle}>
                          {waitingMeta?.join_blocked_reason
                            ? waitingMeta.join_blocked_reason
                            : lang === 'ta'
                              ? 'தயவுசெய்து காத்திருக்கவும்...'
                              : 'Please wait...'}
                        </Text>
                        <Text style={styles.waitingPillSub}>
                          {lang === 'ta'
                            ? 'உங்கள் ஆசிரியர் நேரலை வகுப்பைத் தொடங்கியவுடன் தானாக இங்கே தோன்றும்.'
                            : 'Your teacher will start the live class shortly. Status updates automatically.'}
                        </Text>
                      </View>
                    </View>
                  )}
                </View>
              </View>
            )}

            {/* Info & Materials / Notes / Homework / Quiz Card */}
            <View style={styles.detailsCard}>
              <View style={styles.titleRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.lessonTitle}>
                    📖 {lang === 'ta' && activeClass.tamil_title ? activeClass.tamil_title : activeClass.title}
                  </Text>
                  <Text style={styles.lessonMeta}>
                    Class {activeClass.class_level} | {activeClass.chapter} {activeClass.topic ? `: ${activeClass.topic}` : ''}
                  </Text>
                </View>
                <View style={styles.teacherBadge}>
                  <Text style={{ fontSize: 16 }}>👩‍🏫</Text>
                  <View>
                    <Text style={styles.teacherName}>{activeClass.teacher_name}</Text>
                    <Text style={styles.teacherRole}>{activeClass.subject} Teacher</Text>
                  </View>
                </View>
              </View>

              {/* 4 Bottom Tabs matching Reference Image 2 */}
              <View style={styles.tabRow}>
                {(
                  [
                    { key: 'materials', icon: '📚', en: 'Class Materials', ta: 'பாடக் கோப்புகள்' },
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
                      style={[styles.tabPill, active && styles.tabPillActive]}
                    >
                      <Text style={[styles.tabTxt, active && styles.tabTxtActive]}>
                        {tb.icon} {lang === 'ta' ? tb.ta : tb.en}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              {activeTab === 'materials' ? (
                <View style={{ gap: 8 }}>
                  {activeClass.materials_json.length === 0 ? (
                    <Text style={styles.emptyTabTxt}>No materials uploaded for this live session yet.</Text>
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
                        <View style={styles.matBadge}>
                          <Text style={{ color: '#FFFFFF', fontSize: 10, fontWeight: '900' }}>
                            {(m.file_type || 'PDF').toUpperCase()}
                          </Text>
                        </View>
                        <Text style={styles.matTitle} numberOfLines={1}>
                          {m.title} {m.size_label ? `(${m.size_label})` : ''}
                        </Text>
                        <Text style={{ color: '#2563EB', fontSize: 16, fontWeight: '900' }}>⬇</Text>
                      </Pressable>
                    ))
                  )}
                </View>
              ) : activeTab === 'notes' ? (
                <Text style={styles.notesBody}>
                  {(lang === 'ta' && activeClass.tamil_description) || activeClass.description || 'Teacher lesson summary will appear here.'}
                </Text>
              ) : (
                <View style={{ gap: 8 }}>
                  {classAssignments.length === 0 ? (
                    <Text style={styles.emptyTabTxt}>
                      No {activeTab} published for this class yet.
                    </Text>
                  ) : (
                    classAssignments.map((a) => (
                      <View key={a.id} style={styles.matRow}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.matTitle}>{a.title}</Text>
                          <Text style={{ fontSize: 11.5, color: '#64748B', fontWeight: '700' }}>
                            {a.submission_status.toUpperCase()} • ⭐ +{a.xp_reward} XP
                          </Text>
                        </View>
                        <Pressable
                          onPress={() => onNavigate('academy_homework')}
                          style={styles.openTaskBtn}
                        >
                          <Text style={{ color: '#FFFFFF', fontSize: 11.5, fontWeight: '900' }}>Open →</Text>
                        </Pressable>
                      </View>
                    ))
                  )}
                </View>
              )}
            </View>
          </View>

          {/* Right Panel matching Reference Image 2 */}
          <View style={[styles.rightCol, !isDesktop && { width: '100%' }]}>
            {/* Class Overview */}
            <View style={styles.sideBox}>
              <View style={styles.purpleHdr}>
                <Text style={styles.hdrTxt}>📋 {lang === 'ta' ? 'வகுப்பு விவரம்' : 'Class Overview'}</Text>
                <View style={styles.miniLiveTag}>
                  <Text style={{ color: '#FFFFFF', fontSize: 10, fontWeight: '900' }}>
                    ● {activeClass.status.toUpperCase()}
                  </Text>
                </View>
              </View>
              <View style={styles.sideBody}>
                <Text style={styles.ovRow}>📖 Subject : {activeClass.subject}</Text>
                <Text style={styles.ovRow}>🏫 Class : {activeClass.class_level}</Text>
                <Text style={styles.ovRow}>📅 Time : {formatLocalSchedule(activeClass.scheduled_at, lang)}</Text>
                <Text style={styles.ovRow}>
                  👥 Participants : {participantCount ?? activeClass.live_participants_count}
                </Text>
                <Text style={styles.ovRow}>⭐ XP Reward : +{activeClass.reward_xp} XP</Text>
              </View>
            </View>

            {/* Ask Doubt (Moderated) */}
            <View style={styles.sideBox}>
              <View style={styles.purpleHdr}>
                <Text style={styles.hdrTxt}>💬 {lang === 'ta' ? 'சந்தேகம் கேளுங்கள்' : 'Ask Doubt (Moderated)'}</Text>
              </View>
              <View style={styles.sideBody}>
                <ScrollView style={{ maxHeight: 170 }} nestedScrollEnabled>
                  {doubts.length === 0 ? (
                    <Text style={{ color: '#64748B', fontSize: 12, paddingVertical: 8 }}>
                      No questions yet. Ask your teacher a question below!
                    </Text>
                  ) : (
                    doubts.map((d) => (
                      <View key={d.id} style={styles.doubtItem}>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                          <Text style={styles.doubtName}>{d.student_name}</Text>
                          <View
                            style={[
                              styles.doubtStatusPill,
                              d.status === 'answered'
                                ? { backgroundColor: '#DCFCE7' }
                                : d.status === 'approved'
                                ? { backgroundColor: '#DBEAFE' }
                                : { backgroundColor: '#FEF9C3' },
                            ]}
                          >
                            <Text style={{ fontSize: 10, fontWeight: '900', color: '#334155' }}>
                              {d.status}
                            </Text>
                          </View>
                        </View>
                        <Text style={styles.doubtQ}>{d.question_text}</Text>
                        {d.teacher_reply ? (
                          <Text style={styles.doubtReply}>👩‍🏫 {d.teacher_reply}</Text>
                        ) : null}
                      </View>
                    ))
                  )}
                </ScrollView>

                <View style={styles.doubtInputRow}>
                  <TextInput
                    value={doubtText}
                    onChangeText={setDoubtText}
                    placeholder={lang === 'ta' ? 'உங்கள் சந்தேகத்தைத் தட்டச்சு செய்க...' : 'Type your doubt here...'}
                    placeholderTextColor="#94A3B8"
                    style={styles.doubtInput}
                  />
                  <Pressable
                    onPress={handleSubmitDoubt}
                    disabled={sendingDoubt || !doubtText.trim()}
                    style={styles.sendDoubtBtn}
                  >
                    <Text style={{ color: '#FFFFFF', fontWeight: '900' }}>➤</Text>
                  </Pressable>
                </View>
              </View>
            </View>

            {/* Upcoming & Recommended mini boxes */}
            <View style={styles.sideBox}>
              <View style={styles.purpleHdr}>
                <Text style={styles.hdrTxt}>📅 {lang === 'ta' ? 'அடுத்த வகுப்புகள்' : 'Upcoming Classes'}</Text>
                <Pressable onPress={() => onNavigate('academy_schedule')}>
                  <Text style={styles.miniViewAll}>View All</Text>
                </Pressable>
              </View>
              <View style={styles.sideBody}>
                {(landing?.upcoming_schedule || []).slice(0, 2).map((u) => (
                  <Pressable key={u.id} onPress={() => setSelectedId(u.id)} style={styles.miniItemRow}>
                    <View style={{ flex: 1 }}>
                      <Text numberOfLines={1} style={styles.miniItemTitle}>{u.title}</Text>
                      <Text numberOfLines={1} style={styles.miniItemSub}>{formatLocalSchedule(u.scheduled_at, lang)}</Text>
                    </View>
                    <View style={styles.xpSmallTag}>
                      <Text style={{ color: '#FFFFFF', fontSize: 10, fontWeight: '900' }}>{u.required_xp} XP</Text>
                    </View>
                  </Pressable>
                ))}
                {(landing?.upcoming_schedule || []).length === 0 ? (
                  <Text style={{ color: '#64748B', fontSize: 12 }}>No other classes scheduled.</Text>
                ) : null}
              </View>
            </View>

            <View style={styles.sideBox}>
              <View style={styles.purpleHdr}>
                <Text style={styles.hdrTxt}>⭐ {lang === 'ta' ? 'பரிந்துரைக்கப்பட்டவை' : 'Recommended Classes'}</Text>
                <Pressable onPress={() => onNavigate('academy_recorded')}>
                  <Text style={styles.miniViewAll}>View All</Text>
                </Pressable>
              </View>
              <View style={styles.sideBody}>
                {(landing?.recommendations || []).slice(0, 2).map((r) => (
                  <Pressable
                    key={r.id}
                    onPress={() => onNavigate(r.class_type === 'live' ? 'academy_live' : 'academy_recorded', r.id)}
                    style={styles.miniItemRow}
                  >
                    <View style={{ flex: 1 }}>
                      <Text numberOfLines={1} style={styles.miniItemTitle}>{r.title}</Text>
                      <Text numberOfLines={1} style={styles.miniItemSub}>
                        Class {r.class_level} | {formatMinutesLabel(r.duration_minutes, lang)} • ⭐ {r.required_xp} XP
                      </Text>
                    </View>
                    <View style={styles.playSmallCircle}>
                      <Text style={{ color: '#FFFFFF', fontSize: 10 }}>▶</Text>
                    </View>
                  </Pressable>
                ))}
              </View>
            </View>

            {/* Leave Class Button matching Reference Image 2 */}
            <Pressable
              onPress={() => onNavigate('academy')}
              style={({ pressed }) => [styles.leaveBigBtn, pressed && { opacity: 0.85 }]}
            >
              <Text style={styles.leaveBigTxt}>🚪 {lang === 'ta' ? 'வகுப்பிலிருந்து வெளியேறு' : 'Leave Class'}</Text>
            </Pressable>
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
  classSwitchPill: {
    backgroundColor: 'rgba(255,255,255,0.92)',
    borderRadius: 999,
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderWidth: 1.5,
    borderColor: '#BBF7D0',
  },
  classSwitchPillActive: {
    backgroundColor: '#7C3AED',
    borderColor: '#4C1D95',
  },
  classSwitchTxt: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#0F172A',
  },
  emptyHero: {
    backgroundColor: 'rgba(255,255,255,0.96)',
    borderRadius: 20,
    padding: 32,
    alignItems: 'center',
    gap: 10,
    borderWidth: 2,
    borderColor: '#BBF7D0',
  },
  emptyHeroTitle: { fontSize: 18, fontWeight: '900', color: '#0F172A', textAlign: 'center' },
  emptyHeroSub: { fontSize: 13, color: '#475569', fontWeight: '600', textAlign: 'center', maxWidth: 460 },
  goRecBtn: {
    backgroundColor: '#16A34A',
    borderRadius: 999,
    paddingHorizontal: 18,
    paddingVertical: 10,
    marginTop: 6,
  },
  goRecBtnTxt: { color: '#FFFFFF', fontWeight: '900', fontSize: 13.5 },
  mainRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  centerCol: {
    flex: 1.75,
    gap: 12,
    minWidth: 0,
  },
  rightCol: {
    width: 288,
    gap: 10,
  },
  lockedCard: {
    backgroundColor: 'rgba(255,255,255,0.96)',
    borderRadius: 18,
    padding: 20,
    alignItems: 'center',
    gap: 10,
    borderWidth: 2,
    borderColor: '#DDD6FE',
  },
  lockedTitle: { fontSize: 17, fontWeight: '900', color: '#0F172A', textAlign: 'center' },
  lockedSub: { fontSize: 13, color: '#475569', fontWeight: '700' },
  unlockBigBtn: {
    backgroundColor: '#7C3AED',
    borderRadius: 999,
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  unlockBigTxt: { color: '#FFFFFF', fontWeight: '900', fontSize: 13.5 },
  detailsCard: {
    backgroundColor: 'rgba(255,255,255,0.96)',
    borderRadius: 18,
    padding: 14,
    gap: 12,
    borderWidth: 1.5,
    borderColor: '#BBF7D0',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    flexWrap: 'wrap',
  },
  lessonTitle: { fontSize: 17, fontWeight: '900', color: '#0F172A' },
  lessonMeta: { fontSize: 12.5, color: '#475569', fontWeight: '700', marginTop: 2 },
  teacherBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#EFF6FF',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  teacherName: { fontSize: 12.5, fontWeight: '900', color: '#0F172A' },
  teacherRole: { fontSize: 11, fontWeight: '700', color: '#475569' },
  tabRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  tabPill: {
    flex: 1,
    minWidth: 115,
    backgroundColor: '#F1F5F9',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 9,
    alignItems: 'center',
  },
  tabPillActive: {
    backgroundColor: '#16A34A',
  },
  tabTxt: { fontSize: 12, fontWeight: '800', color: '#1E293B' },
  tabTxtActive: { color: '#FFFFFF' },
  emptyTabTxt: { fontSize: 12.5, color: '#64748B', fontWeight: '600', paddingVertical: 8 },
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
  matBadge: {
    backgroundColor: '#DC2626',
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  matTitle: { flex: 1, fontSize: 13, fontWeight: '800', color: '#0F172A' },
  notesBody: { fontSize: 13.5, color: '#1E293B', lineHeight: 20, fontWeight: '600' },
  openTaskBtn: { backgroundColor: '#7C3AED', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  sideBox: {
    backgroundColor: 'rgba(255,255,255,0.96)',
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: '#D8B4FE',
  },
  purpleHdr: {
    backgroundColor: '#8B5CF6',
    paddingHorizontal: 12,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  hdrTxt: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '900' },
  miniLiveTag: { backgroundColor: '#DC2626', borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
  miniViewAll: { color: '#E0E7FF', fontSize: 11.5, fontWeight: '800' },
  sideBody: { padding: 10, gap: 6 },
  ovRow: { fontSize: 12.5, fontWeight: '700', color: '#1E293B' },
  doubtItem: {
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    padding: 8,
    marginBottom: 6,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 3,
  },
  doubtName: { fontSize: 11.5, fontWeight: '900', color: '#0F172A' },
  doubtStatusPill: { borderRadius: 999, paddingHorizontal: 7, paddingVertical: 1 },
  doubtQ: { fontSize: 12, color: '#334155', fontWeight: '600' },
  doubtReply: { fontSize: 11.5, color: '#15803D', fontWeight: '800', marginTop: 2 },
  doubtInputRow: { flexDirection: 'row', gap: 6, alignItems: 'center', marginTop: 4 },
  doubtInput: {
    flex: 1,
    backgroundColor: '#F1F5F9',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
    fontSize: 12,
    color: '#0F172A',
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  sendDoubtBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#7C3AED',
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    padding: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  miniItemTitle: { fontSize: 12.5, fontWeight: '800', color: '#0F172A' },
  miniItemSub: { fontSize: 11, fontWeight: '600', color: '#64748B' },
  xpSmallTag: { backgroundColor: '#7C3AED', borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 },
  playSmallCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#16A34A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  leaveBigBtn: {
    backgroundColor: '#FFE4E6',
    borderRadius: 16,
    paddingVertical: 12,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#FB7185',
  },
  leaveBigTxt: { color: '#BE123C', fontSize: 14.5, fontWeight: '900' },
  liveClassCard: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: 'rgba(255,255,255,0.96)',
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: '#BBF7D0',
    padding: 12,
  },
  liveClassCardActive: { borderColor: '#16A34A', borderWidth: 2, backgroundColor: '#F0FDF4' },
  liveCardLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1, minWidth: 220 },
  liveTeacherPhoto: { width: 48, height: 48, borderRadius: 24, borderWidth: 1.5, borderColor: '#16A34A' },
  liveTeacherAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#DCFCE7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  joinCardBtn: {
    backgroundColor: '#16A34A',
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 9,
  },
  joinCardBtnTxt: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '900' },
  waitingRoomCard: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.96)',
    borderRadius: 22,
    borderWidth: 2,
    borderColor: '#86EFAC',
    padding: 20,
    gap: 16,
  },
  waitingDino: { width: 130, height: 130 },
  waitingHeading: { fontSize: 20, fontWeight: '900', color: '#064E3B', textAlign: 'center' },
  waitingSubTitle: { fontSize: 16, fontWeight: '800', color: '#15803D', textAlign: 'center' },
  waitingLesson: { fontSize: 14, fontWeight: '700', color: '#0F172A', textAlign: 'center' },
  waitingMetaLine: { fontSize: 12.5, fontWeight: '600', color: '#475569', textAlign: 'center' },
  waitingPillBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#DCFCE7',
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: '#86EFAC',
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginTop: 8,
    maxWidth: 420,
  },
  waitingPillTitle: { fontSize: 13.5, fontWeight: '900', color: '#064E3B' },
  waitingPillSub: { fontSize: 12, fontWeight: '600', color: '#166534' },
});
