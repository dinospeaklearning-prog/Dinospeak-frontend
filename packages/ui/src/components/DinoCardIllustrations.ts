import { Platform } from 'react-native';
import adventureChest from '../assets/adventure-chest.webp';
import dinoAcademyGrad from '../assets/dino-academy-grad.webp';
import dinoBuddy from '../assets/dino-buddy.webp';
import dinoFunMusic from '../assets/dino-fun-music.webp';
import dinoFunPainting from '../assets/dino-fun-painting.webp';
import dinoFunStorytelling from '../assets/dino-fun-storytelling.webp';
import dinoFunTracing from '../assets/dino-fun-tracing.webp';
import dinoLiveTablet from '../assets/dino-live-tablet.webp';
import dinoStandingBase from '../assets/dino-standing-base.webp';
import dinoTeacherLaptop from '../assets/dino-teacher-laptop.webp';
import dinoTeacherPointing from '../assets/dino-teacher-pointing.webp';

function toSvgUri(svg: string): string {
  const clean = svg.trim().replace(/\s+/g, ' ');
  if (Platform.OS === 'web' && typeof globalThis.btoa === 'function') {
    const bytes = new TextEncoder().encode(clean);
    let bin = '';
    for (let i = 0; i < bytes.length; i += 1) {
      bin += String.fromCharCode(bytes[i]);
    }
    return `data:image/svg+xml;base64,${globalThis.btoa(bin)}`;
  }
  return `data:image/svg+xml;utf8,${encodeURIComponent(clean)}`;
}

/** Genuine 3D transparent WebP DinoSpeak Leo & treasure assets (zero flat 2D substitutes) */
export const DINO_3D_ASSETS = {
  tutorLaptop: dinoTeacherLaptop,
  teacherPointing: dinoTeacherPointing,
  buddy: dinoBuddy,
  standingBase: dinoStandingBase,
  liveTablet: dinoLiveTablet,
  academyGrad: dinoAcademyGrad,
  funMusic: dinoFunMusic,
  funStorytelling: dinoFunStorytelling,
  funPainting: dinoFunPainting,
  funTracing: dinoFunTracing,
  adventureChest,
} as const;

/** Educational overlay props paired with original 3D Leo cutouts for distinct learning modules */
export const DINO_PROP_BADGES = {
  chatBubbles: toSvgUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 44 44">
      <rect x="4" y="6" width="26" height="19" rx="7" fill="#3B82F6" stroke="#1D4ED8" stroke-width="2"/>
      <polygon points="10,24 14,31 19,24" fill="#3B82F6"/>
      <circle cx="12" cy="15.5" r="2" fill="#FFFFFF"/>
      <circle cx="17" cy="15.5" r="2" fill="#FFFFFF"/>
      <circle cx="22" cy="15.5" r="2" fill="#FFFFFF"/>
      <rect x="18" y="20" width="22" height="16" rx="6" fill="#0EA5E9" stroke="#0369A1" stroke-width="2"/>
      <line x1="23" y1="26" x2="35" y2="26" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round"/>
      <line x1="23" y1="31" x2="31" y2="31" stroke="#E0F2FE" stroke-width="2.2" stroke-linecap="round"/>
    </svg>
  `),
  microphone: toSvgUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 44 44">
      <rect x="14" y="5" width="14" height="21" rx="7" fill="#EC4899" stroke="#9D174D" stroke-width="2.2"/>
      <line x1="17" y1="12" x2="25" y2="12" stroke="#FBCFE8" stroke-width="2" stroke-linecap="round"/>
      <line x1="17" y1="17" x2="25" y2="17" stroke="#FBCFE8" stroke-width="2" stroke-linecap="round"/>
      <path d="M9 19 C9 30, 33 30, 33 19" fill="none" stroke="#475569" stroke-width="2.6" stroke-linecap="round"/>
      <line x1="21" y1="29" x2="21" y2="37" stroke="#475569" stroke-width="3" stroke-linecap="round"/>
      <rect x="13" y="36" width="16" height="4.5" rx="2.2" fill="#FACC15" stroke="#B45309" stroke-width="1.5"/>
    </svg>
  `),
  soundWaves: toSvgUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 44 44">
      <circle cx="14" cy="22" r="9" fill="#F97316" stroke="#9A3412" stroke-width="2"/>
      <polygon points="11,17 20,22 11,27" fill="#FFFFFF"/>
      <path d="M27 14 Q34 22 27 30" fill="none" stroke="#EA580C" stroke-width="3.2" stroke-linecap="round"/>
      <path d="M33 9 Q42 22 33 35" fill="none" stroke="#F59E0B" stroke-width="3.2" stroke-linecap="round"/>
    </svg>
  `),
  listenAudio: toSvgUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 44 44">
      <rect x="6" y="10" width="32" height="24" rx="6" fill="#0EA5E9" stroke="#0369A1" stroke-width="2"/>
      <path d="M18 28 L18 16 L30 14 L30 26" fill="none" stroke="#FFFFFF" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="15" cy="28" r="3.5" fill="#FDE047"/>
      <circle cx="27" cy="26" r="3.5" fill="#FDE047"/>
    </svg>
  `),
  checklist: toSvgUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 44 44">
      <rect x="8" y="6" width="28" height="34" rx="6" fill="#FFFFFF" stroke="#2563EB" stroke-width="2.5"/>
      <rect x="15" y="3" width="14" height="6" rx="2.5" fill="#2563EB"/>
      <path d="M13 17 L16 20 L21 14" fill="none" stroke="#16A34A" stroke-width="2.5" stroke-linecap="round"/>
      <line x1="24" y1="17" x2="31" y2="17" stroke="#64748B" stroke-width="2.5" stroke-linecap="round"/>
      <path d="M13 26 L16 29 L21 23" fill="none" stroke="#16A34A" stroke-width="2.5" stroke-linecap="round"/>
      <line x1="24" y1="26" x2="31" y2="26" stroke="#64748B" stroke-width="2.5" stroke-linecap="round"/>
    </svg>
  `),
  abcBlocks: toSvgUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 44 44">
      <rect x="4" y="6" width="20" height="20" rx="4.5" fill="#EF4444" stroke="#991B1B" stroke-width="2"/>
      <text x="14" y="21" text-anchor="middle" font-family="Arial,sans-serif" font-weight="900" font-size="13" fill="#FFFFFF">A</text>
      <rect x="20" y="18" width="20" height="20" rx="4.5" fill="#3B82F6" stroke="#1E40AF" stroke-width="2"/>
      <text x="30" y="33" text-anchor="middle" font-family="Arial,sans-serif" font-weight="900" font-size="13" fill="#FFFFFF">B</text>
    </svg>
  `),
} as const;

/** Crisp non-dinosaur educational icon SVGs (for non-dino cards such as Smart Notes, Shop, Badges, Map) */
export const DINO_CARD_ART = {
  aiTutor: toSvgUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">
      <rect x="16" y="24" width="64" height="44" rx="8" fill="#7C3AED" stroke="#4C1D95" stroke-width="3"/>
      <rect x="22" y="30" width="52" height="32" rx="4" fill="#DDD6FE"/>
      <rect x="10" y="68" width="76" height="8" rx="4" fill="#4C1D95"/>
    </svg>
  `),
  speaking: toSvgUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">
      <rect x="36" y="18" width="24" height="38" rx="12" fill="#EC4899" stroke="#9D174D" stroke-width="3"/>
      <path d="M26 44 C26 64, 70 64, 70 44" fill="none" stroke="#475569" stroke-width="4" stroke-linecap="round"/>
      <line x1="48" y1="60" x2="48" y2="76" stroke="#475569" stroke-width="4.5" stroke-linecap="round"/>
      <rect x="34" y="75" width="28" height="7" rx="3.5" fill="#FACC15" stroke="#B45309" stroke-width="2"/>
    </svg>
  `),
  pronunciation: toSvgUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">
      <path d="M24 52 C24 24, 72 24, 72 52" fill="none" stroke="#DC2626" stroke-width="6" stroke-linecap="round"/>
      <rect x="18" y="46" width="12" height="24" rx="6" fill="#EF4444"/>
      <rect x="66" y="46" width="12" height="24" rx="6" fill="#EF4444"/>
    </svg>
  `),
  listening: toSvgUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">
      <path d="M24 52 C24 24, 72 24, 72 52" fill="none" stroke="#2563EB" stroke-width="6" stroke-linecap="round"/>
      <rect x="18" y="46" width="12" height="24" rx="6" fill="#3B82F6"/>
      <rect x="66" y="46" width="12" height="24" rx="6" fill="#3B82F6"/>
    </svg>
  `),
  grammar: toSvgUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">
      <rect x="24" y="18" width="48" height="62" rx="8" fill="#FFFFFF" stroke="#2563EB" stroke-width="3.5"/>
      <rect x="36" y="12" width="24" height="11" rx="4" fill="#2563EB"/>
      <line x1="34" y1="38" x2="62" y2="38" stroke="#16A34A" stroke-width="4" stroke-linecap="round"/>
      <line x1="34" y1="52" x2="62" y2="52" stroke="#94A3B8" stroke-width="4" stroke-linecap="round"/>
      <line x1="34" y1="66" x2="54" y2="66" stroke="#94A3B8" stroke-width="4" stroke-linecap="round"/>
    </svg>
  `),
  vocabulary: toSvgUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">
      <rect x="18" y="18" width="32" height="32" rx="7" fill="#EF4444" stroke="#991B1B" stroke-width="2.5"/>
      <text x="34" y="41" text-anchor="middle" font-family="Arial,sans-serif" font-weight="900" font-size="21" fill="#FFFFFF">A</text>
      <rect x="46" y="42" width="32" height="32" rx="7" fill="#3B82F6" stroke="#1E40AF" stroke-width="2.5"/>
      <text x="62" y="65" text-anchor="middle" font-family="Arial,sans-serif" font-weight="900" font-size="21" fill="#FFFFFF">B</text>
    </svg>
  `),
  reading: toSvgUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">
      <path d="M16 26 Q48 18 80 26 L80 72 Q48 64 16 72 Z" fill="#A855F7" stroke="#581C87" stroke-width="3"/>
      <path d="M22 30 Q48 24 48 24 L48 66 Q32 62 22 66 Z" fill="#FFFFFF"/>
      <path d="M74 30 Q48 24 48 24 L48 66 Q64 62 74 66 Z" fill="#F8FAFC"/>
    </svg>
  `),
  smartNotes: toSvgUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">
      <g transform="rotate(-10 38 52)">
        <rect x="14" y="22" width="44" height="54" rx="9" fill="#9333EA" stroke="#581C87" stroke-width="3"/>
        <rect x="21" y="29" width="30" height="40" rx="5" fill="#FFFFFF"/>
        <line x1="25" y1="39" x2="46" y2="39" stroke="#9333EA" stroke-width="3" stroke-linecap="round"/>
        <line x1="25" y1="49" x2="44" y2="49" stroke="#C084FC" stroke-width="3" stroke-linecap="round"/>
        <line x1="25" y1="59" x2="40" y2="59" stroke="#C084FC" stroke-width="3" stroke-linecap="round"/>
      </g>
      <circle cx="67" cy="37" r="18" fill="#FEF08A" opacity="0.5"/>
      <circle cx="67" cy="37" r="13" fill="#FACC15" stroke="#B45309" stroke-width="2.5"/>
      <rect x="61" y="49" width="12" height="9" rx="3" fill="#94A3B8" stroke="#475569" stroke-width="2"/>
      <line x1="67" y1="15" x2="67" y2="20" stroke="#F59E0B" stroke-width="3" stroke-linecap="round"/>
      <line x1="84" y1="24" x2="80" y2="28" stroke="#F59E0B" stroke-width="3" stroke-linecap="round"/>
      <line x1="86" y1="39" x2="81" y2="39" stroke="#F59E0B" stroke-width="3" stroke-linecap="round"/>
    </svg>
  `),
  funZone: toSvgUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">
      <path d="M48 16 C26 16, 14 31, 14 48 C14 68, 29 79, 48 79 C57 79, 63 73, 62 67 C61 60, 56 58, 61 53 C70 47, 83 54, 83 40 C83 25, 67 16, 48 16 Z" fill="#FDE68A" stroke="#92400E" stroke-width="3"/>
      <circle cx="33" cy="36" r="6" fill="#EF4444"/><circle cx="50" cy="29" r="6" fill="#3B82F6"/>
      <circle cx="66" cy="37" r="6" fill="#22C55E"/><circle cx="31" cy="56" r="6" fill="#A855F7"/>
      <circle cx="46" cy="65" r="5" fill="#FFFFFF" stroke="#92400E" stroke-width="2"/>
    </svg>
  `),
  academy: toSvgUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">
      <polygon points="48,18 84,35 48,52 12,35" fill="#2563EB" stroke="#1E3A8A" stroke-width="3" stroke-linejoin="round"/>
      <path d="M25 43 L25 63 C25 71, 71 71, 71 63 L71 43" fill="#3B82F6" stroke="#1E3A8A" stroke-width="3" stroke-linejoin="round"/>
      <line x1="77" y1="37" x2="77" y2="65" stroke="#FACC15" stroke-width="4" stroke-linecap="round"/>
      <circle cx="77" cy="68" r="5" fill="#FACC15" stroke="#B45309" stroke-width="2"/>
    </svg>
  `),
  dinoShop: toSvgUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">
      <rect x="14" y="38" width="68" height="44" rx="8" fill="#FFFFFF" stroke="#C2410C" stroke-width="3"/>
      <path d="M8 38 L17 16 L79 16 L88 38 Z" fill="#F97316" stroke="#9A3412" stroke-width="3" stroke-linejoin="round"/>
      <rect x="28" y="16" width="14" height="22" fill="#FEF08A"/>
      <rect x="54" y="16" width="14" height="22" fill="#FEF08A"/>
      <rect x="38" y="52" width="20" height="30" rx="4" fill="#FBBF24" stroke="#9A3412" stroke-width="2.5"/>
    </svg>
  `),
  badges: toSvgUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">
      <path d="M27 18 L69 18 L64 52 C61 63, 35 63, 32 52 Z" fill="#FACC15" stroke="#B45309" stroke-width="3"/>
      <path d="M27 25 C13 25, 13 46, 30 46" fill="none" stroke="#B45309" stroke-width="3.5"/>
      <path d="M69 25 C83 25, 83 46, 66 46" fill="none" stroke="#B45309" stroke-width="3.5"/>
      <rect x="42" y="60" width="12" height="14" fill="#EAB308" stroke="#B45309" stroke-width="2"/>
      <rect x="29" y="73" width="38" height="9" rx="4.5" fill="#92400E"/>
    </svg>
  `),
  adventureBanner: toSvgUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">
      <path d="M12 24 L35 16 L60 24 L84 16 L84 72 L60 80 L35 72 L12 80 Z" fill="#FDE68A" stroke="#92400E" stroke-width="3" stroke-linejoin="round"/>
      <line x1="35" y1="16" x2="35" y2="72" stroke="#D97706" stroke-width="1.8" opacity="0.6"/>
      <line x1="60" y1="24" x2="60" y2="80" stroke="#D97706" stroke-width="1.8" opacity="0.6"/>
      <path d="M25 58 Q44 36 69 44" fill="none" stroke="#EF4444" stroke-width="4" stroke-dasharray="5 5" stroke-linecap="round"/>
      <circle cx="70" cy="40" r="8" fill="#EF4444" stroke="#991B1B" stroke-width="2"/>
      <circle cx="70" cy="40" r="3" fill="#FFFFFF"/>
    </svg>
  `),
} as const;

export function getBottomNavIconUri(
  key: 'home' | 'academy' | 'fun_zone' | 'rewards' | 'profile',
  active: boolean,
): string {
  const fill = active ? '#6D28D9' : '#475569';
  const stroke = active ? '#5B21B6' : '#334155';
  if (key === 'home') {
    return toSvgUri(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 28 28">
        <path d="M4 13 L14 4 L24 13 V24 H17 V17 H11 V24 H4 Z" fill="${fill}" stroke="${stroke}" stroke-width="1.6" stroke-linejoin="round"/>
      </svg>
    `);
  }
  if (key === 'academy') {
    return toSvgUri(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 28 28">
        <polygon points="14,4 26,10 14,16 2,10" fill="${fill}" stroke="${stroke}" stroke-width="1.5" stroke-linejoin="round"/>
        <path d="M7 13 V19 C7 22, 21 22, 21 19 V13" fill="${fill}" stroke="${stroke}" stroke-width="1.5"/>
        <line x1="23" y1="11" x2="23" y2="21" stroke="${stroke}" stroke-width="1.8" stroke-linecap="round"/>
      </svg>
    `);
  }
  if (key === 'fun_zone') {
    return toSvgUri(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 28 28">
        <rect x="3" y="8" width="22" height="12" rx="6" fill="${fill}" stroke="${stroke}" stroke-width="1.5"/>
        <line x1="9" y1="11.5" x2="9" y2="16.5" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round"/>
        <line x1="6.5" y1="14" x2="11.5" y2="14" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round"/>
        <circle cx="18.5" cy="12.5" r="1.4" fill="#FFFFFF"/>
        <circle cx="21" cy="15" r="1.4" fill="#FFFFFF"/>
      </svg>
    `);
  }
  if (key === 'rewards') {
    return toSvgUri(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 28 28">
        <path d="M8 5 H20 L18.5 14.5 C17.8 18, 10.2 18, 9.5 14.5 Z" fill="${fill}" stroke="${stroke}" stroke-width="1.5"/>
        <path d="M8 7 C4.5 7, 4.5 12.5, 8.8 12.5" fill="none" stroke="${stroke}" stroke-width="1.6"/>
        <path d="M20 7 C23.5 7, 23.5 12.5, 19.2 12.5" fill="none" stroke="${stroke}" stroke-width="1.6"/>
        <line x1="14" y1="17" x2="14" y2="22" stroke="${stroke}" stroke-width="2.2"/>
        <rect x="9.5" y="21.5" width="9" height="3" rx="1.5" fill="${fill}"/>
      </svg>
    `);
  }
  return toSvgUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 28 28">
      <circle cx="14" cy="9.5" r="4.5" fill="${fill}" stroke="${stroke}" stroke-width="1.4"/>
      <path d="M5.5 24 C5.5 18, 22.5 18, 22.5 24 Z" fill="${fill}" stroke="${stroke}" stroke-width="1.4" stroke-linejoin="round"/>
    </svg>
  `);
}
