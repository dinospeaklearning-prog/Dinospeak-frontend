/// <reference path="../../assets.d.ts" />
import React, { useCallback, useEffect, useState } from 'react';
import {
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

// Instant in-memory cache per student & language so re-opening Fun Zone avoids blank loaders
const overviewCache = new Map<string, OverviewStats>();

export function invalidateFunZoneOverviewCache() {
  overviewCache.clear();
}

export function DinoFunZoneLanding({ apiUrl, onSelectActivity }: DinoFunZoneLandingProps) {
  const { width } = useResponsive();
  const { isTamil, t } = useLanguage();
  const { sessionToken, student, handleUnauthorized } = useStudentAuth();

  const isWide = width >= 720;
  const isTightPhone = width < 380;
  const activeLang: 'en' | 'ta' = isTamil ? 'ta' : 'en';
  const cacheKey = `${student?.id ?? 0}:${activeLang}`;

  const [stats, setStats] = useState<OverviewStats | null>(() => overviewCache.get(cacheKey) ?? null);
  const [loading, setLoading] = useState<boolean>(() => !overviewCache.has(cacheKey));

  const loadOverview = useCallback(async () => {
    if (!sessionToken) return;
    const cached = overviewCache.get(cacheKey);
    if (cached) {
      setStats(cached);
      setLoading(false);
    } else {
      setLoading(true);
    }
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
        overviewCache.set(cacheKey, body);
        setStats(body);
      }
    } finally {
      setLoading(false);
    }
  }, [apiUrl, activeLang, cacheKey, sessionToken, handleUnauthorized]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  // Immediately reuse authenticated student summary from StudentAuthContext (no temporary 0 flash)
  const displayCoins = stats?.coins_balance ?? student?.coinsBalance ?? null;
  const displayXp = stats?.total_xp ?? student?.totalXp ?? null;
  const displayLevel = stats?.level ?? student?.level ?? null;

  const formatProg = (done: number | undefined, total: number | undefined, unitEn: string, unitTa: string) => {
    if (typeof done === 'number' && typeof total === 'number') {
      return t(`${done} / ${total} ${unitEn}`, `${done} / ${total} ${unitTa}`);
    }
    return loading ? t('Syncing progress...', 'விவரம் ஏற்றப்படுகிறது...') : t('Ready to play', 'தயார்');
  };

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
      title: 'Drawing & Colouring',
      taTitle: 'வரைதல் & வண்ணம்',
      desc: 'Draw, colour and create your own artwork!',
      taDesc: 'படம் வரைந்து வண்ணம் தீட்டி மகிழுங்கள்!',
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
      progressTxt: formatProg(
        stats?.drawing_completed_count,
        stats?.drawing_templates_count,
        'Completed',
        'முடிந்தது'
      ),
    },
    {
      key: 'tracing',
      title: 'Trace with Dino',
      taTitle: 'டைனோவுடன் எழுது',
      desc: 'Learn letters, numbers and shapes!',
      taDesc: 'எழுத்துகள், எண்கள் மற்றும் வடிவங்களை எழுதிப் பழகுங்கள்!',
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
      progressTxt: formatProg(
        stats?.tracing_completed_count,
        stats?.tracing_total_count,
        'Completed',
        'முடிந்தது'
      ),
    },
    {
      key: 'storytelling',
      title: 'Storytelling',
      taTitle: 'கதை நேரம்',
      desc: 'Read and listen to wonderful stories!',
      taDesc: 'அழகான கதைகளைப் படித்து கேட்டு மகிழுங்கள்!',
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
      progressTxt: formatProg(
        stats?.stories_completed_count,
        stats?.stories_total_count,
        'Stories Read',
        'கதைகள்'
      ),
    },
    {
      key: 'rhymes',
      title: 'Rhymes',
      taTitle: 'பாடல்கள்',
      desc: 'Sing along and learn with music!',
      taDesc: 'இசையுடன் சேர்ந்து பாடி கற்றுக்கொள்ளுங்கள்!',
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
      progressTxt: formatProg(
        stats?.rhymes_completed_count,
        stats?.rhymes_total_count,
        'Rhymes Played',
        'பாடல்கள்'
      ),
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

        <View style={styles.statsStrip}>
          <View style={styles.statSegment}>
            <Text style={styles.statEmoji}>🪙</Text>
            <View style={styles.statTextGroup}>
              <Text style={styles.statLabel} numberOfLines={1}>
                {t('Dino Coins', 'நாணயங்கள்')}
              </Text>
              <Text style={styles.statValue}>
                {displayCoins !== null ? displayCoins : '—'}
              </Text>
            </View>
          </View>

          <View style={styles.statDivider} />

          <View style={styles.statSegment}>
            <Text style={styles.statEmoji}>⭐</Text>
            <View style={styles.statTextGroup}>
              <Text style={styles.statLabel} numberOfLines={1}>
                {t('Earned XP', 'பெற்ற XP')}
              </Text>
              <Text style={styles.statValue}>
                {displayXp !== null ? displayXp : '—'}
              </Text>
            </View>
          </View>

          <View style={styles.statDivider} />

          <View style={styles.statSegment}>
            <Text style={styles.statEmoji}>📶</Text>
            <Text style={[styles.statLevelTxt, isTightPhone && { fontSize: 12 }]} numberOfLines={1}>
              {displayLevel !== null ? t(`Level ${displayLevel}`, `நிலை ${displayLevel}`) : t('Level —', 'நிலை —')}
            </Text>
          </View>

          {typeof stats?.rank === 'number' && stats.rank > 0 ? (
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
      </View>

      {/* FOUR LARGE FULL-WIDTH RECTANGULAR CARDS STACKED VERTICALLY */}
      <View style={styles.cardsColumn}>
        {cards.map((card) => (
          <Pressable
            key={card.key}
            accessibilityRole="button"
            onPress={() => onSelectActivity(card.key)}
            style={({ pressed }) => [
              styles.rectCard,
              isWide && styles.rectCardWide,
              { backgroundColor: card.bg, borderColor: card.border },
              pressed && { opacity: 0.94, transform: [{ scale: 0.99 }] },
            ]}
          >
            <View style={[styles.rectTopRow, isWide && styles.rectTopRowWide]}>
              <Image
                source={card.illus}
                style={[styles.rectIllus, isWide && styles.rectIllusWide]}
                resizeMode="contain"
              />
              <View style={styles.rectCopyCol}>
                <Text
                  style={[
                    styles.rectTitle,
                    isWide && styles.rectTitleWide,
                    { color: card.titleColor },
                  ]}
                  numberOfLines={2}
                >
                  {t(card.title, card.taTitle)}
                </Text>
                <Text
                  style={[styles.rectDesc, isWide && styles.rectDescWide]}
                  numberOfLines={2}
                >
                  {t(card.desc, card.taDesc)}
                </Text>
                <View
                  style={[
                    styles.progressPill,
                    { backgroundColor: card.badgeBg, borderColor: card.badgeBorder },
                  ]}
                >
                  <Text
                    style={[
                      styles.progressPillTxt,
                      isWide && styles.progressPillTxtWide,
                      { color: card.badgeTextColor },
                    ]}
                    numberOfLines={1}
                  >
                    {card.progIcon} {card.progressTxt}
                  </Text>
                </View>
              </View>
            </View>

            <View
              style={[
                styles.ctaBtn,
                isWide && styles.ctaBtnWide,
                { backgroundColor: card.btnColor },
              ]}
            >
              <Text style={[styles.ctaBtnTxt, isWide && styles.ctaBtnTxtWide]} numberOfLines={1}>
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
    gap: 12,
    width: '100%',
    maxWidth: 920,
    alignSelf: 'center',
    paddingBottom: 16,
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
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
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
  cardsColumn: {
    flexDirection: 'column',
    gap: 12,
    width: '100%',
  },
  rectCard: {
    width: '100%',
    borderRadius: radii.xl,
    borderWidth: 2,
    padding: 12,
    gap: 10,
    shadowColor: '#0F172A',
    shadowOpacity: 0.07,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
  },
  rectCardWide: {
    padding: 16,
    gap: 12,
  },
  rectTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  rectTopRowWide: {
    gap: 18,
  },
  rectIllus: {
    width: 96,
    height: 98,
    flexShrink: 0,
  },
  rectIllusWide: {
    width: 124,
    height: 126,
  },
  rectCopyCol: {
    flex: 1,
    minWidth: 0,
    gap: 5,
    alignItems: 'flex-start',
  },
  rectTitle: {
    fontSize: 18,
    fontWeight: '900',
    lineHeight: 22,
  },
  rectTitleWide: {
    fontSize: 22,
    lineHeight: 26,
  },
  rectDesc: {
    fontSize: 13,
    fontWeight: '700',
    color: '#334155',
    lineHeight: 18,
  },
  rectDescWide: {
    fontSize: 14.5,
    lineHeight: 20,
  },
  progressPill: {
    alignSelf: 'flex-start',
    borderRadius: 999,
    borderWidth: 1.5,
    paddingHorizontal: 11,
    paddingVertical: 4,
    marginTop: 2,
  },
  progressPillTxt: {
    fontSize: 12,
    fontWeight: '900',
  },
  progressPillTxtWide: {
    fontSize: 13,
  },
  ctaBtn: {
    borderRadius: 999,
    paddingVertical: 11,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    shadowColor: '#0F172A',
    shadowOpacity: 0.14,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 2 },
  },
  ctaBtnWide: {
    paddingVertical: 12,
  },
  ctaBtnTxt: {
    fontSize: 15,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: 0.3,
  },
  ctaBtnTxtWide: {
    fontSize: 16,
  },
});
