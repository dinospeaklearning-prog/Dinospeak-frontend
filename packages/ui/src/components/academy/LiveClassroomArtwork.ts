function svgUri(svg: string): string {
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

/** Stacked red & blue school books for top-left Student Classroom Header Card */
export const CLASS_HEADER_BOOKS_URI = svgUri(`
<svg xmlns="http://www.w3.org/2000/svg" width="84" height="72" viewBox="0 0 84 72">
  <polygon points="8,44 48,30 76,42 36,56" fill="#2563EB" stroke="#1E3A8A" stroke-width="2.5" stroke-linejoin="round"/>
  <polygon points="8,44 36,56 36,66 8,54" fill="#1D4ED8" stroke="#1E3A8A" stroke-width="2.5" stroke-linejoin="round"/>
  <polygon points="36,56 76,42 76,52 36,66" fill="#EFF6FF" stroke="#1E3A8A" stroke-width="2.2" stroke-linejoin="round"/>
  <polygon points="10,24 50,10 78,22 38,36" fill="#EF4444" stroke="#991B1B" stroke-width="2.5" stroke-linejoin="round"/>
  <polygon points="10,24 38,36 38,46 10,34" fill="#DC2626" stroke="#991B1B" stroke-width="2.5" stroke-linejoin="round"/>
  <polygon points="38,36 78,22 78,32 38,46" fill="#FEF2F2" stroke="#991B1B" stroke-width="2.2" stroke-linejoin="round"/>
</svg>
`);

/** Top-left green tropical leaves for navy camera-off stage */
export const STAGE_LEAVES_TL_URI = svgUri(`
<svg xmlns="http://www.w3.org/2000/svg" width="120" height="110" viewBox="0 0 120 110">
  <path d="M4 6 C40 8, 62 24, 54 58 C24 52, 6 32, 4 6 Z" fill="#22C55E" opacity="0.88"/>
  <path d="M6 12 L46 48" stroke="#14532D" stroke-width="2.2" stroke-linecap="round"/>
  <path d="M46 4 C74 14, 96 34, 82 64 C56 54, 42 32, 46 4 Z" fill="#4ADE80" opacity="0.9"/>
  <path d="M52 12 L76 54" stroke="#15803D" stroke-width="2" stroke-linecap="round"/>
  <path d="M2 52 C28 54, 44 72, 34 98 C10 92, 0 74, 2 52 Z" fill="#16A34A" opacity="0.85"/>
</svg>
`);

/** Bottom-right green tropical leaves for navy camera-off stage */
export const STAGE_LEAVES_BR_URI = svgUri(`
<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120">
  <path d="M116 32 C84 44, 68 72, 86 106 C112 96, 122 66, 116 32 Z" fill="#16A34A" opacity="0.88"/>
  <path d="M112 68 C74 68, 52 84, 58 114 C90 116, 112 96, 112 68 Z" fill="#22C55E" opacity="0.92"/>
  <path d="M114 44 L88 98" stroke="#14532D" stroke-width="2" stroke-linecap="round"/>
</svg>
`);

/** Bottom-left colourful stacked books for navy camera-off stage */
export const STAGE_BOOKS_BL_URI = svgUri(`
<svg xmlns="http://www.w3.org/2000/svg" width="110" height="84" viewBox="0 0 110 84">
  <!-- Pink bottom book -->
  <polygon points="8,54 58,40 98,52 48,68" fill="#F472B6" stroke="#9D174D" stroke-width="2.2" stroke-linejoin="round"/>
  <polygon points="8,54 48,68 48,78 8,64" fill="#EC4899" stroke="#9D174D" stroke-width="2.2" stroke-linejoin="round"/>
  <polygon points="48,68 98,52 98,62 48,78" fill="#FCE7F3" stroke="#9D174D" stroke-width="2" stroke-linejoin="round"/>
  <!-- Yellow middle book -->
  <polygon points="10,40 60,26 100,38 50,54" fill="#FACC15" stroke="#B45309" stroke-width="2.2" stroke-linejoin="round"/>
  <polygon points="10,40 50,54 50,64 10,50" fill="#EAB308" stroke="#B45309" stroke-width="2.2" stroke-linejoin="round"/>
  <polygon points="50,54 100,38 100,48 50,64" fill="#FEF9C3" stroke="#B45309" stroke-width="2" stroke-linejoin="round"/>
  <!-- Blue top book -->
  <polygon points="12,24 62,10 102,22 52,38" fill="#38BDF8" stroke="#0369A1" stroke-width="2.2" stroke-linejoin="round"/>
  <polygon points="12,24 52,38 52,48 12,34" fill="#0284C7" stroke="#0369A1" stroke-width="2.2" stroke-linejoin="round"/>
  <polygon points="52,38 102,22 102,32 52,48" fill="#E0F2FE" stroke="#0369A1" stroke-width="2" stroke-linejoin="round"/>
</svg>
`);

/** Bottom-right yellow stationery cup with ruler, red pencil & blue pen */
export const STAGE_PENCIL_CUP_BR_URI = svgUri(`
<svg xmlns="http://www.w3.org/2000/svg" width="84" height="92" viewBox="0 0 84 92">
  <!-- Ruler -->
  <rect x="44" y="10" width="16" height="48" rx="3" transform="rotate(14 44 10)" fill="#FDE047" stroke="#B45309" stroke-width="2"/>
  <!-- Red pencil -->
  <polygon points="22,12 29,6 35,14 33,52 20,52" fill="#EF4444" stroke="#991B1B" stroke-width="2"/>
  <!-- Blue pencil -->
  <polygon points="36,16 42,10 47,18 46,52 35,52" fill="#3B82F6" stroke="#1E3A8A" stroke-width="2"/>
  <!-- Orange cup -->
  <path d="M18 44 L62 44 L56 84 C55 87, 25 87, 24 84 Z" fill="#F59E0B" stroke="#B45309" stroke-width="2.5" stroke-linejoin="round"/>
  <ellipse cx="40" cy="44" rx="22" ry="5" fill="#FCD34D" stroke="#B45309" stroke-width="2"/>
</svg>
`);
