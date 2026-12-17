export interface AccessoryFitConfig {
  slot?: string;
  offsetX?: number;
  offsetY?: number;
  scale?: number;
  rotateDeg?: number;
}

export interface AccessoryGraphicSpec {
  code?: string;
  category: string;
  visual_key?: string;
  color_hex?: string;
  image_url?: string | null;
  fit_config?: AccessoryFitConfig | Record<string, unknown> | null;
}

const SLOT_BY_CATEGORY: Record<string, string> = {
  hat: 'head_top',
  crown: 'head_top',
  glasses: 'eyes',
  headphones: 'ears',
  scarf: 'neck',
  bowtie: 'neck',
  tshirt: 'torso',
  shirt: 'torso',
  jacket: 'torso',
  hoodie: 'torso',
  costume: 'torso',
  backpack: 'back',
  shoes: 'feet',
  accessory: 'hand',
  extra: 'hand',
};

export function getAccessorySlot(category: string): string {
  return SLOT_BY_CATEGORY[category.toLowerCase()] || category.toLowerCase();
}

export function resolveAccessoryImageUrl(apiUrl: string, imageUrl?: string | null): string | null {
  if (!imageUrl || !imageUrl.trim()) return null;
  const clean = imageUrl.trim();
  if (/^(https?:|data:|blob:)/i.test(clean)) return clean;
  const base = apiUrl.replace(/\/+$/, '');
  if (clean.startsWith('/api/v1/')) {
    return `${base.replace(/\/api\/v1$/, '')}${clean}`;
  }
  return `${base}${clean.startsWith('/') ? '' : '/'}${clean}`;
}

function utf8ToBase64(str: string): string {
  if (typeof TextEncoder !== 'undefined' && typeof btoa === 'function') {
    const bytes = new TextEncoder().encode(str);
    let bin = '';
    for (let i = 0; i < bytes.length; i += 1) {
      bin += String.fromCharCode(bytes[i]);
    }
    return btoa(bin);
  }
  const g = globalThis as { Buffer?: { from: (s: string, enc: string) => { toString: (enc: string) => string } } };
  if (g.Buffer) {
    return g.Buffer.from(str, 'utf8').toString('base64');
  }
  return '';
}

function toSvgUri(inner: string, viewBox: string): string {
  const parts = viewBox.trim().split(/\s+/);
  const vbW = parts[2] || '800';
  const vbH = parts[3] || '920';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" width="${vbW}" height="${vbH}">${inner}</svg>`;
  const b64 = utf8ToBase64(svg);
  return b64 ? `data:image/svg+xml;base64,${b64}` : `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

function adjustHex(hex: string | undefined, fallback: string): string {
  if (!hex || !/^#[0-9a-fA-F]{6}$/.test(hex.trim())) return fallback;
  return hex.trim();
}

/**
 * Pixel-calibrated to dino_grid_ref.png (800x920):
 * Skull crown: x=196..498, y=148..252; Eyebrows: y=240..255
 * Eyes: L=(224,318), R=(388,324), Temple R=(496,318)
 * Neck collar: L=(235,492) .. center(312,516) .. R=(442,496)
 * Torso & rounded belly: x=196..445 down to hem y=754
 * Left sleeve arm: (238,505) -> elbow (162,624); Right sleeve arm: (436,502) -> wrist (488,638)
 * Left foot: x=182..314, y=820..872; Right foot: x=380..504, y=826..898
 */

function buildHatExplorerLayer(color: string): string {
  const baseC = adjustHex(color, '#1D4ED8');
  return toSvgUri(
    `<defs>
      <radialGradient id="capDome3d" cx="38%" cy="32%" r="65%">
        <stop offset="0%" stop-color="#60A5FA" />
        <stop offset="48%" stop-color="${baseC}" />
        <stop offset="100%" stop-color="#1E3A8A" />
      </radialGradient>
      <linearGradient id="capBrim3d" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#3B82F6" />
        <stop offset="55%" stop-color="#1D4ED8" />
        <stop offset="100%" stop-color="#172554" />
      </linearGradient>
      <linearGradient id="foreheadCast" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="rgba(10,35,8,0.34)" />
        <stop offset="100%" stop-color="rgba(10,35,8,0)" />
      </linearGradient>
    </defs>
    <g>
      <!-- Soft cast shadow onto Leo's curved green forehead -->
      <path d="M180 236 Q285 218 408 242 Q322 270 180 248 Z" fill="url(#foreheadCast)" />
      <!-- 3D Rounded Cap Dome gripping head silhouette -->
      <path d="M204 228 C206 146, 272 114, 356 118 C438 122, 488 172, 496 244 C444 232, 306 218, 204 228 Z" fill="url(#capDome3d)" />
      <!-- Subtle cloth panel seams -->
      <path d="M294 126 Q286 178 282 222" fill="none" stroke="rgba(255,255,255,0.22)" stroke-width="2.5" />
      <path d="M398 130 Q416 180 416 232" fill="none" stroke="rgba(15,23,42,0.24)" stroke-width="2.5" />
      <!-- Curved bottom sweatband rim wrapping skull -->
      <path d="M204 224 C304 214, 434 226, 496 242 L494 252 C432 238, 302 226, 204 235 Z" fill="#172554" opacity="0.88" />
      <!-- 3D Sculpted curved visor jutting cleanly over left brow (3/4 perspective) -->
      <path d="M150 232 C194 198, 314 196, 398 232 C340 250, 206 254, 150 232 Z" fill="url(#capBrim3d)" />
      <path d="M158 231 C208 206, 308 206, 386 232" fill="none" stroke="rgba(255,255,255,0.34)" stroke-width="3" stroke-linecap="round" />
      <!-- Top cap button & glossy white front star emblem -->
      <ellipse cx="350" cy="118" rx="13" ry="6" fill="#1E3A8A" />
      <polygon points="302,150 310,167 329,169 314,181 319,199 302,189 285,199 290,181 275,169 294,167" fill="#FFFFFF" opacity="0.96" />
    </g>`,
    '0 0 800 920'
  );
}

function buildWizardHatLayer(color: string): string {
  const c = adjustHex(color, '#7C3AED');
  return toSvgUri(
    `<defs>
      <radialGradient id="wiz3d" cx="35%" cy="35%" r="65%">
        <stop offset="0%" stop-color="#C084FC" />
        <stop offset="52%" stop-color="${c}" />
        <stop offset="100%" stop-color="#3B0764" />
      </radialGradient>
      <linearGradient id="goldBand3d" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stop-color="#B45309" />
        <stop offset="50%" stop-color="#FDE047" />
        <stop offset="100%" stop-color="#92400E" />
      </linearGradient>
    </defs>
    <g>
      <ellipse cx="348" cy="238" rx="166" ry="26" fill="rgba(10,35,8,0.28)" />
      <ellipse cx="348" cy="224" rx="168" ry="30" fill="#4C1D95" />
      <ellipse cx="348" cy="218" rx="162" ry="24" fill="#6D28D9" />
      <path d="M234 214 C252 146, 306 78, 356 36 C388 84, 434 148, 456 218 C396 232, 294 230, 234 214 Z" fill="url(#wiz3d)" />
      <path d="M242 194 Q346 214 446 198 L452 216 Q346 232 238 214 Z" fill="url(#goldBand3d)" />
      <rect x="318" y="200" width="30" height="22" rx="5" fill="#FEF08A" stroke="#92400E" stroke-width="2" />
      <polygon points="342,98 348,112 363,114 352,123 355,137 342,129 329,137 332,123 321,114 336,112" fill="#FEF08A" />
      <circle cx="294" cy="166" r="5" fill="#FEF08A" opacity="0.9" />
      <circle cx="394" cy="154" r="5" fill="#FEF08A" opacity="0.9" />
    </g>`,
    '0 0 800 920'
  );
}

function buildCrownLayer(): string {
  return toSvgUri(
    `<defs>
      <linearGradient id="crownGold3d" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#FEF08A" />
        <stop offset="45%" stop-color="#FACC15" />
        <stop offset="100%" stop-color="#B45309" />
      </linearGradient>
    </defs>
    <g transform="rotate(-3 345 190)">
      <!-- Soft shadow on Leo's scalp -->
      <ellipse cx="346" cy="216" rx="100" ry="16" fill="rgba(10,35,8,0.32)" />
      <!-- Plush crimson inner velvet cushion behind spikes -->
      <path d="M266 198 Q346 154 426 202 Z" fill="#991B1B" />
      <!-- Curved sculpted gold crown wrapping tilted skull -->
      <path d="M254 206 L242 118 L300 162 L344 96 L390 162 L448 118 L434 208 C376 222, 312 222, 254 206 Z" fill="url(#crownGold3d)" />
      <path d="M252 194 C312 208, 378 208, 436 196 L434 212 C376 224, 312 224, 254 210 Z" fill="#B45309" />
      <path d="M258 196 C314 209, 374 209, 430 198" fill="none" stroke="#FEF9C3" stroke-width="2.5" opacity="0.7" />
      <circle cx="242" cy="116" r="8" fill="#FEF08A" />
      <circle cx="344" cy="94" r="10" fill="#FEF08A" />
      <circle cx="448" cy="116" r="8" fill="#FEF08A" />
      <ellipse cx="344" cy="182" rx="11" ry="13" fill="#EF4444" />
      <circle cx="340" cy="177" r="3.5" fill="#FCA5A5" />
      <circle cx="290" cy="188" r="8" fill="#3B82F6" />
      <circle cx="398" cy="188" r="8" fill="#10B981" />
    </g>`,
    '0 0 800 920'
  );
}

function buildGlassesLayer(variant: string, color: string): string {
  // Eyebrows at y~246, Eyes: Left center ~(224,318), Right center ~(388,324), Temple arm to (494,312)
  const isCool = variant.includes('cool');
  const isSun = variant.includes('sun');
  const frameColor = isCool ? '#1E293B' : isSun ? '#9A3412' : adjustHex(color, '#1D4ED8');
  const frameHighlight = isCool ? '#475569' : isSun ? '#F97316' : '#60A5FA';
  const lensFill = isCool
    ? 'rgba(15, 23, 42, 0.84)'
    : isSun
      ? 'rgba(234, 88, 12, 0.68)'
      : 'rgba(191, 219, 254, 0.34)';

  return toSvgUri(
    `<defs>
      <linearGradient id="lensSheen" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="rgba(255,255,255,0.45)" />
        <stop offset="45%" stop-color="${lensFill}" />
        <stop offset="100%" stop-color="${lensFill}" />
      </linearGradient>
    </defs>
    <g>
      <!-- Subtle drop shadow on cheeks -->
      <rect x="176" y="286" width="102" height="72" rx="28" fill="rgba(10,30,10,0.20)" />
      <rect x="330" y="290" width="110" height="74" rx="28" fill="rgba(10,30,10,0.20)" />
      <!-- Side temple bar going naturally back above right cheek toward ear -->
      <path d="M434 316 L498 304" stroke="${frameColor}" stroke-width="9" stroke-linecap="round" />
      <!-- Left lens slightly narrower in 3/4 head perspective -->
      <rect x="174" y="280" width="100" height="70" rx="26" fill="url(#lensSheen)" stroke="${frameColor}" stroke-width="8" />
      <!-- Right lens facing slightly closer -->
      <rect x="328" y="284" width="110" height="72" rx="28" fill="url(#lensSheen)" stroke="${frameColor}" stroke-width="8" />
      <!-- Curved nose bridge over snout -->
      <path d="M274 308 Q302 294 330 310" fill="none" stroke="${frameColor}" stroke-width="9" stroke-linecap="round" />
      <!-- Specular frame highlight + lens gleam -->
      <path d="M188 282 L254 282" stroke="${frameHighlight}" stroke-width="2.5" stroke-linecap="round" />
      <path d="M342 286 L418 286" stroke="${frameHighlight}" stroke-width="2.5" stroke-linecap="round" />
      <line x1="194" y1="296" x2="218" y2="322" stroke="rgba(255,255,255,0.65)" stroke-width="5" stroke-linecap="round" />
      <line x1="348" y1="300" x2="374" y2="326" stroke="rgba(255,255,255,0.65)" stroke-width="5" stroke-linecap="round" />
    </g>`,
    '0 0 800 920'
  );
}

function buildHeadphonesLayer(color: string): string {
  const c = adjustHex(color, '#1D4ED8');
  return toSvgUri(
    `<defs>
      <linearGradient id="hpBand" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#60A5FA" />
        <stop offset="50%" stop-color="${c}" />
        <stop offset="100%" stop-color="#1E3A8A" />
      </linearGradient>
    </defs>
    <g>
      <!-- Padded headband arching cleanly over skull dome avoiding snout overlap -->
      <path d="M174 318 C166 206, 236 146, 340 146 C442 146, 502 212, 496 322" fill="none" stroke="#1E3A8A" stroke-width="22" stroke-linecap="round" />
      <path d="M174 318 C166 206, 236 146, 340 146 C442 146, 502 212, 496 322" fill="none" stroke="url(#hpBand)" stroke-width="14" stroke-linecap="round" />
      <!-- Left earcup tucked on far temple edge -->
      <ellipse cx="182" cy="332" rx="14" ry="44" fill="#0F172A" opacity="0.65" />
      <ellipse cx="170" cy="332" rx="18" ry="46" fill="url(#hpBand)" />
      <!-- Right cushioned earcup angled onto cheek/temple -->
      <ellipse cx="484" cy="336" rx="18" ry="50" fill="#1E293B" />
      <ellipse cx="496" cy="336" rx="24" ry="52" fill="url(#hpBand)" />
      <circle cx="502" cy="336" r="14" fill="#93C5FD" opacity="0.7" />
    </g>`,
    '0 0 800 920'
  );
}

function buildTshirtLayer(variant: string, color: string): string {
  // Anatomically tailored to dino_grid_ref.png:
  // Neck curve: (234,492) -> (312,516) -> (442,496)
  // Left shoulder->arm sleeve: (234,494) -> (178,568) -> cuff opening -> (226,588)
  // Right shoulder->arm sleeve: (440,496) -> (490,564) -> cuff opening -> (426,592)
  // Bulging torso belly: (224,580) -> out to (198,668) -> curved belly hem (224,742) .. (322,764) .. (422,742)
  const isStar = variant.includes('star');
  const lightC = isStar ? '#A855F7' : '#34D399';
  const mainC = isStar ? '#7C3AED' : adjustHex(color, '#10B981');
  const darkC = isStar ? '#4C1D95' : '#065F46';

  const chestCrest = isStar
    ? `<polygon points="318,576 329,601 356,603 335,620 341,646 318,632 295,646 301,620 280,603 307,601" fill="#FDE047" />
       <polygon points="318,582 326,601 347,603 331,616 335,637 318,626 301,637 305,616 289,603 310,601" fill="#FACC15" opacity="0.9" />`
    : `<circle cx="318" cy="610" r="28" fill="#FDE047" />
       <circle cx="318" cy="610" r="22" fill="#F59E0B" />
       <text x="318" y="620" text-anchor="middle" font-size="28" font-weight="900" fill="#FFFFFF" font-family="sans-serif">D</text>`;

  return toSvgUri(
    `<defs>
      <radialGradient id="tee3d" cx="38%" cy="42%" r="68%">
        <stop offset="0%" stop-color="${lightC}" />
        <stop offset="56%" stop-color="${mainC}" />
        <stop offset="100%" stop-color="${darkC}" />
      </radialGradient>
      <linearGradient id="teeArmL" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${lightC}" />
        <stop offset="100%" stop-color="${darkC}" />
      </linearGradient>
      <linearGradient id="teeFoldShadow" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="rgba(0,0,0,0.22)" />
        <stop offset="100%" stop-color="rgba(0,0,0,0)" />
      </linearGradient>
    </defs>
    <g>
      <!-- Drop shadow cast on lower green legs/hips & upper arms -->
      <path d="M220 738 Q322 772 426 740 L422 752 Q322 782 224 748 Z" fill="rgba(10,35,8,0.28)" />
      <!-- Dark inner sleeve cuff openings so green arms look like they genuinely pass through! -->
      <ellipse cx="198" cy="596" rx="28" ry="12" transform="rotate(24 198 596)" fill="#0F172A" opacity="0.55" />
      <ellipse cx="456" cy="598" rx="30" ry="12" transform="rotate(-18 456 598)" fill="#0F172A" opacity="0.55" />
      <!-- Left short sleeve contoured over chubby upper arm -->
      <path d="M240 492 C210 510, 182 544, 170 584 Q198 608 228 598 L244 548 Z" fill="url(#teeArmL)" />
      <!-- Right short sleeve wrapped naturally over front shoulder & upper bicep -->
      <path d="M432 496 C462 518, 486 552, 488 592 Q458 612 426 594 L424 546 Z" fill="url(#tee3d)" />
      <!-- 3D Contoured Torso & Belly Wrap (x=196..440 hugging curves) -->
      <path d="M236 492 Q322 536 438 496 L436 590 C442 650, 438 708, 424 744 Q322 770 222 738 C196 688, 198 622, 226 576 Z" fill="url(#tee3d)" />
      <!-- Armpit crease shadows separating sleeves & torso -->
      <path d="M226 558 Q232 586 226 604" fill="none" stroke="rgba(0,0,0,0.32)" stroke-width="5" stroke-linecap="round" />
      <path d="M426 556 Q418 588 424 612" fill="none" stroke="rgba(0,0,0,0.32)" stroke-width="5" stroke-linecap="round" />
      <!-- Chin shadow cast under crew neck -->
      <path d="M244 494 Q322 538 430 498 Q364 552 244 510 Z" fill="url(#teeFoldShadow)" />
      <!-- Soft belly highlight + natural lower torso cloth fold -->
      <ellipse cx="304" cy="648" rx="68" ry="62" fill="rgba(255,255,255,0.12)" />
      <path d="M234 696 Q320 716 410 698" fill="none" stroke="rgba(0,0,0,0.16)" stroke-width="4" stroke-linecap="round" />
      <path d="M228 728 Q322 754 418 732" fill="none" stroke="rgba(255,255,255,0.22)" stroke-width="2.5" stroke-dasharray="10 7" />
      <!-- Plush Ribbed Collar -->
      <path d="M234 492 Q322 540 440 496" fill="none" stroke="${darkC}" stroke-width="14" stroke-linecap="round" />
      <path d="M238 492 Q322 538 436 496" fill="none" stroke="#FEF08A" stroke-width="6" stroke-linecap="round" />
      ${chestCrest}
    </g>`,
    '0 0 800 920'
  );
}

function buildCampusJacketLayer(): string {
  return toSvgUri(
    `<defs>
      <radialGradient id="jacBlue3d" cx="38%" cy="40%" r="68%">
        <stop offset="0%" stop-color="#3B82F6" />
        <stop offset="56%" stop-color="#1D4ED8" />
        <stop offset="100%" stop-color="#1E3A8A" />
      </radialGradient>
      <linearGradient id="jacWhiteSleeveL" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#FFFFFF" />
        <stop offset="65%" stop-color="#E2E8F0" />
        <stop offset="100%" stop-color="#94A3B8" />
      </linearGradient>
      <linearGradient id="jacWhiteSleeveR" x1="1" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#FFFFFF" />
        <stop offset="65%" stop-color="#E2E8F0" />
        <stop offset="100%" stop-color="#94A3B8" />
      </linearGradient>
    </defs>
    <g>
      <!-- Hem shadow over legs -->
      <path d="M218 742 Q324 776 430 746 L426 758 Q324 786 220 752 Z" fill="rgba(10,35,8,0.30)" />
      <!-- Dark inner sleeve wrists so Dino hands emerge out of cuffs cleanly -->
      <ellipse cx="182" cy="638" rx="24" ry="10" transform="rotate(16 182 638)" fill="#0F172A" opacity="0.65" />
      <ellipse cx="458" cy="648" rx="28" ry="11" transform="rotate(-14 458 648)" fill="#0F172A" opacity="0.65" />
      <!-- Left varsity sleeve contoured smoothly down arm to wrist -->
      <path d="M240 492 C202 518, 174 568, 158 632 Q184 648 210 638 C222 606, 232 574, 244 548 Z" fill="url(#jacWhiteSleeveL)" />
      <!-- Right varsity sleeve sculpted over forward chubby right arm -->
      <path d="M432 496 C468 522, 492 576, 488 642 Q460 660 426 644 C428 608, 424 576, 420 546 Z" fill="url(#jacWhiteSleeveR)" />
      <!-- Ribbed knit cuffs with varsity stripe -->
      <path d="M158 626 Q184 642 210 632 L207 646 Q182 656 156 640 Z" fill="#1E3A8A" />
      <path d="M428 636 Q458 652 488 636 L488 650 Q458 666 428 650 Z" fill="#1E3A8A" />
      <!-- 3D Rounded Varsity Torso -->
      <path d="M234 494 Q324 536 438 498 L434 590 C442 652, 440 712, 428 748 Q324 776 218 740 C194 690, 196 620, 224 576 Z" fill="url(#jacBlue3d)" />
      <!-- Armhole seams + shadow -->
      <path d="M236 502 Q222 552 224 596" fill="none" stroke="rgba(15,23,42,0.32)" stroke-width="5" stroke-linecap="round" />
      <path d="M432 504 Q420 554 424 604" fill="none" stroke="rgba(15,23,42,0.34)" stroke-width="5" stroke-linecap="round" />
      <!-- Bottom striped knit waistband -->
      <path d="M218 728 Q324 762 428 734 L428 750 Q324 778 218 744 Z" fill="#172554" />
      <path d="M219 736 Q324 769 428 742" fill="none" stroke="#FFFFFF" stroke-width="3.5" />
      <!-- Ribbed collar & crisp center button placket curving down belly -->
      <path d="M234 494 Q324 542 438 498" fill="none" stroke="#1E3A8A" stroke-width="14" stroke-linecap="round" />
      <path d="M238 494 Q324 540 434 498" fill="none" stroke="#FFFFFF" stroke-width="5" stroke-linecap="round" />
      <path d="M312 528 C306 600, 308 674, 314 752" fill="none" stroke="#FFFFFF" stroke-width="5" stroke-linecap="round" />
      <circle cx="310" cy="566" r="4.5" fill="#F8FAFC" />
      <circle cx="309" cy="612" r="4.5" fill="#F8FAFC" />
      <circle cx="310" cy="658" r="4.5" fill="#F8FAFC" />
      <circle cx="312" cy="704" r="4.5" fill="#F8FAFC" />
      <!-- Embroidered Varsity D Patch -->
      <rect x="348" y="568" width="44" height="46" rx="11" fill="#FFFFFF" opacity="0.96" />
      <text x="370" y="602" text-anchor="middle" font-size="34" font-weight="900" fill="#1D4ED8" font-family="sans-serif">D</text>
    </g>`,
    '0 0 800 920'
  );
}

function buildDinoHoodieLayer(): string {
  return toSvgUri(
    `<defs>
      <radialGradient id="hoodGold3d" cx="38%" cy="40%" r="68%">
        <stop offset="0%" stop-color="#FEF08A" />
        <stop offset="55%" stop-color="#FACC15" />
        <stop offset="100%" stop-color="#CA8A04" />
      </radialGradient>
    </defs>
    <g>
      <path d="M218 742 Q324 774 430 746 L426 756 Q324 784 220 752 Z" fill="rgba(10,35,8,0.28)" />
      <!-- Cuffs & Sleeves -->
      <path d="M240 492 C202 518, 174 568, 158 632 Q184 648 210 638 C222 606, 232 574, 244 548 Z" fill="url(#hoodGold3d)" />
      <path d="M432 496 C468 522, 492 576, 488 642 Q460 660 426 644 C428 608, 424 576, 420 546 Z" fill="url(#hoodGold3d)" />
      <!-- Rounded Torso Body -->
      <path d="M234 494 Q324 536 438 498 L434 590 C442 652, 440 712, 428 748 Q324 774 218 740 C194 690, 196 620, 224 576 Z" fill="url(#hoodGold3d)" />
      <!-- Armhole shadows -->
      <path d="M234 504 Q222 554 224 596" fill="none" stroke="rgba(113,63,18,0.28)" stroke-width="5" stroke-linecap="round" />
      <path d="M430 506 Q418 556 424 606" fill="none" stroke="rgba(113,63,18,0.28)" stroke-width="5" stroke-linecap="round" />
      <!-- Plush Hood Collar + Drawstrings -->
      <path d="M228 486 Q324 544 442 492 Q396 552 322 552 Q262 550 228 486 Z" fill="#EAB308" />
      <path d="M294 540 Q290 572 292 604" fill="none" stroke="#FFFFFF" stroke-width="6" stroke-linecap="round" />
      <path d="M352 540 Q356 572 354 604" fill="none" stroke="#FFFFFF" stroke-width="6" stroke-linecap="round" />
      <!-- Kangaroo Front Pocket -->
      <path d="M254 662 L386 662 L402 730 Q320 744 238 728 Z" fill="#EAB308" opacity="0.88" />
      <path d="M254 662 L386 662" fill="none" stroke="#A16207" stroke-width="3" />
      <!-- Cute Mini Dino Crest -->
      <circle cx="320" cy="614" r="28" fill="#DCFCE7" />
      <circle cx="320" cy="616" r="17" fill="#22C55E" />
      <circle cx="314" cy="612" r="3" fill="#0F172A" />
      <circle cx="326" cy="612" r="3" fill="#0F172A" />
      <path d="M312 621 Q320 627 328 621" fill="none" stroke="#0F172A" stroke-width="2.5" stroke-linecap="round" />
    </g>`,
    '0 0 800 920'
  );
}

function buildScarfLayer(variant: string, color: string): string {
  const cLight = variant.includes('mint') ? '#38BDF8' : '#F87171';
  const cMain = variant.includes('mint') ? '#0284C7' : adjustHex(color, '#DC2626');
  const cDark = variant.includes('mint') ? '#0369A1' : '#7F1D1D';
  const cStripe = variant.includes('mint') ? '#E0F2FE' : '#FEE2E2';
  return toSvgUri(
    `<defs>
      <linearGradient id="scarfTube3d" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${cLight}" />
        <stop offset="55%" stop-color="${cMain}" />
        <stop offset="100%" stop-color="${cDark}" />
      </linearGradient>
    </defs>
    <g>
      <!-- Cast shadow onto belly & throat -->
      <path d="M234 516 Q326 566 432 522 L428 548 Q326 588 238 540 Z" fill="rgba(10,35,8,0.28)" />
      <!-- Draped hanging knitted tail curving across upper belly -->
      <path d="M342 526 C356 562, 354 614, 344 656 L366 644 L388 654 C394 610, 396 560, 394 522 Z" fill="url(#scarfTube3d)" />
      <path d="M346 626 Q368 620 390 624" fill="none" stroke="${cStripe}" stroke-width="6" />
      <!-- Thick plush 3D neck wrap -->
      <path d="M228 492 C292 536, 376 534, 438 494 C446 508, 444 524, 436 534 C370 572, 290 572, 224 528 C220 516, 222 500, 228 492 Z" fill="url(#scarfTube3d)" />
      <path d="M242 512 Q330 552 420 514" fill="none" stroke="${cStripe}" stroke-width="5" stroke-dasharray="16 12" stroke-linecap="round" opacity="0.82" />
    </g>`,
    '0 0 800 920'
  );
}

function buildBowtieLayer(color: string): string {
  const c = adjustHex(color, '#EC4899');
  return toSvgUri(
    `<defs>
      <radialGradient id="bow3d" cx="35%" cy="35%" r="70%">
        <stop offset="0%" stop-color="#F9A8D4" />
        <stop offset="55%" stop-color="${c}" />
        <stop offset="100%" stop-color="#831843" />
      </radialGradient>
    </defs>
    <g>
      <ellipse cx="332" cy="524" rx="54" ry="20" fill="rgba(10,35,8,0.24)" />
      <path d="M278 490 L328 518 L278 546 C264 526, 264 510, 278 490 Z" fill="url(#bow3d)" />
      <path d="M388 490 L338 518 L388 546 C402 526, 402 510, 388 490 Z" fill="url(#bow3d)" />
      <ellipse cx="333" cy="518" rx="14" ry="15" fill="#F472B6" />
      <ellipse cx="330" cy="513" rx="5" ry="5" fill="#FCE7F3" opacity="0.8" />
    </g>`,
    '0 0 800 920'
  );
}

function buildBackpackBackLayer(color: string): string {
  const c = adjustHex(color, '#6D28D9');
  return toSvgUri(
    `<defs>
      <radialGradient id="bp3d" cx="35%" cy="30%" r="72%">
        <stop offset="0%" stop-color="#A78BFA" />
        <stop offset="52%" stop-color="${c}" />
        <stop offset="100%" stop-color="#3B0764" />
      </radialGradient>
    </defs>
    <g>
      <!-- Purple galaxy pack resting behind upper spine/shoulder above orange tail -->
      <rect x="442" y="476" width="136" height="192" rx="46" fill="url(#bp3d)" />
      <rect x="468" y="556" width="96" height="78" rx="22" fill="#8B5CF6" opacity="0.92" />
      <path d="M474 568 L556 568" fill="none" stroke="#DDD6FE" stroke-width="3" />
      <polygon points="516,502 522,516 537,518 526,527 529,541 516,533 503,541 506,527 495,518 510,516" fill="#FDE047" />
    </g>`,
    '0 0 800 920'
  );
}

function buildBackpackFrontStrapsLayer(color: string): string {
  const c = adjustHex(color, '#6D28D9');
  return toSvgUri(
    `<g>
      <!-- Cushioned straps curving anatomically over Leo's shoulders -->
      <path d="M236 498 C258 538, 256 576, 236 616" fill="none" stroke="rgba(15,23,42,0.28)" stroke-width="22" stroke-linecap="round" />
      <path d="M236 498 C258 538, 256 576, 236 616" fill="none" stroke="${c}" stroke-width="16" stroke-linecap="round" />
      <path d="M418 504 C440 546, 438 584, 420 624" fill="none" stroke="rgba(15,23,42,0.28)" stroke-width="22" stroke-linecap="round" />
      <path d="M418 504 C440 546, 438 584, 420 624" fill="none" stroke="${c}" stroke-width="16" stroke-linecap="round" />
      <circle cx="250" cy="548" r="9" fill="#FDE047" />
    </g>`,
    '0 0 800 920'
  );
}

function buildShoesLayer(variant: string, color: string): string {
  // Tailored directly to dino_grid_ref.png feet: Left x=180..316 y=818..872, Right x=378..506 y=826..898
  const isBoot = variant.includes('boot');
  const lightC = isBoot ? '#D97706' : '#4ADE80';
  const mainC = isBoot ? '#B45309' : adjustHex(color, '#16A34A');
  const darkC = isBoot ? '#78350F' : '#14532D';
  const trimC = isBoot ? '#FDE68A' : '#FFFFFF';
  return toSvgUri(
    `<defs>
      <radialGradient id="shoe3d" cx="38%" cy="32%" r="68%">
        <stop offset="0%" stop-color="${lightC}" />
        <stop offset="55%" stop-color="${mainC}" />
        <stop offset="100%" stop-color="${darkC}" />
      </radialGradient>
    </defs>
    <g>
      <!-- Ground Ambient Shadow -->
      <ellipse cx="248" cy="872" rx="74" ry="9" fill="rgba(0,0,0,0.22)" />
      <ellipse cx="444" cy="896" rx="70" ry="10" fill="rgba(0,0,0,0.22)" />

      <!-- Left Shoe hugging ankle & 3-toed forefoot -->
      <path d="M220 818 Q266 828 310 816 L316 854 C312 872, 184 880, 174 846 C174 824, 198 814, 220 818 Z" fill="url(#shoe3d)" />
      <path d="M174 848 Q244 870 316 854 L314 868 Q242 884 176 862 Z" fill="${trimC}" />
      <ellipse cx="204" cy="844" rx="22" ry="11" transform="rotate(-8 204 844)" fill="${trimC}" opacity="0.92" />
      <line x1="234" y1="824" x2="256" y2="830" stroke="${trimC}" stroke-width="4" stroke-linecap="round" />
      <line x1="242" y1="836" x2="264" y2="842" stroke="${trimC}" stroke-width="4" stroke-linecap="round" />

      <!-- Right Shoe hugging front ankle & wide forefoot -->
      <path d="M388 824 Q440 834 494 826 L508 874 C504 898, 382 904, 378 860 C378 836, 384 826, 388 824 Z" fill="url(#shoe3d)" />
      <path d="M378 868 Q444 892 508 874 L506 892 Q442 908 380 884 Z" fill="${trimC}" />
      <ellipse cx="424" cy="862" rx="30" ry="14" fill="${trimC}" opacity="0.92" />
      <line x1="422" y1="834" x2="454" y2="836" stroke="${trimC}" stroke-width="4.5" stroke-linecap="round" />
      <line x1="424" y1="848" x2="456" y2="850" stroke="${trimC}" stroke-width="4.5" stroke-linecap="round" />
    </g>`,
    '0 0 800 920'
  );
}

function buildCostumeBackLayer(): string {
  return toSvgUri(
    `<defs>
      <linearGradient id="capeRed3d" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#EF4444" />
        <stop offset="60%" stop-color="#DC2626" />
        <stop offset="100%" stop-color="#7F1D1D" />
      </linearGradient>
    </defs>
    <path d="M402 510 Q568 552 648 776 Q518 814 374 758 Z" fill="url(#capeRed3d)" />`,
    '0 0 800 920'
  );
}

function buildCostumeFrontLayer(): string {
  return toSvgUri(
    `<defs>
      <radialGradient id="suitBlue3d" cx="38%" cy="40%" r="68%">
        <stop offset="0%" stop-color="#3B82F6" />
        <stop offset="56%" stop-color="#2563EB" />
        <stop offset="100%" stop-color="#1E3A8A" />
      </radialGradient>
    </defs>
    <g>
      <path d="M236 496 Q324 538 438 498 L434 590 C442 652, 438 710, 424 744 Q324 770 222 738 C196 688, 198 622, 226 576 Z" fill="url(#suitBlue3d)" />
      <path d="M240 498 Q324 542 432 500" fill="none" stroke="#FACC15" stroke-width="11" stroke-linecap="round" />
      <circle cx="252" cy="518" r="14" fill="#FACC15" />
      <circle cx="412" cy="520" r="14" fill="#FACC15" />
      <polygon points="320,578 332,604 360,606 338,624 344,650 320,636 296,650 302,624 280,606 308,604" fill="#FACC15" />
    </g>`,
    '0 0 800 920'
  );
}

function buildExtraPencilLayer(): string {
  return toSvgUri(
    `<g transform="translate(154 674) rotate(-26)">
      <rect x="-11" y="-128" width="22" height="120" rx="4" fill="#FACC15" />
      <rect x="0" y="-128" width="11" height="120" rx="2" fill="#EAB308" />
      <rect x="-11" y="-128" width="22" height="22" rx="4" fill="#F472B6" />
      <rect x="-11" y="-108" width="22" height="10" fill="#CBD5E1" />
      <polygon points="-11,-8 11,-8 0,20" fill="#FDE68A" />
      <polygon points="-4,10 4,10 0,20" fill="#1E293B" />
    </g>`,
    '0 0 800 920'
  );
}

export function getWearableLayerUris(spec: AccessoryGraphicSpec): {
  backUri: string | null;
  frontUri: string | null;
} {
  const vk = (spec.visual_key || '').toLowerCase();
  const cat = spec.category.toLowerCase();
  const c = adjustHex(spec.color_hex, '#16A34A');

  if (vk.includes('wizard') || (cat === 'hat' && c === '#7C3AED')) {
    return { backUri: null, frontUri: buildWizardHatLayer(c) };
  }
  if (cat === 'hat') return { backUri: null, frontUri: buildHatExplorerLayer(c) };
  if (cat === 'crown') return { backUri: null, frontUri: buildCrownLayer() };
  if (cat === 'glasses') return { backUri: null, frontUri: buildGlassesLayer(vk, c) };
  if (cat === 'headphones') return { backUri: null, frontUri: buildHeadphonesLayer(c) };
  if (cat === 'jacket') return { backUri: null, frontUri: buildCampusJacketLayer() };
  if (cat === 'hoodie') return { backUri: null, frontUri: buildDinoHoodieLayer() };
  if (cat === 'tshirt' || cat === 'shirt') return { backUri: null, frontUri: buildTshirtLayer(vk, c) };
  if (cat === 'scarf') return { backUri: null, frontUri: buildScarfLayer(vk, c) };
  if (cat === 'bowtie') return { backUri: null, frontUri: buildBowtieLayer(c) };
  if (cat === 'backpack') {
    return {
      backUri: buildBackpackBackLayer(c),
      frontUri: buildBackpackFrontStrapsLayer(c),
    };
  }
  if (cat === 'shoes') return { backUri: null, frontUri: buildShoesLayer(vk, c) };
  if (cat === 'costume') {
    return { backUri: buildCostumeBackLayer(), frontUri: buildCostumeFrontLayer() };
  }
  return { backUri: null, frontUri: buildExtraPencilLayer() };
}

/** Crisp standalone product thumbnail SVG (distinct from anatomical 3D wearable layers). */
export function getAccessoryThumbnailUri(spec: AccessoryGraphicSpec): string {
  const vk = (spec.visual_key || '').toLowerCase();
  const cat = spec.category.toLowerCase();
  const c = adjustHex(spec.color_hex, '#2563EB');

  if (cat === 'hat' && vk.includes('wizard')) {
    return toSvgUri(
      `<ellipse cx="90" cy="134" rx="70" ry="18" fill="#4C1D95" />
       <path d="M40 130 L90 22 L140 130 Z" fill="#7C3AED" />
       <path d="M48 112 Q90 124 132 112 L137 128 Q90 138 43 128 Z" fill="#F59E0B" />
       <polygon points="90,56 96,68 109,70 99,79 101,92 90,85 79,92 81,79 71,70 84,68" fill="#FEF08A" />`,
      '0 0 180 180'
    );
  }
  if (cat === 'hat') {
    return toSvgUri(
      `<path d="M36 108 C36 52, 72 34, 102 36 C136 38, 152 68, 154 112 Z" fill="${c}" />
       <path d="M18 114 C46 92, 102 90, 140 116 C110 128, 52 128, 18 114 Z" fill="#1D4ED8" />
       <polygon points="88,52 94,65 108,67 98,76 101,90 88,83 75,90 78,76 68,67 82,65" fill="#FFFFFF" />`,
      '0 0 180 180'
    );
  }
  if (cat === 'crown') {
    return toSvgUri(
      `<path d="M26 132 L20 58 L58 90 L90 36 L122 90 L160 58 L154 132 Z" fill="#FACC15" />
       <rect x="24" y="122" width="132" height="18" rx="6" fill="#D97706" />
       <circle cx="90" cy="100" r="10" fill="#EF4444" />
       <circle cx="54" cy="108" r="7" fill="#3B82F6" />
       <circle cx="126" cy="108" r="7" fill="#10B981" />`,
      '0 0 180 180'
    );
  }
  if (cat === 'glasses') {
    const fill = vk.includes('cool') ? '#0F172A' : vk.includes('sun') ? '#EA580C' : '#93C5FD';
    const stroke = vk.includes('cool') ? '#1E293B' : '#1E3A8A';
    return toSvgUri(
      `<rect x="16" y="64" width="62" height="48" rx="16" fill="${fill}" stroke="${stroke}" stroke-width="6" />
       <rect x="102" y="64" width="62" height="48" rx="16" fill="${fill}" stroke="${stroke}" stroke-width="6" />
       <path d="M78 82 Q90 72 102 82" fill="none" stroke="${stroke}" stroke-width="6" stroke-linecap="round" />
       <line x1="28" y1="74" x2="46" y2="92" stroke="#FFFFFF" stroke-width="5" stroke-linecap="round" opacity="0.65" />
       <line x1="114" y1="74" x2="132" y2="92" stroke="#FFFFFF" stroke-width="5" stroke-linecap="round" opacity="0.65" />`,
      '0 0 180 180'
    );
  }
  if (cat === 'headphones') {
    return toSvgUri(
      `<path d="M34 102 C30 50, 58 26, 90 26 C122 26, 150 50, 146 102" fill="none" stroke="#1D4ED8" stroke-width="14" stroke-linecap="round" />
       <rect x="20" y="92" width="28" height="52" rx="14" fill="#2563EB" />
       <rect x="132" y="92" width="28" height="52" rx="14" fill="#2563EB" />
       <circle cx="146" cy="118" r="7" fill="#93C5FD" />`,
      '0 0 180 180'
    );
  }
  if (cat === 'jacket') {
    return toSvgUri(
      `<path d="M56 36 Q90 50 124 36 L158 70 L146 132 L126 128 L126 146 L54 146 L54 128 L34 132 L22 70 Z" fill="#1D4ED8" />
       <path d="M54 36 L22 70 L34 132 L54 128 Z" fill="#F8FAFC" />
       <path d="M126 36 L158 70 L146 132 L126 128 Z" fill="#F8FAFC" />
       <line x1="90" y1="48" x2="90" y2="146" stroke="#FFFFFF" stroke-width="4" />
       <text x="108" y="96" font-size="24" font-weight="900" fill="#FFFFFF" font-family="sans-serif">D</text>`,
      '0 0 180 180'
    );
  }
  if (cat === 'hoodie') {
    return toSvgUri(
      `<path d="M56 36 Q90 52 124 36 L156 72 L144 134 L124 128 L124 148 L56 148 L56 128 L36 134 L24 72 Z" fill="#FACC15" />
       <rect x="64" y="108" width="52" height="28" rx="8" fill="#EAB308" />
       <circle cx="90" cy="80" r="14" fill="#22C55E" />`,
      '0 0 180 180'
    );
  }
  if (cat === 'tshirt' || cat === 'shirt') {
    const fill = vk.includes('hero') ? '#10B981' : '#7C3AED';
    return toSvgUri(
      `<path d="M56 36 Q90 52 124 36 L160 68 L142 100 L124 90 L124 148 L56 148 L56 90 L38 100 L20 68 Z" fill="${fill}" />
       <polygon points="90,68 96,82 111,83 99,93 103,108 90,99 77,108 81,93 69,83 84,82" fill="#FACC15" />`,
      '0 0 180 180'
    );
  }
  if (cat === 'scarf') {
    const c1 = vk.includes('mint') ? '#0EA5E9' : '#DC2626';
    return toSvgUri(
      `<path d="M92 78 L124 78 L118 152 L96 142 L86 154 Z" fill="${c1}" />
       <rect x="30" y="48" width="120" height="40" rx="18" fill="${c1}" />
       <line x1="48" y1="68" x2="132" y2="68" stroke="#FFFFFF" stroke-width="6" stroke-dasharray="14 10" opacity="0.7" />`,
      '0 0 180 180'
    );
  }
  if (cat === 'bowtie') {
    return toSvgUri(
      `<path d="M30 56 L84 90 L30 124 Z" fill="#EC4899" />
       <path d="M150 56 L96 90 L150 124 Z" fill="#EC4899" />
       <circle cx="90" cy="90" r="16" fill="#F472B6" />`,
      '0 0 180 180'
    );
  }
  if (cat === 'backpack') {
    return toSvgUri(
      `<path d="M68 42 C68 24, 112 24, 112 42" fill="none" stroke="#4C1D95" stroke-width="8" />
       <rect x="40" y="42" width="100" height="114" rx="28" fill="#6D28D9" />
       <rect x="56" y="96" width="68" height="46" rx="14" fill="#8B5CF6" />
       <polygon points="90,58 95,68 106,69 98,76 100,87 90,81 80,87 82,76 74,69 85,68" fill="#FDE047" />`,
      '0 0 180 180'
    );
  }
  if (cat === 'shoes') {
    const mainC = vk.includes('boot') ? '#B45309' : '#16A34A';
    return toSvgUri(
      `<path d="M26 114 C26 76, 68 62, 112 86 L150 112 L148 134 L24 134 Z" fill="${mainC}" />
       <rect x="24" y="122" width="126" height="16" rx="7" fill="#FFFFFF" />
       <line x1="74" y1="84" x2="90" y2="94" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round" />`,
      '0 0 180 180'
    );
  }
  if (cat === 'costume') {
    return toSvgUri(
      `<path d="M46 40 L134 40 L158 148 L22 148 Z" fill="#DC2626" />
       <polygon points="90,62 97,80 116,82 101,94 106,112 90,102 74,112 79,94 64,82 83,80" fill="#FACC15" />`,
      '0 0 180 180'
    );
  }
  return toSvgUri(
    `<g transform="translate(90 90) rotate(-32)">
       <rect x="-12" y="-58" width="24" height="94" rx="4" fill="#FACC15" />
       <rect x="-12" y="-58" width="24" height="18" rx="4" fill="#F472B6" />
       <polygon points="-12,36 12,36 0,58" fill="#FDE68A" />
     </g>`,
    '0 0 180 180'
  );
}

/** Crisp SVG Chevron & Back-Arrow UI icons (replaces tiny Unicode text arrows). */
export function getChevronSvgUri(direction: 'down' | 'up' | 'left', color = '#334155'): string {
  const path =
    direction === 'up'
      ? 'M5 14 L12 7 L19 14'
      : direction === 'down'
        ? 'M5 8 L12 15 L19 8'
        : 'M15 5 L8 12 L15 19';
  return toSvgUri(
    `<path d="${path}" fill="none" stroke="${color}" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" />`,
    '0 0 24 24'
  );
}
