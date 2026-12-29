import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useAdaptiveSpeechRecorder } from '../hooks/useAdaptiveSpeechRecorder';
import { useAdBusyGuard } from './ads/DinoAdvertisementContext';
import { useResponsive } from '../hooks/useResponsive';
import { useLanguage } from '../theme/LanguageContext';
import { useRegisterBackStep } from '../theme/NavigationHistoryContext';
import { EquippedAccessory, useStudentAuth } from '../theme/StudentAuthContext';
import { cardShadow, radii } from '../theme/tokens';
import { speakText, stopSpeaking } from '../utils/speechSupport';
import { getTopicIllustrationSvgUri } from '../utils/topicIllustrationSvg';
import {
  DinoModuleRoundSelector,
  formatRoundCardText,
} from './DinoModuleRoundSelector';
import { DinoRoundCompletionCard } from './DinoRoundCompletionCard';
import { StudentModuleRoundItem } from './DinoModuleRoundsRunner';
import { TalkingDinoAvatar } from './TalkingDinoAvatar';

interface PronunciationWordItem {
  word: string;
  phonetic: string;
  syllables: string;
  picture_emoji?: string;
  meaning_en: string;
  meaning_ta: string;
  example_sentence: string;
  pronunciation_tip: string;
}

interface PronunciationEvalResult {
  matched: boolean;
  recognized_word: string;
  target_word: string;
  match_status: 'exact' | 'close' | 'mismatch' | 'audio_only' | 'empty';
  headline: string;
  feedback_points: string[];
  pronunciation_guidance: string;
  limitation_note: string;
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

export interface DinoPronunciationPracticeModuleProps {
  apiUrl: string;
  studentFirstName?: string;
  initialRoundNumber?: number | null;
  equippedAccessories?: EquippedAccessory[];
  onProgressUpdated?: () => void;
  onBackToDashboard?: () => void;
}

function normalizeWords(round: StudentModuleRoundItem | null): PronunciationWordItem[] {
  if (!round) return [];
  const rawItems = round.content?.items;
  if (Array.isArray(rawItems) && rawItems.length > 0) {
    return rawItems.map((it: any) => ({
      word: String(it.word || round.audio_text || 'Happy'),
      phonetic: String(it.phonetic || ''),
      syllables: String(it.syllables || it.word || '').replace(/-/g, ' · '),
      picture_emoji: String(it.picture_emoji || '🌟'),
      meaning_en: String(it.meaning_en || round.description || ''),
      meaning_ta: String(it.meaning_ta || ''),
      example_sentence: String(it.example_sentence || ''),
      pronunciation_tip: String(it.pronunciation_tip || round.explanation || ''),
    }));
  }
  const target = String(round.content?.target_text || round.audio_text || round.title).trim();
  return [
    {
      word: target,
      phonetic: '',
      syllables: target,
      picture_emoji: '🌟',
      meaning_en: round.description || target,
      meaning_ta: '',
      example_sentence: target,
      pronunciation_tip: String(round.content?.phonetic_tip || round.explanation || ''),
    },
  ];
}

function fmtSec(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  return `00:${s < 10 ? '0' : ''}${s}`;
}

export function DinoPronunciationPracticeModule({
  apiUrl,
  studentFirstName = 'Student',
  initialRoundNumber = null,
  equippedAccessories = [],
  onProgressUpdated,
  onBackToDashboard,
}: DinoPronunciationPracticeModuleProps) {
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
    'pronunciation-activity',
    () => setMobileStep('rounds'),
  );
  const [speedMode, setSpeedMode] = useState<'slow' | 'normal'>('normal');

  const [currentWIdx, setCurrentWIdx] = useState(0);
  const [recognizedByW, setRecognizedByW] = useState<Record<number, string>>({});
  const [evalByW, setEvalByW] = useState<Record<number, PronunciationEvalResult>>({});
  const [recordedUrlsByW, setRecordedUrlsByW] = useState<Record<number, string>>({});
  const [recordedSecsByW, setRecordedSecsByW] = useState<Record<number, number>>({});
  const [sttFailStateByW, setSttFailStateByW] = useState<
    Record<number, { status: 'quota_exceeded' | 'unavailable'; message: string }>
  >({});
  const [checkingWord, setCheckingWord] = useState(false);
  const [submittingRound, setSubmittingRound] = useState(false);
  const [roundResult, setRoundResult] = useState<RoundSubmitResult | null>(null);
  useAdBusyGuard('pronunciation_practice_active', Boolean(activeRound && !roundResult));

  const wordItems = normalizeWords(activeRound);
  const totalWords = Math.max(1, wordItems.length);
  const safeWIdx = Math.min(currentWIdx, totalWords - 1);
  const currentWord = wordItems[safeWIdx];
  const currentSpoken = recognizedByW[safeWIdx] ?? '';
  const currentEval = evalByW[safeWIdx];
  const currentRecordingUrl = recordedUrlsByW[safeWIdx];
  const currentRecSec = recordedSecsByW[safeWIdx] ?? 0;
  const currentSttFail = sttFailStateByW[safeWIdx];

  const evaluateRecognizedWord = useCallback(
    async (
      wIdx: number,
      spokenVal: string,
      hasAudio: boolean,
      wordObj: PronunciationWordItem | undefined,
      rnd: StudentModuleRoundItem | null
    ) => {
      if (!rnd || !sessionToken || !wordObj) return;
      setError(null);
      setCheckingWord(true);
      try {
        const res = await fetch(`${apiUrl}/student/modules/pronunciation/evaluate-word`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${sessionToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            round_number: rnd.round_number,
            word_index: wIdx,
            target_word: wordObj.word,
            recognized_word: spokenVal,
            phonetic: wordObj.phonetic,
            syllables: wordObj.syllables,
            pronunciation_tip: wordObj.pronunciation_tip,
            has_audio_recording: hasAudio,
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
              t('Could not evaluate pronunciation.', 'உச்சரிப்பை மதிப்பிட முடியவில்லை.')
          );
          return;
        }
        setEvalByW((prev) => ({ ...prev, [wIdx]: data as PronunciationEvalResult }));
      } catch {
        setError(t('Network error checking pronunciation.', 'உச்சரிப்பு சரிபார்ப்பதில் பிழை.'));
      } finally {
        setCheckingWord(false);
      }
    },
    [apiUrl, handleUnauthorized, mode, sessionToken, t]
  );

  const recorder = useAdaptiveSpeechRecorder({
    apiUrl,
    authToken: sessionToken,
    silenceMode: 'word',
    maxDurationSec: 15,
    onSilentAttempt: () => {
      setRecordedUrlsByW((prev) => {
        const next = { ...prev };
        delete next[safeWIdx];
        return next;
      });
      setSttFailStateByW((prev) => {
        const next = { ...prev };
        delete next[safeWIdx];
        return next;
      });
    },
    onAutoResult: async (res) => {
      if (res.isSilent) return;
      if (res.audioUrl) {
        setRecordedUrlsByW((prev) => ({ ...prev, [safeWIdx]: res.audioUrl! }));
      }
      setRecordedSecsByW((prev) => ({ ...prev, [safeWIdx]: res.durationSec }));
      const cleanRec = res.transcript.trim();
      if (!cleanRec) {
        // Technical speech-to-text failure: never evaluate as incorrect pronunciation or advance progress
        setSttFailStateByW((prev) => ({
          ...prev,
          [safeWIdx]: {
            status: res.sttStatus === 'quota_exceeded' ? 'quota_exceeded' : 'unavailable',
            message:
              res.sttMessage ||
              t("Couldn't check your voice. Let's try again!", 'உங்கள் குரலைச் சரிபார்க்க முடியவில்லை. மீண்டும் முயற்சிக்கலாம்!'),
          },
        }));
        return;
      }
      setSttFailStateByW((prev) => {
        const next = { ...prev };
        delete next[safeWIdx];
        return next;
      });
      setRecognizedByW((prev) => ({ ...prev, [safeWIdx]: cleanRec }));
      await evaluateRecognizedWord(safeWIdx, cleanRec, Boolean(res.audioUrl), currentWord, activeRound);
    },
  });

  const loadRounds = useCallback(async () => {
    if (!sessionToken) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${apiUrl}/student/modules/pronunciation/rounds`, {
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
            t('Could not load pronunciation rounds.', 'உச்சரிப்பு சுற்றுகளை ஏற்ற முடியவில்லை.')
        );
        return;
      }
      const list = (Array.isArray(data) ? data : []) as StudentModuleRoundItem[];
      setRounds(list);
      setActiveRound((prev) => {
        if (prev) return list.find((r) => r.round_number === prev.round_number) || prev;
        const preferred = initialRoundNumber
          ? list.find((r) => r.round_number === initialRoundNumber && r.status !== 'locked')
          : null;
        return preferred || list.find((r) => r.status === 'unlocked') || list[0] || null;
      });
    } catch {
      setError(t('Network error loading Pronunciation Practice.', 'உச்சரிப்பு பயிற்சியை ஏற்றுவதில் பிழை.'));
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
    Object.values(recordedUrlsByW).forEach((u) => {
      if (Platform.OS === 'web' && u.startsWith('blob:') && typeof URL !== 'undefined') {
        try {
          URL.revokeObjectURL(u);
        } catch {
          // Ignore revoke errors
        }
      }
    });
    setError(null);
    setCurrentWIdx(0);
    setRecognizedByW({});
    setEvalByW({});
    setRecordedUrlsByW({});
    setRecordedSecsByW({});
    setSttFailStateByW({});
    setRoundResult(null);
    setActiveRound(r);
    if (!isDesktop) {
      setMobileStep('activity');
    }
  }

  function handleRetryWord() {
    stopSpeaking();
    recorder.resetForRetry();
    setError(null);
    setRecognizedByW((prev) => {
      const next = { ...prev };
      delete next[safeWIdx];
      return next;
    });
    setEvalByW((prev) => {
      const next = { ...prev };
      delete next[safeWIdx];
      return next;
    });
    setRecordedUrlsByW((prev) => {
      const next = { ...prev };
      delete next[safeWIdx];
      return next;
    });
    setRecordedSecsByW((prev) => {
      const next = { ...prev };
      delete next[safeWIdx];
      return next;
    });
    setSttFailStateByW((prev) => {
      const next = { ...prev };
      delete next[safeWIdx];
      return next;
    });
  }

  function handleListenWord() {
    if (!currentWord?.word || recorder.isListeningOrRecording) return;
    speakText(currentWord.word, {
      lang: 'en',
      speedMode,
      rate: speedMode === 'slow' ? 0.68 : 0.86,
      ignoreMute: true,
    });
  }

  async function handleCompleteRound() {
    if (!activeRound || !sessionToken || submittingRound) return;
    stopSpeaking();
    recorder.stopRecording();
    setError(null);
    setSubmittingRound(true);
    try {
      const answersArr = wordItems.map((_, idx) => (recognizedByW[idx] ?? '').trim());
      const res = await fetch(
        `${apiUrl}/student/modules/pronunciation/rounds/${activeRound.round_number}/submit`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${sessionToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            answers: answersArr,
            selected_indices: [],
            spoken_text: answersArr[0] || '',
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
            t('Could not save pronunciation round.', 'சுற்றைச் சேமிக்க முடியவில்லை.')
        );
        return;
      }
      await loadRounds();
      await refreshProfile(apiUrl);
      setRoundResult(data as RoundSubmitResult);
      onProgressUpdated?.();
    } catch {
      setError(t('Network error saving pronunciation round.', 'சுற்றைச் சேமிப்பதில் பிழை.'));
    } finally {
      setSubmittingRound(false);
    }
  }

  function handleNextWord() {
    stopSpeaking();
    recorder.resetForRetry();
    setError(null);
    if (safeWIdx < totalWords - 1) {
      setCurrentWIdx(safeWIdx + 1);
    } else {
      void handleCompleteRound();
    }
  }

  const completedRoundsCount = rounds.filter((r) => r.status === 'completed').length;
  const pronProgressPct = rounds.length
    ? Math.round((completedRoundsCount / rounds.length) * 100)
    : 0;
  const evaluatedCount = Object.keys(evalByW).length;
  const wordProgressPct = Math.round((evaluatedCount / totalWords) * 100);

  if (loading && rounds.length === 0) {
    return (
      <View style={styles.loadingCard}>
        <ActivityIndicator size="large" color="#16A34A" />
        <Text style={styles.loadingTxt}>
          {t('Loading Pronunciation Practice...', 'உச்சரிப்பு பயிற்சி ஏற்றப்படுகிறது...')}
        </Text>
      </View>
    );
  }

  if (roundResult && activeRound) {
    const matchedWordsCount = roundResult.item_feedback.filter((f) => f.correct).length;
    const totalWordsRound = Math.max(1, roundResult.item_feedback.length);
    const wrongWordsCount = Math.max(0, totalWordsRound - matchedWordsCount);
    const nextRoundObj = rounds.find((r) => r.round_number === activeRound.round_number + 1);
    const roundMeta = formatRoundCardText(activeRound);

    return (
      <DinoRoundCompletionCard
        moduleTitleEn="Pronunciation Practice"
        moduleTitleTa="உச்சரிப்பு பயிற்சி"
        moduleProgressLabelEn="Pronunciation Progress"
        moduleProgressLabelTa="உச்சரிப்பு முன்னேற்றம்"
        roundNumber={roundResult.round_number}
        roundTopicTitle={roundMeta.topicTitle}
        studentFirstName={displayName}
        equippedAccessories={equippedAccessories}
        passed={roundResult.passed}
        correctCount={matchedWordsCount}
        incorrectCount={wrongWordsCount}
        totalCount={totalWordsRound}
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

  const phaseInfo = (() => {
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
          label: t('Recording word...', 'சொல்லைப் பதிவு செய்கிறது...'),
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
  const wordIllustrationUri = currentWord
    ? getTopicIllustrationSvgUri(currentWord.word, currentWord.picture_emoji || '✨')
    : '';
  const hasPronResultArea = Boolean(
    currentRecordingUrl ||
      currentEval ||
      currentSpoken.trim() ||
      recorder.phase === 'recording' ||
      recorder.phase === 'processing' ||
      checkingWord ||
      recorder.notice ||
      currentSttFail
  );

  const activityCard = activeRound && currentWord ? (
    <View style={[styles.stageCard, width < 420 && { padding: 12, gap: 11 }]}>
      {/* Round Header */}
      <View style={styles.stageTopRow}>
        <View style={styles.roundPill}>
          <Text numberOfLines={1} style={styles.roundPillTxt}>
            {roundMeta?.roundLabel} — {roundMeta?.topicTitle}
          </Text>
        </View>
        <Text style={styles.wordCounterTxt}>
          {t(`Word ${safeWIdx + 1} of ${totalWords}`, `சொல் ${safeWIdx + 1} / ${totalWords}`)}
        </Text>
      </View>

      <View style={styles.progRow}>
        <View style={styles.progTrack}>
          <View style={[styles.progFill, { width: `${wordProgressPct}%` }]} />
        </View>
        <Text style={styles.progTxt}>
          {evaluatedCount}/{totalWords}
        </Text>
      </View>

      {/* Large Target Word + Illustration + Phonetic + Syllables (No speaking emoji, no hint box, no duplicate audio) */}
      <View style={[styles.wordHeroBox, !isDesktop && styles.wordHeroStack]}>
        <Image
          source={{ uri: wordIllustrationUri }}
          style={[styles.wordArtImg, width < 420 && { width: 128, height: 80 }]}
          resizeMode="cover"
          accessibilityLabel={currentWord.word}
        />

        <View style={{ flex: 1, minWidth: 0, gap: 6, alignItems: isDesktop ? 'flex-start' : 'center' }}>
          <Text style={[styles.bigTargetWord, width < 420 && { fontSize: 27 }]}>{currentWord.word}</Text>
          {currentWord.phonetic ? (
            <Text style={styles.phoneticLine}>{currentWord.phonetic}</Text>
          ) : null}
          {currentWord.syllables ? (
            <View style={styles.syllablePill}>
              <Text style={styles.syllableTxt}>
                {t('Syllables:', 'அசைகள்:')} {currentWord.syllables}
              </Text>
            </View>
          ) : null}
          <Text style={styles.meaningLine}>
            {currentWord.meaning_en}
            {mode === 'ta' && currentWord.meaning_ta ? ` (${currentWord.meaning_ta})` : ''}
          </Text>

          {/* One Clear Listen to Word Button + Slow/Normal Toggle */}
          <View style={styles.audioRow}>
            <Pressable
              accessibilityRole="button"
              disabled={recorder.isListeningOrRecording}
              onPress={handleListenWord}
              style={({ pressed }) => [
                styles.listenWordBtn,
                recorder.isListeningOrRecording && styles.btnDisabled,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.listenWordTxt}>
                🔊 {t('Listen to Word', 'சொல்லைக் கேள்')}
              </Text>
            </Pressable>

            <View style={styles.speedSwitch}>
              <Pressable
                accessibilityRole="button"
                onPress={() => setSpeedMode('slow')}
                style={[styles.speedOpt, speedMode === 'slow' && styles.speedOptActive]}
              >
                <Text style={[styles.speedOptTxt, speedMode === 'slow' && styles.speedOptTxtActive]}>
                  🐢 {t('Slow', 'மெதுவாக')}
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => setSpeedMode('normal')}
                style={[styles.speedOpt, speedMode === 'normal' && styles.speedOptActive]}
              >
                <Text style={[styles.speedOptTxt, speedMode === 'normal' && styles.speedOptTxtActive]}>
                  {t('Normal', 'இயல்பு')}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </View>

      {/* Voice Recording Stage */}
      <View style={styles.voiceBox}>
        <View
          style={[
            styles.phasePill,
            { backgroundColor: phaseInfo.bg, borderColor: phaseInfo.border },
          ]}
        >
          <Text style={[styles.phasePillTxt, { color: phaseInfo.fg }]}>{phaseInfo.label}</Text>
        </View>

        <View style={styles.micCenterRow}>
          <View style={styles.waveRow}>
            {recorder.waveLevels.slice(0, 6).map((h, i) => (
              <View
                key={`pwl-${i}`}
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
            disabled={recorder.phase === 'processing' || checkingWord}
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
              (recorder.phase === 'processing' || checkingWord) && styles.btnDisabled,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.tapToSpeakEmoji}>
              {recorder.isListeningOrRecording ? '⏹️' : '🎙️'}
            </Text>
            <Text style={styles.tapToSpeakLabel}>
              {recorder.phase === 'processing' || checkingWord
                ? t('Checking...', 'சரிபார்க்கிறது...')
                : recorder.isListeningOrRecording
                  ? t('Done Speaking', 'பேச முடிந்தது')
                  : t('Tap to Speak', 'பேசத் தட்டவும்')}
            </Text>
          </Pressable>

          <View style={styles.waveRow}>
            {recorder.waveLevels.slice(6, 12).map((h, i) => (
              <View
                key={`pwr-${i}`}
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
            ? `🔴 ${fmtSec(recorder.elapsedSec)}`
            : currentRecSec > 0 && currentRecordingUrl
              ? `⏱️ ${t('Recorded:', 'பதிவு நேரம்:')} ${fmtSec(currentRecSec)}`
              : t('Say just the target word clearly — stops automatically when done!', 'சொல்லைத் தெளிவாகச் சொல்லுங்கள் — முடிந்ததும் தானாக நிற்கும்!')}
        </Text>

        {currentRecordingUrl ? (
          <View style={styles.audioRow}>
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
                  styles.replayBtn,
                  recorder.phase === 'processing' && styles.btnDisabled,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={styles.replayBtnTxt}>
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

      {/* Progressive Disclosure: show Recognized Word + Feedback + Next Word after attempt */}
      {hasPronResultArea ? (
        <>
          {(recorder.liveTranscript || currentSpoken || currentEval) ? (
            <View style={styles.youSaidCard}>
              <Text style={styles.youSaidTitle}>💬 {t('You Said:', 'நீங்கள் சொன்னது:')}</Text>
              {recorder.phase === 'recording' && recorder.liveTranscript ? (
                <Text style={styles.youSaidLive}>"{recorder.liveTranscript}"</Text>
              ) : currentSpoken ? (
                <Text
                  style={[
                    styles.youSaidFinal,
                    currentEval && !currentEval.matched && { color: '#991B1B' },
                  ]}
                >
                  "{currentSpoken}"
                </Text>
              ) : (
                <Text style={styles.youSaidPlaceholder}>
                  {t('Checking your spoken word...', 'நீங்கள் சொன்ன சொல்லைச் சரிபார்க்கிறது...')}
                </Text>
              )}
            </View>
          ) : null}

          {currentEval ? (
            <View
              style={[
                styles.feedbackCard,
                !currentEval.matched && styles.feedbackCardRetry,
              ]}
            >
              <Text
                style={[
                  styles.feedbackHeadline,
                  { color: currentEval.matched ? '#14532D' : '#991B1B' },
                ]}
              >
                {currentEval.headline}
              </Text>

              <View style={{ gap: 5 }}>
                {currentEval.feedback_points.map((pt, idx) => (
                  <View key={idx} style={styles.fbRow}>
                    <Text style={styles.fbDot}>•</Text>
                    <Text style={styles.fbTxt}>{pt}</Text>
                  </View>
                ))}
              </View>

              <Text style={styles.guidanceLine}>💡 {currentEval.pronunciation_guidance}</Text>
              <Text style={styles.limitationLine}>ℹ️ {currentEval.limitation_note}</Text>
            </View>
          ) : null}

          {currentEval || currentRecordingUrl ? (
            <View style={styles.bottomRow}>
              <Pressable
                accessibilityRole="button"
                onPress={handleRetryWord}
                style={({ pressed }) => [styles.retryBtn, pressed && styles.pressed]}
              >
                <Text style={styles.retryBtnTxt}>↻ {t('Try Again', 'மீண்டும் முயற்சி')}</Text>
              </Pressable>

              {safeWIdx < totalWords - 1 ? (
                <Pressable
                  accessibilityRole="button"
                  disabled={!currentEval}
                  onPress={handleNextWord}
                  style={({ pressed }) => [
                    styles.nextBtn,
                    !currentEval && styles.btnDisabledSoft,
                    pressed && currentEval && styles.pressed,
                  ]}
                >
                  <Text style={styles.nextBtnTxt}>{t('Next Word', 'அடுத்த சொல்')} →</Text>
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
                  🎧 {t('Pronunciation Practice', 'உச்சரிப்பு பயிற்சி')}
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
              moduleTitleEn="Pronunciation Practice"
              moduleTitleTa="உச்சரிப்பு பயிற்சி"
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
                <Text style={styles.mobileBackTxt}>← {t('Rounds', 'சுற்றுகள்')}</Text>
              </Pressable>
              <Text numberOfLines={1} style={styles.mobileBarTitle}>
                🗣️ {t('Pronunciation Practice', 'உச்சரிப்பு பயிற்சி')}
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
            🏠 {t('Dashboard', 'டாஷ்போர்டு')} › {t('Pronunciation Practice', 'உச்சரிப்பு பயிற்சி')}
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
          <Text style={styles.topStatVal}>{pronProgressPct}%</Text>
          <Text style={styles.topStatLbl}>{t('Progress', 'முன்னேற்றம்')}</Text>
        </View>
      </View>

      {error ? <Text style={styles.errInline}>⚠️ {error}</Text> : null}

      <View style={styles.desktopCols}>
        <View style={styles.leftCol}>
          <DinoModuleRoundSelector
            moduleTitleEn="Pronunciation Practice"
            moduleTitleTa="உச்சரிப்பு பயிற்சி"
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
  wordCounterTxt: { fontSize: 13, fontWeight: '900', color: '#15803D' },
  progRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  progTrack: { flex: 1, height: 8, borderRadius: 99, backgroundColor: '#DCFCE7', overflow: 'hidden' },
  progFill: { height: '100%', backgroundColor: '#16A34A', borderRadius: 99 },
  progTxt: { fontSize: 12, fontWeight: '800', color: '#475569' },
  wordHeroBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    backgroundColor: '#F0FDF4',
    borderWidth: 1.5,
    borderColor: '#86EFAC',
    borderRadius: 18,
    padding: 16,
  },
  wordHeroStack: { flexDirection: 'column', alignItems: 'center' },
  wordArtImg: { width: 150, height: 95, borderRadius: 16 },
  bigTargetWord: { fontSize: 32, fontWeight: '900', color: '#064E3B' },
  phoneticLine: { fontSize: 16, fontWeight: '800', color: '#15803D' },
  syllablePill: {
    alignSelf: 'flex-start',
    backgroundColor: '#FEF3C7',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  syllableTxt: { fontSize: 13.5, fontWeight: '900', color: '#92400E' },
  meaningLine: { fontSize: 13.5, fontWeight: '700', color: '#334155' },
  audioRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10, marginTop: 4 },
  listenWordBtn: {
    backgroundColor: '#16A34A',
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 9,
  },
  listenWordTxt: { fontSize: 13.5, fontWeight: '900', color: '#FFFFFF' },
  speedSwitch: {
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
  voiceBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    padding: 14,
    alignItems: 'center',
    gap: 10,
  },
  phasePill: { borderRadius: 999, borderWidth: 1.5, paddingHorizontal: 14, paddingVertical: 5 },
  phasePillTxt: { fontSize: 12.5, fontWeight: '900' },
  micCenterRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12, flexWrap: 'wrap' },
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
    gap: 6,
  },
  youSaidTitle: { fontSize: 13, fontWeight: '900', color: '#065F46' },
  youSaidLive: { fontSize: 16, fontWeight: '800', color: '#0F172A', fontStyle: 'italic' },
  youSaidFinal: { fontSize: 18, fontWeight: '900', color: '#064E3B' },
  youSaidPlaceholder: { fontSize: 13, fontWeight: '600', color: '#64748B' },
  feedbackCard: {
    backgroundColor: '#ECFDF5',
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: '#86EFAC',
    padding: 14,
    gap: 8,
  },
  feedbackCardRetry: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FCA5A5',
  },
  feedbackHeadline: { fontSize: 15.5, fontWeight: '900' },
  fbRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
  fbDot: { fontSize: 13, fontWeight: '900', color: '#16A34A' },
  fbTxt: { flex: 1, fontSize: 13.5, fontWeight: '700', color: '#1E293B', lineHeight: 19 },
  guidanceLine: { fontSize: 12.5, fontWeight: '700', color: '#334155', marginTop: 2 },
  limitationLine: { fontSize: 11.5, fontWeight: '600', color: '#64748B' },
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
