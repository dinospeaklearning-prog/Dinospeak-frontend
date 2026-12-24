import { Platform } from 'react-native';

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

// Shared mini cute original green Dino head/shoulders snippet matching DinoSpeak Leo
const MINI_DINO = `
  <polygon points="22,22 15,25 22,30" fill="#F97316" stroke="#15803D" stroke-width="1.4"/>
  <polygon points="20,31 13,35 21,39" fill="#F97316" stroke="#15803D" stroke-width="1.4"/>
  <ellipse cx="44" cy="60" rx="18" ry="15" fill="#22C55E" stroke="#15803D" stroke-width="2"/>
  <ellipse cx="46" cy="62" rx="11" ry="10" fill="#FEF9C3"/>
  <circle cx="44" cy="36" r="18" fill="#4ADE80" stroke="#15803D" stroke-width="2"/>
  <circle cx="38" cy="33" r="4" fill="#FFFFFF"/><circle cx="38.5" cy="33" r="2.3" fill="#0F172A"/><circle cx="39.3" cy="32" r="0.9" fill="#FFFFFF"/>
  <circle cx="51" cy="33" r="4" fill="#FFFFFF"/><circle cx="50.5" cy="33" r="2.3" fill="#0F172A"/><circle cx="51.3" cy="32" r="0.9" fill="#FFFFFF"/>
  <path d="M38 43 Q45 48 52 42" fill="none" stroke="#14532D" stroke-width="2.2" stroke-linecap="round"/>
`;

export const DINO_CARD_ART = {
  aiTutor: toSvgUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">
      <circle cx="48" cy="48" r="44" fill="#EDE9FE"/>
      ${MINI_DINO}
      <path d="M25 32 C25 18, 63 18, 63 32" fill="none" stroke="#312E81" stroke-width="3.5" stroke-linecap="round"/>
      <rect x="21" y="29" width="7" height="12" rx="3.5" fill="#4F46E5"/>
      <rect x="60" y="29" width="7" height="12" rx="3.5" fill="#4F46E5"/>
      <rect x="44" y="54" width="38" height="24" rx="5" fill="#7C3AED" stroke="#4C1D95" stroke-width="2"/>
      <rect x="48" y="58" width="30" height="15" rx="3" fill="#DDD6FE"/>
    </svg>
  `),
  speakWithDino: toSvgUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">
      <circle cx="48" cy="48" r="44" fill="#E0F2FE"/>
      ${MINI_DINO}
      <rect x="57" y="18" width="28" height="18" rx="7" fill="#3B82F6" stroke="#1D4ED8" stroke-width="2"/>
      <circle cx="66" cy="27" r="2" fill="#FFFFFF"/><circle cx="71" cy="27" r="2" fill="#FFFFFF"/><circle cx="76" cy="27" r="2" fill="#FFFFFF"/>
      <rect x="11" y="42" width="20" height="14" rx="6" fill="#0EA5E9" stroke="#0369A1" stroke-width="1.8"/>
    </svg>
  `),
  speaking: toSvgUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">
      <circle cx="48" cy="48" r="44" fill="#FCE7F3"/>
      ${MINI_DINO}
      <rect x="61" y="42" width="13" height="20" rx="6.5" fill="#EC4899" stroke="#9D174D" stroke-width="2"/>
      <line x1="67.5" y1="62" x2="67.5" y2="74" stroke="#475569" stroke-width="3" stroke-linecap="round"/>
      <rect x="60" y="74" width="15" height="5" rx="2.5" fill="#FACC15" stroke="#B45309" stroke-width="1.5"/>
      <path d="M77 45 Q83 52 77 59" fill="none" stroke="#EC4899" stroke-width="2.5" stroke-linecap="round"/>
    </svg>
  `),
  pronunciation: toSvgUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">
      <circle cx="48" cy="48" r="44" fill="#FEF9C3"/>
      ${MINI_DINO}
      <path d="M25 32 C25 18, 63 18, 63 32" fill="none" stroke="#DC2626" stroke-width="4" stroke-linecap="round"/>
      <rect x="20" y="29" width="8" height="13" rx="4" fill="#EF4444"/>
      <rect x="60" y="29" width="8" height="13" rx="4" fill="#EF4444"/>
      <path d="M70 40 Q78 48 70 56" fill="none" stroke="#F97316" stroke-width="3" stroke-linecap="round"/>
      <path d="M76 35 Q86 48 76 61" fill="none" stroke="#FBBF24" stroke-width="3" stroke-linecap="round"/>
    </svg>
  `),
  listening: toSvgUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">
      <circle cx="48" cy="48" r="44" fill="#DBEAFE"/>
      ${MINI_DINO}
      <path d="M25 32 C25 18, 63 18, 63 32" fill="none" stroke="#2563EB" stroke-width="4" stroke-linecap="round"/>
      <rect x="20" y="29" width="8" height="13" rx="4" fill="#3B82F6"/>
      <rect x="60" y="29" width="8" height="13" rx="4" fill="#3B82F6"/>
      <rect x="52" y="56" width="28" height="20" rx="4" fill="#14B8A6" stroke="#0F766E" stroke-width="2"/>
      <line x1="57" y1="63" x2="75" y2="63" stroke="#FFFFFF" stroke-width="2.5" stroke-linecap="round"/>
      <line x1="57" y1="69" x2="71" y2="69" stroke="#CCFBF1" stroke-width="2.5" stroke-linecap="round"/>
    </svg>
  `),
  grammar: toSvgUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">
      <circle cx="48" cy="48" r="44" fill="#DCFCE7"/>
      ${MINI_DINO}
      <rect x="55" y="28" width="26" height="36" rx="5" fill="#93C5FD" stroke="#1D4ED8" stroke-width="2"/>
      <rect x="59" y="33" width="18" height="26" rx="3" fill="#FFFFFF"/>
      <line x1="62" y1="40" x2="74" y2="40" stroke="#16A34A" stroke-width="2.5" stroke-linecap="round"/>
      <line x1="62" y1="47" x2="74" y2="47" stroke="#94A3B8" stroke-width="2.5" stroke-linecap="round"/>
      <line x1="62" y1="54" x2="70" y2="54" stroke="#94A3B8" stroke-width="2.5" stroke-linecap="round"/>
    </svg>
  `),
  vocabulary: toSvgUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">
      <circle cx="48" cy="48" r="44" fill="#E0E7FF"/>
      ${MINI_DINO}
      <rect x="54" y="24" width="20" height="20" rx="4" fill="#EF4444" stroke="#991B1B" stroke-width="1.8"/>
      <text x="64" y="39" text-anchor="middle" font-family="Arial,sans-serif" font-weight="900" font-size="13" fill="#FFFFFF">A</text>
      <rect x="64" y="46" width="20" height="20" rx="4" fill="#3B82F6" stroke="#1E40AF" stroke-width="1.8"/>
      <text x="74" y="61" text-anchor="middle" font-family="Arial,sans-serif" font-weight="900" font-size="13" fill="#FFFFFF">B</text>
    </svg>
  `),
  reading: toSvgUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">
      <circle cx="48" cy="48" r="44" fill="#FCE7F3"/>
      ${MINI_DINO}
      <polygon points="34,54 62,48 76,66 48,74" fill="#A855F7" stroke="#581C87" stroke-width="2"/>
      <polygon points="38,57 60,52 71,65 49,71" fill="#FFFFFF"/>
      <line x1="48" y1="60" x2="62" y2="57" stroke="#9333EA" stroke-width="2" stroke-linecap="round"/>
    </svg>
  `),
  smartNotes: toSvgUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">
      <circle cx="48" cy="48" r="44" fill="#FEF9C3"/>
      <g transform="rotate(-8 34 52)">
        <rect x="18" y="30" width="34" height="44" rx="7" fill="#A855F7" stroke="#581C87" stroke-width="2.5"/>
        <rect x="24" y="36" width="22" height="32" rx="4" fill="#FFFFFF"/>
        <line x1="27" y1="44" x2="43" y2="44" stroke="#9333EA" stroke-width="2.5" stroke-linecap="round"/>
        <line x1="27" y1="52" x2="41" y2="52" stroke="#C084FC" stroke-width="2.5" stroke-linecap="round"/>
        <line x1="27" y1="60" x2="38" y2="60" stroke="#C084FC" stroke-width="2.5" stroke-linecap="round"/>
      </g>
      <circle cx="66" cy="40" r="14" fill="#FDE047" stroke="#D97706" stroke-width="2.5"/>
      <rect x="61" y="54" width="10" height="7" rx="2" fill="#94A3B8" stroke="#475569" stroke-width="1.5"/>
    </svg>
  `),
  gamesAdventure: toSvgUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">
      <circle cx="48" cy="48" r="44" fill="#FCE7F3"/>
      <path d="M22 40 C16 40, 12 62, 20 68 C26 72, 34 62, 38 60 L58 60 C62 62, 70 72, 76 68 C84 62, 80 40, 74 40 Z" fill="#EC4899" stroke="#831843" stroke-width="3" stroke-linejoin="round"/>
      <rect x="26" y="47" width="12" height="4" rx="2" fill="#FFFFFF"/>
      <rect x="30" y="43" width="4" height="12" rx="2" fill="#FFFFFF"/>
      <circle cx="64" cy="45" r="3.5" fill="#FACC15"/>
      <circle cx="71" cy="51" r="3.5" fill="#38BDF8"/>
      <circle cx="57" cy="51" r="3.5" fill="#4ADE80"/>
    </svg>
  `),
  funZone: toSvgUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">
      <circle cx="48" cy="48" r="44" fill="#FFF7ED"/>
      <path d="M48 18 C28 18, 16 32, 16 48 C16 66, 30 76, 48 76 C56 76, 62 71, 61 65 C60 59, 55 57, 60 53 C68 47, 80 54, 80 41 C80 27, 66 18, 48 18 Z" fill="#FDE68A" stroke="#92400E" stroke-width="3"/>
      <circle cx="34" cy="36" r="5.5" fill="#EF4444"/><circle cx="50" cy="30" r="5.5" fill="#3B82F6"/>
      <circle cx="65" cy="37" r="5.5" fill="#22C55E"/><circle cx="32" cy="54" r="5.5" fill="#A855F7"/>
      <circle cx="45" cy="63" r="4.5" fill="#FFFFFF" stroke="#92400E" stroke-width="2"/>
    </svg>
  `),
  academy: toSvgUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">
      <circle cx="48" cy="48" r="44" fill="#DBEAFE"/>
      <polygon points="48,18 82,34 48,50 14,34" fill="#2563EB" stroke="#1E3A8A" stroke-width="3" stroke-linejoin="round"/>
      <path d="M26 42 L26 60 C26 68, 70 68, 70 60 L70 42" fill="#3B82F6" stroke="#1E3A8A" stroke-width="3" stroke-linejoin="round"/>
      <line x1="76" y1="36" x2="76" y2="62" stroke="#FACC15" stroke-width="4" stroke-linecap="round"/>
      <circle cx="76" cy="65" r="4.5" fill="#FACC15" stroke="#B45309" stroke-width="2"/>
    </svg>
  `),
  dinoShop: toSvgUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">
      <circle cx="48" cy="48" r="44" fill="#FFEDD5"/>
      <rect x="20" y="38" width="56" height="38" rx="6" fill="#FFFFFF" stroke="#C2410C" stroke-width="3"/>
      <path d="M14 38 L22 20 L74 20 L82 38 Z" fill="#F97316" stroke="#9A3412" stroke-width="3" stroke-linejoin="round"/>
      <rect x="34" y="20" width="12" height="18" fill="#FEF08A"/><rect x="58" y="20" width="12" height="18" fill="#FEF08A"/>
      <rect x="40" y="50" width="16" height="26" rx="3" fill="#FBBF24" stroke="#9A3412" stroke-width="2.5"/>
    </svg>
  `),
  badges: toSvgUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">
      <circle cx="48" cy="48" r="44" fill="#FEF9C3"/>
      <path d="M30 22 L66 22 L62 50 C60 60, 36 60, 34 50 Z" fill="#FACC15" stroke="#B45309" stroke-width="3"/>
      <path d="M30 28 C18 28, 18 46, 32 46" fill="none" stroke="#B45309" stroke-width="3"/>
      <path d="M66 28 C78 28, 78 46, 64 46" fill="none" stroke="#B45309" stroke-width="3"/>
      <rect x="43" y="57" width="10" height="12" fill="#EAB308" stroke="#B45309" stroke-width="2"/>
      <rect x="32" y="69" width="32" height="8" rx="4" fill="#92400E"/>
    </svg>
  `),
  adventureBanner: toSvgUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">
      <circle cx="48" cy="48" r="44" fill="#DCFCE7"/>
      <path d="M18 28 L38 20 L58 28 L78 20 L78 68 L58 76 L38 68 L18 76 Z" fill="#FDE68A" stroke="#92400E" stroke-width="3" stroke-linejoin="round"/>
      <path d="M30 56 Q44 38 66 44" fill="none" stroke="#EF4444" stroke-width="3.5" stroke-dasharray="5 5" stroke-linecap="round"/>
      <circle cx="67" cy="44" r="6" fill="#22C55E" stroke="#14532D" stroke-width="2"/>
    </svg>
  `),
} as const;
