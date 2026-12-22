import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useAdaptiveSpeechRecorder } from '../hooks/useAdaptiveSpeechRecorder';
import { useLanguage } from '../theme/LanguageContext';
import { useStudentAuth } from '../theme/StudentAuthContext';
import { colors, radii } from '../theme/tokens';
import {
  speakText,
  stopSpeaking,
} from '../utils/speechSupport';
import { DinoButton } from './DinoButton';

interface ScenarioItem {
  id: string;
  title: string;
  description: string;
}

interface ChatMessageItem {
  id: number | string;
  role: 'assistant' | 'student' | string;
  message_text: string;
  correction_tip?: string | null;
}

export interface DinoAiTutorChatPanelProps {
  apiUrl: string;
}

export function DinoAiTutorChatPanel({ apiUrl }: DinoAiTutorChatPanelProps) {
  const { t } = useLanguage();
  const { sessionToken, student, handleUnauthorized, refreshProfile } = useStudentAuth();

  const [scenarios, setScenarios] = useState<ScenarioItem[]>([]);
  const [selectedScenarioId, setSelectedScenarioId] = useState<string>('');
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [inputMode, setInputMode] = useState<'text' | 'voice'>('text');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [lastTurnFeedback, setLastTurnFeedback] = useState<{ score: number; stars: number } | null>(null);

  const recorder = useAdaptiveSpeechRecorder({
    apiUrl,
    authToken: sessionToken,
    silenceMode: 'sentence',
    maxDurationSec: 45,
    onSilentAttempt: (msg) => {
      setNotice(msg);
    },
    onAutoResult: (res) => {
      if (res.transcript.trim()) {
        setChatInput(res.transcript.trim());
        setInputMode('voice');
        setNotice(null);
      } else if (res.sttMessage) {
        setNotice(res.sttMessage);
      }
    },
  });

  const loadScenarios = useCallback(async () => {
    if (!sessionToken) return;
    setLoading(true);
    try {
      const res = await fetch(`${apiUrl}/student/speaking/overview`, {
        headers: { Authorization: `Bearer ${sessionToken}` },
      });
      if (res.status === 401) {
        handleUnauthorized();
        return;
      }
      if (!res.ok) return;
      const body = await res.json();
      const list = (body?.conversation_scenarios ?? []) as ScenarioItem[];
      setScenarios(list);
      if (list.length > 0 && !selectedScenarioId) {
        setSelectedScenarioId(list[0].id);
      }
    } finally {
      setLoading(false);
    }
  }, [apiUrl, sessionToken, selectedScenarioId, handleUnauthorized]);

  const loadHistory = useCallback(
    async (scId: string) => {
      if (!sessionToken || !scId) return;
      const res = await fetch(`${apiUrl}/student/speaking/conversation/${scId}`, {
        headers: { Authorization: `Bearer ${sessionToken}` },
      });
      if (res.ok) {
        const body = await res.json();
        setMessages(body?.messages ?? []);
      }
    },
    [apiUrl, sessionToken]
  );

  useEffect(() => {
    void loadScenarios();
    return () => {
      stopSpeaking();
    };
  }, [loadScenarios]);

  useEffect(() => {
    if (selectedScenarioId) {
      void loadHistory(selectedScenarioId);
    }
  }, [selectedScenarioId, loadHistory]);

  function handleToggleMic() {
    if (recorder.isListeningOrRecording) {
      recorder.stopRecording();
      return;
    }
    setNotice(null);
    void recorder.startRecording();
  }

  async function handleSend() {
    if (!sessionToken || !selectedScenarioId || sending) return;
    if (!chatInput.trim()) {
      setNotice(t('Type or speak a message to chat with AI Tutor.', 'செய்தியை தட்டச்சு செய்யவும் அல்லது பேசவும்.'));
      return;
    }
    setNotice(null);
    stopSpeaking();
    setSending(true);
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
          input_mode: inputMode,
        }),
      });
      if (res.status === 401) {
        handleUnauthorized();
        return;
      }
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        setNotice(body?.error?.message || body?.detail || 'Could not send message.');
        return;
      }
      setChatInput('');
      setInputMode('text');
      setLastTurnFeedback({ score: body.clarity_score ?? 85, stars: body.stars_earned ?? 3 });
      setMessages((prev) => [...prev, body.student_message, body.dino_message]);
      await refreshProfile(apiUrl);
    } finally {
      setSending(false);
    }
  }

  async function handleResetChat() {
    if (!sessionToken || !selectedScenarioId) return;
    stopSpeaking();
    await fetch(`${apiUrl}/student/speaking/conversation/${selectedScenarioId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${sessionToken}` },
    });
    setLastTurnFeedback(null);
    await loadHistory(selectedScenarioId);
  }

  const activeScenario = scenarios.find((s) => s.id === selectedScenarioId) ?? null;

  if (loading && scenarios.length === 0) {
    return (
      <View style={styles.centerBox}>
        <ActivityIndicator size="large" color={colors.dinoGreen} />
      </View>
    );
  }

  return (
    <View style={styles.card}>
      <Text style={styles.heading}>🤖 {t('Free AI Chat with Tutor', 'AI ஆசிரியருடன் இலவச உரையாடல்')}</Text>
      <Text style={styles.sub}>
        {t(
          'Pick any conversation topic and chat freely with instant English clarity tips.',
          'விருப்பமான தலைப்பைத் தேர்ந்தெடுத்து AI ஆசிரியருடன் உரையாடுங்கள்.'
        )}
      </Text>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
        {scenarios.map((sc) => {
          const active = sc.id === selectedScenarioId;
          return (
            <Pressable
              key={sc.id}
              onPress={() => {
                setSelectedScenarioId(sc.id);
                setLastTurnFeedback(null);
              }}
              style={[styles.chip, active && styles.chipActive]}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>{sc.title}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {activeScenario ? <Text style={styles.scDesc}>{activeScenario.description}</Text> : null}

      <View style={styles.chatStack}>
        {messages.map((m) => {
          const isTutor = m.role === 'assistant';
          return (
            <View key={m.id} style={[styles.bubble, isTutor ? styles.tutorBubble : styles.studentBubble]}>
              <Text style={styles.senderTag}>
                {isTutor ? '🤖 AI Tutor' : `👤 ${student?.fullName ?? t('You', 'நீங்கள்')}`}
              </Text>
              <Text style={styles.msgText}>{m.message_text}</Text>
              {m.correction_tip ? <Text style={styles.tipText}>💡 {m.correction_tip}</Text> : null}
              {isTutor ? (
                <Pressable
                  onPress={() => speakText(m.message_text, { rate: 0.94, ignoreMute: true })}
                  style={styles.audioLinkBtn}
                >
                  <Text style={styles.audioLinkTxt}>🔊 {t('Hear Pronunciation Audio', 'உச்சரிப்பைக் கேள்')}</Text>
                </Pressable>
              ) : null}
            </View>
          );
        })}
      </View>

      {lastTurnFeedback ? (
        <Text style={styles.turnScoreTxt}>
          ✅ {t('Reply Clarity', 'தெளிவு')}: {lastTurnFeedback.score}% • {'⭐'.repeat(lastTurnFeedback.stars)}
        </Text>
      ) : null}
      {notice || recorder.notice ? (
        <Text style={styles.noticeTxt}>⚠️ {notice || recorder.notice}</Text>
      ) : null}

      {/* Quick Tutoring Starter Prompts */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
        {[
          { label: t('✏️ Check My Sentence', '✏️ வாக்கியம் சரிபார்'), txt: 'Yesterday I go to library and read two book.' },
          { label: t('📖 Explain Vocabulary', '📖 சொல் விளக்கம்'), txt: "What does the word 'resilient' mean and how do I use it?" },
          { label: t('🧠 Ask Grammar Doubt', '🧠 இலக்கண சந்தேகம்'), txt: "Should I write 'She go' or 'She goes' to school daily?" },
        ].map((q) => (
          <Pressable
            key={q.label}
            onPress={() => {
              setChatInput(q.txt);
              setInputMode('text');
            }}
            style={styles.quickChip}
          >
            <Text style={styles.quickChipTxt}>{q.label}</Text>
          </Pressable>
        ))}
      </ScrollView>

      <TextInput
        style={styles.input}
        placeholder={t('Ask or answer in a clear English sentence...', 'ஆங்கிலத்தில் தட்டச்சு செய்யவும்...')}
        value={chatInput}
        onChangeText={(txt) => {
          setChatInput(txt);
          setInputMode('text');
        }}
        multiline
      />

      <View style={styles.actionsRow}>
        <DinoButton
          label={
            recorder.phase === 'processing'
              ? t('Checking voice...', 'சரிபார்க்கிறது...')
              : recorder.isListeningOrRecording
                ? t('⏹️ Done Speaking', '⏹️ முடிந்தது')
                : t('🎙️ Speak Reply', '🎙️ பேசு')
          }
          variant={recorder.isListeningOrRecording ? 'secondary' : 'outline'}
          disabled={recorder.phase === 'processing'}
          onPress={handleToggleMic}
        />
        {recorder.hasSavedRecording ? (
          <DinoButton
            label={recorder.isReplaying ? t('⏹️ Stop', '⏹️ நிறுத்து') : t('▶️ Replay', '▶️ கேள்')}
            variant="outline"
            onPress={recorder.toggleReplay}
          />
        ) : null}
        <DinoButton
          label={sending ? t('Sending...', 'அனுப்புகிறது...') : t('Send Message ➤', 'அனுப்பு ➤')}
          disabled={sending}
          onPress={() => void handleSend()}
        />
        <DinoButton
          label={t('Reset Chat', 'புதிய உரையாடல்')}
          variant="secondary"
          onPress={() => void handleResetChat()}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  centerBox: { padding: 28, alignItems: 'center', justifyContent: 'center' },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: radii.xl,
    borderWidth: 2,
    borderColor: '#C4B5FD',
    padding: 16,
    gap: 12,
  },
  heading: { fontSize: 18, fontWeight: '900', color: '#4C1D95' },
  sub: { fontSize: 13.5, fontWeight: '600', color: '#475569' },
  chipsRow: { flexDirection: 'row', gap: 8, paddingVertical: 4 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radii.pill,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    backgroundColor: '#F8FAFC',
  },
  chipActive: { backgroundColor: '#7C3AED', borderColor: '#7C3AED' },
  chipText: { fontSize: 12.5, fontWeight: '700', color: '#334155' },
  chipTextActive: { color: '#FFFFFF' },
  scDesc: { fontSize: 13, color: '#64748B', fontStyle: 'italic' },
  chatStack: { gap: 10 },
  bubble: { borderRadius: radii.lg, borderWidth: 1.5, padding: 12, gap: 4 },
  tutorBubble: { backgroundColor: '#F0FDF4', borderColor: '#86EFAC' },
  studentBubble: { backgroundColor: '#EFF6FF', borderColor: '#93C5FD' },
  senderTag: { fontSize: 11.5, fontWeight: '900', color: '#065F46' },
  msgText: { fontSize: 14, color: '#0F172A', lineHeight: 20 },
  tipText: { fontSize: 12.5, color: '#B45309', fontWeight: '700' },
  audioLinkBtn: {
    alignSelf: 'flex-start',
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radii.pill,
    marginTop: 4,
  },
  audioLinkTxt: { fontSize: 12, fontWeight: '800', color: '#166534' },
  turnScoreTxt: { fontSize: 13, fontWeight: '800', color: '#15803D' },
  noticeTxt: { fontSize: 12.5, fontWeight: '700', color: '#B45309' },
  quickChip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: radii.pill,
    borderWidth: 1.5,
    borderColor: '#C4B5FD',
    backgroundColor: '#F5F3FF',
  },
  quickChipTxt: { fontSize: 12, fontWeight: '800', color: '#5B21B6' },
  input: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    borderRadius: radii.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#0F172A',
    minHeight: 64,
  },
  actionsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
});
