import { Image, Platform } from 'react-native';
import type { QuizMasteryResult, TrophyMilestoneItem } from '../components/academy/AcademyTypes';
import { QUIZ_MASCOT_ART, getTrophyArtAsset, getTrophyVisualMeta } from '../components/academy/QuizMasteryArtwork';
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
  if (achievement.category === 'daily_quiz_mastery') {
    return renderDailyQuizMasteryCardPng(achievement, options);
  }
  if (achievement.category === 'trophy_milestone') {
    return renderTrophyMilestoneCardPng(achievement, options);
  }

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


export function buildDailyQuizShareAchievement(
  result: QuizMasteryResult,
  _lang: 'en' | 'ta' = 'en'
): StudentAchievementItem {
  const course = (result.course_name || '').trim();
  const batch = (result.batch_name || '').trim();
  const topic = (result.topic || result.quiz_title || 'Live Quiz').trim();
  return {
    id: 900000 + Number(result.live_quiz_id || 1),
    achievement_key: `daily_quiz_mastery:${result.live_quiz_id}`,
    category: 'daily_quiz_mastery',
    template_key: 'daily_quiz_mastery',
    title_en: 'Daily Quiz Completed!',
    title_ta: 'தினசரி வினாடி-வினா முடிந்தது!',
    subtitle_en: `${course}${batch ? ` | ${batch}` : ''}`,
    subtitle_ta: `${course}${batch ? ` | ${batch}` : ''}`,
    description_en: `Quiz Topic: ${topic} • Today's Stars: ${result.today_stars} • Total Mastery Stars: ${result.total_mastery_stars}`,
    description_ta: `தலைப்பு: ${topic} • இன்றைய நட்சத்திரங்கள்: ${result.today_stars} • மொத்த நட்சத்திரங்கள்: ${result.total_mastery_stars}`,
    congrats_en: 'Keep learning, keep shining!',
    congrats_ta: 'தொடர்ந்து கற்று ஒளிவீசுங்கள்!',
    source_type: 'live_quiz',
    source_id: String(result.live_quiz_id),
    course_name: course,
    score_correct: result.correct_answers,
    score_total: result.total_questions,
    score_percent: result.accuracy_percent,
    xp_earned: 0,
    coins_earned: 0,
    metadata_json: {
      course_name: course,
      batch_name: batch,
      topic,
      quiz_title: result.quiz_title,
      today_stars: result.today_stars,
      stars_earned: result.stars_earned,
      total_mastery_stars: result.total_mastery_stars,
      next_trophy: result.next_trophy,
    },
    achieved_at: result.completed_at || new Date().toISOString(),
    celebrated_at: null,
    shared_count: 0,
    last_shared_at: null,
  };
}

export function buildTrophyMilestoneShareAchievement(
  trophy: TrophyMilestoneItem,
  totalMasteryStars: number,
  context?: { courseName?: string; batchName?: string }
): StudentAchievementItem {
  const course = (trophy.course_name || context?.courseName || '').trim();
  const batch = (trophy.batch_name || context?.batchName || '').trim();
  return {
    id: 950000 + Number(trophy.threshold_stars || 30),
    achievement_key: `trophy_milestone:${trophy.code}`,
    category: 'trophy_milestone',
    template_key: `trophy_${trophy.tier}`,
    title_en: `Milestone Unlocked! ${trophy.title_en}`,
    title_ta: `மைல்கல் திறக்கப்பட்டது! ${trophy.title_ta}`,
    subtitle_en: `${trophy.title_en} (${trophy.threshold_stars} Stars)`,
    subtitle_ta: `${trophy.title_ta} (${trophy.threshold_stars} நட்சத்திரங்கள்)`,
    description_en: `Unlocked ${trophy.title_en} with ${totalMasteryStars} Mastery Stars!`,
    description_ta: `${totalMasteryStars} தேர்ச்சி நட்சத்திரங்களுடன் ${trophy.title_ta} திறக்கப்பட்டது!`,
    congrats_en: 'Congratulations!',
    congrats_ta: 'வாழ்த்துக்கள்!',
    source_type: 'trophy_milestone',
    source_id: trophy.code,
    course_name: course,
    xp_earned: 0,
    coins_earned: 0,
    metadata_json: {
      milestone_code: trophy.code,
      tier: trophy.tier,
      title_en: trophy.title_en,
      title_ta: trophy.title_ta,
      threshold_stars: trophy.threshold_stars,
      total_mastery_stars: trophy.total_stars_at_unlock ?? totalMasteryStars,
      course_name: course,
      batch_name: batch,
    },
    achieved_at: trophy.unlocked_at || new Date().toISOString(),
    celebrated_at: trophy.celebrated_at || null,
    shared_count: 0,
    last_shared_at: null,
  };
}

function drawCrystalCluster(
  ctx: CanvasRenderingContext2D,
  baseX: number,
  baseY: number,
  flipX: 1 | -1,
  scale = 1
) {
  ctx.save();
  ctx.translate(baseX, baseY);
  ctx.scale(flipX * scale, scale);
  const drawShard = (dx: number, dy: number, w: number, h: number, rot: number, cTop: string, cBot: string) => {
    ctx.save();
    ctx.translate(dx, dy);
    ctx.rotate(rot);
    ctx.beginPath();
    ctx.moveTo(0, -h);
    ctx.lineTo(w * 0.55, -h * 0.25);
    ctx.lineTo(w * 0.4, 0);
    ctx.lineTo(-w * 0.4, 0);
    ctx.lineTo(-w * 0.55, -h * 0.25);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, -h, 0, 0);
    g.addColorStop(0, cTop);
    g.addColorStop(1, cBot);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  };
  drawShard(26, 0, 56, 145, 0.16, '#E879F9', '#6D28D9');
  drawShard(-16, 4, 48, 120, -0.28, '#67E8F9', '#2563EB');
  drawShard(64, 6, 42, 95, 0.42, '#C084FC', '#4C1D95');
  ctx.restore();
}

function renderTopCosmicBannerRibbon(
  ctx: CanvasRenderingContext2D,
  W: number,
  topText: string,
  bottomText: string,
  yTop: number
) {
  ctx.save();
  drawCrownCrest(ctx, W / 2, yTop - 10);
  drawOrnamentalLaurel(ctx, W / 2 - 270, yTop + 135, -1, 1.05);
  drawOrnamentalLaurel(ctx, W / 2 + 270, yTop + 135, 1, 1.05);

  const w1 = 620;
  const h1 = 82;
  const x1 = (W - w1) / 2;
  const y1 = yTop + 16;
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 14;
  const g1 = ctx.createLinearGradient(x1, y1, x1, y1 + h1);
  g1.addColorStop(0, '#FEF08A');
  g1.addColorStop(1, '#F59E0B');
  roundRectPath(ctx, x1, y1, w1, h1, 28);
  ctx.fillStyle = g1;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#FFFBEB';
  ctx.stroke();

  const f1 = fitFontSize(ctx, topText, 48, 28, w1 - 48, '900');
  ctx.font = `900 ${f1}px ${FONT_STACK}`;
  ctx.fillStyle = '#4C1D95';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(topText, W / 2, y1 + h1 / 2 + 1);

  if (bottomText) {
    const w2 = 720;
    const h2 = 88;
    const x2 = (W - w2) / 2;
    const y2 = y1 + h1 - 10;
    ctx.shadowColor = 'rgba(0,0,0,0.5)';
    ctx.shadowBlur = 16;
    const g2 = ctx.createLinearGradient(x2, y2, x2, y2 + h2);
    g2.addColorStop(0, '#9333EA');
    g2.addColorStop(1, '#5B21B6');
    roundRectPath(ctx, x2, y2, w2, h2, 34);
    ctx.fillStyle = g2;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.lineWidth = 4.5;
    ctx.strokeStyle = '#FACC15';
    ctx.stroke();

    const f2 = fitFontSize(ctx, bottomText, 52, 30, w2 - 54, '900');
    ctx.font = `900 ${f2}px ${FONT_STACK}`;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(bottomText, W / 2, y2 + h2 / 2 + 1);
  }
  ctx.restore();
}

function drawOptionalNameBanner(
  ctx: CanvasRenderingContext2D,
  W: number,
  y: number,
  displayName: string,
  withCrown = false
): number {
  const clean = (displayName || '').trim();
  if (!clean) return y;
  const rw = 740;
  const rh = 78;
  const rx = (W - rw) / 2;
  ctx.save();
  ctx.fillStyle = '#D97706';
  ctx.beginPath();
  ctx.moveTo(rx - 32, y + 14);
  ctx.lineTo(rx + 14, y + 14);
  ctx.lineTo(rx + 14, y + rh - 4);
  ctx.lineTo(rx - 32, y + rh - 4);
  ctx.lineTo(rx - 14, y + rh / 2 + 5);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(rx + rw + 32, y + 14);
  ctx.lineTo(rx + rw - 14, y + 14);
  ctx.lineTo(rx + rw - 14, y + rh - 4);
  ctx.lineTo(rx + rw + 32, y + rh - 4);
  ctx.lineTo(rx + rw + 14, y + rh / 2 + 5);
  ctx.closePath();
  ctx.fill();

  ctx.shadowColor = 'rgba(0,0,0,0.42)';
  ctx.shadowBlur = 14;
  const rg = ctx.createLinearGradient(rx, y, rx, y + rh);
  rg.addColorStop(0, withCrown ? '#6D28D9' : '#FEF08A');
  rg.addColorStop(1, withCrown ? '#3B0764' : '#F59E0B');
  roundRectPath(ctx, rx, y, rw, rh, 39);
  ctx.fillStyle = rg;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.lineWidth = 4.5;
  ctx.strokeStyle = '#FACC15';
  ctx.stroke();

  if (withCrown) {
    drawCrownCrest(ctx, W / 2, y - 14);
  }
  const sz = fitFontSize(ctx, clean, 40, 24, rw - 72, '900');
  ctx.font = `900 ${sz}px ${FONT_STACK}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = withCrown ? '#FFFFFF' : '#3B0764';
  ctx.fillText(clean, W / 2, y + rh / 2 + 1);
  ctx.restore();
  return y + rh + 24;
}

function drawCourseBatchWhitePill(
  ctx: CanvasRenderingContext2D,
  W: number,
  y: number,
  courseName: string,
  batchName: string
): number {
  const cTxt = (courseName || '').trim();
  const bTxt = (batchName || '').trim();
  if (!cTxt && !bTxt) return y;
  const pw = 920;
  const ph = 78;
  const px = (W - pw) / 2;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.32)';
  ctx.shadowBlur = 14;
  roundRectPath(ctx, px, y, pw, ph, 26);
  ctx.fillStyle = '#F8FAFC';
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#DDD6FE';
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#3B0764';
  if (cTxt && bTxt) {
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(W / 2, y + 16);
    ctx.lineTo(W / 2, y + ph - 16);
    ctx.stroke();

    const cLabel = `📘 ${cTxt}`;
    const bLabel = `👥 ${bTxt}`;
    const fC = fitFontSize(ctx, cLabel, 28, 19, pw / 2 - 44, '900');
    ctx.font = `900 ${fC}px ${FONT_STACK}`;
    ctx.fillText(cLabel, px + pw * 0.25, y + ph / 2 + 1);
    const fB = fitFontSize(ctx, bLabel, 28, 19, pw / 2 - 44, '900');
    ctx.font = `900 ${fB}px ${FONT_STACK}`;
    ctx.fillText(bLabel, px + pw * 0.75, y + ph / 2 + 1);
  } else {
    const single = `📘 ${cTxt || bTxt}`;
    const fS = fitFontSize(ctx, single, 30, 20, pw - 56, '900');
    ctx.font = `900 ${fS}px ${FONT_STACK}`;
    ctx.fillText(single, W / 2, y + ph / 2 + 1);
  }
  ctx.restore();
  return y + ph + 16;
}

function drawFooterGoldRibbon(ctx: CanvasRenderingContext2D, W: number, y: number, label: string) {
  const w = 780;
  const h = 88;
  const x = (W - w) / 2;
  ctx.save();
  ctx.fillStyle = '#B45309';
  ctx.beginPath();
  ctx.moveTo(x - 42, y + 14);
  ctx.lineTo(x + 18, y + 14);
  ctx.lineTo(x + 18, y + h + 8);
  ctx.lineTo(x - 42, y + h + 8);
  ctx.lineTo(x - 20, y + h / 2 + 10);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x + w + 42, y + 14);
  ctx.lineTo(x + w - 18, y + 14);
  ctx.lineTo(x + w - 18, y + h + 8);
  ctx.lineTo(x + w + 42, y + h + 8);
  ctx.lineTo(x + w + 20, y + h / 2 + 10);
  ctx.closePath();
  ctx.fill();

  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 16;
  const gg = ctx.createLinearGradient(x, y, x, y + h);
  gg.addColorStop(0, '#FEF08A');
  gg.addColorStop(0.5, '#FACC15');
  gg.addColorStop(1, '#F59E0B');
  roundRectPath(ctx, x, y, w, h, 26);
  ctx.fillStyle = gg;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#FFFBEB';
  ctx.stroke();

  const lines = wrapTextLines(ctx, label, w - 70, 2);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#4C1D95';
  const fz = lines.length > 1 ? 31 : fitFontSize(ctx, lines[0], 38, 24, w - 64, '900');
  ctx.font = `900 ${fz}px ${FONT_STACK}`;
  const gap = fz * 1.12;
  const startY = y + h / 2 - ((lines.length - 1) * gap) / 2;
  lines.forEach((ln, idx) => ctx.fillText(ln, W / 2, startY + idx * gap));
  ctx.restore();
}

async function renderDailyQuizMasteryCardPng(
  achievement: StudentAchievementItem,
  options: { lang: 'en' | 'ta'; displayName: string }
): Promise<RenderedAchievementCard> {
  const W = 1080;
  const H = 1920;
  const lang = options.lang;
  const filename = `DinoSpeak_Daily_Quiz_Mastery_1080x1920.png`;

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

  const meta = achievement.metadata_json || {};
  const courseName = String(meta.course_name || achievement.course_name || '');
  const batchName = String(meta.batch_name || '');
  const topic = String(meta.topic || meta.quiz_title || 'Live Quiz');
  const todayStars = Math.max(0, Number(meta.today_stars ?? meta.stars_earned ?? 0));
  const totalStars = Math.max(0, Number(meta.total_mastery_stars ?? 0));
  const nextTrophy = meta.next_trophy || {};
  const nextTitle =
    lang === 'ta'
      ? String(nextTrophy.title_ta || nextTrophy.title_en || 'Silver Master')
      : String(nextTrophy.title_en || 'Silver Master');
  const nextThreshold = Math.max(1, Number(nextTrophy.threshold_stars || 30));
  const nextPct = Math.max(0, Math.min(100, Number(nextTrophy.progress_percent ?? 0)));

  // 1. Deep cosmic purple gradient
  const bg = ctx.createRadialGradient(W / 2, 650, 90, W / 2, 760, 1080);
  bg.addColorStop(0, '#6D28D9');
  bg.addColorStop(0.45, '#3B0764');
  bg.addColorStop(1, '#1E1044');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // 2. Hero Mascot blended cleanly in upper cosmic stage
  const heroUri = resolveAssetUri(QUIZ_MASCOT_ART.trophyCelebrate);
  const heroImg = await loadHtmlImage(heroUri);
  if (heroImg && heroImg.naturalWidth > 0) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(W / 2, 640, 320, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(heroImg, W / 2 - 315, 325, 630, 630);
    ctx.restore();

    // Soft radial vignette edge melt
    const edgeGlow = ctx.createRadialGradient(W / 2, 640, 210, W / 2, 640, 326);
    edgeGlow.addColorStop(0, 'rgba(59, 7, 100, 0)');
    edgeGlow.addColorStop(1, 'rgba(59, 7, 100, 0.92)');
    ctx.fillStyle = edgeGlow;
    ctx.fillRect(W / 2 - 330, 310, 660, 660);
  }

  // Stars & sparkles around hero
  drawGoldStar3D(ctx, 130, 110, 26, 12);
  drawGoldStar3D(ctx, W - 130, 110, 26, 12);
  drawSparkle4(ctx, 108, 430, 18, '#FEF08A');
  drawSparkle4(ctx, W - 108, 440, 18, '#FEF08A');
  drawConfettiPieces(ctx, W);

  // 3. Top Logo + Tagline + "Daily Quiz Completed!" Ribbon
  drawDinoSpeakHeader(ctx, W);
  renderTopCosmicBannerRibbon(
    ctx,
    W,
    lang === 'ta' ? 'தினசரி வினாடி-வினா' : 'Daily Quiz',
    lang === 'ta' ? 'முடிந்தது!' : 'Completed!',
    198
  );

  // 4. Body sections starting below Dino
  let curY = 930;
  curY = drawOptionalNameBanner(ctx, W, curY, options.displayName, false);
  curY = drawCourseBatchWhitePill(ctx, W, curY, courseName, batchName);

  // Quiz Topic white pill
  const topicW = 920;
  const topicH = 74;
  const topicX = (W - topicW) / 2;
  ctx.save();
  roundRectPath(ctx, topicX, curY, topicW, topicH, 26);
  ctx.fillStyle = '#F8FAFC';
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#DDD6FE';
  ctx.stroke();
  const topicLine =
    lang === 'ta' ? `🎯 வினாடி தலைப்பு : ${topic}` : `🎯 Quiz Topic : ${topic}`;
  const tfz = fitFontSize(ctx, topicLine, 30, 19, topicW - 60, '900');
  ctx.font = `900 ${tfz}px ${FONT_STACK}`;
  ctx.fillStyle = '#3B0764';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(topicLine, W / 2, curY + topicH / 2 + 1);
  ctx.restore();
  curY += topicH + 22;

  // 5. Dual Cards: Today's Stars | Total Mastery Stars
  const boxW = 446;
  const boxH = 224;
  const gap = 28;
  const lx = (W - (boxW * 2 + gap)) / 2;
  const rx = lx + boxW + gap;

  const drawCosmicStatBox = (bx: number, by: number, title: string) => {
    ctx.save();
    ctx.shadowColor = 'rgba(232, 121, 249, 0.35)';
    ctx.shadowBlur = 18;
    const bgBox = ctx.createLinearGradient(bx, by, bx, by + boxH);
    bgBox.addColorStop(0, 'rgba(76, 29, 149, 0.92)');
    bgBox.addColorStop(1, 'rgba(46, 16, 101, 0.95)');
    roundRectPath(ctx, bx, by, boxW, boxH, 30);
    ctx.fillStyle = bgBox;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = '#F5D0FE';
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const hdrSz = fitFontSize(ctx, title, 28, 20, boxW - 36, '900');
    ctx.font = `900 ${hdrSz}px ${FONT_STACK}`;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(title, bx + boxW / 2, by + 44);
    ctx.restore();
  };

  drawCosmicStatBox(lx, curY, lang === 'ta' ? 'இன்றைய நட்சத்திரங்கள்' : "Today's Stars");
  drawCosmicStatBox(rx, curY, lang === 'ta' ? 'மொத்த நட்சத்திரங்கள்' : 'Total Mastery Stars');

  // Inside Left Box: 3D Stars for Today's Stars
  if (todayStars <= 3) {
    const count = 3;
    const spacing = 104;
    const startSx = lx + boxW / 2 - spacing;
    for (let i = 0; i < count; i += 1) {
      const sx = startSx + i * spacing;
      const sy = curY + 138;
      if (i < todayStars) {
        drawGoldStar3D(ctx, sx, sy, 42, 19);
      } else {
        ctx.save();
        ctx.globalAlpha = 0.25;
        drawGoldStar3D(ctx, sx, sy, 42, 19);
        ctx.restore();
      }
    }
  } else {
    drawGoldStar3D(ctx, lx + boxW / 2 - 58, curY + 138, 42, 19);
    ctx.save();
    ctx.font = `900 66px ${FONT_STACK}`;
    ctx.fillStyle = '#FACC15';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`×${todayStars}`, lx + boxW / 2 - 2, curY + 140);
    ctx.restore();
  }

  // Inside Right Box: Total Mastery Stars numeric + small laurels
  ctx.save();
  drawOrnamentalLaurel(ctx, rx + 96, curY + 190, -1, 0.56);
  drawOrnamentalLaurel(ctx, rx + boxW - 96, curY + 190, 1, 0.56);
  ctx.font = `900 84px ${FONT_STACK}`;
  ctx.fillStyle = '#FACC15';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(totalStars), rx + boxW / 2, curY + 142);
  ctx.restore();
  curY += boxH + 22;

  // 6. Next Trophy Target bar
  const barCardW = 920;
  const barCardH = 148;
  const barCardX = (W - barCardW) / 2;
  ctx.save();
  roundRectPath(ctx, barCardX, curY, barCardW, barCardH, 30);
  ctx.fillStyle = 'rgba(46, 16, 101, 0.94)';
  ctx.fill();
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = '#F5D0FE';
  ctx.stroke();

  const tierArtUri = resolveAssetUri(getTrophyArtAsset(String(nextTrophy.tier || 'silver')));
  const nextImg = await loadHtmlImage(tierArtUri);
  if (nextImg && nextImg.naturalWidth > 0) {
    ctx.save();
    roundRectPath(ctx, barCardX + 20, curY + 18, 110, 110, 22);
    ctx.clip();
    ctx.drawImage(nextImg, barCardX + 20, curY + 18, 110, 110);
    ctx.restore();
  }

  const targetText =
    nextTrophy.all_unlocked
      ? lang === 'ta'
        ? 'அனைத்து கோப்பைகளும் திறக்கப்பட்டன!'
        : 'All Master Trophies Unlocked!'
      : lang === 'ta'
        ? `அடுத்த இலக்கு: ${nextTitle} (${nextThreshold} ★)`
        : `Next Trophy Target  ${nextTitle} (${nextThreshold} Stars)`;
  const nfSize = fitFontSize(ctx, targetText, 27, 18, barCardW - 180, '900');
  ctx.font = `900 ${nfSize}px ${FONT_STACK}`;
  ctx.fillStyle = '#FEFCE8';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(targetText, barCardX + 150, curY + 46);

  const trackX = barCardX + 150;
  const trackY = curY + 76;
  const trackW = barCardW - 182;
  const trackH = 38;
  roundRectPath(ctx, trackX, trackY, trackW, trackH, 19);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = '#E879F9';
  ctx.stroke();

  const fillW = Math.max(nextPct > 0 ? 40 : 0, Math.round((trackW * nextPct) / 100));
  if (fillW > 0) {
    const fg = ctx.createLinearGradient(trackX, trackY, trackX + fillW, trackY);
    fg.addColorStop(0, '#FACC15');
    fg.addColorStop(1, '#F97316');
    roundRectPath(ctx, trackX + 3, trackY + 3, Math.max(24, fillW - 6), trackH - 6, 16);
    ctx.fillStyle = fg;
    ctx.fill();
  }
  ctx.restore();

  // 7. Bottom Ribbon + Crystals (ZERO URLs)
  drawCrystalCluster(ctx, 74, H - 8, 1, 1.1);
  drawCrystalCluster(ctx, W - 74, H - 8, -1, 1.1);
  drawFooterGoldRibbon(
    ctx,
    W,
    Math.min(H - 180, Math.max(curY + barCardH + 28, H - 210)),
    lang === 'ta' ? achievement.congrats_ta : achievement.congrats_en
  );

  // Subtle gold frame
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

async function renderTrophyMilestoneCardPng(
  achievement: StudentAchievementItem,
  options: { lang: 'en' | 'ta'; displayName: string }
): Promise<RenderedAchievementCard> {
  const W = 1080;
  const H = 1920;
  const lang = options.lang;
  const meta = achievement.metadata_json || {};
  const tierCode = String(meta.milestone_code || meta.tier || 'BRONZE_MASTER');
  const vmeta = getTrophyVisualMeta(tierCode);
  const safeTier = vmeta.tier;
  const filename = `DinoSpeak_Trophy_${safeTier}_1080x1920.png`;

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

  const titleText = lang === 'ta' ? vmeta.titleTa : vmeta.titleEn;
  const courseName = String(meta.course_name || achievement.course_name || '');
  const batchName = String(meta.batch_name || '');
  const totalStars = Math.max(vmeta.threshold, Number(meta.total_mastery_stars ?? vmeta.threshold));
  const dateText = formatAchievementDate(achievement.achieved_at, lang);

  // 1. Deep royal cosmic gradient
  const bg = ctx.createRadialGradient(W / 2, 620, 100, W / 2, 740, 1100);
  bg.addColorStop(0, '#5B21B6');
  bg.addColorStop(0.5, '#3B0764');
  bg.addColorStop(1, '#1E1044');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // 2. Spotlight Podium & Confetti
  const spot = ctx.createRadialGradient(W / 2, 610, 40, W / 2, 610, 380);
  spot.addColorStop(0, vmeta.glowRgba);
  spot.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = spot;
  ctx.fillRect(80, 230, W - 160, 760);

  drawConfettiPieces(ctx, W);
  drawSparkle4(ctx, 130, 420, 18, '#FEF08A');
  drawSparkle4(ctx, W - 130, 420, 18, '#FEF08A');

  // 3. Dino + Bespoke 3D Trophy Side-by-Side on Cosmic Podium
  const dinoImg = await loadHtmlImage(resolveAssetUri(QUIZ_MASCOT_ART.trophyCelebrate));
  const trophyImg = await loadHtmlImage(resolveAssetUri(getTrophyArtAsset(tierCode)));

  // Podium base ellipse
  ctx.save();
  const podGrad = ctx.createLinearGradient(0, 825, 0, 960);
  podGrad.addColorStop(0, '#7C3AED');
  podGrad.addColorStop(1, '#2E1065');
  ctx.beginPath();
  ctx.ellipse(W / 2, 875, 430, 85, 0, 0, Math.PI * 2);
  ctx.fillStyle = podGrad;
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = vmeta.borderHex;
  ctx.stroke();
  ctx.restore();

  if (dinoImg && dinoImg.naturalWidth > 0) {
    ctx.save();
    roundRectPath(ctx, 110, 455, 370, 370, 185);
    ctx.clip();
    ctx.drawImage(dinoImg, 110, 455, 370, 370);
    ctx.restore();
  }
  if (trophyImg && trophyImg.naturalWidth > 0) {
    ctx.save();
    ctx.shadowColor = vmeta.glowRgba;
    ctx.shadowBlur = 34;
    roundRectPath(ctx, W / 2 - 60, 345, 500, 500, 70);
    ctx.clip();
    ctx.drawImage(trophyImg, W / 2 - 60, 345, 500, 500);
    ctx.restore();
  }

  // 4. Header + "Milestone Unlocked!" Curved Gold Banner
  drawDinoSpeakHeader(ctx, W);
  renderTopCosmicBannerRibbon(
    ctx,
    W,
    lang === 'ta' ? 'மைல்கல் திறக்கப்பட்டது!' : 'Milestone Unlocked!',
    '',
    205
  );

  // 5. Tier Plaque Ribbon ("Bronze Master" / Silver / Gold / Diamond / Legendary)
  let curY = 895;
  ctx.save();
  const tierRibW = 790;
  const tierRibH = 92;
  const tierRibX = (W - tierRibW) / 2;
  ctx.shadowColor = 'rgba(0,0,0,0.48)';
  ctx.shadowBlur = 16;
  const tg = ctx.createLinearGradient(tierRibX, curY, tierRibX, curY + tierRibH);
  tg.addColorStop(0, vmeta.badgeBgTop);
  tg.addColorStop(1, vmeta.badgeBgBottom);
  roundRectPath(ctx, tierRibX, curY, tierRibW, tierRibH, 34);
  ctx.fillStyle = tg;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.lineWidth = 4.5;
  ctx.strokeStyle = vmeta.borderHex;
  ctx.stroke();

  drawGoldStar3D(ctx, tierRibX + 54, curY + tierRibH / 2, 18, 8);
  drawGoldStar3D(ctx, tierRibX + tierRibW - 54, curY + tierRibH / 2, 18, 8);

  const tierSz = fitFontSize(ctx, titleText, 48, 28, tierRibW - 140, '900');
  ctx.font = `900 ${tierSz}px ${FONT_STACK}`;
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(titleText, W / 2, curY + tierRibH / 2 + 1);
  ctx.restore();
  curY += tierRibH + 34;

  // 6. Optional Privacy-Safe Student Name Ribbon
  curY = drawOptionalNameBanner(ctx, W, curY, options.displayName, true);

  // 7. Course | Batch Pill + Achievement Date Pill
  curY = drawCourseBatchWhitePill(ctx, W, curY, courseName, batchName);

  const dtW = 780;
  const dtH = 74;
  const dtX = (W - dtW) / 2;
  ctx.save();
  roundRectPath(ctx, dtX, curY, dtW, dtH, 26);
  ctx.fillStyle = '#F8FAFC';
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#DDD6FE';
  ctx.stroke();
  const dateLbl = `📅  ${dateText}`;
  const dfz = fitFontSize(ctx, dateLbl, 30, 20, dtW - 56, '900');
  ctx.font = `900 ${dfz}px ${FONT_STACK}`;
  ctx.fillStyle = '#3B0764';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(dateLbl, W / 2, curY + dtH / 2 + 1);
  ctx.restore();
  curY += dtH + 24;

  // 8. Total Mastery Stars Pill
  const stW = 860;
  const stH = 114;
  const stX = (W - stW) / 2;
  ctx.save();
  ctx.shadowColor = 'rgba(250, 204, 21, 0.35)';
  ctx.shadowBlur = 18;
  roundRectPath(ctx, stX, curY, stW, stH, 57);
  ctx.fillStyle = 'rgba(46, 16, 101, 0.96)';
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.lineWidth = 4.5;
  ctx.strokeStyle = '#FACC15';
  ctx.stroke();

  drawGoldStar3D(ctx, stX + 68, curY + stH / 2, 32, 14);
  const starsLbl =
    lang === 'ta' ? 'மொத்த தேர்ச்சி நட்சத்திரங்கள்' : 'Total Mastery Stars';
  const slz = fitFontSize(ctx, starsLbl, 32, 20, 480, '900');
  ctx.font = `900 ${slz}px ${FONT_STACK}`;
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(starsLbl, stX + 124, curY + stH / 2 + 1);

  ctx.font = `900 58px ${FONT_STACK}`;
  ctx.fillStyle = '#FACC15';
  ctx.textAlign = 'right';
  ctx.fillText(String(totalStars), stX + stW - 56, curY + stH / 2 + 2);
  ctx.restore();

  // 9. Bottom Crystals & Congratulations Ribbon (ZERO URLs)
  drawCrystalCluster(ctx, 74, H - 8, 1, 1.1);
  drawCrystalCluster(ctx, W - 74, H - 8, -1, 1.1);
  drawFooterGoldRibbon(
    ctx,
    W,
    Math.min(H - 180, Math.max(curY + stH + 30, H - 210)),
    lang === 'ta' ? 'வாழ்த்துக்கள்!' : 'Congratulations!'
  );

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
