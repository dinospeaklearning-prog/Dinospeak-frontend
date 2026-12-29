import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useResponsive } from '../hooks/useResponsive';
import { useAdBusyGuard } from './ads/DinoAdvertisementContext';
import { useLanguage } from '../theme/LanguageContext';
import { useRegisterBackStep } from '../theme/NavigationHistoryContext';
import { EquippedAccessory, useStudentAuth } from '../theme/StudentAuthContext';
import { cardShadow, radii } from '../theme/tokens';
import {
  ControlledTtsPlayer,
  playControlledTtsAudio,
  stopSpeaking,
} from '../utils/speechSupport';
import { getTopicIllustrationSvgUri } from '../utils/topicIllustrationSvg';
import {
  DinoModuleRoundSelector,
  formatRoundCardText,
} from './DinoModuleRoundSelector';
import { DinoRoundCompletionCard } from './DinoRoundCompletionCard';
import { StudentModuleRoundItem } from './DinoModuleRoundsRunner';
import { TalkingDinoAvatar } from './TalkingDinoAvatar';

interface ListeningQuestionItem {
  id?: string;
  question: string;
  options: string[];
  option_emojis?: string[];
  correct_option_index: number;
  explanation?: string;
}

interface QuestionFeedback {
  answered: boolean;
  correct: boolean;
  expectedLabel: string;
  explanation: string;
}

interface RoundSubmitResult {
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

export interface DinoListeningPracticeModuleProps {
  apiUrl: string;
  studentFirstName?: string;
  initialRoundNumber?: number | null;
  equippedAccessories?: EquippedAccessory[];
  onProgressUpdated?: () => void;
  onBackToDashboard?: () => void;
}

function fmtAudioTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const mm = Math.floor(s / 60);
  const ss = s % 60;
  return `${mm < 10 ? '0' : ''}${mm}:${ss < 10 ? '0' : ''}${ss}`;
}

export function DinoListeningPracticeModule({
  apiUrl,
  studentFirstName = 'Student',
  initialRoundNumber = null,
  equippedAccessories = [],
  onProgressUpdated,
  onBackToDashboard,
}: DinoListeningPracticeModuleProps) {
  const { width } = useResponsive();
  const { t } = useLanguage();
  const { sessionToken, student, refreshProfile, handleUnauthorized } = useStudentAuth();

  const isDesktop = width >= 960;
  const displayName =
    studentFirstName || student?.fullName?.trim().split(/\s+/)[0] || 'Student';

  const [rounds, setRounds] = useState<StudentModuleRoundItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeRound, setActiveRound] = useState<StudentModuleRoundItem | null>(null);
  const [mobileStep, setMobileStep] = useState<'rounds' | 'activity'>('rounds');

  useRegisterBackStep(
    mobileStep === 'activity',
    'listening-activity',
    () => setMobileStep('rounds'),
  );

  const [currentQIdx, setCurrentQIdx] = useState(0);
  const [selectedByQ, setSelectedByQ] = useState<Record<number, number>>({});
  const [checkedByQ, setCheckedByQ] = useState<Record<number, QuestionFeedback>>({});
  const [submitting, setSubmitting] = useState(false);
  const [roundResult, setRoundResult] = useState<RoundSubmitResult | null>(null);

  // Real Audio Playback State (Slow vs Normal teacher voice)
  const [speedMode, setSpeedMode] = useState<'slow' | 'normal'>('normal');
  const [isPlaying, setIsPlaying] = useState(false);
  const [audioCurrentSec, setAudioCurrentSec] = useState(0);
  const [audioDurationSec, setAudioDurationSec] = useState(12);
  const playerRef = useRef<ControlledTtsPlayer | null>(null);
  useAdBusyGuard('listening_practice_active', Boolean((activeRound && !roundResult) || isPlaying));

  const stopAudioPlayer = useCallback(() => {
    playerRef.current?.stop();
    playerRef.current = null;
    stopSpeaking();
    setIsPlaying(false);
  }, []);

  const loadRounds = useCallback(async () => {
    if (!sessionToken) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${apiUrl}/student/modules/listening/rounds`, {
        headers: { Authorization: `Bearer ${sessionToken}` },
      });
      if (res.status === 401) {
        handleUnauthorized();
        return;
      }
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(
          data?.error?.message ||
            data?.detail ||
            t('Could not load listening rounds.', 'கேட்டல் சுற்றுகளை ஏற்ற முடியவில்லை.')
        );
        return;
      }
      const list = (Array.isArray(data) ? data : []) as StudentModuleRoundItem[];
      setRounds(list);
      setActiveRound((prev) => {
        if (prev) return list.find((r) => r.round_number === prev.round_number) || prev;
        const pref = initialRoundNumber
          ? list.find((r) => r.round_number === initialRoundNumber && r.status !== 'locked')
          : null;
        return pref || list.find((r) => r.status === 'unlocked') || list[0] || null;
      });
    } catch {
      setError(t('Network error loading Listening Exercises.', 'கேட்டல் பயிற்சியை ஏற்றுவதில் பிழை.'));
    } finally {
      setLoading(false);
    }
  }, [apiUrl, sessionToken, initialRoundNumber, handleUnauthorized, t]);

  useEffect(() => {
    void loadRounds();
    return () => {
      stopAudioPlayer();
    };
  }, [loadRounds, stopAudioPlayer]);

  // Estimate duration initially when round or speed changes before audio metadata loads
  const storyText = String(
    activeRound?.content?.story ||
      activeRound?.content?.audio_script ||
      activeRound?.audio_text ||
      ''
  ).trim();
  const instructionText = String(
    activeRound?.content?.instruction ||
      t('Listen carefully to the audio clip, then answer each question.', 'ஒலியைக் கவனமாகக் கேட்டு ஒவ்வொரு கேள்விக்கும் பதிலளிக்கவும்.')
  );
  const questions = (Array.isArray(activeRound?.content?.items)
    ? activeRound?.content?.items
    : []) as ListeningQuestionItem[];
  const totalQ = Math.max(1, questions.length);
  const safeQIdx = Math.min(currentQIdx, totalQ - 1);
  const currentQ = questions[safeQIdx];
  const currentCheck = checkedByQ[safeQIdx];

  useEffect(() => {
    if (!storyText) return;
    const words = storyText.split(/\s+/).filter(Boolean).length;
    const rateFactor = speedMode === 'slow' ? 0.72 : 0.9;
    setAudioDurationSec(Math.max(4, Math.round((words * 0.5) / rateFactor)));
    setAudioCurrentSec(0);
    if (activeRound?.content?.narration_speed === 'slow') {
      setSpeedMode('slow');
    }
  }, [activeRound?.round_number, storyText]);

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
    stopAudioPlayer();
    setError(null);
    setCurrentQIdx(0);
    setSelectedByQ({});
    setCheckedByQ({});
    setRoundResult(null);
    setAudioCurrentSec(0);
    setActiveRound(r);
    if (!isDesktop) {
      setMobileStep('activity');
    }
  }

  function startOrReplayNarration(targetSpeed = speedMode) {
    if (!storyText) return;
    stopAudioPlayer();
    setAudioCurrentSec(0);
    playerRef.current = playControlledTtsAudio(storyText, {
      lang: 'en',
      speedMode: targetSpeed,
      rate: targetSpeed === 'slow' ? 0.72 : 0.88,
      onReady: (dur) => setAudioDurationSec(Math.max(1, Math.round(dur))),
      onProgress: (cur, dur) => {
        setAudioCurrentSec(cur);
        if (dur > 0) setAudioDurationSec(dur);
      },
      onStateChange: (playing) => setIsPlaying(playing),
      onEnded: () => setIsPlaying(false),
      onError: () => setIsPlaying(false),
    });
  }

  function handlePlayPauseToggle() {
    if (!storyText) return;
    if (isPlaying) {
      playerRef.current?.pause();
      setIsPlaying(false);
      return;
    }
    if (playerRef.current && audioCurrentSec > 0 && audioCurrentSec < audioDurationSec - 0.5) {
      void playerRef.current.resume();
      setIsPlaying(true);
      return;
    }
    startOrReplayNarration(speedMode);
  }

  function handleSwitchSpeed(nextSpeed: 'slow' | 'normal') {
    setSpeedMode(nextSpeed);
    if (isPlaying) {
      startOrReplayNarration(nextSpeed);
    }
  }

  function handlePickOption(optIdx: number) {
    if (!currentQ || currentCheck) return;
    setError(null);
    setSelectedByQ((prev) => ({ ...prev, [safeQIdx]: optIdx }));
    const correctIdx = Number(currentQ.correct_option_index ?? 0);
    const isOk = optIdx === correctIdx;
    setCheckedByQ((prev) => ({
      ...prev,
      [safeQIdx]: {
        answered: true,
        correct: isOk,
        expectedLabel: currentQ.options[correctIdx] ?? '',
        explanation: String(currentQ.explanation || activeRound?.explanation || ''),
      },
    }));
  }

  async function handleFinishRound() {
    if (!activeRound || !sessionToken || submitting) return;
    stopAudioPlayer();
    setError(null);
    setSubmitting(true);
    try {
      const selectedArr = questions.map((_, i) => selectedByQ[i] ?? -1);
      const ansArr = questions.map((q, i) => {
        const picked = selectedByQ[i];
        return typeof picked === 'number' && q.options[picked] ? q.options[picked] : '';
      });
      const res = await fetch(
        `${apiUrl}/student/modules/listening/rounds/${activeRound.round_number}/submit`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${sessionToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            selected_indices: selectedArr,
            answers: ansArr,
            spoken_text: '',
          }),
        }
      );
      if (res.status === 401) {
        handleUnauthorized();
        return;
      }
      const data = await res.json().catch(() => null);
      if (!res.ok || !data) {
        setError(
          data?.error?.message ||
            data?.detail ||
            t('Could not submit listening round.', 'கேட்டல் சுற்றைச் சேமிக்க முடியவில்லை.')
        );
        return;
      }
      await loadRounds();
      await refreshProfile(apiUrl);
      setRoundResult(data as RoundSubmitResult);
      onProgressUpdated?.();
    } catch {
      setError(t('Network error saving listening round.', 'சுற்றைச் சேமிப்பதில் பிழை.'));
    } finally {
      setSubmitting(false);
    }
  }

  const completedRoundsCount = rounds.filter((r) => r.status === 'completed').length;
  const listeningProgressPct = rounds.length
    ? Math.round((completedRoundsCount / rounds.length) * 100)
    : 0;
  const answeredCount = Object.values(checkedByQ).filter((c) => c.answered).length;
  const qProgPct = Math.round((answeredCount / totalQ) * 100);
  const audioProgPct =
    audioDurationSec > 0
      ? Math.min(100, Math.round((audioCurrentSec / audioDurationSec) * 100))
      : 0;

  if (loading && rounds.length === 0) {
    return (
      <View style={styles.loadingCard}>
        <ActivityIndicator size="large" color="#16A34A" />
        <Text style={styles.loadingTxt}>
          {t('Loading Listening Exercises...', 'கேட்டல் பயிற்சிகள் ஏற்றப்படுகிறது...')}
        </Text>
      </View>
    );
  }

  if (roundResult && activeRound) {
    const correctCnt = roundResult.item_feedback.filter((f) => f.correct).length;
    const totalCnt = Math.max(1, roundResult.item_feedback.length);
    const wrongCnt = Math.max(0, totalCnt - correctCnt);
    const nextRoundObj = rounds.find((r) => r.round_number === activeRound.round_number + 1);
    const roundMeta = formatRoundCardText(activeRound);

    return (
      <DinoRoundCompletionCard
        moduleTitleEn="Listening Exercises"
        moduleTitleTa="கேட்டல் பயிற்சிகள்"
        moduleProgressLabelEn="Listening Progress"
        moduleProgressLabelTa="கேட்டல் முன்னேற்றம்"
        roundNumber={roundResult.round_number}
        roundTopicTitle={roundMeta.topicTitle}
        studentFirstName={displayName}
        equippedAccessories={equippedAccessories}
        passed={roundResult.passed}
        correctCount={correctCnt}
        incorrectCount={wrongCnt}
        totalCount={totalCnt}
        scorePercent={roundResult.score_percent}
        xpEarned={roundResult.xp_earned}
        coinsEarned={roundResult.coins_earned}
        feedbackMessage={roundResult.feedback_message}
        completedRoundsCount={completedRoundsCount}
        totalPublishedRounds={rounds.length}
        nextRound={nextRoundObj ?? null}
        nextRoundUnlockedNumber={roundResult.next_round_unlocked}
        onBackToDashboard={
          onBackToDashboard
            ? () => {
                stopAudioPlayer();
                onBackToDashboard();
              }
            : undefined
        }
        onBackToRounds={() => {
          setRoundResult(null);
          setMobileStep('rounds');
        }}
        onRetryRound={() => openRound(activeRound)}
        onNextRound={nextRoundObj ? () => openRound(nextRoundObj) : undefined}
      />
    );
  }

  const roundMeta = activeRound ? formatRoundCardText(activeRound) : null;
  const illustrationUri = activeRound
    ? getTopicIllustrationSvgUri(
        `${activeRound.title} ${String(activeRound.content?.topic || '')}`,
        String(activeRound.content?.topic_emoji || '🎧')
      )
    : '';

  const activityCard = activeRound && currentQ ? (
    <View style={[styles.stageCard, width < 420 && { padding: 12, gap: 11 }]}>
      {/* Round Header + Question Progress */}
      <View style={styles.stageTopRow}>
        <View style={styles.roundPill}>
          <Text numberOfLines={1} style={styles.roundPillTxt}>
            {roundMeta?.roundLabel} — {roundMeta?.topicTitle}
          </Text>
        </View>
        <Text style={styles.qCounterTxt}>
          {t(`Question ${safeQIdx + 1} of ${totalQ}`, `கேள்வி ${safeQIdx + 1} / ${totalQ}`)}
        </Text>
      </View>

      <View style={styles.progRow}>
        <View style={styles.progTrack}>
          <View style={[styles.progFill, { width: `${qProgPct}%` }]} />
        </View>
        <Text style={styles.progTxt}>
          {answeredCount}/{totalQ}
        </Text>
      </View>

      {/* Scene Illustration + Instruction + Compact Audio Player */}
      <View style={styles.audioHeroCard}>
        <View style={[styles.audioHeroTop, !isDesktop && styles.audioHeroStack]}>
          <Image
            source={{ uri: illustrationUri }}
            style={[styles.sceneImg, width < 420 && { width: 132, height: 80 }]}
            resizeMode="cover"
            accessibilityLabel={roundMeta?.topicTitle || 'Listening scene illustration'}
          />
          <View style={{ flex: 1, minWidth: 0, gap: 6 }}>
            <Text style={styles.listenInstrTitle}>
              🎧 {t('Listening Activity', 'கேட்டல் பயிற்சி')}
            </Text>
            <Text style={styles.listenInstrTxt}>{instructionText}</Text>

            {/* Speed Toggle: Slow vs Normal */}
            <View style={styles.speedSwitch}>
              <Pressable
                accessibilityRole="button"
                onPress={() => handleSwitchSpeed('slow')}
                style={[styles.speedOpt, speedMode === 'slow' && styles.speedOptActive]}
              >
                <Text style={[styles.speedOptTxt, speedMode === 'slow' && styles.speedOptTxtActive]}>
                  🐢 {t('Slow', 'மெதுவாக')}
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => handleSwitchSpeed('normal')}
                style={[styles.speedOpt, speedMode === 'normal' && styles.speedOptActive]}
              >
                <Text style={[styles.speedOptTxt, speedMode === 'normal' && styles.speedOptTxtActive]}>
                  🔊 {t('Normal', 'இயல்பு')}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>

        {/* Compact Player Bar with Play/Pause, Accurate Progress Bar & Replay */}
        <View style={styles.playerBar}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={isPlaying ? t('Pause audio', 'இடைநிறுத்து') : t('Play audio', 'இயக்கு')}
            onPress={handlePlayPauseToggle}
            style={({ pressed }) => [styles.playCircleBtn, pressed && styles.pressed]}
          >
            <Text style={styles.playCircleTxt}>{isPlaying ? '⏸' : '▶'}</Text>
          </Pressable>

          <View style={styles.playerTrackCol}>
            <View style={styles.playerTrackBg}>
              <View style={[styles.playerTrackFill, { width: `${audioProgPct}%` }]} />
            </View>
            <Text style={styles.playerTimeTxt}>
              {fmtAudioTime(audioCurrentSec)} / {fmtAudioTime(audioDurationSec)}
            </Text>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('Replay audio', 'மீண்டும் இயக்கு')}
            onPress={() => startOrReplayNarration(speedMode)}
            style={({ pressed }) => [styles.replayCircleBtn, pressed && styles.pressed]}
          >
            <Text style={styles.replayCircleTxt}>↻ {t('Replay', 'மீண்டும்')}</Text>
          </Pressable>
        </View>
      </View>

      {/* Single Comprehension Question */}
      <View style={styles.questionCard}>
        <Text style={styles.questionTxt}>
          {String(currentQ.question || '').replace(/^[❓❔]\s*/u, '')}
        </Text>
      </View>

      {/* Answer Options (Picture-Enhanced when option_emojis present) */}
      <View style={styles.optionsList}>
        {currentQ.options.map((opt, idx) => {
          const picked = selectedByQ[safeQIdx] === idx;
          const locked = Boolean(currentCheck);
          const correctIdx = Number(currentQ.correct_option_index ?? 0);
          const isCorrect = locked && idx === correctIdx;
          const isWrongPicked = locked && picked && !isCorrect;
          const picEmoji = currentQ.option_emojis?.[idx];

          return (
            <Pressable
              key={idx}
              accessibilityRole="button"
              disabled={locked}
              onPress={() => handlePickOption(idx)}
              style={({ pressed }) => [
                styles.optRowCard,
                picked && !locked && styles.optSelected,
                isCorrect && styles.optCorrect,
                isWrongPicked && styles.optWrong,
                pressed && !locked && styles.pressed,
              ]}
            >
              <View
                style={[
                  styles.optBadge,
                  isCorrect && styles.optBadgeCorrect,
                  isWrongPicked && styles.optBadgeWrong,
                ]}
              >
                <Text
                  style={[
                    styles.optBadgeTxt,
                    (isCorrect || isWrongPicked) && { color: '#FFFFFF' },
                  ]}
                >
                  {String.fromCharCode(65 + idx)}
                </Text>
              </View>

              {picEmoji ? (
                <View style={styles.optPictureChip}>
                  <Text style={styles.optPictureEmoji}>{picEmoji}</Text>
                </View>
              ) : null}

              <Text style={styles.optLabelTxt}>{opt}</Text>
              {isCorrect ? <Text style={styles.optStateIcon}>✅</Text> : null}
              {isWrongPicked ? <Text style={styles.optStateIcon}>❌</Text> : null}
            </Pressable>
          );
        })}
      </View>

      {/* Explanation Feedback + Progressive Navigation Footer */}
      {currentCheck ? (
        <>
          <View
            style={[
              styles.feedbackBox,
              currentCheck.correct ? styles.feedbackPass : styles.feedbackFail,
            ]}
          >
            <Text
              style={[
                styles.feedbackHeadTxt,
                { color: currentCheck.correct ? '#14532D' : '#991B1B' },
              ]}
            >
              {currentCheck.correct
                ? `✅ ${t('Correct Answer!', 'சரியான விடை!')}`
                : `💡 ${t('Correct Answer:', 'சரியான விடை:')} ${currentCheck.expectedLabel}`}
            </Text>
            {currentCheck.explanation ? (
              <Text style={styles.feedbackExpTxt}>{currentCheck.explanation}</Text>
            ) : null}
          </View>

          <View style={styles.bottomRow}>
            <Pressable
              accessibilityRole="button"
              onPress={() => openRound(activeRound)}
              style={({ pressed }) => [styles.retryBtn, pressed && styles.pressed]}
            >
              <Text style={styles.retryBtnTxt}>↻ {t('Restart Round', 'மீண்டும் தொடங்கு')}</Text>
            </Pressable>

            {safeQIdx < totalQ - 1 ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  setError(null);
                  setCurrentQIdx((q) => Math.min(totalQ - 1, q + 1));
                }}
                style={({ pressed }) => [styles.nextBtn, pressed && styles.pressed]}
              >
                <Text style={styles.nextBtnTxt}>{t('Next Question', 'அடுத்த கேள்வி')} →</Text>
              </Pressable>
            ) : (
              <Pressable
                accessibilityRole="button"
                disabled={submitting}
                onPress={() => void handleFinishRound()}
                style={({ pressed }) => [
                  styles.nextBtn,
                  submitting && styles.btnDisabledSoft,
                  pressed && !submitting && styles.pressed,
                ]}
              >
                <Text style={styles.nextBtnTxt}>
                  {submitting ? t('Saving...', 'சேமிக்கிறது...') : `🏆 ${t('Finish Round', 'சுற்றை முடி')}`}
                </Text>
              </Pressable>
            )}
          </View>
        </>
      ) : null}
    </View>
  ) : null;

  if (!isDesktop) {
    return (
      <View style={styles.mobileWrap}>
        {mobileStep === 'rounds' ? (
          <>
            <View style={styles.mobileBannerRow}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text numberOfLines={1} style={styles.mobileTitle}>
                  🎧 {t('Listening Exercises', 'கேட்டல் பயிற்சிகள்')}
                </Text>
                <Text numberOfLines={1} style={styles.mobileSub}>
                  {completedRoundsCount}/{rounds.length} {t('Rounds', 'சுற்றுகள்')} • {(student?.totalXp ?? 0).toLocaleString()} XP • 🪙 {student?.coinsBalance ?? 0}
                </Text>
              </View>
              <TalkingDinoAvatar
                size="xs"
                accessories={equippedAccessories}
                showControls={false}
                showSpeechBubble={false}
              />
            </View>
            {error ? <Text style={styles.errInline}>⚠️ {error}</Text> : null}
            <DinoModuleRoundSelector
              moduleTitleEn="Listening Exercises"
              moduleTitleTa="கேட்டல் பயிற்சிகள்"
              rounds={rounds}
              activeRoundNumber={activeRound?.round_number ?? null}
              onSelectRound={openRound}
            />
          </>
        ) : (
          <>
            <View style={styles.mobileGreenBar}>
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  stopAudioPlayer();
                  setMobileStep('rounds');
                }}
                style={styles.mobileBackBtn}
              >
                <Text style={styles.mobileBackTxt}>← {t('Rounds', 'சுற்றுகள்')}</Text>
              </Pressable>
              <Text numberOfLines={1} style={styles.mobileBarTitle}>
                🎧 {t('Listening Exercises', 'கேட்டல் பயிற்சிகள்')}
              </Text>
            </View>
            {error ? <Text style={styles.errInline}>⚠️ {error}</Text> : null}
            {activityCard}
          </>
        )}
      </View>
    );
  }

  return (
    <View style={styles.pageWrap}>
      {onBackToDashboard ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            stopAudioPlayer();
            onBackToDashboard();
          }}
          style={styles.breadcrumbPill}
        >
          <Text style={styles.breadcrumbTxt}>
            🏠 {t('Dashboard', 'டாஷ்போர்டு')} › {t('Listening Exercises', 'கேட்டல் பயிற்சிகள்')}
          </Text>
        </Pressable>
      ) : null}

      <View style={styles.topStatsStrip}>
        <View style={styles.topStatCell}>
          <Text style={styles.topStatVal}>{completedRoundsCount}/{rounds.length}</Text>
          <Text style={styles.topStatLbl}>{t('Rounds Completed', 'முடித்த சுற்றுகள்')}</Text>
        </View>
        <View style={styles.topStatDiv} />
        <View style={styles.topStatCell}>
          <Text style={styles.topStatVal}>{(student?.totalXp ?? 0).toLocaleString()}</Text>
          <Text style={styles.topStatLbl}>XP</Text>
        </View>
        <View style={styles.topStatDiv} />
        <View style={styles.topStatCell}>
          <Text style={styles.topStatVal}>{student?.coinsBalance ?? 0}</Text>
          <Text style={styles.topStatLbl}>{t('Dino Coins', 'நாணயங்கள்')}</Text>
        </View>
        <View style={styles.topStatDiv} />
        <View style={styles.topStatCell}>
          <Text style={styles.topStatVal}>{listeningProgressPct}%</Text>
          <Text style={styles.topStatLbl}>{t('Progress', 'முன்னேற்றம்')}</Text>
        </View>
      </View>

      {error ? <Text style={styles.errInline}>⚠️ {error}</Text> : null}

      <View style={styles.desktopCols}>
        <View style={styles.leftCol}>
          <DinoModuleRoundSelector
            moduleTitleEn="Listening Exercises"
            moduleTitleTa="கேட்டல் பயிற்சிகள்"
            rounds={rounds}
            activeRoundNumber={activeRound?.round_number ?? null}
            onSelectRound={openRound}
            compactLimit={6}
          />
          <View style={styles.mascotCorner}>
            <TalkingDinoAvatar
              size="md"
              accessories={equippedAccessories}
              showControls={false}
              showSpeechBubble={false}
            />
          </View>
        </View>
        <View style={styles.mainCol}>{activityCard}</View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  pageWrap: { width: '100%', gap: 14 },
  mobileWrap: { width: '100%', gap: 12 },
  loadingCard: { padding: 36, alignItems: 'center', gap: 10 },
  loadingTxt: { fontSize: 15, fontWeight: '800', color: '#065F46' },
  errInline: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FCA5A5',
    borderWidth: 1,
    borderRadius: radii.md,
    padding: 10,
    fontSize: 13,
    fontWeight: '700',
    color: '#991B1B',
  },
  breadcrumbPill: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255,255,255,0.9)',
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#BBF7D0',
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  breadcrumbTxt: { fontSize: 12.5, fontWeight: '800', color: '#065F46' },
  topStatsStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    backgroundColor: 'rgba(255,255,255,0.95)',
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: '#BBF7D0',
    paddingVertical: 10,
    paddingHorizontal: 14,
    ...cardShadow,
  },
  topStatCell: { alignItems: 'center', gap: 2 },
  topStatVal: { fontSize: 16, fontWeight: '900', color: '#064E3B' },
  topStatLbl: { fontSize: 11.5, fontWeight: '700', color: '#475569' },
  topStatDiv: { width: 1, height: 26, backgroundColor: '#DCFCE7' },
  desktopCols: { flexDirection: 'row', alignItems: 'flex-start', gap: 16, width: '100%' },
  leftCol: { width: 320, gap: 12 },
  mainCol: { flex: 1, minWidth: 0 },
  mascotCorner: { alignItems: 'center', paddingTop: 4 },
  mobileBannerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: 'rgba(255,255,255,0.95)',
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: '#BBF7D0',
    padding: 12,
  },
  mobileTitle: { fontSize: 17, fontWeight: '900', color: '#064E3B' },
  mobileSub: { fontSize: 12, fontWeight: '700', color: '#334155', marginTop: 2 },
  mobileGreenBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#15803D',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  mobileBackBtn: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  mobileBackTxt: { fontSize: 12.5, fontWeight: '800', color: '#FFFFFF' },
  mobileBarTitle: { flex: 1, fontSize: 15, fontWeight: '900', color: '#FFFFFF' },
  stageCard: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: '#BBF7D0',
    padding: 16,
    gap: 14,
    ...cardShadow,
  },
  stageTopRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  roundPill: { backgroundColor: '#DCFCE7', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5, maxWidth: '75%' },
  roundPillTxt: { fontSize: 13, fontWeight: '900', color: '#14532D' },
  qCounterTxt: { fontSize: 13, fontWeight: '900', color: '#15803D' },
  progRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  progTrack: { flex: 1, height: 8, borderRadius: 99, backgroundColor: '#DCFCE7', overflow: 'hidden' },
  progFill: { height: '100%', backgroundColor: '#16A34A', borderRadius: 99 },
  progTxt: { fontSize: 12, fontWeight: '800', color: '#475569' },
  audioHeroCard: {
    backgroundColor: '#F0FDF4',
    borderWidth: 1.5,
    borderColor: '#86EFAC',
    borderRadius: 18,
    padding: 14,
    gap: 12,
  },
  audioHeroTop: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  audioHeroStack: { flexDirection: 'column', alignItems: 'stretch' },
  sceneImg: { width: 156, height: 94, borderRadius: 14, alignSelf: 'center' },
  listenInstrTitle: { fontSize: 14.5, fontWeight: '900', color: '#064E3B' },
  listenInstrTxt: { fontSize: 13.5, fontWeight: '700', color: '#334155', lineHeight: 19 },
  speedSwitch: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    padding: 2,
    gap: 2,
  },
  speedOpt: { borderRadius: 999, paddingHorizontal: 11, paddingVertical: 5 },
  speedOptActive: { backgroundColor: '#16A34A' },
  speedOptTxt: { fontSize: 12, fontWeight: '800', color: '#475569' },
  speedOptTxtActive: { color: '#FFFFFF' },
  playerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: '#BBF7D0',
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  playCircleBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#16A34A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  playCircleTxt: { fontSize: 16, color: '#FFFFFF', fontWeight: '900' },
  playerTrackCol: { flex: 1, minWidth: 0, gap: 4 },
  playerTrackBg: { height: 7, borderRadius: 99, backgroundColor: '#DCFCE7', overflow: 'hidden' },
  playerTrackFill: { height: '100%', backgroundColor: '#16A34A', borderRadius: 99 },
  playerTimeTxt: { fontSize: 11.5, fontWeight: '800', color: '#475569' },
  replayCircleBtn: {
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#86EFAC',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  replayCircleTxt: { fontSize: 12.5, fontWeight: '800', color: '#15803D' },
  questionCard: {
    backgroundColor: '#FFFBEB',
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: '#FDE68A',
    padding: 14,
  },
  questionTxt: { fontSize: 16, fontWeight: '900', color: '#0F172A', lineHeight: 22 },
  optionsList: { gap: 10 },
  optRowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    padding: 12,
  },
  optSelected: { borderColor: '#16A34A', backgroundColor: '#F0FDF4' },
  optCorrect: { borderColor: '#16A34A', backgroundColor: '#DCFCE7' },
  optWrong: { borderColor: '#EF4444', backgroundColor: '#FEE2E2' },
  optBadge: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  optBadgeCorrect: { backgroundColor: '#16A34A' },
  optBadgeWrong: { backgroundColor: '#DC2626' },
  optBadgeTxt: { fontSize: 13, fontWeight: '900', color: '#334155' },
  optPictureChip: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#FEF3C7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  optPictureEmoji: { fontSize: 20 },
  optLabelTxt: { flex: 1, fontSize: 14.5, fontWeight: '800', color: '#0F172A' },
  optStateIcon: { fontSize: 16 },
  feedbackBox: { borderRadius: 16, borderWidth: 1.5, padding: 14, gap: 4 },
  feedbackPass: { backgroundColor: '#ECFDF5', borderColor: '#86EFAC' },
  feedbackFail: { backgroundColor: '#FEF2F2', borderColor: '#FCA5A5' },
  feedbackHeadTxt: { fontSize: 14.5, fontWeight: '900' },
  feedbackExpTxt: { fontSize: 13, fontWeight: '700', color: '#334155', lineHeight: 19 },
  bottomRow: { flexDirection: 'row', gap: 10, justifyContent: 'space-between', alignItems: 'center' },
  retryBtn: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    paddingVertical: 11,
    alignItems: 'center',
  },
  retryBtnTxt: { fontSize: 13.5, fontWeight: '800', color: '#334155' },
  nextBtn: {
    flex: 1.5,
    backgroundColor: '#16A34A',
    borderRadius: 999,
    paddingVertical: 12,
    alignItems: 'center',
  },
  nextBtnTxt: { fontSize: 14, fontWeight: '900', color: '#FFFFFF' },
  btnDisabledSoft: { opacity: 0.45 },
  pressed: { opacity: 0.88 },
  completedCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    borderWidth: 2,
    borderColor: '#86EFAC',
    padding: 20,
    ...cardShadow,
  },
  completedRow: { flexDirection: 'row', alignItems: 'center', gap: 20 },
  completedCol: { flexDirection: 'column' },
  completedMascotCol: { alignItems: 'center' },
  completedRightCol: { flex: 1, gap: 12, width: '100%' },
  emeraldRibbon: { alignSelf: 'flex-start', backgroundColor: '#DCFCE7', borderRadius: 999, paddingHorizontal: 14, paddingVertical: 5 },
  emeraldRibbonTxt: { fontSize: 13, fontWeight: '900', color: '#14532D' },
  greatJobTitle: { fontSize: 22, fontWeight: '900', color: '#064E3B' },
  greatJobSub: { fontSize: 14, fontWeight: '700', color: '#334155' },
  statsSummaryBox: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-around',
    backgroundColor: '#FFFBEB',
    borderRadius: 16,
    padding: 12,
    gap: 10,
  },
  statsColItem: { alignItems: 'center', gap: 2 },
  statSmallLbl: { fontSize: 12, fontWeight: '700', color: '#475569' },
  statValLarge: { fontSize: 16, fontWeight: '900' },
  statsDivider: { width: 1, backgroundColor: '#FDE68A' },
  completedBtnRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  actionBtnSoft: { backgroundColor: '#ECFDF5', borderRadius: 999, paddingHorizontal: 16, paddingVertical: 10 },
  actionBtnOutline: { backgroundColor: '#FFFFFF', borderRadius: 999, borderWidth: 1.5, borderColor: '#CBD5E1', paddingHorizontal: 16, paddingVertical: 10 },
  actionBtnGreen: { backgroundColor: '#16A34A', borderRadius: 999, paddingHorizontal: 18, paddingVertical: 10 },
  actionBtnDarkTxt: { fontSize: 13.5, fontWeight: '800', color: '#064E3B' },
  actionBtnWhiteTxt: { fontSize: 13.5, fontWeight: '900', color: '#FFFFFF' },
});
