import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useResponsive } from '../../hooks/useResponsive';
import { useLanguage } from '../../theme/LanguageContext';
import { useStudentAuth } from '../../theme/StudentAuthContext';
import { radii } from '../../theme/tokens';
import {
  getColouringReferenceUri,
  getRhymeStageUri,
  getStorySceneUri,
  getTraceExampleUri,
} from './FunZoneArtAssets';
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
}

export function DinoFunZoneLanding({ apiUrl, onSelectActivity }: DinoFunZoneLandingProps) {
  const { width } = useResponsive();
  const { isTamil, t } = useLanguage();
  const { sessionToken, handleUnauthorized } = useStudentAuth();
  const [stats, setStats] = useState<OverviewStats | null>(null);
  const [loading, setLoading] = useState(false);

  const isDesktop = width >= 900;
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
    btnColor: string;
    artUri?: string;
    tracePreview?: boolean;
    mascot: 'painting' | 'tracing' | 'reading' | 'music';
    progressTxt: string;
  }[] = [
    {
      key: 'drawing',
      title: 'Drawing & Colouring',
      taTitle: 'வரைதல் & வண்ணம் தீட்டுதல்',
      desc: 'Draw, colour and create your own artwork!',
      taDesc: 'படம் வரைந்து வண்ணம் தீட்டி மகிழுங்கள்!',
      cta: 'Start Drawing',
      taCta: 'தொடங்குக',
      bg: '#FCE7F3',
      border: '#F9A8D4',
      btnColor: '#EC4899',
      artUri: getColouringReferenceUri('animal_elephant'),
      mascot: 'painting',
      progressTxt: stats
        ? t(
            `${stats.drawing_completed_count} / ${stats.drawing_templates_count} Completed`,
            `${stats.drawing_completed_count} / ${stats.drawing_templates_count} முடிந்தது`
          )
        : t('0 / 30 Completed', '0 / 30 முடிந்தது'),
    },
    {
      key: 'tracing',
      title: 'Trace with Dino',
      taTitle: 'டைனோவுடன் எழுது',
      desc: 'Learn letters, numbers and shapes!',
      taDesc: 'எழுத்துகள், எண்கள் மற்றும் வடிவங்களை எழுதிப் பழகுங்கள்!',
      cta: 'Start Tracing',
      taCta: 'பயிற்சி செய்',
      bg: '#E0F2FE',
      border: '#7DD3FC',
      btnColor: '#16A34A',
      artUri: getTraceExampleUri('apple'),
      tracePreview: true,
      mascot: 'tracing',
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
      taTitle: 'டைனோ கதை நேரம்',
      desc: 'Read and listen to wonderful stories!',
      taDesc: 'அழகான படக் கதைகளைப் படித்து கேட்டு மகிழுங்கள்!',
      cta: 'Read Stories',
      taCta: 'கதை படி',
      bg: '#FEF9C3',
      border: '#FDE047',
      btnColor: '#EA580C',
      artUri: getStorySceneUri('kind_dino'),
      mascot: 'reading',
      progressTxt: stats
        ? t(
            `${stats.stories_completed_count} / ${stats.stories_total_count} Stories Read`,
            `${stats.stories_completed_count} / ${stats.stories_total_count} கதைகள்`
          )
        : t('Animated Video Stories', 'அனிமேஷன் கதைகள்'),
    },
    {
      key: 'rhymes',
      title: 'Rhymes',
      taTitle: 'டைனோ பாடல்கள்',
      desc: 'Sing along and learn with music!',
      taDesc: 'இசையுடன் சேர்ந்து பாடி மகிழ்ந்து கற்றுக்கொள்ளுங்கள்!',
      cta: 'Play Rhymes',
      taCta: 'பாடல் கேள்',
      bg: '#F3E8FF',
      border: '#D8B4FE',
      btnColor: '#9333EA',
      artUri: getRhymeStageUri('abc_song'),
      mascot: 'music',
      progressTxt: stats
        ? t(
            `${stats.rhymes_completed_count} / ${stats.rhymes_total_count} Rhymes Played`,
            `${stats.rhymes_completed_count} / ${stats.rhymes_total_count} பாடல்கள்`
          )
        : t('Animated Rhymes', 'அனிமேஷன் பாடல்கள்'),
    },
  ];

  return (
    <View style={styles.root}>
      {/* REFERENCE WOODEN BANNER HERO + COMPACT COINS / XP / LEVEL BAR */}
      <View style={styles.heroWrap}>
        <View style={styles.heroTopRow}>
          <FunZoneMascot activity="painting" size={isDesktop ? 98 : 78} />
          <View style={styles.heroBoardCol}>
            <WoodenTitleBoard
              title={t('Dino Fun Zone', 'டைனோ மகிழ் உலகம்')}
              subtitle={t('Draw • Colour • Trace • Read • Sing • Learn', 'வரை • வண்ணம் தீட்டு • எழுது • படி • பாடு')}
              compact={!isDesktop}
            />
          </View>
        </View>

        {loading && !stats ? (
          <ActivityIndicator size="small" color="#16A34A" />
        ) : stats ? (
          <View style={styles.statsRow}>
            <View style={[styles.statPill, { backgroundColor: '#FEF3C7', borderColor: '#FCD34D' }]}>
              <Text style={styles.statVal}>🪙 {stats.coins_balance}</Text>
              <Text style={styles.statLbl}>{t('Dino Coins', 'நாணயங்கள்')}</Text>
            </View>
            <View style={[styles.statPill, { backgroundColor: '#FEF9C3', borderColor: '#FDE047' }]}>
              <Text style={styles.statVal}>⭐ {stats.total_xp} XP</Text>
              <Text style={styles.statLbl}>{t('Earned', 'மதிப்பெண்')}</Text>
            </View>
            <View style={[styles.statPill, { backgroundColor: '#DCFCE7', borderColor: '#86EFAC' }]}>
              <Text style={[styles.statVal, { color: '#14532D' }]}>
                📶 {t(`Level ${stats.level}`, `நிலை ${stats.level}`)}
              </Text>
              <Text style={[styles.statLbl, { color: '#15803D' }]}>{t('Rank', 'தரம்')}</Text>
            </View>
          </View>
        ) : null}
      </View>

      {/* FOUR COMPACT ILLUSTRATED PASTEL ACTIVITY CARDS */}
      <View style={styles.gridWrap}>
        {cards.map((card) => (
          <Pressable
            key={card.key}
            accessibilityRole="button"
            onPress={() => onSelectActivity(card.key)}
            style={({ pressed }) => [
              styles.card,
              {
                backgroundColor: card.bg,
                borderColor: card.border,
                width: isDesktop ? '48.8%' : '100%',
              },
              pressed && { opacity: 0.92, transform: [{ scale: 0.99 }] },
            ]}
          >
            <View style={styles.cardMainRow}>
              <View style={styles.illusBox}>
                {card.tracePreview ? (
                  <View style={styles.traceMiniBoard}>
                    <Text style={styles.traceMiniLetters}>Aa1</Text>
                  </View>
                ) : card.artUri ? (
                  <Image source={{ uri: card.artUri }} style={styles.artPreviewImg} resizeMode="contain" />
                ) : null}
                <View style={styles.mascotCorner}>
                  <FunZoneMascot activity={card.mascot} size={58} />
                </View>
              </View>

              <View style={styles.cardRightCol}>
                <Text style={styles.cardTitle} numberOfLines={2}>
                  {t(card.title, card.taTitle)}
                </Text>
                <Text style={styles.cardDesc} numberOfLines={2}>
                  {t(card.desc, card.taDesc)}
                </Text>
                <Text style={styles.progTxt}>{card.progressTxt}</Text>
                <View style={[styles.startBtn, { backgroundColor: card.btnColor }]}>
                  <Text style={styles.startBtnTxt}>▶ {t(card.cta, card.taCta)}</Text>
                </View>
              </View>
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
    maxWidth: 980,
    alignSelf: 'center',
  },
  heroWrap: {
    backgroundColor: 'rgba(255, 255, 255, 0.90)',
    borderRadius: radii.xl,
    borderWidth: 2,
    borderColor: '#BBF7D0',
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 8,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  heroBoardCol: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
  },
  statsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
  },
  statPill: {
    flex: 1,
    minWidth: 92,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    borderWidth: 1.5,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  statVal: {
    fontSize: 13,
    fontWeight: '900',
    color: '#713F12',
  },
  statLbl: {
    fontSize: 11,
    fontWeight: '800',
    color: '#92400E',
  },
  gridWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 12,
  },
  card: {
    borderRadius: 22,
    borderWidth: 2,
    padding: 12,
  },
  cardMainRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  illusBox: {
    width: 110,
    height: 100,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: 'rgba(15, 23, 42, 0.08)',
    padding: 6,
    position: 'relative',
    justifyContent: 'center',
    alignItems: 'center',
  },
  artPreviewImg: {
    width: '92%',
    height: '92%',
    marginLeft: 18,
  },
  traceMiniBoard: {
    width: '86%',
    height: '80%',
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#CBD5E1',
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 14,
  },
  traceMiniLetters: {
    fontSize: 22,
    fontWeight: '900',
    color: '#334155',
    letterSpacing: 1,
  },
  mascotCorner: {
    position: 'absolute',
    bottom: -6,
    left: -10,
  },
  cardRightCol: {
    flex: 1,
    gap: 4,
    minWidth: 0,
  },
  cardTitle: {
    fontSize: 16.5,
    fontWeight: '900',
    color: '#0F172A',
  },
  cardDesc: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
    lineHeight: 16,
  },
  progTxt: {
    fontSize: 11.5,
    fontWeight: '900',
    color: '#15803D',
    marginTop: 1,
  },
  startBtn: {
    borderRadius: 999,
    paddingVertical: 7,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  startBtnTxt: {
    fontSize: 13.5,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: 0.2,
  },
});
