/// <reference path="../../assets.d.ts" />
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import dinoTeacherLaptop from '../../assets/dino-teacher-laptop.webp';
import { useLanguage } from '../../theme/LanguageContext';
import { radii } from '../../theme/tokens';
import { useAchievementEngine } from '../achievements/DinoAchievementContext';
import {
  LiveLeaderboardEntryOut,
  LiveQuizStateOut,
  StudentCompletionResultOut,
  TeacherAssignmentOut,
  formatDurationClock,
} from './AcademyTypes';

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
  onQuizUpdated: (quiz: LiveQuizStateOut) => void;
  onSessionExpired?: () => void;
}

export function DinoLiveQuizPanel({
  apiUrl,
  token,
  role,
  classId,
  sessionLive,
  participantCount,
  liveQuiz,
  selfPeerId,
  onQuizUpdated,
  onSessionExpired,
}: DinoLiveQuizPanelProps) {
  const { mode: lang, t } = useLanguage();
  const achEngine = useAchievementEngine();
  const [availableQuizzes, setAvailableQuizzes] = useState<TeacherAssignmentOut[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [selectedQuizId, setSelectedQuizId] = useState<number | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [timerOverride, setTimerOverride] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [selectedOpt, setSelectedOpt] = useState<number | null>(null);
  const [localSecLeft, setLocalSecLeft] = useState<number>(0);

  const selfStudentId = selfPeerId.startsWith('student_') ? Number(selfPeerId.replace('student_', '')) : undefined;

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

  // Clear local selected option when question changes
  useEffect(() => {
    setSelectedOpt(liveQuiz?.self_selected_index ?? null);
    setErrorMsg(null);
  }, [liveQuiz?.live_quiz_id, liveQuiz?.current_question_index, liveQuiz?.self_selected_index]);

  useEffect(() => {
    if (role === 'student' && liveQuiz?.status === 'completed') {
      void achEngine?.syncAndCelebrateNewAchievements();
    }
  }, [role, liveQuiz?.status, liveQuiz?.live_quiz_id]);

  const loadTeacherQuizzes = useCallback(async () => {
    if (role !== 'teacher') return;
    setLoadingList(true);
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
        if (list.length > 0 && !selectedQuizId) setSelectedQuizId(list[0].id);
      }
    } finally {
      setLoadingList(false);
    }
  }, [apiUrl, classId, onSessionExpired, role, selectedQuizId, token]);

  useEffect(() => {
    if (role === 'teacher' && (!liveQuiz || liveQuiz.status === 'completed')) {
      void loadTeacherQuizzes();
    }
  }, [role, liveQuiz?.status, loadTeacherQuizzes]);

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

  async function handleStudentSubmit(choiceIdx: number) {
    if (!liveQuiz || busy || liveQuiz.self_submitted || liveQuiz.question_status !== 'active') return;
    setBusy(true);
    setErrorMsg(null);
    setSelectedOpt(choiceIdx);
    try {
      const res = await fetch(`${apiUrl}/student/live/${classId}/quiz/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          question_index: liveQuiz.current_question_index,
          selected_index: choiceIdx,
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

  const chosenQuiz = availableQuizzes.find((q) => q.id === selectedQuizId) || null;
  const optLabels = ['A', 'B', 'C', 'D'];

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollInner}>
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
              {t('Start the Live Class first, then launch any saved quiz.', 'முதலில் நேரலை வகுப்பைத் தொடங்கி பின்னர் வினாடி-வினாவைத் தொடங்கவும்.')}
            </Text>
          ) : loadingList ? (
            <ActivityIndicator color="#15803D" />
          ) : availableQuizzes.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTxt}>
                {t(
                  'No quizzes created for this class yet. Create a quiz in Teacher Portal → Create Quiz.',
                  'இந்த வகுப்புக்கு இன்னும் வினாடி-வினா இல்லை. Create Quiz பகுதியில் உருவாக்கவும்.'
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
                        {qz.questions_count} Qs • {qz.time_limit_sec}s/Q • {qz.subject}
                      </Text>
                    </View>
                    <Text style={{ fontSize: 16 }}>{active ? '✅' : '○'}</Text>
                  </Pressable>
                );
              })}

              {chosenQuiz ? (
                <View style={styles.timerPickerRow}>
                  <Text style={styles.metaLbl}>{t('Timer:', 'நேரம்:')}</Text>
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
                  onPress={() => void handleLaunchQuiz()}
                  style={[styles.launchBtn, (busy || !selectedQuizId) && { opacity: 0.55 }]}
                >
                  <Text style={styles.launchBtnTxt}>
                    {busy ? '...' : `🚀 ${t('Launch Quiz', 'தொடங்கு')}`}
                  </Text>
                </Pressable>
              </View>

              {previewOpen && chosenQuiz ? (
                <View style={styles.previewBox}>
                  {chosenQuiz.questions_json.map((q, idx) => (
                    <Text key={idx} style={styles.previewLine}>
                      Q{idx + 1}: {q.question_en} ({q.points} pts)
                    </Text>
                  ))}
                </View>
              ) : null}
            </>
          )}
        </View>
      ) : null}

      {/* WAITING FOR QUIZ (STUDENT) */}
      {role === 'student' && !liveQuiz ? (
        <View style={styles.emptyCard}>
          <Text style={{ fontSize: 32 }}>🎯</Text>
          <Text style={styles.cardHeading}>{t('Live Quiz Arena', 'நேரலை வினாடி-வினா')}</Text>
          <Text style={styles.emptyTxt}>
            {t(
              'No live quiz right now. Stay in class — questions will pop up automatically when your teacher launches one!',
              'தற்போது நேரலை வினாடி-வினா இல்லை. ஆசிரியர் தொடங்கும் போது கேள்விகள் தானாகத் தோன்றும்!'
            )}
          </Text>
        </View>
      ) : null}

      {/* ACTIVE OR COMPLETED LIVE QUIZ VIEW */}
      {liveQuiz ? (
        <View style={styles.activeQuizCard}>
          <View style={styles.rowBetween}>
            <View style={{ flex: 1 }}>
              <Text style={styles.quizTopTitle} numberOfLines={1}>
                🎯 {liveQuiz.title}
              </Text>
              <Text style={styles.quizProgressTxt}>
                {liveQuiz.status === 'completed'
                  ? t('Quiz Completed!', 'வினாடி-வினா முடிந்தது!')
                  : `Q ${liveQuiz.current_question_index + 1} / ${liveQuiz.total_questions} • ${liveQuiz.points} pts`}
              </Text>
            </View>
            {liveQuiz.question_status === 'active' && liveQuiz.status === 'active' ? (
              <View style={[styles.countdownPill, localSecLeft <= 5 && { backgroundColor: '#FEE2E2', borderColor: '#EF4444' }]}>
                <Text style={[styles.countdownTxt, localSecLeft <= 5 && { color: '#B91C1C' }]}>
                  ⏱ {localSecLeft}s
                </Text>
              </View>
            ) : (
              <View style={styles.statusChip}>
                <Text style={styles.statusChipTxt}>{liveQuiz.question_status.toUpperCase()}</Text>
              </View>
            )}
          </View>

          {liveQuiz.status === 'active' ? (
            <>
              <View style={styles.questionBox}>
                <Text style={styles.questionText}>{liveQuiz.question_text}</Text>
                {role === 'teacher' ? (
                  <Text style={styles.respCounterTxt}>
                    📥 {t('Responses:', 'பதில்கள்:')} {liveQuiz.response_count} / {Math.max(1, participantCount)}
                  </Text>
                ) : null}
              </View>

              <View style={styles.optsGrid}>
                {liveQuiz.options.map((opt, idx) => {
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
                      onPress={() => void handleStudentSubmit(idx)}
                      style={[
                        styles.optBtn,
                        isStudentPick && !isRevealed && styles.optBtnSelected,
                        isCorrectOpt && styles.optBtnCorrect,
                        isWrongPick && styles.optBtnWrong,
                      ]}
                    >
                      <View style={styles.optBadge}>
                        <Text style={styles.optBadgeTxt}>{optLabels[idx] || idx + 1}</Text>
                      </View>
                      <Text style={styles.optTxt}>{opt}</Text>
                      {isCorrectOpt ? <Text style={{ fontSize: 16 }}>✅</Text> : null}
                      {isWrongPick ? <Text style={{ fontSize: 16 }}>❌</Text> : null}
                    </Pressable>
                  );
                })}
              </View>

              {/* STUDENT FEEDBACK / LOCK STATE */}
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
                  ) : liveQuiz.self_submitted ? (
                    <Text style={styles.lockedHint}>
                      ✅ {t('Answer submitted! Waiting for teacher to reveal the answer...', 'பதில் சமர்ப்பிக்கப்பட்டது! ஆசிரியர் விடையைக் காட்டும் வரை காத்திருக்கவும்...')}
                    </Text>
                  ) : liveQuiz.question_status === 'ended' || localSecLeft <= 0 ? (
                    <Text style={styles.lockedHint}>
                      ⏱ {t('Time is up for this question. Waiting for reveal...', 'நேரம் முடிந்தது. விடைக்காக காத்திருக்கவும்...')}
                    </Text>
                  ) : (
                    <Text style={styles.tapHint}>
                      👆 {t('Tap an option above before time runs out!', 'நேரம் முடிவதற்குள் சரியான விடையைத் தட்டவும்!')}
                    </Text>
                  )}
                </View>
              ) : (
                /* TEACHER LIVE QUIZ CONTROLS */
                <View style={styles.teacherCtrlWrap}>
                  <View style={styles.ctrlRow}>
                    <Pressable
                      disabled={busy}
                      onPress={() => void handleTeacherAction('start_question', 30)}
                      style={styles.ctrlBlueBtn}
                    >
                      <Text style={styles.ctrlBtnTxt}>▶ {t('Start Q (30s)', 'தொடங்கு')}</Text>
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
          ) : (
            /* COMPLETED QUIZ SUMMARY BANNER */
            <View style={styles.completedQuizBanner}>
              <Text style={styles.completedQuizTitle}>🏆 {t('Quiz Finished!', 'வினாடி-வினா நிறைவடைந்தது!')}</Text>
              {role === 'student' ? (
                <Text style={styles.completedQuizSub}>
                  {t('Your Final Score:', 'உங்கள் மொத்த மதிப்பெண்:')} {liveQuiz.self_total_score} pts •{' '}
                  {liveQuiz.self_correct_count}/{liveQuiz.total_questions} {t('correct', 'சரி')}
                </Text>
              ) : null}
            </View>
          )}

          {/* LIVE LEADERBOARD (Visible to Teacher always, and to Students on reveal/completion) */}
          {(role === 'teacher' || liveQuiz.question_status === 'revealed' || liveQuiz.status === 'completed') ? (
            <LeaderboardBlock entries={liveQuiz.leaderboard} selfStudentId={selfStudentId} />
          ) : null}

          {role === 'student' && liveQuiz.status === 'completed' && achEngine ? (() => {
            const matchedQuizAchs = achEngine.achievements.filter(
              (a) =>
                a.achievement_key === `live_quiz_full:${liveQuiz.live_quiz_id}` ||
                a.achievement_key === `live_quiz_rank:${liveQuiz.live_quiz_id}`
            );
            if (matchedQuizAchs.length === 0) return null;
            return (
              <View
                style={{
                  backgroundColor: '#FFFBEB',
                  borderRadius: 16,
                  borderWidth: 2,
                  borderColor: '#FACC15',
                  padding: 12,
                  gap: 8,
                  marginTop: 8,
                }}
              >
                <Text style={{ fontSize: 13.5, fontWeight: '900', color: '#78350F' }}>
                  🌟 {t('Quiz Achievement Unlocked! Share with Family:', 'வினாடி-வினா சாதனை திறக்கப்பட்டது!')}
                </Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  {matchedQuizAchs.map((qa) => (
                    <Pressable
                      key={qa.id}
                      accessibilityRole="button"
                      onPress={() => achEngine.openSharePreview(qa)}
                      style={{
                        backgroundColor: '#FACC15',
                        borderRadius: 999,
                        borderWidth: 1.5,
                        borderColor: '#CA8A04',
                        paddingHorizontal: 14,
                        paddingVertical: 8,
                      }}
                    >
                      <Text style={{ fontSize: 12.5, fontWeight: '900', color: '#451A03' }}>
                        📤 {lang === 'ta' ? qa.title_ta || qa.title_en : qa.title_en}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            );
          })() : null}
        </View>
      ) : null}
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
});
