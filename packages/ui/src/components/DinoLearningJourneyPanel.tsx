/// <reference path="../assets.d.ts" />
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Image,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import dinoJourneyBook from '../assets/dino-journey-book.webp';
import funzoneForestBanner from '../assets/funzone-forest-banner.webp';
import { useResponsive } from '../hooks/useResponsive';
import { useLanguage } from '../theme/LanguageContext';
import { colors } from '../theme/tokens';
import { useAchievementEngine } from './achievements/DinoAchievementContext';
import { DinoCircularProgressRing } from './DinoCircularProgressRing';
import { svgToDataUri } from './fun_zone/FunZoneShared';

export interface JourneyModuleSummary {
  module_key: string;
  title: string;
  tamil_title: string;
  emoji: string;
  color_hex: string;
  published_rounds: number;
  completed_rounds: number;
  current_round_number: number;
  progress_percent: number;
}

export interface JourneyBadgeSummary {
  id: number;
  code: string;
  title: string;
  description: string;
  points_value: number;
  unlocked: boolean;
}

export interface DailyActivityPoint {
  date: string;
  day_label: string;
  count: number;
}

export interface DinoLearningJourneyPanelProps {
  level: number;
  levelTitle: string;
  totalXp: number;
  xpInCurrentLevel: number;
  nextLevelXp: number;
  coinsBalance: number;
  lessonsCompleted: number;
  lessonsTotal: number;
  dailyGoalCompleted: number;
  dailyGoalTarget: number;
  accuracyPercent: number;
  assessedCount: number;
  streakDays: number;
  completedRounds: number;
  totalRounds: number;
  gameAttemptsCount: number;
  quizAttemptsCount: number;
  speakingAttemptsCount: number;
  totalStars: number;
  weeklyActivity: DailyActivityPoint[];
  modules: JourneyModuleSummary[];
  badges: JourneyBadgeSummary[];
  unlockedBadgesCount: number;
  totalBadgesCount: number;
  recentGames?: {
    id: number;
    challenge_title: string;
    score_percent: number;
    points_earned: number;
  }[];
  loading?: boolean;
  refreshing: boolean;
  errorMessage?: string | null;
  onContinueLearning: () => void;
  onRefresh: () => void;
  onSelectModule: (mod: JourneyModuleSummary) => void;
}

const COMPASS_ICON_URI = svgToDataUri(
  `<svg xmlns="http://www.w3.org/2000/svg" width="44" height="44" viewBox="0 0 44 44">
    <circle cx="22" cy="22" r="19" fill="#FDE047" stroke="#92400E" stroke-width="2.5"/>
    <circle cx="22" cy="22" r="14.5" fill="#FFFBEB" stroke="#D97706" stroke-width="1.6"/>
    <polygon points="22,9 26,22 22,20 18,22" fill="#EF4444"/>
    <polygon points="22,35 26,22 22,24 18,22" fill="#2563EB"/>
    <circle cx="22" cy="22" r="2.6" fill="#78350F"/>
  </svg>`
);

const LEVEL_MEDAL_URI = svgToDataUri(
  `<svg xmlns="http://www.w3.org/2000/svg" width="44" height="44" viewBox="0 0 44 44">
    <path d="M13 26 L9 41 L18 36 L22 41 Z" fill="#EF4444"/>
    <path d="M31 26 L35 41 L26 36 L22 41 Z" fill="#DC2626"/>
    <circle cx="22" cy="19" r="14" fill="#FACC15" stroke="#B45309" stroke-width="2.2"/>
    <circle cx="22" cy="19" r="10.2" fill="#FEF08A" stroke="#EAB308" stroke-width="1.3"/>
    <path d="M16 22 L17.5 14.5 L22 18 L26.5 14.5 L28 22 Z" fill="#D97706" stroke="#92400E" stroke-width="1"/>
  </svg>`
);

const LEVEL_CREST_URI = svgToDataUri(
  `<svg xmlns="http://www.w3.org/2000/svg" width="44" height="44" viewBox="0 0 44 44">
    <path d="M22 4 L37 10 V22 C37 31 29 37 22 40 C15 37 7 31 7 22 V10 Z" fill="#4ADE80" stroke="#15803D" stroke-width="2.4"/>
    <path d="M22 7.5 L33.5 12 V22 C33.5 28.5 27.5 33.5 22 36 C16.5 33.5 10.5 28.5 10.5 22 V12 Z" fill="#FDE047" stroke="#CA8A04" stroke-width="1.5"/>
    <circle cx="22" cy="20" r="6.5" fill="#16A34A"/>
    <circle cx="20.5" cy="18.5" r="1.5" fill="#FFFFFF"/>
    <path d="M12 31 H32 V36 L22 39 L12 36 Z" fill="#15803D"/>
    <text x="22" y="36.2" text-anchor="middle" font-size="7.5" font-weight="900" fill="#FEF08A">LVL</text>
  </svg>`
);

const BADGE_MEDAL_GOLD_URI = svgToDataUri(
  `<svg xmlns="http://www.w3.org/2000/svg" width="44" height="44" viewBox="0 0 44 44">
    <path d="M14 25 L10 40 L18 35 L22 40 Z" fill="#EF4444"/>
    <path d="M30 25 L34 40 L26 35 L22 40 Z" fill="#DC2626"/>
    <circle cx="22" cy="18" r="13.5" fill="#FACC15" stroke="#B45309" stroke-width="2"/>
    <circle cx="22" cy="18" r="9.5" fill="#FEF08A" stroke="#D97706" stroke-width="1.3"/>
    <polygon points="22,10.5 24.4,15.2 29.6,16 25.8,19.6 26.8,24.8 22,22.2 17.2,24.8 18.2,19.6 14.4,16 19.6,15.2" fill="#D97706"/>
  </svg>`
);

const BADGE_STAR_GOLD_URI = svgToDataUri(
  `<svg xmlns="http://www.w3.org/2000/svg" width="44" height="44" viewBox="0 0 44 44">
    <rect x="13" y="33" width="18" height="6" rx="2.5" fill="#D97706" stroke="#92400E" stroke-width="1.5"/>
    <rect x="19" y="27" width="6" height="6" fill="#B45309"/>
    <polygon points="22,4 27,14.5 38.5,16 30,24 32,35.5 22,30 12,35.5 14,24 5.5,16 17,14.5" fill="#FACC15" stroke="#B45309" stroke-width="2" stroke-linejoin="round"/>
  </svg>`
);

const BADGE_LOCK_URI = svgToDataUri(
  `<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 40 40">
    <path d="M13 17 V13 C13 8.8 16.2 5.5 20 5.5 C23.8 5.5 27 8.8 27 13 V17" fill="none" stroke="#94A3B8" stroke-width="3.6" stroke-linecap="round"/>
    <rect x="9" y="16" width="22" height="18" rx="4.5" fill="#FACC15" stroke="#B45309" stroke-width="2"/>
    <circle cx="20" cy="24" r="2.6" fill="#78350F"/>
    <rect x="18.8" y="25.2" width="2.4" height="4.5" rx="1" fill="#78350F"/>
  </svg>`
);

const LEAF_LEFT_URI = svgToDataUri(
  `<svg xmlns="http://www.w3.org/2000/svg" width="48" height="40" viewBox="0 0 48 40">
    <path d="M42 32 C22 32, 6 22, 2 8 C16 6, 32 14, 42 32 Z" fill="#22C55E" stroke="#14532D" stroke-width="1.8"/>
    <path d="M44 26 C32 14, 20 5, 16 1 C30 3, 40 12, 44 26 Z" fill="#4ADE80" stroke="#15803D" stroke-width="1.6"/>
  </svg>`
);

const LEAF_RIGHT_URI = svgToDataUri(
  `<svg xmlns="http://www.w3.org/2000/svg" width="48" height="40" viewBox="0 0 48 40">
    <path d="M6 32 C26 32, 42 22, 46 8 C32 6, 16 14, 6 32 Z" fill="#22C55E" stroke="#14532D" stroke-width="1.8"/>
    <path d="M4 26 C16 14, 28 5, 32 1 C18 3, 8 12, 4 26 Z" fill="#4ADE80" stroke="#15803D" stroke-width="1.6"/>
  </svg>`
);

function prefersReducedMotion(): boolean {
  if (Platform.OS === 'web' && typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }
  return false;
}

export function DinoLearningJourneyPanel({
  level,
  levelTitle,
  totalXp,
  xpInCurrentLevel,
  nextLevelXp,
  coinsBalance,
  lessonsCompleted,
  lessonsTotal,
  dailyGoalCompleted,
  dailyGoalTarget,
  accuracyPercent,
  assessedCount,
  streakDays,
  completedRounds,
  totalRounds,
  gameAttemptsCount,
  quizAttemptsCount,
  speakingAttemptsCount,
  totalStars,
  weeklyActivity,
  modules,
  badges,
  unlockedBadgesCount,
  totalBadgesCount,
  recentGames = [],
  loading = false,
  refreshing,
  errorMessage,
  onContinueLearning,
  onRefresh,
  onSelectModule,
}: DinoLearningJourneyPanelProps) {
  const { width } = useResponsive();
  const { mode: lang, t } = useLanguage();
  const achEngine = useAchievementEngine();
  const [showAllBadges, setShowAllBadges] = useState(false);

  const floatAnim = useRef(new Animated.Value(0)).current;
  const shouldAnimate = !prefersReducedMotion();

  useEffect(() => {
    if (!shouldAnimate) {
      floatAnim.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(floatAnim, { toValue: 1, duration: 1300, useNativeDriver: true }),
        Animated.timing(floatAnim, { toValue: 0, duration: 1300, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [shouldAnimate, floatAnim]);

  const dinoFloatY = floatAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -4],
  });

  const isUltraNarrow = width < 350;
  const isMobileScreen = width < 768;
  const ringGridCols = width >= 900 ? 4 : 2;
  const badgeGridCols = width >= 1024 ? 5 : width >= 720 ? 4 : width >= 355 ? 3 : 2;
  const ringSize = isUltraNarrow ? 66 : isMobileScreen ? 72 : 80;

  const safeNextXp = Math.max(1, nextLevelXp);
  const xpNeeded = Math.max(0, safeNextXp - xpInCurrentLevel);
  const xpPct = Math.min(100, Math.round((xpInCurrentLevel / safeNextXp) * 100));

  const lessonsPct = lessonsTotal > 0 ? Math.min(100, Math.round((lessonsCompleted / lessonsTotal) * 100)) : 0;
  const safeDailyTarget = Math.max(1, dailyGoalTarget || 5);
  const dailyGoalPct = Math.min(100, Math.round((dailyGoalCompleted / safeDailyTarget) * 100));
  const safeAccuracyPct = assessedCount > 0 ? Math.min(100, Math.max(0, accuracyPercent)) : 0;
  const streakPct = streakDays > 0 ? Math.min(100, streakDays * 14) : 0;

  const maxWeeklyCount = Math.max(1, ...weeklyActivity.map((d) => d.count));
  const hasWeeklyHistory = weeklyActivity.some((d) => d.count > 0);
  const displayedBadges = showAllBadges ? badges : badges.slice(0, isMobileScreen ? 6 : 10);

  const webShadow =
    Platform.OS === 'web' ? ({ boxShadow: '0 4px 14px rgba(15, 23, 42, 0.08)' } as object) : {};
  const titleShadow =
    Platform.OS === 'web'
      ? ({ textShadow: '0 2px 0 #5C2A0E, 0 3px 8px rgba(0,0,0,0.45)' } as object)
      : {};

  return (
    <View style={styles.root}>
      {/* 1. ILLUSTRATED FOREST HERO BANNER + CONTINUE LEARNING & REFRESH BUTTONS */}
      <View style={[styles.heroCard, webShadow]}>
        <Image source={funzoneForestBanner} style={styles.fullBleedBg} resizeMode="cover" />
        <View style={styles.heroScrim}>
          <View style={styles.heroTopRow}>
            {/* Original 3D Dino Mascot Holding Learning Book */}
            <Animated.View
              style={[
                styles.heroDinoBox,
                isUltraNarrow && styles.heroDinoBoxNarrow,
                width >= 900 && styles.heroDinoBoxDesktop,
                shouldAnimate ? { transform: [{ translateY: dinoFloatY }] } : undefined,
              ]}
            >
              <Image source={dinoJourneyBook} style={styles.heroDinoImg} resizeMode="contain" />
            </Animated.View>

            {/* Wooden Title Board + Leaves + Compass + Golden Ribbon */}
            <View style={styles.heroRightCol}>
              <View style={styles.woodBoardOuter}>
                <Image source={{ uri: LEAF_LEFT_URI }} style={styles.leafLeftImg} resizeMode="contain" />
                <View style={styles.woodPlaque}>
                  <Text
                    style={[
                      styles.woodTitleTxt,
                      isMobileScreen && { fontSize: 19, lineHeight: 22 },
                      isUltraNarrow && { fontSize: 17, lineHeight: 19.5 },
                      titleShadow,
                    ]}
                  >
                    {t('My\nLearning\nJourney', 'என்\nகற்றல்\nபயணம்')}
                  </Text>
                </View>
                <Image source={{ uri: LEAF_RIGHT_URI }} style={styles.leafRightImg} resizeMode="contain" />
                <Image source={{ uri: COMPASS_ICON_URI }} style={styles.compassImg} resizeMode="contain" />

                <View style={styles.ribbonPill}>
                  <Text style={styles.ribbonTxt} numberOfLines={1}>
                    {t('Track • Learn • Grow', 'கண்காணி • கற்க • வளர்')}
                  </Text>
                </View>
              </View>
            </View>
          </View>
        </View>
      </View>

      {/* Equal-Height Action Row directly beneath Hero Banner matching Reference */}
      <View style={[styles.actionBtnsRow, isUltraNarrow && { gap: 7 }]}>
        <Pressable
          accessibilityRole="button"
          onPress={onContinueLearning}
          style={({ pressed }) => [
            styles.continueGreenBtn,
            isUltraNarrow && { flex: 1.38, paddingHorizontal: 8 },
            pressed && { transform: [{ translateY: 1.5 }, { scale: 0.98 }] },
          ]}
        >
          <Text style={[styles.continueGreenTxt, isUltraNarrow && { fontSize: 12 }]} numberOfLines={1}>
            ▶ {t('Continue Learning', 'தொடர்ந்து கற்க')}
          </Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          disabled={refreshing}
          onPress={onRefresh}
          style={({ pressed }) => [
            styles.refreshOutlineBtn,
            isUltraNarrow && { flex: 0.82, paddingHorizontal: 8 },
            refreshing && { opacity: 0.72 },
            pressed && { transform: [{ translateY: 1.5 }, { scale: 0.98 }] },
          ]}
        >
          {refreshing ? (
            <ActivityIndicator size="small" color="#15803D" />
          ) : (
            <Text style={[styles.refreshOutlineTxt, isUltraNarrow && { fontSize: 12 }]} numberOfLines={1}>
              ↻ {t('Refresh', 'புதுப்பி')}
            </Text>
          )}
        </Pressable>
      </View>

      {errorMessage ? (
        <View style={styles.errorBanner} accessibilityRole="alert">
          <Text style={styles.errorTxt}>⚠️ {errorMessage}</Text>
          <Pressable accessibilityRole="button" onPress={onRefresh} style={styles.errorRetryBtn}>
            <Text style={styles.errorRetryTxt}>{t('Retry', 'மீண்டும்')}</Text>
          </Pressable>
        </View>
      ) : null}

      {loading && !modules.length && totalXp === 0 ? (
        <View style={styles.loadingCard}>
          <ActivityIndicator size="small" color="#16A34A" />
          <Text style={styles.loadingTxt}>
            {t('Loading your learning progress...', 'உங்கள் கற்றல் முன்னேற்றம் ஏற்றப்படுகிறது...')}
          </Text>
        </View>
      ) : null}

      {/* 2. COMPACT LEVEL PROGRESS CARD (Natural height, zero wasted empty whitespace!) */}
      <View style={[styles.surfaceCard, webShadow]}>
        <View style={styles.levelHeaderRow}>
          <Image source={{ uri: LEVEL_MEDAL_URI }} style={styles.levelMedalImg} resizeMode="contain" />
          <View style={styles.levelTitleBlock}>
            <Text style={styles.levelHeadingTxt}>
              {t(`Level ${level}: ${levelTitle}`, `நிலை ${level}: ${levelTitle}`)}
            </Text>
            <Text style={styles.levelSubTxt}>
              {t(
                `Next Level: Level ${level + 1} (${xpNeeded} XP needed to level up!)`,
                `அடுத்த நிலை: நிலை ${level + 1} (மேலும் ${xpNeeded} XP தேவை!)`,
              )}
            </Text>
          </View>
          <Image source={{ uri: LEVEL_CREST_URI }} style={styles.levelCrestImg} resizeMode="contain" />
        </View>

        <View style={styles.xpCoinsRow}>
          <View style={styles.xpPillChip}>
            <Text style={styles.xpPillTxt} numberOfLines={1}>
              ⭐ {totalXp.toLocaleString('en-IN')} {t('Lifetime XP', 'மொத்த XP')}
            </Text>
          </View>
          <View style={styles.coinsPillChip}>
            <Text style={styles.coinsPillTxt} numberOfLines={1}>
              🪙 {coinsBalance.toLocaleString('en-IN')} {t('Dino Coins', 'டைனோ நாணயங்கள்')}
            </Text>
          </View>
        </View>

        <View style={styles.xpProgressTrack}>
          <View style={[styles.xpProgressFill, { width: `${Math.max(xpPct > 0 ? 4 : 0, xpPct)}%` }]} />
        </View>

        <View style={styles.levelFooterRow}>
          <Text style={styles.levelFooterTxt}>
            {xpInCurrentLevel} / {safeNextXp} XP {t('toward next level', 'அடுத்த நிலை நோக்கி')} ({xpPct}%)
          </Text>
          <Text style={styles.levelFooterTxt}>
            {t('Rounds Completed:', 'முடித்த சுற்றுகள்:')} {completedRounds}/{totalRounds}
          </Text>
        </View>
      </View>

      {/* 3. COMPACT 4-CARD CIRCULAR PROGRESS OVERVIEW (2x2 on Mobile, 4x1 on Desktop!) */}
      <View
        style={[
          styles.ringsGrid,
          Platform.OS === 'web'
            ? ({
                display: 'grid',
                gridTemplateColumns: `repeat(${ringGridCols}, minmax(0, 1fr))`,
                gap: 10,
                width: '100%',
                alignItems: 'stretch',
              } as any)
            : null,
        ]}
      >
        {(
          [
            {
              key: 'lessons',
              title: t('Lessons Completed', 'முடித்த பாடங்கள்'),
              icon: '📚',
              percent: lessonsPct,
              color: '#16A34A',
              trackColor: '#DCFCE7',
              centerLabel: `${lessonsPct}%`,
              subLabel: `${lessonsCompleted}/${lessonsTotal}`,
              bg: '#F0FDF4',
              border: '#BBF7D0',
            },
            {
              key: 'daily_goal',
              title: t('Daily Learning Goal', 'தினசரி கற்றல் இலக்கு'),
              icon: '🎯',
              percent: dailyGoalPct,
              color: '#EC4899',
              trackColor: '#FCE7F3',
              centerLabel: `${dailyGoalPct}%`,
              subLabel: `${dailyGoalCompleted}/${safeDailyTarget}`,
              bg: '#FDF2F8',
              border: '#FBCFE8',
            },
            {
              key: 'accuracy',
              title: t('Accuracy & Mastery', 'துல்லியமும் திறனும்'),
              icon: '🧠',
              percent: safeAccuracyPct,
              color: '#2563EB',
              trackColor: '#DBEAFE',
              centerLabel: `${safeAccuracyPct}%`,
              subLabel:
                assessedCount > 0
                  ? `${assessedCount} ${assessedCount === 1 ? t('Test', 'தேர்வு') : t('Tests', 'தேர்வுகள்')}`
                  : t('No tests', 'சோதனையில்லை'),
              bg: '#EFF6FF',
              border: '#BFDBFE',
            },
            {
              key: 'streak',
              title: t('Learning Streak', 'கற்றல் தொடர்ச்சி'),
              icon: '🔥',
              percent: streakPct,
              color: '#F59E0B',
              trackColor: '#FEF3C7',
              centerLabel: `${streakDays}`,
              subLabel: streakDays === 1 ? t('Day', 'நாள்') : t('Days', 'நாட்கள்'),
              bg: '#FFFBEB',
              border: '#FDE68A',
            },
          ] as const
        ).map((card) => (
          <View
            key={card.key}
            style={[
              styles.pastelRingCard,
              Platform.OS !== 'web' && {
                width: ringGridCols === 4 ? '23.6%' : '48.2%',
              },
              { backgroundColor: card.bg, borderColor: card.border },
              webShadow,
            ]}
          >
            <DinoCircularProgressRing
              percent={card.percent}
              size={ringSize}
              strokeWidth={isUltraNarrow ? 6 : 7}
              color={card.color}
              trackColor={card.trackColor}
              centerLabel={card.centerLabel}
              subLabel={card.subLabel}
            />
            <View style={styles.ringLabelRow}>
              <Text style={styles.ringIconTxt}>{card.icon}</Text>
              <Text style={[styles.ringTitleTxt, isUltraNarrow && { fontSize: 11.5 }]} numberOfLines={2}>
                {card.title}
              </Text>
            </View>
          </View>
        ))}
      </View>

      {/* 4. WEEKLY ACTIVITY & DAILY PRACTICE */}
      <View style={[styles.surfaceCard, webShadow]}>
        <View style={styles.cardHeaderRow}>
          <Text style={styles.cardHeadingTxt}>
            📅 {t('Weekly Activity & Daily Practice', 'வாராந்திர செயல்பாடு & தினசரி பயிற்சி')}
          </Text>
        </View>

        <View style={styles.weeklyChipsGrid}>
          <View style={[styles.weeklyStatChip, { backgroundColor: '#ECFDF5', borderColor: '#A7F3D0' }]}>
            <Text style={[styles.weeklyChipTxt, { color: '#14532D' }]}>
              🎮 {gameAttemptsCount} {t('Game Plays', 'விளையாட்டுகள்')}
            </Text>
          </View>
          <View style={[styles.weeklyStatChip, { backgroundColor: '#EFF6FF', borderColor: '#BFDBFE' }]}>
            <Text style={[styles.weeklyChipTxt, { color: '#1E3A8A' }]}>
              📝 {quizAttemptsCount} {t('Quizzes', 'வினாடி வினா')}
            </Text>
          </View>
          <View style={[styles.weeklyStatChip, { backgroundColor: '#FFFBEB', borderColor: '#FDE68A' }]}>
            <Text style={[styles.weeklyChipTxt, { color: '#78350F' }]}>
              🎙️ {speakingAttemptsCount} {t('Speaking', 'பேச்சு')}
            </Text>
          </View>
          <View style={[styles.weeklyStatChip, { backgroundColor: '#F5F3FF', borderColor: '#DDD6FE' }]}>
            <Text style={[styles.weeklyChipTxt, { color: '#4C1D95' }]}>
              ⭐ {totalStars} {t('Stars Earned', 'நட்சத்திரங்கள்')}
            </Text>
          </View>
        </View>

        {weeklyActivity.length > 0 && hasWeeklyHistory ? (
          <View style={styles.sevenDayChartBox}>
            <Text style={styles.chartCaptionTxt}>
              {t('Last 7 Days Recorded Practice', 'கடந்த 7 நாட்கள் பயிற்சி')}
            </Text>
            <View style={styles.sevenDayBarsRow}>
              {weeklyActivity.map((d) => {
                const barHeightPct = d.count > 0 ? Math.max(18, Math.round((d.count / maxWeeklyCount) * 100)) : 0;
                return (
                  <View key={d.date} style={styles.dayBarCol}>
                    <Text style={styles.dayBarCount}>{d.count}</Text>
                    <View style={styles.dayBarTrack}>
                      {barHeightPct > 0 ? (
                        <View style={[styles.dayBarFill, { height: `${barHeightPct}%` }]} />
                      ) : null}
                    </View>
                    <Text style={styles.dayBarLabel}>{d.day_label}</Text>
                  </View>
                );
              })}
            </View>
          </View>
        ) : null}
      </View>

      {/* 5. MODULE-WISE ROUND PROGRESS (Zero overflow, content-driven container height) */}
      {modules.length > 0 ? (
        <View style={[styles.surfaceCard, webShadow]}>
          <View style={styles.cardHeaderRow}>
            <Text style={styles.cardHeadingTxt}>
              🚀 {t('Module-Wise Round Progress', 'பிரிவு வாரியான சுற்று முன்னேற்றம்')}
            </Text>
          </View>

          <View style={styles.modulesList}>
            {modules.map((mod) => {
              const barPct = mod.completed_rounds > 0 ? Math.max(3, Math.min(100, mod.progress_percent)) : 0;
              return (
                <Pressable
                  key={mod.module_key}
                  accessibilityRole="button"
                  accessibilityLabel={`${mod.title}: ${mod.completed_rounds} of ${mod.published_rounds} rounds`}
                  onPress={() => onSelectModule(mod)}
                  style={({ pressed }) => [styles.moduleRowCard, pressed && styles.moduleRowPressed]}
                >
                  <View style={styles.moduleRowTop}>
                    <View style={styles.moduleLeftMeta}>
                      <Text style={styles.moduleEmojiTxt}>{mod.emoji}</Text>
                      <Text style={styles.moduleNameTxt}>
                        {t(mod.title, mod.tamil_title)}
                      </Text>
                    </View>
                    <View style={styles.moduleRightMeta}>
                      <Text style={styles.moduleCountTxt}>
                        {mod.completed_rounds}/{mod.published_rounds} ({mod.progress_percent}%)
                      </Text>
                      <Text style={styles.moduleChevronTxt}>›</Text>
                    </View>
                  </View>
                  <View style={styles.moduleProgressTrack}>
                    {barPct > 0 ? (
                      <View
                        style={[
                          styles.moduleProgressFill,
                          {
                            width: `${barPct}%`,
                            backgroundColor: mod.color_hex || '#16A34A',
                          },
                        ]}
                      />
                    ) : null}
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : null}

      {/* 6. ACHIEVEMENTS & UNLOCKED BADGES GRID + VIEW ALL */}
      {badges.length > 0 ? (
        <View style={[styles.surfaceCard, webShadow]}>
          <View style={styles.badgesHeaderRow}>
            <Text style={styles.cardHeadingTxt}>
              🏆 {t('Achievements & Unlocked Badges', 'சாதனைகள் & பதக்கங்கள்')} ({unlockedBadgesCount}/
              {totalBadgesCount})
            </Text>
            {badges.length > (isMobileScreen ? 6 : 10) ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => setShowAllBadges((v) => !v)}
                style={({ pressed }) => [styles.viewAllGreenBtn, pressed && { opacity: 0.85 }]}
              >
                <Text style={styles.viewAllGreenTxt}>
                  {showAllBadges ? t('Show Less', 'குறை') : `${t('View All', 'அனைத்தும்')} ›`}
                </Text>
              </Pressable>
            ) : null}
          </View>

          <View
            style={[
              styles.badgesGridWrap,
              Platform.OS === 'web'
                ? ({
                    display: 'grid',
                    gridTemplateColumns: `repeat(${badgeGridCols}, minmax(0, 1fr))`,
                    gap: 8,
                    width: '100%',
                    alignItems: 'stretch',
                  } as any)
                : null,
            ]}
          >
            {displayedBadges.map((b, idx) => {
              const badgeArtworkUri = b.unlocked
                ? idx % 2 === 0
                  ? BADGE_MEDAL_GOLD_URI
                  : BADGE_STAR_GOLD_URI
                : BADGE_LOCK_URI;

              return (
                <View
                  key={b.id}
                  style={[
                    styles.badgeItemCard,
                    Platform.OS !== 'web' && {
                      width: badgeGridCols === 3 ? '31.5%' : '48.2%',
                    },
                    b.unlocked ? styles.badgeItemUnlocked : styles.badgeItemLocked,
                  ]}
                >
                  <Image source={{ uri: badgeArtworkUri }} style={styles.badgeArtworkImg} resizeMode="contain" />
                  <Text
                    style={[
                      styles.badgeItemTitle,
                      !b.unlocked && styles.badgeItemTitleLocked,
                    ]}
                  >
                    {b.title}
                  </Text>
                  <Text
                    style={[
                      styles.badgeItemXp,
                      !b.unlocked && styles.badgeItemXpLocked,
                    ]}
                  >
                    (+{b.points_value} XP)
                  </Text>
                </View>
              );
            })}
          </View>
        </View>
      ) : null}

      {/* Verified Shareable Achievements Strip (Only when student has earned eligible milestones) */}
      {achEngine && achEngine.achievements.length > 0 ? (
        <View style={[styles.surfaceCard, webShadow]}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
            <Text style={styles.cardHeadingTxt}>
              🌟 {t('Shareable Achievement Cards', 'பகிரக்கூடிய சாதனை அட்டைகள்')} ({achEngine.achievements.length})
            </Text>
          </View>
          <View style={{ gap: 8 }}>
            {achEngine.achievements.slice(0, 8).map((ach) => (
              <View
                key={ach.id}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  backgroundColor: '#FFFBEB',
                  borderRadius: 14,
                  borderWidth: 1.5,
                  borderColor: '#FDE047',
                  paddingHorizontal: 12,
                  paddingVertical: 10,
                }}
              >
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text numberOfLines={1} style={{ fontSize: 13.5, fontWeight: '900', color: '#14532D' }}>
                    🏆 {lang === 'ta' ? ach.title_ta || ach.title_en : ach.title_en}
                  </Text>
                  <Text numberOfLines={1} style={{ fontSize: 11.5, fontWeight: '700', color: '#78350F', marginTop: 2 }}>
                    {lang === 'ta' ? ach.description_ta || ach.description_en : ach.description_en}
                  </Text>
                </View>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => achEngine.openSharePreview(ach)}
                  style={{
                    backgroundColor: '#FACC15',
                    borderRadius: 999,
                    borderWidth: 1.5,
                    borderColor: '#CA8A04',
                    paddingHorizontal: 12,
                    paddingVertical: 6,
                  }}
                >
                  <Text style={{ fontSize: 12, fontWeight: '900', color: '#451A03' }}>
                    📤 {t('Share', 'பகிர்')}
                  </Text>
                </Pressable>
              </View>
            ))}
          </View>
        </View>
      ) : null}

      {/* Compact Recent Learning & Game Activities when available */}
      {recentGames.length > 0 ? (
        <View style={[styles.surfaceCard, webShadow]}>
          <Text style={styles.cardHeadingTxt}>
            🎮 {t('Recent Learning & Game Activities', 'சமீபத்திய கற்றல் செயல்பாடுகள்')}
          </Text>
          <View style={styles.recentStack}>
            {recentGames.slice(0, 5).map((g) => (
              <View key={g.id} style={styles.recentRow}>
                <Text style={styles.recentTitle} numberOfLines={1}>
                  {g.challenge_title}
                </Text>
                <Text style={styles.recentScore}>
                  {g.score_percent}% • +{g.points_earned} XP
                </Text>
              </View>
            ))}
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    width: '100%',
    gap: 12,
    paddingBottom: Platform.OS === 'web' ? ('max(64px, env(safe-area-inset-bottom, 64px))' as any) : 64,
  },

  // ── 1. Forest Hero Banner matching Approved Reference ──────────────────────
  heroCard: {
    width: '100%',
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: '#4ADE80',
    position: 'relative',
    backgroundColor: '#14532D',
  },
  fullBleedBg: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    height: '100%',
  },
  heroScrim: {
    paddingHorizontal: 10,
    paddingVertical: 10,
    backgroundColor: 'rgba(10, 48, 28, 0.14)',
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  heroDinoBox: {
    width: 118,
    height: 146,
    alignItems: 'center',
    justifyContent: 'flex-end',
    flexShrink: 0,
  },
  heroDinoBoxNarrow: {
    width: 94,
    height: 120,
  },
  heroDinoBoxDesktop: {
    width: 148,
    height: 176,
  },
  heroDinoImg: {
    width: '100%',
    height: '100%',
  },
  heroRightCol: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  woodBoardOuter: {
    position: 'relative',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingTop: 4,
    maxWidth: '100%',
  },
  leafLeftImg: {
    position: 'absolute',
    left: -2,
    top: 8,
    width: 34,
    height: 28,
    zIndex: 2,
  },
  leafRightImg: {
    position: 'absolute',
    right: -2,
    top: 12,
    width: 34,
    height: 28,
    zIndex: 2,
  },
  compassImg: {
    position: 'absolute',
    right: 4,
    top: -4,
    width: 36,
    height: 36,
    zIndex: 4,
  },
  woodPlaque: {
    backgroundColor: '#7C3812',
    borderColor: '#A14D1A',
    borderWidth: 2.5,
    borderBottomWidth: 5,
    borderBottomColor: '#4A2008',
    borderRadius: 18,
    paddingHorizontal: 20,
    paddingVertical: 8,
    minWidth: 164,
    alignItems: 'center',
    justifyContent: 'center',
  },
  woodTitleTxt: {
    color: '#FEF08A',
    fontSize: 23,
    lineHeight: 26,
    fontWeight: '900',
    textAlign: 'center',
  },
  ribbonPill: {
    marginTop: -6,
    backgroundColor: '#FACC15',
    borderColor: '#B45309',
    borderWidth: 2,
    borderBottomWidth: 3.5,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 2.5,
    zIndex: 3,
  },
  ribbonTxt: {
    color: '#451A03',
    fontSize: 11.5,
    fontWeight: '900',
  },

  // Action Buttons
  actionBtnsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    width: '100%',
  },
  continueGreenBtn: {
    flex: 1,
    minWidth: 0,
    height: 44,
    backgroundColor: '#16A34A',
    borderColor: '#86EFAC',
    borderWidth: 1.5,
    borderBottomWidth: 4,
    borderBottomColor: '#14532D',
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  continueGreenTxt: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '900',
  },
  refreshOutlineBtn: {
    flex: 1,
    minWidth: 0,
    height: 44,
    backgroundColor: '#FFFFFF',
    borderColor: '#22C55E',
    borderWidth: 1.8,
    borderBottomWidth: 3.5,
    borderBottomColor: '#15803D',
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  refreshOutlineTxt: {
    color: '#14532D',
    fontSize: 14,
    fontWeight: '900',
  },

  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
    borderWidth: 1.5,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  errorTxt: {
    flex: 1,
    color: '#B91C1C',
    fontSize: 13,
    fontWeight: '800',
  },
  errorRetryBtn: {
    backgroundColor: '#DC2626',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  errorRetryTxt: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '900',
  },
  loadingCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: '#BBF7D0',
    paddingVertical: 14,
  },
  loadingTxt: {
    color: '#14532D',
    fontSize: 13.5,
    fontWeight: '800',
  },

  // ── 2. Shared Natural-Height Card Surface (NEVER flex: 1!) ────────────────
  surfaceCard: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: '#DCEEE2',
    padding: 14,
    gap: 10,
  },
  levelHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  levelMedalImg: {
    width: 38,
    height: 38,
    flexShrink: 0,
  },
  levelTitleBlock: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  levelHeadingTxt: {
    fontSize: 15.5,
    fontWeight: '900',
    color: '#0F172A',
  },
  levelSubTxt: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },
  levelCrestImg: {
    width: 38,
    height: 38,
    flexShrink: 0,
  },
  xpCoinsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
  },
  xpPillChip: {
    backgroundColor: '#FEF9C3',
    borderColor: '#FDE047',
    borderWidth: 1.5,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 5,
  },
  xpPillTxt: {
    color: '#78350F',
    fontSize: 13,
    fontWeight: '900',
  },
  coinsPillChip: {
    backgroundColor: '#DCFCE7',
    borderColor: '#86EFAC',
    borderWidth: 1.5,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 5,
  },
  coinsPillTxt: {
    color: '#14532D',
    fontSize: 13,
    fontWeight: '900',
  },
  xpProgressTrack: {
    height: 11,
    borderRadius: 999,
    backgroundColor: '#E2E8F0',
    overflow: 'hidden',
    width: '100%',
  },
  xpProgressFill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: '#16A34A',
  },
  levelFooterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 6,
  },
  levelFooterTxt: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },

  // ── 3. Circular Progress Grid ──────────────────────────────────────────────
  ringsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    width: '100%',
  },
  pastelRingCard: {
    borderRadius: 18,
    borderWidth: 1.5,
    paddingVertical: 12,
    paddingHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    minWidth: 0,
  },
  ringLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingHorizontal: 2,
  },
  ringIconTxt: {
    fontSize: 14,
    flexShrink: 0,
  },
  ringTitleTxt: {
    fontSize: 12.5,
    lineHeight: 15,
    fontWeight: '800',
    color: '#1E293B',
    textAlign: 'center',
    flexShrink: 1,
  },

  // ── 4. Weekly Activity ─────────────────────────────────────────────────────
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  cardHeadingTxt: {
    fontSize: 15.5,
    fontWeight: '900',
    color: '#0F172A',
    flexShrink: 1,
  },
  weeklyChipsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  weeklyStatChip: {
    borderRadius: 999,
    borderWidth: 1.4,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  weeklyChipTxt: {
    fontSize: 12,
    fontWeight: '800',
  },
  sevenDayChartBox: {
    marginTop: 2,
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 10,
    gap: 8,
  },
  chartCaptionTxt: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#475569',
  },
  sevenDayBarsRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 6,
    height: 76,
  },
  dayBarCol: {
    flex: 1,
    alignItems: 'center',
    gap: 3,
    height: '100%',
    justifyContent: 'flex-end',
  },
  dayBarCount: {
    fontSize: 10,
    fontWeight: '800',
    color: '#15803D',
  },
  dayBarTrack: {
    width: '68%',
    maxWidth: 24,
    flex: 1,
    backgroundColor: '#E2E8F0',
    borderRadius: 6,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  dayBarFill: {
    width: '100%',
    backgroundColor: '#22C55E',
    borderRadius: 6,
  },
  dayBarLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#64748B',
  },

  // ── 5. Module-Wise Progress Rows ───────────────────────────────────────────
  modulesList: {
    gap: 8,
    width: '100%',
  },
  moduleRowCard: {
    width: '100%',
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    borderWidth: 1.3,
    borderColor: '#E2E8F0',
    paddingHorizontal: 11,
    paddingVertical: 9,
    gap: 6,
  },
  moduleRowPressed: {
    backgroundColor: '#F0FDF4',
    borderColor: '#86EFAC',
  },
  moduleRowTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  moduleLeftMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    minWidth: 0,
  },
  moduleEmojiTxt: {
    fontSize: 16,
    flexShrink: 0,
  },
  moduleNameTxt: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#0F172A',
    flexShrink: 1,
  },
  moduleRightMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 0,
  },
  moduleCountTxt: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#334155',
  },
  moduleChevronTxt: {
    fontSize: 18,
    fontWeight: '900',
    color: '#16A34A',
    lineHeight: 20,
  },
  moduleProgressTrack: {
    height: 8,
    borderRadius: 999,
    backgroundColor: '#E2E8F0',
    overflow: 'hidden',
    width: '100%',
  },
  moduleProgressFill: {
    height: '100%',
    borderRadius: 999,
  },

  // ── 6. Achievements & Badges Grid ──────────────────────────────────────────
  badgesHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  viewAllGreenBtn: {
    backgroundColor: '#16A34A',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 5,
    flexShrink: 0,
  },
  viewAllGreenTxt: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '900',
  },
  badgesGridWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    width: '100%',
  },
  badgeItemCard: {
    borderRadius: 16,
    borderWidth: 1.5,
    paddingVertical: 10,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    minWidth: 0,
  },
  badgeItemUnlocked: {
    backgroundColor: '#FEFCE8',
    borderColor: '#FACC15',
  },
  badgeItemLocked: {
    backgroundColor: '#F5F3FF',
    borderColor: '#DDD6FE',
  },
  badgeArtworkImg: {
    width: 36,
    height: 36,
  },
  badgeItemTitle: {
    fontSize: 11.5,
    lineHeight: 14,
    fontWeight: '900',
    color: '#78350F',
    textAlign: 'center',
  },
  badgeItemTitleLocked: {
    color: '#334155',
  },
  badgeItemXp: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#B45309',
    textAlign: 'center',
  },
  badgeItemXpLocked: {
    color: '#6D28D9',
  },

  recentStack: {
    gap: 6,
  },
  recentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 11,
    paddingVertical: 8,
  },
  recentTitle: {
    flex: 1,
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
  },
  recentScore: {
    fontSize: 12,
    fontWeight: '800',
    color: '#15803D',
  },
});
