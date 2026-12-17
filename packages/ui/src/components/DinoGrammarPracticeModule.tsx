import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useLanguage } from '../theme/LanguageContext';
import { EquippedAccessory, useStudentAuth } from '../theme/StudentAuthContext';
import { radii } from '../theme/tokens';
import { StudentModuleRoundItem } from './DinoModuleRoundsRunner';
import {
  DinoThreeColPracticeShell,
  ModuleCompletionResult,
  QuestionFeedbackDetail,
} from './DinoThreeColPracticeShell';

export interface DinoGrammarPracticeModuleProps {
  apiUrl: string;
  studentFirstName?: string;
  initialRoundNumber?: number | null;
  equippedAccessories?: EquippedAccessory[];
  onProgressUpdated?: () => void;
  onBackToDashboard?: () => void;
}

function normalizeAns(txt: string): string {
  return txt
    .toLowerCase()
    .replace(/[^a-z0-9\s']/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function DinoGrammarPracticeModule({
  apiUrl,
  studentFirstName = 'Student',
  initialRoundNumber = null,
  equippedAccessories = [],
  onProgressUpdated,
  onBackToDashboard,
}: DinoGrammarPracticeModuleProps) {
  const { mode, t } = useLanguage();
  const { sessionToken, refreshProfile, handleUnauthorized } = useStudentAuth();

  const [rounds, setRounds] = useState<StudentModuleRoundItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeRound, setActiveRound] = useState<StudentModuleRoundItem | null>(null);

  const [currentIdx, setCurrentIdx] = useState(0);
  const [selectedIndices, setSelectedIndices] = useState<Record<number, number>>({});
  const [textAnswers, setTextAnswers] = useState<Record<number, string>>({});
  const [pickedTilesByQ, setPickedTilesByQ] = useState<Record<number, number[]>>({});
  const [feedbackByQ, setFeedbackByQ] = useState<Record<number, QuestionFeedbackDetail>>({});
  const [showHint, setShowHint] = useState(false);
  const [aiHints, setAiHints] = useState<Record<number, string>>({});
  const [aiHintLoading, setAiHintLoading] = useState(false);
  const [aiCoachLoading, setAiCoachLoading] = useState(false);
  const [submittingRound, setSubmittingRound] = useState(false);
  const [completionResult, setCompletionResult] = useState<ModuleCompletionResult | null>(null);

  const loadRounds = useCallback(async () => {
    if (!sessionToken) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${apiUrl}/student/modules/grammar/rounds`, {
        headers: { Authorization: `Bearer ${sessionToken}` },
      });
      if (res.status === 401) {
        handleUnauthorized();
        return;
      }
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(data?.detail || t('Could not load Grammar Practice rounds.', 'இலக்கண சுற்றுகளை ஏற்ற முடியவில்லை.'));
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
      setError(t('Network error loading Grammar Practice.', 'இலக்கணப் பயிற்சியை ஏற்றுவதில் பிழை.'));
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
    setError(null);
    setCurrentIdx(0);
    setSelectedIndices({});
    setTextAnswers({});
    setPickedTilesByQ({});
    setFeedbackByQ({});
    setShowHint(false);
    setAiHints({});
    setCompletionResult(null);
    setActiveRound(r);
  }

  const items = ((activeRound?.content?.items as any[]) || []).filter(Boolean);
  const totalQuestions = Math.max(1, items.length);
  const safeIdx = Math.min(currentIdx, totalQuestions - 1);
  const curItem = items[safeIdx];
  const curFeedback = feedbackByQ[safeIdx];
  const answeredCount = Object.values(feedbackByQ).filter((f) => f.answered).length;

  function handleSelectTile(tileIdx: number, tokenStr: string) {
    if (curFeedback?.answered) return;
    setError(null);
    const prevList = pickedTilesByQ[safeIdx] ?? [];
    if (prevList.includes(tileIdx)) return;
    const nextList = [...prevList, tileIdx];
    const existingText = (textAnswers[safeIdx] ?? '').trim();
    const joined = existingText ? `${existingText} ${tokenStr}` : tokenStr;
    setPickedTilesByQ((p) => ({ ...p, [safeIdx]: nextList }));
    setTextAnswers((p) => ({ ...p, [safeIdx]: joined }));
  }

  function handleSubmitAnswer() {
    if (!activeRound || !curItem) return;
    setError(null);
    const hasOpts = Array.isArray(curItem.options) && curItem.options.length > 0;
    if (hasOpts) {
      const picked = selectedIndices[safeIdx];
      if (picked === undefined || picked < 0) {
        setError(t('Please select an answer option first.', 'முதலில் ஒரு விடையைத் தேர்ந்தெடுக்கவும்.'));
        return;
      }
      const opts = curItem.options as string[];
      const correctIdx = Number(curItem.correct_option_index ?? 0);
      const isOk = picked === correctIdx;
      setFeedbackByQ((prev) => ({
        ...prev,
        [safeIdx]: {
          answered: true,
          correct: isOk,
          submittedLabel: opts[picked] ?? String(picked),
          expectedLabel: opts[correctIdx] ?? String(curItem.answer ?? ''),
          explanationEn: String(curItem.explanation || activeRound.explanation || ''),
          explanationTa: String(curItem.tamil_explanation || curItem.explanation || ''),
        },
      }));
      return;
    }

    const typed = (textAnswers[safeIdx] ?? '').trim();
    if (!typed) {
      setError(t('Please enter or arrange your answer before submitting.', 'விடையை உள்ளிடவும் அல்லது சொற்களை வரிசைப்படுத்தவும்.'));
      return;
    }
    const accepted = (Array.isArray(curItem.accepted_answers) && curItem.accepted_answers.length
      ? curItem.accepted_answers
      : [curItem.answer || curItem.correct_sentence || '']) as string[];
    const normTyped = normalizeAns(typed);
    const isOk = accepted.some((acc) => normalizeAns(String(acc)) === normTyped);
    setFeedbackByQ((prev) => ({
      ...prev,
      [safeIdx]: {
        answered: true,
        correct: isOk,
        submittedLabel: typed,
        expectedLabel: String(curItem.answer || accepted[0] || ''),
        explanationEn: String(curItem.explanation || activeRound.explanation || ''),
        explanationTa: String(curItem.tamil_explanation || curItem.explanation || ''),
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
    setTextAnswers((p) => {
      const n = { ...p };
      delete n[safeIdx];
      return n;
    });
    setPickedTilesByQ((p) => {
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

  async function callAiCoach(action: 'hint' | 'improve') {
    if (!activeRound || !curItem || !sessionToken) return;
    if (action === 'hint') setAiHintLoading(true);
    else setAiCoachLoading(true);
    try {
      const res = await fetch(`${apiUrl}/student/modules/grammar/ai-coach`, {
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
          student_answer:
            curFeedback?.submittedLabel || textAnswers[safeIdx] || '',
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
              extraTip: data.improved_answer
                ? `${t('Improved Sentence:', 'மேம்பட்ட வாக்கியம்:')} ${data.improved_answer}`
                : curFeedback.extraTip,
              engineSource: data.engine_source,
            },
          }));
        }
      }
    } catch {
      // Preserve local hint/explanation cleanly on network failure
    } finally {
      setAiHintLoading(false);
      setAiCoachLoading(false);
    }
  }

  async function handleCompleteRound() {
    if (!activeRound || !sessionToken || submittingRound) return;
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
        `${apiUrl}/student/modules/grammar/rounds/${activeRound.round_number}/submit`,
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
        setError(data?.detail || t('Could not save Grammar round.', 'சுற்றைச் சேமிக்க முடியவில்லை.'));
        return;
      }
      await loadRounds();
      await refreshProfile(apiUrl);
      setCompletionResult(data as ModuleCompletionResult);
      onProgressUpdated?.();
    } catch {
      setError(t('Network error saving Grammar round.', 'சுற்றைச் சேமிப்பதில் பிழை.'));
    } finally {
      setSubmittingRound(false);
    }
  }

  const qType = String(curItem?.question_type || 'mcq');
  const opts = Array.isArray(curItem?.options) ? (curItem.options as string[]) : [];
  const shuffledTokens = Array.isArray(curItem?.shuffled_tokens)
    ? (curItem.shuffled_tokens as string[])
    : [];

  return (
    <DinoThreeColPracticeShell
      moduleTitleEn="Grammar Practice"
      moduleTitleTa="இலக்கணப் பயிற்சி"
      moduleSubtitleEn="Learn grammar rules and improve your English!"
      moduleSubtitleTa="இலக்கண விதிகளைக் கற்று உங்கள் ஆங்கிலத்தை மேம்படுத்துங்கள்!"
      moduleEmoji="📖"
      progressLabelEn="Grammar Progress"
      progressLabelTa="இலக்கண முன்னேற்றம்"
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
      totalQuestions={totalQuestions}
      answeredCount={answeredCount}
      instructionText={
        curItem?.instruction ||
        t(
          'Read the question carefully and choose or enter the accurate grammar answer.',
          'கேள்வியைக் கவனமாகப் படித்து சரியான இலக்கண விடையை வழங்கவும்.'
        )
      }
      hintText={String(curItem?.hint || activeRound?.explanation || '')}
      showHint={showHint}
      onToggleHint={() => setShowHint((h) => !h)}
      onRequestAiHint={() => void callAiCoach('hint')}
      aiHintLoading={aiHintLoading}
      aiHintLabel={aiHints[safeIdx] || null}
      aiCoachLoading={aiCoachLoading}
      aiCoachBtnLabel={`✨ ${t('AI Grammar Improvement', 'AI இலக்கண மேம்பாடு')}`}
      onRequestAiCoach={() => void callAiCoach('improve')}
      currentFeedback={curFeedback}
      submittingRound={submittingRound}
      completionResult={completionResult}
      onSelectRound={openRound}
      onSubmitAnswer={handleSubmitAnswer}
      onRetryQuestion={handleRetryQuestion}
      onNextQuestion={() => {
        setError(null);
        setShowHint(false);
        setCurrentIdx((q) => Math.min(totalQuestions - 1, q + 1));
      }}
      onCompleteRound={() => void handleCompleteRound()}
      onRetryRound={() => activeRound && openRound(activeRound)}
      onNextRound={openRound}
      onNavigateHome={() => onBackToDashboard?.()}
      centerBody={
        curItem ? (
          <View style={styles.questionWrap}>
            <View style={styles.questionBox}>
              <Text style={styles.questionTxt}>{curItem.question}</Text>
            </View>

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
              <View style={styles.inputAreaWrap}>
                {qType === 'rearrange' && shuffledTokens.length > 0 ? (
                  <View style={styles.tokensSection}>
                    <Text style={styles.subLbl}>
                      {t('Tap word tiles in order:', 'சொற்களை வரிசையாகத் தட்டவும்:')}
                    </Text>
                    <View style={styles.tokensRow}>
                      {shuffledTokens.map((tok, tIdx) => {
                        const used = (pickedTilesByQ[safeIdx] ?? []).includes(tIdx);
                        return (
                          <Pressable
                            key={tIdx}
                            disabled={used || Boolean(curFeedback?.answered)}
                            onPress={() => handleSelectTile(tIdx, tok)}
                            style={[styles.wordTile, used && styles.wordTileUsed]}
                          >
                            <Text style={[styles.wordTileTxt, used && { color: '#94A3B8' }]}>
                              {tok}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>
                ) : null}

                <View style={styles.inputHeaderRow}>
                  <Text style={styles.subLbl}>
                    {qType === 'error_id'
                      ? t('Type the corrected sentence or phrase:', 'திருத்தப்பட்ட வாக்கியத்தை உள்ளிடவும்:')
                      : qType === 'rearrange'
                        ? t('Your arranged sentence:', 'உங்கள் வரிசைப்படுத்தப்பட்ட வாக்கியம்:')
                        : t('Type the missing answer:', 'விடுபட்ட விடையை உள்ளிடவும்:')}
                  </Text>
                  {!curFeedback?.answered && (textAnswers[safeIdx] || '').length > 0 ? (
                    <Pressable
                      onPress={() => {
                        setTextAnswers((p) => ({ ...p, [safeIdx]: '' }));
                        setPickedTilesByQ((p) => ({ ...p, [safeIdx]: [] }));
                      }}
                    >
                      <Text style={styles.clearLink}>{t('Clear', 'அழி')}</Text>
                    </Pressable>
                  ) : null}
                </View>

                <TextInput
                  style={styles.textInputBox}
                  editable={!curFeedback?.answered}
                  value={textAnswers[safeIdx] ?? ''}
                  onChangeText={(txt) => {
                    setError(null);
                    setTextAnswers((p) => ({ ...p, [safeIdx]: txt }));
                  }}
                  placeholder={t('Enter your grammar answer here...', 'உங்கள் விடையை இங்கே தட்டச்சு செய்க...')}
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
  questionWrap: {
    gap: 12,
  },
  questionBox: {
    backgroundColor: '#FFFDF5',
    borderRadius: radii.lg,
    padding: 16,
    borderWidth: 2,
    borderColor: '#FDE68A',
  },
  questionTxt: {
    fontSize: 18,
    fontWeight: '900',
    color: '#1E293B',
    textAlign: 'center',
    lineHeight: 25,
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
  inputAreaWrap: {
    gap: 8,
  },
  tokensSection: {
    gap: 6,
  },
  tokensRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  wordTile: {
    backgroundColor: '#ECFDF5',
    borderRadius: radii.md,
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderWidth: 1.5,
    borderColor: '#86EFAC',
  },
  wordTileUsed: {
    backgroundColor: '#F1F5F9',
    borderColor: '#E2E8F0',
  },
  wordTileTxt: {
    fontSize: 14,
    fontWeight: '800',
    color: '#14532D',
  },
  inputHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  subLbl: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#334155',
  },
  clearLink: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#B45309',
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
});
