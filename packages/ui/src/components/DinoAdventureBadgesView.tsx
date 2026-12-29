/// <reference path="../assets.d.ts" />
import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useResponsive } from '../hooks/useResponsive';
import { useLanguage } from '../theme/LanguageContext';
import { radii, spacing } from '../theme/tokens';
import { useAchievementEngine } from './achievements/DinoAchievementContext';
import { ADVENTURE_PROPS } from './DinoAdventureArtwork';

export interface AdventureBadgeItem {
  code: string;
  title: string;
  description: string;
  unlock_condition: string;
  pose_key: string;
  color_tone: string;
  points_value: number;
  unlocked: boolean;
  awarded_at: string | null;
  progress_current: number;
  progress_target: number;
  progress_percent: number;
}

export interface AdventureMilestoneItem {
  milestone_round: number;
  world_number: number;
  is_major_world_reward: boolean;
  title: string;
  xp_reward: number;
  points_reward: number;
  stars_reward: number;
  badge_code: string | null;
  unlocked: boolean;
  claimed: boolean;
  claimed_at: string | null;
}

export interface DinoAdventureBadgesViewProps {
  badges: AdventureBadgeItem[];
  milestones: AdventureMilestoneItem[];
  unlockedCount: number;
  totalCount: number;
  onBackToMap: () => void;
  onOpenProgress: () => void;
  onOpenShop: () => void;
}

const POSE_META: Record<
  string,
  { img: number; propEmoji: string; ringColor: string; ribbonColor: string }
> = {
  happy_wave: {
    img: ADVENTURE_PROPS.dinoBuddy,
    propEmoji: '🌟',
    ringColor: '#22C55E',
    ribbonColor: '#7C3AED',
  },
  abc_blocks: {
    img: ADVENTURE_PROPS.dinoReading,
    propEmoji: '🔤',
    ringColor: '#A855F7',
    ribbonColor: '#6D28D9',
  },
  microphone: {
    img: ADVENTURE_PROPS.dinoSpeaking,
    propEmoji: '🎙️',
    ringColor: '#EC4899',
    ribbonColor: '#9333EA',
  },
  headphones: {
    img: ADVENTURE_PROPS.dinoSpeaking,
    propEmoji: '🎧',
    ringColor: '#3B82F6',
    ribbonColor: '#1D4ED8',
  },
  speaking_waves: {
    img: ADVENTURE_PROPS.dinoBuddy,
    propEmoji: '🔊',
    ringColor: '#14B8A6',
    ribbonColor: '#0F766E',
  },
  glasses_chalkboard: {
    img: ADVENTURE_PROPS.dinoLeo,
    propEmoji: '🧑‍🏫',
    ringColor: '#6366F1',
    ribbonColor: '#4338CA',
  },
  reading_bulb: {
    img: ADVENTURE_PROPS.dinoReading,
    propEmoji: '💡',
    ringColor: '#F59E0B',
    ribbonColor: '#7C3AED',
  },
  explorer_binoculars: {
    img: ADVENTURE_PROPS.dinoBuddy,
    propEmoji: '🧭',
    ringColor: '#10B981',
    ribbonColor: '#047857',
  },
  streak_flame: {
    img: ADVENTURE_PROPS.dinoLeo,
    propEmoji: '🔥',
    ringColor: '#F97316',
    ribbonColor: '#BE123C',
  },
  trophy_crown: {
    img: ADVENTURE_PROPS.dinoBuddy,
    propEmoji: '🏆',
    ringColor: '#FACC15',
    ribbonColor: '#6D28D9',
  },
  forest_badge: {
    img: ADVENTURE_PROPS.dinoBuddy,
    propEmoji: '🌿',
    ringColor: '#22C55E',
    ribbonColor: '#15803D',
  },
  waterfall_badge: {
    img: ADVENTURE_PROPS.dinoReading,
    propEmoji: '🌊',
    ringColor: '#06B6D4',
    ribbonColor: '#0369A1',
  },
  crystal_badge: {
    img: ADVENTURE_PROPS.dinoLeo,
    propEmoji: '💎',
    ringColor: '#8B5CF6',
    ribbonColor: '#5B21B6',
  },
  island_badge: {
    img: ADVENTURE_PROPS.dinoBuddy,
    propEmoji: '🏝️',
    ringColor: '#0EA5E9',
    ribbonColor: '#0369A1',
  },
  ultimate_castle: {
    img: ADVENTURE_PROPS.dinoLeo,
    propEmoji: '👑',
    ringColor: '#EAB308',
    ribbonColor: '#B45309',
  },
};

export function DinoAdventureBadgesView({
  badges,
  milestones,
  unlockedCount,
  totalCount,
  onBackToMap,
  onOpenProgress,
  onOpenShop,
}: DinoAdventureBadgesViewProps) {
  const { isDesktop, isTablet } = useResponsive();
  const { t } = useLanguage();
  const achEngine = useAchievementEngine();
  const collectionPct = Math.round((unlockedCount / Math.max(1, totalCount)) * 100);
  const keyMilestones = milestones.filter((m) => m.milestone_round <= 20 || m.claimed);

  const sparkleAnim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(sparkleAnim, { toValue: 1, duration: 1100, useNativeDriver: true }),
        Animated.timing(sparkleAnim, { toValue: 0, duration: 1100, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [sparkleAnim]);

  const badgeFloat = sparkleAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.045],
  });

  const textShadow =
    Platform.OS === 'web'
      ? ({ textShadow: '0 2px 4px rgba(0, 0, 0, 0.85)' } as object)
      : {};
  const medalGlow =
    Platform.OS === 'web'
      ? ({ boxShadow: '0 0 22px rgba(250, 204, 21, 0.72)' } as object)
      : {};

  return (
    <View style={styles.jungleBackdrop}>
      <Image
        source={ADVENTURE_PROPS.jungleBg}
        style={styles.fullBleedCoverImg}
        resizeMode="cover"
      />
      <View style={styles.jungleScrim}>
        {/* Reference 2 Top Banner: Cheering Mascot + Wooden/Purple Achievement Header + Hanging Board */}
        <View style={styles.bannerTop}>
          <Image source={ADVENTURE_PROPS.dinoBuddy} style={styles.bannerMascot} resizeMode="contain" />

          <View style={styles.bannerCenter}>
            <View style={styles.logoCrestPill}>
              <Text style={[styles.brandBanner, textShadow]}>
                🎓 DinoSpeak • {t('Your AI Learning Buddy', 'உங்கள் AI கற்றல் நண்பன்')}
              </Text>
            </View>
            <View style={styles.purpleRibbon}>
              <Text style={[styles.ribbonTitle, textShadow]}>
                🏆 {t('Achievement Badges', 'சாதனைப் பதக்கங்கள்')}
              </Text>
              <View style={styles.parchmentSub}>
                <Text style={styles.ribbonSub}>
                  {t('Collect • Learn • Grow • Achieve', 'சேகரி • கற்றுக்கொள் • வளர் • வெல்')}
                </Text>
              </View>
            </View>
          </View>

          <View style={styles.myProgressBoard}>
            <Text style={[styles.boardHeading, textShadow]}>
              ⭐ {t('My Progress', 'என் முன்னேற்றம்')}
            </Text>
            <View style={styles.boardTrack}>
              <View style={[styles.boardFill, { width: `${collectionPct}%` }]} />
            </View>
            <Text style={styles.boardCount}>
              {unlockedCount}/{totalCount} {t('Badges', 'பதக்கங்கள்')}
            </Text>
          </View>
        </View>

        {/* 15 Glowing Gold Medallions Showcase Grid */}
        <View style={styles.badgesGrid}>
          {badges.map((b) => {
            const pose = POSE_META[b.pose_key] ?? POSE_META.happy_wave;
            return (
              <Animated.View
                key={b.code}
                style={[
                  styles.medallionSlot,
                  (isDesktop || isTablet) ? styles.medallionWide : styles.medallionMobile,
                  b.unlocked ? { transform: [{ scale: badgeFloat }] } : undefined,
                ]}
              >
                {/* Top 3 Gold Stars Arc */}
                <Text style={[styles.topStars, textShadow, !b.unlocked && styles.topStarsLocked]}>
                  {b.unlocked ? '★ ★ ★' : '☆ ☆ ☆'}
                </Text>

                {/* Double-Bezel Gold Medallion */}
                <View
                  style={[
                    styles.goldOuterRim,
                    b.unlocked ? medalGlow : styles.lockedOuterRim,
                  ]}
                >
                  <View
                    style={[
                      styles.medallionRing,
                      {
                        borderColor: b.unlocked ? pose.ringColor : '#64748B',
                        backgroundColor: b.unlocked ? '#FEF9C3' : '#334155',
                      },
                    ]}
                  >
                    {b.unlocked ? (
                      <Image source={pose.img} style={styles.medallionImg} resizeMode="cover" />
                    ) : (
                      <View style={styles.lockedSilhouetteWrap}>
                        <Image
                          source={pose.img}
                          style={styles.silhouetteImg}
                          resizeMode="cover"
                        />
                        <View style={styles.silhouetteTint}>
                          <Text style={styles.centerPadlock}>🔒</Text>
                        </View>
                      </View>
                    )}

                    {b.unlocked ? (
                      <View style={styles.posePropBubble}>
                        <Text style={styles.posePropText}>{pose.propEmoji}</Text>
                      </View>
                    ) : null}
                  </View>
                </View>

                {/* Curved Glossy Title Ribbon overlapping medallion rim */}
                <View
                  style={[
                    styles.nameRibbon,
                    {
                      backgroundColor: b.unlocked ? pose.ribbonColor : '#475569',
                      borderColor: b.unlocked ? '#FDE047' : '#94A3B8',
                    },
                  ]}
                >
                  <Text numberOfLines={2} style={[styles.nameRibbonText, textShadow]}>
                    {b.unlocked ? b.title : b.title}
                  </Text>
                </View>

                <Text style={[styles.bottomTinyStars, textShadow]}>
                  {b.unlocked ? '★★★' : '☆☆☆'}
                </Text>

                {/* Compact Unlock Metadata / Progress Pill */}
                {b.unlocked ? (
                  <View style={{ alignItems: 'center', gap: 5 }}>
                    <View style={styles.earnedPill}>
                      <Text style={styles.earnedPillText}>
                        ✓ +{b.points_value} XP
                        {b.awarded_at ? ` • ${new Date(b.awarded_at).toLocaleDateString()}` : ''}
                      </Text>
                    </View>
                    {achEngine &&
                    achEngine.achievements.some(
                      (a) =>
                        a.achievement_key === `badge:${b.code}` ||
                        (b.code === 'ULTIMATE_DINO_LEGEND' && a.category === 'ultimate_adventure')
                    ) ? (
                      <Pressable
                        accessibilityRole="button"
                        onPress={() => {
                          const target =
                            achEngine.achievements.find((a) => a.achievement_key === `badge:${b.code}`) ||
                            achEngine.achievements.find(
                              (a) => b.code === 'ULTIMATE_DINO_LEGEND' && a.category === 'ultimate_adventure'
                            );
                          if (target) achEngine.openSharePreview(target);
                        }}
                        style={{
                          backgroundColor: '#FACC15',
                          borderRadius: 999,
                          borderWidth: 1.5,
                          borderColor: '#FEF08A',
                          paddingHorizontal: 10,
                          paddingVertical: 4,
                        }}
                      >
                        <Text style={{ fontSize: 11, fontWeight: '900', color: '#451A03' }}>
                          📤 {t('Share Card', 'பகிர்')}
                        </Text>
                      </Pressable>
                    ) : null}
                  </View>
                ) : (
                  <View style={styles.unlockProgressBox}>
                    <Text numberOfLines={2} style={styles.unlockCondText}>
                      {b.unlock_condition} ({b.progress_percent}%)
                    </Text>
                    <View style={styles.miniTrack}>
                      <View style={[styles.miniFill, { width: `${b.progress_percent}%` }]} />
                    </View>
                  </View>
                )}
              </Animated.View>
            );
          })}
        </View>

        {/* Bottom Reference 2 Panels: Wooden Milestone Treasure Track + Badge Collection */}
        <View style={styles.bottomRow}>
          <View style={styles.woodenPanel}>
            <View style={styles.woodTagHeader}>
              <Text style={[styles.woodPanelTitle, textShadow]}>
                🧰 {t('Milestone Rewards (Every 5 Rounds)', 'மைல்கல் புதையல் வெகுமதிகள்')}
              </Text>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={styles.chestsTrackRow}>
                {keyMilestones.map((ms, idx) => (
                  <View key={ms.milestone_round} style={styles.chestStepWrap}>
                    {idx > 0 ? (
                      <View
                        style={[
                          styles.goldConnectorLine,
                          ms.claimed && styles.goldConnectorLit,
                        ]}
                      />
                    ) : null}
                    <View
                      style={[
                        styles.chestPedestal,
                        ms.claimed && styles.chestClaimedPedestal,
                      ]}
                    >
                      <Image
                        source={ADVENTURE_PROPS.chest}
                        style={[styles.chestImg, !ms.claimed && !ms.unlocked && styles.chestDim]}
                        resizeMode="contain"
                      />
                      {ms.claimed ? (
                        <View style={styles.claimedCheck}>
                          <Text style={styles.claimedCheckText}>✓</Text>
                        </View>
                      ) : !ms.unlocked ? (
                        <View style={styles.lockedChestLock}>
                          <Text style={styles.lockedChestLockText}>🔒</Text>
                        </View>
                      ) : null}
                    </View>
                    <Text style={styles.chestLabel}>Round {ms.milestone_round}</Text>
                    <Text style={styles.chestSub}>
                      {ms.is_major_world_reward ? 'Special World' : 'Reward Chest'}
                    </Text>
                    <Text style={styles.chestReward}>
                      +{ms.xp_reward} XP • +{ms.points_reward} Pts
                    </Text>
                  </View>
                ))}
              </View>
            </ScrollView>
          </View>

          <View style={styles.collectionPanel}>
            <View style={styles.collectionHeadPill}>
              <Text style={styles.collectionHeadText}>
                🏅 {t('Badge Collection', 'பதக்கத் தொகுப்பு')}
              </Text>
            </View>
            <Text style={styles.collectionCountText}>
              {unlockedCount} / {totalCount} {t('Unlocked', 'திறக்கப்பட்டது')}
            </Text>
            <View style={styles.collectionBarRow}>
              <View style={styles.collectionTrack}>
                <View style={[styles.collectionFill, { width: `${collectionPct}%` }]} />
              </View>
              <View style={styles.pctCircleBadge}>
                <Text style={styles.pctCircleText}>{collectionPct}%</Text>
              </View>
            </View>
          </View>
        </View>

        {/* Reference 2 Stone & Moss Bottom Dock */}
        <View style={styles.bottomDockBar}>
          <Pressable
            accessibilityRole="button"
            onPress={onBackToMap}
            style={({ pressed }) => [styles.dockPurpleBtn, pressed && { opacity: 0.88 }]}
          >
            <Text style={[styles.dockBtnText, textShadow]}>
              ← {t('Back', 'திரும்பு')}
            </Text>
          </Pressable>

          <View style={styles.dockActiveGoldBtn}>
            <Text style={[styles.dockBtnText, textShadow]}>
              🏆 {t('My Badges', 'என் பதக்கங்கள்')}
            </Text>
          </View>

          <Pressable
            accessibilityRole="button"
            onPress={onOpenProgress}
            style={({ pressed }) => [styles.dockBlueBtn, pressed && { opacity: 0.88 }]}
          >
            <Text style={[styles.dockBtnText, textShadow]}>
              📊 {t('My Progress', 'என் முன்னேற்றம்')}
            </Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            onPress={onOpenShop}
            style={({ pressed }) => [styles.dockAmberBtn, pressed && { opacity: 0.88 }]}
          >
            <Text style={[styles.dockBtnText, textShadow]}>
              🎁 {t('Rewards', 'வெகுமதிகள்')}
            </Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  jungleBackdrop: {
    borderRadius: radii.xl,
    overflow: 'hidden',
    borderWidth: 3,
    borderColor: '#16A34A',
    width: '100%',
    position: 'relative',
    backgroundColor: '#064E3B',
  },
  fullBleedCoverImg: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    height: '100%',
  },
  jungleScrim: {
    backgroundColor: 'rgba(8, 36, 28, 0.56)',
    padding: spacing.md,
    gap: spacing.lg,
  },
  bannerTop: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  bannerMascot: {
    width: 96,
    height: 96,
  },
  bannerCenter: {
    flex: 1,
    minWidth: 210,
    alignItems: 'center',
    gap: 6,
  },
  logoCrestPill: {
    backgroundColor: '#7C3AED',
    borderColor: '#FACC15',
    borderWidth: 2,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 4,
  },
  brandBanner: {
    fontSize: 13,
    fontWeight: '900',
    color: '#FEF08A',
    textAlign: 'center',
  },
  purpleRibbon: {
    backgroundColor: '#6D28D9',
    borderColor: '#FDE047',
    borderWidth: 2.5,
    borderBottomWidth: 5,
    borderRadius: radii.xl,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xs + 4,
    alignItems: 'center',
    gap: 4,
  },
  ribbonTitle: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '900',
  },
  parchmentSub: {
    backgroundColor: '#FEF3C7',
    borderColor: '#D97706',
    borderWidth: 1.5,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 2,
  },
  ribbonSub: {
    color: '#78350F',
    fontSize: 11,
    fontWeight: '900',
  },
  myProgressBoard: {
    backgroundColor: '#78350F',
    borderColor: '#F59E0B',
    borderWidth: 2.5,
    borderBottomWidth: 5,
    borderRadius: radii.lg,
    padding: spacing.sm + 4,
    minWidth: 170,
    alignItems: 'center',
    gap: 5,
  },
  boardHeading: {
    color: '#FEF08A',
    fontSize: 13,
    fontWeight: '900',
  },
  boardTrack: {
    width: 144,
    height: 12,
    backgroundColor: '#4C1D95',
    borderRadius: 6,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: '#FDE047',
  },
  boardFill: {
    height: '100%',
    backgroundColor: '#4ADE80',
  },
  boardCount: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '900',
  },
  badgesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: spacing.md,
  },
  medallionSlot: {
    alignItems: 'center',
    paddingVertical: spacing.xs,
    paddingHorizontal: 6,
    gap: 4,
  },
  medallionWide: {
    width: '18.2%',
    minWidth: 144,
  },
  medallionMobile: {
    width: '46%',
    minWidth: 118,
  },
  topStars: {
    color: '#FACC15',
    fontSize: 15,
    letterSpacing: 3,
    marginBottom: -4,
  },
  topStarsLocked: {
    color: '#94A3B8',
    opacity: 0.75,
  },
  goldOuterRim: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: '#FACC15',
    borderWidth: 3,
    borderColor: '#B45309',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 4,
  },
  lockedOuterRim: {
    backgroundColor: '#64748B',
    borderColor: '#334155',
  },
  medallionRing: {
    width: 82,
    height: 82,
    borderRadius: 41,
    borderWidth: 4,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  medallionImg: {
    width: 72,
    height: 72,
    borderRadius: 36,
  },
  lockedSilhouetteWrap: {
    width: 72,
    height: 72,
    borderRadius: 36,
    overflow: 'hidden',
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  silhouetteImg: {
    width: 72,
    height: 72,
    opacity: 0.22,
  },
  silhouetteTint: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerPadlock: {
    fontSize: 24,
  },
  posePropBubble: {
    position: 'absolute',
    right: -6,
    bottom: -4,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#FEF9C3',
    borderColor: '#D97706',
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  posePropText: {
    fontSize: 14,
  },
  nameRibbon: {
    borderRadius: radii.lg,
    borderWidth: 2,
    borderBottomWidth: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    marginTop: -12,
    width: '94%',
    minHeight: 36,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  nameRibbonText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '900',
    textAlign: 'center',
  },
  bottomTinyStars: {
    color: '#FDE047',
    fontSize: 11,
    letterSpacing: 2,
  },
  earnedPill: {
    backgroundColor: 'rgba(20, 83, 45, 0.90)',
    borderColor: '#4ADE80',
    borderWidth: 1.5,
    borderRadius: radii.pill,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  earnedPillText: {
    color: '#DCFCE7',
    fontSize: 10,
    fontWeight: '800',
  },
  unlockProgressBox: {
    width: '94%',
    backgroundColor: 'rgba(15, 23, 42, 0.74)',
    borderColor: 'rgba(148, 163, 184, 0.45)',
    borderWidth: 1,
    borderRadius: radii.md,
    paddingHorizontal: 8,
    paddingVertical: 5,
    gap: 4,
    alignItems: 'center',
  },
  unlockCondText: {
    color: '#E2E8F0',
    fontSize: 10,
    fontWeight: '700',
    textAlign: 'center',
  },
  miniTrack: {
    width: '100%',
    height: 6,
    borderRadius: 3,
    backgroundColor: '#334155',
    overflow: 'hidden',
  },
  miniFill: {
    height: '100%',
    backgroundColor: '#22C55E',
  },
  bottomRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  woodenPanel: {
    flex: 2,
    minWidth: 260,
    backgroundColor: 'rgba(254, 243, 199, 0.94)',
    borderColor: '#B45309',
    borderWidth: 3,
    borderBottomWidth: 6,
    borderRadius: radii.xl,
    padding: spacing.md,
    gap: spacing.sm,
  },
  woodTagHeader: {
    alignSelf: 'flex-start',
    backgroundColor: '#78350F',
    borderColor: '#FBBF24',
    borderWidth: 2,
    borderRadius: radii.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: 5,
  },
  woodPanelTitle: {
    color: '#FEF9C3',
    fontSize: 14,
    fontWeight: '900',
  },
  chestsTrackRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.xs,
  },
  chestStepWrap: {
    position: 'relative',
    alignItems: 'center',
    minWidth: 110,
    gap: 2,
  },
  goldConnectorLine: {
    position: 'absolute',
    left: -18,
    top: 28,
    width: 24,
    height: 6,
    backgroundColor: '#FDE68A',
    borderRadius: 3,
  },
  goldConnectorLit: {
    backgroundColor: '#22C55E',
  },
  chestPedestal: {
    position: 'relative',
    width: 62,
    height: 62,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chestClaimedPedestal: {
    transform: [{ scale: 1.04 }],
  },
  chestImg: {
    width: 58,
    height: 58,
  },
  chestDim: {
    opacity: 0.72,
  },
  claimedCheck: {
    position: 'absolute',
    right: 0,
    top: 0,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#16A34A',
    borderColor: '#FFFFFF',
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  claimedCheckText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '900',
  },
  lockedChestLock: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    backgroundColor: '#F8FAFC',
    borderColor: '#64748B',
    borderWidth: 1.5,
    borderRadius: 10,
    paddingHorizontal: 3,
  },
  lockedChestLockText: {
    fontSize: 11,
  },
  chestLabel: {
    fontSize: 12,
    fontWeight: '900',
    color: '#78350F',
  },
  chestSub: {
    fontSize: 10,
    fontWeight: '700',
    color: '#92400E',
  },
  chestReward: {
    fontSize: 10,
    fontWeight: '900',
    color: '#047857',
  },
  collectionPanel: {
    flex: 1,
    minWidth: 220,
    backgroundColor: 'rgba(254, 243, 199, 0.94)',
    borderColor: '#B45309',
    borderWidth: 3,
    borderBottomWidth: 6,
    borderRadius: radii.xl,
    padding: spacing.md,
    justifyContent: 'center',
    gap: spacing.sm,
  },
  collectionHeadPill: {
    alignSelf: 'flex-start',
    backgroundColor: '#5B21B6',
    borderColor: '#DDD6FE',
    borderWidth: 1.5,
    borderRadius: radii.pill,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  collectionHeadText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '900',
  },
  collectionCountText: {
    fontSize: 20,
    fontWeight: '900',
    color: '#4C1D95',
  },
  collectionBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  collectionTrack: {
    flex: 1,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#E2E8F0',
    borderColor: '#94A3B8',
    borderWidth: 1.5,
    overflow: 'hidden',
  },
  collectionFill: {
    height: '100%',
    backgroundColor: '#22C55E',
  },
  pctCircleBadge: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#7C3AED',
    borderColor: '#FDE047',
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pctCircleText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '900',
  },
  bottomDockBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: spacing.sm,
    backgroundColor: 'rgba(15, 23, 42, 0.62)',
    borderColor: 'rgba(253, 224, 71, 0.45)',
    borderWidth: 2,
    borderRadius: radii.xl,
    padding: spacing.sm + 2,
  },
  dockPurpleBtn: {
    backgroundColor: '#6D28D9',
    borderColor: '#C4B5FD',
    borderWidth: 2,
    borderBottomWidth: 5,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.lg,
    paddingVertical: 9,
  },
  dockActiveGoldBtn: {
    backgroundColor: '#9333EA',
    borderColor: '#FDE047',
    borderWidth: 2.5,
    borderBottomWidth: 5,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.lg,
    paddingVertical: 9,
  },
  dockBlueBtn: {
    backgroundColor: '#0284C7',
    borderColor: '#BAE6FD',
    borderWidth: 2,
    borderBottomWidth: 5,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.lg,
    paddingVertical: 9,
  },
  dockAmberBtn: {
    backgroundColor: '#D97706',
    borderColor: '#FEF08A',
    borderWidth: 2,
    borderBottomWidth: 5,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.lg,
    paddingVertical: 9,
  },
  dockBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '900',
  },
});
