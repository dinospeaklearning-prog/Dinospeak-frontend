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

function drawStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  spikes: number,
  outerR: number,
  innerR: number,
  fillStyle: string,
  strokeStyle?: string,
  lineWidth = 2
) {
  let rot = (Math.PI / 2) * 3;
  const step = Math.PI / spikes;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cx, cy - outerR);
  for (let i = 0; i < spikes; i += 1) {
    ctx.lineTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR);
    rot += step;
    ctx.lineTo(cx + Math.cos(rot) * innerR, cy + Math.sin(rot) * innerR);
    rot += step;
  }
  ctx.closePath();
  ctx.fillStyle = fillStyle;
  ctx.fill();
  if (strokeStyle) {
    ctx.strokeStyle = strokeStyle;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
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
  ctx.quadraticCurveTo(cx + size * 0.16, cy - size * 0.16, cx + size, cy);
  ctx.quadraticCurveTo(cx + size * 0.16, cy + size * 0.16, cx, cy + size);
  ctx.quadraticCurveTo(cx - size * 0.16, cy + size * 0.16, cx - size, cy);
  ctx.quadraticCurveTo(cx - size * 0.16, cy - size * 0.16, cx, cy - size);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawLaurelSprig(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  dir: 1 | -1,
  scale = 1
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(dir * scale, scale);
  ctx.fillStyle = '#FACC15';
  ctx.strokeStyle = '#92400E';
  ctx.lineWidth = 1.6;
  const leaves = [
    { x: 0, y: 0, a: -0.4 },
    { x: 14, y: -14, a: -0.55 },
    { x: 24, y: -32, a: -0.75 },
    { x: 28, y: -52, a: -0.95 },
    { x: -12, y: -16, a: -0.2 },
    { x: -4, y: -36, a: -0.4 },
    { x: 8, y: -56, a: -0.6 },
  ];
  for (const lf of leaves) {
    ctx.save();
    ctx.translate(lf.x, lf.y);
    ctx.rotate(lf.a);
    ctx.beginPath();
    ctx.ellipse(0, 0, 12, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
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
    // Fit trailing ellipsis if truncated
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
  // Cute grad cap badge above O/S
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.font = `900 76px ${FONT_STACK}`;
  const dinoW = ctx.measureText('Dino').width;
  const speakW = ctx.measureText('Speak').width;
  const totalW = dinoW + speakW;
  const startX = W / 2 - totalW / 2;
  const logoY = 66;

  // White outline halo
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 14;
  ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 4;
  ctx.textAlign = 'left';
  ctx.strokeText('Dino', startX, logoY);
  ctx.strokeText('Speak', startX + dinoW, logoY);

  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  const dinoGrad = ctx.createLinearGradient(0, logoY - 34, 0, logoY + 34);
  dinoGrad.addColorStop(0, '#4ADE80');
  dinoGrad.addColorStop(1, '#15803D');
  ctx.fillStyle = dinoGrad;
  ctx.fillText('Dino', startX, logoY);

  const speakGrad = ctx.createLinearGradient(0, logoY - 34, 0, logoY + 34);
  speakGrad.addColorStop(0, '#FDBA74');
  speakGrad.addColorStop(0.5, '#F97316');
  speakGrad.addColorStop(1, '#C2410C');
  ctx.fillStyle = speakGrad;
  ctx.fillText('Speak', startX + dinoW, logoY);

  // "Learn • Practice • Play" cream pill
  const tagText = 'Learn • Practice • Play';
  const pillW = 368;
  const pillH = 38;
  const pillX = (W - pillW) / 2;
  const pillY = 114;
  roundRectPath(ctx, pillX, pillY, pillW, pillH, 19);
  ctx.fillStyle = '#FEFCE8';
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = '#FACC15';
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.font = `800 22px ${FONT_STACK}`;
  ctx.fillStyle = '#14532D';
  ctx.fillText(tagText, W / 2, pillY + pillH / 2 + 1);
  ctx.restore();
}

/**
 * Generates an actual 1080 × 1920 portrait (9:16) PNG image for WhatsApp Status / Instagram Stories.
 * Strictly NEVER draws website URLs, Vercel branding, external links, app controls, or private PII.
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
    return {
      dataUrl: '',
      blob: null,
      file: null,
      width: W,
      height: H,
      filename,
    };
  }

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return { dataUrl: '', blob: null, file: null, width: W, height: H, filename };
  }

  // Ensure fonts ready when supported
  if (typeof document !== 'undefined' && (document as any).fonts?.ready) {
    try {
      await (document as any).fonts.ready;
    } catch {
      // continue
    }
  }

  // 1. Base rich gradient background
  const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
  bgGrad.addColorStop(0, theme.bgTop);
  bgGrad.addColorStop(0.52, theme.bgMid);
  bgGrad.addColorStop(1, theme.bgBottom);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // Subtle celebratory sunburst rays in upper hero stage
  ctx.save();
  ctx.translate(W / 2, 595);
  for (let i = 0; i < 16; i += 1) {
    ctx.rotate((Math.PI * 2) / 16);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-42, -560);
    ctx.lineTo(42, -560);
    ctx.closePath();
    ctx.fillStyle = 'rgba(254, 240, 138, 0.06)';
    ctx.fill();
  }
  ctx.restore();

  // 2. Load & paint cute 3D baby dino artwork inside lush framed hero stage
  const artUri = resolveAssetUri(theme.artworkAsset);
  const heroImg = await loadHtmlImage(artUri);
  const artTop = 212;
  const artHeight = 778;
  const artSideMargin = 48;
  const artWidth = W - artSideMargin * 2;

  ctx.save();
  roundRectPath(ctx, artSideMargin, artTop, artWidth, artHeight, 44);
  ctx.clip();

  if (heroImg && heroImg.naturalWidth > 0) {
    const imgAspect = heroImg.naturalWidth / heroImg.naturalHeight;
    const boxAspect = artWidth / artHeight;
    let drawW = artWidth;
    let drawH = artHeight;
    let drawX = artSideMargin;
    let drawY = artTop;
    const cropBias =
      achievement.category === 'ultimate_adventure' ||
      achievement.category === 'world_complete'
        ? 0.46
        : achievement.category === 'course_complete'
          ? 0.22
          : 0.36;
    if (imgAspect > boxAspect) {
      drawH = artHeight;
      drawW = drawH * imgAspect;
      drawX = artSideMargin - (drawW - artWidth) / 2;
    } else {
      drawW = artWidth;
      drawH = drawW / imgAspect;
      drawY = artTop - Math.max(0, (drawH - artHeight) * cropBias);
    }
    ctx.drawImage(heroImg, drawX, drawY, drawW, drawH);
  }

  // Soft top & bottom gradient feathering inside art window so ribbons pop cleanly
  const topScrim = ctx.createLinearGradient(0, artTop, 0, artTop + 130);
  topScrim.addColorStop(0, `${theme.bgTop}E6`);
  topScrim.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = topScrim;
  ctx.fillRect(artSideMargin, artTop, artWidth, 130);

  const botScrim = ctx.createLinearGradient(0, artTop + artHeight - 170, 0, artTop + artHeight);
  botScrim.addColorStop(0, 'rgba(0,0,0,0)');
  botScrim.addColorStop(1, `${theme.bgBottom}F2`);
  ctx.fillStyle = botScrim;
  ctx.fillRect(artSideMargin, artTop + artHeight - 170, artWidth, 170);
  ctx.restore();

  // Outer gold portrait frame around hero illustration
  ctx.save();
  const frameGrad = ctx.createLinearGradient(0, artTop, W, artTop + artHeight);
  frameGrad.addColorStop(0, theme.frameGoldLight);
  frameGrad.addColorStop(0.5, theme.plaqueBorder);
  frameGrad.addColorStop(1, theme.frameGoldDark);
  roundRectPath(ctx, artSideMargin, artTop, artWidth, artHeight, 44);
  ctx.lineWidth = 6;
  ctx.strokeStyle = frameGrad;
  ctx.stroke();
  ctx.restore();

  // 3. Dynamic achievement crest overlay on hero (Rank #1/#2/#3 or Streak Days or Level Milestone)
  if (achievement.category === 'streak_milestone' && achievement.streak_days) {
    ctx.save();
    const cx = W - 185;
    const cy = 435;
    const badgeGrad = ctx.createLinearGradient(cx - 75, cy - 85, cx + 75, cy + 85);
    badgeGrad.addColorStop(0, '#FFFBEB');
    badgeGrad.addColorStop(1, '#FDE047');
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.arc(cx, cy, 86, 0, Math.PI * 2);
    ctx.fillStyle = badgeGrad;
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#D97706';
    ctx.stroke();
    ctx.shadowBlur = 0;

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 54px ${FONT_STACK}`;
    ctx.fillStyle = '#9A3412';
    ctx.fillText(`${achievement.streak_days}`, cx, cy - 12);
    ctx.font = `900 24px ${FONT_STACK}`;
    ctx.fillStyle = '#6D28D9';
    ctx.fillText(lang === 'ta' ? 'நாட்கள்' : 'DAYS', cx, cy + 34);
    ctx.restore();
  } else if (achievement.category === 'live_quiz_top_three' && achievement.rank_position) {
    ctx.save();
    const cx = W - 180;
    const cy = 385;
    const rankNum = achievement.rank_position;
    const medalFill = rankNum === 1 ? '#FACC15' : rankNum === 2 ? '#E2E8F0' : '#FB923C';
    const medalStroke = rankNum === 1 ? '#B45309' : rankNum === 2 ? '#475569' : '#9A3412';
    ctx.shadowColor = 'rgba(0,0,0,0.5)';
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.arc(cx, cy, 78, 0, Math.PI * 2);
    ctx.fillStyle = medalFill;
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = medalStroke;
    ctx.stroke();
    ctx.shadowBlur = 0;

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 50px ${FONT_STACK}`;
    ctx.fillStyle = '#1E293B';
    ctx.fillText(`#${rankNum}`, cx, cy - 6);
    ctx.font = `900 20px ${FONT_STACK}`;
    ctx.fillText(lang === 'ta' ? 'இடம்' : 'RANK', cx, cy + 34);
    ctx.restore();
  } else if (achievement.category === 'level_milestone' && achievement.level_number) {
    ctx.save();
    const cx = W - 180;
    const cy = 385;
    ctx.shadowColor = 'rgba(0,0,0,0.5)';
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.arc(cx, cy, 78, 0, Math.PI * 2);
    ctx.fillStyle = '#FACC15';
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#6D28D9';
    ctx.stroke();
    ctx.shadowBlur = 0;

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 20px ${FONT_STACK}`;
    ctx.fillStyle = '#4C1D95';
    ctx.fillText('LEVEL', cx, cy - 28);
    ctx.font = `900 52px ${FONT_STACK}`;
    ctx.fillText(`${achievement.level_number}`, cx, cy + 16);
    ctx.restore();
  }

  // 4. Scattered golden stars & sparkling confetti accents
  const stars = [
    { x: 96, y: 295, r: 24 },
    { x: 984, y: 315, r: 22 },
    { x: 112, y: 740, r: 20 },
    { x: 968, y: 730, r: 24 },
    { x: 95, y: 1445, r: 16 },
    { x: 985, y: 1460, r: 16 },
  ];
  for (const st of stars) {
    drawStar(ctx, st.x, st.y, 5, st.r, st.r * 0.45, '#FACC15', '#B45309', 2);
  }
  const sparkles = [
    { x: 170, y: 195, s: 18 },
    { x: 910, y: 195, s: 18 },
    { x: 82, y: 1180, s: 16 },
    { x: 998, y: 1180, s: 16 },
    { x: 145, y: 1690, s: 16 },
    { x: 935, y: 1690, s: 16 },
  ];
  for (const sp of sparkles) {
    drawSparkle4(ctx, sp.x, sp.y, sp.s, '#FEF08A');
  }

  // 5. Top DinoSpeak Logo + Tagline
  drawDinoSpeakHeader(ctx, W);

  // 6. Curved Metallic "Achievement Unlocked!" Ribbon
  const topRibW = 790;
  const topRibH = 68;
  const topRibX = (W - topRibW) / 2;
  const topRibY = 172;
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 5;
  const topRibGrad = ctx.createLinearGradient(topRibX, topRibY, topRibX, topRibY + topRibH);
  topRibGrad.addColorStop(0, theme.topRibbonBgTop);
  topRibGrad.addColorStop(1, theme.topRibbonBgBottom);
  roundRectPath(ctx, topRibX, topRibY, topRibW, topRibH, 34);
  ctx.fillStyle = topRibGrad;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.lineWidth = 4;
  ctx.strokeStyle = theme.frameGoldLight;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const topBannerLabel =
    lang === 'ta' ? '✨ சாதனை திறக்கப்பட்டது! ✨' : '✨ Achievement Unlocked! ✨';
  const topFontSz = fitFontSize(ctx, topBannerLabel, 34, 24, topRibW - 60);
  ctx.font = `900 ${topFontSz}px ${FONT_STACK}`;
  ctx.fillStyle = '#FEF08A';
  ctx.fillText(topBannerLabel, W / 2, topRibY + topRibH / 2 + 1);
  ctx.restore();

  // 7. Grand Ornamental Achievement Title Plaque (Y = 930..1120)
  const plaqueW = 920;
  const plaqueH = 168;
  const plaqueX = (W - plaqueW) / 2;
  const plaqueY = 936;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 22;
  ctx.shadowOffsetY = 8;
  const plGrad = ctx.createLinearGradient(plaqueX, plaqueY, plaqueX, plaqueY + plaqueH);
  plGrad.addColorStop(0, theme.plaqueBgTop);
  plGrad.addColorStop(1, theme.plaqueBgBottom);
  roundRectPath(ctx, plaqueX, plaqueY, plaqueW, plaqueH, 38);
  ctx.fillStyle = plGrad;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.lineWidth = 7;
  ctx.strokeStyle = theme.plaqueBorder;
  ctx.stroke();
  ctx.restore();

  drawLaurelSprig(ctx, plaqueX + 58, plaqueY + plaqueH - 28, 1, 1.15);
  drawLaurelSprig(ctx, plaqueX + plaqueW - 58, plaqueY + plaqueH - 28, -1, 1.15);

  const mainTitle = lang === 'ta' ? achievement.title_ta || achievement.title_en : achievement.title_en;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  let titleFontSize = 58;
  ctx.font = `900 ${titleFontSize}px ${FONT_STACK}`;
  let titleLines = wrapTextLines(ctx, mainTitle, plaqueW - 190, 2);
  while (
    titleFontSize > 34 &&
    (titleLines.some((l) => ctx.measureText(l).width > plaqueW - 185) || titleLines.length > 2)
  ) {
    titleFontSize -= 3;
    ctx.font = `900 ${titleFontSize}px ${FONT_STACK}`;
    titleLines = wrapTextLines(ctx, mainTitle, plaqueW - 190, 2);
  }
  const lineGap = titleFontSize * 1.14;
  const startTextY =
    plaqueY + plaqueH / 2 - ((titleLines.length - 1) * lineGap) / 2;

  const isLightPlaque = theme.plaqueBgTop === '#FACC15' || theme.plaqueBgTop === '#F59E0B';
  titleLines.forEach((line, idx) => {
    const ly = startTextY + idx * lineGap;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = isLightPlaque ? '#78350F' : '#1E1B4B';
    ctx.lineWidth = 8;
    ctx.strokeText(line, W / 2, ly);
    ctx.fillStyle = isLightPlaque ? '#FEFCE8' : '#FDE047';
    ctx.fillText(line, W / 2, ly);
  });
  ctx.restore();

  // 8. Privacy-Friendly Student Name Scroll Ribbon (Y = 1126..1216)
  const nameRibbonW = 730;
  const nameRibbonH = 78;
  const nameRibbonX = (W - nameRibbonW) / 2;
  const nameRibbonY = 1126;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.35)';
  ctx.shadowBlur = 12;
  roundRectPath(ctx, nameRibbonX, nameRibbonY, nameRibbonW, nameRibbonH, 39);
  ctx.fillStyle = '#FEFCE8';
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.lineWidth = 4.5;
  ctx.strokeStyle = '#F59E0B';
  ctx.stroke();

  const cleanStudentName = (options.displayName || '').trim() || (lang === 'ta' ? 'டினோஸ்பீக் சாம்பியன்' : 'DinoSpeak Champion');
  const displayLabel = `👤 ${cleanStudentName}`;
  const nameFontSz = fitFontSize(ctx, displayLabel, 38, 22, nameRibbonW - 90, '900');
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 ${nameFontSz}px ${FONT_STACK}`;
  ctx.fillStyle = '#14532D';
  ctx.fillText(displayLabel, W / 2, nameRibbonY + nameRibbonH / 2 + 1);
  ctx.restore();

  // 9. Subtitle & Achievement-Specific Detail Panels (Y = 1226..1470)
  const subtitleTxt =
    lang === 'ta'
      ? achievement.subtitle_ta || achievement.subtitle_en
      : achievement.subtitle_en;
  const detailTxt =
    lang === 'ta'
      ? achievement.description_ta || achievement.description_en
      : achievement.description_en;

  // Main detail cream card
  const infoCardW = 910;
  const infoCardH = 118;
  const infoCardX = (W - infoCardW) / 2;
  const infoCardY = 1230;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.35)';
  ctx.shadowBlur = 14;
  roundRectPath(ctx, infoCardX, infoCardY, infoCardW, infoCardH, 30);
  ctx.fillStyle = theme.pillBg;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.lineWidth = 4;
  ctx.strokeStyle = theme.frameGoldLight;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 38px ${FONT_STACK}`;
  const detailLines = wrapTextLines(ctx, detailTxt, infoCardW - 70, 2);
  let detFontSz = 38;
  while (detFontSz > 24 && detailLines.some((l) => ctx.measureText(l).width > infoCardW - 70)) {
    detFontSz -= 2;
    ctx.font = `900 ${detFontSz}px ${FONT_STACK}`;
  }
  ctx.fillStyle = theme.pillText;
  const dGap = detFontSz * 1.16;
  const dStartY = infoCardY + infoCardH / 2 - ((detailLines.length - 1) * dGap) / 2;
  detailLines.forEach((l, i) => ctx.fillText(l, W / 2, dStartY + i * dGap));
  ctx.restore();

  // Secondary subtitle pill
  const subPillW = 740;
  const subPillH = 54;
  const subPillX = (W - subPillW) / 2;
  const subPillY = 1368;
  ctx.save();
  roundRectPath(ctx, subPillX, subPillY, subPillW, subPillH, 27);
  ctx.fillStyle = 'rgba(6, 78, 59, 0.88)';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = theme.frameGoldLight;
  ctx.stroke();
  const subSize = fitFontSize(ctx, subtitleTxt, 28, 19, subPillW - 60, '800');
  ctx.font = `800 ${subSize}px ${FONT_STACK}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#FEFCE8';
  ctx.fillText(subtitleTxt, W / 2, subPillY + subPillH / 2 + 1);
  ctx.restore();

  // 10. Conditional XP & Dino Coins Reward Panels (STRICTLY hidden when 0!)
  const hasXp = Number(achievement.xp_earned || 0) > 0;
  const hasCoins = Number(achievement.coins_earned || 0) > 0;
  let footerStartY = 1465;

  if (hasXp || hasCoins) {
    const rewY = 1456;
    const rewH = 128;
    const drawRewardTile = (
      tx: number,
      tw: number,
      iconText: string,
      valueText: string,
      labelText: string
    ) => {
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.4)';
      ctx.shadowBlur = 14;
      const rg = ctx.createLinearGradient(tx, rewY, tx, rewY + rewH);
      rg.addColorStop(0, theme.rewardBoxBgTop);
      rg.addColorStop(1, theme.rewardBoxBgBottom);
      roundRectPath(ctx, tx, rewY, tw, rewH, 32);
      ctx.fillStyle = rg;
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.lineWidth = 4;
      ctx.strokeStyle = theme.frameGoldLight;
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.font = `900 54px ${FONT_STACK}`;
      ctx.fillText(iconText, tx + 28, rewY + rewH / 2);

      ctx.textAlign = 'center';
      ctx.font = `900 44px ${FONT_STACK}`;
      ctx.fillStyle = theme.rewardValueText;
      ctx.fillText(valueText, tx + tw / 2 + 34, rewY + rewH / 2 - 18);

      ctx.font = `800 24px ${FONT_STACK}`;
      ctx.fillStyle = theme.rewardBoxText;
      ctx.fillText(labelText, tx + tw / 2 + 34, rewY + rewH / 2 + 26);
      ctx.restore();
    };

    if (hasXp && hasCoins) {
      const tileW = 425;
      const gap = 36;
      const leftX = (W - (tileW * 2 + gap)) / 2;
      drawRewardTile(
        leftX,
        tileW,
        '⭐',
        `+${achievement.xp_earned}`,
        lang === 'ta' ? 'பெற்ற XP' : 'XP Earned'
      );
      drawRewardTile(
        leftX + tileW + gap,
        tileW,
        '🪙',
        `+${achievement.coins_earned}`,
        lang === 'ta' ? 'டினோ நாணயங்கள்' : 'Dino Coins'
      );
    } else if (hasXp) {
      const tileW = 540;
      const leftX = (W - tileW) / 2;
      drawRewardTile(
        leftX,
        tileW,
        '⭐',
        `+${achievement.xp_earned} XP`,
        lang === 'ta' ? 'சாதனை XP' : 'Achievement XP Earned'
      );
    } else if (hasCoins) {
      const tileW = 540;
      const leftX = (W - tileW) / 2;
      drawRewardTile(
        leftX,
        tileW,
        '🪙',
        `+${achievement.coins_earned}`,
        lang === 'ta' ? 'பெற்ற நாணயங்கள்' : 'Dino Coins Earned'
      );
    }
    footerStartY = 1622;
  }

  // 11. Natural Closing Footer: Congratulatory Banner + Achievement Date + Decorative Leaves
  //     STRICTLY ZERO WEBSITE URL, ZERO VERCEL BRANDING, ZERO FOOTER LINKS!
  const congText =
    lang === 'ta'
      ? achievement.congrats_ta || 'வாழ்த்துக்கள், சாம்பியன்!'
      : achievement.congrats_en || 'Congratulations!';
  const cRibW = 790;
  const cRibH = 82;
  const cRibX = (W - cRibW) / 2;
  const cRibY = footerStartY;

  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.42)';
  ctx.shadowBlur = 14;
  const cgGrad = ctx.createLinearGradient(cRibX, cRibY, cRibX, cRibY + cRibH);
  cgGrad.addColorStop(0, '#FDE047');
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
  const dateY = cRibY + cRibH + 62;
  ctx.save();
  const dPillW = 470;
  const dPillH = 54;
  roundRectPath(ctx, (W - dPillW) / 2, dateY - dPillH / 2, dPillW, dPillH, 27);
  ctx.fillStyle = 'rgba(2, 44, 34, 0.72)';
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = 'rgba(253, 224, 71, 0.75)';
  ctx.stroke();

  drawLaurelSprig(ctx, (W - dPillW) / 2 - 22, dateY + 20, 1, 0.72);
  drawLaurelSprig(ctx, (W + dPillW) / 2 + 22, dateY + 20, -1, 0.72);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const dFontSz = fitFontSize(ctx, dateLine, 28, 20, dPillW - 44, '800');
  ctx.font = `800 ${dFontSz}px ${FONT_STACK}`;
  ctx.fillStyle = '#FEFCE8';
  ctx.fillText(dateLine, W / 2, dateY + 1);
  ctx.restore();

  // Bottom decorative jungle leaves framing the corners nicely
  drawLaurelSprig(ctx, 115, H - 34, 1, 1.8);
  drawLaurelSprig(ctx, W - 115, H - 34, -1, 1.8);
  drawStar(ctx, W / 2, H - 58, 5, 22, 10, '#FACC15', '#B45309', 2);

  // Outer gilded card perimeter trim
  ctx.save();
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.55)';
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
