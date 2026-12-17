import { svgToDataUri } from '../fun_zone/FunZoneShared';

/**
 * Generates crisp jungle-academy SVG data URIs matching DinoSpeak's cute green Leo mascot
 * (orange dorsal spikes, cream belly, bright eyes, blue backpack & graduation cap)
 * and colorful illustrated subject thumbnails when custom teacher artwork isn't uploaded.
 */

export function getAcademyLeoUri(pose: 'study' | 'trophy' = 'study'): string {
  if (pose === 'trophy') {
    return svgToDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" width="180" height="190" viewBox="0 0 180 190">
  <defs>
    <linearGradient id="skin" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#86EFAC"/><stop offset="100%" stop-color="#22C55E"/></linearGradient>
    <linearGradient id="gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#FDE047"/><stop offset="100%" stop-color="#D97706"/></linearGradient>
  </defs>
  <ellipse cx="90" cy="176" rx="52" ry="9" fill="#14532D" opacity="0.22"/>
  <path d="M52 132 Q22 140 24 114 Q36 122 54 118 Z" fill="#22C55E" stroke="#15803D" stroke-width="2.5"/>
  <polygon points="34,116 40,104 46,115" fill="#F97316"/>
  <ellipse cx="90" cy="126" rx="38" ry="42" fill="url(#skin)" stroke="#15803D" stroke-width="2.5"/>
  <ellipse cx="94" cy="130" rx="22" ry="27" fill="#FEF9C3"/>
  <ellipse cx="73" cy="166" rx="14" ry="8" fill="#16A34A" stroke="#14532D" stroke-width="2"/>
  <ellipse cx="108" cy="166" rx="14" ry="8" fill="#16A34A" stroke="#14532D" stroke-width="2"/>
  <rect x="48" y="96" width="16" height="36" rx="8" fill="#7C3AED" stroke="#4C1D95" stroke-width="2"/>
  <circle cx="92" cy="70" r="35" fill="url(#skin)" stroke="#15803D" stroke-width="2.5"/>
  <polygon points="55,58 43,62 54,70" fill="#F97316"/>
  <polygon points="56,75 45,82 57,87" fill="#F97316"/>
  <circle cx="80" cy="64" r="7.5" fill="#FFFFFF"/><circle cx="81" cy="64" r="4.5" fill="#0F172A"/><circle cx="83" cy="62" r="1.8" fill="#FFFFFF"/>
  <circle cx="108" cy="64" r="7.5" fill="#FFFFFF"/><circle cx="107" cy="64" r="4.5" fill="#0F172A"/><circle cx="109" cy="62" r="1.8" fill="#FFFFFF"/>
  <ellipse cx="71" cy="76" rx="6" ry="3.5" fill="#FCA5A5" opacity="0.7"/>
  <ellipse cx="115" cy="76" rx="6" ry="3.5" fill="#FCA5A5" opacity="0.7"/>
  <path d="M80 82 Q93 93 107 82" fill="none" stroke="#14532D" stroke-width="3" stroke-linecap="round"/>
  <!-- Blue Graduation Cap -->
  <polygon points="92,18 52,33 92,46 132,33" fill="#2563EB" stroke="#1E3A8A" stroke-width="2.5"/>
  <rect x="74" y="39" width="36" height="12" rx="4" fill="#1D4ED8" stroke="#1E3A8A" stroke-width="2"/>
  <line x1="126" y1="35" x2="128" y2="54" stroke="#FACC15" stroke-width="3"/>
  <circle cx="128" cy="57" r="4" fill="#FACC15"/>
  <!-- Golden Trophy -->
  <path d="M120 112 H152 L146 136 Q136 146 126 136 Z" fill="url(#gold)" stroke="#92400E" stroke-width="2"/>
  <rect x="132" y="142" width="8" height="10" fill="#D97706"/>
  <rect x="122" y="152" width="28" height="7" rx="3" fill="#92400E"/>
  <circle cx="152" cy="95" r="5" fill="#FDE047"/>
</svg>`);
  }

  return svgToDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" width="180" height="185" viewBox="0 0 180 185">
  <defs>
    <linearGradient id="skinS" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#86EFAC"/><stop offset="100%" stop-color="#22C55E"/></linearGradient>
    <linearGradient id="bookS" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#A855F7"/><stop offset="100%" stop-color="#7E22CE"/></linearGradient>
  </defs>
  <ellipse cx="90" cy="172" rx="54" ry="8" fill="#14532D" opacity="0.22"/>
  <!-- Tail + orange spikes -->
  <path d="M52 132 Q22 142 22 114 Q36 122 54 118 Z" fill="#22C55E" stroke="#15803D" stroke-width="2.5"/>
  <polygon points="34,117 40,105 46,115" fill="#F97316"/>
  <!-- Purple Backpack -->
  <rect x="44" y="92" width="22" height="44" rx="10" fill="#8B5CF6" stroke="#5B21B6" stroke-width="2.5"/>
  <!-- Body -->
  <ellipse cx="92" cy="126" rx="37" ry="39" fill="url(#skinS)" stroke="#15803D" stroke-width="2.5"/>
  <ellipse cx="97" cy="129" rx="21" ry="25" fill="#FEF9C3"/>
  <!-- Head -->
  <circle cx="94" cy="72" r="35" fill="url(#skinS)" stroke="#15803D" stroke-width="2.5"/>
  <polygon points="57,60 45,65 56,72" fill="#F97316"/>
  <polygon points="58,76 46,83 59,88" fill="#F97316"/>
  <circle cx="84" cy="66" r="8" fill="#FFFFFF"/><circle cx="85" cy="66" r="4.8" fill="#0F172A"/><circle cx="87" cy="64" r="1.8" fill="#FFFFFF"/>
  <circle cx="112" cy="66" r="8" fill="#FFFFFF"/><circle cx="111" cy="66" r="4.8" fill="#0F172A"/><circle cx="113" cy="64" r="1.8" fill="#FFFFFF"/>
  <ellipse cx="73" cy="78" rx="6" ry="3.5" fill="#FCA5A5" opacity="0.75"/>
  <ellipse cx="118" cy="78" rx="6" ry="3.5" fill="#FCA5A5" opacity="0.75"/>
  <path d="M84 84 Q96 94 110 83" fill="none" stroke="#14532D" stroke-width="3" stroke-linecap="round"/>
  <!-- Blue Graduation Cap -->
  <polygon points="94,18 52,34 94,48 136,34" fill="#3B82F6" stroke="#1E40AF" stroke-width="2.5"/>
  <rect x="75" y="40" width="38" height="12" rx="4" fill="#2563EB" stroke="#1E40AF" stroke-width="2"/>
  <line x1="130" y1="35" x2="132" y2="54" stroke="#FACC15" stroke-width="3"/>
  <circle cx="132" cy="57" r="4" fill="#FDE047"/>
  <!-- Open Purple Textbook -->
  <polygon points="98,118 142,108 148,144 104,154" fill="url(#bookS)" stroke="#4C1D95" stroke-width="2"/>
  <polygon points="102,122 138,113 142,140 107,149" fill="#FFFFFF" opacity="0.92"/>
  <line x1="110" y1="128" x2="133" y2="122" stroke="#9333EA" stroke-width="2.5"/>
  <line x1="112" y1="136" x2="135" y2="130" stroke="#A855F7" stroke-width="2"/>
</svg>`);
}

export function getSubjectThumbnailUri(subject: string, title?: string): string {
  const s = (subject || '').toLowerCase();
  if (s.includes('math')) {
    return svgToDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180" viewBox="0 0 320 180">
  <defs><linearGradient id="bgM" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#1E3A8A"/><stop offset="100%" stop-color="#15803D"/></linearGradient></defs>
  <rect width="320" height="180" rx="16" fill="url(#bgM)"/>
  <circle cx="95" cy="95" r="46" fill="#38BDF8" stroke="#FFFFFF" stroke-width="3"/>
  <path d="M95,95 L95,49 A46,46 0 0,1 141,95 Z" fill="#FACC15"/>
  <path d="M95,95 L141,95 A46,46 0 0,1 95,141 Z" fill="#F97316"/>
  <text x="172" y="74" font-family="Arial,sans-serif" font-size="28" font-weight="bold" fill="#FFFFFF">3 / 4</text>
  <text x="172" y="108" font-family="Arial,sans-serif" font-size="16" font-weight="bold" fill="#FEF08A">Fractions &amp; Shapes</text>
  <rect x="172" y="122" width="110" height="24" rx="12" fill="#22C55E"/><text x="192" y="139" font-family="Arial,sans-serif" font-size="12" font-weight="bold" fill="#FFFFFF">MATHS CLASS</text>
</svg>`);
  }
  if (s.includes('science') && !s.includes('social')) {
    return svgToDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180" viewBox="0 0 320 180">
  <defs><linearGradient id="bgSc" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#0EA5E9"/><stop offset="60%" stop-color="#22C55E"/><stop offset="100%" stop-color="#78350F"/></linearGradient></defs>
  <rect width="320" height="180" rx="16" fill="url(#bgSc)"/>
  <rect x="0" y="132" width="320" height="48" fill="#78350F" opacity="0.85"/>
  <path d="M110 132 Q112 85 110 56" stroke="#15803D" stroke-width="7" fill="none" stroke-linecap="round"/>
  <ellipse cx="86" cy="86" rx="26" ry="13" transform="rotate(-28 86 86)" fill="#4ADE80" stroke="#14532D" stroke-width="2"/>
  <ellipse cx="136" cy="76" rx="26" ry="13" transform="rotate(25 136 76)" fill="#4ADE80" stroke="#14532D" stroke-width="2"/>
  <circle cx="235" cy="48" r="24" fill="#FDE047"/>
  <text x="174" y="106" font-family="Arial,sans-serif" font-size="18" font-weight="bold" fill="#FFFFFF">Science Explorer</text>
  <text x="174" y="126" font-family="Arial,sans-serif" font-size="12" fill="#ECFCCB">Experiments &amp; Nature</text>
</svg>`);
  }
  if (s.includes('social')) {
    return svgToDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180" viewBox="0 0 320 180">
  <defs><linearGradient id="bgSo" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#F59E0B"/><stop offset="100%" stop-color="#B45309"/></linearGradient></defs>
  <rect width="320" height="180" rx="16" fill="url(#bgSo)"/>
  <circle cx="96" cy="90" r="48" fill="#38BDF8" stroke="#FFFFFF" stroke-width="3"/>
  <path d="M74 68 Q94 56 108 76 Q116 92 94 106 Q72 100 74 68 Z" fill="#22C55E"/>
  <path d="M114 98 Q128 100 124 122 Q108 124 104 108 Z" fill="#4ADE80"/>
  <text x="166" y="86" font-family="Arial,sans-serif" font-size="18" font-weight="bold" fill="#FFFFFF">Social Science</text>
  <text x="166" y="108" font-family="Arial,sans-serif" font-size="12" fill="#FEF3C7">History &amp; Our Earth</text>
</svg>`);
  }
  if (s.includes('tamil')) {
    return svgToDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180" viewBox="0 0 320 180">
  <defs><linearGradient id="bgTa" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#EC4899"/><stop offset="100%" stop-color="#9333EA"/></linearGradient></defs>
  <rect width="320" height="180" rx="16" fill="url(#bgTa)"/>
  <circle cx="96" cy="90" r="44" fill="#FFFFFF" opacity="0.22"/>
  <text x="72" y="108" font-family="Arial,sans-serif" font-size="54" font-weight="bold" fill="#FFFFFF">அ</text>
  <text x="165" y="88" font-family="Arial,sans-serif" font-size="20" font-weight="bold" fill="#FFFFFF">தமிழ் வகுப்பு</text>
  <text x="165" y="112" font-family="Arial,sans-serif" font-size="13" fill="#FCE7F3">Tamil Literature</text>
</svg>`);
  }
  if (s.includes('computer')) {
    return svgToDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180" viewBox="0 0 320 180">
  <defs><linearGradient id="bgCo" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#0F172A"/><stop offset="100%" stop-color="#2563EB"/></linearGradient></defs>
  <rect width="320" height="180" rx="16" fill="url(#bgCo)"/>
  <rect x="46" y="42" width="110" height="74" rx="10" fill="#1E293B" stroke="#38BDF8" stroke-width="3"/>
  <rect x="86" y="116" width="30" height="14" fill="#94A3B8"/>
  <rect x="68" y="130" width="66" height="8" rx="4" fill="#CBD5E1"/>
  <text x="64" y="86" font-family="monospace" font-size="22" font-weight="bold" fill="#38BDF8">&lt;/&gt;</text>
  <text x="176" y="88" font-family="Arial,sans-serif" font-size="18" font-weight="bold" fill="#FFFFFF">Computer</text>
  <text x="176" y="110" font-family="Arial,sans-serif" font-size="12" fill="#BAE6FD">Coding &amp; Tech</text>
</svg>`);
  }
  const safeShort = (title || 'English Lesson').replace(/[<>&"']/g, '').slice(0, 22);
  return svgToDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180" viewBox="0 0 320 180">
  <defs><linearGradient id="bgEn" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#2563EB"/><stop offset="100%" stop-color="#7C3AED"/></linearGradient></defs>
  <rect width="320" height="180" rx="16" fill="url(#bgEn)"/>
  <rect x="34" y="32" width="106" height="114" rx="14" fill="#FFFFFF" opacity="0.2"/>
  <text x="52" y="102" font-family="Arial,sans-serif" font-size="40" font-weight="bold" fill="#FDE047">ABC</text>
  <text x="156" y="82" font-family="Arial,sans-serif" font-size="18" font-weight="bold" fill="#FFFFFF">${safeShort}</text>
  <text x="156" y="106" font-family="Arial,sans-serif" font-size="12" fill="#E0E7FF">English Academy</text>
</svg>`);
}
