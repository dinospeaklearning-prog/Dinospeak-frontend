/**
 * Joyful cartoon SVG scene illustrations for Speaking Practice, Pronunciation Practice,
 * and Listening Exercises. Self-contained inline SVGs render crisply on Web, Android, and iOS.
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

function sceneWrap(bgTop: string, bgBot: string, inner: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 200">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${bgTop}"/>
        <stop offset="100%" stop-color="${bgBot}"/>
      </linearGradient>
    </defs>
    <rect width="360" height="200" rx="22" fill="url(#g)"/>
    ${inner}
  </svg>`;
}

export function getTopicIllustrationSvgUri(
  keyText: string = '',
  fallbackEmoji: string = '🌿'
): string {
  const h = keyText.toLowerCase();

  // Happy / Smile / Friend / Emotion
  if (h.includes('happy') || h.includes('smile') || h.includes('cheer') || h.includes('joy')) {
    return toSvgDataUri(
      sceneWrap(
        '#FEF9C3',
        '#DCFCE7',
        `<circle cx="70" cy="42" r="12" fill="#FDE047"/>
         <circle cx="295" cy="46" r="10" fill="#86EFAC"/>
         <circle cx="180" cy="100" r="62" fill="#FACC15" stroke="#CA8A04" stroke-width="5"/>
         <circle cx="158" cy="88" r="7" fill="#1E293B"/>
         <circle cx="202" cy="88" r="7" fill="#1E293B"/>
         <circle cx="144" cy="106" r="9" fill="#FCA5A5" opacity="0.75"/>
         <circle cx="216" cy="106" r="9" fill="#FCA5A5" opacity="0.75"/>
         <path d="M154 114 Q180 142 206 114" fill="none" stroke="#1E293B" stroke-width="6" stroke-linecap="round"/>
         <polygon points="88,125 94,137 107,139 97,148 100,161 88,154 76,161 79,148 69,139 82,137" fill="#F59E0B"/>
         <polygon points="272,115 277,125 288,127 280,134 282,145 272,140 262,145 264,134 256,127 267,125" fill="#22C55E"/>`
      )
    );
  }

  // Morning / Wake up / Breakfast / Sun
  if (h.includes('morning') || h.includes('wake') || h.includes('breakfast') || h.includes('sun')) {
    return toSvgDataUri(
      sceneWrap(
        '#BAE6FD',
        '#FEF3C7',
        `<circle cx="180" cy="112" r="46" fill="#FACC15" stroke="#F59E0B" stroke-width="5"/>
         <path d="M180 38 L180 54 M180 170 L180 184 M106 112 L122 112 M238 112 L254 112 M128 60 L140 72 M232 60 L220 72" stroke="#F59E0B" stroke-width="5" stroke-linecap="round"/>
         <path d="M0 150 Q120 124 220 146 T360 142 L360 200 L0 200 Z" fill="#4ADE80"/>
         <rect x="262" y="106" width="54" height="44" rx="8" fill="#FFFFFF" stroke="#16A34A" stroke-width="3.5"/>
         <circle cx="289" cy="128" r="14" fill="#FEF08A" stroke="#CA8A04" stroke-width="2.5"/>
         <line x1="289" y1="128" x2="289" y2="119" stroke="#1E293B" stroke-width="2.5" stroke-linecap="round"/>
         <line x1="289" y1="128" x2="296" y2="132" stroke="#1E293B" stroke-width="2.5" stroke-linecap="round"/>`
      )
    );
  }

  // Picnic / Mango / Apple / Fruit / Food
  if (h.includes('mango') || h.includes('picnic') || h.includes('apple') || h.includes('fruit') || h.includes('bread')) {
    return toSvgDataUri(
      sceneWrap(
        '#E0F2FE',
        '#DCFCE7',
        `<path d="M0 132 Q180 108 360 132 L360 200 L0 200 Z" fill="#4ADE80"/>
         <polygon points="84,182 276,182 246,144 114,144" fill="#FEF08A" stroke="#CA8A04" stroke-width="3"/>
         <ellipse cx="152" cy="148" rx="18" ry="23" transform="rotate(-18 152 148)" fill="#F59E0B" stroke="#B45309" stroke-width="3"/>
         <ellipse cx="192" cy="152" rx="17" ry="22" transform="rotate(14 192 152)" fill="#FBBF24" stroke="#B45309" stroke-width="3"/>
         <circle cx="228" cy="146" r="16" fill="#EF4444" stroke="#991B1B" stroke-width="3"/>
         <path d="M228 130 Q236 118 244 126" fill="none" stroke="#15803D" stroke-width="4" stroke-linecap="round"/>
         <rect x="108" y="120" width="22" height="40" rx="6" fill="#3B82F6" stroke="#1D4ED8" stroke-width="3"/>
         <rect x="113" y="112" width="12" height="8" rx="3" fill="#1E3A8A"/>
         <circle cx="305" cy="44" r="22" fill="#FDE047"/>`
      )
    );
  }

  // Umbrella / Rain / Water / Monsoon
  if (h.includes('umbrella') || h.includes('rain') || h.includes('water') || h.includes('monsoon')) {
    return toSvgDataUri(
      sceneWrap(
        '#BAE6FD',
        '#E0F2FE',
        `<ellipse cx="120" cy="48" rx="44" ry="18" fill="#FFFFFF"/>
         <ellipse cx="242" cy="42" rx="38" ry="16" fill="#FFFFFF"/>
         <path d="M98 118 Q180 44 262 118 Z" fill="#EF4444" stroke="#991B1B" stroke-width="4"/>
         <path d="M180 118 L180 162 Q180 176 164 172" fill="none" stroke="#78350F" stroke-width="6" stroke-linecap="round"/>
         <path d="M68 92 Q62 106 68 112 Q74 106 68 92 Z" fill="#0284C7"/>
         <path d="M292 88 Q286 102 292 108 Q298 102 292 88 Z" fill="#0284C7"/>
         <path d="M270 132 Q264 146 270 152 Q276 146 270 132 Z" fill="#0284C7"/>`
      )
    );
  }

  // Train / Travel / Bus / Bicycle / Station
  if (h.includes('train') || h.includes('madurai') || h.includes('station') || h.includes('bus') || h.includes('travel') || h.includes('bicycle')) {
    return toSvgDataUri(
      sceneWrap(
        '#E0F2FE',
        '#FEF3C7',
        `<rect x="0" y="156" width="360" height="44" fill="#94A3B8"/>
         <line x1="0" y1="168" x2="360" y2="168" stroke="#475569" stroke-width="4"/>
         <rect x="44" y="76" width="232" height="74" rx="16" fill="#2563EB" stroke="#1E3A8A" stroke-width="4"/>
         <path d="M276 86 L314 114 L314 150 L276 150 Z" fill="#3B82F6" stroke="#1E3A8A" stroke-width="4"/>
         <rect x="66" y="94" width="36" height="28" rx="6" fill="#BAE6FD"/>
         <rect x="118" y="94" width="36" height="28" rx="6" fill="#BAE6FD"/>
         <rect x="170" y="94" width="36" height="28" rx="6" fill="#BAE6FD"/>
         <rect x="222" y="94" width="36" height="28" rx="6" fill="#BAE6FD"/>
         <circle cx="92" cy="154" r="14" fill="#1E293B"/>
         <circle cx="152" cy="154" r="14" fill="#1E293B"/>
         <circle cx="232" cy="154" r="14" fill="#1E293B"/>
         <circle cx="290" cy="154" r="14" fill="#1E293B"/>`
      )
    );
  }

  // Butterfly / Garden / Environment / Tree / Flower / Plant
  if (h.includes('butterfly') || h.includes('garden') || h.includes('environment') || h.includes('tree') || h.includes('nature') || h.includes('forest')) {
    return toSvgDataUri(
      sceneWrap(
        '#DCFCE7',
        '#FEF9C3',
        `<path d="M0 156 Q180 132 360 156 L360 200 L0 200 Z" fill="#22C55E"/>
         <rect x="78" y="100" width="16" height="62" rx="4" fill="#92400E"/>
         <circle cx="86" cy="84" r="36" fill="#16A34A"/>
         <circle cx="66" cy="96" r="22" fill="#4ADE80"/>
         <circle cx="108" cy="96" r="22" fill="#4ADE80"/>
         <line x1="252" y1="168" x2="252" y2="108" stroke="#15803D" stroke-width="6"/>
         <circle cx="252" cy="92" r="28" fill="#FACC15" stroke="#CA8A04" stroke-width="3"/>
         <circle cx="252" cy="92" r="13" fill="#78350F"/>
         <ellipse cx="212" cy="60" rx="22" ry="15" transform="rotate(-24 212 60)" fill="#F97316"/>
         <ellipse cx="242" cy="60" rx="22" ry="15" transform="rotate(24 242 60)" fill="#FB923C"/>
         <ellipse cx="227" cy="64" rx="4" ry="14" fill="#1E293B"/>`
      )
    );
  }

  // School / Bell / Library / Book / Teacher / Classroom
  if (h.includes('school') || h.includes('bell') || h.includes('library') || h.includes('book') || h.includes('class') || h.includes('teacher')) {
    return toSvgDataUri(
      sceneWrap(
        '#DBEAFE',
        '#DCFCE7',
        `<path d="M0 158 L360 158 L360 200 L0 200 Z" fill="#22C55E"/>
         <rect x="96" y="74" width="168" height="86" rx="10" fill="#FEF3C7" stroke="#D97706" stroke-width="4"/>
         <polygon points="84,76 180,32 276,76" fill="#EA580C" stroke="#9A3412" stroke-width="3"/>
         <rect x="160" y="110" width="40" height="50" rx="6" fill="#78350F"/>
         <rect x="114" y="92" width="32" height="28" rx="4" fill="#93C5FD"/>
         <rect x="214" y="92" width="32" height="28" rx="4" fill="#93C5FD"/>
         <circle cx="180" cy="58" r="10" fill="#FACC15"/>`
      )
    );
  }

  // Default cheerful DinoSpeak jungle card featuring the topic/word emoji cleanly
  return toSvgDataUri(
    sceneWrap(
      '#DCFCE7',
      '#FEF9C3',
      `<circle cx="62" cy="48" r="24" fill="#BBF7D0"/>
       <circle cx="304" cy="148" r="28" fill="#FDE68A"/>
       <rect x="122" y="42" width="116" height="116" rx="28" fill="#FFFFFF" stroke="#22C55E" stroke-width="4"/>
       <text x="180" y="118" font-size="64" text-anchor="middle">${fallbackEmoji}</text>`
    )
  );
}
