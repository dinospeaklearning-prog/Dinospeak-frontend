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

/** Full-bleed wooden plank for Dino Academy (graduation cap sits in separate icon above board so title stays centered!) */
export const ACADEMY_WOOD_SIGN_URI = svgToDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" width="600" height="104" viewBox="0 0 600 104">
  <defs>
    <linearGradient id="awWood" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#C87E36"/>
      <stop offset="50%" stop-color="#9A5922"/>
      <stop offset="100%" stop-color="#753E14"/>
    </linearGradient>
    <linearGradient id="awLeaf" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#86EFAC"/>
      <stop offset="100%" stop-color="#16A34A"/>
    </linearGradient>
  </defs>
  <ellipse cx="22" cy="30" rx="18" ry="9" transform="rotate(-24 22 30)" fill="url(#awLeaf)" stroke="#14532D" stroke-width="2"/>
  <ellipse cx="16" cy="58" rx="15" ry="7" transform="rotate(14 16 58)" fill="#22C55E" stroke="#14532D" stroke-width="2"/>
  <ellipse cx="578" cy="30" rx="18" ry="9" transform="rotate(24 578 30)" fill="url(#awLeaf)" stroke="#14532D" stroke-width="2"/>
  <ellipse cx="584" cy="58" rx="15" ry="7" transform="rotate(-14 584 58)" fill="#22C55E" stroke="#14532D" stroke-width="2"/>
  <rect x="14" y="10" width="572" height="88" rx="24" fill="#431E08" opacity="0.32"/>
  <rect x="12" y="5" width="576" height="88" rx="24" fill="url(#awWood)" stroke="#582C0B" stroke-width="4.5"/>
  <rect x="22" y="13" width="556" height="72" rx="18" fill="none" stroke="#DFA160" stroke-width="2" opacity="0.65"/>
  <path d="M46 28 Q220 22 380 29 T552 26" fill="none" stroke="#6E3B13" stroke-width="2" opacity="0.35"/>
  <path d="M50 74 Q260 80 420 72 T548 76" fill="none" stroke="#5E300D" stroke-width="2" opacity="0.35"/>
  <circle cx="32" cy="49" r="4.5" fill="#FDE047" stroke="#854D0E" stroke-width="2"/>
  <circle cx="568" cy="49" r="4.5" fill="#FDE047" stroke="#854D0E" stroke-width="2"/>
</svg>`);

export const ACADEMY_GRAD_CAP_URI = svgToDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" width="92" height="48" viewBox="0 0 92 48">
  <polygon points="46,4 6,18 46,32 86,18" fill="#334155" stroke="#0F172A" stroke-width="2.5" stroke-linejoin="round"/>
  <polygon points="46,7 12,18 46,29 80,18" fill="#475569"/>
  <path d="M24,24 L24,38 Q46,45 68,38 L68,24 Z" fill="#1E293B" stroke="#0F172A" stroke-width="2"/>
  <circle cx="46" cy="17" r="3" fill="#FACC15"/>
  <path d="M46,17 L18,23 L16,38" fill="none" stroke="#FACC15" stroke-width="2.5" stroke-linecap="round"/>
  <path d="M13,38 L19,38 L20,46 L12,46 Z" fill="#F59E0B" stroke="#B45309" stroke-width="1.2"/>
</svg>`);

/** Small stacked textbooks accent on bottom-right of Academy jungle banner */
export const ACADEMY_BOOKS_STACK_URI = svgToDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" width="120" height="76" viewBox="0 0 120 76">
  <ellipse cx="60" cy="68" rx="48" ry="6" fill="#14532D" opacity="0.22"/>
  <!-- Bottom coral/red book -->
  <path d="M16 48 L72 36 L104 48 L48 62 Z" fill="#F97316" stroke="#9A3412" stroke-width="2.5" stroke-linejoin="round"/>
  <path d="M16 48 L48 62 L48 70 L16 56 Z" fill="#EA580C" stroke="#9A3412" stroke-width="2"/>
  <path d="M48 62 L104 48 L104 56 L48 70 Z" fill="#FEF3C7" stroke="#9A3412" stroke-width="2"/>
  <!-- Top royal-blue book -->
  <path d="M18 30 L70 18 L102 30 L50 44 Z" fill="#3B82F6" stroke="#1E40AF" stroke-width="2.5" stroke-linejoin="round"/>
  <path d="M18 30 L50 44 L50 52 L18 38 Z" fill="#2563EB" stroke="#1E40AF" stroke-width="2"/>
  <path d="M50 44 L102 30 L102 38 L50 52 Z" fill="#EFF6FF" stroke="#1E40AF" stroke-width="2"/>
</svg>`);

export const STAT_PROGRESS_ICON_URI = svgToDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">
  <rect x="4" y="17" width="6" height="11" rx="2" fill="#F97316"/>
  <rect x="13" y="11" width="6" height="17" rx="2" fill="#0EA5E9"/>
  <rect x="22" y="5" width="6" height="23" rx="2" fill="#22C55E"/>
</svg>`);

export const STAT_XP_ICON_URI = svgToDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">
  <path d="M10 19 L7 29 L16 25 L25 29 L22 19 Z" fill="#EF4444" stroke="#991B1B" stroke-width="1.5"/>
  <circle cx="16" cy="13" r="10" fill="#FACC15" stroke="#B45309" stroke-width="2"/>
  <polygon points="16,6 18.2,10.6 23.2,11.3 19.6,14.8 20.5,19.8 16,17.4 11.5,19.8 12.4,14.8 8.8,11.3 13.8,10.6" fill="#FEF9C3"/>
</svg>`);

export const STAT_COINS_ICON_URI = svgToDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" width="34" height="32" viewBox="0 0 34 32">
  <ellipse cx="14" cy="23" rx="10" ry="4" fill="#D97706" stroke="#92400E" stroke-width="1.5"/>
  <ellipse cx="14" cy="19" rx="10" ry="4" fill="#F59E0B" stroke="#92400E" stroke-width="1.5"/>
  <ellipse cx="14" cy="15" rx="10" ry="4" fill="#FDE047" stroke="#92400E" stroke-width="1.5"/>
  <ellipse cx="23" cy="25" rx="8.5" ry="3.5" fill="#D97706" stroke="#92400E" stroke-width="1.5"/>
  <ellipse cx="23" cy="21" rx="8.5" ry="3.5" fill="#FDE047" stroke="#92400E" stroke-width="1.5"/>
</svg>`);

export const ICON_LIVE_CLASSES_URI = svgToDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" width="110" height="84" viewBox="0 0 110 84">
  <!-- Sparkles -->
  <line x1="12" y1="22" x2="21" y2="27" stroke="#2563EB" stroke-width="3" stroke-linecap="round"/>
  <line x1="9" y1="34" x2="19" y2="34" stroke="#3B82F6" stroke-width="3" stroke-linecap="round"/>
  <line x1="14" y1="45" x2="22" y2="41" stroke="#60A5FA" stroke-width="3" stroke-linecap="round"/>
  <!-- Laptop Screen -->
  <rect x="26" y="16" width="58" height="40" rx="7" fill="#3B82F6" stroke="#1E40AF" stroke-width="3"/>
  <rect x="31" y="21" width="48" height="30" rx="4" fill="#60A5FA"/>
  <!-- Play Button inside screen -->
  <rect x="44" y="27" width="22" height="18" rx="5" fill="#FFFFFF"/>
  <polygon points="52,31 61,36 52,41" fill="#2563EB"/>
  <!-- Laptop Base -->
  <path d="M18 57 H92 L97 65 Q98 68 93 68 H17 Q12 68 13 65 Z" fill="#93C5FD" stroke="#1E40AF" stroke-width="2.5"/>
  <rect x="46" y="60" width="18" height="3" rx="1.5" fill="#1E40AF"/>
</svg>`);

export const ICON_RECORDED_CLASSES_URI = svgToDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" width="110" height="84" viewBox="0 0 110 84">
  <line x1="14" y1="24" x2="23" y2="29" stroke="#D97706" stroke-width="3" stroke-linecap="round"/>
  <line x1="11" y1="37" x2="20" y2="37" stroke="#F59E0B" stroke-width="3" stroke-linecap="round"/>
  <line x1="90" y1="24" x2="98" y2="19" stroke="#D97706" stroke-width="3" stroke-linecap="round"/>
  <line x1="92" y1="35" x2="101" y2="34" stroke="#F59E0B" stroke-width="3" stroke-linecap="round"/>
  <!-- Open Tilted Clapper Top -->
  <g transform="rotate(-14 32 32)">
    <rect x="28" y="14" width="54" height="12" rx="3" fill="#1E3A8A" stroke="#0F172A" stroke-width="2.5"/>
    <polygon points="36,14 44,14 40,26 32,26" fill="#FFFFFF"/>
    <polygon points="52,14 60,14 56,26 48,26" fill="#FFFFFF"/>
    <polygon points="68,14 76,14 72,26 64,26" fill="#FFFFFF"/>
  </g>
  <!-- Clapper Body -->
  <rect x="30" y="30" width="54" height="40" rx="7" fill="#2563EB" stroke="#1E3A8A" stroke-width="2.5"/>
  <rect x="30" y="28" width="54" height="9" rx="2" fill="#1E40AF"/>
  <!-- White Play Button -->
  <rect x="46" y="42" width="22" height="18" rx="5" fill="#FFFFFF"/>
  <polygon points="54,46 63,51 54,56" fill="#2563EB"/>
</svg>`);

export const ICON_PRACTICE_QUIZZES_URI = svgToDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" width="110" height="84" viewBox="0 0 110 84">
  <line x1="88" y1="22" x2="96" y2="17" stroke="#9333EA" stroke-width="3" stroke-linecap="round"/>
  <line x1="90" y1="33" x2="100" y2="33" stroke="#A855F7" stroke-width="3" stroke-linecap="round"/>
  <line x1="89" y1="44" x2="97" y2="48" stroke="#C084FC" stroke-width="3" stroke-linecap="round"/>
  <!-- Blue Clipboard -->
  <rect x="26" y="16" width="52" height="58" rx="8" fill="#60A5FA" stroke="#1D4ED8" stroke-width="2.5"/>
  <rect x="32" y="22" width="40" height="46" rx="4" fill="#FFFFFF"/>
  <rect x="40" y="10" width="24" height="11" rx="4" fill="#1D4ED8" stroke="#1E3A8A" stroke-width="2"/>
  <circle cx="52" cy="14" r="2.2" fill="#FFFFFF"/>
  <!-- Checkmarks + lines -->
  <path d="M36 33 L39 36 L44 30" fill="none" stroke="#16A34A" stroke-width="2.5" stroke-linecap="round"/>
  <line x1="48" y1="34" x2="66" y2="34" stroke="#94A3B8" stroke-width="3" stroke-linecap="round"/>
  <path d="M36 45 L39 48 L44 42" fill="none" stroke="#16A34A" stroke-width="2.5" stroke-linecap="round"/>
  <line x1="48" y1="46" x2="66" y2="46" stroke="#94A3B8" stroke-width="3" stroke-linecap="round"/>
  <path d="M36 57 L39 60 L44 54" fill="none" stroke="#16A34A" stroke-width="2.5" stroke-linecap="round"/>
  <line x1="48" y1="58" x2="61" y2="58" stroke="#94A3B8" stroke-width="3" stroke-linecap="round"/>
  <!-- Yellow-Orange Pencil -->
  <g transform="rotate(-38 78 52)">
    <rect x="64" y="42" width="32" height="11" rx="3" fill="#FACC15" stroke="#B45309" stroke-width="2"/>
    <polygon points="64,42 54,47.5 64,53" fill="#FDE68A" stroke="#B45309" stroke-width="1.8"/>
    <polygon points="57,46 54,47.5 57,49" fill="#0F172A"/>
    <rect x="92" y="42" width="7" height="11" rx="2" fill="#FB7185" stroke="#B45309" stroke-width="1.8"/>
  </g>
</svg>`);

export const ICON_MY_CLASSES_URI = svgToDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" width="110" height="84" viewBox="0 0 110 84">
  <line x1="14" y1="26" x2="23" y2="30" stroke="#EC4899" stroke-width="3" stroke-linecap="round"/>
  <line x1="12" y1="38" x2="21" y2="38" stroke="#F472B6" stroke-width="3" stroke-linecap="round"/>
  <line x1="16" y1="50" x2="24" y2="46" stroke="#F9A8D4" stroke-width="3" stroke-linecap="round"/>
  <!-- Bottom Yellow-Orange Book -->
  <path d="M24 54 L56 42 L86 52 L54 66 Z" fill="#F59E0B" stroke="#B45309" stroke-width="2"/>
  <path d="M24 54 L54 66 L54 74 L24 62 Z" fill="#D97706" stroke="#B45309" stroke-width="2"/>
  <path d="M54 66 L86 52 L86 60 L54 74 Z" fill="#FEF3C7" stroke="#B45309" stroke-width="2"/>
  <!-- Middle Teal-Blue Book -->
  <path d="M24 41 L56 29 L86 39 L54 53 Z" fill="#0EA5E9" stroke="#0369A1" stroke-width="2"/>
  <path d="M24 41 L54 53 L54 60 L24 48 Z" fill="#0284C7" stroke="#0369A1" stroke-width="2"/>
  <path d="M54 53 L86 39 L86 46 L54 60 Z" fill="#E0F2FE" stroke="#0369A1" stroke-width="2"/>
  <!-- Top Purple Book -->
  <path d="M24 27 L56 15 L86 25 L54 39 Z" fill="#A855F7" stroke="#6B21A8" stroke-width="2.2"/>
  <path d="M24 27 L54 39 L54 46 L24 34 Z" fill="#9333EA" stroke="#6B21A8" stroke-width="2"/>
  <path d="M54 39 L86 25 L86 32 L54 46 Z" fill="#FAF5FF" stroke="#6B21A8" stroke-width="2"/>
</svg>`);

export const ICON_MY_PROGRESS_URI = svgToDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" width="110" height="84" viewBox="0 0 110 84">
  <line x1="15" y1="26" x2="24" y2="30" stroke="#16A34A" stroke-width="3" stroke-linecap="round"/>
  <line x1="12" y1="38" x2="22" y2="38" stroke="#22C55E" stroke-width="3" stroke-linecap="round"/>
  <line x1="16" y1="49" x2="24" y2="45" stroke="#4ADE80" stroke-width="3" stroke-linecap="round"/>
  <!-- Ascending 4 bars -->
  <rect x="28" y="54" width="11" height="17" rx="3" fill="#0284C7" stroke="#075985" stroke-width="1.8"/>
  <rect x="43" y="45" width="11" height="26" rx="3" fill="#0EA5E9" stroke="#0369A1" stroke-width="1.8"/>
  <rect x="58" y="36" width="11" height="35" rx="3" fill="#22C55E" stroke="#15803D" stroke-width="1.8"/>
  <rect x="73" y="26" width="11" height="45" rx="3" fill="#16A34A" stroke="#14532D" stroke-width="1.8"/>
  <!-- Bright Orange Rising Growth Arrow -->
  <polyline points="26,44 46,31 58,36 82,15" fill="none" stroke="#F97316" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/>
  <polygon points="73,11 89,10 86,26" fill="#F97316" stroke="#C2410C" stroke-width="1.5" stroke-linejoin="round"/>
</svg>`);

export const ICON_CLASS_SCHEDULE_URI = svgToDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" width="110" height="84" viewBox="0 0 110 84">
  <!-- Calendar Card -->
  <rect x="24" y="16" width="56" height="54" rx="9" fill="#FFFFFF" stroke="#64748B" stroke-width="2.5"/>
  <path d="M24 25 Q24 16 33 16 H71 Q80 16 80 25 V32 H24 Z" fill="#EF4444" stroke="#B91C1C" stroke-width="2"/>
  <rect x="36" y="10" width="7" height="12" rx="3.5" fill="#94A3B8" stroke="#475569" stroke-width="1.5"/>
  <rect x="61" y="10" width="7" height="12" rx="3.5" fill="#94A3B8" stroke="#475569" stroke-width="1.5"/>
  <!-- Grid Squares -->
  <rect x="33" y="40" width="10" height="8" rx="2" fill="#CBD5E1"/>
  <rect x="47" y="40" width="10" height="8" rx="2" fill="#3B82F6"/>
  <rect x="61" y="40" width="10" height="8" rx="2" fill="#CBD5E1"/>
  <rect x="33" y="53" width="10" height="8" rx="2" fill="#CBD5E1"/>
  <rect x="47" y="53" width="10" height="8" rx="2" fill="#CBD5E1"/>
  <!-- Clock Overlay -->
  <circle cx="76" cy="56" r="17" fill="#3B82F6" stroke="#1E3A8A" stroke-width="2.5"/>
  <circle cx="76" cy="56" r="12.5" fill="#FFFFFF"/>
  <line x1="76" y1="56" x2="76" y2="48" stroke="#1E3A8A" stroke-width="2.5" stroke-linecap="round"/>
  <line x1="76" y1="56" x2="83" y2="59" stroke="#1E3A8A" stroke-width="2.5" stroke-linecap="round"/>
  <circle cx="76" cy="56" r="2" fill="#1E3A8A"/>
</svg>`);

export const ICON_NEXT_LIVE_CAL_URI = svgToDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">
  <rect x="4" y="6" width="24" height="22" rx="5" fill="#FFFFFF"/>
  <path d="M4 11 Q4 6 9 6 H23 Q28 6 28 11 V13 H4 Z" fill="#EF4444"/>
  <text x="16" y="24" text-anchor="middle" font-family="Arial,sans-serif" font-size="11" font-weight="bold" fill="#1E293B">17</text>
</svg>`);

/** Clean wooden board for Live Classes header */
export const LIVE_WOOD_SIGN_URI = svgToDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" width="560" height="110" viewBox="0 0 560 110">
  <defs>
    <linearGradient id="lwWood" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#C87E36"/>
      <stop offset="50%" stop-color="#9A5922"/>
      <stop offset="100%" stop-color="#753E14"/>
    </linearGradient>
    <linearGradient id="lwLeaf" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#86EFAC"/>
      <stop offset="100%" stop-color="#16A34A"/>
    </linearGradient>
  </defs>
  <ellipse cx="40" cy="40" rx="30" ry="13" transform="rotate(-24 40 40)" fill="url(#lwLeaf)" stroke="#14532D" stroke-width="2"/>
  <ellipse cx="30" cy="68" rx="24" ry="10" transform="rotate(14 30 68)" fill="#22C55E" stroke="#14532D" stroke-width="2"/>
  <ellipse cx="520" cy="40" rx="30" ry="13" transform="rotate(24 520 40)" fill="url(#lwLeaf)" stroke="#14532D" stroke-width="2"/>
  <ellipse cx="530" cy="68" rx="24" ry="10" transform="rotate(-14 530 68)" fill="#22C55E" stroke="#14532D" stroke-width="2"/>
  <rect x="28" y="18" width="504" height="78" rx="22" fill="#431E08" opacity="0.32"/>
  <rect x="26" y="14" width="508" height="76" rx="22" fill="url(#lwWood)" stroke="#582C0B" stroke-width="4"/>
  <rect x="36" y="21" width="488" height="62" rx="16" fill="none" stroke="#DFA160" stroke-width="1.8" opacity="0.65"/>
  <circle cx="46" cy="52" r="4.5" fill="#FDE047" stroke="#854D0E" stroke-width="1.8"/>
  <circle cx="514" cy="52" r="4.5" fill="#FDE047" stroke="#854D0E" stroke-width="1.8"/>
</svg>`);

/** Quick Access 4 icons matching Live Classes reference image */
export const QA_MATERIALS_URI = svgToDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 48 48">
  <rect x="6" y="11" width="36" height="27" rx="5" fill="#EC4899" stroke="#9D174D" stroke-width="2"/>
  <path d="M9 13 Q24 17 24 17 L24 35 Q16 33 9 34 Z" fill="#FDF2F8"/>
  <path d="M39 13 Q24 17 24 17 L24 35 Q32 33 39 34 Z" fill="#FCE7F3"/>
  <line x1="24" y1="16" x2="24" y2="36" stroke="#BE185D" stroke-width="2"/>
  <line x1="12" y1="20" x2="20" y2="21" stroke="#F472B6" stroke-width="2" stroke-linecap="round"/>
  <line x1="12" y1="25" x2="20" y2="26" stroke="#F472B6" stroke-width="2" stroke-linecap="round"/>
  <line x1="28" y1="21" x2="36" y2="20" stroke="#F472B6" stroke-width="2" stroke-linecap="round"/>
  <line x1="28" y1="26" x2="36" y2="25" stroke="#F472B6" stroke-width="2" stroke-linecap="round"/>
</svg>`);

export const QA_NOTES_URI = svgToDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 48 48">
  <path d="M12 7 H30 L38 15 V40 Q38 42 35 42 H12 Q10 42 10 39 V10 Q10 7 12 7 Z" fill="#38BDF8" stroke="#0369A1" stroke-width="2"/>
  <polygon points="30,7 30,15 38,15" fill="#BAE6FD" stroke="#0369A1" stroke-width="1.5"/>
  <line x1="15" y1="20" x2="33" y2="20" stroke="#FFFFFF" stroke-width="2.6" stroke-linecap="round"/>
  <line x1="15" y1="26" x2="33" y2="26" stroke="#FFFFFF" stroke-width="2.6" stroke-linecap="round"/>
  <line x1="15" y1="32" x2="27" y2="32" stroke="#FFFFFF" stroke-width="2.6" stroke-linecap="round"/>
</svg>`);

export const QA_HOMEWORK_URI = svgToDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 48 48">
  <rect x="8" y="9" width="26" height="31" rx="5" fill="#8B5CF6" stroke="#5B21B6" stroke-width="2"/>
  <line x1="13" y1="18" x2="27" y2="18" stroke="#EDE9FE" stroke-width="2.4" stroke-linecap="round"/>
  <line x1="13" y1="24" x2="27" y2="24" stroke="#EDE9FE" stroke-width="2.4" stroke-linecap="round"/>
  <line x1="13" y1="30" x2="22" y2="30" stroke="#EDE9FE" stroke-width="2.4" stroke-linecap="round"/>
  <g transform="rotate(-38 33 27)">
    <rect x="24" y="22" width="18" height="7" rx="2" fill="#FACC15" stroke="#92400E" stroke-width="1.8"/>
    <polygon points="24,22 18,25.5 24,29" fill="#FEF3C7" stroke="#92400E" stroke-width="1.4"/>
    <rect x="39" y="22" width="4" height="7" rx="1" fill="#FB7185"/>
  </g>
</svg>`);

export const QA_QUIZ_URI = svgToDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 48 48">
  <path d="M12 12 H7 Q5 20 13 22" fill="none" stroke="#D97706" stroke-width="2.5"/>
  <path d="M36 12 H41 Q43 20 35 22" fill="none" stroke="#D97706" stroke-width="2.5"/>
  <path d="M14 9 H34 L31 24 Q24 31 17 24 Z" fill="#FACC15" stroke="#B45309" stroke-width="2"/>
  <rect x="21" y="26" width="6" height="8" fill="#F59E0B"/>
  <rect x="15" y="34" width="18" height="6" rx="2.5" fill="#B45309"/>
  <polygon points="24,13 25.5,16.5 29,17 26.5,19.4 27,23 24,21.2 21,23 21.5,19.4 19,17 22.5,16.5" fill="#FEF9C3"/>
</svg>`);

/** Crisp square card thumbnail for Live Classes list cards matching reference look */
export function getLiveClassThumbUri(subject: string, title: string, topic?: string): string {
  const txt = `${subject} ${title} ${topic || ''}`.toLowerCase();
  const caption = (topic || subject || title || 'Live Class').replace(/[<>&"']/g, '').slice(0, 18);

  if (txt.includes('fraction') || txt.includes('shape')) {
    return svgToDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" width="140" height="128" viewBox="0 0 140 128">
  <defs><linearGradient id="lBg1" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#0E7490"/><stop offset="100%" stop-color="#064E3B"/></linearGradient></defs>
  <rect width="140" height="128" rx="16" fill="url(#lBg1)"/>
  <circle cx="70" cy="48" r="30" fill="#38BDF8" stroke="#FFFFFF" stroke-width="2.5"/>
  <path d="M70,48 L70,18 A30,30 0 0,1 100,48 Z" fill="#FACC15"/>
  <path d="M70,48 L100,48 A30,30 0 0,1 70,78 Z" fill="#F97316"/>
  <text x="70" y="99" text-anchor="middle" font-family="Arial,sans-serif" font-size="13.5" font-weight="bold" fill="#FFFFFF">${caption}</text>
  <text x="70" y="115" text-anchor="middle" font-family="Arial,sans-serif" font-size="10.5" font-weight="bold" fill="#BAE6FD">Live Lesson</text>
</svg>`);
  }

  if (txt.includes('math') || txt.includes('abacus') || txt.includes('vedic')) {
    return svgToDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" width="140" height="128" viewBox="0 0 140 128">
  <defs><linearGradient id="lBg2" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#0F766E"/><stop offset="100%" stop-color="#134E4A"/></linearGradient></defs>
  <rect width="140" height="128" rx="16" fill="url(#lBg2)"/>
  <rect x="33" y="16" width="32" height="30" rx="7" fill="#F43F5E"/><text x="49" y="39" text-anchor="middle" font-family="Arial,sans-serif" font-size="24" font-weight="bold" fill="#FFFFFF">+</text>
  <rect x="75" y="16" width="32" height="30" rx="7" fill="#84CC16"/><text x="91" y="39" text-anchor="middle" font-family="Arial,sans-serif" font-size="24" font-weight="bold" fill="#FFFFFF">-</text>
  <rect x="33" y="52" width="32" height="30" rx="7" fill="#F59E0B"/><text x="49" y="75" text-anchor="middle" font-family="Arial,sans-serif" font-size="22" font-weight="bold" fill="#FFFFFF">×</text>
  <rect x="75" y="52" width="32" height="30" rx="7" fill="#0EA5E9"/><text x="91" y="75" text-anchor="middle" font-family="Arial,sans-serif" font-size="22" font-weight="bold" fill="#FFFFFF">=</text>
  <text x="70" y="108" text-anchor="middle" font-family="Arial,sans-serif" font-size="13.5" font-weight="bold" fill="#FFFFFF">${caption}</text>
</svg>`);
  }

  if (txt.includes('chess')) {
    return svgToDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" width="140" height="128" viewBox="0 0 140 128">
  <defs><linearGradient id="lBgCh" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#312E81"/><stop offset="100%" stop-color="#1E1B4B"/></linearGradient></defs>
  <rect width="140" height="128" rx="16" fill="url(#lBgCh)"/>
  <circle cx="70" cy="48" r="28" fill="#4F46E5" stroke="#C7D2FE" stroke-width="2.5"/>
  <text x="70" y="60" text-anchor="middle" font-family="Arial,sans-serif" font-size="36" fill="#FDE047">♞</text>
  <text x="70" y="104" text-anchor="middle" font-family="Arial,sans-serif" font-size="13.5" font-weight="bold" fill="#FFFFFF">${caption}</text>
</svg>`);
  }

  if (txt.includes('phonic') || txt.includes('english')) {
    return svgToDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" width="140" height="128" viewBox="0 0 140 128">
  <defs><linearGradient id="lBgPh" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#2563EB"/><stop offset="100%" stop-color="#6D28D9"/></linearGradient></defs>
  <rect width="140" height="128" rx="16" fill="url(#lBgPh)"/>
  <rect x="30" y="18" width="80" height="58" rx="14" fill="#FFFFFF" opacity="0.22"/>
  <text x="70" y="59" text-anchor="middle" font-family="Arial,sans-serif" font-size="30" font-weight="bold" fill="#FDE047">ABC</text>
  <text x="70" y="104" text-anchor="middle" font-family="Arial,sans-serif" font-size="13.5" font-weight="bold" fill="#FFFFFF">${caption}</text>
</svg>`);
  }

  return svgToDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" width="140" height="128" viewBox="0 0 140 128">
  <defs><linearGradient id="lBgDf" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#0EA5E9"/><stop offset="100%" stop-color="#15803D"/></linearGradient></defs>
  <rect width="140" height="128" rx="16" fill="url(#lBgDf)"/>
  <circle cx="70" cy="48" r="28" fill="#FFFFFF" opacity="0.24"/>
  <text x="70" y="58" text-anchor="middle" font-family="Arial,sans-serif" font-size="30" fill="#FFFFFF">📡</text>
  <text x="70" y="104" text-anchor="middle" font-family="Arial,sans-serif" font-size="13.5" font-weight="bold" fill="#FFFFFF">${caption}</text>
</svg>`);
}

export const HW_BOOK_ICON_URI = svgToDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">
  <rect x="8" y="14" width="48" height="36" rx="7" fill="#38BDF8" stroke="#0284C7" stroke-width="2.5"/>
  <path d="M12 17 Q32 22 32 22 L32 45 Q22 43 12 45 Z" fill="#FFFFFF"/>
  <path d="M52 17 Q32 22 32 22 L32 45 Q42 43 52 45 Z" fill="#F0F9FF"/>
  <line x1="32" y1="21" x2="32" y2="46" stroke="#0369A1" stroke-width="2"/>
  <g transform="rotate(-38 42 28)">
    <rect x="33" y="21" width="22" height="8" rx="2.5" fill="#FACC15" stroke="#B45309" stroke-width="1.8"/>
    <polygon points="33,21 26,25 33,29" fill="#FEF3C7" stroke="#B45309" stroke-width="1.5"/>
  </g>
</svg>`);

export const HW_QUIZ_PENDING_ICON_URI = svgToDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">
  <rect x="13" y="11" width="34" height="44" rx="7" fill="#93C5FD" stroke="#1D4ED8" stroke-width="2.5"/>
  <rect x="18" y="16" width="24" height="34" rx="4" fill="#FFFFFF"/>
  <rect x="23" y="7" width="14" height="7" rx="3" fill="#1D4ED8"/>
  <path d="M21 25 L23 27 L27 23" fill="none" stroke="#16A34A" stroke-width="2.2" stroke-linecap="round"/>
  <line x1="30" y1="25" x2="39" y2="25" stroke="#94A3B8" stroke-width="2.5" stroke-linecap="round"/>
  <path d="M21 34 L23 36 L27 32" fill="none" stroke="#16A34A" stroke-width="2.2" stroke-linecap="round"/>
  <line x1="30" y1="34" x2="39" y2="34" stroke="#94A3B8" stroke-width="2.5" stroke-linecap="round"/>
  <circle cx="46" cy="46" r="12" fill="#7C3AED" stroke="#FFFFFF" stroke-width="2.5"/>
  <text x="46" y="51" text-anchor="middle" font-family="Arial,sans-serif" font-size="16" font-weight="bold" fill="#FFFFFF">?</text>
</svg>`);

export const HW_COMPLETED_ICON_URI = svgToDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">
  <rect x="13" y="11" width="34" height="44" rx="7" fill="#86EFAC" stroke="#15803D" stroke-width="2.5"/>
  <rect x="18" y="16" width="24" height="34" rx="4" fill="#FFFFFF"/>
  <rect x="23" y="7" width="14" height="7" rx="3" fill="#15803D"/>
  <path d="M21 25 L23 27 L27 23" fill="none" stroke="#16A34A" stroke-width="2.2" stroke-linecap="round"/>
  <line x1="30" y1="25" x2="39" y2="25" stroke="#94A3B8" stroke-width="2.5" stroke-linecap="round"/>
  <path d="M21 34 L23 36 L27 32" fill="none" stroke="#16A34A" stroke-width="2.2" stroke-linecap="round"/>
  <line x1="30" y1="34" x2="39" y2="34" stroke="#94A3B8" stroke-width="2.5" stroke-linecap="round"/>
  <circle cx="46" cy="46" r="12" fill="#16A34A" stroke="#FFFFFF" stroke-width="2.5"/>
  <path d="M40 46 L44 50 L52 41" fill="none" stroke="#FFFFFF" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`);

export const TARGET_BULLSEYE_URI = svgToDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" width="52" height="52" viewBox="0 0 52 52">
  <circle cx="26" cy="27" r="20" fill="#EF4444" stroke="#B91C1C" stroke-width="2"/>
  <circle cx="26" cy="27" r="14" fill="#FFFFFF"/>
  <circle cx="26" cy="27" r="8.5" fill="#EF4444"/>
  <circle cx="26" cy="27" r="3.5" fill="#FDE047"/>
  <line x1="27" y1="26" x2="43" y2="10" stroke="#451A03" stroke-width="3" stroke-linecap="round"/>
  <polygon points="39,9 46,7 44,14" fill="#3B82F6"/>
</svg>`);
