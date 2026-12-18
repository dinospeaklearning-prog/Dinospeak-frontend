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

export const DINO_CARD_ART = {
  aiTutor: toSvgUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">
      <defs><linearGradient id="g1" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#38BDF8"/><stop offset="100%" stop-color="#2563EB"/></linearGradient></defs>
      <circle cx="48" cy="48" r="44" fill="#E0F2FE"/>
      <line x1="48" y1="10" x2="48" y2="21" stroke="#0284C7" stroke-width="4" stroke-linecap="round"/>
      <circle cx="48" cy="9" r="5" fill="#FACC15" stroke="#B45309" stroke-width="2"/>
      <rect x="20" y="21" width="56" height="44" rx="14" fill="url(#g1)" stroke="#1E3A8A" stroke-width="3"/>
      <rect x="28" y="30" width="40" height="22" rx="8" fill="#0F172A"/>
      <circle cx="38" cy="41" r="4.5" fill="#38BDF8"/><circle cx="58" cy="41" r="4.5" fill="#38BDF8"/>
      <circle cx="39.5" cy="39.5" r="1.6" fill="#FFFFFF"/><circle cx="59.5" cy="39.5" r="1.6" fill="#FFFFFF"/>
      <path d="M40 57 Q48 62 56 57" fill="none" stroke="#FFFFFF" stroke-width="3" stroke-linecap="round"/>
      <rect x="13" y="36" width="7" height="14" rx="3.5" fill="#FACC15" stroke="#B45309" stroke-width="2"/>
      <rect x="76" y="36" width="7" height="14" rx="3.5" fill="#FACC15" stroke="#B45309" stroke-width="2"/>
      <rect x="30" y="68" width="36" height="13" rx="6.5" fill="#60A5FA" stroke="#1E3A8A" stroke-width="2.5"/>
    </svg>
  `),
  speaking: toSvgUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">
      <defs><linearGradient id="micG" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#FB7185"/><stop offset="100%" stop-color="#E11D48"/></linearGradient></defs>
      <circle cx="48" cy="48" r="44" fill="#FFE4E6"/>
      <path d="M18 36 Q12 48 18 60" fill="none" stroke="#F43F5E" stroke-width="3.5" stroke-linecap="round"/>
      <path d="M78 36 Q84 48 78 60" fill="none" stroke="#F43F5E" stroke-width="3.5" stroke-linecap="round"/>
      <rect x="35" y="16" width="26" height="38" rx="13" fill="url(#micG)" stroke="#881337" stroke-width="3"/>
      <line x1="40" y1="28" x2="56" y2="28" stroke="#FFE4E6" stroke-width="2.5" stroke-linecap="round"/>
      <line x1="40" y1="36" x2="56" y2="36" stroke="#FFE4E6" stroke-width="2.5" stroke-linecap="round"/>
      <path d="M27 42 C27 60, 69 60, 69 42" fill="none" stroke="#334155" stroke-width="4" stroke-linecap="round"/>
      <line x1="48" y1="57" x2="48" y2="74" stroke="#334155" stroke-width="4.5" stroke-linecap="round"/>
      <rect x="32" y="74" width="32" height="8" rx="4" fill="#FACC15" stroke="#B45309" stroke-width="2.5"/>
    </svg>
  `),
  pronunciation: toSvgUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">
      <circle cx="48" cy="48" r="44" fill="#F3E8FF"/>
      <path d="M22 48 C22 24, 74 24, 74 48" fill="none" stroke="#7C3AED" stroke-width="8" stroke-linecap="round"/>
      <rect x="14" y="42" width="16" height="28" rx="8" fill="#A855F7" stroke="#581C87" stroke-width="2.8"/>
      <rect x="66" y="42" width="16" height="28" rx="8" fill="#A855F7" stroke="#581C87" stroke-width="2.8"/>
      <circle cx="48" cy="54" r="14" fill="#FACC15" stroke="#B45309" stroke-width="2.5"/>
      <polygon points="44,47 57,54 44,61" fill="#7C3AED"/>
    </svg>
  `),
  listening: toSvgUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">
      <circle cx="48" cy="48" r="44" fill="#CCFBF1"/>
      <path d="M24 38 L44 38 L62 22 L62 74 L44 58 L24 58 Z" fill="#14B8A6" stroke="#115E59" stroke-width="3" stroke-linejoin="round"/>
      <path d="M70 36 Q78 48 70 60" fill="none" stroke="#0F766E" stroke-width="4" stroke-linecap="round"/>
      <path d="M77 28 Q89 48 77 68" fill="none" stroke="#2DD4BF" stroke-width="4" stroke-linecap="round"/>
      <circle cx="24" cy="24" r="7" fill="#FACC15" stroke="#B45309" stroke-width="2"/>
    </svg>
  `),
  grammar: toSvgUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">
      <circle cx="48" cy="48" r="44" fill="#FEF9C3"/>
      <rect x="20" y="20" width="44" height="56" rx="8" fill="#FACC15" stroke="#B45309" stroke-width="3"/>
      <rect x="28" y="28" width="28" height="7" rx="3" fill="#FFFBEB"/>
      <line x1="28" y1="44" x2="54" y2="44" stroke="#92400E" stroke-width="3" stroke-linecap="round"/>
      <line x1="28" y1="54" x2="48" y2="54" stroke="#92400E" stroke-width="3" stroke-linecap="round"/>
      <g transform="rotate(-30 66 56)">
        <rect x="58" y="34" width="12" height="36" rx="3" fill="#F97316" stroke="#7C2D12" stroke-width="2.5"/>
        <polygon points="58,70 70,70 64,81" fill="#FDE68A" stroke="#7C2D12" stroke-width="2"/>
      </g>
    </svg>
  `),
  vocabulary: toSvgUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">
      <circle cx="48" cy="48" r="44" fill="#E0E7FF"/>
      <rect x="16" y="24" width="38" height="46" rx="8" fill="#6366F1" stroke="#312E81" stroke-width="3" transform="rotate(-8 35 47)"/>
      <rect x="42" y="26" width="38" height="46" rx="8" fill="#22C55E" stroke="#14532D" stroke-width="3" transform="rotate(8 61 49)"/>
      <text x="27" y="54" font-family="Arial,sans-serif" font-weight="900" font-size="22" fill="#FFFFFF">A</text>
      <text x="53" y="56" font-family="Arial,sans-serif" font-weight="900" font-size="20" fill="#FEF08A">B</text>
    </svg>
  `),
  reading: toSvgUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">
      <circle cx="48" cy="48" r="44" fill="#DCFCE7"/>
      <path d="M16 30 Q32 22 48 30 L48 70 Q32 62 16 70 Z" fill="#FFFFFF" stroke="#15803D" stroke-width="3" stroke-linejoin="round"/>
      <path d="M80 30 Q64 22 48 30 L48 70 Q64 62 80 70 Z" fill="#FEFCE8" stroke="#15803D" stroke-width="3" stroke-linejoin="round"/>
      <line x1="23" y1="40" x2="40" y2="38" stroke="#22C55E" stroke-width="3" stroke-linecap="round"/>
      <line x1="23" y1="50" x2="40" y2="48" stroke="#86EFAC" stroke-width="3" stroke-linecap="round"/>
      <circle cx="64" cy="45" r="7" fill="#FACC15" stroke="#B45309" stroke-width="2"/>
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
  smartNotes: toSvgUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">
      <circle cx="48" cy="48" r="44" fill="#FEF3C7"/>
      <rect x="22" y="18" width="52" height="60" rx="10" fill="#FFFFFF" stroke="#D97706" stroke-width="3"/>
      <rect x="22" y="18" width="12" height="60" rx="5" fill="#F59E0B" stroke="#D97706" stroke-width="2.5"/>
      <line x1="41" y1="34" x2="66" y2="34" stroke="#F59E0B" stroke-width="3.5" stroke-linecap="round"/>
      <line x1="41" y1="46" x2="64" y2="46" stroke="#FBBF24" stroke-width="3.5" stroke-linecap="round"/>
      <polygon points="58,54 62,60 69,60 63,65 65,71 58,67 51,71 53,65 47,60 54,60" fill="#EC4899"/>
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
