import React, { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useResponsive } from '../hooks/useResponsive';
import { useLanguage } from '../theme/LanguageContext';
import { EquippedAccessory } from '../theme/StudentAuthContext';
import { cardShadow } from '../theme/tokens';
import { useAdvertisementEngine } from './ads/DinoAdvertisementContext';
import { TalkingDinoAvatar } from './TalkingDinoAvatar';

export interface DinoRoundCompletionCardProps {
  moduleTitleEn: string;
  moduleTitleTa: string;
  moduleProgressLabelEn?: string;
  moduleProgressLabelTa?: string;
  roundNumber: number;
  roundTopicTitle: string;
  studentFirstName: string;
  equippedAccessories?: EquippedAccessory[];
  passed: boolean;
  correctCount: number;
  incorrectCount: number;
  totalCount: number;
  scorePercent: number;
  xpEarned: number;
  coinsEarned: number;
  feedbackMessage: string;
  completedRoundsCount: number;
  totalPublishedRounds: number;
  nextRound?: {
    round_number: number;
    title: string;
    status: string;
  } | null;
  nextRoundUnlockedNumber?: number | null;
  onBackToDashboard?: () => void;
  onBackToRounds: () => void;
  onRetryRound: () => void;
  onNextRound?: () => void;
}

function cleanTopicName(title: string): string {
  return title.replace(/^Round\s+\d+\s*[:—-]\s*/i, '').trim() || title;
}

export function DinoRoundCompletionCard({
  moduleTitleEn,
  moduleTitleTa,
  moduleProgressLabelEn,
  moduleProgressLabelTa,
  roundNumber,
  roundTopicTitle,
  studentFirstName,
  equippedAccessories = [],
  passed,
  correctCount,
  incorrectCount,
  totalCount,
  scorePercent,
  xpEarned,
  coinsEarned,
  feedbackMessage,
  completedRoundsCount,
  totalPublishedRounds,
  nextRound,
  nextRoundUnlockedNumber,
  onBackToDashboard,
  onBackToRounds,
  onRetryRound,
  onNextRound,
}: DinoRoundCompletionCardProps) {
  const { width } = useResponsive();
  const { t } = useLanguage();
  const adEngine = useAdvertisementEngine();
  const isDesktop = width >= 960;
  const isMobile = width < 640;

  useEffect(() => {
    if (!adEngine) return;
    const timer = setTimeout(() => {
      adEngine.notifyEligibleTransition('activity_complete');
    }, 350);
    return () => clearTimeout(timer);
    // Notify once when a round completion summary appears
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const safePublished = Math.max(1, totalPublishedRounds);
  const safeCompleted = Math.min(safePublished, Math.max(0, completedRoundsCount));
  const modulePct = Math.round((safeCompleted / safePublished) * 100);

  const canGoNext = Boolean(
    nextRound &&
      onNextRound &&
      (nextRound.status !== 'locked' || nextRoundUnlockedNumber === nextRound.round_number)
  );
  const nextCleanTopic = nextRound ? cleanTopicName(nextRound.title) : '';

  const progLabelEn = moduleProgressLabelEn || `${moduleTitleEn} Progress`;
  const progLabelTa = moduleProgressLabelTa || `${moduleTitleTa} முன்னேற்றம்`;

  return (
    <View style={styles.wrap}>
      {onBackToDashboard ? (
        <Pressable
          accessibilityRole="button"
          onPress={onBackToDashboard}
          style={({ pressed }) => [styles.breadcrumbPill, pressed && styles.pressed]}
        >
          <Text numberOfLines={1} style={styles.breadcrumbTxt}>
            🏠 {t('Dashboard', 'டாஷ்போர்டு')} › {t(moduleTitleEn, moduleTitleTa)} ›{' '}
            {t(`Round ${roundNumber}`, `சுற்று ${roundNumber}`)}
          </Text>
        </Pressable>
      ) : null}

      <View style={[styles.card, isMobile && styles.cardMobile]}>
        <View style={[styles.heroRow, !isDesktop && styles.heroCol]}>
          <View style={styles.mascotCol}>
            <TalkingDinoAvatar
              size={isDesktop ? 'lg' : 'md'}
              accessories={equippedAccessories}
              showControls={false}
              showSpeechBubble={false}
            />
          </View>

          <View style={styles.rightCol}>
            <View style={[styles.statusRibbon, !passed && styles.statusRibbonPractice]}>
              <Text style={[styles.statusRibbonTxt, !passed && styles.statusRibbonPracticeTxt]}>
                {passed
                  ? `🏆 ${t('Round Completed!', 'சுற்று முடிந்தது!')}`
                  : `💪 ${t('Keep Practicing!', 'மீண்டும் முயற்சிக்கவும்!')}`}
              </Text>
            </View>

            <View style={styles.titleBlock}>
              <Text style={[styles.greatTitle, isMobile && styles.greatTitleMobile]}>
                {passed
                  ? t(`Great Job, ${studentFirstName}!`, `நன்று, ${studentFirstName}!`)
                  : t(`Nice Effort, ${studentFirstName}!`, `நல்ல முயற்சி, ${studentFirstName}!`)}
              </Text>
              <Text style={styles.subLine}>
                {t(`Round ${roundNumber}: ${roundTopicTitle}`, `சுற்று ${roundNumber}: ${roundTopicTitle}`)}
              </Text>
              {feedbackMessage ? (
                <Text style={styles.feedbackLine}>{feedbackMessage}</Text>
              ) : null}
            </View>

            {/* Actual Correct, Incorrect, and Score */}
            <View style={styles.metricsBox}>
              <View style={styles.metricCell}>
                <Text style={styles.metricLabel}>✅ {t('Correct', 'சரி')}</Text>
                <Text style={[styles.metricValue, { color: '#15803D' }]}>
                  {correctCount} / {Math.max(1, totalCount)}
                </Text>
              </View>
              <View style={styles.metricDiv} />
              <View style={styles.metricCell}>
                <Text style={styles.metricLabel}>❌ {t('Incorrect', 'தவறு')}</Text>
                <Text style={[styles.metricValue, { color: '#DC2626' }]}>
                  {incorrectCount} / {Math.max(1, totalCount)}
                </Text>
              </View>
              <View style={styles.metricDiv} />
              <View style={styles.metricCell}>
                <Text style={styles.metricLabel}>🎯 {t('Score', 'மதிப்பெண்')}</Text>
                <Text style={[styles.metricValue, { color: passed ? '#15803D' : '#B45309' }]}>
                  {scorePercent}%
                </Text>
              </View>
            </View>

            {/* Round Rewards + Separate Module Progress */}
            <View style={[styles.rewardsAndProgressRow, isMobile && styles.rewardsAndProgressCol]}>
              <View style={styles.rewardsCard}>
                <Text style={styles.miniHeading}>🎁 {t('Round Rewards', 'சுற்று வெகுமதி')}</Text>
                <View style={styles.rewardChipsRow}>
                  <View style={styles.rewardTile}>
                    <Text style={styles.rewardCoinVal}>+{coinsEarned} 🪙</Text>
                    <Text style={styles.rewardTileLbl}>{t('Dino Coins', 'நாணயங்கள்')}</Text>
                  </View>
                  <View style={styles.rewardTile}>
                    <Text style={styles.rewardXpVal}>+{xpEarned} ⭐</Text>
                    <Text style={styles.rewardTileLbl}>XP</Text>
                  </View>
                </View>
              </View>

              <View style={styles.modProgCard}>
                <View style={styles.modProgHead}>
                  <Text style={styles.miniHeading}>📊 {t(progLabelEn, progLabelTa)}</Text>
                  <Text style={styles.modProgFrac}>
                    {safeCompleted}/{safePublished} ({modulePct}%)
                  </Text>
                </View>
                <View style={styles.modTrack}>
                  <View style={[styles.modFill, { width: `${modulePct}%` }]} />
                </View>
                <Text style={styles.nextRoundNote}>
                  {canGoNext && nextRound
                    ? `🔓 ${t(
                        `Next Available: Round ${nextRound.round_number} — ${nextCleanTopic}`,
                        `அடுத்த சுற்று: சுற்று ${nextRound.round_number} — ${nextCleanTopic}`
                      )}`
                    : nextRound
                      ? `🎯 ${t(
                          `Score 60%+ to unlock Round ${nextRound.round_number}`,
                          `சுற்று ${nextRound.round_number}-ஐத் திறக்க 60%+ பெறவும்`
                        )}`
                      : `🌟 ${t(
                          'All currently published rounds completed!',
                          'வெளியிடப்பட்ட அனைத்து சுற்றுகளும் முடிந்தன!'
                        )}`}
                </Text>
              </View>
            </View>

            {/* Clear Action Buttons */}
            <View style={[styles.btnRow, isMobile && styles.btnRowMobile]}>
              <Pressable
                accessibilityRole="button"
                onPress={onBackToRounds}
                style={({ pressed }) => [styles.btnSoft, isMobile && styles.btnFullMobile, pressed && styles.pressed]}
              >
                <Text style={styles.btnDarkTxt}>← {t('Back to Rounds', 'சுற்றுகள்')}</Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                onPress={onRetryRound}
                style={({ pressed }) => [styles.btnOutline, isMobile && styles.btnFullMobile, pressed && styles.pressed]}
              >
                <Text style={styles.btnDarkTxt}>↻ {t('Retry Round', 'மீண்டும் முயற்சி')}</Text>
              </Pressable>

              {canGoNext && onNextRound ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={onNextRound}
                  style={({ pressed }) => [styles.btnGreen, isMobile && styles.btnFullMobile, pressed && styles.pressed]}
                >
                  <Text style={styles.btnWhiteTxt}>{t('Next Round', 'அடுத்த சுற்று')} →</Text>
                </Pressable>
              ) : null}
            </View>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: '100%',
    gap: 10,
  },
  breadcrumbPill: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255,255,255,0.94)',
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#BBF7D0',
    paddingHorizontal: 12,
    paddingVertical: 6,
    maxWidth: '100%',
  },
  breadcrumbTxt: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#065F46',
  },
  card: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    borderWidth: 2,
    borderColor: '#86EFAC',
    padding: 18,
    ...cardShadow,
  },
  cardMobile: {
    padding: 14,
    borderRadius: 20,
  },
  heroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 18,
    width: '100%',
  },
  heroCol: {
    flexDirection: 'column',
    gap: 12,
  },
  mascotCol: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  rightCol: {
    flex: 1,
    width: '100%',
    minWidth: 0,
    gap: 12,
  },
  statusRibbon: {
    alignSelf: 'flex-start',
    backgroundColor: '#DCFCE7',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 5,
  },
  statusRibbonPractice: {
    backgroundColor: '#FEF3C7',
  },
  statusRibbonTxt: {
    fontSize: 13,
    fontWeight: '900',
    color: '#14532D',
  },
  statusRibbonPracticeTxt: {
    color: '#92400E',
  },
  titleBlock: {
    gap: 3,
  },
  greatTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: '#064E3B',
  },
  greatTitleMobile: {
    fontSize: 19,
  },
  subLine: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#15803D',
  },
  feedbackLine: {
    fontSize: 13,
    fontWeight: '700',
    color: '#334155',
    marginTop: 2,
  },
  metricsBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    backgroundColor: '#FFFBEB',
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: '#FDE68A',
    paddingVertical: 10,
    paddingHorizontal: 8,
    gap: 6,
  },
  metricCell: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  metricDiv: {
    width: 1,
    height: 30,
    backgroundColor: '#FDE68A',
  },
  metricLabel: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#475569',
    textAlign: 'center',
  },
  metricValue: {
    fontSize: 16,
    fontWeight: '900',
  },
  rewardsAndProgressRow: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
  },
  rewardsAndProgressCol: {
    flexDirection: 'column',
  },
  rewardsCard: {
    backgroundColor: '#F0FDF4',
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: '#BBF7D0',
    padding: 12,
    gap: 8,
    minWidth: 170,
  },
  miniHeading: {
    fontSize: 12.5,
    fontWeight: '900',
    color: '#064E3B',
  },
  rewardChipsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  rewardTile: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#DCFCE7',
    paddingVertical: 7,
    paddingHorizontal: 8,
    alignItems: 'center',
    gap: 1,
  },
  rewardCoinVal: {
    fontSize: 15,
    fontWeight: '900',
    color: '#B45309',
  },
  rewardXpVal: {
    fontSize: 15,
    fontWeight: '900',
    color: '#7C3AED',
  },
  rewardTileLbl: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
  },
  modProgCard: {
    flex: 1,
    minWidth: 0,
    backgroundColor: '#F8FAFC',
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    padding: 12,
    gap: 7,
    justifyContent: 'center',
  },
  modProgHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  modProgFrac: {
    fontSize: 12.5,
    fontWeight: '900',
    color: '#15803D',
  },
  modTrack: {
    width: '100%',
    height: 8,
    borderRadius: 99,
    backgroundColor: '#DCFCE7',
    overflow: 'hidden',
  },
  modFill: {
    height: '100%',
    backgroundColor: '#16A34A',
    borderRadius: 99,
  },
  nextRoundNote: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },
  btnRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    paddingTop: 2,
  },
  btnRowMobile: {
    flexDirection: 'column',
  },
  btnFullMobile: {
    width: '100%',
    alignItems: 'center',
  },
  btnSoft: {
    backgroundColor: '#ECFDF5',
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 11,
    alignItems: 'center',
  },
  btnOutline: {
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    paddingHorizontal: 16,
    paddingVertical: 11,
    alignItems: 'center',
  },
  btnGreen: {
    backgroundColor: '#16A34A',
    borderRadius: 999,
    paddingHorizontal: 20,
    paddingVertical: 11,
    alignItems: 'center',
  },
  btnDarkTxt: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#064E3B',
  },
  btnWhiteTxt: {
    fontSize: 13.5,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  pressed: {
    opacity: 0.88,
  },
});
