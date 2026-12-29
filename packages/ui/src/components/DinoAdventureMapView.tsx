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
import { useAchievementEngine } from './achievements/DinoAchievementContext';
import { AdventureBadgeItem, AdventureMilestoneItem } from './DinoAdventureBadgesView';
import {
  ADVENTURE_PROPS,
  buildTrailGeometry,
  getWorldVisual,
} from './DinoAdventureArtwork';
import { svgToDataUri } from './fun_zone/FunZoneShared';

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
  badges?: AdventureBadgeItem[];
  milestones?: AdventureMilestoneItem[];
}

export interface DinoAdventureMapViewProps {
  mapData: AdventureMapData;
  animationsEnabled: boolean;
  onSelectRound: (node: AdventureMapNode) => void;
  onOpenBadges: () => void;
  scrollToMapY?: (localY: number) => void;
  parentScrollY?: number;
  syncing?: boolean;
  errorMessage?: string | null;
  onRetryLoad?: () => void;
}

const LANE_XPCTS_DESKTOP = [24, 52, 74, 52, 24, 50, 74, 52, 26, 50];
const LANE_XPCTS_MOBILE = [26, 35, 42, 35, 26, 35, 42, 35, 26, 36];

const WORLD_EMBLEM_BY_THEME: Record<string, string> = {
  forest: '🌳',
  waterfall: '💎',
  crystal: '🔮',
  rainbow: '🌈',
  island: '🏝️',
  desert: '🏜️',
  snow: '❄️',
  volcano: '🌋',
  sky: '☁️',
  castle: '🏰',
};

const LEAF_CLUSTER_LEFT_URI = svgToDataUri(
  `<svg xmlns="http://www.w3.org/2000/svg" width="52" height="44" viewBox="0 0 52 44">
    <path d="M44 34 C24 34, 8 24, 4 10 C18 8, 34 16, 44 34 Z" fill="#22C55E" stroke="#14532D" stroke-width="2"/>
    <path d="M46 28 C34 16, 22 6, 18 2 C32 4, 42 14, 46 28 Z" fill="#4ADE80" stroke="#15803D" stroke-width="1.8"/>
    <path d="M40 36 C28 38, 16 36, 10 30 C20 26, 32 28, 40 36 Z" fill="#16A34A" stroke="#14532D" stroke-width="1.5"/>
  </svg>`
);

const LEAF_CLUSTER_RIGHT_URI = svgToDataUri(
  `<svg xmlns="http://www.w3.org/2000/svg" width="52" height="44" viewBox="0 0 52 44">
    <path d="M8 34 C28 34, 44 24, 48 10 C34 8, 18 16, 8 34 Z" fill="#22C55E" stroke="#14532D" stroke-width="2"/>
    <path d="M6 28 C18 16, 30 6, 34 2 C20 4, 10 14, 6 28 Z" fill="#4ADE80" stroke="#15803D" stroke-width="1.8"/>
    <path d="M12 36 C24 38, 36 36, 42 30 C32 26, 20 28, 12 36 Z" fill="#16A34A" stroke="#14532D" stroke-width="1.5"/>
  </svg>`
);

function prefersReducedMotion(): boolean {
  if (Platform.OS === 'web' && typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }
  return false;
}

export function DinoAdventureMapView({
  mapData,
  animationsEnabled,
  onSelectRound,
  onOpenBadges,
  scrollToMapY,
  parentScrollY = 0,
  syncing = false,
  errorMessage = null,
  onRetryLoad,
}: DinoAdventureMapViewProps) {
  const { isMobile, width } = useResponsive();
  const { t } = useLanguage();
  const achEngine = useAchievementEngine();

  const initialWorld = Math.min(
    Math.max(1, mapData.worlds.length || 10),
    Math.max(1, Math.ceil((mapData.current_round || 1) / 10)),
  );
  const [selectedWorld, setSelectedWorld] = useState<number>(initialWorld);
  const [mapNotice, setMapNotice] = useState<string | null>(null);
  const [carouselScrollX, setCarouselScrollX] = useState(0);
  const [measuredCarouselW, setMeasuredCarouselW] = useState<number>(0);
  const [measuredTrailWidth, setMeasuredTrailWidth] = useState<number>(0);
  const [hydratedWorlds, setHydratedWorlds] = useState<Record<number, boolean>>(() => ({
    1: true,
    2: true,
    3: true,
    [initialWorld]: true,
  }));

  const worldOffsetsRef = useRef<Record<number, number>>({});
  const scrollSyncLockUntilRef = useRef<number>(0);
  const carouselRef = useRef<{
    scrollTo: (opts: { x: number; animated?: boolean }) => void;
  } | null>(null);
  const pulseAnim = useRef(new Animated.Value(0)).current;
  const heroVisible = parentScrollY < 720;
  const shouldAnimate = animationsEnabled && heroVisible && !prefersReducedMotion();

  useEffect(() => {
    setSelectedWorld((prev) => {
      const target = Math.min(
        Math.max(1, mapData.worlds.length || 10),
        Math.max(1, Math.ceil((mapData.current_round || 1) / 10)),
      );
      return prev >= 1 && prev <= 10 ? target : target;
    });
  }, [mapData.current_round, mapData.worlds.length]);

  useEffect(() => {
    const remaining = mapData.worlds
      .map((w) => w.world_number)
      .filter((num) => !hydratedWorlds[num]);
    if (remaining.length === 0) return;
    const timer = setTimeout(() => {
      setHydratedWorlds((prev) => {
        const next = { ...prev };
        remaining.slice(0, 3).forEach((n) => {
          next[n] = true;
        });
        return next;
      });
    }, 90);
    return () => clearTimeout(timer);
  }, [mapData.worlds, hydratedWorlds]);

  useEffect(() => {
    if (Date.now() < scrollSyncLockUntilRef.current) return;
    const entries = Object.entries(worldOffsetsRef.current)
      .map(([k, y]) => ({ num: Number(k), y }))
      .sort((a, b) => a.num - b.num);
    if (entries.length === 0) return;
    const focusY = parentScrollY + 260;
    let activeNum = entries[0].num;
    for (const item of entries) {
      if (focusY >= item.y) {
        activeNum = item.num;
      }
    }
    setSelectedWorld((prev) => (prev === activeNum ? prev : activeNum));
  }, [parentScrollY]);

  useEffect(() => {
    if (!shouldAnimate) {
      pulseAnim.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1, duration: 1100, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 0, duration: 1100, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [shouldAnimate, pulseAnim]);

  const dinoFloatY = pulseAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -5],
  });
  const glowScale = pulseAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.06],
  });

  // Responsive metrics for banner, world carousel & path layout
  const isVeryNarrow = width < 360;
  const isCompactPhone = width < 768;
  const outerContentWidth = Math.min(width - (isCompactPhone ? 16 : 32), 1040);
  const carouselViewportW =
    measuredCarouselW > 120 ? measuredCarouselW : Math.max(210, outerContentWidth - 96);

  const worldCardWidth = useMemo(() => {
    if (!isCompactPhone) {
      const targetCols = outerContentWidth >= 900 ? 5 : 4;
      return Math.max(118, Math.min(162, Math.floor((carouselViewportW - (targetCols - 1) * 10 - 6) / targetCols)));
    }
    if (width < 365) {
      return Math.max(92, Math.floor((carouselViewportW - 10) / 2));
    }
    return Math.max(82, Math.floor((carouselViewportW - 18) / 3));
  }, [isCompactPhone, outerContentWidth, carouselViewportW, width]);

  const worldCardStep = worldCardWidth + 8;

  // Auto-position selected world cleanly inside carousel viewport
  useEffect(() => {
    const idx = Math.max(0, mapData.worlds.findIndex((w) => w.world_number === selectedWorld));
    const targetX = Math.max(0, idx * worldCardStep - Math.max(0, (carouselViewportW - worldCardWidth) / 2));
    setCarouselScrollX(targetX);
    const timer = setTimeout(() => {
      carouselRef.current?.scrollTo({ x: targetX, animated: true });
    }, 60);
    return () => clearTimeout(timer);
  }, [selectedWorld, worldCardStep, carouselViewportW, worldCardWidth, mapData.worlds]);

  function shiftCarousel(direction: -1 | 1) {
    const maxOffset = Math.max(0, mapData.worlds.length * worldCardStep - carouselViewportW);
    const stepDelta = Math.max(worldCardStep, Math.floor(carouselViewportW * 0.72));
    const nextX = Math.max(0, Math.min(maxOffset, carouselScrollX + direction * stepDelta));
    setCarouselScrollX(nextX);
    carouselRef.current?.scrollTo({ x: nextX, animated: true });
  }

  function handleSelectWorldCard(worldNum: number) {
    setMapNotice(null);
    scrollSyncLockUntilRef.current = Date.now() + 750;
    setSelectedWorld(worldNum);
    setHydratedWorlds((prev) => ({
      ...prev,
      [Math.max(1, worldNum - 1)]: true,
      [worldNum]: true,
      [Math.min(10, worldNum + 1)]: true,
    }));
    const knownY = worldOffsetsRef.current[worldNum];
    if (typeof knownY === 'number' && scrollToMapY) {
      scrollToMapY(knownY);
    }
  }

  function handleNodeTap(node: AdventureMapNode) {
    setMapNotice(null);
    if (!node.is_published || node.status === 'unpublished') {
      setMapNotice(
        t(
          `Round ${node.round_number} (${node.title}) in ${node.world_name} is Coming Soon!`,
          `${node.world_name}-இல் சுற்று ${node.round_number} (${node.title}) விரைவில் வரும்!`,
        ),
      );
      return;
    }
    if (node.status === 'locked') {
      setMapNotice(
        t(
          `Round ${node.round_number} is locked! Complete Round ${mapData.current_round} first to unlock it.`,
          `சுற்று ${node.round_number} பூட்டப்பட்டுள்ளது! முதலில் சுற்று ${mapData.current_round}-ஐ முடிக்கவும்.`,
        ),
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
    (mapData.completed_rounds_count / Math.max(1, mapData.total_rounds)) * 100,
  );

  const webShadowStrong =
    Platform.OS === 'web' ? ({ boxShadow: '0 8px 22px rgba(6, 40, 24, 0.28)' } as object) : {};
  const textOutlineStrong =
    Platform.OS === 'web' ? ({ textShadow: '0 2px 5px rgba(0, 0, 0, 0.85)' } as object) : {};
  const goldTitleShadow =
    Platform.OS === 'web'
      ? ({ textShadow: '0 2px 0 #5C2A0E, 0 4px 10px rgba(0,0,0,0.65)' } as object)
      : {};

  function renderWorldMapSection(world: AdventureWorldSummary) {
    const vis = getWorldVisual(world.world_theme);
    const worldRounds = roundsByWorld.get(world.world_number) ?? [];
    const hasUnpublishedOnly = world.published_rounds_count === 0;
    const isWorldHydrated = Boolean(hydratedWorlds[world.world_number]);

    const stepHeight = isCompactPhone ? 100 : 102;
    const topPad = isCompactPhone ? 14 : 20;
    const bottomPad = isCompactPhone ? 44 : 52;
    const worldCanvasH = Math.max(360, topPad + worldRounds.length * stepHeight + bottomPad);

    const activeLanes = isCompactPhone ? LANE_XPCTS_MOBILE : LANE_XPCTS_DESKTOP;
    const stoneCenterYOffset = isCompactPhone ? 28 : 36;
    const trailPts = worldRounds.map((_, idx) => ({
      xPct: activeLanes[idx % activeLanes.length],
      y: topPad + idx * stepHeight + stoneCenterYOffset,
    }));
    const trailGeo = buildTrailGeometry(trailPts, worldCanvasH, 400);

    const fallbackTrailW = Math.max(268, outerContentWidth - (isCompactPhone ? 26 : 44));
    const trailW = measuredTrailWidth > 180 ? measuredTrailWidth : fallbackTrailW;

    return (
      <View
        key={world.world_number}
        onLayout={(e) => {
          worldOffsetsRef.current[world.world_number] = e.nativeEvent.layout.y;
        }}
        style={[
          styles.worldSceneFrame,
          isCompactPhone && styles.worldSceneFrameMobile,
          { borderColor: vis.border, backgroundColor: vis.bgTint },
          webShadowStrong,
        ]}
      >
        {isWorldHydrated ? (
          <Image source={vis.image} style={styles.fullBleedImg} resizeMode="cover" />
        ) : null}

        <View style={[styles.worldScrimLayer, isCompactPhone && styles.worldScrimLayerMobile, { backgroundColor: vis.scrim }]}>
          {/* World Wooden/Gem Header Entrance Banner */}
          <View style={styles.worldGateHeaderCol}>
            <View style={styles.worldCrestShell}>
              <Image source={{ uri: LEAF_CLUSTER_LEFT_URI }} style={styles.worldLeafLeft} resizeMode="contain" />
              <View style={[styles.worldCrestRibbon, { backgroundColor: vis.bannerBg, borderColor: vis.accent }]}>
                <Text style={[styles.worldCrestTitle, isCompactPhone && styles.worldCrestTitleMobile, textOutlineStrong]}>
                  {t(`World ${world.world_number}: ${world.world_name}`, `உலகம் ${world.world_number}: ${world.world_name}`)}
                </Text>
                <Text style={styles.worldCrestSub}>
                  {vis.badgeLabel} • {t('Rounds', 'சுற்றுகள்')} {world.start_round}–{world.end_round}
                </Text>
              </View>
              <Image source={{ uri: LEAF_CLUSTER_RIGHT_URI }} style={styles.worldLeafRight} resizeMode="contain" />
            </View>

            <View style={styles.worldStatusPills}>
              <View style={styles.goldStarPill}>
                <Text style={styles.goldStarPillText}>
                  ★ {world.total_stars_earned}/{world.max_stars}
                </Text>
              </View>
              {world.published_rounds_count > 0 &&
              world.completed_rounds_count >= world.published_rounds_count &&
              achEngine?.achievements.some((a) => a.achievement_key === `world_complete:${world.world_number}`) ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => achEngine.openAchievementByKey(`world_complete:${world.world_number}`)}
                  style={{
                    backgroundColor: '#FACC15',
                    borderRadius: 999,
                    borderWidth: 1.5,
                    borderColor: '#FEF08A',
                    paddingHorizontal: 10,
                    paddingVertical: 4,
                  }}
                >
                  <Text style={{ fontSize: 11.5, fontWeight: '900', color: '#451A03' }}>
                    📤 {t('Share World Trophy', 'பகிர்')}
                  </Text>
                </Pressable>
              ) : null}
              {hasUnpublishedOnly ? (
                <View style={styles.comingSoonBannerPill}>
                  <Text style={styles.comingSoonBannerText}>🔒 {t('Coming Soon', 'விரைவில் வரும்')}</Text>
                </View>
              ) : null}
            </View>
          </View>

          {/* Winding Golden Pathway + Stepping Stones */}
          <View
            style={[styles.trailStage, { height: worldCanvasH }]}
            onLayout={(e) => {
              const w = e.nativeEvent.layout.width;
              if (w > 180 && Math.abs(w - measuredTrailWidth) > 2) {
                setMeasuredTrailWidth(w);
              }
            }}
          >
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
                    stroke: 'rgba(15,23,42,0.36)',
                    strokeWidth: isCompactPhone ? 36 : 46,
                    strokeLinecap: 'round',
                    strokeLinejoin: 'round',
                  }),
                  React.createElement('path', {
                    d: trailGeo.pathD,
                    fill: 'none',
                    stroke: vis.pathStroke,
                    strokeWidth: isCompactPhone ? 30 : 38,
                    strokeLinecap: 'round',
                    strokeLinejoin: 'round',
                  }),
                  React.createElement('path', {
                    d: trailGeo.pathD,
                    fill: 'none',
                    stroke: vis.pathFill,
                    strokeWidth: isCompactPhone ? 22 : 28,
                    strokeLinecap: 'round',
                    strokeLinejoin: 'round',
                  }),
                  React.createElement('path', {
                    d: trailGeo.pathD,
                    fill: 'none',
                    stroke: '#FFFBEB',
                    strokeWidth: isCompactPhone ? 7 : 9,
                    strokeLinecap: 'round',
                    strokeLinejoin: 'round',
                    opacity: 0.6,
                  }),
                  ...trailGeo.paws.map((pw, pIdx) =>
                    React.createElement('circle', {
                      key: pIdx,
                      cx: pw.cx,
                      cy: pw.cy,
                      r: isCompactPhone ? 3.2 : 4,
                      fill: vis.pathStroke,
                      opacity: 0.35,
                    }),
                  ),
                )}
              </View>
            ) : null}

            {worldRounds.map((node, idx) => {
              const xPct = activeLanes[idx % activeLanes.length];
              const topY = topPad + idx * stepHeight;
              const isCurrent = node.status === 'current';
              const isDone = node.status === 'completed';
              const isLocked = node.status === 'locked';
              const isUnpub = node.status === 'unpublished';
              const isBossGate = node.round_number % 10 === 0;

              const statusCaption = isDone
                ? `★ ${node.best_score_percent}% • ${t('Replay', 'மீண்டும்')}`
                : isCurrent
                  ? `+${node.xp_reward} XP • +${node.points_reward} ${t('Coins', 'நாணயங்கள்')}`
                  : isUnpub
                    ? t('Coming Soon', 'விரைவில்')
                    : isBossGate
                      ? t('World Boss Gate', 'உலக இறுதி சவால்')
                      : node.is_milestone
                        ? t('Milestone Chest', 'மைல்கல் பெட்டி')
                        : t('Locked', 'பூட்டப்பட்டது');

              if (isCompactPhone) {
                const stoneW = isBossGate ? 68 : 62;
                const stoneH = isBossGate ? 58 : 54;
                const centerX = (xPct / 100) * trailW;
                const stoneLeftPx = Math.max(4, Math.min(trailW * 0.48 - stoneW / 2, centerX - stoneW / 2));
                const stoneRightPx = stoneLeftPx + stoneW;
                const companionLeftPx = Math.max(2, stoneLeftPx - (isCurrent ? 50 : 42));

                return (
                  <View
                    key={node.round_number}
                    style={[styles.mobileRoundRow, { top: topY, minHeight: stepHeight - 8 }]}
                  >
                    {/* Left Companion / Chest tucked cleanly beside Stone */}
                    {isCurrent ? (
                      <Animated.View
                        style={[
                          styles.mobileCompanionWrap,
                          { left: companionLeftPx },
                          shouldAnimate ? { transform: [{ translateY: dinoFloatY }] } : undefined,
                        ]}
                      >
                        <View style={styles.playTagRibbon}>
                          <Text style={styles.playTagText}>{t('PLAY!', 'விளையாடு!')}</Text>
                        </View>
                        <Image source={ADVENTURE_PROPS.dinoBuddy} style={styles.mobileCompanionImg} resizeMode="contain" />
                      </Animated.View>
                    ) : node.is_milestone ? (
                      <Animated.View
                        style={[
                          styles.mobileChestWrap,
                          { left: companionLeftPx },
                          isCurrent && shouldAnimate ? { transform: [{ scale: glowScale }] } : undefined,
                        ]}
                      >
                        <Image
                          source={ADVENTURE_PROPS.chest}
                          style={[styles.mobileChestImg, !isDone && !isCurrent && styles.chestDimmed]}
                          resizeMode="contain"
                        />
                      </Animated.View>
                    ) : null}

                    {/* Circular 3D Stone centered accurately on Golden Path */}
                    <View style={[styles.mobileStoneAnchor, { left: stoneLeftPx, width: stoneW }]}>
                      <View style={isBossGate ? styles.mobileTempleArch : styles.mobileStoneInnerCol}>
                        {isBossGate ? (
                          <View style={[styles.mobileGemCrown, { backgroundColor: vis.gemColor }]}>
                            <Text style={{ fontSize: 10 }}>💎</Text>
                          </View>
                        ) : null}

                        <Animated.View style={isCurrent && shouldAnimate ? { transform: [{ scale: glowScale }] } : undefined}>
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={`Round ${node.round_number}: ${node.title}`}
                            onPress={() => handleNodeTap(node)}
                            style={({ pressed }) => [
                              styles.stone3DMobile,
                              { width: stoneW, height: stoneH },
                              isDone && styles.stoneCompleted,
                              isCurrent && styles.stoneCurrent,
                              isLocked && styles.stoneLocked,
                              isUnpub && styles.stoneUnpub,
                              pressed && { transform: [{ translateY: 2 }, { scale: 0.96 }] },
                            ]}
                          >
                            <View style={[styles.stoneSheen, (isLocked || isUnpub) && styles.stoneSheenRock]} />
                            <Text style={[styles.stoneNumMobile, textOutlineStrong, (isLocked || isUnpub) && styles.stoneNumRock]}>
                              {node.round_number}
                            </Text>
                            {isLocked || isUnpub ? (
                              <View style={styles.padlockPlateMobile}>
                                <Text style={{ fontSize: 10 }}>🔒</Text>
                              </View>
                            ) : isCurrent ? (
                              <View style={styles.currentFlamePillMobile}>
                                <Text style={styles.currentFlameTextMobile}>
                                  {node.attempts_count > 0 ? t('RESUME', 'தொடர்') : t('GO!', 'செல்!')}
                                </Text>
                              </View>
                            ) : null}
                          </Pressable>
                        </Animated.View>

                        {isDone ? (
                          <View style={styles.starsArcRowMobile}>
                            {[1, 2, 3].map((idxStar) => (
                              <Text
                                key={idxStar}
                                style={[
                                  styles.starGemTextMobile,
                                  idxStar <= node.best_stars ? styles.starGemLit : styles.starGemDim,
                                  textOutlineStrong,
                                ]}
                              >
                                ★
                              </Text>
                            ))}
                          </View>
                        ) : null}
                      </View>
                    </View>

                    {/* Side-by-Side Non-Overlapping Multi-line Round Title Pill */}
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => handleNodeTap(node)}
                      style={({ pressed }) => [
                        styles.mobileLabelCard,
                        { left: stoneRightPx + 10 },
                        isCurrent && styles.stoneTooltipCurrent,
                        isDone && styles.mobileLabelCompleted,
                        isUnpub && styles.stoneTooltipUnpub,
                        pressed && { opacity: 0.88 },
                      ]}
                    >
                      <Text style={styles.mobileLabelTitle}>{node.title}</Text>
                      <Text
                        style={[
                          styles.mobileLabelSub,
                          node.is_milestone && !isDone && !isCurrent && styles.mobileLabelMilestone,
                          isDone && styles.mobileLabelDoneSub,
                        ]}
                      >
                        {statusCaption}
                      </Text>
                    </Pressable>
                  </View>
                );
              }

              // Preserved Desktop / Tablet Classic Winding Zig-Zag Path
              const stoneWidth = isBossGate ? 92 : 82;
              const stoneLeftPct = `${Math.max(8, Math.min(76, xPct - 9))}%` as const;

              return (
                <View
                  key={node.round_number}
                  style={[
                    styles.stoneSlotWrap,
                    {
                      top: topY,
                      left: stoneLeftPct,
                      maxWidth: Math.min(248, outerContentWidth - 28),
                    },
                  ]}
                >
                  <View style={styles.stoneVisualRow}>
                    {isCurrent ? (
                      <Animated.View
                        style={[
                          styles.dinoCompanionBox,
                          shouldAnimate ? { transform: [{ translateY: dinoFloatY }] } : undefined,
                        ]}
                      >
                        <View style={styles.playTagRibbon}>
                          <Text style={styles.playTagText}>{t('PLAY!', 'விளையாடு!')}</Text>
                        </View>
                        <Image source={ADVENTURE_PROPS.dinoBuddy} style={styles.dinoCompanionImg} resizeMode="contain" />
                      </Animated.View>
                    ) : null}

                    {node.is_milestone && !isBossGate ? (
                      <Image
                        source={ADVENTURE_PROPS.chest}
                        style={[styles.chestPropImg, !isDone && !isCurrent && styles.chestDimmed]}
                        resizeMode="contain"
                      />
                    ) : null}

                    <View style={isBossGate ? styles.templeGateArch : undefined}>
                      {isBossGate ? (
                        <View style={[styles.gateGemCrown, { backgroundColor: vis.gemColor }]}>
                          <Text style={styles.gateGemIcon}>💎</Text>
                        </View>
                      ) : null}

                      <Animated.View style={isCurrent && shouldAnimate ? { transform: [{ scale: glowScale }] } : undefined}>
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
                          <View style={[styles.stoneSheen, (isLocked || isUnpub) && styles.stoneSheenRock]} />
                          <Text style={[styles.stoneNum, textOutlineStrong, (isLocked || isUnpub) && styles.stoneNumRock]}>
                            {node.round_number}
                          </Text>
                          {isLocked || isUnpub ? (
                            <View style={styles.padlockPlate}>
                              <Text style={styles.padlockEmoji}>🔒</Text>
                            </View>
                          ) : isCurrent ? (
                            <View style={styles.currentFlamePill}>
                              <Text style={styles.currentFlameText}>
                                {node.attempts_count > 0 ? t('RESUME', 'தொடர்') : t('GO!', 'செல்!')}
                              </Text>
                            </View>
                          ) : null}
                        </Pressable>
                      </Animated.View>

                      {isDone ? (
                        <View style={styles.starsArcRow}>
                          {[1, 2, 3].map((idxStar) => (
                            <Text
                              key={idxStar}
                              style={[
                                styles.starGemText,
                                idxStar <= node.best_stars ? styles.starGemLit : styles.starGemDim,
                                textOutlineStrong,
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
                        style={[styles.chestPropImg, !isDone && !isCurrent && styles.chestDimmed]}
                        resizeMode="contain"
                      />
                    ) : null}
                  </View>

                  <View
                    style={[
                      styles.stoneTooltipPill,
                      isCurrent && styles.stoneTooltipCurrent,
                      isUnpub && styles.stoneTooltipUnpub,
                    ]}
                  >
                    <Text style={styles.stoneTooltipTitle}>{node.title}</Text>
                    <Text style={styles.stoneTooltipSub}>{statusCaption}</Text>
                  </View>
                </View>
              );
            })}
          </View>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* APPROVED REFERENCE UPPER SECTION: Enchanted Forest + Castle Banner, Gaming Dino, Wood Board, Ribbon, Buttons & World Carousel */}
      <View style={[styles.heroOuterCard, webShadowStrong]}>
        <Image source={ADVENTURE_PROPS.heroBg} style={styles.fullBleedImg} resizeMode="cover" />
        <View style={styles.heroAtmosphereOverlay}>
          {/* Top Hero Composition Row */}
          <View style={[styles.heroStageRow, isVeryNarrow && styles.heroStageRowNarrow]}>
            {/* Original 3D DinoSpeak Mascot with Headphones, Backpack & Controller */}
            <Animated.View
              style={[
                styles.heroGamerMascotBox,
                isVeryNarrow && styles.heroGamerMascotBoxNarrow,
                !isCompactPhone && styles.heroGamerMascotBoxDesktop,
                shouldAnimate ? { transform: [{ translateY: dinoFloatY }] } : undefined,
              ]}
            >
              <Image source={ADVENTURE_PROPS.dinoGamer} style={styles.heroGamerMascotImg} resizeMode="contain" />
            </Animated.View>

            {/* Right Title Plaque, Golden Ribbon, Class & 3 Glass Stat Pills */}
            <View style={styles.heroRightInfoCol}>
              <View style={styles.woodPlaqueWrapper}>
                <Image source={{ uri: LEAF_CLUSTER_LEFT_URI }} style={styles.heroLeafLeft} resizeMode="contain" />
                <View style={styles.woodPlaqueBoard}>
                  <View style={styles.woodBoltLeft} />
                  <View style={styles.woodBoltRight} />
                  <Text
                    style={[
                      styles.woodPlaqueTitle,
                      isCompactPhone && styles.woodPlaqueTitleMobile,
                      isVeryNarrow && { fontSize: 19, lineHeight: 22 },
                      goldTitleShadow,
                    ]}
                  >
                    {t('Dino\nAdventure\nWorld', 'டைனோ\nசாகச\nஉலகம்')}
                  </Text>
                </View>
                <Image source={{ uri: LEAF_CLUSTER_RIGHT_URI }} style={styles.heroLeafRight} resizeMode="contain" />

                {/* Golden Ribbon Overlapping Bottom of Wood Sign */}
                <View style={styles.goldenRibbonPill}>
                  <Text style={styles.goldenRibbonText} numberOfLines={1}>
                    {t('Learn • Practice • Play', 'கற்க • பழக • விளையாட')}
                  </Text>
                </View>
              </View>

              <Text style={[styles.heroGradeLabel, textOutlineStrong]} numberOfLines={1}>
                🎓 {t(`Class ${mapData.class_level} (Grades ${mapData.grade_band})`, `வகுப்பு ${mapData.class_level} (${mapData.grade_band})`)}
              </Text>

              {syncing ? (
                <View style={[styles.glassStatPill, { borderColor: '#86EFAC' }]}>
                  <Text style={styles.glassStatText}>
                    ⏳ {t('Syncing progress...', 'முன்னேற்றம் ஒத்திசைக்கப்படுகிறது...')}
                  </Text>
                </View>
              ) : null}

              {errorMessage ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap', justifyContent: 'center' }}>
                  <Text style={{ color: '#FEE2E2', fontSize: 11.5, fontWeight: '800' }}>{errorMessage}</Text>
                  {onRetryLoad ? (
                    <Pressable onPress={onRetryLoad} style={{ backgroundColor: '#16A34A', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}>
                      <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '900' }}>↻ {t('Retry', 'மீண்டும் முயற்சி')}</Text>
                    </Pressable>
                  ) : null}
                </View>
              ) : null}

              <View style={styles.heroStatsStrip}>
                <View style={styles.glassStatPill}>
                  <Text style={styles.glassStatText}>
                    ⭐ {mapData.total_stars} {t('Stars', 'நட்சத்திரம்')}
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

          {/* 3D Green Resume & Purple Badges Buttons Row */}
          <View style={styles.heroButtonsRow}>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                const targetNum = mapData.resumable_round ?? mapData.current_round;
                const found = mapData.rounds.find((r) => r.round_number === targetNum);
                if (found) {
                  handleSelectWorldCard(found.world_number);
                  handleNodeTap(found);
                }
              }}
              style={({ pressed }) => [
                styles.glossyGreenBtn,
                pressed && { transform: [{ translateY: 2 }, { scale: 0.98 }] },
              ]}
            >
              <Text style={[styles.glossyBtnText, textOutlineStrong]} numberOfLines={1}>
                ▶{' '}
                {mapData.resumable_round
                  ? t(`Resume R${mapData.resumable_round}`, `தொடர் R${mapData.resumable_round}`)
                  : t(`Resume R${mapData.current_round}`, `தொடர் R${mapData.current_round}`)}
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              onPress={onOpenBadges}
              style={({ pressed }) => [
                styles.glossyPurpleBtn,
                pressed && { transform: [{ translateY: 2 }, { scale: 0.98 }] },
              ]}
            >
              <Text style={[styles.glossyBtnText, textOutlineStrong]} numberOfLines={1}>
                🏆 {t('Badges', 'பதக்கங்கள்')} ({mapData.unlocked_badges_count}/{mapData.total_badges_count})
              </Text>
            </Pressable>
            {mapData.completed_rounds_count >= 100 &&
            achEngine?.achievements.some((a) => a.achievement_key === 'ultimate_adventure:100') ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => achEngine.openAchievementByKey('ultimate_adventure:100')}
                style={({ pressed }) => [
                  {
                    backgroundColor: '#FACC15',
                    borderRadius: 16,
                    borderWidth: 2,
                    borderColor: '#FEF08A',
                    paddingHorizontal: 14,
                    paddingVertical: 10,
                    alignItems: 'center',
                    justifyContent: 'center',
                  },
                  pressed && { transform: [{ translateY: 2 }, { scale: 0.98 }] },
                ]}
              >
                <Text style={{ fontSize: 13.5, fontWeight: '900', color: '#451A03' }} numberOfLines={1}>
                  👑 {t('Share Champion Card', 'சாம்பியன் அட்டை')}
                </Text>
              </Pressable>
            ) : null}
          </View>

          {/* Illustrated Horizontal World Selection Carousel with Arrow Controls */}
          <View style={styles.carouselOuterRow}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('Previous worlds', 'முந்தைய உலகங்கள்')}
              onPress={() => shiftCarousel(-1)}
              style={({ pressed }) => [styles.carouselArrowBtn, pressed && { opacity: 0.8 }]}
            >
              <Text style={styles.carouselArrowIcon}>‹</Text>
            </Pressable>

            <ScrollView
              ref={carouselRef as never}
              horizontal
              showsHorizontalScrollIndicator={false}
              decelerationRate="fast"
              snapToInterval={worldCardStep}
              onLayout={(e) => {
                const cw = e.nativeEvent.layout.width;
                if (cw > 120 && Math.abs(cw - measuredCarouselW) > 2) {
                  setMeasuredCarouselW(cw);
                }
              }}
              onScroll={(e) => setCarouselScrollX(e.nativeEvent.contentOffset.x)}
              scrollEventThrottle={80}
              style={styles.carouselScrollView}
              contentContainerStyle={styles.carouselTrack}
            >
              {mapData.worlds.map((w) => {
                const vis = getWorldVisual(w.world_theme);
                const active = selectedWorld === w.world_number;
                const isWorldLocked =
                  w.published_rounds_count === 0 ||
                  (w.start_round > mapData.current_round && w.completed_rounds_count === 0);
                const emblem = WORLD_EMBLEM_BY_THEME[w.world_theme] ?? '🗺️';

                return (
                  <Pressable
                    key={w.world_number}
                    accessibilityRole="button"
                    accessibilityLabel={`World ${w.world_number}: ${w.world_name}`}
                    onPress={() => handleSelectWorldCard(w.world_number)}
                    style={({ pressed }) => [
                      styles.worldSelectCard,
                      {
                        width: worldCardWidth,
                        height: isCompactPhone ? 104 : 116,
                        borderColor: active ? '#FACC15' : 'rgba(255,255,255,0.62)',
                      },
                      active && styles.worldSelectCardActive,
                      pressed && { transform: [{ scale: 0.97 }] },
                    ]}
                  >
                    <Image source={vis.image} style={styles.fullBleedImg} resizeMode="cover" />
                    <View style={[styles.worldCardShade, isWorldLocked && !active && styles.worldCardLockedShade]}>
                      <View style={styles.worldCardTopEmblems}>
                        <View style={styles.worldMiniEmblemBadge}>
                          <Text style={{ fontSize: 12 }}>{emblem}</Text>
                        </View>
                        {isWorldLocked ? (
                          <View style={styles.worldMiniLockBadge}>
                            <Text style={{ fontSize: 10 }}>🔒</Text>
                          </View>
                        ) : active ? (
                          <View style={styles.worldMiniActiveDot}>
                            <Text style={{ fontSize: 9, fontWeight: '900', color: '#451A03' }}>★</Text>
                          </View>
                        ) : null}
                      </View>

                      <View style={styles.worldCardBottomTxtWrap}>
                        <Text numberOfLines={1} style={styles.worldCardNumTxt}>
                          {t(`World ${w.world_number}`, `உலகம் ${w.world_number}`)}
                        </Text>
                        <Text numberOfLines={2} style={styles.worldCardNameTxt}>
                          {w.world_name}
                        </Text>
                        <Text numberOfLines={1} style={styles.worldCardRangeTxt}>
                          ({w.start_round}–{w.end_round})
                        </Text>
                      </View>
                    </View>
                  </Pressable>
                );
              })}
            </ScrollView>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('Next worlds', 'அடுத்த உலகங்கள்')}
              onPress={() => shiftCarousel(1)}
              style={({ pressed }) => [styles.carouselArrowBtn, pressed && { opacity: 0.8 }]}
            >
              <Text style={styles.carouselArrowIcon}>›</Text>
            </Pressable>
          </View>
        </View>
      </View>

      {mapNotice ? (
        <View style={styles.noticeWoodBanner} accessibilityRole="alert">
          <Text style={styles.noticeWoodText}>🦕 {mapNotice}</Text>
        </View>
      ) : null}

      {/* LOWER ADVENTURE WORLD MAP: Continuous 10 Worlds Vertical Journey (World 1 through World 10) */}
      <View style={styles.worldsFlowStack}>
        {mapData.worlds.map((world) => renderWorldMapSection(world))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    gap: 12,
    paddingBottom: Platform.OS === 'web' ? ('max(64px, env(safe-area-inset-bottom, 64px))' as any) : 64,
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

  // ── Upper Approved Reference Hero Banner ────────────────────────────────────
  heroOuterCard: {
    width: '100%',
    borderRadius: 22,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: '#4ADE80',
    position: 'relative',
    backgroundColor: '#1E5F3E',
  },
  heroAtmosphereOverlay: {
    paddingHorizontal: 10,
    paddingTop: 10,
    paddingBottom: 12,
    gap: 10,
    backgroundColor: 'rgba(10, 48, 28, 0.14)',
  },
  heroStageRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  heroStageRowNarrow: {
    gap: 4,
  },
  heroGamerMascotBox: {
    width: 126,
    height: 164,
    alignItems: 'center',
    justifyContent: 'flex-end',
    flexShrink: 0,
  },
  heroGamerMascotBoxNarrow: {
    width: 102,
    height: 138,
  },
  heroGamerMascotBoxDesktop: {
    width: 162,
    height: 204,
  },
  heroGamerMascotImg: {
    width: '100%',
    height: '100%',
  },
  heroRightInfoCol: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    gap: 6,
  },
  woodPlaqueWrapper: {
    position: 'relative',
    alignItems: 'center',
    maxWidth: '100%',
    paddingHorizontal: 14,
  },
  heroLeafLeft: {
    position: 'absolute',
    left: -2,
    top: 4,
    width: 34,
    height: 30,
    zIndex: 2,
  },
  heroLeafRight: {
    position: 'absolute',
    right: -2,
    top: 4,
    width: 34,
    height: 30,
    zIndex: 2,
  },
  woodPlaqueBoard: {
    backgroundColor: '#7C3812',
    borderColor: '#B45B20',
    borderWidth: 3,
    borderBottomWidth: 6,
    borderBottomColor: '#431C06',
    borderRadius: 18,
    paddingHorizontal: 22,
    paddingVertical: 10,
    minWidth: 188,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 7,
    elevation: 5,
  },
  woodBoltLeft: {
    position: 'absolute',
    left: 7,
    top: '50%',
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#FDE047',
  },
  woodBoltRight: {
    position: 'absolute',
    right: 7,
    top: '50%',
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#FDE047',
  },
  woodPlaqueTitle: {
    color: '#FDE047',
    fontSize: 25,
    lineHeight: 28,
    fontWeight: '900',
    textAlign: 'center',
  },
  woodPlaqueTitleMobile: {
    fontSize: 21,
    lineHeight: 23,
  },
  goldenRibbonPill: {
    marginTop: -7,
    backgroundColor: '#FACC15',
    borderColor: '#B45309',
    borderWidth: 2,
    borderBottomWidth: 3.5,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 3.5,
    zIndex: 3,
    alignSelf: 'center',
  },
  goldenRibbonText: {
    color: '#451A03',
    fontSize: 11.2,
    fontWeight: '900',
    letterSpacing: 0.15,
    textAlign: 'center',
  },
  heroGradeLabel: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '900',
    textAlign: 'center',
  },
  heroStatsStrip: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 5,
  },
  glassStatPill: {
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
    borderColor: 'rgba(253, 224, 71, 0.55)',
    borderWidth: 1.4,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3.5,
  },
  glassStatText: {
    color: '#FEF9C3',
    fontSize: 11,
    fontWeight: '800',
  },
  heroButtonsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    width: '100%',
  },
  glossyGreenBtn: {
    flex: 1,
    minWidth: 0,
    backgroundColor: '#16A34A',
    borderColor: '#86EFAC',
    borderWidth: 2,
    borderBottomWidth: 5,
    borderBottomColor: '#14532D',
    borderRadius: 999,
    paddingVertical: 11,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  glossyPurpleBtn: {
    flex: 1,
    minWidth: 0,
    backgroundColor: '#7C3AED',
    borderColor: '#DDD6FE',
    borderWidth: 2,
    borderBottomWidth: 5,
    borderBottomColor: '#4C1D95',
    borderRadius: 999,
    paddingVertical: 11,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  glossyBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '900',
  },

  // ── Horizontal World Selection Carousel ─────────────────────────────────────
  carouselOuterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    width: '100%',
  },
  carouselArrowBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#15803D',
    borderWidth: 2,
    borderColor: '#BBF7D0',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  carouselArrowIcon: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '900',
    lineHeight: 22,
    marginTop: -2,
  },
  carouselScrollView: {
    flex: 1,
    minWidth: 0,
  },
  carouselTrack: {
    gap: 8,
    paddingVertical: 3,
    paddingHorizontal: 2,
  },
  worldSelectCard: {
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 2,
    position: 'relative',
    backgroundColor: '#0F172A',
  },
  worldSelectCardActive: {
    borderWidth: 3,
    borderColor: '#FACC15',
    shadowColor: '#FACC15',
    shadowOpacity: 0.9,
    shadowRadius: 8,
    elevation: 6,
  },
  worldCardShade: {
    flex: 1,
    justifyContent: 'space-between',
    padding: 6,
    backgroundColor: 'rgba(15, 23, 42, 0.34)',
  },
  worldCardLockedShade: {
    backgroundColor: 'rgba(15, 23, 42, 0.56)',
  },
  worldCardTopEmblems: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  worldMiniEmblemBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(15, 23, 42, 0.56)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  worldMiniLockBadge: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: 'rgba(15, 23, 42, 0.78)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  worldMiniActiveDot: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#FACC15',
    alignItems: 'center',
    justifyContent: 'center',
  },
  worldCardBottomTxtWrap: {
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
    borderRadius: 10,
    paddingHorizontal: 5,
    paddingVertical: 4,
    alignItems: 'center',
  },
  worldCardNumTxt: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '900',
    textAlign: 'center',
  },
  worldCardNameTxt: {
    color: '#FEF08A',
    fontSize: 10.5,
    lineHeight: 13,
    fontWeight: '800',
    textAlign: 'center',
  },
  worldCardRangeTxt: {
    color: '#CBD5E1',
    fontSize: 9.5,
    fontWeight: '700',
    textAlign: 'center',
  },

  noticeWoodBanner: {
    backgroundColor: '#78350F',
    borderColor: '#FBBF24',
    borderWidth: 2,
    borderRadius: radii.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
  },
  noticeWoodText: {
    color: '#FEF3C7',
    fontSize: 13,
    fontWeight: '800',
  },

  // ── Lower Adventure Map Section (No Nested ScrollView!) ─────────────────────
  worldsFlowStack: {
    gap: 18,
    width: '100%',
  },
  worldSceneFrame: {
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 3,
    position: 'relative',
  },
  worldSceneFrameMobile: {
    borderWidth: 2.5,
    borderRadius: 20,
  },
  worldScrimLayer: {
    padding: 14,
    gap: 8,
  },
  worldScrimLayerMobile: {
    padding: 10,
    gap: 6,
  },
  worldGateHeaderCol: {
    gap: 8,
    alignItems: 'center',
  },
  worldCrestShell: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    maxWidth: '100%',
  },
  worldLeafLeft: {
    width: 28,
    height: 24,
    marginRight: -10,
    zIndex: 2,
  },
  worldLeafRight: {
    width: 28,
    height: 24,
    marginLeft: -10,
    zIndex: 2,
  },
  worldCrestRibbon: {
    borderRadius: 20,
    borderWidth: 2.5,
    borderBottomWidth: 5,
    paddingHorizontal: 18,
    paddingVertical: 7,
    alignItems: 'center',
    flexShrink: 1,
  },
  worldCrestTitle: {
    color: '#FFFFFF',
    fontSize: 19,
    fontWeight: '900',
    textAlign: 'center',
  },
  worldCrestTitleMobile: {
    fontSize: 16.5,
  },
  worldCrestSub: {
    color: '#FEF08A',
    fontSize: 12,
    fontWeight: '800',
    textAlign: 'center',
  },
  worldStatusPills: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    gap: 6,
  },
  goldStarPill: {
    backgroundColor: 'rgba(120, 53, 15, 0.92)',
    borderColor: '#FACC15',
    borderWidth: 2,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  goldStarPillText: {
    color: '#FEF08A',
    fontSize: 12,
    fontWeight: '900',
  },
  comingSoonBannerPill: {
    backgroundColor: 'rgba(76, 29, 149, 0.92)',
    borderColor: '#DDD6FE',
    borderWidth: 2,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 4,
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

  // Mobile Responsive Path Row (Zero Overlapping Across All 100 Rounds)
  mobileRoundRow: {
    position: 'absolute',
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    zIndex: 4,
  },
  mobileCompanionWrap: {
    position: 'absolute',
    alignItems: 'center',
    top: 2,
    zIndex: 6,
  },
  mobileCompanionImg: {
    width: 48,
    height: 48,
  },
  mobileChestWrap: {
    position: 'absolute',
    top: 10,
    zIndex: 6,
  },
  mobileChestImg: {
    width: 40,
    height: 40,
  },
  mobileStoneAnchor: {
    position: 'absolute',
    top: 0,
    alignItems: 'center',
    zIndex: 5,
  },
  mobileStoneInnerCol: {
    alignItems: 'center',
  },
  mobileTempleArch: {
    alignItems: 'center',
    backgroundColor: 'rgba(217, 119, 6, 0.42)',
    borderColor: '#FDE047',
    borderWidth: 2.5,
    borderTopLeftRadius: 36,
    borderTopRightRadius: 36,
    borderBottomLeftRadius: 12,
    borderBottomRightRadius: 12,
    paddingHorizontal: 6,
    paddingTop: 4,
    paddingBottom: 8,
  },
  mobileGemCrown: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  stone3DMobile: {
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2.5,
    borderBottomWidth: 7,
    overflow: 'visible',
    position: 'relative',
  },
  stoneNumMobile: {
    fontSize: 20,
    fontWeight: '900',
    color: '#FFFFFF',
    lineHeight: 23,
  },
  padlockPlateMobile: {
    position: 'absolute',
    bottom: -9,
    backgroundColor: '#F8FAFC',
    borderColor: '#475569',
    borderWidth: 1.8,
    borderRadius: 10,
    paddingHorizontal: 4,
    paddingVertical: 0.5,
  },
  currentFlamePillMobile: {
    position: 'absolute',
    bottom: -9,
    backgroundColor: '#16A34A',
    borderColor: '#FFFFFF',
    borderWidth: 1.8,
    borderRadius: 10,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  currentFlameTextMobile: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '900',
  },
  starsArcRowMobile: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 1,
    marginTop: 2,
  },
  starGemTextMobile: {
    fontSize: 13,
  },
  mobileLabelCard: {
    position: 'absolute',
    right: 6,
    top: 4,
    backgroundColor: 'rgba(15, 23, 42, 0.84)',
    borderColor: 'rgba(255, 255, 255, 0.38)',
    borderWidth: 1.5,
    borderRadius: 16,
    paddingHorizontal: 10,
    paddingVertical: 6,
    zIndex: 4,
  },
  mobileLabelCompleted: {
    backgroundColor: 'rgba(20, 83, 45, 0.88)',
    borderColor: '#4ADE80',
  },
  mobileLabelTitle: {
    color: '#FFFFFF',
    fontSize: 12,
    lineHeight: 15,
    fontWeight: '800',
  },
  mobileLabelSub: {
    color: '#FDE047',
    fontSize: 10.5,
    fontWeight: '700',
    marginTop: 1,
  },
  mobileLabelMilestone: {
    color: '#FBBF24',
  },
  mobileLabelDoneSub: {
    color: '#BBF7D0',
  },

  // Preserved Desktop / Tablet Winding Path Nodes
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
    borderRadius: 999,
    paddingHorizontal: 7,
    paddingVertical: 1.5,
    marginBottom: -4,
    zIndex: 2,
  },
  playTagText: {
    color: '#FFFFFF',
    fontSize: 9.5,
    fontWeight: '900',
    letterSpacing: 0.4,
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
    opacity: 0.82,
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
    height: 12,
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
    marginTop: 2,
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
    backgroundColor: 'rgba(15, 23, 42, 0.82)',
    borderColor: 'rgba(255, 255, 255, 0.35)',
    borderWidth: 1.5,
    borderRadius: 16,
    paddingHorizontal: 10,
    paddingVertical: 4,
    alignItems: 'center',
    maxWidth: 205,
  },
  stoneTooltipCurrent: {
    backgroundColor: 'rgba(120, 53, 15, 0.92)',
    borderColor: '#FDE047',
  },
  stoneTooltipUnpub: {
    backgroundColor: 'rgba(51, 65, 85, 0.9)',
    borderColor: '#A78BFA',
  },
  stoneTooltipTitle: {
    color: '#FFFFFF',
    fontSize: 11.5,
    fontWeight: '800',
    textAlign: 'center',
  },
  stoneTooltipSub: {
    color: '#FDE68A',
    fontSize: 10,
    fontWeight: '700',
    textAlign: 'center',
  },

  // World Switcher & Focus Toggle Footer
  worldFooterBar: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
  },
  worldNavRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    width: '100%',
  },
  worldNavPill: {
    backgroundColor: '#15803D',
    borderColor: '#86EFAC',
    borderWidth: 1.5,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  worldNavPillDisabled: {
    opacity: 0.45,
  },
  worldNavPillTxt: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '900',
  },
  worldAllTogglePill: {
    backgroundColor: '#FEF3C7',
    borderColor: '#F59E0B',
    borderWidth: 1.5,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  worldAllToggleTxt: {
    color: '#92400E',
    fontSize: 12.5,
    fontWeight: '900',
  },
});
