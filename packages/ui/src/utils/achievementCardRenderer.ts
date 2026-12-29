import { Image, Platform } from 'react-native';
import { StudentAchievementItem } from '../components/achievements/achievementTypes';
import { resolveAchievementTheme } from '../components/achievements/DinoAchievementArt';

export interface RenderedAchievementCard {
  dataUrl: string;
  blob: Blob | null;
  file: File | null;
  width: number;
  height: number;
  filename: string;
}

const FONT_STACK =
  "'Nunito', 'Fredoka', 'Poppins', 'Noto Sans Tamil', 'Nirmala UI', 'Latha', 'Tamil Sangam MN', system-ui, -apple-system, sans-serif";

function resolveAssetUri(asset: any): string {
  if (!asset) return '';
  if (typeof asset === 'string') return asset;
  if (typeof asset === 'object' && typeof asset.uri === 'string') return asset.uri;
  try {
    const resolved = Image.resolveAssetSource(asset);
    if (resolved?.uri) return resolved.uri;
  } catch {
    // ignore native fallback
  }
  return '';
}

function loadHtmlImage(src: string): Promise<HTMLImageElement | null> {
  if (typeof window === 'undefined' || !src) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new window.Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function drawGoldStar3D(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number
) {
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 3;
  let rot = (Math.PI / 2) * 3;
  const step = Math.PI / 5;
  ctx.beginPath();
  ctx.moveTo(cx, cy - outerR);
  for (let i = 0; i < 5; i += 1) {
    ctx.lineTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR);
    rot += step;
    ctx.lineTo(cx + Math.cos(rot) * innerR, cy + Math.sin(rot) * innerR);
    rot += step;
  }
  ctx.closePath();
  const grad = ctx.createLinearGradient(cx, cy - outerR, cx, cy + outerR);
  grad.addColorStop(0, '#FEF9C3');
  grad.addColorStop(0.45, '#FACC15');
  grad.addColorStop(1, '#D97706');
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = '#92400E';
  ctx.lineWidth = Math.max(1.8, outerR * 0.1);
  ctx.stroke();
  ctx.restore();
}

function drawDinoCoin3D(ctx: CanvasRenderingContext2D, cx: number, cy: number, radius: number) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.38)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 3;

  const rimGrad = ctx.createLinearGradient(cx - radius, cy - radius, cx + radius, cy + radius);
  rimGrad.addColorStop(0, '#FEF08A');
  rimGrad.addColorStop(0.5, '#F59E0B');
  rimGrad.addColorStop(1, '#B45309');
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fillStyle = rimGrad;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#78350F';
  ctx.stroke();

  const innerGrad = ctx.createLinearGradient(cx, cy - radius * 0.72, cx, cy + radius * 0.72);
  innerGrad.addColorStop(0, '#FDE047');
  innerGrad.addColorStop(1, '#D97706');
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.76, 0, Math.PI * 2);
  ctx.fillStyle = innerGrad;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#FEF08A';
  ctx.stroke();

  // Inner stamped star crest
  drawGoldStar3D(ctx, cx, cy, radius * 0.46, radius * 0.21);
  ctx.restore();
}

function drawSparkle4(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  color: string
) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(cx, cy - size);
  ctx.quadraticCurveTo(cx + size * 0.14, cy - size * 0.14, cx + size, cy);
  ctx.quadraticCurveTo(cx + size * 0.14, cy + size * 0.14, cx, cy + size);
  ctx.quadraticCurveTo(cx - size * 0.14, cy + size * 0.14, cx - size, cy);
  ctx.quadraticCurveTo(cx - size * 0.14, cy - size * 0.14, cx, cy - size);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** Graceful curved golden laurel branch with pointed symmetrical leaf blades (matches reference!) */
function drawOrnamentalLaurel(
  ctx: CanvasRenderingContext2D,
  baseX: number,
  baseY: number,
  dir: 1 | -1,
  scale = 1
) {
  ctx.save();
  ctx.translate(baseX, baseY);
  ctx.scale(dir * scale, scale);

  // Curved golden stem
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(22, -48, 8, -108);
  ctx.strokeStyle = '#F59E0B';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.stroke();

  const drawPointedLeaf = (x: number, y: number, angle: number, len: number, wid: number) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(len * 0.45, -wid, len, 0);
    ctx.quadraticCurveTo(len * 0.45, wid, 0, 0);
    ctx.closePath();
    const lg = ctx.createLinearGradient(0, -wid, len, wid);
    lg.addColorStop(0, '#FEF08A');
    lg.addColorStop(0.55, '#FACC15');
    lg.addColorStop(1, '#B45309');
    ctx.fillStyle = lg;
    ctx.fill();
    ctx.strokeStyle = '#78350F';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();
  };

  const pairs = [
    { sx: 6, sy: -14, a1: -0.95, a2: 0.15, len: 26, wid: 7 },
    { sx: 11, sy: -34, a1: -1.1, a2: 0.05, len: 28, wid: 7.5 },
    { sx: 13, sy: -56, a1: -1.25, a2: -0.1, len: 27, wid: 7 },
    { sx: 12, sy: -78, a1: -1.42, a2: -0.25, len: 24, wid: 6.5 },
    { sx: 9, sy: -98, a1: -1.65, a2: -0.45, len: 20, wid: 5.5 },
  ];
  for (const p of pairs) {
    drawPointedLeaf(p.sx, p.sy, p.a1, p.len, p.wid);
    drawPointedLeaf(p.sx, p.sy, p.a2, p.len * 0.88, p.wid * 0.9);
  }
  drawPointedLeaf(8, -108, -1.4, 22, 6);
  ctx.restore();
}

/** Lush jungle leaf cluster for corner decoration */
function drawCornerFoliage(ctx: CanvasRenderingContext2D, W: number, H: number) {
  const paintLeaf = (
    x: number,
    y: number,
    angle: number,
    len: number,
    wid: number,
    cTop: string,
    cBot: string
  ) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(len * 0.45, -wid, len, 0);
    ctx.quadraticCurveTo(len * 0.45, wid, 0, 0);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, 0, len, 0);
    g.addColorStop(0, cTop);
    g.addColorStop(1, cBot);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = 'rgba(20, 83, 45, 0.75)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  };

  // Top-left & top-right subtle canopy leaves
  paintLeaf(-12, 24, 0.35, 130, 34, '#15803D', '#4ADE80');
  paintLeaf(-10, 74, 0.75, 100, 26, '#166534', '#22C55E');
  paintLeaf(W + 12, 24, Math.PI - 0.35, 130, 34, '#15803D', '#4ADE80');
  paintLeaf(W + 10, 74, Math.PI - 0.75, 100, 26, '#166534', '#22C55E');

  // Bottom-left & bottom-right rich framing leaves
  paintLeaf(-16, H + 12, -0.58, 220, 52, '#14532D', '#22C55E');
  paintLeaf(-16, H - 18, -0.22, 165, 38, '#15803D', '#4ADE80');
  paintLeaf(68, H + 18, -1.05, 155, 36, '#166534', '#22C55E');

  paintLeaf(W + 16, H + 12, Math.PI + 0.58, 220, 52, '#14532D', '#22C55E');
  paintLeaf(W + 16, H - 18, Math.PI + 0.22, 165, 38, '#15803D', '#4ADE80');
  paintLeaf(W - 68, H + 18, Math.PI + 1.05, 155, 36, '#166534', '#22C55E');
}

function drawConfettiPieces(ctx: CanvasRenderingContext2D, W: number) {
  const pieces = [
    { x: 105, y: 270, w: 24, h: 11, a: 0.45, c: '#FACC15' },
    { x: 965, y: 285, w: 22, h: 11, a: -0.52, c: '#EC4899' },
    { x: 75, y: 490, w: 20, h: 10, a: -0.35, c: '#38BDF8' },
    { x: 1000, y: 480, w: 22, h: 10, a: 0.62, c: '#A855F7' },
    { x: 92, y: 760, w: 20, h: 10, a: 0.25, c: '#F472B6' },
    { x: 985, y: 785, w: 22, h: 10, a: -0.45, c: '#4ADE80' },
    { x: 84, y: 1295, w: 18, h: 9, a: 0.72, c: '#FACC15' },
    { x: 992, y: 1310, w: 18, h: 9, a: -0.65, c: '#38BDF8' },
    { x: 115, y: 1620, w: 22, h: 10, a: -0.4, c: '#EC4899' },
    { x: 965, y: 1635, w: 22, h: 10, a: 0.48, c: '#FACC15' },
  ];
  for (const p of pieces) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.a);
    roundRectPath(ctx, -p.w / 2, -p.h / 2, p.w, p.h, 3);
    ctx.fillStyle = p.c;
    ctx.fill();
    ctx.restore();
  }
}

function drawCrownCrest(ctx: CanvasRenderingContext2D, cx: number, cy: number) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.beginPath();
  ctx.moveTo(-26, 12);
  ctx.lineTo(-32, -10);
  ctx.lineTo(-14, 0);
  ctx.lineTo(0, -18);
  ctx.lineTo(14, 0);
  ctx.lineTo(32, -10);
  ctx.lineTo(26, 12);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, -18, 0, 12);
  g.addColorStop(0, '#FEF9C3');
  g.addColorStop(0.5, '#FACC15');
  g.addColorStop(1, '#B45309');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = '#78350F';
  ctx.lineWidth = 2.4;
  ctx.stroke();

  // Ruby & sapphire crown jewels
  ctx.beginPath();
  ctx.arc(0, 1, 4.5, 0, Math.PI * 2);
  ctx.fillStyle = '#EF4444';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(-16, 4, 3.2, 0, Math.PI * 2);
  ctx.fillStyle = '#3B82F6';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(16, 4, 3.2, 0, Math.PI * 2);
  ctx.fillStyle = '#3B82F6';
  ctx.fill();
  ctx.restore();
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 2
): string[] {
  const words = (text || '').trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [''];
  const lines: string[] = [];
  let current = words[0];
  for (let i = 1; i < words.length; i += 1) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
      if (lines.length >= maxLines) break;
    }
  }
  if (lines.length < maxLines) {
    lines.push(current);
  } else if (lines.length === maxLines) {
    let last = lines[maxLines - 1];
    while (last.length > 4 && ctx.measureText(`${last}…`).width > maxWidth) {
      last = last.slice(0, -1);
    }
    if (words.join(' ') !== lines.join(' ')) {
      lines[maxLines - 1] = `${last.replace(/\s+$/, '')}…`;
    }
  }
  return lines;
}

function fitFontSize(
  ctx: CanvasRenderingContext2D,
  text: string,
  startSize: number,
  minSize: number,
  maxWidth: number,
  weight = '900'
): number {
  let size = startSize;
  while (size > minSize) {
    ctx.font = `${weight} ${size}px ${FONT_STACK}`;
    if (ctx.measureText(text).width <= maxWidth) break;
    size -= 2;
  }
  return size;
}

export function formatAchievementDate(iso?: string | null, lang: 'en' | 'ta' = 'en'): string {
  try {
    const dt = iso ? new Date(iso) : new Date();
    if (!Number.isNaN(dt.getTime())) {
      return dt.toLocaleDateString(lang === 'ta' ? 'ta-IN' : 'en-GB', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      });
    }
  } catch {
    // fallback
  }
  return '29 December 2026';
}

function drawDinoSpeakHeader(ctx: CanvasRenderingContext2D, W: number) {
  ctx.save();
  ctx.textBaseline = 'middle';
  ctx.font = `900 84px ${FONT_STACK}`;
  const dinoW = ctx.measureText('Dino').width;
  const speakW = ctx.measureText('Speak').width;
  const totalW = dinoW + speakW;
  const startX = W / 2 - totalW / 2;
  const logoY = 66;

  // Glossy white thick outline + soft shadow
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 16;
  ctx.shadowColor = 'rgba(0, 0, 0, 0.52)';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 5;
  ctx.textAlign = 'left';
  ctx.strokeText('Dino', startX, logoY);
  ctx.strokeText('Speak', startX + dinoW, logoY);

  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  const dinoGrad = ctx.createLinearGradient(0, logoY - 38, 0, logoY + 38);
  dinoGrad.addColorStop(0, '#4ADE80');
  dinoGrad.addColorStop(0.55, '#22C55E');
  dinoGrad.addColorStop(1, '#15803D');
  ctx.fillStyle = dinoGrad;
  ctx.fillText('Dino', startX, logoY);

  const speakGrad = ctx.createLinearGradient(0, logoY - 38, 0, logoY + 38);
  speakGrad.addColorStop(0, '#FDE047');
  speakGrad.addColorStop(0.45, '#F97316');
  speakGrad.addColorStop(1, '#C2410C');
  ctx.fillStyle = speakGrad;
  ctx.fillText('Speak', startX + dinoW, logoY);

  // Cute mini grad cap perched neatly on "Speak"
  ctx.save();
  ctx.translate(startX + totalW - 22, logoY - 36);
  ctx.rotate(0.18);
  ctx.fillStyle = '#1E293B';
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -14);
  ctx.lineTo(26, -3);
  ctx.lineTo(0, 8);
  ctx.lineTo(-26, -3);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = '#FACC15';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(19, 0);
  ctx.lineTo(23, 15);
  ctx.stroke();
  ctx.restore();

  // "Learn • Practice • Play" cream capsule
  const pillW = 400;
  const pillH = 38;
  const pillX = (W - pillW) / 2;
  const pillY = 114;
  roundRectPath(ctx, pillX, pillY, pillW, pillH, 19);
  ctx.fillStyle = '#FEFCE8';
  ctx.fill();
  ctx.lineWidth = 2.8;
  ctx.strokeStyle = '#FACC15';
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.font = `900 22px ${FONT_STACK}`;
  ctx.fillStyle = '#14532D';
  ctx.fillText('Learn • Practice • Play', W / 2, pillY + pillH / 2 + 1);
  ctx.restore();
}

/**
 * Generates an actual 1080 × 1920 portrait (9:16) digital award PNG suitable for WhatsApp Status & Instagram Stories.
 * Seamless edge-to-edge 3D scene composition matching the 3 approved references.
 * Strictly NEVER draws website URLs, Vercel branding, external links, app UI controls, or private PII.
 */
export async function renderAchievementShareCardPng(
  achievement: StudentAchievementItem,
  options: {
    lang: 'en' | 'ta';
    displayName: string;
  }
): Promise<RenderedAchievementCard> {
  const W = 1080;
  const H = 1920;
  const lang = options.lang;
  const theme = resolveAchievementTheme(achievement.template_key, achievement.category);
  const safeFileSlug = (achievement.category || 'achievement').replace(/[^a-z0-9_-]/gi, '_');
  const filename = `DinoSpeak_${safeFileSlug}_1080x1920.png`;

  if (Platform.OS !== 'web' || typeof document === 'undefined') {
    return { dataUrl: '', blob: null, file: null, width: W, height: H, filename };
  }

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return { dataUrl: '', blob: null, file: null, width: W, height: H, filename };
  }

  if (typeof document !== 'undefined' && (document as any).fonts?.ready) {
    try {
      await (document as any).fonts.ready;
    } catch {
      // continue cleanly
    }
  }

  const trimmedName = (options.displayName || '').trim();
  const hasXp = Number(achievement.xp_earned || 0) > 0;
  const hasCoins = Number(achievement.coins_earned || 0) > 0;
  const hasRewards = hasXp || hasCoins;

  // Dynamic vertical flow: when optional Name or Rewards are omitted, expand the 3D scene naturally
  // so more of the full character & props show and zero empty gap appears in the lower poster!
  const sceneHeight =
    1080 + (hasRewards ? 0 : 120) + (trimmedName.length > 0 ? 0 : 72);
  const plaqueY = sceneHeight - 154;

  // 1. Rich Multi-Stop Base Background Gradient
  const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
  bgGrad.addColorStop(0, theme.bgTop);
  bgGrad.addColorStop(0.55, theme.bgMid);
  bgGrad.addColorStop(1, theme.bgBottom);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // 2. Seamless Full-Bleed Upper-Half 3D Scene (NO rectangular border frame!)
  const artUri = resolveAssetUri(theme.artworkAsset);
  const heroImg = await loadHtmlImage(artUri);

  if (heroImg && heroImg.naturalWidth > 0) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, W, sceneHeight);
    ctx.clip();

    const imgAspect = heroImg.naturalWidth / heroImg.naturalHeight;
    const boxAspect = W / sceneHeight;
    let drawW = W;
    let drawH = sceneHeight;
    let drawX = 0;
    let drawY = 0;

    if (imgAspect > boxAspect) {
      drawH = sceneHeight;
      drawW = drawH * imgAspect;
      drawX = -(drawW - W) / 2;
    } else {
      drawW = W;
      drawH = drawW / imgAspect;
      drawY = -Math.max(0, (drawH - sceneHeight) * theme.artFocusY);
    }
    ctx.drawImage(heroImg, drawX, drawY, drawW, drawH);

    // Top atmospheric fade so DinoSpeak logo & ribbon shine clearly
    const topFade = ctx.createLinearGradient(0, 0, 0, 210);
    topFade.addColorStop(0, `${theme.bgTop}F2`);
    topFade.addColorStop(0.55, `${theme.bgTop}88`);
    topFade.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = topFade;
    ctx.fillRect(0, 0, W, 210);

    // Smooth bottom mist blend melting scene seamlessly into lower purple/emerald award pedestal!
    const botFade = ctx.createLinearGradient(0, sceneHeight - 320, 0, sceneHeight);
    botFade.addColorStop(0, 'rgba(0,0,0,0)');
    botFade.addColorStop(0.55, `${theme.bgMid}CC`);
    botFade.addColorStop(1, theme.bgMid);
    ctx.fillStyle = botFade;
    ctx.fillRect(0, sceneHeight - 320, W, 320);
    ctx.restore();
  }

  // Luminous magical ambient spotlight in lower section
  const lowerGlow = ctx.createRadialGradient(W / 2, 1340, 60, W / 2, 1340, 560);
  lowerGlow.addColorStop(0, 'rgba(250, 204, 21, 0.14)');
  lowerGlow.addColorStop(0.55, 'rgba(139, 92, 246, 0.10)');
  lowerGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = lowerGlow;
  ctx.fillRect(0, 880, W, H - 880);

  // 3. Dynamic Floating Crest Overlay on Hero (Streak Days / Rank Medal / Level Badge)
  if (achievement.category === 'streak_milestone' && achievement.streak_days) {
    ctx.save();
    const cx = W - 156;
    const cy = 415;
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = 18;
    const bg = ctx.createLinearGradient(cx - 75, cy - 85, cx + 75, cy + 85);
    bg.addColorStop(0, '#FFFBEB');
    bg.addColorStop(1, '#FACC15');
    ctx.beginPath();
    ctx.arc(cx, cy, 82, 0, Math.PI * 2);
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#D97706';
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 54px ${FONT_STACK}`;
    ctx.fillStyle = '#9A3412';
    ctx.fillText(`${achievement.streak_days}`, cx, cy - 12);
    ctx.font = `900 22px ${FONT_STACK}`;
    ctx.fillStyle = '#5B21B6';
    ctx.fillText(lang === 'ta' ? 'நாட்கள்' : 'DAYS', cx, cy + 32);
    ctx.restore();
  } else if (achievement.category === 'live_quiz_top_three' && achievement.rank_position) {
    ctx.save();
    const cx = W - 156;
    const cy = 385;
    const rankNum = achievement.rank_position;
    const fill = rankNum === 1 ? '#FACC15' : rankNum === 2 ? '#E2E8F0' : '#FB923C';
    const stroke = rankNum === 1 ? '#B45309' : rankNum === 2 ? '#475569' : '#9A3412';
    ctx.shadowColor = 'rgba(0,0,0,0.5)';
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.arc(cx, cy, 78, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.lineWidth = 6;
    ctx.strokeStyle = stroke;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 48px ${FONT_STACK}`;
    ctx.fillStyle = '#0F172A';
    ctx.fillText(`#${rankNum}`, cx, cy - 8);
    ctx.font = `900 19px ${FONT_STACK}`;
    ctx.fillText(lang === 'ta' ? 'இடம்' : 'RANK', cx, cy + 32);
    ctx.restore();
  } else if (achievement.category === 'level_milestone' && achievement.level_number) {
    ctx.save();
    const cx = W - 156;
    const cy = 385;
    ctx.shadowColor = 'rgba(0,0,0,0.5)';
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.arc(cx, cy, 78, 0, Math.PI * 2);
    ctx.fillStyle = '#FACC15';
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#6D28D9';
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 19px ${FONT_STACK}`;
    ctx.fillStyle = '#4C1D95';
    ctx.fillText('LEVEL', cx, cy - 28);
    ctx.font = `900 50px ${FONT_STACK}`;
    ctx.fillText(`${achievement.level_number}`, cx, cy + 16);
    ctx.restore();
  }

  // 4. Celebratory Confetti, Stars & Sparkles + Foliage
  drawCornerFoliage(ctx, W, H);
  drawConfettiPieces(ctx, W);
  drawGoldStar3D(ctx, 88, 315, 22, 10);
  drawGoldStar3D(ctx, W - 88, 315, 22, 10);
  drawGoldStar3D(ctx, 94, 710, 18, 8);
  drawGoldStar3D(ctx, W - 94, 700, 20, 9);
  drawSparkle4(ctx, 182, 146, 15, '#FEF08A');
  drawSparkle4(ctx, W - 182, 146, 15, '#FEF08A');
  drawSparkle4(ctx, 64, 1185, 16, '#FEF08A');
  drawSparkle4(ctx, W - 64, 1185, 16, '#FEF08A');
  drawSparkle4(ctx, 128, 1690, 14, '#FDE047');
  drawSparkle4(ctx, W - 128, 1690, 14, '#FDE047');

  // 5. Top DinoSpeak Brand Logo & Tagline
  drawDinoSpeakHeader(ctx, W);

  // 6. Sculpted Folded-Tail Ribbon ("Achievement Unlocked!")
  const topRibW = 790;
  const topRibH = 66;
  const topRibX = (W - topRibW) / 2;
  const topRibY = 166;
  ctx.save();
  // Ribbon swallowtail ends left/right
  ctx.fillStyle = theme.frameGoldDark;
  ctx.beginPath();
  ctx.moveTo(topRibX - 38, topRibY + 14);
  ctx.lineTo(topRibX + 20, topRibY + 14);
  ctx.lineTo(topRibX + 20, topRibY + topRibH + 8);
  ctx.lineTo(topRibX - 38, topRibY + topRibH + 8);
  ctx.lineTo(topRibX - 18, topRibY + topRibH / 2 + 11);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(topRibX + topRibW + 38, topRibY + 14);
  ctx.lineTo(topRibX + topRibW - 20, topRibY + 14);
  ctx.lineTo(topRibX + topRibW - 20, topRibY + topRibH + 8);
  ctx.lineTo(topRibX + topRibW + 38, topRibY + topRibH + 8);
  ctx.lineTo(topRibX + topRibW + 18, topRibY + topRibH / 2 + 11);
  ctx.closePath();
  ctx.fill();

  ctx.shadowColor = 'rgba(0,0,0,0.48)';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 4;
  const trGrad = ctx.createLinearGradient(topRibX, topRibY, topRibX, topRibY + topRibH);
  trGrad.addColorStop(0, theme.topRibbonBgTop);
  trGrad.addColorStop(1, theme.topRibbonBgBottom);
  roundRectPath(ctx, topRibX, topRibY, topRibW, topRibH, 33);
  ctx.fillStyle = trGrad;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.lineWidth = 4;
  ctx.strokeStyle = theme.frameGoldLight;
  ctx.stroke();

  const topBannerLabel = lang === 'ta' ? '✨ சாதனை திறக்கப்பட்டது! ✨' : '✨ Achievement Unlocked! ✨';
  const topFontSz = fitFontSize(ctx, topBannerLabel, 34, 24, topRibW - 70);
  ctx.font = `900 ${topFontSz}px ${FONT_STACK}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#FEF08A';
  ctx.fillText(topBannerLabel, W / 2, topRibY + topRibH / 2 + 1);
  ctx.restore();

  // 7. Grand Ornamental Golden Award Title Shield/Plaque
  const plaqueW = 910;
  const plaqueH = 166;
  const plaqueX = (W - plaqueW) / 2;

  // Flanking folded golden ribbon wings behind main plaque
  ctx.save();
  ctx.fillStyle = theme.frameGoldDark;
  ctx.beginPath();
  ctx.moveTo(plaqueX - 54, plaqueY + 28);
  ctx.lineTo(plaqueX + 20, plaqueY + 28);
  ctx.lineTo(plaqueX + 20, plaqueY + plaqueH - 18);
  ctx.lineTo(plaqueX - 54, plaqueY + plaqueH - 18);
  ctx.lineTo(plaqueX - 30, plaqueY + plaqueH / 2 + 5);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(plaqueX + plaqueW + 54, plaqueY + 28);
  ctx.lineTo(plaqueX + plaqueW - 20, plaqueY + 28);
  ctx.lineTo(plaqueX + plaqueW - 20, plaqueY + plaqueH - 18);
  ctx.lineTo(plaqueX + plaqueW + 54, plaqueY + plaqueH - 18);
  ctx.lineTo(plaqueX + plaqueW + 30, plaqueY + plaqueH / 2 + 5);
  ctx.closePath();
  ctx.fill();

  ctx.shadowColor = 'rgba(0,0,0,0.58)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 8;
  const plGrad = ctx.createLinearGradient(plaqueX, plaqueY, plaqueX, plaqueY + plaqueH);
  plGrad.addColorStop(0, theme.plaqueBgTop);
  plGrad.addColorStop(1, theme.plaqueBgBottom);
  roundRectPath(ctx, plaqueX, plaqueY, plaqueW, plaqueH, 42);
  ctx.fillStyle = plGrad;
  ctx.fill();
  ctx.shadowBlur = 0;

  const goldRimGrad = ctx.createLinearGradient(plaqueX, plaqueY, plaqueX + plaqueW, plaqueY + plaqueH);
  goldRimGrad.addColorStop(0, '#FEF9C3');
  goldRimGrad.addColorStop(0.5, theme.plaqueBorder);
  goldRimGrad.addColorStop(1, theme.frameGoldDark);
  ctx.lineWidth = 8;
  ctx.strokeStyle = goldRimGrad;
  ctx.stroke();
  ctx.restore();

  // Royal crown jewel perched at top center of title plaque + crisp pointed golden laurels!
  drawCrownCrest(ctx, W / 2, plaqueY - 4);
  drawOrnamentalLaurel(ctx, plaqueX + 42, plaqueY + plaqueH - 22, 1, 1.08);
  drawOrnamentalLaurel(ctx, plaqueX + plaqueW - 42, plaqueY + plaqueH - 22, -1, 1.08);

  const mainTitle = lang === 'ta' ? achievement.title_ta || achievement.title_en : achievement.title_en;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  let titleFontSize = 56;
  ctx.font = `900 ${titleFontSize}px ${FONT_STACK}`;
  let titleLines = wrapTextLines(ctx, mainTitle, plaqueW - 210, 2);
  while (
    titleFontSize > 32 &&
    (titleLines.some((l) => ctx.measureText(l).width > plaqueW - 205) || titleLines.length > 2)
  ) {
    titleFontSize -= 3;
    ctx.font = `900 ${titleFontSize}px ${FONT_STACK}`;
    titleLines = wrapTextLines(ctx, mainTitle, plaqueW - 205, 2);
  }
  const lineGap = titleFontSize * 1.14;
  const startTextY = plaqueY + plaqueH / 2 + 4 - ((titleLines.length - 1) * lineGap) / 2;
  const isLightPlaque =
    theme.plaqueBgTop === '#FACC15' ||
    theme.plaqueBgTop === '#EAB308' ||
    theme.plaqueBgTop === '#F59E0B';

  titleLines.forEach((line, idx) => {
    const ly = startTextY + idx * lineGap;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = isLightPlaque ? '#78350F' : '#1E1B4B';
    ctx.lineWidth = 9;
    ctx.strokeText(line, W / 2, ly);
    ctx.fillStyle = isLightPlaque ? '#FFFFFF' : '#FEF08A';
    ctx.fillText(line, W / 2, ly);
  });
  ctx.restore();

  // Dynamic Y cursor below main plaque so hidden Name / hidden Rewards close gaps naturally!
  let cursorY = plaqueY + plaqueH + 22;

  // 8. Optional Privacy-Safe Student Name Scroll Ribbon (OMITTED cleanly when Hide Name is active!)
  if (trimmedName.length > 0) {
    const nameRibW = 700;
    const nameRibH = 74;
    const nameRibX = (W - nameRibW) / 2;
    const nameRibY = cursorY;

    ctx.save();
    // Folded gold ribbon tails
    ctx.fillStyle = '#D97706';
    ctx.beginPath();
    ctx.moveTo(nameRibX - 30, nameRibY + 14);
    ctx.lineTo(nameRibX + 12, nameRibY + 14);
    ctx.lineTo(nameRibX + 12, nameRibY + nameRibH - 6);
    ctx.lineTo(nameRibX - 30, nameRibY + nameRibH - 6);
    ctx.lineTo(nameRibX - 14, nameRibY + nameRibH / 2 + 4);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(nameRibX + nameRibW + 30, nameRibY + 14);
    ctx.lineTo(nameRibX + nameRibW - 12, nameRibY + 14);
    ctx.lineTo(nameRibX + nameRibW - 12, nameRibY + nameRibH - 6);
    ctx.lineTo(nameRibX + nameRibW + 30, nameRibY + nameRibH - 6);
    ctx.lineTo(nameRibX + nameRibW + 14, nameRibY + nameRibH / 2 + 4);
    ctx.closePath();
    ctx.fill();

    ctx.shadowColor = 'rgba(0,0,0,0.38)';
    ctx.shadowBlur = 12;
    roundRectPath(ctx, nameRibX, nameRibY, nameRibW, nameRibH, 37);
    ctx.fillStyle = '#FEFCE8';
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.lineWidth = 4.5;
    ctx.strokeStyle = '#F59E0B';
    ctx.stroke();

    const displayLabel = `👤  ${trimmedName}`;
    const nameFontSz = fitFontSize(ctx, displayLabel, 36, 22, nameRibW - 90, '900');
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 ${nameFontSz}px ${FONT_STACK}`;
    ctx.fillStyle = '#14532D';
    ctx.fillText(displayLabel, W / 2, nameRibY + nameRibH / 2 + 1);
    ctx.restore();

    cursorY += nameRibH + 20;
  } else {
    cursorY += 16;
  }

  // 9. Luminous Achievement Detail Parchment Card
  const subtitleTxt =
    lang === 'ta' ? achievement.subtitle_ta || achievement.subtitle_en : achievement.subtitle_en;
  const detailTxt =
    lang === 'ta'
      ? achievement.description_ta || achievement.description_en
      : achievement.description_en;

  const infoCardW = 916;
  const infoCardH = 120;
  const infoCardX = (W - infoCardW) / 2;
  const infoCardY = cursorY;

  ctx.save();
  ctx.shadowColor = 'rgba(253, 224, 71, 0.55)';
  ctx.shadowBlur = 24;
  roundRectPath(ctx, infoCardX, infoCardY, infoCardW, infoCardH, 32);
  ctx.fillStyle = theme.pillBg;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#FACC15';
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 38px ${FONT_STACK}`;
  const detailLines = wrapTextLines(ctx, detailTxt, infoCardW - 76, 2);
  let detFontSz = 38;
  while (detFontSz > 24 && detailLines.some((l) => ctx.measureText(l).width > infoCardW - 76)) {
    detFontSz -= 2;
    ctx.font = `900 ${detFontSz}px ${FONT_STACK}`;
  }
  ctx.fillStyle = theme.pillText;
  const dGap = detFontSz * 1.18;
  const dStartY = infoCardY + infoCardH / 2 - ((detailLines.length - 1) * dGap) / 2;
  detailLines.forEach((l, i) => ctx.fillText(l, W / 2, dStartY + i * dGap));
  ctx.restore();

  cursorY += infoCardH + 18;

  // Secondary emerald/indigo pill with flanking stars
  const subPillW = 750;
  const subPillH = 54;
  const subPillX = (W - subPillW) / 2;
  const subPillY = cursorY;
  ctx.save();
  roundRectPath(ctx, subPillX, subPillY, subPillW, subPillH, 27);
  ctx.fillStyle = 'rgba(6, 78, 59, 0.92)';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = theme.frameGoldLight;
  ctx.stroke();

  drawGoldStar3D(ctx, subPillX + 34, subPillY + subPillH / 2, 12, 5.5);
  drawGoldStar3D(ctx, subPillX + subPillW - 34, subPillY + subPillH / 2, 12, 5.5);

  const subSize = fitFontSize(ctx, subtitleTxt, 27, 19, subPillW - 110, '800');
  ctx.font = `800 ${subSize}px ${FONT_STACK}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#FEFCE8';
  ctx.fillText(subtitleTxt, W / 2, subPillY + subPillH / 2 + 1);
  ctx.restore();

  cursorY += subPillH + 24;

  // 10. Conditional 3D Jewel XP & Dino Coins Reward Panels (Strictly omitted when 0!)
  if (hasXp || hasCoins) {
    const rewY = cursorY;
    const rewH = 128;
    const drawRewardPanel = (
      tx: number,
      tw: number,
      kind: 'xp' | 'coins',
      valueText: string,
      labelText: string
    ) => {
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.42)';
      ctx.shadowBlur = 16;
      const rg = ctx.createLinearGradient(tx, rewY, tx, rewY + rewH);
      rg.addColorStop(0, theme.rewardBoxBgTop);
      rg.addColorStop(1, theme.rewardBoxBgBottom);
      roundRectPath(ctx, tx, rewY, tw, rewH, 34);
      ctx.fillStyle = rg;
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.lineWidth = 4.5;
      ctx.strokeStyle = theme.frameGoldLight;
      ctx.stroke();

      if (kind === 'xp') {
        drawGoldStar3D(ctx, tx + 64, rewY + rewH / 2, 34, 15);
      } else {
        drawDinoCoin3D(ctx, tx + 64, rewY + rewH / 2, 33);
      }

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `900 44px ${FONT_STACK}`;
      ctx.fillStyle = theme.rewardValueText;
      ctx.fillText(valueText, tx + tw / 2 + 34, rewY + rewH / 2 - 17);

      ctx.font = `800 23px ${FONT_STACK}`;
      ctx.fillStyle = theme.rewardBoxText;
      ctx.fillText(labelText, tx + tw / 2 + 34, rewY + rewH / 2 + 26);
      ctx.restore();
    };

    if (hasXp && hasCoins) {
      const tileW = 428;
      const gap = 36;
      const leftX = (W - (tileW * 2 + gap)) / 2;
      drawRewardPanel(
        leftX,
        tileW,
        'xp',
        `+${achievement.xp_earned}`,
        lang === 'ta' ? 'பெற்ற XP' : 'XP Earned'
      );
      drawRewardPanel(
        leftX + tileW + gap,
        tileW,
        'coins',
        `+${achievement.coins_earned}`,
        lang === 'ta' ? 'டினோ நாணயங்கள்' : 'Dino Coins'
      );
    } else if (hasXp) {
      const tileW = 540;
      const leftX = (W - tileW) / 2;
      drawRewardPanel(
        leftX,
        tileW,
        'xp',
        `+${achievement.xp_earned} XP`,
        lang === 'ta' ? 'சாதனை XP' : 'Achievement XP Earned'
      );
    } else if (hasCoins) {
      const tileW = 540;
      const leftX = (W - tileW) / 2;
      drawRewardPanel(
        leftX,
        tileW,
        'coins',
        `+${achievement.coins_earned}`,
        lang === 'ta' ? 'பெற்ற நாணயங்கள்' : 'Dino Coins Earned'
      );
    }
    cursorY += rewH + 26;
  } else {
    cursorY += 18;
  }

  // Push bottom footer cleanly below last section with balanced spacing
  const cRibY = Math.min(Math.max(cursorY + 8, H - 250), H - 220);

  // 11. Flowing Metallic Gold Swallowtail Congratulations Banner + Achievement Date
  //     STRICTLY ZERO WEBSITE URL, ZERO VERCEL BRANDING, ZERO APP NAVIGATION!
  const congText =
    lang === 'ta'
      ? achievement.congrats_ta || 'வாழ்த்துக்கள், சாம்பியன்!'
      : achievement.congrats_en || 'Congratulations!';
  const cRibW = 780;
  const cRibH = 82;
  const cRibX = (W - cRibW) / 2;

  ctx.save();
  // Swallowtail ends
  ctx.fillStyle = '#B45309';
  ctx.beginPath();
  ctx.moveTo(cRibX - 42, cRibY + 12);
  ctx.lineTo(cRibX + 16, cRibY + 12);
  ctx.lineTo(cRibX + 16, cRibY + cRibH + 8);
  ctx.lineTo(cRibX - 42, cRibY + cRibH + 8);
  ctx.lineTo(cRibX - 20, cRibY + cRibH / 2 + 10);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(cRibX + cRibW + 42, cRibY + 12);
  ctx.lineTo(cRibX + cRibW - 16, cRibY + 12);
  ctx.lineTo(cRibX + cRibW - 16, cRibY + cRibH + 8);
  ctx.lineTo(cRibX + cRibW + 42, cRibY + cRibH + 8);
  ctx.lineTo(cRibX + cRibW + 20, cRibY + cRibH / 2 + 10);
  ctx.closePath();
  ctx.fill();

  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 14;
  const cgGrad = ctx.createLinearGradient(cRibX, cRibY, cRibX, cRibY + cRibH);
  cgGrad.addColorStop(0, '#FEF08A');
  cgGrad.addColorStop(0.5, '#FACC15');
  cgGrad.addColorStop(1, '#F59E0B');
  roundRectPath(ctx, cRibX, cRibY, cRibW, cRibH, 26);
  ctx.fillStyle = cgGrad;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#FEF9C3';
  ctx.stroke();

  const cFontSz = fitFontSize(ctx, congText, 40, 24, cRibW - 70, '900');
  ctx.font = `900 ${cFontSz}px ${FONT_STACK}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#451A03';
  ctx.fillText(congText, W / 2, cRibY + cRibH / 2 + 1);
  ctx.restore();

  // Achievement Date Pill
  const dateStr = formatAchievementDate(achievement.achieved_at, lang);
  const dateLine = `📅  ${dateStr}`;
  const dateY = cRibY + cRibH + 58;
  ctx.save();
  const dPillW = 470;
  const dPillH = 52;
  roundRectPath(ctx, (W - dPillW) / 2, dateY - dPillH / 2, dPillW, dPillH, 26);
  ctx.fillStyle = 'rgba(2, 44, 34, 0.78)';
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = 'rgba(253, 224, 71, 0.8)';
  ctx.stroke();

  drawGoldStar3D(ctx, (W - dPillW) / 2 - 26, dateY, 12, 5.5);
  drawGoldStar3D(ctx, (W + dPillW) / 2 + 26, dateY, 12, 5.5);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const dFontSz = fitFontSize(ctx, dateLine, 27, 19, dPillW - 44, '800');
  ctx.font = `800 ${dFontSz}px ${FONT_STACK}`;
  ctx.fillStyle = '#FEFCE8';
  ctx.fillText(dateLine, W / 2, dateY + 1);
  ctx.restore();

  // Subtle metallic outer award frame
  ctx.save();
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.65)';
  ctx.lineWidth = 10;
  roundRectPath(ctx, 14, 14, W - 28, H - 28, 36);
  ctx.stroke();
  ctx.restore();

  const dataUrl = canvas.toDataURL('image/png', 1.0);
  const blob: Blob | null = await new Promise((resolve) => {
    canvas.toBlob((b) => resolve(b), 'image/png', 1.0);
  });
  let file: File | null = null;
  if (blob && typeof File !== 'undefined') {
    try {
      file = new File([blob], filename, { type: 'image/png' });
    } catch {
      file = null;
    }
  }

  return { dataUrl, blob, file, width: W, height: H, filename };
}
