import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import dinoBuddy from '../../assets/dino-buddy.webp';
import { useResponsive } from '../../hooks/useResponsive';
import { useLanguage } from '../../theme/LanguageContext';
import { useStudentAuth } from '../../theme/StudentAuthContext';
import { radii } from '../../theme/tokens';
import { useAchievementEngine } from '../achievements/DinoAchievementContext';
import {
  CourseItemForPay,
  downloadAuthenticatedBinary,
  StudentCoursePaymentFlow,
  StudentPaymentStep,
  SubmissionDto,
} from './StudentCoursePaymentFlow';

interface MyCourseLesson {
  class_id: number;
  title: string;
  topic: string;
  scheduled_date_ist: string;
  start_time_ist: string;
  end_time_ist: string;
  status: string;
  lesson_bucket?: string;
  live_started: boolean;
  can_join: boolean;
  started_early?: boolean;
  actual_started_at?: string | null;
  actual_ended_at?: string | null;
  attendance_status: string;
  attendance_percent: number;
  quiz_score_percent: number;
}

interface MyCourseItem {
  registration_id: number;
  course_id: number;
  course_code: string;
  course_name: string;
  tamil_course_name: string;
  illustration_key: string;
  image_url: string | null;
  duration_label: string;
  registration_status: string;
  payment_status: string;
  batch_id: number | null;
  batch_code: string | null;
  batch_name: string | null;
  teacher_id: number | null;
  teacher_name: string | null;
  class_days: string | null;
  class_timing: string | null;
  start_date: string | null;
  end_date: string | null;
  attendance_percent: number;
  quiz_performance_percent: number;
  course_progress_percent: number;
  lessons: MyCourseLesson[];
}

export interface DinoStudentCoursesModuleProps {
  apiUrl: string;
  mode: 'explore' | 'my_courses';
  onSwitchMode: (mode: 'explore' | 'my_courses') => void;
  onJoinLiveClass: (classId: number) => void;
}

function courseIconAndBg(key: string): { icon: string; bg: string; border: string } {
  switch (key) {
    case 'abacus':
      return { icon: '🧮', bg: '#E0F2FE', border: '#7DD3FC' };
    case 'phonics':
      return { icon: '🔤', bg: '#FCE7F3', border: '#F9A8D4' };
    case 'chess':
      return { icon: '♟️', bg: '#EDE9FE', border: '#C4B5FD' };
    case 'vedic_maths':
    default:
      return { icon: '📐', bg: '#DCFCE7', border: '#86EFAC' };
  }
}

function formatActualIstTime(iso?: string | null): string {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
      timeZone: 'Asia/Kolkata',
    });
  } catch {
    return '';
  }
}

export function DinoStudentCoursesModule({
  apiUrl,
  mode,
  onSwitchMode,
  onJoinLiveClass,
}: DinoStudentCoursesModuleProps) {
  const { width } = useResponsive();
  const isWide = width >= 880;
  const isCompact = width < 520;
  const { t, isTamil } = useLanguage();
  const { sessionToken } = useStudentAuth();
  const achEngine = useAchievementEngine();

  const [courses, setCourses] = useState<CourseItemForPay[]>([]);
  const [myCourses, setMyCourses] = useState<MyCourseItem[]>([]);
  const [submissions, setSubmissions] = useState<SubmissionDto[]>([]);
  const [loadingExplore, setLoadingExplore] = useState(true);
  const [loadingMy, setLoadingMy] = useState(true);
  const [hasLoadedExplore, setHasLoadedExplore] = useState(false);
  const [hasLoadedMyCourses, setHasLoadedMyCourses] = useState(false);
  const [exploreError, setExploreError] = useState<string | null>(null);
  const [myCoursesError, setMyCoursesError] = useState<string | null>(null);
  const [joiningId, setJoiningId] = useState<number | null>(null);
  const [bannerMsg, setBannerMsg] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);
  const [downloadingRcpt, setDownloadingRcpt] = useState<string | null>(null);

  // Nested 8-page payment flow selection
  const [activeFlow, setActiveFlow] = useState<{
    course: CourseItemForPay;
    initialStep: StudentPaymentStep;
  } | null>(null);

  const loadExplore = useCallback(async () => {
    if (!sessionToken) return;
    setLoadingExplore(true);
    setExploreError(null);
    try {
      const [cRes, sRes] = await Promise.all([
        fetch(`${apiUrl}/student/courses`, { headers: { Authorization: `Bearer ${sessionToken}` } }),
        fetch(`${apiUrl}/student/payments/submissions`, { headers: { Authorization: `Bearer ${sessionToken}` } }),
      ]);
      if (cRes.ok) {
        const data: CourseItemForPay[] = await cRes.json();
        setCourses(Array.isArray(data) ? data : []);
      } else {
        setExploreError(t('Could not load courses right now.', 'பாடப்பிரிவுகளை இப்போது ஏற்ற முடியவில்லை.'));
      }
      if (sRes.ok) {
        const subData: SubmissionDto[] = await sRes.json();
        setSubmissions(Array.isArray(subData) ? subData : []);
      }
      setHasLoadedExplore(true);
    } catch {
      setExploreError(t('Network issue while loading courses.', 'இணைய இணைப்பில் சிக்கல்.'));
    } finally {
      setLoadingExplore(false);
    }
  }, [apiUrl, sessionToken, t]);

  const loadMyCourses = useCallback(async () => {
    if (!sessionToken) return;
    setLoadingMy(true);
    setMyCoursesError(null);
    try {
      const [res, sRes] = await Promise.all([
        fetch(`${apiUrl}/student/courses/my-courses`, {
          headers: { Authorization: `Bearer ${sessionToken}` },
        }),
        fetch(`${apiUrl}/student/payments/submissions`, {
          headers: { Authorization: `Bearer ${sessionToken}` },
        }),
      ]);
      if (res.ok) {
        const data: MyCourseItem[] = await res.json();
        setMyCourses(Array.isArray(data) ? data : []);
      } else {
        setMyCoursesError(t('Could not load enrolled courses.', 'உங்கள் பாடப்பிரிவுகளை ஏற்ற முடியவில்லை.'));
      }
      if (sRes.ok) {
        const subData: SubmissionDto[] = await sRes.json();
        setSubmissions(Array.isArray(subData) ? subData : []);
      }
      setHasLoadedMyCourses(true);
    } catch {
      setMyCoursesError(t('Network error loading My Courses.', 'இணைய இணைப்பில் சிக்கல்.'));
    } finally {
      setLoadingMy(false);
    }
  }, [apiUrl, sessionToken, t]);

  useEffect(() => {
    void loadExplore();
    void loadMyCourses();
  }, [loadExplore, loadMyCourses]);

  // Latest submission map per course
  const latestSubByCourse = useMemo(() => {
    const map: Record<number, SubmissionDto> = {};
    for (const s of submissions) {
      if (!map[s.course_id]) {
        map[s.course_id] = s;
      }
    }
    return map;
  }, [submissions]);

  const handleOpenCourseAction = async (c: CourseItemForPay) => {
    if (!sessionToken) return;
    setErrMsg(null);
    setBannerMsg(null);
    const latestSub = latestSubByCourse[c.id];

    // If Admin explicitly set fee_amount === 0 and no active submission, allow direct free registration
    if (c.fee_amount === 0 && !latestSub && c.registration_status !== 'enrolled' && c.registration_status !== 'waiting_batch') {
      setJoiningId(c.id);
      try {
        const res = await fetch(`${apiUrl}/student/courses/${c.id}/join`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${sessionToken}` },
        });
        const body = await res.json().catch(() => null);
        if (res.ok) {
          setBannerMsg(body?.message || t('Course registration successful!', 'பாடப்பிரிவில் சேரப்பட்டது!'));
          await loadExplore();
          await loadMyCourses();
          return;
        }
      } finally {
        setJoiningId(null);
      }
    }

    if (
      latestSub &&
      (latestSub.verification_status === 'pending_verification' ||
        latestSub.verification_status === 'verified' ||
        latestSub.verification_status === 'rejected')
    ) {
      setActiveFlow({ course: c, initialStep: 'status' });
      return;
    }

    setActiveFlow({ course: c, initialStep: 'details' });
  };

  const handleDownloadReceiptPdf = async (receiptNumber: string) => {
    if (!sessionToken || !receiptNumber) return;
    setDownloadingRcpt(receiptNumber);
    try {
      await downloadAuthenticatedBinary(
        apiUrl,
        `/payments/receipt/${encodeURIComponent(receiptNumber)}/pdf`,
        sessionToken,
        `${receiptNumber}.pdf`
      );
    } finally {
      setDownloadingRcpt(null);
    }
  };

  if (activeFlow) {
    return (
      <StudentCoursePaymentFlow
        apiUrl={apiUrl}
        course={activeFlow.course}
        initialStep={activeFlow.initialStep}
        onExitToExplore={() => {
          setActiveFlow(null);
          void loadExplore();
          void loadMyCourses();
        }}
        onGoToMyCourses={() => {
          setActiveFlow(null);
          void loadExplore();
          void loadMyCourses();
          onSwitchMode('my_courses');
        }}
      />
    );
  }

  // Submissions waiting or rejected that are not yet shown inside enrolled My Courses
  const pendingOrRejectedSubs = submissions.filter(
    (s) =>
      (s.verification_status === 'pending_verification' || s.verification_status === 'rejected') &&
      !myCourses.some((mc) => mc.course_id === s.course_id)
  );

  return (
    <View style={styles.root}>
      {/* Compact Hero Banner */}
      <View style={[styles.heroCard, isCompact && styles.heroCardCompact]}>
        <Image
          source={dinoBuddy}
          style={[styles.heroMascot, isCompact && styles.heroMascotCompact]}
          resizeMode="contain"
        />
        <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
          <Text style={[styles.heroTitle, isCompact && styles.heroTitleCompact]}>
            🎓 {t('DinoSpeak Courses', 'டைனோஸ்பீக் சிறப்புப் பாடப்பிரிவுகள்')}
          </Text>
          <Text style={[styles.heroSub, isCompact && { fontSize: 11.5 }]} numberOfLines={2}>
            {t(
              'Explore Vedic Maths, Abacus, Phonics & Chess live batch courses!',
              'வேத கணிதம், அபாகஸ், ஃபோனிக்ஸ் & சதுரங்கம் நேரலைப் பயிற்சிகளில் இணையுங்கள்!'
            )}
          </Text>
          <View style={styles.modeRow}>
            <Pressable
              accessibilityRole="button"
              onPress={() => onSwitchMode('explore')}
              style={[styles.modeBtn, mode === 'explore' && styles.modeBtnActive]}
            >
              <Text style={[styles.modeTxt, mode === 'explore' && styles.modeTxtActive]}>
                🧭 {t('Explore Courses', 'பாடப்பிரிவுகள்')}
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => onSwitchMode('my_courses')}
              style={[styles.modeBtn, mode === 'my_courses' && styles.modeBtnActive]}
            >
              <Text style={[styles.modeTxt, mode === 'my_courses' && styles.modeTxtActive]}>
                📚 {t('My Courses', 'என் பாடப்பிரிவுகள்')}
                {hasLoadedMyCourses ? ` (${myCourses.length})` : ''}
              </Text>
            </Pressable>
          </View>
        </View>
      </View>

      {bannerMsg ? (
        <View style={styles.okBanner}>
          <Text style={styles.okBannerTxt}>✅ {bannerMsg}</Text>
          <Pressable accessibilityRole="button" onPress={() => onSwitchMode('my_courses')}>
            <Text style={styles.linkTxt}>{t('View My Courses →', 'என் பாடப்பிரிவுகளைப் பார் →')}</Text>
          </Pressable>
        </View>
      ) : null}

      {errMsg ? (
        <View style={styles.errBanner}>
          <Text style={styles.errBannerTxt}>⚠️ {errMsg}</Text>
        </View>
      ) : null}

      {mode === 'explore' ? (
        exploreError && !hasLoadedExplore ? (
          <View style={styles.errorRetryCard}>
            <Text style={styles.errBannerTxt}>⚠️ {exploreError}</Text>
            <Pressable accessibilityRole="button" onPress={() => void loadExplore()} style={styles.retryActionBtn}>
              <Text style={styles.retryActionTxt}>↻ {t('Retry', 'மீண்டும் முயல்க')}</Text>
            </Pressable>
          </View>
        ) : loadingExplore && !hasLoadedExplore ? (
          <View style={styles.loadingSkeletonCard}>
            <ActivityIndicator size="large" color="#16A34A" />
            <Text style={styles.loadingTxt}>
              {t('Loading courses...', 'பாடப்பிரிவுகள் ஏற்றப்படுகிறது...')}
            </Text>
          </View>
        ) : (
          <View style={[styles.grid, isWide && styles.gridWide]}>
            {courses.map((c) => {
              const art = courseIconAndBg(c.illustration_key);
              const title = isTamil ? c.tamil_name || c.name : c.name;
              const desc = isTamil ? c.tamil_description || c.description : c.description;
              const benefits =
                isTamil && c.tamil_benefits?.length ? c.tamil_benefits : c.benefits || [];
              const sub = latestSubByCourse[c.id];
              const subStatus = sub?.verification_status;
              const isEnrolled = c.registration_status === 'enrolled';
              const isWaiting = c.registration_status === 'waiting_batch';

              return (
                <View
                  key={c.id}
                  style={[
                    styles.courseCard,
                    isWide && styles.courseCardWide,
                    { backgroundColor: art.bg, borderColor: art.border },
                  ]}
                >
                  <View style={styles.cardTopRow}>
                    {c.image_url ? (
                      <Image source={{ uri: c.image_url }} style={styles.courseCustomImg} resizeMode="cover" />
                    ) : (
                      <View style={styles.courseIconCircle}>
                        <Text style={{ fontSize: 28 }}>{art.icon}</Text>
                      </View>
                    )}
                    <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
                      <Text style={styles.courseName}>{title}</Text>
                      <View style={styles.metaPillsWrap}>
                        {c.duration_label ? (
                          <View style={styles.durationPill}>
                            <Text style={styles.durationTxt}>⏳ {c.duration_label}</Text>
                          </View>
                        ) : null}
                        <View style={styles.feePill}>
                          <Text style={styles.feePillTxt}>
                            💳{' '}
                            {c.fee_amount > 0
                              ? `${t('Fee', 'கட்டணம்')}: ₹${c.fee_amount.toLocaleString('en-IN')}`
                              : t('Free / Admin Set', 'இலவசம் / நிர்வாகி அமைப்பு')}
                          </Text>
                        </View>
                      </View>
                    </View>
                  </View>

                  <Text style={styles.courseDesc}>{desc}</Text>

                  {benefits.length > 0 ? (
                    <View style={styles.benefitsBox}>
                      <Text style={styles.benefitsHeading}>
                        ✨ {t('Learning Benefits', 'கற்றல் பயன்கள்')}
                      </Text>
                      {benefits.slice(0, 4).map((b, i) => (
                        <Text key={i} style={styles.benefitLine}>
                          • {b}
                        </Text>
                      ))}
                    </View>
                  ) : null}

                  {subStatus === 'pending_verification' ? (
                    <View style={styles.joinedStateBox}>
                      <Text style={[styles.joinedStateTxt, { color: '#92400E' }]}>
                        ⏳ {t('Payment Submitted — Pending Admin Verification', 'கட்டணம் சமர்ப்பிக்கப்பட்டது — சரிபார்க்கப்படுகிறது')}
                      </Text>
                      <Pressable
                        onPress={() => setActiveFlow({ course: c, initialStep: 'status' })}
                        style={[styles.myCoursesMiniBtn, { backgroundColor: '#D97706' }]}
                      >
                        <Text style={styles.myCoursesMiniTxt}>{t('Check Status', 'நிலை பார்')}</Text>
                      </Pressable>
                    </View>
                  ) : subStatus === 'rejected' ? (
                    <View style={[styles.joinedStateBox, { borderColor: '#FCA5A5', backgroundColor: '#FEF2F2' }]}>
                      <Text style={[styles.joinedStateTxt, { color: '#991B1B' }]}>
                        ❌ {t('Payment Rejected', 'கட்டணம் நிராகரிக்கப்பட்டது')}: {sub.rejection_reason}
                      </Text>
                      <Pressable
                        onPress={() => setActiveFlow({ course: c, initialStep: 'fee_coupon' })}
                        style={[styles.myCoursesMiniBtn, { backgroundColor: '#DC2626' }]}
                      >
                        <Text style={styles.myCoursesMiniTxt}>{t('Resubmit Payment', 'மீண்டும் சமர்ப்பி')}</Text>
                      </Pressable>
                    </View>
                  ) : isEnrolled || isWaiting || subStatus === 'verified' ? (
                    <View style={styles.joinedStateBox}>
                      <Text style={styles.joinedStateTxt}>
                        {isEnrolled
                          ? `✅ ${t('Enrolled', 'சேர்க்கப்பட்டது')}: ${c.batch_name || ''}${c.teacher_name ? ` • ${c.teacher_name}` : ''}`
                          : subStatus === 'verified'
                          ? `✅ ${t('Payment Verified — Waiting for Batch Allocation', 'கட்டணம் சரிபார்க்கப்பட்டது — குழு ஒதுக்கப்படும்')}`
                          : `ℹ️ ${t('Registered — Waiting for Batch Allocation', 'பதிவு செய்யப்பட்டது — குழு ஒதுக்கப்படும்')}`}
                      </Text>
                      <Pressable
                        accessibilityRole="button"
                        onPress={() => setActiveFlow({ course: c, initialStep: 'status' })}
                        style={styles.myCoursesMiniBtn}
                      >
                        <Text style={styles.myCoursesMiniTxt}>
                          {subStatus === 'verified' ? t('Receipt & Status', 'ரசீது & நிலை') : t('Status / Details', 'விவரம்')}
                        </Text>
                      </Pressable>
                    </View>
                  ) : (
                    <Pressable
                      accessibilityRole="button"
                      disabled={joiningId === c.id}
                      onPress={() => void handleOpenCourseAction(c)}
                      style={[styles.joinBtn, joiningId === c.id && { opacity: 0.6 }]}
                    >
                      <Text style={styles.joinBtnTxt}>
                        {joiningId === c.id
                          ? t('Opening...', 'திறக்கிறது...')
                          : `🚀 ${t('View Details & Enroll', 'விவரம் பார் & சேரவும்')}`}
                      </Text>
                    </Pressable>
                  )}
                </View>
              );
            })}
          </View>
        )
      ) : (
        <View style={{ gap: 10 }}>
          {/* Pending or Rejected submissions awaiting verification / resubmission */}
          {pendingOrRejectedSubs.map((s) => {
            const matchedCourse = courses.find((c) => c.id === s.course_id);
            const isRej = s.verification_status === 'rejected';
            return (
              <View
                key={`sub_${s.id}`}
                style={[
                  styles.myCourseCard,
                  {
                    borderColor: isRej ? '#FCA5A5' : '#FCD34D',
                    backgroundColor: isRej ? '#FEF2F2' : '#FFFBEB',
                  },
                ]}
              >
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                  <View style={{ flex: 1, minWidth: 180 }}>
                    <Text style={styles.courseName}>
                      {isTamil ? s.tamil_course_name || s.course_name : s.course_name}
                    </Text>
                    <Text style={styles.metaSub}>
                      {s.payment_reference} • ₹{s.final_payable_inr} ({s.payment_method})
                    </Text>
                    {isRej && s.rejection_reason ? (
                      <Text style={[styles.metaSub, { color: '#991B1B', marginTop: 2 }]}>
                        ❌ {t('Rejected Reason', 'நிராகரிப்புக் காரணம்')}: {s.rejection_reason}
                      </Text>
                    ) : null}
                  </View>
                  {matchedCourse ? (
                    <Pressable
                      onPress={() =>
                        setActiveFlow({
                          course: matchedCourse,
                          initialStep: isRej ? 'fee_coupon' : 'status',
                        })
                      }
                      style={[
                        styles.myCoursesMiniBtn,
                        { backgroundColor: isRej ? '#DC2626' : '#D97706', paddingVertical: 8, paddingHorizontal: 14 },
                      ]}
                    >
                      <Text style={styles.myCoursesMiniTxt}>
                        {isRej ? t('Resubmit Payment', 'மீண்டும் சமர்ப்பி') : t('View Status', 'நிலை பார்')}
                      </Text>
                    </Pressable>
                  ) : null}
                </View>
              </View>
            );
          })}

          {myCoursesError && !hasLoadedMyCourses ? (
            <View style={styles.errorRetryCard}>
              <Text style={styles.errBannerTxt}>⚠️ {myCoursesError}</Text>
              <Pressable accessibilityRole="button" onPress={() => void loadMyCourses()} style={styles.retryActionBtn}>
                <Text style={styles.retryActionTxt}>↻ {t('Retry', 'மீண்டும் முயல்க')}</Text>
              </Pressable>
            </View>
          ) : loadingMy && !hasLoadedMyCourses ? (
            <View style={styles.loadingSkeletonCard}>
              <ActivityIndicator size="large" color="#16A34A" />
              <Text style={styles.loadingTxt}>
                {t('Loading your registered courses...', 'உங்கள் பாடப்பிரிவுகள் ஏற்றப்படுகிறது...')}
              </Text>
            </View>
          ) : myCourses.length === 0 && pendingOrRejectedSubs.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>
                📚 {t('No Courses Registered Yet', 'இன்னும் எந்தப் பாடத்திலும் சேரவில்லை')}
              </Text>
              <Text style={styles.emptySub}>
                {t(
                  'Explore Vedic Maths, Abacus, Phonics & Chess and complete payment enrollment!',
                  'பாடப்பிரிவுகளைப் பார்த்து சேர்க்கை மற்றும் கட்டணத்தை நிறைவு செய்யவும்!'
                )}
              </Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => onSwitchMode('explore')}
                style={styles.joinBtn}
              >
                <Text style={styles.joinBtnTxt}>🧭 {t('Explore Courses', 'பாடப்பிரிவுகள் பார்')}</Text>
              </Pressable>
            </View>
          ) : (
            <>
              {myCourses.map((mc) => {
                const art = courseIconAndBg(mc.illustration_key);
                const waiting = mc.registration_status !== 'enrolled';
                const sub = latestSubByCourse[mc.course_id];
                const isVerifiedPaid =
                  sub?.verification_status === 'verified' ||
                  mc.payment_status === 'paid' ||
                  mc.payment_status === 'waived';
                const rcptNo = sub?.receipt_number || '';
                const matchedCourse = courses.find((c) => c.id === mc.course_id);

                const liveLessons = mc.lessons.filter(
                  (ls) => ls.lesson_bucket === 'live' || (ls.live_started && ls.can_join)
                );
                const upcomingLessons = mc.lessons.filter(
                  (ls) =>
                    !(ls.lesson_bucket === 'live' || (ls.live_started && ls.can_join)) &&
                    ls.lesson_bucket !== 'completed' &&
                    ls.status !== 'completed' &&
                    ls.status !== 'ended' &&
                    ls.status !== 'cancelled'
                );
                const completedLessons = mc.lessons.filter(
                  (ls) =>
                    ls.lesson_bucket === 'completed' ||
                    ls.status === 'completed' ||
                    ls.status === 'ended' ||
                    ls.status === 'cancelled'
                );

                const renderLessonCard = (ls: MyCourseLesson) => {
                  const actualStartStr = formatActualIstTime(ls.actual_started_at);
                  const st = (ls.status || '').toLowerCase();
                  return (
                    <View key={ls.class_id} style={[styles.lessonRow, ls.live_started && styles.lessonRowLive]}>
                      <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                          {ls.live_started && ls.can_join ? (
                            <View style={styles.liveNowPill}>
                              <Text style={styles.liveNowTxt}>🔴 {t('LIVE NOW', 'நேரலை')}</Text>
                            </View>
                          ) : st === 'overdue' ? (
                            <View style={[styles.statusMiniPill, { backgroundColor: '#FEE2E2', borderColor: '#FCA5A5' }]}>
                              <Text style={[styles.statusMiniTxt, { color: '#991B1B' }]}>
                                ⏰ {t('Overdue — Not Started', 'தாமதம்')}
                              </Text>
                            </View>
                          ) : st === 'rescheduled' ? (
                            <View style={[styles.statusMiniPill, { backgroundColor: '#DBEAFE', borderColor: '#93C5FD' }]}>
                              <Text style={[styles.statusMiniTxt, { color: '#1E40AF' }]}>
                                🗓️ {t('Rescheduled', 'மறுதிட்டமிடப்பட்டது')}
                              </Text>
                            </View>
                          ) : st === 'completed' || st === 'ended' ? (
                            <View style={[styles.statusMiniPill, { backgroundColor: '#DCFCE7', borderColor: '#86EFAC' }]}>
                              <Text style={[styles.statusMiniTxt, { color: '#15803D' }]}>
                                ✅ {t('Completed', 'முடிந்தது')}
                              </Text>
                            </View>
                          ) : (
                            <View style={[styles.statusMiniPill, { backgroundColor: '#F1F5F9', borderColor: '#CBD5E1' }]}>
                              <Text style={[styles.statusMiniTxt, { color: '#334155' }]}>
                                📅 {t('Scheduled', 'திட்டமிடப்பட்டது')}
                              </Text>
                            </View>
                          )}
                          <Text style={styles.lessonTopic}>{ls.topic}</Text>
                        </View>

                        <Text style={styles.metaSub}>
                          📅 {ls.scheduled_date_ist || 'Scheduled'}
                          {ls.start_time_ist ? ` • 🕒 ${ls.start_time_ist} – ${ls.end_time_ist}` : ''}
                        </Text>

                        {ls.live_started && actualStartStr ? (
                          <Text style={styles.actualStartNote}>
                            {ls.started_early
                              ? `⚡ ${t('Started early at', 'முன்கூட்டியே தொடங்கியது:')} ${actualStartStr}`
                              : `🟢 ${t('Started at', 'தொடங்கிய நேரம்:')} ${actualStartStr}`}
                          </Text>
                        ) : null}

                        {st === 'completed' || st === 'ended' ? (
                          <Text style={styles.metaSub}>
                            📋 {t('Attendance', 'வருகை')}: {ls.attendance_percent}% ({ls.attendance_status.toUpperCase()})
                            {typeof ls.quiz_score_percent === 'number' && ls.quiz_score_percent > 0
                              ? ` • 🏆 ${t('Quiz', 'வினா')}: ${ls.quiz_score_percent}%`
                              : ''}
                          </Text>
                        ) : null}
                      </View>

                      {ls.live_started && ls.can_join ? (
                        <Pressable
                          accessibilityRole="button"
                          onPress={() => onJoinLiveClass(ls.class_id)}
                          style={styles.joinLiveBtn}
                        >
                          <Text style={styles.joinLiveBtnTxt}>
                            ▶ {t('Join Live Class', 'நேரலையில் சேர்')}
                          </Text>
                        </Pressable>
                      ) : null}
                    </View>
                  );
                };

                return (
                  <View key={mc.registration_id} style={[styles.myCourseCard, { borderColor: art.border }]}>
                    <View style={styles.myHeaderRow}>
                      <View style={[styles.courseIconCircle, isCompact && styles.courseIconCircleCompact, { backgroundColor: art.bg }]}>
                        <Text style={{ fontSize: isCompact ? 22 : 26 }}>{art.icon}</Text>
                      </View>
                      <View style={styles.myTitleCol}>
                        <Text style={[styles.courseName, isCompact && { fontSize: 16 }]}>
                          {isTamil ? mc.tamil_course_name || mc.course_name : mc.course_name}
                        </Text>
                        <Text style={styles.metaSub}>
                          {mc.duration_label}
                          {mc.batch_name ? ` • ${mc.batch_name}${mc.batch_code ? ` (${mc.batch_code})` : ''}` : ''}
                        </Text>
                      </View>
                    </View>

                    <View style={[styles.badgeBelowRow, { flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' }]}>
                      <View style={[styles.statusBadge, waiting ? styles.statusWait : styles.statusActive]}>
                        <Text style={[styles.statusBadgeTxt, waiting ? { color: '#92400E' } : { color: '#14532D' }]}>
                          {waiting
                            ? `⏳ ${t('Waiting for Batch Allocation', 'குழு ஒதுக்கீட்டிற்காகக் காத்திருக்கிறது')}`
                            : `✅ ${t('Active Batch', 'செயலில் உள்ள குழு')}`}
                        </Text>
                      </View>

                      <View
                        style={[
                          styles.statusBadge,
                          isVerifiedPaid
                            ? { backgroundColor: '#DCFCE7', borderColor: '#22C55E' }
                            : { backgroundColor: '#EFF6FF', borderColor: '#93C5FD' },
                        ]}
                      >
                        <Text
                          style={[
                            styles.statusBadgeTxt,
                            { color: isVerifiedPaid ? '#14532D' : '#1E40AF' },
                          ]}
                        >
                          {isVerifiedPaid
                            ? `🧾 ${t('Verified Paid', 'கட்டணம் சரிபார்க்கப்பட்டது')}${rcptNo ? ` • ${rcptNo}` : ''}`
                            : `ℹ️ ${t('Legacy Unpaid', 'பழைய பதிவு (கட்டணமில்லை)')}`}
                        </Text>
                      </View>

                      {rcptNo ? (
                        <Pressable
                          disabled={downloadingRcpt === rcptNo}
                          onPress={() => void handleDownloadReceiptPdf(rcptNo)}
                          style={styles.receiptMiniBtn}
                        >
                          <Text style={styles.receiptMiniTxt}>
                            {downloadingRcpt === rcptNo ? '...' : `⬇️ ${t('Receipt PDF', 'ரசீது PDF')}`}
                          </Text>
                        </Pressable>
                      ) : matchedCourse ? (
                        <Pressable
                          onPress={() => setActiveFlow({ course: matchedCourse, initialStep: 'status' })}
                          style={styles.receiptMiniBtn}
                        >
                          <Text style={styles.receiptMiniTxt}>📄 {t('Payment Status', 'கட்டண நிலை')}</Text>
                        </Pressable>
                      ) : null}
                    </View>

                    {!waiting ? (
                      <>
                        <View style={styles.infoGrid}>
                          <View style={styles.infoChip}>
                            <Text style={styles.infoChipLbl}>👩‍🏫 {t('Teacher', 'ஆசிரியர்')}</Text>
                            <Text style={styles.infoChipVal}>{mc.teacher_name || 'Assigned Teacher'}</Text>
                          </View>
                          <View style={styles.infoChip}>
                            <Text style={styles.infoChipLbl}>📅 {t('Schedule', 'அட்டவணை')}</Text>
                            <Text style={styles.infoChipVal}>
                              {mc.class_days} • {mc.class_timing}
                            </Text>
                          </View>
                          <View style={styles.infoChip}>
                            <Text style={styles.infoChipLbl}>📋 {t('Attendance', 'வருகை')}</Text>
                            <Text style={styles.infoChipVal}>{mc.attendance_percent}%</Text>
                          </View>
                          <View style={styles.infoChip}>
                            <Text style={styles.infoChipLbl}>📈 {t('Progress', 'முன்னேற்றம்')}</Text>
                            <Text style={styles.infoChipVal}>{mc.course_progress_percent}%</Text>
                          </View>
                        </View>

                        {(() => {
                          const completedCourseAch = achEngine?.achievements.find((a) =>
                            a.achievement_key.startsWith(`course_complete:${mc.course_id}:`)
                          );
                          if (!completedCourseAch) return null;
                          return (
                            <Pressable
                              accessibilityRole="button"
                              onPress={() => achEngine?.openSharePreview(completedCourseAch)}
                              style={{
                                backgroundColor: '#FEF3C7',
                                borderRadius: 14,
                                borderWidth: 1.5,
                                borderColor: '#F59E0B',
                                paddingHorizontal: 14,
                                paddingVertical: 10,
                                alignItems: 'center',
                              }}
                            >
                              <Text style={{ fontSize: 13, fontWeight: '900', color: '#78350F' }}>
                                🎓 {t('Course Completed! Share Achievement Card', 'பாடநெறி முடிந்தது! சாதனை அட்டையைப் பகிரவும்')}
                              </Text>
                            </Pressable>
                          );
                        })()}

                        <View style={{ gap: 10 }}>
                          {mc.lessons.length === 0 ? (
                            <Text style={styles.metaSub}>
                              {t(
                                'No live classes scheduled yet for this batch. Check back soon!',
                                'இந்தக் குழுவிற்கு இன்னும் வகுப்புகள் திட்டமிடப்படவில்லை.'
                              )}
                            </Text>
                          ) : (
                            <>
                              {liveLessons.length > 0 ? (
                                <View style={{ gap: 6 }}>
                                  <Text style={[styles.lessonsSectionHdr, { color: '#DC2626' }]}>
                                    🔴 {t('Live Now', 'இப்போது நேரலை')} ({liveLessons.length})
                                  </Text>
                                  {liveLessons.map(renderLessonCard)}
                                </View>
                              ) : null}
                              {upcomingLessons.length > 0 ? (
                                <View style={{ gap: 6 }}>
                                  <Text style={[styles.lessonsSectionHdr, { color: '#1D4ED8' }]}>
                                    📅 {t('Upcoming Classes', 'வரவிருக்கும் வகுப்புகள்')} ({upcomingLessons.length})
                                  </Text>
                                  {upcomingLessons.map(renderLessonCard)}
                                </View>
                              ) : null}
                              {completedLessons.length > 0 ? (
                                <View style={{ gap: 6 }}>
                                  <Text style={[styles.lessonsSectionHdr, { color: '#15803D' }]}>
                                    ✅ {t('Completed Classes', 'நிறைவடைந்த வகுப்புகள்')} ({completedLessons.length})
                                  </Text>
                                  {completedLessons.map(renderLessonCard)}
                                </View>
                              ) : null}
                            </>
                          )}
                        </View>
                      </>
                    ) : null}
                  </View>
                );
              })}
            </>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { width: '100%', gap: 12 },
  heroCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: 'rgba(255,255,255,0.94)',
    borderRadius: radii.xl,
    borderWidth: 2,
    borderColor: '#BBF7D0',
    padding: 14,
  },
  heroCardCompact: { padding: 10, gap: 10, borderRadius: 18 },
  heroMascot: { width: 68, height: 68, flexShrink: 0 },
  heroMascotCompact: { width: 52, height: 52 },
  heroTitle: { fontSize: 18.5, fontWeight: '900', color: '#14532D' },
  heroTitleCompact: { fontSize: 16 },
  heroSub: { fontSize: 12.5, fontWeight: '700', color: '#15803D' },
  modeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  modeBtn: {
    backgroundColor: '#F1F5F9',
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    paddingHorizontal: 13,
    paddingVertical: 6,
  },
  modeBtnActive: { backgroundColor: '#16A34A', borderColor: '#15803D' },
  modeTxt: { fontSize: 12.5, fontWeight: '800', color: '#1E293B' },
  modeTxtActive: { color: '#FFFFFF' },
  okBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
    backgroundColor: '#DCFCE7',
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#22C55E',
    padding: 12,
  },
  okBannerTxt: { fontSize: 13, fontWeight: '900', color: '#14532D', flex: 1 },
  linkTxt: { fontSize: 13, fontWeight: '900', color: '#EA580C', textDecorationLine: 'underline' },
  errBanner: {
    backgroundColor: '#FEF2F2',
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#FCA5A5',
    padding: 10,
  },
  errBannerTxt: { fontSize: 13, fontWeight: '800', color: '#B91C1C' },
  errorRetryCard: {
    backgroundColor: '#FEF2F2',
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: '#FCA5A5',
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 10,
  },
  retryActionBtn: { backgroundColor: '#DC2626', borderRadius: 999, paddingHorizontal: 14, paddingVertical: 7 },
  retryActionTxt: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '900' },
  loadingSkeletonCard: {
    backgroundColor: 'rgba(255,255,255,0.92)',
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: '#BBF7D0',
    paddingVertical: 26,
    paddingHorizontal: 16,
    alignItems: 'center',
    gap: 10,
  },
  loadingTxt: { fontSize: 13.5, fontWeight: '800', color: '#15803D' },
  grid: { width: '100%', gap: 12 },
  gridWide: { flexDirection: 'row', flexWrap: 'wrap' },
  courseCard: { width: '100%', borderRadius: 20, borderWidth: 2, padding: 14, gap: 10 },
  courseCardWide: { width: '48.8%' },
  cardTopRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  courseIconCircle: {
    width: 54,
    height: 54,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    flexShrink: 0,
  },
  courseIconCircleCompact: { width: 46, height: 46, borderRadius: 13 },
  courseCustomImg: { width: 54, height: 54, borderRadius: 14 },
  courseName: { fontSize: 17, fontWeight: '900', color: '#0F172A' },
  durationPill: { alignSelf: 'flex-start', backgroundColor: 'rgba(255,255,255,0.85)', borderRadius: 999, paddingHorizontal: 9, paddingVertical: 2 },
  durationTxt: { fontSize: 11.5, fontWeight: '800', color: '#14532D' },
  courseDesc: { fontSize: 13, fontWeight: '700', color: '#334155', lineHeight: 19 },
  benefitsBox: { backgroundColor: 'rgba(255,255,255,0.8)', borderRadius: 12, padding: 10, gap: 3 },
  benefitsHeading: { fontSize: 12, fontWeight: '900', color: '#14532D', marginBottom: 2 },
  benefitLine: { fontSize: 12.5, fontWeight: '700', color: '#1E293B' },
  joinBtn: { backgroundColor: '#EA580C', borderRadius: 999, paddingHorizontal: 18, paddingVertical: 11, alignItems: 'center' },
  joinBtnTxt: { fontSize: 14, fontWeight: '900', color: '#FFFFFF' },
  joinedStateBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
    backgroundColor: 'rgba(255,255,255,0.9)',
    borderRadius: 12,
    padding: 10,
    borderWidth: 1.5,
    borderColor: '#86EFAC',
  },
  joinedStateTxt: { flex: 1, fontSize: 12.5, fontWeight: '900', color: '#14532D' },
  myCoursesMiniBtn: { backgroundColor: '#16A34A', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  myCoursesMiniTxt: { color: '#FFFFFF', fontSize: 12, fontWeight: '900' },
  emptyCard: {
    backgroundColor: '#FFFBEB',
    borderRadius: 20,
    borderWidth: 2,
    borderColor: '#FDE68A',
    padding: 20,
    alignItems: 'center',
    gap: 8,
  },
  emptyTitle: { fontSize: 16.5, fontWeight: '900', color: '#92400E', textAlign: 'center' },
  emptySub: { fontSize: 13, fontWeight: '700', color: '#78350F', textAlign: 'center' },
  myCourseCard: {
    backgroundColor: 'rgba(255,255,255,0.96)',
    borderRadius: 18,
    borderWidth: 2,
    borderColor: '#BBF7D0',
    padding: 12,
    gap: 10,
  },
  myHeaderRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  myTitleCol: { flex: 1, minWidth: 0, gap: 2 },
  badgeBelowRow: { gap: 4, alignItems: 'flex-start' },
  metaSub: { fontSize: 12, fontWeight: '700', color: '#475569' },
  statusBadge: { alignSelf: 'flex-start', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4, borderWidth: 1 },
  statusWait: { backgroundColor: '#FEF3C7', borderColor: '#F59E0B' },
  statusActive: { backgroundColor: '#DCFCE7', borderColor: '#22C55E' },
  statusBadgeTxt: { fontSize: 11.5, fontWeight: '900' },
  receiptMiniBtn: {
    backgroundColor: '#065F46',
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 5,
  },
  receiptMiniTxt: { fontSize: 11.5, fontWeight: '900', color: '#FFFFFF' },
  infoGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  infoChip: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 10,
    paddingVertical: 7,
    minWidth: 120,
    flex: 1,
  },
  infoChipLbl: { fontSize: 11, fontWeight: '800', color: '#64748B' },
  infoChipVal: { fontSize: 13, fontWeight: '900', color: '#0F172A' },
  lessonsSectionHdr: { fontSize: 13.5, fontWeight: '900' },
  lessonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    padding: 10,
  },
  lessonRowLive: { backgroundColor: '#F0FDF4', borderColor: '#22C55E' },
  liveNowPill: { backgroundColor: '#DC2626', borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
  liveNowTxt: { color: '#FFFFFF', fontSize: 10.5, fontWeight: '900' },
  statusMiniPill: { borderRadius: 999, borderWidth: 1, paddingHorizontal: 8, paddingVertical: 2 },
  statusMiniTxt: { fontSize: 10.5, fontWeight: '900' },
  actualStartNote: { fontSize: 11.5, fontWeight: '800', color: '#15803D' },
  lessonTopic: { fontSize: 13.5, fontWeight: '900', color: '#0F172A' },
  joinLiveBtn: { backgroundColor: '#16A34A', borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 },
  joinLiveBtnTxt: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '900' },
  metaPillsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 2 },
  feePill: {
    alignSelf: 'flex-start',
    backgroundColor: '#FFF7ED',
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#FDBA74',
    paddingHorizontal: 9,
    paddingVertical: 2,
  },
  feePillTxt: { fontSize: 11.5, fontWeight: '900', color: '#9A3412' },
});
