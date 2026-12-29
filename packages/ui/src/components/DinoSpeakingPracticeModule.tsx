import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useAdaptiveSpeechRecorder } from '../hooks/useAdaptiveSpeechRecorder';
import { useAdBusyGuard } from './ads/DinoAdvertisementContext';
import { useResponsive } from '../hooks/useResponsive';
import { useLanguage } from '../theme/LanguageContext';
import { useRegisterBackStep } from '../theme/NavigationHistoryContext';
import { EquippedAccessory, useStudentAuth } from '../theme/StudentAuthContext';
import { cardShadow, radii } from '../theme/tokens';
import {
  speakText,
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

interface SpeakingExerciseItem {
  id?: string;
  topic?: string;
  prompt: string;
  instruction?: string;
  example_sentence?: string;
  keywords?: string[];
}

interface SpeakingEvalResult {
  accepted: boolean;
  score_percent: number;
  word_count: number;
  matched_keywords: string[];
  corrected_sentence: string;
  feedback_points: string[];
  grammar_tip: string;
  engine_source: string;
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

export interface DinoSpeakingPracticeModuleProps {
  apiUrl: string;
  studentFirstName?: string;
  initialRoundNumber?: number | null;
  equippedAccessories?: EquippedAccessory[];
  onProgressUpdated?: () => void;
  onBackToDashboard?: () => void;
}

function normalizeExercises(round: StudentModuleRoundItem | null): SpeakingExerciseItem[] {
  if (!round) return [];
  const rawItems = round.content?.items;
  if (Array.isArray(rawItems) && rawItems.length > 0) {
    return rawItems.map((it: any, idx: number) => ({
      id: String(it.id || `sp-${round.round_number}-${idx + 1}`),
      topic: String(it.topic || `Exercise ${idx + 1}`),
      prompt: String(it.prompt || round.description || 'Speak clearly in English.'),
      instruction: String(
        it.instruction || 'Answer aloud in 1–3 clear English sentences.'
      ),
      example_sentence: String(it.example_sentence || it.sample_answer || round.audio_text || ''),
      keywords: Array.isArray(it.keywords) ? it.keywords.map(String) : [],
    }));
  }
  return [
    {
      id: `sp-${round.round_number}-1`,
      topic: round.title,
      prompt: String(round.content?.prompt || round.description || round.title),
      instruction: 'Answer aloud in 1–3 clear English sentences.',
      example_sentence: String(round.content?.sample_answer || round.audio_text || ''),
      keywords: Array.isArray(round.content?.keywords) ? round.content.keywords.map(String) : [],
    },
  ];
}

function fmtDuration(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const mm = Math.floor(s / 60);
  const ss = s % 60;
  return `${mm < 10 ? '0' : ''}${mm}:${ss < 10 ? '0' : ''}${ss}`;
}

export function DinoSpeakingPracticeModule({
  apiUrl,
  studentFirstName = 'Student',
  initialRoundNumber = null,
  equippedAccessories = [],
  onProgressUpdated,
  onBackToDashboard,
}: DinoSpeakingPracticeModuleProps) {
  const { width } = useResponsive();
  const { mode, t } = useLanguage();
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
    'speaking-activity',
    () => setMobileStep('rounds'),
  );

  const [currentQIdx, setCurrentQIdx] = useState(0);
  const [answersByQ, setAnswersByQ] = useState<Record<number, string>>({});
  const [evalByQ, setEvalByQ] = useState<Record<number, SpeakingEvalResult>>({});
  const [recordedUrlsByQ, setRecordedUrlsByQ] = useState<Record<number, string>>({});
  const [recordedSecsByQ, setRecordedSecsByQ] = useState<Record<number, number>>({});
  const [sttFailStateByQ, setSttFailStateByQ] = useState<
    Record<number, { status: 'quota_exceeded' | 'unavailable'; message: string }>
  >({});
  const [checkingAnswer, setCheckingAnswer] = useState(false);
  const [submittingRound, setSubmittingRound] = useState(false);
  const [roundResult, setRoundResult] = useState<RoundSubmitResult | null>(null);
  const [showTextFallback, setShowTextFallback] = useState(false);
  const [showAdvancedMic, setShowAdvancedMic] = useState(false);
  useAdBusyGuard('speaking_practice_active', Boolean(activeRound && !roundResult));

  const exercises = normalizeExercises(activeRound);
  const totalQ = Math.max(1, exercises.length);
  const safeQIdx = Math.min(currentQIdx, totalQ - 1);
  const currentEx = exercises[safeQIdx];
  const currentText = answersByQ[safeQIdx] ?? '';
  const currentEval = evalByQ[safeQIdx];
  const currentRecordingUrl = recordedUrlsByQ[safeQIdx];
  const currentRecordedSec = recordedSecsByQ[safeQIdx] ?? 0;
  const currentSttFail = sttFailStateByQ[safeQIdx];

  const evaluateSpokenText = useCallback(
    async (qIdx: number, textVal: string, ex: SpeakingExerciseItem | undefined, rnd: StudentModuleRoundItem | null) => {
      if (!rnd || !sessionToken || !ex) return;
      const cleaned = textVal.trim();
      if (!cleaned) return;
      setError(null);
      setCheckingAnswer(true);
      try {
        const res = await fetch(`${apiUrl}/student/modules/speaking/evaluate-answer`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${sessionToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            round_number: rnd.round_number,
            question_index: qIdx,
            spoken_text: cleaned,
            prompt_text: ex.prompt,
            example_sentence: ex.example_sentence || '',
            keywords: ex.keywords || [],
            language: mode,
          }),
        });
        if (res.status === 401) {
          handleUnauthorized();
          return;
        }
        const data = await res.json().catch(() => null);
        if (!res.ok || !data) {
          setError(
            data?.error?.message ||
              data?.detail ||
              t('Could not evaluate spoken answer.', 'பதிலை மதிப்பிட முடியவில்லை.')
          );
          return;
        }
        setEvalByQ((prev) => ({ ...prev, [qIdx]: data as SpeakingEvalResult }));
      } catch {
        setError(t('Network error checking speaking answer.', 'பதில் சரிபார்ப்பதில் பிழை.'));
      } finally {
        setCheckingAnswer(false);
      }
    },
    [apiUrl, handleUnauthorized, mode, sessionToken, t]
  );

  const recorder = useAdaptiveSpeechRecorder({
    apiUrl,
    authToken: sessionToken,
    silenceMode: 'sentence',
    maxDurationSec: 60,
    onSilentAttempt: () => {
      // Discard empty question audio/eval cleanly so student gets another clean attempt
      setRecordedUrlsByQ((prev) => {
        const next = { ...prev };
        delete next[safeQIdx];
        return next;
      });
      setSttFailStateByQ((prev) => {
        const next = { ...prev };
        delete next[safeQIdx];
        return next;
      });
    },
    onAutoResult: async (res) => {
      if (res.isSilent) return;
      if (res.audioUrl) {
        setRecordedUrlsByQ((prev) => ({ ...prev, [safeQIdx]: res.audioUrl! }));
      }
      setRecordedSecsByQ((prev) => ({ ...prev, [safeQIdx]: res.durationSec }));

      if (res.transcript.trim()) {
        setAnswersByQ((prev) => ({ ...prev, [safeQIdx]: res.transcript.trim() }));
        setSttFailStateByQ((prev) => {
          const next = { ...prev };
          delete next[safeQIdx];
          return next;
        });
        await evaluateSpokenText(safeQIdx, res.transcript.trim(), currentEx, activeRound);
      } else {
        // Technical transcription issue: never treat as incorrect or increment progress
        setSttFailStateByQ((prev) => ({
          ...prev,
          [safeQIdx]: {
            status: res.sttStatus === 'quota_exceeded' ? 'quota_exceeded' : 'unavailable',
            message:
              res.sttMessage ||
              t("Couldn't check your voice. Let's try again!", 'உங்கள் குரலைச் சரிபார்க்க முடியவில்லை. மீண்டும் முயற்சிக்கலாம்!'),
          },
        }));
      }
    },
  });

  const loadRounds = useCallback(async () => {
    if (!sessionToken) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${apiUrl}/student/modules/speaking/rounds`, {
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
            t('Could not load speaking rounds.', 'பேசும் சுற்றுகளை ஏற்ற முடியவில்லை.')
        );
        return;
      }
      const list = (Array.isArray(data) ? data : []) as StudentModuleRoundItem[];
      setRounds(list);
      setActiveRound((prev) => {
        if (prev) {
          return list.find((r) => r.round_number === prev.round_number) || prev;
        }
        const preferred = initialRoundNumber
          ? list.find((r) => r.round_number === initialRoundNumber && r.status !== 'locked')
          : null;
        return preferred || list.find((r) => r.status === 'unlocked') || list[0] || null;
      });
    } catch {
      setError(t('Network error loading Speaking Practice.', 'பேசும் பயிற்சியை ஏற்றுவதில் பிழை.'));
    } finally {
      setLoading(false);
    }
  }, [apiUrl, sessionToken, initialRoundNumber, handleUnauthorized, t]);

  useEffect(() => {
    void loadRounds();
    return () => {
      stopSpeaking();
    };
  }, [loadRounds]);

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
    recorder.resetForRetry();
    Object.values(recordedUrlsByQ).forEach((u) => {
      if (Platform.OS === 'web' && u.startsWith('blob:') && typeof URL !== 'undefined') {
        try {
          URL.revokeObjectURL(u);
        } catch {
          // Ignore revoke errors
        }
      }
    });
    setError(null);
    setCurrentQIdx(0);
    setAnswersByQ({});
    setEvalByQ({});
    setRecordedUrlsByQ({});
    setRecordedSecsByQ({});
    setSttFailStateByQ({});
    setRoundResult(null);
    setActiveRound(r);
    if (!isDesktop) {
      setMobileStep('activity');
    }
  }

  function handleRetryQuestion() {
    stopSpeaking();
    recorder.resetForRetry();
    setError(null);
    setAnswersByQ((prev) => {
      const next = { ...prev };
      delete next[safeQIdx];
      return next;
    });
    setEvalByQ((prev) => {
      const next = { ...prev };
      delete next[safeQIdx];
      return next;
    });
    setRecordedUrlsByQ((prev) => {
      const next = { ...prev };
      delete next[safeQIdx];
      return next;
    });
    setRecordedSecsByQ((prev) => {
      const next = { ...prev };
      delete next[safeQIdx];
      return next;
    });
    setSttFailStateByQ((prev) => {
      const next = { ...prev };
      delete next[safeQIdx];
      return next;
    });
  }

  async function handleCompleteRound() {
    if (!activeRound || !sessionToken || submittingRound) return;
    stopSpeaking();
    recorder.stopRecording();
    setError(null);
    setSubmittingRound(true);
    try {
      const allAnswers = exercises.map((_, i) => (answersByQ[i] ?? '').trim());
      const res = await fetch(
        `${apiUrl}/student/modules/speaking/rounds/${activeRound.round_number}/submit`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${sessionToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            answers: allAnswers,
            selected_indices: [],
            spoken_text: allAnswers[0] || '',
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
            t('Could not save round progress.', 'சுற்று முன்னேற்றத்தைச் சேமிக்க முடியவில்லை.')
        );
        return;
      }
      await loadRounds();
      await refreshProfile(apiUrl);
      setRoundResult(data as RoundSubmitResult);
      onProgressUpdated?.();
    } catch {
      setError(t('Network error saving speaking round.', 'சுற்றைச் சேமிப்பதில் பிழை.'));
    } finally {
      setSubmittingRound(false);
    }
  }

  function handleNextQuestion() {
    stopSpeaking();
    recorder.resetForRetry();
    setError(null);
    if (safeQIdx < totalQ - 1) {
      setCurrentQIdx(safeQIdx + 1);
    } else {
      void handleCompleteRound();
    }
  }

  function handleListen(textToSpeak: string) {
    if (!textToSpeak.trim() || recorder.isListeningOrRecording) return;
    speakText(textToSpeak, { lang: 'en', speedMode: 'normal', rate: 0.86, ignoreMute: true });
  }

  const completedRoundsCount = rounds.filter((r) => r.status === 'completed').length;
  const speakingProgressPct = rounds.length
    ? Math.round((completedRoundsCount / rounds.length) * 100)
    : 0;
  const checkedCount = Object.keys(evalByQ).length;
  const sessionProgressPct = Math.round((checkedCount / totalQ) * 100);

  if (loading && rounds.length === 0) {
    return (
      <View style={styles.loadingCard}>
        <ActivityIndicator size="large" color="#16A34A" />
        <Text style={styles.loadingTxt}>
          {t('Loading Speaking Practice...', 'பேச்சுப் பயிற்சி ஏற்றப்படுகிறது...')}
        </Text>
      </View>
    );
  }

  // ROUND COMPLETION SCREEN
  if (roundResult && activeRound) {
    const passedCount = roundResult.item_feedback.filter((f) => f.correct).length;
    const totalCount = Math.max(1, roundResult.item_feedback.length);
    const wrongCount = Math.max(0, totalCount - passedCount);
    const nextRoundObj = rounds.find((r) => r.round_number === activeRound.round_number + 1);
    const roundMeta = formatRoundCardText(activeRound);

    return (
      <DinoRoundCompletionCard
        moduleTitleEn="Speaking Practice"
        moduleTitleTa="பேச்சுப் பயிற்சி"
        moduleProgressLabelEn="Speaking Progress"
        moduleProgressLabelTa="பேச்சு முன்னேற்றம்"
        roundNumber={roundResult.round_number}
        roundTopicTitle={roundMeta.topicTitle}
        studentFirstName={displayName}
        equippedAccessories={equippedAccessories}
        passed={roundResult.passed}
        correctCount={passedCount}
        incorrectCount={wrongCount}
        totalCount={totalCount}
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
                stopSpeaking();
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

  const phaseBadgeInfo = (() => {
    switch (recorder.phase) {
      case 'listening':
        return {
          label: t('Listening to you...', 'உங்களைக் கேட்கிறது...'),
          bg: '#FEF3C7',
          border: '#F59E0B',
          fg: '#92400E',
        };
      case 'recording':
        return {
          label: t('Recording... speak naturally', 'பதிவு செய்கிறது... இயல்பாகப் பேசுங்கள்'),
          bg: '#FEE2E2',
          border: '#EF4444',
          fg: '#991B1B',
        };
      case 'processing':
        return {
          label: t('Checking your answer...', 'உங்கள் பதிலைச் சரிபார்க்கிறது...'),
          bg: '#E0F2FE',
          border: '#0EA5E9',
          fg: '#075985',
        };
      case 'feedback':
        return {
          label: currentEval
            ? t('Feedback Ready', 'கருத்து தயார்')
            : t('Voice Recorded', 'குரல் பதிவானது'),
          bg: currentEval ? '#DCFCE7' : '#FEF3C7',
          border: currentEval ? '#16A34A' : '#F59E0B',
          fg: currentEval ? '#14532D' : '#92400E',
        };
      default:
        return {
          label: t('Ready to Speak', 'பேசத் தயார்'),
          bg: '#ECFDF5',
          border: '#86EFAC',
          fg: '#065F46',
        };
    }
  })();

  const roundMeta = activeRound ? formatRoundCardText(activeRound) : null;
  const illustrationUri = currentEx
    ? getTopicIllustrationSvgUri(`${activeRound?.title || ''} ${currentEx.topic || ''} ${currentEx.prompt}`, '🎙️')
    : '';
  const showSpokenResultArea = Boolean(
    currentRecordingUrl ||
      currentEval ||
      currentText.trim() ||
      showTextFallback ||
      recorder.phase === 'recording' ||
      recorder.phase === 'processing' ||
      checkingAnswer ||
      recorder.notice ||
      currentSttFail
  );

  const activityCard = activeRound && currentEx ? (
    <View style={[styles.stageCard, width < 420 && { padding: 12, gap: 11 }]}>
      {/* Round Header + Progress */}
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
          <View style={[styles.progFill, { width: `${sessionProgressPct}%` }]} />
        </View>
        <Text style={styles.progTxt}>
          {checkedCount}/{totalQ}
        </Text>
      </View>

      {/* Topic Cartoon Illustration + Prompt + Instruction */}
      <View style={[styles.promptHeroCard, !isDesktop && styles.promptHeroStack]}>
        <Image
          source={{ uri: illustrationUri }}
          style={[styles.illustrationImg, width < 420 && { width: 128, height: 78 }]}
          resizeMode="cover"
          accessibilityLabel={currentEx.topic || 'Speaking topic illustration'}
        />
        <View style={{ flex: 1, minWidth: 0, gap: 6 }}>
          {currentEx.topic ? (
            <Text style={styles.topicTag}>{currentEx.topic}</Text>
          ) : null}
          <Text style={styles.questionTxt}>{currentEx.prompt}</Text>
          {currentEx.instruction ? (
            <Text style={styles.instructionTxt}>{currentEx.instruction}</Text>
          ) : null}

          <View style={styles.listenBtnsRow}>
            <Pressable
              accessibilityRole="button"
              disabled={recorder.isListeningOrRecording}
              onPress={() => handleListen(currentEx.prompt)}
              style={({ pressed }) => [
                styles.listenPrimaryBtn,
                recorder.isListeningOrRecording && styles.btnDisabled,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.listenPrimaryTxt}>
                🔊 {t('Listen to Question', 'கேள்வியைக் கேள்')}
              </Text>
            </Pressable>

            {currentEx.example_sentence ? (
              <Pressable
                accessibilityRole="button"
                disabled={recorder.isListeningOrRecording}
                onPress={() => handleListen(currentEx.example_sentence || '')}
                style={({ pressed }) => [
                  styles.listenExampleBtn,
                  recorder.isListeningOrRecording && styles.btnDisabled,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={styles.listenExampleTxt}>
                  📖 {t('Listen to Example', 'உதாரணத்தைக் கேள்')}
                </Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      </View>

      {/* Voice Recording Stage */}
      <View style={styles.voiceBox}>
        <View
          style={[
            styles.phasePill,
            { backgroundColor: phaseBadgeInfo.bg, borderColor: phaseBadgeInfo.border },
          ]}
        >
          <Text style={[styles.phasePillTxt, { color: phaseBadgeInfo.fg }]}>
            {phaseBadgeInfo.label}
          </Text>
        </View>

        <View style={styles.micCenterRow}>
          <View style={styles.waveRow}>
            {recorder.waveLevels.slice(0, 6).map((h, i) => (
              <View
                key={`wl-${i}`}
                style={{
                  width: 4,
                  height: recorder.isListeningOrRecording ? h : 8,
                  borderRadius: 99,
                  backgroundColor: recorder.phase === 'recording' ? '#16A34A' : '#86EFAC',
                }}
              />
            ))}
          </View>

          <Pressable
            accessibilityRole="button"
            disabled={recorder.phase === 'processing' || checkingAnswer}
            onPress={() => {
              if (recorder.isListeningOrRecording) {
                recorder.stopRecording();
              } else {
                void recorder.startRecording();
              }
            }}
            style={({ pressed }) => [
              styles.tapToSpeakBtn,
              recorder.isListeningOrRecording && styles.tapToSpeakActive,
              (recorder.phase === 'processing' || checkingAnswer) && styles.btnDisabled,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.tapToSpeakEmoji}>
              {recorder.isListeningOrRecording ? '⏹️' : '🎙️'}
            </Text>
            <Text style={styles.tapToSpeakLabel}>
              {recorder.phase === 'processing' || checkingAnswer
                ? t('Processing...', 'சரிபார்க்கிறது...')
                : recorder.isListeningOrRecording
                  ? t('Done Speaking', 'பேச முடிந்தது')
                  : t('Tap to Speak', 'பேசத் தட்டவும்')}
            </Text>
          </Pressable>

          <View style={styles.waveRow}>
            {recorder.waveLevels.slice(6, 12).map((h, i) => (
              <View
                key={`wr-${i}`}
                style={{
                  width: 4,
                  height: recorder.isListeningOrRecording ? h : 8,
                  borderRadius: 99,
                  backgroundColor: recorder.phase === 'recording' ? '#16A34A' : '#86EFAC',
                }}
              />
            ))}
          </View>
        </View>

        <Text style={styles.timerTxt}>
          {recorder.phase === 'recording'
            ? `🔴 ${fmtDuration(recorder.elapsedSec)} • ${t('Auto-stops on pause after sentence', 'நிறுத்தியதும் தானாக முடியும்')}`
            : currentRecordedSec > 0 && currentRecordingUrl
              ? `⏱️ ${t('Recorded:', 'பதிவு நேரம்:')} ${fmtDuration(currentRecordedSec)}`
              : t('Tap Speak, pause naturally between sentences — auto-stops smoothly!', 'பேசத் தட்டி இயல்பாகப் பேசுங்கள் — தானாக நின்று சரிபார்க்கும்!')}
        </Text>

        {recorder.availableMics.length > 1 && Platform.OS === 'web' ? (
          <View style={{ alignItems: 'center', gap: 6 }}>
            <Pressable
              accessibilityRole="button"
              onPress={() => setShowAdvancedMic((v) => !v)}
              style={{ paddingVertical: 2, paddingHorizontal: 8 }}
            >
              <Text style={styles.typeToggleTxt}>
                ⚙️ {showAdvancedMic ? t('Hide Audio Settings', 'மறை') : t('Advanced Audio', 'ஒலி அமைப்பு')}
              </Text>
            </Pressable>
            {showAdvancedMic ? (
              <View style={styles.micChipsRow}>
                <Text style={styles.micChipHeading}>🎙️ {t('Mic:', 'மைக்:')}</Text>
                {recorder.availableMics.slice(0, 3).map((m) => (
                  <Pressable
                    key={m.deviceId}
                    onPress={() => recorder.setSelectedMicId(m.deviceId)}
                    style={[
                      styles.micChip,
                      recorder.selectedMicId === m.deviceId && styles.micChipActive,
                    ]}
                  >
                    <Text numberOfLines={1} style={styles.micChipTxt}>
                      {m.label}
                    </Text>
                  </Pressable>
                ))}
              </View>
            ) : null}
          </View>
        ) : null}

        {currentRecordingUrl ? (
          <View style={styles.listenBtnsRow}>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                if (recorder.recordedUrl === currentRecordingUrl) {
                  recorder.toggleReplay();
                } else if (Platform.OS === 'web') {
                  stopSpeaking();
                  const el = new Audio(currentRecordingUrl);
                  void el.play().catch(() => {});
                }
              }}
              style={({ pressed }) => [styles.replayBtn, pressed && styles.pressed]}
            >
              <Text style={styles.replayBtnTxt}>
                {recorder.isReplaying
                  ? `⏹️ ${t('Stop Replay', 'நிறுத்து')}`
                  : `▶️ ${t('Replay My Voice', 'என் குரலைக் கேள்')}`}
              </Text>
            </Pressable>

            {currentSttFail && recorder.hasSavedRecording && recorder.recordedUrl === currentRecordingUrl ? (
              <Pressable
                accessibilityRole="button"
                disabled={recorder.phase === 'processing'}
                onPress={() => void recorder.retryTranscription()}
                style={({ pressed }) => [
                  styles.listenExampleBtn,
                  recorder.phase === 'processing' && styles.btnDisabled,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={styles.listenExampleTxt}>
                  ↻ {t('Check Voice Again', 'மீண்டும் சரிபார்')}
                </Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}

        {recorder.notice || currentSttFail?.message ? (
          <View style={styles.noticeBox}>
            <Text style={styles.noticeTxt}>
              {currentSttFail?.message || recorder.notice}
            </Text>
          </View>
        ) : null}
      </View>

      {/* Progressive Disclosure: Before speaking, show clean prompt + Tap to Speak only */}
      {!showSpokenResultArea ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => setShowTextFallback(true)}
          style={{ alignSelf: 'center', paddingVertical: 2 }}
        >
          <Text style={styles.typeToggleTxt}>
            ✏️ {t('Prefer typing instead? Open keyboard', 'தட்டச்சு செய்ய விரும்புகிறீர்களா?')}
          </Text>
        </Pressable>
      ) : (
        <>
          {/* "You Said" Transcript Card */}
          <View style={styles.youSaidCard}>
            <View style={styles.youSaidHead}>
              <Text style={styles.youSaidTitle}>
                💬 {t('You Said:', 'நீங்கள் சொன்னது:')}
              </Text>
              <Pressable onPress={() => setShowTextFallback((v) => !v)}>
                <Text style={styles.typeToggleTxt}>
                  {showTextFallback ? t('Hide Keyboard', 'மறை') : t('✏️ Type Fallback', '✏️ தட்டச்சு')}
                </Text>
              </Pressable>
            </View>

            {recorder.phase === 'recording' && recorder.liveTranscript ? (
              <Text style={styles.youSaidLive}>"{recorder.liveTranscript}"</Text>
            ) : currentText ? (
              <Text style={styles.youSaidFinal}>"{currentText}"</Text>
            ) : (
              <Text style={styles.youSaidPlaceholder}>
                {t(
                  'Your actual spoken sentence will appear right here...',
                  'நீங்கள் பேசிய வாக்கியம் இங்கே தோன்றும்...'
                )}
              </Text>
            )}

            {showTextFallback ? (
              <View style={styles.fallbackEditBox}>
                <TextInput
                  style={styles.fallbackInput}
                  multiline
                  value={currentText}
                  onChangeText={(txt) => {
                    setError(null);
                    setAnswersByQ((prev) => ({ ...prev, [safeQIdx]: txt }));
                  }}
                  placeholder={t('Type your sentence here if voice recognition is unavailable...', 'இங்கே தட்டச்சு செய்யவும்...')}
                  placeholderTextColor="#64748B"
                />
                {currentText.trim().length > 0 && !currentEval ? (
                  <Pressable
                    accessibilityRole="button"
                    disabled={checkingAnswer}
                    onPress={() => void evaluateSpokenText(safeQIdx, currentText, currentEx, activeRound)}
                    style={[styles.checkFallbackBtn, checkingAnswer && styles.btnDisabled]}
                  >
                    <Text style={styles.checkFallbackTxt}>
                      {checkingAnswer ? t('Checking...', 'சரிபார்க்கிறது...') : `✓ ${t('Check Answer', 'சரிபார்')}`}
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            ) : null}
          </View>

          {/* Honest Speaking Feedback Card */}
          {currentEval ? (
            <View style={styles.feedbackCard}>
              <View style={styles.feedbackTopRow}>
                <Text style={styles.feedbackStatusTxt}>
                  {currentEval.accepted
                    ? `✅ ${t('Well Spoken!', 'சிறப்பாகப் பேசினீர்கள்!')}`
                    : `💡 ${t('Keep Practicing!', 'மேலும் முயற்சிக்கலாம்!')}`}
                </Text>
                <Text style={styles.engineBadgeTxt}>
                  {`🛡️ ${t('Speaking Coach', 'பயிற்சியாளர்')}`}
                </Text>
              </View>

              <View style={{ gap: 6 }}>
                {currentEval.feedback_points.map((pt, i) => (
                  <View key={i} style={styles.fbRow}>
                    <Text style={styles.fbBullet}>✓</Text>
                    <Text style={styles.fbTxt}>{pt}</Text>
                  </View>
                ))}
              </View>

              {currentEval.corrected_sentence &&
              currentEval.corrected_sentence.toLowerCase() !== currentText.trim().toLowerCase() ? (
                <View style={styles.polishedBox}>
                  <Text style={styles.polishedLbl}>
                    ✍️ {t('Natural Sentence Example:', 'மேம்படுத்தப்பட்ட வாக்கியம்:')}
                  </Text>
                  <Text style={styles.polishedTxt}>"{currentEval.corrected_sentence}"</Text>
                </View>
              ) : null}

              <Text style={styles.tipLine}>💡 {currentEval.grammar_tip}</Text>
            </View>
          ) : null}

          {/* Bottom Actions shown after speaking/recording begins */}
          {(currentEval || currentRecordingUrl) ? (
            <View style={styles.bottomRow}>
              <Pressable
                accessibilityRole="button"
                onPress={handleRetryQuestion}
                style={({ pressed }) => [styles.retryBtn, pressed && styles.pressed]}
              >
                <Text style={styles.retryBtnTxt}>↻ {t('Try Again', 'மீண்டும் முயற்சி')}</Text>
              </Pressable>

              {safeQIdx < totalQ - 1 ? (
                <Pressable
                  accessibilityRole="button"
                  disabled={!currentEval}
                  onPress={handleNextQuestion}
                  style={({ pressed }) => [
                    styles.nextBtn,
                    !currentEval && styles.btnDisabledSoft,
                    pressed && currentEval && styles.pressed,
                  ]}
                >
                  <Text style={styles.nextBtnTxt}>{t('Next Question', 'அடுத்த கேள்வி')} →</Text>
                </Pressable>
              ) : (
                <Pressable
                  accessibilityRole="button"
                  disabled={!currentEval || submittingRound}
                  onPress={() => void handleCompleteRound()}
                  style={({ pressed }) => [
                    styles.nextBtn,
                    (!currentEval || submittingRound) && styles.btnDisabledSoft,
                    pressed && currentEval && styles.pressed,
                  ]}
                >
                  <Text style={styles.nextBtnTxt}>
                    {submittingRound ? t('Saving...', 'சேமிக்கிறது...') : `🏆 ${t('Finish Round', 'சுற்றை முடி')}`}
                  </Text>
                </Pressable>
              )}
            </View>
          ) : null}
        </>
      )}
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
                  🎙️ {t('Speaking Practice', 'பேச்சுப் பயிற்சி')}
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
              moduleTitleEn="Speaking Practice"
              moduleTitleTa="பேச்சுப் பயிற்சி"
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
                  stopSpeaking();
                  recorder.resetForRetry();
                  setMobileStep('rounds');
                }}
                style={styles.mobileBackBtn}
              >
                <Text style={styles.mobileBackTxt}>
                  ← {t('Rounds', 'சுற்றுகள்')}
                </Text>
              </Pressable>
              <Text numberOfLines={1} style={styles.mobileBarTitle}>
                🎙️ {t('Speaking Practice', 'பேச்சுப் பயிற்சி')}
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
            stopSpeaking();
            onBackToDashboard();
          }}
          style={styles.breadcrumbPill}
        >
          <Text style={styles.breadcrumbTxt}>
            🏠 {t('Dashboard', 'டாஷ்போர்டு')} › {t('Speaking Practice', 'பேச்சுப் பயிற்சி')}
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
          <Text style={styles.topStatVal}>{speakingProgressPct}%</Text>
          <Text style={styles.topStatLbl}>{t('Progress', 'முன்னேற்றம்')}</Text>
        </View>
      </View>

      {error ? <Text style={styles.errInline}>⚠️ {error}</Text> : null}

      <View style={styles.desktopCols}>
        <View style={styles.leftCol}>
          <DinoModuleRoundSelector
            moduleTitleEn="Speaking Practice"
            moduleTitleTa="பேச்சுப் பயிற்சி"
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
  roundPill: {
    backgroundColor: '#DCFCE7',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 5,
    maxWidth: '75%',
  },
  roundPillTxt: { fontSize: 13, fontWeight: '900', color: '#14532D' },
  qCounterTxt: { fontSize: 13, fontWeight: '900', color: '#15803D' },
  progRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  progTrack: { flex: 1, height: 8, borderRadius: 99, backgroundColor: '#DCFCE7', overflow: 'hidden' },
  progFill: { height: '100%', backgroundColor: '#16A34A', borderRadius: 99 },
  progTxt: { fontSize: 12, fontWeight: '800', color: '#475569' },
  promptHeroCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: '#FFFBEB',
    borderWidth: 1.5,
    borderColor: '#FDE68A',
    borderRadius: 18,
    padding: 14,
  },
  promptHeroStack: { flexDirection: 'column', alignItems: 'stretch' },
  illustrationImg: { width: 150, height: 90, borderRadius: 14, alignSelf: 'center' },
  topicTag: { fontSize: 11.5, fontWeight: '900', color: '#B45309', textTransform: 'uppercase' },
  questionTxt: { fontSize: 16.5, fontWeight: '900', color: '#0F172A', lineHeight: 23 },
  instructionTxt: { fontSize: 13.5, fontWeight: '700', color: '#334155', lineHeight: 19 },
  listenBtnsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  listenPrimaryBtn: {
    backgroundColor: '#16A34A',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  listenPrimaryTxt: { fontSize: 13, fontWeight: '800', color: '#FFFFFF' },
  listenExampleBtn: {
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: '#86EFAC',
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  listenExampleTxt: { fontSize: 13, fontWeight: '800', color: '#15803D' },
  voiceBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    padding: 14,
    alignItems: 'center',
    gap: 10,
  },
  phasePill: {
    borderRadius: 999,
    borderWidth: 1.5,
    paddingHorizontal: 14,
    paddingVertical: 5,
  },
  phasePillTxt: { fontSize: 12.5, fontWeight: '900' },
  micCenterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    flexWrap: 'wrap',
  },
  waveRow: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 36 },
  tapToSpeakBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#16A34A',
    borderRadius: 999,
    paddingHorizontal: 22,
    paddingVertical: 13,
    ...cardShadow,
  },
  tapToSpeakActive: { backgroundColor: '#DC2626' },
  tapToSpeakEmoji: { fontSize: 20 },
  tapToSpeakLabel: { fontSize: 15, fontWeight: '900', color: '#FFFFFF' },
  timerTxt: { fontSize: 12.5, fontWeight: '700', color: '#475569', textAlign: 'center' },
  micChipsRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, justifyContent: 'center' },
  micChipHeading: { fontSize: 11.5, fontWeight: '800', color: '#475569' },
  micChip: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  micChipActive: { borderColor: '#16A34A', backgroundColor: '#DCFCE7' },
  micChipTxt: { fontSize: 11, fontWeight: '700', color: '#1E293B', maxWidth: 130 },
  replayBtn: {
    backgroundColor: '#ECFDF5',
    borderWidth: 1.5,
    borderColor: '#86EFAC',
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  replayBtnTxt: { fontSize: 13, fontWeight: '800', color: '#14532D' },
  noticeBox: {
    width: '100%',
    backgroundColor: '#FEF3C7',
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: '#FCD34D',
    padding: 10,
  },
  noticeTxt: { fontSize: 12.5, fontWeight: '700', color: '#92400E', textAlign: 'center' },
  youSaidCard: {
    backgroundColor: '#F0FDF4',
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: '#BBF7D0',
    padding: 14,
    gap: 8,
  },
  youSaidHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  youSaidTitle: { fontSize: 13, fontWeight: '900', color: '#065F46' },
  typeToggleTxt: { fontSize: 12, fontWeight: '800', color: '#15803D' },
  youSaidLive: { fontSize: 15, fontWeight: '800', color: '#0F172A', fontStyle: 'italic' },
  youSaidFinal: { fontSize: 15.5, fontWeight: '800', color: '#064E3B' },
  youSaidPlaceholder: { fontSize: 13, fontWeight: '600', color: '#64748B' },
  fallbackEditBox: { gap: 8, marginTop: 4 },
  fallbackInput: {
    backgroundColor: '#FFFFFF',
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    padding: 10,
    minHeight: 54,
    fontSize: 14,
    color: '#0F172A',
  },
  checkFallbackBtn: {
    alignSelf: 'flex-end',
    backgroundColor: '#16A34A',
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  checkFallbackTxt: { fontSize: 13, fontWeight: '800', color: '#FFFFFF' },
  feedbackCard: {
    backgroundColor: '#ECFDF5',
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: '#86EFAC',
    padding: 14,
    gap: 10,
  },
  feedbackTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
  feedbackStatusTxt: { fontSize: 15, fontWeight: '900', color: '#14532D' },
  engineBadgeTxt: { fontSize: 11.5, fontWeight: '800', color: '#15803D' },
  fbRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  fbBullet: { fontSize: 13, fontWeight: '900', color: '#16A34A', marginTop: 1 },
  fbTxt: { flex: 1, fontSize: 13.5, fontWeight: '700', color: '#1E293B', lineHeight: 19 },
  polishedBox: { backgroundColor: '#FFFFFF', borderRadius: 12, padding: 10, gap: 3, borderWidth: 1, borderColor: '#BBF7D0' },
  polishedLbl: { fontSize: 11.5, fontWeight: '800', color: '#065F46' },
  polishedTxt: { fontSize: 13.5, fontWeight: '800', color: '#0F172A' },
  tipLine: { fontSize: 12.5, fontWeight: '700', color: '#334155' },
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
  btnDisabled: { opacity: 0.6 },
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
