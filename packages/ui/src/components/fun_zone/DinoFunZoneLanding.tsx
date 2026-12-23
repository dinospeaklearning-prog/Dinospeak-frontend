import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useResponsive } from '../../hooks/useResponsive';
import { useLanguage } from '../../theme/LanguageContext';
import { useStudentAuth } from '../../theme/StudentAuthContext';
import { radii } from '../../theme/tokens';
import {
  getColouringTemplateUri,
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
  const { t } = useLanguage();
  const { sessionToken, handleUnauthorized } = useStudentAuth();
  const [stats, setStats] = useState<OverviewStats | null>(null);
  const [loading, setLoading] = useState(false);

  const isDesktop = width >= 920;

  const loadOverview = useCallback(async () => {
    if (!sessionToken) return;
    setLoading(true);
    try {
      const res = await fetch(`${apiUrl}/student/fun-zone/overview`, {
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
  }, [apiUrl, sessionToken, handleUnauthorized]);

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
    artUri: string;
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
      bg: '#FFF1F2',
      border: '#FDA4AF',
      btnColor: '#EC4899',
      artUri: getColouringTemplateUri('dino_happy'),
      mascot: 'painting',
      progressTxt: stats
        ? t(
            `${stats.my_artworks_count} Saved Art • ${stats.drawing_templates_count} Templates`,
            `${stats.my_artworks_count} ஓவியங்கள் • ${stats.drawing_templates_count} மாதிரிகள்`
          )
        : t('30 Templates + 10 Lessons', '30 மாதிரிகள் + 10 பாடங்கள்'),
    },
    {
      key: 'tracing',
      title: 'Trace with Dino',
      taTitle: 'டைனோவுடன் எழுது',
      desc: 'Learn letters, numbers and shapes!',
      taDesc: 'எழுத்துகள், எண்கள் மற்றும் வடிவங்களை எழுதிப் பழகுங்கள்!',
      cta: 'Start Tracing',
      taCta: 'பயிற்சி செய்',
      bg: '#ECFDF5',
      border: '#86EFAC',
      btnColor: '#16A34A',
      artUri: getTraceExampleUri('apple'),
      mascot: 'tracing',
      progressTxt: stats
        ? t(
            `${stats.tracing_completed_count} / ${stats.tracing_total_count} Completed`,
            `${stats.tracing_completed_count} / ${stats.tracing_total_count} முடிந்தது`
          )
        : t('A–Z, தமிழ், 0–100 & Shapes', 'A–Z, தமிழ், 0–100'),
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
      btnColor: '#D97706',
      artUri: getStorySceneUri('kind_dino'),
      mascot: 'reading',
      progressTxt: stats
        ? t(
            `${stats.stories_completed_count} / ${stats.stories_total_count} Stories Read`,
            `${stats.stories_completed_count} / ${stats.stories_total_count} கதைகள்`
          )
        : t('10 EN + 10 TA Animated Stories', '10 ஆங்கிலம் + 10 தமிழ் கதைகள்'),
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
      btnColor: '#7C3AED',
      artUri: getRhymeStageUri('abc_song'),
      mascot: 'music',
      progressTxt: stats
        ? t(
            `${stats.rhymes_completed_count} / ${stats.rhymes_total_count} Rhymes Played`,
            `${stats.rhymes_completed_count} / ${stats.rhymes_total_count} பாடல்கள்`
          )
        : t('10 EN + 10 TA Nursery Rhymes', '10 ஆங்கிலம் + 10 தமிழ் பாடல்கள்'),
    },
  ];

  return (
    <View style={styles.root}>
      {/* WOODEN BOARD HERO BANNER */}
      <View style={[styles.heroBox, !isDesktop && styles.heroBoxCompact]}>
        <FunZoneMascot activity="painting" size={isDesktop ? 108 : 82} />
        <View style={styles.heroCenter}>
          <WoodenTitleBoard
            title={t('Dino Fun Zone', 'டைனோ மகிழ் உலகம்')}
            subtitle={t('Draw • Create • Read • Sing • Learn', 'வரை • உருவாக்கு • படி • பாடு • கற்றுக்கொள்')}
            compact={!isDesktop}
          />
          {loading ? (
            <ActivityIndicator size="small" color="#16A34A" />
          ) : stats ? (
            <View style={styles.statsRow}>
              <View style={styles.statChip}>
                <Text style={styles.statTxt}>🪙 {stats.coins_balance} {t('Dino Coins', 'நாணயங்கள்')}</Text>
              </View>
              <View style={styles.statChip}>
                <Text style={styles.statTxt}>⭐ {stats.total_xp} XP • {t(`Level ${stats.level}`, `நிலை ${stats.level}`)}</Text>
              </View>
            </View>
          ) : null}
        </View>
        {isDesktop ? <FunZoneMascot activity="music" size={108} /> : null}
      </View>

      {/* FOUR LARGE ILLUSTRATED ACTIVITY CARDS */}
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
            <View style={styles.cardTopRow}>
              <View style={styles.artPreviewFrame}>
                <Image source={{ uri: card.artUri }} style={styles.artPreviewImg} resizeMode="contain" />
                <View style={styles.miniMascotCorner}>
                  <FunZoneMascot activity={card.mascot} size={58} />
                </View>
              </View>

              <View style={styles.cardBodyCol}>
                <Text style={styles.cardTitle}>{t(card.title, card.taTitle)}</Text>
                <Text style={styles.cardDesc}>{t(card.desc, card.taDesc)}</Text>
                <View style={styles.progPill}>
                  <Text style={styles.progTxt}>{card.progressTxt}</Text>
                </View>
              </View>
            </View>

            <View style={[styles.startBtn, { backgroundColor: card.btnColor }]}>
              <Text style={styles.startBtnTxt}>▶ {t(card.cta, card.taCta)}</Text>
            </View>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: 16,
    width: '100%',
  },
  heroBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(255, 255, 255, 0.88)',
    borderRadius: radii.xl,
    borderWidth: 2,
    borderColor: '#BBF7D0',
    padding: 14,
    gap: 12,
  },
  heroBoxCompact: {
    flexDirection: 'column',
    padding: 12,
  },
  heroCenter: {
    flex: 1,
    alignItems: 'center',
    gap: 8,
    minWidth: 0,
  },
  statsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
  },
  statChip: {
    backgroundColor: '#FEF9C3',
    borderWidth: 1.5,
    borderColor: '#FDE047',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  statTxt: {
    fontSize: 12.5,
    fontWeight: '900',
    color: '#713F12',
  },
  gridWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 14,
  },
  card: {
    borderRadius: radii.xl,
    borderWidth: 2,
    padding: 16,
    gap: 12,
    justifyContent: 'space-between',
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  artPreviewFrame: {
    width: 118,
    height: 102,
    borderRadius: radii.lg,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: 'rgba(15, 23, 42, 0.08)',
    padding: 6,
    position: 'relative',
    justifyContent: 'center',
    alignItems: 'center',
  },
  artPreviewImg: {
    width: '100%',
    height: '100%',
  },
  miniMascotCorner: {
    position: 'absolute',
    bottom: -8,
    left: -10,
  },
  cardBodyCol: {
    flex: 1,
    gap: 5,
    minWidth: 0,
  },
  cardTitle: {
    fontSize: 19,
    fontWeight: '900',
    color: '#0F172A',
  },
  cardDesc: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#334155',
    lineHeight: 19,
  },
  progPill: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255,255,255,0.85)',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
    marginTop: 2,
  },
  progTxt: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#15803D',
  },
  startBtn: {
    borderRadius: 999,
    paddingVertical: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  startBtnTxt: {
    fontSize: 15,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: 0.3,
  },
});
