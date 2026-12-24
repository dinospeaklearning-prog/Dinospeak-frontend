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
import { useResponsive } from '../../hooks/useResponsive';
import { useLanguage } from '../../theme/LanguageContext';
import { useRegisterBackStep } from '../../theme/NavigationHistoryContext';
import { useStudentAuth } from '../../theme/StudentAuthContext';
import { radii } from '../../theme/tokens';
import { getColouringReferenceUri, getColouringTemplateUri } from './FunZoneArtAssets';
import { FunZoneMascot, WoodenTitleBoard } from './FunZoneShared';

const DINO_PEEK_IMG = require('../../assets/dino-peek.webp');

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
  category: string;
  svg_template: string;
  difficulty: string;
  default_palette: string[];
  reward_xp: number;
  reward_coins: number;
  round_number: number;
  best_score: number;
  completed: boolean;
  unlocked: boolean;
  attempts_count: number;
}

interface ArtworkItem {
  id: number;
  title: string;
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
const CANVAS_H = 500;
const DEFAULT_PALETTE = [
  '#EF4444',
  '#F97316',
  '#FACC15',
  '#22C55E',
  '#0EA5E9',
  '#8B5CF6',
  '#EC4899',
  '#A16207',
  '#1E293B',
];

type ToolMode = 'brush' | 'bucket' | 'eraser';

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
  const { sessionToken, handleUnauthorized } = useStudentAuth();
  const isCompact = width < 640;

  const [loading, setLoading] = useState(true);
  const [templates, setTemplates] = useState<DrawingTemplateItem[]>([]);
  const [artworks, setArtworks] = useState<ArtworkItem[]>([]);
  const [viewMode, setViewMode] = useState<'rounds' | 'activity'>('rounds');
  const [activeCode, setActiveCode] = useState<string>('');
  const [galleryOpen, setGalleryOpen] = useState(false);

  useRegisterBackStep(
    viewMode === 'activity',
    `drawing-activity-${activeCode || 'round'}`,
    () => setViewMode('rounds'),
  );
  useRegisterBackStep(
    galleryOpen,
    'drawing-gallery',
    () => setGalleryOpen(false),
  );

  // Canvas & Tool state
  const [tool, setTool] = useState<ToolMode>('bucket');
  const [activeColor, setActiveColor] = useState('#0EA5E9');
  const [brushSize, setBrushSize] = useState<8 | 14 | 24>(14);
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [saving, setSaving] = useState(false);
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
  const exteriorMaskRef = useRef<Uint8Array | null>(null);
  const outlineMaskRef = useRef<Uint8Array | null>(null);
  const interiorTotalRef = useRef<number>(0);
  const autoAdvanceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const activeTemplate = useMemo(
    () => templates.find((t) => t.code === activeCode) || null,
    [templates, activeCode],
  );

  const paletteColors = useMemo(() => {
    const custom = activeTemplate?.default_palette;
    if (custom && custom.length >= 6) {
      const merged = [...custom];
      for (const fallback of DEFAULT_PALETTE) {
        if (!merged.includes(fallback) && merged.length < 9) {
          merged.push(fallback);
        }
      }
      return merged.slice(0, 9);
    }
    return DEFAULT_PALETTE;
  }, [activeTemplate]);

  const completedCount = useMemo(
    () => templates.filter((t) => t.completed).length,
    [templates],
  );

  const loadCatalog = useCallback(async () => {
    if (!sessionToken) return;
    setLoading(true);
    try {
      const res = await fetch(`${apiUrl}/student/fun-zone/drawing/catalog`, {
        headers: { Authorization: `Bearer ${sessionToken}` },
      });
      if (res.status === 401) {
        handleUnauthorized();
        return;
      }
      if (res.ok) {
        const data = await res.json();
        const tpls: DrawingTemplateItem[] = data.templates || [];
        setTemplates(tpls);
        setArtworks(data.artworks || []);
        if (!activeCode && tpls.length > 0) {
          const nextPlayable =
            tpls.find((t) => t.unlocked && !t.completed) || tpls[0];
          setActiveCode(nextPlayable.code);
        }
      }
    } catch {
      // keep previous list on transient network blip
    } finally {
      setLoading(false);
    }
  }, [apiUrl, sessionToken, handleUnauthorized, activeCode]);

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
      if (alpha > 45 && lum < 175) {
        outline[i] = 1;
      }
    }

    // BFS from all 4 outer edges to mark exterior space outside closed shapes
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

  // Load SVG outline into overlay canvas whenever entering activity for a round
  useEffect(() => {
    if (viewMode !== 'activity' || !activeTemplate || Platform.OS !== 'web') return;
    setCelebration(null);
    setFeedbackBanner(null);
    setConfirmReset(false);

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

    const img = new window.Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      tCtx.clearRect(0, 0, CANVAS_W, CANVAS_H);
      tCtx.drawImage(img, 0, 0, CANVAS_W, CANVAS_H);
      const tImg = tCtx.getImageData(0, 0, CANVAS_W, CANVAS_H);
      computeTemplateRegions(tImg.data);
    };
    img.src = getColouringTemplateUri(activeTemplate.code);
  }, [viewMode, activeTemplate, computeTemplateRegions]);

  const openRound = (item: DrawingTemplateItem) => {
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
    setActiveCode(item.code);
    setViewMode('activity');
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

    // Skip if already virtually the same colour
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
    pCtx.lineWidth = tool === 'eraser' ? Math.max(18, brushSize + 6) : brushSize;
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
    setCanRedo(true);
  };

  const handleRedo = () => {
    if (historyIdxRef.current >= historyRef.current.length - 1) return;
    const pCvs = paintCanvasRef.current;
    const pCtx = pCvs?.getContext('2d', { willReadFrequently: true });
    if (!pCtx) return;
    historyIdxRef.current += 1;
    pCtx.putImageData(historyRef.current[historyIdxRef.current], 0, 0);
    setCanUndo(true);
    setCanRedo(historyIdxRef.current < historyRef.current.length - 1);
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
      // Check non-white pixel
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

    const effectiveInteriorTotal =
      interiorTotal > 400 ? interiorTotal : Math.round(total * 0.28);
    const coveragePct = Math.min(
      100,
      Math.round((interiorColored / Math.max(1, effectiveInteriorTotal)) * 1000) / 10,
    );
    const spillRatio =
      colored > 0 ? Math.round((exteriorColored / colored) * 1000) / 1000 : 0;
    const distinctColors = buckets.size;

    // Honest deterministic rubric: coverage (0..75) + neatness (0..15) + multi-color (0..10)
    const coveragePts = Math.min(75, Math.round(coveragePct * 0.85));
    const neatPts =
      spillRatio <= 0.08
        ? 15
        : spillRatio <= 0.25
        ? 11
        : spillRatio <= 0.45
        ? 6
        : 0;
    const colorPts = distinctColors >= 3 ? 10 : distinctColors === 2 ? 7 : 3;
    const score =
      colored < 350 || coveragePct < 20
        ? Math.min(25, coveragePts)
        : Math.max(1, Math.min(100, coveragePts + neatPts + colorPts));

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

    if (metrics.colored_pixels_count < 350 || metrics.interior_coverage_pct < 20) {
      setFeedbackBanner({
        kind: 'warn',
        text: isTamil
          ? 'முதலில் படத்திற்குள் வண்ணம் தீட்டவும்! காலியான படம் சேமிக்கப்படாது.'
          : 'Please colour inside the picture first! A blank canvas cannot be completed.',
      });
      return;
    }

    if (metrics.outside_spill_ratio > 0.65) {
      setFeedbackBanner({
        kind: 'warn',
        text: isTamil
          ? 'கோடுகளுக்கு வெளியே அதிகம் வரைந்துள்ளீர்கள். படத்திற்குள் அழகாக வண்ணம் தீட்டவும்!'
          : 'Most of your colours went outside the lines. Colour neatly inside the shapes!',
      });
      return;
    }

    setSaving(true);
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
            ...metrics,
          }),
        },
      );
      if (res.status === 401) {
        handleUnauthorized();
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        setFeedbackBanner({
          kind: 'warn',
          text:
            data?.detail ||
            (isTamil ? 'சேமிக்க முடியவில்லை. மீண்டும் முயற்சிக்கவும்.' : 'Could not save right now.'),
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

      onCoinsChanged?.();
      await loadCatalog();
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
        }, 1900);
      }
    } catch {
      setFeedbackBanner({
        kind: 'warn',
        text: isTamil ? 'இணைய பிழை. மீண்டும் முயற்சிக்கவும்.' : 'Network error. Please retry.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteArtwork = async (artId: number) => {
    if (!sessionToken) return;
    try {
      const res = await fetch(`${apiUrl}/student/fun-zone/drawing/artworks/${artId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${sessionToken}` },
      });
      if (res.ok) {
        setArtworks((prev) => prev.filter((a) => a.id !== artId));
      }
    } catch {
      // ignore
    }
  };

  // ── ROUND SELECTION VIEW ───────────────────────────────────────────────────
  if (viewMode === 'rounds') {
    return (
      <View style={styles.container}>
        <View style={styles.heroCard}>
          <View style={styles.heroRow}>
            <FunZoneMascot activity="painting" size={isCompact ? 76 : 92} />
            <View style={{ flex: 1, minWidth: 160, gap: 6 }}>
              <WoodenTitleBoard
                compact
                title={isTamil ? 'வரைதல் & வண்ணம்' : 'Drawing & Colouring'}
              />
              <View style={styles.subtitlePill}>
                <Text style={styles.subtitleTxt}>
                  {isTamil ? 'தொடங்க ஒரு சுற்றைத் தேர்ந்தெடுக்கவும்' : 'Choose a Round to Start'}
                </Text>
              </View>
            </View>
          </View>

          <View style={styles.actionStrip}>
            {onBackToFunZone ? (
              <Pressable
                accessibilityRole="button"
                onPress={onBackToFunZone}
                style={styles.backChip}
              >
                <Text style={styles.backChipTxt}>← {isTamil ? 'பின்செல்' : 'Fun Zone'}</Text>
              </Pressable>
            ) : null}
            <View style={styles.progressCounterPill}>
              <Text style={styles.progressCounterTxt}>
                ⭐ {completedCount} / {templates.length} {isTamil ? 'முடிந்தது' : 'Completed'}
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              onPress={() => setGalleryOpen(true)}
              style={styles.galleryChip}
            >
              <Text style={styles.galleryChipTxt}>
                🖼️ {isTamil ? 'படத்தொகுப்பு' : 'Gallery'} ({artworks.length})
              </Text>
            </Pressable>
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

        {loading && templates.length === 0 ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color="#16A34A" />
          </View>
        ) : (
          <View style={styles.roundList}>
            {templates.map((item) => {
              const titleText = isTamil && item.title_ta ? item.title_ta : item.title;
              const isCurrent = item.unlocked && !item.completed;
              const thumbUri = item.unlocked
                ? getColouringReferenceUri(item.code)
                : getColouringTemplateUri(item.code);

              return (
                <Pressable
                  key={item.code}
                  accessibilityRole="button"
                  onPress={() => openRound(item)}
                  style={[
                    styles.roundCard,
                    item.completed && styles.roundCardCompleted,
                    isCurrent && styles.roundCardCurrent,
                    !item.unlocked && styles.roundCardLocked,
                  ]}
                >
                  <View style={styles.roundThumbBox}>
                    <Image
                      source={{ uri: thumbUri }}
                      style={styles.roundThumbImg}
                      resizeMode="contain"
                    />
                  </View>

                  <View style={{ flex: 1, gap: 4 }}>
                    <Text style={styles.roundNumTxt}>
                      {isTamil ? `சுற்று ${item.round_number}` : `Round ${item.round_number}`}
                    </Text>
                    <Text style={styles.roundTitleTxt} numberOfLines={1}>
                      {titleText}
                    </Text>

                    <View style={styles.roundBadgeRow}>
                      {item.completed ? (
                        <View style={styles.badgeCompleted}>
                          <Text style={styles.badgeCompletedTxt}>
                            ✓ {isTamil ? 'முடிந்தது' : 'Completed'}
                          </Text>
                        </View>
                      ) : item.unlocked ? (
                        <View style={styles.badgePlayNow}>
                          <Text style={styles.badgePlayNowTxt}>
                            ▶ {isTamil ? 'தொடங்கு' : 'Play Now'}
                          </Text>
                        </View>
                      ) : (
                        <View style={styles.badgeLocked}>
                          <Text style={styles.badgeLockedTxt}>
                            🔒 {isTamil ? 'பூட்டப்பட்டது' : 'Locked'}
                          </Text>
                        </View>
                      )}

                      {item.unlocked ? (
                        <View style={styles.scoreBadge}>
                          <Text style={styles.scoreBadgeTxt}>
                            ⭐ {item.best_score > 0 ? `${item.best_score}/100` : '-/100'}
                          </Text>
                        </View>
                      ) : null}
                    </View>
                  </View>

                  {!item.unlocked ? (
                    <Text style={styles.lockGlyph}>🔒</Text>
                  ) : (
                    <Text style={styles.playGlyph}>{item.completed ? '🎨' : '➜'}</Text>
                  )}
                </Pressable>
              );
            })}
          </View>
        )}

        {/* Optional Small Art Gallery Modal */}
        <Modal
          visible={galleryOpen}
          animationType="slide"
          transparent
          onRequestClose={() => setGalleryOpen(false)}
        >
          <View style={styles.modalBackdrop}>
            <View style={styles.modalSheet}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>
                  🖼️ {isTamil ? 'என் படத்தொகுப்பு' : 'My Art Gallery'}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setGalleryOpen(false)}
                  style={styles.modalCloseBtn}
                >
                  <Text style={styles.modalCloseTxt}>✕</Text>
                </Pressable>
              </View>
              <ScrollView style={{ maxHeight: 420 }}>
                {artworks.length === 0 ? (
                  <Text style={styles.emptyGalleryTxt}>
                    {isTamil
                      ? 'இன்னும் ஓவியங்கள் சேமிக்கப்படவில்லை.'
                      : 'No saved drawings yet. Complete Round 1 to save your first art!'}
                  </Text>
                ) : (
                  <View style={styles.galleryGrid}>
                    {artworks.map((art) => (
                      <View key={art.id} style={styles.galleryCard}>
                        {art.thumbnail_url || art.canvas_data ? (
                          <Image
                            source={{ uri: (art.thumbnail_url || art.canvas_data) as string }}
                            style={styles.galleryImg}
                            resizeMode="contain"
                          />
                        ) : null}
                        <Text style={styles.galleryCardTitle} numberOfLines={1}>
                          {art.title}
                        </Text>
                        <Pressable
                          accessibilityRole="button"
                          onPress={() => void handleDeleteArtwork(art.id)}
                          style={styles.deleteArtBtn}
                        >
                          <Text style={styles.deleteArtTxt}>🗑️ {isTamil ? 'நீக்கு' : 'Delete'}</Text>
                        </Pressable>
                      </View>
                    ))}
                  </View>
                )}
              </ScrollView>
            </View>
          </View>
        </Modal>
      </View>
    );
  }

  // ── DEDICATED DRAWING ACTIVITY VIEW ────────────────────────────────────────
  const roundIdx = activeTemplate?.round_number || 1;
  const roundTitle = activeTemplate
    ? isTamil && activeTemplate.title_ta
      ? activeTemplate.title_ta
      : activeTemplate.title
    : '';

  return (
    <View style={styles.activityRoot}>
      {/* Compact Top Activity Header */}
      <View style={styles.activityTopBar}>
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            if (autoAdvanceTimerRef.current) clearTimeout(autoAdvanceTimerRef.current);
            setViewMode('rounds');
          }}
          style={styles.roundBackBtn}
        >
          <Text style={styles.roundBackTxt}>←</Text>
        </Pressable>

        <View style={styles.roundTitleBanner}>
          <Text style={styles.roundBannerTxt} numberOfLines={1}>
            🎨 {isTamil ? `சுற்று ${roundIdx}` : `Round ${roundIdx}`} : {roundTitle}
          </Text>
        </View>

        <View style={styles.roundCounterChip}>
          <Text style={styles.roundCounterTxt}>
            {roundIdx} / {Math.max(1, templates.length)}
          </Text>
        </View>
      </View>

      {/* Reference Picture Card (Top Left) + Peeking Dino (Top Right) */}
      <View style={styles.guideRow}>
        <View style={styles.refThumbCard}>
          {activeTemplate ? (
            <Image
              source={{ uri: getColouringReferenceUri(activeTemplate.code) }}
              style={styles.refThumbImg}
              resizeMode="contain"
            />
          ) : null}
          <Text style={styles.refCaptionTxt}>{isTamil ? 'மாதிரி' : 'Reference'}</Text>
        </View>

        <View style={{ flex: 1, justifyContent: 'center', paddingHorizontal: 8 }}>
          <Text style={styles.guideHintTxt}>
            {tool === 'bucket'
              ? isTamil
                ? '🪣 பகுதியைத் தட்டி நிறம் நிரப்பவும்!'
                : '🪣 Tap inside any shape to fill with colour!'
              : tool === 'brush'
              ? isTamil
                ? '🖌️ கவனமாக உள்ளே வரையவும்!'
                : '🖌️ Colour smoothly inside the outline!'
              : isTamil
              ? '🧽 தேவையற்றதை அழிக்கவும்.'
              : '🧽 Drag to erase mistakes.'}
          </Text>
        </View>

        <Image source={DINO_PEEK_IMG} style={styles.peekDinoImg} resizeMode="contain" />
      </View>

      {/* Feedback Banner */}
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

      {/* Main White Colouring Canvas */}
      <View style={styles.canvasCard}>
        {Platform.OS === 'web' ? (
          <div
            style={{
              position: 'relative',
              width: '100%',
              maxWidth: 660,
              aspectRatio: '720 / 500',
              margin: '0 auto',
              backgroundColor: '#FFFFFF',
              borderRadius: 16,
              overflow: 'hidden',
              border: '2px solid #DCFCE7',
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
                inset: 0,
                width: '100%',
                height: '100%',
                pointerEvents: 'none',
              }}
            />
          </div>
        ) : (
          <Text style={styles.guideHintTxt}>Canvas drawing is enabled in the browser view.</Text>
        )}

        {/* Celebration Overlay on Round Completion */}
        {celebration ? (
          <View style={styles.celebrationOverlay}>
            <Text style={styles.celebTitle}>🎉 {isTamil ? 'அருமை!' : 'Awesome Job!'}</Text>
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
                  : 'Score saved! Rewards are awarded once per round.'}
              </Text>
            )}
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 8 }}>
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
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    setCelebration(null);
                    setViewMode('rounds');
                  }}
                  style={styles.celebNextBtn}
                >
                  <Text style={styles.celebNextTxt}>
                    {isTamil ? 'அனைத்து சுற்றுகள்' : 'All Rounds'}
                  </Text>
                </Pressable>
              )}
            </View>
          </View>
        ) : null}
      </View>

      {/* Bottom Compact Palette & Tool Bar */}
      <View style={styles.dockCard}>
        <View style={styles.paletteRow}>
          {paletteColors.map((hex) => {
            const selected = activeColor === hex && tool !== 'eraser';
            return (
              <Pressable
                key={hex}
                accessibilityRole="button"
                onPress={() => {
                  setActiveColor(hex);
                  if (tool === 'eraser') setTool('bucket');
                }}
                style={[
                  styles.swatchBtn,
                  { backgroundColor: hex },
                  selected && styles.swatchSelected,
                ]}
              />
            );
          })}
        </View>

        <View style={styles.toolsRow}>
          <Pressable
            accessibilityRole="button"
            onPress={() => setTool('brush')}
            style={[styles.toolBtn, tool === 'brush' && styles.toolBtnActive]}
          >
            <Text style={styles.toolIcon}>🖌️</Text>
            <Text style={[styles.toolLbl, tool === 'brush' && styles.toolLblActive]}>
              {isTamil ? 'தூரிகை' : 'Brush'}
            </Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            onPress={() => setTool('bucket')}
            style={[styles.toolBtn, tool === 'bucket' && styles.toolBtnActive]}
          >
            <Text style={styles.toolIcon}>🪣</Text>
            <Text style={[styles.toolLbl, tool === 'bucket' && styles.toolLblActive]}>
              {isTamil ? 'நிரப்பு' : 'Fill'}
            </Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            onPress={() => setTool('eraser')}
            style={[styles.toolBtn, tool === 'eraser' && styles.toolBtnActive]}
          >
            <Text style={styles.toolIcon}>🧽</Text>
            <Text style={[styles.toolLbl, tool === 'eraser' && styles.toolLblActive]}>
              {isTamil ? 'அழிப்பான்' : 'Eraser'}
            </Text>
          </Pressable>

          {tool !== 'bucket' ? (
            <View style={styles.sizeGroup}>
              {([8, 14, 24] as const).map((sz) => (
                <Pressable
                  key={sz}
                  accessibilityRole="button"
                  onPress={() => setBrushSize(sz)}
                  style={[styles.sizeChip, brushSize === sz && styles.sizeChipActive]}
                >
                  <View
                    style={{
                      width: sz === 8 ? 6 : sz === 14 ? 10 : 14,
                      height: sz === 8 ? 6 : sz === 14 ? 10 : 14,
                      borderRadius: 99,
                      backgroundColor: brushSize === sz ? '#FFFFFF' : '#14532D',
                    }}
                  />
                </Pressable>
              ))}
            </View>
          ) : null}

          <Pressable
            accessibilityRole="button"
            onPress={handleUndo}
            disabled={!canUndo}
            style={[styles.toolBtn, !canUndo && styles.toolDisabled]}
          >
            <Text style={styles.toolIcon}>↩</Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            onPress={handleRedo}
            disabled={!canRedo}
            style={[styles.toolBtn, !canRedo && styles.toolDisabled]}
          >
            <Text style={styles.toolIcon}>↪</Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            onPress={() => setConfirmReset(true)}
            style={styles.toolBtn}
          >
            <Text style={styles.toolIcon}>🗑️</Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            onPress={() => void handleFinishRound()}
            disabled={saving}
            style={styles.doneBtn}
          >
            {saving ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Text style={styles.doneBtnTxt}>✓ {isTamil ? 'முடி' : 'Done'}</Text>
            )}
          </Pressable>
        </View>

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
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 12, paddingBottom: 16 },
  heroCard: {
    backgroundColor: '#ECFDF5',
    borderRadius: radii.xl,
    borderWidth: 2,
    borderColor: '#86EFAC',
    padding: 12,
    gap: 10,
  },
  heroRow: { flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
  subtitlePill: {
    backgroundColor: '#FFFFFF',
    borderRadius: radii.pill,
    borderWidth: 1.5,
    borderColor: '#BBF7D0',
    paddingHorizontal: 14,
    paddingVertical: 5,
    alignSelf: 'flex-start',
  },
  subtitleTxt: { fontSize: 13, fontWeight: '800', color: '#14532D' },
  actionStrip: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  backChip: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#86EFAC',
    borderRadius: radii.pill,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  backChipTxt: { fontSize: 12, fontWeight: '800', color: '#14532D' },
  progressCounterPill: {
    backgroundColor: '#FEF9C3',
    borderWidth: 1.5,
    borderColor: '#FDE047',
    borderRadius: radii.pill,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  progressCounterTxt: { fontSize: 12, fontWeight: '900', color: '#854D0E' },
  galleryChip: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#F9A8D4',
    borderRadius: radii.pill,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginLeft: 'auto',
  },
  galleryChipTxt: { fontSize: 12, fontWeight: '800', color: '#9D174D' },
  loadingBox: { padding: 36, alignItems: 'center' },
  roundList: { gap: 10 },
  roundCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 2,
    borderColor: '#E2E8F0',
    padding: 10,
    shadowColor: '#0F172A',
    shadowOpacity: 0.05,
    shadowRadius: 6,
  },
  roundCardCompleted: {
    backgroundColor: '#F0FDF4',
    borderColor: '#4ADE80',
  },
  roundCardCurrent: {
    backgroundColor: '#FFF1F2',
    borderColor: '#F472B6',
  },
  roundCardLocked: {
    backgroundColor: '#F8FAFC',
    borderColor: '#CBD5E1',
    opacity: 0.85,
  },
  roundThumbBox: {
    width: 68,
    height: 54,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    padding: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  roundThumbImg: { width: '100%', height: '100%' },
  roundNumTxt: { fontSize: 14, fontWeight: '900', color: '#1E293B' },
  roundTitleTxt: { fontSize: 13, fontWeight: '700', color: '#475569' },
  roundBadgeRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 2 },
  badgeCompleted: {
    backgroundColor: '#22C55E',
    borderRadius: radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  badgeCompletedTxt: { fontSize: 11, fontWeight: '900', color: '#FFFFFF' },
  badgePlayNow: {
    backgroundColor: '#86EFAC',
    borderRadius: radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  badgePlayNowTxt: { fontSize: 11, fontWeight: '900', color: '#14532D' },
  badgeLocked: {
    backgroundColor: '#E2E8F0',
    borderRadius: radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  badgeLockedTxt: { fontSize: 11, fontWeight: '800', color: '#475569' },
  scoreBadge: {
    backgroundColor: '#FEF3C7',
    borderRadius: radii.pill,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: '#FCD34D',
  },
  scoreBadgeTxt: { fontSize: 11, fontWeight: '900', color: '#92400E' },
  lockGlyph: { fontSize: 20, marginRight: 6 },
  playGlyph: { fontSize: 18, marginRight: 6, color: '#16A34A', fontWeight: '900' },

  // Activity view
  activityRoot: { gap: 8, paddingBottom: 14 },
  activityTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#F0FDF4',
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: '#86EFAC',
    padding: 6,
  },
  roundBackBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#1D4ED8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  roundBackTxt: { color: '#FFFFFF', fontWeight: '900', fontSize: 16 },
  roundTitleBanner: {
    flex: 1,
    backgroundColor: '#7C3AED',
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  roundBannerTxt: { color: '#FFFFFF', fontWeight: '900', fontSize: 13 },
  roundCounterChip: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  roundCounterTxt: { fontSize: 12, fontWeight: '900', color: '#1E293B' },
  guideRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  refThumbCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 2,
    borderColor: '#93C5FD',
    padding: 4,
    alignItems: 'center',
    width: 82,
  },
  refThumbImg: { width: 70, height: 48 },
  refCaptionTxt: { fontSize: 10, fontWeight: '800', color: '#1E40AF' },
  guideHintTxt: { fontSize: 12, fontWeight: '800', color: '#14532D' },
  peekDinoImg: { width: 74, height: 64 },

  feedbackBox: {
    borderRadius: 12,
    borderWidth: 1.5,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  feedbackWarn: { backgroundColor: '#FEF3C7', borderColor: '#F59E0B' },
  feedbackOk: { backgroundColor: '#DCFCE7', borderColor: '#22C55E' },
  feedbackTxt: { fontSize: 12, fontWeight: '800', color: '#1E293B' },

  canvasCard: {
    position: 'relative',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 2,
    borderColor: '#BBF7D0',
    padding: 6,
    shadowColor: '#0F172A',
    shadowOpacity: 0.06,
    shadowRadius: 8,
  },
  celebrationOverlay: {
    position: 'absolute',
    inset: 8,
    backgroundColor: 'rgba(240, 253, 244, 0.95)',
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

  dockCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 2,
    borderColor: '#CBD5E1',
    padding: 10,
    gap: 10,
  },
  paletteRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
  },
  swatchBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 2.5,
    borderColor: '#FFFFFF',
    shadowColor: '#0F172A',
    shadowOpacity: 0.16,
    shadowRadius: 3,
  },
  swatchSelected: {
    borderColor: '#0F172A',
    transform: [{ scale: 1.16 }],
  },
  toolsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  toolBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F1F5F9',
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  toolBtnActive: {
    backgroundColor: '#DCFCE7',
    borderColor: '#16A34A',
  },
  toolDisabled: { opacity: 0.4 },
  toolIcon: { fontSize: 16 },
  toolLbl: { fontSize: 12, fontWeight: '800', color: '#334155' },
  toolLblActive: { color: '#14532D' },
  sizeGroup: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  sizeChip: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sizeChipActive: { backgroundColor: '#16A34A', borderColor: '#15803D' },
  doneBtn: {
    backgroundColor: '#16A34A',
    borderRadius: radii.pill,
    paddingHorizontal: 16,
    paddingVertical: 8,
    marginLeft: 4,
  },
  doneBtnTxt: { color: '#FFFFFF', fontWeight: '900', fontSize: 13 },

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

  // Gallery Modal
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'center',
    padding: 16,
  },
  modalSheet: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    borderWidth: 2,
    borderColor: '#86EFAC',
    padding: 16,
    gap: 12,
    maxWidth: 680,
    width: '100%',
    alignSelf: 'center',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalTitle: { fontSize: 17, fontWeight: '900', color: '#14532D' },
  modalCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCloseTxt: { fontSize: 15, fontWeight: '900', color: '#334155' },
  emptyGalleryTxt: { fontSize: 13, fontWeight: '700', color: '#64748B', paddingVertical: 20, textAlign: 'center' },
  galleryGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  galleryCard: {
    width: 150,
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    padding: 8,
    gap: 6,
    alignItems: 'center',
  },
  galleryImg: { width: 130, height: 90, backgroundColor: '#FFFFFF', borderRadius: 10 },
  galleryCardTitle: { fontSize: 12, fontWeight: '800', color: '#1E293B' },
  deleteArtBtn: {
    backgroundColor: '#FEE2E2',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  deleteArtTxt: { fontSize: 11, fontWeight: '800', color: '#B91C1C' },
});
