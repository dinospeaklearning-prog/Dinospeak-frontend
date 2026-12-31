import React from 'react';
import { Image, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLanguage } from '../../theme/LanguageContext';
import { QUIZ_MASCOT_ART, getTrophyArtAsset, getTrophyVisualMeta } from './QuizMasteryArtwork';
import { QuizMasteryResult, TrophyMilestoneItem } from './AcademyTypes';

const OPT_COLORS = ['#6366F1', '#10B981', '#EC4899', '#F59E0B'] as const;

export function QuizMasteryStarsRow({
  stars,
  size = 26,
}: {
  stars: number;
  size?: number;
}) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
      {[0, 1, 2].map((i) => {
        const lit = i < stars;
        return (
          <Text
            key={i}
            style={{
              fontSize: size,
              lineHeight: size + 4,
              opacity: lit ? 1 : 0.25,
              textShadowColor: lit ? 'rgba(250, 204, 21, 0.7)' : 'transparent',
              textShadowRadius: lit ? 8 : 0,
            }}
          >
            ⭐
          </Text>
        );
      })}
    </View>
  );
}

export function DinoQuizAnswerReviewModal({
  visible,
  result,
  onClose,
}: {
  visible: boolean;
  result: QuizMasteryResult | null;
  onClose: () => void;
}) {
  const { t } = useLanguage();
  if (!visible || !result) return null;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.modalBackdrop}>
        <View style={styles.reviewModalCard}>
          <View style={styles.reviewHeader}>
            <View style={{ flex: 1 }}>
              <Text style={styles.reviewTitle}>
                📖 {t('Review My Answers', 'என் விடைகளைச் சரிபார்')}
              </Text>
              <Text style={styles.reviewSub} numberOfLines={2}>
                {result.quiz_title} • {result.correct_answers}/{result.total_questions} ({result.accuracy_percent}%)
              </Text>
            </View>
            <Pressable accessibilityRole="button" onPress={onClose} style={styles.modalCloseBtn}>
              <Text style={styles.modalCloseTxt}>✕</Text>
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={{ gap: 12, paddingVertical: 8 }} showsVerticalScrollIndicator={false}>
            {result.answer_review.map((item) => {
              const badgeMeta =
                item.status === 'correct'
                  ? { label: t('Correct', 'சரி'), bg: '#DCFCE7', border: '#22C55E', text: '#166534', icon: '✅' }
                  : item.status === 'incorrect'
                    ? { label: t('Incorrect', 'தவறு'), bg: '#FEE2E2', border: '#EF4444', text: '#991B1B', icon: '❌' }
                    : { label: t('Unanswered', 'விடையளிக்கவில்லை'), bg: '#FEF3C7', border: '#F59E0B', text: '#92400E', icon: '⏳' };

              return (
                <View key={item.question_index} style={[styles.qReviewBox, { borderColor: badgeMeta.border }]}>
                  <View style={styles.qReviewTop}>
                    <Text style={styles.qReviewNum}>
                      Q{item.question_index + 1}
                    </Text>
                    <View style={[styles.statusChip, { backgroundColor: badgeMeta.bg, borderColor: badgeMeta.border }]}>
                      <Text style={[styles.statusChipTxt, { color: badgeMeta.text }]}>
                        {badgeMeta.icon} {badgeMeta.label}
                      </Text>
                    </View>
                  </View>

                  <Text style={styles.qReviewQuestion}>{item.question_text}</Text>

                  <View style={{ gap: 6 }}>
                    {item.options.map((opt, oIdx) => {
                      const isCorrectOpt = oIdx === item.correct_index;
                      const isStudentSel = item.selected_index === oIdx;
                      const borderCol = isCorrectOpt
                        ? '#16A34A'
                        : isStudentSel && !item.is_correct
                          ? '#DC2626'
                          : '#334155';
                      const bgCol = isCorrectOpt
                        ? 'rgba(22, 163, 74, 0.20)'
                        : isStudentSel && !item.is_correct
                          ? 'rgba(220, 38, 38, 0.20)'
                          : 'rgba(255,255,255,0.06)';
                      return (
                        <View key={oIdx} style={[styles.optReviewRow, { borderColor: borderCol, backgroundColor: bgCol }]}>
                          <View style={[styles.optLetterBadge, { backgroundColor: OPT_COLORS[oIdx % 4] }]}>
                            <Text style={styles.optLetterTxt}>{String.fromCharCode(65 + oIdx)}</Text>
                          </View>
                          <Text style={styles.optReviewText}>{opt}</Text>
                          {isCorrectOpt ? (
                            <Text style={styles.optRightTag}>✓ {t('Correct', 'சரி')}</Text>
                          ) : isStudentSel ? (
                            <Text style={styles.optWrongTag}>{t('Your Pick', 'உங்கள் தேர்வு')}</Text>
                          ) : null}
                        </View>
                      );
                    })}
                  </View>

                  {item.explanation ? (
                    <View style={styles.explBox}>
                      <Text style={styles.explTxt}>💡 {item.explanation}</Text>
                    </View>
                  ) : null}
                </View>
              );
            })}
          </ScrollView>

          <Pressable accessibilityRole="button" onPress={onClose} style={styles.goldActionBtn}>
            <Text style={styles.goldActionTxt}>{t('Back to Result', 'முடிவுக்குத் திரும்பு')}</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

export function DinoTrophyMilestoneCelebrationModal({
  visible,
  trophy,
  totalMasteryStars,
  onShareMilestone,
  onViewTrophyRoom,
  onContinue,
}: {
  visible: boolean;
  trophy: TrophyMilestoneItem | null;
  totalMasteryStars: number;
  onShareMilestone: (trophy: TrophyMilestoneItem) => void;
  onViewTrophyRoom: () => void;
  onContinue: () => void;
}) {
  const { mode: lang, t } = useLanguage();
  if (!visible || !trophy) return null;

  const vmeta = getTrophyVisualMeta(trophy.code);
  const titleText = lang === 'ta' ? trophy.title_ta || vmeta.titleTa : trophy.title_en || vmeta.titleEn;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onContinue}>
      <View style={styles.modalBackdrop}>
        <ScrollView
          contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: 14 }}
          showsVerticalScrollIndicator={false}
        >
          <View style={[styles.milestoneModalCard, { borderColor: vmeta.borderHex }]}>
            <View style={styles.milestoneTopRibbon}>
              <Text style={styles.milestoneTopRibbonTxt}>
                👑 {t('Milestone Unlocked!', 'மைல்கல் திறக்கப்பட்டது!')}
              </Text>
            </View>

            <View style={styles.milestoneVisualStage}>
              <Image
                source={QUIZ_MASCOT_ART.trophyCelebrate}
                style={styles.milestoneDinoThumb}
                resizeMode="contain"
              />
              <Image
                source={getTrophyArtAsset(trophy.code)}
                style={styles.milestoneTrophyImg}
                resizeMode="contain"
              />
            </View>

            <View style={[styles.tierBannerPill, { backgroundColor: vmeta.badgeBgTop, borderColor: vmeta.borderHex }]}>
              <Text style={styles.tierBannerTxt}>⭐ {titleText} ⭐</Text>
            </View>

            <Text style={styles.congratsGoldTxt}>
              {t('Congratulations!', 'வாழ்த்துக்கள்!')}
            </Text>
            <Text style={styles.milestoneDescTxt}>
              {t(
                `You've collected ${totalMasteryStars} Mastery Stars and unlocked ${trophy.title_en}!`,
                `${totalMasteryStars} தேர்ச்சி நட்சத்திரங்களைச் சேகரித்து ${trophy.title_ta} திறந்தீர்!`
              )}
            </Text>

            <View style={styles.totalStarsBanner}>
              <Text style={styles.totalStarsLabel}>⭐ {t('Total Mastery Stars', 'மொத்த நட்சத்திரங்கள்')} :</Text>
              <Text style={styles.totalStarsNum}>{totalMasteryStars}</Text>
            </View>

            <View style={{ width: '100%', gap: 9, marginTop: 6 }}>
              <Pressable
                accessibilityRole="button"
                onPress={() => onShareMilestone(trophy)}
                style={styles.emeraldBtn}
              >
                <Text style={styles.btnWhiteTxt}>📤 {t('Share Milestone', 'சாதனையைப் பகிர்')}</Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                onPress={onViewTrophyRoom}
                style={styles.violetBtn}
              >
                <Text style={styles.btnWhiteTxt}>🏆 {t('View Trophy Room', 'கோப்பை அறையைக் காண்க')}</Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                onPress={onContinue}
                style={styles.whiteContinueBtn}
              >
                <Text style={styles.whiteContinueTxt}>{t('Continue ›', 'தொடர்க ›')}</Text>
              </Pressable>
            </View>
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 7, 36, 0.88)',
    justifyContent: 'center',
    padding: 12,
  },
  reviewModalCard: {
    backgroundColor: '#1E1044',
    borderRadius: 24,
    borderWidth: 2,
    borderColor: '#A855F7',
    padding: 16,
    maxHeight: '90%',
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
    gap: 10,
  },
  reviewHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  reviewTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  reviewSub: {
    fontSize: 13,
    fontWeight: '700',
    color: '#DDD6FE',
    marginTop: 2,
  },
  modalCloseBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCloseTxt: {
    color: '#FFFFFF',
    fontWeight: '900',
    fontSize: 15,
  },
  qReviewBox: {
    backgroundColor: 'rgba(46, 16, 101, 0.72)',
    borderRadius: 16,
    borderWidth: 1.5,
    padding: 12,
    gap: 9,
  },
  qReviewTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  qReviewNum: {
    fontSize: 13,
    fontWeight: '900',
    color: '#FACC15',
  },
  statusChip: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  statusChipTxt: {
    fontSize: 11.5,
    fontWeight: '900',
  },
  qReviewQuestion: {
    fontSize: 14.5,
    fontWeight: '800',
    color: '#FFFFFF',
    lineHeight: 20,
  },
  optReviewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 11,
    borderWidth: 1.2,
    paddingHorizontal: 10,
    paddingVertical: 7,
    gap: 8,
  },
  optLetterBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optLetterTxt: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '900',
  },
  optReviewText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    color: '#F8FAFC',
  },
  optRightTag: {
    fontSize: 11,
    fontWeight: '900',
    color: '#4ADE80',
  },
  optWrongTag: {
    fontSize: 11,
    fontWeight: '900',
    color: '#FCA5A5',
  },
  explBox: {
    backgroundColor: 'rgba(250, 204, 21, 0.14)',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(250, 204, 21, 0.35)',
    padding: 9,
  },
  explTxt: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#FEF08A',
    lineHeight: 18,
  },
  goldActionBtn: {
    backgroundColor: '#FACC15',
    borderRadius: 14,
    paddingVertical: 12,
    alignItems: 'center',
  },
  goldActionTxt: {
    color: '#3B0764',
    fontSize: 14.5,
    fontWeight: '900',
  },
  milestoneModalCard: {
    backgroundColor: '#2E1065',
    borderRadius: 28,
    borderWidth: 2.5,
    padding: 20,
    width: '100%',
    maxWidth: 440,
    alignSelf: 'center',
    alignItems: 'center',
    gap: 10,
  },
  milestoneTopRibbon: {
    backgroundColor: '#7C3AED',
    borderRadius: 999,
    borderWidth: 2,
    borderColor: '#FACC15',
    paddingHorizontal: 18,
    paddingVertical: 7,
  },
  milestoneTopRibbonTxt: {
    color: '#FEF08A',
    fontSize: 16,
    fontWeight: '900',
  },
  milestoneVisualStage: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginVertical: 4,
  },
  milestoneDinoThumb: {
    width: 112,
    height: 112,
    borderRadius: 56,
  },
  milestoneTrophyImg: {
    width: 148,
    height: 148,
    borderRadius: 24,
  },
  tierBannerPill: {
    borderRadius: 999,
    borderWidth: 2,
    paddingHorizontal: 20,
    paddingVertical: 7,
  },
  tierBannerTxt: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '900',
  },
  congratsGoldTxt: {
    fontSize: 22,
    fontWeight: '900',
    color: '#FACC15',
    marginTop: 2,
  },
  milestoneDescTxt: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#EDE9FE',
    textAlign: 'center',
    lineHeight: 20,
  },
  totalStarsBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: '#FACC15',
    paddingHorizontal: 18,
    paddingVertical: 8,
  },
  totalStarsLabel: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '800',
  },
  totalStarsNum: {
    color: '#FACC15',
    fontSize: 18,
    fontWeight: '900',
  },
  emeraldBtn: {
    backgroundColor: '#16A34A',
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: '#4ADE80',
    paddingVertical: 12,
    alignItems: 'center',
  },
  violetBtn: {
    backgroundColor: '#6D28D9',
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: '#C084FC',
    paddingVertical: 12,
    alignItems: 'center',
  },
  btnWhiteTxt: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '900',
  },
  whiteContinueBtn: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingVertical: 11,
    alignItems: 'center',
  },
  whiteContinueTxt: {
    color: '#3B0764',
    fontSize: 14.5,
    fontWeight: '900',
  },
});
