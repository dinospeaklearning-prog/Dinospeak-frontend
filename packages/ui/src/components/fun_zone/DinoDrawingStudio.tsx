import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import forestBannerBg from '../../assets/funzone-forest-banner.webp';
import { useResponsive } from '../../hooks/useResponsive';
import { useLanguage } from '../../theme/LanguageContext';
import { useRegisterBackStep } from '../../theme/NavigationHistoryContext';
import { useStudentAuth } from '../../theme/StudentAuthContext';
import { radii } from '../../theme/tokens';
import { invalidateFunZoneOverviewCache } from './DinoFunZoneLanding';
import {
  getColouringReferenceUri,
  getColouringTemplateUri,
  getColouringThumbUri,
  resolveDrawingTemplateKey,
} from './FunZoneArtAssets';
import {
  FunZoneMascot,
  TripodRainbowEaselArtwork,
  WoodenTitleBoard,
} from './FunZoneShared';

export interface DinoDrawingStudioProps {
  apiUrl: string;
  onCoinsChanged?: () => void;
  onInteractionLockChange?: (locked: boolean) => void;
  onBackToFunZone?: () => void;
}

interface DrawingTemplateItem {
  code: string;
  title: string;
  title_ta: string;
  description?: string;
  category: string;
  svg_paths_json?: Record<string, unknown> | null;
  difficulty?: string;
  default_palette?: string[];
  reward_xp?: number;
  reward_coins?: number;
  round_number: number;
  best_score: number;
  completed: boolean;
  unlocked: boolean;
  attempts_count: number;
}

interface ArtworkItem {
  id: number;
  title: string;
  mode?: string;
  template_code?: string | null;
  canvas_data?: string | null;
  thumbnail_url?: string | null;
  created_at: string;
}

interface EvaluationMetrics {
  score: number;
  interior_coverage_pct: number;
  outside_spill_ratio: number;
  distinct_colors_count: number;
  colored_pixels_count: number;
}

const CANVAS_W = 720;
const CANVAS_H = 440;

// Exact 11 horizontal colour palette swatches matching Reference Image 2:
// Red, Orange, Yellow, Green, Cyan, Blue, Purple, Pink, Brown, Black, White
const DRAWING_PALETTE = [
  '#EF4444',
  '#F97316',
  '#FACC15',
  '#22C55E',
  '#06B6D4',
  '#2563EB',
  '#9333EA',
  '#F472B6',
  '#92400E',
  '#111827',
  '#FFFFFF',
];

// Pastel card themes matching Reference Image 1 (Pink, Blue, Green, Yellow, Purple)
const ROUND_CARD_THEMES = [
  { bg: '#FFF1F5', border: '#F472B6', pill: '#DB2777' },
  { bg: '#EFF8FF', border: '#60A5FA', pill: '#0284C7' },
  { bg: '#F0FDF4', border: '#4ADE80', pill: '#16A34A' },
  { bg: '#FEFCE8', border: '#FACC15', pill: '#EA580C' },
  { bg: '#FAF5FF', border: '#C084FC', pill: '#7C3AED' },
];

type ToolMode = 'bucket' | 'brush' | 'eraser';

interface CachedCatalogState {
  templates: DrawingTemplateItem[];
  artworks: ArtworkItem[];
}

const drawingCatalogCache = new Map<string, CachedCatalogState>();

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? `${clean[0]}${clean[0]}${clean[1]}${clean[1]}${clean[2]}${clean[2]}`
      : clean;
  const n = parseInt(full, 16);
  if (Number.isNaN(n)) return [34, 197, 94];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function DinoDrawingStudio({
  apiUrl,
  onCoinsChanged,
  onInteractionLockChange,
  onBackToFunZone,
}: DinoDrawingStudioProps) {
  const { width } = useResponsive();
  const { isTamil } = useLanguage();
  const { sessionToken, student, handleUnauthorized } = useStudentAuth();
  const isCompact = width < 640;
  const isTightPhone = width < 375;

  const cacheKey = `${student?.id ?? 'anon'}:${apiUrl}`;
  const cachedInit = drawingCatalogCache.get(cacheKey);

  const [loading, setLoading] = useState<boolean>(() => !cachedInit);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [templates, setTemplates] = useState<DrawingTemplateItem[]>(
    () => cachedInit?.templates ?? [],
  );
  const [artworks, setArtworks] = useState<ArtworkItem[]>(
    () => cachedInit?.artworks ?? [],
  );
  const [viewMode, setViewMode] = useState<'rounds' | 'activity' | 'free_draw'>('rounds');
  const [redrawFresh, setRedrawFresh] = useState(false);
  const [saveFailedRetry, setSaveFailedRetry] = useState(false);
  const [freeDrawTitle, setFreeDrawTitle] = useState('My Dino Drawing');
  const [viewSavedArt, setViewSavedArt] = useState<{
    template: DrawingTemplateItem;
    artwork: ArtworkItem;
  } | null>(null);
  const [activeCode, setActiveCode] = useState<string>(() => {
    const tpls = cachedInit?.templates || [];
    const nextPlay = tpls.find((t) => t.unlocked && !t.completed) || tpls[0];
    return nextPlay?.code || '';
  });

  useRegisterBackStep(
    viewMode === 'activity' || viewMode === 'free_draw',
    `drawing-${viewMode}-${activeCode || 'canvas'}`,
    () => {
      if (autoAdvanceTimerRef.current) clearTimeout(autoAdvanceTimerRef.current);
      setSaveFailedRetry(false);
      setRedrawFresh(false);
      setViewMode('rounds');
    },
  );

  // Canvas & Tool state (Fill active by default matching Reference Image 2)
  const [tool, setTool] = useState<ToolMode>('bucket');
  const [activeColor, setActiveColor] = useState('#22C55E');
  const [brushSize, setBrushSize] = useState<10 | 18 | 28>(18);
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savingGallery, setSavingGallery] = useState(false);
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [feedbackBanner, setFeedbackBanner] = useState<{
    kind: 'ok' | 'warn';
    text: string;
  } | null>(null);
  const [celebration, setCelebration] = useState<{
    score: number;
    xp: number;
    coins: number;
    nextCode: string | null;
  } | null>(null);

  const paintCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const templateCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const lastPtRef = useRef<{ x: number; y: number } | null>(null);
  const historyRef = useRef<ImageData[]>([]);
  const historyIdxRef = useRef<number>(-1);
  const outlineMaskRef = useRef<Uint8Array | null>(null);
  const exteriorMaskRef = useRef<Uint8Array | null>(null);
  const interiorTotalRef = useRef<number>(0);
  const autoAdvanceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const activeCodeRef = useRef(activeCode);
  activeCodeRef.current = activeCode;

  const activeTemplate = useMemo(
    () => templates.find((t) => t.code === activeCode) || templates[0] || null,
    [templates, activeCode],
  );

  const activeTemplateKey = useMemo(
    () => (activeTemplate ? resolveDrawingTemplateKey(activeTemplate) : 'dino_happy'),
    [activeTemplate],
  );

  const completedCount = useMemo(
    () => templates.filter((t) => t.completed).length,
    [templates],
  );

  const progressFraction = useMemo(
    () => (templates.length > 0 ? Math.min(1, completedCount / templates.length) : 0),
    [completedCount, templates.length],
  );

  // Clear stale browser localStorage keys left from earlier iterations (preserving auth session)
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    try {
      ['dinospeak_drawing_progress', 'dinospeak_funzone_drawing_cache'].forEach((k) => {
        window.localStorage?.removeItem(k);
      });
    } catch {
      // ignore storage access issues
    }
  }, []);

  const loadCatalog = useCallback(async () => {
    if (!sessionToken) return;
    if (!drawingCatalogCache.has(cacheKey)) {
      setLoading(true);
    }
    setLoadError(null);
    try {
      const res = await fetch(`${apiUrl}/student/fun-zone/drawing/catalog`, {
        headers: { Authorization: `Bearer ${sessionToken}` },
      });
      if (res.status === 401) {
        handleUnauthorized();
        return;
      }
      if (!res.ok) {
        if (!drawingCatalogCache.has(cacheKey)) {
          setLoadError(
            isTamil
              ? 'ஓவியச் சுற்றுகளை ஏற்ற முடியவில்லை. மீண்டும் முயற்சிக்கவும்.'
              : 'Could not load Drawing rounds right now. Please tap Retry.',
          );
        }
        return;
      }
      const data = await res.json();
      const tpls: DrawingTemplateItem[] = data.templates || [];
      const arts: ArtworkItem[] = data.artworks || [];
      drawingCatalogCache.set(cacheKey, { templates: tpls, artworks: arts });
      setTemplates(tpls);
      setArtworks(arts);
      if (!activeCodeRef.current && tpls.length > 0) {
        const nextPlayable =
          tpls.find((t) => t.unlocked && !t.completed) || tpls[0];
        setActiveCode(nextPlayable.code);
      }
    } catch {
      if (!drawingCatalogCache.has(cacheKey)) {
        setLoadError(
          isTamil
            ? 'இணைய பிழை. மீண்டும் முயற்சிக்கவும்.'
            : 'Network error while loading rounds. Please tap Retry.',
        );
      }
    } finally {
      setLoading(false);
    }
  }, [apiUrl, sessionToken, handleUnauthorized, cacheKey, isTamil]);

  useEffect(() => {
    void loadCatalog();
    return () => {
      if (autoAdvanceTimerRef.current) clearTimeout(autoAdvanceTimerRef.current);
      onInteractionLockChange?.(false);
    };
  }, [loadCatalog, onInteractionLockChange]);

  const pushSnapshot = useCallback(() => {
    const cvs = paintCanvasRef.current;
    if (!cvs) return;
    const ctx = cvs.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    const snap = ctx.getImageData(0, 0, CANVAS_W, CANVAS_H);
    const trimmed = historyRef.current.slice(0, historyIdxRef.current + 1);
    trimmed.push(snap);
    if (trimmed.length > 25) trimmed.shift();
    historyRef.current = trimmed;
    historyIdxRef.current = trimmed.length - 1;
    setCanUndo(historyIdxRef.current > 0);
    setCanRedo(false);
  }, []);

  const clearPaintCanvas = useCallback(
    (resetHistory = true) => {
      const cvs = paintCanvasRef.current;
      if (!cvs) return;
      const ctx = cvs.getContext('2d', { willReadFrequently: true });
      if (!ctx) return;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      if (resetHistory) {
        const initialSnap = ctx.getImageData(0, 0, CANVAS_W, CANVAS_H);
        historyRef.current = [initialSnap];
        historyIdxRef.current = 0;
        setCanUndo(false);
        setCanRedo(false);
      } else {
        pushSnapshot();
      }
    },
    [pushSnapshot],
  );

  const computeTemplateRegions = useCallback((tData: Uint8ClampedArray) => {
    const total = CANVAS_W * CANVAS_H;
    const outline = new Uint8Array(total);
    const exterior = new Uint8Array(total);

    for (let i = 0; i < total; i++) {
      const idx = i * 4;
      const alpha = tData[idx + 3];
      const lum = (tData[idx] + tData[idx + 1] + tData[idx + 2]) / 3;
      if (alpha > 32 && lum < 210) {
        outline[i] = 1;
      }
    }

    const queue = new Int32Array(total);
    let head = 0;
    let tail = 0;
    const enqueue = (p: number) => {
      if (!outline[p] && !exterior[p]) {
        exterior[p] = 1;
        queue[tail++] = p;
      }
    };

    for (let x = 0; x < CANVAS_W; x++) {
      enqueue(x);
      enqueue((CANVAS_H - 1) * CANVAS_W + x);
    }
    for (let y = 0; y < CANVAS_H; y++) {
      enqueue(y * CANVAS_W);
      enqueue(y * CANVAS_W + (CANVAS_W - 1));
    }

    while (head < tail) {
      const p = queue[head++];
      const x = p % CANVAS_W;
      const y = (p / CANVAS_W) | 0;
      if (x > 0) enqueue(p - 1);
      if (x < CANVAS_W - 1) enqueue(p + 1);
      if (y > 0) enqueue(p - CANVAS_W);
      if (y < CANVAS_H - 1) enqueue(p + CANVAS_W);
    }

    let interior = 0;
    for (let i = 0; i < total; i++) {
      if (!outline[i] && !exterior[i]) interior++;
    }

    outlineMaskRef.current = outline;
    exteriorMaskRef.current = exterior;
    interiorTotalRef.current = interior;
  }, []);

  // Load crisp SVG outline (+ clean blank canvas when Redrawing or in Free Drawing mode)
  useEffect(() => {
    if ((viewMode !== 'activity' && viewMode !== 'free_draw') || Platform.OS !== 'web') return;
    if (viewMode === 'activity' && !activeTemplate) return;
    let cancelled = false;
    setCelebration(null);
    setFeedbackBanner(null);
    setConfirmReset(false);
    setSaveFailedRetry(false);

    const pCvs = paintCanvasRef.current;
    if (pCvs) {
      const pCtx = pCvs.getContext('2d', { willReadFrequently: true });
      if (pCtx) {
        pCtx.fillStyle = '#FFFFFF';
        pCtx.fillRect(0, 0, CANVAS_W, CANVAS_H);
        const initialSnap = pCtx.getImageData(0, 0, CANVAS_W, CANVAS_H);
        historyRef.current = [initialSnap];
        historyIdxRef.current = 0;
        setCanUndo(false);
        setCanRedo(false);
      }
    }

    const tCvs = templateCanvasRef.current;
    if (!tCvs) return;
    const tCtx = tCvs.getContext('2d', { willReadFrequently: true });
    if (!tCtx) return;
    tCtx.clearRect(0, 0, CANVAS_W, CANVAS_H);

    if (viewMode === 'free_draw') {
      outlineMaskRef.current = null;
      exteriorMaskRef.current = null;
      interiorTotalRef.current = CANVAS_W * CANVAS_H;
      return () => {
        cancelled = true;
      };
    }

    const outlineImg = new window.Image();
    outlineImg.crossOrigin = 'anonymous';
    outlineImg.onload = () => {
      if (cancelled) return;
      tCtx.clearRect(0, 0, CANVAS_W, CANVAS_H);
      tCtx.drawImage(outlineImg, 0, 0, CANVAS_W, CANVAS_H);
      const tImg = tCtx.getImageData(0, 0, CANVAS_W, CANVAS_H);
      // Convert white paper background pixels inside template canvas to transparent
      // so coloured paint on paintCanvasRef shows cleanly underneath the crisp black outline!
      const px = tImg.data;
      for (let i = 0; i < px.length; i += 4) {
        const avg = (px[i] + px[i + 1] + px[i + 2]) / 3;
        if (avg > 215) {
          px[i + 3] = 0;
        }
      }
      tCtx.putImageData(tImg, 0, 0);
      computeTemplateRegions(tImg.data);
    };
    outlineImg.src = getColouringTemplateUri(activeTemplateKey);

    return () => {
      cancelled = true;
    };
  }, [viewMode, activeTemplate, activeTemplateKey, computeTemplateRegions, redrawFresh]);

  const openRound = (item: DrawingTemplateItem, isRedraw = false) => {
    if (!item.unlocked) {
      setFeedbackBanner({
        kind: 'warn',
        text: isTamil
          ? 'இந்த சுற்றைத் திறக்க முந்தைய சுற்றை முதலில் முடிக்கவும்!'
          : 'Complete the previous round first to unlock this picture!',
      });
      return;
    }
    if (autoAdvanceTimerRef.current) clearTimeout(autoAdvanceTimerRef.current);
    setFeedbackBanner(null);
    setSaveFailedRetry(false);
    setRedrawFresh(isRedraw);
    setActiveCode(item.code);
    setViewMode('activity');
  };

  const openFreeDrawing = () => {
    if (autoAdvanceTimerRef.current) clearTimeout(autoAdvanceTimerRef.current);
    setFeedbackBanner(null);
    setSaveFailedRetry(false);
    setTool('brush');
    setFreeDrawTitle(isTamil ? 'என் புதிய ஓவியம்' : `Free Drawing ${artworks.length + 1}`);
    setViewMode('free_draw');
  };

  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const cvs = paintCanvasRef.current;
    if (!cvs) return { x: 0, y: 0 };
    const rect = cvs.getBoundingClientRect();
    const scaleX = CANVAS_W / Math.max(1, rect.width);
    const scaleY = CANVAS_H / Math.max(1, rect.height);
    return {
      x: Math.max(0, Math.min(CANVAS_W - 1, Math.round((e.clientX - rect.left) * scaleX))),
      y: Math.max(0, Math.min(CANVAS_H - 1, Math.round((e.clientY - rect.top) * scaleY))),
    };
  };

  const floodFillAt = useCallback((startX: number, startY: number, fillHex: string) => {
    const pCvs = paintCanvasRef.current;
    if (!pCvs) return false;
    const pCtx = pCvs.getContext('2d', { willReadFrequently: true });
    if (!pCtx) return false;

    const imgData = pCtx.getImageData(0, 0, CANVAS_W, CANVAS_H);
    const data = imgData.data;
    const outline = outlineMaskRef.current;

    const startIdx = startY * CANVAS_W + startX;
    if (outline && outline[startIdx]) return false;

    const [fillR, fillG, fillB] = hexToRgb(fillHex);
    const sOff = startIdx * 4;
    const targetR = data[sOff];
    const targetG = data[sOff + 1];
    const targetB = data[sOff + 2];

    if (
      Math.abs(targetR - fillR) < 8 &&
      Math.abs(targetG - fillG) < 8 &&
      Math.abs(targetB - fillB) < 8
    ) {
      return false;
    }

    const total = CANVAS_W * CANVAS_H;
    const visited = new Uint8Array(total);
    const stack = new Int32Array(total);
    let sp = 0;
    stack[sp++] = startIdx;
    visited[startIdx] = 1;

    const matchesTarget = (pIdx: number) => {
      if (outline && outline[pIdx]) return false;
      const off = pIdx * 4;
      const dr = Math.abs(data[off] - targetR);
      const dg = Math.abs(data[off + 1] - targetG);
      const db = Math.abs(data[off + 2] - targetB);
      return dr <= 42 && dg <= 42 && db <= 42;
    };

    while (sp > 0) {
      const p = stack[--sp];
      const off = p * 4;
      data[off] = fillR;
      data[off + 1] = fillG;
      data[off + 2] = fillB;
      data[off + 3] = 255;

      const x = p % CANVAS_W;
      const y = (p / CANVAS_W) | 0;

      if (x > 0) {
        const left = p - 1;
        if (!visited[left] && matchesTarget(left)) {
          visited[left] = 1;
          stack[sp++] = left;
        }
      }
      if (x < CANVAS_W - 1) {
        const right = p + 1;
        if (!visited[right] && matchesTarget(right)) {
          visited[right] = 1;
          stack[sp++] = right;
        }
      }
      if (y > 0) {
        const up = p - CANVAS_W;
        if (!visited[up] && matchesTarget(up)) {
          visited[up] = 1;
          stack[sp++] = up;
        }
      }
      if (y < CANVAS_H - 1) {
        const down = p + CANVAS_W;
        if (!visited[down] && matchesTarget(down)) {
          visited[down] = 1;
          stack[sp++] = down;
        }
      }
    }

    pCtx.putImageData(imgData, 0, 0);
    return true;
  }, []);

  const drawStrokeSegment = (from: { x: number; y: number }, to: { x: number; y: number }) => {
    const pCvs = paintCanvasRef.current;
    if (!pCvs) return;
    const pCtx = pCvs.getContext('2d', { willReadFrequently: true });
    if (!pCtx) return;
    pCtx.save();
    pCtx.lineCap = 'round';
    pCtx.lineJoin = 'round';
    pCtx.lineWidth = tool === 'eraser' ? Math.max(20, brushSize + 6) : brushSize;
    pCtx.strokeStyle = tool === 'eraser' ? '#FFFFFF' : activeColor;
    pCtx.beginPath();
    pCtx.moveTo(from.x, from.y);
    pCtx.lineTo(to.x, to.y);
    pCtx.stroke();
    pCtx.restore();
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (saving || celebration) return;
    e.preventDefault();
    const pt = getCanvasPoint(e);
    setFeedbackBanner(null);

    if (tool === 'bucket') {
      const changed = floodFillAt(pt.x, pt.y, activeColor);
      if (changed) pushSnapshot();
      return;
    }

    drawingRef.current = true;
    onInteractionLockChange?.(true);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore on unsupported hosts
    }
    lastPtRef.current = pt;
    drawStrokeSegment(pt, { x: pt.x + 0.1, y: pt.y + 0.1 });
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current || tool === 'bucket') return;
    e.preventDefault();
    const pt = getCanvasPoint(e);
    const prev = lastPtRef.current || pt;
    drawStrokeSegment(prev, pt);
    lastPtRef.current = pt;
  };

  const endStroke = (e?: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    onInteractionLockChange?.(false);
    lastPtRef.current = null;
    if (e) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    }
    pushSnapshot();
  };

  const handleUndo = () => {
    if (historyIdxRef.current <= 0) return;
    const pCvs = paintCanvasRef.current;
    const pCtx = pCvs?.getContext('2d', { willReadFrequently: true });
    if (!pCtx) return;
    historyIdxRef.current -= 1;
    pCtx.putImageData(historyRef.current[historyIdxRef.current], 0, 0);
    setCanUndo(historyIdxRef.current > 0);
    setCanRedo(historyIdxRef.current < historyRef.current.length - 1);
  };

  const handleRedo = () => {
    if (historyIdxRef.current >= historyRef.current.length - 1) return;
    const pCvs = paintCanvasRef.current;
    const pCtx = pCvs?.getContext('2d', { willReadFrequently: true });
    if (!pCtx) return;
    historyIdxRef.current += 1;
    pCtx.putImageData(historyRef.current[historyIdxRef.current], 0, 0);
    setCanUndo(historyIdxRef.current > 0);
    setCanRedo(historyIdxRef.current < historyRef.current.length - 1);
  };

  const handleSaveFreeDrawingToGallery = async () => {
    if (!sessionToken || savingGallery) return;
    setSavingGallery(true);
    setFeedbackBanner(null);
    try {
      const compositeData = buildCompositeDataUrl();
      if (!compositeData) return;
      const res = await fetch(`${apiUrl}/student/fun-zone/drawing/artworks`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sessionToken}`,
        },
        body: JSON.stringify({
          title: freeDrawTitle.trim() || 'Free Drawing',
          mode: 'free_draw',
          template_code: null,
          canvas_data: compositeData,
          thumbnail_url: compositeData,
        }),
      });
      if (res.status === 401) {
        handleUnauthorized();
        return;
      }
      const data = await res.json().catch(() => null);
      if (res.ok && data) {
        drawingCatalogCache.delete(cacheKey);
        onCoinsChanged?.();
        await loadCatalog();
        setFeedbackBanner({
          kind: 'ok',
          text:
            data.reward?.message ||
            (isTamil ? 'உங்கள் ஓவியக் கூடத்தில் சேமிக்கப்பட்டது!' : 'Saved cleanly to My Art Gallery!'),
        });
      } else {
        setFeedbackBanner({
          kind: 'warn',
          text: data?.detail || (isTamil ? 'சேமிக்க முடியவில்லை. மீண்டும் முயற்சிக்கவும்.' : 'Could not save artwork right now. Your drawing is preserved.'),
        });
      }
    } catch {
      setFeedbackBanner({
        kind: 'warn',
        text: isTamil ? 'இணைய பிழை. மீண்டும் முயற்சிக்கவும்.' : 'Network error. Your drawing is safe — tap Retry to save.',
      });
    } finally {
      setSavingGallery(false);
    }
  };

  const evaluateDrawing = (): EvaluationMetrics => {
    const pCvs = paintCanvasRef.current;
    const pCtx = pCvs?.getContext('2d', { willReadFrequently: true });
    if (!pCtx) {
      return {
        score: 0,
        interior_coverage_pct: 0,
        outside_spill_ratio: 1,
        distinct_colors_count: 0,
        colored_pixels_count: 0,
      };
    }

    const img = pCtx.getImageData(0, 0, CANVAS_W, CANVAS_H);
    const data = img.data;
    const exterior = exteriorMaskRef.current;
    const outline = outlineMaskRef.current;
    const interiorTotal = interiorTotalRef.current;
    const total = CANVAS_W * CANVAS_H;

    let colored = 0;
    let interiorColored = 0;
    let exteriorColored = 0;
    const buckets = new Set<string>();

    for (let i = 0; i < total; i++) {
      if (outline && outline[i]) continue;
      const off = i * 4;
      const r = data[off];
      const g = data[off + 1];
      const b = data[off + 2];
      if (r < 242 || g < 242 || b < 242) {
        colored++;
        if (i % 7 === 0) {
          buckets.add(`${r >> 5}-${g >> 5}-${b >> 5}`);
        }
        if (exterior && exterior[i]) {
          exteriorColored++;
        } else {
          interiorColored++;
        }
      }
    }

    const hasValidInterior = interiorTotal > 600;
    const effectiveInteriorTotal =
      hasValidInterior ? interiorTotal : Math.round(total * 0.22);
    const coveragePct = Math.min(
      100,
      Math.round(
        ((hasValidInterior ? interiorColored : colored) / Math.max(1, effectiveInteriorTotal)) * 1000,
      ) / 10,
    );
    const spillRatio =
      colored > 0 && hasValidInterior
        ? Math.round((exteriorColored / colored) * 1000) / 1000
        : colored > 0
          ? 0.08
          : 0;
    const distinctColors = buckets.size;

    const coveragePts = Math.min(
      75,
      Math.round(coveragePct * 1.15 + (colored >= 1200 ? 18 : 0)),
    );
    const neatPts =
      spillRatio <= 0.12
        ? 15
        : spillRatio <= 0.35
        ? 11
        : spillRatio <= 0.58
        ? 7
        : 2;
    const colorPts = distinctColors >= 3 ? 10 : distinctColors === 2 ? 7 : 4;
    const score =
      colored < 350 || (coveragePct < 15 && colored < 1200)
        ? Math.min(35, coveragePts)
        : Math.max(55, Math.min(100, coveragePts + neatPts + colorPts));

    return {
      score,
      interior_coverage_pct: coveragePct,
      outside_spill_ratio: spillRatio,
      distinct_colors_count: distinctColors,
      colored_pixels_count: colored,
    };
  };

  const buildCompositeDataUrl = (): string => {
    const pCvs = paintCanvasRef.current;
    const tCvs = templateCanvasRef.current;
    if (!pCvs || typeof document === 'undefined') return '';
    const out = document.createElement('canvas');
    out.width = CANVAS_W;
    out.height = CANVAS_H;
    const ctx = out.getContext('2d');
    if (!ctx) return '';
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.drawImage(pCvs, 0, 0);
    if (tCvs) ctx.drawImage(tCvs, 0, 0);
    return out.toDataURL('image/jpeg', 0.82);
  };

  const handleFinishRound = async () => {
    if (!activeTemplate || !sessionToken || saving) return;
    const metrics = evaluateDrawing();

    if (
      metrics.colored_pixels_count < 350 ||
      (metrics.interior_coverage_pct < 15 && metrics.colored_pixels_count < 1200)
    ) {
      setFeedbackBanner({
        kind: 'warn',
        text: isTamil
          ? 'முதலில் படத்திற்குள் இன்னும் கொஞ்சம் வண்ணம் தீட்டவும்! பிறகு அடுத்தது என்பதைத் தட்டவும்.'
          : 'Colour inside the picture a little more first, then tap Next ➜ to save and continue!',
      });
      return;
    }

    if (metrics.outside_spill_ratio > 0.72) {
      setFeedbackBanner({
        kind: 'warn',
        text: isTamil
          ? 'கோடுகளுக்கு வெளியே அதிகம் வரைந்துள்ளீர்கள். படத்திற்குள் அழகாக வண்ணம் தீட்டவும்!'
          : 'Most of your colours went outside the lines. Colour neatly inside the shapes!',
      });
      return;
    }

    setSaving(true);
    setSaveFailedRetry(false);
    setFeedbackBanner(null);
    try {
      const compositeData = buildCompositeDataUrl();
      const res = await fetch(
        `${apiUrl}/student/fun-zone/drawing/rounds/${activeTemplate.code}/complete`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${sessionToken}`,
          },
          body: JSON.stringify({
            canvas_data: compositeData,
            thumbnail_url: compositeData,
            score: Math.round(metrics.score),
            interior_coverage_pct: Math.round(metrics.interior_coverage_pct),
            outside_spill_ratio: metrics.outside_spill_ratio,
            distinct_colors_count: metrics.distinct_colors_count,
            colored_pixels_count: metrics.colored_pixels_count,
          }),
        },
      );
      if (res.status === 401) {
        handleUnauthorized();
        return;
      }
      const data = await res.json().catch(() => null);
      if (!res.ok || !data) {
        setSaveFailedRetry(true);
        setFeedbackBanner({
          kind: 'warn',
          text:
            data?.detail ||
            (isTamil
              ? 'ஓவியம் சேமிக்க முடியவில்லை. உங்கள் படம் பாதுகாப்பாக உள்ளது — மீண்டும் முயற்சிக்கவும்.'
              : 'Could not save artwork right now. Your artwork is preserved — tap Retry.'),
        });
        return;
      }

      if (!data.accepted) {
        setFeedbackBanner({
          kind: 'warn',
          text: isTamil
            ? `மதிப்பெண் ${data.score}/100. குறைந்தபட்சம் 60 மதிப்பெண் பெற இன்னும் கொஞ்சம் உள்ளே வண்ணம் தீட்டவும்!`
            : `Score ${data.score}/100. Colour a little more neatly inside the picture to reach 60+!`,
        });
        return;
      }

      invalidateFunZoneOverviewCache();
      drawingCatalogCache.delete(cacheKey);
      onCoinsChanged?.();
      await loadCatalog();
      setRedrawFresh(false);
      setCelebration({
        score: data.score,
        xp: data.reward?.xp_earned || 0,
        coins: data.reward?.coins_earned || 0,
        nextCode: data.next_round_code || null,
      });

      if (data.next_round_code) {
        autoAdvanceTimerRef.current = setTimeout(() => {
          setCelebration(null);
          setActiveCode(data.next_round_code);
        }, 1250);
      }
    } catch {
      setSaveFailedRetry(true);
      setFeedbackBanner({
        kind: 'warn',
        text: isTamil
          ? 'இணைய பிழை — உங்கள் ஓவியம் பாதுகாக்கப்பட்டுள்ளது. மீண்டும் முயற்சிக்கவும்.'
          : 'Network error — your artwork is safely preserved. Tap Retry to save and continue.',
      });
    } finally {
      setSaving(false);
    }
  };

  // ── REFERENCE IMAGE: DRAWING & COLOURING ROUND SELECTION PAGE ──────────────
  if (viewMode === 'rounds') {
    const pctNum = Math.round(progressFraction * 100);
    return (
      <View style={styles.container}>
        {/* Hero Banner (Full-Width Wooden Board + Painter Dino + Tripod Rainbow Easel) */}
        <View style={styles.bannerWrapper}>
          <View style={styles.forestBannerCard}>
            <Image source={forestBannerBg} style={styles.forestBgImg} resizeMode="cover" />
            {width >= 600 ? (
              <View style={styles.bannerMascotsRow}>
                <FunZoneMascot activity="painting" size={96} />
                <View style={{ flex: 1, minWidth: 0, alignItems: 'center' }}>
                  <WoodenTitleBoard
                    title={`🎨 ${isTamil ? 'வரைதல் & வண்ணம்' : 'Drawing & Colouring'}`}
                    subtitle={isTamil ? 'வரை • வண்ணம் • உருவாக்கு • கற்றுக்கொள்' : 'Draw • Colour • Create • Learn'}
                    compact={false}
                  />
                </View>
                <TripodRainbowEaselArtwork width={92} height={96} />
              </View>
            ) : (
              <View style={styles.bannerCompactStack}>
                <WoodenTitleBoard
                  title={`🎨 ${isTamil ? 'வரைதல் & வண்ணம்' : 'Drawing & Colouring'}`}
                  compact
                />
                <View style={styles.bannerCompactBottomRow}>
                  <FunZoneMascot activity="painting" size={isTightPhone ? 58 : 66} />
                  <View style={styles.compactTaglinePill}>
                    <Text style={styles.compactTaglineTxt}>
                      {isTamil ? 'வரை • வண்ணம் • உருவாக்கு • கற்றுக்கொள்' : 'Draw • Colour • Create • Learn'}
                    </Text>
                  </View>
                  <TripodRainbowEaselArtwork
                    width={isTightPhone ? 54 : 62}
                    height={isTightPhone ? 58 : 66}
                  />
                </View>
              </View>
            )}
          </View>

          {/* Rounded Progress Pill with Count, Bar & Percentage */}
          <View style={styles.progressBarCapsule}>
            <View style={styles.starCircle}>
              <Text style={styles.starCircleEmoji}>⭐</Text>
            </View>
            <Text style={styles.progressLabelText} numberOfLines={1}>
              {isTamil ? 'முன்னேற்றம்' : 'Progress'}: {completedCount} / {templates.length || 30}
            </Text>
            <View style={styles.progressTrack}>
              <View
                style={[
                  styles.progressFill,
                  { width: `${pctNum}%` },
                ]}
              />
            </View>
            <Text style={styles.progressPctTxt}>{pctNum}%</Text>
          </View>
        </View>

        {feedbackBanner ? (
          <View
            style={[
              styles.feedbackBox,
              feedbackBanner.kind === 'warn' ? styles.feedbackWarn : styles.feedbackOk,
            ]}
          >
            <Text style={styles.feedbackTxt}>{feedbackBanner.text}</Text>
          </View>
        ) : null}

        {loadError ? (
          <View style={styles.feedbackWarnCard}>
            <Text style={styles.feedbackTxt}>{loadError}</Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => void loadCatalog()}
              style={styles.retryBtn}
            >
              <Text style={styles.retryBtnTxt}>{isTamil ? 'மீண்டும் முயற்சி' : 'Retry'}</Text>
            </Pressable>
          </View>
        ) : loading && templates.length === 0 ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color="#16A34A" />
          </View>
        ) : (
          <View style={styles.roundSectionWrap}>
            <View style={styles.roundList}>
              {templates.map((item, idx) => {
                const titleText = isTamil && item.title_ta ? item.title_ta : item.title;
                const descText =
                  item.description?.trim() ||
                  (isTamil ? `${titleText} வண்ணம் தீட்டவும்.` : `Draw and colour a cute ${item.title.toLowerCase()}.`);
                const theme = ROUND_CARD_THEMES[idx % ROUND_CARD_THEMES.length];
                const tplKey = resolveDrawingTemplateKey(item);
                const savedArt = artworks.find(
                  (a) =>
                    a.template_code === item.code &&
                    (a.mode === 'colouring' || !a.mode) &&
                    Boolean(a.thumbnail_url || a.canvas_data),
                );
                const thumbUri =
                  item.completed && savedArt
                    ? savedArt.thumbnail_url || savedArt.canvas_data || getColouringThumbUri(tplKey)
                    : getColouringThumbUri(tplKey);

                return (
                  <Pressable
                    key={item.code}
                    accessibilityRole="button"
                    onPress={() => {
                      if (item.completed && savedArt) {
                        setViewSavedArt({ template: item, artwork: savedArt });
                      } else {
                        openRound(item, false);
                      }
                    }}
                    style={({ pressed }) => [
                      styles.roundCard,
                      { backgroundColor: theme.bg, borderColor: theme.border },
                      !item.unlocked && styles.roundCardLockedTint,
                      pressed && styles.cardPressed,
                    ]}
                  >
                    {/* Saved artwork thumbnail when completed, otherwise template thumbnail */}
                    <View
                      style={[
                        styles.roundThumbBox,
                        { borderColor: theme.border },
                        isTightPhone && { width: 72, height: 62 },
                      ]}
                    >
                      <Image
                        source={{ uri: thumbUri }}
                        style={styles.roundThumbImg}
                        resizeMode="contain"
                      />
                    </View>

                    {/* Middle: Round Badge + Full Wrapped Title + Description + Score Pill */}
                    <View style={styles.roundMiddleCol}>
                      <View style={[styles.roundBadgePill, { backgroundColor: theme.pill }]}>
                        <Text style={styles.roundBadgePillTxt}>
                          {isTamil ? `சுற்று ${item.round_number}` : `Round ${item.round_number}`}
                        </Text>
                      </View>
                      <Text style={styles.roundTitleTxt}>
                        {titleText}
                      </Text>
                      <Text style={styles.roundDescTxt}>
                        {descText}
                      </Text>
                      <View style={styles.scoreGoldPill}>
                        <Text style={styles.scoreGoldTxt}>
                          ⭐ {item.best_score || 0} / 100
                        </Text>
                      </View>
                    </View>

                    {/* Right Action Column: Completed + View + Redraw OR Orange Start OR Locked */}
                    <View style={styles.roundRightAction}>
                      {!item.unlocked ? (
                        <View style={styles.lockedActionPill}>
                          <Text style={styles.lockedActionTxt}>
                            🔒 {isTamil ? 'பூட்டு' : 'Locked'}
                          </Text>
                        </View>
                      ) : item.completed ? (
                        <View style={styles.completedActionCol}>
                          <View style={styles.completedGreenBadge}>
                            <Text style={styles.completedGreenTxt}>✓ {isTamil ? 'முடிந்தது' : 'Completed'}</Text>
                          </View>
                          <View style={styles.completedBtnsRow}>
                            {savedArt ? (
                              <Pressable
                                accessibilityRole="button"
                                accessibilityLabel={isTamil ? 'படம் பார்' : 'View saved artwork'}
                                onPress={(e) => {
                                  e.stopPropagation?.();
                                  setViewSavedArt({ template: item, artwork: savedArt });
                                }}
                                style={[styles.viewSavedBtn, isTightPhone && { paddingHorizontal: 8 }]}
                              >
                                <Text style={styles.viewSavedTxt}>
                                  👁 {isTamil ? 'பார்' : 'View'}
                                </Text>
                              </Pressable>
                            ) : null}
                            <Pressable
                              accessibilityRole="button"
                              accessibilityLabel={isTamil ? 'மீண்டும் வரை' : 'Redraw template'}
                              onPress={(e) => {
                                e.stopPropagation?.();
                                openRound(item, true);
                              }}
                              style={[styles.redrawPurpleBtn, isTightPhone && { minWidth: 64, paddingHorizontal: 9 }]}
                            >
                              <Text style={styles.redrawPurpleTxt}>
                                ↻ {isTamil ? 'மீண்டும்' : 'Redraw'}
                              </Text>
                            </Pressable>
                          </View>
                        </View>
                      ) : (
                        <View style={[styles.startOrangePill, isTightPhone && { minWidth: 74, paddingHorizontal: 11 }]}>
                          <Text style={styles.startActionTxt}>
                            ▶ {isTamil ? 'தொடங்கு' : 'Start'}
                          </Text>
                        </View>
                      )}
                    </View>
                  </Pressable>
                );
              })}
            </View>

            {/* Compact Gallery, Free Drawing & Back Footer Links */}
            <View style={styles.footerQuickRow}>
              <Pressable
                accessibilityRole="button"
                onPress={openFreeDrawing}
                style={styles.freeDrawOpenBtn}
              >
                <Text style={styles.freeDrawOpenTxt}>
                  🎨 {isTamil ? 'சுதந்திர ஓவியம்' : 'Free Drawing'}
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => setGalleryOpen(true)}
                style={styles.galleryOpenBtn}
              >
                <Text style={styles.galleryOpenTxt}>
                  🖼️ {isTamil ? 'என் ஓவியக் கூடம்' : 'My Art Gallery'} ({artworks.length})
                </Text>
              </Pressable>
              {onBackToFunZone ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={onBackToFunZone}
                  style={styles.backFunBtn}
                >
                  <Text style={styles.backFunTxt}>
                    ← {isTamil ? 'கேளிக்கை உலகம்' : 'Fun Zone'}
                  </Text>
                </Pressable>
              ) : null}
            </View>
          </View>
        )}

        {/* Saved Artwork Viewer Modal (for View button on completed rounds) */}
        <Modal
          visible={Boolean(viewSavedArt)}
          transparent
          animationType="fade"
          onRequestClose={() => setViewSavedArt(null)}
        >
          <View style={styles.galleryBackdrop}>
            <View style={styles.galleryCard}>
              <View style={styles.galleryHdrRow}>
                <Text style={styles.galleryTitle}>
                  🖼️ {viewSavedArt ? (isTamil && viewSavedArt.template.title_ta ? viewSavedArt.template.title_ta : viewSavedArt.template.title) : ''}
                </Text>
                <Pressable onPress={() => setViewSavedArt(null)} style={styles.galleryClosePill}>
                  <Text style={styles.galleryCloseTxt}>✕</Text>
                </Pressable>
              </View>
              {viewSavedArt ? (
                <View style={{ gap: 10, alignItems: 'center' }}>
                  <Image
                    source={{ uri: viewSavedArt.artwork.canvas_data || viewSavedArt.artwork.thumbnail_url || '' }}
                    style={{ width: '100%', height: 260, backgroundColor: '#F8FAFC', borderRadius: 12, borderWidth: 1.5, borderColor: '#E2E8F0' }}
                    resizeMode="contain"
                  />
                  <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center', flexWrap: 'wrap', justifyContent: 'center' }}>
                    <View style={styles.scoreGoldPill}>
                      <Text style={styles.scoreGoldTxt}>⭐ {viewSavedArt.template.best_score || 0} / 100</Text>
                    </View>
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => {
                        const tpl = viewSavedArt.template;
                        setViewSavedArt(null);
                        openRound(tpl, true);
                      }}
                      style={styles.redrawPurpleBtn}
                    >
                      <Text style={styles.redrawPurpleTxt}>↻ {isTamil ? 'மீண்டும் வரை' : 'Redraw'}</Text>
                    </Pressable>
                  </View>
                </View>
              ) : null}
            </View>
          </View>
        </Modal>

        {/* My Art Gallery Modal */}
        <Modal
          visible={galleryOpen}
          transparent
          animationType="fade"
          onRequestClose={() => setGalleryOpen(false)}
        >
          <View style={styles.galleryBackdrop}>
            <View style={styles.galleryCard}>
              <View style={styles.galleryHdrRow}>
                <Text style={styles.galleryTitle}>
                  🖼️ {isTamil ? 'என் ஓவியக் கூடம்' : 'My Art Gallery'} ({artworks.length})
                </Text>
                <Pressable onPress={() => setGalleryOpen(false)} style={styles.galleryClosePill}>
                  <Text style={styles.galleryCloseTxt}>✕</Text>
                </Pressable>
              </View>
              {artworks.length === 0 ? (
                <Text style={styles.galleryEmptyTxt}>
                  {isTamil
                    ? 'இன்னும் ஓவியங்கள் சேமிக்கப்படவில்லை. ஒரு சுற்று முடித்து சேமிக்கவும்!'
                    : 'No saved artworks yet. Complete or save any colouring round to see it here!'}
                </Text>
              ) : (
                <ScrollView style={{ maxHeight: 400 }} contentContainerStyle={styles.galleryGrid}>
                  {artworks.map((art) => (
                    <View key={art.id} style={styles.galleryItem}>
                      {(art.thumbnail_url || art.canvas_data) ? (
                        <Image
                          source={{ uri: art.thumbnail_url || art.canvas_data || '' }}
                          style={styles.galleryImg}
                          resizeMode="contain"
                        />
                      ) : null}
                      <Text style={styles.galleryItemTitle} numberOfLines={2}>
                        {art.title}
                      </Text>
                    </View>
                  ))}
                </ScrollView>
              )}
            </View>
          </View>
        </Modal>
      </View>
    );
  }

  // ── REFERENCE IMAGE 2: INTERACTIVE DRAWING ACTIVITY & FREE DRAW PAGE ───────
  const isFreeDraw = viewMode === 'free_draw';
  const roundIdx = activeTemplate?.round_number || 1;
  const roundTitle = isFreeDraw
    ? isTamil ? 'சுதந்திர ஓவியம்' : 'Free Drawing Studio'
    : activeTemplate
      ? isTamil && activeTemplate.title_ta
        ? activeTemplate.title_ta
        : activeTemplate.title
      : 'Happy Baby Dino';

  return (
    <View style={styles.activityRoot}>
      {/* Top Mascot + Wooden Round Title Board + Instruction Pill */}
      <View style={styles.activityHeroRow}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={isTamil ? 'சுற்றுகளுக்குத் திரும்பு' : 'Back to Rounds'}
          onPress={() => {
            if (autoAdvanceTimerRef.current) clearTimeout(autoAdvanceTimerRef.current);
            setSaveFailedRetry(false);
            setRedrawFresh(false);
            setViewMode('rounds');
          }}
          style={styles.activityMascotBtn}
        >
          <FunZoneMascot activity="painting" size={isCompact ? 76 : 96} />
        </Pressable>

        <View style={styles.activityWoodCol}>
          <WoodenTitleBoard
            topBadge={isFreeDraw ? (isTamil ? 'சுதந்திரம்' : 'Free Canvas') : (isTamil ? `சுற்று ${roundIdx}` : `Round ${roundIdx}`)}
            title={roundTitle}
            compact={isCompact}
          />
          <View style={styles.lookInstructionPill}>
            <Text style={styles.lookInstructionTxt}>
              🖌️{' '}
              {isFreeDraw
                ? isTamil
                  ? 'உங்கள் கற்பனைக்கேற்ப அழகாக வரையுங்கள்!'
                  : 'Draw anything you imagine on your canvas!'
                : isTamil
                  ? 'படத்தைப் பார்த்து அதேபோல் வண்ணம் தீட்டுங்கள்!'
                  : 'Look at the picture and colour the same!'}
            </Text>
          </View>
        </View>
      </View>

      {feedbackBanner ? (
        <View
          style={[
            styles.feedbackBox,
            feedbackBanner.kind === 'warn' ? styles.feedbackWarn : styles.feedbackOk,
          ]}
        >
          <Text style={styles.feedbackTxt}>{feedbackBanner.text}</Text>
        </View>
      ) : null}

      {/* Coloured Reference Picture Card at the Top (guided colouring rounds only) */}
      {!isFreeDraw ? (
        <View style={styles.referenceFrameCard}>
          <View style={styles.refTabBadge}>
            <Text style={styles.refTabBadgeTxt} numberOfLines={1}>
              {isTamil ? 'மாதிரி படம்' : 'Reference Picture'}
            </Text>
          </View>
          {activeTemplate ? (
            <Image
              source={{ uri: getColouringReferenceUri(activeTemplateKey) }}
              style={[styles.referenceBigImg, !isCompact && styles.referenceBigImgWide]}
              resizeMode="contain"
            />
          ) : null}
        </View>
      ) : null}

      {/* Binder Clips + Large Interactive B&W Colouring Canvas Directly Below */}
      <View style={styles.canvasOuterWrap}>
        <View style={styles.binderClipsRow} pointerEvents="none">
          <View style={styles.binderClip}>
            <View style={styles.binderHole} />
          </View>
          <View style={styles.binderClip}>
            <View style={styles.binderHole} />
          </View>
        </View>

        <View style={styles.canvasBoardCard}>
          {Platform.OS === 'web' ? (
            <div
              style={{
                position: 'relative',
                width: '100%',
                maxWidth: 680,
                aspectRatio: `${CANVAS_W} / ${CANVAS_H}`,
                margin: '0 auto',
                backgroundColor: '#FFFFFF',
                borderRadius: 14,
                overflow: 'hidden',
                touchAction: 'none',
                userSelect: 'none',
              }}
            >
              <canvas
                ref={paintCanvasRef}
                width={CANVAS_W}
                height={CANVAS_H}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={endStroke}
                onPointerCancel={endStroke}
                style={{
                  width: '100%',
                  height: '100%',
                  display: 'block',
                  cursor: tool === 'bucket' ? 'cell' : 'crosshair',
                  touchAction: 'none',
                }}
              />
              <canvas
                ref={templateCanvasRef}
                width={CANVAS_W}
                height={CANVAS_H}
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  right: 0,
                  bottom: 0,
                  width: '100%',
                  height: '100%',
                  pointerEvents: 'none',
                }}
              />
            </div>
          ) : (
            <Text style={styles.lookInstructionTxt}>
              Canvas colouring is supported in the web browser view.
            </Text>
          )}

          {/* Celebration Overlay after Next passes validation & auto-saves (handles Final Round cleanly) */}
          {celebration ? (
            <View style={styles.celebrationOverlay}>
              <Text style={styles.celebTitle}>
                {celebration.nextCode
                  ? `🎉 ${isTamil ? 'அருமை! சேமிக்கப்பட்டது!' : 'Awesome Job & Saved!'}`
                  : `🏆 ${isTamil ? 'அனைத்து சுற்றுகளும் முடிந்தன!' : 'All Drawing Rounds Completed!'}`}
              </Text>
              <Text style={styles.celebScore}>
                ⭐ {isTamil ? 'மதிப்பெண்' : 'Score'}: {celebration.score}/100
              </Text>
              {celebration.xp > 0 || celebration.coins > 0 ? (
                <Text style={styles.celebReward}>
                  +{celebration.xp} XP · +{celebration.coins} 🪙
                </Text>
              ) : (
                <Text style={styles.celebRepeatNote}>
                  {isTamil
                    ? 'ஓவியம் சேமிக்கப்பட்டது! (முதல் முறை மட்டுமே நாணயம்)'
                    : 'Artwork updated in My Art Gallery! Rewards are awarded once per round.'}
                </Text>
              )}
              <View style={{ flexDirection: 'row', gap: 10, marginTop: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
                {celebration.nextCode ? (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => {
                      if (autoAdvanceTimerRef.current) clearTimeout(autoAdvanceTimerRef.current);
                      setCelebration(null);
                      setActiveCode(celebration.nextCode as string);
                    }}
                    style={styles.celebNextBtn}
                  >
                    <Text style={styles.celebNextTxt}>
                      {isTamil ? 'அடுத்த சுற்று ➜' : 'Next Round ➜'}
                    </Text>
                  </Pressable>
                ) : (
                  <>
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => {
                        setCelebration(null);
                        setViewMode('rounds');
                        setGalleryOpen(true);
                      }}
                      style={styles.celebNextBtn}
                    >
                      <Text style={styles.celebNextTxt}>
                        🖼️ {isTamil ? 'ஓவியக் கூடம்' : 'View Gallery'}
                      </Text>
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => {
                        setCelebration(null);
                        setViewMode('rounds');
                      }}
                      style={[styles.celebNextBtn, { backgroundColor: '#7C3AED' }]}
                    >
                      <Text style={styles.celebNextTxt}>
                        {isTamil ? 'அனைத்து சுற்றுகள்' : 'All Rounds'}
                      </Text>
                    </Pressable>
                  </>
                )}
              </View>
            </View>
          ) : null}
        </View>
      </View>

      {/* Bottom Cream Tools & 11-Colour Horizontal Palette Card */}
      <View style={styles.toolsCreamDock}>
        <View style={styles.toolsActionRow}>
          <Pressable
            accessibilityRole="button"
            onPress={() => setTool('bucket')}
            style={[styles.dockToolTile, tool === 'bucket' && styles.dockToolTileActive]}
          >
            <Text style={styles.dockToolIcon}>🪣</Text>
            <Text style={[styles.dockToolLbl, tool === 'bucket' && styles.dockToolLblActive]}>
              {isTamil ? 'நிரப்பு' : 'Fill'}
            </Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            onPress={() => setTool('brush')}
            style={[styles.dockToolTile, tool === 'brush' && styles.dockToolTileActive]}
          >
            <Text style={styles.dockToolIcon}>🖌️</Text>
            <Text style={[styles.dockToolLbl, tool === 'brush' && styles.dockToolLblActive]}>
              {isTamil ? 'தூரிகை' : 'Brush'}
            </Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            onPress={() => setTool('eraser')}
            style={[styles.dockToolTile, tool === 'eraser' && styles.dockToolTileActive]}
          >
            <Text style={styles.dockToolIcon}>🧽</Text>
            <Text style={[styles.dockToolLbl, tool === 'eraser' && styles.dockToolLblActive]}>
              {isTamil ? 'அழிப்பான்' : 'Eraser'}
            </Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            onPress={handleUndo}
            disabled={!canUndo}
            style={[styles.dockToolTile, !canUndo && styles.toolDisabled]}
          >
            <Text style={styles.dockToolIcon}>↩️</Text>
            <Text style={styles.dockToolLbl}>{isTamil ? 'பின்' : 'Undo'}</Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            onPress={handleRedo}
            disabled={!canRedo}
            style={[styles.dockToolTile, !canRedo && styles.toolDisabled]}
          >
            <Text style={styles.dockToolIcon}>↪️</Text>
            <Text style={styles.dockToolLbl}>{isTamil ? 'முன்' : 'Redo'}</Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            onPress={() => setConfirmReset(true)}
            style={styles.dockToolTile}
          >
            <Text style={styles.dockToolIcon}>🗑️</Text>
            <Text style={styles.dockToolLbl}>{isTamil ? 'அழி' : 'Clear'}</Text>
          </Pressable>
        </View>

        {tool !== 'bucket' ? (
          <View style={styles.brushSizeStrip}>
            <Text style={styles.brushSizeTitle}>
              {isTamil ? 'அளவு' : 'Size'}:
            </Text>
            {([10, 18, 28] as const).map((sz) => (
              <Pressable
                key={sz}
                accessibilityRole="button"
                onPress={() => setBrushSize(sz)}
                style={[styles.sizeDotChip, brushSize === sz && styles.sizeDotChipActive]}
              >
                <View
                  style={{
                    width: sz === 10 ? 7 : sz === 18 ? 11 : 15,
                    height: sz === 10 ? 7 : sz === 18 ? 11 : 15,
                    borderRadius: 99,
                    backgroundColor: brushSize === sz ? '#FFFFFF' : '#14532D',
                  }}
                />
              </Pressable>
            ))}
          </View>
        ) : null}

        {confirmReset ? (
          <View style={styles.confirmResetBar}>
            <Text style={styles.confirmResetTxt}>
              {isTamil ? 'படத்தை முழுமையாக அழிக்கவா?' : 'Clear your colouring and start fresh?'}
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                clearPaintCanvas(false);
                setConfirmReset(false);
              }}
              style={styles.confirmYesBtn}
            >
              <Text style={styles.confirmYesTxt}>{isTamil ? 'ஆம், அழி' : 'Clear'}</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => setConfirmReset(false)}
              style={styles.confirmNoBtn}
            >
              <Text style={styles.confirmNoTxt}>{isTamil ? 'வேண்டாம்' : 'Keep'}</Text>
            </Pressable>
          </View>
        ) : null}

        {/* Single Horizontal Row of Exact 11 Colours */}
        <View style={styles.paletteStrip}>
          {DRAWING_PALETTE.map((hex) => {
            const selected = activeColor === hex && tool !== 'eraser';
            const isWhite = hex.toUpperCase() === '#FFFFFF';
            return (
              <Pressable
                key={hex}
                accessibilityRole="button"
                accessibilityLabel={`Select colour ${hex}`}
                onPress={() => {
                  setActiveColor(hex);
                  if (tool === 'eraser') setTool('bucket');
                }}
                style={[
                  styles.swatchCircle,
                  {
                    backgroundColor: hex,
                    borderColor: selected ? '#0F172A' : isWhite ? '#CBD5E1' : '#FFFFFF',
                  },
                  selected && styles.swatchSelected,
                ]}
              />
            );
          })}
        </View>
      </View>

      {/* Primary Action: Free Drawing uses Save Artwork; Guided Colouring uses Auto-Save "Next" */}
      <View style={styles.activityFooterActions}>
        {feedbackBanner ? (
          <View
            style={[
              styles.feedbackBox,
              feedbackBanner.kind === 'warn' ? styles.feedbackWarn : styles.feedbackOk,
              { width: '100%' },
            ]}
          >
            <Text style={styles.feedbackTxt}>{feedbackBanner.text}</Text>
          </View>
        ) : null}

        {isFreeDraw ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => void handleSaveFreeDrawingToGallery()}
            disabled={savingGallery}
            style={({ pressed }) => [styles.doneNextBigBtn, pressed && { opacity: 0.9 }]}
          >
            {savingGallery ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Text style={styles.doneNextBigTxt}>
                💾 {isTamil ? 'ஓவியத்தைச் சேமி' : 'Save Artwork'}
              </Text>
            )}
          </Pressable>
        ) : (
          <Pressable
            accessibilityRole="button"
            onPress={() => void handleFinishRound()}
            disabled={saving}
            style={({ pressed }) => [
              styles.doneNextBigBtn,
              saveFailedRetry && { backgroundColor: '#EA580C', borderColor: '#FB923C' },
              pressed && { opacity: 0.9 },
            ]}
          >
            {saving ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Text style={styles.doneNextBigTxt}>
                {saveFailedRetry
                  ? isTamil
                    ? '↻ மீண்டும் சேமி & அடுத்தது'
                    : '↻ Retry Save & Next'
                  : isTamil
                    ? 'அடுத்தது ➜'
                    : 'Next ➜'}
              </Text>
            )}
          </Pressable>
        )}

        <View style={styles.activitySecondaryRow}>
          <Pressable
            accessibilityRole="button"
            onPress={() => setGalleryOpen(true)}
            style={styles.galleryOpenBtn}
          >
            <Text style={styles.galleryOpenTxt}>
              🖼️ {isTamil ? 'என் ஓவியக் கூடம்' : 'My Art Gallery'} ({artworks.length})
            </Text>
          </Pressable>
        </View>
      </View>

      <Modal
        visible={galleryOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setGalleryOpen(false)}
      >
        <View style={styles.galleryBackdrop}>
          <View style={styles.galleryCard}>
            <View style={styles.galleryHdrRow}>
              <Text style={styles.galleryTitle}>
                🖼️ {isTamil ? 'என் ஓவியக் கூடம்' : 'My Art Gallery'} ({artworks.length})
              </Text>
              <Pressable onPress={() => setGalleryOpen(false)} style={styles.galleryClosePill}>
                <Text style={styles.galleryCloseTxt}>✕</Text>
              </Pressable>
            </View>
            {artworks.length === 0 ? (
              <Text style={styles.galleryEmptyTxt}>
                {isTamil
                  ? 'இன்னும் ஓவியங்கள் சேமிக்கப்படவில்லை.'
                  : 'No saved artworks yet. Tap Save Artwork or complete any round!'}
              </Text>
            ) : (
              <ScrollView style={{ maxHeight: 400 }} contentContainerStyle={styles.galleryGrid}>
                {artworks.map((art) => (
                  <View key={art.id} style={styles.galleryItem}>
                    {(art.thumbnail_url || art.canvas_data) ? (
                      <Image
                        source={{ uri: art.thumbnail_url || art.canvas_data || '' }}
                        style={styles.galleryImg}
                        resizeMode="contain"
                      />
                    ) : null}
                    <Text style={styles.galleryItemTitle} numberOfLines={2}>
                      {art.title}
                    </Text>
                  </View>
                ))}
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  // ── Round Selection Layout (Reference Image Replica) ─────────────────────
  container: {
    width: '100%',
    maxWidth: 780,
    alignSelf: 'center',
    gap: 10,
    paddingBottom: Platform.OS === 'web' ? ('max(64px, env(safe-area-inset-bottom, 64px))' as any) : 64,
  },
  bannerWrapper: {
    width: '100%',
    alignItems: 'center',
    marginBottom: 4,
    gap: 10,
  },
  forestBannerCard: {
    position: 'relative',
    width: '100%',
    borderRadius: 22,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: '#4ADE80',
    paddingHorizontal: 10,
    paddingTop: 10,
    paddingBottom: 14,
    backgroundColor: '#DCFCE7',
    justifyContent: 'center',
  },
  forestBgImg: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    height: '100%',
  },
  bannerMascotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    zIndex: 2,
  },
  bannerCompactStack: {
    zIndex: 2,
    width: '100%',
    alignItems: 'center',
    gap: 6,
  },
  bannerCompactBottomRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  compactTaglinePill: {
    flex: 1,
    minWidth: 0,
    backgroundColor: '#FEF9E7',
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: '#CA8A04',
    paddingHorizontal: 10,
    paddingVertical: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  compactTaglineTxt: {
    fontSize: 11,
    lineHeight: 15,
    fontWeight: '900',
    color: '#713F12',
    textAlign: 'center',
  },
  progressBarCapsule: {
    width: '100%',
    backgroundColor: '#FFFBEB',
    borderRadius: 999,
    borderWidth: 2,
    borderColor: '#FACC15',
    paddingHorizontal: 12,
    paddingVertical: 7,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 3,
    zIndex: 3,
  },
  starCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#FACC15',
    borderWidth: 2,
    borderColor: '#CA8A04',
    alignItems: 'center',
    justifyContent: 'center',
  },
  starCircleEmoji: { fontSize: 15 },
  progressLabelText: {
    fontSize: 13.5,
    fontWeight: '900',
    color: '#14532D',
  },
  progressTrack: {
    flex: 1,
    height: 11,
    borderRadius: 999,
    backgroundColor: '#CBD5E1',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: '#22C55E',
  },
  progressPctTxt: {
    fontSize: 13,
    fontWeight: '900',
    color: '#14532D',
    minWidth: 34,
    textAlign: 'right',
  },
  roundSectionWrap: {
    width: '100%',
    gap: 10,
  },
  jungleListBackdrop: {
    width: '100%',
    backgroundColor: '#4ADE80',
    borderRadius: 24,
    borderWidth: 2,
    borderColor: '#16A34A',
    padding: 8,
    gap: 10,
  },
  loadingBox: { padding: 36, alignItems: 'center' },
  feedbackWarnCard: {
    backgroundColor: '#FEF3C7',
    borderRadius: 18,
    borderWidth: 2,
    borderColor: '#F59E0B',
    padding: 14,
    alignItems: 'center',
    gap: 8,
  },
  retryBtn: {
    backgroundColor: '#16A34A',
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 7,
  },
  retryBtnTxt: { color: '#FFFFFF', fontWeight: '900', fontSize: 12.5 },
  roundList: { width: '100%', gap: 11 },
  roundCard: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 20,
    borderWidth: 2.5,
    padding: 9,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 5,
    elevation: 2,
  },
  roundCardLockedTint: { opacity: 0.94 },
  cardPressed: { opacity: 0.93, transform: [{ scale: 0.992 }] },
  roundThumbBox: {
    width: 88,
    height: 74,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: '#CBD5E1',
    padding: 4,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  roundThumbImg: { width: '100%', height: '100%' },
  roundMiddleCol: {
    flex: 1,
    minWidth: 0,
    alignItems: 'flex-start',
    gap: 2,
  },
  roundBadgePill: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 2,
    marginBottom: 1,
  },
  roundBadgePillTxt: { color: '#FFFFFF', fontSize: 11, fontWeight: '900' },
  roundTitleTxt: { fontSize: 15.5, fontWeight: '900', color: '#1E1B4B', lineHeight: 19 },
  roundDescTxt: { fontSize: 11.5, fontWeight: '600', color: '#334155', lineHeight: 15 },
  scoreGoldPill: {
    backgroundColor: '#FEF3C7',
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 2,
    borderWidth: 1.5,
    borderColor: '#FCD34D',
    marginTop: 2,
  },
  scoreGoldTxt: { fontSize: 11.5, fontWeight: '900', color: '#92400E' },
  roundRightAction: { flexShrink: 0, justifyContent: 'center', alignItems: 'flex-end' },
  completedActionCol: { alignItems: 'flex-end', gap: 5 },
  completedBtnsRow: { flexDirection: 'row', alignItems: 'center', gap: 5, flexWrap: 'wrap', justifyContent: 'flex-end' },
  viewSavedBtn: {
    backgroundColor: '#EFF6FF',
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: '#3B82F6',
    paddingHorizontal: 10,
    paddingVertical: 6,
    alignItems: 'center',
  },
  viewSavedTxt: { color: '#1D4ED8', fontSize: 11.5, fontWeight: '900' },
  completedGreenBadge: {
    backgroundColor: '#DCFCE7',
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: '#22C55E',
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  completedGreenTxt: { color: '#15803D', fontSize: 11, fontWeight: '900' },
  redrawPurpleBtn: {
    backgroundColor: '#7C3AED',
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: '#A855F7',
    paddingHorizontal: 12,
    paddingVertical: 6,
    minWidth: 76,
    alignItems: 'center',
    elevation: 2,
  },
  redrawPurpleTxt: { color: '#FFFFFF', fontSize: 12, fontWeight: '900' },
  startOrangePill: {
    backgroundColor: '#F97316',
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: '#FDBA74',
    paddingHorizontal: 16,
    paddingVertical: 9,
    minWidth: 88,
    alignItems: 'center',
    elevation: 2,
  },
  startActionTxt: { color: '#FFFFFF', fontSize: 13, fontWeight: '900' },
  lockedActionPill: {
    backgroundColor: '#F1F5F9',
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    paddingHorizontal: 12,
    paddingVertical: 8,
    minWidth: 82,
    alignItems: 'center',
  },
  lockedActionTxt: { color: '#334155', fontSize: 12, fontWeight: '800' },
  footerQuickRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 10,
    paddingTop: 2,
  },
  freeDrawOpenBtn: {
    backgroundColor: '#FEF3C7',
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: '#F59E0B',
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  freeDrawOpenTxt: { fontSize: 12.5, fontWeight: '900', color: '#92400E' },
  galleryOpenBtn: {
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: '#86EFAC',
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  galleryOpenTxt: { fontSize: 12.5, fontWeight: '900', color: '#14532D' },
  backFunBtn: {
    backgroundColor: '#ECFDF5',
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: '#4ADE80',
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  backFunTxt: { fontSize: 12.5, fontWeight: '900', color: '#15803D' },
  galleryBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.56)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  galleryCard: {
    width: '100%',
    maxWidth: 520,
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    borderWidth: 2,
    borderColor: '#4ADE80',
    padding: 16,
    gap: 12,
  },
  galleryHdrRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  galleryTitle: { fontSize: 17, fontWeight: '900', color: '#14532D' },
  galleryClosePill: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  galleryCloseTxt: { fontSize: 14, fontWeight: '900', color: '#334155' },
  galleryEmptyTxt: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#475569',
    textAlign: 'center',
    paddingVertical: 18,
  },
  galleryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    justifyContent: 'center',
  },
  galleryItem: {
    width: 140,
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    padding: 8,
    alignItems: 'center',
    gap: 4,
  },
  galleryImg: { width: 120, height: 82, backgroundColor: '#FFFFFF', borderRadius: 8 },
  galleryItemTitle: { fontSize: 11.5, fontWeight: '800', color: '#1E293B', textAlign: 'center' },

  // ── Actual Drawing Page Layout (Reference 2) ─────────────────────────────
  activityRoot: {
    width: '100%',
    maxWidth: 740,
    alignSelf: 'center',
    gap: 10,
    paddingBottom: 20,
  },
  activityHeroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  activityMascotBtn: { flexShrink: 0 },
  activityWoodCol: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    gap: 6,
  },
  lookInstructionPill: {
    backgroundColor: '#FEF9C3',
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: '#FDE047',
    paddingHorizontal: 14,
    paddingVertical: 5,
    maxWidth: '100%',
  },
  lookInstructionTxt: {
    fontSize: 12.5,
    fontWeight: '900',
    color: '#713F12',
    textAlign: 'center',
  },
  feedbackBox: {
    borderRadius: 14,
    borderWidth: 1.5,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  feedbackWarn: { backgroundColor: '#FEF3C7', borderColor: '#F59E0B' },
  feedbackOk: { backgroundColor: '#DCFCE7', borderColor: '#22C55E' },
  feedbackTxt: { fontSize: 12.5, fontWeight: '800', color: '#1E293B', textAlign: 'center' },

  referenceFrameCard: {
    position: 'relative',
    backgroundColor: '#FFFBEB',
    borderRadius: 20,
    borderWidth: 3,
    borderColor: '#C98A4B',
    padding: 8,
    paddingTop: 26,
    alignItems: 'center',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 5,
  },
  refTabBadge: {
    position: 'absolute',
    top: -10,
    left: 14,
    backgroundColor: '#E11D48',
    borderRadius: 999,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingVertical: 4,
    zIndex: 4,
  },
  refTabBadgeTxt: { color: '#FFFFFF', fontSize: 12, fontWeight: '900' },
  referenceBigImg: {
    width: '100%',
    height: 158,
    borderRadius: 14,
    overflow: 'hidden',
  },
  referenceBigImgWide: { height: 205 },

  canvasOuterWrap: { position: 'relative', width: '100%' },
  binderClipsRow: {
    position: 'absolute',
    top: -11,
    left: 34,
    right: 34,
    flexDirection: 'row',
    justifyContent: 'space-between',
    zIndex: 6,
  },
  binderClip: {
    width: 30,
    height: 22,
    borderRadius: 8,
    backgroundColor: '#A855F7',
    borderWidth: 2,
    borderColor: '#7E22CE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  binderHole: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#F3E8FF',
  },
  canvasBoardCard: {
    position: 'relative',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 3,
    borderColor: '#C98A4B',
    padding: 6,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
  },
  celebrationOverlay: {
    position: 'absolute',
    inset: 6,
    backgroundColor: 'rgba(240, 253, 244, 0.96)',
    borderRadius: 16,
    borderWidth: 2.5,
    borderColor: '#22C55E',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    gap: 6,
  },
  celebTitle: { fontSize: 22, fontWeight: '900', color: '#15803D' },
  celebScore: { fontSize: 17, fontWeight: '900', color: '#B45309' },
  celebReward: { fontSize: 15, fontWeight: '900', color: '#7C3AED' },
  celebRepeatNote: { fontSize: 12, fontWeight: '700', color: '#475569', textAlign: 'center' },
  celebNextBtn: {
    backgroundColor: '#16A34A',
    borderRadius: radii.pill,
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  celebNextTxt: { color: '#FFFFFF', fontWeight: '900', fontSize: 14 },

  toolsCreamDock: {
    backgroundColor: '#FEF9C3',
    borderRadius: 20,
    borderWidth: 2,
    borderColor: '#FDE047',
    padding: 10,
    gap: 9,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 5,
  },
  toolsActionRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    justifyContent: 'space-between',
    gap: 4,
  },
  dockToolTile: {
    flex: 1,
    minWidth: 0,
    backgroundColor: '#FFFFFF',
    borderRadius: 13,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    paddingVertical: 7,
    paddingHorizontal: 2,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  dockToolTileActive: {
    backgroundColor: '#F3E8FF',
    borderColor: '#A855F7',
    borderWidth: 2.5,
  },
  toolDisabled: { opacity: 0.45 },
  dockToolIcon: { fontSize: 16 },
  dockToolLbl: { fontSize: 10.5, fontWeight: '800', color: '#334155', textAlign: 'center' },
  dockToolLblActive: { color: '#581C87', fontWeight: '900' },

  brushSizeStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  brushSizeTitle: { fontSize: 11.5, fontWeight: '800', color: '#713F12' },
  sizeDotChip: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sizeDotChipActive: { backgroundColor: '#16A34A', borderColor: '#14532D' },

  paletteStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFBEB',
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: '#FCD34D',
    paddingHorizontal: 8,
    paddingVertical: 6,
    gap: 4,
  },
  swatchCircle: {
    width: 25,
    height: 25,
    borderRadius: 13,
    borderWidth: 2,
    flexShrink: 1,
  },
  swatchSelected: {
    borderWidth: 3,
    transform: [{ scale: 1.18 }],
  },

  confirmResetBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#FEF2F2',
    borderWidth: 1.5,
    borderColor: '#FCA5A5',
    borderRadius: 12,
    padding: 8,
  },
  confirmResetTxt: { fontSize: 12, fontWeight: '800', color: '#991B1B' },
  confirmYesBtn: {
    backgroundColor: '#EF4444',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  confirmYesTxt: { color: '#FFFFFF', fontWeight: '800', fontSize: 12 },
  confirmNoBtn: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  confirmNoTxt: { color: '#334155', fontWeight: '800', fontSize: 12 },

  activityFooterActions: {
    width: '100%',
    gap: 8,
    alignItems: 'center',
    paddingBottom: Platform.OS === 'web' ? ('max(64px, env(safe-area-inset-bottom, 64px))' as any) : 64,
  },
  activitySecondaryRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
  },
  saveArtworkBtn: {
    backgroundColor: '#EFF6FF',
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: '#60A5FA',
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  saveArtworkTxt: { fontSize: 12.5, fontWeight: '900', color: '#1D4ED8' },
  doneNextBigBtn: {
    alignSelf: 'center',
    width: '88%',
    maxWidth: 420,
    backgroundColor: '#16A34A',
    borderRadius: 999,
    borderWidth: 2,
    borderColor: '#22C55E',
    paddingVertical: 13,
    paddingHorizontal: 24,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#14532D',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 4,
  },
  doneNextBigTxt: { color: '#FFFFFF', fontSize: 16, fontWeight: '900' },
});
