import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Image,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useLanguage } from '../../theme/LanguageContext';
import { useAdBusyGuard } from '../ads/DinoAdvertisementContext';
import { StudentAchievementItem } from './achievementTypes';
import { resolveAchievementTheme } from './DinoAchievementArt';

export interface DinoAchievementCelebrationModalProps {
  visible: boolean;
  achievement: StudentAchievementItem | null;
  queueRemainingCount?: number;
  onShare: (ach: StudentAchievementItem) => void;
  onContinue: () => void;
  onClose: () => void;
}

export function DinoAchievementCelebrationModal({
  visible,
  achievement,
  queueRemainingCount = 0,
  onShare,
  onContinue,
  onClose,
}: DinoAchievementCelebrationModalProps) {
  const { mode: lang, t } = useLanguage();
  useAdBusyGuard('achievement_celebration_modal', Boolean(visible && achievement));

  const bounceAnim = useRef(new Animated.Value(0)).current;
  const sparkleAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!visible || !achievement) return;
    bounceAnim.setValue(0);
    sparkleAnim.setValue(0);
    const dinoLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(bounceAnim, { toValue: 1, duration: 900, useNativeDriver: true }),
        Animated.timing(bounceAnim, { toValue: 0, duration: 900, useNativeDriver: true }),
      ])
    );
    const starLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(sparkleAnim, { toValue: 1, duration: 1100, useNativeDriver: true }),
        Animated.timing(sparkleAnim, { toValue: 0, duration: 1100, useNativeDriver: true }),
      ])
    );
    dinoLoop.start();
    starLoop.start();
    return () => {
      dinoLoop.stop();
      starLoop.stop();
    };
  }, [visible, achievement?.id, bounceAnim, sparkleAnim]);

  if (!visible || !achievement) return null;

  const theme = resolveAchievementTheme(achievement.template_key, achievement.category);
  const titleText = lang === 'ta' ? achievement.title_ta || achievement.title_en : achievement.title_en;
  const subtitleText =
    lang === 'ta' ? achievement.subtitle_ta || achievement.subtitle_en : achievement.subtitle_en;
  const descText =
    lang === 'ta'
      ? achievement.description_ta || achievement.description_en
      : achievement.description_en;
  const congratsText =
    lang === 'ta' ? achievement.congrats_ta || 'வாழ்த்துக்கள்!' : achievement.congrats_en || 'Congratulations!';

  const hasXp = Number(achievement.xp_earned || 0) > 0;
  const hasCoins = Number(achievement.coins_earned || 0) > 0;

  const dinoTranslateY = bounceAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -7],
  });
  const starScale = sparkleAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.95, 1.12],
  });

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={[styles.dialogCard, { borderColor: theme.plaqueBorder }]}>
          {/* Top Brand + Close */}
          <View style={[styles.topStrip, { backgroundColor: theme.bgTop }]}>
            <View style={styles.brandRow}>
              <Text style={styles.brandDino}>Dino</Text>
              <Text style={styles.brandSpeak}>Speak</Text>
              <View style={styles.brandPill}>
                <Text style={styles.brandPillTxt}>Learn • Practice • Play</Text>
              </View>
            </View>
            <Pressable
              accessibilityRole="button"
              onPress={onClose}
              style={styles.closeIconBtn}
            >
              <Text style={styles.closeIconTxt}>✕</Text>
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.scrollBody} showsVerticalScrollIndicator={false}>
            {/* Achievement Unlocked Heading */}
            <View style={[styles.unlockBadge, { backgroundColor: theme.topRibbonBgTop, borderColor: theme.frameGoldLight }]}>
              <Text style={styles.unlockBadgeTxt}>
                ✨ {t('Achievement Unlocked!', 'சாதனை திறக்கப்பட்டது!')} ✨
              </Text>
            </View>

            {/* Cute Achievement-Specific Animated Baby Dino */}
            <View style={styles.heroStage}>
              <Animated.View style={[styles.sparkleLeft, { transform: [{ scale: starScale }] }]}>
                <Text style={styles.sparkleEmoji}>🌟</Text>
              </Animated.View>
              <Animated.View style={[styles.sparkleRight, { transform: [{ scale: starScale }] }]}>
                <Text style={styles.sparkleEmoji}>🎉</Text>
              </Animated.View>

              <Animated.View style={[styles.artworkFrame, { borderColor: theme.frameGoldLight, transform: [{ translateY: dinoTranslateY }] }]}>
                <Image source={theme.artworkAsset} style={styles.artworkImg} resizeMode="cover" />
              </Animated.View>
            </View>

            {/* Main Achievement Title Plaque */}
            <View style={[styles.plaqueBox, { backgroundColor: theme.plaqueBgTop, borderColor: theme.plaqueBorder }]}>
              <Text style={styles.plaqueTitle}>{titleText}</Text>
            </View>

            {/* Actual Achievement Metrics */}
            <View style={[styles.infoBox, { backgroundColor: theme.pillBg, borderColor: theme.frameGoldLight }]}>
              <Text style={[styles.infoDesc, { color: theme.pillText }]}>{descText}</Text>
              <View style={styles.subChip}>
                <Text style={styles.subChipTxt}>{subtitleText}</Text>
              </View>
            </View>

            {/* Earned Reward Panels (hidden cleanly when 0!) */}
            {hasXp || hasCoins ? (
              <View style={styles.rewardsRow}>
                {hasXp ? (
                  <View style={[styles.rewardTile, { borderColor: theme.frameGoldLight }]}>
                    <Text style={styles.rewardEmoji}>⭐</Text>
                    <View>
                      <Text style={styles.rewardVal}>+{achievement.xp_earned}</Text>
                      <Text style={styles.rewardLbl}>{t('XP Earned', 'பெற்ற XP')}</Text>
                    </View>
                  </View>
                ) : null}
                {hasCoins ? (
                  <View style={[styles.rewardTile, { borderColor: theme.frameGoldLight }]}>
                    <Text style={styles.rewardEmoji}>🪙</Text>
                    <View>
                      <Text style={styles.rewardVal}>+{achievement.coins_earned}</Text>
                      <Text style={styles.rewardLbl}>{t('Dino Coins', 'நாணயங்கள்')}</Text>
                    </View>
                  </View>
                ) : null}
              </View>
            ) : null}

            <Text style={styles.congratsTxt}>{congratsText}</Text>
            <Text style={styles.dateTxt}>
              📅{' '}
              {new Date(achievement.achieved_at).toLocaleDateString(
                lang === 'ta' ? 'ta-IN' : 'en-GB',
                { day: 'numeric', month: 'long', year: 'numeric' }
              )}
            </Text>

            {/* Action Buttons */}
            <View style={styles.btnCol}>
              <Pressable
                accessibilityRole="button"
                onPress={() => onShare(achievement)}
                style={styles.sharePrimaryBtn}
              >
                <Text style={styles.sharePrimaryTxt}>
                  📤 {t('Share Achievement Card', 'சாதனை அட்டையைப் பகிரவும்')}
                </Text>
              </Pressable>

              <View style={styles.secondaryRow}>
                <Pressable accessibilityRole="button" onPress={onContinue} style={styles.continueBtn}>
                  <Text style={styles.continueTxt}>
                    {queueRemainingCount > 0
                      ? `✨ ${t(`Continue (${queueRemainingCount} more)`, `தொடர்க (${queueRemainingCount})`)}`
                      : `✨ ${t('Continue', 'தொடர்க')}`}
                  </Text>
                </Pressable>
                <Pressable accessibilityRole="button" onPress={onClose} style={styles.closeTextBtn}>
                  <Text style={styles.closeBtnTxt}>{t('Close', 'மூடு')}</Text>
                </Pressable>
              </View>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 23, 0.78)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 14,
  },
  dialogCard: {
    width: '100%',
    maxWidth: 460,
    maxHeight: Platform.OS === 'web' ? ('92dvh' as any) : '92%',
    backgroundColor: '#064E3B',
    borderRadius: 26,
    borderWidth: 3,
    overflow: 'hidden',
  },
  topStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(250, 204, 21, 0.3)',
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 2,
    flex: 1,
  },
  brandDino: {
    fontSize: 19,
    fontWeight: '900',
    color: '#4ADE80',
  },
  brandSpeak: {
    fontSize: 19,
    fontWeight: '900',
    color: '#FB923C',
    marginRight: 8,
  },
  brandPill: {
    backgroundColor: '#FEFCE8',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  brandPillTxt: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#14532D',
  },
  closeIconBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeIconTxt: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '900',
  },
  scrollBody: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 18,
    alignItems: 'center',
    gap: 10,
  },
  unlockBadge: {
    borderRadius: 999,
    borderWidth: 2,
    paddingHorizontal: 16,
    paddingVertical: 6,
  },
  unlockBadgeTxt: {
    fontSize: 15,
    fontWeight: '900',
    color: '#FEF08A',
  },
  heroStage: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    marginTop: 2,
  },
  sparkleLeft: {
    position: 'absolute',
    left: 14,
    top: 16,
    zIndex: 4,
  },
  sparkleRight: {
    position: 'absolute',
    right: 14,
    top: 18,
    zIndex: 4,
  },
  sparkleEmoji: {
    fontSize: 28,
  },
  artworkFrame: {
    width: 196,
    height: 224,
    borderRadius: 24,
    borderWidth: 3,
    overflow: 'hidden',
    backgroundColor: '#022C22',
  },
  artworkImg: {
    width: '100%',
    height: '100%',
  },
  plaqueBox: {
    width: '100%',
    borderRadius: 18,
    borderWidth: 2.5,
    paddingVertical: 10,
    paddingHorizontal: 14,
    alignItems: 'center',
  },
  plaqueTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: '#FEF08A',
    textAlign: 'center',
  },
  infoBox: {
    width: '100%',
    borderRadius: 18,
    borderWidth: 2,
    padding: 12,
    alignItems: 'center',
    gap: 6,
  },
  infoDesc: {
    fontSize: 15.5,
    fontWeight: '900',
    textAlign: 'center',
  },
  subChip: {
    backgroundColor: '#065F46',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  subChipTxt: {
    fontSize: 12,
    fontWeight: '800',
    color: '#FEFCE8',
    textAlign: 'center',
  },
  rewardsRow: {
    flexDirection: 'row',
    width: '100%',
    gap: 10,
    justifyContent: 'center',
  },
  rewardTile: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FEF3C7',
    borderRadius: 16,
    borderWidth: 2,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  rewardEmoji: {
    fontSize: 22,
  },
  rewardVal: {
    fontSize: 17,
    fontWeight: '900',
    color: '#5B21B6',
  },
  rewardLbl: {
    fontSize: 11,
    fontWeight: '800',
    color: '#78350F',
  },
  congratsTxt: {
    fontSize: 16,
    fontWeight: '900',
    color: '#FDE047',
    marginTop: 2,
  },
  dateTxt: {
    fontSize: 12,
    fontWeight: '700',
    color: '#D1FAE5',
  },
  btnCol: {
    width: '100%',
    gap: 8,
    marginTop: 4,
  },
  sharePrimaryBtn: {
    width: '100%',
    backgroundColor: '#FACC15',
    borderRadius: 16,
    borderWidth: 2,
    borderColor: '#FEF08A',
    paddingVertical: 12,
    alignItems: 'center',
  },
  sharePrimaryTxt: {
    fontSize: 15,
    fontWeight: '900',
    color: '#451A03',
  },
  secondaryRow: {
    flexDirection: 'row',
    gap: 8,
  },
  continueBtn: {
    flex: 1.5,
    backgroundColor: '#16A34A',
    borderRadius: 14,
    paddingVertical: 11,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#86EFAC',
  },
  continueTxt: {
    fontSize: 14,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  closeTextBtn: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.14)',
    borderRadius: 14,
    paddingVertical: 11,
    alignItems: 'center',
  },
  closeBtnTxt: {
    fontSize: 14,
    fontWeight: '800',
    color: '#F1F5F9',
  },
});
