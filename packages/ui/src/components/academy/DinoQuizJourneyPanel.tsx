import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useLanguage } from '../../theme/LanguageContext';
import { useStudentAuth } from '../../theme/StudentAuthContext';
import {
  buildDailyQuizShareAchievement,
  buildTrophyMilestoneShareAchievement,
} from '../../utils/achievementCardRenderer';
import { DinoAchievementShareModal } from '../achievements/DinoAchievementShareModal';
import { StudentAchievementItem } from '../achievements/achievementTypes';
import {
  AcademySectionKey,
  QuizJourneyData,
  QuizMasteryResult,
  TrophyMilestoneItem,
} from './AcademyTypes';
import { DinoQuizAnswerReviewModal, QuizMasteryStarsRow } from './DinoQuizReviewAndCelebration';
import { QUIZ_MASCOT_ART, getTrophyArtAsset } from './QuizMasteryArtwork';

export interface DinoQuizJourneyPanelProps {
  apiUrl: string;
  onNavigate?: (sec: AcademySectionKey) => void;
  onBack?: () => void;
}

export function DinoQuizJourneyPanel({ apiUrl, onNavigate, onBack }: DinoQuizJourneyPanelProps) {
  const { mode: lang, t } = useLanguage();
  const { sessionToken, student, handleUnauthorized } = useStudentAuth();

  const [tab, setTab] = useState<'recent' | 'stars' | 'milestones'>('recent');
  const [data, setData] = useState<QuizJourneyData | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [selectedResult, setSelectedResult] = useState<QuizMasteryResult | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [shareAch, setShareAch] = useState<StudentAchievementItem | null>(null);

  const loadJourney = useCallback(async () => {
    if (!sessionToken) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`${apiUrl}/student/academy/mastery/quiz-journey`, {
        headers: { Authorization: `Bearer ${sessionToken}` },
      });
      if (res.status === 401) {
        handleUnauthorized();
        return;
      }
      if (!res.ok) {
        setErrorMsg(t('Could not load My Quiz Journey.', 'வினாடி-வினா பயணத்தை ஏற்ற முடியவில்லை.'));
        return;
      }
      setData((await res.json()) as QuizJourneyData);
    } catch {
      setErrorMsg(t('Network error loading quiz journey.', 'பிணையப் பிழை ஏற்பட்டது.'));
    } finally {
      setLoading(false);
    }
  }, [apiUrl, handleUnauthorized, sessionToken, t]);

  useEffect(() => {
    void loadJourney();
  }, [loadJourney]);

  async function openQuizDetail(liveQuizId: number) {
    if (!sessionToken) return;
    setLoadingDetail(true);
    try {
      const res = await fetch(`${apiUrl}/student/academy/mastery/quizzes/${liveQuizId}/result`, {
        headers: { Authorization: `Bearer ${sessionToken}` },
      });
      if (res.status === 401) {
        handleUnauthorized();
        return;
      }
      if (res.ok) {
        setSelectedResult((await res.json()) as QuizMasteryResult);
      }
    } finally {
      setLoadingDetail(false);
    }
  }

  function handleShareDaily(res: QuizMasteryResult) {
    setShareAch(buildDailyQuizShareAchievement(res, lang));
  }

  function handleShareMilestone(tr: TrophyMilestoneItem) {
    if (!data || !tr.unlocked) return;
    setShareAch(buildTrophyMilestoneShareAchievement(tr, data.total_mastery_stars));
  }

  const firstName =
    data?.student_first_name ||
    (student?.fullName || 'Champion').trim().split(' ')[0] ||
    'Champion';

  const maxDailyStar = Math.max(
    3,
    ...(data?.daily_star_history || []).map((p) => p.stars)
  );

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <View style={styles.container}>
        {/* Header */}
        <View style={styles.headerRow}>
          {onBack ? (
            <Pressable accessibilityRole="button" onPress={onBack} style={styles.backBtn}>
              <Text style={styles.backTxt}>←</Text>
            </Pressable>
          ) : null}
          <View style={{ flex: 1 }}>
            <Text style={styles.pageTitle}>📊 {t('My Quiz Journey', 'என் வினாடி-வினா பயணம்')}</Text>
            <Text style={styles.pageSub}>
              {t('Review completed live quizzes, daily stars & trophy milestones', 'நிறைவடைந்த வினாடி-வினாக்கள் மற்றும் கோப்பைகளைப் பாருங்கள்')}
            </Text>
          </View>
          {onNavigate ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => onNavigate('academy_trophy_room')}
              style={styles.trophyBtn}
            >
              <Text style={styles.trophyBtnTxt}>🏆 {t('Trophy Room', 'கோப்பை அறை')}</Text>
            </Pressable>
          ) : null}
        </View>

        {/* 3 Reference Tabs */}
        <View style={styles.tabsRow}>
          {(
            [
              { k: 'recent', en: 'Recent Quizzes', ta: 'சமீபத்தியவை' },
              { k: 'stars', en: 'Star Progress', ta: 'நட்சத்திரங்கள்' },
              { k: 'milestones', en: 'Milestones', ta: 'மைல்கற்கள்' },
            ] as const
          ).map((tb) => {
            const active = tab === tb.k;
            return (
              <Pressable
                key={tb.k}
                accessibilityRole="button"
                onPress={() => setTab(tb.k)}
                style={[styles.tabPill, active && styles.tabPillActive]}
              >
                <Text style={[styles.tabTxt, active && styles.tabTxtActive]} numberOfLines={1}>
                  {t(tb.en, tb.ta)}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {loading && !data ? (
          <View style={styles.card}>
            <ActivityIndicator size="large" color="#FACC15" />
          </View>
        ) : errorMsg ? (
          <View style={styles.card}>
            <Text style={{ color: '#FCA5A5', fontWeight: '800' }}>⚠️ {errorMsg}</Text>
          </View>
        ) : data ? (
          <>
            {tab === 'recent' ? (
              <View style={styles.card}>
                {data.recent_quizzes.length === 0 ? (
                  <View style={styles.emptyWrap}>
                    <Text style={styles.emptyTitle}>{t('No live quizzes completed yet', 'இன்னும் நேரலை வினாடி-வினா முடிக்கவில்லை')}</Text>
                    <Text style={styles.emptySub}>
                      {t(
                        'Join a live class quiz to earn Mastery Stars and unlock grand trophies!',
                        'நேரலை வகுப்பு வினாடி-வினாவில் பங்கேற்று தேர்ச்சி நட்சத்திரங்களைப் பெறுங்கள்!'
                      )}
                    </Text>
                  </View>
                ) : (
                  <View style={{ gap: 10 }}>
                    {data.recent_quizzes.map((q) => (
                      <Pressable
                        key={q.id}
                        accessibilityRole="button"
                        onPress={() => void openQuizDetail(q.live_quiz_id)}
                        style={({ pressed }) => [styles.recentRow, pressed && { opacity: 0.88 }]}
                      >
                        <View style={styles.datePill}>
                          <Text style={styles.datePillTxt}>{q.date_short_label}</Text>
                        </View>
                        <View style={{ flex: 1, minWidth: 0 }}>
                          <Text style={styles.recentTitle} numberOfLines={1}>
                            {q.topic || q.quiz_title}
                          </Text>
                          <Text style={styles.recentMeta} numberOfLines={1}>
                            {q.course_name}
                            {q.batch_name ? ` • ${q.batch_name}` : ''}
                          </Text>
                        </View>
                        <Text style={styles.scoreTxt}>
                          {q.correct_answers}/{q.total_questions}
                        </Text>
                        <View style={styles.starPill}>
                          <Text style={styles.starPillTxt}>+{q.stars_earned} ⭐</Text>
                        </View>
                        <Text style={styles.chevTxt}>›</Text>
                      </Pressable>
                    ))}
                  </View>
                )}
              </View>
            ) : tab === 'stars' ? (
              <View style={styles.card}>
                <View style={styles.statsRow}>
                  <View style={styles.statMini}>
                    <Text style={styles.statMiniVal}>⭐ {data.total_mastery_stars}</Text>
                    <Text style={styles.statMiniLbl}>{t('Total Mastery Stars', 'மொத்த நட்சத்திரங்கள்')}</Text>
                  </View>
                  <View style={styles.statMini}>
                    <Text style={styles.statMiniVal}>✨ {data.today_stars}</Text>
                    <Text style={styles.statMiniLbl}>{t("Today's Stars", 'இன்றைய நட்சத்திரங்கள்')}</Text>
                  </View>
                  <View style={styles.statMini}>
                    <Text style={styles.statMiniVal}>📝 {data.quizzes_completed}</Text>
                    <Text style={styles.statMiniLbl}>{t('Quizzes Done', 'முடித்த வினாடிகள்')}</Text>
                  </View>
                </View>

                <Text style={styles.sectionTitle}>
                  📅 {t('14-Day Daily Mastery Stars', 'கடந்த 14 நாட்கள் நட்சத்திர முன்னேற்றம்')}
                </Text>
                <View style={styles.chartRow}>
                  {data.daily_star_history.map((pt) => {
                    const pct = pt.stars > 0 ? Math.max(14, Math.round((pt.stars * 100) / maxDailyStar)) : 5;
                    return (
                      <View key={pt.date_ist} style={styles.barCol}>
                        <Text style={styles.barVal}>{pt.stars > 0 ? pt.stars : ''}</Text>
                        <View style={styles.barTrack}>
                          <View
                            style={[
                              styles.barFill,
                              {
                                height: `${pct}%`,
                                backgroundColor: pt.stars > 0 ? '#FACC15' : 'rgba(148,163,184,0.22)',
                              },
                            ]}
                          />
                        </View>
                        <Text style={styles.barLbl} numberOfLines={1}>
                          {pt.label === 'Today' ? t('Now', 'இன்று') : pt.label.split(' ')[0]}
                        </Text>
                      </View>
                    );
                  })}
                </View>

                <View style={styles.targetBox}>
                  <Text style={styles.targetTitle}>
                    {data.next_trophy.all_unlocked
                      ? t('All Trophy Milestones Unlocked!', 'அனைத்து கோப்பைகளும் திறக்கப்பட்டன!')
                      : `${t('Next Target:', 'அடுத்த இலக்கு:')} ${lang === 'ta' ? data.next_trophy.title_ta : data.next_trophy.title_en} (${data.total_mastery_stars}/${data.next_trophy.threshold_stars})`}
                  </Text>
                  <View style={styles.progressTrack}>
                    <View style={[styles.progressFill, { width: `${data.next_trophy.progress_percent}%` }]} />
                  </View>
                </View>
              </View>
            ) : (
              <View style={styles.card}>
                <View style={{ gap: 10 }}>
                  {data.milestones.map((m) => (
                    <View key={m.code} style={[styles.milestoneRow, m.unlocked && styles.milestoneRowUnlocked]}>
                      <Image source={getTrophyArtAsset(m.code)} style={styles.mRowIcon} resizeMode="contain" />
                      <View style={{ flex: 1, gap: 2 }}>
                        <Text style={styles.mRowTitle}>
                          {lang === 'ta' ? m.title_ta : m.title_en} ({m.threshold_stars} ⭐)
                        </Text>
                        <Text style={styles.mRowSub}>
                          {m.unlocked && m.unlocked_at
                            ? `${t('Unlocked on', 'திறக்கப்பட்ட தேதி:')} ${new Date(m.unlocked_at).toLocaleDateString()}`
                            : t(`${m.stars_remaining} more stars to unlock`, `திறக்க இன்னும் ${m.stars_remaining} நட்சத்திரங்கள்`)}
                        </Text>
                      </View>
                      {m.unlocked ? (
                        <Pressable
                          accessibilityRole="button"
                          onPress={() => handleShareMilestone(m)}
                          style={styles.shareSmallBtn}
                        >
                          <Text style={styles.shareSmallTxt}>📤 {t('Share', 'பகிர்')}</Text>
                        </Pressable>
                      ) : (
                        <Text style={{ fontSize: 16 }}>🔒</Text>
                      )}
                    </View>
                  ))}
                </View>
              </View>
            )}

            {/* Bottom Motivational Dino Card matching Reference */}
            <View style={styles.motivCard}>
              <Image source={QUIZ_MASCOT_ART.trophyCelebrate} style={styles.motivDino} resizeMode="contain" />
              <View style={{ flex: 1, gap: 3 }}>
                <Text style={styles.motivHeading}>{t('Keep Going!', 'தொடர்ந்து முன்னேறு!')}</Text>
                <Text style={styles.motivText}>
                  {data.next_trophy.all_unlocked
                    ? t('Amazing job! You reached Legendary Mastery!', 'அருமை! அனைத்து கோப்பைகளையும் வென்றுவிட்டீர்கள்!')
                    : t(
                        `Collect ${data.next_trophy.stars_remaining} more Mastery Stars to unlock ${data.next_trophy.title_en}!`,
                        `${data.next_trophy.title_ta} திறக்க இன்னும் ${data.next_trophy.stars_remaining} நட்சத்திரங்கள் சேகரிக்கவும்!`
                      )}
                </Text>
              </View>
            </View>
          </>
        ) : null}
      </View>

      {/* Quiz Result Detail Modal when tapping any Recent Quiz */}
      <Modal
        visible={Boolean(selectedResult) || loadingDetail}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedResult(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.detailCard}>
            {loadingDetail && !selectedResult ? (
              <ActivityIndicator size="large" color="#FACC15" />
            ) : selectedResult ? (
              <>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <Image source={QUIZ_MASCOT_ART.trophyCelebrate} style={{ width: 64, height: 64, borderRadius: 32 }} resizeMode="contain" />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.detailTitle}>{selectedResult.quiz_title}</Text>
                    <Text style={styles.detailSub}>
                      {selectedResult.course_name}
                      {selectedResult.batch_name ? ` • ${selectedResult.batch_name}` : ''}
                    </Text>
                  </View>
                  <Pressable accessibilityRole="button" onPress={() => setSelectedResult(null)} style={styles.backBtn}>
                    <Text style={styles.backTxt}>✕</Text>
                  </Pressable>
                </View>

                <View style={styles.detailMetrics}>
                  <View style={styles.metricCell}>
                    <Text style={styles.metricVal}>{selectedResult.correct_answers}/{selectedResult.total_questions}</Text>
                    <Text style={styles.metricLbl}>{t('Score', 'மதிப்பெண்')}</Text>
                  </View>
                  <View style={styles.metricCell}>
                    <Text style={styles.metricVal}>{selectedResult.accuracy_percent}%</Text>
                    <Text style={styles.metricLbl}>{t('Accuracy', 'துல்லியம்')}</Text>
                  </View>
                  <View style={styles.metricCell}>
                    <QuizMasteryStarsRow stars={selectedResult.stars_earned} size={20} />
                    <Text style={styles.metricLbl}>+{selectedResult.stars_earned} {t('Stars', 'நட்சத்திரம்')}</Text>
                  </View>
                </View>

                <View style={{ gap: 8, width: '100%' }}>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => setReviewOpen(true)}
                    style={styles.greenDetailBtn}
                  >
                    <Text style={styles.greenDetailTxt}>📖 {t('Review My Answers', 'என் விடைகளைச் சரிபார்')}</Text>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => handleShareDaily(selectedResult)}
                    style={styles.goldDetailBtn}
                  >
                    <Text style={styles.goldDetailTxt}>📤 {t('Share Daily Quiz Card', 'தினசரி அட்டையைப் பகிர்')}</Text>
                  </Pressable>
                </View>
              </>
            ) : null}
          </View>
        </View>
      </Modal>

      <DinoQuizAnswerReviewModal
        visible={reviewOpen}
        result={selectedResult}
        onClose={() => setReviewOpen(false)}
      />

      <DinoAchievementShareModal
        visible={Boolean(shareAch)}
        achievement={shareAch}
        studentFullName={data?.student_name || student?.fullName || 'Student'}
        studentFirstName={firstName}
        onClose={() => setShareAch(null)}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#1E1044' },
  content: { padding: 14, paddingBottom: 40 },
  container: { width: '100%', maxWidth: 880, alignSelf: 'center', gap: 12 },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(76, 29, 149, 0.88)',
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: '#A855F7',
    padding: 14,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  backTxt: { color: '#FFFFFF', fontSize: 16, fontWeight: '900' },
  pageTitle: { color: '#FFFFFF', fontSize: 20, fontWeight: '900' },
  pageSub: { color: '#DDD6FE', fontSize: 12, fontWeight: '700', marginTop: 2 },
  trophyBtn: {
    backgroundColor: '#7C3AED',
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#FACC15',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  trophyBtnTxt: { color: '#FEF08A', fontSize: 12.5, fontWeight: '900' },
  tabsRow: {
    flexDirection: 'row',
    gap: 8,
    backgroundColor: 'rgba(46, 16, 101, 0.85)',
    borderRadius: 18,
    padding: 5,
  },
  tabPill: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 14,
    alignItems: 'center',
  },
  tabPillActive: { backgroundColor: '#FACC15' },
  tabTxt: { color: '#DDD6FE', fontSize: 12.5, fontWeight: '900' },
  tabTxtActive: { color: '#3B0764' },
  card: {
    backgroundColor: 'rgba(59, 7, 100, 0.92)',
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: '#A855F7',
    padding: 14,
    gap: 12,
  },
  emptyWrap: { padding: 24, alignItems: 'center', gap: 6 },
  emptyTitle: { color: '#FFFFFF', fontSize: 16, fontWeight: '900', textAlign: 'center' },
  emptySub: { color: '#DDD6FE', fontSize: 13, fontWeight: '700', textAlign: 'center' },
  recentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 16,
    paddingHorizontal: 10,
    paddingVertical: 10,
    gap: 8,
  },
  datePill: {
    backgroundColor: '#6D28D9',
    borderRadius: 10,
    paddingHorizontal: 9,
    paddingVertical: 6,
    minWidth: 52,
    alignItems: 'center',
  },
  datePillTxt: { color: '#FFFFFF', fontSize: 11, fontWeight: '900' },
  recentTitle: { color: '#1E1B4B', fontSize: 13.5, fontWeight: '900' },
  recentMeta: { color: '#64748B', fontSize: 11.5, fontWeight: '700' },
  scoreTxt: { color: '#1E1B4B', fontSize: 13, fontWeight: '900' },
  starPill: {
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#F59E0B',
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  starPillTxt: { color: '#92400E', fontSize: 12, fontWeight: '900' },
  chevTxt: { color: '#64748B', fontSize: 18, fontWeight: '900' },
  statsRow: { flexDirection: 'row', gap: 8 },
  statMini: {
    flex: 1,
    backgroundColor: 'rgba(30, 16, 68, 0.85)',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(192, 132, 252, 0.4)',
    padding: 10,
    alignItems: 'center',
  },
  statMiniVal: { color: '#FACC15', fontSize: 16.5, fontWeight: '900' },
  statMiniLbl: { color: '#DDD6FE', fontSize: 11, fontWeight: '700', textAlign: 'center', marginTop: 2 },
  sectionTitle: { color: '#FFFFFF', fontSize: 14.5, fontWeight: '900' },
  chartRow: { flexDirection: 'row', alignItems: 'flex-end', height: 124, gap: 4, paddingTop: 12 },
  barCol: { flex: 1, alignItems: 'center', gap: 4, height: '100%' },
  barVal: { color: '#FACC15', fontSize: 10, fontWeight: '900', height: 14 },
  barTrack: {
    flex: 1,
    width: '72%',
    maxWidth: 20,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    borderRadius: 8,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  barFill: { width: '100%', borderRadius: 8 },
  barLbl: { color: '#CBD5E1', fontSize: 10, fontWeight: '700' },
  targetBox: { gap: 6, paddingTop: 4 },
  targetTitle: { color: '#FEF08A', fontSize: 13, fontWeight: '800' },
  progressTrack: {
    height: 12,
    borderRadius: 6,
    backgroundColor: 'rgba(15, 23, 42, 0.78)',
    overflow: 'hidden',
  },
  progressFill: { height: '100%', backgroundColor: '#FACC15', borderRadius: 6 },
  milestoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(30, 16, 68, 0.76)',
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: 'rgba(148, 163, 184, 0.3)',
    padding: 10,
  },
  milestoneRowUnlocked: { borderColor: '#FACC15', backgroundColor: 'rgba(76, 29, 149, 0.85)' },
  mRowIcon: { width: 52, height: 52, borderRadius: 12 },
  mRowTitle: { color: '#FFFFFF', fontSize: 14, fontWeight: '900' },
  mRowSub: { color: '#DDD6FE', fontSize: 12, fontWeight: '700' },
  shareSmallBtn: { backgroundColor: '#16A34A', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6 },
  shareSmallTxt: { color: '#FFFFFF', fontSize: 12, fontWeight: '900' },
  motivCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: 'rgba(76, 29, 149, 0.92)',
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: '#FACC15',
    padding: 14,
  },
  motivDino: { width: 68, height: 68, borderRadius: 34 },
  motivHeading: { color: '#FACC15', fontSize: 17, fontWeight: '900' },
  motivText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700', lineHeight: 19 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 7, 36, 0.85)',
    justifyContent: 'center',
    padding: 14,
  },
  detailCard: {
    backgroundColor: '#2E1065',
    borderRadius: 24,
    borderWidth: 2,
    borderColor: '#A855F7',
    padding: 18,
    width: '100%',
    maxWidth: 440,
    alignSelf: 'center',
    gap: 14,
  },
  detailTitle: { color: '#FFFFFF', fontSize: 17, fontWeight: '900' },
  detailSub: { color: '#DDD6FE', fontSize: 12.5, fontWeight: '700' },
  detailMetrics: {
    flexDirection: 'row',
    gap: 8,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    borderRadius: 16,
    padding: 12,
  },
  metricCell: { flex: 1, alignItems: 'center', gap: 3 },
  metricVal: { color: '#FACC15', fontSize: 18, fontWeight: '900' },
  metricLbl: { color: '#E9D5FF', fontSize: 11.5, fontWeight: '800', textAlign: 'center' },
  greenDetailBtn: { backgroundColor: '#16A34A', borderRadius: 14, paddingVertical: 12, alignItems: 'center' },
  greenDetailTxt: { color: '#FFFFFF', fontSize: 14.5, fontWeight: '900' },
  goldDetailBtn: { backgroundColor: '#FACC15', borderRadius: 14, paddingVertical: 12, alignItems: 'center' },
  goldDetailTxt: { color: '#3B0764', fontSize: 14.5, fontWeight: '900' },
});
