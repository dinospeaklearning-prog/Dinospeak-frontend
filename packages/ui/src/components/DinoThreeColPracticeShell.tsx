import React, { useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useResponsive } from '../hooks/useResponsive';
import { useLanguage } from '../theme/LanguageContext';
import { EquippedAccessory, useStudentAuth } from '../theme/StudentAuthContext';
import { cardShadow, radii } from '../theme/tokens';
import { DinoButton } from './DinoButton';
import { StudentModuleRoundItem } from './DinoModuleRoundsRunner';
import { TalkingDinoAvatar } from './TalkingDinoAvatar';

export interface QuestionFeedbackDetail {
  answered: boolean;
  correct: boolean;
  submittedLabel: string;
  expectedLabel: string;
  explanationEn: string;
  explanationTa?: string;
  extraTip?: string;
  engineSource?: string;
}

export interface ModuleCompletionResult {
  round_number: number;
  passed: boolean;
  score_percent: number;
  xp_earned: number;
  coins_earned: number;
  feedback_message: string;
  item_feedback: {
    index: number;
    correct: boolean;
    submitted: string;
    expected: string;
    explanation: string;
  }[];
}

export interface DinoThreeColPracticeShellProps {
  moduleTitleEn: string;
  moduleTitleTa: string;
  moduleSubtitleEn: string;
  moduleSubtitleTa: string;
  moduleEmoji: string;
  progressLabelEn: string;
  progressLabelTa: string;
  nextButtonLabelEn?: string;
  nextButtonLabelTa?: string;
  counterPrefix?: string;
  studentFirstName: string;
  equippedAccessories?: EquippedAccessory[];
  rounds: StudentModuleRoundItem[];
  loading: boolean;
  error: string | null;
  activeRound: StudentModuleRoundItem | null;
  currentIdx: number;
  totalQuestions: number;
  answeredCount: number;
  instructionText: string;
  hintText: string;
  showHint: boolean;
  onToggleHint: () => void;
  canSubmit?: boolean;
  currentFeedback?: QuestionFeedbackDetail;
  submittingRound: boolean;
  completionResult: ModuleCompletionResult | null;
  onSelectRound: (round: StudentModuleRoundItem) => void;
  onSubmitAnswer: () => void;
  onRetryQuestion: () => void;
  onNextQuestion: () => void;
  onCompleteRound: () => void;
  onRetryRound: () => void;
  onNextRound: (nextRound: StudentModuleRoundItem) => void;
  onBackToRounds?: () => void;
  onNavigateHome: () => void;
  centerBody: React.ReactNode;
}

function cleanRoundLabel(title: string): string {
  return title.replace(/^(Round\s+\d+):/i, '$1 :').trim();
}

export function DinoThreeColPracticeShell({
  moduleTitleEn,
  moduleTitleTa,
  moduleSubtitleEn,
  moduleSubtitleTa,
  moduleEmoji,
  progressLabelEn,
  progressLabelTa,
  nextButtonLabelEn = 'Next Question',
  nextButtonLabelTa = 'அடுத்த கேள்வி',
  counterPrefix = 'Q',
  studentFirstName,
  equippedAccessories = [],
  rounds,
  loading,
  error,
  activeRound,
  currentIdx,
  totalQuestions,
  answeredCount,
  instructionText,
  hintText,
  showHint,
  onToggleHint,
  canSubmit = true,
  currentFeedback,
  submittingRound,
  completionResult,
  onSelectRound,
  onSubmitAnswer,
  onRetryQuestion,
  onNextQuestion,
  onCompleteRound,
  onRetryRound,
  onNextRound,
  onBackToRounds,
  onNavigateHome,
  centerBody,
}: DinoThreeColPracticeShellProps) {
  const { width } = useResponsive();
  const { t } = useLanguage();
  const { student } = useStudentAuth();
  const [allRoundsOpen, setAllRoundsOpen] = useState(false);
  const [mobileStep, setMobileStep] = useState<'rounds' | 'activity'>('rounds');

  const isDesktop = width >= 960;
  const completedRoundsCount = rounds.filter((r) => r.status === 'completed').length;
  const moduleProgressPct = rounds.length
    ? Math.round((completedRoundsCount / rounds.length) * 100)
    : 0;

  const visibleRounds = React.useMemo(() => {
    if (!rounds.length) return [];
    const cur = activeRound?.round_number ?? 1;
    const start = Math.max(0, Math.min(rounds.length - 7, cur - 3));
    return rounds.slice(start, start + 7);
  }, [rounds, activeRound]);

  if (loading && rounds.length === 0) {
    return (
      <View style={styles.loadingCard}>
        <ActivityIndicator size="large" color="#16A34A" />
        <Text style={styles.loadingTxt}>
          {t(`Loading ${moduleTitleEn}...`, `${moduleTitleTa} ஏற்றப்படுகிறது...`)}
        </Text>
      </View>
    );
  }

  // ROUND COMPLETION SCREEN
  if (completionResult && activeRound) {
    const correctCnt = completionResult.item_feedback.filter((f) => f.correct).length;
    const totalCnt = Math.max(1, completionResult.item_feedback.length);
    const wrongCnt = Math.max(0, totalCnt - correctCnt);
    const nextRoundObj = rounds.find(
      (r) => r.round_number === activeRound.round_number + 1
    );

    return (
      <View style={styles.pageWrap}>
        <View style={styles.breadcrumbRow}>
          <Pressable
            accessibilityRole="button"
            onPress={onNavigateHome}
            style={styles.breadcrumbPill}
          >
            <Text style={styles.breadcrumbTxt}>
              🏠 {t('Dashboard', 'டாஷ்போர்டு')} › {t(moduleTitleEn, moduleTitleTa)} ›{' '}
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
                  {completionResult.passed
                    ? t('Round Completed!', 'சுற்று முடிந்தது!')
                    : t('Keep Practicing!', 'மீண்டும் முயற்சிக்கவும்!')}
                </Text>
              </View>

              <Text style={styles.greatJobTitle}>
                {completionResult.passed
                  ? t(`Great Job, ${studentFirstName}!`, `நன்று, ${studentFirstName}!`)
                  : t(`Nice Effort, ${studentFirstName}!`, `நல்ல முயற்சி, ${studentFirstName}!`)}
              </Text>
              <Text style={styles.greatJobSub}>
                {completionResult.passed
                  ? t(
                      `You completed ${moduleTitleEn} Round ${completionResult.round_number}!`,
                      `${moduleTitleTa} சுற்று ${completionResult.round_number}-ஐ முடித்துவிட்டீர்கள்!`
                    )
                  : completionResult.feedback_message}
              </Text>

              <View style={styles.statsSummaryBox}>
                <View style={styles.statsColItem}>
                  <Text style={styles.statEmojiCircle}>✅</Text>
                  <Text style={styles.statSmallLbl}>
                    {t('Correct Answers', 'சரியான விடைகள்')}
                  </Text>
                  <Text style={[styles.statValLarge, { color: '#15803D' }]}>
                    {correctCnt} / {totalCnt}
                  </Text>
                </View>

                <View style={styles.statsDivider} />

                <View style={styles.statsColItem}>
                  <Text style={styles.statEmojiCircle}>❌</Text>
                  <Text style={styles.statSmallLbl}>
                    {t('Wrong Answers', 'தவறான விடைகள்')}
                  </Text>
                  <Text style={[styles.statValLarge, { color: '#DC2626' }]}>
                    {wrongCnt} / {totalCnt}
                  </Text>
                </View>

                <View style={styles.statsDivider} />

                <View style={styles.statsColItem}>
                  <Text style={styles.statEmojiCircle}>🎯</Text>
                  <Text style={styles.statSmallLbl}>{t('Score', 'மதிப்பெண்')}</Text>
                  <Text style={[styles.statValLarge, { color: '#15803D' }]}>
                    {completionResult.score_percent}%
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
                    <Text style={styles.rewardCoinNum}>+{completionResult.coins_earned}</Text>
                    <Text style={styles.rewardLbl}>{t('Dino Coins', 'நாணயங்கள்')}</Text>
                  </View>

                  <View style={styles.rewardMiniCard}>
                    <Text style={styles.rewardIcon}>⭐</Text>
                    <Text style={styles.rewardXpNum}>+{completionResult.xp_earned}</Text>
                    <Text style={styles.rewardLbl}>XP</Text>
                  </View>

                  <View style={styles.levelBox}>
                    <View style={styles.levelTop}>
                      <View style={styles.levelTag}>
                        <Text style={styles.levelTagTxt}>
                          {t(progressLabelEn, progressLabelTa)}
                        </Text>
                      </View>
                      <Text style={styles.levelPct}>
                        {completedRoundsCount}/{rounds.length} ({moduleProgressPct}%)
                      </Text>
                    </View>
                    <View style={styles.levelTrack}>
                      <View style={[styles.levelFill, { width: `${moduleProgressPct}%` }]} />
                    </View>
                    <Text style={styles.levelNote}>
                      {completionResult.passed
                        ? t('Progress saved cleanly in PostgreSQL', 'முன்னேற்றம் சேமிக்கப்பட்டது')
                        : t('Score 60%+ to unlock the next round', 'அடுத்த சுற்றைத் திறக்க 60%+ பெறவும்')}
                    </Text>
                  </View>
                </View>
              </View>

              <View style={styles.completedBtnRow}>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    if (!isDesktop && onBackToRounds) {
                      onBackToRounds();
                      setMobileStep('rounds');
                    } else if (!isDesktop) {
                      setMobileStep('rounds');
                      setAllRoundsOpen(true);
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
                    onRetryRound();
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
                      onNextRound(nextRoundObj);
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

  const safeIdx = Math.min(currentIdx, Math.max(1, totalQuestions) - 1);
  // Accurate progress bar based on actual validated/submitted answers (0/5 => 0% empty bar!)
  const roundProgressPct = Math.round((answeredCount / Math.max(1, totalQuestions)) * 100);
  const isAnswered = Boolean(currentFeedback?.answered);
  const isLast = safeIdx >= totalQuestions - 1;

  function renderFeedbackDetailsCard() {
    if (!currentFeedback?.answered) return null;
    return (
      <View style={styles.inlineFeedbackCard}>
        <View
          style={[
            styles.feedbackTopBanner,
            currentFeedback.correct ? styles.feedbackBannerOk : styles.feedbackBannerWrong,
          ]}
        >
          <Text style={styles.feedbackTopBannerTxt}>
            {currentFeedback.correct
              ? `✅ ${t('Correct Answer!', 'சரியான விடை!')} 🎉`
              : `❌ ${t('Let’s Review!', 'மீண்டும் பார்ப்போம்!')}`}
          </Text>
        </View>

        <View style={styles.feedbackBox}>
          <Text style={styles.expHeading}>💡 {t('Explanation:', 'விளக்கம்:')}</Text>
          <Text style={styles.expBody}>{currentFeedback.explanationEn}</Text>
          {!currentFeedback.correct && currentFeedback.expectedLabel ? (
            <Text style={styles.expectedAnsTxt}>
              ✓ {t('Correct Answer:', 'சரியான விடை:')} {currentFeedback.expectedLabel}
            </Text>
          ) : null}
        </View>

        {currentFeedback.explanationTa ? (
          <View style={styles.tamilExpBox}>
            <Text style={styles.tamilExpHeading}>💬 தமிழ் விளக்கம்:</Text>
            <Text style={styles.tamilExpBody}>{currentFeedback.explanationTa}</Text>
          </View>
        ) : null}

        {currentFeedback.extraTip ? (
          <View style={styles.extraTipBox}>
            <Text style={styles.extraTipTxt}>✨ {currentFeedback.extraTip}</Text>
          </View>
        ) : null}
      </View>
    );
  }

  function renderAllRoundsModal() {
    return (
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
                {moduleEmoji} {t(`All ${moduleTitleEn} Rounds`, `அனைத்து ${moduleTitleTa} சுற்றுகள்`)} ({rounds.length}{' '}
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
                      setAllRoundsOpen(false);
                      if (found) {
                        onSelectRound(found);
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
    );
  }

  // DEDICATED COMPACT MOBILE / TABLET 3-SCREEN FLOW (Round Selection -> Active Activity -> Completion)
  if (!isDesktop) {
    return (
      <View style={styles.mobilePageWrap}>
        {/* Single Compact Module Header Row matching Reference Images 4 & 5 */}
        {mobileStep === 'rounds' ? (
          <View style={styles.mobileTitleBannerRow}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text numberOfLines={1} style={styles.mobileModuleTitle}>
                {moduleEmoji} {t(moduleTitleEn, moduleTitleTa)}
              </Text>
              <Text numberOfLines={1} style={styles.mobileModuleSub}>
                ✅ {completedRoundsCount}/{rounds.length} {t('Rounds', 'சுற்றுகள்')} • {t('Account:', 'மொத்தம்:')} {(student?.totalXp ?? 0).toLocaleString()} XP • 🪙 {student?.coinsBalance ?? 0}
              </Text>
            </View>
            <View style={styles.mobileCornerDino}>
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
              onPress={() => setMobileStep('rounds')}
              style={({ pressed }) => [styles.mobileHeaderBackRow, pressed && styles.pressedBtn]}
            >
              <Text style={styles.mobileHeaderBackArrow}>←</Text>
              <Text numberOfLines={1} style={styles.mobileHeaderTitle}>
                {t(moduleTitleEn, moduleTitleTa)}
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
          /* MOBILE SCREEN 1: ROUND SELECTION ONLY */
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
              {visibleRounds.map((r) => {
                const isActive = activeRound?.round_number === r.round_number;
                const isDone = r.status === 'completed';
                const isLocked = r.status === 'locked';
                return (
                  <Pressable
                    key={r.id}
                    accessibilityRole="button"
                    onPress={() => {
                      onSelectRound(r);
                      if (r.status !== 'locked') {
                        setMobileStep('activity');
                      }
                    }}
                    style={({ pressed }) => [
                      styles.roundPillRow,
                      isDone && !isActive && styles.roundPillDone,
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
        ) : (
          /* MOBILE SCREEN 2: ACTIVE LEARNING ACTIVITY ONLY (Reference-Matched Compact Layout) */
          <View style={styles.mobileActivityCard}>
            {activeRound ? (
              <>
                <View style={styles.refRoundHeaderCol}>
                  <View style={styles.refRoundMetaRow}>
                    <Text numberOfLines={1} style={styles.refRoundTitleDark}>
                      {cleanRoundLabel(activeRound.title)}
                    </Text>
                    <Text style={styles.refQCounterDark}>
                      {counterPrefix} {safeIdx + 1}/{totalQuestions}
                    </Text>
                  </View>
                  <View style={styles.refProgRow}>
                    <View style={[styles.progressTrack, { flex: 1 }]}>
                      <View style={[styles.progressFill, { width: `${roundProgressPct}%` }]} />
                    </View>
                    <Text style={styles.refProgPctTxt}>
                      {answeredCount}/{totalQuestions} ({roundProgressPct}%)
                    </Text>
                  </View>
                </View>

                {instructionText ? (
                  <Text style={styles.mobileInstructionTxt}>📝 {instructionText}</Text>
                ) : null}

                {centerBody}

                {/* Full-Width Deterministic Hint Accordion (No AI Hint) */}
                {hintText ? (
                  <View style={{ gap: 6 }}>
                    <Pressable
                      accessibilityRole="button"
                      onPress={onToggleHint}
                      style={({ pressed }) => [styles.refHintAccordion, pressed && styles.pressedBtn]}
                    >
                      <Text style={styles.refHintAccordionTxt}>💡 {t('Hint', 'உதவி')}</Text>
                      <Text style={styles.refAccordionChevron}>{showHint ? '▴' : '▾'}</Text>
                    </Pressable>
                    {showHint ? (
                      <View style={styles.hintInlineBox}>
                        <Text style={styles.hintInlineTxt}>💡 {hintText}</Text>
                      </View>
                    ) : null}
                  </View>
                ) : null}

                {renderFeedbackDetailsCard()}

                {/* Reference-Matched Bottom Action Row: Retry | Submit Answer / Next / Finish */}
                <View style={styles.mobileActionRow}>
                  <Pressable
                    accessibilityRole="button"
                    onPress={onRetryQuestion}
                    style={({ pressed }) => [styles.refBottomRetryBtn, pressed && styles.pressedBtn]}
                  >
                    <Text style={styles.refBottomRetryTxt}>↻ {t('Retry', 'மீண்டும்')}</Text>
                  </Pressable>

                  {!isAnswered ? (
                    <Pressable
                      accessibilityRole="button"
                      disabled={!canSubmit}
                      onPress={onSubmitAnswer}
                      style={({ pressed }) => [
                        styles.refBottomSubmitBtn,
                        !canSubmit && styles.bottomPrimaryDisabled,
                        pressed && canSubmit && styles.pressedBtn,
                      ]}
                    >
                      <Text style={styles.refBottomSubmitTxt}>
                        ✓ {t('Submit Answer', 'சமர்ப்பி')}
                      </Text>
                    </Pressable>
                  ) : !isLast ? (
                    <Pressable
                      accessibilityRole="button"
                      onPress={onNextQuestion}
                      style={({ pressed }) => [styles.refBottomSubmitBtn, pressed && styles.pressedBtn]}
                    >
                      <Text style={styles.refBottomSubmitTxt}>
                        {t(nextButtonLabelEn, nextButtonLabelTa)} →
                      </Text>
                    </Pressable>
                  ) : (
                    <Pressable
                      accessibilityRole="button"
                      disabled={submittingRound}
                      onPress={onCompleteRound}
                      style={({ pressed }) => [styles.refBottomSubmitBtn, pressed && styles.pressedBtn]}
                    >
                      <Text style={styles.refBottomSubmitTxt}>
                        {submittingRound ? t('Saving...', 'சேமிக்கிறது...') : t('🏆 Finish', '🏆 முடி')}
                      </Text>
                    </Pressable>
                  )}
                </View>
              </>
            ) : null}
          </View>
        )}

        {renderAllRoundsModal()}
      </View>
    );
  }

  return (
    <View style={styles.pageWrap}>
      {/* Breadcrumb Pill */}
      <View style={styles.breadcrumbRow}>
        <Pressable
          accessibilityRole="button"
          onPress={onNavigateHome}
          style={({ pressed }) => [styles.breadcrumbPill, pressed && styles.pressedBtn]}
        >
          <Text style={styles.breadcrumbTxt}>
            🏠 {t('Dashboard', 'டாஷ்போர்டு')} › {t(moduleTitleEn, moduleTitleTa)}
          </Text>
        </Pressable>
      </View>

      {/* Top Hero Stage: Static Mascot + Module Title + 4 Real DB Stats */}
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
              {moduleEmoji} {t(moduleTitleEn, moduleTitleTa)}
            </Text>
            <Text style={styles.heroSub}>{t(moduleSubtitleEn, moduleSubtitleTa)}</Text>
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
                <Text style={styles.topStatVal}>{moduleProgressPct}%</Text>
                <Text style={styles.topStatLbl}>{t(progressLabelEn, progressLabelTa)}</Text>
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

      {/* Main 3-Column Learning Workspace matching Reference Images */}
      <View style={[styles.workspaceGrid, !isDesktop && styles.workspaceStack]}>
        {/* LEFT COLUMN: SELECT A ROUND + STATIC MASCOT */}
        <View style={[styles.leftColumn, !isDesktop && styles.fullWidthCol]}>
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
              {visibleRounds.map((r) => {
                const isActive = activeRound?.round_number === r.round_number;
                const isDone = r.status === 'completed';
                const isLocked = r.status === 'locked';
                return (
                  <Pressable
                    key={r.id}
                    accessibilityRole="button"
                    onPress={() => onSelectRound(r)}
                    style={({ pressed }) => [
                      styles.roundPillRow,
                      isDone && !isActive && styles.roundPillDone,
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
                      {isDone ? '✅' : isLocked ? '🔒' : ''}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {isDesktop ? (
            <View style={styles.mascotCornerBox}>
              <TalkingDinoAvatar
                size="sm"
                accessories={equippedAccessories}
                showControls={false}
                showSpeechBubble={false}
              />
            </View>
          ) : null}
        </View>

        {/* CENTER COLUMN: MODULE QUESTION STAGE + HINT */}
        <View style={styles.centerCard}>
          {activeRound ? (
            <>
              <View style={styles.centerHeaderRow}>
                <View style={styles.emeraldRoundPill}>
                  <Text style={styles.emeraldRoundPillTxt}>
                    {cleanRoundLabel(activeRound.title)}
                  </Text>
                </View>
                <Text style={styles.qCounterTxt}>
                  {counterPrefix} {safeIdx + 1} / {totalQuestions}
                </Text>
              </View>

              {instructionText ? (
                <View style={styles.instructionBanner}>
                  <Text style={styles.instructionBannerTxt}>📝 {instructionText}</Text>
                </View>
              ) : null}

              {centerBody}

              {/* Normal Deterministic Hint Bar Only (Zero AI Hint quota waste) */}
              <View style={styles.hintRowBar}>
                <Pressable
                  accessibilityRole="button"
                  onPress={onToggleHint}
                  style={({ pressed }) => [styles.hintChipBtn, pressed && styles.pressedBtn]}
                >
                  <Text style={styles.hintChipTxt}>
                    💡 {showHint ? t('Hide Hint', 'உதவி மறை') : t('Hint', 'உதவி')}
                  </Text>
                </Pressable>

                {showHint ? (
                  <View style={styles.hintInlineBox}>
                    <Text style={styles.hintInlineTxt}>{hintText}</Text>
                  </View>
                ) : null}
              </View>
            </>
          ) : null}
        </View>

        {/* RIGHT COLUMN: GROUNDED FEEDBACK + ROUND PROGRESS + REWARDS */}
        <View style={[styles.rightFeedbackCard, !isDesktop && styles.fullWidthCol]}>
          {currentFeedback?.answered ? (
            <>
              <View
                style={[
                  styles.feedbackTopBanner,
                  currentFeedback.correct ? styles.feedbackBannerOk : styles.feedbackBannerWrong,
                ]}
              >
                <Text style={styles.feedbackTopBannerTxt}>
                  {currentFeedback.correct
                    ? `✅ ${t('Correct Answer!', 'சரியான விடை!')} 🎉`
                    : `❌ ${t('Let’s Review!', 'மீண்டும் பார்ப்போம்!')}`}
                </Text>
              </View>

              <View style={styles.feedbackBox}>
                <Text style={styles.expHeading}>💡 {t('Explanation:', 'விளக்கம்:')}</Text>
                <Text style={styles.expBody}>{currentFeedback.explanationEn}</Text>
                {!currentFeedback.correct && currentFeedback.expectedLabel ? (
                  <Text style={styles.expectedAnsTxt}>
                    ✓ {t('Correct Answer:', 'சரியான விடை:')} {currentFeedback.expectedLabel}
                  </Text>
                ) : null}
              </View>

              {currentFeedback.explanationTa ? (
                <View style={styles.tamilExpBox}>
                  <Text style={styles.tamilExpHeading}>💬 தமிழ் விளக்கம்:</Text>
                  <Text style={styles.tamilExpBody}>{currentFeedback.explanationTa}</Text>
                </View>
              ) : null}

              {currentFeedback.extraTip ? (
                <View style={styles.extraTipBox}>
                  <Text style={styles.extraTipTxt}>✨ {currentFeedback.extraTip}</Text>
                </View>
              ) : null}
            </>
          ) : (
            <View style={styles.readyPanelBox}>
              <Text style={styles.readyPanelTitle}>🌿 {t('AI Feedback', 'AI கருத்து')}</Text>
              <Text style={styles.readyPanelSub}>
                {t(
                  'Select or enter your answer and click Submit Answer to see instant explanations in English and Tamil.',
                  'உங்கள் விடையைத் தேர்ந்தெடுத்து சமர்ப்பித்த பின்பே இங்கே விளக்கமும் கருத்தும் காட்டப்படும்.'
                )}
              </Text>
            </View>
          )}

          {/* Round Progress + Round Rewards */}
          <View style={styles.rightProgressBox}>
            <View style={styles.rightProgHead}>
              <Text style={styles.rightProgLbl}>📊 {t('Round Progress', 'சுற்று முன்னேற்றம்')}</Text>
              <Text style={styles.rightProgFrac}>
                {answeredCount} / {totalQuestions}
              </Text>
            </View>
            <View style={styles.progressTrack}>
              <View style={[styles.progressFill, { width: `${roundProgressPct}%` }]} />
            </View>
          </View>

          {activeRound ? (
            <View style={styles.rightRewardsList}>
              <View style={styles.rightRewardRow}>
                <Text style={styles.rightRewardLbl}>⭐ {t('XP Reward', 'XP வெகுமதி')}</Text>
                <View style={styles.rightRewardGoldPill}>
                  <Text style={styles.rightRewardGoldTxt}>+{activeRound.xp_reward} XP</Text>
                </View>
              </View>
              <View style={styles.rightRewardRow}>
                <Text style={styles.rightRewardLbl}>🪙 {t('Dino Coins', 'டைனோ நாணயங்கள்')}</Text>
                <View style={styles.rightRewardGoldPill}>
                  <Text style={styles.rightRewardGoldTxt}>+{activeRound.coins_reward} Coins</Text>
                </View>
              </View>
            </View>
          ) : null}
        </View>
      </View>

      {/* Bottom Action Bar: Back to Rounds | Retry | Submit / Next / Complete */}
      <View style={styles.bottomActionBar}>
        <Pressable
          accessibilityRole="button"
          onPress={() => setAllRoundsOpen(true)}
          style={({ pressed }) => [styles.bottomSoftBtn, pressed && styles.pressedBtn]}
        >
          <Text style={styles.bottomSoftTxt}>← {t('Back to Rounds', 'சுற்றுகள்')}</Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          onPress={onRetryQuestion}
          style={({ pressed }) => [styles.bottomRetryBtn, pressed && styles.pressedBtn]}
        >
          <Text style={styles.bottomRetryTxt}>↻ {t('Retry', 'மீண்டும்')}</Text>
        </Pressable>

        {!isAnswered ? (
          <Pressable
            accessibilityRole="button"
            disabled={!canSubmit}
            onPress={onSubmitAnswer}
            style={({ pressed }) => [
              styles.bottomPrimaryGreenBtn,
              !canSubmit && styles.bottomPrimaryDisabled,
              pressed && canSubmit && styles.pressedBtn,
            ]}
          >
            <Text style={styles.bottomPrimaryGreenTxt}>
              ✓ {t('Submit Answer', 'சமர்ப்பி')}
            </Text>
          </Pressable>
        ) : !isLast ? (
          <Pressable
            accessibilityRole="button"
            onPress={onNextQuestion}
            style={({ pressed }) => [styles.bottomPrimaryGreenBtn, pressed && styles.pressedBtn]}
          >
            <Text style={styles.bottomPrimaryGreenTxt}>
              {t(nextButtonLabelEn, nextButtonLabelTa)} →
            </Text>
          </Pressable>
        ) : (
          <Pressable
            accessibilityRole="button"
            disabled={submittingRound}
            onPress={onCompleteRound}
            style={({ pressed }) => [styles.bottomPrimaryGreenBtn, pressed && styles.pressedBtn]}
          >
            <Text style={styles.bottomPrimaryGreenTxt}>
              {submittingRound ? t('Saving...', 'சேமிக்கிறது...') : t('🏆 Complete Round', '🏆 சுற்றை முடி')}
            </Text>
          </Pressable>
        )}
      </View>

      {/* Modal Picker: All 100 Rounds */}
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
                {moduleEmoji} {t(`All ${moduleTitleEn} Rounds`, `அனைத்து ${moduleTitleTa} சுற்றுகள்`)} ({rounds.length}{' '}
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
                      setAllRoundsOpen(false);
                      if (found) onSelectRound(found);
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
  mobileCornerDino: {
    flexShrink: 0,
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
  mobileInstructionTxt: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#166534',
    backgroundColor: '#F0FDF4',
    borderRadius: radii.md,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: '#BBF7D0',
  },
  inlineFeedbackCard: {
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: '#DCFCE7',
    paddingTop: 10,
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
  roundPillDone: {
    backgroundColor: '#F0FDF4',
    borderColor: '#BBF7D0',
  },
  roundPillActive: {
    backgroundColor: '#FEF9C3',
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
    gap: 12,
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
  instructionBanner: {
    backgroundColor: '#F0FDF4',
    borderRadius: radii.md,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: '#BBF7D0',
  },
  instructionBannerTxt: {
    fontSize: 13,
    fontWeight: '700',
    color: '#166534',
  },
  hintRowBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: '#DCFCE7',
    paddingTop: 10,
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
    fontSize: 13,
    fontWeight: '900',
    color: '#92400E',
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
  hintInlineBox: {
    flex: 1,
    minWidth: 200,
    backgroundColor: '#FFFBEB',
    borderRadius: radii.md,
    paddingVertical: 7,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  hintInlineTxt: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#78350F',
  },
  rightFeedbackCard: {
    width: 274,
    backgroundColor: 'rgba(255, 255, 255, 0.97)',
    borderRadius: radii.xl,
    padding: 14,
    borderWidth: 2,
    borderColor: '#DCFCE7',
    gap: 10,
    ...cardShadow,
  },
  feedbackTopBanner: {
    borderRadius: radii.pill,
    paddingVertical: 8,
    paddingHorizontal: 14,
    alignItems: 'center',
  },
  feedbackBannerOk: {
    backgroundColor: '#16A34A',
  },
  feedbackBannerWrong: {
    backgroundColor: '#DC2626',
  },
  feedbackTopBannerTxt: {
    color: '#FFFFFF',
    fontWeight: '900',
    fontSize: 14.5,
  },
  feedbackBox: {
    backgroundColor: '#FFFDF5',
    borderRadius: radii.md,
    padding: 10,
    borderWidth: 1,
    borderColor: '#FDE68A',
    gap: 4,
  },
  expHeading: {
    fontSize: 13,
    fontWeight: '900',
    color: '#B45309',
  },
  expBody: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#1E293B',
    lineHeight: 17,
  },
  expectedAnsTxt: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#15803D',
    marginTop: 2,
  },
  tamilExpBox: {
    backgroundColor: '#F0FDF4',
    borderRadius: radii.md,
    padding: 10,
    borderWidth: 1,
    borderColor: '#BBF7D0',
    gap: 3,
  },
  tamilExpHeading: {
    fontSize: 12.5,
    fontWeight: '900',
    color: '#15803D',
  },
  tamilExpBody: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#14532D',
    lineHeight: 17,
  },
  extraTipBox: {
    backgroundColor: '#FFFBEB',
    borderRadius: radii.md,
    padding: 9,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  extraTipTxt: {
    fontSize: 12,
    fontWeight: '700',
    color: '#78350F',
    lineHeight: 17,
  },
  aiCoachActionBtn: {
    backgroundColor: '#ECFDF5',
    borderRadius: radii.pill,
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderWidth: 1.5,
    borderColor: '#16A34A',
    alignItems: 'center',
  },
  aiCoachActionTxt: {
    fontSize: 12.5,
    fontWeight: '900',
    color: '#15803D',
  },
  engineSrcTxt: {
    fontSize: 11,
    fontWeight: '800',
    color: '#475569',
    textAlign: 'center',
  },
  readyPanelBox: {
    backgroundColor: '#FFFBEB',
    borderRadius: radii.md,
    padding: 12,
    borderWidth: 1.5,
    borderColor: '#FDE68A',
    gap: 6,
  },
  readyPanelTitle: {
    fontSize: 15,
    fontWeight: '900',
    color: '#14532D',
  },
  readyPanelSub: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#475569',
    lineHeight: 18,
  },
  rightProgressBox: {
    gap: 6,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: '#DCFCE7',
  },
  rightProgHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  rightProgLbl: {
    fontSize: 13,
    fontWeight: '900',
    color: '#14532D',
  },
  rightProgFrac: {
    fontSize: 13,
    fontWeight: '900',
    color: '#16A34A',
  },
  progressTrack: {
    height: 11,
    borderRadius: 6,
    backgroundColor: '#DCFCE7',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#16A34A',
    borderRadius: 6,
  },
  rightRewardsList: {
    gap: 7,
  },
  rightRewardRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  rightRewardLbl: {
    fontSize: 13,
    fontWeight: '800',
    color: '#1E293B',
  },
  rightRewardGoldPill: {
    backgroundColor: '#FEF3C7',
    borderRadius: radii.pill,
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: '#FCD34D',
  },
  rightRewardGoldTxt: {
    fontSize: 12.5,
    fontWeight: '900',
    color: '#B45309',
  },
  bottomActionBar: {
    backgroundColor: 'rgba(255, 255, 255, 0.96)',
    borderRadius: radii.xl,
    paddingVertical: 12,
    paddingHorizontal: 14,
    marginBottom: 14,
    borderWidth: 2,
    borderColor: '#DCFCE7',
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    ...cardShadow,
  },
  bottomSoftBtn: {
    backgroundColor: '#F1F5F9',
    borderRadius: radii.pill,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
  },
  bottomSoftTxt: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#1E293B',
  },
  bottomRetryBtn: {
    backgroundColor: '#FFFBEB',
    borderRadius: radii.pill,
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderWidth: 1.5,
    borderColor: '#F59E0B',
  },
  bottomRetryTxt: {
    fontSize: 13.5,
    fontWeight: '900',
    color: '#B45309',
  },
  bottomPrimaryGreenBtn: {
    backgroundColor: '#16A34A',
    borderRadius: radii.pill,
    paddingVertical: 10,
    paddingHorizontal: 22,
  },
  bottomPrimaryDisabled: {
    backgroundColor: '#86EFAC',
    opacity: 0.72,
  },
  bottomPrimaryGreenTxt: {
    fontSize: 14,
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
