/// <reference path="../assets.d.ts" />
import world1Forest from '../assets/world-1-forest.webp';
import world2Waterfall from '../assets/world-2-waterfall.webp';
import world3Crystal from '../assets/world-3-crystal.webp';
import world4Rainbow from '../assets/world-4-rainbow.webp';
import world5Island from '../assets/world-5-island.webp';
import world6Desert from '../assets/world-6-desert.webp';
import world7Snow from '../assets/world-7-snow.webp';
import world8Volcano from '../assets/world-8-volcano.webp';
import world9Sky from '../assets/world-9-sky.webp';
import world10Castle from '../assets/world-10-castle.webp';
import adventureChest from '../assets/adventure-chest.webp';
import adventureCelebrationBg from '../assets/adventure-celebration-bg.webp';
import adventureHeroBg from '../assets/adventure-hero-bg.webp';
import dinoBuddy from '../assets/dino-buddy.webp';
import dinoGamer from '../assets/dino-gamer-mascot.webp';
import dinoLeo from '../assets/dino-leo.jpg';
import dinoReading from '../assets/dino-reading.jpg';
import dinoSpeaking from '../assets/dino-speaking.jpg';
import jungleBackdrop from '../assets/jungle-backdrop.webp';

export interface WorldVisualTheme {
  image: number;
  bgTint: string;
  scrim: string;
  border: string;
  accent: string;
  bannerBg: string;
  pathFill: string;
  pathStroke: string;
  badgeLabel: string;
  gemColor: string;
}

export const ADVENTURE_PROPS = {
  chest: adventureChest,
  celebrationBg: adventureCelebrationBg,
  heroBg: adventureHeroBg,
  jungleBg: jungleBackdrop,
  dinoBuddy,
  dinoGamer,
  dinoLeo,
  dinoReading,
  dinoSpeaking,
};

export const WORLD_VISUALS: Record<string, WorldVisualTheme> = {
  forest: {
    image: world1Forest,
    bgTint: '#14532D',
    scrim: 'rgba(10, 46, 22, 0.14)',
    border: '#22C55E',
    accent: '#FEF08A',
    bannerBg: 'rgba(20, 83, 45, 0.90)',
    pathFill: '#FCD34D',
    pathStroke: '#92400E',
    badgeLabel: 'Treehouse Jungle',
    gemColor: '#E879F9',
  },
  waterfall: {
    image: world2Waterfall,
    bgTint: '#0C4A6E',
    scrim: 'rgba(8, 47, 73, 0.14)',
    border: '#38BDF8',
    accent: '#E0F2FE',
    bannerBg: 'rgba(3, 105, 161, 0.90)',
    pathFill: '#FDE68A',
    pathStroke: '#92400E',
    badgeLabel: 'Crystal Falls',
    gemColor: '#38BDF8',
  },
  crystal: {
    image: world3Crystal,
    bgTint: '#3B0764',
    scrim: 'rgba(46, 16, 101, 0.18)',
    border: '#C084FC',
    accent: '#F5D0FE',
    bannerBg: 'rgba(88, 28, 135, 0.90)',
    pathFill: '#DDD6FE',
    pathStroke: '#5B21B6',
    badgeLabel: 'Amethyst Cavern',
    gemColor: '#A855F7',
  },
  rainbow: {
    image: world4Rainbow,
    bgTint: '#9A3412',
    scrim: 'rgba(124, 45, 18, 0.12)',
    border: '#FB923C',
    accent: '#FEF9C3',
    bannerBg: 'rgba(194, 65, 12, 0.88)',
    pathFill: '#FEF08A',
    pathStroke: '#C2410C',
    badgeLabel: 'Prism Meadows',
    gemColor: '#F43F5E',
  },
  island: {
    image: world5Island,
    bgTint: '#115E59',
    scrim: 'rgba(17, 94, 89, 0.14)',
    border: '#2DD4BF',
    accent: '#CCFBF1',
    bannerBg: 'rgba(15, 118, 110, 0.90)',
    pathFill: '#FDE047',
    pathStroke: '#A16207',
    badgeLabel: 'Coral Lagoon',
    gemColor: '#14B8A6',
  },
  desert: {
    image: world6Desert,
    bgTint: '#78350F',
    scrim: 'rgba(120, 53, 15, 0.14)',
    border: '#FBBF24',
    accent: '#FEF3C7',
    bannerBg: 'rgba(146, 64, 14, 0.90)',
    pathFill: '#FDBA74',
    pathStroke: '#9A3412',
    badgeLabel: 'Oasis Dunes',
    gemColor: '#F59E0B',
  },
  snow: {
    image: world7Snow,
    bgTint: '#1E3A8A',
    scrim: 'rgba(30, 58, 138, 0.14)',
    border: '#7DD3FC',
    accent: '#E0F2FE',
    bannerBg: 'rgba(3, 105, 161, 0.90)',
    pathFill: '#E0F2FE',
    pathStroke: '#0284C7',
    badgeLabel: 'Aurora Peaks',
    gemColor: '#60A5FA',
  },
  volcano: {
    image: world8Volcano,
    bgTint: '#7F1D1D',
    scrim: 'rgba(127, 29, 29, 0.16)',
    border: '#F87171',
    accent: '#FEE2E2',
    bannerBg: 'rgba(153, 27, 27, 0.90)',
    pathFill: '#FDBA74',
    pathStroke: '#991B1B',
    badgeLabel: 'Amber Ridge',
    gemColor: '#EF4444',
  },
  sky: {
    image: world9Sky,
    bgTint: '#312E81',
    scrim: 'rgba(49, 46, 129, 0.14)',
    border: '#818CF8',
    accent: '#EEF2FF',
    bannerBg: 'rgba(67, 56, 202, 0.88)',
    pathFill: '#FEF08A',
    pathStroke: '#4F46E5',
    badgeLabel: 'Cloud Islands',
    gemColor: '#818CF8',
  },
  castle: {
    image: world10Castle,
    bgTint: '#581C87',
    scrim: 'rgba(88, 28, 135, 0.16)',
    border: '#FACC15',
    accent: '#FEF08A',
    bannerBg: 'rgba(107, 33, 168, 0.92)',
    pathFill: '#FDE047',
    pathStroke: '#A16207',
    badgeLabel: 'Royal Citadel',
    gemColor: '#EAB308',
  },
};

export function getWorldVisual(theme: string): WorldVisualTheme {
  return WORLD_VISUALS[theme] ?? WORLD_VISUALS.forest;
}

export interface TrailCurveGeometry {
  pathD: string;
  paws: { cx: number; cy: number }[];
  viewBoxWidth: number;
  viewBoxHeight: number;
}

export function buildTrailGeometry(
  points: { xPct: number; y: number }[],
  totalHeight: number,
  viewBoxWidth = 400
): TrailCurveGeometry {
  if (points.length < 2) {
    return { pathD: '', paws: [], viewBoxWidth, viewBoxHeight: totalHeight };
  }
  const coords = points.map((p) => ({
    x: (p.xPct / 100) * viewBoxWidth,
    y: p.y,
  }));
  let d = `M ${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)}`;
  const paws: { cx: number; cy: number }[] = [];
  for (let i = 1; i < coords.length; i++) {
    const prev = coords[i - 1];
    const curr = coords[i];
    const midY = (prev.y + curr.y) / 2;
    d += ` C ${prev.x.toFixed(1)} ${midY.toFixed(1)}, ${curr.x.toFixed(1)} ${midY.toFixed(1)}, ${curr.x.toFixed(1)} ${curr.y.toFixed(1)}`;
    paws.push({ cx: (prev.x + curr.x) / 2, cy: midY });
  }
  return {
    pathD: d,
    paws,
    viewBoxWidth,
    viewBoxHeight: totalHeight,
  };
}
