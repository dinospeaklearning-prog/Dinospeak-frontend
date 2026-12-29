import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useAdaptiveSpeechRecorder } from '../hooks/useAdaptiveSpeechRecorder';
import { useResponsive } from '../hooks/useResponsive';
import { useAdBusyGuard } from './ads/DinoAdvertisementContext';
import {
  useAchievementEngine,
  useCelebrationPauseGuard,
} from './achievements/DinoAchievementContext';
import { useLanguage } from '../theme/LanguageContext';
import { useRegisterBackStep } from '../theme/NavigationHistoryContext';
import { EquippedAccessory, useStudentAuth } from '../theme/StudentAuthContext';
import { cardShadow, colors, radii } from '../theme/tokens';
import {
  speakText,
  stopSpeaking,
} from '../utils/speechSupport';
import { DinoButton } from './DinoButton';
import { DinoCircularProgressRing } from './DinoCircularProgressRing';
import { DinoModuleRoundSelector } from './DinoModuleRoundSelector';
import { TalkingDinoAvatar } from './TalkingDinoAvatar';

export interface StudentModuleRoundItem {
  id: number;
  module_key: string;
  round_number: number;
  class_scope: number;
  title: string;
  description: string;
  difficulty: string;
  min_pass_score: number;
  xp_reward: number;
  coins_reward: number;
  is_mandatory: boolean;
  status: 'locked' | 'unlocked' | 'completed';
  best_score_percent: number;
  stars_earned: number;
  attempts_count: number;
  audio_text: string;
  audio_url?: string | null;
  explanation: string;
  content: Record<string, any>;
}

interface QuestionFeedbackState {
  answered: boolean;
  correct: boolean;
  submittedLabel: string;
  expectedLabel: string;
  explanation: string;
}

interface SubmitResult {
  module_key: string;
  round_number: number;
  passed: boolean;
  score_percent: number;
  stars_earned: number;
  xp_earned: number;
  coins_earned: number;
  next_round_unlocked?: number | null;
  feedback_message: string;
  item_feedback: {
    index: number;
    correct: boolean;
    submitted: string;
    expected: string;
    explanation: string;
  }[];
  coins_balance: number;
  total_xp: number;
  streak_days: number;
}

export interface DinoModuleRoundsRunnerProps {
  apiUrl: string;
  moduleKey: string;
  moduleTitle: string;
  moduleTamilTitle?: string;
  moduleEmoji?: string;
  studentFirstName?: string;
  initialRoundNumber?: number | null;
  equippedAccessories?: EquippedAccessory[];
  onProgressUpdated?: () => void;
  onBackToDashboard?: () => void;
}

export function DinoModuleRoundsRunner({
  apiUrl,
  moduleKey,
  moduleTitle,
  moduleTamilTitle,
  moduleEmoji = '📘',
  studentFirstName = 'Student',
  initialRoundNumber = null,
  equippedAccessories = [],
  onProgressUpdated,
  onBackToDashboard,
}: DinoModuleRoundsRunnerProps) {
  const { width } = useResponsive();
  const { t } = useLanguage();
  const { sessionToken, student, refreshProfile, handleUnauthorized } = useStudentAuth();

  const isDesktop = width >= 920;
  const isTwoColOpts = width >= 560;
  const displayName =
    studentFirstName || student?.fullName?.trim().split(/\s+/)[0] || 'Student';

  const [rounds, setRounds] = useState<StudentModuleRoundItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeRound, setActiveRound] = useState<StudentModuleRoundItem | null>(null);
  const [allRoundsOpen, setAllRoundsOpen] = useState(false);

  // Step-by-step One-Question-at-a-Time flow
  const [currentQIdx, setCurrentQIdx] = useState(0);
  const [questionChecks, setQuestionChecks] = useState<Record<number, QuestionFeedbackState>>({});
  const [selectedIndices, setSelectedIndices] = useState<Record<number, number>>({});
  const [wordInputs, setWordInputs] = useState<Record<number, string>>({});
  const [pickedTileIdsByQ, setPickedTileIdsByQ] = useState<Record<number, number[]>>({});
  const [showKeyboardByQ, setShowKeyboardByQ] = useState<Record<number, boolean>>({});
  const [spokenText, setSpokenText] = useState('');
  const [micNotice, setMicNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitResult, setSubmitResult] = useState<SubmitResult | null>(null);
  const achEngine = useAchievementEngine();
  useAdBusyGuard('module_round_active', Boolean(activeRound && !submitResult));
  useCelebrationPauseGuard('module_round_active', Boolean(activeRound && !submitResult));
  const [mobileStep, setMobileStep] = useState<'rounds' | 'activity'>('rounds');

  useRegisterBackStep(
    mobileStep === 'activity',
    `module-runner-activity-${moduleKey}`,
    () => setMobileStep('rounds'),
  );
  const [showHint, setShowHint] = useState(false);
  const [listenPlaying, setListenPlaying] = useState(false);
  const [listenSpeed, setListenSpeed] = useState<number>(1.0);
  const [listenElapsed, setListenElapsed] = useState(0);
  const [listenMuted, setListenMuted] = useState(false);

  const recorder = useAdaptiveSpeechRecorder({
    apiUrl,
    authToken: sessionToken,
    silenceMode: 'sentence',
    maxDurationSec: 45,
    onSilentAttempt: (msg) => setMicNotice(msg),
    onAutoResult: (res) => {
      if (res.transcript.trim()) {
        setSpokenText(res.transcript.trim());
        setMicNotice(null);
      } else if (res.sttMessage) {
        setMicNotice(res.sttMessage);
      }
    },
  });

  const loadRounds = useCallback(async () => {
    if (!sessionToken) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${apiUrl}/student/modules/${moduleKey}/rounds`, {
        headers: { Authorization: `Bearer ${sessionToken}` },
      });
      if (res.status === 401) {
        handleUnauthorized();
        return;
      }
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(data?.error?.message || data?.detail || 'Could not load rounds.');
        return;
      }
      const list = (Array.isArray(data) ? data : []) as StudentModuleRoundItem[];
      setRounds(list);
      if (!activeRound && list.length > 0) {
        const preferred = initialRoundNumber
          ? list.find((r) => r.round_number === initialRoundNumber && r.status !== 'locked')
          : null;
        const firstOpen =
          preferred ||
          list.find((r) => r.status === 'unlocked') ||
          list[0];
        if (firstOpen) {
          setActiveRound(firstOpen);
        }
      }
    } catch {
      setError(t('Network error loading rounds.', 'சுற்றுகளை ஏற்ற முடியவில்லை.'));
    } finally {
      setLoading(false);
    }
  }, [apiUrl, moduleKey, sessionToken, initialRoundNumber, activeRound, handleUnauthorized, t]);

  useEffect(() => {
    void loadRounds();
    return () => {
      stopSpeaking();
    };
  }, [loadRounds]);

  useEffect(() => {
    if (!listenPlaying) return;
    const est = Math.max(8, Math.min(45, Math.round(
      String(activeRound?.content?.passage || activeRound?.content?.story || '').split(/\s+/).filter(Boolean).length * 0.45 / listenSpeed
    )));
    const id = setInterval(() => {
      setListenElapsed((s) => Math.min(est, s + 1));
    }, 1000);
    return () => clearInterval(id);
  }, [listenPlaying, listenSpeed, activeRound]);

  function openRound(r: StudentModuleRoundItem) {
    if (r.status === 'locked') {
      setError(
        t(
          `Round ${r.round_number} is locked! Complete Round ${Math.max(1, r.round_number - 1)} first.`,
          `சுற்று ${r.round_number} பூட்டப்பட்டுள்ளது! முந்தைய சுற்றை முதலில் முடிக்கவும்.`
        )
      );
      return;
    }
    stopSpeaking();
    setListenPlaying(false);
    setListenElapsed(0);
    setError(null);
    setAllRoundsOpen(false);
    setCurrentQIdx(0);
    setQuestionChecks({});
    setSelectedIndices({});
    setWordInputs({});
    setPickedTileIdsByQ({});
    setShowKeyboardByQ({});
    setShowHint(false);
    setSpokenText('');
    setMicNotice(null);
    setSubmitResult(null);
    setActiveRound(r);
  }

  function handleStartMic() {
    if (recorder.isListeningOrRecording) {
      recorder.stopRecording();
      return;
    }
    setMicNotice(null);
    void recorder.startRecording();
  }

  function handleCheckCurrentQuestion(overrideOptionIdx?: number) {
    if (!activeRound) return;
    const items = (activeRound.content?.items as any[]) || [];
    const currentItem = items[currentQIdx];
    if (!currentItem) return;
    setError(null);

    const hasMcqOptions = Array.isArray(currentItem.options) && currentItem.options.length > 0;
    if (hasMcqOptions) {
      const picked =
        typeof overrideOptionIdx === 'number'
          ? overrideOptionIdx
          : selectedIndices[currentQIdx];
      if (picked === undefined || picked < 0) {
        setError(t('Please select an answer option first.', 'முதலில் ஒரு விடையைத் தேர்ந்தெடுக்கவும்.'));
        return;
      }
      const opts = currentItem.options as string[];
      const correctIdx = Number(currentItem.correct_option_index ?? 0);
      const isOk = picked === correctIdx;
      setQuestionChecks((prev) => ({
        ...prev,
        [currentQIdx]: {
          answered: true,
          correct: isOk,
          submittedLabel: opts[picked] ?? String(picked),
          expectedLabel: opts[correctIdx] ?? String(currentItem.answer ?? ''),
          explanation: String(currentItem.explanation || activeRound.explanation || ''),
        },
      }));
      return;
    }

    if (moduleKey === 'word_games' || moduleKey === 'english_games') {
      const typed = (wordInputs[currentQIdx] ?? '').trim();
      if (!typed) {
        setError(t('Please enter your answer before submitting.', 'முதலில் உங்கள் விடையை உள்ளிடவும்.'));
        return;
      }
      const expectedRaw = String(
        moduleKey === 'word_games'
          ? currentItem.word || currentItem.answer || ''
          : currentItem.correct_sentence || ''
      ).trim();
      const normalize = (s: string) =>
        s.toLowerCase().replace(/[^a-z0-9\s]/g, '').replace(/\s+/g, ' ').trim();
      const isOk = normalize(typed) === normalize(expectedRaw);
      setQuestionChecks((prev) => ({
        ...prev,
        [currentQIdx]: {
          answered: true,
          correct: isOk,
          submittedLabel: typed,
          expectedLabel: expectedRaw,
          explanation: String(currentItem.hint || activeRound.explanation || ''),
        },
      }));
    }
  }

  async function handleSubmitRound() {
    if (!activeRound || !sessionToken || submitting) return;
    setError(null);
    setSubmitting(true);
    try {
      const items = (activeRound.content?.items as any[]) || [];
      const selectedArr = items.map((_, i) => selectedIndices[i] ?? -1);
      const ansArr = items.map((_, i) => wordInputs[i] ?? '');
      const res = await fetch(
        `${apiUrl}/student/modules/${moduleKey}/rounds/${activeRound.round_number}/submit`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${sessionToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            selected_indices: selectedArr,
            answers: ansArr,
            spoken_text: spokenText.trim(),
          }),
        }
      );
      if (res.status === 401) {
        handleUnauthorized();
        return;
      }
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(data?.error?.message || data?.detail || 'Submission failed.');
        return;
      }
      setSubmitResult(data as SubmitResult);
      await loadRounds();
      await refreshProfile(apiUrl);
      onProgressUpdated?.();
      if ((data as SubmitResult)?.passed) {
        void achEngine?.syncAndCelebrateNewAchievements();
      }
    } catch {
      setError(t('Could not submit round. Check connection.', 'சமர்ப்பிக்க முடியவில்லை.'));
    } finally {
      setSubmitting(false);
    }
  }

  if (loading && rounds.length === 0) {
    return (
      <View style={styles.centerBox}>
        <ActivityIndicator size="large" color={colors.dinoGreen} />
      </View>
    );
  }

  // Current round & items computation
  const currentRoundObj = activeRound || rounds[0] || null;
  const items = ((currentRoundObj?.content?.items as any[]) || []);
  const hasMcqOrStepItems =
    items.length > 0 &&
    (Array.isArray(items[0]?.options) ||
      moduleKey === 'word_games' ||
      moduleKey === 'english_games');
  const totalQ = hasMcqOrStepItems ? items.length : 1;
  const safeIdx = hasMcqOrStepItems ? Math.min(currentQIdx, totalQ - 1) : 0;
  const currentItem = hasMcqOrStepItems ? items[safeIdx] : null;
  const currentCheck = hasMcqOrStepItems ? questionChecks[safeIdx] : undefined;
  const isLastQuestion = hasMcqOrStepItems ? safeIdx === totalQ - 1 : true;
  const answeredCount = hasMcqOrStepItems
    ? Object.values(questionChecks).filter((v) => v.answered).length
    : submitResult
      ? 1
      : 0;
  const progressPct = Math.round((answeredCount / Math.max(1, totalQ)) * 100);

  const passage = String(
    currentRoundObj?.content?.passage || currentRoundObj?.content?.story || ''
  );
  const promptTxt = String(
    currentRoundObj?.content?.prompt || currentRoundObj?.description || ''
  );
  const targetTxt = String(
    currentRoundObj?.content?.target_text ||
      currentRoundObj?.content?.sample_answer ||
      currentRoundObj?.audio_text ||
      ''
  );

  // Build compact rail slice (up to 6 visible around active round + All Rounds modal for 1-100)
  const completedCount = rounds.filter((r) => r.status === 'completed').length;
  const railStart = currentRoundObj
    ? Math.max(0, Math.min(Math.max(0, rounds.length - 5), currentRoundObj.round_number - 2))
    : 0;
  const railRounds = rounds.slice(railStart, railStart + 5);

  // MODE 1: ROUND COMPLETED CELEBRATION SCREEN (Matching Reference Image 1)
  if (submitResult && currentRoundObj) {
    const fbList = submitResult.item_feedback || [];
    const totalAns = Math.max(1, fbList.length);
    const correctAns = fbList.filter((f) => f.correct).length;
    const wrongAns = totalAns - correctAns;
    const nextUnlockedObj = submitResult.next_round_unlocked
      ? rounds.find((r) => r.round_number === submitResult.next_round_unlocked)
      : null;
    const nextRoundNum =
      submitResult.next_round_unlocked || currentRoundObj.round_number + 1;
    const levelProgressPct = Math.min(
      100,
      Math.round((completedCount / Math.max(1, rounds.length)) * 100)
    );

    return (
      <View style={styles.completedWrap}>
        {/* Breadcrumb Pill matching Reference Image 1 */}
        <View style={styles.breadcrumbPill}>
          <Text style={styles.breadcrumbText}>
            🏠 {t(moduleTitle, moduleTamilTitle || moduleTitle)} ›{' '}
            {currentRoundObj.title.replace(/^Round \d+:\s*/i, `Round ${submitResult.round_number} – `)}
          </Text>
        </View>

        <View style={[styles.completedHeroRow, !isDesktop && styles.completedHeroCol]}>
          {/* Left Static Dino Mascot */}
          <View style={styles.completedMascotBox}>
            <TalkingDinoAvatar
              size={isDesktop ? 'lg' : 'md'}
              accessories={equippedAccessories}
              showControls={false}
              showSpeechBubble={false}
            />
          </View>

          {/* Right Ribbon + Score Card + Rewards Earned Card */}
          <View style={styles.completedRightCol}>
            <View style={styles.purpleRibbon}>
              <Text style={styles.purpleRibbonTxt}>
                🏆{' '}
                {submitResult.passed
                  ? t('Round Completed!', 'சுற்று முடிந்தது!')
                  : t('Keep Practicing!', 'மீண்டும் முயற்சிக்கவும்!')}
              </Text>
            </View>

            <Text style={styles.greatJobHeading}>
              {submitResult.passed
                ? t(`Great Job, ${displayName}! 🎉`, `நன்று, ${displayName}! 🎉`)
                : t(`Nice Effort, ${displayName}! 💪`, `நல்ல முயற்சி, ${displayName}! 💪`)}
            </Text>
            <Text style={styles.greatJobSub}>
              {submitResult.passed
                ? t(
                    `You have successfully completed Round ${submitResult.round_number}!`,
                    `சுற்று ${submitResult.round_number}-ஐ வெற்றிகரமாக முடித்துவிட்டீர்கள்!`
                  )
                : submitResult.feedback_message}
            </Text>

            {/* Cream 3-Stat Card: Correct Answers | Wrong Answers | Score */}
            <View style={styles.scoreSummaryCard}>
              <View style={styles.scoreStatCol}>
                <View style={[styles.statIconCircle, { backgroundColor: '#DCFCE7' }]}>
                  <Text style={styles.statIconTxt}>✅</Text>
                </View>
                <Text style={styles.statLabelDark}>
                  {t('Correct Answers', 'சரியான விடைகள்')}
                </Text>
                <Text style={[styles.statBigNum, { color: '#15803D' }]}>
                  {correctAns} / {totalAns}
                </Text>
              </View>

              <View style={styles.scoreStatDivider} />

              <View style={styles.scoreStatCol}>
                <View style={[styles.statIconCircle, { backgroundColor: '#FEE2E2' }]}>
                  <Text style={styles.statIconTxt}>❌</Text>
                </View>
                <Text style={styles.statLabelDark}>
                  {t('Wrong Answers', 'தவறான விடைகள்')}
                </Text>
                <Text style={[styles.statBigNum, { color: '#DC2626' }]}>
                  {wrongAns} / {totalAns}
                </Text>
              </View>

              <View style={styles.scoreStatDivider} />

              <View style={styles.scoreStatCol}>
                <View style={[styles.statIconCircle, { backgroundColor: '#DBEAFE' }]}>
                  <Text style={styles.statIconTxt}>🎯</Text>
                </View>
                <Text style={styles.statLabelDark}>{t('Score', 'மதிப்பெண்')}</Text>
                <Text style={[styles.statBigNum, { color: '#15803D' }]}>
                  {submitResult.score_percent}%
                </Text>
              </View>
            </View>

            {/* Rewards Earned Card (Coins + XP + Level Progress Bar) */}
            <View style={styles.rewardsEarnedCard}>
              <Text style={styles.rewardsEarnedTitle}>
                {t('Rewards Earned', 'பெற்ற வெகுமதிகள்')} 🎁
              </Text>
              <View style={styles.rewardsRowWrap}>
                <View style={styles.rewardTileMini}>
                  <Text style={styles.rewardMiniEmoji}>🪙</Text>
                  <Text style={[styles.rewardMiniNum, { color: '#B45309' }]}>
                    +{submitResult.coins_earned}
                  </Text>
                  <Text style={styles.rewardMiniLbl}>
                    {t('Dino Coins', 'நாணயங்கள்')}
                  </Text>
                </View>

                <View style={styles.rewardTileMini}>
                  <Text style={styles.rewardMiniEmoji}>⭐</Text>
                  <Text style={[styles.rewardMiniNum, { color: '#7C3AED' }]}>
                    +{submitResult.xp_earned}
                  </Text>
                  <Text style={styles.rewardMiniLbl}>XP</Text>
                </View>

                <View style={styles.levelProgBox}>
                  <View style={styles.levelProgTop}>
                    <View style={styles.levelBadgeMini}>
                      <Text style={styles.levelBadgeMiniTxt}>
                        {t(`${moduleTitle} Progress`, `${moduleTamilTitle || moduleTitle} முன்னேற்றம்`)}
                      </Text>
                    </View>
                    <Text style={styles.nextRoundPctTxt}>
                      {nextUnlockedObj
                        ? `${t(`Next Round (Round ${nextRoundNum})`, `அடுத்த சுற்று ${nextRoundNum}`)} • ${levelProgressPct}%`
                        : `${completedCount}/${rounds.length} • ${levelProgressPct}%`}
                    </Text>
                  </View>
                  <View style={styles.levelBarTrack}>
                    <View style={[styles.levelBarFill, { width: `${levelProgressPct}%` }]} />
                  </View>
                  <Text style={styles.levelProgSub}>
                    {submitResult.passed
                      ? t(
                          `Round ${submitResult.round_number} Completed`,
                          `சுற்று ${submitResult.round_number} முடிந்தது`
                        )
                      : t('Score >= 60% to unlock next round', 'அடுத்த சுற்றைத் திறக்க 60% பெறவும்')}
                  </Text>
                </View>
              </View>
            </View>

            {submitResult.passed && !nextUnlockedObj ? (
              <View style={styles.finalMilestoneBox}>
                <Text style={styles.finalMilestoneTxt}>
                  {t(
                    '🏆 You completed all currently published rounds! Additional rounds (21–100) unlock when published by Admin.',
                    '🏆 வெளியிடப்பட்ட அனைத்து சுற்றுகளையும் முடித்துவிட்டீர்கள்!'
                  )}
                </Text>
                {achEngine?.achievements.some((a) => a.achievement_key === `module_master:${moduleKey}`) ? (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => achEngine.openAchievementByKey(`module_master:${moduleKey}`)}
                    style={{
                      marginTop: 8,
                      alignSelf: 'flex-start',
                      backgroundColor: '#FACC15',
                      borderRadius: 999,
                      borderWidth: 1.5,
                      borderColor: '#CA8A04',
                      paddingHorizontal: 14,
                      paddingVertical: 7,
                    }}
                  >
                    <Text style={{ fontSize: 12.5, fontWeight: '900', color: '#451A03' }}>
                      📤 {t('Share Module Master Card', 'சாதனை அட்டையைப் பகிரவும்')}
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            ) : null}

            {/* Action Buttons: Back to Rounds | Retry | Next Round */}
            <View style={styles.completedButtonsRow}>
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  setSubmitResult(null);
                  if (!isDesktop) {
                    setMobileStep('rounds');
                  } else {
                    setAllRoundsOpen(true);
                  }
                }}
                style={({ pressed }) => [styles.refBtn, styles.refBtnBack, pressed && styles.btnPressed]}
              >
                <Text style={styles.refBtnDarkTxt}>← {t('Back to Rounds', 'சுற்றுகள்')}</Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  setMobileStep('activity');
                  openRound(currentRoundObj);
                }}
                style={({ pressed }) => [styles.refBtn, styles.refBtnRetry, pressed && styles.btnPressed]}
              >
                <Text style={styles.refBtnDarkTxt}>↻ {t('Retry Round', 'மீண்டும் முயற்சி')}</Text>
              </Pressable>

              {nextUnlockedObj ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    setMobileStep('activity');
                    openRound(nextUnlockedObj);
                  }}
                  style={({ pressed }) => [styles.refBtn, styles.refBtnNext, pressed && styles.btnPressed]}
                >
                  <Text style={styles.refBtnWhiteTxt}>
                    {t('Next Round', 'அடுத்த சுற்று')} →
                  </Text>
                </Pressable>
              ) : null}
            </View>
          </View>
        </View>
      </View>
    );
  }

  const estimatedAudioSec = Math.max(8, Math.min(45, Math.round(passage.split(/\s+/).filter(Boolean).length * 0.45 / listenSpeed)));
  const fmtSec = (sec: number) => `00:${Math.max(0, Math.floor(sec)) < 10 ? '0' : ''}${Math.max(0, Math.floor(sec))}`;

  function handleRetryStepQuestion() {
    stopSpeaking();
    setListenPlaying(false);
    setListenElapsed(0);
    setError(null);
    setShowHint(false);
    setSpokenText('');
    setSelectedIndices((p) => {
      const n = { ...p };
      delete n[safeIdx];
      return n;
    });
    setWordInputs((p) => {
      const n = { ...p };
      delete n[safeIdx];
      return n;
    });
    setPickedTileIdsByQ((p) => {
      const n = { ...p };
      delete n[safeIdx];
      return n;
    });
    setShowKeyboardByQ((p) => {
      const n = { ...p };
      delete n[safeIdx];
      return n;
    });
    setQuestionChecks((p) => {
      const n = { ...p };
      delete n[safeIdx];
      return n;
    });
  }

  function toggleListeningAudio(forceRestart = false) {
    if (!passage.trim()) return;
    if ((listenPlaying && !forceRestart) || listenMuted) {
      stopSpeaking();
      setListenPlaying(false);
      return;
    }
    stopSpeaking();
    setListenElapsed(0);
    setListenPlaying(true);
    const speedMode: 'slow' | 'normal' | 'fast' =
      listenSpeed <= 0.85 ? 'slow' : listenSpeed >= 1.15 ? 'fast' : 'normal';
    speakText(passage, {
      lang: 'en',
      rate: listenSpeed,
      speedMode,
      ignoreMute: true,
      onStart: () => setListenPlaying(true),
      onEnd: () => {
        setListenPlaying(false);
        setListenElapsed(estimatedAudioSec);
      },
      onError: () => setListenPlaying(false),
    });
  }

  const hintForCurrent = String(currentItem?.hint || currentRoundObj?.explanation || '');
  const canSubmitStep = currentItem
    ? Array.isArray(currentItem.options) && currentItem.options.length > 0
      ? selectedIndices[safeIdx] !== undefined
      : (wordInputs[safeIdx] ?? '').trim().length > 0
    : true;

  function renderTilePuzzlePrompt(item: any, locked: boolean) {
    const isWordScramble = moduleKey === 'word_games';
    const rawTokens: string[] = isWordScramble
      ? String(item.scrambled || '')
          .replace(/\s+/g, '')
          .split('')
          .filter(Boolean)
      : Array.isArray(item.shuffled_tokens)
        ? (item.shuffled_tokens as string[])
        : String(item.correct_sentence || '').split(/\s+/).filter(Boolean);

    const pickedIndices = pickedTileIdsByQ[safeIdx] ?? [];
    const currentAnswer = wordInputs[safeIdx] ?? '';
    const keyboardOpen = Boolean(showKeyboardByQ[safeIdx]);

    const applyPicked = (nextIndices: number[]) => {
      setError(null);
      setPickedTileIdsByQ((prev) => ({ ...prev, [safeIdx]: nextIndices }));
      const joined = isWordScramble
        ? nextIndices.map((idx) => rawTokens[idx] ?? '').join('')
        : nextIndices.map((idx) => rawTokens[idx] ?? '').join(' ');
      setWordInputs((prev) => ({ ...prev, [safeIdx]: joined }));
    };

    const handlePickTile = (tileIdx: number) => {
      if (locked || pickedIndices.includes(tileIdx)) return;
      applyPicked([...pickedIndices, tileIdx]);
    };

    const handleRemoveSlot = (slotPos: number) => {
      if (locked) return;
      const next = pickedIndices.filter((_, pos) => pos !== slotPos);
      applyPicked(next);
    };

    const wordIcon = (() => {
      const tgt = String(item.word || item.answer || item.correct_sentence || '').toLowerCase();
      if (/apple|fruit|mango|eat|food/.test(tgt)) return '🍎';
      if (/cat|dog|lion|bird|animal|frog/.test(tgt)) return '🐾';
      if (/book|read|school|teacher|study/.test(tgt)) return '📖';
      if (/sun|star|rain|tree|river|nature/.test(tgt)) return '🌿';
      if (/bus|train|bicycle|travel/.test(tgt)) return '🚆';
      return isWordScramble ? '🔤' : '🧩';
    })();

    return (
      <View style={styles.questionPromptBox}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <Text style={styles.questionPromptText}>
            {wordIcon}{' '}
            {isWordScramble
              ? t('Tap letters to spell the word!', 'எழுத்துகளைத் தட்டி சொல்லை உருவாக்கு!')
              : t('Tap words in order to build the sentence!', 'சொற்களைத் தட்டி வாக்கியத்தை உருவாக்கு!')}
          </Text>
        </View>

        {item.hint ? <Text style={styles.hintTxt}>💡 {String(item.hint)}</Text> : null}

        {/* Answer Tray (Tapped Tiles) */}
        <View style={styles.tileAnswerTray}>
          {pickedIndices.length > 0 ? (
            pickedIndices.map((tileIdx, slotPos) => (
              <Pressable
                key={`slot-${slotPos}-${tileIdx}`}
                disabled={locked}
                onPress={() => handleRemoveSlot(slotPos)}
                style={({ pressed }) => [
                  styles.tilePlacedChip,
                  locked && { opacity: 0.85 },
                  pressed && !locked && styles.btnPressed,
                ]}
              >
                <Text style={styles.tilePlacedTxt}>{rawTokens[tileIdx]}</Text>
                {!locked ? <Text style={styles.tileRemoveX}>×</Text> : null}
              </Pressable>
            ))
          ) : (
            <Text style={styles.tileTrayPlaceholder}>
              {currentAnswer
                ? currentAnswer
                : isWordScramble
                  ? t('Tap letters below...', 'கீழே உள்ள எழுத்துகளைத் தட்டவும்...')
                  : t('Tap words below in order...', 'சொற்களை வரிசையாகத் தட்டவும்...')}
            </Text>
          )}
        </View>

        {/* Available Shuffled Tiles */}
        <View style={styles.tilePoolWrap}>
          {rawTokens.map((tok, tileIdx) => {
            const used = pickedIndices.includes(tileIdx);
            return (
              <Pressable
                key={`pool-${tileIdx}`}
                disabled={locked || used}
                onPress={() => handlePickTile(tileIdx)}
                style={({ pressed }) => [
                  isWordScramble ? styles.letterTileBtn : styles.wordTileBtn,
                  used && styles.tileBtnUsed,
                  pressed && !used && !locked && styles.btnPressed,
                ]}
              >
                <Text style={[styles.tileBtnTxt, used && styles.tileBtnTxtUsed]}>{tok}</Text>
              </Pressable>
            );
          })}
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
          {!locked && pickedIndices.length > 0 ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => applyPicked([])}
              style={styles.tileClearBtn}
            >
              <Text style={styles.tileClearTxt}>↺ {t('Clear Tiles', 'அழி')}</Text>
            </Pressable>
          ) : (
            <View />
          )}

          {!locked ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => setShowKeyboardByQ((p) => ({ ...p, [safeIdx]: !p[safeIdx] }))}
            >
              <Text style={{ fontSize: 12, fontWeight: '800', color: '#475569', textDecorationLine: 'underline' }}>
                ⌨️ {keyboardOpen ? t('Hide Keyboard', 'மறை') : t('Type instead', 'தட்டச்சு செய்')}
              </Text>
            </Pressable>
          ) : null}
        </View>

        {keyboardOpen ? (
          <TextInput
            style={styles.textAnsInput}
            editable={!locked}
            value={currentAnswer}
            onChangeText={(val) => {
              setError(null);
              setPickedTileIdsByQ((prev) => ({ ...prev, [safeIdx]: [] }));
              setWordInputs((prev) => ({ ...prev, [safeIdx]: val }));
            }}
            placeholder={
              isWordScramble
                ? t('Type the word...', 'சொல்லை உள்ளிடவும்...')
                : t('Type the sentence...', 'வாக்கியத்தை உள்ளிடவும்...')
            }
          />
        ) : null}
      </View>
    );
  }

  function renderCompactAudioBar() {
    if (!passage) return null;
    if (moduleKey !== 'listening') {
      return (
        <View style={styles.passageCard}>
          <View style={styles.passageTop}>
            <Text style={styles.passageLabel}>📖 {t('Reading Passage', 'வாசிப்புப் பகுதி')}</Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => toggleListeningAudio(true)}
              style={styles.audioPlayBtn}
            >
              <Text style={styles.audioPlayBtnText}>🔊 {t('Play Audio', 'ஒலி கேள்')}</Text>
            </Pressable>
          </View>
          <Text style={styles.passageBody}>{passage}</Text>
        </View>
      );
    }
    const pctFill = estimatedAudioSec > 0 ? Math.min(100, Math.round((listenElapsed / estimatedAudioSec) * 100)) : 0;
    return (
      <View style={styles.listeningCard}>
        <Text style={styles.listeningLead}>
          {t('Listen to the audio and answer the question.', 'ஒலியைக் கேட்டு கேள்விக்குப் பதிலளிக்கவும்.')}
        </Text>
        <View style={styles.listeningPlayerBar}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={listenPlaying ? t('Pause audio', 'இடைநிறுத்து') : t('Play audio', 'இயக்கு')}
            onPress={() => {
              if (listenMuted) setListenMuted(false);
              toggleListeningAudio(false);
            }}
            style={({ pressed }) => [styles.listenPlayCircle, pressed && styles.btnPressed]}
          >
            <Text style={styles.listenPlayIcon}>{listenPlaying ? '⏸' : '▶'}</Text>
          </Pressable>

          <View style={styles.listenTrackWrap}>
            <View style={styles.listenTrackBg}>
              <View style={[styles.listenTrackFill, { width: `${listenPlaying ? Math.max(20, pctFill) : pctFill}%` }]} />
            </View>
            <Text style={styles.listenTimeTxt}>
              {fmtSec(listenElapsed)} / {fmtSec(estimatedAudioSec)}
            </Text>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={listenMuted ? t('Unmute audio', 'ஒலி இயக்கு') : t('Mute audio', 'ஒலி நிறுத்து')}
            onPress={() => {
              const nextMuted = !listenMuted;
              setListenMuted(nextMuted);
              if (nextMuted) {
                stopSpeaking();
                setListenPlaying(false);
              }
            }}
            style={styles.listenReplayCircle}
          >
            <Text style={styles.listenReplayIcon}>{listenMuted ? '🔇' : '🔊'}</Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            onPress={() => {
              const nxt = listenSpeed === 1.0 ? 0.8 : listenSpeed === 0.8 ? 1.2 : 1.0;
              setListenSpeed(nxt);
              if (listenPlaying && !listenMuted) toggleListeningAudio(true);
            }}
            style={styles.listenSpeedPill}
          >
            <Text style={styles.listenSpeedTxt}>{listenSpeed.toFixed(1)}x</Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('Replay audio', 'மீண்டும் இயக்கு')}
            onPress={() => {
              if (listenMuted) setListenMuted(false);
              toggleListeningAudio(true);
            }}
            style={styles.listenReplayCircle}
          >
            <Text style={styles.listenReplayIcon}>↻</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  // DEDICATED COMPACT MOBILE 3-SCREEN FLOW MATCHING REFERENCE IMAGE 4
  if (!isDesktop) {
    return (
      <View style={styles.mobilePageWrap}>
        {mobileStep === 'rounds' ? (
          <View style={styles.mobileTitleBannerRow}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text numberOfLines={1} style={styles.mobileModuleTitle}>
                {moduleEmoji} {t(moduleTitle, moduleTamilTitle || moduleTitle)}
              </Text>
              <Text numberOfLines={1} style={styles.mobileModuleSub}>
                ✅ {completedCount}/{rounds.length} {t('Rounds', 'சுற்றுகள்')} • {t('Account:', 'மொத்தம்:')} {(student?.totalXp ?? 0).toLocaleString()} XP • 🪙 {student?.coinsBalance ?? 0}
              </Text>
            </View>
            <View style={{ flexShrink: 0 }}>
              <TalkingDinoAvatar
                size="xs"
                accessories={equippedAccessories}
                showControls={false}
                showSpeechBubble={false}
              />
            </View>
          </View>
        ) : (
          <View style={styles.mobileGreenHeaderBar}>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                stopSpeaking();
                setListenPlaying(false);
                setMobileStep('rounds');
              }}
              style={({ pressed }) => [styles.mobileHeaderBackRow, pressed && styles.btnPressed]}
            >
              <Text style={styles.mobileHeaderBackArrow}>←</Text>
              <Text numberOfLines={1} style={styles.mobileHeaderTitle}>
                {t(moduleTitle, moduleTamilTitle || moduleTitle)}
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => setAllRoundsOpen(true)}
              style={styles.mobileHeaderTrophyPill}
            >
              <Text style={styles.mobileHeaderTrophyTxt}>🏆</Text>
            </Pressable>
          </View>
        )}

        {error ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>⚠️ {error}</Text>
          </View>
        ) : null}

        {mobileStep === 'rounds' ? (
          <DinoModuleRoundSelector
            moduleTitleEn={moduleTitle}
            moduleTitleTa={moduleTamilTitle || moduleTitle}
            rounds={rounds}
            activeRoundNumber={currentRoundObj?.round_number ?? null}
            onSelectRound={(r) => {
              openRound(r);
              if (r.status !== 'locked') setMobileStep('activity');
            }}
          />
        ) : currentRoundObj ? (
          <View style={styles.centerStageCard}>
            {/* Top Round + Q Counter + Validated Progress Bar */}
            <View style={styles.refRoundHeaderCol}>
              <View style={styles.refRoundMetaRow}>
                <Text numberOfLines={1} style={styles.refRoundTitleDark}>
                  {currentRoundObj.title}
                </Text>
                <Text style={styles.refQCounterDark}>
                  Q {safeIdx + 1}/{totalQ}
                </Text>
              </View>
              <View style={styles.refProgRow}>
                <View style={[styles.progressTrackMobile, { flex: 1 }]}>
                  <View style={[styles.progressFillMobile, { width: `${progressPct}%` }]} />
                </View>
                <Text style={styles.refProgPctTxt}>
                  {answeredCount}/{totalQ} ({progressPct}%)
                </Text>
              </View>
            </View>

            {renderCompactAudioBar()}

            {hasMcqOrStepItems && currentItem ? (
              <>
                {Array.isArray(currentItem.options) ? (
                  <>
                    <View style={styles.questionPromptBox}>
                      <Text style={styles.questionPromptText}>
                        {String(currentItem.question || '').replace(/^[❓❔]\s*/u, '')}
                      </Text>
                    </View>
                    <View style={styles.optionsGrid}>
                      {(currentItem.options as string[]).map((opt, optIdx) => {
                        const chosen = selectedIndices[safeIdx] === optIdx;
                        const locked = Boolean(currentCheck);
                        const correctIdx = Number(currentItem.correct_option_index ?? 0);
                        const isCorrectOption = locked && optIdx === correctIdx;
                        const isWrongChosen = locked && chosen && !isCorrectOption;
                        return (
                          <Pressable
                            key={optIdx}
                            disabled={locked}
                            onPress={() => {
                              setError(null);
                              setSelectedIndices((prev) => ({ ...prev, [safeIdx]: optIdx }));
                            }}
                            style={({ pressed }) => [
                              styles.optCard,
                              { width: '100%' },
                              chosen && !locked && styles.optCardSelected,
                              isCorrectOption && styles.optCardCorrect,
                              isWrongChosen && styles.optCardWrong,
                              pressed && !locked && { opacity: 0.9 },
                            ]}
                          >
                            <View
                              style={[
                                styles.optLetterBadge,
                                chosen && !locked && styles.optLetterSelected,
                                isCorrectOption && styles.optLetterCorrect,
                                isWrongChosen && styles.optLetterWrong,
                              ]}
                            >
                              <Text
                                style={[
                                  styles.optLetterTxt,
                                  (chosen || isCorrectOption || isWrongChosen) && { color: '#FFFFFF' },
                                ]}
                              >
                                {String.fromCharCode(65 + optIdx)}
                              </Text>
                            </View>
                            <Text style={styles.optLabelTxt}>{opt}</Text>
                            {isCorrectOption ? <Text style={styles.optCheckMark}>✅</Text> : null}
                          </Pressable>
                        );
                      })}
                    </View>
                  </>
                ) : (
                  renderTilePuzzlePrompt(currentItem, Boolean(currentCheck))
                )}

                {/* Full-Width Hint Accordion matching Reference Image 4 */}
                {hintForCurrent ? (
                  <View style={{ gap: 6 }}>
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => setShowHint((h) => !h)}
                      style={({ pressed }) => [styles.refHintAccordion, pressed && styles.btnPressed]}
                    >
                      <Text style={styles.refHintAccordionTxt}>💡 {t('Hint', 'உதவி')}</Text>
                      <Text style={styles.refAccordionChevron}>{showHint ? '▴' : '▾'}</Text>
                    </Pressable>
                    {showHint ? (
                      <View style={styles.hintInlineBox}>
                        <Text style={styles.hintTxt}>💡 {hintForCurrent}</Text>
                      </View>
                    ) : null}
                  </View>
                ) : null}

                {currentCheck ? (
                  <View
                    style={[
                      styles.feedbackPillBox,
                      currentCheck.correct ? styles.feedbackPass : styles.feedbackFail,
                    ]}
                  >
                    <Text
                      style={[
                        styles.feedbackLead,
                        { color: currentCheck.correct ? '#15803D' : '#B91C1C' },
                      ]}
                    >
                      {currentCheck.correct
                        ? `✅ ${t('Correct!', 'சரி!')}`
                        : `❌ ${t('Not quite:', 'சரியான விடை:')} ${currentCheck.expectedLabel}`}
                    </Text>
                    <Text style={styles.feedbackExp}>
                      {currentCheck.explanation || currentCheck.expectedLabel}
                    </Text>
                  </View>
                ) : null}

                <View style={styles.centerBottomRow}>
                  <Pressable
                    accessibilityRole="button"
                    onPress={handleRetryStepQuestion}
                    style={({ pressed }) => [styles.refBottomRetryBtn, pressed && styles.btnPressed]}
                  >
                    <Text style={styles.refBottomRetryTxt}>↻ {t('Retry', 'மீண்டும்')}</Text>
                  </Pressable>

                  {!currentCheck ? (
                    <Pressable
                      accessibilityRole="button"
                      disabled={!canSubmitStep}
                      onPress={() => handleCheckCurrentQuestion()}
                      style={({ pressed }) => [
                        styles.refBottomSubmitBtn,
                        !canSubmitStep && styles.btnDisabledSoft,
                        pressed && canSubmitStep && styles.btnPressed,
                      ]}
                    >
                      <Text style={styles.refBottomSubmitTxt}>✓ {t('Submit Answer', 'சமர்ப்பி')}</Text>
                    </Pressable>
                  ) : !isLastQuestion ? (
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => {
                        stopSpeaking();
                        setListenPlaying(false);
                        setShowHint(false);
                        setError(null);
                        setCurrentQIdx((q) => Math.min(totalQ - 1, q + 1));
                      }}
                      style={({ pressed }) => [styles.refBottomSubmitBtn, pressed && styles.btnPressed]}
                    >
                      <Text style={styles.refBottomSubmitTxt}>{t('Next Question', 'அடுத்தது')} →</Text>
                    </Pressable>
                  ) : (
                    <Pressable
                      accessibilityRole="button"
                      disabled={submitting}
                      onPress={() => void handleSubmitRound()}
                      style={({ pressed }) => [styles.refBottomSubmitBtn, pressed && styles.btnPressed]}
                    >
                      <Text style={styles.refBottomSubmitTxt}>
                        {submitting ? t('Saving...', 'சேமிக்கிறது...') : `🏆 ${t('Finish', 'முடி')}`}
                      </Text>
                    </Pressable>
                  )}
                </View>
              </>
            ) : (
              <View style={styles.questionPromptBox}>
                <Text style={styles.questionPromptText}>🎙️ {promptTxt}</Text>
                {targetTxt ? (
                  <View style={styles.targetBox}>
                    <Text style={styles.targetLabel}>{t('Model Sentence:', 'மாதிரி வாக்கியம்:')}</Text>
                    <Text style={styles.targetText}>"{targetTxt}"</Text>
                    <Pressable
                      onPress={() => speakText(targetTxt, { rate: 0.9, ignoreMute: true })}
                      style={styles.audioPlayBtn}
                    >
                      <Text style={styles.audioPlayBtnText}>🔊 {t('Listen', 'கேள்')}</Text>
                    </Pressable>
                  </View>
                ) : null}
                <TextInput
                  style={[styles.textAnsInput, { minHeight: 68 }]}
                  multiline
                  value={spokenText}
                  onChangeText={setSpokenText}
                  placeholder={t('Your response...', 'உங்கள் பதில்...')}
                />
                <View style={styles.centerBottomRow}>
                  <Pressable onPress={() => setMobileStep('rounds')} style={styles.backRoundsBtn}>
                    <Text style={styles.backRoundsTxt}>← {t('Back', 'சுற்றுகள்')}</Text>
                  </Pressable>
                  <Pressable
                    disabled={submitting}
                    onPress={() => void handleSubmitRound()}
                    style={styles.finishGreenBtn}
                  >
                    <Text style={styles.nextPurpleTxt}>
                      {submitting ? t('Checking...', 'சரிபார்க்கிறது...') : `✓ ${t('Submit Round', 'சமர்ப்பி')}`}
                    </Text>
                  </Pressable>
                </View>
              </View>
            )}
          </View>
        ) : null}

        <Modal
          visible={allRoundsOpen}
          transparent
          animationType="fade"
          onRequestClose={() => setAllRoundsOpen(false)}
        >
          <View style={styles.modalBackdrop}>
            <View style={styles.modalCard}>
              <View style={styles.centerTopRow}>
                <Text style={styles.centerTitle}>
                  📋 {t(moduleTitle, moduleTamilTitle || moduleTitle)} ({rounds.length} {t('Published', 'வெளியிடப்பட்டவை')})
                </Text>
                <DinoButton
                  label={t('✕ Close', '✕ மூடு')}
                  variant="outline"
                  onPress={() => setAllRoundsOpen(false)}
                />
              </View>
              <ScrollView style={{ maxHeight: 440 }} contentContainerStyle={styles.allRoundsGrid}>
                {Array.from({ length: Math.max(100, rounds.length) }).map((_, i) => {
                  const rn = i + 1;
                  const found = rounds.find((r) => r.round_number === rn);
                  const isUnpub = !found;
                  const isDone = found?.status === 'completed';
                  const isLocked = found?.status === 'locked';
                  const isCurrent = currentRoundObj?.round_number === rn;
                  return (
                    <Pressable
                      key={rn}
                      disabled={isUnpub}
                      onPress={() => {
                        if (found) {
                          openRound(found);
                          setMobileStep('activity');
                        }
                      }}
                      style={[
                        styles.allTile,
                        isDone && styles.tileDone,
                        isCurrent && !isDone && styles.tileCurrent,
                        isLocked && styles.tileLocked,
                        isUnpub && styles.tileDraftSoon,
                      ]}
                    >
                      <Text style={styles.allTileNum}>R{rn}</Text>
                      <Text style={styles.allTileIcon}>
                        {isUnpub ? '⏳' : isDone ? '⭐' : isLocked ? '🔒' : '▶'}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>
          </View>
        </Modal>
      </View>
    );
  }

  // MODE 2: DESKTOP 3-COLUMN GAME LEARNING WORKSPACE
  return (
    <View style={styles.workspaceRoot}>
      {error ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>⚠️ {error}</Text>
        </View>
      ) : null}

      <View style={[styles.threeColRow, !isDesktop && styles.threeColStack]}>
        {/* COLUMN 1: LEFT LEARNING ROUNDS SELECTOR (MATCHING PRONUNCIATION PRACTICE) */}
        <View style={{ width: isDesktop ? 260 : '100%' }}>
          <DinoModuleRoundSelector
            moduleTitleEn={moduleTitle}
            moduleTitleTa={moduleTamilTitle || moduleTitle}
            rounds={rounds}
            activeRoundNumber={currentRoundObj?.round_number ?? null}
            onSelectRound={openRound}
            compactLimit={6}
          />
        </View>

        {/* COLUMN 2: CENTER SINGLE-QUESTION GAME STAGE */}
        <View style={styles.centerStageCard}>
          {currentRoundObj ? (
            <>
              <View style={styles.centerTopRow}>
                <Text style={styles.centerTitle}>
                  {moduleEmoji}{' '}
                  {currentRoundObj.title.replace(
                    /^(Round \d+):/i,
                    '$1 :'
                  )}
                </Text>
                <Text style={styles.questionCounterTxt}>
                  {t(`Question ${safeIdx + 1} of ${totalQ}`, `கேள்வி ${safeIdx + 1} / ${totalQ}`)}
                </Text>
              </View>

              {/* Step Indicator Dots Row */}
              <View style={styles.dotsBar}>
                {Array.from({ length: totalQ }).map((_, dIdx) => {
                  const checked = questionChecks[dIdx];
                  const isCurrentDot = dIdx === safeIdx;
                  const isDoneDot = Boolean(checked?.answered);
                  return (
                    <React.Fragment key={dIdx}>
                      {dIdx > 0 ? (
                        <View
                          style={[
                            styles.dotConnector,
                            isDoneDot && styles.dotConnectorDone,
                          ]}
                        />
                      ) : null}
                      <View
                        style={[
                          styles.stepDot,
                          isDoneDot && styles.stepDotDone,
                          isCurrentDot && !isDoneDot && styles.stepDotCurrent,
                        ]}
                      >
                        <Text
                          style={[
                            styles.stepDotTxt,
                            (isDoneDot || isCurrentDot) && { color: '#FFFFFF' },
                          ]}
                        >
                          {isDoneDot ? '✓' : String(dIdx + 1)}
                        </Text>
                      </View>
                    </React.Fragment>
                  );
                })}
              </View>

              {/* Educational Reading or Compact Listening Audio Player */}
              {renderCompactAudioBar()}

              {/* Single Active Question Content */}
              {hasMcqOrStepItems && currentItem ? (
                <>
                  {Array.isArray(currentItem.options) ? (
                    <>
                      <View style={styles.questionPromptBox}>
                        <Text style={styles.questionPromptText}>
                          {String(currentItem.question || '').replace(/^[❓❔]\s*/u, '')}
                        </Text>
                      </View>

                      <View style={styles.optionsGrid}>
                        {(currentItem.options as string[]).map((opt, optIdx) => {
                          const chosen = selectedIndices[safeIdx] === optIdx;
                          const locked = Boolean(currentCheck);
                          const correctIdx = Number(currentItem.correct_option_index ?? 0);
                          const isCorrectOption = locked && optIdx === correctIdx;
                          const isWrongChosen = locked && chosen && !isCorrectOption;
                          return (
                            <Pressable
                              key={optIdx}
                              disabled={locked}
                              onPress={() => {
                                setError(null);
                                setSelectedIndices((prev) => ({ ...prev, [safeIdx]: optIdx }));
                              }}
                              style={({ pressed }) => [
                                styles.optCard,
                                { width: isTwoColOpts ? '48.6%' : '100%' },
                                chosen && !locked && styles.optCardSelected,
                                isCorrectOption && styles.optCardCorrect,
                                isWrongChosen && styles.optCardWrong,
                                pressed && !locked && { opacity: 0.9 },
                              ]}
                            >
                              <View
                                style={[
                                  styles.optLetterBadge,
                                  chosen && !locked && styles.optLetterSelected,
                                  isCorrectOption && styles.optLetterCorrect,
                                  isWrongChosen && styles.optLetterWrong,
                                ]}
                              >
                                <Text
                                  style={[
                                    styles.optLetterTxt,
                                    (chosen || isCorrectOption || isWrongChosen) && { color: '#FFFFFF' },
                                  ]}
                                >
                                  {String.fromCharCode(65 + optIdx)}
                                </Text>
                              </View>
                              <Text
                                style={[
                                  styles.optLabelTxt,
                                  isCorrectOption && { color: '#14532D' },
                                  isWrongChosen && { color: '#991B1B' },
                                ]}
                              >
                                {opt}
                              </Text>
                              {isCorrectOption ? <Text style={styles.optCheckMark}>✅</Text> : null}
                            </Pressable>
                          );
                        })}
                      </View>
                    </>
                  ) : (
                    renderTilePuzzlePrompt(currentItem, Boolean(currentCheck))
                  )}

                  {/* Per-Question Feedback Banner matching Image 2 */}
                  {currentCheck ? (
                    <View
                      style={[
                        styles.feedbackPillBox,
                        currentCheck.correct ? styles.feedbackPass : styles.feedbackFail,
                      ]}
                    >
                      <Text
                        style={[
                          styles.feedbackLead,
                          { color: currentCheck.correct ? '#15803D' : '#B91C1C' },
                        ]}
                      >
                        {currentCheck.correct
                          ? `✅ ${t('Correct!', 'சரி!')}`
                          : `❌ ${t('Not quite:', 'சரியான விடை:')} ${currentCheck.expectedLabel}`}
                      </Text>
                      <Text style={styles.feedbackExp}>
                        {currentCheck.explanation || currentCheck.expectedLabel}
                      </Text>
                    </View>
                  ) : null}

                  {/* Bottom Center Action Row: Back to Rounds | Submit / Next Question */}
                  <View style={styles.centerBottomRow}>
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => setAllRoundsOpen(true)}
                      style={styles.backRoundsBtn}
                    >
                      <Text style={styles.backRoundsTxt}>
                        ← {t('Back to Rounds', 'சுற்றுகள்')}
                      </Text>
                    </Pressable>

                    {!currentCheck ? (
                      <Pressable
                        accessibilityRole="button"
                        onPress={() => handleCheckCurrentQuestion()}
                        style={({ pressed }) => [styles.submitPrimaryBtn, pressed && styles.btnPressed]}
                      >
                        <Text style={styles.submitPrimaryTxt}>
                          ✓ {t('Submit Answer', 'சமர்ப்பி')}
                        </Text>
                      </Pressable>
                    ) : !isLastQuestion ? (
                      <Pressable
                        accessibilityRole="button"
                        onPress={() => {
                          setError(null);
                          setCurrentQIdx((q) => Math.min(totalQ - 1, q + 1));
                        }}
                        style={({ pressed }) => [styles.nextPurpleBtn, pressed && styles.btnPressed]}
                      >
                        <Text style={styles.nextPurpleTxt}>
                          {t('Next Question', 'அடுத்த கேள்வி')} →
                        </Text>
                      </Pressable>
                    ) : (
                      <Pressable
                        accessibilityRole="button"
                        disabled={submitting}
                        onPress={() => void handleSubmitRound()}
                        style={({ pressed }) => [styles.finishGreenBtn, pressed && styles.btnPressed]}
                      >
                        <Text style={styles.nextPurpleTxt}>
                          {submitting
                            ? t('Saving...', 'சேமிக்கிறது...')
                            : t('🏆 Complete Round', '🏆 சுற்றை முடி')}
                        </Text>
                      </Pressable>
                    )}
                  </View>
                </>
              ) : (
                /* Guided Speaking / Pronunciation Prompt Stage (Mic + Educational Example Audio) */
                <View style={styles.questionPromptBox}>
                  <Text style={styles.questionPromptText}>🎙️ {promptTxt}</Text>
                  {targetTxt ? (
                    <View style={styles.targetBox}>
                      <Text style={styles.targetLabel}>
                        {moduleKey === 'pronunciation'
                          ? t('Say aloud clearly:', 'தெளிவாகச் சொல்லவும்:')
                          : t('Model Sentence:', 'மாதிரி வாக்கியம்:')}
                      </Text>
                      <Text style={styles.targetText}>"{targetTxt}"</Text>
                      <Pressable
                        accessibilityRole="button"
                        onPress={() => speakText(targetTxt, { rate: 0.9, ignoreMute: true })}
                        style={styles.audioPlayBtn}
                      >
                        <Text style={styles.audioPlayBtnText}>
                          🔊 {t('Hear Example Audio', 'மாதிரி ஒலி கேள்')}
                        </Text>
                      </Pressable>
                    </View>
                  ) : null}

                  <View style={styles.micRow}>
                    <DinoButton
                      label={
                        recorder.phase === 'processing'
                          ? t('Checking voice...', 'சரிபார்க்கிறது...')
                          : recorder.isListeningOrRecording
                            ? t('⏹️ Done Speaking', '⏹️ முடிந்தது')
                            : t('🎙️ Speak Answer', '🎙️ பேசுங்கள்')
                      }
                      variant={recorder.isListeningOrRecording ? 'secondary' : 'outline'}
                      disabled={recorder.phase === 'processing'}
                      onPress={handleStartMic}
                    />
                    {recorder.hasSavedRecording ? (
                      <DinoButton
                        label={recorder.isReplaying ? t('⏹️ Stop', '⏹️ நிறுத்து') : t('▶️ Replay', '▶️ கேள்')}
                        variant="outline"
                        onPress={recorder.toggleReplay}
                      />
                    ) : null}
                  </View>
                  {micNotice || recorder.notice ? (
                    <Text style={styles.micWarn}>{micNotice || recorder.notice}</Text>
                  ) : null}

                  <TextInput
                    style={[styles.textAnsInput, { minHeight: 74 }]}
                    multiline
                    value={spokenText}
                    onChangeText={setSpokenText}
                    placeholder={t('Your spoken or typed response appears here...', 'உங்கள் பதில்...')}
                  />

                  <View style={styles.centerBottomRow}>
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => setAllRoundsOpen(true)}
                      style={styles.backRoundsBtn}
                    >
                      <Text style={styles.backRoundsTxt}>
                        ← {t('Back to Rounds', 'சுற்றுகள்')}
                      </Text>
                    </Pressable>

                    <Pressable
                      accessibilityRole="button"
                      disabled={submitting}
                      onPress={() => void handleSubmitRound()}
                      style={({ pressed }) => [styles.finishGreenBtn, pressed && styles.btnPressed]}
                    >
                      <Text style={styles.nextPurpleTxt}>
                        {submitting ? t('Checking...', 'சரிபார்க்கிறது...') : t('✓ Submit Round', '✓ சமர்ப்பி')}
                      </Text>
                    </Pressable>
                  </View>
                </View>
              )}
            </>
          ) : null}
        </View>

        {/* COLUMN 3: RIGHT PROGRESS RING & ROUND REWARDS */}
        {currentRoundObj ? (
          <View style={[styles.rightWidgetsCol, !isDesktop && styles.rightWidgetsRow]}>
            <View style={styles.rightCard}>
              <Text style={styles.rightCardHeading}>
                📊 {t('Your Progress', 'உங்கள் முன்னேற்றம்')}
              </Text>
              <DinoCircularProgressRing
                percent={progressPct}
                color="#22C55E"
                trackColor="#DCFCE7"
                centerLabel={`${progressPct}%`}
                size={84}
              />
              <Text style={styles.rightProgCaption}>
                {answeredCount} / {totalQ}{' '}
                {t('Questions Completed', 'கேள்விகள் முடிந்தன')}
              </Text>
            </View>

            <View style={styles.rightCard}>
              <Text style={styles.rightCardHeading}>
                🎁 {t('Round Rewards', 'சுற்று வெகுமதிகள்')}
              </Text>
              <View style={styles.rightRewardsPair}>
                <View style={styles.rightRewardBox}>
                  <Text style={styles.rewardMiniEmoji}>⭐</Text>
                  <Text style={styles.rightRewardVal}>+{currentRoundObj.xp_reward} XP</Text>
                </View>
                <View style={styles.rightRewardBox}>
                  <Text style={styles.rewardMiniEmoji}>🪙</Text>
                  <Text style={styles.rightRewardVal}>+{currentRoundObj.coins_reward}</Text>
                  <Text style={styles.rewardMiniLbl}>
                    {t('Dino Coins', 'நாணயங்கள்')}
                  </Text>
                </View>
              </View>
            </View>
          </View>
        ) : null}
      </View>

      {/* Modal Picker: All Published & Predefined Rounds (1 - 100) */}
      <Modal
        visible={allRoundsOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setAllRoundsOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.centerTopRow}>
              <Text style={styles.centerTitle}>
                📋 {t(moduleTitle, moduleTamilTitle || moduleTitle)} ({rounds.length}{' '}
                {t('Published', 'வெளியிடப்பட்டவை')})
              </Text>
              <DinoButton
                label={t('✕ Close', '✕ மூடு')}
                variant="outline"
                onPress={() => setAllRoundsOpen(false)}
              />
            </View>
            <ScrollView style={{ maxHeight: 440 }} contentContainerStyle={styles.allRoundsGrid}>
              {Array.from({ length: Math.max(100, rounds.length) }).map((_, i) => {
                const rn = i + 1;
                const found = rounds.find((r) => r.round_number === rn);
                const isUnpub = !found;
                const isDone = found?.status === 'completed';
                const isLocked = found?.status === 'locked';
                const isCurrent = currentRoundObj?.round_number === rn;
                return (
                  <Pressable
                    key={rn}
                    disabled={isUnpub}
                    onPress={() => {
                      if (found) openRound(found);
                    }}
                    style={[
                      styles.allTile,
                      isDone && styles.tileDone,
                      isCurrent && !isDone && styles.tileCurrent,
                      isLocked && styles.tileLocked,
                      isUnpub && styles.tileDraftSoon,
                    ]}
                  >
                    <Text style={styles.allTileNum}>R{rn}</Text>
                    <Text style={styles.allTileIcon}>
                      {isUnpub ? '⏳' : isDone ? '⭐' : isLocked ? '🔒' : '▶'}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  centerBox: { padding: 32, alignItems: 'center', justifyContent: 'center' },
  workspaceRoot: { gap: 14, width: '100%' },
  errorBox: { backgroundColor: '#FEF2F2', borderColor: '#FCA5A5', borderWidth: 1, borderRadius: radii.md, padding: 10 },
  errorText: { fontSize: 13, color: '#991B1B', fontWeight: '700' },
  btnPressed: { opacity: 0.88 },

  threeColRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 14,
    width: '100%',
  },
  threeColStack: {
    flexDirection: 'column',
  },

  // Left Rounds Rail
  roundsRailCard: {
    width: 210,
    backgroundColor: 'rgba(255,255,255,0.95)',
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: '#DCFCE7',
    padding: 12,
    gap: 10,
    ...cardShadow,
  },
  roundsRailCompact: {
    width: '100%',
  },
  railHeader: { fontSize: 15, fontWeight: '900', color: '#0F172A' },
  railList: { gap: 7 },
  railBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: radii.md,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    backgroundColor: '#F8FAFC',
  },
  railBtnDone: { backgroundColor: '#16A34A', borderColor: '#15803D' },
  railBtnActive: { backgroundColor: '#EDE9FE', borderColor: '#8B5CF6' },
  railBtnLocked: { backgroundColor: '#F1F5F9', borderColor: '#E2E8F0', opacity: 0.78 },
  railBtnText: { fontSize: 13.5, fontWeight: '800', color: '#1E293B' },
  railBtnDoneText: { color: '#FFFFFF' },
  railBtnActiveText: { color: '#4C1D95' },
  railBtnLockedText: { color: '#64748B' },
  railStatusIcon: { fontSize: 13.5 },
  allRoundsBtn: {
    backgroundColor: '#EDE9FE',
    borderRadius: radii.md,
    borderWidth: 1.5,
    borderColor: '#C4B5FD',
    paddingVertical: 9,
    paddingHorizontal: 10,
    alignItems: 'center',
  },
  allRoundsBtnTxt: { fontSize: 12.5, fontWeight: '800', color: '#4C1D95' },

  // Center Active Stage
  centerStageCard: {
    flex: 1,
    minWidth: 0,
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    padding: 16,
    gap: 14,
    ...cardShadow,
  },
  centerTopRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  centerTitle: { fontSize: 16.5, fontWeight: '900', color: '#0F172A' },
  questionCounterTxt: { fontSize: 13, fontWeight: '800', color: '#475569' },

  dotsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
  },
  dotConnector: {
    flex: 1,
    maxWidth: 36,
    height: 3,
    backgroundColor: '#E2E8F0',
  },
  dotConnectorDone: { backgroundColor: '#22C55E' },
  stepDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepDotDone: { backgroundColor: '#16A34A' },
  stepDotCurrent: { backgroundColor: '#22C55E', borderWidth: 2, borderColor: '#BBF7D0' },
  stepDotTxt: { fontSize: 11, fontWeight: '900', color: '#64748B' },

  questionPromptBox: {
    backgroundColor: '#FFF7ED',
    borderWidth: 1.5,
    borderColor: '#FED7AA',
    borderRadius: 16,
    padding: 14,
    gap: 10,
  },
  questionPromptText: { fontSize: 16, fontWeight: '800', color: '#0F172A', lineHeight: 23 },
  hintTxt: { fontSize: 12.5, color: '#475569', fontWeight: '600' },
  tileAnswerTray: {
    minHeight: 54,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: '#86EFAC',
    borderRadius: 14,
    padding: 10,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  tileTrayPlaceholder: { fontSize: 13.5, color: '#94A3B8', fontWeight: '700' },
  tilePlacedChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#16A34A',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  tilePlacedTxt: { fontSize: 15, fontWeight: '900', color: '#FFFFFF' },
  tileRemoveX: { fontSize: 14, fontWeight: '900', color: '#DCFCE7' },
  tilePoolWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  letterTileBtn: {
    minWidth: 42,
    height: 44,
    paddingHorizontal: 10,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: '#F59E0B',
    alignItems: 'center',
    justifyContent: 'center',
    ...cardShadow,
  },
  wordTileBtn: {
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: '#3B82F6',
    alignItems: 'center',
    justifyContent: 'center',
    ...cardShadow,
  },
  tileBtnUsed: { opacity: 0.35, borderColor: '#CBD5E1', backgroundColor: '#F1F5F9' },
  tileBtnTxt: { fontSize: 15, fontWeight: '900', color: '#0F172A' },
  tileBtnTxtUsed: { color: '#94A3B8' },
  tileClearBtn: {
    backgroundColor: '#FEF2F2',
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#FECACA',
    paddingHorizontal: 11,
    paddingVertical: 5,
  },
  tileClearTxt: { fontSize: 12, fontWeight: '800', color: '#DC2626' },

  optionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 10,
  },
  optCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  optCardSelected: { backgroundColor: '#EDE9FE', borderColor: '#7C3AED' },
  optCardCorrect: { backgroundColor: '#DCFCE7', borderColor: '#16A34A' },
  optCardWrong: { backgroundColor: '#FEE2E2', borderColor: '#EF4444' },
  optLetterBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  optLetterSelected: { backgroundColor: '#7C3AED' },
  optLetterCorrect: { backgroundColor: '#16A34A' },
  optLetterWrong: { backgroundColor: '#DC2626' },
  optLetterTxt: { fontSize: 13, fontWeight: '900', color: '#334155' },
  optLabelTxt: { flex: 1, fontSize: 14.5, fontWeight: '800', color: '#0F172A' },
  optCheckMark: { fontSize: 15 },

  feedbackPillBox: {
    borderRadius: 14,
    borderWidth: 1.5,
    padding: 12,
    gap: 4,
  },
  feedbackPass: { backgroundColor: '#ECFDF5', borderColor: '#34D399' },
  feedbackFail: { backgroundColor: '#FEF2F2', borderColor: '#FCA5A5' },
  feedbackLead: { fontSize: 14, fontWeight: '900' },
  feedbackExp: { fontSize: 13, color: '#1E293B', fontWeight: '600' },

  centerBottomRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
    marginTop: 4,
    marginBottom: 8,
  },
  backRoundsBtn: {
    backgroundColor: '#F1F5F9',
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  backRoundsTxt: { fontSize: 13.5, fontWeight: '800', color: '#334155' },
  submitPrimaryBtn: {
    backgroundColor: '#16A34A',
    borderRadius: 999,
    paddingHorizontal: 20,
    paddingVertical: 11,
  },
  submitPrimaryTxt: { fontSize: 14, fontWeight: '900', color: '#FFFFFF' },
  nextPurpleBtn: {
    backgroundColor: '#7C3AED',
    borderRadius: 999,
    paddingHorizontal: 22,
    paddingVertical: 11,
  },
  finishGreenBtn: {
    backgroundColor: '#16A34A',
    borderRadius: 999,
    paddingHorizontal: 22,
    paddingVertical: 11,
  },
  nextPurpleTxt: { fontSize: 14, fontWeight: '900', color: '#FFFFFF' },
  mobilePageWrap: { gap: 10, width: '100%' },
  mobileTitleBannerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 4,
  },
  mobileModuleTitle: { fontSize: 20, fontWeight: '900', color: '#14532D' },
  mobileModuleSub: { fontSize: 12, fontWeight: '800', color: '#15803D', marginTop: 2 },
  roundsRailCardCompact: {
    width: '100%',
    backgroundColor: 'rgba(255,255,255,0.97)',
    borderRadius: 20,
    borderWidth: 2,
    borderColor: '#DCFCE7',
    padding: 14,
    gap: 10,
    ...cardShadow,
  },
  mobileRoundBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    backgroundColor: '#15803D',
    borderRadius: 999,
    paddingVertical: 7,
    paddingHorizontal: 14,
  },
  mobileRoundBarTitle: { flex: 1, minWidth: 0, color: '#FFFFFF', fontWeight: '900', fontSize: 13 },
  mobileRoundBarCounter: { color: '#FEF08A', fontWeight: '900', fontSize: 13, flexShrink: 0 },
  listeningCard: {
    backgroundColor: '#FFFBEB',
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: '#FDE68A',
    padding: 12,
    gap: 8,
  },
  listeningLead: { fontSize: 13, fontWeight: '800', color: '#78350F' },
  listeningPlayerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderWidth: 1.5,
    borderColor: '#BBF7D0',
  },
  listenPlayCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#16A34A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  listenPlayIcon: { color: '#FFFFFF', fontSize: 14, fontWeight: '900' },
  listenTrackWrap: { flex: 1, minWidth: 60, gap: 3 },
  listenTrackBg: {
    height: 7,
    borderRadius: 4,
    backgroundColor: '#DCFCE7',
    overflow: 'hidden',
  },
  listenTrackFill: { height: '100%', backgroundColor: '#16A34A', borderRadius: 4 },
  listenTimeTxt: { fontSize: 11.5, fontWeight: '800', color: '#334155' },
  listenSpeedPill: {
    backgroundColor: '#ECFDF5',
    borderRadius: 999,
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderWidth: 1,
    borderColor: '#86EFAC',
  },
  listenSpeedTxt: { fontSize: 11.5, fontWeight: '900', color: '#15803D' },
  listenReplayCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  listenReplayIcon: { fontSize: 14, fontWeight: '900', color: '#1E293B' },
  mobileGreenHeaderBar: {
    backgroundColor: '#15803D',
    borderRadius: radii.lg,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    ...cardShadow,
  },
  mobileHeaderBackRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    minWidth: 0,
  },
  mobileHeaderBackArrow: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '900',
  },
  mobileHeaderTitle: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '900',
    flex: 1,
  },
  mobileHeaderTrophyPill: {
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  mobileHeaderTrophyTxt: { fontSize: 16 },
  refRoundHeaderCol: { gap: 6 },
  refRoundMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  refRoundTitleDark: { flex: 1, minWidth: 0, fontSize: 14, fontWeight: '900', color: '#0F172A' },
  refQCounterDark: { fontSize: 13.5, fontWeight: '900', color: '#15803D', flexShrink: 0 },
  refProgRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  refProgPctTxt: { fontSize: 11.5, fontWeight: '800', color: '#15803D' },
  refHintAccordion: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFBEB',
    borderRadius: radii.md,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderWidth: 1.5,
    borderColor: '#FDE68A',
  },
  refHintAccordionTxt: { fontSize: 13, fontWeight: '800', color: '#92400E' },
  refAccordionChevron: { fontSize: 14, fontWeight: '900', color: '#64748B' },
  refBottomRetryBtn: {
    flex: 0.85,
    minHeight: 44,
    borderRadius: radii.pill,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  refBottomRetryTxt: { fontSize: 13.5, fontWeight: '800', color: '#334155' },
  refBottomSubmitBtn: {
    flex: 1.4,
    minHeight: 44,
    borderRadius: radii.pill,
    backgroundColor: '#16A34A',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  refBottomSubmitTxt: { fontSize: 13.5, fontWeight: '900', color: '#FFFFFF' },
  hintChipBtn: {
    backgroundColor: '#FEF3C7',
    borderRadius: 999,
    paddingVertical: 7,
    paddingHorizontal: 14,
    borderWidth: 1.5,
    borderColor: '#F59E0B',
  },
  hintChipTxt: { fontSize: 12.5, fontWeight: '900', color: '#92400E' },
  hintInlineBox: {
    backgroundColor: '#FFFBEB',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#FDE68A',
    padding: 8,
  },
  btnDisabledSoft: { backgroundColor: '#86EFAC', opacity: 0.72 },
  mobileProgressFooter: { gap: 5, paddingTop: 6, borderTopWidth: 1, borderTopColor: '#E2E8F0' },
  progressTrackMobile: { height: 10, borderRadius: 5, backgroundColor: '#DCFCE7', overflow: 'hidden' },
  progressFillMobile: { height: '100%', backgroundColor: '#16A34A', borderRadius: 5 },

  // Right Progress & Rewards Rail
  rightWidgetsCol: {
    width: 215,
    gap: 12,
  },
  rightWidgetsRow: {
    width: '100%',
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 14,
  },
  rightCard: {
    flex: 1,
    minWidth: 180,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    padding: 14,
    alignItems: 'center',
    gap: 10,
    ...cardShadow,
  },
  rightCardHeading: { fontSize: 15, fontWeight: '900', color: '#0F172A' },
  rightProgCaption: { fontSize: 12.5, fontWeight: '700', color: '#475569', textAlign: 'center' },
  rightRewardsPair: { flexDirection: 'row', gap: 10, width: '100%', justifyContent: 'center' },
  rightRewardBox: {
    flex: 1,
    backgroundColor: '#FFFBEB',
    borderWidth: 1.5,
    borderColor: '#FDE68A',
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 6,
    alignItems: 'center',
    gap: 2,
  },
  rightRewardVal: { fontSize: 14, fontWeight: '900', color: '#0F172A' },

  // Shared Passage / Input / Mic
  passageCard: {
    backgroundColor: '#F0FDF4',
    borderColor: '#86EFAC',
    borderWidth: 1.5,
    borderRadius: radii.lg,
    padding: 12,
    gap: 8,
  },
  passageTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  passageLabel: { fontSize: 13.5, fontWeight: '800', color: '#166534' },
  passageBody: { fontSize: 14, color: '#0F172A', lineHeight: 22 },
  listenHint: { fontSize: 13, color: '#0369A1', fontStyle: 'italic' },
  audioPlayBtn: { backgroundColor: '#DBEAFE', borderRadius: radii.pill, paddingHorizontal: 12, paddingVertical: 6, alignSelf: 'flex-start' },
  audioPlayBtnText: { fontSize: 12.5, fontWeight: '800', color: '#1E40AF' },
  textAnsInput: {
    backgroundColor: '#FFFFFF',
    borderColor: '#CBD5E1',
    borderWidth: 1.5,
    borderRadius: radii.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#0F172A',
  },
  targetBox: { backgroundColor: '#FEFCE8', borderColor: '#FDE047', borderWidth: 1, borderRadius: radii.md, padding: 10, gap: 6 },
  targetLabel: { fontSize: 12, fontWeight: '800', color: '#854D0E' },
  targetText: { fontSize: 14, fontWeight: '700', color: '#0F172A' },
  micRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10 },
  micWarn: { fontSize: 12, color: '#B45309', fontWeight: '600', flex: 1 },

  // Round Completed Celebration Screen (Matching Reference Image 1)
  completedWrap: {
    gap: 16,
    width: '100%',
  },
  breadcrumbPill: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255,255,255,0.92)',
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  breadcrumbText: { fontSize: 13.5, fontWeight: '800', color: '#1E293B' },
  completedHeroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 20,
    width: '100%',
  },
  completedHeroCol: {
    flexDirection: 'column',
    alignItems: 'center',
  },
  completedMascotBox: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    padding: 8,
  },
  trophyTagPill: {
    marginTop: 6,
    backgroundColor: '#FEF3C7',
    borderWidth: 2,
    borderColor: '#F59E0B',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  trophyTagTxt: { fontSize: 22 },
  completedRightCol: {
    flex: 1,
    minWidth: 0,
    width: '100%',
    gap: 12,
    alignItems: 'center',
  },
  purpleRibbon: {
    backgroundColor: '#7C3AED',
    paddingHorizontal: 28,
    paddingVertical: 10,
    borderRadius: 999,
    borderWidth: 2,
    borderColor: '#DDD6FE',
    ...cardShadow,
  },
  purpleRibbonTxt: { fontSize: 22, fontWeight: '900', color: '#FFFFFF' },
  greatJobHeading: { fontSize: 24, fontWeight: '900', color: '#0F172A', textAlign: 'center' },
  greatJobSub: { fontSize: 14.5, fontWeight: '700', color: '#334155', textAlign: 'center' },
  scoreSummaryCard: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEFCE8',
    borderWidth: 2,
    borderColor: '#FDE68A',
    borderRadius: 20,
    paddingVertical: 14,
    paddingHorizontal: 12,
    ...cardShadow,
  },
  scoreStatCol: { flex: 1, alignItems: 'center', gap: 4 },
  scoreStatDivider: { width: 1.5, height: 54, backgroundColor: '#E2E8F0' },
  statIconCircle: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  statIconTxt: { fontSize: 17 },
  statLabelDark: { fontSize: 12.5, fontWeight: '800', color: '#334155', textAlign: 'center' },
  statBigNum: { fontSize: 22, fontWeight: '900' },

  rewardsEarnedCard: {
    width: '100%',
    backgroundColor: '#F5F3FF',
    borderWidth: 2,
    borderColor: '#DDD6FE',
    borderRadius: 20,
    padding: 14,
    gap: 10,
    ...cardShadow,
  },
  rewardsEarnedTitle: { fontSize: 16, fontWeight: '900', color: '#4C1D95', textAlign: 'center' },
  rewardsRowWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, alignItems: 'center' },
  rewardTileMini: {
    minWidth: 96,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#E9D5FF',
    borderRadius: 14,
    padding: 10,
    alignItems: 'center',
    gap: 2,
  },
  rewardMiniEmoji: { fontSize: 22 },
  rewardMiniNum: { fontSize: 18, fontWeight: '900' },
  rewardMiniLbl: { fontSize: 11.5, fontWeight: '700', color: '#475569' },
  levelProgBox: {
    flex: 1,
    minWidth: 190,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#E9D5FF',
    borderRadius: 14,
    padding: 10,
    gap: 6,
  },
  levelProgTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 6 },
  levelBadgeMini: { backgroundColor: '#7C3AED', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 },
  levelBadgeMiniTxt: { fontSize: 11, fontWeight: '800', color: '#FFFFFF' },
  nextRoundPctTxt: { fontSize: 12, fontWeight: '800', color: '#334155' },
  levelBarTrack: { height: 10, backgroundColor: '#DBEAFE', borderRadius: 999, overflow: 'hidden' },
  levelBarFill: { height: '100%', backgroundColor: '#16A34A', borderRadius: 999 },
  levelProgSub: { fontSize: 11.5, fontWeight: '700', color: '#64748B' },
  finalMilestoneBox: {
    width: '100%',
    backgroundColor: '#FEF3C7',
    borderWidth: 1.5,
    borderColor: '#F59E0B',
    borderRadius: 14,
    padding: 10,
  },
  finalMilestoneTxt: { fontSize: 13, fontWeight: '800', color: '#92400E', textAlign: 'center' },

  completedButtonsRow: {
    width: '100%',
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 10,
    marginTop: 4,
  },
  refBtn: {
    minWidth: 118,
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 999,
    borderWidth: 2,
    alignItems: 'center',
    ...cardShadow,
  },
  refBtnHome: { backgroundColor: '#DBEAFE', borderColor: '#93C5FD' },
  refBtnBack: { backgroundColor: '#EDE9FE', borderColor: '#C4B5FD' },
  refBtnRetry: { backgroundColor: '#FEF3C7', borderColor: '#FCD34D' },
  refBtnNext: { backgroundColor: '#16A34A', borderColor: '#86EFAC' },
  refBtnDarkTxt: { fontSize: 14, fontWeight: '900', color: '#0F172A' },
  refBtnWhiteTxt: { fontSize: 14, fontWeight: '900', color: '#FFFFFF' },

  // All 1-100 Rounds Modal Picker
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.58)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  modalCard: {
    width: '100%',
    maxWidth: 720,
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 16,
    gap: 12,
    borderWidth: 2,
    borderColor: '#86EFAC',
  },
  allRoundsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingVertical: 6,
  },
  allTile: {
    width: 60,
    height: 54,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  tileDone: { backgroundColor: '#DCFCE7', borderColor: '#16A34A' },
  tileCurrent: { backgroundColor: '#EDE9FE', borderColor: '#7C3AED' },
  tileLocked: { backgroundColor: '#F1F5F9', borderColor: '#CBD5E1' },
  tileDraftSoon: { backgroundColor: '#F8FAFC', borderColor: '#E2E8F0', opacity: 0.55 },
  allTileNum: { fontSize: 12, fontWeight: '900', color: '#0F172A' },
  allTileIcon: { fontSize: 13 },
});
