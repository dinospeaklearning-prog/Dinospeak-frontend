/// <reference path="../assets.d.ts" />
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import dinoSpeaking from '../assets/dino-speaking.jpg';
import { useLanguage } from '../theme/LanguageContext';
import { useStudentAuth } from '../theme/StudentAuthContext';
import { colors, radii, spacing, typography } from '../theme/tokens';
import {
  SpeechRecognitionInstance,
  isSpeechRecognitionSupported,
  isSpeechSynthesisSupported,
  requestMicAndStartRecognition,
  speakText,
  stopSpeaking,
} from '../utils/speechSupport';
import { DinoBadge } from './DinoBadge';
import { DinoButton } from './DinoButton';
import { DinoCard } from './DinoCard';
import { DinoHeader } from './DinoHeader';
import { DinoModuleRoundsRunner } from './DinoModuleRoundsRunner';
import { DinoScreenContainer } from './DinoScreenContainer';
import { DinoStudentSignInCard } from './DinoStudentSignInCard';
import { DinoBody, DinoHeading, DinoLabel } from './DinoText';
import { DinoTextInput } from './DinoTextInput';
import { TalkingDinoAvatar } from './TalkingDinoAvatar';

export interface DinoSpeakingScreenProps {
  apiUrl: string;
  platformLabel: string;
  initialTab?: 'pronunciation' | 'listening' | 'conversation' | 'progress';
  onNavigateHome?: () => void;
  onNavigateRegister?: () => void;
}

interface PronunciationPrompt {
  id: string;
  title: string;
  target_text: string;
  phonetic_tip: string;
  grade_band: string;
}

interface ListeningExercise {
  id: string;
  title: string;
  audio_story: string;
  question: string;
  options: string[];
  grade_band: string;
}

interface ConversationScenario {
  id: string;
  title: string;
  description: string;
  opening_message: string;
}

interface SpeakingAttempt {
  id: number;
  activity_type: string;
  prompt_title: string;
  target_text: string;
  spoken_text: string;
  input_mode: string;
  accuracy_score: number;
  stars_earned: number;
  feedback: string;
  created_at: string;
}

interface SpeakingOverview {
  student_name: string;
  class_level: number;
  class_label: string;
  total_sessions: number;
  average_score: number;
  total_stars: number;
  pronunciation_prompts: PronunciationPrompt[];
  listening_exercises: ListeningExercise[];
  conversation_scenarios: ConversationScenario[];
  recent_attempts: SpeakingAttempt[];
}

interface PronunciationResult {
  attempt_id: number;
  accuracy_score: number;
  stars_earned: number;
  matched_words: string[];
  words_to_practice: string[];
  feedback: string;
}

interface ListeningResult {
  attempt_id: number;
  is_correct: boolean;
  correct_option_index: number;
  accuracy_score: number;
  stars_earned: number;
  feedback: string;
}

interface ConversationMsg {
  id: number;
  role: string;
  message_text: string;
  correction_tip: string | null;
}

function renderStars(count: number): string {
  return '★'.repeat(count) + '☆'.repeat(Math.max(0, 3 - count));
}

export function DinoSpeakingScreen({
  apiUrl,
  platformLabel,
  initialTab,
  onNavigateHome,
  onNavigateRegister,
}: DinoSpeakingScreenProps) {
  const { t } = useLanguage();
  const { sessionToken, student, hydrated, handleUnauthorized, signOut } = useStudentAuth();
  const [authError, setAuthError] = useState<string | null>(null);
  const [loadingOverview, setLoadingOverview] = useState(false);

  const [overview, setOverview] = useState<SpeakingOverview | null>(null);
  const [activeTab, setActiveTab] = useState<
    | 'pronunciation'
    | 'listening'
    | 'conversation'
    | 'tutor_rounds'
    | 'speaking_rounds'
    | 'pron_rounds'
    | 'listen_rounds'
    | 'progress'
  >(initialTab ?? 'pronunciation');

  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);

  // Voice & Audio state
  const [speechRate, setSpeechRate] = useState<number>(0.92);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [listeningTarget, setListeningTarget] = useState<
    null | 'pronunciation' | 'listening' | 'conversation'
  >(null);
  const [micNotice, setMicNotice] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  // Pronunciation state
  const [selectedPromptId, setSelectedPromptId] = useState<string | null>(null);
  const [pronInput, setPronInput] = useState('');
  const [pronInputMode, setPronInputMode] = useState<'voice' | 'text'>('text');
  const [pronResult, setPronResult] = useState<PronunciationResult | null>(null);

  // Listening state
  const [selectedExerciseId, setSelectedExerciseId] = useState<string | null>(null);
  const [showTranscript, setShowTranscript] = useState(false);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [listeningSpokenAnswer, setListeningSpokenAnswer] = useState('');
  const [listeningResult, setListeningResult] = useState<ListeningResult | null>(null);

  // Conversation state
  const [selectedScenarioId, setSelectedScenarioId] = useState<string | null>(null);
  const [chatMessages, setChatMessages] = useState<ConversationMsg[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [chatInputMode, setChatInputMode] = useState<'voice' | 'text'>('text');
  const [lastTurnScore, setLastTurnScore] = useState<{
    score: number;
    stars: number;
  } | null>(null);

  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const stopAllAudioAndMic = useCallback(() => {
    stopSpeaking();
    setIsSpeaking(false);
    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    setListeningTarget(null);
  }, []);

  useEffect(() => {
    return () => {
      stopAllAudioAndMic();
    };
  }, [stopAllAudioAndMic]);

  const loadOverview = useCallback(
    async (token: string) => {
      setLoadingOverview(true);
      setAuthError(null);
      try {
        const res = await fetch(`${apiUrl}/student/speaking/overview`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const body = await res.json().catch(() => null);
        if (res.status === 401 || res.status === 403) {
          setOverview(null);
          handleUnauthorized('Your session expired. Please sign in with your mobile number.');
          return;
        }
        if (!res.ok) {
          setAuthError(body?.error?.message || body?.detail || 'Failed to load speaking data.');
          return;
        }
        const data = body as SpeakingOverview;
        setOverview(data);
        setSelectedPromptId((prev) =>
          data.pronunciation_prompts.some((p) => p.id === prev)
            ? prev
            : data.pronunciation_prompts[0]?.id ?? null
        );
        setSelectedExerciseId((prev) =>
          data.listening_exercises.some((e) => e.id === prev)
            ? prev
            : data.listening_exercises[0]?.id ?? null
        );
        setSelectedScenarioId((prev) =>
          data.conversation_scenarios.some((s) => s.id === prev)
            ? prev
            : data.conversation_scenarios[0]?.id ?? null
        );
      } catch {
        setAuthError(`Unable to reach DinoSpeak API at ${apiUrl}.`);
      } finally {
        setLoadingOverview(false);
      }
    },
    [apiUrl, handleUnauthorized]
  );

  useEffect(() => {
    if (!hydrated) return;
    if (!sessionToken) {
      setOverview(null);
      return;
    }
    void loadOverview(sessionToken);
  }, [hydrated, sessionToken, loadOverview]);

  const loadConversation = useCallback(
    async (token: string, scenarioId: string) => {
      const res = await fetch(`${apiUrl}/student/speaking/conversation/${scenarioId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      const body = await res.json();
      setChatMessages(body.messages ?? []);
    },
    [apiUrl]
  );

  useEffect(() => {
    if (sessionToken && selectedScenarioId) {
      void loadConversation(sessionToken, selectedScenarioId);
    }
  }, [sessionToken, selectedScenarioId, loadConversation]);

  function playDinoVoice(text: string) {
    // Never interrupt active user microphone speech
    if (listeningTarget !== null) {
      setMicNotice('Finish or stop microphone recording before playing Dino audio.');
      return;
    }
    if (!isSpeechSynthesisSupported()) {
      setMicNotice('Audio speech playback is unavailable in this browser—read the text card directly!');
      return;
    }
    speakText(text, {
      rate: speechRate,
      onStart: () => setIsSpeaking(true),
      onEnd: () => setIsSpeaking(false),
      onError: () => setIsSpeaking(false),
    });
  }

  async function startMicFor(target: 'pronunciation' | 'listening' | 'conversation') {
    setMicNotice(null);
    setActionError(null);

    if (listeningTarget === target && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
      setListeningTarget(null);
      return;
    }

    // Stop any previous mic or AI voice cleanly
    stopAllAudioAndMic();

    const startRes = await requestMicAndStartRecognition({
      onTranscript: (text) => {
        if (target === 'pronunciation') {
          setPronInput(text);
          setPronInputMode('voice');
        } else if (target === 'listening') {
          setListeningSpokenAnswer(text);
          setSelectedOption(null);
        } else {
          setChatInput(text);
          setChatInputMode('voice');
        }
      },
      onError: (_status, msg) => {
        setMicNotice(msg);
        setListeningTarget(null);
        recognitionRef.current = null;
      },
      onEnd: () => {
        setListeningTarget(null);
        recognitionRef.current = null;
      },
    });

    if (startRes.status === 'started' && startRes.recognition) {
      recognitionRef.current = startRes.recognition;
      setListeningTarget(target);
    } else {
      setMicNotice(
        startRes.message ||
          'Microphone unavailable. You can type your response in the text box below.'
      );
    }
  }

  async function handleEvaluatePronunciation() {
    if (!sessionToken || !selectedPromptId) return;
    setActionError(null);
    if (!pronInput.trim()) {
      setActionError('Tap the microphone to speak or type the sentence in the box.');
      return;
    }
    stopAllAudioAndMic();
    setBusy(true);
    try {
      const res = await fetch(`${apiUrl}/student/speaking/pronunciation/evaluate`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${sessionToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          prompt_id: selectedPromptId,
          spoken_text: pronInput.trim(),
          input_mode: pronInputMode,
        }),
      });
      const body = await res.json().catch(() => null);
      if (res.status === 401) {
        handleUnauthorized();
        return;
      }
      if (!res.ok) {
        setActionError(body?.error?.message || body?.detail || 'Evaluation failed.');
        return;
      }
      const result = body as PronunciationResult;
      setPronResult(result);
      await loadOverview(sessionToken);
    } finally {
      setBusy(false);
    }
  }

  async function handleSubmitListening() {
    if (!sessionToken || !selectedExerciseId) return;
    setActionError(null);
    if (selectedOption === null && !listeningSpokenAnswer.trim()) {
      setActionError('Choose an answer option or speak/type your answer below.');
      return;
    }
    stopAllAudioAndMic();
    setBusy(true);
    try {
      const res = await fetch(`${apiUrl}/student/speaking/listening/submit`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${sessionToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          exercise_id: selectedExerciseId,
          selected_option_index: selectedOption,
          spoken_answer: listeningSpokenAnswer.trim() || null,
          input_mode: listeningSpokenAnswer.trim() ? 'voice' : 'text',
        }),
      });
      const body = await res.json().catch(() => null);
      if (res.status === 401) {
        handleUnauthorized();
        return;
      }
      if (!res.ok) {
        setActionError(body?.error?.message || body?.detail || 'Could not check answer.');
        return;
      }
      setListeningResult(body as ListeningResult);
      await loadOverview(sessionToken);
    } finally {
      setBusy(false);
    }
  }

  async function handleSendConversationTurn() {
    if (!sessionToken || !selectedScenarioId) return;
    setActionError(null);
    if (!chatInput.trim()) {
      setActionError('Speak into the microphone or type your reply to Dino.');
      return;
    }
    stopAllAudioAndMic();
    setBusy(true);
    try {
      const res = await fetch(`${apiUrl}/student/speaking/conversation/turn`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${sessionToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          scenario_id: selectedScenarioId,
          message_text: chatInput.trim(),
          input_mode: chatInputMode,
        }),
      });
      const body = await res.json().catch(() => null);
      if (res.status === 401) {
        handleUnauthorized();
        return;
      }
      if (!res.ok) {
        setActionError(body?.error?.message || body?.detail || 'Conversation error.');
        return;
      }
      setChatInput('');
      setChatInputMode('text');
      setLastTurnScore({
        score: body.clarity_score,
        stars: body.stars_earned,
      });
      setChatMessages((prev) => [...prev, body.student_message, body.dino_message]);
      await loadOverview(sessionToken);
    } finally {
      setBusy(false);
    }
  }

  async function handleResetConversation() {
    if (!sessionToken || !selectedScenarioId) return;
    stopAllAudioAndMic();
    await fetch(`${apiUrl}/student/speaking/conversation/${selectedScenarioId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${sessionToken}` },
    });
    setLastTurnScore(null);
    await loadConversation(sessionToken, selectedScenarioId);
  }

  const activePrompt =
    overview?.pronunciation_prompts.find((p) => p.id === selectedPromptId) ?? null;
  const activeExercise =
    overview?.listening_exercises.find((e) => e.id === selectedExerciseId) ?? null;
  const activeScenario =
    overview?.conversation_scenarios.find((s) => s.id === selectedScenarioId) ?? null;

  const ttsAvailable = isSpeechSynthesisSupported();
  const micAvailable = isSpeechRecognitionSupported();

  return (
    <DinoScreenContainer>
      <DinoHeader
        platformLabel={platformLabel}
        phaseLabel={t('AI Speaking Studio', 'AI பேச்சுப் பயிற்சி')}
      />

      <View style={styles.topActions}>
        {onNavigateHome ? (
          <DinoButton
            label={t('← Back to Home', '← முகப்புக்குத் திரும்பு')}
            variant="outline"
            onPress={() => {
              stopAllAudioAndMic();
              onNavigateHome();
            }}
          />
        ) : null}
        {sessionToken && overview ? (
          <View style={styles.sessionBar}>
            <DinoBadge
              label={`${overview.student_name} • ${t(`Class ${overview.class_level}`, `வகுப்பு ${overview.class_level}`)}`}
              tone="green"
            />
            <DinoBadge
              label={`★ ${overview.total_stars} ${t('Stars', 'நட்சத்திரங்கள்')}`}
              tone="amber"
            />
            <DinoButton
              label={t('Log Out', 'வெளியேறு')}
              variant="outline"
              onPress={() => {
                stopAllAudioAndMic();
                setOverview(null);
                void signOut(apiUrl);
              }}
            />
          </View>
        ) : null}
      </View>

      {!hydrated ? (
        <DinoCard tone="green">
          <DinoBody>{t('Checking student session...', 'அமர்வு சரிபார்க்கப்படுகிறது...')}</DinoBody>
        </DinoCard>
      ) : !sessionToken ? (
        <View style={styles.bodyStack}>
          <DinoCard tone="green" softBackground>
            <View style={styles.heroRow}>
              <Image
                source={dinoSpeaking}
                style={styles.dinoHeroImage}
                resizeMode="contain"
                accessibilityLabel={t('Cute baby dinosaur holding a yellow microphone', 'ஒலிவாங்கி வைத்திருக்கும் டைனோசர்')}
              />
              <View style={styles.heroText}>
                <DinoBadge label={t('English Speaking & Listening', 'ஆங்கில பேச்சு & கேட்டல்')} tone="green" />
                <DinoHeading variant="h1">
                  {t('Speak English with Dino!', 'டைனோவுடன் ஆங்கிலம் பேசுங்கள்!')}
                </DinoHeading>
              </View>
            </View>
          </DinoCard>
          <DinoStudentSignInCard
            apiUrl={apiUrl}
            moduleTitle={t('AI Speaking Studio', 'AI பேச்சுப் பயிற்சி')}
            tone="green"
            onNavigateRegister={onNavigateRegister}
          />
        </View>
      ) : !overview ? (
        <DinoCard tone="green">
          <View style={styles.formGap}>
            <DinoHeading variant="h2">
              {loadingOverview ? 'Opening AI Speaking Studio...' : 'Unable to load Speaking Studio'}
            </DinoHeading>
            {authError ? (
              <View style={styles.errorBanner} accessibilityRole="alert">
                <DinoLabel color={colors.error}>{authError}</DinoLabel>
              </View>
            ) : null}
            {!loadingOverview ? (
              <DinoButton label="Retry" onPress={() => void loadOverview(sessionToken)} />
            ) : null}
          </View>
        </DinoCard>
      ) : (
        <View style={styles.bodyStack}>
          {/* Interactive Talking Dino Companion */}
          <DinoCard tone="green" softBackground>
            <TalkingDinoAvatar
              accessories={student?.equippedAccessories ?? []}
              mood={listeningTarget !== null ? 'thinking' : isSpeaking ? 'speaking' : 'happy'}
              message={
                listeningTarget !== null
                  ? "I'm listening closely! Speak clearly into your microphone."
                  : `Hi ${overview.student_name}! Choose a guided 20-round challenge or chat freely with me below!`
              }
            />
          </DinoCard>

          {/* Voice & Audio Status Bar */}
          <DinoCard tone="sky" softBackground>
            <View style={styles.voiceBar}>
              <View style={styles.voiceBadges}>
                <DinoBadge
                  label={
                    listeningTarget !== null
                      ? 'Listening... (AI Voice Paused)'
                      : micAvailable
                        ? 'Voice Mic Ready + Text Fallback'
                        : 'Text Fallback Mode Active'
                  }
                  tone={listeningTarget !== null ? 'coral' : 'sky'}
                />
                <DinoBadge
                  label={ttsAvailable ? 'AI Voice Ready' : 'Text Transcript Mode'}
                  tone="green"
                />
              </View>

              <View style={styles.actionsRow}>
                <DinoButton
                  label={
                    speechRate < 0.85 ? 'Speed: Slow & Clear' : 'Speed: Normal'
                  }
                  variant="outline"
                  onPress={() => setSpeechRate((r) => (r < 0.85 ? 0.92 : 0.78))}
                />
                {isSpeaking ? (
                  <DinoButton
                    label="Stop Dino Voice"
                    variant="secondary"
                    onPress={() => stopAllAudioAndMic()}
                  />
                ) : null}
              </View>
            </View>
          </DinoCard>

          {micNotice ? (
            <View style={styles.noticeBanner} accessibilityRole="alert">
              <DinoLabel color={colors.sunnyAmberDark}>{micNotice}</DinoLabel>
            </View>
          ) : null}

          {actionError ? (
            <View style={styles.errorBanner} accessibilityRole="alert">
              <DinoLabel color={colors.error}>{actionError}</DinoLabel>
            </View>
          ) : null}

          {/* Mode Tabs */}
          <View style={styles.tabsRow}>
            <DinoButton
              label={t('Pronunciation', 'உச்சரிப்பு')}
              variant={activeTab === 'pronunciation' ? 'primary' : 'outline'}
              onPress={() => {
                stopAllAudioAndMic();
                setActiveTab('pronunciation');
              }}
            />
            <DinoButton
              label={t('Listening', 'கேட்டல்')}
              variant={activeTab === 'listening' ? 'primary' : 'outline'}
              onPress={() => {
                stopAllAudioAndMic();
                setActiveTab('listening');
              }}
            />
            <DinoButton
              label={t('AI Conversation', 'AI உரையாடல்')}
              variant={activeTab === 'conversation' ? 'primary' : 'outline'}
              onPress={() => {
                stopAllAudioAndMic();
                setActiveTab('conversation');
              }}
            />
            <DinoButton
              label={t('🤖 Tutor (20 Rounds)', '🤖 ஆசிரியர் (20 சுற்றுகள்)')}
              variant={activeTab === 'tutor_rounds' ? 'primary' : 'outline'}
              onPress={() => {
                stopAllAudioAndMic();
                setActiveTab('tutor_rounds');
              }}
            />
            <DinoButton
              label={t('🎤 Speaking (20 Rounds)', '🎤 பேச்சு (20 சுற்றுகள்)')}
              variant={activeTab === 'speaking_rounds' ? 'primary' : 'outline'}
              onPress={() => {
                stopAllAudioAndMic();
                setActiveTab('speaking_rounds');
              }}
            />
            <DinoButton
              label={t('🗣️ Pronunc. (20 Rounds)', '🗣️ உச்சரிப்பு (20 சுற்றுகள்)')}
              variant={activeTab === 'pron_rounds' ? 'primary' : 'outline'}
              onPress={() => {
                stopAllAudioAndMic();
                setActiveTab('pron_rounds');
              }}
            />
            <DinoButton
              label={t('🎧 Listening (20 Rounds)', '🎧 கேட்டல் (20 சுற்றுகள்)')}
              variant={activeTab === 'listen_rounds' ? 'primary' : 'outline'}
              onPress={() => {
                stopAllAudioAndMic();
                setActiveTab('listen_rounds');
              }}
            />
            <DinoButton
              label={`${t('Progress', 'முன்னேற்றம்')} (${overview?.total_sessions ?? 0})`}
              variant={activeTab === 'progress' ? 'primary' : 'outline'}
              onPress={() => {
                stopAllAudioAndMic();
                setActiveTab('progress');
              }}
            />
          </View>

          {activeTab === 'tutor_rounds' ? (
            <DinoModuleRoundsRunner
              apiUrl={apiUrl}
              moduleKey="ai_tutor"
              moduleTitle="AI English Tutor Guided Practice"
              moduleTamilTitle="AI ஆங்கில ஆசிரியர் வழிகாட்டு பயிற்சி"
              moduleEmoji="🤖"
              equippedAccessories={student?.equippedAccessories ?? []}
            />
          ) : null}

          {activeTab === 'speaking_rounds' ? (
            <DinoModuleRoundsRunner
              apiUrl={apiUrl}
              moduleKey="speaking"
              moduleTitle="Speaking Practice Rounds"
              moduleTamilTitle="ஆங்கில பேச்சுப் பயிற்சி சுற்றுகள்"
              moduleEmoji="🎤"
              equippedAccessories={student?.equippedAccessories ?? []}
            />
          ) : null}

          {activeTab === 'pron_rounds' ? (
            <DinoModuleRoundsRunner
              apiUrl={apiUrl}
              moduleKey="pronunciation"
              moduleTitle="Pronunciation Mastery Rounds"
              moduleTamilTitle="உச்சரிப்புத் திறன் சுற்றுகள்"
              moduleEmoji="🗣️"
              equippedAccessories={student?.equippedAccessories ?? []}
            />
          ) : null}

          {activeTab === 'listen_rounds' ? (
            <DinoModuleRoundsRunner
              apiUrl={apiUrl}
              moduleKey="listening"
              moduleTitle="Listening Comprehension Rounds"
              moduleTamilTitle="கேட்டல் புரிதல் சுற்றுகள்"
              moduleEmoji="🎧"
              equippedAccessories={student?.equippedAccessories ?? []}
            />
          ) : null}

          {/* TAB 1: PRONUNCIATION PRACTICE */}
          {activeTab === 'pronunciation' ? (
            <DinoCard tone="green">
              <View style={styles.sectionGap}>
                <DinoBadge label="English Pronunciation Practice" tone="green" />
                <View style={styles.chipsWrap}>
                  {(overview?.pronunciation_prompts ?? []).map((p) => {
                    const active = selectedPromptId === p.id;
                    return (
                      <Pressable
                        key={p.id}
                        accessibilityRole="button"
                        onPress={() => {
                          setSelectedPromptId(p.id);
                          setPronResult(null);
                          setPronInput('');
                        }}
                        style={[styles.chip, active && styles.chipSelected]}
                      >
                        <Text
                          style={[styles.chipText, active && styles.chipTextSelected]}
                        >
                          {p.title}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                {activePrompt ? (
                  <View style={styles.promptBox}>
                    <DinoLabel caption color={colors.dinoGreenDark}>
                      READ THIS SENTENCE ALOUD:
                    </DinoLabel>
                    <DinoHeading variant="h2">{activePrompt.target_text}</DinoHeading>
                    <DinoBody muted>Tip: {activePrompt.phonetic_tip}</DinoBody>
                    <View style={styles.actionsRow}>
                      <DinoButton
                        label="Listen to Dino"
                        variant="secondary"
                        disabled={listeningTarget !== null}
                        onPress={() => playDinoVoice(activePrompt.target_text)}
                      />
                      <DinoButton
                        label={
                          listeningTarget === 'pronunciation'
                            ? 'Stop Microphone'
                            : 'Speak with Microphone'
                        }
                        variant="outline"
                        onPress={() => void startMicFor('pronunciation')}
                      />
                    </View>
                  </View>
                ) : null}

                <DinoTextInput
                  label="Your Spoken or Typed Sentence (Text Fallback Supported)"
                  placeholder="Speak into mic or type the sentence here..."
                  value={pronInput}
                  onChangeText={(txt) => {
                    setPronInput(txt);
                    setPronInputMode('text');
                  }}
                />

                <DinoButton
                  label={busy ? 'Checking...' : 'Check Pronunciation'}
                  disabled={busy}
                  onPress={() => void handleEvaluatePronunciation()}
                />

                {pronResult ? (
                  <View style={styles.resultBox}>
                    <DinoHeading variant="h2" color={colors.dinoGreenDark}>
                      Accuracy: {pronResult.accuracy_score}% •{' '}
                      {renderStars(pronResult.stars_earned)}
                    </DinoHeading>
                    <DinoBody>{pronResult.feedback}</DinoBody>
                    {pronResult.matched_words.length > 0 ? (
                      <DinoLabel caption color={colors.dinoGreenDark}>
                        Matched words: {pronResult.matched_words.join(', ')}
                      </DinoLabel>
                    ) : null}
                    {pronResult.words_to_practice.length > 0 ? (
                      <DinoLabel caption color={colors.sunnyAmberDark}>
                        Practice these words: {pronResult.words_to_practice.join(', ')}
                      </DinoLabel>
                    ) : null}
                    <DinoButton
                      label="Hear Dino's Feedback"
                      variant="outline"
                      disabled={listeningTarget !== null}
                      onPress={() => playDinoVoice(pronResult.feedback)}
                    />
                  </View>
                ) : null}
              </View>
            </DinoCard>
          ) : null}

          {/* TAB 2: LISTENING COMPREHENSION */}
          {activeTab === 'listening' ? (
            <DinoCard tone="lavender">
              <View style={styles.sectionGap}>
                <DinoBadge label="Listening Comprehension" tone="lavender" />
                <View style={styles.chipsWrap}>
                  {(overview?.listening_exercises ?? []).map((ex) => {
                    const active = selectedExerciseId === ex.id;
                    return (
                      <Pressable
                        key={ex.id}
                        accessibilityRole="button"
                        onPress={() => {
                          setSelectedExerciseId(ex.id);
                          setListeningResult(null);
                          setSelectedOption(null);
                          setListeningSpokenAnswer('');
                          setShowTranscript(false);
                        }}
                        style={[styles.chip, active && styles.chipSelected]}
                      >
                        <Text
                          style={[styles.chipText, active && styles.chipTextSelected]}
                        >
                          {ex.title}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                {activeExercise ? (
                  <>
                    <View style={styles.promptBox}>
                      <DinoHeading variant="h2">{activeExercise.title}</DinoHeading>
                      <DinoBody muted>
                        Press Play Story Audio, listen carefully, and answer the question!
                      </DinoBody>
                      <View style={styles.actionsRow}>
                        <DinoButton
                          label="Play Story Audio"
                          variant="secondary"
                          disabled={listeningTarget !== null}
                          onPress={() => playDinoVoice(activeExercise.audio_story)}
                        />
                        <DinoButton
                          label={showTranscript ? 'Hide Transcript' : 'Show Transcript'}
                          variant="outline"
                          onPress={() => setShowTranscript((v) => !v)}
                        />
                      </View>
                      {showTranscript ? (
                        <DinoBody color={colors.textPrimary}>
                          {activeExercise.audio_story}
                        </DinoBody>
                      ) : null}
                    </View>

                    <DinoHeading variant="h3">{activeExercise.question}</DinoHeading>
                    <View style={styles.optionsStack}>
                      {activeExercise.options.map((opt, idx) => {
                        const picked = selectedOption === idx;
                        const isRight =
                          listeningResult && listeningResult.correct_option_index === idx;
                        return (
                          <Pressable
                            key={`${activeExercise.id}-${idx}`}
                            accessibilityRole="button"
                            onPress={() => {
                              setSelectedOption(idx);
                              setListeningSpokenAnswer('');
                            }}
                            style={[
                              styles.optionBtn,
                              picked && styles.optionBtnPicked,
                              isRight && styles.optionBtnRight,
                            ]}
                          >
                            <Text style={styles.optionText}>
                              {String.fromCharCode(65 + idx)}. {opt}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>

                    <View style={styles.actionsRow}>
                      <DinoButton
                        label={
                          listeningTarget === 'listening'
                            ? 'Stop Microphone'
                            : 'Or Answer by Voice'
                        }
                        variant="outline"
                        onPress={() => void startMicFor('listening')}
                      />
                    </View>

                    <DinoTextInput
                      label="Or Type Your Answer (Optional Voice/Text Fallback)"
                      placeholder="Speak or type your answer..."
                      value={listeningSpokenAnswer}
                      onChangeText={(txt) => {
                        setListeningSpokenAnswer(txt);
                        if (txt.trim()) setSelectedOption(null);
                      }}
                    />

                    <DinoButton
                      label={busy ? 'Checking...' : 'Check Listening Answer'}
                      disabled={busy}
                      onPress={() => void handleSubmitListening()}
                    />

                    {listeningResult ? (
                      <View style={styles.resultBox}>
                        <DinoHeading
                          variant="h2"
                          color={
                            listeningResult.is_correct
                              ? colors.dinoGreenDark
                              : colors.sunnyAmberDark
                          }
                        >
                          {listeningResult.is_correct ? 'Great Listening!' : 'Good Try!'}{' '}
                          ({listeningResult.accuracy_score}% •{' '}
                          {renderStars(listeningResult.stars_earned)})
                        </DinoHeading>
                        <DinoBody>{listeningResult.feedback}</DinoBody>
                      </View>
                    ) : null}
                  </>
                ) : null}
              </View>
            </DinoCard>
          ) : null}

          {/* TAB 3: INTERACTIVE AI CONVERSATION */}
          {activeTab === 'conversation' ? (
            <DinoCard tone="amber">
              <View style={styles.sectionGap}>
                <DinoBadge label="Interactive AI English Chat" tone="amber" />
                <View style={styles.chipsWrap}>
                  {(overview?.conversation_scenarios ?? []).map((sc) => {
                    const active = selectedScenarioId === sc.id;
                    return (
                      <Pressable
                        key={sc.id}
                        accessibilityRole="button"
                        onPress={() => {
                          setSelectedScenarioId(sc.id);
                          setLastTurnScore(null);
                        }}
                        style={[styles.chip, active && styles.chipSelected]}
                      >
                        <Text
                          style={[styles.chipText, active && styles.chipTextSelected]}
                        >
                          {sc.title}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                {activeScenario ? (
                  <DinoBody muted>{activeScenario.description}</DinoBody>
                ) : null}

                <View style={styles.chatStack}>
                  {chatMessages.map((msg) => {
                    const isDino = msg.role === 'assistant';
                    return (
                      <View
                        key={msg.id}
                        style={[
                          styles.chatBubble,
                          isDino ? styles.dinoBubble : styles.studentBubble,
                        ]}
                      >
                        <DinoLabel
                          caption
                          color={isDino ? colors.dinoGreenDark : colors.skyBlue}
                        >
                          {isDino ? 'Dino Tutor' : overview?.student_name ?? 'You'}
                        </DinoLabel>
                        <DinoBody>{msg.message_text}</DinoBody>
                        {msg.correction_tip ? (
                          <DinoLabel caption color={colors.sunnyAmberDark}>
                            Tip: {msg.correction_tip}
                          </DinoLabel>
                        ) : null}
                        {isDino ? (
                          <View style={styles.inlineBtn}>
                            <DinoButton
                              label="Play Dino's Voice"
                              variant="outline"
                              disabled={listeningTarget !== null}
                              onPress={() => playDinoVoice(msg.message_text)}
                            />
                          </View>
                        ) : null}
                      </View>
                    );
                  })}
                </View>

                {lastTurnScore ? (
                  <View style={styles.resultBox}>
                    <DinoLabel color={colors.dinoGreenDark}>
                      Last Reply Clarity: {lastTurnScore.score}% •{' '}
                      {renderStars(lastTurnScore.stars)}
                    </DinoLabel>
                  </View>
                ) : null}

                <DinoTextInput
                  label="Reply to Dino (Speak or Type)"
                  placeholder="Say or type a full English sentence..."
                  value={chatInput}
                  onChangeText={(txt) => {
                    setChatInput(txt);
                    setChatInputMode('text');
                  }}
                />

                <View style={styles.actionsRow}>
                  <DinoButton
                    label={
                      listeningTarget === 'conversation'
                        ? 'Stop Microphone'
                        : 'Speak Reply'
                    }
                    variant="outline"
                    onPress={() => void startMicFor('conversation')}
                  />
                  <DinoButton
                    label={busy ? 'Sending...' : 'Send Reply'}
                    disabled={busy}
                    onPress={() => void handleSendConversationTurn()}
                  />
                  <DinoButton
                    label="New Conversation"
                    variant="secondary"
                    onPress={() => void handleResetConversation()}
                  />
                </View>
              </View>
            </DinoCard>
          ) : null}

          {/* TAB 4: PERFORMANCE TRACKING */}
          {activeTab === 'progress' ? (
            <DinoCard tone="sky">
              <View style={styles.sectionGap}>
                <DinoBadge label="Speaking Performance Tracker" tone="sky" />
                <View style={styles.metricsRow}>
                  <View style={styles.metricTile}>
                    <DinoLabel caption color={colors.dinoGreenDark}>
                      Total Sessions
                    </DinoLabel>
                    <DinoHeading variant="h1">
                      {overview?.total_sessions ?? 0}
                    </DinoHeading>
                  </View>
                  <View style={styles.metricTile}>
                    <DinoLabel caption color={colors.skyBlue}>
                      Average Score
                    </DinoLabel>
                    <DinoHeading variant="h1">
                      {overview?.average_score ?? 0}%
                    </DinoHeading>
                  </View>
                  <View style={styles.metricTile}>
                    <DinoLabel caption color={colors.sunnyAmberDark}>
                      Speaking Stars
                    </DinoLabel>
                    <DinoHeading variant="h1">
                      {overview?.total_stars ?? 0} ★
                    </DinoHeading>
                  </View>
                </View>

                <DinoHeading variant="h3">Recent Practice History</DinoHeading>
                {(overview?.recent_attempts.length ?? 0) === 0 ? (
                  <DinoBody muted>
                    Complete a pronunciation, listening, or AI chat exercise to see your
                    progress here!
                  </DinoBody>
                ) : (
                  <View style={styles.attemptsStack}>
                    {overview?.recent_attempts.map((att) => (
                      <View key={att.id} style={styles.attemptRow}>
                        <View style={styles.attemptMain}>
                          <DinoBadge
                            label={att.activity_type.toUpperCase()}
                            tone="lavender"
                          />
                          <DinoHeading variant="h3">{att.prompt_title}</DinoHeading>
                          <DinoBody muted>Input: {att.spoken_text}</DinoBody>
                          <DinoLabel caption color={colors.textSecondary}>
                            {att.feedback}
                          </DinoLabel>
                        </View>
                        <DinoBadge
                          label={`${att.accuracy_score}% • ${renderStars(att.stars_earned)}`}
                          tone={att.accuracy_score >= 70 ? 'green' : 'amber'}
                        />
                      </View>
                    ))}
                  </View>
                )}
              </View>
            </DinoCard>
          ) : null}
        </View>
      )}
    </DinoScreenContainer>
  );
}

const styles = StyleSheet.create({
  topActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    width: '100%',
    maxWidth: '100%',
  },
  sessionBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.sm,
    flexShrink: 1,
    minWidth: 0,
    maxWidth: '100%',
  },
  heroRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.md,
  },
  dinoHeroImage: { width: 112, height: 112, borderRadius: radii.lg },
  heroText: { flex: 1, minWidth: 210, gap: spacing.xs },
  formGap: { marginTop: spacing.md, gap: spacing.md },
  bodyStack: { gap: spacing.lg },
  sectionGap: { gap: spacing.md, paddingTop: spacing.xs },
  voiceBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    width: '100%',
    maxWidth: '100%',
  },
  voiceBadges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    flexShrink: 1,
    minWidth: 0,
    maxWidth: '100%',
  },
  tabsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  errorBanner: {
    backgroundColor: colors.errorSoft,
    borderColor: colors.error,
    borderWidth: 1,
    borderRadius: radii.md,
    padding: spacing.md,
  },
  noticeBanner: {
    backgroundColor: colors.warningSoft,
    borderColor: colors.warning,
    borderWidth: 1,
    borderRadius: radii.md,
    padding: spacing.md,
  },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    minHeight: 40,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radii.pill,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    justifyContent: 'center',
  },
  chipSelected: { backgroundColor: colors.dinoGreen, borderColor: colors.dinoGreenDark },
  chipText: { ...typography.caption, fontWeight: '700', color: colors.textPrimary },
  chipTextSelected: { color: colors.textOnPrimary },
  promptBox: {
    backgroundColor: colors.background,
    borderRadius: radii.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    padding: spacing.md,
    gap: spacing.sm,
  },
  actionsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  resultBox: {
    backgroundColor: colors.successSoft,
    borderColor: colors.success,
    borderWidth: 1,
    borderRadius: radii.md,
    padding: spacing.md,
    gap: spacing.xs,
  },
  optionsStack: { gap: spacing.xs + 2 },
  optionBtn: {
    minHeight: 44,
    borderRadius: radii.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    justifyContent: 'center',
  },
  optionBtnPicked: { borderColor: colors.skyBlue, backgroundColor: colors.skyBlueSoft },
  optionBtnRight: { borderColor: colors.dinoGreenDark, backgroundColor: colors.successSoft },
  optionText: { ...typography.body, color: colors.textPrimary, fontWeight: '600' },
  chatStack: { gap: spacing.sm },
  chatBubble: {
    borderRadius: radii.md,
    borderWidth: 1,
    padding: spacing.md,
    gap: spacing.xs,
  },
  dinoBubble: {
    backgroundColor: colors.dinoGreenSoft,
    borderColor: '#BBE7CD',
  },
  studentBubble: {
    backgroundColor: colors.skyBlueSoft,
    borderColor: '#BAE6FD',
  },
  inlineBtn: { marginTop: spacing.xs, alignSelf: 'flex-start' },
  metricsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  metricTile: {
    flex: 1,
    minWidth: 130,
    backgroundColor: colors.background,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: 4,
  },
  attemptsStack: { gap: spacing.sm },
  attemptRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: spacing.sm,
    backgroundColor: colors.background,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
  },
  attemptMain: { flex: 1, minWidth: 200, gap: 4 },
});
