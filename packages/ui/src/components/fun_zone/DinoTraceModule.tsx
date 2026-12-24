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
import forestBannerBg from '../../assets/funzone-forest-banner.webp';
import { useResponsive } from '../../hooks/useResponsive';
import { useLanguage } from '../../theme/LanguageContext';
import { useRegisterBackStep } from '../../theme/NavigationHistoryContext';
import { useStudentAuth } from '../../theme/StudentAuthContext';
import { radii } from '../../theme/tokens';
import { speakText } from '../../utils/speechSupport';
import { invalidateFunZoneOverviewCache } from './DinoFunZoneLanding';
import {
  getTraceCategoryArtUri,
  getTraceItemDottedThumbUri,
} from './FunZoneArtAssets';
import {
  FunZoneMascot,
  HangingWoodCountSign,
  WoodenTitleBoard,
} from './FunZoneShared';

export interface DinoTraceModuleProps {
  apiUrl: string;
  onCoinsChanged?: () => void;
  onInteractionLockChange?: (locked: boolean) => void;
  onBackToFunZone?: () => void;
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

interface CategoryMeta {
  key: string;
  en: string;
  ta: string;
  woodEn: string;
  woodTa: string;
  descEn: string;
  descTa: string;
  guideEn: string;
  guideTa: string;
  expectedCount: number;
  bg: string;
  border: string;
  btnBg: string;
  badgeBorder: string;
}

const CORE_TRACE_CATEGORIES: CategoryMeta[] = [
  {
    key: 'uppercase',
    en: 'Uppercase A-Z',
    ta: 'பெரிய எழுத்துகள் A–Z',
    woodEn: 'Uppercase A – Z',
    woodTa: 'பெரிய எழுத்துகள் A – Z',
    descEn: 'Trace and learn capital letters from A to Z.',
    descTa: 'A முதல் Z வரை பெரிய எழுத்துகளை எழுதிப் பழகுங்கள்.',
    guideEn: 'Trace the uppercase letters step by step!',
    guideTa: 'பெரிய எழுத்துகளை படிப்படியாக எழுதிப் பழகுங்கள்!',
    expectedCount: 26,
    bg: '#FFF1F7',
    border: '#F472B6',
    btnBg: '#EC4899',
    badgeBorder: '#F9A8D4',
  },
  {
    key: 'lowercase',
    en: 'Lowercase a-z',
    ta: 'சிறிய எழுத்துகள் a–z',
    woodEn: 'Lowercase a – z',
    woodTa: 'சிறிய எழுத்துகள் a – z',
    descEn: 'Trace and learn small letters from a to z.',
    descTa: 'a முதல் z வரை சிறிய எழுத்துகளை எழுதிப் பழகுங்கள்.',
    guideEn: 'Trace the lowercase letters step by step!',
    guideTa: 'சிறிய எழுத்துகளை படிப்படியாக எழுதிப் பழகுங்கள்!',
    expectedCount: 26,
    bg: '#EFF6FF',
    border: '#60A5FA',
    btnBg: '#0284C7',
    badgeBorder: '#93C5FD',
  },
  {
    key: 'numbers',
    en: 'Numbers 0-100',
    ta: 'எண்கள் 0–100',
    woodEn: 'Numbers 0 – 100',
    woodTa: 'எண்கள் 0 – 100',
    descEn: 'Trace and write numbers from 0 to 100.',
    descTa: '0 முதல் 100 வரை எண்களை எழுதிப் பழகுங்கள்.',
    guideEn: 'Trace and count each number carefully!',
    guideTa: 'ஒவ்வொரு எண்ணையும் கவனமாக எழுதிப் பழகுங்கள்!',
    expectedCount: 101,
    bg: '#FEFCE8',
    border: '#FBBF24',
    btnBg: '#F97316',
    badgeBorder: '#FDE047',
  },
  {
    key: 'shapes',
    en: 'Shapes',
    ta: 'வடிவங்கள்',
    woodEn: 'Shapes',
    woodTa: 'வடிவங்கள்',
    descEn: 'Trace and learn basic shapes.',
    descTa: 'அடிப்படை வடிவங்களை வரைந்து கற்றுக்கொள்ளுங்கள்.',
    guideEn: 'Follow the dotted lines to trace each shape!',
    guideTa: 'புள்ளிக்கோடுகளைத் தொடர்ந்து வடிவங்களை வரையுங்கள்!',
    expectedCount: 8,
    bg: '#F5F3FF',
    border: '#C084FC',
    btnBg: '#9333EA',
    badgeBorder: '#D8B4FE',
  },
  {
    key: 'patterns',
    en: 'Patterns',
    ta: 'வடிவக் கோடுகள்',
    woodEn: 'Patterns',
    woodTa: 'வடிவக் கோடுகள்',
    descEn: 'Trace and practise different patterns.',
    descTa: 'பல்வேறு கோடுகள் மற்றும் வளைவுகளை எழுதிப் பழகுங்கள்.',
    guideEn: 'Practise smooth lines, curves and zig-zags!',
    guideTa: 'நேர்கோடுகள் மற்றும் வளைவுகளை அழகாக வரையுங்கள்!',
    expectedCount: 24,
    bg: '#F0FDF4',
    border: '#4ADE80',
    btnBg: '#16A34A',
    badgeBorder: '#86EFAC',
  },
  {
    key: 'words',
    en: 'Simple Words',
    ta: 'எளிய சொற்கள்',
    woodEn: 'Simple Words',
    woodTa: 'எளிய சொற்கள்',
    descEn: 'Trace and learn simple words.',
    descTa: 'எளிய ஆங்கிலச் சொற்களை எழுதிப் பழகுங்கள்.',
    guideEn: 'Trace every letter to build complete words!',
    guideTa: 'சொற்களை முழுமையாக எழுதிப் பழகுங்கள்!',
    expectedCount: 10,
    bg: '#FDF2F8',
    border: '#F472B6',
    btnBg: '#EC4899',
    badgeBorder: '#F9A8D4',
  },
];

const TAMIL_CATEGORY_META: CategoryMeta = {
  key: 'tamil',
  en: 'Tamil Letters',
  ta: 'தமிழ் எழுத்துகள்',
  woodEn: 'Tamil Letters',
  woodTa: 'தமிழ் எழுத்துகள்',
  descEn: 'Trace and learn Tamil vowels and letters.',
  descTa: 'உயிர் மற்றும் மெய் தமிழ் எழுத்துகளை எழுதிப் பழகுங்கள்.',
  guideEn: 'Trace each Tamil letter carefully step by step!',
  guideTa: 'தமிழ் எழுத்துகளை படிப்படியாக எழுதிப் பழகுங்கள்!',
  expectedCount: 18,
  bg: '#ECFDF5',
  border: '#34D399',
  btnBg: '#059669',
  badgeBorder: '#6EE7B7',
};

const ROUND_CARD_PALETTE = [
  { bg: '#F0FDF4', border: '#86EFAC', pillBg: '#15803D', thumbBorder: '#F9A8D4' },
  { bg: '#FEFCE8', border: '#FDE047', pillBg: '#15803D', thumbBorder: '#D8B4FE' },
  { bg: '#EFF6FF', border: '#93C5FD', pillBg: '#15803D', thumbBorder: '#60A5FA' },
  { bg: '#F5F3FF', border: '#D8B4FE', pillBg: '#6B21A8', thumbBorder: '#C084FC' },
  { bg: '#FFF1F7', border: '#F9A8D4', pillBg: '#BE185D', thumbBorder: '#F472B6' },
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

// Module-level cache keyed by token prefix so returning to Trace with Dino stays instant
let traceAllCache: { tokenKey: string; items: TracingItem[]; ts: number } | null = null;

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

function getFriendlyRoundTitle(item: TracingItem, category: string, isTamil: boolean): string {
  const char = item.stroke_guides_json?.display_char ?? item.label;
  if (category === 'uppercase' || category === 'lowercase') {
    return isTamil ? `எழுத்து ${char} எழுதவும்` : `Trace the Letter ${char}`;
  }
  if (category === 'numbers') {
    return isTamil ? `எண் ${char} எழுதவும்` : `Trace the Number ${char}`;
  }
  if (category === 'shapes') {
    return isTamil ? `${item.label} வடிவம் வரையவும்` : `Trace the ${item.label}`;
  }
  if (category === 'patterns') {
    return isTamil ? `${item.label} கோடு வரையவும்` : `Trace ${item.label}`;
  }
  if (category === 'words') {
    return isTamil ? `சொல் ${char} எழுதவும்` : `Trace the Word ${char}`;
  }
  return isTamil ? `தமிழ் எழுத்து ${char}` : `Trace ${char}`;
}

function getFriendlyRoundDesc(item: TracingItem, category: string, isTamil: boolean): string {
  if (isTamil && item.tamil_hint) return item.tamil_hint;
  const char = item.stroke_guides_json?.display_char ?? item.label;
  if (category === 'uppercase' || category === 'lowercase') {
    return item.word_hint
      ? `Trace, learn and write ${char} • ${item.word_hint}`
      : `Trace, learn and write ${char}`;
  }
  if (category === 'numbers') {
    return item.word_hint
      ? `Trace and count number ${char} • ${item.word_hint}`
      : `Trace, learn and write ${char}`;
  }
  return item.word_hint || `Trace, learn and draw ${item.label}`;
}

const RoundThumbBox = React.memo(function RoundThumbBox({
  strokes,
  displayChar,
  borderColor,
}: {
  strokes?: StrokeSpec[];
  displayChar?: string;
  borderColor: string;
}) {
  const uri = useMemo(
    () => getTraceItemDottedThumbUri(strokes, displayChar),
    [strokes, displayChar],
  );
  return (
    <View style={[styles.roundThumbFrame, { borderColor }]}>
      <Image source={{ uri }} style={styles.roundThumbImg} resizeMode="contain" />
      <Text style={styles.roundLeafDecor}>🌿</Text>
    </View>
  );
});

export function DinoTraceModule({
  apiUrl,
  onCoinsChanged,
  onInteractionLockChange,
  onBackToFunZone,
}: DinoTraceModuleProps) {
  const { width } = useResponsive();
  const { isTamil, t } = useLanguage();
  const { sessionToken, handleUnauthorized, refreshProfile } = useStudentAuth();

  const isCompact = width < 680;
  const isNarrow = width < 400;

  const [allItems, setAllItems] = useState<TracingItem[]>(() => {
    const tk = sessionToken ? sessionToken.slice(0, 16) : '';
    if (traceAllCache && traceAllCache.tokenKey === tk) {
      return traceAllCache.items;
    }
    return [];
  });
  const [viewMode, setViewMode] = useState<'categories' | 'rounds' | 'trace'>('categories');
  const [category, setCategory] = useState<string>('uppercase');
  const [activeIdx, setActiveIdx] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  useRegisterBackStep(
    viewMode === 'rounds',
    `trace-category-${category}`,
    () => setViewMode('categories'),
  );
  useRegisterBackStep(
    viewMode === 'trace',
    `trace-activity-${category}-${activeIdx}`,
    () => {
      if (autoAdvanceTimerRef.current) clearTimeout(autoAdvanceTimerRef.current);
      setViewMode('rounds');
    },
  );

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
    return () => {
      if (autoAdvanceTimerRef.current) clearTimeout(autoAdvanceTimerRef.current);
      onInteractionLockChange?.(false);
    };
  }, [onInteractionLockChange]);

  const loadAllTracingItems = useCallback(
    async (forceRefresh = false) => {
      if (!sessionToken) return;
      const tk = sessionToken.slice(0, 16);
      if (
        !forceRefresh &&
        traceAllCache &&
        traceAllCache.tokenKey === tk &&
        Date.now() - traceAllCache.ts < 60_000 &&
        traceAllCache.items.length > 0
      ) {
        setAllItems(traceAllCache.items);
        return;
      }

      if (allItems.length === 0) setLoading(true);
      setLoadError(null);
      try {
        const res = await fetch(`${apiUrl}/student/fun-zone/tracing/catalog?category=all`, {
          headers: { Authorization: `Bearer ${sessionToken}` },
        });
        if (res.status === 401) {
          handleUnauthorized();
          return;
        }
        if (res.ok) {
          const body = await res.json();
          const list: TracingItem[] = body.items || [];
          traceAllCache = { tokenKey: tk, items: list, ts: Date.now() };
          setAllItems(list);
        } else {
          setLoadError(t('Could not load tracing rounds right now.', 'எழுத்துப் பயிற்சி சுற்றுகளை இப்போது ஏற்ற முடியவில்லை.'));
        }
      } catch {
        setLoadError(t('Network issue while loading tracing rounds.', 'இணைய இணைப்பைச் சரிபார்த்து மீண்டும் முயலவும்.'));
      } finally {
        setLoading(false);
      }
    },
    [apiUrl, sessionToken, handleUnauthorized, allItems.length, t],
  );

  useEffect(() => {
    void loadAllTracingItems(false);
  }, [loadAllTracingItems]);

  // Group items by category seamlessly
  const itemsByCategory = useMemo(() => {
    const map: Record<string, TracingItem[]> = {};
    for (const it of allItems) {
      if (!map[it.category]) map[it.category] = [];
      map[it.category].push(it);
    }
    return map;
  }, [allItems]);

  // Overall progress specifically across the 6 core categories (26 + 26 + 101 + 8 + 24 + 10 = 195)
  const coreProgress = useMemo(() => {
    let done = 0;
    let total = 0;
    for (const meta of CORE_TRACE_CATEGORIES) {
      const catList = itemsByCategory[meta.key] || [];
      total += catList.length > 0 ? catList.length : meta.expectedCount;
      done += catList.filter((it) => it.completed).length;
    }
    return { done, total };
  }, [itemsByCategory]);

  const visibleCategories = useMemo(() => {
    const tamilList = itemsByCategory['tamil'] || [];
    return isTamil && tamilList.length > 0
      ? [...CORE_TRACE_CATEGORIES, TAMIL_CATEGORY_META]
      : CORE_TRACE_CATEGORIES;
  }, [isTamil, itemsByCategory]);

  const activeCategoryMeta = useMemo(
    () =>
      [...CORE_TRACE_CATEGORIES, TAMIL_CATEGORY_META].find((c) => c.key === category) ||
      CORE_TRACE_CATEGORIES[0],
    [category],
  );

  const items = useMemo(() => itemsByCategory[category] || [], [itemsByCategory, category]);
  const completedCount = useMemo(() => items.filter((it) => it.completed).length, [items]);
  const catTotalCount = items.length > 0 ? items.length : activeCategoryMeta.expectedCount;
  const catPct = catTotalCount > 0 ? Math.round((completedCount / catTotalCount) * 100) : 0;

  const activeItem = items[activeIdx] || null;
  const activeStrokes = useMemo(
    () => activeItem?.stroke_guides_json?.strokes || [],
    [activeItem],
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

    // Dotted glyph mask (for Tamil glyphs without stroke arrays)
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

    // Crisp dotted vector stroke guide + start dot + directional arrow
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
      traceHistoryIdxRef.current >= 0 && traceHistoryIdxRef.current < traceHistoryRef.current.length - 1,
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
      const radSq = 6.5 * 6.5;
      drawnPointsRef.current = drawnPointsRef.current.filter(
        ([px, py]) => (px - nx) * (px - nx) + (py - ny) * (py - ny) > radSq,
      );
    }
    lastPtRef.current = { x: cx, y: cy };
  };

  const submitTraceCompletion = async (
    cov: number,
    ptsCount: number,
    accPct: number,
    offRatio: number,
    advanceAfter: boolean,
    delayMs = 1350,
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
      if (res.status === 401) {
        handleUnauthorized();
        return;
      }
      if (res.ok) {
        const body = await res.json();
        if (body.accepted) {
          setCelebrateMsg(
            t('Great! You Traced it!', 'அருமை! நன்றாக எழுதினீர்கள்!') +
              (body.reward?.xp_earned ? ` (+${body.reward.xp_earned} XP, +${body.reward.coins_earned} Coins)` : ''),
          );
          setAllItems((prev) => {
            const next = prev.map((it) =>
              it.code === activeItem.code
                ? { ...it, completed: true, best_coverage: Math.max(it.best_coverage, cov) }
                : it,
            );
            if (traceAllCache) traceAllCache = { ...traceAllCache, items: next, ts: Date.now() };
            return next;
          });
          invalidateFunZoneOverviewCache();
          await refreshProfile(apiUrl);
          onCoinsChanged?.();
          if (advanceAfter && activeIdx < items.length - 1) {
            if (autoAdvanceTimerRef.current) clearTimeout(autoAdvanceTimerRef.current);
            autoAdvanceTimerRef.current = setTimeout(() => {
              setCelebrateMsg(null);
              setActiveIdx((i) => Math.min(items.length - 1, i + 1));
            }, delayMs);
          }
        } else {
          completionFiredForItemRef.current = null;
          setWarningMsg(
            body.reward?.message ||
              t(
                'Follow the dotted guide lines carefully before completing!',
                'புள்ளி வழிகாட்டுதலின் மேல் சரியாக எழுதி முடித்துப் பாருங்கள்!',
              ),
          );
        }
      } else {
        completionFiredForItemRef.current = null;
      }
    } finally {
      setSubmitting(false);
    }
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
            'புள்ளி வழிகாட்டியின் மேல் மட்டும் கவனமாக எழுதுங்கள்!',
          ),
        );
      } else if (completionFiredForItemRef.current !== activeItem?.code) {
        void submitTraceCompletion(
          m.coveragePct,
          drawnPointsRef.current.length,
          m.accuracyPct,
          m.offPathRatio,
          true,
          1400,
        );
      }
    }
  };

  const handleDoneAndNext = () => {
    if (!activeItem || submitting) return;
    if (completionFiredForItemRef.current === activeItem.code) {
      if (activeIdx < items.length - 1) {
        setCelebrateMsg(null);
        setActiveIdx((i) => Math.min(items.length - 1, i + 1));
      } else {
        setViewMode('rounds');
      }
      return;
    }
    const m = evaluateTraceMetrics();
    setCoveragePct(m.coveragePct);
    if (drawnPointsRef.current.length < 10 || m.coveragePct < 52) {
      setWarningMsg(
        t(
          'Trace along the dotted guidelines first before finishing!',
          'முதலில் புள்ளிக்கோடுகளின் மேல் எழுதிப் பாருங்கள்!',
        ),
      );
      return;
    }
    if (m.offPathRatio > 0.45 || m.accuracyPct < 55) {
      setWarningMsg(
        t(
          'Stay closely on the dotted guide lines! Try tracing cleanly.',
          'புள்ளி வழிகாட்டியின் மேல் மட்டும் கவனமாக எழுதுங்கள்!',
        ),
      );
      return;
    }
    void submitTraceCompletion(
      m.coveragePct,
      drawnPointsRef.current.length,
      m.accuracyPct,
      m.offPathRatio,
      true,
      650,
    );
  };

  const handleSpeakItem = () => {
    if (!activeItem) return;
    const hint = isTamil && activeItem.tamil_hint ? activeItem.tamil_hint : activeItem.word_hint;
    speakText(hint ? `${activeItem.label}. ${hint}` : activeItem.label, {
      lang: category === 'tamil' || isTamil ? 'ta' : 'en',
      rate: 0.85,
    });
  };

  const overallBarPct =
    coreProgress.total > 0
      ? Math.min(100, Math.round((coreProgress.done / coreProgress.total) * 100))
      : 0;

  // =========================================================================
  // LEVEL 1: CATEGORY SELECTION PAGE (REF 1)
  // =========================================================================
  if (viewMode === 'categories') {
    return (
      <View style={styles.pageRoot}>
        {/* Forest Jungle Banner Header (Wide Wooden Board + Pencil Dino + Overall Badge) */}
        <View style={styles.heroBannerCard}>
          <Image source={forestBannerBg} style={styles.heroBannerBg} resizeMode="cover" />
          {width >= 580 ? (
            <View style={styles.heroBannerInner}>
              <View style={styles.heroMascotWrap}>
                <FunZoneMascot activity="tracing" size={102} />
              </View>
              <View style={styles.heroBoardCol}>
                <WoodenTitleBoard
                  title={`✏️ ${t('Trace with Dino', 'டைனோவுடன் எழுது')}`}
                  subtitle={t('Trace • Practice • Learn • Improve', 'எழுது • பழகு • கற்றுக்கொள் • மேம்படு')}
                  compact={false}
                />
              </View>
              <View style={styles.heroTopRightWrap}>
                <View style={styles.overallStarBadge}>
                  <Text style={styles.overallStarBadgeTxt}>
                    ⭐ {coreProgress.done}/{coreProgress.total}
                  </Text>
                </View>
              </View>
            </View>
          ) : (
            <View style={styles.heroCompactStack}>
              <WoodenTitleBoard
                title={`✏️ ${t('Trace with Dino', 'டைனோவுடன் எழுது')}`}
                compact
              />
              <View style={styles.heroCompactBottomRow}>
                <FunZoneMascot activity="tracing" size={isNarrow ? 60 : 68} />
                <View style={styles.heroCompactTaglinePill}>
                  <Text style={styles.heroCompactTaglineTxt}>
                    {t('Trace • Practice • Learn • Improve', 'எழுது • பழகு • கற்றுக்கொள் • மேம்படு')}
                  </Text>
                </View>
                <View style={styles.overallStarBadge}>
                  <Text style={styles.overallStarBadgeTxt}>
                    ⭐ {coreProgress.done}/{coreProgress.total}
                  </Text>
                </View>
              </View>
            </View>
          )}
        </View>

        {loading && allItems.length === 0 ? (
          <View style={styles.loadingCard}>
            <ActivityIndicator size="large" color="#16A34A" />
            <Text style={styles.loadingTxt}>
              {t('Loading Trace with Dino...', 'எழுத்துப் பயிற்சி ஏற்றப்படுகிறது...')}
            </Text>
          </View>
        ) : loadError && allItems.length === 0 ? (
          <View style={styles.loadingCard}>
            <Text style={styles.errTxt}>{loadError}</Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => void loadAllTracingItems(true)}
              style={styles.retryBtn}
            >
              <Text style={styles.retryBtnTxt}>{t('Try Again', 'மீண்டும் முயல்க')}</Text>
            </Pressable>
          </View>
        ) : (
          <View style={styles.catListCol}>
            {visibleCategories.map((cat) => {
              const catItems = itemsByCategory[cat.key] || [];
              const done = catItems.filter((it) => it.completed).length;
              const total = catItems.length > 0 ? catItems.length : cat.expectedCount;
              const artUri = getTraceCategoryArtUri(cat.key);
              const catTitle = isTamil ? cat.ta : cat.en;
              const catDesc = isTamil ? cat.descTa : cat.descEn;

              return (
                <Pressable
                  key={cat.key}
                  accessibilityRole="button"
                  accessibilityLabel={catTitle}
                  onPress={() => {
                    setCategory(cat.key);
                    setActiveIdx(0);
                    setViewMode('rounds');
                  }}
                  style={[
                    styles.catCard,
                    { backgroundColor: cat.bg, borderColor: cat.border },
                  ]}
                >
                  <View style={styles.catLeftArtTile}>
                    <Image
                      source={{ uri: artUri }}
                      style={[
                        styles.catArtImg,
                        isNarrow && { width: 64, height: 48 },
                      ]}
                      resizeMode="contain"
                    />
                  </View>

                  <View style={styles.catMiddleCol}>
                    <Text style={[styles.catCardTitle, isCompact && styles.catCardTitleCompact]}>
                      {catTitle}
                    </Text>
                    <Text
                      style={[styles.catCardDesc, isCompact && styles.catCardDescCompact]}
                    >
                      {catDesc}
                    </Text>
                  </View>

                  <View style={styles.catRightCol}>
                    <View style={[styles.catCountPill, { borderColor: cat.badgeBorder }]}>
                      <Text style={styles.catCountCheck}>✓</Text>
                      <Text style={styles.catCountTxt}>
                        {done}/{total}
                      </Text>
                    </View>
                    <View style={[styles.catStartBtn, { backgroundColor: cat.btnBg }]}>
                      <Text style={styles.catStartBtnTxt}>▶ {t('Start', 'தொடங்கு')}</Text>
                    </View>
                  </View>
                </Pressable>
              );
            })}

            {/* Bottom Overall Progress Bar (Ref 1) */}
            <View style={styles.overallProgressCard}>
              <View style={styles.overallTargetCircle}>
                <Text style={{ fontSize: 18 }}>🎯</Text>
              </View>
              <View style={styles.overallBarCol}>
                <Text style={styles.overallBarLabel}>
                  {t('Overall Progress', 'மொத்த முன்னேற்றம்')}
                </Text>
                <View style={styles.overallTrack}>
                  <View style={[styles.overallFill, { width: `${overallBarPct}%` as any }]} />
                </View>
              </View>
              <Text style={styles.overallCounter}>
                {coreProgress.done}/{coreProgress.total}
              </Text>
            </View>

            {onBackToFunZone ? (
              <Pressable
                accessibilityRole="button"
                onPress={onBackToFunZone}
                style={styles.backFunZoneLink}
              >
                <Text style={styles.backFunZoneLinkTxt}>
                  ← {t('Back to Dino Fun Zone', 'டைனோ கேளிக்கை உலகத்திற்குத் திரும்பு')}
                </Text>
              </Pressable>
            ) : null}
          </View>
        )}
      </View>
    );
  }

  // =========================================================================
  // LEVEL 2: INDIVIDUAL CATEGORY ROUND SELECTION PAGE (REF 2)
  // =========================================================================
  if (viewMode === 'rounds') {
    const catWoodLabel = isTamil ? activeCategoryMeta.woodTa : activeCategoryMeta.woodEn;
    const catGuideLabel = isTamil ? activeCategoryMeta.guideTa : activeCategoryMeta.guideEn;

    return (
      <View style={styles.pageRoot}>
        {/* Clean Top Breadcrumb Bar matching Reference 2 */}
        <View style={styles.roundsBreadcrumbBar}>
          <Pressable
            accessibilityRole="button"
            onPress={() => setViewMode('categories')}
            style={styles.roundsBreadcrumbBtn}
          >
            <Text style={styles.roundsBreadcrumbArrow}>←</Text>
            <Text style={styles.roundsBreadcrumbTxt}>
              ✏️ {t('Trace with Dino', 'டைனோவுடன் எழுது')}
            </Text>
          </Pressable>
        </View>

        {/* Forest Jungle Header with Wide Wooden Boards & Count Badge */}
        <View style={styles.roundsHeroCard}>
          <Image source={forestBannerBg} style={styles.heroBannerBg} resizeMode="cover" />
          {width >= 580 ? (
            <View style={styles.roundsHeroTopRow}>
              <FunZoneMascot activity="tracing" size={98} />
              <View style={{ flex: 1, minWidth: 0, alignItems: 'center' }}>
                <WoodenTitleBoard
                  title={t('Trace with Dino', 'டைனோவுடன் எழுது')}
                  subBoardTitle={catWoodLabel}
                  compact={false}
                />
              </View>
              <HangingWoodCountSign
                label={`${completedCount}/${catTotalCount}`}
                compact={false}
              />
            </View>
          ) : (
            <View style={styles.heroCompactStack}>
              <WoodenTitleBoard
                title={t('Trace with Dino', 'டைனோவுடன் எழுது')}
                subBoardTitle={catWoodLabel}
                compact
              />
              <View style={styles.heroCompactBottomRow}>
                <FunZoneMascot activity="tracing" size={isNarrow ? 58 : 66} />
                <View style={styles.roundsInstructionPill}>
                  <Text style={styles.roundsInstructionTxt}>✨ {catGuideLabel}</Text>
                </View>
                <View style={styles.overallStarBadge}>
                  <Text style={styles.overallStarBadgeTxt}>
                    ⭐ {completedCount}/{catTotalCount}
                  </Text>
                </View>
              </View>
            </View>
          )}

          {width >= 580 ? (
            <View style={styles.roundsInstructionPill}>
              <Text style={styles.roundsInstructionTxt}>✨ {catGuideLabel}</Text>
            </View>
          ) : null}
        </View>

        {/* Progress Strip: Progress : x / N [bar] y% */}
        <View style={styles.roundsProgressBarCard}>
          <Text style={styles.roundsProgressLabel}>
            {t('Progress', 'முன்னேற்றம்')} : {completedCount} / {catTotalCount}
          </Text>
          <View style={styles.roundsTrack}>
            <View style={[styles.roundsFill, { width: `${catPct}%` as any }]} />
          </View>
          <Text style={styles.roundsPctTxt}>{catPct}%</Text>
        </View>

        {/* Vertical Stacked Round Cards — ALL ROUNDS UNLOCKED */}
        {loading && items.length === 0 ? (
          <View style={styles.loadingCard}>
            <ActivityIndicator size="large" color="#16A34A" />
          </View>
        ) : items.length === 0 ? (
          <View style={styles.loadingCard}>
            <Text style={styles.errTxt}>
              {t('No rounds found in this category yet.', 'இந்தப் பிரிவில் சுற்றுகள் இல்லை.')}
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => setViewMode('categories')}
              style={styles.retryBtn}
            >
              <Text style={styles.retryBtnTxt}>{t('Back to Categories', 'பிரிவுகளுக்குத் திரும்பு')}</Text>
            </Pressable>
          </View>
        ) : (
          <View style={styles.roundsListCol}>
            {items.map((item, idx) => {
              const pal = ROUND_CARD_PALETTE[idx % ROUND_CARD_PALETTE.length];
              const displayChar = item.stroke_guides_json?.display_char ?? item.label;
              const roundTitle = getFriendlyRoundTitle(item, category, isTamil);
              const roundDesc = getFriendlyRoundDesc(item, category, isTamil);
              const scoreVal = item.completed ? Math.round(item.best_coverage || 100) : 0;

              return (
                <Pressable
                  key={item.code}
                  accessibilityRole="button"
                  accessibilityLabel={`${roundTitle} Round ${idx + 1}`}
                  onPress={() => {
                    setActiveIdx(idx);
                    setViewMode('trace');
                  }}
                  style={[
                    styles.roundCard,
                    { backgroundColor: pal.bg, borderColor: pal.border },
                  ]}
                >
                  <RoundThumbBox
                    strokes={item.stroke_guides_json?.strokes}
                    displayChar={displayChar}
                    borderColor={pal.thumbBorder}
                  />

                  <View style={styles.roundMidCol}>
                    <View style={[styles.roundBadgePill, { backgroundColor: pal.pillBg }]}>
                      <Text style={styles.roundBadgeTxt}>
                        {isTamil ? `சுற்று ${idx + 1}` : `Round ${idx + 1}`}
                      </Text>
                    </View>
                    <Text style={[styles.roundCardTitle, isCompact && styles.roundCardTitleCompact]} numberOfLines={2}>
                      {roundTitle}
                    </Text>
                    <Text style={styles.roundCardDesc} numberOfLines={2}>
                      {roundDesc}
                    </Text>
                  </View>

                  <View style={styles.roundRightCol}>
                    {item.completed ? (
                      <>
                        <View style={styles.completedChip}>
                          <Text style={styles.completedChipTxt}>✓ {t('Completed', 'முடிந்தது')}</Text>
                        </View>
                        <Text style={styles.scoreStarTxt}>⭐ {scoreVal}/100</Text>
                        <View style={styles.traceAgainBtn}>
                          <Text style={styles.traceAgainBtnTxt}>
                            ▶ {t('Trace Again', 'மீண்டும் எழுது')}
                          </Text>
                        </View>
                      </>
                    ) : (
                      <View style={styles.roundStartBtn}>
                        <Text style={styles.roundStartBtnTxt}>▶ {t('Start', 'தொடங்கு')}</Text>
                      </View>
                    )}
                  </View>
                </Pressable>
              );
            })}
          </View>
        )}
      </View>
    );
  }

  // =========================================================================
  // LEVEL 3: ACTIVE TRACING CANVAS WORKSPACE
  // =========================================================================
  const activeHint =
    activeItem && (isTamil && activeItem.tamil_hint ? activeItem.tamil_hint : activeItem.word_hint);

  return (
    <View style={styles.pageRoot}>
      {/* Compact Workspace Top Bar */}
      <View style={styles.traceTopBar}>
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            if (autoAdvanceTimerRef.current) clearTimeout(autoAdvanceTimerRef.current);
            setViewMode('rounds');
          }}
          style={styles.traceBackBtn}
        >
          <Text style={styles.traceBackTxt}>
            ← {isTamil ? activeCategoryMeta.woodTa : activeCategoryMeta.woodEn}
          </Text>
        </Pressable>

        <View style={styles.traceRoundChip}>
          <Text style={styles.traceRoundChipTxt}>
            {isTamil ? `சுற்று ${activeIdx + 1}/${items.length}` : `Round ${activeIdx + 1} / ${items.length}`}
          </Text>
        </View>

        <View style={styles.traceAccuracyPill}>
          <Text style={styles.traceAccuracyTxt}>
            ⭐{' '}
            {Math.round(
              Math.max(coveragePct, activeItem?.completed ? activeItem.best_coverage : 0),
            )}
            /100
          </Text>
        </View>
      </View>

      {!activeItem ? (
        <View style={styles.loadingCard}>
          <ActivityIndicator size="large" color="#16A34A" />
        </View>
      ) : (
        <View style={styles.traceMainCard}>
          {/* Item Title + Speak Button */}
          <View style={styles.traceHeaderRow}>
            <FunZoneMascot activity="tracing" size={isCompact ? 56 : 70} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.traceItemHeadline}>
                {getFriendlyRoundTitle(activeItem, category, isTamil)}
              </Text>
              {activeHint ? <Text style={styles.traceItemSub}>{activeHint}</Text> : null}
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('Hear sound', 'ஒலியைக் கேள்')}
              onPress={handleSpeakItem}
              style={styles.speakCircleBtn}
            >
              <Text style={{ fontSize: 18 }}>🔊</Text>
            </Pressable>
          </View>

          {/* Horizontal Pencil Colours + Size Selector */}
          <View style={styles.controlsBand}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.coloursRow}
            >
              {TRACE_COLOURS.map((col) => {
                const selected = tool === 'pencil' && pencilColor === col;
                return (
                  <Pressable
                    key={col}
                    accessibilityRole="button"
                    accessibilityLabel={`Pencil colour ${col}`}
                    onPress={() => {
                      setPencilColor(col);
                      setTool('pencil');
                    }}
                    style={[
                      styles.colorDot,
                      { backgroundColor: col },
                      selected && styles.colorDotSelected,
                    ]}
                  />
                );
              })}
            </ScrollView>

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

          {/* Interactive White Dotted Tracing Canvas */}
          <View style={styles.traceCanvasOuter}>
            {celebrateMsg ? (
              <View style={styles.celebrateStarBadge}>
                <Text style={styles.celebrateStarTxt}>⭐ {celebrateMsg}</Text>
              </View>
            ) : null}

            {Platform.OS === 'web' ? (
              <View
                style={
                  {
                    position: 'relative',
                    width: '100%',
                    backgroundColor: '#FFFFFF',
                    borderRadius: 16,
                    overflow: 'hidden',
                    overscrollBehavior: 'none',
                    touchAction: 'none',
                  } as any
                }
              >
                <canvas
                  ref={guideCanvasRef}
                  width={T_W}
                  height={T_H}
                  aria-label={`Immutable dotted tracing guide for ${activeItem.label}`}
                  style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    right: 0,
                    bottom: 0,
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
                    borderRadius: 16,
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

          {/* 5 Tool Buttons: Pencil | Eraser | Clear | Undo | Redo */}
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
                {t('Eraser', 'அழிப்பான்')}
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              onPress={resetTraceCanvas}
              style={styles.toolCardBtn}
            >
              <Text style={styles.toolCardIcon}>🗑️</Text>
              <Text style={styles.toolCardTxt}>{t('Clear', 'அழி')}</Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              onPress={handleTraceUndo}
              disabled={!canUndo}
              style={[styles.toolCardBtn, !canUndo && { opacity: 0.45 }]}
            >
              <Text style={styles.toolCardIcon}>↩️</Text>
              <Text style={styles.toolCardTxt}>{t('Undo', 'பின்செல்')}</Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              onPress={handleTraceRedo}
              disabled={!canRedo}
              style={[styles.toolCardBtn, !canRedo && { opacity: 0.45 }]}
            >
              <Text style={styles.toolCardIcon}>↪️</Text>
              <Text style={styles.toolCardTxt}>{t('Redo', 'முன்செல்')}</Text>
            </Pressable>
          </View>

          {/* Primary Done & Next + Prev/Next Round Navigation */}
          <View style={styles.doneNextWrap}>
            <Pressable
              accessibilityRole="button"
              onPress={handleDoneAndNext}
              disabled={submitting}
              style={[styles.doneNextBtn, submitting && { opacity: 0.6 }]}
            >
              <Text style={styles.doneNextTxt}>
                {submitting
                  ? t('Saving...', 'சேமிக்கிறது...')
                  : activeIdx < items.length - 1
                    ? `✓ ${t('Done & Next', 'முடிந்தது & அடுத்து')}`
                    : `✓ ${t('Finish Category', 'பிரிவை முடிக்கவும்')}`}
              </Text>
            </Pressable>

            <View style={styles.prevNextRow}>
              <Pressable
                accessibilityRole="button"
                disabled={activeIdx <= 0}
                onPress={() => {
                  setCelebrateMsg(null);
                  setActiveIdx((i) => Math.max(0, i - 1));
                }}
                style={[styles.stepNavBtn, activeIdx <= 0 && { opacity: 0.45 }]}
              >
                <Text style={styles.stepNavTxt}>← {t('Previous', 'முந்தைய')}</Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                disabled={activeIdx >= items.length - 1}
                onPress={() => {
                  setCelebrateMsg(null);
                  setActiveIdx((i) => Math.min(items.length - 1, i + 1));
                }}
                style={[styles.stepNavBtn, activeIdx >= items.length - 1 && { opacity: 0.45 }]}
              >
                <Text style={styles.stepNavTxt}>{t('Next Round', 'அடுத்த சுற்று')} →</Text>
              </Pressable>
            </View>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  pageRoot: {
    width: '100%',
    maxWidth: 880,
    alignSelf: 'center',
    gap: 10,
    paddingBottom: 24,
  },
  // ---------------- LEVEL 1: CATEGORY HERO ----------------
  heroBannerCard: {
    position: 'relative',
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: '#86EFAC',
    backgroundColor: '#DCFCE7',
    minHeight: 112,
    justifyContent: 'center',
    paddingHorizontal: 10,
    paddingVertical: 10,
  },
  heroBannerBg: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    height: '100%',
  },
  heroBannerInner: {
    zIndex: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  heroCompactStack: {
    zIndex: 2,
    width: '100%',
    alignItems: 'center',
    gap: 6,
  },
  heroCompactBottomRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  heroCompactTaglinePill: {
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
  heroCompactTaglineTxt: {
    fontSize: 11,
    lineHeight: 14.5,
    fontWeight: '900',
    color: '#713F12',
    textAlign: 'center',
  },
  heroMascotWrap: {
    flexShrink: 0,
  },
  heroBoardCol: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
  },
  heroTopRightWrap: {
    flexShrink: 0,
    alignSelf: 'flex-start',
    paddingTop: 2,
  },
  overallStarBadge: {
    backgroundColor: '#15803D',
    borderRadius: 999,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    paddingHorizontal: 11,
    paddingVertical: 5,
    elevation: 2,
  },
  overallStarBadgeTxt: {
    color: '#FEF08A',
    fontWeight: '900',
    fontSize: 12.5,
  },
  // ---------------- CATEGORY VERTICAL LIST (REF 1) ----------------
  catListCol: {
    gap: 10,
  },
  catCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 20,
    borderWidth: 2.5,
    paddingHorizontal: 10,
    paddingVertical: 10,
    gap: 10,
    shadowColor: '#0F172A',
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },
  catLeftArtTile: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: 'rgba(148,163,184,0.45)',
    padding: 5,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  catArtImg: {
    width: 76,
    height: 56,
  },
  catMiddleCol: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  catCardTitle: {
    fontSize: 17,
    fontWeight: '900',
    color: '#1E1B4B',
  },
  catCardTitleCompact: {
    fontSize: 15,
  },
  catCardDesc: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#475569',
    lineHeight: 16,
  },
  catCardDescCompact: {
    fontSize: 11.5,
    lineHeight: 15,
  },
  catRightCol: {
    alignItems: 'flex-end',
    justifyContent: 'center',
    gap: 6,
    flexShrink: 0,
  },
  catCountPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    borderWidth: 1.5,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  catCountCheck: {
    color: '#16A34A',
    fontWeight: '900',
    fontSize: 12,
  },
  catCountTxt: {
    fontSize: 12,
    fontWeight: '900',
    color: '#166534',
  },
  catStartBtn: {
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 7,
    minWidth: 82,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    elevation: 2,
  },
  catStartBtnTxt: {
    color: '#FFFFFF',
    fontWeight: '900',
    fontSize: 12.5,
  },
  overallProgressCard: {
    marginTop: 2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    borderWidth: 2,
    borderColor: '#86EFAC',
    paddingHorizontal: 14,
    paddingVertical: 9,
    shadowColor: '#0F172A',
    shadowOpacity: 0.05,
    shadowRadius: 5,
    elevation: 2,
  },
  overallTargetCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#FEF2F2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  overallBarCol: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  overallBarLabel: {
    fontSize: 12.5,
    fontWeight: '900',
    color: '#14532D',
  },
  overallTrack: {
    height: 11,
    borderRadius: 999,
    backgroundColor: '#CBD5E1',
    overflow: 'hidden',
  },
  overallFill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: '#22C55E',
  },
  overallCounter: {
    fontSize: 13.5,
    fontWeight: '900',
    color: '#14532D',
    flexShrink: 0,
  },
  backFunZoneLink: {
    alignSelf: 'center',
    paddingVertical: 6,
    paddingHorizontal: 14,
  },
  backFunZoneLinkTxt: {
    fontSize: 13,
    fontWeight: '800',
    color: '#15803D',
  },
  // ---------------- LEVEL 2: ROUND SELECTION (REF 2) ----------------
  roundsBreadcrumbBar: {
    backgroundColor: '#ECFDF5',
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#A7F3D0',
    paddingHorizontal: 12,
    paddingVertical: 7,
    flexDirection: 'row',
    alignItems: 'center',
  },
  roundsBreadcrumbBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  roundsBreadcrumbArrow: {
    fontSize: 18,
    fontWeight: '900',
    color: '#14532D',
  },
  roundsBreadcrumbTxt: {
    fontSize: 14.5,
    fontWeight: '900',
    color: '#14532D',
  },
  roundsHeroCard: {
    position: 'relative',
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: '#86EFAC',
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 10,
    paddingTop: 10,
    paddingBottom: 12,
    gap: 8,
  },
  roundsHeroTopRow: {
    zIndex: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  roundsInstructionPill: {
    zIndex: 2,
    alignSelf: 'center',
    backgroundColor: '#FFFBEB',
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: '#FDE047',
    paddingHorizontal: 14,
    paddingVertical: 5,
    maxWidth: '100%',
  },
  roundsInstructionTxt: {
    fontSize: 12.5,
    fontWeight: '900',
    color: '#713F12',
    textAlign: 'center',
  },
  roundsProgressBarCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    borderWidth: 2,
    borderColor: '#A7F3D0',
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  roundsProgressLabel: {
    fontSize: 13,
    fontWeight: '900',
    color: '#14532D',
    flexShrink: 0,
  },
  roundsTrack: {
    flex: 1,
    height: 11,
    borderRadius: 999,
    backgroundColor: '#CBD5E1',
    overflow: 'hidden',
  },
  roundsFill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: '#16A34A',
  },
  roundsPctTxt: {
    fontSize: 13,
    fontWeight: '900',
    color: '#14532D',
    flexShrink: 0,
  },
  roundsListCol: {
    gap: 10,
  },
  roundCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 20,
    borderWidth: 2.5,
    paddingHorizontal: 10,
    paddingVertical: 10,
    gap: 10,
    shadowColor: '#0F172A',
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  roundThumbFrame: {
    position: 'relative',
    width: 76,
    height: 76,
    borderRadius: 16,
    borderWidth: 2.5,
    backgroundColor: '#FFFFFF',
    padding: 4,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    overflow: 'hidden',
  },
  roundThumbImg: {
    width: '100%',
    height: '100%',
  },
  roundLeafDecor: {
    position: 'absolute',
    left: 2,
    bottom: 1,
    fontSize: 12,
  },
  roundMidCol: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  roundBadgePill: {
    alignSelf: 'flex-start',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 2.5,
  },
  roundBadgeTxt: {
    color: '#FFFFFF',
    fontWeight: '900',
    fontSize: 11,
  },
  roundCardTitle: {
    fontSize: 15.5,
    fontWeight: '900',
    color: '#1E1B4B',
  },
  roundCardTitleCompact: {
    fontSize: 14.5,
  },
  roundCardDesc: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
    lineHeight: 16,
  },
  roundRightCol: {
    alignItems: 'flex-end',
    justifyContent: 'center',
    gap: 4,
    flexShrink: 0,
  },
  completedChip: {
    backgroundColor: '#16A34A',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  completedChipTxt: {
    color: '#FFFFFF',
    fontWeight: '900',
    fontSize: 11.5,
  },
  scoreStarTxt: {
    fontSize: 12.5,
    fontWeight: '900',
    color: '#14532D',
  },
  traceAgainBtn: {
    backgroundColor: '#7C3AED',
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  traceAgainBtnTxt: {
    color: '#FFFFFF',
    fontWeight: '900',
    fontSize: 11.5,
  },
  roundStartBtn: {
    backgroundColor: '#16A34A',
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    minWidth: 86,
    alignItems: 'center',
    elevation: 2,
  },
  roundStartBtnTxt: {
    color: '#FFFFFF',
    fontWeight: '900',
    fontSize: 13.5,
  },
  // ---------------- LEVEL 3: TRACING CANVAS WORKSPACE ----------------
  traceTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    backgroundColor: '#ECFDF5',
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: '#A7F3D0',
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  traceBackBtn: {
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: '#86EFAC',
    paddingHorizontal: 11,
    paddingVertical: 5,
  },
  traceBackTxt: {
    fontSize: 12.5,
    fontWeight: '900',
    color: '#14532D',
  },
  traceRoundChip: {
    backgroundColor: '#15803D',
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 5,
  },
  traceRoundChipTxt: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '900',
  },
  traceAccuracyPill: {
    backgroundColor: '#FEF9C3',
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: '#FACC15',
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  traceAccuracyTxt: {
    fontSize: 12.5,
    fontWeight: '900',
    color: '#854D0E',
  },
  traceMainCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    borderWidth: 2,
    borderColor: '#86EFAC',
    padding: 12,
    gap: 10,
    shadowColor: '#0F172A',
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  traceHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  traceItemHeadline: {
    fontSize: 18,
    fontWeight: '900',
    color: '#14532D',
  },
  traceItemSub: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#475569',
    marginTop: 2,
  },
  speakCircleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#ECFDF5',
    borderWidth: 2,
    borderColor: '#4ADE80',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  controlsBand: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    backgroundColor: '#F0FDF4',
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#BBF7D0',
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  coloursRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  colorDot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  colorDotSelected: {
    borderWidth: 3,
    borderColor: '#0F172A',
    transform: [{ scale: 1.1 }],
  },
  sizeBar: {
    flexDirection: 'row',
    gap: 5,
    flexShrink: 0,
  },
  sizeChip: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sizeChipActive: {
    borderColor: '#16A34A',
    backgroundColor: '#DCFCE7',
  },
  sizeChipTxt: {
    fontSize: 11.5,
    fontWeight: '900',
    color: '#1E293B',
  },
  traceCanvasOuter: {
    position: 'relative',
    borderRadius: 18,
    borderWidth: 2.5,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
    padding: 4,
    gap: 6,
  },
  celebrateStarBadge: {
    backgroundColor: '#ECFDF5',
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#22C55E',
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  celebrateStarTxt: {
    color: '#14532D',
    fontWeight: '900',
    fontSize: 13.5,
    textAlign: 'center',
  },
  warnHintTxt: {
    color: '#B45309',
    fontWeight: '800',
    fontSize: 12.5,
    textAlign: 'center',
    paddingVertical: 4,
  },
  toolsRowFive: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 6,
  },
  toolCardBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: radii.md,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    paddingVertical: 8,
    gap: 2,
  },
  toolCardBtnActive: {
    backgroundColor: '#ECFDF5',
    borderColor: '#16A34A',
  },
  toolCardIcon: {
    fontSize: 16,
  },
  toolCardTxt: {
    fontSize: 11,
    fontWeight: '800',
    color: '#334155',
  },
  toolCardTxtActive: {
    color: '#14532D',
  },
  doneNextWrap: {
    gap: 8,
    marginTop: 2,
  },
  doneNextBtn: {
    backgroundColor: '#16A34A',
    borderRadius: 999,
    paddingVertical: 12,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#86EFAC',
    elevation: 2,
  },
  doneNextTxt: {
    color: '#FFFFFF',
    fontSize: 15.5,
    fontWeight: '900',
  },
  prevNextRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  stepNavBtn: {
    flex: 1,
    backgroundColor: '#F0FDF4',
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: '#86EFAC',
    paddingVertical: 9,
    alignItems: 'center',
  },
  stepNavTxt: {
    fontSize: 12.5,
    fontWeight: '900',
    color: '#14532D',
  },
  // ---------------- SHARED FEEDBACK / LOADING ----------------
  loadingCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 2,
    borderColor: '#BBF7D0',
    padding: 28,
    alignItems: 'center',
    gap: 10,
  },
  loadingTxt: {
    fontSize: 14,
    fontWeight: '800',
    color: '#166534',
  },
  errTxt: {
    fontSize: 14,
    fontWeight: '800',
    color: '#B91C1C',
    textAlign: 'center',
  },
  retryBtn: {
    backgroundColor: '#16A34A',
    borderRadius: 999,
    paddingHorizontal: 18,
    paddingVertical: 9,
  },
  retryBtnTxt: {
    color: '#FFFFFF',
    fontWeight: '900',
    fontSize: 13.5,
  },
});
