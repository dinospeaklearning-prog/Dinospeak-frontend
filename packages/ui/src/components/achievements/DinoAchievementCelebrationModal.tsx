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
  useWindowDimensions,
  View,
} from 'react-native';
import { useLanguage } from '../../theme/LanguageContext';
import { useAdBusyGuard } from '../ads/DinoAdvertisementContext';
import { StudentAchievementItem } from './achievementTypes';
import { resolveAchievementTheme } from './DinoAchievementArt';

export interface DinoAchievementCelebrationModalProps {
  visible: boolean;
  achievement: StudentAchievementItem | null;
  onShare: (ach: StudentAchievementItem) => void;
  onClose: () => void;
}

export function DinoAchievementCelebrationModal({
  visible,
  achievement,
  onShare,
  onClose,
}: DinoAchievementCelebrationModalProps) {
  const { mode: lang, t } = useLanguage();
  const { height: winHeight } = useWindowDimensions();
  useAdBusyGuard('achievement_celebration_modal', Boolean(visible && achievement));

  const bounceAnim = useRef(new Animated.Value(0)).current;
  const sparkleAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!visible || !achievement) return;
    bounceAnim.setValue(0);
    sparkleAnim.setValue(0);
    const dinoLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(bounceAnim, { toValue: 1, duration: 950, useNativeDriver: true }),
        Animated.timing(bounceAnim, { toValue: 0, duration: 950, useNativeDriver: true }),
      ])
    );
    const starLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(sparkleAnim, { toValue: 1, duration: 1150, useNativeDriver: true }),
        Animated.timing(sparkleAnim, { toValue: 0, duration: 1150, useNativeDriver: true }),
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
  const isCompactHeight = winHeight < 720;
  const heroHeight = isCompactHeight ? 156 : 196;

  const dinoTranslateY = bounceAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -5],
  });
  const starScale = sparkleAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.92, 1.14],
  });

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={[styles.dialogCard, { backgroundColor: theme.bgBottom, borderColor: theme.plaqueBorder }]}>
          {/* Brand Header */}
          <View style={[styles.topStrip, { backgroundColor: theme.bgTop }]}>
            <View style={styles.brandRow}>
              <Text style={styles.brandDino}>Dino</Text>
              <Text style={styles.brandSpeak}>Speak</Text>
              <View style={styles.brandPill}>
                <Text style={styles.brandPillTxt}>Learn • Practice • Play</Text>
              </View>
            </View>
            <Pressable accessibilityRole="button" onPress={onClose} style={styles.closeIconBtn}>
              <Text style={styles.closeIconTxt}>✕</Text>
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.scrollBody} showsVerticalScrollIndicator={false}>
            {/* Full-Bleed Seamlessly Blended Dino Artwork Hero */}
            <View style={[styles.heroStage, { height: heroHeight, backgroundColor: theme.bgTop }]}>
              <Animated.Image
                source={theme.artworkAsset}
                style={[styles.heroFullImg, { transform: [{ translateY: dinoTranslateY }] }]}
                resizeMode="cover"
              />
              <View style={styles.heroTopPillWrap}>
                <View style={[styles.unlockBadge, { backgroundColor: theme.topRibbonBgTop, borderColor: theme.frameGoldLight }]}>
                  <Text style={styles.unlockBadgeTxt}>
                    ✨ {t('Achievement Unlocked!', 'சாதனை திறக்கப்பட்டது!')} ✨
                  </Text>
                </View>
              </View>
              <Animated.View style={[styles.sparkleLeft, { transform: [{ scale: starScale }] }]}>
                <Text style={styles.sparkleEmoji}>🌟</Text>
              </Animated.View>
              <Animated.View style={[styles.sparkleRight, { transform: [{ scale: starScale }] }]}>
                <Text style={styles.sparkleEmoji}>🎉</Text>
              </Animated.View>
            </View>

            {/* Clean Award Content Body (no double borders) */}
            <View style={styles.contentArea}>
              <View style={[styles.plaqueBox, { backgroundColor: theme.plaqueBgTop, borderColor: theme.plaqueBorder }]}>
                <Text style={styles.plaqueTitle}>{titleText}</Text>
                <Text style={styles.plaqueSub}>{subtitleText}</Text>
              </View>

              <Text style={styles.descText}>{descText}</Text>

              {hasXp || hasCoins ? (
                <View style={styles.rewardsRow}>
                  {hasXp ? (
                    <View style={styles.rewardTile}>
                      <Text style={styles.rewardVal}>⭐ +{achievement.xp_earned} XP</Text>
                    </View>
                  ) : null}
                  {hasCoins ? (
                    <View style={styles.rewardTile}>
                      <Text style={styles.rewardVal}>🪙 +{achievement.coins_earned} {t('Coins', 'நாணயங்கள்')}</Text>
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
            </View>
          </ScrollView>

          {/* Sticky Bottom Footer so buttons never clip on small screens */}
          <View style={styles.footerBar}>
            <Pressable
              accessibilityRole="button"
              onPress={() => onShare(achievement)}
              style={styles.sharePrimaryBtn}
            >
              <Text style={styles.sharePrimaryTxt}>
                📤 {t('Share Achievement Card', 'சாதனை அட்டையைப் பகிரவும்')}
              </Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={onClose} style={styles.closeTextBtn}>
              <Text style={styles.closeBtnTxt}>{t('Close', 'மூடு')}</Text>
            </Pressable>
          </View>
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
    padding: 12,
  },
  dialogCard: {
    width: '100%',
    maxWidth: 440,
    maxHeight: Platform.OS === 'web' ? ('90dvh' as any) : '90%',
    borderRadius: 24,
    borderWidth: 2.5,
    overflow: 'hidden',
  },
  topStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 2,
    flex: 1,
  },
  brandDino: {
    fontSize: 18,
    fontWeight: '900',
    color: '#4ADE80',
  },
  brandSpeak: {
    fontSize: 18,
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
    fontSize: 10,
    fontWeight: '800',
    color: '#14532D',
  },
  closeIconBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeIconTxt: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '900',
  },
  scrollBody: {
    paddingBottom: 8,
  },
  heroStage: {
    width: '100%',
    position: 'relative',
    overflow: 'hidden',
  },
  heroFullImg: {
    width: '100%',
    height: '100%',
  },
  heroTopPillWrap: {
    position: 'absolute',
    top: 8,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  unlockBadge: {
    borderRadius: 999,
    borderWidth: 1.5,
    paddingHorizontal: 14,
    paddingVertical: 4,
  },
  unlockBadgeTxt: {
    fontSize: 12.5,
    fontWeight: '900',
    color: '#FEF08A',
  },
  sparkleLeft: {
    position: 'absolute',
    left: 12,
    bottom: 12,
  },
  sparkleRight: {
    position: 'absolute',
    right: 12,
    bottom: 12,
  },
  sparkleEmoji: {
    fontSize: 22,
  },
  contentArea: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 6,
    alignItems: 'center',
    gap: 8,
  },
  plaqueBox: {
    width: '100%',
    borderRadius: 16,
    borderWidth: 2,
    paddingVertical: 9,
    paddingHorizontal: 14,
    alignItems: 'center',
    gap: 2,
  },
  plaqueTitle: {
    fontSize: 19,
    fontWeight: '900',
    color: '#FEF08A',
    textAlign: 'center',
  },
  plaqueSub: {
    fontSize: 12,
    fontWeight: '800',
    color: '#E2E8F0',
    textAlign: 'center',
  },
  descText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#F8FAFC',
    textAlign: 'center',
    paddingHorizontal: 4,
  },
  rewardsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
    marginTop: 2,
  },
  rewardTile: {
    backgroundColor: '#FEF3C7',
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: '#FACC15',
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  rewardVal: {
    fontSize: 13.5,
    fontWeight: '900',
    color: '#5B21B6',
  },
  congratsTxt: {
    fontSize: 14.5,
    fontWeight: '900',
    color: '#FDE047',
  },
  dateTxt: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#D1FAE5',
  },
  footerBar: {
    paddingHorizontal: 14,
    paddingTop: 8,
    paddingBottom: Platform.OS === 'web' ? ('max(12px, env(safe-area-inset-bottom, 12px))' as any) : 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.12)',
    flexDirection: 'row',
    gap: 8,
  },
  sharePrimaryBtn: {
    flex: 1.8,
    backgroundColor: '#FACC15',
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#FEF08A',
    paddingVertical: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sharePrimaryTxt: {
    fontSize: 13.5,
    fontWeight: '900',
    color: '#451A03',
  },
  closeTextBtn: {
    flex: 0.7,
    backgroundColor: 'rgba(255,255,255,0.14)',
    borderRadius: 14,
    paddingVertical: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBtnTxt: {
    fontSize: 13,
    fontWeight: '800',
    color: '#F1F5F9',
  },
});
