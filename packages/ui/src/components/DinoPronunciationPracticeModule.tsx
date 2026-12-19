import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useResponsive } from '../hooks/useResponsive';
import { useLanguage } from '../theme/LanguageContext';
import { EquippedAccessory, useStudentAuth } from '../theme/StudentAuthContext';
import { cardShadow, radii } from '../theme/tokens';
import {
  detectAvailableMicrophones,
  getPreferredAudioRecorderMimeType,
  isSpeechRecognitionSupported,
  isSpeechSynthesisSupported,
  openSafeMicrophoneStream,
  requestMicAndStartRecognition,
  speakText,
  SpeechRecognitionInstance,
  stopSpeaking,
} from '../utils/speechSupport';
import { DinoButton } from './DinoButton';
import { StudentModuleRoundItem } from './DinoModuleRoundsRunner';
import { TalkingDinoAvatar } from './TalkingDinoAvatar';

interface PronunciationWordItem {
  word: string;
  phonetic: string;
  syllables: string;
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

const IDLE_BAR_LEVELS = [10, 16, 24, 18, 28, 14, 14, 28, 18, 24, 16, 10];

function normalizeWords(round: StudentModuleRoundItem | null): PronunciationWordItem[] {
  if (!round) return [];
  const rawItems = round.content?.items;
  if (Array.isArray(rawItems) && rawItems.length > 0) {
    return rawItems.map((it: any) => ({
      word: String(it.word || round.audio_text || 'Environment'),
      phonetic: String(it.phonetic || ''),
      syllables: String(it.syllables || it.word || ''),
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
      meaning_en: round.description || target,
      meaning_ta: '',
      example_sentence: target,
      pronunciation_tip: String(round.content?.phonetic_tip || round.explanation || ''),
    },
  ];
}

function cleanRoundLabel(title: string): string {
  return title.replace(/^(Round\s+\d+):/i, '$1 :').trim();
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
  const isTwoColMeaning = width >= 560;
  const displayName =
    studentFirstName || student?.fullName?.trim().split(/\s+/)[0] || 'Student';

  const [rounds, setRounds] = useState<StudentModuleRoundItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeRound, setActiveRound] = useState<StudentModuleRoundItem | null>(null);
  const [allRoundsOpen, setAllRoundsOpen] = useState(false);
  const [mobileStep, setMobileStep] = useState<'rounds' | 'activity'>('rounds');
  const [showHint, setShowHint] = useState(false);
  const [pronSpeed, setPronSpeed] = useState<number>(0.85);
  const [micCapturedByW, setMicCapturedByW] = useState<Record<number, boolean>>({});
  const [recordSeconds, setRecordSeconds] = useState(0);

  const [currentWIdx, setCurrentWIdx] = useState(0);
  const [recognizedByW, setRecognizedByW] = useState<Record<number, string>>({});
  const [evalByW, setEvalByW] = useState<Record<number, PronunciationEvalResult>>({});
  const [recordedUrlsByW, setRecordedUrlsByW] = useState<Record<number, string>>({});

  const [isRecording, setIsRecording] = useState(false);
  const [isReplaying, setIsReplaying] = useState(false);
  const [micNotice, setMicNotice] = useState<string | null>(null);
  const [waveLevels, setWaveLevels] = useState<number[]>(IDLE_BAR_LEVELS);
  const [checkingWord, setCheckingWord] = useState(false);
  const [submittingRound, setSubmittingRound] = useState(false);
  const [roundResult, setRoundResult] = useState<RoundSubmitResult | null>(null);

  const speechRecRef = useRef<SpeechRecognitionInstance | null>(null);
  const mediaRecorderRef = useRef<any>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafIdRef = useRef<number | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const playbackAudioRef = useRef<HTMLAudioElement | null>(null);
  const recordedUrlsRef = useRef<Record<number, string>>({});

  useEffect(() => {
    recordedUrlsRef.current = recordedUrlsByW;
  }, [recordedUrlsByW]);

  const stopPlaybackOnly = useCallback(() => {
    if (playbackAudioRef.current) {
      try {
        playbackAudioRef.current.pause();
        playbackAudioRef.current.currentTime = 0;
      } catch {
        // Ignore reset error
      }
      playbackAudioRef.current = null;
    }
    setIsReplaying(false);
  }, []);

  const stopWaveformMeter = useCallback(() => {
    if (rafIdRef.current !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }
    if (audioCtxRef.current) {
      try {
        void audioCtxRef.current.close();
      } catch {
        // Ignore close error
      }
      audioCtxRef.current = null;
    }
    setWaveLevels(IDLE_BAR_LEVELS);
  }, []);

  const stopRecordingAndAudio = useCallback(() => {
    stopSpeaking();
    stopPlaybackOnly();
    stopWaveformMeter();
    if (speechRecRef.current) {
      try {
        speechRecRef.current.abort();
      } catch {
        // Ignore abort error
      }
      speechRecRef.current = null;
    }
    let waitingRecorderStop = false;
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        waitingRecorderStop = true;
        mediaRecorderRef.current.stop();
      } catch {
        waitingRecorderStop = false;
      }
    }
    if (!waitingRecorderStop && mediaStreamRef.current) {
      try {
        mediaStreamRef.current.getTracks().forEach((tr) => tr.stop());
      } catch {
        // Ignore stream cleanup error
      }
      mediaStreamRef.current = null;
    }
    setIsRecording(false);
  }, [stopPlaybackOnly, stopWaveformMeter]);

  const clearRecordedUrls = useCallback(() => {
    Object.values(recordedUrlsRef.current).forEach((blobUrl) => {
      if (Platform.OS === 'web' && typeof URL !== 'undefined' && blobUrl.startsWith('blob:')) {
        try {
          URL.revokeObjectURL(blobUrl);
        } catch {
          // Ignore revoke error
        }
      }
    });
    setRecordedUrlsByW({});
  }, []);

  useEffect(() => {
    if (!isRecording) {
      setRecordSeconds(0);
      return;
    }
    const id = setInterval(() => {
      setRecordSeconds((s) => {
        if (s + 1 >= 30) {
          stopRecordingAndAudio();
          return 30;
        }
        return s + 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [isRecording, stopRecordingAndAudio]);

  useEffect(() => {
    return () => {
      stopRecordingAndAudio();
      clearRecordedUrls();
    };
  }, [stopRecordingAndAudio, clearRecordedUrls]);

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
        if (prev) {
          return list.find((r) => r.round_number === prev.round_number) || prev;
        }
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
    stopRecordingAndAudio();
    clearRecordedUrls();
    setError(null);
    setMicNotice(null);
    setAllRoundsOpen(false);
    setCurrentWIdx(0);
    setRecognizedByW({});
    setMicCapturedByW({});
    setEvalByW({});
    setShowHint(false);
    setRoundResult(null);
    setActiveRound(r);
  }

  const wordItems = normalizeWords(activeRound);
  const totalWords = Math.max(1, wordItems.length);
  const safeWIdx = Math.min(currentWIdx, totalWords - 1);
  const currentWord = wordItems[safeWIdx];
  const currentSpoken = recognizedByW[safeWIdx] ?? '';
  const currentEval = evalByW[safeWIdx];
  const currentRecordingUrl = recordedUrlsByW[safeWIdx];
  const evaluatedCount = Object.keys(evalByW).length;
  const wordProgressPct = Math.round((evaluatedCount / totalWords) * 100);
  const hasVoiceCapture = Boolean(currentRecordingUrl || micCapturedByW[safeWIdx]);

  const completedRoundsCount = rounds.filter((r) => r.status === 'completed').length;
  const pronProgressPct = rounds.length
    ? Math.round((completedRoundsCount / rounds.length) * 100)
    : 0;

  const visibleSidebarRounds = React.useMemo(() => {
    if (!rounds.length) return [];
    const curNum = activeRound?.round_number ?? 1;
    const startIdx = Math.max(0, Math.min(rounds.length - 5, curNum - 2));
    return rounds.slice(startIdx, startIdx + 5);
  }, [rounds, activeRound]);

  function startWebAudioWaveform(stream: MediaStream) {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const AudioCtxCtor =
      (window as any).AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtxCtor) return;
    try {
      const ctx = new AudioCtxCtor() as AudioContext;
      audioCtxRef.current = ctx;
      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => {});
      }
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 32;
      source.connect(analyser);
      const dataArr = new Uint8Array(analyser.frequencyBinCount);

      const tick = () => {
        if (!audioCtxRef.current) return;
        analyser.getByteFrequencyData(dataArr);
        const bars = Array.from({ length: 12 }, (_, idx) => {
          const bin = dataArr[idx % dataArr.length] || 0;
          return Math.max(8, Math.min(34, Math.round(8 + (bin / 255) * 26)));
        });
        setWaveLevels(bars);
        rafIdRef.current = requestAnimationFrame(tick);
      };
      rafIdRef.current = requestAnimationFrame(tick);
    } catch {
      // Ignore AudioContext fallback quirks cleanly
    }
  }

  function handleListenTargetWord(textToSpeak: string, customRate = pronSpeed) {
    stopPlaybackOnly();
    if (Platform.OS !== 'web' && !isSpeechSynthesisSupported()) {
      setMicNotice(
        t(
          'Text-to-speech audio is unavailable on this device.',
          'இந்தச் சாதனத்தில் ஒலி உதவியாளர் இல்லை.'
        )
      );
      return;
    }
    const speedMode: 'slow' | 'normal' | 'fast' =
      customRate <= 0.85 ? 'slow' : customRate >= 1.15 ? 'fast' : 'normal';
    speakText(textToSpeak, { rate: customRate, speedMode, pitch: 1.05, ignoreMute: true });
  }

  async function handleStartRecording() {
    if (isRecording) {
      stopRecordingAndAudio();
      return;
    }
    stopSpeaking();
    stopPlaybackOnly();
    setError(null);
    setMicNotice(null);

    const targetIdx = safeWIdx;
    let startedAny = false;

    if (Platform.OS === 'web') {
      const micOpen = await openSafeMicrophoneStream();
      if (!micOpen.ok) {
        setMicNotice(micOpen.message);
        return;
      } else {
        const stream = micOpen.stream;
        mediaStreamRef.current = stream;
        startWebAudioWaveform(stream);
        void detectAvailableMicrophones();
        if (typeof window !== 'undefined' && typeof (window as any).MediaRecorder === 'function') {
          const RecorderCtor = (window as any).MediaRecorder;
          const preferredMime = getPreferredAudioRecorderMimeType();
          const recorder = preferredMime
            ? new RecorderCtor(stream, { mimeType: preferredMime })
            : new RecorderCtor(stream);
          audioChunksRef.current = [];
          recorder.ondataavailable = (ev: any) => {
            if (ev?.data && ev.data.size > 0) {
              audioChunksRef.current.push(ev.data);
            }
          };
          recorder.onstop = () => {
            stopWaveformMeter();
            if (audioChunksRef.current.length > 0 && typeof URL !== 'undefined') {
              const blob = new Blob(audioChunksRef.current, {
                type: recorder.mimeType || 'audio/webm',
              });
              const url = URL.createObjectURL(blob);
              setRecordedUrlsByW((prev) => {
                const old = prev[targetIdx];
                if (old && old.startsWith('blob:')) {
                  try {
                    URL.revokeObjectURL(old);
                  } catch {
                    // Ignore revoke error
                  }
                }
                return { ...prev, [targetIdx]: url };
              });
            }
            if (mediaStreamRef.current) {
              mediaStreamRef.current.getTracks().forEach((tr) => tr.stop());
              mediaStreamRef.current = null;
            }
          };
          mediaRecorderRef.current = recorder;
          recorder.start(250);
          startedAny = true;
        }
      }
    }

    if (isSpeechRecognitionSupported()) {
      const recOut = await requestMicAndStartRecognition({
        skipMicPrecheck: startedAny,
        onTranscript: (transcript) => {
          setRecognizedByW((prev) => ({ ...prev, [targetIdx]: transcript }));
          if (transcript.trim()) {
            setMicCapturedByW((prev) => ({ ...prev, [targetIdx]: true }));
          }
        },
        onError: (status, msg) => {
          if (status === 'denied' || !startedAny) {
            setMicNotice(msg);
          }
        },
        onEnd: () => {
          speechRecRef.current = null;
          if (!mediaRecorderRef.current || mediaRecorderRef.current.state === 'inactive') {
            setIsRecording(false);
            stopWaveformMeter();
          }
        },
      });
      if (recOut.status === 'started' && recOut.recognition) {
        speechRecRef.current = recOut.recognition;
        startedAny = true;
      } else if (recOut.status === 'denied' && recOut.message) {
        setMicNotice(recOut.message);
        stopRecordingAndAudio();
        return;
      } else if (!startedAny && recOut.message) {
        setMicNotice(recOut.message);
      }
    } else if (!startedAny) {
      setMicNotice(
        t(
          'Speech recognition is unavailable in this browser. Type the practiced word below to check pronunciation feedback.',
          'இந்த உலாவியில் பேச்சு அறிதல் இல்லை. கருத்துப் பெற நீங்கள் பேசிய சொல்லைக் கீழே தட்டச்சு செய்யவும்.'
        )
      );
    }

    if (startedAny) {
      setIsRecording(true);
    }
  }

  function handleReplayRecording() {
    if (!currentRecordingUrl || Platform.OS !== 'web') return;
    if (isReplaying) {
      stopPlaybackOnly();
      return;
    }
    stopSpeaking();
    try {
      const audioEl = new Audio(currentRecordingUrl);
      playbackAudioRef.current = audioEl;
      setIsReplaying(true);
      audioEl.onended = () => {
        setIsReplaying(false);
        playbackAudioRef.current = null;
      };
      audioEl.onerror = () => {
        setIsReplaying(false);
        playbackAudioRef.current = null;
      };
      void audioEl.play();
    } catch {
      setIsReplaying(false);
    }
  }

  function handleRetryWord() {
    stopRecordingAndAudio();
    setError(null);
    setMicNotice(null);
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
      if (next[safeWIdx]?.startsWith('blob:') && typeof URL !== 'undefined') {
        try {
          URL.revokeObjectURL(next[safeWIdx]);
        } catch {
          // Ignore revoke error
        }
      }
      delete next[safeWIdx];
      return next;
    });
  }

  async function handleSubmitPronunciation() {
    if (!activeRound || !sessionToken || !currentWord || checkingWord) return;
    stopRecordingAndAudio();
    const spokenVal = currentSpoken.trim();
    const hasAudio = Boolean(currentRecordingUrl || micCapturedByW[safeWIdx]);

    if (!hasAudio) {
      setError(
        t(
          'Voice recording is required for Pronunciation Practice. Tap the green microphone button and say the word aloud!',
          'உச்சரிப்புப் பயிற்சிக்கு உங்கள் குரல் பதிவு அவசியம். மைக்ரோஃபோனைத் தட்டி சொல்லைச் சொல்லுங்கள்!'
        )
      );
      return;
    }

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
          round_number: activeRound.round_number,
          word_index: safeWIdx,
          target_word: currentWord.word,
          recognized_word: spokenVal,
          phonetic: currentWord.phonetic,
          syllables: currentWord.syllables,
          pronunciation_tip: currentWord.pronunciation_tip,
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
      setEvalByW((prev) => ({ ...prev, [safeWIdx]: data as PronunciationEvalResult }));
    } catch {
      setError(t('Network error checking pronunciation.', 'உச்சரிப்பு சரிபார்ப்பதில் பிழை.'));
    } finally {
      setCheckingWord(false);
    }
  }

  async function handleCompleteRound() {
    if (!activeRound || !sessionToken || submittingRound) return;
    stopRecordingAndAudio();
    setError(null);
    setSubmittingRound(true);
    try {
      const answersArr = wordItems.map((_, idx) => {
        const txt = (recognizedByW[idx] ?? '').trim();
        if (txt) return txt;
        if (recordedUrlsByW[idx]) return '__AUDIO_RECORDED__';
        return '';
      });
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
      setRoundResult(data as RoundSubmitResult);
      await loadRounds();
      await refreshProfile(apiUrl);
      onProgressUpdated?.();
    } catch {
      setError(t('Network error saving pronunciation round.', 'சுற்றைச் சேமிப்பதில் பிழை.'));
    } finally {
      setSubmittingRound(false);
    }
  }

  function handleNextWord() {
    stopRecordingAndAudio();
    setError(null);
    setMicNotice(null);
    if (safeWIdx < totalWords - 1) {
      setCurrentWIdx(safeWIdx + 1);
    } else {
      void handleCompleteRound();
    }
  }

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

  // ROUND COMPLETED RESULTS SCREEN
  if (roundResult && activeRound) {
    const matchedWordsCount = roundResult.item_feedback.filter((f) => f.correct).length;
    const totalWordsRound = Math.max(1, roundResult.item_feedback.length);
    const practiceMoreCount = Math.max(0, totalWordsRound - matchedWordsCount);
    const nextRoundObj = rounds.find((r) => r.round_number === activeRound.round_number + 1);
    const levelProgressPct = rounds.length
      ? Math.round((completedRoundsCount / rounds.length) * 100)
      : 0;

    return (
      <View style={styles.pageWrap}>
        <View style={styles.breadcrumbRow}>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              stopRecordingAndAudio();
              onBackToDashboard?.();
            }}
            style={styles.breadcrumbPill}
          >
            <Text style={styles.breadcrumbTxt}>
              🏠 {t('Dashboard', 'டாஷ்போர்டு')} › {t('Pronunciation Practice', 'உச்சரிப்பு பயிற்சி')} ›{' '}
              {cleanRoundLabel(activeRound.title)}
            </Text>
          </Pressable>
        </View>

        <View style={styles.completedCard}>
          <View style={[styles.completedRow, !isDesktop && styles.completedCol]}>
            <View style={styles.completedMascotCol}>
              <TalkingDinoAvatar
                size="lg"
                accessories={equippedAccessories}
                showControls={false}
                showSpeechBubble={false}
              />
            </View>

            <View style={styles.completedRightCol}>
              <View style={styles.emeraldRibbon}>
                <Text style={styles.emeraldRibbonTxt}>
                  🏆{' '}
                  {roundResult.passed
                    ? t('Round Completed!', 'சுற்று முடிந்தது!')
                    : t('Keep Practicing!', 'மீண்டும் முயற்சிக்கவும்!')}
                </Text>
              </View>

              <Text style={styles.greatJobTitle}>
                {roundResult.passed
                  ? t(`Great Job, ${displayName}!`, `நன்று, ${displayName}!`)
                  : t(`Nice Effort, ${displayName}!`, `நல்ல முயற்சி, ${displayName}!`)}
              </Text>
              <Text style={styles.greatJobSub}>
                {roundResult.passed
                  ? t(
                      `You have completed Pronunciation Practice Round ${roundResult.round_number}!`,
                      `உச்சரிப்பு பயிற்சி சுற்று ${roundResult.round_number}-ஐ வெற்றிகரமாக முடித்துவிட்டீர்கள்!`
                    )
                  : roundResult.feedback_message}
              </Text>

              <View style={styles.statsSummaryBox}>
                <View style={styles.statsColItem}>
                  <Text style={styles.statEmojiCircle}>✅</Text>
                  <Text style={styles.statSmallLbl}>
                    {t('Words Matched', 'பொருந்திய சொற்கள்')}
                  </Text>
                  <Text style={[styles.statValLarge, { color: '#15803D' }]}>
                    {matchedWordsCount} / {totalWordsRound}
                  </Text>
                </View>

                <View style={styles.statsDivider} />

                <View style={styles.statsColItem}>
                  <Text style={styles.statEmojiCircle}>🗣️</Text>
                  <Text style={styles.statSmallLbl}>
                    {t('Needs Practice', 'மேலும் பயிற்சி')}
                  </Text>
                  <Text style={[styles.statValLarge, { color: '#B45309' }]}>
                    {practiceMoreCount} / {totalWordsRound}
                  </Text>
                </View>

                <View style={styles.statsDivider} />

                <View style={styles.statsColItem}>
                  <Text style={styles.statEmojiCircle}>🎯</Text>
                  <Text style={styles.statSmallLbl}>{t('Round Score', 'சுற்று மதிப்பெண்')}</Text>
                  <Text style={[styles.statValLarge, { color: '#15803D' }]}>
                    {roundResult.score_percent}%
                  </Text>
                </View>
              </View>

              <View style={styles.rewardsBox}>
                <Text style={styles.rewardsBoxHeading}>
                  🎁 {t('Rewards Earned', 'பெற்ற வெகுமதிகள்')}
                </Text>
                <View style={styles.rewardsFlex}>
                  <View style={styles.rewardMiniCard}>
                    <Text style={styles.rewardIcon}>🪙</Text>
                    <Text style={styles.rewardCoinNum}>+{roundResult.coins_earned}</Text>
                    <Text style={styles.rewardLbl}>{t('Dino Coins', 'நாணயங்கள்')}</Text>
                  </View>

                  <View style={styles.rewardMiniCard}>
                    <Text style={styles.rewardIcon}>⭐</Text>
                    <Text style={styles.rewardXpNum}>+{roundResult.xp_earned}</Text>
                    <Text style={styles.rewardLbl}>XP</Text>
                  </View>

                  <View style={styles.levelBox}>
                    <View style={styles.levelTop}>
                      <View style={styles.levelTag}>
                        <Text style={styles.levelTagTxt}>
                          {t('Pronunciation Progress', 'உச்சரிப்பு முன்னேற்றம்')}
                        </Text>
                      </View>
                      <Text style={styles.levelPct}>
                        {completedRoundsCount}/{rounds.length} ({levelProgressPct}%)
                      </Text>
                    </View>
                    <View style={styles.levelTrack}>
                      <View style={[styles.levelFill, { width: `${levelProgressPct}%` }]} />
                    </View>
                    <Text style={styles.levelNote}>
                      {roundResult.passed
                        ? t(
                            `Round ${roundResult.round_number} saved cleanly in PostgreSQL`,
                            `சுற்று ${roundResult.round_number} சேமிக்கப்பட்டது`
                          )
                        : t(
                            'Score 60%+ to unlock the next round',
                            'அடுத்த சுற்றைத் திறக்க 60%+ பெறவும்'
                          )}
                    </Text>
                  </View>
                </View>
              </View>

              <View style={styles.completedBtnRow}>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    setRoundResult(null);
                    if (!isDesktop) {
                      setMobileStep('rounds');
                    } else {
                      setAllRoundsOpen(true);
                    }
                  }}
                  style={({ pressed }) => [styles.actionBtnSoft, pressed && styles.pressedBtn]}
                >
                  <Text style={styles.actionBtnDarkTxt}>← {t('Back to Rounds', 'சுற்றுகள்')}</Text>
                </Pressable>

                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    setMobileStep('activity');
                    openRound(activeRound);
                  }}
                  style={({ pressed }) => [styles.actionBtnOutline, pressed && styles.pressedBtn]}
                >
                  <Text style={styles.actionBtnDarkTxt}>↻ {t('Retry', 'மீண்டும்')}</Text>
                </Pressable>

                {nextRoundObj && nextRoundObj.status !== 'locked' ? (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => {
                      setMobileStep('activity');
                      openRound(nextRoundObj);
                    }}
                    style={({ pressed }) => [styles.actionBtnGreen, pressed && styles.pressedBtn]}
                  >
                    <Text style={styles.actionBtnWhiteTxt}>
                      {t('Next Round', 'அடுத்த சுற்று')} →
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            </View>
          </View>
        </View>
      </View>
    );
  }

  const fmtRecTime = `00:${recordSeconds < 10 ? '0' : ''}${recordSeconds} / 00:30`;

  // DEDICATED COMPACT MOBILE 3-SCREEN FLOW MATCHING REFERENCE SCREEN 3
  if (!isDesktop) {
    return (
      <View style={styles.mobilePageWrap}>
        {mobileStep === 'rounds' ? (
          <View style={styles.mobileTitleBannerRow}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text numberOfLines={1} style={styles.mobileModuleTitle}>
                🎧 {t('Pronunciation Practice', 'உச்சரிப்பு பயிற்சி')}
              </Text>
              <Text numberOfLines={1} style={styles.mobileModuleSub}>
                ✅ {completedRoundsCount}/{rounds.length} {t('Rounds', 'சுற்றுகள்')} • {t('Account:', 'மொத்தம்:')} {(student?.totalXp ?? 0).toLocaleString()} XP • 🪙 {student?.coinsBalance ?? 0}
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
                stopRecordingAndAudio();
                setMobileStep('rounds');
              }}
              style={({ pressed }) => [styles.mobileHeaderBackRow, pressed && styles.pressedBtn]}
            >
              <Text style={styles.mobileHeaderBackArrow}>←</Text>
              <Text numberOfLines={1} style={styles.mobileHeaderTitle}>
                {t('Pronunciation Practice', 'உச்சரிப்பு பயிற்சி')}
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
          <View style={styles.errorBanner}>
            <Text style={styles.errorTxt}>⚠️ {error}</Text>
          </View>
        ) : null}

        {mobileStep === 'rounds' ? (
          <View style={styles.leftRoundCard}>
            <View style={styles.selectRoundHead}>
              <Text style={styles.selectRoundTitle}>
                🎯 {t('Select a Round', 'சுற்றைத் தேர்ந்தெடுக்கவும்')}
              </Text>
              <Pressable accessibilityRole="button" onPress={() => setAllRoundsOpen(true)}>
                <Text style={styles.viewAllLink}>
                  {t('View All Rounds ›', 'அனைத்து சுற்றுகள் ›')}
                </Text>
              </Pressable>
            </View>
            <View style={styles.roundRowsList}>
              {visibleSidebarRounds.map((r) => {
                const isActive = activeRound?.round_number === r.round_number;
                const isDone = r.status === 'completed';
                const isLocked = r.status === 'locked';
                return (
                  <Pressable
                    key={r.id}
                    accessibilityRole="button"
                    onPress={() => {
                      openRound(r);
                      if (r.status !== 'locked') setMobileStep('activity');
                    }}
                    style={({ pressed }) => [
                      styles.roundPillRow,
                      isActive && styles.roundPillActive,
                      isLocked && styles.roundPillLocked,
                      pressed && styles.pressedBtn,
                    ]}
                  >
                    <View
                      style={[
                        styles.roundPlayBadge,
                        isDone && styles.roundPlayDone,
                        isActive && styles.roundPlayCurrent,
                        isLocked && styles.roundPlayLocked,
                      ]}
                    >
                      <Text style={styles.roundPlayTxt}>{isLocked ? '🔒' : '▶'}</Text>
                    </View>
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.roundRowLabel,
                        isActive && styles.roundRowLabelActive,
                        isLocked && styles.roundRowLabelLocked,
                      ]}
                    >
                      {cleanRoundLabel(r.title)}
                    </Text>
                    <Text style={styles.roundRightIcon}>
                      {isDone ? '✅' : isLocked ? '🔒' : '▶'}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : activeRound && currentWord ? (
          <View style={styles.mobileActivityCard}>
            {/* Top Round + Q Counter + Validated Progress Bar */}
            <View style={styles.refRoundHeaderCol}>
              <View style={styles.refRoundMetaRow}>
                <Text numberOfLines={1} style={styles.refRoundTitleDark}>
                  {cleanRoundLabel(activeRound.title)}
                </Text>
                <Text style={styles.refQCounterDark}>
                  Q {safeWIdx + 1}/{totalWords}
                </Text>
              </View>
              <View style={styles.refProgRow}>
                <View style={[styles.progressTrack, { flex: 1 }]}>
                  <View style={[styles.progressFill, { width: `${wordProgressPct}%` }]} />
                </View>
                <Text style={styles.refProgPctTxt}>
                  {evaluatedCount}/{totalWords} ({wordProgressPct}%)
                </Text>
              </View>
            </View>

            <Text style={styles.refPronPromptLead}>
              {t('Pronounce the word:', 'சொல்லை உச்சரிக்கவும்:')}
            </Text>

            {/* Target Word Green Pill Card + Illustration Badge */}
            <View style={styles.refWordCardRow}>
              <View style={styles.refWordGreenHighlight}>
                <Text style={styles.refWordBigTxt}>{currentWord.word}</Text>
                {currentWord.phonetic ? (
                  <Text style={styles.phoneticTxt}>{currentWord.phonetic}</Text>
                ) : null}
              </View>
              <View style={styles.refWordArtBadge}>
                <Text style={{ fontSize: 30 }}>🗣️</Text>
              </View>
            </View>

            {/* Side-by-side Listen + Speed Controls matching Reference */}
            <View style={styles.refAudioRowSplit}>
              <View style={styles.refListenGroup}>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => handleListenTargetWord(currentWord.word)}
                  style={({ pressed }) => [styles.refListenGreenBtn, pressed && styles.pressedBtn]}
                >
                  <Text style={styles.refListenGreenTxt}>▶ {t('Listen', 'கேள்')}</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('Replay word audio', 'மீண்டும் கேள்')}
                  onPress={() => handleListenTargetWord(currentWord.word)}
                  style={({ pressed }) => [styles.refReplayIconBtn, pressed && styles.pressedBtn]}
                >
                  <Text style={styles.pronAudioPillSoftTxt}>↻</Text>
                </Pressable>
              </View>

              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  const nxt = pronSpeed <= 0.85 ? 1.0 : pronSpeed <= 1.05 ? 1.15 : 0.85;
                  setPronSpeed(nxt);
                  handleListenTargetWord(currentWord.word, nxt);
                }}
                style={({ pressed }) => [styles.refSpeedSelectBtn, pressed && styles.pressedBtn]}
              >
                <Text style={styles.refSpeedSelectTxt}>
                  {t('Speed', 'வேகம்')} {pronSpeed <= 0.85 ? '0.8x' : pronSpeed >= 1.15 ? '1.2x' : '1.0x'} ▾
                </Text>
              </Pressable>
            </View>

            {/* Full-Width Hint Accordion matching Reference */}
            <View style={{ gap: 6 }}>
              <Pressable
                accessibilityRole="button"
                onPress={() => setShowHint((h) => !h)}
                style={({ pressed }) => [styles.refHintAccordion, pressed && styles.pressedBtn]}
              >
                <Text numberOfLines={1} style={styles.refHintAccordionTxt}>
                  💡 {t('Hint:', 'உதவி:')}{' '}
                  {currentWord.syllables || currentWord.word}
                </Text>
                <Text style={styles.refAccordionChevron}>{showHint ? '▴' : '▾'}</Text>
              </Pressable>
              {showHint ? (
                <View style={styles.hintRevealBox}>
                  <Text style={styles.hintRevealTxt}>
                    {currentWord.pronunciation_tip ? `${currentWord.pronunciation_tip} • ` : ''}
                    {currentWord.meaning_en}
                    {currentWord.example_sentence ? ` — "${currentWord.example_sentence}"` : ''}
                  </Text>
                </View>
              ) : null}
            </View>

            {/* Prominent Red Circular Mic + Waveform + 00:00 / 00:30 Timer */}
            <View style={styles.micStageArea}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                  isRecording ? t('Stop Recording', 'பதிவை நிறுத்து') : t('Record Pronunciation', 'உச்சரிப்பு பதிவு')
                }
                onPress={() => void handleStartRecording()}
                style={({ pressed }) => [
                  styles.refRedMicOuter,
                  isRecording && styles.refRedMicOuterActive,
                  pressed && styles.pressedBtn,
                ]}
              >
                <View style={[styles.refRedMicInner, isRecording && styles.refRedMicInnerActive]}>
                  <Text style={{ fontSize: 28 }}>{isRecording ? '⏹️' : '🎙️'}</Text>
                </View>
              </Pressable>

              <View style={styles.refWaveformWideRow}>
                {waveLevels.map((h, i) => (
                  <View
                    key={`pw-${i}`}
                    style={{
                      width: 4,
                      height: isRecording ? h : Math.min(18, h),
                      borderRadius: 99,
                      backgroundColor: isRecording ? '#16A34A' : '#4ADE80',
                    }}
                  />
                ))}
              </View>

              <Text style={styles.refTimerTxt}>
                {isRecording ? `🔴 ${fmtRecTime} • ${t('Tap to Stop', 'நிறுத்து')}` : fmtRecTime}
              </Text>

              {currentRecordingUrl ? (
                <Pressable onPress={handleReplayRecording} style={styles.pronAudioPillSoft}>
                  <Text style={styles.pronAudioPillSoftTxt}>
                    {isReplaying ? `⏹️ ${t('Stop Replay', 'நிறுத்து')}` : `▶️ ${t('Replay Recording', 'மீண்டும் கேள்')}`}
                  </Text>
                </Pressable>
              ) : null}

              {micNotice ? (
                <View style={styles.micNoticeBox}>
                  <Text style={styles.micNoticeTxt}>{micNotice}</Text>
                </View>
              ) : null}

              {currentSpoken ? (
                <Text style={styles.refCapturedLine}>
                  🎙️ {t('Heard:', 'கேட்டது:')} "{currentSpoken}"
                </Text>
              ) : null}
            </View>

            {/* Feedback appears strictly after Submit Answer / Check Pronunciation */}
            {currentEval ? (
              <View style={styles.feedbackBody}>
                <View
                  style={[
                    styles.matchBanner,
                    currentEval.matched ? styles.matchBannerGood : styles.matchBannerRetry,
                  ]}
                >
                  <Text
                    style={[
                      styles.matchBannerTxt,
                      { color: currentEval.matched ? '#14532D' : '#991B1B' },
                    ]}
                  >
                    {currentEval.headline}
                  </Text>
                </View>
                {currentEval.feedback_points.map((pt, idx) => (
                  <View key={idx} style={styles.feedbackBulletRow}>
                    <Text style={styles.feedbackCheckDot}>✓</Text>
                    <Text style={styles.feedbackBulletTxt}>{pt}</Text>
                  </View>
                ))}
              </View>
            ) : null}

            {/* Clean Bottom Row: Retry | Submit Answer / Next Question / Finish */}
            <View style={styles.mobileActionRow}>
              <Pressable
                accessibilityRole="button"
                onPress={handleRetryWord}
                style={({ pressed }) => [styles.refBottomRetryBtn, pressed && styles.pressedBtn]}
              >
                <Text style={styles.refBottomRetryTxt}>↻ {t('Retry', 'மீண்டும்')}</Text>
              </Pressable>

              {!currentEval ? (
                <Pressable
                  accessibilityRole="button"
                  disabled={!hasVoiceCapture || checkingWord}
                  onPress={() => void handleSubmitPronunciation()}
                  style={({ pressed }) => [
                    styles.refBottomSubmitBtn,
                    (!hasVoiceCapture || checkingWord) && styles.btnDisabledSoft,
                    pressed && hasVoiceCapture && styles.pressedBtn,
                  ]}
                >
                  <Text style={styles.refBottomSubmitTxt}>
                    {checkingWord
                      ? t('Checking...', 'சரிபார்க்கிறது...')
                      : `✓ ${t('Submit Answer', 'சமர்ப்பி')}`}
                  </Text>
                </Pressable>
              ) : safeWIdx < totalWords - 1 ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={handleNextWord}
                  style={({ pressed }) => [styles.refBottomSubmitBtn, pressed && styles.pressedBtn]}
                >
                  <Text style={styles.refBottomSubmitTxt}>{t('Next Question', 'அடுத்தது')} →</Text>
                </Pressable>
              ) : (
                <Pressable
                  accessibilityRole="button"
                  disabled={submittingRound}
                  onPress={() => void handleCompleteRound()}
                  style={({ pressed }) => [styles.refBottomSubmitBtn, pressed && styles.pressedBtn]}
                >
                  <Text style={styles.refBottomSubmitTxt}>
                    {submittingRound ? t('Saving...', 'சேமிக்கிறது...') : `🏆 ${t('Finish', 'முடி')}`}
                  </Text>
                </Pressable>
              )}
            </View>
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
              <View style={styles.modalHead}>
                <Text style={styles.modalTitle}>
                  🗣️ {t('All Pronunciation Rounds', 'அனைத்து சுற்றுகள்')} ({rounds.length}/100)
                </Text>
                <DinoButton
                  label={t('✕ Close', '✕ மூடு')}
                  variant="outline"
                  onPress={() => setAllRoundsOpen(false)}
                />
              </View>
              <ScrollView style={{ maxHeight: 430 }} contentContainerStyle={styles.allRoundsGrid}>
                {Array.from({ length: Math.max(100, rounds.length) }).map((_, i) => {
                  const rn = i + 1;
                  const found = rounds.find((r) => r.round_number === rn);
                  const isUnpub = !found;
                  const isDone = found?.status === 'completed';
                  const isLocked = found?.status === 'locked';
                  return (
                    <Pressable
                      key={rn}
                      disabled={isUnpub || isLocked}
                      onPress={() => {
                        if (found) {
                          openRound(found);
                          setMobileStep('activity');
                        }
                      }}
                      style={[
                        styles.roundGridCell,
                        isDone && styles.roundGridDone,
                        activeRound?.round_number === rn && styles.roundGridActive,
                        (isUnpub || isLocked) && styles.roundGridMuted,
                      ]}
                    >
                      <Text style={styles.roundGridNum}>R{rn}</Text>
                      <Text style={styles.roundGridStatus}>
                        {isUnpub ? t('Soon', 'விரைவில்') : isDone ? '✅' : isLocked ? '🔒' : '▶'}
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

  return (
    <View style={styles.pageWrap}>
      {/* Breadcrumb Pill matching Reference */}
      <View style={styles.breadcrumbRow}>
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            stopRecordingAndAudio();
            onBackToDashboard?.();
          }}
          style={({ pressed }) => [styles.breadcrumbPill, pressed && styles.pressedBtn]}
        >
          <Text style={styles.breadcrumbTxt}>
            🏠 {t('Dashboard', 'டாஷ்போர்டு')} › {t('Pronunciation Practice', 'உச்சரிப்பு பயிற்சி')}
          </Text>
        </Pressable>
      </View>

      {/* Top Hero Row: Static Dino Mascot on Left + Title & 4 Real DB Stats on Right */}
      <View style={[styles.heroStageRow, !isDesktop && styles.heroStageCol]}>
        <View style={styles.heroMascotCol}>
          <TalkingDinoAvatar
            size={width < 520 ? 'md' : 'lg'}
            accessories={equippedAccessories}
            showControls={false}
            showSpeechBubble={false}
          />
        </View>

        <View style={styles.heroRightCol}>
          <View style={styles.heroTitleBlock}>
            <Text style={styles.heroTitle}>
              🗣️ {t('Pronunciation Practice', 'உச்சரிப்பு பயிற்சி')}
            </Text>
            <Text style={styles.heroSub}>
              {t(
                'Learn to pronounce words correctly and speak confidently!',
                'சொற்களைத் சரியாக உச்சரித்து நம்பிக்கையுடன் பேசக் கற்றுக்கொள்ளுங்கள்!'
              )}
            </Text>
          </View>

          <View style={styles.topStatsStrip}>
            <View style={styles.topStatCell}>
              <Text style={styles.topStatIcon}>⭐</Text>
              <View>
                <Text style={styles.topStatVal}>{completedRoundsCount}</Text>
                <Text style={styles.topStatLbl}>{t('Rounds Completed', 'முடித்த சுற்றுகள்')}</Text>
              </View>
            </View>

            <View style={styles.topStatDivider} />

            <View style={styles.topStatCell}>
              <Text style={styles.topStatIcon}>🏆</Text>
              <View>
                <Text style={styles.topStatVal}>{(student?.totalXp ?? 0).toLocaleString()}</Text>
                <Text style={styles.topStatLbl}>{t('Account XP', 'மொத்த XP')}</Text>
              </View>
            </View>

            <View style={styles.topStatDivider} />

            <View style={styles.topStatCell}>
              <Text style={styles.topStatIcon}>🪙</Text>
              <View>
                <Text style={styles.topStatVal}>{student?.coinsBalance ?? 0}</Text>
                <Text style={styles.topStatLbl}>{t('Dino Coins', 'டைனோ நாணயங்கள்')}</Text>
              </View>
            </View>

            <View style={styles.topStatDivider} />

            <View style={styles.topStatCell}>
              <Text style={styles.topStatIcon}>📊</Text>
              <View>
                <Text style={styles.topStatVal}>{pronProgressPct}%</Text>
                <Text style={styles.topStatLbl}>
                  {t('Pronunciation Progress', 'உச்சரிப்பு முன்னேற்றம்')}
                </Text>
              </View>
            </View>
          </View>
        </View>
      </View>

      {error ? (
        <View style={styles.errorBanner}>
          <Text style={styles.errorTxt}>⚠️ {error}</Text>
        </View>
      ) : null}

      {/* Main 3-Column Workspace matching Reference Image */}
      <View style={[styles.workspaceGrid, !isDesktop && styles.workspaceStack]}>
        {/* LEFT PANEL: SELECT A ROUND */}
        <View style={[styles.leftRoundCard, !isDesktop && styles.fullWidthCol]}>
          <View style={styles.selectRoundHead}>
            <Text style={styles.selectRoundTitle}>
              🎯 {t('Select a Round', 'சுற்றைத் தேர்ந்தெடுக்கவும்')}
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => setAllRoundsOpen(true)}
            >
              <Text style={styles.viewAllLink}>
                {t('View All Rounds ›', 'அனைத்து சுற்றுகள் ›')}
              </Text>
            </Pressable>
          </View>

          <View style={styles.roundRowsList}>
            {visibleSidebarRounds.map((r) => {
              const isActive = activeRound?.round_number === r.round_number;
              const isDone = r.status === 'completed';
              const isLocked = r.status === 'locked';
              return (
                <Pressable
                  key={r.id}
                  accessibilityRole="button"
                  onPress={() => openRound(r)}
                  style={({ pressed }) => [
                    styles.roundPillRow,
                    isActive && styles.roundPillActive,
                    isLocked && styles.roundPillLocked,
                    pressed && styles.pressedBtn,
                  ]}
                >
                  <View
                    style={[
                      styles.roundPlayBadge,
                      isDone && styles.roundPlayDone,
                      isActive && styles.roundPlayCurrent,
                      isLocked && styles.roundPlayLocked,
                    ]}
                  >
                    <Text style={styles.roundPlayTxt}>{isLocked ? '🔒' : '▶'}</Text>
                  </View>
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.roundRowLabel,
                      isActive && styles.roundRowLabelActive,
                      isLocked && styles.roundRowLabelLocked,
                    ]}
                  >
                    {cleanRoundLabel(r.title)}
                  </Text>
                  <Text style={styles.roundRightIcon}>
                    {isDone ? '✅' : isLocked ? '🔒' : isActive ? '🟢' : ''}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* CENTER PANEL: PRONUNCIATION EXERCISE */}
        <View style={styles.centerCard}>
          {activeRound && currentWord ? (
            <>
              <View style={styles.centerHeaderRow}>
                <View style={styles.roundPillBadge}>
                  <Text style={styles.roundPillBadgeTxt}>
                    {cleanRoundLabel(activeRound.title)}
                  </Text>
                </View>
                <Text style={styles.wordCounterTxt}>
                  {t(`Word ${safeWIdx + 1} / ${totalWords}`, `சொல் ${safeWIdx + 1} / ${totalWords}`)}
                </Text>
              </View>

              {/* Big Word Banner Pill + Listen Button + IPA Phonetics */}
              <View style={styles.wordFocusWrap}>
                <View style={styles.wordBannerPill}>
                  <Text style={styles.practiceWordTxt}>{currentWord.word}</Text>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t(
                      'Listen to correct pronunciation',
                      'சரியான உச்சரிப்பைக் கேளுங்கள்'
                    )}
                    onPress={() => handleListenTargetWord(currentWord.word)}
                    style={({ pressed }) => [styles.speakerBtn, pressed && styles.pressedBtn]}
                  >
                    <Text style={styles.speakerEmoji}>🔊</Text>
                  </Pressable>
                </View>

                {currentWord.phonetic ? (
                  <Text style={styles.phoneticTxt}>{currentWord.phonetic}</Text>
                ) : null}
                {currentWord.syllables ? (
                  <Text style={styles.syllableTxt}>
                    {t('Syllables:', 'அசைகள்:')} {currentWord.syllables}
                  </Text>
                ) : null}
              </View>

              {/* Real Waveform + Green Circular Mic Button matching Reference */}
              <View style={styles.micStageArea}>
                <View style={styles.micWaveRow}>
                  <View style={styles.waveCluster}>
                    {waveLevels.slice(0, 6).map((h, i) => (
                      <View
                        key={`wl-${i}`}
                        style={[
                          styles.waveBar,
                          { height: h },
                          isRecording && styles.waveBarActive,
                        ]}
                      />
                    ))}
                  </View>

                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={
                      isRecording
                        ? t('Stop Recording', 'பதிவை நிறுத்து')
                        : t('Tap to Record Pronunciation', 'உச்சரிப்பைப் பதிவு செய்யத் தட்டவும்')
                    }
                    onPress={() => void handleStartRecording()}
                    style={({ pressed }) => [
                      styles.bigMicOuter,
                      isRecording && styles.bigMicOuterActive,
                      pressed && styles.pressedBtn,
                    ]}
                  >
                    <View
                      style={[
                        styles.bigMicInner,
                        isRecording && styles.bigMicInnerActive,
                      ]}
                    >
                      <Text style={styles.bigMicEmoji}>{isRecording ? '⏹️' : '🎙️'}</Text>
                    </View>
                  </Pressable>

                  <View style={styles.waveCluster}>
                    {waveLevels.slice(6, 12).map((h, i) => (
                      <View
                        key={`wr-${i}`}
                        style={[
                          styles.waveBar,
                          { height: h },
                          isRecording && styles.waveBarActive,
                        ]}
                      />
                    ))}
                  </View>
                </View>

                <Text style={styles.micActionLabel}>
                  {isRecording
                    ? t('Recording... Tap to Stop Recording', 'பதிவு செய்கிறது... நிறுத்த தட்டவும்')
                    : t('Tap to Record', 'பதிவு செய்ய தட்டவும்')}
                </Text>

                <View style={styles.recordingButtonsRow}>
                  <DinoButton
                    label={
                      isRecording
                        ? t('⏹️ Stop Recording', '⏹️ பதிவை நிறுத்து')
                        : t('🎙️ Start Recording', '🎙️ பதிவைத் தொடங்கு')
                    }
                    variant={isRecording ? 'secondary' : 'primary'}
                    onPress={() => void handleStartRecording()}
                  />

                  <DinoButton
                    label={
                      isReplaying
                        ? t('⏹️ Stop Replay', '⏹️ நிறுத்து')
                        : t('▶️ Replay Recording', '▶️ மீண்டும் கேள்')
                    }
                    variant="outline"
                    disabled={!currentRecordingUrl}
                    onPress={handleReplayRecording}
                  />
                </View>

                {micNotice ? (
                  <View style={styles.micNoticeBox}>
                    <Text style={styles.micNoticeTxt}>{micNotice}</Text>
                  </View>
                ) : null}
              </View>

              {/* Desktop Voice Recording Control + Strict Mic Requirement */}
              <View style={styles.inputSubmitRow}>
                <Text style={styles.inputLbl}>
                  {currentSpoken
                    ? `${t('Captured Speech:', 'கேட்கப்பட்ட சொல்:')} "${currentSpoken}"`
                    : t(
                        'Tap Record above and speak the word aloud before checking pronunciation:',
                        'மேலே மைக்ரோஃபோனைத் தட்டி சொல்லைச் சொன்ன பின் சரிபார்க்கவும்:'
                      )}
                </Text>
                <View style={styles.inputFlexLine}>
                  <Pressable
                    accessibilityRole="button"
                    disabled={!hasVoiceCapture || checkingWord}
                    onPress={() => void handleSubmitPronunciation()}
                    style={({ pressed }) => [
                      styles.submitPronBtn,
                      (!hasVoiceCapture || checkingWord) && styles.btnDisabledSoft,
                      pressed && hasVoiceCapture && styles.pressedBtn,
                    ]}
                  >
                    <Text style={styles.submitPronTxt}>
                      {checkingWord
                        ? t('Checking...', 'சரிபார்க்கிறது...')
                        : t('✓ Submit Pronunciation', '✓ சமர்ப்பி')}
                    </Text>
                  </Pressable>
                </View>
              </View>

              {/* Bottom 2-Column Meaning + Example Box matching Reference */}
              <View style={[styles.meaningExampleBox, !isTwoColMeaning && styles.meaningExampleStack]}>
                <View style={styles.meaningCol}>
                  <View style={styles.meTitleRow}>
                    <Text style={styles.meEmoji}>📖</Text>
                    <Text style={styles.meHeading}>{t('Meaning:', 'பொருள்:')}</Text>
                  </View>
                  <Text style={styles.meBody}>{currentWord.meaning_en}</Text>
                  {mode === 'ta' && currentWord.meaning_ta ? (
                    <Text style={styles.meTamil}>({currentWord.meaning_ta})</Text>
                  ) : null}
                </View>

                {isTwoColMeaning ? <View style={styles.meDivider} /> : null}

                <View style={styles.meaningCol}>
                  <View style={styles.meTitleRow}>
                    <Text style={styles.meEmoji}>💡</Text>
                    <Text style={styles.meHeading}>{t('Example:', 'எடுத்துக்காட்டு:')}</Text>
                    {currentWord.example_sentence && isSpeechSynthesisSupported() ? (
                      <Pressable
                        accessibilityRole="button"
                        onPress={() => handleListenTargetWord(currentWord.example_sentence)}
                        style={styles.miniAudioBtn}
                      >
                        <Text style={styles.miniAudioTxt}>🔊</Text>
                      </Pressable>
                    ) : null}
                  </View>
                  <Text style={styles.meBody}>{currentWord.example_sentence}</Text>
                </View>
              </View>
            </>
          ) : null}
        </View>

        {/* RIGHT PANEL: REAL AI FEEDBACK (No fabricated feedback before submitting!) */}
        <View style={[styles.rightFeedbackCard, !isDesktop && styles.fullWidthCol]}>
          <View style={styles.feedbackHeadRow}>
            <View style={styles.feedbackIconCircle}>
              <Text style={styles.feedbackIconEmoji}>🌿</Text>
            </View>
            <Text style={styles.feedbackPanelTitle}>
              {t('AI Feedback', 'AI கருத்து')}
            </Text>
          </View>

          {currentEval ? (
            <View style={styles.feedbackBody}>
              <View
                style={[
                  styles.matchBanner,
                  currentEval.matched ? styles.matchBannerGood : styles.matchBannerRetry,
                ]}
              >
                <Text
                  style={[
                    styles.matchBannerTxt,
                    { color: currentEval.matched ? '#14532D' : '#991B1B' },
                  ]}
                >
                  {currentEval.headline}
                </Text>
              </View>

              {currentEval.recognized_word ? (
                <View style={styles.recognizedRow}>
                  <Text style={styles.recognizedLbl}>
                    {t('Recognized:', 'கேட்கப்பட்ட சொல்:')}
                  </Text>
                  <Text style={styles.recognizedVal}>"{currentEval.recognized_word}"</Text>
                </View>
              ) : null}

              <View style={styles.feedbackPointsList}>
                {currentEval.feedback_points.map((pt, idx) => (
                  <View key={idx} style={styles.feedbackBulletRow}>
                    <Text style={styles.feedbackCheckDot}>✓</Text>
                    <Text style={styles.feedbackBulletTxt}>{pt}</Text>
                  </View>
                ))}
              </View>

              <View style={styles.guidanceBox}>
                <Text style={styles.guidanceTitle}>
                  🗣️ {t('Pronunciation Guidance:', 'உச்சரிப்பு வழிகாட்டி:')}
                </Text>
                <Text style={styles.guidanceTxt}>{currentEval.pronunciation_guidance}</Text>
              </View>

              <Text style={styles.limitationTxt}>ℹ️ {currentEval.limitation_note}</Text>
              <Text style={styles.engineTxt}>
                {currentEval.engine_source.startsWith('gemini:')
                  ? `✨ ${t('Gemini AI Coach', 'Gemini AI பயிற்சியாளர்')}`
                  : `🛡️ ${t('Built-in Pronunciation Coach', 'உள்ளமைந்த உச்சரிப்பு பயிற்சியாளர்')}`}
              </Text>
            </View>
          ) : (
            <View style={styles.feedbackBody}>
              <View style={styles.awaitingBox}>
                <Text style={styles.awaitingTitle}>
                  🎙️ {t('Ready to Practice', 'பயிற்சி செய்யத் தயார்')}
                </Text>
                <Text style={styles.awaitingSub}>
                  {t(
                    'Feedback appears after you record and click Submit Pronunciation.',
                    'பதிவு செய்து சமர்ப்பித்த பின்பே இங்கே கருத்து காட்டப்படும்.'
                  )}
                </Text>
              </View>

              <View style={styles.feedbackPointsList}>
                <View style={styles.feedbackBulletRow}>
                  <Text style={styles.feedbackCheckDot}>1</Text>
                  <Text style={styles.feedbackBulletTxt}>
                    {t(
                      'Tap 🔊 Listen to hear the exact word pronunciation.',
                      'சரியான உச்சரிப்பைக் கேட்க 🔊 அழுத்தவும்.'
                    )}
                  </Text>
                </View>
                <View style={styles.feedbackBulletRow}>
                  <Text style={styles.feedbackCheckDot}>2</Text>
                  <Text style={styles.feedbackBulletTxt}>
                    {t(
                      'Tap Record and say the word aloud (or type it below if mic speech-to-text is unavailable).',
                      'மைக்ரோஃபோனில் சொல்லைப் பேசவும் (அல்லது கீழே தட்டச்சு செய்யவும்).'
                    )}
                  </Text>
                </View>
                <View style={styles.feedbackBulletRow}>
                  <Text style={styles.feedbackCheckDot}>3</Text>
                  <Text style={styles.feedbackBulletTxt}>
                    {t(
                      'Browser speech check verifies recognized words; use Replay Recording to hear your own voice clarity.',
                      'உலாவி சொல்லின் துல்லியத்தை மட்டுமே சரிபார்க்கும்; Replay Recording மூலம் உங்கள் குரலைக் கேளுங்கள்.'
                    )}
                  </Text>
                </View>
              </View>
            </View>
          )}
        </View>
      </View>

      {/* Bottom Progress & Controls Bar matching Reference */}
      <View style={styles.bottomControlsCard}>
        <View style={styles.progressSection}>
          <Text style={styles.progressLbl}>{t('Progress', 'முன்னேற்றம்')}</Text>
          <View style={styles.progressTrack}>
            <View
              style={[
                styles.progressFill,
                { width: `${wordProgressPct}%` },
              ]}
            />
          </View>
          <Text style={styles.progressFraction}>
            {evaluatedCount} / {totalWords}
          </Text>
        </View>

        <View style={styles.bottomButtonsCluster}>
          <Pressable
            accessibilityRole="button"
            onPress={() => setAllRoundsOpen(true)}
            style={({ pressed }) => [styles.backRoundsBtn, pressed && styles.pressedBtn]}
          >
            <Text style={styles.backRoundsTxt}>
              ← {t('Back to Rounds', 'சுற்றுகள்')}
            </Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            onPress={handleRetryWord}
            style={({ pressed }) => [styles.retryBtn, pressed && styles.pressedBtn]}
          >
            <Text style={styles.retryBtnTxt}>↻ {t('Retry', 'மீண்டும்')}</Text>
          </Pressable>

          {safeWIdx < totalWords - 1 ? (
            <Pressable
              accessibilityRole="button"
              onPress={handleNextWord}
              style={({ pressed }) => [styles.nextWordBtn, pressed && styles.pressedBtn]}
            >
              <Text style={styles.nextWordTxt}>
                {t('Next Word', 'அடுத்த சொல்')} →
              </Text>
            </Pressable>
          ) : (
            <Pressable
              accessibilityRole="button"
              disabled={submittingRound}
              onPress={() => void handleCompleteRound()}
              style={({ pressed }) => [styles.nextWordBtn, pressed && styles.pressedBtn]}
            >
              <Text style={styles.nextWordTxt}>
                {submittingRound
                  ? t('Saving Round...', 'சேமிக்கிறது...')
                  : t('🏆 Complete Round', '🏆 சுற்றை முடி')}
              </Text>
            </Pressable>
          )}
        </View>
      </View>

      {/* Modal: All 100 Pronunciation Rounds Picker */}
      <Modal
        visible={allRoundsOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setAllRoundsOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHead}>
              <Text style={styles.modalTitle}>
                🗣️ {t('All Pronunciation Rounds', 'அனைத்து உச்சரிப்பு சுற்றுகள்')} ({rounds.length}{' '}
                {t('Published', 'வெளியிடப்பட்டவை')} / 100)
              </Text>
              <DinoButton
                label={t('✕ Close', '✕ மூடு')}
                variant="outline"
                onPress={() => setAllRoundsOpen(false)}
              />
            </View>
            <ScrollView style={{ maxHeight: 430 }} contentContainerStyle={styles.allRoundsGrid}>
              {Array.from({ length: Math.max(100, rounds.length) }).map((_, i) => {
                const rn = i + 1;
                const found = rounds.find((r) => r.round_number === rn);
                const isUnpub = !found;
                const isDone = found?.status === 'completed';
                const isLocked = found?.status === 'locked';
                return (
                  <Pressable
                    key={rn}
                    disabled={isUnpub || isLocked}
                    onPress={() => {
                      if (found) openRound(found);
                    }}
                    style={[
                      styles.roundGridCell,
                      isDone && styles.roundGridDone,
                      activeRound?.round_number === rn && styles.roundGridActive,
                      (isUnpub || isLocked) && styles.roundGridMuted,
                    ]}
                  >
                    <Text style={styles.roundGridNum}>R{rn}</Text>
                    <Text style={styles.roundGridStatus}>
                      {isUnpub
                        ? t('Soon', 'விரைவில்')
                        : isDone
                          ? '✅'
                          : isLocked
                            ? '🔒'
                            : '▶'}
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
  pageWrap: {
    gap: 12,
    width: '100%',
    maxWidth: 1180,
    alignSelf: 'center',
  },
  loadingCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: radii.xl,
    padding: 36,
    alignItems: 'center',
    gap: 12,
    borderWidth: 2,
    borderColor: '#BBF7D0',
    ...cardShadow,
  },
  loadingTxt: {
    fontSize: 15,
    fontWeight: '700',
    color: '#166534',
  },
  breadcrumbRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  breadcrumbPill: {
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
    borderRadius: radii.pill,
    paddingVertical: 6,
    paddingHorizontal: 14,
    borderWidth: 1.5,
    borderColor: '#BBF7D0',
    ...cardShadow,
  },
  breadcrumbTxt: {
    fontSize: 13,
    fontWeight: '800',
    color: '#14532D',
  },
  heroStageRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  heroStageCol: {
    flexDirection: 'column',
    alignItems: 'center',
  },
  heroMascotCol: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroRightCol: {
    flex: 1,
    minWidth: 0,
    width: '100%',
    gap: 10,
  },
  heroTitleBlock: {
    alignItems: 'center',
    gap: 4,
  },
  heroTitle: {
    fontSize: 28,
    fontWeight: '900',
    color: '#14532D',
    textAlign: 'center',
  },
  heroSub: {
    fontSize: 14,
    fontWeight: '700',
    color: '#166534',
    textAlign: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.82)',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: radii.pill,
  },
  topStatsStrip: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-around',
    backgroundColor: 'rgba(255, 253, 246, 0.97)',
    borderRadius: radii.pill,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderWidth: 2,
    borderColor: '#DCFCE7',
    gap: 10,
    ...cardShadow,
  },
  topStatCell: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 6,
  },
  topStatIcon: {
    fontSize: 24,
  },
  topStatVal: {
    fontSize: 17,
    fontWeight: '900',
    color: '#14532D',
  },
  topStatLbl: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },
  topStatDivider: {
    width: 1,
    height: 28,
    backgroundColor: '#DCFCE7',
  },
  errorBanner: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
    borderWidth: 1.5,
    borderRadius: radii.md,
    padding: 10,
  },
  errorTxt: {
    color: '#B91C1C',
    fontWeight: '800',
    fontSize: 13,
  },
  workspaceGrid: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 14,
  },
  workspaceStack: {
    flexDirection: 'column',
  },
  leftRoundCard: {
    width: 246,
    backgroundColor: 'rgba(255, 255, 255, 0.97)',
    borderRadius: radii.xl,
    padding: 14,
    borderWidth: 2,
    borderColor: '#DCFCE7',
    gap: 10,
    ...cardShadow,
  },
  fullWidthCol: {
    width: '100%',
  },
  selectRoundHead: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 6,
  },
  selectRoundTitle: {
    fontSize: 14,
    fontWeight: '900',
    color: '#14532D',
    flexShrink: 1,
  },
  viewAllLink: {
    fontSize: 12,
    fontWeight: '800',
    color: '#15803D',
  },
  roundRowsList: {
    gap: 8,
  },
  roundPillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 9,
    paddingHorizontal: 10,
    borderRadius: radii.pill,
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
  },
  roundPillActive: {
    backgroundColor: '#DCFCE7',
    borderColor: '#16A34A',
  },
  roundPillLocked: {
    backgroundColor: '#F1F5F9',
    opacity: 0.72,
  },
  roundPlayBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#BBF7D0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  roundPlayDone: {
    backgroundColor: '#16A34A',
  },
  roundPlayCurrent: {
    backgroundColor: '#15803D',
  },
  roundPlayLocked: {
    backgroundColor: '#CBD5E1',
  },
  roundPlayTxt: {
    fontSize: 10,
    color: '#FFFFFF',
    fontWeight: '900',
  },
  roundRowLabel: {
    flex: 1,
    minWidth: 0,
    fontSize: 12.5,
    fontWeight: '800',
    color: '#1E293B',
  },
  roundRowLabelActive: {
    color: '#14532D',
  },
  roundRowLabelLocked: {
    color: '#64748B',
  },
  roundRightIcon: {
    fontSize: 13,
  },
  centerCard: {
    flex: 1,
    minWidth: 0,
    width: '100%',
    backgroundColor: 'rgba(255, 255, 255, 0.98)',
    borderRadius: radii.xl,
    padding: 16,
    borderWidth: 2,
    borderColor: '#BBF7D0',
    gap: 14,
    ...cardShadow,
  },
  centerHeaderRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  roundPillBadge: {
    backgroundColor: '#15803D',
    borderRadius: radii.pill,
    paddingVertical: 6,
    paddingHorizontal: 14,
  },
  roundPillBadgeTxt: {
    color: '#FFFFFF',
    fontWeight: '900',
    fontSize: 13,
  },
  wordCounterTxt: {
    fontSize: 14,
    fontWeight: '900',
    color: '#166534',
  },
  wordFocusWrap: {
    alignItems: 'center',
    gap: 6,
  },
  wordBannerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
    backgroundColor: '#F0FDF4',
    borderRadius: radii.pill,
    paddingVertical: 10,
    paddingHorizontal: 26,
    borderWidth: 2,
    borderColor: '#BBF7D0',
    maxWidth: '100%',
  },
  practiceWordTxt: {
    fontSize: 28,
    fontWeight: '900',
    color: '#14532D',
    textAlign: 'center',
  },
  speakerBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#16A34A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  speakerEmoji: {
    fontSize: 19,
  },
  phoneticTxt: {
    fontSize: 15,
    fontWeight: '700',
    color: '#475569',
  },
  syllableTxt: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#15803D',
  },
  micStageArea: {
    alignItems: 'center',
    gap: 8,
    paddingVertical: 2,
  },
  micWaveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  waveCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 36,
  },
  waveBar: {
    width: 4,
    borderRadius: 2,
    backgroundColor: '#86EFAC',
  },
  waveBarActive: {
    backgroundColor: '#16A34A',
  },
  bigMicOuter: {
    width: 82,
    height: 82,
    borderRadius: 41,
    backgroundColor: '#DCFCE7',
    borderWidth: 3,
    borderColor: '#86EFAC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bigMicOuterActive: {
    backgroundColor: '#FEE2E2',
    borderColor: '#FCA5A5',
  },
  bigMicInner: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#16A34A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bigMicInnerActive: {
    backgroundColor: '#DC2626',
  },
  bigMicEmoji: {
    fontSize: 28,
  },
  micActionLabel: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#166534',
  },
  recordingButtonsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 10,
  },
  micNoticeBox: {
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FCD34D',
    borderRadius: radii.md,
    padding: 8,
    width: '100%',
  },
  micNoticeTxt: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#92400E',
    textAlign: 'center',
  },
  inputSubmitRow: {
    gap: 6,
    width: '100%',
  },
  inputLbl: {
    fontSize: 12,
    fontWeight: '800',
    color: '#334155',
  },
  inputFlexLine: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    alignItems: 'center',
  },
  wordInput: {
    flex: 1,
    minWidth: 180,
    backgroundColor: '#F8FAFC',
    borderRadius: radii.md,
    borderWidth: 1.5,
    borderColor: '#BBF7D0',
    paddingVertical: 9,
    paddingHorizontal: 12,
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  submitPronBtn: {
    backgroundColor: '#16A34A',
    borderRadius: radii.pill,
    paddingVertical: 10,
    paddingHorizontal: 16,
    minHeight: 40,
    justifyContent: 'center',
  },
  submitPronTxt: {
    color: '#FFFFFF',
    fontWeight: '900',
    fontSize: 13.5,
  },
  meaningExampleBox: {
    backgroundColor: '#FFFDF5',
    borderRadius: radii.lg,
    borderWidth: 1.5,
    borderColor: '#FDE68A',
    padding: 12,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  meaningExampleStack: {
    flexDirection: 'column',
  },
  meaningCol: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  meDivider: {
    width: 1,
    alignSelf: 'stretch',
    backgroundColor: '#FDE68A',
  },
  meTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  meEmoji: {
    fontSize: 16,
  },
  meHeading: {
    fontSize: 13.5,
    fontWeight: '900',
    color: '#14532D',
  },
  meBody: {
    fontSize: 13,
    fontWeight: '700',
    color: '#334155',
    lineHeight: 18,
  },
  meTamil: {
    fontSize: 13,
    fontWeight: '800',
    color: '#15803D',
  },
  miniAudioBtn: {
    backgroundColor: '#DCFCE7',
    borderRadius: radii.pill,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  miniAudioTxt: {
    fontSize: 12,
  },
  rightFeedbackCard: {
    width: 266,
    backgroundColor: 'rgba(255, 255, 255, 0.97)',
    borderRadius: radii.xl,
    padding: 14,
    borderWidth: 2,
    borderColor: '#DCFCE7',
    gap: 10,
    ...cardShadow,
  },
  feedbackHeadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#DCFCE7',
    paddingBottom: 8,
  },
  feedbackIconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#DCFCE7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  feedbackIconEmoji: {
    fontSize: 18,
  },
  feedbackPanelTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: '#14532D',
  },
  feedbackBody: {
    gap: 10,
  },
  awaitingBox: {
    backgroundColor: '#FFFBEB',
    borderRadius: radii.md,
    padding: 10,
    borderWidth: 1,
    borderColor: '#FDE68A',
    gap: 4,
  },
  awaitingTitle: {
    fontSize: 13.5,
    fontWeight: '900',
    color: '#B45309',
  },
  awaitingSub: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
    lineHeight: 17,
  },
  matchBanner: {
    borderRadius: radii.md,
    padding: 9,
    borderWidth: 1.5,
  },
  matchBannerGood: {
    backgroundColor: '#ECFDF5',
    borderColor: '#86EFAC',
  },
  matchBannerRetry: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
  },
  matchBannerTxt: {
    fontSize: 13,
    fontWeight: '900',
  },
  recognizedRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#F8FAFC',
    borderRadius: radii.md,
    padding: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  recognizedLbl: {
    fontSize: 12,
    fontWeight: '800',
    color: '#475569',
  },
  recognizedVal: {
    fontSize: 13,
    fontWeight: '900',
    color: '#14532D',
  },
  feedbackPointsList: {
    gap: 9,
  },
  feedbackBulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  feedbackCheckDot: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#16A34A',
    color: '#FFFFFF',
    textAlign: 'center',
    fontSize: 11.5,
    fontWeight: '900',
    lineHeight: 20,
  },
  feedbackBulletTxt: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '700',
    color: '#1E293B',
    lineHeight: 17,
  },
  guidanceBox: {
    backgroundColor: '#F0FDF4',
    borderRadius: radii.md,
    padding: 9,
    borderWidth: 1,
    borderColor: '#BBF7D0',
    gap: 3,
  },
  guidanceTitle: {
    fontSize: 12,
    fontWeight: '900',
    color: '#15803D',
  },
  guidanceTxt: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#166534',
    lineHeight: 17,
  },
  limitationTxt: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#475569',
    lineHeight: 16,
  },
  engineTxt: {
    fontSize: 11,
    fontWeight: '800',
    color: '#15803D',
  },
  bottomControlsCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.96)',
    borderRadius: radii.xl,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderWidth: 2,
    borderColor: '#DCFCE7',
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 14,
    ...cardShadow,
  },
  progressSection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    minWidth: 220,
  },
  progressLbl: {
    fontSize: 14,
    fontWeight: '900',
    color: '#14532D',
  },
  progressTrack: {
    flex: 1,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#DCFCE7',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#16A34A',
    borderRadius: 6,
  },
  progressFraction: {
    fontSize: 14,
    fontWeight: '900',
    color: '#166534',
  },
  bottomButtonsCluster: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 10,
  },
  backRoundsBtn: {
    backgroundColor: '#F1F5F9',
    borderRadius: radii.pill,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
  },
  backRoundsTxt: {
    fontSize: 13,
    fontWeight: '800',
    color: '#1E293B',
  },
  retryBtn: {
    backgroundColor: '#FFFBEB',
    borderRadius: radii.pill,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderWidth: 1.5,
    borderColor: '#F59E0B',
  },
  retryBtnTxt: {
    fontSize: 13.5,
    fontWeight: '900',
    color: '#B45309',
  },
  nextWordBtn: {
    backgroundColor: '#16A34A',
    borderRadius: radii.pill,
    paddingVertical: 10,
    paddingHorizontal: 20,
  },
  nextWordTxt: {
    fontSize: 14,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  mobilePageWrap: {
    gap: 10,
    width: '100%',
  },
  mobileTitleBannerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 4,
  },
  mobileModuleTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: '#14532D',
  },
  mobileModuleSub: {
    fontSize: 12,
    fontWeight: '800',
    color: '#15803D',
    marginTop: 2,
  },
  mobileActivityCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.98)',
    borderRadius: radii.xl,
    padding: 12,
    borderWidth: 2,
    borderColor: '#BBF7D0',
    gap: 10,
    ...cardShadow,
  },
  mobileRoundBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    backgroundColor: '#15803D',
    borderRadius: radii.pill,
    paddingVertical: 7,
    paddingHorizontal: 14,
  },
  mobileRoundBarTitle: {
    flex: 1,
    minWidth: 0,
    color: '#FFFFFF',
    fontWeight: '900',
    fontSize: 13,
  },
  mobileRoundBarCounter: {
    color: '#FEF08A',
    fontWeight: '900',
    fontSize: 13,
    flexShrink: 0,
  },
  mobileGuideLine: {
    fontSize: 13,
    fontWeight: '800',
    color: '#15803D',
    textAlign: 'center',
  },
  pronAudioPillGreen: {
    backgroundColor: '#16A34A',
    borderRadius: radii.pill,
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  pronAudioPillGreenTxt: {
    fontSize: 12,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  pronAudioPillSoft: {
    backgroundColor: '#ECFDF5',
    borderRadius: radii.pill,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderWidth: 1.5,
    borderColor: '#86EFAC',
  },
  pronAudioPillSoftTxt: {
    fontSize: 12,
    fontWeight: '800',
    color: '#15803D',
  },
  tipCardAmber: {
    backgroundColor: '#FFFBEB',
    borderRadius: radii.lg,
    borderWidth: 1.5,
    borderColor: '#FDE68A',
    padding: 10,
    gap: 3,
  },
  tipCardHead: {
    fontSize: 12.5,
    fontWeight: '900',
    color: '#92400E',
  },
  tipCardBody: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#334155',
    lineHeight: 18,
  },
  bigMicOuterCompact: {
    width: 78,
    height: 78,
    borderRadius: 39,
    backgroundColor: '#DCFCE7',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: '#4ADE80',
  },
  bigMicInnerCompact: {
    width: 62,
    height: 62,
    borderRadius: 31,
    backgroundColor: '#16A34A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  hintChipBtn: {
    backgroundColor: '#FEF3C7',
    borderRadius: radii.pill,
    paddingVertical: 6,
    paddingHorizontal: 14,
    borderWidth: 1.5,
    borderColor: '#F59E0B',
  },
  hintChipTxt: {
    fontSize: 12.5,
    fontWeight: '900',
    color: '#92400E',
  },
  hintRevealBox: {
    backgroundColor: '#FFFBEB',
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: '#FDE68A',
    padding: 8,
    width: '100%',
  },
  hintRevealTxt: {
    fontSize: 12,
    fontWeight: '700',
    color: '#78350F',
    textAlign: 'center',
  },
  mobileActionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingTop: 4,
  },
  mobileProgressFooter: {
    gap: 5,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  btnDisabledSoft: {
    backgroundColor: '#86EFAC',
    opacity: 0.72,
  },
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
  mobileHeaderTrophyTxt: {
    fontSize: 16,
  },
  refRoundHeaderCol: {
    gap: 6,
  },
  refRoundMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  refRoundTitleDark: {
    flex: 1,
    minWidth: 0,
    fontSize: 14,
    fontWeight: '900',
    color: '#0F172A',
  },
  refQCounterDark: {
    fontSize: 13.5,
    fontWeight: '900',
    color: '#15803D',
    flexShrink: 0,
  },
  refProgRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  refProgPctTxt: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#15803D',
  },
  refPronPromptLead: {
    fontSize: 14,
    fontWeight: '800',
    color: '#1E293B',
  },
  refWordCardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  refWordGreenHighlight: {
    flex: 1,
    minWidth: 0,
    backgroundColor: '#ECFDF5',
    borderRadius: radii.lg,
    borderWidth: 1.5,
    borderColor: '#A7F3D0',
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 2,
  },
  refWordBigTxt: {
    fontSize: 24,
    fontWeight: '900',
    color: '#15803D',
  },
  refWordArtBadge: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: '#FFFBEB',
    borderWidth: 1.5,
    borderColor: '#FDE68A',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  refAudioRowSplit: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  refListenGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  refListenGreenBtn: {
    backgroundColor: '#16A34A',
    borderRadius: radii.pill,
    paddingHorizontal: 16,
    paddingVertical: 9,
    minHeight: 38,
    justifyContent: 'center',
  },
  refListenGreenTxt: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '900',
  },
  refReplayIconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#ECFDF5',
    borderWidth: 1.5,
    borderColor: '#86EFAC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  refSpeedSelectBtn: {
    backgroundColor: '#F8FAFC',
    borderRadius: radii.pill,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
  },
  refSpeedSelectTxt: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#1E293B',
  },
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
    gap: 8,
  },
  refHintAccordionTxt: {
    flex: 1,
    fontSize: 13,
    fontWeight: '800',
    color: '#92400E',
  },
  refAccordionChevron: {
    fontSize: 14,
    fontWeight: '900',
    color: '#64748B',
  },
  refRedMicOuter: {
    width: 78,
    height: 78,
    borderRadius: 39,
    backgroundColor: '#FEE2E2',
    borderWidth: 3,
    borderColor: '#FCA5A5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  refRedMicOuterActive: {
    borderColor: '#EF4444',
    backgroundColor: '#FECACA',
  },
  refRedMicInner: {
    width: 62,
    height: 62,
    borderRadius: 31,
    backgroundColor: '#EF4444',
    alignItems: 'center',
    justifyContent: 'center',
  },
  refRedMicInnerActive: {
    backgroundColor: '#B91C1C',
  },
  refWaveformWideRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    height: 30,
  },
  refTimerTxt: {
    fontSize: 13,
    fontWeight: '800',
    color: '#334155',
  },
  refCapturedLine: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#15803D',
  },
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
  refBottomRetryTxt: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#334155',
  },
  refBottomSubmitBtn: {
    flex: 1.4,
    minHeight: 44,
    borderRadius: radii.pill,
    backgroundColor: '#16A34A',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  refBottomSubmitTxt: {
    fontSize: 13.5,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  pressedBtn: {
    opacity: 0.85,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.52)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  modalCard: {
    width: '100%',
    maxWidth: 740,
    backgroundColor: '#FFFFFF',
    borderRadius: radii.xl,
    padding: 18,
    gap: 14,
    borderWidth: 2,
    borderColor: '#BBF7D0',
    ...cardShadow,
  },
  modalHead: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: '#14532D',
  },
  allRoundsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingVertical: 4,
  },
  roundGridCell: {
    width: 70,
    paddingVertical: 8,
    borderRadius: radii.md,
    borderWidth: 1.5,
    borderColor: '#BBF7D0',
    backgroundColor: '#F0FDF4',
    alignItems: 'center',
    gap: 2,
  },
  roundGridDone: {
    backgroundColor: '#DCFCE7',
    borderColor: '#16A34A',
  },
  roundGridActive: {
    borderColor: '#15803D',
    borderWidth: 2.5,
  },
  roundGridMuted: {
    backgroundColor: '#F1F5F9',
    borderColor: '#E2E8F0',
    opacity: 0.65,
  },
  roundGridNum: {
    fontSize: 13,
    fontWeight: '900',
    color: '#14532D',
  },
  roundGridStatus: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
  },
  completedCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.98)',
    borderRadius: radii.xl,
    padding: 20,
    borderWidth: 2,
    borderColor: '#BBF7D0',
    ...cardShadow,
  },
  completedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 20,
  },
  completedCol: {
    flexDirection: 'column',
  },
  completedMascotCol: {
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 150,
  },
  completedRightCol: {
    flex: 1,
    minWidth: 0,
    width: '100%',
    gap: 12,
    alignItems: 'center',
  },
  emeraldRibbon: {
    backgroundColor: '#15803D',
    borderRadius: radii.pill,
    paddingVertical: 8,
    paddingHorizontal: 24,
  },
  emeraldRibbonTxt: {
    color: '#FFFFFF',
    fontWeight: '900',
    fontSize: 18,
  },
  greatJobTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: '#14532D',
    textAlign: 'center',
  },
  greatJobSub: {
    fontSize: 14,
    fontWeight: '700',
    color: '#475569',
    textAlign: 'center',
  },
  statsSummaryBox: {
    width: '100%',
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-around',
    alignItems: 'center',
    backgroundColor: '#FFFBEB',
    borderRadius: radii.lg,
    padding: 14,
    borderWidth: 2,
    borderColor: '#FDE68A',
    gap: 10,
  },
  statsColItem: {
    alignItems: 'center',
    gap: 4,
    minWidth: 100,
  },
  statEmojiCircle: {
    fontSize: 22,
  },
  statSmallLbl: {
    fontSize: 12,
    fontWeight: '800',
    color: '#475569',
  },
  statValLarge: {
    fontSize: 20,
    fontWeight: '900',
  },
  statsDivider: {
    width: 1,
    height: 36,
    backgroundColor: '#FDE68A',
  },
  rewardsBox: {
    width: '100%',
    backgroundColor: '#ECFDF5',
    borderRadius: radii.lg,
    padding: 14,
    borderWidth: 2,
    borderColor: '#BBF7D0',
    gap: 10,
  },
  rewardsBoxHeading: {
    fontSize: 15,
    fontWeight: '900',
    color: '#14532D',
    textAlign: 'center',
  },
  rewardsFlex: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    alignItems: 'center',
  },
  rewardMiniCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: radii.md,
    paddingVertical: 10,
    paddingHorizontal: 14,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#DCFCE7',
    minWidth: 92,
  },
  rewardIcon: {
    fontSize: 20,
  },
  rewardCoinNum: {
    fontSize: 17,
    fontWeight: '900',
    color: '#B45309',
  },
  rewardXpNum: {
    fontSize: 17,
    fontWeight: '900',
    color: '#15803D',
  },
  rewardLbl: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
  },
  levelBox: {
    flex: 1,
    minWidth: 200,
    backgroundColor: '#FFFFFF',
    borderRadius: radii.md,
    padding: 10,
    borderWidth: 1.5,
    borderColor: '#DCFCE7',
    gap: 6,
  },
  levelTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  levelTag: {
    backgroundColor: '#16A34A',
    borderRadius: radii.pill,
    paddingVertical: 3,
    paddingHorizontal: 10,
  },
  levelTagTxt: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  levelPct: {
    fontSize: 12,
    fontWeight: '800',
    color: '#166534',
  },
  levelTrack: {
    height: 10,
    borderRadius: 5,
    backgroundColor: '#DCFCE7',
    overflow: 'hidden',
  },
  levelFill: {
    height: '100%',
    backgroundColor: '#16A34A',
    borderRadius: 5,
  },
  levelNote: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#475569',
  },
  completedBtnRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 10,
    marginTop: 4,
  },
  actionBtnSoft: {
    backgroundColor: '#ECFDF5',
    borderRadius: radii.pill,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderWidth: 1.5,
    borderColor: '#BBF7D0',
  },
  actionBtnOutline: {
    backgroundColor: '#FFFBEB',
    borderRadius: radii.pill,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderWidth: 1.5,
    borderColor: '#FCD34D',
  },
  actionBtnGreen: {
    backgroundColor: '#16A34A',
    borderRadius: radii.pill,
    paddingVertical: 10,
    paddingHorizontal: 22,
  },
  actionBtnDarkTxt: {
    color: '#14532D',
    fontWeight: '900',
    fontSize: 14,
  },
  actionBtnWhiteTxt: {
    color: '#FFFFFF',
    fontWeight: '900',
    fontSize: 14,
  },
});
