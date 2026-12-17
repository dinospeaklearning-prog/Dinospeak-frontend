/// <reference path="../assets.d.ts" />
import React, { useEffect, useMemo, useRef, useState } from 'react';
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
import {
  ADVENTURE_PROPS,
  buildTrailGeometry,
  getWorldVisual,
} from './DinoAdventureArtwork';

export interface AdventureWorldSummary {
  world_number: number;
  world_name: string;
  world_theme: string;
  start_round: number;
  end_round: number;
  published_rounds_count: number;
  completed_rounds_count: number;
  total_stars_earned: number;
  max_stars: number;
}

export interface AdventureMapNode {
  round_number: number;
  world_number: number;
  world_name: string;
  world_theme: string;
  title: string;
  activity_type: string;
  status: 'completed' | 'current' | 'locked' | 'unpublished';
  is_published: boolean;
  min_pass_score: number;
  xp_reward: number;
  points_reward: number;
  best_score_percent: number;
  latest_score_percent: number;
  attempts_count: number;
  best_stars: number;
  is_milestone: boolean;
  is_major_world_milestone: boolean;
  milestone_claimed: boolean;
}

export interface AdventureMapData {
  student_id: number;
  student_name: string;
  class_level: number;
  class_label: string;
  grade_band: string;
  total_rounds: number;
  published_rounds_count: number;
  completed_rounds_count: number;
  current_round: number;
  highest_completed_round: number;
  resumable_round: number | null;
  total_xp: number;
  coins_balance: number;
  level: number;
  level_title: string;
  total_stars: number;
  streak_days: number;
  unlocked_badges_count: number;
  total_badges_count: number;
  worlds: AdventureWorldSummary[];
  rounds: AdventureMapNode[];
}

export interface DinoAdventureMapViewProps {
  mapData: AdventureMapData;
  animationsEnabled: boolean;
  onSelectRound: (node: AdventureMapNode) => void;
  onOpenBadges: () => void;
}

const LANE_XPCTS = [24, 52, 74, 52, 24, 50, 74, 52, 26, 50];
const LANE_XPCTS_MOBILE = [18, 42, 60, 42, 18, 42, 60, 42, 20, 42];
const STEP_HEIGHT = 104;
const WORLD_TOP_PAD = 30;

export function DinoAdventureMapView({
  mapData,
  animationsEnabled,
  onSelectRound,
  onOpenBadges,
}: DinoAdventureMapViewProps) {
  const { isMobile, width } = useResponsive();
  const { t } = useLanguage();
  const [selectedWorld, setSelectedWorld] = useState<number>(
    Math.min(10, Math.max(1, Math.ceil(mapData.current_round / 10)))
  );
  const [mapNotice, setMapNotice] = useState<string | null>(null);
  const mapScrollRef = useRef<{
    scrollTo: (opts: { y: number; animated?: boolean }) => void;
  } | null>(null);
  const worldOffsetsRef = useRef<Record<number, number>>({});
  const didAutoScrollRef = useRef(false);

  const pulseAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!animationsEnabled) {
      pulseAnim.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1, duration: 820, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 0, duration: 820, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [animationsEnabled, pulseAnim]);

  const dinoBounceY = pulseAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -10],
  });
  const glowScale = pulseAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.07],
  });

  useEffect(() => {
    const targetWorld = Math.min(10, Math.max(1, Math.ceil(mapData.current_round / 10)));
    setSelectedWorld(targetWorld);
    if (!didAutoScrollRef.current) {
      const y = worldOffsetsRef.current[targetWorld];
      if (typeof y === 'number' && mapScrollRef.current) {
        didAutoScrollRef.current = true;
        setTimeout(() => {
          mapScrollRef.current?.scrollTo({ y: Math.max(0, y - 12), animated: true });
        }, 120);
      }
    }
  }, [mapData.current_round]);

  function handleWorldLayout(worldNum: number, y: number) {
    worldOffsetsRef.current[worldNum] = y;
    const targetWorld = Math.min(10, Math.max(1, Math.ceil(mapData.current_round / 10)));
    if (!didAutoScrollRef.current && worldNum === targetWorld && mapScrollRef.current) {
      didAutoScrollRef.current = true;
      setTimeout(() => {
        mapScrollRef.current?.scrollTo({ y: Math.max(0, y - 12), animated: true });
      }, 150);
    }
  }

  function scrollToWorld(worldNum: number) {
    setSelectedWorld(worldNum);
    const y = worldOffsetsRef.current[worldNum];
    if (typeof y === 'number' && mapScrollRef.current) {
      mapScrollRef.current.scrollTo({ y: Math.max(0, y - 10), animated: true });
    }
  }

  function handleNodeTap(node: AdventureMapNode) {
    setMapNotice(null);
    if (!node.is_published || node.status === 'unpublished') {
      setMapNotice(
        t(
          `Round ${node.round_number} (${node.title}) in ${node.world_name} is Coming Soon!`,
          `${node.world_name}-இல் சுற்று ${node.round_number} (${node.title}) விரைவில் வரும்!`
        )
      );
      return;
    }
    if (node.status === 'locked') {
      setMapNotice(
        t(
          `Round ${node.round_number} is locked! Complete Round ${mapData.current_round} first to unlock this stone.`,
          `சுற்று ${node.round_number} பூட்டப்பட்டுள்ளது! முதலில் சுற்று ${mapData.current_round}-ஐ முடிக்கவும்.`
        )
      );
      return;
    }
    onSelectRound(node);
  }

  const roundsByWorld = useMemo(() => {
    const map = new Map<number, AdventureMapNode[]>();
    for (const node of mapData.rounds) {
      const arr = map.get(node.world_number) ?? [];
      arr.push(node);
      map.set(node.world_number, arr);
    }
    return map;
  }, [mapData.rounds]);

  const completionPct = Math.round(
    (mapData.completed_rounds_count / Math.max(1, mapData.total_rounds)) * 100
  );

  const stageMaxW = Math.min(width - (isMobile ? 28 : 64), 920);
  const webShadowStrong =
    Platform.OS === 'web'
      ? ({ boxShadow: '0 8px 20px rgba(0, 0, 0, 0.34)' } as object)
      : {};
  const textOutline =
    Platform.OS === 'web'
      ? ({ textShadow: '0 2px 4px rgba(0, 0, 0, 0.8)' } as object)
      : {};

  return (
    <View style={styles.container}>
      {/* Illustrated Jungle Adventure Command Banner */}
      <View style={[styles.heroBanner, webShadowStrong]}>
        <Image
          source={ADVENTURE_PROPS.celebrationBg}
          style={styles.fullBleedImg}
          resizeMode="cover"
        />
        <View style={styles.heroScrim}>
          <View style={styles.heroTopRow}>
            <View style={styles.heroLeft}>
              <Animated.Image
                source={ADVENTURE_PROPS.dinoBuddy}
                style={[
                  styles.heroDino,
                  animationsEnabled ? { transform: [{ translateY: dinoBounceY }] } : undefined,
                ]}
                resizeMode="contain"
              />
              <View style={styles.heroTitleCol}>
                <View style={styles.woodTitlePlaque}>
                  <Text style={styles.woodTitleText}>
                    🗺️ {t('Dino Adventure World', 'டைனோ சாகச உலகம்')}
                  </Text>
                </View>
                <Text style={[styles.heroGreeting, textOutline]}>
                  {t(
                    `${mapData.student_name} • Class ${mapData.class_level} (Grades ${mapData.grade_band})`,
                    `${mapData.student_name} • வகுப்பு ${mapData.class_level}`
                  )}
                </Text>
                <View style={styles.heroStatsStrip}>
                  <View style={styles.glassStatPill}>
                    <Text style={styles.glassStatText}>
                      ⭐ {mapData.total_stars} {t('Stars', 'நட்சத்திரங்கள்')}
                    </Text>
                  </View>
                  <View style={styles.glassStatPill}>
                    <Text style={styles.glassStatText}>
                      🎯 {mapData.completed_rounds_count}/{mapData.total_rounds} ({completionPct}%)
                    </Text>
                  </View>
                  <View style={styles.glassStatPill}>
                    <Text style={styles.glassStatText}>
                      🔥 {t('Current', 'தற்போது')}: R{mapData.current_round}
                    </Text>
                  </View>
                </View>
              </View>
            </View>

            <View style={styles.heroActionsCol}>
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  const targetNum = mapData.resumable_round ?? mapData.current_round;
                  const found = mapData.rounds.find((r) => r.round_number === targetNum);
                  if (found) handleNodeTap(found);
                }}
                style={({ pressed }) => [
                  styles.glossyGreenBtn,
                  pressed && { transform: [{ scale: 0.96 }] },
                ]}
              >
                <Text style={[styles.glossyBtnText, textOutline]}>
                  ▶{' '}
                  {mapData.resumable_round
                    ? t(`Resume R${mapData.resumable_round}`, `தொடர் R${mapData.resumable_round}`)
                    : t(`Play Round ${mapData.current_round}`, `சுற்று ${mapData.current_round}`)}
                </Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                onPress={onOpenBadges}
                style={({ pressed }) => [
                  styles.glossyPurpleBtn,
                  pressed && { transform: [{ scale: 0.96 }] },
                ]}
              >
                <Text style={[styles.glossyBtnText, textOutline]}>
                  🏆 {t('Badges', 'பதக்கங்கள்')} ({mapData.unlocked_badges_count}/
                  {mapData.total_badges_count})
                </Text>
              </Pressable>
            </View>
          </View>

          {/* 10 Adventure World Visual Portal Selector */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.worldsStrip}
          >
            {mapData.worlds.map((w) => {
              const vis = getWorldVisual(w.world_theme);
              const active = selectedWorld === w.world_number;
              const isLockedWorld = w.published_rounds_count === 0;
              return (
                <Pressable
                  key={w.world_number}
                  accessibilityRole="button"
                  onPress={() => scrollToWorld(w.world_number)}
                  style={[
                    styles.worldPortalPill,
                    { borderColor: active ? '#FDE047' : vis.border },
                    active && styles.worldPortalActive,
                  ]}
                >
                  <Image source={vis.image} style={styles.worldThumb} resizeMode="cover" />
                  <View style={styles.worldPortalTextCol}>
                    <Text numberOfLines={1} style={styles.worldPortalName}>
                      {w.world_number}. {w.world_name}
                    </Text>
                    <Text numberOfLines={1} style={styles.worldPortalMeta}>
                      {isLockedWorld
                        ? `🔒 ${w.start_round}–${w.end_round}`
                        : `⭐ ${w.total_stars_earned}/${w.max_stars} • ${w.start_round}–${w.end_round}`}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      </View>

      {mapNotice ? (
        <View style={styles.noticeWoodBanner}>
          <Text style={styles.noticeWoodText}>🦕 {mapNotice}</Text>
        </View>
      ) : null}

      {/* Scrollable 10-World Winding Stepping-Stone Canvas */}
      <ScrollView
        ref={mapScrollRef as never}
        style={styles.mapViewport}
        contentContainerStyle={styles.mapViewportContent}
        showsVerticalScrollIndicator
      >
        {mapData.worlds.map((world) => {
          const vis = getWorldVisual(world.world_theme);
          const worldRounds = roundsByWorld.get(world.world_number) ?? [];
          const hasUnpublishedOnly = world.published_rounds_count === 0;
          const worldCanvasH = Math.max(320, worldRounds.length * STEP_HEIGHT + WORLD_TOP_PAD * 2);

          const activeLanes = isMobile ? LANE_XPCTS_MOBILE : LANE_XPCTS;
          const trailPts = worldRounds.map((_, idx) => ({
            xPct: activeLanes[idx % activeLanes.length],
            y: WORLD_TOP_PAD + idx * STEP_HEIGHT + 44,
          }));
          const trailGeo = buildTrailGeometry(trailPts, worldCanvasH, 400);

          return (
            <View
              key={world.world_number}
              onLayout={(e) => handleWorldLayout(world.world_number, e.nativeEvent.layout.y)}
              style={[styles.worldSceneFrame, { borderColor: vis.border, backgroundColor: vis.bgTint }]}
            >
              <Image
                source={vis.image}
                style={styles.fullBleedImg}
                resizeMode="cover"
              />
              {/* Atmospheric Scrim so stepping stones & golden paths gleam crisply */}
              <View style={[styles.worldScrimLayer, { backgroundColor: vis.scrim }]}>
                {/* Ornate Jungle Wooden World Entrance Banner */}
                <View style={styles.worldGateTopBar}>
                  <View style={[styles.worldCrestRibbon, { backgroundColor: vis.bannerBg, borderColor: vis.accent }]}>
                    <Text style={[styles.worldCrestTitle, textOutline]}>
                      World {world.world_number}: {world.world_name}
                    </Text>
                    <Text style={styles.worldCrestSub}>
                      {vis.badgeLabel} • Rounds {world.start_round}–{world.end_round}
                    </Text>
                  </View>

                  <View style={styles.worldStatusPills}>
                    <View style={styles.goldStarPill}>
                      <Text style={styles.goldStarPillText}>
                        ★ {world.total_stars_earned}/{world.max_stars}
                      </Text>
                    </View>
                    {hasUnpublishedOnly ? (
                      <View style={styles.comingSoonBannerPill}>
                        <Text style={styles.comingSoonBannerText}>🔒 Coming Soon</Text>
                      </View>
                    ) : null}
                  </View>
                </View>

                {/* Winding SVG Golden Path + Dimensional 3D Circular Stepping Stones */}
                <View style={[styles.trailStage, { height: worldCanvasH }]}>
                  {Platform.OS === 'web' && trailGeo.pathD ? (
                    <View pointerEvents="none" style={styles.trailSvgOverlay}>
                      {React.createElement(
                        'svg',
                        {
                          viewBox: `0 0 ${trailGeo.viewBoxWidth} ${trailGeo.viewBoxHeight}`,
                          preserveAspectRatio: 'none',
                          style: { width: '100%', height: '100%', display: 'block' },
                        },
                        React.createElement('path', {
                          d: trailGeo.pathD,
                          fill: 'none',
                          stroke: 'rgba(15,23,42,0.34)',
                          strokeWidth: 46,
                          strokeLinecap: 'round',
                          strokeLinejoin: 'round',
                        }),
                        React.createElement('path', {
                          d: trailGeo.pathD,
                          fill: 'none',
                          stroke: vis.pathStroke,
                          strokeWidth: 38,
                          strokeLinecap: 'round',
                          strokeLinejoin: 'round',
                        }),
                        React.createElement('path', {
                          d: trailGeo.pathD,
                          fill: 'none',
                          stroke: vis.pathFill,
                          strokeWidth: 28,
                          strokeLinecap: 'round',
                          strokeLinejoin: 'round',
                        }),
                        React.createElement('path', {
                          d: trailGeo.pathD,
                          fill: 'none',
                          stroke: '#FFFBEB',
                          strokeWidth: 9,
                          strokeLinecap: 'round',
                          strokeLinejoin: 'round',
                          opacity: 0.55,
                        }),
                        ...trailGeo.paws.map((pw, pIdx) =>
                          React.createElement('circle', {
                            key: pIdx,
                            cx: pw.cx,
                            cy: pw.cy,
                            r: 4,
                            fill: vis.pathStroke,
                            opacity: 0.35,
                          })
                        )
                      )}
                    </View>
                  ) : null}

                  {worldRounds.map((node, idx) => {
                    const xPct = activeLanes[idx % activeLanes.length];
                    const topY = WORLD_TOP_PAD + idx * STEP_HEIGHT;
                    const isCurrent = node.status === 'current';
                    const isDone = node.status === 'completed';
                    const isLocked = node.status === 'locked';
                    const isUnpub = node.status === 'unpublished';
                    const isBossGate = node.round_number % 10 === 0;
                    const stoneWidth = isBossGate ? 92 : 82;
                    const stoneLeftPct = `${Math.max(8, Math.min(78, xPct - 10))}%` as const;

                    return (
                      <View
                        key={node.round_number}
                        style={[
                          styles.stoneSlotWrap,
                          {
                            top: topY,
                            left: isMobile ? `${Math.max(4, Math.min(52, xPct - 14))}%` : stoneLeftPct,
                            maxWidth: isMobile ? 168 : Math.min(240, stageMaxW - 24),
                          },
                        ]}
                      >
                        <View style={styles.stoneVisualRow}>
                          {/* Official DinoSpeak Buddy standing right beside Current Stone */}
                          {isCurrent ? (
                            <Animated.View
                              style={[
                                styles.dinoCompanionBox,
                                animationsEnabled
                                  ? { transform: [{ translateY: dinoBounceY }] }
                                  : undefined,
                              ]}
                            >
                              <View style={styles.playTagRibbon}>
                                <Text style={styles.playTagText}>PLAY!</Text>
                              </View>
                              <Image
                                source={ADVENTURE_PROPS.dinoBuddy}
                                style={styles.dinoCompanionImg}
                                resizeMode="contain"
                              />
                            </Animated.View>
                          ) : null}

                          {/* Milestone Open Treasure Chest prop beside every 5th stone */}
                          {node.is_milestone && !isBossGate ? (
                            <Image
                              source={ADVENTURE_PROPS.chest}
                              style={[
                                styles.chestPropImg,
                                !isDone && !isCurrent && styles.chestDimmed,
                              ]}
                              resizeMode="contain"
                            />
                          ) : null}

                          {/* Ornate Temple Arch Frame for World Finale Gate (10, 20, ... 100) */}
                          <View style={isBossGate ? styles.templeGateArch : undefined}>
                            {isBossGate ? (
                              <View
                                style={[
                                  styles.gateGemCrown,
                                  { backgroundColor: vis.gemColor },
                                ]}
                              >
                                <Text style={styles.gateGemIcon}>💎</Text>
                              </View>
                            ) : null}

                            <Animated.View
                              style={
                                isCurrent && animationsEnabled
                                  ? { transform: [{ scale: glowScale }] }
                                  : undefined
                              }
                            >
                              <Pressable
                                accessibilityRole="button"
                                accessibilityLabel={`Round ${node.round_number}: ${node.title}`}
                                onPress={() => handleNodeTap(node)}
                                style={({ pressed }) => [
                                  styles.stone3D,
                                  { width: stoneWidth },
                                  isDone && styles.stoneCompleted,
                                  isCurrent && styles.stoneCurrent,
                                  isLocked && styles.stoneLocked,
                                  isUnpub && styles.stoneUnpub,
                                  pressed && { transform: [{ translateY: 3 }, { scale: 0.96 }] },
                                ]}
                              >
                                {/* Glossy 3D top sheen oval */}
                                <View
                                  style={[
                                    styles.stoneSheen,
                                    (isLocked || isUnpub) && styles.stoneSheenRock,
                                  ]}
                                />

                                <Text
                                  style={[
                                    styles.stoneNum,
                                    textOutline,
                                    (isLocked || isUnpub) && styles.stoneNumRock,
                                  ]}
                                >
                                  {node.round_number}
                                </Text>

                                {isLocked || isUnpub ? (
                                  <View style={styles.padlockPlate}>
                                    <Text style={styles.padlockEmoji}>🔒</Text>
                                  </View>
                                ) : isCurrent ? (
                                  <View style={styles.currentFlamePill}>
                                    <Text style={styles.currentFlameText}>
                                      {node.attempts_count > 0 ? 'RESUME' : 'GO!'}
                                    </Text>
                                  </View>
                                ) : null}
                              </Pressable>
                            </Animated.View>

                            {/* 3 Protruding Golden Stars under Completed Stones */}
                            {isDone ? (
                              <View style={styles.starsArcRow}>
                                {[1, 2, 3].map((idxStar) => (
                                  <Text
                                    key={idxStar}
                                    style={[
                                      styles.starGemText,
                                      idxStar <= node.best_stars
                                        ? styles.starGemLit
                                        : styles.starGemDim,
                                      textOutline,
                                    ]}
                                  >
                                    ★
                                  </Text>
                                ))}
                              </View>
                            ) : null}
                          </View>

                          {isBossGate ? (
                            <Image
                              source={ADVENTURE_PROPS.chest}
                              style={[
                                styles.chestPropImg,
                                !isDone && !isCurrent && styles.chestDimmed,
                              ]}
                              resizeMode="contain"
                            />
                          ) : null}
                        </View>

                        {/* Compact Floating Wooden/Stone Label Pill */}
                        <View
                          style={[
                            styles.stoneTooltipPill,
                            isCurrent && styles.stoneTooltipCurrent,
                            isUnpub && styles.stoneTooltipUnpub,
                          ]}
                        >
                          <Text numberOfLines={1} style={styles.stoneTooltipTitle}>
                            {node.title}
                          </Text>
                          <Text numberOfLines={1} style={styles.stoneTooltipSub}>
                            {isDone
                              ? `★ ${node.best_score_percent}% • Replay`
                              : isCurrent
                              ? `+${node.xp_reward} XP • +${node.points_reward} Pts`
                              : isUnpub
                              ? 'Coming Soon'
                              : isBossGate
                              ? 'World Boss Gate'
                              : node.is_milestone
                              ? 'Milestone Chest'
                              : 'Locked'}
                          </Text>
                        </View>
                      </View>
                    );
                  })}
                </View>
              </View>
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.md,
    width: '100%',
  },
  heroBanner: {
    borderRadius: radii.xl,
    overflow: 'hidden',
    borderWidth: 3,
    borderColor: '#16A34A',
    position: 'relative',
  },
  fullBleedImg: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    height: '100%',
  },
  heroScrim: {
    backgroundColor: 'rgba(6, 40, 24, 0.56)',
    padding: spacing.md,
    gap: spacing.md,
  },
  heroTopRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.md,
  },
  heroLeft: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.sm + 4,
    flex: 1,
    minWidth: 240,
  },
  heroDino: {
    width: 82,
    height: 82,
  },
  heroTitleCol: {
    flex: 1,
    minWidth: 190,
    gap: 6,
  },
  woodTitlePlaque: {
    alignSelf: 'flex-start',
    backgroundColor: '#92400E',
    borderColor: '#FDE047',
    borderWidth: 2,
    borderBottomWidth: 4,
    borderRadius: radii.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: 5,
  },
  woodTitleText: {
    color: '#FEF9C3',
    fontSize: 18,
    fontWeight: '900',
  },
  heroGreeting: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  heroStatsStrip: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  glassStatPill: {
    backgroundColor: 'rgba(15, 23, 42, 0.62)',
    borderColor: 'rgba(253, 224, 71, 0.55)',
    borderWidth: 1.5,
    borderRadius: radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  glassStatText: {
    color: '#FEF9C3',
    fontSize: 12,
    fontWeight: '800',
  },
  heroActionsCol: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  glossyGreenBtn: {
    backgroundColor: '#16A34A',
    borderColor: '#86EFAC',
    borderWidth: 2,
    borderBottomWidth: 5,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.lg,
    paddingVertical: 11,
  },
  glossyPurpleBtn: {
    backgroundColor: '#7C3AED',
    borderColor: '#DDD6FE',
    borderWidth: 2,
    borderBottomWidth: 5,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.lg,
    paddingVertical: 11,
  },
  glossyBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '900',
  },
  worldsStrip: {
    gap: spacing.sm,
    paddingVertical: 2,
  },
  worldPortalPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
    borderWidth: 2,
    borderRadius: radii.lg,
    padding: 6,
    paddingRight: 12,
    maxWidth: 210,
  },
  worldPortalActive: {
    backgroundColor: 'rgba(88, 28, 135, 0.88)',
    borderWidth: 2.5,
  },
  worldThumb: {
    width: 44,
    height: 36,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.45)',
  },
  worldPortalTextCol: {
    flex: 1,
    minWidth: 0,
  },
  worldPortalName: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '900',
  },
  worldPortalMeta: {
    color: '#FDE68A',
    fontSize: 10,
    fontWeight: '700',
  },
  noticeWoodBanner: {
    backgroundColor: '#78350F',
    borderColor: '#FBBF24',
    borderWidth: 2,
    borderRadius: radii.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
  },
  noticeWoodText: {
    color: '#FEF3C7',
    fontSize: 13,
    fontWeight: '800',
  },
  mapViewport: {
    maxHeight: 740,
    borderRadius: radii.xl,
    borderWidth: 3,
    borderColor: '#15803D',
    backgroundColor: '#064E3B',
  },
  mapViewportContent: {
    padding: spacing.sm,
    gap: spacing.lg,
  },
  worldSceneFrame: {
    borderRadius: radii.xl,
    overflow: 'hidden',
    borderWidth: 3,
    position: 'relative',
  },
  worldScrimLayer: {
    padding: spacing.md,
    gap: spacing.sm,
  },
  worldGateTopBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
  },
  worldCrestRibbon: {
    borderRadius: radii.xl,
    borderWidth: 2.5,
    borderBottomWidth: 5,
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
  },
  worldCrestTitle: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '900',
  },
  worldCrestSub: {
    color: '#FEF08A',
    fontSize: 12,
    fontWeight: '700',
  },
  worldStatusPills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  goldStarPill: {
    backgroundColor: 'rgba(120, 53, 15, 0.90)',
    borderColor: '#FACC15',
    borderWidth: 2,
    borderRadius: radii.pill,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  goldStarPillText: {
    color: '#FEF08A',
    fontSize: 12,
    fontWeight: '900',
  },
  comingSoonBannerPill: {
    backgroundColor: 'rgba(76, 29, 149, 0.90)',
    borderColor: '#DDD6FE',
    borderWidth: 2,
    borderRadius: radii.pill,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  comingSoonBannerText: {
    color: '#F5F3FF',
    fontSize: 12,
    fontWeight: '900',
  },
  trailStage: {
    position: 'relative',
    width: '100%',
  },
  trailSvgOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    height: '100%',
  },
  stoneSlotWrap: {
    position: 'absolute',
    alignItems: 'center',
    zIndex: 4,
  },
  stoneVisualRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  dinoCompanionBox: {
    alignItems: 'center',
    marginRight: 2,
  },
  playTagRibbon: {
    backgroundColor: '#7C3AED',
    borderColor: '#FDE047',
    borderWidth: 1.5,
    borderRadius: radii.pill,
    paddingHorizontal: 8,
    paddingVertical: 2,
    marginBottom: -4,
    zIndex: 2,
  },
  playTagText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  dinoCompanionImg: {
    width: 66,
    height: 66,
  },
  chestPropImg: {
    width: 48,
    height: 48,
  },
  chestDimmed: {
    opacity: 0.78,
  },
  templeGateArch: {
    alignItems: 'center',
    backgroundColor: 'rgba(217, 119, 6, 0.36)',
    borderColor: '#FDE047',
    borderWidth: 3,
    borderTopLeftRadius: 54,
    borderTopRightRadius: 54,
    borderBottomLeftRadius: 14,
    borderBottomRightRadius: 14,
    paddingHorizontal: 12,
    paddingTop: 6,
    paddingBottom: 8,
  },
  gateGemCrown: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  gateGemIcon: {
    fontSize: 13,
  },
  stone3D: {
    height: 66,
    borderRadius: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderBottomWidth: 9,
    overflow: 'visible',
    position: 'relative',
  },
  stoneCompleted: {
    backgroundColor: '#4ADE80',
    borderColor: '#15803D',
  },
  stoneCurrent: {
    backgroundColor: '#FACC15',
    borderColor: '#B45309',
    shadowColor: '#FDE047',
    shadowRadius: 16,
    shadowOpacity: 0.95,
    elevation: 8,
  },
  stoneLocked: {
    backgroundColor: '#94A3B8',
    borderColor: '#475569',
  },
  stoneUnpub: {
    backgroundColor: '#64748B',
    borderColor: '#334155',
    opacity: 0.92,
  },
  stoneSheen: {
    position: 'absolute',
    top: 5,
    width: '62%',
    height: 14,
    borderRadius: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.48)',
  },
  stoneSheenRock: {
    backgroundColor: 'rgba(255, 255, 255, 0.24)',
  },
  stoneNum: {
    fontSize: 23,
    fontWeight: '900',
    color: '#FFFFFF',
    lineHeight: 26,
  },
  stoneNumRock: {
    color: '#F8FAFC',
    fontSize: 20,
  },
  padlockPlate: {
    position: 'absolute',
    bottom: -10,
    backgroundColor: '#F8FAFC',
    borderColor: '#475569',
    borderWidth: 2,
    borderRadius: 12,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  padlockEmoji: {
    fontSize: 11,
  },
  currentFlamePill: {
    position: 'absolute',
    bottom: -10,
    backgroundColor: '#16A34A',
    borderColor: '#FFFFFF',
    borderWidth: 2,
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 1,
  },
  currentFlameText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '900',
  },
  starsArcRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 2,
    marginTop: -12,
  },
  starGemText: {
    fontSize: 18,
  },
  starGemLit: {
    color: '#FACC15',
  },
  starGemDim: {
    color: '#475569',
  },
  stoneTooltipPill: {
    marginTop: 6,
    backgroundColor: 'rgba(15, 23, 42, 0.78)',
    borderColor: 'rgba(255, 255, 255, 0.35)',
    borderWidth: 1.5,
    borderRadius: radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 3,
    alignItems: 'center',
    maxWidth: 185,
  },
  stoneTooltipCurrent: {
    backgroundColor: 'rgba(120, 53, 15, 0.92)',
    borderColor: '#FDE047',
  },
  stoneTooltipUnpub: {
    backgroundColor: 'rgba(51, 65, 85, 0.88)',
    borderColor: '#A78BFA',
  },
  stoneTooltipTitle: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  stoneTooltipSub: {
    color: '#FDE68A',
    fontSize: 10,
    fontWeight: '700',
  },
});
