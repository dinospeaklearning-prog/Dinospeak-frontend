/**
 * High-contrast closed-shape B&W colouring book SVGs + vivid illustrated SVGs
 * for Trace with Dino examples, Storytelling open-book scenes, and Rhymes visuals.
 */

import { svgToDataUri } from './FunZoneShared';

function wrapColourSvg(body: string, bg: string = '#FFFFFF', backdropScene: string = ''): string {
  return svgToDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" width="720" height="500" viewBox="0 0 720 500">
      <rect width="720" height="500" fill="${bg}"/>
      ${backdropScene}
      <g stroke="#111827" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" fill="#FFFFFF">
        ${body}
      </g>
    </svg>
  `);
}

const CODE_TO_TEMPLATE_KEY: Record<string, string> = {
  draw_dino_happy: 'dino_happy',
  draw_dino_stego: 'dino_stego',
  draw_dino_longneck: 'dino_bronto',
  draw_animal_lion: 'animal_lion',
  draw_animal_cat: 'animal_cat',
  draw_animal_elephant: 'animal_elephant',
  draw_bird_owl: 'bird_owl',
  draw_bird_parrot: 'bird_parrot',
  draw_bird_duck: 'bird_duck',
  draw_fruit_apple: 'fruit_apple',
  draw_fruit_mango: 'fruit_mango',
  draw_fruit_pineapple: 'fruit_pineapple',
  draw_flower_sunflower: 'flower_sunflower',
  draw_flower_lotus: 'flower_lotus',
  draw_flower_rose: 'flower_rose',
  draw_nature_tree: 'nature_tree',
  draw_nature_rainbow: 'nature_rainbow',
  draw_nature_butterfly: 'nature_butterfly',
  draw_vehicle_car: 'vehicle_car',
  draw_vehicle_boat: 'vehicle_boat',
  draw_vehicle_rocket: 'vehicle_rocket',
  draw_shape_castle: 'shape_castle',
  draw_shape_mandala: 'shape_mandala',
  draw_shape_robot: 'shape_robot',
  draw_alpha_a_apple: 'alpha_a',
  draw_alpha_b_bee: 'alpha_b',
  draw_alpha_d_dino: 'alpha_d',
  draw_num_1_candle: 'num_1',
  draw_num_2_swan: 'num_2',
  draw_num_5_crown: 'num_5',
};

export function resolveDrawingTemplateKey(template: {
  code?: string;
  svg_paths_json?: Record<string, unknown> | null;
}): string {
  const fromJson = template?.svg_paths_json?.template_key;
  if (typeof fromJson === 'string' && fromJson.trim()) {
    return fromJson.trim();
  }
  const c = template?.code || '';
  if (CODE_TO_TEMPLATE_KEY[c]) return CODE_TO_TEMPLATE_KEY[c];
  return c || 'dino_happy';
}

function buildColouringTemplateSvgBody(templateKey: string, colored: boolean): string {
  const f = (hex: string) => (colored ? hex : '#FFFFFF');
  switch (templateKey) {
    case 'dino_happy':
      return `
        <!-- Grass tufts (closed enclosed regions so Fill works cleanly!) -->
        <path d="M126 392 L106 346 L138 368 L148 334 L164 366 L192 344 L178 392 Z" fill="${f('#16A34A')}"/>
        <path d="M498 394 L478 348 L510 370 L520 336 L536 368 L564 346 L550 394 Z" fill="${f('#16A34A')}"/>
        <!-- Orange & Yellow back/head spikes -->
        <path d="M350 74 C368 48, 405 56, 406 88 Z" fill="${f('#F97316')}"/>
        <path d="M300 105 C304 72, 342 70, 355 102 Z" fill="${f('#F97316')}"/>
        <path d="M270 152 C264 122, 298 112, 316 142 Z" fill="${f('#FACC15')}"/>
        <path d="M242 225 C228 198, 255 184, 280 205 Z" fill="${f('#F97316')}"/>
        <path d="M198 286 C178 264, 202 246, 232 268 Z" fill="${f('#FACC15')}"/>
        <!-- Cute Happy Baby Dino torso + head + tail -->
        <path d="M148 272 C175 352, 252 372, 305 344 C312 382, 342 396, 376 396 L376 416 C376 426, 422 426, 422 416 L422 396 C444 396, 456 382, 464 374 L464 416 C464 426, 506 426, 506 416 L506 346 C512 308, 492 264, 462 238 C520 242, 574 202, 566 142 C558 84, 476 62, 412 88 C360 110, 338 164, 308 214 C268 276, 194 294, 148 272 Z" fill="${f('#4ADE80')}"/>
        <!-- Cream belly patch -->
        <path d="M388 242 C438 250, 460 304, 444 360 C412 378, 362 368, 354 316 C348 276, 364 246, 388 242 Z" fill="${f('#FEF08A')}"/>
        <!-- Cute spots on lower back -->
        <ellipse cx="268" cy="296" rx="18" ry="12" transform="rotate(-14 268 296)" fill="${f('#16A34A')}"/>
        <ellipse cx="308" cy="284" rx="16" ry="11" transform="rotate(-10 308 284)" fill="${f('#16A34A')}"/>
        <ellipse cx="232" cy="308" rx="14" ry="9" transform="rotate(-18 232 308)" fill="${f('#16A34A')}"/>
        <!-- Eye & Smile -->
        <circle cx="468" cy="144" r="24" fill="#111827"/>
        <circle cx="461" cy="136" r="8" fill="#FFFFFF" stroke="none"/>
        <circle cx="477" cy="152" r="4" fill="#FFFFFF" stroke="none"/>
        <circle cx="525" cy="156" r="4" fill="#111827" stroke="none"/>
        <path d="M476 184 Q514 222 544 186 Q512 198 476 184 Z" fill="${f('#FB7185')}"/>
      `;
    case 'dino_stego':
      return `
        <polygon points="260,180 285,115 315,172" fill="${f('#F97316')}"/>
        <polygon points="315,165 355,95 385,165" fill="${f('#FACC15')}"/>
        <polygon points="385,172 425,112 452,185" fill="${f('#F97316')}"/>
        <path d="M140 315 C195 270, 265 180, 365 172 C465 166, 515 245, 555 248 C595 252, 608 295, 578 320 C540 342, 495 322, 465 335 L465 405 L418 405 L418 338 L335 338 L335 405 L288 405 L288 338 C225 340, 170 338, 140 315 Z" fill="${f('#34D399')}"/>
        <circle cx="545" cy="272" r="10" fill="#111827"/>
      `;
    case 'dino_bronto':
      return `
        <path d="M210 345 C255 315, 290 250, 335 250 C405 250, 445 200, 468 120 C482 72, 548 75, 560 112 C568 140, 520 155, 505 148 C482 225, 470 305, 455 355 L455 415 L412 415 L412 360 L340 360 L340 415 L298 415 L298 355 C258 360, 226 360, 210 345 Z" fill="${f('#60A5FA')}"/>
        <circle cx="525" cy="108" r="8" fill="#111827"/>
        <ellipse cx="180" cy="135" rx="68" ry="42" fill="${f('#BAE6FD')}"/>
      `;
    case 'animal_lion':
      return `
        <circle cx="360" cy="220" r="128" fill="${f('#EA580C')}"/>
        <circle cx="360" cy="220" r="86" fill="${f('#FCD34D')}"/>
        <circle cx="278" cy="142" r="28" fill="${f('#FBBF24')}"/>
        <circle cx="442" cy="142" r="28" fill="${f('#FBBF24')}"/>
        <circle cx="328" cy="206" r="10" fill="#111827"/>
        <circle cx="392" cy="206" r="10" fill="#111827"/>
        <polygon points="348,232 372,232 360,248" fill="${f('#9A3412')}"/>
        <path d="M332 262 Q360 282 388 262" fill="none"/>
        <rect x="292" y="330" width="136" height="96" rx="34" fill="${f('#F59E0B')}"/>
      `;
    case 'animal_cat':
      return `
        <polygon points="278,158 292,82 342,135" fill="${f('#FB923C')}"/>
        <polygon points="442,158 428,82 378,135" fill="${f('#FB923C')}"/>
        <circle cx="360" cy="195" r="82" fill="${f('#FDE68A')}"/>
        <ellipse cx="360" cy="340" rx="88" ry="96" fill="${f('#FDBA74')}"/>
        <path d="M442 385 C520 390, 540 300, 495 275" fill="none"/>
        <circle cx="332" cy="185" r="10" fill="#111827"/>
        <circle cx="388" cy="185" r="10" fill="#111827"/>
        <polygon points="350,208 370,208 360,220" fill="${f('#EC4899')}"/>
        <line x1="255" y1="205" x2="310" y2="212"/>
        <line x1="465" y1="205" x2="410" y2="212"/>
      `;
    case 'animal_elephant':
      return `
        <ellipse cx="255" cy="225" rx="75" ry="96" fill="${f('#93C5FD')}"/>
        <ellipse cx="465" cy="225" rx="75" ry="96" fill="${f('#93C5FD')}"/>
        <circle cx="360" cy="220" r="95" fill="${f('#60A5FA')}"/>
        <path d="M340 245 C335 335, 385 375, 425 335 C438 322, 415 305, 400 315 C382 325, 372 285, 376 245" fill="${f('#3B82F6')}"/>
        <circle cx="322" cy="195" r="10" fill="#111827"/>
        <circle cx="398" cy="195" r="10" fill="#111827"/>
      `;
    case 'bird_owl':
      return `
        <ellipse cx="360" cy="258" rx="112" ry="138" fill="${f('#A855F7')}"/>
        <circle cx="315" cy="202" r="40" fill="${f('#FEF9C3')}"/>
        <circle cx="405" cy="202" r="40" fill="${f('#FEF9C3')}"/>
        <circle cx="315" cy="202" r="12" fill="#111827"/>
        <circle cx="405" cy="202" r="12" fill="#111827"/>
        <polygon points="346,232 374,232 360,262" fill="${f('#F97316')}"/>
        <path d="M248 245 C210 295, 225 360, 265 368" fill="${f('#9333EA')}"/>
        <path d="M472 245 C510 295, 495 360, 455 368" fill="${f('#9333EA')}"/>
        <line x1="160" y1="406" x2="560" y2="406"/>
      `;
    case 'bird_parrot':
      return `
        <path d="M295 155 C305 92, 405 92, 415 162 C445 235, 430 335, 345 368 L305 445 L278 430 L300 355 C265 300, 272 215, 295 155 Z" fill="${f('#22C55E')}"/>
        <path d="M410 142 C455 138, 465 182, 415 192" fill="${f('#EF4444')}"/>
        <ellipse cx="348" cy="260" rx="46" ry="72" fill="${f('#FACC15')}"/>
        <circle cx="372" cy="148" r="9" fill="#111827"/>
      `;
    case 'bird_duck':
      return `
        <ellipse cx="345" cy="295" rx="125" ry="78" fill="${f('#FDE047')}"/>
        <circle cx="435" cy="175" r="58" fill="${f('#FEF08A')}"/>
        <path d="M490 165 L548 182 L488 198 Z" fill="${f('#F97316')}"/>
        <ellipse cx="332" cy="292" rx="68" ry="38" fill="${f('#FACC15')}"/>
        <circle cx="448" cy="162" r="8" fill="#111827"/>
        <path d="M140 392 Q250 365 360 392 T580 392" fill="none"/>
      `;
    case 'fruit_apple':
      return `
        <path d="M360 155 C270 112, 185 185, 210 298 C232 395, 310 422, 360 396 C410 422, 488 395, 510 298 C535 185, 450 112, 360 155 Z" fill="${f('#EF4444')}"/>
        <rect x="348" y="88" width="22" height="68" rx="8" fill="${f('#92400E')}"/>
        <path d="M370 112 C425 78, 475 95, 445 135 C418 152, 382 142, 370 112 Z" fill="${f('#22C55E')}"/>
      `;
    case 'fruit_mango':
      return `
        <path d="M395 110 C285 115, 225 225, 250 328 C275 415, 385 435, 448 372 C515 302, 495 155, 395 110 Z" fill="${f('#FACC15')}"/>
        <path d="M392 108 L405 68" fill="none"/>
        <path d="M402 82 C460 68, 495 102, 445 128 Z" fill="${f('#22C55E')}"/>
      `;
    case 'fruit_pineapple':
      return `
        <polygon points="360,48 328,150 392,150" fill="${f('#16A34A')}"/>
        <polygon points="280,75 318,155 348,142" fill="${f('#22C55E')}"/>
        <polygon points="440,75 402,155 372,142" fill="${f('#22C55E')}"/>
        <ellipse cx="360" cy="295" rx="108" ry="142" fill="${f('#F59E0B')}"/>
        <line x1="278" y1="220" x2="442" y2="370"/>
        <line x1="278" y1="370" x2="442" y2="220"/>
      `;
    case 'flower_sunflower':
      return `
        <circle cx="360" cy="185" r="128" fill="${f('#FACC15')}"/>
        <circle cx="360" cy="185" r="70" fill="${f('#92400E')}"/>
        <rect x="348" y="313" width="24" height="145" rx="8" fill="${f('#16A34A')}"/>
        <ellipse cx="420" cy="390" rx="52" ry="26" transform="rotate(-22 420 390)" fill="${f('#22C55E')}"/>
        <ellipse cx="300" cy="405" rx="52" ry="26" transform="rotate(22 300 405)" fill="${f('#22C55E')}"/>
      `;
    case 'flower_lotus':
      return `
        <path d="M360 95 C412 165, 412 275, 360 335 C308 275, 308 165, 360 95 Z" fill="${f('#EC4899')}"/>
        <path d="M335 330 C255 295, 215 195, 252 135 C298 175, 325 255, 335 330 Z" fill="${f('#F472B6')}"/>
        <path d="M385 330 C465 295, 505 195, 468 135 C422 175, 395 255, 385 330 Z" fill="${f('#F472B6')}"/>
        <ellipse cx="360" cy="368" rx="195" ry="42" fill="${f('#22C55E')}"/>
      `;
    case 'flower_rose':
      return `
        <circle cx="360" cy="195" r="108" fill="${f('#EF4444')}"/>
        <path d="M360 195 m-18,0 a18,18 0 1,0 36,0 a34,34 0 1,0 -68,0 a52,52 0 1,0 104,0" fill="none"/>
        <rect x="350" y="303" width="20" height="145" rx="6" fill="${f('#16A34A')}"/>
        <ellipse cx="418" cy="378" rx="46" ry="22" fill="${f('#22C55E')}"/>
      `;
    case 'nature_tree':
      return `
        <rect x="322" y="255" width="76" height="175" rx="14" fill="${f('#92400E')}"/>
        <circle cx="360" cy="175" r="95" fill="${f('#22C55E')}"/>
        <circle cx="272" cy="215" r="72" fill="${f('#16A34A')}"/>
        <circle cx="448" cy="215" r="72" fill="${f('#16A34A')}"/>
        <circle cx="150" cy="95" r="42" fill="${f('#FACC15')}"/>
      `;
    case 'nature_rainbow':
      return `
        <path d="M120 350 A240 220 0 0 1 600 350" fill="${f('#EF4444')}"/>
        <path d="M170 350 A190 175 0 0 1 550 350" fill="${f('#FACC15')}"/>
        <path d="M220 350 A140 130 0 0 1 500 350" fill="${f('#3B82F6')}"/>
        <ellipse cx="145" cy="360" rx="85" ry="48" fill="${f('#E0F2FE')}"/>
        <ellipse cx="575" cy="360" rx="85" ry="48" fill="${f('#E0F2FE')}"/>
      `;
    case 'nature_butterfly':
      return `
        <path d="M342 230 C225 110, 120 155, 165 258 C188 308, 285 288, 342 268 Z" fill="${f('#F472B6')}"/>
        <path d="M378 230 C495 110, 600 155, 555 258 C532 308, 435 288, 378 268 Z" fill="${f('#F472B6')}"/>
        <path d="M342 272 C240 290, 185 395, 265 415 C315 425, 340 345, 342 272 Z" fill="${f('#FACC15')}"/>
        <path d="M378 272 C480 290, 535 395, 455 415 C405 425, 380 345, 378 272 Z" fill="${f('#FACC15')}"/>
        <ellipse cx="360" cy="265" rx="22" ry="96" fill="${f('#9333EA')}"/>
        <circle cx="235" cy="212" r="28" fill="${f('#38BDF8')}"/>
        <circle cx="485" cy="212" r="28" fill="${f('#38BDF8')}"/>
      `;
    case 'vehicle_car':
      return `
        <path d="M210 245 L268 158 L465 158 L522 245 Z" fill="${f('#FACC15')}"/>
        <rect x="135" y="242" width="450" height="106" rx="32" fill="${f('#F97316')}"/>
        <rect x="275" y="176" width="80" height="58" rx="8" fill="${f('#BAE6FD')}"/>
        <rect x="372" y="176" width="82" height="58" rx="8" fill="${f('#BAE6FD')}"/>
        <circle cx="238" cy="352" r="52" fill="${f('#334155')}"/>
        <circle cx="238" cy="352" r="22" fill="${f('#CBD5E1')}"/>
        <circle cx="482" cy="352" r="52" fill="${f('#334155')}"/>
        <circle cx="482" cy="352" r="22" fill="${f('#CBD5E1')}"/>
      `;
    case 'vehicle_boat':
      return `
        <polygon points="350,82 350,275 510,275" fill="${f('#F97316')}"/>
        <polygon points="334,115 334,275 215,275" fill="${f('#FACC15')}"/>
        <polygon points="165,295 555,295 495,382 225,382" fill="${f('#3B82F6')}"/>
        <path d="M100 412 Q230 385 360 412 T620 412" fill="none"/>
      `;
    case 'vehicle_rocket':
      return `
        <path d="M360 64 C425 145, 425 290, 398 355 L322 355 C295 290, 295 145, 360 64 Z" fill="${f('#EF4444')}"/>
        <polygon points="315,272 252,368 322,345" fill="${f('#3B82F6')}"/>
        <polygon points="405,272 468,368 398,345" fill="${f('#3B82F6')}"/>
        <circle cx="360" cy="195" r="38" fill="${f('#BAE6FD')}"/>
        <polygon points="335,355 385,355 360,435" fill="${f('#FACC15')}"/>
      `;
    case 'shape_castle':
      return `
        <rect x="210" y="205" width="300" height="210" rx="8" fill="${f('#FDE68A')}"/>
        <rect x="150" y="160" width="76" height="255" fill="${f('#FDBA74')}"/>
        <rect x="494" y="160" width="76" height="255" fill="${f('#FDBA74')}"/>
        <polygon points="142,160 188,88 234,160" fill="${f('#EF4444')}"/>
        <polygon points="486,160 532,88 578,160" fill="${f('#EF4444')}"/>
        <polygon points="312,205 360,115 408,205" fill="${f('#9333EA')}"/>
        <path d="M320 415 L320 330 A40 40 0 0 1 400 330 L400 415 Z" fill="${f('#92400E')}"/>
      `;
    case 'shape_mandala':
      return `
        <circle cx="360" cy="250" r="185" fill="${f('#DBEAFE')}"/>
        <circle cx="360" cy="250" r="128" fill="${f('#FDE68A')}"/>
        <polygon points="360,72 405,195 535,195 430,275 468,398 360,322 252,398 290,275 185,195 315,195" fill="${f('#EC4899')}"/>
        <circle cx="360" cy="250" r="46" fill="${f('#22C55E')}"/>
      `;
    case 'shape_robot':
      return `
        <rect x="285" y="95" width="150" height="110" rx="20" fill="${f('#93C5FD')}"/>
        <circle cx="328" cy="145" r="16" fill="${f('#FACC15')}"/>
        <circle cx="392" cy="145" r="16" fill="${f('#FACC15')}"/>
        <rect x="330" y="175" width="60" height="14" rx="6" fill="${f('#EF4444')}"/>
        <rect x="255" y="218" width="210" height="145" rx="18" fill="${f('#60A5FA')}"/>
        <rect x="295" y="248" width="130" height="65" rx="10" fill="${f('#4ADE80')}"/>
        <rect x="285" y="363" width="48" height="72" fill="${f('#3B82F6')}"/>
        <rect x="387" y="363" width="48" height="72" fill="${f('#3B82F6')}"/>
      `;
    case 'alpha_a':
      return `
        <polygon points="360,74 210,418 275,418 308,338 412,338 445,418 510,418" fill="${f('#EF4444')}"/>
        <polygon points="360,175 326,282 394,282" fill="#FFFFFF"/>
      `;
    case 'alpha_b':
      return `
        <path d="M235 82 L385 82 C448 82, 478 122, 478 165 C478 205, 448 232, 420 242 C465 252, 495 288, 495 335 C495 388, 452 418, 385 418 L235 418 Z" fill="${f('#3B82F6')}"/>
        <rect x="295" y="130" width="108" height="82" rx="34" fill="#FFFFFF"/>
        <rect x="295" y="272" width="122" height="92" rx="38" fill="#FFFFFF"/>
      `;
    case 'alpha_d':
      return `
        <path d="M235 82 L375 82 C475 82, 520 155, 520 250 C520 345, 475 418, 375 418 L235 418 Z" fill="${f('#22C55E')}"/>
        <path d="M300 140 L370 140 C432 140, 456 188, 456 250 C456 312, 432 360, 370 360 L300 360 Z" fill="#FFFFFF"/>
      `;
    case 'num_1':
      return `<polygon points="325,95 405,95 405,365 462,365 462,418 268,418 268,365 335,365 335,165 275,188 262,140" fill="${f('#F97316')}"/>`;
    case 'num_2':
      return `<path d="M245 162 C255 95, 325 78, 385 85 C445 92, 488 135, 482 195 C476 252, 405 302, 338 358 L485 358 L485 415 L235 415 L235 368 C312 295, 412 248, 415 190 C418 152, 388 135, 355 135 C322 135, 302 155, 295 182 Z" fill="${f('#9333EA')}"/>`;
    case 'num_5':
    default:
      return `<path d="M262 85 L465 85 L465 145 L322 145 L312 215 C345 198, 405 202, 445 235 C488 272, 488 345, 442 388 C395 428, 305 426, 252 382 L288 332 C325 362, 378 364, 405 338 C425 318, 422 282, 392 268 C362 252, 318 260, 295 278 L248 258 Z" fill="${f('#EC4899')}"/>`;
  }
}

export function getColouringTemplateUri(templateKey: string): string {
  return wrapColourSvg(buildColouringTemplateSvgBody(templateKey, false), '#FFFFFF', '');
}

const REFERENCE_SCENIC_BACKDROP = `
  <defs>
    <linearGradient id="refSky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#93C5FD"/>
      <stop offset="66%" stop-color="#E0F2FE"/>
      <stop offset="100%" stop-color="#DCFCE7"/>
    </linearGradient>
    <linearGradient id="refGrass" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#86EFAC"/>
      <stop offset="100%" stop-color="#22C55E"/>
    </linearGradient>
  </defs>
  <rect width="720" height="500" fill="url(#refSky)"/>
  <ellipse cx="145" cy="118" rx="74" ry="30" fill="#FFFFFF" opacity="0.85"/>
  <ellipse cx="185" cy="108" rx="52" ry="26" fill="#FFFFFF" opacity="0.85"/>
  <ellipse cx="585" cy="128" rx="68" ry="28" fill="#FFFFFF" opacity="0.82"/>
  <path d="M0 365 Q180 320 380 355 T720 345 L720 500 L0 500 Z" fill="url(#refGrass)"/>
  <ellipse cx="105" cy="348" rx="78" ry="42" fill="#4ADE80"/>
  <ellipse cx="622" cy="344" rx="82" ry="46" fill="#4ADE80"/>
  <ellipse cx="586" cy="434" rx="28" ry="12" fill="#94A3B8" stroke="#475569" stroke-width="2"/>
`;

export function getColouringReferenceUri(templateKey: string): string {
  return wrapColourSvg(
    buildColouringTemplateSvgBody(templateKey, true),
    '#E0F2FE',
    REFERENCE_SCENIC_BACKDROP,
  );
}

export function getTraceExampleUri(illKey: string): string {
  const palette: Record<string, { bg: string; icon: string }> = {
    apple: {
      bg: '#FEE2E2',
      icon: `<path d="M80 42 C55 30, 32 54, 40 88 C48 118, 70 124, 80 116 C90 124, 112 118, 120 88 C128 54, 105 30, 80 42 Z" fill="#EF4444" stroke="#991B1B" stroke-width="4"/><rect x="76" y="22" width="8" height="20" rx="3" fill="#78350F"/><path d="M84 26 C104 16, 118 26, 104 38 Z" fill="#22C55E" stroke="#15803D" stroke-width="2"/>`,
    },
    ball: {
      bg: '#DBEAFE',
      icon: `<circle cx="80" cy="76" r="42" fill="#3B82F6" stroke="#1E3A8A" stroke-width="4"/><path d="M44 58 Q80 86 116 58 M44 96 Q80 68 116 96" fill="none" stroke="#FACC15" stroke-width="6"/>`,
    },
    cat: {
      bg: '#FEF3C7',
      icon: `<polygon points="50,55 58,28 74,48" fill="#F97316"/><polygon points="110,55 102,28 86,48" fill="#F97316"/><circle cx="80" cy="78" r="34" fill="#FB923C" stroke="#9A3412" stroke-width="4"/><circle cx="68" cy="74" r="5" fill="#1E293B"/><circle cx="92" cy="74" r="5" fill="#1E293B"/><path d="M72 90 Q80 96 88 90" fill="none" stroke="#1E293B" stroke-width="3"/>`,
    },
    dino: {
      bg: '#DCFCE7',
      icon: `<circle cx="80" cy="72" r="36" fill="#4ADE80" stroke="#166534" stroke-width="4"/><polygon points="52,44 64,28 72,44" fill="#F97316"/><circle cx="68" cy="68" r="6" fill="#0F172A"/><circle cx="94" cy="68" r="6" fill="#0F172A"/><path d="M66 86 Q82 98 96 86" fill="none" stroke="#14532D" stroke-width="4" stroke-linecap="round"/>`,
    },
    star: {
      bg: '#FEF9C3',
      icon: `<polygon points="80,26 94,58 128,62 102,86 110,120 80,102 50,120 58,86 32,62 66,58" fill="#FACC15" stroke="#B45309" stroke-width="4"/>`,
    },
    heart: {
      bg: '#FCE7F3',
      icon: `<path d="M80 118 C40 90, 28 58, 46 42 C60 30, 74 40, 80 50 C86 40, 100 30, 114 42 C132 58, 120 90, 80 118 Z" fill="#EC4899" stroke="#9D174D" stroke-width="4"/>`,
    },
    sun: {
      bg: '#FEF08A',
      icon: `<circle cx="80" cy="76" r="30" fill="#F59E0B" stroke="#B45309" stroke-width="4"/><circle cx="80" cy="76" r="44" fill="none" stroke="#FBBF24" stroke-width="6" stroke-dasharray="10 10"/>`,
    },
    tree: {
      bg: '#DCFCE7',
      icon: `<rect x="70" y="76" width="20" height="46" rx="4" fill="#92400E"/><circle cx="80" cy="56" r="32" fill="#22C55E"/><circle cx="62" cy="70" r="22" fill="#16A34A"/><circle cx="98" cy="70" r="22" fill="#16A34A"/>`,
    },
  };
  const cfg = palette[illKey] || palette.star;
  return svgToDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" width="160" height="146" viewBox="0 0 160 146">
      <rect width="160" height="146" rx="22" fill="${cfg.bg}"/>
      ${cfg.icon}
    </svg>
  `);
}

export function getStorySceneUri(sceneKey: string): string {
  const sky = sceneKey.includes('moon') || sceneKey.includes('bedtime') ? '#1E1B4B' : '#BAE6FD';
  const hills = sceneKey.includes('moon') || sceneKey.includes('bedtime') ? '#312E81' : '#4ADE80';
  const accent =
    sceneKey === 'clever_fox'
      ? `<circle cx="195" cy="175" r="44" fill="#F97316"/><polygon points="165,148 175,112 195,140" fill="#EA580C"/><polygon points="225,148 215,112 195,140" fill="#EA580C"/><circle cx="182" cy="172" r="6" fill="#111827"/><circle cx="208" cy="172" r="6" fill="#111827"/><circle cx="290" cy="108" r="14" fill="#7C3AED"/><circle cx="312" cy="116" r="14" fill="#8B5CF6"/><circle cx="300" cy="134" r="14" fill="#6D28D9"/>`
      : sceneKey === 'brave_lion'
        ? `<circle cx="205" cy="168" r="56" fill="#D97706"/><circle cx="205" cy="168" r="38" fill="#FCD34D"/><circle cx="192" cy="162" r="6" fill="#111827"/><circle cx="218" cy="162" r="6" fill="#111827"/><path d="M192 182 Q205 192 218 182" stroke="#78350F" stroke-width="4" fill="none"/>`
        : sceneKey.includes('moon') || sceneKey.includes('bedtime')
          ? `<circle cx="300" cy="78" r="34" fill="#FEF08A"/><circle cx="314" cy="70" r="30" fill="#1E1B4B"/><polygon points="105,65 109,75 120,75 111,81 114,91 105,85 96,91 99,81 90,75 101,75" fill="#FDE047"/><rect x="115" y="165" width="160" height="72" rx="18" fill="#C084FC" stroke="#6B21A8" stroke-width="4"/><circle cx="165" cy="155" r="34" fill="#4ADE80" stroke="#166534" stroke-width="3"/>`
          : `<ellipse cx="268" cy="186" rx="28" ry="34" fill="#FFFFFF" stroke="#E2E8F0" stroke-width="3"/><ellipse cx="256" cy="136" rx="8" ry="24" fill="#FFFFFF"/><ellipse cx="280" cy="136" rx="8" ry="24" fill="#FFFFFF"/><circle cx="268" cy="182" r="5" fill="#EC4899"/>`;

  return svgToDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" width="380" height="270" viewBox="0 0 380 270">
      <rect width="380" height="270" rx="22" fill="${sky}"/>
      <rect x="0" y="185" width="380" height="85" fill="${hills}"/>
      <circle cx="58" cy="52" r="24" fill="#FDE047" opacity="0.9"/>
      <rect x="24" y="68" width="26" height="135" fill="#78350F" rx="6"/>
      <circle cx="38" cy="65" r="48" fill="#22C55E"/>
      <circle cx="348" cy="70" r="46" fill="#16A34A"/>
      <rect x="336" y="75" width="24" height="128" fill="#78350F" rx="6"/>
      ${accent}
    </svg>
  `);
}

export function getRhymeStageUri(illKey: string): string {
  const lettersBadge =
    illKey === 'counting_song' || illKey === 'ten_dinos'
      ? `<text x="275" y="178" font-size="96" font-weight="900" fill="#F97316" stroke="#FFFFFF" stroke-width="4">1 2 3</text>`
      : illKey === 'rainbow_colours' || illKey === 'paintbox'
        ? `<path d="M195 215 A145 145 0 0 1 485 215" fill="none" stroke="#EF4444" stroke-width="18"/><path d="M215 215 A125 125 0 0 1 465 215" fill="none" stroke="#FACC15" stroke-width="18"/><path d="M235 215 A105 105 0 0 1 445 215" fill="none" stroke="#22C55E" stroke-width="18"/><path d="M255 215 A85 85 0 0 1 425 215" fill="none" stroke="#3B82F6" stroke-width="18"/>`
        : illKey === 'twinkle_star'
          ? `<polygon points="355,48 378,108 442,112 392,150 408,212 355,176 302,212 318,150 268,112 332,108" fill="#FDE047" stroke="#D97706" stroke-width="5"/>`
          : `<text x="242" y="182" font-size="98" font-weight="900" fill="#EF4444" stroke="#FFFFFF" stroke-width="4">A</text><text x="315" y="164" font-size="98" font-weight="900" fill="#FACC15" stroke="#FFFFFF" stroke-width="4">B</text><text x="392" y="184" font-size="98" font-weight="900" fill="#3B82F6" stroke="#FFFFFF" stroke-width="4">C</text>`;

  return svgToDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" width="520" height="290" viewBox="0 0 520 290">
      <defs>
        <linearGradient id="skyR" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#38BDF8"/>
          <stop offset="68%" stop-color="#BAE6FD"/>
          <stop offset="100%" stop-color="#4ADE80"/>
        </linearGradient>
      </defs>
      <rect width="520" height="290" rx="22" fill="url(#skyR)"/>
      <path d="M0 225 Q180 198 340 224 T520 215 L520 290 L0 290 Z" fill="#22C55E"/>
      ${lettersBadge}
      <!-- Floating musical notes -->
      <text x="48" y="72" font-size="34" font-weight="900" fill="#A855F7">♫</text>
      <text x="458" y="74" font-size="34" font-weight="900" fill="#EC4899">♪</text>
      <text x="195" y="56" font-size="26" font-weight="900" fill="#FACC15">★</text>
      <!-- Stacked educational books right corner -->
      <rect x="372" y="218" width="96" height="22" rx="6" fill="#2563EB" stroke="#1E3A8A" stroke-width="2"/>
      <rect x="380" y="196" width="84" height="22" rx="6" fill="#F97316" stroke="#9A3412" stroke-width="2"/>
    </svg>
  `);
}

export function getTraceCategoryArtUri(categoryKey: string): string {
  switch (categoryKey) {
    case 'uppercase':
      return svgToDataUri(`
        <svg xmlns="http://www.w3.org/2000/svg" width="150" height="96" viewBox="0 0 150 96">
          <path d="M22 18 L25 12 L28 18 L34 21 L28 24 L25 30 L22 24 L16 21 Z" fill="#FACC15"/>
          <path d="M122 14 L124 10 L126 14 L130 16 L126 18 L124 22 L122 18 L118 16 Z" fill="#FACC15"/>
          <text x="8" y="76" font-family="Arial Rounded MT Bold, Comic Sans MS, sans-serif" font-size="60" font-weight="900" fill="#EF4444" stroke="#B91C1C" stroke-width="3">A</text>
          <text x="51" y="64" font-family="Arial Rounded MT Bold, Comic Sans MS, sans-serif" font-size="56" font-weight="900" fill="#FACC15" stroke="#B45309" stroke-width="3">B</text>
          <text x="95" y="78" font-family="Arial Rounded MT Bold, Comic Sans MS, sans-serif" font-size="58" font-weight="900" fill="#3B82F6" stroke="#1D4ED8" stroke-width="3">C</text>
          <circle cx="88" cy="24" r="3" fill="#EC4899"/>
          <circle cx="48" cy="80" r="3" fill="#F59E0B"/>
        </svg>
      `);
    case 'lowercase':
      return svgToDataUri(`
        <svg xmlns="http://www.w3.org/2000/svg" width="150" height="96" viewBox="0 0 150 96">
          <circle cx="24" cy="22" r="3" fill="#A855F7"/>
          <path d="M124 16 L126 11 L128 16 L133 18 L128 20 L126 25 L124 20 L119 18 Z" fill="#FACC15"/>
          <text x="10" y="74" font-family="Arial Rounded MT Bold, Comic Sans MS, sans-serif" font-size="58" font-weight="900" fill="#EC4899" stroke="#9D174D" stroke-width="3">a</text>
          <text x="52" y="68" font-family="Arial Rounded MT Bold, Comic Sans MS, sans-serif" font-size="60" font-weight="900" fill="#8B5CF6" stroke="#5B21B6" stroke-width="3">b</text>
          <text x="98" y="76" font-family="Arial Rounded MT Bold, Comic Sans MS, sans-serif" font-size="58" font-weight="900" fill="#F97316" stroke="#9A3412" stroke-width="3">c</text>
        </svg>
      `);
    case 'numbers':
      return svgToDataUri(`
        <svg xmlns="http://www.w3.org/2000/svg" width="150" height="96" viewBox="0 0 150 96">
          <path d="M84 14 L86 9 L88 14 L93 16 L88 18 L86 23 L84 18 L79 16 Z" fill="#FACC15"/>
          <text x="12" y="76" font-family="Arial Rounded MT Bold, Comic Sans MS, sans-serif" font-size="60" font-weight="900" fill="#3B82F6" stroke="#1D4ED8" stroke-width="3">1</text>
          <text x="52" y="74" font-family="Arial Rounded MT Bold, Comic Sans MS, sans-serif" font-size="62" font-weight="900" fill="#EC4899" stroke="#9D174D" stroke-width="3">2</text>
          <text x="96" y="78" font-family="Arial Rounded MT Bold, Comic Sans MS, sans-serif" font-size="60" font-weight="900" fill="#22C55E" stroke="#15803D" stroke-width="3">3</text>
        </svg>
      `);
    case 'shapes':
      return svgToDataUri(`
        <svg xmlns="http://www.w3.org/2000/svg" width="150" height="96" viewBox="0 0 150 96">
          <circle cx="38" cy="28" r="20" fill="#EF4444" stroke="#991B1B" stroke-width="2.5"/>
          <polygon points="104,8 128,46 80,46" fill="#FACC15" stroke="#B45309" stroke-width="2.5" stroke-linejoin="round"/>
          <rect x="20" y="54" width="36" height="34" rx="7" fill="#3B82F6" stroke="#1D4ED8" stroke-width="2.5"/>
          <polygon points="104,52 111,66 126,68 115,78 118,92 104,85 90,92 93,78 82,68 97,66" fill="#A855F7" stroke="#6B21A8" stroke-width="2.5" stroke-linejoin="round"/>
          <circle cx="99" cy="72" r="2" fill="#1E293B"/>
          <circle cx="109" cy="72" r="2" fill="#1E293B"/>
          <path d="M100 78 Q104 82 108 78" fill="none" stroke="#1E293B" stroke-width="1.8" stroke-linecap="round"/>
        </svg>
      `);
    case 'patterns':
      return svgToDataUri(`
        <svg xmlns="http://www.w3.org/2000/svg" width="150" height="96" viewBox="0 0 150 96">
          <rect x="4" y="8" width="142" height="80" rx="14" fill="#FFFFFF" stroke="#DCFCE7" stroke-width="3"/>
          <path d="M16 32 Q30 14 44 32 T72 32 T100 32 T128 32" fill="none" stroke="#EC4899" stroke-width="4" stroke-dasharray="4 4" stroke-linecap="round"/>
          <circle cx="16" cy="32" r="4" fill="#EC4899"/>
          <line x1="16" y1="52" x2="132" y2="52" stroke="#94A3B8" stroke-width="3" stroke-dasharray="6 5" stroke-linecap="round"/>
          <circle cx="16" cy="52" r="4" fill="#64748B"/>
          <path d="M16 74 L36 62 L56 76 L76 62 L96 76 L116 62 L132 74" fill="none" stroke="#3B82F6" stroke-width="4" stroke-dasharray="4 4" stroke-linecap="round" stroke-linejoin="round"/>
          <circle cx="16" cy="74" r="4" fill="#EF4444"/>
        </svg>
      `);
    case 'words':
      return svgToDataUri(`
        <svg xmlns="http://www.w3.org/2000/svg" width="150" height="96" viewBox="0 0 150 96">
          <rect x="4" y="10" width="142" height="76" rx="14" fill="#FFFFFF" stroke="#E2B07E" stroke-width="4"/>
          <text x="12" y="59" font-family="Arial Rounded MT Bold, sans-serif" font-size="34" font-weight="900" fill="none" stroke="#334155" stroke-width="2.2" stroke-dasharray="4 3">CAT</text>
          <polygon points="103,42 108,26 116,38" fill="#F97316"/>
          <polygon points="135,42 130,26 122,38" fill="#F97316"/>
          <circle cx="119" cy="54" r="18" fill="#FDBA74" stroke="#C2410C" stroke-width="2.5"/>
          <circle cx="113" cy="52" r="2.6" fill="#1E293B"/>
          <circle cx="125" cy="52" r="2.6" fill="#1E293B"/>
          <path d="M115 60 Q119 64 123 60" fill="none" stroke="#1E293B" stroke-width="2" stroke-linecap="round"/>
        </svg>
      `);
    default:
      return svgToDataUri(`
        <svg xmlns="http://www.w3.org/2000/svg" width="150" height="96" viewBox="0 0 150 96">
          <text x="14" y="72" font-size="52" font-weight="900" fill="#16A34A" stroke="#14532D" stroke-width="2">அ ஆ</text>
        </svg>
      `);
  }
}

export function getTraceItemDottedThumbUri(
  strokes?: Array<{ label: string; points: [number, number][] }>,
  displayChar?: string,
  accentStroke = '#334155',
): string {
  const validStrokes = (strokes || []).filter((s) => Array.isArray(s.points) && s.points.length >= 2);
  let pathsSvg = '';
  let dotsSvg = '';
  let arrowsSvg = '';

  if (validStrokes.length > 0) {
    validStrokes.forEach((s, idx) => {
      const pts = s.points;
      const d = pts
        .map(([x, y], pi) => `${pi === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`)
        .join(' ');
      pathsSvg += `<path d="${d}" fill="none" stroke="${accentStroke}" stroke-width="5.2" stroke-dasharray="4.2 4.2" stroke-linecap="round" stroke-linejoin="round"/>`;
      const [sx, sy] = pts[0];
      if (idx === 0) {
        dotsSvg += `<circle cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="6" fill="#FFFFFF"/><circle cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="4.8" fill="#EF4444"/>`;
      } else {
        dotsSvg += `<circle cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="3.4" fill="#EF4444"/>`;
      }
      if (pts.length >= 2) {
        const [p1x, p1y] = pts[pts.length - 2];
        const [p2x, p2y] = pts[pts.length - 1];
        const dx = p2x - p1x;
        const dy = p2y - p1y;
        const len = Math.hypot(dx, dy);
        if (len > 0.5) {
          const ux = dx / len;
          const uy = dy / len;
          const px = -uy;
          const py = ux;
          const tipX = p2x + ux * 2.5;
          const tipY = p2y + uy * 2.5;
          const b1X = p2x - ux * 5 + px * 3.8;
          const b1Y = p2y - uy * 5 + py * 3.8;
          const b2X = p2x - ux * 5 - px * 3.8;
          const b2Y = p2y - uy * 5 - py * 3.8;
          arrowsSvg += `<polygon points="${tipX.toFixed(1)},${tipY.toFixed(1)} ${b1X.toFixed(1)},${b1Y.toFixed(1)} ${b2X.toFixed(1)},${b2Y.toFixed(1)}" fill="#334155"/>`;
        }
      }
    });
  } else {
    const label = (displayChar || '?').replace(/&/g, '&amp;').replace(/</g, '&lt;').slice(0, 6);
    const fontSize = label.length >= 3 ? 28 : label.length === 2 ? 40 : 56;
    pathsSvg = `<text x="50" y="${50 + Math.round(fontSize * 0.34)}" text-anchor="middle" font-family="Arial Rounded MT Bold, sans-serif" font-size="${fontSize}" font-weight="900" fill="none" stroke="${accentStroke}" stroke-width="2.4" stroke-dasharray="3.8 2.8">${label}</text>`;
    dotsSvg = `<circle cx="32" cy="24" r="4.5" fill="#EF4444"/>`;
  }

  return svgToDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" width="110" height="110" viewBox="0 0 100 100">
      <rect width="100" height="100" rx="16" fill="#FFFFFF"/>
      ${pathsSvg}
      ${arrowsSvg}
      ${dotsSvg}
    </svg>
  `);
}
