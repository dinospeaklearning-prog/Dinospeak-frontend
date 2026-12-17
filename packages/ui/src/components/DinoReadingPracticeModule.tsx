import React, { useCallback, useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useResponsive } from '../hooks/useResponsive';
import { useLanguage } from '../theme/LanguageContext';
import { EquippedAccessory, useStudentAuth } from '../theme/StudentAuthContext';
import { radii } from '../theme/tokens';
import { isSpeechSynthesisSupported, stopSpeaking } from '../utils/speechSupport';
import { StudentModuleRoundItem } from './DinoModuleRoundsRunner';
import {
  DinoThreeColPracticeShell,
  ModuleCompletionResult,
  QuestionFeedbackDetail,
} from './DinoThreeColPracticeShell';

export interface DinoReadingPracticeModuleProps {
  apiUrl: string;
  studentFirstName?: string;
  initialRoundNumber?: number | null;
  equippedAccessories?: EquippedAccessory[];
  onProgressUpdated?: () => void;
  onBackToDashboard?: () => void;
}

interface PassageVocabEntry {
  word: string;
  meaning_en: string;
  meaning_ta?: string;
}

function normWords(txt: string): string {
  return txt
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function DinoReadingPracticeModule({
  apiUrl,
  studentFirstName = 'Student',
  initialRoundNumber = null,
  equippedAccessories = [],
  onProgressUpdated,
  onBackToDashboard,
}: DinoReadingPracticeModuleProps) {
  const { width } = useResponsive();
  const { mode, t } = useLanguage();
  const { sessionToken, refreshProfile, handleUnauthorized } = useStudentAuth();
  const isSideBySidePassage = width >= 540;

  const [rounds, setRounds] = useState<StudentModuleRoundItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeRound, setActiveRound] = useState<StudentModuleRoundItem | null>(null);

  const [currentIdx, setCurrentIdx] = useState(0);
  const [selectedIndices, setSelectedIndices] = useState<Record<number, number>>({});
  const [summaryInputs, setSummaryInputs] = useState<Record<number, string>>({});
  const [feedbackByQ, setFeedbackByQ] = useState<Record<number, QuestionFeedbackDetail>>({});
  const [selectedVocab, setSelectedVocab] = useState<PassageVocabEntry | null>(null);

  const [showHint, setShowHint] = useState(false);
  const [aiHints, setAiHints] = useState<Record<number, string>>({});
  const [aiHintLoading, setAiHintLoading] = useState(false);
  const [aiCoachLoading, setAiCoachLoading] = useState(false);
  const [submittingRound, setSubmittingRound] = useState(false);
  const [completionResult, setCompletionResult] = useState<ModuleCompletionResult | null>(null);

  // Educational Read Aloud controls (Play / Pause / Replay / Speed / Volume)
  const [audioState, setAudioState] = useState<'idle' | 'playing' | 'paused'>('idle');
  const [readSpeed, setReadSpeed] = useState<number>(0.95);
  const [readVolume, setReadVolume] = useState<number>(1.0);
  const [audioNotice, setAudioNotice] = useState<string | null>(null);

  const stopReadAloud = useCallback(() => {
    stopSpeaking();
    setAudioState('idle');
  }, []);

  useEffect(() => {
    return () => {
      stopReadAloud();
    };
  }, [stopReadAloud]);

  const loadRounds = useCallback(async () => {
    if (!sessionToken) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${apiUrl}/student/modules/reading/rounds`, {
        headers: { Authorization: `Bearer ${sessionToken}` },
      });
      if (res.status === 401) {
        handleUnauthorized();
        return;
      }
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(data?.detail || t('Could not load Reading Practice rounds.', 'வாசிப்பு சுற்றுகளை ஏற்ற முடியவில்லை.'));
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
      setError(t('Network error loading Reading Practice.', 'வாசிப்புப் பயிற்சியை ஏற்றுவதில் பிழை.'));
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
    stopReadAloud();
    setError(null);
    setAudioNotice(null);
    setCurrentIdx(0);
    setSelectedIndices({});
    setSummaryInputs({});
    setFeedbackByQ({});
    setSelectedVocab(null);
    setShowHint(false);
    setAiHints({});
    setCompletionResult(null);
    setActiveRound(r);
  }

  function startPassageSpeech(text: string, customRate = readSpeed, customVol = readVolume) {
    if (!text.trim()) return;
    if (Platform.OS !== 'web' || !isSpeechSynthesisSupported()) {
      setAudioNotice(
        t(
          'Browser Read Aloud audio is unavailable on this device. Please read the passage text above.',
          'இந்த உலாவியில் ஒலி வாசிப்பு வசதி இல்லை. மேலே உள்ள பகுதியைப் படிக்கவும்.'
        )
      );
      return;
    }
    setAudioNotice(null);
    try {
      window.speechSynthesis.cancel();
      const utter = new window.SpeechSynthesisUtterance(text);
      utter.lang = 'en-US';
      utter.rate = customRate;
      utter.volume = customVol;
      utter.onstart = () => setAudioState('playing');
      utter.onend = () => setAudioState('idle');
      utter.onerror = () => setAudioState('idle');
      window.speechSynthesis.speak(utter);
      setAudioState('playing');
    } catch {
      setAudioState('idle');
    }
  }

  function handlePlayOrPause(passageText: string) {
    if (Platform.OS !== 'web' || !isSpeechSynthesisSupported()) {
      startPassageSpeech(passageText);
      return;
    }
    if (audioState === 'playing') {
      try {
        window.speechSynthesis.pause();
        setAudioState('paused');
      } catch {
        stopReadAloud();
      }
      return;
    }
    if (audioState === 'paused') {
      try {
        window.speechSynthesis.resume();
        setAudioState('playing');
      } catch {
        startPassageSpeech(passageText);
      }
      return;
    }
    startPassageSpeech(passageText);
  }

  const passageText = String(
    activeRound?.content?.passage || activeRound?.audio_text || ''
  ).trim();
  const passageTitle = String(
    activeRound?.content?.passage_title ||
      (activeRound?.title ? activeRound.title.replace(/^Round\s+\d+:\s*/i, '') : 'Reading Passage')
  );
  const illustrationTheme = String(activeRound?.content?.illustration_theme || '📖🌿✨');
  const passageVocab = (
    Array.isArray(activeRound?.content?.passage_vocab)
      ? activeRound?.content?.passage_vocab
      : []
  ) as PassageVocabEntry[];

  const items = ((activeRound?.content?.items as any[]) || []).filter(Boolean);
  const totalQ = Math.max(1, items.length);
  const safeIdx = Math.min(currentIdx, totalQ - 1);
  const curItem = items[safeIdx];
  const curFeedback = feedbackByQ[safeIdx];
  const answeredCount = Object.values(feedbackByQ).filter((f) => f.answered).length;

  function handleSubmitAnswer() {
    if (!activeRound || !curItem) return;
    setError(null);
    const qType = String(curItem.question_type || 'mcq');
    const opts = Array.isArray(curItem.options) ? (curItem.options as string[]) : [];

    if (opts.length > 0 && qType !== 'summary') {
      const picked = selectedIndices[safeIdx];
      if (picked === undefined || picked < 0) {
        setError(t('Please select an answer choice first.', 'முதலில் ஒரு விடையைத் தேர்ந்தெடுக்கவும்.'));
        return;
      }
      const correctIdx = Number(curItem.correct_option_index ?? 0);
      const isOk = picked === correctIdx;
      setFeedbackByQ((p) => ({
        ...p,
        [safeIdx]: {
          answered: true,
          correct: isOk,
          submittedLabel: opts[picked] ?? String(picked),
          expectedLabel: opts[correctIdx] ?? String(curItem.answer ?? ''),
          explanationEn: String(curItem.explanation || activeRound.explanation || ''),
          explanationTa: String(curItem.tamil_explanation || ''),
        },
      }));
      return;
    }

    const summaryTxt = (summaryInputs[safeIdx] ?? '').trim();
    if (!summaryTxt) {
      setError(t('Please write a short 1–2 sentence summary first.', 'முதலில் 1–2 வாக்கியச் சுருக்கம் எழுதுங்கள்.'));
      return;
    }
    const words = normWords(summaryTxt).split(' ').filter(Boolean);
    const kws = Array.isArray(curItem.keywords) ? (curItem.keywords as string[]) : [];
    const matchedKws = kws.filter((k) => normWords(summaryTxt).includes(k.toLowerCase()));
    const isOk = words.length >= 6 && (matchedKws.length >= 1 || kws.length === 0);
    setFeedbackByQ((p) => ({
      ...p,
      [safeIdx]: {
        answered: true,
        correct: isOk,
        submittedLabel: summaryTxt,
        expectedLabel: String(curItem.answer || ''),
        explanationEn: isOk
          ? `Nice passage summary (${words.length} words)${matchedKws.length ? ` using key words: ${matchedKws.slice(0, 3).join(', ')}.` : '.'}`
          : String(curItem.explanation || 'Try writing at least 6 words mentioning key details from the passage.'),
        explanationTa: String(curItem.tamil_explanation || ''),
      },
    }));
  }

  function handleRetryQuestion() {
    setError(null);
    setSelectedIndices((p) => {
      const n = { ...p };
      delete n[safeIdx];
      return n;
    });
    setSummaryInputs((p) => {
      const n = { ...p };
      delete n[safeIdx];
      return n;
    });
    setFeedbackByQ((p) => {
      const n = { ...p };
      delete n[safeIdx];
      return n;
    });
  }

  async function callAiCoach(action: 'hint' | 'explain' | 'summary_feedback') {
    if (!activeRound || !curItem || !sessionToken) return;
    if (action === 'hint') setAiHintLoading(true);
    else setAiCoachLoading(true);
    try {
      const res = await fetch(`${apiUrl}/student/modules/reading/ai-coach`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${sessionToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          round_number: activeRound.round_number,
          question_index: safeIdx,
          action,
          question_text: String(curItem.question || ''),
          student_answer: curFeedback?.submittedLabel || summaryInputs[safeIdx] || '',
          expected_answer: String(curItem.answer || ''),
          passage_text: passageText,
          language: mode,
        }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data) {
        if (action === 'hint') {
          setShowHint(true);
          setAiHints((p) => ({ ...p, [safeIdx]: data.hint_text }));
        } else if (curFeedback) {
          setFeedbackByQ((p) => ({
            ...p,
            [safeIdx]: {
              ...curFeedback,
              explanationEn: data.explanation_en || curFeedback.explanationEn,
              explanationTa: data.explanation_ta || curFeedback.explanationTa,
              extraTip: data.improved_answer || curFeedback.extraTip,
              engineSource: data.engine_source,
            },
          }));
        }
      }
    } catch {
      // Preserve offline feedback cleanly
    } finally {
      setAiHintLoading(false);
      setAiCoachLoading(false);
    }
  }

  async function handleCompleteRound() {
    if (!activeRound || !sessionToken || submittingRound) return;
    stopReadAloud();
    setError(null);
    setSubmittingRound(true);
    try {
      const selArr = items.map((it, i) =>
        String(it.question_type || 'mcq') === 'summary' ? -1 : selectedIndices[i] ?? -1
      );
      const ansArr = items.map((it, i) => {
        if (String(it.question_type || 'mcq') === 'summary') {
          return (summaryInputs[i] ?? '').trim();
        }
        const idxPick = selectedIndices[i];
        return idxPick !== undefined && idxPick >= 0 ? String(it.options?.[idxPick] ?? '') : '';
      });
      const res = await fetch(
        `${apiUrl}/student/modules/reading/rounds/${activeRound.round_number}/submit`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${sessionToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            selected_indices: selArr,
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
        setError(data?.detail || t('Could not save Reading round.', 'சுற்றைச் சேமிக்க முடியவில்லை.'));
        return;
      }
      await loadRounds();
      await refreshProfile(apiUrl);
      setCompletionResult(data as ModuleCompletionResult);
      onProgressUpdated?.();
    } catch {
      setError(t('Network error saving Reading round.', 'சுற்றைச் சேமிப்பதில் பிழை.'));
    } finally {
      setSubmittingRound(false);
    }
  }

  const qType = String(curItem?.question_type || 'mcq');
  const opts = Array.isArray(curItem?.options) ? (curItem.options as string[]) : [];

  return (
    <DinoThreeColPracticeShell
      moduleTitleEn="Reading Practice"
      moduleTitleTa="வாசிப்புப் பயிற்சி"
      moduleSubtitleEn="Read, Understand and Answer!"
      moduleSubtitleTa="படித்து, புரிந்து கொண்டு பதிலளிக்கவும்!"
      moduleEmoji="📖"
      progressLabelEn="Reading Progress"
      progressLabelTa="வாசிப்பு முன்னேற்றம்"
      nextButtonLabelEn="Next Question"
      nextButtonLabelTa="அடுத்த கேள்வி"
      counterPrefix="Q"
      studentFirstName={studentFirstName}
      equippedAccessories={equippedAccessories}
      rounds={rounds}
      loading={loading}
      error={error}
      activeRound={activeRound}
      currentIdx={safeIdx}
      totalQuestions={totalQ}
      answeredCount={answeredCount}
      instructionText=""
      hintText={String(curItem?.hint || activeRound?.explanation || '')}
      showHint={showHint}
      onToggleHint={() => setShowHint((h) => !h)}
      onRequestAiHint={() => void callAiCoach('hint')}
      aiHintLoading={aiHintLoading}
      aiHintLabel={aiHints[safeIdx] || null}
      aiCoachLoading={aiCoachLoading}
      aiCoachBtnLabel={
        qType === 'summary'
          ? `✨ ${t('AI Summary Feedback', 'AI சுருக்கக் கருத்து')}`
          : `✨ ${t('AI Passage Explanation', 'AI பகுதி விளக்கம்')}`
      }
      onRequestAiCoach={() =>
        void callAiCoach(qType === 'summary' ? 'summary_feedback' : 'explain')
      }
      currentFeedback={curFeedback}
      submittingRound={submittingRound}
      completionResult={completionResult}
      onSelectRound={openRound}
      onSubmitAnswer={handleSubmitAnswer}
      onRetryQuestion={handleRetryQuestion}
      onNextQuestion={() => {
        setError(null);
        setShowHint(false);
        setCurrentIdx((q) => Math.min(totalQ - 1, q + 1));
      }}
      onCompleteRound={() => void handleCompleteRound()}
      onRetryRound={() => activeRound && openRound(activeRound)}
      onNextRound={openRound}
      onNavigateHome={() => {
        stopReadAloud();
        onBackToDashboard?.();
      }}
      centerBody={
        activeRound && curItem ? (
          <View style={styles.readingWrap}>
            {/* Always-Visible Illustrated Reading Passage Card with Read Aloud Controls */}
            <View style={styles.passageCard}>
              <View style={[styles.passageFlex, !isSideBySidePassage && styles.passageCol]}>
                {/* Illustration Scene Frame matching Reference Image 3 */}
                <View style={styles.sceneArtBox}>
                  <Text style={styles.sceneEmojiMain}>{illustrationTheme}</Text>
                  <Text style={styles.sceneCaption}>{passageTitle}</Text>
                </View>

                <View style={{ flex: 1, minWidth: 0, gap: 6 }}>
                  <View style={styles.passageHeadRow}>
                    <Text style={styles.passageTitle}>{passageTitle}</Text>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={t('Read passage aloud', 'பகுதியை உரக்க வாசிக்கவும்')}
                      onPress={() => handlePlayOrPause(passageText)}
                      style={({ pressed }) => [styles.speakerBtn, pressed && { opacity: 0.85 }]}
                    >
                      <Text style={styles.speakerTxt}>
                        {audioState === 'playing' ? '⏸️' : '🔊'}
                      </Text>
                    </Pressable>
                  </View>

                  <Text style={styles.passageBody}>{passageText}</Text>

                  {/* Full Educational Read Aloud Bar: Play / Pause / Replay / Speed / Volume */}
                  <View style={styles.audioBar}>
                    <Pressable
                      onPress={() => handlePlayOrPause(passageText)}
                      style={styles.audioPill}
                    >
                      <Text style={styles.audioPillTxt}>
                        {audioState === 'playing'
                          ? `⏸ ${t('Pause', 'இடைநிறுத்து')}`
                          : audioState === 'paused'
                            ? `▶ ${t('Resume', 'தொடர்')}`
                            : `▶ ${t('Read Aloud', 'வாசி')}`}
                      </Text>
                    </Pressable>

                    <Pressable
                      onPress={() => startPassageSpeech(passageText)}
                      style={styles.audioPill}
                    >
                      <Text style={styles.audioPillTxt}>🔄 {t('Replay', 'மீண்டும்')}</Text>
                    </Pressable>

                    <Pressable
                      onPress={() => {
                        const next = readSpeed === 0.95 ? 0.8 : 0.95;
                        setReadSpeed(next);
                        if (audioState === 'playing') startPassageSpeech(passageText, next, readVolume);
                      }}
                      style={styles.audioPill}
                    >
                      <Text style={styles.audioPillTxt}>
                        ⚡ {readSpeed === 0.95 ? '1.0x' : '0.8x'}
                      </Text>
                    </Pressable>

                    <Pressable
                      onPress={() => {
                        const nextV = readVolume === 1.0 ? 0.55 : 1.0;
                        setReadVolume(nextV);
                        if (audioState === 'playing') startPassageSpeech(passageText, readSpeed, nextV);
                      }}
                      style={styles.audioPill}
                    >
                      <Text style={styles.audioPillTxt}>
                        {readVolume === 1.0 ? '🔊 100%' : '🔉 55%'}
                      </Text>
                    </Pressable>
                  </View>

                  {audioNotice ? <Text style={styles.audioNoticeTxt}>{audioNotice}</Text> : null}
                </View>
              </View>

              {/* Highlighted Key Vocabulary Chips with Bilingual Meaning Assist */}
              {passageVocab.length > 0 ? (
                <View style={styles.vocabAssistWrap}>
                  <Text style={styles.vocabAssistLbl}>
                    ✨ {t('Key Vocabulary (Tap for meaning):', 'முக்கியச் சொற்கள் (பொருளுக்குத் தட்டவும்):')}
                  </Text>
                  <View style={styles.vocabChipsRow}>
                    {passageVocab.map((pv, idx) => {
                      const active = selectedVocab?.word === pv.word;
                      return (
                        <Pressable
                          key={idx}
                          onPress={() => setSelectedVocab(active ? null : pv)}
                          style={[styles.vocabChip, active && styles.vocabChipActive]}
                        >
                          <Text style={[styles.vocabChipTxt, active && { color: '#FFFFFF' }]}>
                            {pv.word}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                  {selectedVocab ? (
                    <View style={styles.vocabPopBox}>
                      <Text style={styles.vocabPopTxt}>
                        📖 <Text style={{ fontWeight: '900' }}>{selectedVocab.word}:</Text>{' '}
                        {selectedVocab.meaning_en}
                        {selectedVocab.meaning_ta ? ` (${selectedVocab.meaning_ta})` : ''}
                      </Text>
                    </View>
                  ) : null}
                </View>
              ) : null}
            </View>

            {/* Passage-Grounded Question Box */}
            <View style={styles.qPromptPill}>
              <Text style={styles.qPromptTxt}>❓ {curItem.question}</Text>
            </View>

            {opts.length > 0 && qType !== 'summary' ? (
              <View style={styles.optionsList}>
                {opts.map((opt, optIdx) => {
                  const isPicked = selectedIndices[safeIdx] === optIdx;
                  const locked = Boolean(curFeedback?.answered);
                  const correctIdx = Number(curItem.correct_option_index ?? 0);
                  const isRight = locked && optIdx === correctIdx;
                  const isWrong = locked && isPicked && !isRight;
                  return (
                    <Pressable
                      key={optIdx}
                      accessibilityRole="button"
                      disabled={locked}
                      onPress={() => {
                        setError(null);
                        setSelectedIndices((p) => ({ ...p, [safeIdx]: optIdx }));
                      }}
                      style={({ pressed }) => [
                        styles.optionRow,
                        isPicked && !locked && styles.optionRowSelected,
                        isRight && styles.optionRowRight,
                        isWrong && styles.optionRowWrong,
                        pressed && !locked && { opacity: 0.88 },
                      ]}
                    >
                      <View
                        style={[
                          styles.letterBadge,
                          isPicked && !locked && styles.letterBadgeSelected,
                          isRight && styles.letterBadgeRight,
                          isWrong && styles.letterBadgeWrong,
                        ]}
                      >
                        <Text
                          style={[
                            styles.letterTxt,
                            (isPicked || isRight || isWrong) && { color: '#FFFFFF' },
                          ]}
                        >
                          {String.fromCharCode(65 + optIdx)}
                        </Text>
                      </View>
                      <Text style={styles.optionTxt}>{opt}</Text>
                      {isRight ? <Text style={styles.checkIcon}>✅</Text> : null}
                      {isWrong ? <Text style={styles.checkIcon}>❌</Text> : null}
                    </Pressable>
                  );
                })}
              </View>
            ) : (
              <View style={styles.summaryBox}>
                <Text style={styles.summaryLbl}>
                  ✍️ {t('Write your 1–2 sentence passage summary:', 'பகுதியின் சுருக்கத்தை 1–2 வாக்கியங்களில் எழுதவும்:')}
                </Text>
                <TextInput
                  style={styles.summaryInput}
                  multiline
                  editable={!curFeedback?.answered}
                  value={summaryInputs[safeIdx] ?? ''}
                  onChangeText={(txt) => {
                    setError(null);
                    setSummaryInputs((p) => ({ ...p, [safeIdx]: txt }));
                  }}
                  placeholder={t('Summarize the main events in your own words...', 'உங்கள் சொந்த வார்த்தைகளில் சுருக்கமாக எழுதுங்கள்...')}
                  placeholderTextColor="#64748B"
                />
              </View>
            )}
          </View>
        ) : null
      }
    />
  );
}

const styles = StyleSheet.create({
  readingWrap: {
    gap: 11,
  },
  passageCard: {
    backgroundColor: '#FFFDF5',
    borderRadius: radii.lg,
    padding: 12,
    borderWidth: 2,
    borderColor: '#FDE68A',
    gap: 10,
  },
  passageFlex: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  passageCol: {
    flexDirection: 'column',
  },
  sceneArtBox: {
    width: 146,
    minHeight: 114,
    backgroundColor: '#DCFCE7',
    borderRadius: radii.md,
    borderWidth: 1.5,
    borderColor: '#86EFAC',
    padding: 10,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  sceneEmojiMain: {
    fontSize: 28,
    textAlign: 'center',
  },
  sceneCaption: {
    fontSize: 12,
    fontWeight: '900',
    color: '#14532D',
    textAlign: 'center',
  },
  passageHeadRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  passageTitle: {
    flex: 1,
    fontSize: 16,
    fontWeight: '900',
    color: '#14532D',
  },
  speakerBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#16A34A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  speakerTxt: {
    fontSize: 16,
  },
  passageBody: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#1E293B',
    lineHeight: 20,
  },
  audioBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 2,
  },
  audioPill: {
    backgroundColor: '#ECFDF5',
    borderRadius: radii.pill,
    paddingVertical: 4,
    paddingHorizontal: 9,
    borderWidth: 1,
    borderColor: '#86EFAC',
  },
  audioPillTxt: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#15803D',
  },
  audioNoticeTxt: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#B45309',
  },
  vocabAssistWrap: {
    borderTopWidth: 1,
    borderTopColor: '#FDE68A',
    paddingTop: 8,
    gap: 6,
  },
  vocabAssistLbl: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#92400E',
  },
  vocabChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  vocabChip: {
    backgroundColor: '#FEF3C7',
    borderRadius: radii.pill,
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: '#F59E0B',
  },
  vocabChipActive: {
    backgroundColor: '#16A34A',
    borderColor: '#15803D',
  },
  vocabChipTxt: {
    fontSize: 12,
    fontWeight: '800',
    color: '#92400E',
  },
  vocabPopBox: {
    backgroundColor: '#F0FDF4',
    borderRadius: radii.md,
    padding: 8,
    borderWidth: 1,
    borderColor: '#BBF7D0',
  },
  vocabPopTxt: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#14532D',
  },
  qPromptPill: {
    backgroundColor: '#F0FDF4',
    borderRadius: radii.md,
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderWidth: 1.5,
    borderColor: '#BBF7D0',
  },
  qPromptTxt: {
    fontSize: 15,
    fontWeight: '900',
    color: '#14532D',
  },
  optionsList: {
    gap: 8,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#F8FAFC',
    borderRadius: radii.lg,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
  },
  optionRowSelected: {
    backgroundColor: '#ECFDF5',
    borderColor: '#16A34A',
  },
  optionRowRight: {
    backgroundColor: '#DCFCE7',
    borderColor: '#16A34A',
    borderWidth: 2,
  },
  optionRowWrong: {
    backgroundColor: '#FEF2F2',
    borderColor: '#DC2626',
    borderWidth: 2,
  },
  letterBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  letterBadgeSelected: {
    backgroundColor: '#16A34A',
  },
  letterBadgeRight: {
    backgroundColor: '#15803D',
  },
  letterBadgeWrong: {
    backgroundColor: '#DC2626',
  },
  letterTxt: {
    fontSize: 13,
    fontWeight: '900',
    color: '#334155',
  },
  optionTxt: {
    flex: 1,
    fontSize: 14.5,
    fontWeight: '800',
    color: '#0F172A',
  },
  checkIcon: {
    fontSize: 16,
  },
  summaryBox: {
    gap: 6,
  },
  summaryLbl: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#334155',
  },
  summaryInput: {
    backgroundColor: '#FFFFFF',
    borderRadius: radii.md,
    borderWidth: 2,
    borderColor: '#BBF7D0',
    padding: 11,
    minHeight: 74,
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
    textAlignVertical: 'top',
  },
});
