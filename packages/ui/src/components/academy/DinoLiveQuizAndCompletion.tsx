/// <reference path="../../assets.d.ts" />
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Image, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import dinoTeacherLaptop from '../../assets/dino-teacher-laptop.webp';
import { useLanguage } from '../../theme/LanguageContext';
import { radii } from '../../theme/tokens';
import {
  buildDailyQuizShareAchievement,
  buildTrophyMilestoneShareAchievement,
} from '../../utils/achievementCardRenderer';
import { useAchievementEngine } from '../achievements/DinoAchievementContext';
import { DinoAchievementShareModal } from '../achievements/DinoAchievementShareModal';
import { StudentAchievementItem } from '../achievements/achievementTypes';
import {
  LiveLeaderboardEntryOut,
  LiveQuizStateOut,
  QuizMasteryResult,
  StudentCompletionResultOut,
  TeacherAssignmentOut,
  TrophyMilestoneItem,
  formatDurationClock,
} from './AcademyTypes';
import {
  DinoQuizAnswerReviewModal,
  DinoTrophyMilestoneCelebrationModal,
  QuizMasteryStarsRow,
} from './DinoQuizReviewAndCelebration';
import { DinoTrophyRoomPanel } from './DinoTrophyRoomPanel';
import { QUIZ_MASCOT_ART, getTrophyArtAsset } from './QuizMasteryArtwork';

function LeaderboardBlock({
  entries,
  selfStudentId,
}: {
  entries: LiveLeaderboardEntryOut[];
  selfStudentId?: number;
}) {
  const { mode: lang, t } = useLanguage();
  const achEngine = useAchievementEngine();
  if (!entries.length) {
    return (
      <View style={styles.emptyCard}>
        <Text style={styles.emptyTxt}>
          {t('No quiz submissions recorded yet.', 'இன்னும் வினாடி-வினா பதில்கள் இல்லை.')}
        </Text>
      </View>
    );
  }
  return (
    <View style={styles.lbWrap}>
      <Text style={styles.lbTitle}>🏆 {t('Class Quiz Leaderboard', 'வகுப்பு வினாடி-வினா தரவரிசை')}</Text>
      <Text style={styles.lbSub}>
        {t(
          'Correct quiz answers award live Dino XP & update classroom rankings automatically!',
          'சரியான விடைகள் நேரலை Dino XP வழங்கி வகுப்புத் தரவரிசையை உடனுக்குடன் புதுப்பிக்கும்!'
        )}
      </Text>
      {entries.slice(0, 15).map((item) => {
        const medal = item.rank === 1 ? '🥇' : item.rank === 2 ? '🥈' : item.rank === 3 ? '🥉' : `#${item.rank}`;
        const rowTone =
          item.rank === 1
            ? styles.lbRowGold
            : item.rank === 2
              ? styles.lbRowSilver
              : item.rank === 3
                ? styles.lbRowBronze
                : styles.lbRowPlain;
        const isSelf = selfStudentId != null && item.student_id === selfStudentId;
        return (
          <View key={item.student_id} style={[styles.lbRow, rowTone, isSelf && styles.lbRowSelf]}>
            <Text style={styles.lbRank}>{medal}</Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.lbName} numberOfLines={1}>
                {item.student_name} {isSelf ? `(${t('You', 'நீங்கள்')})` : ''}
              </Text>
              <Text style={styles.lbMeta}>
                {item.correct_answers}/{item.total_questions} {t('correct', 'சரி')}
              </Text>
            </View>
            <View style={styles.lbPtsPill}>
              <Text style={styles.lbPtsTxt}>{item.points_earned} pts</Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}

export interface DinoLiveQuizPanelProps {
  apiUrl: string;
  token: string;
  role: 'teacher' | 'student';
  classId: number;
  sessionLive: boolean;
  participantCount: number;
  liveQuiz: LiveQuizStateOut | null;
  selfPeerId: string;
  courseName?: string;
  batchName?: string;
  selfDisplayName?: string;
  onQuizUpdated: (quiz: LiveQuizStateOut) => void;
  onSessionExpired?: () => void;
}

const OPTION_PALETTES = [
  { badgeBg: '#4F46E5', cardBg: '#EEF2FF', border: '#6366F1' },
  { badgeBg: '#16A34A', cardBg: '#ECFDF5', border: '#22C55E' },
  { badgeBg: '#DB2777', cardBg: '#FDF2F8', border: '#EC4899' },
  { badgeBg: '#D97706', cardBg: '#FFFBEB', border: '#F59E0B' },
] as const;

export function DinoLiveQuizPanel({
  apiUrl,
  token,
  role,
  classId,
  sessionLive,
  participantCount,
  liveQuiz,
  selfPeerId,
  courseName,
  batchName,
  selfDisplayName,
  onQuizUpdated,
  onSessionExpired,
}: DinoLiveQuizPanelProps) {
  const { mode: lang, t } = useLanguage();
  const achEngine = useAchievementEngine();
  const [availableQuizzes, setAvailableQuizzes] = useState<TeacherAssignmentOut[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [loadListError, setLoadListError] = useState<string | null>(null);
  const [selectedQuizId, setSelectedQuizId] = useState<number | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [confirmLaunchOpen, setConfirmLaunchOpen] = useState(false);
  const [timerOverride, setTimerOverride] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [selectedOpt, setSelectedOpt] = useState<number | null>(null);
  const [localSecLeft, setLocalSecLeft] = useState<number>(0);

  // Student live flow states: Join Invitation -> 3-2-1 Get Ready! -> Question -> Submitted Waiting -> Result & Celebration
  const [countdownNum, setCountdownNum] = useState<number>(0);
  const [fetchedResult, setFetchedResult] = useState<QuizMasteryResult | null>(null);
  const [resultDismissed, setResultDismissed] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [trophyRoomOpen, setTrophyRoomOpen] = useState(false);
  const [celebrateTrophy, setCelebrateTrophy] = useState<TrophyMilestoneItem | null>(null);
  const [celebratedIds, setCelebratedIds] = useState<Record<string, boolean>>({});
  const [shareAch, setShareAch] = useState<StudentAchievementItem | null>(null);

  const selfStudentId = selfPeerId.startsWith('student_') ? Number(selfPeerId.replace('student_', '')) : undefined;
  const activeMasteryResult = liveQuiz?.mastery_result || fetchedResult || null;

  // Smooth local countdown synced from server deadline/remaining
  useEffect(() => {
    setLocalSecLeft(liveQuiz?.seconds_remaining ?? 0);
  }, [liveQuiz?.live_quiz_id, liveQuiz?.current_question_index, liveQuiz?.question_status, liveQuiz?.seconds_remaining]);

  useEffect(() => {
    if (!liveQuiz || liveQuiz.question_status !== 'active') return;
    const id = setInterval(() => {
      setLocalSecLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(id);
  }, [liveQuiz?.live_quiz_id, liveQuiz?.current_question_index, liveQuiz?.question_status]);

  // Animated 3-2-1 countdown timer after clicking Join Quiz
  useEffect(() => {
    if (countdownNum <= 0) return;
    if (!liveQuiz || liveQuiz.status === 'completed') {
      setCountdownNum(0);
      return;
    }
    const timer = setTimeout(() => {
      setCountdownNum((prev) => (prev > 1 ? prev - 1 : 0));
    }, 750);
    return () => clearTimeout(timer);
  }, [countdownNum, liveQuiz?.status]);

  // Clear local selected option when question changes
  useEffect(() => {
    setSelectedOpt(liveQuiz?.self_selected_index ?? null);
    setErrorMsg(null);
  }, [liveQuiz?.live_quiz_id, liveQuiz?.current_question_index, liveQuiz?.self_selected_index]);

  // Reset result dismissal when a new quiz launches
  useEffect(() => {
    setResultDismissed(false);
    setFetchedResult(null);
    setCelebrateTrophy(null);
  }, [liveQuiz?.live_quiz_id]);

  // Fetch Mastery Result reliably upon quiz completion & check uncelebrated milestones
  useEffect(() => {
    if (role !== 'student' || liveQuiz?.status !== 'completed') return;
    let active = true;
    const run = async () => {
      void achEngine?.syncAndCelebrateNewAchievements();
      if (liveQuiz.mastery_result) {
        if (active) setFetchedResult(liveQuiz.mastery_result);
        return;
      }
      try {
        const res = await fetch(`${apiUrl}/student/academy/mastery/quizzes/${liveQuiz.live_quiz_id}/result`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok && active) {
          setFetchedResult((await res.json()) as QuizMasteryResult);
        }
      } catch {
        // ignore
      }
    };
    void run();
    return () => {
      active = false;
    };
  }, [apiUrl, role, liveQuiz?.status, liveQuiz?.live_quiz_id, liveQuiz?.mastery_result, token]);

  // Automatically trigger Milestone Unlocked celebration once per newly unlocked trophy
  useEffect(() => {
    if (role !== 'student' || !activeMasteryResult) return;
    const firstNew = (activeMasteryResult.newly_unlocked_trophies || []).find(
      (tr) => !tr.celebrated_at && !celebratedIds[tr.code]
    );
    if (firstNew) {
      setCelebrateTrophy(firstNew);
    }
  }, [role, activeMasteryResult, celebratedIds]);

  const loadTeacherQuizzes = useCallback(async () => {
    if (role !== 'teacher') return;
    setLoadingList(true);
    setLoadListError(null);
    try {
      const res = await fetch(`${apiUrl}/teacher/live/${classId}/quiz/available`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        onSessionExpired?.();
        return;
      }
      if (res.ok) {
        const list = (await res.json()) as TeacherAssignmentOut[];
        setAvailableQuizzes(list);
        if (list.length > 0 && (!selectedQuizId || !list.some((x) => x.id === selectedQuizId))) {
          setSelectedQuizId(list[0].id);
        }
      } else {
        const err = await res.json().catch(() => null);
        setLoadListError(
          err?.detail ||
            err?.error?.message ||
            t(
              `Failed to check ready quizzes (HTTP ${res.status}). Tap Retry.`,
              `தயார் வினாடி-வினா சரிபார்ப்பு தோல்வி (${res.status}). மீண்டும் முயலவும்.`
            )
        );
      }
    } catch {
      setLoadListError(
        t(
          'Could not reach server to load ready quizzes. Check connection and tap Retry.',
          'வினாடி-வினா தகவலைப் பெற முடியவில்லை. மீண்டும் முயலவும்.'
        )
      );
    } finally {
      setLoadingList(false);
    }
  }, [apiUrl, classId, onSessionExpired, role, selectedQuizId, t, token]);

  useEffect(() => {
    if (role === 'teacher' && (!liveQuiz || liveQuiz.status === 'completed')) {
      void loadTeacherQuizzes();
    }
  }, [role, sessionLive, liveQuiz?.status, loadTeacherQuizzes]);

  async function handleLaunchQuiz() {
    if (!selectedQuizId || busy) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`${apiUrl}/teacher/live/${classId}/quiz/launch`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          assignment_id: selectedQuizId,
          auto_start_first: true,
          time_limit_override_sec: timerOverride,
        }),
      });
      if (res.status === 401) {
        onSessionExpired?.();
        return;
      }
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setErrorMsg(err?.detail || err?.error?.message || 'Failed to launch live quiz.');
        return;
      }
      setConfirmLaunchOpen(false);
      onQuizUpdated((await res.json()) as LiveQuizStateOut);
    } finally {
      setBusy(false);
    }
  }

  async function handleTeacherAction(
    action: 'start_question' | 'end_question' | 'reveal_answer' | 'next_question' | 'end_quiz',
    overrideSec?: number
  ) {
    if (busy) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`${apiUrl}/teacher/live/${classId}/quiz/action`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          action,
          time_limit_sec: overrideSec ?? null,
        }),
      });
      if (res.status === 401) {
        onSessionExpired?.();
        return;
      }
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setErrorMsg(err?.detail || 'Quiz action failed.');
        return;
      }
      onQuizUpdated((await res.json()) as LiveQuizStateOut);
    } finally {
      setBusy(false);
    }
  }

  async function handleStudentJoinQuiz() {
    if (!liveQuiz || busy) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`${apiUrl}/student/live/${classId}/quiz/join`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        onSessionExpired?.();
        return;
      }
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setErrorMsg(err?.detail || err?.error?.message || 'Could not join quiz.');
        return;
      }
      setCountdownNum(3);
      onQuizUpdated((await res.json()) as LiveQuizStateOut);
    } finally {
      setBusy(false);
    }
  }

  async function handleStudentSubmit() {
    if (!liveQuiz || busy || liveQuiz.self_submitted || liveQuiz.question_status !== 'active') return;
    if (selectedOpt === null || selectedOpt < 0 || selectedOpt > 3) {
      setErrorMsg(t('Please select an answer option first.', 'முதலில் ஒரு பதிலைத் தேர்ந்தெடுக்கவும்.'));
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`${apiUrl}/student/live/${classId}/quiz/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          question_index: liveQuiz.current_question_index,
          selected_index: selectedOpt,
        }),
      });
      if (res.status === 401) {
        onSessionExpired?.();
        return;
      }
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setErrorMsg(err?.detail || err?.error?.message || 'Could not submit answer.');
        return;
      }
      onQuizUpdated((await res.json()) as LiveQuizStateOut);
    } finally {
      setBusy(false);
    }
  }

  async function acknowledgeTrophyCelebration(tr: TrophyMilestoneItem) {
    setCelebratedIds((prev) => ({ ...prev, [tr.code]: true }));
    setCelebrateTrophy(null);
    try {
      await fetch(`${apiUrl}/student/academy/mastery/trophies/${tr.code}/celebrate`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
    } catch {
      // ignore
    }
  }

  const chosenQuiz = availableQuizzes.find((q) => q.id === selectedQuizId) || null;
  const optLabels = ['A', 'B', 'C', 'D'];
  const studentNameForShare = (selfDisplayName || 'Champion').trim();
  const studentFirstNameForShare = studentNameForShare.split(/\s+/)[0] || 'Champion';

  const resolvedCourse = liveQuiz?.course_name || courseName || '';
  const resolvedBatch = liveQuiz?.batch_name || batchName || '';
  const resolvedTopic = liveQuiz?.topic || liveQuiz?.title || '';

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollInner} showsVerticalScrollIndicator={false}>
      {errorMsg ? (
        <View style={styles.errBox}>
          <Text style={styles.errTxt}>⚠️ {errorMsg}</Text>
        </View>
      ) : null}

      {/* TEACHER LAUNCHER WHEN NO ACTIVE QUIZ */}
      {role === 'teacher' && (!liveQuiz || liveQuiz.status === 'completed') ? (
        <View style={styles.launcherCard}>
          <View style={styles.rowBetween}>
            <Text style={styles.cardHeading}>🎯 {t('Launch Live Quiz', 'நேரலை வினாடி-வினா தொடங்கு')}</Text>
            <Pressable onPress={() => void loadTeacherQuizzes()} style={styles.miniRefreshBtn}>
              <Text style={styles.miniRefreshTxt}>↻</Text>
            </Pressable>
          </View>
          {!sessionLive ? (
            <Text style={styles.noteTxt}>
              {t('Start the Live Class first, then launch any Ready quiz.', 'முதலில் நேரலை வகுப்பைத் தொடங்கி பின்னர் தயார் வினாடி-வினாவைத் தொடங்கவும்.')}
            </Text>
          ) : loadingList ? (
            <View style={{ paddingVertical: 10, alignItems: 'center', gap: 6 }}>
              <ActivityIndicator color="#15803D" />
              <Text style={styles.noteTxt}>{t('Checking saved Ready quizzes...', 'தயார் வினாடி-வினாக்கள் சரிபார்க்கப்படுகிறது...')}</Text>
            </View>
          ) : loadListError ? (
            <View style={styles.errBox}>
              <Text style={styles.errTxt}>⚠️ {loadListError}</Text>
              <Pressable onPress={() => void loadTeacherQuizzes()} style={[styles.secondaryBtn, { marginTop: 8, alignSelf: 'flex-start' }]}>
                <Text style={styles.secondaryBtnTxt}>↻ {t('Retry Loading Quizzes', 'மீண்டும் முயற்சி')}</Text>
              </Pressable>
            </View>
          ) : availableQuizzes.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTxt}>
                {t(
                  'No Ready quizzes found for this class yet. Open Teacher Portal → My Classes → Create Quiz and click Save & Ready.',
                  'இந்த வகுப்புக்குத் தயாரான வினாடி-வினா இல்லை. My Classes → Create Quiz மூலம் Save & Ready செய்யவும்.'
                )}
              </Text>
            </View>
          ) : (
            <>
              {availableQuizzes.map((qz) => {
                const active = qz.id === selectedQuizId;
                return (
                  <Pressable
                    key={qz.id}
                    onPress={() => setSelectedQuizId(qz.id)}
                    style={[styles.quizSelectItem, active && styles.quizSelectItemActive]}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={styles.quizItemTitle} numberOfLines={1}>
                        {qz.title}
                      </Text>
                      <Text style={styles.quizItemMeta}>
                        {qz.questions_count} Qs • {qz.time_limit_sec}s/Q • {qz.topic || qz.subject}
                      </Text>
                    </View>
                    <Text style={{ fontSize: 16 }}>{active ? '✅' : '○'}</Text>
                  </Pressable>
                );
              })}

              {chosenQuiz ? (
                <View style={styles.timerPickerRow}>
                  <Text style={styles.metaLbl}>{t('Time / Question:', 'நேரம் / கேள்வி:')}</Text>
                  {[20, 30, 45, 60].map((sec) => {
                    const sel = (timerOverride ?? chosenQuiz.time_limit_sec) === sec;
                    return (
                      <Pressable
                        key={sec}
                        onPress={() => setTimerOverride(sec)}
                        style={[styles.timerPill, sel && styles.timerPillActive]}
                      >
                        <Text style={[styles.timerPillTxt, sel && styles.timerPillTxtActive]}>{sec}s</Text>
                      </Pressable>
                    );
                  })}
                </View>
              ) : null}

              <View style={styles.actionRow}>
                {chosenQuiz ? (
                  <Pressable onPress={() => setPreviewOpen((v) => !v)} style={styles.secondaryBtn}>
                    <Text style={styles.secondaryBtnTxt}>
                      👁 {previewOpen ? t('Hide Preview', 'மறை') : t('Preview', 'முன்னோட்டம்')}
                    </Text>
                  </Pressable>
                ) : null}
                <Pressable
                  disabled={busy || !selectedQuizId}
                  onPress={() => setConfirmLaunchOpen(true)}
                  style={[styles.launchBtn, (busy || !selectedQuizId) && { opacity: 0.55 }]}
                >
                  <Text style={styles.launchBtnTxt}>
                    🚀 {t('Launch Quiz', 'வினாடி-வினா தொடங்கு')}
                  </Text>
                </Pressable>
              </View>

              {previewOpen && chosenQuiz ? (
                <View style={styles.previewBox}>
                  {chosenQuiz.questions_json.map((q, idx) => (
                    <Text key={idx} style={styles.previewLine}>
                      Q{idx + 1}. {q.question_en} ({q.points} pts)
                    </Text>
                  ))}
                </View>
              ) : null}
            </>
          )}
        </View>
      ) : null}

      {/* TEACHER PRE-LAUNCH CONFIRMATION MODAL */}
      <Modal
        visible={confirmLaunchOpen && Boolean(chosenQuiz)}
        transparent
        animationType="fade"
        onRequestClose={() => setConfirmLaunchOpen(false)}
      >
        <View style={styles.cosmicModalBackdrop}>
          <View style={styles.cosmicConfirmCard}>
            <Text style={styles.cosmicConfirmTitle}>
              🎯 {t('Launch Quiz', 'வினாடி-வினாவைத் தொடங்கு')}
            </Text>
            {chosenQuiz ? (
              <View style={styles.confirmSpecsBox}>
                <Text style={styles.confirmSpecLine}>📋 {t('Quiz:', 'தலைப்பு:')} {chosenQuiz.title}</Text>
                {chosenQuiz.topic ? (
                  <Text style={styles.confirmSpecLine}>📝 {t('Topic:', 'பாடம்:')} {chosenQuiz.topic}</Text>
                ) : null}
                <Text style={styles.confirmSpecLine}>❓ {t('Questions:', 'கேள்விகள்:')} {chosenQuiz.questions_count}</Text>
                <Text style={styles.confirmSpecLine}>
                  ⏱ {t('Time per Question:', 'கேள்விக்கான நேரம்:')} {timerOverride ?? chosenQuiz.time_limit_sec} sec
                </Text>
              </View>
            ) : null}
            <View style={{ flexDirection: 'row', gap: 10, width: '100%' }}>
              <Pressable
                onPress={() => setConfirmLaunchOpen(false)}
                style={[styles.confirmCancelBtn, { flex: 1 }]}
              >
                <Text style={styles.confirmCancelTxt}>{t('Cancel', 'ரத்து')}</Text>
              </Pressable>
              <Pressable
                disabled={busy}
                onPress={() => void handleLaunchQuiz()}
                style={[styles.confirmLaunchGoldBtn, { flex: 1.3 }]}
              >
                <Text style={styles.confirmLaunchGoldTxt}>
                  {busy ? '...' : `▶ ${t('Launch Quiz', 'தொடங்கு')}`}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* WAITING FOR QUIZ (STUDENT) */}
      {role === 'student' && !liveQuiz ? (
        <View style={styles.cosmicWaitingIdleCard}>
          <Image source={QUIZ_MASCOT_ART.megaphone} style={styles.idleMascotThumb} resizeMode="contain" />
          <Text style={styles.cosmicCardHeading}>🎯 {t('Live Quiz Arena', 'நேரலை வினாடி-வினா')}</Text>
          <Text style={styles.cosmicMutedTxt}>
            {t(
              'Stay tuned! When your teacher launches a Live Quiz, your Challenge invitation will pop up right here.',
              'காத்திருங்கள்! ஆசிரியர் நேரலை வினாடி-வினாவைத் தொடங்கும்போது அழைப்பு இங்கே தோன்றும்.'
            )}
          </Text>
        </View>
      ) : null}

      {/* ACTIVE QUIZ: STEP 5 — STUDENT INVITATION CARD ("Dino Quiz Challenge") */}
      {role === 'student' &&
      liveQuiz &&
      liveQuiz.status === 'active' &&
      !liveQuiz.self_joined &&
      !liveQuiz.self_submitted &&
      countdownNum === 0 ? (
        <View style={styles.cosmicChallengeCard}>
          <View style={styles.challengeRibbon}>
            <Text style={styles.challengeRibbonTxt}>🦖 {t('Dino Quiz Challenge', 'டைனோ வினாடி-வினா சவால்')}</Text>
          </View>
          <Image source={QUIZ_MASCOT_ART.megaphone} style={styles.challengeMascot} resizeMode="contain" />

          <View style={styles.challengeMetaBox}>
            {resolvedCourse ? (
              <Text style={styles.challengeMetaLine}>
                📘 {t('Course:', 'பாடநெறி:')} <Text style={styles.challengeMetaBold}>{resolvedCourse}</Text>
              </Text>
            ) : null}
            {resolvedBatch ? (
              <Text style={styles.challengeMetaLine}>
                👥 {t('Batch:', 'குழு:')} <Text style={styles.challengeMetaBold}>{resolvedBatch}</Text>
              </Text>
            ) : null}
            <Text style={styles.challengeMetaLine}>
              🎯 {t('Topic:', 'தலைப்பு:')} <Text style={styles.challengeMetaBold}>{resolvedTopic}</Text>
            </Text>
            <Text style={styles.challengeMetaLine}>
              ❓ {t('Questions:', 'கேள்விகள்:')} <Text style={styles.challengeMetaBold}>{liveQuiz.total_questions}</Text>
            </Text>
            <Text style={styles.challengeMetaLine}>
              ⏱ {t('Time:', 'நேரம்:')} <Text style={styles.challengeMetaBold}>{liveQuiz.time_limit_sec} sec / Question</Text>
            </Text>
          </View>

          <Pressable
            accessibilityRole="button"
            disabled={busy}
            onPress={() => void handleStudentJoinQuiz()}
            style={styles.joinQuizGoldBtn}
          >
            <Text style={styles.joinQuizGoldTxt}>
              {busy ? '...' : `▶ ${t('Join Quiz', 'வினாடி-வினாவில் சேர்')}`}
            </Text>
          </Pressable>
        </View>
      ) : null}

      {/* ACTIVE QUIZ: STEP 6 — SYNCHRONIZED 3-2-1 "Get Ready!" COUNTDOWN */}
      {role === 'student' && liveQuiz && liveQuiz.status === 'active' && countdownNum > 0 ? (
        <View style={styles.cosmicCountdownCard}>
          <View style={styles.challengeRibbon}>
            <Text style={styles.challengeRibbonTxt}>{t('Get Ready!', 'தயாராகுங்கள்!')}</Text>
          </View>
          <View style={styles.bigCountCircle}>
            <Text style={styles.bigCountNum}>{countdownNum}</Text>
          </View>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {[3, 2, 1].map((n) => (
              <View key={n} style={[styles.stepNumBubble, countdownNum === n && styles.stepNumBubbleActive]}>
                <Text style={[styles.stepNumBubbleTxt, countdownNum === n && { color: '#3B0764' }]}>{n}</Text>
              </View>
            ))}
          </View>
          <Image source={QUIZ_MASCOT_ART.megaphone} style={{ width: 92, height: 92, borderRadius: 46 }} resizeMode="contain" />
        </View>
      ) : null}

      {/* ACTIVE QUIZ QUESTION STAGE (TEACHER ALWAYS OR STUDENT AFTER JOINING) */}
      {liveQuiz &&
      liveQuiz.status === 'active' &&
      (role === 'teacher' || (countdownNum === 0 && (liveQuiz.self_joined || liveQuiz.self_submitted))) ? (
        <View style={styles.cosmicActiveCard}>
          {/* Top Header */}
          <View style={styles.rowBetween}>
            <View style={{ flex: 1 }}>
              <Text style={styles.cosmicTopTitle} numberOfLines={1}>
                🎯 {liveQuiz.title}
              </Text>
              <Text style={styles.cosmicProgressTxt}>
                {t(
                  `Question ${liveQuiz.current_question_index + 1} of ${liveQuiz.total_questions}`,
                  `கேள்வி ${liveQuiz.current_question_index + 1} / ${liveQuiz.total_questions}`
                )}{' '}
                • {liveQuiz.points} pts
              </Text>
            </View>
            {liveQuiz.question_status === 'active' ? (
              <View style={[styles.cosmicTimerPill, localSecLeft <= 5 && styles.cosmicTimerUrgent]}>
                <Text style={[styles.cosmicTimerTxt, localSecLeft <= 5 && { color: '#FFFFFF' }]}>
                  ⏱ {formatDurationClock(localSecLeft)}
                </Text>
              </View>
            ) : (
              <View style={styles.cosmicStatusChip}>
                <Text style={styles.cosmicStatusTxt}>{liveQuiz.question_status.toUpperCase()}</Text>
              </View>
            )}
          </View>

          {/* Compact Progress Dots */}
          <View style={styles.progressDotsRow}>
            {Array.from({ length: liveQuiz.total_questions }).map((_, i) => (
              <View
                key={i}
                style={[
                  styles.progressDot,
                  i < liveQuiz.current_question_index && styles.progressDotDone,
                  i === liveQuiz.current_question_index && styles.progressDotCurrent,
                ]}
              />
            ))}
          </View>

          {/* Teacher Live Participation Counters */}
          {role === 'teacher' ? (
            <View style={styles.teacherLiveStatsPill}>
              <Text style={styles.teacherLiveStatTxt}>
                👥 {t('Joined:', 'இணைந்தவர்:')} {liveQuiz.joined_count ?? participantCount}
              </Text>
              <Text style={styles.teacherLiveStatTxt}>
                📥 {t('Submitted:', 'சமர்ப்பித்தவர்:')} {liveQuiz.response_count} / {Math.max(1, liveQuiz.joined_count || participantCount)}
              </Text>
            </View>
          ) : null}

          {/* Student: Answer Submitted Waiting State (Step 8) vs Active Question (Step 7) */}
          {role === 'student' && liveQuiz.self_submitted && liveQuiz.question_status !== 'revealed' ? (
            <View style={styles.waitingSubmittedBox}>
              <Image source={QUIZ_MASCOT_ART.waiting} style={styles.waitingDinoImg} resizeMode="contain" />
              <Text style={styles.submittedBigTitle}>✅ {t('Answer Submitted!', 'பதில் சமர்ப்பிக்கப்பட்டது!')}</Text>
              <Text style={styles.submittedWaitSub}>
                {t('Waiting for the next question...', 'அடுத்த கேள்விக்காக காத்திருக்கிறது...')}
              </Text>
              <View style={styles.dotsAnimRow}>
                <View style={[styles.pulseDot, { opacity: 1 }]} />
                <View style={[styles.pulseDot, { opacity: 0.7 }]} />
                <View style={[styles.pulseDot, { opacity: 0.4 }]} />
              </View>
            </View>
          ) : (
            <>
              {/* Question Text Card */}
              <View style={styles.cosmicQuestionBox}>
                <Text style={styles.cosmicQuestionText}>{liveQuiz.question_text}</Text>
              </View>

              {/* 4 Colorful Rounded Option Cards (A/B/C/D) */}
              <View style={styles.optsGrid}>
                {liveQuiz.options.map((opt, idx) => {
                  const pal = OPTION_PALETTES[idx % 4];
                  const isRevealed = liveQuiz.correct_index !== null && liveQuiz.correct_index !== undefined;
                  const isCorrectOpt = isRevealed && liveQuiz.correct_index === idx;
                  const isStudentPick = (liveQuiz.self_submitted ? liveQuiz.self_selected_index : selectedOpt) === idx;
                  const isWrongPick = isRevealed && isStudentPick && !isCorrectOpt;

                  return (
                    <Pressable
                      key={idx}
                      disabled={
                        role === 'teacher' ||
                        busy ||
                        liveQuiz.self_submitted ||
                        liveQuiz.question_status !== 'active' ||
                        localSecLeft <= 0
                      }
                      onPress={() => setSelectedOpt(idx)}
                      style={[
                        styles.colorfulOptBtn,
                        { backgroundColor: pal.cardBg, borderColor: pal.border },
                        isStudentPick && !isRevealed && styles.colorfulOptSelected,
                        isCorrectOpt && styles.optBtnCorrect,
                        isWrongPick && styles.optBtnWrong,
                      ]}
                    >
                      <View style={[styles.colorfulOptBadge, { backgroundColor: pal.badgeBg }]}>
                        <Text style={styles.colorfulOptBadgeTxt}>{optLabels[idx] || idx + 1}</Text>
                      </View>
                      <Text style={styles.colorfulOptTxt}>{opt}</Text>
                      {isCorrectOpt ? <Text style={{ fontSize: 16 }}>✅</Text> : null}
                      {isWrongPick ? <Text style={{ fontSize: 16 }}>❌</Text> : null}
                    </Pressable>
                  );
                })}
              </View>

              {role === 'student' ? (
                <View style={styles.feedbackBar}>
                  {liveQuiz.question_status === 'revealed' ? (
                    <View
                      style={[
                        styles.revealBanner,
                        liveQuiz.self_is_correct ? styles.revealGood : styles.revealNeutral,
                      ]}
                    >
                      <Text style={styles.revealHeadline}>
                        {liveQuiz.self_submitted
                          ? liveQuiz.self_is_correct
                            ? `🎉 ${t('Correct!', 'சரி!')} +${liveQuiz.self_points_earned} pts`
                            : `💡 ${t('Nice try!', 'நல்ல முயற்சி!')} (0 pts)`
                          : t('Answer Revealed', 'விடை காட்டப்பட்டது')}
                      </Text>
                      {liveQuiz.explanation ? <Text style={styles.explTxt}>{liveQuiz.explanation}</Text> : null}
                      <Text style={styles.myTotalTxt}>
                        {t('Your Quiz Score:', 'உங்கள் மதிப்பெண்:')} {liveQuiz.self_total_score} pts
                      </Text>
                    </View>
                  ) : liveQuiz.question_status === 'ended' || localSecLeft <= 0 ? (
                    <View style={styles.timeUpBox}>
                      <Text style={styles.timeUpTxt}>
                        ⏱ {t('Time is up! Waiting for the teacher to advance...', 'நேரம் முடிந்தது! ஆசிரியர் தொடர காத்திருக்கிறது...')}
                      </Text>
                    </View>
                  ) : (
                    <Pressable
                      accessibilityRole="button"
                      disabled={busy || selectedOpt === null}
                      onPress={() => void handleStudentSubmit()}
                      style={[
                        styles.submitAnswerGoldBtn,
                        (busy || selectedOpt === null) && { opacity: 0.55 },
                      ]}
                    >
                      <Text style={styles.submitAnswerGoldTxt}>
                        {busy
                          ? t('Submitting...', 'சமர்ப்பிக்கிறது...')
                          : selectedOpt === null
                            ? t('Select an Option to Submit', 'சமர்ப்பிக்க ஒரு பதிலைத் தேர்ந்தெடுக்கவும்')
                            : `✔ ${t('Submit Answer', 'பதிலைச் சமர்ப்பி')}`}
                      </Text>
                    </Pressable>
                  )}
                </View>
              ) : (
                /* TEACHER LIVE QUIZ CONTROLS */
                <View style={styles.teacherCtrlWrap}>
                  <View style={styles.ctrlRow}>
                    <Pressable
                      disabled={busy}
                      onPress={() => void handleTeacherAction('start_question', liveQuiz.time_limit_sec || 30)}
                      style={styles.ctrlBlueBtn}
                    >
                      <Text style={styles.ctrlBtnTxt}>▶ {t('Start Q', 'தொடங்கு')}</Text>
                    </Pressable>
                    <Pressable
                      disabled={busy || liveQuiz.question_status !== 'active'}
                      onPress={() => void handleTeacherAction('end_question')}
                      style={[styles.ctrlAmberBtn, liveQuiz.question_status !== 'active' && { opacity: 0.45 }]}
                    >
                      <Text style={styles.ctrlBtnTxt}>🛑 {t('End Q', 'நிறுத்து')}</Text>
                    </Pressable>
                    <Pressable
                      disabled={busy || liveQuiz.question_status === 'revealed'}
                      onPress={() => void handleTeacherAction('reveal_answer')}
                      style={[styles.ctrlGreenBtn, liveQuiz.question_status === 'revealed' && { opacity: 0.45 }]}
                    >
                      <Text style={styles.ctrlBtnTxt}>👁 {t('Reveal', 'விடை காட்டு')}</Text>
                    </Pressable>
                  </View>
                  <View style={styles.ctrlRow}>
                    <Pressable
                      disabled={busy}
                      onPress={() => void handleTeacherAction('next_question')}
                      style={styles.ctrlPrimaryBtn}
                    >
                      <Text style={styles.ctrlBtnTxt}>
                        {liveQuiz.current_question_index + 1 >= liveQuiz.total_questions
                          ? `🏁 ${t('Finish Quiz', 'முடி')}`
                          : `⏭ ${t('Next Question', 'அடுத்த கேள்வி')}`}
                      </Text>
                    </Pressable>
                    <Pressable
                      disabled={busy}
                      onPress={() => void handleTeacherAction('end_quiz')}
                      style={styles.ctrlRedBtn}
                    >
                      <Text style={styles.ctrlBtnTxt}>✖ {t('End Quiz', 'வினாடி-வினா முடி')}</Text>
                    </Pressable>
                  </View>
                </View>
              )}
            </>
          )}
        </View>
      ) : null}

      {/* STEP 9: COMPLETED QUIZ RESULT SCREEN (STUDENT COSMIC PURPLE RESULT + STARS + ACTIONS) */}
      {liveQuiz && liveQuiz.status === 'completed' ? (
        <View style={styles.cosmicResultCard}>
          {role === 'student' && !resultDismissed ? (
            <>
              <View style={styles.challengeRibbon}>
                <Text style={styles.challengeRibbonTxt}>🎉 {t('Quiz Completed!', 'வினாடி-வினா முடிந்தது!')}</Text>
              </View>
              <Image source={QUIZ_MASCOT_ART.trophyCelebrate} style={styles.resultDinoHero} resizeMode="contain" />

              {activeMasteryResult ? (
                <>
                  <View style={styles.resultMetricRow}>
                    <View style={styles.resultWhiteMetric}>
                      <Text style={styles.resultWhiteLbl}>🎯 {t('Correct Answers', 'சரியான பதில்கள்')}</Text>
                      <Text style={styles.resultWhiteVal}>
                        {activeMasteryResult.correct_answers} / {activeMasteryResult.total_questions}
                      </Text>
                    </View>
                    <View style={styles.resultWhiteMetric}>
                      <Text style={styles.resultWhiteLbl}>📊 {t('Accuracy', 'துல்லியம்')}</Text>
                      <Text style={styles.resultWhiteVal}>{activeMasteryResult.accuracy_percent}%</Text>
                    </View>
                  </View>

                  <View style={styles.starsEarnedStrip}>
                    <Text style={styles.starsStripHdr}>
                      {t('Mastery Stars Earned', 'பெற்ற தேர்ச்சி நட்சத்திரங்கள்')}
                    </Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                      <QuizMasteryStarsRow stars={activeMasteryResult.stars_earned} size={24} />
                      <Text style={styles.starsEarnedDelta}>
                        +{activeMasteryResult.stars_earned} {t('Stars', 'நட்சத்திரம்')}
                      </Text>
                    </View>
                    <Text style={styles.encouragingMsgTxt}>
                      {lang === 'ta'
                        ? activeMasteryResult.encouraging_message_ta
                        : activeMasteryResult.encouraging_message_en}
                    </Text>
                  </View>

                  <View style={styles.totalMasteryStrip}>
                    <Text style={styles.totalMasteryTxt}>⭐ {t('Total Mastery Stars', 'மொத்த நட்சத்திரங்கள்')}</Text>
                    <Text style={styles.totalMasteryNum}>{activeMasteryResult.total_mastery_stars}</Text>
                  </View>

                  {/* My Trophy Progress Bar */}
                  <View style={styles.trophyProgressCard}>
                    <Image
                      source={getTrophyArtAsset(activeMasteryResult.next_trophy.tier)}
                      style={styles.smallTrophyIcon}
                      resizeMode="contain"
                    />
                    <View style={{ flex: 1, gap: 4 }}>
                      <View style={styles.rowBetween}>
                        <Text style={styles.trophyProgTitle}>{t('My Trophy Progress', 'என் கோப்பை முன்னேற்றம்')}</Text>
                        <Text style={styles.trophyProgTarget}>
                          {activeMasteryResult.total_mastery_stars} / {activeMasteryResult.next_trophy.threshold_stars}
                        </Text>
                      </View>
                      <View style={styles.cosmicBarTrack}>
                        <View
                          style={[
                            styles.cosmicBarFill,
                            {
                              width: `${Math.max(activeMasteryResult.next_trophy.progress_percent > 0 ? 6 : 0, activeMasteryResult.next_trophy.progress_percent)}%`,
                            },
                          ]}
                        />
                      </View>
                      <Text style={styles.nextTargetHint}>
                        {activeMasteryResult.next_trophy.all_unlocked
                          ? t('Legendary Mastery Achieved!', 'அனைத்து கோப்பைகளும் திறக்கப்பட்டன!')
                          : `${t('Next Target:', 'அடுத்த இலக்கு:')} ${lang === 'ta' ? activeMasteryResult.next_trophy.title_ta : activeMasteryResult.next_trophy.title_en}`}
                      </Text>
                    </View>
                  </View>

                  <View style={{ width: '100%', gap: 8 }}>
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => setReviewOpen(true)}
                      style={styles.resGreenBtn}
                    >
                      <Text style={styles.resBtnWhiteTxt}>📖 {t('Review My Answers', 'என் விடைகளைச் சரிபார்')}</Text>
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => setTrophyRoomOpen(true)}
                      style={styles.resPurpleBtn}
                    >
                      <Text style={styles.resBtnWhiteTxt}>🏆 {t('View Trophy Room', 'கோப்பை அறையைக் காண்க')}</Text>
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => setShareAch(buildDailyQuizShareAchievement(activeMasteryResult, lang))}
                      style={styles.resGoldBtn}
                    >
                      <Text style={styles.resGoldBtnTxt}>📤 {t('Share Achievement', 'சாதனையைப் பகிர்')}</Text>
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => setResultDismissed(true)}
                      style={styles.resWhiteOutlineBtn}
                    >
                      <Text style={styles.resWhiteOutlineTxt}>{t('Continue', 'தொடர்க')}</Text>
                    </Pressable>
                  </View>
                </>
              ) : (
                <View style={styles.completedQuizBanner}>
                  <Text style={styles.completedQuizTitle}>🏆 {t('Quiz Finished!', 'வினாடி-வினா முடிந்தது!')}</Text>
                  <Text style={styles.completedQuizSub}>
                    {t('Your Quiz Score:', 'உங்கள் மதிப்பெண்:')} {liveQuiz.self_total_score} pts •{' '}
                    {liveQuiz.self_correct_count}/{liveQuiz.total_questions} {t('correct', 'சரி')}
                  </Text>
                </View>
              )}
            </>
          ) : (
            <View style={styles.completedQuizBanner}>
              <Text style={styles.completedQuizTitle}>🏆 {t('Quiz Finished!', 'வினாடி-வினா நிறைவடைந்தது!')}</Text>
              {role === 'student' ? (
                <Pressable onPress={() => setResultDismissed(false)} style={styles.resGoldBtn}>
                  <Text style={styles.resGoldBtnTxt}>🌟 {t('View My Quiz Result', 'என் வினாடி முடிவைக் காண்க')}</Text>
                </Pressable>
              ) : null}
            </View>
          )}

          {/* LIVE LEADERBOARD (Visible to Teacher always, and to Students on completion) */}
          {(role === 'teacher' || liveQuiz.status === 'completed') ? (
            <LeaderboardBlock entries={liveQuiz.leaderboard} selfStudentId={selfStudentId} />
          ) : null}
        </View>
      ) : null}

      {/* TEACHER ALSO SEES LIVE LEADERBOARD DURING QUIZ */}
      {role === 'teacher' && liveQuiz && liveQuiz.status === 'active' ? (
        <LeaderboardBlock entries={liveQuiz.leaderboard} selfStudentId={selfStudentId} />
      ) : null}

      {/* MODALS: ANSWER REVIEW, MILESTONE UNLOCKED CELEBRATION, INLINE TROPHY ROOM, 9:16 SHARE CARD */}
      <DinoQuizAnswerReviewModal
        visible={reviewOpen}
        result={activeMasteryResult}
        onClose={() => setReviewOpen(false)}
      />

      <DinoTrophyMilestoneCelebrationModal
        visible={Boolean(celebrateTrophy)}
        trophy={celebrateTrophy}
        totalMasteryStars={activeMasteryResult?.total_mastery_stars ?? 0}
        onShareMilestone={(tr) => {
          void acknowledgeTrophyCelebration(tr);
          setShareAch(
            buildTrophyMilestoneShareAchievement(
              tr,
              activeMasteryResult?.total_mastery_stars ?? tr.threshold_stars,
              { courseName: resolvedCourse, batchName: resolvedBatch }
            )
          );
        }}
        onViewTrophyRoom={() => {
          if (celebrateTrophy) void acknowledgeTrophyCelebration(celebrateTrophy);
          setTrophyRoomOpen(true);
        }}
        onContinue={() => {
          if (celebrateTrophy) void acknowledgeTrophyCelebration(celebrateTrophy);
        }}
      />

      <Modal
        visible={trophyRoomOpen}
        animationType="slide"
        onRequestClose={() => setTrophyRoomOpen(false)}
      >
        <DinoTrophyRoomPanel
          apiUrl={apiUrl}
          onBack={() => setTrophyRoomOpen(false)}
        />
      </Modal>

      <DinoAchievementShareModal
        visible={Boolean(shareAch)}
        achievement={shareAch}
        studentFullName={studentNameForShare}
        studentFirstName={studentFirstNameForShare}
        onClose={() => setShareAch(null)}
      />
    </ScrollView>
  );
}

export function DinoLiveCompletionScreen({
  apiUrl,
  token,
  classId,
  classTitle,
  subject,
  teacherName,
  endReason,
  returnToCourses = false,
  onReturnAcademy,
  onViewResults,
}: {
  apiUrl: string;
  token: string;
  classId: number;
  classTitle: string;
  subject: string;
  teacherName: string;
  endReason?: string;
  returnToCourses?: boolean;
  onReturnAcademy: () => void;
  onViewResults?: () => void;
}) {
  const { mode: lang, t } = useLanguage();
  const achEngine = useAchievementEngine();
  const [loading, setLoading] = useState(true);
  const [result, setResult] = useState<StudentCompletionResultOut | null>(null);
  const [autoSec, setAutoSec] = useState(4);

  useEffect(() => {
    const tmr = setInterval(() => {
      setAutoSec((prev) => {
        if (prev <= 1) {
          clearInterval(tmr);
          onReturnAcademy();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(tmr);
  }, [onReturnAcademy]);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const res = await fetch(`${apiUrl}/student/live/${classId}/completion-result`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (mounted && res.ok) {
          setResult((await res.json()) as StudentCompletionResultOut);
        }
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [apiUrl, classId, token]);

  const attColor =
    result?.attendance_status === 'present'
      ? '#15803D'
      : result?.attendance_status === 'late'
        ? '#B45309'
        : result?.attendance_status === 'partial'
          ? '#0369A1'
          : '#DC2626';

  return (
    <ScrollView contentContainerStyle={styles.compContainer}>
      <View style={styles.compCard}>
        <Image source={dinoTeacherLaptop} style={styles.compMascot} resizeMode="contain" />
        <Text style={styles.compTitle}>🎉 {t('Class Has Ended', 'வகுப்பு முடிந்தது!')}</Text>
        <Text style={styles.compSub}>
          {classTitle} • {subject} • 👩‍🏫 {teacherName}
        </Text>
        <Text style={styles.ruleHint}>
          ⏳{' '}
          {returnToCourses
            ? t(`Returning to My Courses in ${autoSec}s...`, `${autoSec} வினாடிகளில் என் பாடப்பிரிவுகளுக்குத் திரும்பும்...`)
            : t(`Returning to Live Classes in ${autoSec}s...`, `${autoSec} வினாடிகளில் நேரலை வகுப்புகளுக்குத் திரும்பும்...`)}
        </Text>
        {endReason ? <Text style={styles.compReason}>{endReason}</Text> : null}

        {loading ? (
          <ActivityIndicator color="#15803D" style={{ marginVertical: 14 }} />
        ) : result ? (
          <View style={styles.compGrid}>
            {/* ATTENDANCE CARD */}
            <View style={styles.attBox}>
              <View style={styles.rowBetween}>
                <Text style={styles.boxHeading}>📋 {t('Attendance Status', 'வருகை நிலை')}</Text>
                <View style={[styles.statusBadge, { backgroundColor: attColor }]}>
                  <Text style={styles.statusBadgeTxt}>{result.attendance_status.toUpperCase()}</Text>
                </View>
              </View>
              <Text style={styles.bigMetric}>{result.attendance_percent}%</Text>
              <Text style={styles.boxSub}>
                {t('Attended:', 'பங்கேற்ற நேரம்:')} {formatDurationClock(result.attendance_duration_seconds)} /{' '}
                {formatDurationClock(result.actual_class_duration_seconds)}
              </Text>
              <Text style={styles.ruleHint}>{result.attendance_rule}</Text>
            </View>

            {/* QUIZ SCORE CARD */}
            <View style={styles.quizResBox}>
              <Text style={styles.boxHeading}>🏆 {t('Live Quiz Summary', 'நேரலை வினாடி-வினா முடிவு')}</Text>
              {result.quiz_conducted ? (
                <>
                  <Text style={styles.quizNameTxt}>{result.quiz_title}</Text>
                  <Text style={styles.bigMetric}>{result.quiz_score} pts</Text>
                  <Text style={styles.boxSub}>
                    {result.quiz_correct_answers}/{result.quiz_total_questions} {t('correct', 'சரி')}
                    {result.quiz_rank ? ` • Rank #${result.quiz_rank}` : ''}
                  </Text>
                </>
              ) : (
                <Text style={styles.boxSub}>
                  {t('No live quiz was conducted in this session.', 'இந்த அமர்வில் வினாடி-வினா நடத்தப்படவில்லை.')}
                </Text>
              )}
            </View>

            {result.quiz_conducted && result.leaderboard.length > 0 ? (
              <LeaderboardBlock entries={result.leaderboard} />
            ) : null}
          </View>
        ) : null}

        <View style={styles.compBtns}>
          {onViewResults ? (
            <Pressable onPress={onViewResults} style={styles.secondaryBtn}>
              <Text style={styles.secondaryBtnTxt}>📊 {t('My Class Results', 'என் வகுப்பு முடிவுகள்')}</Text>
            </Pressable>
          ) : null}
          <Pressable onPress={onReturnAcademy} style={styles.launchBtn}>
            <Text style={styles.launchBtnTxt}>
              ← {returnToCourses ? t('Return to My Courses', 'என் பாடப்பிரிவுகளுக்குத் திரும்பு') : t('Return to Dino Academy', 'டைனோ அகாடமிக்குத் திரும்பு')}
            </Text>
          </Pressable>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  scrollInner: { padding: 10, gap: 10 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  errBox: { backgroundColor: '#FEE2E2', borderRadius: 12, padding: 8, borderWidth: 1, borderColor: '#FCA5A5' },
  errTxt: { color: '#991B1B', fontSize: 12, fontWeight: '800' },
  launcherCard: { backgroundColor: '#F8FAFC', borderRadius: 16, padding: 12, gap: 9, borderWidth: 1, borderColor: '#E2E8F0' },
  cardHeading: { fontSize: 15, fontWeight: '900', color: '#064E3B' },
  noteTxt: { fontSize: 12.5, fontWeight: '600', color: '#64748B' },
  miniRefreshBtn: { backgroundColor: '#E2E8F0', borderRadius: radii.pill, paddingHorizontal: 10, paddingVertical: 4 },
  miniRefreshTxt: { fontWeight: '900', color: '#0F172A', fontSize: 13 },
  quizSelectItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    padding: 10,
  },
  quizSelectItemActive: { borderColor: '#16A34A', backgroundColor: '#F0FDF4' },
  quizItemTitle: { fontSize: 13.5, fontWeight: '900', color: '#0F172A' },
  quizItemMeta: { fontSize: 11.5, fontWeight: '600', color: '#64748B' },
  timerPickerRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  metaLbl: { fontSize: 12, fontWeight: '800', color: '#334155' },
  timerPill: { backgroundColor: '#E2E8F0', borderRadius: radii.pill, paddingHorizontal: 10, paddingVertical: 4 },
  timerPillActive: { backgroundColor: '#15803D' },
  timerPillTxt: { fontSize: 11.5, fontWeight: '800', color: '#334155' },
  timerPillTxtActive: { color: '#FFFFFF' },
  actionRow: { flexDirection: 'row', gap: 8, justifyContent: 'flex-end', flexWrap: 'wrap' },
  secondaryBtn: { backgroundColor: '#E0F2FE', borderRadius: radii.pill, paddingHorizontal: 14, paddingVertical: 9 },
  secondaryBtnTxt: { color: '#0369A1', fontSize: 12.5, fontWeight: '900' },
  launchBtn: { backgroundColor: '#16A34A', borderRadius: radii.pill, paddingHorizontal: 16, paddingVertical: 9 },
  launchBtnTxt: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '900' },
  previewBox: { backgroundColor: '#FFFBEB', borderRadius: 10, padding: 8, borderWidth: 1, borderColor: '#FDE68A', gap: 4 },
  previewLine: { fontSize: 12, fontWeight: '700', color: '#78350F' },
  emptyCard: { alignItems: 'center', padding: 18, gap: 6, backgroundColor: '#F8FAFC', borderRadius: 14 },
  emptyTxt: { fontSize: 12.5, fontWeight: '600', color: '#64748B', textAlign: 'center' },
  activeQuizCard: { gap: 10 },
  quizTopTitle: { fontSize: 14.5, fontWeight: '900', color: '#064E3B' },
  quizProgressTxt: { fontSize: 12, fontWeight: '700', color: '#64748B' },
  countdownPill: {
    backgroundColor: '#FEF3C7',
    borderWidth: 1.5,
    borderColor: '#F59E0B',
    borderRadius: radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  countdownTxt: { fontSize: 13, fontWeight: '900', color: '#B45309' },
  statusChip: { backgroundColor: '#E2E8F0', borderRadius: radii.pill, paddingHorizontal: 9, paddingVertical: 4 },
  statusChipTxt: { fontSize: 11, fontWeight: '900', color: '#334155' },
  questionBox: { backgroundColor: '#F0FDF4', borderRadius: 14, borderWidth: 1.5, borderColor: '#86EFAC', padding: 11, gap: 6 },
  questionText: { fontSize: 14.5, fontWeight: '900', color: '#0F172A' },
  respCounterTxt: { fontSize: 12, fontWeight: '800', color: '#15803D' },
  optsGrid: { gap: 7 },
  optBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    padding: 9,
  },
  optBtnSelected: { backgroundColor: '#EFF6FF', borderColor: '#2563EB' },
  optBtnCorrect: { backgroundColor: '#DCFCE7', borderColor: '#16A34A', borderWidth: 2 },
  optBtnWrong: { backgroundColor: '#FEE2E2', borderColor: '#DC2626', borderWidth: 2 },
  optBadge: { width: 26, height: 26, borderRadius: 13, backgroundColor: '#E2E8F0', alignItems: 'center', justifyContent: 'center' },
  optBadgeTxt: { fontSize: 12, fontWeight: '900', color: '#0F172A' },
  optTxt: { flex: 1, fontSize: 13, fontWeight: '800', color: '#0F172A' },
  feedbackBar: { marginTop: 2 },
  revealBanner: { borderRadius: 12, padding: 10, gap: 4, borderWidth: 1.5 },
  revealGood: { backgroundColor: '#DCFCE7', borderColor: '#22C55E' },
  revealNeutral: { backgroundColor: '#FEF3C7', borderColor: '#F59E0B' },
  revealHeadline: { fontSize: 13.5, fontWeight: '900', color: '#0F172A' },
  explTxt: { fontSize: 12, fontWeight: '600', color: '#334155' },
  myTotalTxt: { fontSize: 12, fontWeight: '900', color: '#065F46' },
  lockedHint: { fontSize: 12.5, fontWeight: '800', color: '#15803D', textAlign: 'center', paddingVertical: 4 },
  tapHint: { fontSize: 12, fontWeight: '800', color: '#2563EB', textAlign: 'center', paddingVertical: 4 },
  teacherCtrlWrap: { gap: 6, marginTop: 2 },
  ctrlRow: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  ctrlBlueBtn: { flex: 1, backgroundColor: '#0284C7', borderRadius: 10, paddingVertical: 8, paddingHorizontal: 8, alignItems: 'center' },
  ctrlAmberBtn: { flex: 1, backgroundColor: '#D97706', borderRadius: 10, paddingVertical: 8, paddingHorizontal: 8, alignItems: 'center' },
  ctrlGreenBtn: { flex: 1, backgroundColor: '#16A34A', borderRadius: 10, paddingVertical: 8, paddingHorizontal: 8, alignItems: 'center' },
  ctrlPrimaryBtn: { flex: 1, backgroundColor: '#4F46E5', borderRadius: 10, paddingVertical: 9, paddingHorizontal: 10, alignItems: 'center' },
  ctrlRedBtn: { backgroundColor: '#DC2626', borderRadius: 10, paddingVertical: 9, paddingHorizontal: 12, alignItems: 'center' },
  ctrlBtnTxt: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '900' },
  completedQuizBanner: { backgroundColor: '#ECFDF5', borderRadius: 14, padding: 12, borderWidth: 1.5, borderColor: '#34D399', alignItems: 'center', gap: 4 },
  completedQuizTitle: { fontSize: 15, fontWeight: '900', color: '#065F46' },
  completedQuizSub: { fontSize: 12.5, fontWeight: '800', color: '#047857' },
  lbWrap: { gap: 6, marginTop: 4 },
  lbTitle: { fontSize: 14, fontWeight: '900', color: '#064E3B' },
  lbSub: { fontSize: 11, fontWeight: '600', color: '#64748B' },
  lbRow: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 12, padding: 8, borderWidth: 1 },
  lbRowGold: { backgroundColor: '#FEF9C3', borderColor: '#FACC15' },
  lbRowSilver: { backgroundColor: '#F1F5F9', borderColor: '#94A3B8' },
  lbRowBronze: { backgroundColor: '#FFEDD5', borderColor: '#FB923C' },
  lbRowPlain: { backgroundColor: '#FFFFFF', borderColor: '#E2E8F0' },
  lbRowSelf: { borderWidth: 2, borderColor: '#16A34A' },
  lbRank: { fontSize: 16, fontWeight: '900', minWidth: 26, textAlign: 'center' },
  lbName: { fontSize: 13, fontWeight: '900', color: '#0F172A' },
  lbMeta: { fontSize: 11, fontWeight: '600', color: '#64748B' },
  lbPtsPill: { backgroundColor: '#DCFCE7', borderRadius: radii.pill, paddingHorizontal: 9, paddingVertical: 3 },
  lbPtsTxt: { fontSize: 12, fontWeight: '900', color: '#15803D' },
  compContainer: { padding: 12, alignItems: 'center' },
  compCard: {
    width: '100%',
    maxWidth: 760,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    borderWidth: 2,
    borderColor: '#86EFAC',
    padding: 22,
    alignItems: 'center',
    gap: 10,
  },
  compMascot: { width: 110, height: 110 },
  compTitle: { fontSize: 22, fontWeight: '900', color: '#064E3B', textAlign: 'center' },
  compSub: { fontSize: 14, fontWeight: '800', color: '#334155', textAlign: 'center' },
  compReason: { fontSize: 12.5, fontWeight: '600', color: '#64748B', textAlign: 'center' },
  compGrid: { width: '100%', gap: 12, marginTop: 4 },
  attBox: { backgroundColor: '#F0FDF4', borderRadius: 16, borderWidth: 1.5, borderColor: '#86EFAC', padding: 14, gap: 4 },
  quizResBox: { backgroundColor: '#EEF2FF', borderRadius: 16, borderWidth: 1.5, borderColor: '#A5B4FC', padding: 14, gap: 4 },
  boxHeading: { fontSize: 14.5, fontWeight: '900', color: '#0F172A' },
  quizNameTxt: { fontSize: 13.5, fontWeight: '800', color: '#3730A3' },
  bigMetric: { fontSize: 24, fontWeight: '900', color: '#064E3B' },
  boxSub: { fontSize: 12.5, fontWeight: '700', color: '#475569' },
  ruleHint: { fontSize: 11, fontWeight: '600', color: '#64748B', marginTop: 2 },
  statusBadge: { borderRadius: radii.pill, paddingHorizontal: 10, paddingVertical: 3 },
  statusBadgeTxt: { fontSize: 11, fontWeight: '900', color: '#FFFFFF' },
  compBtns: { flexDirection: 'row', gap: 10, flexWrap: 'wrap', justifyContent: 'center', marginTop: 8 },
  cosmicModalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 7, 36, 0.85)',
    justifyContent: 'center',
    padding: 16,
  },
  cosmicConfirmCard: {
    backgroundColor: '#2E1065',
    borderRadius: 24,
    borderWidth: 2,
    borderColor: '#A855F7',
    padding: 18,
    width: '100%',
    maxWidth: 420,
    alignSelf: 'center',
    alignItems: 'center',
    gap: 12,
  },
  cosmicConfirmTitle: { color: '#FFFFFF', fontSize: 18, fontWeight: '900' },
  confirmSpecsBox: {
    width: '100%',
    backgroundColor: '#F8FAFC',
    borderRadius: 16,
    padding: 12,
    gap: 6,
  },
  confirmSpecLine: { color: '#1E1B4B', fontSize: 13.5, fontWeight: '800' },
  confirmCancelBtn: {
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderRadius: 14,
    paddingVertical: 11,
    alignItems: 'center',
  },
  confirmCancelTxt: { color: '#FFFFFF', fontSize: 14, fontWeight: '900' },
  confirmLaunchGoldBtn: {
    backgroundColor: '#FACC15',
    borderRadius: 14,
    paddingVertical: 11,
    alignItems: 'center',
  },
  confirmLaunchGoldTxt: { color: '#3B0764', fontSize: 14, fontWeight: '900' },
  cosmicWaitingIdleCard: {
    backgroundColor: '#2E1065',
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: '#8B5CF6',
    padding: 20,
    alignItems: 'center',
    gap: 8,
  },
  idleMascotThumb: { width: 88, height: 88, borderRadius: 44 },
  cosmicCardHeading: { color: '#FACC15', fontSize: 16, fontWeight: '900' },
  cosmicMutedTxt: { color: '#DDD6FE', fontSize: 12.5, fontWeight: '700', textAlign: 'center', lineHeight: 18 },
  cosmicChallengeCard: {
    backgroundColor: '#2E1065',
    borderRadius: 24,
    borderWidth: 2,
    borderColor: '#C084FC',
    padding: 16,
    alignItems: 'center',
    gap: 10,
  },
  challengeRibbon: {
    backgroundColor: '#7C3AED',
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: '#FACC15',
    paddingHorizontal: 16,
    paddingVertical: 6,
  },
  challengeRibbonTxt: { color: '#FEF08A', fontSize: 14.5, fontWeight: '900' },
  challengeMascot: { width: 112, height: 112, borderRadius: 56 },
  challengeMetaBox: {
    width: '100%',
    backgroundColor: '#F8FAFC',
    borderRadius: 16,
    padding: 12,
    gap: 4,
  },
  challengeMetaLine: { color: '#4C1D95', fontSize: 13, fontWeight: '700' },
  challengeMetaBold: { color: '#1E1B4B', fontWeight: '900' },
  joinQuizGoldBtn: {
    width: '100%',
    backgroundColor: '#FACC15',
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: '#FEF08A',
    paddingVertical: 12,
    alignItems: 'center',
  },
  joinQuizGoldTxt: { color: '#3B0764', fontSize: 15, fontWeight: '900' },
  cosmicCountdownCard: {
    backgroundColor: '#2E1065',
    borderRadius: 24,
    borderWidth: 2,
    borderColor: '#FACC15',
    padding: 20,
    alignItems: 'center',
    gap: 12,
  },
  bigCountCircle: {
    width: 112,
    height: 112,
    borderRadius: 56,
    backgroundColor: '#5B21B6',
    borderWidth: 4,
    borderColor: '#FACC15',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bigCountNum: { color: '#FACC15', fontSize: 54, fontWeight: '900' },
  stepNumBubble: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNumBubbleActive: { backgroundColor: '#FACC15' },
  stepNumBubbleTxt: { color: '#FFFFFF', fontSize: 14, fontWeight: '900' },
  cosmicActiveCard: {
    backgroundColor: '#2E1065',
    borderRadius: 22,
    borderWidth: 2,
    borderColor: '#A855F7',
    padding: 12,
    gap: 10,
  },
  cosmicTopTitle: { color: '#FFFFFF', fontSize: 14.5, fontWeight: '900' },
  cosmicProgressTxt: { color: '#DDD6FE', fontSize: 12, fontWeight: '800' },
  cosmicTimerPill: {
    backgroundColor: '#FEF3C7',
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: '#F59E0B',
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  cosmicTimerUrgent: { backgroundColor: '#DC2626', borderColor: '#FCA5A5' },
  cosmicTimerTxt: { color: '#92400E', fontSize: 13, fontWeight: '900' },
  cosmicStatusChip: {
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  cosmicStatusTxt: { color: '#FFFFFF', fontSize: 11, fontWeight: '900' },
  progressDotsRow: { flexDirection: 'row', gap: 5, alignItems: 'center' },
  progressDot: { flex: 1, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.2)' },
  progressDotDone: { backgroundColor: '#22C55E' },
  progressDotCurrent: { backgroundColor: '#FACC15' },
  teacherLiveStatsPill: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  teacherLiveStatTxt: { color: '#FEF08A', fontSize: 12, fontWeight: '800' },
  waitingSubmittedBox: {
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    borderRadius: 18,
    padding: 18,
    alignItems: 'center',
    gap: 8,
  },
  waitingDinoImg: { width: 104, height: 104, borderRadius: 52 },
  submittedBigTitle: { color: '#4ADE80', fontSize: 17, fontWeight: '900', textAlign: 'center' },
  submittedWaitSub: { color: '#DDD6FE', fontSize: 13, fontWeight: '700', textAlign: 'center' },
  dotsAnimRow: { flexDirection: 'row', gap: 6, marginTop: 2 },
  pulseDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#FACC15' },
  cosmicQuestionBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 12,
  },
  cosmicQuestionText: { color: '#1E1B4B', fontSize: 15, fontWeight: '900', lineHeight: 21 },
  colorfulOptBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 14,
    borderWidth: 2,
    padding: 10,
  },
  colorfulOptSelected: {
    borderWidth: 3,
    borderColor: '#FACC15',
  },
  colorfulOptBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  colorfulOptBadgeTxt: { color: '#FFFFFF', fontSize: 13, fontWeight: '900' },
  colorfulOptTxt: { flex: 1, color: '#0F172A', fontSize: 13.5, fontWeight: '800' },
  timeUpBox: {
    backgroundColor: 'rgba(220, 38, 38, 0.22)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#FCA5A5',
    padding: 10,
    alignItems: 'center',
  },
  timeUpTxt: { color: '#FEE2E2', fontSize: 12.5, fontWeight: '800', textAlign: 'center' },
  submitAnswerGoldBtn: {
    backgroundColor: '#FACC15',
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#FEF08A',
    paddingVertical: 12,
    alignItems: 'center',
  },
  submitAnswerGoldTxt: { color: '#3B0764', fontSize: 14.5, fontWeight: '900' },
  cosmicResultCard: {
    backgroundColor: '#2E1065',
    borderRadius: 22,
    borderWidth: 2,
    borderColor: '#FACC15',
    padding: 14,
    alignItems: 'center',
    gap: 10,
  },
  resultDinoHero: { width: 104, height: 104, borderRadius: 52 },
  resultMetricRow: { flexDirection: 'row', gap: 8, width: '100%' },
  resultWhiteMetric: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 10,
    alignItems: 'center',
    gap: 2,
  },
  resultWhiteLbl: { color: '#64748B', fontSize: 11.5, fontWeight: '800' },
  resultWhiteVal: { color: '#1E1B4B', fontSize: 18, fontWeight: '900' },
  starsEarnedStrip: {
    width: '100%',
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: '#A855F7',
    padding: 10,
    alignItems: 'center',
    gap: 4,
  },
  starsStripHdr: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '800' },
  starsEarnedDelta: { color: '#FACC15', fontSize: 16, fontWeight: '900' },
  encouragingMsgTxt: { color: '#DDD6FE', fontSize: 12, fontWeight: '700', textAlign: 'center' },
  totalMasteryStrip: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#FACC15',
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  totalMasteryTxt: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '900' },
  totalMasteryNum: { color: '#FACC15', fontSize: 18, fontWeight: '900' },
  trophyProgressCard: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    borderRadius: 14,
    padding: 10,
  },
  smallTrophyIcon: { width: 44, height: 44, borderRadius: 10 },
  trophyProgTitle: { color: '#FFFFFF', fontSize: 12, fontWeight: '900' },
  trophyProgTarget: { color: '#FACC15', fontSize: 12, fontWeight: '900' },
  cosmicBarTrack: { height: 10, borderRadius: 5, backgroundColor: 'rgba(255,255,255,0.16)', overflow: 'hidden' },
  cosmicBarFill: { height: '100%', backgroundColor: '#FACC15', borderRadius: 5 },
  nextTargetHint: { color: '#DDD6FE', fontSize: 11.5, fontWeight: '700' },
  resGreenBtn: { backgroundColor: '#16A34A', borderRadius: 14, paddingVertical: 10, alignItems: 'center' },
  resPurpleBtn: { backgroundColor: '#7C3AED', borderRadius: 14, borderWidth: 1, borderColor: '#C084FC', paddingVertical: 10, alignItems: 'center' },
  resGoldBtn: { backgroundColor: '#FACC15', borderRadius: 14, paddingVertical: 10, paddingHorizontal: 14, alignItems: 'center' },
  resBtnWhiteTxt: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '900' },
  resGoldBtnTxt: { color: '#3B0764', fontSize: 13.5, fontWeight: '900' },
  resWhiteOutlineBtn: { backgroundColor: '#FFFFFF', borderRadius: 14, paddingVertical: 9, alignItems: 'center' },
  resWhiteOutlineTxt: { color: '#3B0764', fontSize: 13.5, fontWeight: '900' },
});
