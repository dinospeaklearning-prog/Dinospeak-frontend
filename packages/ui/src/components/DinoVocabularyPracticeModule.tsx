import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useLanguage } from '../theme/LanguageContext';
import { EquippedAccessory, useStudentAuth } from '../theme/StudentAuthContext';
import { radii } from '../theme/tokens';
import { isSpeechSynthesisSupported, speakText, stopSpeaking } from '../utils/speechSupport';
import { StudentModuleRoundItem } from './DinoModuleRoundsRunner';
import {
  DinoThreeColPracticeShell,
  ModuleCompletionResult,
  QuestionFeedbackDetail,
} from './DinoThreeColPracticeShell';

export interface DinoVocabularyPracticeModuleProps {
  apiUrl: string;
  studentFirstName?: string;
  initialRoundNumber?: number | null;
  equippedAccessories?: EquippedAccessory[];
  onProgressUpdated?: () => void;
  onBackToDashboard?: () => void;
}

function normalizeWord(txt: string): string {
  return txt
    .toLowerCase()
    .replace(/[^a-z0-9\s']/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function DinoVocabularyPracticeModule({
  apiUrl,
  studentFirstName = 'Student',
  initialRoundNumber = null,
  equippedAccessories = [],
  onProgressUpdated,
  onBackToDashboard,
}: DinoVocabularyPracticeModuleProps) {
  const { mode, t } = useLanguage();
  const { sessionToken, refreshProfile, handleUnauthorized } = useStudentAuth();

  const [rounds, setRounds] = useState<StudentModuleRoundItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeRound, setActiveRound] = useState<StudentModuleRoundItem | null>(null);

  const [currentIdx, setCurrentIdx] = useState(0);
  const [selectedIndices, setSelectedIndices] = useState<Record<number, number>>({});
  const [textAnswers, setTextAnswers] = useState<Record<number, string>>({});
  const [feedbackByQ, setFeedbackByQ] = useState<Record<number, QuestionFeedbackDetail>>({});
  const [showHint, setShowHint] = useState(false);
  const [audioSpeed, setAudioSpeed] = useState<number>(0.9);
  const [aiHints, setAiHints] = useState<Record<number, string>>({});
  const [aiHintLoading, setAiHintLoading] = useState(false);
  const [aiCoachLoading, setAiCoachLoading] = useState(false);
  const [submittingRound, setSubmittingRound] = useState(false);
  const [completionResult, setCompletionResult] = useState<ModuleCompletionResult | null>(null);

  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, []);

  const loadRounds = useCallback(async () => {
    if (!sessionToken) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${apiUrl}/student/modules/vocabulary/rounds`, {
        headers: { Authorization: `Bearer ${sessionToken}` },
      });
      if (res.status === 401) {
        handleUnauthorized();
        return;
      }
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(data?.detail || t('Could not load Vocabulary Practice rounds.', 'சொல்லகராதி சுற்றுகளை ஏற்ற முடியவில்லை.'));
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
      setError(t('Network error loading Vocabulary Practice.', 'சொல்லகராதி பயிற்சியை ஏற்றுவதில் பிழை.'));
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
    stopSpeaking();
    setError(null);
    setCurrentIdx(0);
    setSelectedIndices({});
    setTextAnswers({});
    setFeedbackByQ({});
    setShowHint(false);
    setAiHints({});
    setCompletionResult(null);
    setActiveRound(r);
  }

  const items = ((activeRound?.content?.items as any[]) || []).filter(Boolean);
  const totalWords = Math.max(1, items.length);
  const safeIdx = Math.min(currentIdx, totalWords - 1);
  const curItem = items[safeIdx];
  const curFeedback = feedbackByQ[safeIdx];
  const answeredCount = Object.values(feedbackByQ).filter((f) => f.answered).length;

  function playEducationalAudio(textVal: string) {
    if (!textVal.trim()) return;
    if (!isSpeechSynthesisSupported()) {
      setError(t('Audio playback is unavailable in this browser.', 'இந்த உலாவியில் ஒலி இயக்க வசதி இல்லை.'));
      return;
    }
    stopSpeaking();
    speakText(textVal, { rate: audioSpeed, pitch: 1.08, ignoreMute: true });
  }

  function handleSubmitAnswer() {
    if (!activeRound || !curItem) return;
    setError(null);
    const hasOpts = Array.isArray(curItem.options) && curItem.options.length > 0;
    if (hasOpts) {
      const picked = selectedIndices[safeIdx];
      if (picked === undefined || picked < 0) {
        setError(t('Please choose a vocabulary option first.', 'முதலில் ஒரு விடையைத் தேர்ந்தெடுக்கவும்.'));
        return;
      }
      const opts = curItem.options as string[];
      const correctIdx = Number(curItem.correct_option_index ?? 0);
      const isOk = picked === correctIdx;
      const taMeaning = curItem.meaning_ta
        ? `${curItem.word || ''}: ${curItem.meaning_ta}. ${curItem.tamil_explanation || ''}`
        : String(curItem.tamil_explanation || '');
      setFeedbackByQ((prev) => ({
        ...prev,
        [safeIdx]: {
          answered: true,
          correct: isOk,
          submittedLabel: opts[picked] ?? String(picked),
          expectedLabel: opts[correctIdx] ?? String(curItem.answer ?? ''),
          explanationEn: String(curItem.explanation || activeRound.explanation || ''),
          explanationTa: taMeaning || undefined,
        },
      }));
      return;
    }

    const typed = (textAnswers[safeIdx] ?? '').trim();
    if (!typed) {
      setError(t('Please type the vocabulary word before submitting.', 'சொல்லை உள்ளிட்டு சமர்ப்பிக்கவும்.'));
      return;
    }
    const accepted = (Array.isArray(curItem.accepted_answers) && curItem.accepted_answers.length
      ? curItem.accepted_answers
      : [curItem.answer || curItem.word || '']) as string[];
    const isOk = accepted.some((acc) => normalizeWord(String(acc)) === normalizeWord(typed));
    setFeedbackByQ((prev) => ({
      ...prev,
      [safeIdx]: {
        answered: true,
        correct: isOk,
        submittedLabel: typed,
        expectedLabel: String(curItem.answer || curItem.word || ''),
        explanationEn: String(curItem.explanation || activeRound.explanation || ''),
        explanationTa: curItem.tamil_explanation
          ? `${curItem.meaning_ta ? `(${curItem.meaning_ta}) ` : ''}${curItem.tamil_explanation}`
          : undefined,
      },
    }));
  }

  function handleRetryQuestion() {
    stopSpeaking();
    setError(null);
    setSelectedIndices((p) => {
      const n = { ...p };
      delete n[safeIdx];
      return n;
    });
    setTextAnswers((p) => {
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

  async function callAiCoach(action: 'hint' | 'explain') {
    if (!activeRound || !curItem || !sessionToken) return;
    if (action === 'hint') setAiHintLoading(true);
    else setAiCoachLoading(true);
    try {
      const res = await fetch(`${apiUrl}/student/modules/vocabulary/ai-coach`, {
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
          word: String(curItem.word || ''),
          student_answer: curFeedback?.submittedLabel || textAnswers[safeIdx] || '',
          expected_answer: String(curItem.answer || ''),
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
      // Preserve local hint/explanation cleanly
    } finally {
      setAiHintLoading(false);
      setAiCoachLoading(false);
    }
  }

  async function handleCompleteRound() {
    if (!activeRound || !sessionToken || submittingRound) return;
    stopSpeaking();
    setError(null);
    setSubmittingRound(true);
    try {
      const selArr = items.map((_, i) => selectedIndices[i] ?? -1);
      const ansArr = items.map((it, i) => {
        if (Array.isArray(it.options) && it.options.length > 0) {
          const idxPick = selectedIndices[i];
          return idxPick !== undefined && idxPick >= 0 ? String(it.options[idxPick] ?? '') : '';
        }
        return (textAnswers[i] ?? '').trim();
      });
      const res = await fetch(
        `${apiUrl}/student/modules/vocabulary/rounds/${activeRound.round_number}/submit`,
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
        setError(data?.detail || t('Could not save Vocabulary round.', 'சுற்றைச் சேமிக்க முடியவில்லை.'));
        return;
      }
      await loadRounds();
      await refreshProfile(apiUrl);
      setCompletionResult(data as ModuleCompletionResult);
      onProgressUpdated?.();
    } catch {
      setError(t('Network error saving Vocabulary round.', 'சுற்றைச் சேமிப்பதில் பிழை.'));
    } finally {
      setSubmittingRound(false);
    }
  }

  const qType = String(curItem?.question_type || 'mcq');
  const opts = Array.isArray(curItem?.options) ? (curItem.options as string[]) : [];
  const wordLabel = String(curItem?.word || '');
  const synonyms = Array.isArray(curItem?.synonyms) ? (curItem.synonyms as string[]) : [];
  const antonyms = Array.isArray(curItem?.antonyms) ? (curItem.antonyms as string[]) : [];

  return (
    <DinoThreeColPracticeShell
      moduleTitleEn="Vocabulary Practice"
      moduleTitleTa="சொல்லகராதி பயிற்சி"
      moduleSubtitleEn="Build new words, meanings and use them in sentences!"
      moduleSubtitleTa="புதிய சொற்கள், பொருட்கள் கற்று வாக்கியங்களில் பயன்படுத்துங்கள்!"
      moduleEmoji="🔤"
      progressLabelEn="Vocabulary Progress"
      progressLabelTa="சொல்லகராதி முன்னேற்றம்"
      nextButtonLabelEn="Next Word"
      nextButtonLabelTa="அடுத்த சொல்"
      counterPrefix="Q"
      studentFirstName={studentFirstName}
      equippedAccessories={equippedAccessories}
      rounds={rounds}
      loading={loading}
      error={error}
      activeRound={activeRound}
      currentIdx={safeIdx}
      totalQuestions={totalWords}
      answeredCount={answeredCount}
      instructionText={
        curItem?.instruction ||
        curItem?.question ||
        t('Choose or spell the accurate vocabulary word.', 'சரியான சொல்லைத் தேர்ந்தெடுக்கவும் அல்லது எழுத்துக்கூட்டவும்.')
      }
      hintText={String(curItem?.hint || activeRound?.explanation || '')}
      showHint={showHint}
      onToggleHint={() => setShowHint((h) => !h)}
      onRequestAiHint={() => void callAiCoach('hint')}
      aiHintLoading={aiHintLoading}
      aiHintLabel={aiHints[safeIdx] || null}
      aiCoachLoading={aiCoachLoading}
      aiCoachBtnLabel={`✨ ${t('AI Word Insights', 'AI சொல் விளக்கம்')}`}
      onRequestAiCoach={() => void callAiCoach('explain')}
      currentFeedback={curFeedback}
      submittingRound={submittingRound}
      completionResult={completionResult}
      onSelectRound={openRound}
      onSubmitAnswer={handleSubmitAnswer}
      onRetryQuestion={handleRetryQuestion}
      onNextQuestion={() => {
        stopSpeaking();
        setError(null);
        setShowHint(false);
        setCurrentIdx((q) => Math.min(totalWords - 1, q + 1));
      }}
      onCompleteRound={() => void handleCompleteRound()}
      onRetryRound={() => activeRound && openRound(activeRound)}
      onNextRound={openRound}
      onNavigateHome={() => {
        stopSpeaking();
        onBackToDashboard?.();
      }}
      centerBody={
        curItem ? (
          <View style={styles.vocWrap}>
            {/* Word Showcase Banner matching Reference Image 2 (Audio + Word + Phonetics + Picture) */}
            {wordLabel ? (
              <View style={styles.wordFocusBox}>
                <View style={styles.wordBannerPill}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t('Listen to word pronunciation', 'சொல்லின் உச்சரிப்பைக் கேட்கவும்')}
                    onPress={() => playEducationalAudio(wordLabel)}
                    style={({ pressed }) => [styles.speakerBtn, pressed && { opacity: 0.85 }]}
                  >
                    <Text style={styles.speakerTxt}>🔊</Text>
                  </Pressable>
                  {curItem.picture_emoji ? (
                    <Text style={styles.picEmoji}>{curItem.picture_emoji}</Text>
                  ) : null}
                  <Text style={styles.focusWord}>
                    {qType === 'spelling' ? '❓ ____' : wordLabel}
                  </Text>
                  <Pressable
                    onPress={() => setAudioSpeed((s) => (s === 0.9 ? 0.72 : 0.9))}
                    style={styles.speedPill}
                  >
                    <Text style={styles.speedTxt}>{audioSpeed === 0.9 ? '1x' : '0.75x'}</Text>
                  </Pressable>
                </View>

                {curItem.phonetic && qType !== 'spelling' ? (
                  <Text style={styles.phoneticLine}>{curItem.phonetic}</Text>
                ) : null}

                <Text style={styles.questionPromptTxt}>{curItem.question}</Text>
              </View>
            ) : null}

            {/* Options OR Fill-in / Spelling Input */}
            {opts.length > 0 ? (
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
              <View style={styles.spellingInputBox}>
                <Text style={styles.spellingLbl}>
                  {qType === 'spelling'
                    ? t('Spell the word accurately:', 'சொல்லைச் சரியாக எழுத்துக்கூட்டவும்:')
                    : t('Complete the sentence blank:', 'விடுபட்ட சொல்லை நிரப்பவும்:')}
                </Text>
                <TextInput
                  style={styles.textInputBox}
                  editable={!curFeedback?.answered}
                  value={textAnswers[safeIdx] ?? ''}
                  onChangeText={(txt) => {
                    setError(null);
                    setTextAnswers((p) => ({ ...p, [safeIdx]: txt }));
                  }}
                  placeholder={t('Type the English word...', 'ஆங்கிலச் சொல்லை உள்ளிடவும்...')}
                  placeholderTextColor="#64748B"
                />
              </View>
            )}

            {/* Word Reference Strip: Meaning, Tamil Meaning (when Tamil mode active or after answer), Synonyms/Antonyms & Example */}
            {(curItem.meaning_en || curItem.example_sentence) && (curFeedback?.answered || qType !== 'spelling') ? (
              <View style={styles.wordCardDetails}>
                {curItem.meaning_en && qType === 'mcq' && curFeedback?.answered ? (
                  <Text style={styles.detailLine}>
                    📖 <Text style={styles.boldLbl}>{t('Meaning:', 'பொருள்:')}</Text> {curItem.meaning_en}
                    {mode === 'ta' && curItem.meaning_ta ? ` (${curItem.meaning_ta})` : ''}
                  </Text>
                ) : mode === 'ta' && curItem.meaning_ta && curFeedback?.answered ? (
                  <Text style={styles.detailLine}>
                    📖 <Text style={styles.boldLbl}>தமிழ் பொருள்:</Text> {curItem.meaning_ta}
                  </Text>
                ) : null}

                {curItem.example_sentence ? (
                  <View style={styles.exampleRow}>
                    <Text style={[styles.detailLine, { flex: 1 }]}>
                      💬 <Text style={styles.boldLbl}>{t('Example:', 'உதாரணம்:')}</Text> {curItem.example_sentence}
                    </Text>
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => playEducationalAudio(String(curItem.example_sentence))}
                      style={styles.miniAudioBtn}
                    >
                      <Text style={styles.miniAudioTxt}>🔊</Text>
                    </Pressable>
                  </View>
                ) : null}

                {synonyms.length > 0 || antonyms.length > 0 ? (
                  <View style={styles.chipsRow}>
                    {synonyms.map((s, idx) => (
                      <View key={`syn-${idx}`} style={styles.synChip}>
                        <Text style={styles.synChipTxt}>≈ {s}</Text>
                      </View>
                    ))}
                    {antonyms.map((a, idx) => (
                      <View key={`ant-${idx}`} style={styles.antChip}>
                        <Text style={styles.antChipTxt}>≠ {a}</Text>
                      </View>
                    ))}
                  </View>
                ) : null}
              </View>
            ) : null}
          </View>
        ) : null
      }
    />
  );
}

const styles = StyleSheet.create({
  vocWrap: {
    gap: 12,
  },
  wordFocusBox: {
    alignItems: 'center',
    gap: 8,
  },
  wordBannerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    backgroundColor: '#FFFBEB',
    borderRadius: radii.pill,
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderWidth: 2,
    borderColor: '#FDE68A',
    maxWidth: '100%',
  },
  speakerBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#16A34A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  speakerTxt: {
    fontSize: 18,
  },
  picEmoji: {
    fontSize: 22,
  },
  focusWord: {
    fontSize: 24,
    fontWeight: '900',
    color: '#14532D',
  },
  speedPill: {
    backgroundColor: '#DCFCE7',
    borderRadius: radii.pill,
    paddingVertical: 4,
    paddingHorizontal: 9,
  },
  speedTxt: {
    fontSize: 11.5,
    fontWeight: '900',
    color: '#15803D',
  },
  phoneticLine: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#475569',
  },
  questionPromptTxt: {
    fontSize: 15.5,
    fontWeight: '800',
    color: '#1E293B',
    textAlign: 'center',
  },
  optionsList: {
    gap: 9,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#F8FAFC',
    borderRadius: radii.lg,
    paddingVertical: 11,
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
    width: 30,
    height: 30,
    borderRadius: 15,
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
    fontSize: 13.5,
    fontWeight: '900',
    color: '#334155',
  },
  optionTxt: {
    flex: 1,
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
  },
  checkIcon: {
    fontSize: 17,
  },
  spellingInputBox: {
    gap: 6,
  },
  spellingLbl: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#334155',
  },
  textInputBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: radii.md,
    borderWidth: 2,
    borderColor: '#BBF7D0',
    paddingVertical: 11,
    paddingHorizontal: 14,
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
  },
  wordCardDetails: {
    backgroundColor: '#F0FDF4',
    borderRadius: radii.md,
    padding: 10,
    borderWidth: 1,
    borderColor: '#BBF7D0',
    gap: 6,
  },
  exampleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  detailLine: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#1E293B',
  },
  boldLbl: {
    fontWeight: '900',
    color: '#14532D',
  },
  miniAudioBtn: {
    backgroundColor: '#DCFCE7',
    borderRadius: radii.pill,
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  miniAudioTxt: {
    fontSize: 13,
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  synChip: {
    backgroundColor: '#DCFCE7',
    borderRadius: radii.pill,
    paddingVertical: 3,
    paddingHorizontal: 9,
  },
  synChipTxt: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#15803D',
  },
  antChip: {
    backgroundColor: '#FEF3C7',
    borderRadius: radii.pill,
    paddingVertical: 3,
    paddingHorizontal: 9,
  },
  antChipTxt: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#B45309',
  },
});
