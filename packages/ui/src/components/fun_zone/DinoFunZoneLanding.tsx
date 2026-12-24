/// <reference path="../../assets.d.ts" />
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  ImageSourcePropType,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import forestBannerBg from '../../assets/funzone-forest-banner.webp';
import cardDrawingImg from '../../assets/funzone-card-drawing.webp';
import cardTracingImg from '../../assets/funzone-card-tracing.webp';
import cardStoryImg from '../../assets/funzone-card-story.webp';
import cardRhymesImg from '../../assets/funzone-card-rhymes.webp';
import { useResponsive } from '../../hooks/useResponsive';
import { useLanguage } from '../../theme/LanguageContext';
import { useStudentAuth } from '../../theme/StudentAuthContext';
import { radii } from '../../theme/tokens';
import { FunZoneMascot, WoodenTitleBoard } from './FunZoneShared';

export type FunZoneActivityKey = 'drawing' | 'tracing' | 'storytelling' | 'rhymes';

export interface DinoFunZoneLandingProps {
  apiUrl: string;
  onSelectActivity: (activity: FunZoneActivityKey) => void;
}

interface OverviewStats {
  drawing_templates_count: number;
  drawing_completed_count: number;
  drawing_lessons_count: number;
  my_artworks_count: number;
  lessons_completed_count: number;
  tracing_total_count: number;
  tracing_completed_count: number;
  stories_total_count: number;
  stories_completed_count: number;
  rhymes_total_count: number;
  rhymes_completed_count: number;
  coins_balance: number;
  total_xp: number;
  level: number;
  rank?: number | null;
}

export function DinoFunZoneLanding({ apiUrl, onSelectActivity }: DinoFunZoneLandingProps) {
  const { width } = useResponsive();
  const { isTamil, t } = useLanguage();
  const { sessionToken, handleUnauthorized } = useStudentAuth();
  const [stats, setStats] = useState<OverviewStats | null>(null);
  const [loading, setLoading] = useState(false);

  const isWide = width >= 720;
  const isNarrow = width < 330;
  const isTightPhone = width < 380;
  const activeLang = isTamil ? 'ta' : 'en';

  const loadOverview = useCallback(async () => {
    if (!sessionToken) return;
    setLoading(true);
    try {
      const res = await fetch(`${apiUrl}/student/fun-zone/overview?language=${activeLang}`, {
        headers: { Authorization: `Bearer ${sessionToken}` },
      });
      if (res.status === 401) {
        handleUnauthorized();
        return;
      }
      if (res.ok) {
        const body = (await res.json()) as OverviewStats;
        setStats(body);
      }
    } finally {
      setLoading(false);
    }
  }, [apiUrl, activeLang, sessionToken, handleUnauthorized]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const cards: {
    key: FunZoneActivityKey;
    title: string;
    taTitle: string;
    desc: string;
    taDesc: string;
    cta: string;
    taCta: string;
    bg: string;
    border: string;
    titleColor: string;
    badgeBg: string;
    badgeBorder: string;
    badgeTextColor: string;
    btnColor: string;
    illus: ImageSourcePropType;
    progIcon: string;
    progressTxt: string;
  }[] = [
    {
      key: 'drawing',
      title: 'Drawing &\nColouring',
      taTitle: 'வரைதல் &\nவண்ணம்',
      desc: 'Draw, colour and create your own artwork!',
      taDesc: 'படம் வரைந்து வண்ணம் தீட்டுங்கள்!',
      cta: 'Start Drawing',
      taCta: 'தொடங்குக',
      bg: '#FFEBF3',
      border: '#F9A8D4',
      titleColor: '#581C87',
      badgeBg: '#FCE7F3',
      badgeBorder: '#FBCFE8',
      badgeTextColor: '#831843',
      btnColor: '#EC4899',
      illus: cardDrawingImg,
      progIcon: '🎨',
      progressTxt: stats
        ? t(
            `${stats.drawing_completed_count} / ${stats.drawing_templates_count} Completed`,
            `${stats.drawing_completed_count} / ${stats.drawing_templates_count} முடிந்தது`
          )
        : t('0 / 30 Completed', '0 / 30 முடிந்தது'),
    },
    {
      key: 'tracing',
      title: 'Trace with\nDino',
      taTitle: 'எழுத்துப்\nபயிற்சி',
      desc: 'Learn letters, numbers and shapes!',
      taDesc: 'எழுத்து, எண் & வடிவப் பயிற்சி!',
      cta: 'Start Tracing',
      taCta: 'பயிற்சி செய்',
      bg: '#E8F4FF',
      border: '#93C5FD',
      titleColor: '#1E3A8A',
      badgeBg: '#FEF9C3',
      badgeBorder: '#FDE047',
      badgeTextColor: '#713F12',
      btnColor: '#16A34A',
      illus: cardTracingImg,
      progIcon: '✏️',
      progressTxt: stats
        ? t(
            `${stats.tracing_completed_count} / ${stats.tracing_total_count} Completed`,
            `${stats.tracing_completed_count} / ${stats.tracing_total_count} முடிந்தது`
          )
        : t('0 / 195 Completed', '0 / 195 முடிந்தது'),
    },
    {
      key: 'storytelling',
      title: 'Storytelling',
      taTitle: 'கதை நேரம்',
      desc: 'Read and listen to wonderful stories!',
      taDesc: 'அழகான கதைகள் படித்து மகிழ்க!',
      cta: 'Read Stories',
      taCta: 'கதை படி',
      bg: '#FFF8DA',
      border: '#FCD34D',
      titleColor: '#78350F',
      badgeBg: '#FEF3C7',
      badgeBorder: '#FDE68A',
      badgeTextColor: '#78350F',
      btnColor: '#EA580C',
      illus: cardStoryImg,
      progIcon: '📖',
      progressTxt: stats
        ? t(
            `${stats.stories_completed_count} / ${stats.stories_total_count} Stories Read`,
            `${stats.stories_completed_count} / ${stats.stories_total_count} கதைகள்`
          )
        : t('0 / 10 Stories Read', '0 / 10 கதைகள்'),
    },
    {
      key: 'rhymes',
      title: 'Rhymes',
      taTitle: 'பாடல்கள்',
      desc: 'Sing along and learn with music!',
      taDesc: 'இசையுடன் சேர்ந்து பாடுங்கள்!',
      cta: 'Play Rhymes',
      taCta: 'பாடல் கேள்',
      bg: '#F3EBFF',
      border: '#C4B5FD',
      titleColor: '#5B21B6',
      badgeBg: '#FAF5FF',
      badgeBorder: '#DDD6FE',
      badgeTextColor: '#5B21B6',
      btnColor: '#7C3AED',
      illus: cardRhymesImg,
      progIcon: '🎵',
      progressTxt: stats
        ? t(
            `${stats.rhymes_completed_count} / ${stats.rhymes_total_count} Rhymes Played`,
            `${stats.rhymes_completed_count} / ${stats.rhymes_total_count} பாடல்கள்`
          )
        : t('0 / 10 Rhymes Played', '0 / 10 பாடல்கள்'),
    },
  ];

  return (
    <View style={styles.root}>
      {/* REFERENCE FOREST BANNER + WOODEN "DINO FUN ZONE" SIGN + COMPACT CREAM STATS BAR */}
      <View style={styles.bannerOuter}>
        <View style={styles.forestStage}>
          <Image source={forestBannerBg} style={styles.forestBgImg} resizeMode="cover" />
          <View style={[styles.heroTopRow, isTightPhone && styles.heroTopRowTight]}>
            <View style={styles.painterMascotWrap}>
              <FunZoneMascot activity="painting" size={isWide ? 108 : isTightPhone ? 74 : 88} />
            </View>
            <View style={styles.heroBoardCol}>
              <WoodenTitleBoard
                title={t('Dino Fun Zone', 'டைனோ மகிழ் உலகம்')}
                subtitle={t(
                  'Draw • Colour • Trace • Read • Sing • Learn',
                  'வரை • எழுது • படி • பாடு • கற்றுக்கொள்'
                )}
                compact={!isWide}
              />
            </View>
          </View>
        </View>

        {loading && !stats ? (
          <View style={styles.statsStrip}>
            <ActivityIndicator size="small" color="#16A34A" />
          </View>
        ) : stats ? (
          <View style={styles.statsStrip}>
            <View style={styles.statSegment}>
              <Text style={styles.statEmoji}>🪙</Text>
              <View style={styles.statTextGroup}>
                <Text style={styles.statLabel} numberOfLines={1}>
                  {t('Dino Coins', 'நாணயங்கள்')}
                </Text>
                <Text style={styles.statValue}>{stats.coins_balance}</Text>
              </View>
            </View>

            <View style={styles.statDivider} />

            <View style={styles.statSegment}>
              <Text style={styles.statEmoji}>⭐</Text>
              <View style={styles.statTextGroup}>
                <Text style={styles.statLabel} numberOfLines={1}>
                  {t('Earned XP', 'பெற்ற XP')}
                </Text>
                <Text style={styles.statValue}>{stats.total_xp}</Text>
              </View>
            </View>

            <View style={styles.statDivider} />

            <View style={styles.statSegment}>
              <Text style={styles.statEmoji}>📶</Text>
              <Text style={[styles.statLevelTxt, isTightPhone && { fontSize: 12 }]} numberOfLines={1}>
                {t(`Level ${stats.level}`, `நிலை ${stats.level}`)}
              </Text>
            </View>

            {typeof stats.rank === 'number' && stats.rank > 0 ? (
              <>
                <View style={styles.statDivider} />
                <View style={styles.statSegment}>
                  <Text style={styles.statEmoji}>🏅</Text>
                  <Text style={[styles.statLevelTxt, isTightPhone && { fontSize: 12 }]} numberOfLines={1}>
                    {t(`Rank #${stats.rank}`, `தரம் #${stats.rank}`)}
                  </Text>
                </View>
              </>
            ) : null}
          </View>
        ) : null}
      </View>

      {/* 2x2 ILLUSTRATED PASTEL ACTIVITY GRID MATCHING REFERENCE DESIGN */}
      <View style={[styles.gridWrap, isWide && styles.gridWrapWide]}>
        {cards.map((card) => (
          <Pressable
            key={card.key}
            accessibilityRole="button"
            onPress={() => onSelectActivity(card.key)}
            style={({ pressed }) => [
              styles.card,
              isWide && styles.cardWide,
              isNarrow && styles.cardFull,
              !isWide && !isNarrow && styles.cardTwoColMobile,
              { backgroundColor: card.bg, borderColor: card.border },
              pressed && { opacity: 0.93, transform: [{ scale: 0.985 }] },
            ]}
          >
            <View style={[styles.cardTopRow, isWide && styles.cardTopRowWide]}>
              <Image
                source={card.illus}
                style={[
                  styles.cardIllus,
                  isWide
                    ? styles.cardIllusWide
                    : isTightPhone
                      ? styles.cardIllusTight
                      : styles.cardIllusMobile,
                ]}
                resizeMode="contain"
              />
              <View style={styles.cardCopyCol}>
                <Text
                  adjustsFontSizeToFit
                  minimumFontScale={0.78}
                  style={[
                    styles.cardTitle,
                    isWide && styles.cardTitleWide,
                    isTightPhone && styles.cardTitleTight,
                    isTamil && !isWide && styles.cardTitleTamilCompact,
                    { color: card.titleColor },
                  ]}
                  numberOfLines={2}
                >
                  {t(card.title, card.taTitle)}
                </Text>
                <Text
                  style={[
                    styles.cardDesc,
                    isWide && styles.cardDescWide,
                    isTightPhone && styles.cardDescTight,
                  ]}
                  numberOfLines={4}
                >
                  {t(card.desc, card.taDesc)}
                </Text>
              </View>
            </View>

            <View
              style={[
                styles.progressPill,
                { backgroundColor: card.badgeBg, borderColor: card.badgeBorder },
              ]}
            >
              <Text
                style={[
                  styles.progressPillTxt,
                  isTightPhone && styles.progressPillTxtTight,
                  { color: card.badgeTextColor },
                ]}
                numberOfLines={1}
              >
                {card.progIcon} {card.progressTxt}
              </Text>
            </View>

            <View style={[styles.ctaBtn, isWide && styles.ctaBtnWide, { backgroundColor: card.btnColor }]}>
              <Text style={[styles.ctaBtnTxt, isTightPhone && styles.ctaBtnTxtTight]} numberOfLines={1}>
                ▶ {t(card.cta, card.taCta)}
              </Text>
            </View>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: 10,
    width: '100%',
    maxWidth: 960,
    alignSelf: 'center',
    paddingBottom: 14,
  },
  bannerOuter: {
    width: '100%',
    gap: 0,
  },
  forestStage: {
    position: 'relative',
    width: '100%',
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: '#86EFAC',
    paddingHorizontal: 10,
    paddingTop: 10,
    paddingBottom: 18,
    minHeight: 112,
    justifyContent: 'center',
    backgroundColor: '#DCFCE7',
  },
  forestBgImg: {
    position: 'absolute',
    inset: 0,
    width: '100%',
    height: '100%',
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    zIndex: 2,
  },
  heroTopRowTight: {
    gap: 4,
  },
  painterMascotWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroBoardCol: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
  },
  statsStrip: {
    marginTop: -12,
    marginHorizontal: 6,
    zIndex: 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-evenly',
    backgroundColor: '#FFFDF2',
    borderRadius: 18,
    borderWidth: 2,
    borderColor: '#FCD34D',
    paddingVertical: 7,
    paddingHorizontal: 8,
    shadowColor: '#0F172A',
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
  },
  statSegment: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 4,
    minWidth: 0,
  },
  statEmoji: {
    fontSize: 18,
  },
  statTextGroup: {
    alignItems: 'flex-start',
    minWidth: 0,
  },
  statLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: '#78350F',
    lineHeight: 12,
  },
  statValue: {
    fontSize: 15,
    fontWeight: '900',
    color: '#1E293B',
    lineHeight: 17,
  },
  statLevelTxt: {
    fontSize: 13.5,
    fontWeight: '900',
    color: '#14532D',
  },
  statDivider: {
    width: 1.5,
    height: 26,
    backgroundColor: '#FDE68A',
  },
  gridWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 8,
    width: '100%',
  },
  gridWrapWide: {
    gap: 14,
  },
  card: {
    borderRadius: radii.xl,
    borderWidth: 2,
    padding: 8,
    gap: 6,
    justifyContent: 'space-between',
    shadowColor: '#0F172A',
    shadowOpacity: 0.06,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
  },
  cardTwoColMobile: {
    width: '48.6%',
  },
  cardWide: {
    width: '48.8%',
    padding: 16,
    gap: 10,
  },
  cardFull: {
    width: '100%',
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  cardTopRowWide: {
    gap: 14,
  },
  cardIllus: {
    flexShrink: 0,
  },
  cardIllusTight: {
    width: 60,
    height: 68,
  },
  cardIllusMobile: {
    width: 72,
    height: 80,
  },
  cardIllusWide: {
    width: 132,
    height: 136,
  },
  cardCopyCol: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  cardTitle: {
    fontSize: 12.5,
    fontWeight: '900',
    lineHeight: 15.5,
  },
  cardTitleTight: {
    fontSize: 11.5,
    lineHeight: 14.5,
  },
  cardTitleTamilCompact: {
    fontSize: 11.5,
    lineHeight: 15,
  },
  cardTitleWide: {
    fontSize: 19,
    lineHeight: 23,
  },
  cardDesc: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#334155',
    lineHeight: 13.5,
  },
  cardDescTight: {
    fontSize: 10,
    lineHeight: 13,
  },
  cardDescWide: {
    fontSize: 14,
    lineHeight: 19,
  },
  progressPill: {
    alignSelf: 'center',
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 9,
    paddingVertical: 3,
    maxWidth: '100%',
  },
  progressPillTxt: {
    fontSize: 10.5,
    fontWeight: '900',
    textAlign: 'center',
  },
  progressPillTxtTight: {
    fontSize: 10,
  },
  ctaBtn: {
    borderRadius: 999,
    paddingVertical: 8,
    paddingHorizontal: 10,
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    shadowColor: '#0F172A',
    shadowOpacity: 0.12,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
  },
  ctaBtnWide: {
    paddingVertical: 11,
  },
  ctaBtnTxt: {
    fontSize: 12.5,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: 0.2,
  },
  ctaBtnTxtTight: {
    fontSize: 11.5,
  },
});
