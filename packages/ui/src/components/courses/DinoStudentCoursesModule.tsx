import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import dinoBuddy from '../../assets/dino-buddy.webp';
import { useResponsive } from '../../hooks/useResponsive';
import { useLanguage } from '../../theme/LanguageContext';
import { useStudentAuth } from '../../theme/StudentAuthContext';
import { radii } from '../../theme/tokens';

export interface DinoStudentCoursesModuleProps {
  apiUrl: string;
  mode: 'explore' | 'my_courses';
  onSwitchMode: (nextMode: 'explore' | 'my_courses') => void;
  onJoinLiveClass: (classId: number) => void;
}

interface CourseItem {
  id: number;
  code: string;
  name: string;
  tamil_name: string;
  description: string;
  tamil_description: string;
  benefits: string[];
  tamil_benefits: string[];
  illustration_key: string;
  image_url?: string | null;
  duration_label: string;
  registration_id?: number | null;
  registration_status?: string | null;
  batch_name?: string | null;
  teacher_name?: string | null;
}

interface MyCourseLesson {
  class_id: number;
  title: string;
  topic: string;
  scheduled_date_ist: string;
  start_time_ist: string;
  end_time_ist: string;
  status: string;
  live_started: boolean;
  can_join: boolean;
  attendance_status: string;
  attendance_percent: number;
}

interface MyCourseItem {
  registration_id: number;
  course_id: number;
  course_code: string;
  course_name: string;
  tamil_course_name: string;
  illustration_key: string;
  image_url?: string | null;
  duration_label: string;
  registration_status: string;
  batch_id?: number | null;
  batch_code?: string | null;
  batch_name?: string | null;
  teacher_name?: string | null;
  class_days?: string | null;
  class_timing?: string | null;
  start_date?: string | null;
  end_date?: string | null;
  attendance_percent: number;
  quiz_performance_percent: number;
  course_progress_percent: number;
  lessons: MyCourseLesson[];
}

function courseIconAndBg(key: string): { icon: string; bg: string; border: string } {
  switch (key) {
    case 'abacus':
      return { icon: '🧮', bg: '#FEF9C3', border: '#FACC15' };
    case 'phonics':
      return { icon: '🔤', bg: '#EFF6FF', border: '#93C5FD' };
    case 'chess':
      return { icon: '♟️', bg: '#FFF7ED', border: '#FDBA74' };
    default:
      return { icon: '🔢', bg: '#ECFDF5', border: '#86EFAC' };
  }
}

export function DinoStudentCoursesModule({
  apiUrl,
  mode,
  onSwitchMode,
  onJoinLiveClass,
}: DinoStudentCoursesModuleProps) {
  const { width } = useResponsive();
  const { isTamil, t } = useLanguage();
  const { sessionToken, handleUnauthorized } = useStudentAuth();
  const isWide = width >= 860;

  const [loading, setLoading] = useState(false);
  const [joiningId, setJoiningId] = useState<number | null>(null);
  const [courses, setCourses] = useState<CourseItem[]>([]);
  const [myCourses, setMyCourses] = useState<MyCourseItem[]>([]);
  const [bannerMsg, setBannerMsg] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const loadExplore = useCallback(async () => {
    if (!sessionToken) return;
    setLoading(true);
    try {
      const res = await fetch(`${apiUrl}/student/courses`, {
        headers: { Authorization: `Bearer ${sessionToken}` },
      });
      if (res.status === 401) {
        handleUnauthorized();
        return;
      }
      if (res.ok) setCourses((await res.json()) as CourseItem[]);
    } finally {
      setLoading(false);
    }
  }, [apiUrl, sessionToken, handleUnauthorized]);

  const loadMyCourses = useCallback(async () => {
    if (!sessionToken) return;
    setLoading(true);
    try {
      const res = await fetch(`${apiUrl}/student/courses/my-courses`, {
        headers: { Authorization: `Bearer ${sessionToken}` },
      });
      if (res.status === 401) {
        handleUnauthorized();
        return;
      }
      if (res.ok) setMyCourses((await res.json()) as MyCourseItem[]);
    } finally {
      setLoading(false);
    }
  }, [apiUrl, sessionToken, handleUnauthorized]);

  useEffect(() => {
    if (mode === 'explore') {
      void loadExplore();
    } else {
      void loadMyCourses();
      const poll = setInterval(() => void loadMyCourses(), 6000);
      return () => clearInterval(poll);
    }
  }, [mode, loadExplore, loadMyCourses]);

  const handleJoinCourse = async (courseId: number) => {
    if (!sessionToken || joiningId) return;
    setJoiningId(courseId);
    setBannerMsg(null);
    setErrMsg(null);
    try {
      const res = await fetch(`${apiUrl}/student/courses/${courseId}/join`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${sessionToken}` },
      });
      if (res.status === 401) {
        handleUnauthorized();
        return;
      }
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setErrMsg(data?.detail || 'Could not register for this course right now.');
        return;
      }
      setBannerMsg(
        data?.message ||
          'Course registration successful! Please wait for your batch and teacher allocation.'
      );
      await loadExplore();
      await loadMyCourses();
    } finally {
      setJoiningId(null);
    }
  };

  return (
    <View style={styles.root}>
      {/* Hero Banner */}
      <View style={styles.heroCard}>
        <Image source={dinoBuddy} style={styles.heroMascot} resizeMode="contain" />
        <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
          <Text style={styles.heroTitle}>
            🎓 {t('DinoSpeak Courses', 'டைனோஸ்பீக் சிறப்புப் பாடப்பிரிவுகள்')}
          </Text>
          <Text style={styles.heroSub}>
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
                📚 {t('My Courses', 'என் பாடப்பிரிவுகள்')} ({myCourses.length})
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

      {loading && (mode === 'explore' ? courses.length === 0 : myCourses.length === 0) ? (
        <ActivityIndicator size="large" color="#16A34A" style={{ marginVertical: 24 }} />
      ) : null}

      {mode === 'explore' ? (
        <View style={[styles.grid, isWide && styles.gridWide]}>
          {courses.map((c) => {
            const art = courseIconAndBg(c.illustration_key);
            const title = isTamil ? c.tamil_name || c.name : c.name;
            const desc = isTamil ? c.tamil_description || c.description : c.description;
            const benefits =
              isTamil && c.tamil_benefits?.length ? c.tamil_benefits : c.benefits || [];
            const alreadyJoined =
              c.registration_status === 'waiting_batch' || c.registration_status === 'enrolled';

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
                    {c.duration_label ? (
                      <View style={styles.durationPill}>
                        <Text style={styles.durationTxt}>⏳ {c.duration_label}</Text>
                      </View>
                    ) : null}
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

                {alreadyJoined ? (
                  <View style={styles.joinedStateBox}>
                    <Text style={styles.joinedStateTxt}>
                      {c.registration_status === 'enrolled'
                        ? `✅ ${t('Enrolled', 'சேர்க்கப்பட்டது')}: ${c.batch_name || ''}${c.teacher_name ? ` • ${c.teacher_name}` : ''}`
                        : `⏳ ${t('Registered — Waiting for Batch Allocation', 'பதிவு செய்யப்பட்டது — குழு ஒதுக்கீட்டிற்காகக் காத்திருக்கிறது')}`}
                    </Text>
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => onSwitchMode('my_courses')}
                      style={styles.myCoursesMiniBtn}
                    >
                      <Text style={styles.myCoursesMiniTxt}>{t('Open My Courses', 'திற')}</Text>
                    </Pressable>
                  </View>
                ) : (
                  <Pressable
                    accessibilityRole="button"
                    disabled={joiningId === c.id}
                    onPress={() => void handleJoinCourse(c.id)}
                    style={[styles.joinBtn, joiningId === c.id && { opacity: 0.6 }]}
                  >
                    <Text style={styles.joinBtnTxt}>
                      {joiningId === c.id
                        ? t('Registering...', 'பதிவு செய்கிறது...')
                        : `🚀 ${t('Join Course', 'பாடத்தில் சேர்')}`}
                    </Text>
                  </Pressable>
                )}
              </View>
            );
          })}
        </View>
      ) : (
        <View style={{ gap: 12 }}>
          {myCourses.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>
                📚 {t('No Courses Registered Yet', 'இன்னும் எந்தப் பாடத்திலும் சேரவில்லை')}
              </Text>
              <Text style={styles.emptySub}>
                {t(
                  'Explore Vedic Maths, Abacus, Phonics & Chess and click Join Course!',
                  'பாடப்பிரிவுகளைப் பார்த்து "பாடத்தில் சேர்" என்பதை அழுத்தவும்!'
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
            myCourses.map((mc) => {
              const art = courseIconAndBg(mc.illustration_key);
              const waiting = mc.registration_status !== 'enrolled';
              return (
                <View key={mc.registration_id} style={styles.myCourseCard}>
                  <View style={styles.myHeaderRow}>
                    <View style={[styles.courseIconCircle, { backgroundColor: art.bg }]}>
                      <Text style={{ fontSize: 26 }}>{art.icon}</Text>
                    </View>
                    <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                      <Text style={styles.courseName}>
                        {isTamil ? mc.tamil_course_name || mc.course_name : mc.course_name}
                      </Text>
                      <Text style={styles.metaSub}>
                        {mc.duration_label}
                        {mc.batch_name ? ` • ${mc.batch_name} (${mc.batch_code})` : ''}
                      </Text>
                    </View>
                    <View style={[styles.statusBadge, waiting ? styles.statusWait : styles.statusActive]}>
                      <Text style={[styles.statusBadgeTxt, waiting ? { color: '#92400E' } : { color: '#14532D' }]}>
                        {waiting
                          ? `⏳ ${t('Waiting for Batch Allocation', 'குழு ஒதுக்கீட்டிற்காகக் காத்திருக்கிறது')}`
                          : `✅ ${t('Active Batch', 'செயலில் உள்ள குழு')}`}
                      </Text>
                    </View>
                  </View>

                  {waiting ? (
                    <View style={styles.waitBanner}>
                      <Text style={styles.waitBannerTxt}>
                        ⏳{' '}
                        {t(
                          'Waiting for Batch Allocation. Admin will assign your batch, teacher, and live class timing soon.',
                          'குழு ஒதுக்கீட்டிற்காகக் காத்திருக்கிறது. நிர்வாகி விரைவில் உங்கள் குழு மற்றும் ஆசிரியரை ஒதுக்குவார்.'
                        )}
                      </Text>
                    </View>
                  ) : (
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
                          <Text style={styles.infoChipLbl}>🏆 {t('Quiz Score', 'வினாடி வினா')}</Text>
                          <Text style={styles.infoChipVal}>{mc.quiz_performance_percent}%</Text>
                        </View>
                        <View style={styles.infoChip}>
                          <Text style={styles.infoChipLbl}>📈 {t('Progress', 'முன்னேற்றம்')}</Text>
                          <Text style={styles.infoChipVal}>{mc.course_progress_percent}%</Text>
                        </View>
                      </View>

                      <View style={{ gap: 8 }}>
                        <Text style={styles.lessonsTitle}>
                          📡 {t('Upcoming & Live Batch Lessons', 'நேரலை & வரவிருக்கும் வகுப்புகள்')}
                        </Text>
                        {mc.lessons.length === 0 ? (
                          <Text style={styles.metaSub}>
                            {t(
                              'No live classes scheduled yet for this batch. Check back soon!',
                              'இந்தக் குழுவிற்கு இன்னும் வகுப்புகள் திட்டமிடப்படவில்லை.'
                            )}
                          </Text>
                        ) : (
                          mc.lessons.map((ls) => (
                            <View key={ls.class_id} style={[styles.lessonRow, ls.live_started && styles.lessonRowLive]}>
                              <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                                  {ls.live_started ? (
                                    <View style={styles.liveNowPill}>
                                      <Text style={styles.liveNowTxt}>🔴 LIVE NOW</Text>
                                    </View>
                                  ) : null}
                                  <Text style={styles.lessonTopic}>{ls.topic}</Text>
                                </View>
                                <Text style={styles.metaSub}>
                                  📅 {ls.scheduled_date_ist || 'Scheduled'} • 🕒 {ls.start_time_ist} – {ls.end_time_ist}
                                </Text>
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
                              ) : (
                                <View style={styles.waitLessonPill}>
                                  <Text style={styles.waitLessonTxt}>
                                    {ls.status === 'ended'
                                      ? t('Completed', 'முடிந்தது')
                                      : t('Waiting Teacher Start', 'ஆசிரியர் தொடங்குவார்')}
                                  </Text>
                                </View>
                              )}
                            </View>
                          ))
                        )}
                      </View>
                    </>
                  )}
                </View>
              );
            })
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
  heroMascot: { width: 72, height: 72 },
  heroTitle: { fontSize: 19, fontWeight: '900', color: '#14532D' },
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
  grid: { width: '100%', gap: 12 },
  gridWide: { flexDirection: 'row', flexWrap: 'wrap' },
  courseCard: {
    width: '100%',
    borderRadius: 20,
    borderWidth: 2,
    padding: 14,
    gap: 10,
  },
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
  },
  courseCustomImg: { width: 54, height: 54, borderRadius: 14 },
  courseName: { fontSize: 17, fontWeight: '900', color: '#0F172A' },
  durationPill: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255,255,255,0.85)',
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 2,
  },
  durationTxt: { fontSize: 11.5, fontWeight: '800', color: '#14532D' },
  courseDesc: { fontSize: 13, fontWeight: '700', color: '#334155', lineHeight: 19 },
  benefitsBox: {
    backgroundColor: 'rgba(255,255,255,0.8)',
    borderRadius: 12,
    padding: 10,
    gap: 3,
  },
  benefitsHeading: { fontSize: 12, fontWeight: '900', color: '#14532D', marginBottom: 2 },
  benefitLine: { fontSize: 12.5, fontWeight: '700', color: '#1E293B' },
  joinBtn: {
    backgroundColor: '#EA580C',
    borderRadius: 999,
    paddingHorizontal: 18,
    paddingVertical: 11,
    alignItems: 'center',
  },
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
    backgroundColor: 'rgba(255,255,255,0.95)',
    borderRadius: 20,
    borderWidth: 2,
    borderColor: '#BBF7D0',
    padding: 14,
    gap: 12,
  },
  myHeaderRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 10 },
  metaSub: { fontSize: 12, fontWeight: '700', color: '#475569' },
  statusBadge: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5, borderWidth: 1 },
  statusWait: { backgroundColor: '#FEF3C7', borderColor: '#F59E0B' },
  statusActive: { backgroundColor: '#DCFCE7', borderColor: '#22C55E' },
  statusBadgeTxt: { fontSize: 11.5, fontWeight: '900' },
  waitBanner: {
    backgroundColor: '#FEF9C3',
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#FACC15',
    padding: 12,
  },
  waitBannerTxt: { fontSize: 13, fontWeight: '800', color: '#854D0E' },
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
  lessonsTitle: { fontSize: 14, fontWeight: '900', color: '#14532D' },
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
  lessonTopic: { fontSize: 13.5, fontWeight: '900', color: '#0F172A' },
  joinLiveBtn: { backgroundColor: '#16A34A', borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 },
  joinLiveBtnTxt: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '900' },
  waitLessonPill: { backgroundColor: '#E2E8F0', borderRadius: 999, paddingHorizontal: 11, paddingVertical: 6 },
  waitLessonTxt: { fontSize: 11.5, fontWeight: '800', color: '#475569' },
});
