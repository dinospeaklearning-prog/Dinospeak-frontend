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
        <!-- Grass tufts -->
        <path d="M126 392 L106 346 L138 368 L148 334 L164 366 L192 344 L178 392 Z" fill="${f('#16A34A')}"/>
        <path d="M510 394 L490 348 L522 370 L532 336 L548 368 L576 346 L562 394 Z" fill="${f('#16A34A')}"/>
        <!-- Orange & Yellow back/head spikes -->
        <path d="M350 74 C368 46, 408 54, 408 88 Z" fill="${f('#F97316')}"/>
        <path d="M298 106 C302 72, 342 68, 355 102 Z" fill="${f('#F97316')}"/>
        <path d="M268 154 C262 122, 298 112, 316 142 Z" fill="${f('#FACC15')}"/>
        <path d="M240 226 C226 198, 255 182, 280 205 Z" fill="${f('#F97316')}"/>
        <path d="M196 286 C176 264, 202 246, 232 268 Z" fill="${f('#FACC15')}"/>
        <!-- Cute Happy Baby Dino full body -->
        <path d="M148 272 C175 352, 252 372, 305 344 C312 382, 342 396, 376 396 L376 416 C376 426, 422 426, 422 416 L422 396 C444 396, 456 382, 464 374 L464 416 C464 426, 506 426, 506 416 L506 346 C512 308, 492 264, 462 238 C520 242, 574 202, 566 142 C558 84, 476 62, 412 88 C360 110, 338 164, 308 214 C268 276, 194 294, 148 272 Z" fill="${f('#4ADE80')}"/>
        <!-- Belly & spots -->
        <path d="M388 242 C438 250, 460 304, 444 360 C412 378, 362 368, 354 316 C348 276, 364 246, 388 242 Z" fill="${f('#FEF08A')}"/>
        <ellipse cx="268" cy="296" rx="18" ry="12" transform="rotate(-14 268 296)" fill="${f('#16A34A')}"/>
        <ellipse cx="308" cy="284" rx="16" ry="11" transform="rotate(-10 308 284)" fill="${f('#16A34A')}"/>
        <ellipse cx="232" cy="308" rx="14" ry="9" transform="rotate(-18 232 308)" fill="${f('#16A34A')}"/>
        <circle cx="468" cy="144" r="24" fill="#111827"/>
        <circle cx="461" cy="136" r="8" fill="#FFFFFF" stroke="none"/>
        <circle cx="477" cy="152" r="4" fill="#FFFFFF" stroke="none"/>
        <circle cx="525" cy="156" r="4" fill="#111827" stroke="none"/>
        <ellipse cx="522" cy="175" rx="12" ry="7" fill="${f('#FDA4AF')}" stroke="none"/>
        <path d="M476 184 Q514 222 544 186 Q512 198 476 184 Z" fill="${f('#FB7185')}"/>
      `;
    case 'dino_stego':
      return `
        <!-- Grass tuft -->
        <path d="M135 408 L120 374 L144 388 L155 362 L168 388 L190 374 L178 408 Z" fill="${f('#22C55E')}"/>
        <!-- Stegosaurus Tail Spikes -->
        <path d="M120 278 L86 244 L144 266 Z" fill="${f('#F97316')}"/>
        <path d="M106 300 L72 282 L126 292 Z" fill="${f('#FACC15')}"/>
        <!-- 6 Rounded Iconic Back Plates -->
        <path d="M188 265 C180 218, 224 205, 240 248 Z" fill="${f('#F97316')}"/>
        <path d="M236 240 C225 180, 278 164, 294 218 Z" fill="${f('#FACC15')}"/>
        <path d="M292 214 C284 138, 352 126, 364 198 Z" fill="${f('#F97316')}"/>
        <path d="M362 200 C362 128, 428 128, 424 198 Z" fill="${f('#FACC15')}"/>
        <path d="M422 206 C432 146, 488 156, 478 218 Z" fill="${f('#F97316')}"/>
        <path d="M476 226 C488 178, 534 190, 520 244 Z" fill="${f('#FACC15')}"/>
        <!-- Cute Curved Stegosaurus Body + Head + Tail + 4 Legs -->
        <path d="M104 304 C155 270, 225 196, 358 192 C448 190, 514 236, 540 242 C574 226, 616 244, 614 282 C612 318, 566 330, 524 316 C512 332, 496 340, 480 344 L480 402 C480 412, 434 412, 434 402 L434 348 L392 348 L392 402 C392 412, 348 412, 348 402 L348 348 L294 348 L294 402 C294 412, 248 412, 248 402 L248 344 C184 346, 128 332, 104 304 Z" fill="${f('#84CC16')}"/>
        <!-- Belly & Cute Dino Spots -->
        <path d="M310 344 C338 308, 418 308, 444 344 Z" fill="${f('#FEF08A')}"/>
        <circle cx="315" cy="256" r="16" fill="${f('#16A34A')}"/>
        <circle cx="372" cy="242" r="20" fill="${f('#16A34A')}"/>
        <circle cx="430" cy="258" r="15" fill="${f('#16A34A')}"/>
        <circle cx="264" cy="280" r="12" fill="${f('#16A34A')}"/>
        <!-- Expressive Face -->
        <circle cx="566" cy="264" r="16" fill="#111827"/>
        <circle cx="561" cy="259" r="5" fill="#FFFFFF" stroke="none"/>
        <circle cx="596" cy="272" r="3.5" fill="#111827" stroke="none"/>
        <path d="M548 292 Q578 310 598 292" fill="none"/>
      `;
    case 'animal_elephant':
      return `
        <!-- Sunny Grass Underfoot -->
        <ellipse cx="360" cy="414" rx="205" ry="22" fill="${f('#86EFAC')}"/>
        <!-- Cute Grey Tail -->
        <path d="M210 264 C162 272, 152 325, 174 344" fill="none"/>
        <ellipse cx="174" cy="348" rx="14" ry="10" fill="${f('#64748B')}"/>
        <!-- Big Back Floppy Ear -->
        <ellipse cx="288" cy="184" rx="68" ry="86" transform="rotate(-12 288 184)" fill="${f('#94A3B8')}"/>
        <ellipse cx="290" cy="188" rx="44" ry="60" transform="rotate(-12 290 188)" fill="${f('#F9A8D4')}"/>
        <!-- Full Body & 4 Chunky Legs -->
        <path d="M206 276 C204 205, 272 172, 344 186 L344 198 C355 120, 468 106, 502 182 C518 220, 508 265, 488 286 C480 342, 468 408, 434 408 L404 408 L404 352 L364 352 L364 408 L330 408 L330 348 L292 348 L292 408 L254 408 L254 344 C224 338, 206 312, 206 276 Z" fill="${f('#CBD5E1')}"/>
        <!-- Front Floppy Ear -->
        <ellipse cx="372" cy="188" rx="64" ry="80" transform="rotate(8 372 188)" fill="${f('#94A3B8')}"/>
        <ellipse cx="372" cy="192" rx="40" ry="54" transform="rotate(8 372 192)" fill="${f('#F9A8D4')}"/>
        <!-- Raised Playful Trunk -->
        <path d="M474 218 C525 232, 566 206, 560 162 C556 144, 530 148, 532 168 C534 188, 506 196, 472 188" fill="${f('#CBD5E1')}"/>
        <!-- Cute Eyes, Cheeks, Smile & Toenails -->
        <circle cx="456" cy="176" r="16" fill="#111827"/>
        <circle cx="452" cy="171" r="5.5" fill="#FFFFFF" stroke="none"/>
        <ellipse cx="446" cy="204" rx="12" ry="7" fill="${f('#FDA4AF')}" stroke="none"/>
        <path d="M454 228 Q476 244 494 226" fill="none"/>
        <path d="M260 408 A10 10 0 0 1 280 408 M334 408 A10 10 0 0 1 354 408 M408 408 A10 10 0 0 1 428 408" fill="${f('#FFFFFF')}"/>
      `;
    case 'animal_lion':
      return `
        <!-- Tufted Tail -->
        <path d="M428 368 C504 378, 540 315, 504 270" fill="none"/>
        <path d="M490 264 C504 236, 538 250, 522 282 C508 292, 490 282, 490 264 Z" fill="${f('#B45309')}"/>
        <!-- Sitting Lion Body & Paws -->
        <ellipse cx="360" cy="346" rx="88" ry="86" fill="${f('#FBBF24')}"/>
        <ellipse cx="360" cy="356" rx="52" ry="58" fill="${f('#FEF3C7')}"/>
        <ellipse cx="316" cy="414" rx="34" ry="20" fill="${f('#F59E0B')}"/>
        <ellipse cx="404" cy="414" rx="34" ry="20" fill="${f('#F59E0B')}"/>
        <!-- Fluffy Scalloped Mane -->
        <path d="M360 72 C392 72, 412 88, 434 94 C458 100, 476 126, 482 152 C502 174, 496 208, 480 232 C478 264, 452 284, 424 294 C402 316, 368 318, 360 318 C352 318, 318 316, 296 294 C268 284, 242 264, 240 232 C224 208, 218 174, 238 152 C244 126, 262 100, 286 94 C308 88, 328 72, 360 72 Z" fill="${f('#D97706')}"/>
        <!-- Round Lion Ears -->
        <circle cx="280" cy="128" r="24" fill="${f('#FBBF24')}"/>
        <circle cx="440" cy="128" r="24" fill="${f('#FBBF24')}"/>
        <!-- Cute Face -->
        <circle cx="360" cy="196" r="82" fill="${f('#FDE68A')}"/>
        <circle cx="326" cy="182" r="16" fill="#111827"/>
        <circle cx="321" cy="177" r="5.5" fill="#FFFFFF" stroke="none"/>
        <circle cx="394" cy="182" r="16" fill="#111827"/>
        <circle cx="389" cy="177" r="5.5" fill="#FFFFFF" stroke="none"/>
        <ellipse cx="304" cy="212" rx="12" ry="7" fill="${f('#FDA4AF')}" stroke="none"/>
        <ellipse cx="416" cy="212" rx="12" ry="7" fill="${f('#FDA4AF')}" stroke="none"/>
        <path d="M342 212 Q360 202 378 212 L360 232 Z" fill="${f('#9A3412')}"/>
        <path d="M330 240 Q345 256 360 238 Q375 256 390 240" fill="none"/>
      `;
    case 'animal_cat':
      return `
        <!-- Curled Kitty Tail -->
        <path d="M432 378 C516 392, 548 308, 500 264 C478 244, 456 266, 474 288 C496 312, 468 352, 428 344" fill="${f('#FB923C')}"/>
        <!-- Cute Sitting Body & Paws -->
        <path d="M276 312 C264 248, 304 226, 360 226 C416 226, 456 248, 444 312 C448 366, 434 414, 398 416 L322 416 C286 414, 272 366, 276 312 Z" fill="${f('#FDBA74')}"/>
        <ellipse cx="360" cy="340" rx="46" ry="54" fill="${f('#FEF3C7')}"/>
        <ellipse cx="322" cy="408" rx="28" ry="18" fill="${f('#FFFFFF')}"/>
        <ellipse cx="398" cy="408" rx="28" ry="18" fill="${f('#FFFFFF')}"/>
        <!-- Collar & Golden Bell -->
        <path d="M294 256 Q360 278 426 256 L422 276 Q360 296 298 276 Z" fill="${f('#EC4899')}"/>
        <circle cx="360" cy="286" r="14" fill="${f('#FACC15')}"/>
        <!-- Pointed Ears + Inner Pink Ears -->
        <polygon points="274,154 286,74 340,126" fill="${f('#FB923C')}"/>
        <polygon points="446,154 434,74 380,126" fill="${f('#FB923C')}"/>
        <polygon points="288,142 296,94 328,124" fill="${f('#F9A8D4')}"/>
        <polygon points="432,142 424,94 392,124" fill="${f('#F9A8D4')}"/>
        <!-- Cute Kitty Head -->
        <ellipse cx="360" cy="182" rx="92" ry="78" fill="${f('#FDBA74')}"/>
        <circle cx="324" cy="172" r="15" fill="#111827"/>
        <circle cx="319" cy="167" r="5" fill="#FFFFFF" stroke="none"/>
        <circle cx="396" cy="172" r="15" fill="#111827"/>
        <circle cx="391" cy="167" r="5" fill="#FFFFFF" stroke="none"/>
        <polygon points="348,196 372,196 360,210" fill="${f('#EC4899')}"/>
        <path d="M336 218 Q348 232 360 214 Q372 232 384 218" fill="none"/>
        <line x1="238" y1="184" x2="294" y2="194"/>
        <line x1="236" y1="210" x2="294" y2="208"/>
        <line x1="482" y1="184" x2="426" y2="194"/>
        <line x1="484" y1="210" x2="426" y2="208"/>
      `;
    case 'dino_bronto':
      return `
        <!-- Leafy Branch at Top Right -->
        <path d="M558 148 C595 112, 648 118, 636 164 C606 184, 572 172, 558 148 Z" fill="${f('#22C55E')}"/>
        <path d="M578 124 C608 78, 658 84, 650 124 C624 142, 594 134, 578 124 Z" fill="${f('#4ADE80')}"/>
        <!-- Long-Neck Cute Bronto -->
        <path d="M168 352 C216 322, 248 242, 326 244 C382 246, 412 194, 434 114 C446 68, 514 64, 536 96 C552 122, 524 156, 488 154 C462 224, 462 300, 444 352 L444 416 L402 416 L402 362 L364 362 L364 416 L324 416 L324 360 L282 360 L282 416 L244 416 L244 358 C210 364, 182 364, 168 352 Z" fill="${f('#60A5FA')}"/>
        <path d="M312 356 C332 312, 398 312, 418 356 Z" fill="${f('#FEF08A')}"/>
        <circle cx="298" cy="292" r="16" fill="${f('#2563EB')}"/>
        <circle cx="344" cy="284" r="18" fill="${f('#2563EB')}"/>
        <circle cx="386" cy="300" r="13" fill="${f('#2563EB')}"/>
        <circle cx="496" cy="106" r="14" fill="#111827"/>
        <circle cx="492" cy="101" r="4.5" fill="#FFFFFF" stroke="none"/>
        <path d="M498 132 Q518 144 532 128" fill="none"/>
      `;
    case 'bird_owl':
      return `
        <!-- Tree Branch + Leaves -->
        <rect x="135" y="394" width="450" height="24" rx="12" fill="${f('#92400E')}"/>
        <path d="M518 394 C548 352, 594 354, 588 394 Z" fill="${f('#22C55E')}"/>
        <!-- Ear Tufts -->
        <polygon points="264,138 232,78 308,118" fill="${f('#7E22CE')}"/>
        <polygon points="456,138 488,78 412,118" fill="${f('#7E22CE')}"/>
        <!-- Plump Owl Body -->
        <ellipse cx="360" cy="252" rx="116" ry="142" fill="${f('#A855F7')}"/>
        <!-- Scalloped Cream Belly -->
        <ellipse cx="360" cy="312" rx="74" ry="74" fill="${f('#FEF3C7')}"/>
        <!-- Left & Right Folded Wings -->
        <path d="M244 220 C206 278, 220 356, 266 368 C274 316, 264 256, 244 220 Z" fill="${f('#7E22CE')}"/>
        <path d="M476 220 C514 278, 500 356, 454 368 C446 316, 456 256, 476 220 Z" fill="${f('#7E22CE')}"/>
        <!-- Big Owl Eye Circles -->
        <circle cx="312" cy="186" r="46" fill="#FFFFFF"/>
        <circle cx="408" cy="186" r="46" fill="#FFFFFF"/>
        <circle cx="314" cy="188" r="18" fill="#111827"/>
        <circle cx="308" cy="182" r="6" fill="#FFFFFF" stroke="none"/>
        <circle cx="406" cy="188" r="18" fill="#111827"/>
        <circle cx="400" cy="182" r="6" fill="#FFFFFF" stroke="none"/>
        <polygon points="342,216 378,216 360,254" fill="${f('#F97316')}"/>
        <!-- Claws gripping branch -->
        <path d="M312 394 L302 414 M324 394 L324 416 M396 394 L396 416 M408 394 L418 414" fill="none"/>
      `;
    case 'bird_parrot':
      return `
        <!-- Wooden Perch + Tropical Leaf -->
        <rect x="175" y="368" width="370" height="22" rx="11" fill="${f('#92400E')}"/>
        <!-- Crest Feathers -->
        <path d="M342 104 C332 62, 362 56, 372 96 Z" fill="${f('#EF4444')}"/>
        <path d="M368 100 C376 62, 404 68, 392 104 Z" fill="${f('#FACC15')}"/>
        <!-- Spread Colourful Tail Feathers -->
        <polygon points="300,342 254,444 292,450 326,356" fill="${f('#3B82F6')}"/>
        <polygon points="326,352 298,454 338,454 352,356" fill="${f('#EF4444')}"/>
        <!-- Body + Head -->
        <path d="M290 162 C298 96, 408 92, 422 162 C448 232, 434 328, 354 366 C284 352, 266 254, 290 162 Z" fill="${f('#22C55E')}"/>
        <!-- Bright Wing & Belly -->
        <ellipse cx="320" cy="264" rx="44" ry="72" transform="rotate(-10 320 264)" fill="${f('#38BDF8')}"/>
        <ellipse cx="394" cy="252" rx="28" ry="56" fill="${f('#FACC15')}"/>
        <!-- Curved Parrot Beak & Cheek Patch -->
        <ellipse cx="386" cy="146" rx="28" ry="22" fill="#FFFFFF"/>
        <circle cx="384" cy="144" r="10" fill="#111827"/>
        <path d="M412 130 C464 128, 472 178, 420 186 C420 164, 416 146, 412 130 Z" fill="${f('#F97316')}"/>
      `;
    case 'bird_duck':
      return `
        <!-- Gentle Pond Water Base -->
        <path d="M126 364 Q240 342 360 364 T594 364 L594 422 L126 422 Z" fill="${f('#BAE6FD')}"/>
        <!-- Cute Swimming Duckling Body -->
        <path d="M214 276 C210 226, 286 210, 358 234 C378 214, 386 198, 386 175 C386 122, 476 116, 494 168 C504 202, 476 232, 448 242 C466 286, 444 352, 344 362 C254 368, 218 328, 214 276 Z" fill="${f('#FDE047')}"/>
        <!-- Folded Duck Wing -->
        <ellipse cx="322" cy="288" rx="68" ry="38" fill="${f('#FACC15')}"/>
        <!-- Orange Beak + Expressive Eye -->
        <path d="M492 162 L554 176 C560 186, 544 202, 488 196 Z" fill="${f('#F97316')}"/>
        <circle cx="446" cy="160" r="14" fill="#111827"/>
        <circle cx="442" cy="156" r="4.5" fill="#FFFFFF" stroke="none"/>
      `;
    case 'fruit_apple':
      return `
        <rect x="346" y="76" width="26" height="80" rx="10" fill="${f('#92400E')}"/>
        <path d="M372 106 C432 64, 496 86, 462 138 C428 160, 384 146, 372 106 Z" fill="${f('#22C55E')}"/>
        <path d="M360 148 C258 106, 178 190, 206 308 C230 402, 314 426, 360 400 C406 426, 490 402, 514 308 C542 190, 462 106, 360 148 Z" fill="${f('#EF4444')}"/>
        <!-- Cute Apple Shine Highlight + Smile -->
        <ellipse cx="268" cy="222" rx="22" ry="42" transform="rotate(-18 268 222)" fill="${f('#FCA5A5')}"/>
        <circle cx="324" cy="264" r="12" fill="#111827"/>
        <circle cx="396" cy="264" r="12" fill="#111827"/>
        <path d="M336 304 Q360 326 384 304" fill="none"/>
      `;
    case 'fruit_mango':
      return `
        <rect x="386" y="64" width="22" height="54" rx="8" fill="${f('#92400E')}"/>
        <path d="M408 88 C472 62, 522 96, 474 136 C442 146, 414 124, 408 88 Z" fill="${f('#22C55E')}"/>
        <path d="M398 112 C278 112, 214 232, 246 340 C276 424, 396 442, 462 372 C532 296, 512 146, 398 112 Z" fill="${f('#FACC15')}"/>
        <ellipse cx="324" cy="212" rx="22" ry="44" transform="rotate(18 324 212)" fill="${f('#FEF08A')}"/>
        <circle cx="348" cy="252" r="11" fill="#111827"/>
        <circle cx="408" cy="252" r="11" fill="#111827"/>
        <path d="M358 288 Q378 308 398 288" fill="none"/>
      `;
    case 'fruit_pineapple':
      return `
        <polygon points="360,44 324,154 396,154" fill="${f('#16A34A')}"/>
        <polygon points="270,74 314,162 348,144" fill="${f('#22C55E')}"/>
        <polygon points="450,74 406,162 372,144" fill="${f('#22C55E')}"/>
        <ellipse cx="360" cy="300" rx="114" ry="142" fill="${f('#F59E0B')}"/>
        <!-- Crisp Diamond Criss-Cross Lines + Cute Face -->
        <line x1="278" y1="215" x2="442" y2="385"/>
        <line x1="262" y1="275" x2="395" y2="418"/>
        <line x1="325" y1="182" x2="458" y2="325"/>
        <line x1="442" y1="215" x2="278" y2="385"/>
        <line x1="395" y1="182" x2="262" y2="325"/>
        <line x1="458" y1="275" x2="325" y2="418"/>
      `;
    case 'flower_sunflower':
      return `
        <rect x="346" y="294" width="28" height="162" rx="10" fill="${f('#16A34A')}"/>
        <path d="M374 374 C432 344, 484 364, 464 404 C430 416, 392 400, 374 374 Z" fill="${f('#22C55E')}"/>
        <path d="M346 392 C288 362, 236 382, 256 422 C290 434, 328 418, 346 392 Z" fill="${f('#22C55E')}"/>
        <!-- 10 Individual Sunflower Petals around Center -->
        <ellipse cx="360" cy="74" rx="28" ry="52" fill="${f('#FACC15')}"/>
        <ellipse cx="360" cy="296" rx="28" ry="52" fill="${f('#FACC15')}"/>
        <ellipse cx="248" cy="185" rx="52" ry="28" fill="${f('#FACC15')}"/>
        <ellipse cx="472" cy="185" rx="52" ry="28" fill="${f('#FACC15')}"/>
        <ellipse cx="282" cy="108" rx="44" ry="26" transform="rotate(42 282 108)" fill="${f('#FDE047')}"/>
        <ellipse cx="438" cy="108" rx="44" ry="26" transform="rotate(-42 438 108)" fill="${f('#FDE047')}"/>
        <ellipse cx="282" cy="262" rx="44" ry="26" transform="rotate(-42 282 262)" fill="${f('#FDE047')}"/>
        <ellipse cx="438" cy="262" rx="44" ry="26" transform="rotate(42 438 262)" fill="${f('#FDE047')}"/>
        <!-- Happy Brown Flower Center -->
        <circle cx="360" cy="185" r="76" fill="${f('#92400E')}"/>
        <circle cx="332" cy="174" r="10" fill="#111827"/>
        <circle cx="388" cy="174" r="10" fill="#111827"/>
        <path d="M336 206 Q360 226 384 206" fill="none" stroke="#FDE047"/>
      `;
    case 'flower_lotus':
      return `
        <ellipse cx="360" cy="368" rx="212" ry="44" fill="${f('#22C55E')}"/>
        <path d="M324 334 C208 320, 168 232, 206 178 C264 204, 304 268, 324 334 Z" fill="${f('#F9A8D4')}"/>
        <path d="M396 334 C512 320, 552 232, 514 178 C456 204, 416 268, 396 334 Z" fill="${f('#F9A8D4')}"/>
        <path d="M338 332 C256 292, 224 192, 268 128 C314 172, 334 256, 338 332 Z" fill="${f('#F472B6')}"/>
        <path d="M382 332 C464 292, 496 192, 452 128 C406 172, 386 256, 382 332 Z" fill="${f('#F472B6')}"/>
        <path d="M360 88 C418 164, 418 278, 360 338 C302 278, 302 164, 360 88 Z" fill="${f('#EC4899')}"/>
      `;
    case 'flower_rose':
      return `
        <rect x="348" y="294" width="24" height="162" rx="8" fill="${f('#16A34A')}"/>
        <path d="M372 368 C432 338, 482 362, 458 402 C424 414, 388 396, 372 368 Z" fill="${f('#22C55E')}"/>
        <path d="M348 392 C288 362, 238 386, 262 426 C296 438, 332 420, 348 392 Z" fill="${f('#22C55E')}"/>
        <!-- Outer Scalloped Petals -->
        <ellipse cx="300" cy="196" rx="74" ry="86" fill="${f('#EF4444')}"/>
        <ellipse cx="420" cy="196" rx="74" ry="86" fill="${f('#EF4444')}"/>
        <ellipse cx="360" cy="148" rx="82" ry="72" fill="${f('#F87171')}"/>
        <circle cx="360" cy="204" r="88" fill="${f('#DC2626')}"/>
        <path d="M360 202 C376 186, 396 202, 384 222 C366 244, 326 232, 326 196 C326 154, 384 146, 408 182" fill="none"/>
      `;
    case 'nature_tree':
      return `
        <!-- Sun in Corner -->
        <circle cx="144" cy="96" r="44" fill="${f('#FACC15')}"/>
        <!-- Sturdy Trunk + Root Flare -->
        <path d="M294 422 L322 252 L398 252 L426 422 Z" fill="${f('#92400E')}"/>
        <circle cx="360" cy="316" r="26" fill="${f('#451A03')}"/>
        <!-- Fluffy Scalloped Leafy Crown -->
        <circle cx="268" cy="212" r="78" fill="${f('#16A34A')}"/>
        <circle cx="452" cy="212" r="78" fill="${f('#16A34A')}"/>
        <circle cx="360" cy="162" r="102" fill="${f('#22C55E')}"/>
        <circle cx="308" cy="134" r="18" fill="${f('#EF4444')}"/>
        <circle cx="424" cy="182" r="18" fill="${f('#EF4444')}"/>
        <circle cx="256" cy="224" r="16" fill="${f('#F97316')}"/>
      `;
    case 'nature_rainbow':
      return `
        <path d="M120 342 A240 218 0 0 1 600 342" fill="${f('#EF4444')}"/>
        <path d="M164 342 A196 176 0 0 1 556 342" fill="${f('#F97316')}"/>
        <path d="M208 342 A152 136 0 0 1 512 342" fill="${f('#FACC15')}"/>
        <path d="M252 342 A108 98 0 0 1 468 342" fill="${f('#22C55E')}"/>
        <path d="M294 342 A66 60 0 0 1 426 342" fill="${f('#3B82F6')}"/>
        <!-- Fluffy Scalloped Clouds -->
        <path d="M100 374 C76 374, 72 332, 108 326 C122 292, 184 294, 198 326 C228 328, 228 374, 196 374 Z" fill="${f('#E0F2FE')}"/>
        <path d="M518 374 C486 374, 484 328, 514 326 C528 292, 592 292, 606 326 C640 330, 636 374, 608 374 Z" fill="${f('#E0F2FE')}"/>
      `;
    case 'nature_butterfly':
      return `
        <!-- Antennae -->
        <path d="M348 158 Q318 96 292 104" fill="none"/>
        <path d="M372 158 Q402 96 428 104" fill="none"/>
        <circle cx="292" cy="104" r="10" fill="${f('#A855F7')}"/>
        <circle cx="428" cy="104" r="10" fill="${f('#A855F7')}"/>
        <!-- Upper & Lower Symmetrical Wings -->
        <path d="M342 214 C216 96, 108 156, 160 264 C188 318, 286 290, 342 268 Z" fill="${f('#EC4899')}"/>
        <path d="M378 214 C504 96, 612 156, 560 264 C532 318, 434 290, 378 268 Z" fill="${f('#EC4899')}"/>
        <path d="M342 272 C224 292, 178 404, 266 422 C318 430, 340 344, 342 272 Z" fill="${f('#FACC15')}"/>
        <path d="M378 272 C496 292, 542 404, 454 422 C402 430, 380 344, 378 272 Z" fill="${f('#FACC15')}"/>
        <!-- Decorative Wing Dots -->
        <circle cx="232" cy="210" r="30" fill="${f('#38BDF8')}"/>
        <circle cx="488" cy="210" r="30" fill="${f('#38BDF8')}"/>
        <circle cx="268" cy="356" r="22" fill="${f('#A855F7')}"/>
        <circle cx="452" cy="356" r="22" fill="${f('#A855F7')}"/>
        <!-- Body + Cute Head -->
        <ellipse cx="360" cy="284" rx="22" ry="96" fill="${f('#7C3AED')}"/>
        <circle cx="360" cy="176" r="30" fill="${f('#A855F7')}"/>
        <circle cx="350" cy="170" r="5" fill="#111827"/>
        <circle cx="370" cy="170" r="5" fill="#111827"/>
      `;
    case 'vehicle_car':
      return `
        <!-- School Bus Body -->
        <path d="M138 148 C138 120, 166 106, 206 106 L510 106 C552 106, 584 148, 594 236 L594 348 L126 348 L126 236 Z" fill="${f('#FACC15')}"/>
        <rect x="172" y="136" width="98" height="82" rx="14" fill="${f('#BAE6FD')}"/>
        <rect x="292" y="136" width="98" height="82" rx="14" fill="${f('#BAE6FD')}"/>
        <rect x="412" y="136" width="112" height="82" rx="14" fill="${f('#BAE6FD')}"/>
        <rect x="126" y="252" width="468" height="28" fill="${f('#F97316')}"/>
        <circle cx="578" cy="286" r="18" fill="${f('#EF4444')}"/>
        <!-- Wheels -->
        <circle cx="242" cy="356" r="54" fill="${f('#334155')}"/>
        <circle cx="242" cy="356" r="24" fill="${f('#CBD5E1')}"/>
        <circle cx="484" cy="356" r="54" fill="${f('#334155')}"/>
        <circle cx="484" cy="356" r="24" fill="${f('#CBD5E1')}"/>
      `;
    case 'vehicle_boat':
      return `
        <rect x="336" y="66" width="16" height="238" rx="6" fill="${f('#92400E')}"/>
        <polygon points="352,78 524,274 352,274" fill="${f('#F97316')}"/>
        <polygon points="336,112 204,274 336,274" fill="${f('#FACC15')}"/>
        <polygon points="154,296 566,296 502,386 218,386" fill="${f('#3B82F6')}"/>
        <circle cx="300" cy="340" r="16" fill="#FFFFFF"/>
        <circle cx="360" cy="340" r="16" fill="#FFFFFF"/>
        <circle cx="420" cy="340" r="16" fill="#FFFFFF"/>
        <path d="M98 416 Q230 388 360 416 T622 416" fill="none"/>
      `;
    case 'vehicle_rocket':
      return `
        <!-- Stars in Background -->
        <polygon points="172,118 182,140 206,144 188,160 192,184 172,172 152,184 156,160 138,144 162,140" fill="${f('#FACC15')}"/>
        <circle cx="566" cy="144" r="38" fill="${f('#A855F7')}"/>
        <!-- Rocket Body + Nose + Fins + Exhaust -->
        <polygon points="312,272 240,378 320,352" fill="${f('#3B82F6')}"/>
        <polygon points="408,272 480,378 400,352" fill="${f('#3B82F6')}"/>
        <path d="M360 58 C432 142, 434 292, 404 362 L316 362 C286 292, 288 142, 360 58 Z" fill="${f('#F8FAFC')}"/>
        <path d="M360 58 C398 104, 412 146, 414 166 L306 166 C308 146, 322 104, 360 58 Z" fill="${f('#EF4444')}"/>
        <circle cx="360" cy="242" r="42" fill="${f('#38BDF8')}"/>
        <polygon points="332,362 388,362 360,444" fill="${f('#F97316')}"/>
      `;
    case 'shape_castle':
      return `
        <rect x="208" y="200" width="304" height="222" rx="6" fill="${f('#FDE68A')}"/>
        <rect x="138" y="156" width="84" height="266" fill="${f('#FDBA74')}"/>
        <rect x="498" y="156" width="84" height="266" fill="${f('#FDBA74')}"/>
        <polygon points="128,156 180,76 232,156" fill="${f('#EF4444')}"/>
        <polygon points="488,156 540,76 592,156" fill="${f('#EF4444')}"/>
        <polygon points="304,200 360,104 416,200" fill="${f('#9333EA')}"/>
        <path d="M314 422 L314 328 A46 46 0 0 1 406 328 L406 422 Z" fill="${f('#92400E')}"/>
        <rect x="164" y="220" width="32" height="48" rx="16" fill="${f('#BAE6FD')}"/>
        <rect x="524" y="220" width="32" height="48" rx="16" fill="${f('#BAE6FD')}"/>
      `;
    case 'shape_mandala':
      return `
        <circle cx="360" cy="250" r="190" fill="${f('#DBEAFE')}"/>
        <circle cx="360" cy="250" r="144" fill="${f('#FDE68A')}"/>
        <polygon points="360,64 408,192 544,192 434,274 474,404 360,324 246,404 286,274 176,192 312,192" fill="${f('#EC4899')}"/>
        <circle cx="360" cy="250" r="64" fill="${f('#4ADE80')}"/>
        <circle cx="360" cy="250" r="28" fill="${f('#F97316')}"/>
      `;
    case 'shape_robot':
      return `
        <line x1="360" y1="62" x2="360" y2="96"/>
        <circle cx="360" cy="54" r="14" fill="${f('#EF4444')}"/>
        <rect x="278" y="96" width="164" height="114" rx="22" fill="${f('#93C5FD')}"/>
        <circle cx="324" cy="144" r="18" fill="${f('#FACC15')}"/>
        <circle cx="396" cy="144" r="18" fill="${f('#FACC15')}"/>
        <rect x="326" y="178" width="68" height="16" rx="8" fill="#FFFFFF"/>
        <rect x="248" y="222" width="224" height="148" rx="20" fill="${f('#60A5FA')}"/>
        <rect x="292" y="252" width="136" height="68" rx="12" fill="${f('#4ADE80')}"/>
        <rect x="196" y="236" width="44" height="106" rx="16" fill="${f('#F97316')}"/>
        <rect x="480" y="236" width="44" height="106" rx="16" fill="${f('#F97316')}"/>
        <rect x="282" y="370" width="52" height="68" rx="10" fill="${f('#3B82F6')}"/>
        <rect x="386" y="370" width="52" height="68" rx="10" fill="${f('#3B82F6')}"/>
      `;
    case 'alpha_a':
      return `
        <!-- Block Letter A + Companion Apple -->
        <polygon points="274,82 126,414 196,414 226,336 322,336 352,414 422,414" fill="${f('#3B82F6')}"/>
        <polygon points="274,178 240,282 308,282" fill="#FFFFFF"/>
        <!-- Mini Apple beside A -->
        <rect x="526" y="206" width="14" height="44" rx="5" fill="${f('#92400E')}"/>
        <path d="M540 220 C574 198, 608 214, 586 242 C568 252, 548 242, 540 220 Z" fill="${f('#22C55E')}"/>
        <path d="M532 246 C468 220, 424 274, 442 350 C456 410, 504 422, 532 406 C560 422, 608 410, 622 350 C640 274, 596 220, 532 246 Z" fill="${f('#EF4444')}"/>
      `;
    case 'alpha_b':
      return `
        <!-- Block Letter B + Party Balloon -->
        <path d="M168 84 L318 84 C382 84, 412 124, 412 168 C412 208, 382 234, 354 244 C398 254, 428 290, 428 336 C428 390, 386 416, 318 416 L168 416 Z" fill="${f('#22C55E')}"/>
        <rect x="228" y="132" width="108" height="82" rx="34" fill="#FFFFFF"/>
        <rect x="228" y="274" width="122" height="90" rx="38" fill="#FFFFFF"/>
        <ellipse cx="546" cy="204" rx="68" ry="86" fill="${f('#EC4899')}"/>
        <path d="M546 290 Q530 356 562 422" fill="none"/>
      `;
    case 'alpha_d':
      return `
        <!-- Block Letter D + Mini Cute Dino -->
        <path d="M156 84 L292 84 C388 84, 428 158, 428 250 C428 342, 388 416, 292 416 L156 416 Z" fill="${f('#F97316')}"/>
        <path d="M218 142 L286 142 C348 142, 368 188, 368 250 C368 312, 348 358, 286 358 L218 358 Z" fill="#FFFFFF"/>
        <path d="M460 356 C480 392, 540 400, 560 374 L560 412 L592 412 L592 346 C618 332, 628 278, 594 252 C560 226, 514 252, 504 294 C490 332, 466 346, 460 356 Z" fill="${f('#4ADE80')}"/>
        <circle cx="578" cy="284" r="10" fill="#111827"/>
      `;
    case 'num_1':
      return `
        <polygon points="244,104 322,104 322,364 378,364 378,416 190,416 190,364 254,364 254,174 196,196 184,148" fill="${f('#3B82F6')}"/>
        <rect x="478" y="218" width="58" height="196" rx="14" fill="${f('#F97316')}"/>
        <path d="M507 132 C536 168, 536 208, 507 214 C478 208, 478 168, 507 132 Z" fill="${f('#FACC15')}"/>
      `;
    case 'num_2':
      return `
        <path d="M188 166 C198 100, 266 84, 326 90 C386 96, 428 138, 422 198 C416 254, 346 304, 280 358 L426 358 L426 414 L180 414 L180 368 C256 296, 354 250, 356 194 C358 156, 330 140, 296 140 C264 140, 244 160, 238 186 Z" fill="${f('#9333EA')}"/>
        <ellipse cx="530" cy="348" rx="76" ry="44" fill="${f('#F8FAFC')}"/>
        <path d="M578 332 C594 268, 560 228, 584 202 C602 184, 628 200, 616 226" fill="none"/>
      `;
    case 'num_5':
    default:
      return `
        <path d="M196 92 L396 92 L396 150 L256 150 L246 218 C278 202, 338 206, 378 238 C420 274, 420 346, 374 388 C328 426, 238 424, 186 380 L222 332 C258 360, 312 362, 338 336 C358 318, 354 282, 324 268 C294 254, 252 260, 228 278 L182 258 Z" fill="${f('#EC4899')}"/>
        <polygon points="528,154 550,204 604,210 564,248 574,302 528,274 482,302 492,248 452,210 506,204" fill="${f('#FACC15')}"/>
      `;
  }
}

export function getColouringTemplateUri(templateKey: string): string {
  return wrapColourSvg(buildColouringTemplateSvgBody(templateKey, false), '#FFFFFF', '');
}

const THUMB_MEADOW_STRIP = `
  <path d="M40 426 Q360 398 680 426 L680 470 L40 470 Z" fill="#DCFCE7" opacity="0.9"/>
`;

export function getColouringThumbUri(templateKey: string): string {
  return wrapColourSvg(
    buildColouringTemplateSvgBody(templateKey, true),
    '#FFFFFF',
    THUMB_MEADOW_STRIP,
  );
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
