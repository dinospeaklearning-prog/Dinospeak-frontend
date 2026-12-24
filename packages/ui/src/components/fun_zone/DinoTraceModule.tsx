import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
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
import { speakText } from '../../utils/speechSupport';
import { FunZoneMascot, WoodenTitleBoard } from './FunZoneShared';

export interface DinoTraceModuleProps {
  apiUrl: string;
  onCoinsChanged?: () => void;
  onInteractionLockChange?: (locked: boolean) => void;
}

interface StrokeSpec {
  label: string;
  points: [number, number][];
}

interface TracingItem {
  id: number;
  code: string;
  category: string;
  label: string;
  word_hint: string;
  tamil_hint: string;
  illustration_key: string;
  stroke_guides_json: {
    strokes?: StrokeSpec[];
    display_char?: string;
    use_glyph_mask?: boolean;
  };
  completed: boolean;
  best_coverage: number;
  attempts_count: number;
}

const TRACE_CATEGORIES: { key: string; icon: string; en: string; ta: string }[] = [
  { key: 'uppercase', icon: 'A-Z', en: 'Uppercase A–Z', ta: 'ஆங்கிலம் A–Z' },
  { key: 'lowercase', icon: 'a-z', en: 'Lowercase a–z', ta: 'சிறிய எழுத்துகள்' },
  { key: 'numbers', icon: '0-9', en: 'Numbers 0–100', ta: 'எண்கள் 0–100' },
  { key: 'shapes', icon: '🔺', en: 'Shapes', ta: 'வடிவங்கள்' },
  { key: 'tamil', icon: 'அ', en: 'Tamil Letters', ta: 'தமிழ் எழுத்துக்கள்' },
  { key: 'patterns', icon: '〰️', en: 'Patterns', ta: 'வடிவக் கோடுகள்' },
  { key: 'words', icon: '📖', en: 'Simple Words', ta: 'எளிய சொற்கள்' },
];

const TRACE_COLOURS = [
  '#EF4444',
  '#F97316',
  '#FACC15',
  '#16A34A',
  '#3B82F6',
  '#9333EA',
  '#EC4899',
];

const T_W = 540;
const T_H = 380;

function sampleCheckpoints(strokes: StrokeSpec[]): [number, number][] {
  const pts: [number, number][] = [];
  for (const st of strokes) {
    const arr = st.points || [];
    for (let i = 0; i < arr.length - 1; i += 1) {
      const [x1, y1] = arr[i];
      const [x2, y2] = arr[i + 1];
      const steps = 6;
      for (let s = 0; s <= steps; s += 1) {
        const u = s / steps;
        pts.push([x1 + (x2 - x1) * u, y1 + (y2 - y1) * u]);
      }
    }
  }
  return pts;
}

export function DinoTraceModule({
  apiUrl,
  onCoinsChanged,
  onInteractionLockChange,
}: DinoTraceModuleProps) {
  const { width } = useResponsive();
  const { isTamil, t } = useLanguage();
  const { sessionToken, handleUnauthorized, refreshProfile } = useStudentAuth();

  const isCompact = width < 680;

  const [category, setCategory] = useState<string>(isTamil ? 'tamil' : 'uppercase');
  const [viewMode, setViewMode] = useState<'select' | 'trace'>('select');
  const [items, setItems] = useState<TracingItem[]>([]);
  const [activeIdx, setActiveIdx] = useState<number>(0);

  useRegisterBackStep(
    viewMode === 'trace',
    `trace-activity-${category}-${activeIdx}`,
    () => setViewMode('select'),
  );
  const [completedCount, setCompletedCount] = useState(0);
  const [loading, setLoading] = useState(false);

  const [pencilColor, setPencilColor] = useState('#16A34A');
  const [pencilSize, setPencilSize] = useState(11);
  const [tool, setTool] = useState<'pencil' | 'eraser'>('pencil');
  const [celebrateMsg, setCelebrateMsg] = useState<string | null>(null);
  const [warningMsg, setWarningMsg] = useState<string | null>(null);
  const [coveragePct, setCoveragePct] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const guideCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const glyphCheckpointsRef = useRef<[number, number][]>([]);
  const isDrawingRef = useRef(false);
  const drawnPointsRef = useRef<[number, number][]>([]);
  const lastPtRef = useRef<{ x: number; y: number } | null>(null);
  const traceHistoryRef = useRef<{ imageData: ImageData; points: [number, number][] }[]>([]);
  const traceHistoryIdxRef = useRef<number>(-1);
  const autoAdvanceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const completionFiredForItemRef = useRef<string | null>(null);

  useEffect(() => {
    if (isTamil) {
      setCategory((prev) => (prev === 'uppercase' ? 'tamil' : prev));
    } else {
      setCategory((prev) => (prev === 'tamil' ? 'uppercase' : prev));
    }
  }, [isTamil]);

  useEffect(() => {
    return () => {
      if (autoAdvanceTimerRef.current) clearTimeout(autoAdvanceTimerRef.current);
      onInteractionLockChange?.(false);
    };
  }, [onInteractionLockChange]);

  const loadCategory = useCallback(
    async (cat: string) => {
      if (!sessionToken) return;
      setLoading(true);
      try {
        const res = await fetch(`${apiUrl}/student/fun-zone/tracing/catalog?category=${encodeURIComponent(cat)}`, {
          headers: { Authorization: `Bearer ${sessionToken}` },
        });
        if (res.status === 401) {
          handleUnauthorized();
          return;
        }
        if (res.ok) {
          const body = await res.json();
          const list: TracingItem[] = body.items || [];
          setItems(list);
          setCompletedCount(body.completed_count || 0);
          const resumeIdx = body.last_item_code
            ? Math.max(0, list.findIndex((it) => it.code === body.last_item_code))
            : 0;
          setActiveIdx(resumeIdx >= 0 ? resumeIdx : 0);
        }
      } finally {
        setLoading(false);
      }
    },
    [apiUrl, sessionToken, handleUnauthorized]
  );

  useEffect(() => {
    void loadCategory(category);
  }, [category, loadCategory]);

  const activeItem = items[activeIdx] || null;
  const activeStrokes = useMemo(
    () => activeItem?.stroke_guides_json?.strokes || [],
    [activeItem]
  );
  const checkpoints = useMemo(() => sampleCheckpoints(activeStrokes), [activeStrokes]);

  const drawGuideBackground = useCallback(() => {
    const gCvs = guideCanvasRef.current;
    if (!gCvs || !activeItem) return;
    const ctx = gCvs.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    ctx.clearRect(0, 0, T_W, T_H);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, T_W, T_H);

    // Light ruling guidelines (top, midline dashed, baseline)
    ctx.save();
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(24, T_H * 0.14);
    ctx.lineTo(T_W - 24, T_H * 0.14);
    ctx.moveTo(24, T_H * 0.86);
    ctx.lineTo(T_W - 24, T_H * 0.86);
    ctx.stroke();
    ctx.setLineDash([7, 7]);
    ctx.beginPath();
    ctx.moveTo(24, T_H * 0.5);
    ctx.lineTo(T_W - 24, T_H * 0.5);
    ctx.stroke();
    ctx.restore();

    const displayChar = activeItem.stroke_guides_json?.display_char ?? activeItem.label;
    glyphCheckpointsRef.current = [];

    // Render EITHER single dotted glyph mask (when vector strokes unavailable, e.g. Tamil)
    // OR clean vector stroke polylines (never overlapping mismatched outlines!)
    if (activeStrokes.length === 0 && displayChar) {
      ctx.save();
      ctx.font = `900 ${displayChar.length > 2 ? 128 : 220}px system-ui, "Noto Sans Tamil", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.strokeStyle = '#1E293B';
      ctx.fillStyle = '#F8FAFC';
      ctx.lineWidth = 3.5;
      ctx.setLineDash([8, 7]);
      ctx.fillText(displayChar, T_W / 2, T_H / 2 + 6);
      ctx.strokeText(displayChar, T_W / 2, T_H / 2 + 6);
      ctx.restore();

      // Sample glyph outline pixels into normalized 0..100 validation checkpoints
      const img = ctx.getImageData(0, 0, T_W, T_H).data;
      const sampled: [number, number][] = [];
      for (let py = 36; py < T_H - 36; py += 12) {
        for (let px = 36; px < T_W - 36; px += 12) {
          const i = (py * T_W + px) * 4;
          if (img[i] < 120 && img[i + 1] < 120 && img[i + 2] < 120) {
            sampled.push([(px / T_W) * 100, (py / T_H) * 100]);
          }
        }
      }
      glyphCheckpointsRef.current = sampled;
      if (sampled.length > 0) {
        const [sxPct, syPct] = sampled[0];
        const sx = (sxPct / 100) * T_W;
        const sy = (syPct / 100) * T_H;
        ctx.save();
        ctx.fillStyle = '#16A34A';
        ctx.beginPath();
        ctx.arc(sx, sy, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 12px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('1', sx, sy + 0.5);
        ctx.restore();
      }
      return;
    }

    // Single accurate dotted stroke guide + aligned numbered green start dots + direction arrows
    for (const st of activeStrokes) {
      const pts = st.points || [];
      if (pts.length < 2) continue;

      ctx.save();
      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.setLineDash([12, 10]);
      ctx.beginPath();
      ctx.moveTo((pts[0][0] / 100) * T_W, (pts[0][1] / 100) * T_H);
      for (let i = 1; i < pts.length; i += 1) {
        ctx.lineTo((pts[i][0] / 100) * T_W, (pts[i][1] / 100) * T_H);
      }
      ctx.stroke();
      ctx.restore();

      const sx = (pts[0][0] / 100) * T_W;
      const sy = (pts[0][1] / 100) * T_H;
      const nx = (pts[1][0] / 100) * T_W;
      const ny = (pts[1][1] / 100) * T_H;
      const ang = Math.atan2(ny - sy, nx - sx);
      const midX = sx + (nx - sx) * 0.42;
      const midY = sy + (ny - sy) * 0.42;

      ctx.save();
      ctx.translate(midX + Math.cos(ang + Math.PI / 2) * 18, midY + Math.sin(ang + Math.PI / 2) * 18);
      ctx.rotate(ang);
      ctx.strokeStyle = '#16A34A';
      ctx.fillStyle = '#16A34A';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-14, 0);
      ctx.lineTo(14, 0);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(16, 0);
      ctx.lineTo(7, -5);
      ctx.lineTo(7, 5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.fillStyle = '#16A34A';
      ctx.beginPath();
      ctx.arc(sx, sy, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(st.label || '1'), sx, sy + 0.5);
      ctx.restore();
    }
  }, [activeItem, activeStrokes]);

  const syncTraceHistoryFlags = useCallback(() => {
    setCanUndo(traceHistoryIdxRef.current > 0);
    setCanRedo(
      traceHistoryIdxRef.current >= 0 && traceHistoryIdxRef.current < traceHistoryRef.current.length - 1
    );
  }, []);

  const pushTraceSnapshot = useCallback(() => {
    const cvs = canvasRef.current;
    const ctx = cvs?.getContext('2d', { willReadFrequently: true });
    if (!cvs || !ctx) return;
    const snap = ctx.getImageData(0, 0, T_W, T_H);
    const trimmed = traceHistoryRef.current.slice(0, traceHistoryIdxRef.current + 1);
    trimmed.push({ imageData: snap, points: [...drawnPointsRef.current] });
    if (trimmed.length > 25) trimmed.shift();
    traceHistoryRef.current = trimmed;
    traceHistoryIdxRef.current = trimmed.length - 1;
    syncTraceHistoryFlags();
  }, [syncTraceHistoryFlags]);

  const handleTraceUndo = () => {
    if (traceHistoryIdxRef.current <= 0) return;
    const cvs = canvasRef.current;
    const ctx = cvs?.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    traceHistoryIdxRef.current -= 1;
    const snap = traceHistoryRef.current[traceHistoryIdxRef.current];
    ctx.putImageData(snap.imageData, 0, 0);
    drawnPointsRef.current = [...snap.points];
    syncTraceHistoryFlags();
  };

  const handleTraceRedo = () => {
    if (traceHistoryIdxRef.current >= traceHistoryRef.current.length - 1) return;
    const cvs = canvasRef.current;
    const ctx = cvs?.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    traceHistoryIdxRef.current += 1;
    const snap = traceHistoryRef.current[traceHistoryIdxRef.current];
    ctx.putImageData(snap.imageData, 0, 0);
    drawnPointsRef.current = [...snap.points];
    syncTraceHistoryFlags();
  };

  const resetTraceCanvas = useCallback(() => {
    if (autoAdvanceTimerRef.current) {
      clearTimeout(autoAdvanceTimerRef.current);
      autoAdvanceTimerRef.current = null;
    }
    completionFiredForItemRef.current = null;
    drawnPointsRef.current = [];
    setCoveragePct(0);
    setCelebrateMsg(null);
    setWarningMsg(null);
    if (Platform.OS === 'web') {
      const cvs = canvasRef.current;
      const sctx = cvs?.getContext('2d', { willReadFrequently: true });
      sctx?.clearRect(0, 0, T_W, T_H);
      drawGuideBackground();
      traceHistoryRef.current = [];
      traceHistoryIdxRef.current = -1;
      pushTraceSnapshot();
    }
  }, [drawGuideBackground, pushTraceSnapshot]);

  const activeItemCode = activeItem?.code ?? null;
  const lastLoadedCodeRef = useRef<string | null>(null);
  useEffect(() => {
    if (viewMode !== 'trace') {
      lastLoadedCodeRef.current = null;
      return;
    }
    if (!activeItemCode || lastLoadedCodeRef.current === activeItemCode) return;
    lastLoadedCodeRef.current = activeItemCode;
    resetTraceCanvas();
  }, [viewMode, activeItemCode, resetTraceCanvas]);

  const evaluateTraceMetrics = useCallback(() => {
    const drawn = drawnPointsRef.current;
    if (drawn.length < 4) return { coveragePct: 0, accuracyPct: 0, offPathRatio: 1 };
    const targets = checkpoints.length > 0 ? checkpoints : glyphCheckpointsRef.current;
    if (targets.length === 0) return { coveragePct: 0, accuracyPct: 0, offPathRatio: 1 };

    let hit = 0;
    const hitTolSq = 12.0 * 12.0;
    for (const [tx, ty] of targets) {
      let matched = false;
      for (let i = 0; i < drawn.length; i += 1) {
        const dx = drawn[i][0] - tx;
        const dy = drawn[i][1] - ty;
        if (dx * dx + dy * dy <= hitTolSq) {
          matched = true;
          break;
        }
      }
      if (matched) hit += 1;
    }

    let onPath = 0;
    const offTolSq = 13.0 * 13.0;
    for (let i = 0; i < drawn.length; i += 1) {
      const [dx0, dy0] = drawn[i];
      let close = false;
      for (let j = 0; j < targets.length; j += 1) {
        const ddx = dx0 - targets[j][0];
        const ddy = dy0 - targets[j][1];
        if (ddx * ddx + ddy * ddy <= offTolSq) {
          close = true;
          break;
        }
      }
      if (close) onPath += 1;
    }

    const cov = Math.round((hit / targets.length) * 100);
    const acc = Math.round((onPath / drawn.length) * 100);
    const offRatio = Number((1 - onPath / drawn.length).toFixed(3));
    return { coveragePct: cov, accuracyPct: acc, offPathRatio: offRatio };
  }, [checkpoints]);

  const computeCoverage = useCallback(() => evaluateTraceMetrics().coveragePct, [evaluateTraceMetrics]);

  const pointerToNorm = (ev: any): { cx: number; cy: number; nx: number; ny: number } => {
    const cvs = canvasRef.current;
    if (!cvs) return { cx: 0, cy: 0, nx: 0, ny: 0 };
    const rect = cvs.getBoundingClientRect();
    const cx = ((ev.clientX - rect.left) / Math.max(1, rect.width)) * T_W;
    const cy = ((ev.clientY - rect.top) / Math.max(1, rect.height)) * T_H;
    return { cx, cy, nx: (cx / T_W) * 100, ny: (cy / T_H) * 100 };
  };

  const handleDown = (ev: any) => {
    ev.preventDefault?.();
    ev.stopPropagation?.();
    onInteractionLockChange?.(true);
    const cvs = canvasRef.current;
    if (!cvs) return;
    cvs.setPointerCapture?.(ev.pointerId);
    const { cx, cy, nx, ny } = pointerToNorm(ev);
    isDrawingRef.current = true;
    lastPtRef.current = { x: cx, y: cy };
    if (tool === 'pencil') drawnPointsRef.current.push([nx, ny]);
    setWarningMsg(null);
  };

  const handleMove = (ev: any) => {
    if (!isDrawingRef.current) return;
    ev.preventDefault?.();
    const cvs = canvasRef.current;
    const prev = lastPtRef.current;
    if (!cvs || !prev) return;
    const ctx = cvs.getContext('2d');
    if (!ctx) return;

    const { cx, cy, nx, ny } = pointerToNorm(ev);
    ctx.save();
    ctx.globalCompositeOperation = tool === 'eraser' ? 'destination-out' : 'source-over';
    ctx.beginPath();
    ctx.moveTo(prev.x, prev.y);
    ctx.lineTo(cx, cy);
    ctx.strokeStyle = tool === 'eraser' ? 'rgba(0,0,0,1)' : pencilColor;
    ctx.lineWidth = tool === 'eraser' ? pencilSize * 2.2 : pencilSize;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.restore();

    if (tool === 'pencil') {
      drawnPointsRef.current.push([nx, ny]);
    } else {
      // Remove erased stroke samples within normalized eraser radius
      const radSq = 6.5 * 6.5;
      drawnPointsRef.current = drawnPointsRef.current.filter(
        ([px, py]) => (px - nx) * (px - nx) + (py - ny) * (py - ny) > radSq
      );
    }
    lastPtRef.current = { x: cx, y: cy };
  };

  const handleUp = (ev: any) => {
    onInteractionLockChange?.(false);
    if (!isDrawingRef.current) return;
    ev.preventDefault?.();
    isDrawingRef.current = false;
    lastPtRef.current = null;
    pushTraceSnapshot();
    const m = evaluateTraceMetrics();
    setCoveragePct(m.coveragePct);
    if (m.coveragePct >= 58 && drawnPointsRef.current.length >= 12) {
      if (m.offPathRatio > 0.45 || m.accuracyPct < 55) {
        setWarningMsg(
          t(
            'Stay closely on the dotted guide lines! Random scribbling does not count.',
            'புள்ளி வழிகாட்டியின் மேல் மட்டும் கவனமாக எழுதுங்கள்!'
          )
        );
      } else if (completionFiredForItemRef.current !== activeItem?.code) {
        void submitTraceCompletion(m.coveragePct, drawnPointsRef.current.length, m.accuracyPct, m.offPathRatio, true);
      }
    }
  };

  const submitTraceCompletion = async (
    cov: number,
    ptsCount: number,
    accPct: number,
    offRatio: number,
    advanceAfter: boolean
  ) => {
    if (!sessionToken || !activeItem || submitting) return;
    completionFiredForItemRef.current = activeItem.code;
    setSubmitting(true);
    setWarningMsg(null);
    try {
      const res = await fetch(`${apiUrl}/student/fun-zone/tracing/complete`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${sessionToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          item_code: activeItem.code,
          coverage_percent: cov,
          points_drawn: ptsCount,
          accuracy_percent: accPct,
          off_path_ratio: offRatio,
        }),
      });
      if (res.ok) {
        const body = await res.json();
        if (body.accepted) {
          setCelebrateMsg(
            t('Great! You Traced it!', 'அருமை! நன்றாக எழுதினீர்கள்!') +
              (body.reward?.xp_earned ? ` (+${body.reward.xp_earned} XP, +${body.reward.coins_earned} Coins)` : '')
          );
          setItems((prev) =>
            prev.map((it, idx) =>
              idx === activeIdx
                ? { ...it, completed: true, best_coverage: Math.max(it.best_coverage, cov) }
                : it
            )
          );
          if (!activeItem.completed) setCompletedCount((c) => c + 1);
          await refreshProfile(apiUrl);
          onCoinsChanged?.();
          if (advanceAfter && activeIdx < items.length - 1) {
            if (autoAdvanceTimerRef.current) clearTimeout(autoAdvanceTimerRef.current);
            autoAdvanceTimerRef.current = setTimeout(() => {
              setCelebrateMsg(null);
              setActiveIdx((i) => Math.min(items.length - 1, i + 1));
            }, 1500);
          }
        } else {
          completionFiredForItemRef.current = null;
          setWarningMsg(
            body.reward?.message ||
              t(
                'Follow the dotted guide lines carefully before completing!',
                'புள்ளி வழிகாட்டுதலின் மேல் சரியாக எழுதி முடித்துப் பாருங்கள்!'
              )
          );
        }
      } else {
        completionFiredForItemRef.current = null;
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleSpeakItem = () => {
    if (!activeItem) return;
    const hint = isTamil && activeItem.tamil_hint ? activeItem.tamil_hint : activeItem.word_hint;
    speakText(hint ? `${activeItem.label}. ${hint}` : activeItem.label, {
      lang: category === 'tamil' || isTamil ? 'ta' : 'en',
      rate: 0.85,
    });
  };

  return (
    <View style={styles.root}>
      {/* COMPACT HEADER WITH MASCOT + WOODEN/PILL TITLE + STARS COUNTER MATCHING REF 1 */}
      <View style={styles.topHeaderRow}>
        <FunZoneMascot activity="tracing" size={isCompact ? 48 : 64} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <WoodenTitleBoard title={`✏️ ${t('Trace with Dino', 'டைனோவுடன் எழுது')}`} compact />
        </View>
        <View style={styles.starPill}>
          <Text style={styles.starPillTxt}>
            ⭐ {completedCount}/{items.length}
          </Text>
        </View>
      </View>

      {/* CATEGORY TABS BAR (Uppercase A-Z, Lowercase a-z, Numbers 0-100, Shapes, Tamil, etc.) */}
      <View style={styles.topCatWrap}>
        {TRACE_CATEGORIES.filter((c) => (isTamil ? true : c.key !== 'tamil')).map((cat) => {
          const active = category === cat.key;
          return (
            <Pressable
              key={cat.key}
              accessibilityRole="button"
              onPress={() => {
                setCategory(cat.key);
                setViewMode('select');
              }}
              style={[styles.topCatPill, active && styles.topCatPillActive]}
            >
              <Text style={[styles.topCatTxt, active && styles.topCatTxtActive]}>
                {cat.key === 'shapes' ? '🔺 ' : cat.key === 'tamil' ? 'அ ' : ''}
                {t(cat.en, cat.ta)}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* ROUND / LETTER SELECTION GRID */}
      {viewMode === 'select' ? (
        <View style={styles.boardCard}>
          <View style={styles.selectHeadRow}>
            <Text style={styles.selectTitleTxt}>
              ✨ {t('Choose a Tracing Card', 'எழுத ஒரு அட்டையைத் தேர்ந்தெடுக்கவும்')}
            </Text>
            {activeItem ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => setViewMode('trace')}
                style={styles.resumeTraceBtn}
              >
                <Text style={styles.resumeTraceTxt}>
                  ▶ {t('Continue', 'தொடரவும்')} ({activeItem.label})
                </Text>
              </Pressable>
            ) : null}
          </View>
          {loading ? (
            <ActivityIndicator size="large" color="#16A34A" />
          ) : (
            <View style={styles.traceCardsGrid}>
              {items.map((it, idx) => {
                const isNext = !it.completed && idx === items.findIndex((x) => !x.completed);
                return (
                  <Pressable
                    key={it.code}
                    accessibilityRole="button"
                    onPress={() => {
                      setActiveIdx(idx);
                      setViewMode('trace');
                    }}
                    style={[
                      styles.tracePickCard,
                      it.completed && styles.tracePickCardDone,
                      isNext && styles.tracePickCardNext,
                    ]}
                  >
                    <Text style={styles.tracePickChar} numberOfLines={1}>
                      {it.label}
                    </Text>
                    <Text style={styles.tracePickMeta}>
                      {it.completed
                        ? `✓ ${Math.round(it.best_coverage)}%`
                        : isNext
                        ? t('Next', 'அடுத்து')
                        : `#${idx + 1}`}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          )}
        </View>
      ) : (
      /* CENTRAL TRACING WORKSPACE CARD */
      <View style={styles.boardCard}>
        {loading ? <ActivityIndicator size="large" color="#16A34A" /> : null}
        {activeItem ? (
          <>
            {/* WORD HINT + REFERENCE BADGE + BACK TO CARDS */}
            <View style={styles.canvasCaptionBar}>
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  if (autoAdvanceTimerRef.current) clearTimeout(autoAdvanceTimerRef.current);
                  setViewMode('select');
                }}
                style={styles.backToGridBtn}
              >
                <Text style={styles.backToGridTxt}>← {t('Cards', 'அட்டைகள்')}</Text>
              </Pressable>
              <View style={styles.refMiniBox}>
                <Text style={styles.refMiniChar}>{activeItem.label}</Text>
              </View>
              <Text style={[styles.wordHintTxt, { flex: 1 }]} numberOfLines={1}>
                {activeItem.completed ? '✅ ' : ''}
                {t(activeItem.word_hint, activeItem.tamil_hint || activeItem.word_hint)}
              </Text>
              <View style={styles.sizeBar}>
                {[6, 11, 18].map((sz, i) => (
                  <Pressable
                    key={sz}
                    accessibilityRole="button"
                    onPress={() => setPencilSize(sz)}
                    style={[styles.sizeChip, pencilSize === sz && styles.sizeChipActive]}
                  >
                    <Text style={styles.sizeChipTxt}>{i === 0 ? 'S' : i === 1 ? 'M' : 'L'}</Text>
                  </Pressable>
                ))}
              </View>
            </View>

            {/* LARGE WHITE TRACING CANVAS WITH FLOATING SPEAKER BUTTON */}
            <View style={styles.traceCanvasOuter}>
              {celebrateMsg ? (
                <View style={styles.celebrateStarBadge}>
                  <Text style={styles.celebrateStarTxt}>⭐ {celebrateMsg}</Text>
                </View>
              ) : null}

              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('Hear letter sound', 'ஒலியைக் கேள்')}
                onPress={handleSpeakItem}
                style={styles.speakerFloatBtn}
              >
                <Text style={styles.speakerFloatTxt}>🔊</Text>
              </Pressable>

              {Platform.OS === 'web' ? (
                <View style={{ position: 'relative', width: '100%', backgroundColor: '#FFFFFF', borderRadius: 14, overflow: 'hidden', overscrollBehavior: 'none', touchAction: 'none' } as any}>
                  <canvas
                    ref={guideCanvasRef}
                    width={T_W}
                    height={T_H}
                    aria-label={`Immutable dotted tracing guide for ${activeItem.label}`}
                    style={{
                      position: 'absolute',
                      inset: 0,
                      width: '100%',
                      height: '100%',
                      pointerEvents: 'none',
                      zIndex: 1,
                    }}
                  />
                  <canvas
                    ref={canvasRef}
                    width={T_W}
                    height={T_H}
                    aria-label={`Trace canvas for ${activeItem.label}`}
                    onPointerDown={handleDown}
                    onPointerMove={handleMove}
                    onPointerUp={handleUp}
                    onPointerCancel={handleUp}
                    onPointerLeave={handleUp}
                    style={{
                      position: 'relative',
                      zIndex: 2,
                      width: '100%',
                      height: 'auto',
                      aspectRatio: '540 / 380',
                      borderRadius: 14,
                      touchAction: 'none',
                      cursor: tool === 'eraser' ? 'cell' : 'crosshair',
                      display: 'block',
                      backgroundColor: 'transparent',
                    }}
                  />
                </View>
              ) : null}

              {warningMsg ? <Text style={styles.warnHintTxt}>⚠️ {warningMsg}</Text> : null}
            </View>

            {/* 5 TOOL BUTTONS ROW: Pencil | Eraser | Clear | Undo | Redo (MATCHING REF 1) */}
            <View style={styles.toolsRowFive}>
              <Pressable
                accessibilityRole="button"
                onPress={() => setTool('pencil')}
                style={[styles.toolCardBtn, tool === 'pencil' && styles.toolCardBtnActive]}
              >
                <Text style={styles.toolCardIcon}>✏️</Text>
                <Text style={[styles.toolCardTxt, tool === 'pencil' && styles.toolCardTxtActive]}>
                  {t('Pencil', 'பென்சில்')}
                </Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                onPress={() => setTool('eraser')}
                style={[styles.toolCardBtn, tool === 'eraser' && styles.toolCardBtnActive]}
              >
                <Text style={styles.toolCardIcon}>🧼</Text>
                <Text style={[styles.toolCardTxt, tool === 'eraser' && styles.toolCardTxtActive]}>
                  {t('Eraser', 'அழி')}
                </Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                onPress={resetTraceCanvas}
                style={styles.toolCardBtn}
              >
                <Text style={styles.toolCardIcon}>🗑️</Text>
                <Text style={[styles.toolCardTxt, { color: '#DC2626' }]}>{t('Clear', 'துடை')}</Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                disabled={!canUndo}
                onPress={handleTraceUndo}
                style={[styles.toolCardBtn, !canUndo && { opacity: 0.45 }]}
              >
                <Text style={styles.toolCardIcon}>↩️</Text>
                <Text style={[styles.toolCardTxt, { color: '#2563EB' }]}>{t('Undo', 'பின்')}</Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                disabled={!canRedo}
                onPress={handleTraceRedo}
                style={[styles.toolCardBtn, !canRedo && { opacity: 0.45 }]}
              >
                <Text style={styles.toolCardIcon}>↪️</Text>
                <Text style={[styles.toolCardTxt, { color: '#0EA5E9' }]}>{t('Redo', 'முன்')}</Text>
              </Pressable>
            </View>

            {/* COLOUR DOTS + CHECK TRACE */}
            <View style={styles.coloursAndCheckRow}>
              <View style={styles.coloursStrip}>
                {TRACE_COLOURS.map((hex) => {
                  const selected = pencilColor === hex && tool === 'pencil';
                  return (
                    <Pressable
                      key={hex}
                      accessibilityRole="button"
                      onPress={() => {
                        setPencilColor(hex);
                        setTool('pencil');
                      }}
                      style={[
                        styles.colourDot,
                        { backgroundColor: hex },
                        selected && styles.colourDotSelected,
                      ]}
                    >
                      {selected ? (
                        <Text style={[styles.dotCheckTxt, { color: hex === '#FACC15' ? '#0F172A' : '#FFFFFF' }]}>
                          ✓
                        </Text>
                      ) : null}
                    </Pressable>
                  );
                })}
              </View>

              <Pressable
                accessibilityRole="button"
                disabled={submitting}
                onPress={() => {
                  const m = evaluateTraceMetrics();
                  void submitTraceCompletion(
                    Math.max(coveragePct, m.coveragePct),
                    drawnPointsRef.current.length,
                    m.accuracyPct,
                    m.offPathRatio,
                    true
                  );
                }}
                style={styles.checkTraceBtn}
              >
                <Text style={styles.checkTraceTxt}>
                  ✓ {submitting ? t('Checking...', 'சரிபார்க்கிறது...') : t('Check Trace', 'சரிபார்')}
                </Text>
              </Pressable>
            </View>

            {/* BOTTOM NAVIGATION STRIP: < Prev | A / 26 | Next > (MATCHING REF 1) */}
            <View style={styles.bottomBar}>
              <Pressable
                accessibilityRole="button"
                disabled={activeIdx <= 0}
                onPress={() => setActiveIdx((i) => Math.max(0, i - 1))}
                style={[styles.navPrevBtn, activeIdx <= 0 && { opacity: 0.45 }]}
              >
                <Text style={styles.navPrevTxt}>‹ {t('Prev', 'முந்தைய')}</Text>
              </Pressable>

              <View style={styles.centerFractionPill}>
                <Text style={styles.itemFractionTxt}>
                  {activeItem.label} / {items.length}
                </Text>
              </View>

              <Pressable
                accessibilityRole="button"
                disabled={activeIdx >= items.length - 1}
                onPress={() => setActiveIdx((i) => Math.min(items.length - 1, i + 1))}
                style={[styles.navNextBtn, activeIdx >= items.length - 1 && { opacity: 0.45 }]}
              >
                <Text style={styles.navNextTxt}>{t('Next', 'அடுத்து')} ›</Text>
              </Pressable>
            </View>
          </>
        ) : null}
      </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 8, width: '100%', maxWidth: 820, alignSelf: 'center' },
  topHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  starPill: {
    backgroundColor: '#14532D',
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: '#4ADE80',
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  starPillTxt: { color: '#FDE047', fontWeight: '900', fontSize: 13 },
  topCatBar: { gap: 6, paddingVertical: 2 },
  topCatWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingVertical: 2 },
  selectHeadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  selectTitleTxt: { fontSize: 15, fontWeight: '900', color: '#14532D' },
  resumeTraceBtn: {
    backgroundColor: '#16A34A',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  resumeTraceTxt: { fontSize: 12.5, fontWeight: '900', color: '#FFFFFF' },
  traceCardsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingTop: 4,
  },
  tracePickCard: {
    minWidth: 66,
    flexGrow: 1,
    maxWidth: 108,
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    paddingVertical: 8,
    paddingHorizontal: 6,
    alignItems: 'center',
    gap: 2,
  },
  tracePickCardDone: { backgroundColor: '#DCFCE7', borderColor: '#22C55E' },
  tracePickCardNext: { backgroundColor: '#EFF6FF', borderColor: '#3B82F6', borderWidth: 2 },
  tracePickChar: { fontSize: 20, fontWeight: '900', color: '#0F172A' },
  tracePickMeta: { fontSize: 10.5, fontWeight: '800', color: '#475569' },
  backToGridBtn: {
    backgroundColor: '#F1F5F9',
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  backToGridTxt: { fontSize: 11.5, fontWeight: '900', color: '#1E293B' },
  refMiniBox: {
    minWidth: 34,
    height: 30,
    borderRadius: 8,
    backgroundColor: '#FEF9C3',
    borderWidth: 1.5,
    borderColor: '#FACC15',
    paddingHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  refMiniChar: { fontSize: 15, fontWeight: '900', color: '#854D0E' },
  topCatPill: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#DCFCE7',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  topCatPillActive: { backgroundColor: '#16A34A', borderColor: '#15803D' },
  topCatTxt: { fontSize: 12.5, fontWeight: '800', color: '#1E293B' },
  topCatTxtActive: { color: '#FFFFFF' },
  boardCard: {
    width: '100%',
    backgroundColor: 'rgba(255,255,255,0.96)',
    borderRadius: radii.xl,
    borderWidth: 2.5,
    borderColor: '#4ADE80',
    padding: 10,
    gap: 8,
  },
  canvasCaptionBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  wordHintTxt: { fontSize: 13.5, fontWeight: '900', color: '#0F172A', flex: 1 },
  traceCanvasOuter: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: radii.lg,
    borderWidth: 2,
    borderColor: '#86EFAC',
    padding: 4,
    position: 'relative',
  },
  speakerFloatBtn: {
    position: 'absolute',
    top: 10,
    right: 10,
    zIndex: 8,
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#16A34A',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  speakerFloatTxt: { fontSize: 17 },
  celebrateStarBadge: {
    backgroundColor: '#FEF08A',
    borderColor: '#F59E0B',
    borderWidth: 2,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 4,
    alignSelf: 'center',
    marginBottom: 4,
  },
  celebrateStarTxt: { fontSize: 13, fontWeight: '900', color: '#92400E' },
  warnHintTxt: { fontSize: 12, fontWeight: '800', color: '#B45309', textAlign: 'center', marginTop: 4 },
  sizeBar: { flexDirection: 'row', gap: 4 },
  sizeChip: {
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    paddingHorizontal: 8,
    paddingVertical: 3,
    alignItems: 'center',
  },
  sizeChipActive: { backgroundColor: '#DCFCE7', borderColor: '#16A34A' },
  sizeChipTxt: { fontSize: 11, fontWeight: '900', color: '#0F172A' },
  toolsRowFive: {
    flexDirection: 'row',
    gap: 6,
    width: '100%',
  },
  toolCardBtn: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    paddingVertical: 7,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  toolCardBtnActive: {
    backgroundColor: '#DCFCE7',
    borderColor: '#16A34A',
    borderWidth: 2,
  },
  toolCardIcon: { fontSize: 16 },
  toolCardTxt: { fontSize: 11, fontWeight: '800', color: '#0F172A' },
  toolCardTxtActive: { color: '#14532D', fontWeight: '900' },
  coloursAndCheckRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    backgroundColor: '#F8FAFC',
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: '#DCFCE7',
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  coloursStrip: { flexDirection: 'row', alignItems: 'center', gap: 7, flexWrap: 'wrap' },
  colourDot: {
    width: 28,
    height: 28,
    borderRadius: 999,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  colourDotSelected: { borderColor: '#0F172A', borderWidth: 3 },
  dotCheckTxt: { fontSize: 13, fontWeight: '900' },
  checkTraceBtn: {
    backgroundColor: '#16A34A',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
    alignItems: 'center',
  },
  checkTraceTxt: { fontSize: 12.5, fontWeight: '900', color: '#FFFFFF' },
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingTop: 2,
  },
  navPrevBtn: {
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    borderWidth: 2,
    borderColor: '#16A34A',
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  navPrevTxt: { fontSize: 13.5, fontWeight: '900', color: '#15803D' },
  centerFractionPill: {
    backgroundColor: '#DCFCE7',
    borderRadius: 999,
    paddingHorizontal: 18,
    paddingVertical: 7,
    alignItems: 'center',
  },
  itemFractionTxt: { fontSize: 13.5, fontWeight: '900', color: '#14532D' },
  navNextBtn: {
    backgroundColor: '#16A34A',
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  navNextTxt: { fontSize: 13.5, fontWeight: '900', color: '#FFFFFF' },
});
