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
  AudioInputDeviceInfo,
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

interface SpeakingExerciseItem {
  id?: string;
  topic?: string;
  prompt: string;
  instruction?: string;
  example_sentence?: string;
  hint?: string;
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
        it.instruction || 'Speak 1–3 clear sentences in English, or type your response below.'
      ),
      example_sentence: String(it.example_sentence || it.sample_answer || round.audio_text || ''),
      hint: String(it.hint || round.explanation || 'Use complete English sentences cleanly.'),
      keywords: Array.isArray(it.keywords) ? it.keywords.map(String) : [],
    }));
  }
  return [
    {
      id: `sp-${round.round_number}-1`,
      topic: round.title,
      prompt: String(round.content?.prompt || round.description || round.title),
      instruction: 'Speak 1–3 clear, complete sentences in English.',
      example_sentence: String(round.content?.sample_answer || round.audio_text || ''),
      hint: String(round.explanation || 'Use full sentences with polite words and clear topic details.'),
      keywords: Array.isArray(round.content?.keywords) ? round.content.keywords.map(String) : [],
    },
  ];
}

function cleanRoundLabel(title: string): string {
  return title.replace(/^(Round\s+\d+):/i, '$1 :').trim();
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
  const isTabletUp = width >= 660;
  const displayName =
    studentFirstName || student?.fullName?.trim().split(/\s+/)[0] || 'Student';

  const [rounds, setRounds] = useState<StudentModuleRoundItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeRound, setActiveRound] = useState<StudentModuleRoundItem | null>(null);
  const [allRoundsOpen, setAllRoundsOpen] = useState(false);
  const [mobileStep, setMobileStep] = useState<'rounds' | 'activity'>('rounds');
  const [recordSeconds, setRecordSeconds] = useState(0);

  const [currentQIdx, setCurrentQIdx] = useState(0);
  const [answersByQ, setAnswersByQ] = useState<Record<number, string>>({});
  const [evalByQ, setEvalByQ] = useState<Record<number, SpeakingEvalResult>>({});
  const [recordedUrlsByQ, setRecordedUrlsByQ] = useState<Record<number, string>>({});
  const [showHint, setShowHint] = useState(false);

  const [isRecording, setIsRecording] = useState(false);
  const [isReplaying, setIsReplaying] = useState(false);
  const [micNotice, setMicNotice] = useState<string | null>(null);
  const [availableMics, setAvailableMics] = useState<AudioInputDeviceInfo[]>([]);
  const [selectedMicId, setSelectedMicId] = useState<string>('');
  const [waveLevels, setWaveLevels] = useState<number[]>([8, 14, 22, 28, 22, 14, 10, 16, 24, 18, 12, 8]);
  const [checkingAnswer, setCheckingAnswer] = useState(false);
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
    recordedUrlsRef.current = recordedUrlsByQ;
  }, [recordedUrlsByQ]);

  const stopPlaybackOnly = useCallback(() => {
    if (playbackAudioRef.current) {
      try {
        playbackAudioRef.current.pause();
        playbackAudioRef.current.currentTime = 0;
      } catch {
        // Ignore audio reset errors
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
        // Ignore AudioContext close error
      }
      audioCtxRef.current = null;
    }
    setWaveLevels([8, 14, 22, 28, 22, 14, 10, 16, 24, 18, 12, 8]);
  }, []);

  const stopRecordingAndAudio = useCallback(() => {
    stopSpeaking();
    stopPlaybackOnly();
    stopWaveformMeter();
    if (speechRecRef.current) {
      try {
        speechRecRef.current.abort();
      } catch {
        // Ignore recognition abort errors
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
        // Ignore track stop errors
      }
      mediaStreamRef.current = null;
    }
    setIsRecording(false);
  }, [stopPlaybackOnly, stopWaveformMeter]);

  useEffect(() => {
    void detectAvailableMicrophones().then((list) => {
      setAvailableMics(list);
      if (list.length > 0 && !selectedMicId) {
        setSelectedMicId(list[0].deviceId);
      }
    });
  }, [selectedMicId]);

  const clearRecordedUrls = useCallback(() => {
    Object.values(recordedUrlsRef.current).forEach((blobUrl) => {
      if (Platform.OS === 'web' && typeof URL !== 'undefined' && blobUrl.startsWith('blob:')) {
        try {
          URL.revokeObjectURL(blobUrl);
        } catch {
          // Ignore URL revoke errors
        }
      }
    });
    setRecordedUrlsByQ({});
  }, []);

  useEffect(() => {
    if (!isRecording) {
      setRecordSeconds(0);
      return;
    }
    const id = setInterval(() => {
      setRecordSeconds((s) => {
        if (s + 1 >= 60) {
          stopRecordingAndAudio();
          return 60;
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
      const res = await fetch(`${apiUrl}/student/modules/speaking/rounds`, {
        headers: { Authorization: `Bearer ${sessionToken}` },
      });
      if (res.status === 401) {
        handleUnauthorized();
        return;
      }
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(data?.error?.message || data?.detail || t('Could not load speaking rounds.', 'பேசும் சுற்றுகளை ஏற்ற முடியவில்லை.'));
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
    setCurrentQIdx(0);
    setAnswersByQ({});
    setEvalByQ({});
    setShowHint(false);
    setRoundResult(null);
    setActiveRound(r);
  }

  const exercises = normalizeExercises(activeRound);
  const totalQ = Math.max(1, exercises.length);
  const safeQIdx = Math.min(currentQIdx, totalQ - 1);
  const currentEx = exercises[safeQIdx];
  const currentText = answersByQ[safeQIdx] ?? '';
  const currentEval = evalByQ[safeQIdx];
  const currentRecordingUrl = recordedUrlsByQ[safeQIdx];

  const completedRoundsCount = rounds.filter((r) => r.status === 'completed').length;
  const speakingProgressPct = rounds.length
    ? Math.round((completedRoundsCount / rounds.length) * 100)
    : 0;
  const evalEntries = Object.values(evalByQ);
  const checkedCount = evalEntries.length;
  const sessionProgressPct = Math.round((checkedCount / totalQ) * 100);
  const totalWordsSpoken = Object.values(answersByQ)
    .join(' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
  const totalMatchedKeywords = evalEntries.reduce(
    (acc, ev) => acc + (ev.matched_keywords?.length || 0),
    0
  );
  const averageCheckedScore =
    checkedCount > 0
      ? Math.round(evalEntries.reduce((acc, ev) => acc + ev.score_percent, 0) / checkedCount)
      : null;

  // Visible 5 sequential rounds around active round (matching reference Select a Round card)
  const visibleSidebarRounds = React.useMemo(() => {
    if (!rounds.length) return [];
    const curNum = activeRound?.round_number ?? 1;
    const startIdx = Math.max(0, Math.min(rounds.length - 5, curNum - 2));
    return rounds.slice(startIdx, startIdx + 5);
  }, [rounds, activeRound]);

  function startSpeakingWaveform(stream: MediaStream) {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const Ctor = (window as any).AudioContext || (window as any).webkitAudioContext;
    if (!Ctor) return;
    try {
      const ctx = new Ctor() as AudioContext;
      audioCtxRef.current = ctx;
      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => {});
      }
      const src = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 32;
      src.connect(analyser);
      const dataArr = new Uint8Array(analyser.frequencyBinCount);
      const tick = () => {
        if (!audioCtxRef.current) return;
        analyser.getByteFrequencyData(dataArr);
        setWaveLevels(
          Array.from({ length: 12 }, (_, idx) => {
            const bin = dataArr[idx % dataArr.length] || 0;
            return Math.max(8, Math.min(34, Math.round(8 + (bin / 255) * 26)));
          })
        );
        rafIdRef.current = requestAnimationFrame(tick);
      };
      rafIdRef.current = requestAnimationFrame(tick);
    } catch {
      // Ignore AudioContext fallback quirks
    }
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

    const qTargetIdx = safeQIdx;
    let startedAny = false;

    // 1. Capture real audio cleanly via safe helper (no duplicate getUserMedia lock!)
    if (Platform.OS === 'web') {
      const micOpen = await openSafeMicrophoneStream(selectedMicId || undefined);
      if (!micOpen.ok) {
        setMicNotice(micOpen.message);
        return;
      } else {
        const stream = micOpen.stream;
        mediaStreamRef.current = stream;
        startSpeakingWaveform(stream);
        void detectAvailableMicrophones().then((mics) => {
          if (mics.length > 0) setAvailableMics(mics);
        });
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
              const blob = new Blob(audioChunksRef.current, { type: recorder.mimeType || 'audio/webm' });
              const nextUrl = URL.createObjectURL(blob);
              setRecordedUrlsByQ((prev) => {
                const old = prev[qTargetIdx];
                if (old && old.startsWith('blob:')) {
                  try {
                    URL.revokeObjectURL(old);
                  } catch {
                    // Ignore revoke errors
                  }
                }
                return { ...prev, [qTargetIdx]: nextUrl };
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

    // 2. Start Speech-to-Text transcription without opening a competing getUserMedia stream
    if (isSpeechRecognitionSupported()) {
      const recRes = await requestMicAndStartRecognition({
        skipMicPrecheck: startedAny,
        onTranscript: (transcript) => {
          setAnswersByQ((prev) => ({ ...prev, [qTargetIdx]: transcript }));
        },
        onError: (status, msg) => {
          if (status === 'denied') {
            setMicNotice(msg);
          } else if (!startedAny) {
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
      if (recRes.status === 'started' && recRes.recognition) {
        speechRecRef.current = recRes.recognition;
        startedAny = true;
      } else if (recRes.status === 'denied' && recRes.message) {
        setMicNotice(recRes.message);
        stopRecordingAndAudio();
        return;
      } else if (!startedAny && recRes.message) {
        setMicNotice(recRes.message);
      }
    } else if (!startedAny) {
      setMicNotice(
        t(
          'Speech recognition is unavailable in this browser. Type your spoken English sentence in the text box below.',
          'இந்த உலாவியில் பேச்சு அறிதல் இல்லை. கீழே உள்ள பெட்டியில் தட்டச்சு செய்யவும்.'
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

  function handleRetryQuestion() {
    stopRecordingAndAudio();
    setError(null);
    setMicNotice(null);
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
      if (next[safeQIdx]?.startsWith('blob:') && typeof URL !== 'undefined') {
        try {
          URL.revokeObjectURL(next[safeQIdx]);
        } catch {
          // Ignore revoke errors
        }
      }
      delete next[safeQIdx];
      return next;
    });
  }

  async function handleSubmitCurrentAnswer() {
    if (!activeRound || !sessionToken || !currentEx || checkingAnswer) return;
    stopRecordingAndAudio();
    const textVal = currentText.trim();
    if (!textVal) {
      setError(
        t(
          'Please speak into the microphone or type your sentence before submitting.',
          'சமர்ப்பிக்கும் முன் மைக்ரோஃபோனில் பேசவும் அல்லது கீழே தட்டச்சு செய்யவும்.'
        )
      );
      return;
    }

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
          round_number: activeRound.round_number,
          question_index: safeQIdx,
          spoken_text: textVal,
          prompt_text: currentEx.prompt,
          example_sentence: currentEx.example_sentence || '',
          keywords: currentEx.keywords || [],
          language: mode,
        }),
      });
      if (res.status === 401) {
        handleUnauthorized();
        return;
      }
      const data = await res.json().catch(() => null);
      if (!res.ok || !data) {
        setError(data?.error?.message || data?.detail || t('Could not evaluate answer.', 'பதிலை மதிப்பிட முடியவில்லை.'));
        return;
      }
      setEvalByQ((prev) => ({ ...prev, [safeQIdx]: data as SpeakingEvalResult }));
    } catch {
      setError(t('Network error checking speaking answer.', 'பதில் சரிபார்ப்பதில் பிழை.'));
    } finally {
      setCheckingAnswer(false);
    }
  }

  async function handleCompleteRound() {
    if (!activeRound || !sessionToken || submittingRound) return;
    stopRecordingAndAudio();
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
        setError(data?.error?.message || data?.detail || t('Could not save round progress.', 'சுற்று முன்னேற்றத்தைச் சேமிக்க முடியவில்லை.'));
        return;
      }
      setRoundResult(data as RoundSubmitResult);
      await loadRounds();
      await refreshProfile(apiUrl);
      onProgressUpdated?.();
    } catch {
      setError(t('Network error saving speaking round.', 'சுற்றைச் சேமிப்பதில் பிழை.'));
    } finally {
      setSubmittingRound(false);
    }
  }

  function handleNextQuestion() {
    stopRecordingAndAudio();
    setError(null);
    setMicNotice(null);
    setShowHint(false);
    if (safeQIdx < totalQ - 1) {
      setCurrentQIdx(safeQIdx + 1);
    } else {
      void handleCompleteRound();
    }
  }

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

  // ROUND COMPLETION SCREEN (Approved Emerald & Amber Jungle Palette)
  if (roundResult && activeRound) {
    const passedCount = roundResult.item_feedback.filter((f) => f.correct).length;
    const totalCount = Math.max(1, roundResult.item_feedback.length);
    const practiceMoreCount = Math.max(0, totalCount - passedCount);
    const nextRoundObj = rounds.find((r) => r.round_number === activeRound.round_number + 1);
    const levelProgressPct = rounds.length
      ? Math.round((completedRoundsCount / rounds.length) * 100)
      : 0;

    return (
      <View style={styles.pageWrap}>
        {/* Breadcrumb */}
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
              🏠 {t('Dashboard', 'டாஷ்போர்டு')} › {t('Speaking Practice', 'பேச்சுப் பயிற்சி')} ›{' '}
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
                      `You have completed Speaking Practice Round ${roundResult.round_number}!`,
                      `பேச்சுப் பயிற்சி சுற்று ${roundResult.round_number}-ஐ வெற்றிகரமாக முடித்துவிட்டீர்கள்!`
                    )
                  : roundResult.feedback_message}
              </Text>

              <View style={styles.statsSummaryBox}>
                <View style={styles.statsColItem}>
                  <Text style={styles.statEmojiCircle}>✅</Text>
                  <Text style={styles.statSmallLbl}>
                    {t('Completed Exercises', 'நிறைவான பயிற்சிகள்')}
                  </Text>
                  <Text style={[styles.statValLarge, { color: '#15803D' }]}>
                    {passedCount} / {totalCount}
                  </Text>
                </View>

                <View style={styles.statsDivider} />

                <View style={styles.statsColItem}>
                  <Text style={styles.statEmojiCircle}>💬</Text>
                  <Text style={styles.statSmallLbl}>
                    {t('Needs Practice', 'மேலும் பயிற்சி')}
                  </Text>
                  <Text style={[styles.statValLarge, { color: '#B45309' }]}>
                    {practiceMoreCount} / {totalCount}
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
                          {t('Speaking Progress', 'முன்னேற்றம்')}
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
                            `Round ${roundResult.round_number} Saved in DinoSpeak`,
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

  const canSubmitCurrent = currentText.trim().length > 0;
  const fmtRecTime = `00:${recordSeconds < 10 ? '0' : ''}${recordSeconds} / 01:00`;

  // DEDICATED COMPACT MOBILE 3-SCREEN FLOW MATCHING REFERENCE SCREEN 2
  if (!isDesktop) {
    return (
      <View style={styles.mobilePageWrap}>
        {mobileStep === 'rounds' ? (
          <View style={styles.mobileTitleBannerRow}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text numberOfLines={1} style={styles.mobileModuleTitle}>
                🎙️ {t('Speaking Practice', 'பேச்சுப் பயிற்சி')}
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
                {t('Speaking Practice', 'பேச்சுப் பயிற்சி')}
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
          <View style={styles.selectRoundCard}>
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
        ) : activeRound && currentEx ? (
          <View style={styles.mobileActivityCard}>
            {/* Top Round + Q Counter + Validated Progress Bar */}
            <View style={styles.refRoundHeaderCol}>
              <View style={styles.refRoundMetaRow}>
                <Text numberOfLines={1} style={styles.refRoundTitleDark}>
                  {cleanRoundLabel(activeRound.title)}
                </Text>
                <Text style={styles.refQCounterDark}>
                  Q {safeQIdx + 1}/{totalQ}
                </Text>
              </View>
              <View style={styles.refProgRow}>
                <View style={[styles.progressTrack, { flex: 1 }]}>
                  <View style={[styles.progressFill, { width: `${sessionProgressPct}%` }]} />
                </View>
                <Text style={styles.refProgPctTxt}>
                  {checkedCount}/{totalQ} ({sessionProgressPct}%)
                </Text>
              </View>
            </View>

            {/* Cream Topic Box matching Reference */}
            <View style={styles.refTopicCardCream}>
              <View style={styles.refTopicAvatarBadge}>
                <Text style={{ fontSize: 24 }}>🧒</Text>
              </View>
              <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                <Text style={styles.promptMainTxt}>{currentEx.prompt}</Text>
                {currentEx.instruction ? (
                  <Text style={styles.instructionLine}>{currentEx.instruction}</Text>
                ) : null}
              </View>
            </View>

            {/* Light Blue Example Card */}
            {currentEx.example_sentence ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  if (isSpeechSynthesisSupported()) {
                    speakText(currentEx.example_sentence || '', {
                      rate: 0.9,
                      ignoreMute: true,
                    });
                  }
                }}
                style={({ pressed }) => [styles.refExampleBlueBox, pressed && styles.pressedBtn]}
              >
                <View style={styles.refExamplePlayCircle}>
                  <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '900' }}>▶</Text>
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={styles.refExampleLabel}>{t('Example:', 'உதாரணம்:')}</Text>
                  <Text style={styles.refExampleBody}>"{currentEx.example_sentence}"</Text>
                </View>
              </Pressable>
            ) : null}

            {/* Full-width Hint Accordion (No AI Hint) */}
            {currentEx.hint ? (
              <View style={{ gap: 6 }}>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setShowHint((h) => !h)}
                  style={({ pressed }) => [styles.refHintAccordion, pressed && styles.pressedBtn]}
                >
                  <Text style={styles.refHintAccordionTxt}>💡 {t('Hint', 'உதவி')}</Text>
                  <Text style={styles.refAccordionChevron}>{showHint ? '▴' : '▾'}</Text>
                </Pressable>
                {showHint ? (
                  <View style={styles.hintRevealBox}>
                    <Text style={styles.hintRevealTxt}>💡 {currentEx.hint}</Text>
                  </View>
                ) : null}
              </View>
            ) : null}

            {/* Single Prominent Red Circular Mic + Green Waveform + Live Timer (00:00 / 01:00) */}
            <View style={styles.micStageArea}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                  isRecording ? t('Stop Recording', 'பதிவை நிறுத்து') : t('Start Recording', 'பேசத் தொடங்கு')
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
                    key={`sw-${i}`}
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
                <Pressable
                  accessibilityRole="button"
                  onPress={handleReplayRecording}
                  style={styles.replayChipBtn}
                >
                  <Text style={styles.replayChipTxt}>
                    {isReplaying
                      ? `⏹️ ${t('Stop Replay', 'நிறுத்து')}`
                      : `▶️ ${t('Replay Recording', 'மீண்டும் கேள்')}`}
                  </Text>
                </Pressable>
              ) : null}

              {micNotice ? (
                <View style={styles.micNoticeBox}>
                  <Text style={styles.micNoticeTxt}>{micNotice}</Text>
                </View>
              ) : null}
            </View>

            {/* Your Answer (Transcript) Editable Fallback Box */}
            <View style={styles.refTranscriptCard}>
              <Text style={styles.refTranscriptLbl}>
                {t('Your Answer (Transcript)', 'உங்கள் பதில் (உரை)')}
              </Text>
              <View style={styles.refTranscriptInputRow}>
                <TextInput
                  style={styles.refTranscriptInput}
                  multiline
                  value={currentText}
                  onChangeText={(txt) => {
                    setError(null);
                    setAnswersByQ((prev) => ({ ...prev, [safeQIdx]: txt }));
                  }}
                  placeholder={t('Speak above or type your answer here...', 'மேலே பேசவும் அல்லது இங்கே தட்டச்சு செய்க...')}
                  placeholderTextColor="#64748B"
                />
                <Text style={{ fontSize: 16 }}>✏️</Text>
              </View>
            </View>

            {/* Qualitative Feedback appears strictly after submission */}
            {currentEval ? (
              <View style={styles.feedbackResultBody}>
                <View style={styles.evalStatusPill}>
                  <Text style={styles.evalStatusTxt}>
                    {currentEval.accepted
                      ? `✅ ${t('Well Spoken!', 'சிறப்பு!')}`
                      : `💡 ${t('Keep Practicing', 'மேலும் பயிற்சி செய்யலாம்')}`}
                  </Text>
                </View>
                {currentEval.feedback_points.map((pt, pIdx) => (
                  <View key={pIdx} style={styles.feedbackBulletRow}>
                    <Text style={styles.feedbackCheckCircle}>✓</Text>
                    <Text style={styles.feedbackBulletTxt}>{pt}</Text>
                  </View>
                ))}
              </View>
            ) : null}

            {/* Reference-Matched Bottom Row: Retry | Submit Answer / Next / Finish */}
            <View style={styles.mobileActionRow}>
              <Pressable
                accessibilityRole="button"
                onPress={handleRetryQuestion}
                style={({ pressed }) => [styles.refBottomRetryBtn, pressed && styles.pressedBtn]}
              >
                <Text style={styles.refBottomRetryTxt}>↻ {t('Retry', 'மீண்டும்')}</Text>
              </Pressable>

              {!currentEval ? (
                <Pressable
                  accessibilityRole="button"
                  disabled={!canSubmitCurrent || checkingAnswer}
                  onPress={() => void handleSubmitCurrentAnswer()}
                  style={({ pressed }) => [
                    styles.refBottomSubmitBtn,
                    (!canSubmitCurrent || checkingAnswer) && styles.btnDisabledSoft,
                    pressed && canSubmitCurrent && styles.pressedBtn,
                  ]}
                >
                  <Text style={styles.refBottomSubmitTxt}>
                    {checkingAnswer ? t('Checking...', 'சரிபார்க்கிறது...') : `✓ ${t('Submit Answer', 'சமர்ப்பி')}`}
                  </Text>
                </Pressable>
              ) : safeQIdx < totalQ - 1 ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={handleNextQuestion}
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

        {/* Modal Picker: All 100 Speaking Rounds */}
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
                  🎙️ {t('All Speaking Rounds', 'அனைத்து சுற்றுகள்')} ({rounds.length}/100)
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
      {/* Top Breadcrumb Bar matching Reference */}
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
            🏠 {t('Dashboard', 'டாஷ்போர்டு')} › {t('Speaking Practice', 'பேச்சுப் பயிற்சி')}
          </Text>
        </Pressable>
      </View>

      {/* Centered Hero Title */}
      <View style={styles.heroTitleBlock}>
        <Text style={styles.heroTitle}>
          🎙️ {t('Speaking Practice', 'பேச்சுப் பயிற்சி')}
        </Text>
        <Text style={styles.heroSub}>
          {t(
            'Practice speaking in real-life situations and improve your English!',
            'நடைமுறை சூழ்நிலைகளில் ஆங்கிலம் பேசிப் பழகுங்கள்!'
          )}
        </Text>
      </View>

      {/* Top 4-Stat Real DB Summary Pill Bar (Zero fake scores, Zero blue/purple/neon) */}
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
            <Text style={styles.topStatVal}>{speakingProgressPct}%</Text>
            <Text style={styles.topStatLbl}>{t('Speaking Progress', 'பயிற்சி முன்னேற்றம்')}</Text>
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
        {/* COLUMN 1: SELECT A ROUND + STATIC DINO MASCOT */}
        <View style={[styles.leftColumn, !isDesktop && styles.fullWidthCol]}>
          <View style={styles.selectRoundCard}>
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

          {/* Static Leo Mascot beneath Round Selector matching Reference */}
          <View style={styles.mascotCornerBox}>
            <TalkingDinoAvatar
              size={width < 520 ? 'sm' : 'md'}
              accessories={equippedAccessories}
              showControls={false}
              showSpeechBubble={false}
            />
          </View>
        </View>

        {/* COLUMN 2: CENTER SPEAKING EXERCISE STAGE */}
        <View style={styles.centerCard}>
          {activeRound && currentEx ? (
            <>
              <View style={styles.centerHeaderRow}>
                <View style={styles.emeraldRoundPill}>
                  <Text style={styles.emeraldRoundPillTxt}>
                    {cleanRoundLabel(activeRound.title)}
                  </Text>
                </View>
                <Text style={styles.qCounterTxt}>
                  Q {safeQIdx + 1} / {totalQ}
                </Text>
              </View>

              {/* Warm Cream Speaking Prompt Card matching Reference */}
              <View style={styles.promptBoxCream}>
                <View style={styles.promptTopFlex}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t('Listen to speaking prompt', 'கேள்வியை ஒலிக்கவும்')}
                    onPress={() => {
                      if (isSpeechSynthesisSupported()) {
                        speakText(currentEx.prompt, { rate: 0.92, ignoreMute: true });
                      }
                    }}
                    style={({ pressed }) => [styles.speakerIconBtn, pressed && styles.pressedBtn]}
                  >
                    <Text style={styles.speakerEmoji}>🔊</Text>
                  </Pressable>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    {currentEx.topic ? (
                      <Text style={styles.topicMiniLabel}>{currentEx.topic}</Text>
                    ) : null}
                    <Text style={styles.promptMainTxt}>{currentEx.prompt}</Text>
                  </View>
                </View>

                {currentEx.instruction ? (
                  <Text style={styles.instructionLine}>
                    📋 {currentEx.instruction}
                  </Text>
                ) : null}

                {/* Example Sentence + Hint Controls */}
                <View style={styles.exampleHintWrap}>
                  {currentEx.example_sentence ? (
                    <View style={styles.examplePill}>
                      <Text style={styles.exampleTitle}>
                        📖 {t('Example:', 'உதாரணம்:')} "{currentEx.example_sentence}"
                      </Text>
                      {isSpeechSynthesisSupported() ? (
                        <Pressable
                          accessibilityRole="button"
                          onPress={() =>
                            speakText(currentEx.example_sentence || '', {
                              rate: 0.9,
                              ignoreMute: true,
                            })
                          }
                          style={({ pressed }) => [styles.hearExampleBtn, pressed && styles.pressedBtn]}
                        >
                          <Text style={styles.hearExampleTxt}>
                            🔊 {t('Listen', 'கேள்')}
                          </Text>
                        </Pressable>
                      ) : null}
                    </View>
                  ) : null}

                  <View style={styles.hintToggleRow}>
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => setShowHint((h) => !h)}
                      style={({ pressed }) => [styles.hintChipBtn, pressed && styles.pressedBtn]}
                    >
                      <Text style={styles.hintChipTxt}>
                        💡 {showHint ? t('Hide Hint', 'உதவியை மறை') : t('Show Hint', 'உதவி காட்டு')}
                      </Text>
                    </Pressable>
                  </View>

                  {showHint && currentEx.hint ? (
                    <View style={styles.hintRevealBox}>
                      <Text style={styles.hintRevealTxt}>💡 {currentEx.hint}</Text>
                    </View>
                  ) : null}
                </View>
              </View>

              {/* Big Circular Emerald Mic Button + Real-Time Waveform */}
              <View style={styles.micStageArea}>
                <View style={styles.micWaveRow}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                    {waveLevels.slice(0, 6).map((h, i) => (
                      <View
                        key={`swl-${i}`}
                        style={{
                          width: 4,
                          height: isRecording ? h : Math.min(18, h),
                          borderRadius: 99,
                          backgroundColor: isRecording ? '#16A34A' : '#86EFAC',
                        }}
                      />
                    ))}
                  </View>

                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={
                      isRecording
                        ? t('Stop Recording', 'பதிவை நிறுத்து')
                        : t('Start Recording', 'பேசத் தொடங்கு')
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

                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                    {waveLevels.slice(6, 12).map((h, i) => (
                      <View
                        key={`swr-${i}`}
                        style={{
                          width: 4,
                          height: isRecording ? h : Math.min(18, h),
                          borderRadius: 99,
                          backgroundColor: isRecording ? '#16A34A' : '#86EFAC',
                        }}
                      />
                    ))}
                  </View>
                </View>

                {availableMics.length > 1 && Platform.OS === 'web' ? (
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, justifyContent: 'center' }}>
                    <Text style={{ fontSize: 11.5, fontWeight: '800', color: '#475569' }}>
                      🎙️ {t('Mic:', 'மைக்:')}
                    </Text>
                    {availableMics.slice(0, 3).map((m) => (
                      <Pressable
                        key={m.deviceId}
                        accessibilityRole="button"
                        onPress={() => setSelectedMicId(m.deviceId)}
                        style={{
                          paddingHorizontal: 8,
                          paddingVertical: 3,
                          borderRadius: 999,
                          borderWidth: 1,
                          borderColor: selectedMicId === m.deviceId ? '#16A34A' : '#CBD5E1',
                          backgroundColor: selectedMicId === m.deviceId ? '#DCFCE7' : '#FFFFFF',
                        }}
                      >
                        <Text numberOfLines={1} style={{ fontSize: 11, fontWeight: '700', color: '#1E293B', maxWidth: 140 }}>
                          {m.label}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                ) : null}

                <Text style={styles.micActionLabel}>
                  {isRecording
                    ? t('Recording... Tap to Stop Recording', 'பதிவு செய்கிறது... நிறுத்த தட்டவும்')
                    : t('Tap to Start Speaking', 'பேசத் தொடங்க தட்டவும்')}
                </Text>

                {/* Recording & Playback Controls Row */}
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

                  {currentRecordingUrl ? (
                    <DinoButton
                      label={
                        isReplaying
                          ? t('⏹️ Stop Replay', '⏹️ நிறுத்து')
                          : t('▶️ Replay Recording', '▶️ மீண்டும் கேள்')
                      }
                      variant="outline"
                      onPress={handleReplayRecording}
                    />
                  ) : null}
                </View>

                {micNotice ? (
                  <View style={styles.micNoticeBox}>
                    <Text style={styles.micNoticeTxt}>{micNotice}</Text>
                  </View>
                ) : null}
              </View>

              {/* Speech-to-Text Transcript / Text Fallback Input */}
              <View style={styles.transcriptBoxWrap}>
                <Text style={styles.transcriptFieldLabel}>
                  {t(
                    'Your Spoken Answer (or type here if mic unavailable):',
                    'உங்கள் பேச்சு பதில் (அல்லது இங்கே தட்டச்சு செய்யலாம்):'
                  )}
                </Text>
                <TextInput
                  style={styles.transcriptInput}
                  multiline
                  value={currentText}
                  onChangeText={(txt) => {
                    setError(null);
                    setAnswersByQ((prev) => ({ ...prev, [safeQIdx]: txt }));
                  }}
                  placeholder={t(
                    'Speak into the microphone or type your English sentence here...',
                    'மைக்ரோஃபோனில் பேசவும் அல்லது உங்கள் ஆங்கில வாக்கியத்தை தட்டச்சு செய்யவும்...'
                  )}
                  placeholderTextColor="#64748B"
                />

                <View style={styles.submitLineRow}>
                  <Pressable
                    accessibilityRole="button"
                    disabled={checkingAnswer}
                    onPress={() => void handleSubmitCurrentAnswer()}
                    style={({ pressed }) => [
                      styles.submitAnswerBtn,
                      checkingAnswer && { opacity: 0.7 },
                      pressed && styles.pressedBtn,
                    ]}
                  >
                    <Text style={styles.submitAnswerTxt}>
                      {checkingAnswer
                        ? t('Checking Grammar...', 'சரிபார்க்கிறது...')
                        : t('✓ Submit Answer', '✓ பதிலைச் சமர்ப்பி')}
                    </Text>
                  </Pressable>
                </View>
              </View>
            </>
          ) : null}
        </View>

        {/* COLUMN 3: RIGHT AI FEEDBACK PANEL (Strict Green/Amber Jungle Theme) */}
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
            <View style={styles.feedbackResultBody}>
              <View style={styles.evalStatusPill}>
                <Text style={styles.evalStatusTxt}>
                  {currentEval.accepted
                    ? `✅ ${t('Well Spoken!', 'சிறப்பாகப் பேசினீர்கள்!')}`
                    : `💡 ${t('Keep Practicing', 'மேலும் பயிற்சி செய்யலாம்')}`}
                </Text>
              </View>

              <View style={styles.feedbackPointsList}>
                {currentEval.feedback_points.map((pt, pIdx) => (
                  <View key={pIdx} style={styles.feedbackBulletRow}>
                    <Text style={styles.feedbackCheckCircle}>✓</Text>
                    <Text style={styles.feedbackBulletTxt}>{pt}</Text>
                  </View>
                ))}
              </View>

              {currentEval.corrected_sentence ? (
                <View style={styles.correctedBox}>
                  <Text style={styles.correctedLbl}>
                    ✍️ {t('Suggested Sentence:', 'பரிந்துரைக்கப்பட்ட வாக்கியம்:')}
                  </Text>
                  <Text style={styles.correctedTxt}>"{currentEval.corrected_sentence}"</Text>
                </View>
              ) : null}

              <View style={styles.tipBox}>
                <Text style={styles.tipTxt}>💡 {currentEval.grammar_tip}</Text>
              </View>

              {currentEval.matched_keywords.length > 0 ? (
                <View style={styles.kwWrap}>
                  {currentEval.matched_keywords.map((kw, kIdx) => (
                    <View key={kIdx} style={styles.kwChip}>
                      <Text style={styles.kwChipTxt}>#{kw}</Text>
                    </View>
                  ))}
                </View>
              ) : null}

              <Text style={styles.engineBadge}>
                {currentEval.engine_source.startsWith('gemini:')
                  ? `✨ ${t('Gemini AI Coach', 'Gemini AI பயிற்சியாளர்')}`
                  : `🛡️ ${t('Built-in Grammar Coach', 'உள்ளமைந்த இலக்கணப் பயிற்சியாளர்')}`}
              </Text>
            </View>
          ) : (
            <View style={styles.feedbackPointsList}>
              <View style={styles.feedbackBulletRow}>
                <Text style={styles.feedbackCheckCircle}>✓</Text>
                <Text style={styles.feedbackBulletTxt}>
                  {t(
                    'Speak in clear, complete English sentences.',
                    'தெளிவான முழு ஆங்கில வாக்கியங்களில் பேசவும்.'
                  )}
                </Text>
              </View>
              <View style={styles.feedbackBulletRow}>
                <Text style={styles.feedbackCheckCircle}>✓</Text>
                <Text style={styles.feedbackBulletTxt}>
                  {t(
                    'Check the example sentence or Hint anytime before recording.',
                    'தேவையெனில் உதாரணம் அல்லது உதவியைப் பார்க்கவும்.'
                  )}
                </Text>
              </View>
              <View style={styles.feedbackBulletRow}>
                <Text style={styles.feedbackCheckCircle}>✓</Text>
                <Text style={styles.feedbackBulletTxt}>
                  {t(
                    'Tap Submit Answer to receive real grammar & sentence feedback.',
                    'உண்மையான இலக்கணக் கருத்து பெற பதிலைச் சமர்ப்பி என்பதை அழுத்தவும்.'
                  )}
                </Text>
              </View>
            </View>
          )}
        </View>
      </View>

      {/* Bottom Progress Bar & Action Controls matching Reference */}
      <View style={styles.bottomControlsCard}>
        <View style={styles.progressSection}>
          <Text style={styles.progressLbl}>{t('Progress', 'முன்னேற்றம்')}</Text>
          <View style={styles.progressTrack}>
            <View
              style={[
                styles.progressFill,
                { width: `${sessionProgressPct}%` },
              ]}
            />
          </View>
          <Text style={styles.progressFraction}>
            {checkedCount} / {totalQ}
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
            onPress={handleRetryQuestion}
            style={({ pressed }) => [styles.retryBtn, pressed && styles.pressedBtn]}
          >
            <Text style={styles.retryBtnTxt}>↻ {t('Retry', 'மீண்டும்')}</Text>
          </Pressable>

          {safeQIdx < totalQ - 1 ? (
            <Pressable
              accessibilityRole="button"
              onPress={handleNextQuestion}
              style={({ pressed }) => [styles.nextQBtn, pressed && styles.pressedBtn]}
            >
              <Text style={styles.nextQTxt}>
                {t('Next Question', 'அடுத்த கேள்வி')} →
              </Text>
            </Pressable>
          ) : (
            <Pressable
              accessibilityRole="button"
              disabled={submittingRound}
              onPress={() => void handleCompleteRound()}
              style={({ pressed }) => [styles.nextQBtn, pressed && styles.pressedBtn]}
            >
              <Text style={styles.nextQTxt}>
                {submittingRound
                  ? t('Saving Round...', 'சேமிக்கிறது...')
                  : t('🏆 Complete Round', '🏆 சுற்றை முடி')}
              </Text>
            </Pressable>
          )}
        </View>
      </View>

      {/* Honest Session Summary Strip (Zero fake pronunciation/fluency/confidence percentages) */}
      <View style={[styles.sessionSummaryBar, !isTabletUp && styles.sessionSummaryCol]}>
        <Text style={styles.sessionSummaryLead}>
          📊 {t('Current Session Check', 'தற்போதைய பயிற்சி விவரம்')}
        </Text>
        <View style={styles.sessionMetricsRow}>
          <View style={styles.sessionMetricItem}>
            <Text style={styles.sessionMetricLbl}>✅ {t('Checked:', 'சரிபார்த்தவை:')}</Text>
            <Text style={styles.sessionMetricVal}>
              {checkedCount} / {totalQ}
            </Text>
          </View>
          <View style={styles.sessionMetricItem}>
            <Text style={styles.sessionMetricLbl}>💬 {t('Words Spoken:', 'பேசப்பட்ட சொற்கள்:')}</Text>
            <Text style={styles.sessionMetricVal}>{totalWordsSpoken}</Text>
          </View>
          <View style={styles.sessionMetricItem}>
            <Text style={styles.sessionMetricLbl}>🔑 {t('Topic Keywords:', 'முக்கியச் சொற்கள்:')}</Text>
            <Text style={styles.sessionMetricVal}>{totalMatchedKeywords}</Text>
          </View>
          <View style={styles.sessionMetricItem}>
            <Text style={styles.sessionMetricLbl}>🎯 {t('Submitted Avg:', 'சராசரி:')}</Text>
            <Text style={styles.sessionMetricVal}>
              {averageCheckedScore !== null ? `${averageCheckedScore}%` : '--'}
            </Text>
          </View>
        </View>
      </View>

      {/* Modal Picker: All 100 Speaking Rounds */}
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
                🎙️ {t('All Speaking Practice Rounds', 'அனைத்து பேச்சுப் பயிற்சி சுற்றுகள்')} ({rounds.length}{' '}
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
  heroTitleBlock: {
    alignItems: 'center',
    gap: 4,
    paddingVertical: 2,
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
    backgroundColor: 'rgba(255,255,255,0.78)',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: radii.pill,
  },
  topStatsStrip: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-around',
    backgroundColor: 'rgba(255, 253, 246, 0.96)',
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
    alignItems: 'flex-start',
    gap: 14,
  },
  workspaceStack: {
    flexDirection: 'column',
  },
  leftColumn: {
    width: 246,
    gap: 10,
  },
  fullWidthCol: {
    width: '100%',
  },
  selectRoundCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.97)',
    borderRadius: radii.xl,
    padding: 14,
    borderWidth: 2,
    borderColor: '#DCFCE7',
    gap: 10,
    ...cardShadow,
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
    gap: 7,
  },
  roundPillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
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
  mascotCornerBox: {
    alignItems: 'center',
    paddingVertical: 2,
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
  emeraldRoundPill: {
    backgroundColor: '#15803D',
    borderRadius: radii.pill,
    paddingVertical: 6,
    paddingHorizontal: 14,
  },
  emeraldRoundPillTxt: {
    color: '#FFFFFF',
    fontWeight: '900',
    fontSize: 13,
  },
  qCounterTxt: {
    fontSize: 14,
    fontWeight: '900',
    color: '#166534',
  },
  promptBoxCream: {
    backgroundColor: '#FFFBEB',
    borderRadius: radii.lg,
    padding: 14,
    borderWidth: 2,
    borderColor: '#FDE68A',
    gap: 10,
  },
  promptTopFlex: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  speakerIconBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#16A34A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  speakerEmoji: {
    fontSize: 20,
  },
  topicMiniLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#B45309',
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  promptMainTxt: {
    fontSize: 17,
    fontWeight: '900',
    color: '#1E293B',
    lineHeight: 23,
  },
  instructionLine: {
    fontSize: 13,
    fontWeight: '700',
    color: '#475569',
  },
  exampleHintWrap: {
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: '#FEF3C7',
    paddingTop: 8,
  },
  examplePill: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderRadius: radii.md,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  exampleTitle: {
    flex: 1,
    minWidth: 180,
    fontSize: 13,
    fontWeight: '700',
    color: '#14532D',
  },
  hearExampleBtn: {
    backgroundColor: '#DCFCE7',
    borderRadius: radii.pill,
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: '#86EFAC',
  },
  hearExampleTxt: {
    fontSize: 12,
    fontWeight: '800',
    color: '#166534',
  },
  hintToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  hintChipBtn: {
    backgroundColor: '#FEF3C7',
    borderRadius: radii.pill,
    paddingVertical: 5,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: '#FCD34D',
  },
  hintChipTxt: {
    fontSize: 12,
    fontWeight: '800',
    color: '#92400E',
  },
  hintRevealBox: {
    backgroundColor: '#ECFDF5',
    borderRadius: radii.md,
    padding: 8,
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  hintRevealTxt: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#166534',
  },
  micStageArea: {
    alignItems: 'center',
    gap: 8,
    paddingVertical: 4,
  },
  micWaveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  staticBars: {
    fontSize: 18,
    fontWeight: '900',
    color: '#4ADE80',
    letterSpacing: 2,
  },
  bigMicOuter: {
    width: 84,
    height: 84,
    borderRadius: 42,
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
    width: 66,
    height: 66,
    borderRadius: 33,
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
    textAlign: 'center',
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
  transcriptBoxWrap: {
    gap: 8,
    width: '100%',
  },
  transcriptFieldLabel: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#1E293B',
  },
  transcriptInput: {
    backgroundColor: '#F8FAFC',
    borderRadius: radii.md,
    borderWidth: 1.5,
    borderColor: '#BBF7D0',
    padding: 12,
    minHeight: 74,
    fontSize: 14,
    fontWeight: '600',
    color: '#0F172A',
    textAlignVertical: 'top',
  },
  submitLineRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  submitAnswerBtn: {
    backgroundColor: '#16A34A',
    borderRadius: radii.pill,
    paddingVertical: 10,
    paddingHorizontal: 20,
    minHeight: 42,
    justifyContent: 'center',
  },
  submitAnswerTxt: {
    color: '#FFFFFF',
    fontWeight: '900',
    fontSize: 14,
  },
  rightFeedbackCard: {
    width: 262,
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
  feedbackResultBody: {
    gap: 10,
  },
  evalStatusPill: {
    backgroundColor: '#ECFDF5',
    borderRadius: radii.md,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: '#86EFAC',
  },
  evalStatusTxt: {
    fontSize: 13,
    fontWeight: '900',
    color: '#15803D',
  },
  feedbackPointsList: {
    gap: 10,
  },
  feedbackBulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  feedbackCheckCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#16A34A',
    color: '#FFFFFF',
    textAlign: 'center',
    fontSize: 12,
    fontWeight: '900',
    lineHeight: 20,
  },
  feedbackBulletTxt: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    color: '#1E293B',
    lineHeight: 18,
  },
  correctedBox: {
    backgroundColor: '#FFFBEB',
    borderRadius: radii.md,
    padding: 9,
    borderWidth: 1,
    borderColor: '#FDE68A',
    gap: 2,
  },
  correctedLbl: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#B45309',
  },
  correctedTxt: {
    fontSize: 13,
    fontWeight: '800',
    color: '#14532D',
  },
  tipBox: {
    backgroundColor: '#F0FDF4',
    borderRadius: radii.md,
    padding: 8,
    borderWidth: 1,
    borderColor: '#BBF7D0',
  },
  tipTxt: {
    fontSize: 12,
    fontWeight: '700',
    color: '#166534',
  },
  kwWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  kwChip: {
    backgroundColor: '#DCFCE7',
    borderRadius: radii.pill,
    paddingVertical: 3,
    paddingHorizontal: 8,
  },
  kwChipTxt: {
    fontSize: 11,
    fontWeight: '800',
    color: '#15803D',
  },
  engineBadge: {
    fontSize: 11,
    fontWeight: '800',
    color: '#475569',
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
  nextQBtn: {
    backgroundColor: '#16A34A',
    borderRadius: radii.pill,
    paddingVertical: 10,
    paddingHorizontal: 20,
  },
  nextQTxt: {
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
  replayChipBtn: {
    backgroundColor: '#ECFDF5',
    borderRadius: radii.pill,
    paddingVertical: 6,
    paddingHorizontal: 14,
    borderWidth: 1.5,
    borderColor: '#4ADE80',
  },
  replayChipTxt: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#15803D',
  },
  transcriptInputCompact: {
    backgroundColor: '#F8FAFC',
    borderRadius: radii.md,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    padding: 10,
    fontSize: 13.5,
    color: '#0F172A',
    minHeight: 54,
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
  refTopicCardCream: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FFFDF5',
    borderRadius: radii.lg,
    padding: 10,
    borderWidth: 1.5,
    borderColor: '#FDE68A',
  },
  refTopicAvatarBadge: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FEF3C7',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  refExampleBlueBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#EFF6FF',
    borderRadius: radii.md,
    padding: 10,
    borderWidth: 1.5,
    borderColor: '#BFDBFE',
  },
  refExamplePlayCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#2563EB',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  refExampleLabel: {
    fontSize: 12.5,
    fontWeight: '900',
    color: '#1E40AF',
  },
  refExampleBody: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#1E293B',
    lineHeight: 17,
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
  },
  refHintAccordionTxt: {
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
  refTranscriptCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: radii.md,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    padding: 10,
    gap: 4,
  },
  refTranscriptLbl: {
    fontSize: 12,
    fontWeight: '900',
    color: '#0F172A',
  },
  refTranscriptInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  refTranscriptInput: {
    flex: 1,
    minHeight: 38,
    fontSize: 13.5,
    fontWeight: '600',
    color: '#1E293B',
    padding: 0,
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
  sessionSummaryBar: {
    backgroundColor: 'rgba(255, 253, 246, 0.95)',
    borderRadius: radii.xl,
    paddingVertical: 12,
    paddingHorizontal: 14,
    marginBottom: 14,
    borderWidth: 2,
    borderColor: '#DCFCE7',
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    ...cardShadow,
  },
  sessionSummaryCol: {
    flexDirection: 'column',
    alignItems: 'flex-start',
  },
  sessionSummaryLead: {
    fontSize: 14,
    fontWeight: '900',
    color: '#14532D',
  },
  sessionMetricsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
  },
  sessionMetricItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sessionMetricLbl: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#475569',
  },
  sessionMetricVal: {
    fontSize: 14,
    fontWeight: '900',
    color: '#15803D',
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
