/// <reference path="../../assets.d.ts" />
import quizDinoMegaphone from '../../assets/quiz/quiz-dino-megaphone.webp';
import quizDinoWaiting from '../../assets/quiz/quiz-dino-waiting.webp';
import quizDinoTrophyCelebrate from '../../assets/quiz/quiz-dino-trophy-celebrate.webp';
import trophyBronze from '../../assets/quiz/trophy-bronze.webp';
import trophySilver from '../../assets/quiz/trophy-silver.webp';
import trophyGold from '../../assets/quiz/trophy-gold.webp';
import trophyDiamond from '../../assets/quiz/trophy-diamond.webp';
import trophyLegendary from '../../assets/quiz/trophy-legendary.webp';

export const QUIZ_MASCOT_ART = {
  megaphone: quizDinoMegaphone,
  waiting: quizDinoWaiting,
  trophyCelebrate: quizDinoTrophyCelebrate,
} as const;

export const TROPHY_ART_BY_TIER: Record<string, any> = {
  bronze: trophyBronze,
  BRONZE_MASTER: trophyBronze,
  silver: trophySilver,
  SILVER_MASTER: trophySilver,
  gold: trophyGold,
  GOLDEN_MASTER: trophyGold,
  diamond: trophyDiamond,
  DIAMOND_MASTER: trophyDiamond,
  legendary: trophyLegendary,
  LEGENDARY_MASTER: trophyLegendary,
};

export function getTrophyArtAsset(tierOrCode?: string | null): any {
  const key = (tierOrCode || '').trim();
  return (
    TROPHY_ART_BY_TIER[key] ||
    TROPHY_ART_BY_TIER[key.toLowerCase()] ||
    TROPHY_ART_BY_TIER[key.toUpperCase()] ||
    trophyBronze
  );
}

export interface TrophyVisualMeta {
  code: string;
  tier: string;
  titleEn: string;
  titleTa: string;
  threshold: number;
  accentHex: string;
  badgeBgTop: string;
  badgeBgBottom: string;
  borderHex: string;
  glowRgba: string;
}

export const TROPHY_META_LIST: TrophyVisualMeta[] = [
  {
    code: 'BRONZE_MASTER',
    tier: 'bronze',
    titleEn: 'Bronze Master',
    titleTa: 'வெண்கல சாம்பியன்',
    threshold: 30,
    accentHex: '#F59E0B',
    badgeBgTop: '#9A3412',
    badgeBgBottom: '#431407',
    borderHex: '#F59E0B',
    glowRgba: 'rgba(245, 158, 11, 0.36)',
  },
  {
    code: 'SILVER_MASTER',
    tier: 'silver',
    titleEn: 'Silver Master',
    titleTa: 'வெள்ளி சாம்பியன்',
    threshold: 60,
    accentHex: '#CBD5E1',
    badgeBgTop: '#334155',
    badgeBgBottom: '#0F172A',
    borderHex: '#94A3B8',
    glowRgba: 'rgba(148, 163, 184, 0.36)',
  },
  {
    code: 'GOLDEN_MASTER',
    tier: 'gold',
    titleEn: 'Golden Master',
    titleTa: 'தங்க சாம்பியன்',
    threshold: 120,
    accentHex: '#FACC15',
    badgeBgTop: '#854D0E',
    badgeBgBottom: '#422006',
    borderHex: '#FACC15',
    glowRgba: 'rgba(250, 204, 21, 0.42)',
  },
  {
    code: 'DIAMOND_MASTER',
    tier: 'diamond',
    titleEn: 'Diamond Master',
    titleTa: 'வைர சாம்பியன்',
    threshold: 180,
    accentHex: '#38BDF8',
    badgeBgTop: '#0369A1',
    badgeBgBottom: '#0C4A6E',
    borderHex: '#38BDF8',
    glowRgba: 'rgba(56, 189, 248, 0.42)',
  },
  {
    code: 'LEGENDARY_MASTER',
    tier: 'legendary',
    titleEn: 'Legendary Master',
    titleTa: 'புகழ்பெற்ற சாம்பியன்',
    threshold: 270,
    accentHex: '#E879F9',
    badgeBgTop: '#6B21A8',
    badgeBgBottom: '#3B0764',
    borderHex: '#E879F9',
    glowRgba: 'rgba(232, 121, 249, 0.46)',
  },
];

export function getTrophyVisualMeta(codeOrTier?: string | null): TrophyVisualMeta {
  const norm = (codeOrTier || '').trim().toLowerCase();
  return (
    TROPHY_META_LIST.find(
      (m) => m.code.toLowerCase() === norm || m.tier.toLowerCase() === norm
    ) || TROPHY_META_LIST[0]
  );
}
