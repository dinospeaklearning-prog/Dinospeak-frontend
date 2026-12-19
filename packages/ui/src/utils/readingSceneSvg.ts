/**
 * Crisp, deterministic SVG scene illustrations for Reading Practice passages.
 * Matches DinoSpeak's bright jungle-green & pastel storybook visual identity.
 */

function toSvgDataUri(svg: string): string {
  if (typeof globalThis.btoa === 'function') {
    const bytes = new TextEncoder().encode(svg);
    let bin = '';
    for (let i = 0; i < bytes.length; i += 1) {
      bin += String.fromCharCode(bytes[i]);
    }
    return `data:image/svg+xml;base64,${globalThis.btoa(bin)}`;
  }
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export function getReadingSceneSvgUri(
  title: string = '',
  theme: string = '',
  passage: string = ''
): string {
  const hay = `${title} ${theme} ${passage}`.toLowerCase();

  if (
    hay.includes('school') ||
    hay.includes('class') ||
    hay.includes('teacher') ||
    hay.includes('neem') ||
    hay.includes('morning')
  ) {
    return toSvgDataUri(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 280">
        <defs>
          <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#BAE6FD"/>
            <stop offset="100%" stop-color="#E0F2FE"/>
          </linearGradient>
          <linearGradient id="grass" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#4ADE80"/>
            <stop offset="100%" stop-color="#16A34A"/>
          </linearGradient>
        </defs>
        <rect width="640" height="280" fill="url(#sky)"/>
        <circle cx="565" cy="52" r="28" fill="#FDE047" stroke="#F59E0B" stroke-width="4"/>
        <ellipse cx="140" cy="48" rx="44" ry="18" fill="#FFFFFF" opacity="0.92"/>
        <ellipse cx="170" cy="42" rx="30" ry="15" fill="#FFFFFF" opacity="0.92"/>
        <ellipse cx="420" cy="58" rx="48" ry="16" fill="#FFFFFF" opacity="0.88"/>
        <path d="M0 198 Q180 175 360 195 T640 190 L640 280 L0 280 Z" fill="url(#grass)"/>
        <!-- Playground Trees (Neem trees) -->
        <rect x="64" y="138" width="22" height="72" rx="6" fill="#92400E"/>
        <circle cx="75" cy="115" r="46" fill="#15803D"/>
        <circle cx="50" cy="126" r="30" fill="#22C55E"/>
        <circle cx="102" cy="126" r="28" fill="#22C55E"/>
        <rect x="554" y="136" width="22" height="74" rx="6" fill="#92400E"/>
        <circle cx="565" cy="112" r="46" fill="#15803D"/>
        <circle cx="540" cy="124" r="30" fill="#22C55E"/>
        <circle cx="590" cy="122" r="26" fill="#4ADE80"/>
        <!-- School Building -->
        <rect x="195" y="108" width="250" height="104" rx="8" fill="#FEF3C7" stroke="#D97706" stroke-width="3"/>
        <polygon points="182,110 320,48 458,110" fill="#EA580C" stroke="#9A3412" stroke-width="3"/>
        <rect x="275" y="76" width="90" height="22" rx="6" fill="#FFFFFF" stroke="#D97706" stroke-width="2"/>
        <text x="320" y="92" font-size="13" font-family="Arial, sans-serif" font-weight="900" fill="#9A3412" text-anchor="middle">SCHOOL</text>
        <rect x="296" y="150" width="48" height="62" rx="6" fill="#78350F"/>
        <rect x="218" y="132" width="42" height="36" rx="5" fill="#93C5FD" stroke="#B45309" stroke-width="2.5"/>
        <rect x="380" y="132" width="42" height="36" rx="5" fill="#93C5FD" stroke="#B45309" stroke-width="2.5"/>
        <!-- Happy Students -->
        <circle cx="242" cy="212" r="14" fill="#FDBA74"/>
        <rect x="230" y="226" width="24" height="30" rx="8" fill="#3B82F6"/>
        <circle cx="320" cy="208" r="15" fill="#FDBA74"/>
        <rect x="307" y="223" width="26" height="32" rx="8" fill="#EC4899"/>
        <circle cx="398" cy="212" r="14" fill="#FDBA74"/>
        <rect x="386" y="226" width="24" height="30" rx="8" fill="#8B5CF6"/>
      </svg>
    `);
  }

  if (
    hay.includes('book') ||
    hay.includes('library') ||
    hay.includes('read') ||
    hay.includes('story')
  ) {
    return toSvgDataUri(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 280">
        <defs>
          <linearGradient id="bgL" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#DCFCE7"/>
            <stop offset="100%" stop-color="#FEF9C3"/>
          </linearGradient>
        </defs>
        <rect width="640" height="280" fill="url(#bgL)"/>
        <rect x="44" y="42" width="552" height="196" rx="22" fill="#FFFBEB" stroke="#F59E0B" stroke-width="4"/>
        <!-- Bookshelf & Books -->
        <rect x="82" y="76" width="160" height="128" rx="10" fill="#92400E"/>
        <rect x="96" y="88" width="24" height="50" rx="3" fill="#EF4444"/>
        <rect x="124" y="84" width="22" height="54" rx="3" fill="#3B82F6"/>
        <rect x="150" y="92" width="24" height="46" rx="3" fill="#10B981"/>
        <rect x="178" y="82" width="24" height="56" rx="3" fill="#F59E0B"/>
        <rect x="92" y="138" width="140" height="8" fill="#78350F"/>
        <!-- Open Giant Storybook -->
        <path d="M292 108 Q380 86 432 114 L432 214 Q376 190 292 210 Z" fill="#FFFFFF" stroke="#16A34A" stroke-width="4"/>
        <path d="M572 108 Q484 86 432 114 L432 214 Q488 190 572 210 Z" fill="#F8FAFC" stroke="#16A34A" stroke-width="4"/>
        <line x1="316" y1="138" x2="404" y2="132" stroke="#94A3B8" stroke-width="4" stroke-linecap="round"/>
        <line x1="316" y1="158" x2="394" y2="152" stroke="#94A3B8" stroke-width="4" stroke-linecap="round"/>
        <line x1="454" y1="132" x2="544" y2="138" stroke="#94A3B8" stroke-width="4" stroke-linecap="round"/>
        <circle cx="502" cy="174" r="18" fill="#FDE047"/>
        <circle cx="268" cy="70" r="10" fill="#FACC15"/>
        <circle cx="578" cy="72" r="8" fill="#4ADE80"/>
      </svg>
    `);
  }

  if (
    hay.includes('space') ||
    hay.includes('planet') ||
    hay.includes('star') ||
    hay.includes('science') ||
    hay.includes('earth') ||
    hay.includes('moon')
  ) {
    return toSvgDataUri(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 280">
        <defs>
          <linearGradient id="sp" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#0F172A"/>
            <stop offset="100%" stop-color="#1E3A8A"/>
          </linearGradient>
        </defs>
        <rect width="640" height="280" fill="url(#sp)"/>
        <circle cx="95" cy="60" r="4" fill="#FEF08A"/>
        <circle cx="215" cy="45" r="3" fill="#FFFFFF"/>
        <circle cx="480" cy="54" r="4" fill="#FDE047"/>
        <circle cx="565" cy="88" r="3" fill="#FFFFFF"/>
        <circle cx="145" cy="210" r="3" fill="#FFFFFF"/>
        <circle cx="310" cy="145" r="64" fill="#38BDF8" stroke="#7DD3FC" stroke-width="4"/>
        <path d="M268 125 Q300 100 335 128 T362 170 Q320 198 278 168 Z" fill="#22C55E"/>
        <circle cx="478" cy="116" r="28" fill="#F59E0B"/>
        <ellipse cx="478" cy="116" rx="52" ry="12" fill="none" stroke="#FDE68A" stroke-width="4" transform="rotate(-16 478 116)"/>
        <circle cx="152" cy="120" r="24" fill="#E2E8F0"/>
        <circle cx="145" cy="112" r="5" fill="#94A3B8"/>
      </svg>
    `);
  }

  // Default Lush Jungle / Nature Storybook Scene
  return toSvgDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 280">
      <defs>
        <linearGradient id="skyJ" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#A7F3D0"/>
          <stop offset="100%" stop-color="#ECFDF5"/>
        </linearGradient>
      </defs>
      <rect width="640" height="280" fill="url(#skyJ)"/>
      <circle cx="545" cy="58" r="30" fill="#FDE047" stroke="#F59E0B" stroke-width="4"/>
      <ellipse cx="140" cy="56" rx="46" ry="16" fill="#FFFFFF" opacity="0.9"/>
      <path d="M0 195 Q180 150 360 185 T640 175 L640 280 L0 280 Z" fill="#4ADE80"/>
      <path d="M0 222 Q240 200 440 225 T640 218 L640 280 L0 280 Z" fill="#16A34A"/>
      <rect x="86" y="135" width="22" height="75" rx="6" fill="#92400E"/>
      <circle cx="97" cy="108" r="46" fill="#15803D"/>
      <circle cx="126" cy="120" r="28" fill="#22C55E"/>
      <rect x="492" y="140" width="22" height="72" rx="6" fill="#92400E"/>
      <circle cx="503" cy="112" r="44" fill="#15803D"/>
      <path d="M220 280 Q320 215 410 280 Z" fill="#FDE68A"/>
      <circle cx="236" cy="222" r="9" fill="#EC4899"/>
      <circle cx="408" cy="230" r="9" fill="#F59E0B"/>
    </svg>
  `);
}
