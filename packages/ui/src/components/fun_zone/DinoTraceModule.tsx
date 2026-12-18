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
import { useStudentAuth } from '../../theme/StudentAuthContext';
import { radii } from '../../theme/tokens';
import { getTraceExampleUri } from './FunZoneArtAssets';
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
  { key: 'uppercase', icon: '🔠', en: 'English A–Z', ta: 'ஆங்கிலம் A–Z' },
  { key: 'lowercase', icon: '🔡', en: 'Letters a–z', ta: 'சிறிய எழுத்துகள் a–z' },
  { key: 'tamil', icon: 'அ', en: 'Tamil Letters', ta: 'தமிழ் எழுத்துக்கள்' },
  { key: 'numbers', icon: '123', en: 'Numbers 0–100', ta: 'எண்கள் 0–100' },
  { key: 'shapes', icon: '🔺', en: 'Shapes', ta: 'வடிவங்கள்' },
  { key: 'patterns', icon: '〰️', en: 'Patterns', ta: 'வடிவக் கோடுகள்' },
  { key: 'words', icon: '📖', en: 'Simple Words', ta: 'எளிய சொற்கள்' },
];

const TRACE_COLOURS = [
  '#EF4444',
  '#F97316',
  '#FACC15',
  '#22C55E',
  '#3B82F6',
  '#9333EA',
  '#EC4899',
  '#78350F',
  '#0F172A',
  '#06B6D4',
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
  const { t } = useLanguage();
  const { sessionToken, handleUnauthorized, refreshProfile } = useStudentAuth();

  const isDesktop = width >= 980;
  const isCompact = width < 680;

  const [category, setCategory] = useState<string>('uppercase');
  const [items, setItems] = useState<TracingItem[]>([]);
  const [activeIdx, setActiveIdx] = useState<number>(0);
  const [completedCount, setCompletedCount] = useState(0);
  const [loading, setLoading] = useState(false);

  const [pencilColor, setPencilColor] = useState('#EF4444');
  const [pencilSize, setPencilSize] = useState(11);
  const [tool, setTool] = useState<'pencil' | 'eraser'>('pencil');
  const [celebrateMsg, setCelebrateMsg] = useState<string | null>(null);
  const [warningMsg, setWarningMsg] = useState<string | null>(null);
  const [coveragePct, setCoveragePct] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const guideCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const glyphCheckpointsRef = useRef<[number, number][]>([]);
  const isDrawingRef = useRef(false);
  const drawnPointsRef = useRef<[number, number][]>([]);
  const lastPtRef = useRef<{ x: number; y: number } | null>(null);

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

  const resetTraceCanvas = useCallback(() => {
    drawnPointsRef.current = [];
    setCoveragePct(0);
    setCelebrateMsg(null);
    setWarningMsg(null);
    if (Platform.OS === 'web') {
      const cvs = canvasRef.current;
      const sctx = cvs?.getContext('2d');
      sctx?.clearRect(0, 0, T_W, T_H);
      drawGuideBackground();
    }
  }, [drawGuideBackground]);

  const activeItemCode = activeItem?.code ?? null;
  const lastLoadedCodeRef = useRef<string | null>(null);
  useEffect(() => {
    if (!activeItemCode || lastLoadedCodeRef.current === activeItemCode) return;
    lastLoadedCodeRef.current = activeItemCode;
    resetTraceCanvas();
  }, [activeItemCode, resetTraceCanvas]);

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
      } else {
        void submitTraceCompletion(m.coveragePct, drawnPointsRef.current.length, m.accuracyPct, m.offPathRatio, false);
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
            setActiveIdx((i) => i + 1);
          }
        } else {
          setWarningMsg(
            body.reward?.message ||
              t(
                'Follow the dotted guide lines carefully before completing!',
                'புள்ளி வழிகாட்டுதலின் மேல் சரியாக எழுதி முடித்துப் பாருங்கள்!'
              )
          );
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.root}>
      {/* HEADER WOODEN BOARD */}
      <WoodenTitleBoard title={t('Trace with Dino', 'டைனோவுடன் எழுது')} compact={isCompact} />

      {/* TOP CATEGORY PILLS BAR */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.topCatBar}>
        {TRACE_CATEGORIES.map((cat) => {
          const active = category === cat.key;
          return (
            <Pressable
              key={cat.key}
              accessibilityRole="button"
              onPress={() => setCategory(cat.key)}
              style={[styles.topCatPill, active && styles.topCatPillActive]}
            >
              <Text style={styles.topCatIcon}>{cat.icon}</Text>
              <Text style={[styles.topCatTxt, active && styles.topCatTxtActive]}>
                {t(cat.en, cat.ta)}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {/* MAIN WORKSPACE MATCHING REFERENCE 2 */}
      <View style={[styles.mainRow, !isDesktop && styles.mainCol]}>
        {/* LEFT CATEGORY RAIL ON DESKTOP */}
        {isDesktop ? (
          <View style={styles.leftCatCard}>
            {TRACE_CATEGORIES.map((cat) => {
              const active = category === cat.key;
              return (
                <Pressable
                  key={cat.key}
                  accessibilityRole="button"
                  onPress={() => setCategory(cat.key)}
                  style={[styles.leftCatBtn, active && styles.leftCatBtnActive]}
                >
                  <Text style={styles.leftCatIcon}>{cat.icon}</Text>
                  <Text numberOfLines={1} style={[styles.leftCatTxt, active && styles.leftCatTxtActive]}>
                    {t(cat.en, cat.ta)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ) : null}

        {/* BIG WHITE/GREEN BORDERED TRACING BOARD */}
        <View style={styles.boardCard}>
          {loading ? <ActivityIndicator size="large" color="#16A34A" /> : null}
          {activeItem ? (
            <>
              <View style={[styles.boardSplitRow, !isDesktop && styles.boardSplitCol]}>
                {/* LEFT CHARACTER PREVIEW + EXAMPLE ILLUSTRATION + PENCIL LEO */}
                <View style={[styles.leftShowcaseCol, !isDesktop && styles.fullWidth]}>
                  <Text style={styles.giantLetter}>{activeItem.label}</Text>
                  <Text style={styles.wordHintTxt}>
                    {t(activeItem.word_hint, activeItem.tamil_hint || activeItem.word_hint)}
                  </Text>
                  <View style={styles.exampleAndMascotRow}>
                    <FunZoneMascot activity="tracing" size={96} />
                    <Image
                      source={{ uri: getTraceExampleUri(activeItem.illustration_key) }}
                      style={styles.exampleImg}
                      resizeMode="contain"
                    />
                  </View>
                </View>

                {/* CENTER INTERACTIVE TRACING CANVAS */}
                <View style={styles.traceCanvasOuter}>
                  {celebrateMsg ? (
                    <View style={styles.celebrateStarBadge}>
                      <Text style={styles.celebrateStarTxt}>⭐ {celebrateMsg}</Text>
                    </View>
                  ) : null}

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

                {/* RIGHT CONTROLS: PENCIL SIZE, COLOURS, PENCIL, ERASER, CLEAR, RETRY, CHECK */}
                <View style={[styles.rightCtrlCard, !isDesktop && styles.fullWidth]}>
                  <Text style={styles.ctrlLbl}>✏️ {t('Pencil Size', 'பென்சில் அளவு')}</Text>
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

                  <Text style={styles.ctrlLbl}>🎨 {t('Colours', 'வண்ணங்கள்')}</Text>
                  <View style={styles.coloursGrid}>
                    {TRACE_COLOURS.map((hex) => (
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
                          pencilColor === hex && tool === 'pencil' && styles.colourDotSelected,
                        ]}
                      />
                    ))}
                  </View>

                  <View style={styles.toolBtnsPair}>
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => setTool('pencil')}
                      style={[styles.ctrlToolBtn, tool === 'pencil' && styles.ctrlToolBtnActive]}
                    >
                      <Text style={styles.ctrlToolTxt}>✏️ {t('Pencil', 'பென்சில்')}</Text>
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => setTool('eraser')}
                      style={[styles.ctrlToolBtn, tool === 'eraser' && styles.ctrlToolBtnActive]}
                    >
                      <Text style={styles.ctrlToolTxt}>🧼 {t('Eraser', 'அழி')}</Text>
                    </Pressable>
                  </View>

                  <View style={styles.toolBtnsPair}>
                    <Pressable accessibilityRole="button" onPress={resetTraceCanvas} style={styles.ctrlSubBtn}>
                      <Text style={styles.ctrlSubTxt}>🗑️ {t('Clear', 'துடை')}</Text>
                    </Pressable>
                    <Pressable accessibilityRole="button" onPress={resetTraceCanvas} style={styles.ctrlSubBtn}>
                      <Text style={styles.ctrlSubTxt}>↻ {t('Retry', 'மீண்டும்')}</Text>
                    </Pressable>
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
                        false
                      );
                    }}
                    style={styles.checkTraceBtn}
                  >
                    <Text style={styles.checkTraceTxt}>
                      ✓ {submitting ? t('Checking...', 'சரிபார்க்கிறது...') : t('Check Trace', 'சரிபார்')}
                    </Text>
                  </Pressable>
                </View>
              </View>

              {/* BOTTOM NAVIGATION STRIP + REAL PROGRESS COUNTER */}
              <View style={styles.bottomBar}>
                <Pressable
                  accessibilityRole="button"
                  disabled={activeIdx <= 0}
                  onPress={() => setActiveIdx((i) => Math.max(0, i - 1))}
                  style={[styles.navArrowBtn, activeIdx <= 0 && { opacity: 0.45 }]}
                >
                  <Text style={styles.navArrowTxt}>◀ {t('Previous', 'முந்தைய')}</Text>
                </Pressable>

                <View style={styles.centerItemProgress}>
                  <Text style={styles.itemFractionTxt}>
                    {t(
                      `${activeItem.label} (${activeIdx + 1} / ${items.length})`,
                      `${activeItem.label} (${activeIdx + 1} / ${items.length})`
                    )}
                  </Text>
                  <View style={styles.progressTrack}>
                    <View
                      style={[
                        styles.progressFill,
                        {
                          width: `${Math.round(((activeIdx + 1) / Math.max(1, items.length)) * 100)}%`,
                        },
                      ]}
                    />
                  </View>
                </View>

                <Pressable
                  accessibilityRole="button"
                  disabled={activeIdx >= items.length - 1}
                  onPress={() => setActiveIdx((i) => Math.min(items.length - 1, i + 1))}
                  style={[styles.navArrowBtn, activeIdx >= items.length - 1 && { opacity: 0.45 }]}
                >
                  <Text style={styles.navArrowTxt}>{t('Next', 'அடுத்தது')} ▶</Text>
                </Pressable>

                <View style={styles.purpleProgressBadge}>
                  <Text style={styles.purpleProgressTxt}>
                    🏆 {t('Progress', 'முன்னேற்றம்')} {completedCount} / {items.length}
                  </Text>
                </View>
              </View>
            </>
          ) : null}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 12, width: '100%' },
  topCatBar: { gap: 8, paddingVertical: 2 },
  topCatPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: '#DCFCE7',
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  topCatPillActive: { backgroundColor: '#EC4899', borderColor: '#DB2777' },
  topCatIcon: { fontSize: 15, fontWeight: '900' },
  topCatTxt: { fontSize: 13, fontWeight: '800', color: '#1E293B' },
  topCatTxtActive: { color: '#FFFFFF' },
  mainRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  mainCol: { flexDirection: 'column' },
  leftCatCard: {
    width: 176,
    backgroundColor: '#FEFCE8',
    borderRadius: radii.xl,
    borderWidth: 2,
    borderColor: '#FDE047',
    padding: 8,
    gap: 6,
  },
  leftCatBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  leftCatBtnActive: { backgroundColor: '#16A34A', borderColor: '#15803D' },
  leftCatIcon: { fontSize: 15, fontWeight: '900' },
  leftCatTxt: { fontSize: 12.5, fontWeight: '800', color: '#1E293B', flexShrink: 1 },
  leftCatTxtActive: { color: '#FFFFFF' },
  boardCard: {
    flex: 1,
    minWidth: 0,
    width: '100%',
    backgroundColor: 'rgba(255,255,255,0.95)',
    borderRadius: radii.xl,
    borderWidth: 3,
    borderColor: '#86EFAC',
    padding: 12,
    gap: 12,
  },
  boardSplitRow: { flexDirection: 'row', alignItems: 'stretch', gap: 12 },
  boardSplitCol: { flexDirection: 'column' },
  fullWidth: { width: '100%' },
  leftShowcaseCol: {
    width: 196,
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F8FAFC',
    borderRadius: radii.lg,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    padding: 10,
    gap: 6,
  },
  giantLetter: { fontSize: 64, fontWeight: '900', color: '#DC2626', lineHeight: 72 },
  wordHintTxt: { fontSize: 15, fontWeight: '900', color: '#0F172A', textAlign: 'center' },
  exampleAndMascotRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: 4 },
  exampleImg: { width: 82, height: 76 },
  traceCanvasOuter: {
    flex: 1,
    minWidth: 0,
    backgroundColor: '#FFFFFF',
    borderRadius: radii.lg,
    borderWidth: 2,
    borderColor: '#CBD5E1',
    padding: 4,
    position: 'relative',
  },
  celebrateStarBadge: {
    backgroundColor: '#FEF08A',
    borderColor: '#F59E0B',
    borderWidth: 2,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 5,
    alignSelf: 'center',
    marginBottom: 6,
  },
  celebrateStarTxt: { fontSize: 13.5, fontWeight: '900', color: '#92400E' },
  warnHintTxt: { fontSize: 12.5, fontWeight: '800', color: '#B45309', textAlign: 'center', marginTop: 4 },
  rightCtrlCard: {
    width: 176,
    backgroundColor: '#FEFCE8',
    borderRadius: radii.lg,
    borderWidth: 1.5,
    borderColor: '#FDE68A',
    padding: 10,
    gap: 8,
  },
  ctrlLbl: { fontSize: 12.5, fontWeight: '900', color: '#14532D' },
  sizeBar: { flexDirection: 'row', gap: 6 },
  sizeChip: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    paddingVertical: 5,
    alignItems: 'center',
  },
  sizeChipActive: { backgroundColor: '#DCFCE7', borderColor: '#16A34A' },
  sizeChipTxt: { fontSize: 12, fontWeight: '900', color: '#0F172A' },
  coloursGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'center' },
  colourDot: {
    width: 24,
    height: 24,
    borderRadius: 999,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  colourDotSelected: { borderColor: '#0F172A', borderWidth: 3 },
  toolBtnsPair: { flexDirection: 'row', gap: 6 },
  ctrlToolBtn: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    paddingVertical: 7,
    alignItems: 'center',
  },
  ctrlToolBtnActive: { backgroundColor: '#16A34A', borderColor: '#15803D' },
  ctrlToolTxt: { fontSize: 11.5, fontWeight: '800', color: '#0F172A' },
  ctrlSubBtn: {
    flex: 1,
    backgroundColor: '#FFFBEB',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#FDE68A',
    paddingVertical: 6,
    alignItems: 'center',
  },
  ctrlSubTxt: { fontSize: 11.5, fontWeight: '800', color: '#78350F' },
  checkTraceBtn: {
    backgroundColor: '#16A34A',
    borderRadius: 999,
    paddingVertical: 10,
    alignItems: 'center',
  },
  checkTraceTxt: { fontSize: 13.5, fontWeight: '900', color: '#FFFFFF' },
  bottomBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingTop: 4,
  },
  navArrowBtn: {
    backgroundColor: '#16A34A',
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  navArrowTxt: { fontSize: 13, fontWeight: '900', color: '#FFFFFF' },
  centerItemProgress: { flex: 1, minWidth: 140, gap: 4, alignItems: 'center' },
  itemFractionTxt: { fontSize: 13, fontWeight: '900', color: '#0F172A' },
  progressTrack: {
    width: '100%',
    height: 10,
    borderRadius: 999,
    backgroundColor: '#E2E8F0',
    overflow: 'hidden',
  },
  progressFill: { height: '100%', backgroundColor: '#22C55E', borderRadius: 999 },
  purpleProgressBadge: {
    backgroundColor: '#7C3AED',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  purpleProgressTxt: { fontSize: 12.5, fontWeight: '900', color: '#FFFFFF' },
});
