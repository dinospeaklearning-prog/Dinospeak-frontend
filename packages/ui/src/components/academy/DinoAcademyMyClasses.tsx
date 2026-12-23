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
import { useResponsive } from '../../hooks/useResponsive';
import { useLanguage } from '../../theme/LanguageContext';
import { useStudentAuth } from '../../theme/StudentAuthContext';
import { getAcademyLeoUri, getSubjectThumbnailUri } from './AcademyArtwork';
import {
  AcademyClassThumbnail,
  AcademySubjectFilterBar,
  AcademyWoodHeader,
  AcademyXpUnlockModal,
} from './AcademyShared';
import {
  AcademyClassOut,
  AcademyMyClassesResponse,
  AcademySectionKey,
  StudentCompletionResultOut,
  formatDurationClock,
  formatLocalSchedule,
  formatMinutesLabel,
  resolveAcademyAssetUrl,
} from './AcademyTypes';

export interface DinoAcademyMyClassesProps {
  apiUrl: string;
  onNavigate: (sec: AcademySectionKey, classId?: number) => void;
  onNavigateTab?: (tabKey: string) => void;
}

export function DinoAcademyMyClasses({
  apiUrl,
  onNavigate,
  onNavigateTab,
}: DinoAcademyMyClassesProps) {
  const { width } = useResponsive();
  const { mode: lang } = useLanguage();
  const { sessionToken, handleUnauthorized } = useStudentAuth();

  const [subject, setSubject] = useState('all');
  const [data, setData] = useState<AcademyMyClassesResponse | null>(null);
  const [liveResults, setLiveResults] = useState<StudentCompletionResultOut[]>([]);
  const [loading, setLoading] = useState(true);
  const [unlockTarget, setUnlockTarget] = useState<AcademyClassOut | null>(null);
  const [unlockBusy, setUnlockBusy] = useState(false);
  const [unlockErr, setUnlockErr] = useState<string | null>(null);

  const isDesktop = width >= 960;
  const isTablet = width >= 760;

  const loadMyClasses = useCallback(async () => {
    if (!sessionToken) return;
    setLoading(true);
    try {
      const qs = subject !== 'all' ? `?subject=${encodeURIComponent(subject)}` : '';
      const [res, rRes] = await Promise.all([
        fetch(`${apiUrl}/student/academy/my-classes${qs}`, {
          headers: { Authorization: `Bearer ${sessionToken}` },
        }),
        fetch(`${apiUrl}/student/academy/results`, {
          headers: { Authorization: `Bearer ${sessionToken}` },
        }),
      ]);
      if (res.status === 401 || rRes.status === 401) {
        handleUnauthorized();
        return;
      }
      if (res.ok) setData(await res.json());
      if (rRes.ok) setLiveResults((await rRes.json()) as StudentCompletionResultOut[]);
    } finally {
      setLoading(false);
    }
  }, [apiUrl, sessionToken, subject, handleUnauthorized]);

  useEffect(() => {
    loadMyClasses();
  }, [loadMyClasses]);

  const handleOpenOrUnlock = (cls: AcademyClassOut) => {
    if (cls.is_unlocked || cls.required_xp === 0) {
      onNavigate(cls.class_type === 'live' ? 'academy_live' : 'academy_recorded', cls.id);
      return;
    }
    setUnlockErr(null);
    setUnlockTarget(cls);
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
        setUnlockErr(body.message || body.detail || 'Could not unlock.');
        return;
      }
      setUnlockTarget(null);
      await loadMyClasses();
    } catch {
      setUnlockErr('Network error.');
    } finally {
      setUnlockBusy(false);
    }
  };

  const continueFirst = data?.continue_watching[0] || null;
  const totalHw = (data?.homework_completed_count || 0) + (data?.homework_pending_count || 0);

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.scrollContent}>
      <AcademyWoodHeader
        title="Dino Academy"
        subtitle={lang === 'ta' ? 'என் வகுப்புகள்' : 'My Classes'}
        tagline={lang === 'ta' ? 'உங்கள் திறந்த, தொடரும் & முடிந்த வகுப்புகள் அனைத்தும்!' : 'All your enrolled, unlocked and completed classes in one place!'}
        availableXp={data?.available_xp ?? 0}
        totalEarnedXp={data?.total_earned_xp ?? 0}
        compact
        isWide={isTablet}
      />

      <AcademySubjectFilterBar selected={subject} onSelect={setSubject} />

      {loading && !data ? (
        <View style={styles.loadingCard}>
          <ActivityIndicator size="large" color="#16A34A" />
        </View>
      ) : null}

      <View style={[styles.mainRow, !isDesktop && { flexDirection: 'column' }]}>
        {/* Main Left Dashboard Sections matching Reference Image 5 */}
        <View style={styles.centerCol}>
          {/* Top Row: Continue Watching + My Class Overview */}
          <View style={[styles.twoGrid, !isTablet && { flexDirection: 'column' }]}>
            <View style={[styles.panelCard, { flex: 1.15 }]}>
              <Text style={styles.panelTitle}>
                ▶️ {lang === 'ta' ? 'தொடர்ந்து பார்க்கவும்' : 'Continue Watching'}
              </Text>
              {!continueFirst ? (
                <Text style={styles.emptyTxt}>
                  Start watching any unlocked class video to see quick resume progress here.
                </Text>
              ) : (
                <View style={styles.continueRow}>
                  <View style={{ width: 122 }}>
                    <AcademyClassThumbnail apiUrl={apiUrl} item={continueFirst} height={74} />
                  </View>
                  <View style={{ flex: 1, gap: 4 }}>
                    <Text numberOfLines={1} style={styles.cardTitle}>{continueFirst.title}</Text>
                    <Text style={styles.cardMeta}>
                      Class {continueFirst.class_level} • {continueFirst.chapter || continueFirst.subject}
                    </Text>
                    <View style={styles.barTrack}>
                      <View style={[styles.barFill, { width: `${Math.max(4, continueFirst.watch_progress_percent)}%` }]} />
                    </View>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Text style={{ fontSize: 11.5, fontWeight: '900', color: '#15803D' }}>
                        {continueFirst.watch_progress_percent}%
                      </Text>
                      <Pressable
                        onPress={() => onNavigate('academy_recorded', continueFirst.id)}
                        style={styles.greenPillBtn}
                      >
                        <Text style={styles.greenPillTxt}>▶ Resume</Text>
                      </Pressable>
                    </View>
                  </View>
                </View>
              )}
            </View>

            <View style={[styles.panelCard, { flex: 1 }]}>
              <Text style={styles.panelTitle}>
                📖 {lang === 'ta' ? 'என் வகுப்பு சுருக்கம்' : 'My Class Overview'}
              </Text>
              <View style={styles.overviewGrid}>
                <View style={[styles.ovMiniCard, { backgroundColor: '#EEF2FF' }]}>
                  <Text style={styles.ovNum}>{data?.unlocked_count ?? 0}</Text>
                  <Text style={styles.ovLbl}>Unlocked Classes</Text>
                </View>
                <View style={[styles.ovMiniCard, { backgroundColor: '#DCFCE7' }]}>
                  <Text style={styles.ovNum}>{data?.completed_count ?? 0}</Text>
                  <Text style={styles.ovLbl}>Completed</Text>
                </View>
                <View style={[styles.ovMiniCard, { backgroundColor: '#DBEAFE' }]}>
                  <Text style={styles.ovNum}>{data?.upcoming_count ?? 0}</Text>
                  <Text style={styles.ovLbl}>Upcoming</Text>
                </View>
                <View style={[styles.ovMiniCard, { backgroundColor: '#FCE7F3' }]}>
                  <Text style={styles.ovNum}>{data?.homework_pending_count ?? 0}</Text>
                  <Text style={styles.ovLbl}>Homework Pending</Text>
                </View>
              </View>
            </View>
          </View>

          {/* Middle Quadrants: Unlocked Recorded + Unlocked Live */}
          <View style={[styles.twoGrid, !isTablet && { flexDirection: 'column' }]}>
            <View style={[styles.panelCard, { flex: 1 }]}>
              <View style={styles.panelHdrRow}>
                <Text style={styles.panelTitle}>
                  🎬 {lang === 'ta' ? 'திறந்த பதிவு வகுப்புகள்' : `Unlocked Recorded Classes (${data?.unlocked_recorded.length ?? 0})`}
                </Text>
                <Pressable onPress={() => onNavigate('academy_recorded')}>
                  <Text style={styles.viewAllTxt}>View All ›</Text>
                </Pressable>
              </View>
              {(data?.unlocked_recorded || []).length === 0 ? (
                <Text style={styles.emptyTxt}>No unlocked recorded classes yet.</Text>
              ) : (
                data!.unlocked_recorded.slice(0, 2).map((c) => (
                  <View key={c.id} style={styles.miniClassRow}>
                    <View style={{ flex: 1 }}>
                      <Text numberOfLines={1} style={styles.cardTitle}>{c.title}</Text>
                      <Text style={styles.cardMeta}>Class {c.class_level} • {c.watch_progress_percent}% watched</Text>
                    </View>
                    <Pressable onPress={() => onNavigate('academy_recorded', c.id)} style={styles.greenPillBtn}>
                      <Text style={styles.greenPillTxt}>▶ Resume</Text>
                    </Pressable>
                  </View>
                ))
              )}
            </View>

            <View style={[styles.panelCard, { flex: 1 }]}>
              <View style={styles.panelHdrRow}>
                <Text style={styles.panelTitle}>
                  📡 {lang === 'ta' ? 'திறந்த நேரலை வகுப்புகள்' : `Unlocked Live Classes (${data?.unlocked_live.length ?? 0})`}
                </Text>
                <Pressable onPress={() => onNavigate('academy_live')}>
                  <Text style={styles.viewAllTxt}>View All ›</Text>
                </Pressable>
              </View>
              {(data?.unlocked_live || []).length === 0 ? (
                <Text style={styles.emptyTxt}>No unlocked live classes yet.</Text>
              ) : (
                data!.unlocked_live.slice(0, 2).map((c) => (
                  <View key={c.id} style={styles.miniClassRow}>
                    <View style={{ flex: 1 }}>
                      <Text numberOfLines={1} style={styles.cardTitle}>{c.title}</Text>
                      <Text style={styles.cardMeta}>
                        Class {c.class_level} • {formatLocalSchedule(c.scheduled_at, lang)}
                      </Text>
                    </View>
                    <Pressable onPress={() => onNavigate('academy_live', c.id)} style={styles.greenPillBtn}>
                      <Text style={styles.greenPillTxt}>Join Class</Text>
                    </Pressable>
                  </View>
                ))
              )}
            </View>
          </View>

          {/* Bottom Quadrants: Completed Classes + Upcoming Enrolled */}
          <View style={[styles.twoGrid, !isTablet && { flexDirection: 'column' }]}>
            <View style={[styles.panelCard, { flex: 1 }]}>
              <View style={styles.panelHdrRow}>
                <Text style={styles.panelTitle}>
                  ✅ {lang === 'ta' ? 'முடிந்த வகுப்புகள்' : `Completed Classes (${data?.completed_classes.length ?? 0})`}
                </Text>
              </View>
              {(data?.completed_classes || []).length === 0 ? (
                <Text style={styles.emptyTxt}>Finish a lesson or live class to mark it completed.</Text>
              ) : (
                data!.completed_classes.slice(0, 2).map((c) => (
                  <View key={c.id} style={styles.miniClassRow}>
                    <View style={{ flex: 1 }}>
                      <Text numberOfLines={1} style={styles.cardTitle}>{c.title}</Text>
                      <Text style={styles.cardMeta}>Class {c.class_level} • 100%</Text>
                    </View>
                    <Pressable
                      onPress={() => onNavigate(c.class_type === 'live' ? 'academy_live' : 'academy_recorded', c.id)}
                      style={styles.greenPillBtn}
                    >
                      <Text style={styles.greenPillTxt}>↺ Watch Again</Text>
                    </Pressable>
                  </View>
                ))
              )}
            </View>

            <View style={[styles.panelCard, { flex: 1 }]}>
              <View style={styles.panelHdrRow}>
                <Text style={styles.panelTitle}>
                  📅 {lang === 'ta' ? 'வரவிருக்கும் வகுப்புகள்' : `Upcoming Enrolled Classes (${data?.upcoming_enrolled.length ?? 0})`}
                </Text>
                <Pressable onPress={() => onNavigate('academy_schedule')}>
                  <Text style={styles.viewAllTxt}>Schedule ›</Text>
                </Pressable>
              </View>
              {(data?.upcoming_enrolled || []).length === 0 ? (
                <Text style={styles.emptyTxt}>No upcoming enrolled sessions right now.</Text>
              ) : (
                data!.upcoming_enrolled.slice(0, 2).map((c) => (
                  <View key={c.id} style={styles.miniClassRow}>
                    <View style={{ flex: 1 }}>
                      <Text numberOfLines={1} style={styles.cardTitle}>{c.title}</Text>
                      <Text style={styles.cardMeta}>{formatLocalSchedule(c.scheduled_at, lang)}</Text>
                    </View>
                    <Pressable onPress={() => onNavigate('academy_live', c.id)} style={styles.purplePillBtn}>
                      <Text style={styles.greenPillTxt}>› Join</Text>
                    </Pressable>
                  </View>
                ))
              )}
            </View>
          </View>

          {/* Bottom Bar: My Progress & Records matching Reference Image 5 */}
          <View style={styles.panelCard}>
            <Text style={styles.panelTitle}>
              📊 {lang === 'ta' ? 'என் முன்னேற்றம் & பதிவுகள்' : 'My Progress & Records'}
            </Text>
            <View style={styles.recordsGrid}>
              <View style={[styles.recStatBox, { backgroundColor: '#EFF6FF' }]}>
                <Text style={styles.recStatTitle}>▶️ Viewing Progress</Text>
                <Text style={styles.recStatBig}>{data?.overall_viewing_percent ?? 0}%</Text>
              </View>
              <View style={[styles.recStatBox, { backgroundColor: '#F0FDF4' }]}>
                <Text style={styles.recStatTitle}>👥 Attendance</Text>
                <Text style={styles.recStatBig}>{data?.attendance_percent ?? 0}%</Text>
              </View>
              <View style={[styles.recStatBox, { backgroundColor: '#FEF9C3' }]}>
                <Text style={styles.recStatTitle}>🏆 Quiz Results</Text>
                <Text style={styles.recStatBig}>{data?.avg_quiz_score_percent ?? 0}%</Text>
              </View>
              <View style={[styles.recStatBox, { backgroundColor: '#FDF4FF' }]}>
                <Text style={styles.recStatTitle}>📝 Homework Status</Text>
                <Text style={styles.recStatBig}>
                  {data?.homework_completed_count ?? 0} / {totalHw}
                </Text>
              </View>
            </View>
          </View>

          {liveResults.length > 0 ? (
            <View style={styles.panelCard}>
              <Text style={styles.panelTitle}>
                🏆 {lang === 'ta' ? 'நேரலை வகுப்பு வருகை & வினாடி-வினா முடிவுகள்' : 'Live Class Attendance & Quiz Results'}
              </Text>
              {liveResults.map((lr) => (
                <View key={lr.class_id} style={styles.miniClassRow}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text numberOfLines={1} style={styles.cardTitle}>
                      {lr.title} ({lr.subject})
                    </Text>
                    <Text style={styles.cardMeta}>
                      👩‍🏫 {lr.teacher_name} • 📋 {lr.attendance_status.toUpperCase()} ({lr.attendance_percent}% •{' '}
                      {formatDurationClock(lr.attendance_duration_seconds)})
                    </Text>
                    {lr.quiz_conducted ? (
                      <Text style={{ fontSize: 11.5, fontWeight: '800', color: '#4338CA' }}>
                        🏆 {lr.quiz_title}: {lr.quiz_score} pts ({lr.quiz_correct_answers}/{lr.quiz_total_questions})
                        {lr.quiz_rank ? ` • Rank #${lr.quiz_rank}` : ''}
                      </Text>
                    ) : null}
                  </View>
                </View>
              ))}
            </View>
          ) : null}
        </View>

        {/* Right Sidebar: Recommendations + Achievements + Keep Learning Leo */}
        <View style={[styles.rightCol, !isDesktop && { width: '100%' }]}>
          <View style={styles.sidePanel}>
            <View style={styles.purpleHdr}>
              <Text style={styles.purpleHdrTxt}>⭐ Recommendations for You</Text>
            </View>
            <View style={{ padding: 10, gap: 8 }}>
              {(data?.recommendations || []).slice(0, 3).map((cls) => (
                <Pressable key={cls.id} onPress={() => handleOpenOrUnlock(cls)} style={styles.recRow}>
                  <Image
                    source={{ uri: resolveAcademyAssetUrl(apiUrl, cls.thumbnail_url) || getSubjectThumbnailUri(cls.subject, cls.title) }}
                    style={styles.recImg}
                    resizeMode="cover"
                  />
                  <View style={{ flex: 1 }}>
                    <Text numberOfLines={1} style={styles.cardTitle}>{cls.title}</Text>
                    <Text style={styles.cardMeta}>
                      Class {cls.class_level} • {formatMinutesLabel(cls.duration_minutes, lang)}
                    </Text>
                    <Text style={{ fontSize: 11.5, fontWeight: '900', color: '#D97706' }}>
                      ⭐ {cls.required_xp > 0 ? `${cls.required_xp} XP` : 'Free'}
                    </Text>
                  </View>
                </Pressable>
              ))}
              {(data?.recommendations || []).length === 0 ? (
                <Text style={styles.emptyTxt}>No recommendations yet.</Text>
              ) : null}
            </View>
          </View>

          <View style={styles.panelCard}>
            <View style={styles.panelHdrRow}>
              <Text style={styles.panelTitle}>🏆 My Achievements</Text>
              <Pressable onPress={() => onNavigateTab && onNavigateTab('rewards')}>
                <Text style={styles.viewAllTxt}>View All ›</Text>
              </Pressable>
            </View>
            <View style={styles.achRow}>
              <View style={styles.achBadge}>
                <Text style={{ fontSize: 22 }}>🔥</Text>
                <Text style={styles.achLbl}>Class Achiever</Text>
              </View>
              <View style={styles.achBadge}>
                <Text style={{ fontSize: 22 }}>⭐</Text>
                <Text style={styles.achLbl}>Level {data?.level ?? 1}</Text>
              </View>
              <View style={styles.achBadge}>
                <Text style={{ fontSize: 22 }}>🎓</Text>
                <Text style={styles.achLbl}>Quiz Explorer</Text>
              </View>
            </View>
          </View>

          <View style={styles.keepLearningCard}>
            <Image source={{ uri: getAcademyLeoUri('trophy') }} style={{ width: 76, height: 78 }} resizeMode="contain" />
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={{ fontSize: 15, fontWeight: '900', color: '#92400E' }}>Keep Learning!</Text>
              <Text style={{ fontSize: 12, fontWeight: '700', color: '#78350F' }}>
                Complete more classes, quizzes and homework to earn more Available XP!
              </Text>
            </View>
          </View>
        </View>
      </View>

      <AcademyXpUnlockModal
        visible={Boolean(unlockTarget)}
        targetClass={unlockTarget}
        availableXp={data?.available_xp ?? 0}
        totalEarnedXp={data?.total_earned_xp ?? 0}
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
  loadingCard: { padding: 24, alignItems: 'center' },
  mainRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  centerCol: { flex: 1.75, gap: 12, minWidth: 0 },
  rightCol: { width: 280, gap: 12 },
  twoGrid: { flexDirection: 'row', gap: 12 },
  panelCard: {
    backgroundColor: 'rgba(255,255,255,0.96)',
    borderRadius: 18,
    padding: 12,
    gap: 8,
    borderWidth: 1.5,
    borderColor: '#BBF7D0',
  },
  panelHdrRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  panelTitle: { fontSize: 14.5, fontWeight: '900', color: '#0F172A' },
  viewAllTxt: { fontSize: 12, fontWeight: '800', color: '#2563EB' },
  emptyTxt: { fontSize: 12, color: '#64748B', fontWeight: '600', paddingVertical: 6 },
  continueRow: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  cardTitle: { fontSize: 13, fontWeight: '900', color: '#0F172A' },
  cardMeta: { fontSize: 11.5, fontWeight: '600', color: '#64748B' },
  barTrack: { height: 7, backgroundColor: '#E2E8F0', borderRadius: 999, overflow: 'hidden', marginVertical: 3 },
  barFill: { height: '100%', backgroundColor: '#16A34A', borderRadius: 999 },
  greenPillBtn: { backgroundColor: '#16A34A', borderRadius: 999, paddingHorizontal: 11, paddingVertical: 5 },
  purplePillBtn: { backgroundColor: '#7C3AED', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5 },
  greenPillTxt: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '900' },
  overviewGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  ovMiniCard: { width: '47.5%', borderRadius: 12, padding: 8, alignItems: 'center' },
  ovNum: { fontSize: 18, fontWeight: '900', color: '#0F172A' },
  ovLbl: { fontSize: 11, fontWeight: '800', color: '#475569', textAlign: 'center' },
  miniClassRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  recordsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  recStatBox: { flex: 1, minWidth: 135, borderRadius: 12, padding: 10, gap: 4 },
  recStatTitle: { fontSize: 11.5, fontWeight: '800', color: '#334155' },
  recStatBig: { fontSize: 18, fontWeight: '900', color: '#0F172A' },
  sidePanel: {
    backgroundColor: 'rgba(255,255,255,0.96)',
    borderRadius: 18,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: '#D8B4FE',
  },
  purpleHdr: { backgroundColor: '#8B5CF6', paddingHorizontal: 12, paddingVertical: 9 },
  purpleHdrTxt: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '900' },
  recRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 7,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  recImg: { width: 54, height: 40, borderRadius: 8 },
  achRow: { flexDirection: 'row', gap: 6, justifyContent: 'space-between' },
  achBadge: { flex: 1, backgroundColor: '#FEFCE8', borderRadius: 12, padding: 8, alignItems: 'center', gap: 3, borderWidth: 1, borderColor: '#FDE047' },
  achLbl: { fontSize: 10.5, fontWeight: '800', color: '#78350F', textAlign: 'center' },
  keepLearningCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FEF3C7',
    borderRadius: 18,
    padding: 12,
    borderWidth: 2,
    borderColor: '#F59E0B',
  },
});
