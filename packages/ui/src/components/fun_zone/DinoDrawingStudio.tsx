import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useResponsive } from '../../hooks/useResponsive';
import { useLanguage } from '../../theme/LanguageContext';
import { useStudentAuth } from '../../theme/StudentAuthContext';
import { radii } from '../../theme/tokens';
import { getColouringTemplateUri } from './FunZoneArtAssets';
import { FunZoneMascot, WoodenTitleBoard } from './FunZoneShared';

export interface DinoDrawingStudioProps {
  apiUrl: string;
  onCoinsChanged?: () => void;
  onInteractionLockChange?: (locked: boolean) => void;
}

type StudioMode = 'free' | 'colouring' | 'lesson';
type ToolKind = 'pencil' | 'brush' | 'eraser' | 'fill';

interface DrawingTemplateItem {
  id: number;
  code: string;
  mode: string;
  category: string;
  title: string;
  tamil_title: string;
  description: string;
  svg_paths_json: Record<string, any>;
  image_url?: string | null;
  completed?: boolean;
}

interface SavedArtworkItem {
  id: number;
  title: string;
  mode: string;
  template_code?: string | null;
  canvas_data: string;
  thumbnail_url: string;
  updated_at: string;
}

const TEMPLATE_CATEGORIES: { key: string; icon: string; en: string; ta: string }[] = [
  { key: 'animals', icon: '🐾', en: 'Animals', ta: 'விலங்குகள்' },
  { key: 'fruits', icon: '🍎', en: 'Fruits', ta: 'பழங்கள்' },
  { key: 'vehicles', icon: '🚗', en: 'Vehicles', ta: 'வாகனங்கள்' },
  { key: 'nature', icon: '🌳', en: 'Nature', ta: 'இயற்கை' },
  { key: 'dinosaurs', icon: '🦖', en: 'Dinosaurs', ta: 'டைனோசர்கள்' },
  { key: 'birds', icon: '🐦', en: 'Birds', ta: 'பறவைகள்' },
  { key: 'flowers', icon: '🌸', en: 'Flowers', ta: 'மலர்கள்' },
  { key: 'shapes', icon: '🔺', en: 'Shapes', ta: 'வடிவங்கள்' },
  { key: 'alphabets', icon: '🅰️', en: 'Alphabets', ta: 'எழுத்துகள்' },
  { key: 'numbers', icon: '🔢', en: 'Numbers', ta: 'எண்கள்' },
];

const PALETTE_COLOURS = [
  '#EF4444',
  '#F97316',
  '#FACC15',
  '#84CC16',
  '#16A34A',
  '#3B82F6',
  '#9333EA',
  '#EC4899',
  '#92400E',
  '#111827',
  '#FFFFFF',
];

const CANVAS_W = 720;
const CANVAS_H = 500;

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const n = parseInt(full, 16) || 0;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function DinoDrawingStudio({
  apiUrl,
  onCoinsChanged,
  onInteractionLockChange,
}: DinoDrawingStudioProps) {
  const { width } = useResponsive();
  const { t } = useLanguage();
  const { sessionToken, handleUnauthorized, refreshProfile } = useStudentAuth();

  const isDesktop = width >= 980;
  const isCompact = width < 680;

  const [mode, setMode] = useState<StudioMode>('colouring');
  const [selectedCat, setSelectedCat] = useState<string>('animals');
  const [templates, setTemplates] = useState<DrawingTemplateItem[]>([]);
  const [lessons, setLessons] = useState<DrawingTemplateItem[]>([]);
  const [artworks, setArtworks] = useState<SavedArtworkItem[]>([]);
  const [loadingCatalog, setLoadingCatalog] = useState(false);
  const [canvasZoomed, setCanvasZoomed] = useState(false);

  const [activeTemplate, setActiveTemplate] = useState<DrawingTemplateItem | null>(null);
  const [activeLesson, setActiveLesson] = useState<DrawingTemplateItem | null>(null);
  const [lessonStepIdx, setLessonStepIdx] = useState(0);

  const [activeTool, setActiveTool] = useState<ToolKind>('pencil');
  const [brushColour, setBrushColour] = useState<string>('#EF4444');
  const [brushSize, setBrushSize] = useState<number>(8);

  const [editingArtworkId, setEditingArtworkId] = useState<number | null>(null);
  const [showGalleryModal, setShowGalleryModal] = useState(false);
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [confirmClearModal, setConfirmClearModal] = useState(false);
  const [confirmDeleteArtId, setConfirmDeleteArtId] = useState<number | null>(null);
  const [artworkTitle, setArtworkTitle] = useState('');
  const [savingArt, setSavingArt] = useState(false);
  const [feedbackBanner, setFeedbackBanner] = useState<string | null>(null);

  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);
  const [isDirty, setIsDirty] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const templateCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const catScrollRef = useRef<any>(null);
  const isDrawingRef = useRef(false);
  const lastPtRef = useRef<{ x: number; y: number } | null>(null);
  const historyRef = useRef<ImageData[]>([]);
  const historyIdxRef = useRef<number>(-1);

  const loadCatalog = useCallback(async () => {
    if (!sessionToken) return;
    setLoadingCatalog((prev) => templates.length === 0 ? true : prev);
    try {
      const res = await fetch(`${apiUrl}/student/fun-zone/drawing/catalog`, {
        headers: { Authorization: `Bearer ${sessionToken}` },
      });
      if (res.status === 401) {
        handleUnauthorized();
        return;
      }
      if (res.ok) {
        const body = await res.json();
        const tpls: DrawingTemplateItem[] = body.templates || [];
        setTemplates(tpls);
        setLessons(body.lessons || []);
        setArtworks(body.artworks || []);
        const preferred = tpls.find((tp) => tp.category === 'animals') || tpls[0] || null;
        setActiveTemplate((prev) => prev || preferred);
        setActiveLesson((prev) => prev || (body.lessons?.[0] ?? null));
      }
    } finally {
      setLoadingCatalog(false);
    }
  }, [apiUrl, sessionToken, handleUnauthorized]);

  useEffect(() => {
    void loadCatalog();
  }, [loadCatalog]);

  const syncHistoryFlags = useCallback(() => {
    setCanUndo(historyIdxRef.current > 0);
    setCanRedo(historyIdxRef.current >= 0 && historyIdxRef.current < historyRef.current.length - 1);
  }, []);

  const pushSnapshot = useCallback(() => {
    const cvs = canvasRef.current;
    if (!cvs) return;
    const ctx = cvs.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    const snap = ctx.getImageData(0, 0, CANVAS_W, CANVAS_H);
    const trimmed = historyRef.current.slice(0, historyIdxRef.current + 1);
    trimmed.push(snap);
    if (trimmed.length > 25) trimmed.shift();
    historyRef.current = trimmed;
    historyIdxRef.current = trimmed.length - 1;
    syncHistoryFlags();
  }, [syncHistoryFlags]);

  const resetBlankCanvas = useCallback(() => {
    const cvs = canvasRef.current;
    if (!cvs) return;
    const ctx = cvs.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    // Student layer stays transparent above white paper backing so Eraser only removes student strokes
    ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
    historyRef.current = [];
    historyIdxRef.current = -1;
    pushSnapshot();
    setIsDirty(false);
  }, [pushSnapshot]);

  const drawImageSrcToCanvas = useCallback(
    (src: string, markClean: boolean = true) => {
      const tCvs = templateCanvasRef.current;
      const tCtx = tCvs?.getContext('2d', { willReadFrequently: true });
      if (!tCvs || !tCtx) {
        resetBlankCanvas();
        return;
      }
      tCtx.clearRect(0, 0, CANVAS_W, CANVAS_H);
      const ImgCtor = globalThis.Image;
      if (!ImgCtor) {
        resetBlankCanvas();
        return;
      }
      const img = new ImgCtor();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        tCtx.clearRect(0, 0, CANVAS_W, CANVAS_H);
        const scale = Math.min(CANVAS_W / img.width, CANVAS_H / img.height);
        const w = img.width * scale;
        const h = img.height * scale;
        tCtx.drawImage(img, (CANVAS_W - w) / 2, (CANVAS_H - h) / 2, w, h);
        // Strip near-white background from immutable template layer so student fills shine underneath cleanly
        const tData = tCtx.getImageData(0, 0, CANVAS_W, CANVAS_H);
        const px = tData.data;
        for (let i = 0; i < px.length; i += 4) {
          if (px[i + 3] > 0 && px[i] > 232 && px[i + 1] > 232 && px[i + 2] > 232) {
            px[i + 3] = 0;
          }
        }
        tCtx.putImageData(tData, 0, 0);
        if (markClean) resetBlankCanvas();
      };
      img.src = src;
    },
    [resetBlankCanvas]
  );

  const drawArtworkToStudentCanvas = useCallback(
    (artDataUri: string, tplCode?: string | null) => {
      const sCvs = canvasRef.current;
      const sCtx = sCvs?.getContext('2d', { willReadFrequently: true });
      const ImgCtor = globalThis.Image;
      if (!sCvs || !sCtx || !ImgCtor) return;

      const matchedTpl = tplCode ? templates.find((tp) => tp.code === tplCode) : null;
      if (matchedTpl) {
        setMode('colouring');
        setSelectedCat(matchedTpl.category);
        setActiveTemplate(matchedTpl);
        const tplSrc = matchedTpl.image_url
          ? `${apiUrl}${matchedTpl.image_url}`
          : getColouringTemplateUri(String(matchedTpl.svg_paths_json?.template_key || 'dino_happy'));
        drawImageSrcToCanvas(tplSrc, false);
      } else {
        templateCanvasRef.current?.getContext('2d')?.clearRect(0, 0, CANVAS_W, CANVAS_H);
      }

      const img = new ImgCtor();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        sCtx.clearRect(0, 0, CANVAS_W, CANVAS_H);
        sCtx.drawImage(img, 0, 0, CANVAS_W, CANVAS_H);
        historyRef.current = [];
        historyIdxRef.current = -1;
        pushSnapshot();
        setIsDirty(false);
      };
      img.src = artDataUri;
    },
    [templates, apiUrl, drawImageSrcToCanvas, pushSnapshot]
  );

  // Load selected mode/template onto immutable guide layer & clear student layer
  useEffect(() => {
    if (Platform.OS !== 'web' || editingArtworkId !== null) return;
    if (mode === 'free') {
      const tCtx = templateCanvasRef.current?.getContext('2d', { willReadFrequently: true });
      tCtx?.clearRect(0, 0, CANVAS_W, CANVAS_H);
      resetBlankCanvas();
    } else if (mode === 'colouring' && activeTemplate) {
      const src = activeTemplate.image_url
        ? `${apiUrl}${activeTemplate.image_url}`
        : getColouringTemplateUri(String(activeTemplate.svg_paths_json?.template_key || 'dino_happy'));
      drawImageSrcToCanvas(src, true);
    } else if (mode === 'lesson' && activeLesson) {
      const tCtx = templateCanvasRef.current?.getContext('2d', { willReadFrequently: true });
      tCtx?.clearRect(0, 0, CANVAS_W, CANVAS_H);
      resetBlankCanvas();
    }
  }, [mode, activeTemplate, activeLesson, editingArtworkId, apiUrl, resetBlankCanvas, drawImageSrcToCanvas]);

  const floodFillAt = useCallback(
    (startX: number, startY: number, fillHex: string) => {
      const cvs = canvasRef.current;
      if (!cvs) return;
      const ctx = cvs.getContext('2d', { willReadFrequently: true });
      if (!ctx) return;

      const x0 = Math.max(0, Math.min(CANVAS_W - 1, Math.floor(startX)));
      const y0 = Math.max(0, Math.min(CANVAS_H - 1, Math.floor(startY)));
      const imgData = ctx.getImageData(0, 0, CANVAS_W, CANVAS_H);
      const data = imgData.data;

      const tCtx = templateCanvasRef.current?.getContext('2d', { willReadFrequently: true });
      const tData = tCtx ? tCtx.getImageData(0, 0, CANVAS_W, CANVAS_H).data : null;

      const sampleColor = (pIdx: number): [number, number, number] => {
        const dIdx = pIdx * 4;
        if (tData && tData[dIdx + 3] > 60) {
          return [tData[dIdx], tData[dIdx + 1], tData[dIdx + 2]];
        }
        if (data[dIdx + 3] > 20) {
          return [data[dIdx], data[dIdx + 1], data[dIdx + 2]];
        }
        return [255, 255, 255];
      };

      const startPIdx = y0 * CANVAS_W + x0;
      const [tr, tg, tb] = sampleColor(startPIdx);
      const [fr, fg, fb] = hexToRgb(fillHex);

      // Do not fill directly onto immutable black outline or identical existing colour
      if (tData && tData[startPIdx * 4 + 3] > 60 && tr < 85 && tg < 85 && tb < 85) return;
      if (Math.abs(tr - fr) < 8 && Math.abs(tg - fg) < 8 && Math.abs(tb - fb) < 8) return;

      const visited = new Uint8Array(CANVAS_W * CANVAS_H);
      const stack: number[] = [x0, y0];
      const tol = 58;

      while (stack.length > 0) {
        const py = stack.pop()!;
        const px = stack.pop()!;
        const pIdx = py * CANVAS_W + px;
        if (visited[pIdx]) continue;
        if (tData && tData[pIdx * 4 + 3] > 70) continue;

        const [cr, cg, cb] = sampleColor(pIdx);
        if (Math.abs(cr - tr) > tol || Math.abs(cg - tg) > tol || Math.abs(cb - tb) > tol) continue;

        const dIdx = pIdx * 4;
        visited[pIdx] = 1;
        data[dIdx] = fr;
        data[dIdx + 1] = fg;
        data[dIdx + 2] = fb;
        data[dIdx + 3] = 255;

        if (px > 0) stack.push(px - 1, py);
        if (px < CANVAS_W - 1) stack.push(px + 1, py);
        if (py > 0) stack.push(px, py - 1);
        if (py < CANVAS_H - 1) stack.push(px, py + 1);
      }

      ctx.putImageData(imgData, 0, 0);
      pushSnapshot();
      setIsDirty(true);
    },
    [pushSnapshot]
  );

  const canvasCoordsFromEvent = (ev: any): { x: number; y: number } => {
    const cvs = canvasRef.current;
    if (!cvs) return { x: 0, y: 0 };
    const rect = cvs.getBoundingClientRect();
    return {
      x: ((ev.clientX - rect.left) / Math.max(1, rect.width)) * CANVAS_W,
      y: ((ev.clientY - rect.top) / Math.max(1, rect.height)) * CANVAS_H,
    };
  };

  const onCanvasPointerDown = (ev: any) => {
    ev.preventDefault?.();
    ev.stopPropagation?.();
    onInteractionLockChange?.(true);
    const cvs = canvasRef.current;
    if (!cvs) return;
    cvs.setPointerCapture?.(ev.pointerId);
    const pt = canvasCoordsFromEvent(ev);

    if (activeTool === 'fill') {
      floodFillAt(pt.x, pt.y, brushColour);
      return;
    }

    isDrawingRef.current = true;
    lastPtRef.current = pt;

    const ctx = cvs.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    ctx.save();
    ctx.globalCompositeOperation = activeTool === 'eraser' ? 'destination-out' : 'source-over';
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, Math.max(1, (activeTool === 'eraser' ? brushSize * 1.15 : activeTool === 'brush' ? brushSize * 1.45 : brushSize) / 2), 0, Math.PI * 2);
    ctx.fillStyle = activeTool === 'eraser' ? 'rgba(0,0,0,1)' : brushColour;
    ctx.globalAlpha = activeTool === 'brush' ? 0.85 : 1.0;
    ctx.fill();
    ctx.restore();
    setIsDirty(true);
  };

  const onCanvasPointerMove = (ev: any) => {
    if (!isDrawingRef.current || activeTool === 'fill') return;
    ev.preventDefault?.();
    const cvs = canvasRef.current;
    const prev = lastPtRef.current;
    if (!cvs || !prev) return;
    const ctx = cvs.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    const pt = canvasCoordsFromEvent(ev);
    ctx.save();
    ctx.globalCompositeOperation = activeTool === 'eraser' ? 'destination-out' : 'source-over';
    ctx.beginPath();
    ctx.moveTo(prev.x, prev.y);
    ctx.lineTo(pt.x, pt.y);
    ctx.strokeStyle = activeTool === 'eraser' ? 'rgba(0,0,0,1)' : brushColour;
    ctx.lineWidth =
      activeTool === 'brush'
        ? brushSize * 1.85
        : activeTool === 'eraser'
          ? brushSize * 2.2
          : Math.max(2, brushSize * 0.85);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.globalAlpha = activeTool === 'brush' ? 0.65 : 1.0;
    ctx.stroke();
    ctx.restore();
    lastPtRef.current = pt;
  };

  const onCanvasPointerUp = (ev: any) => {
    onInteractionLockChange?.(false);
    if (!isDrawingRef.current) return;
    ev.preventDefault?.();
    isDrawingRef.current = false;
    lastPtRef.current = null;
    pushSnapshot();
  };

  const handleUndo = () => {
    if (historyIdxRef.current <= 0) return;
    const cvs = canvasRef.current;
    const ctx = cvs?.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    historyIdxRef.current -= 1;
    ctx.putImageData(historyRef.current[historyIdxRef.current], 0, 0);
    syncHistoryFlags();
  };

  const handleRedo = () => {
    if (historyIdxRef.current >= historyRef.current.length - 1) return;
    const cvs = canvasRef.current;
    const ctx = cvs?.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    historyIdxRef.current += 1;
    ctx.putImageData(historyRef.current[historyIdxRef.current], 0, 0);
    syncHistoryFlags();
  };

  const executeConfirmedClear = () => {
    setConfirmClearModal(false);
    setEditingArtworkId(null);
    // Clear removes ONLY student-created strokes/colours while preserving original template layer
    resetBlankCanvas();
  };

  const handleSaveDrawing = async () => {
    if (!sessionToken || savingArt) return;
    const cvs = canvasRef.current;
    if (!cvs) return;
    const titleToSave =
      artworkTitle.trim() ||
      (mode === 'colouring' && activeTemplate
        ? activeTemplate.title
        : mode === 'lesson' && activeLesson
          ? activeLesson.title
          : 'My Dino Artwork');

    setSavingArt(true);
    try {
      const comp = typeof document !== 'undefined' ? document.createElement('canvas') : null;
      let dataUrl = cvs.toDataURL('image/png');
      if (comp) {
        comp.width = CANVAS_W;
        comp.height = CANVAS_H;
        const cctx = comp.getContext('2d');
        if (cctx) {
          cctx.fillStyle = '#FFFFFF';
          cctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
          cctx.drawImage(cvs, 0, 0);
          if (templateCanvasRef.current && mode === 'colouring') {
            cctx.drawImage(templateCanvasRef.current, 0, 0);
          }
          dataUrl = comp.toDataURL('image/png');
        }
      }
      const res = await fetch(`${apiUrl}/student/fun-zone/drawing/artworks`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${sessionToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          artwork_id: editingArtworkId,
          title: titleToSave,
          mode,
          template_code: activeTemplate?.code ?? activeLesson?.code ?? null,
          canvas_data: dataUrl,
          thumbnail_url: dataUrl,
        }),
      });
      if (res.ok) {
        const body = await res.json();
        setEditingArtworkId(body.artwork.id);
        setShowSaveModal(false);
        setIsDirty(false);
        setFeedbackBanner(body.reward?.message || t('Saved to My Art Gallery!', 'ஓவியம் சேமிக்கப்பட்டது!'));
        await loadCatalog();
        await refreshProfile(apiUrl);
        onCoinsChanged?.();
      }
    } finally {
      setSavingArt(false);
    }
  };

  const handleFinishLesson = async () => {
    if (!sessionToken || !activeLesson) return;
    const res = await fetch(
      `${apiUrl}/student/fun-zone/drawing/lessons/${activeLesson.code}/complete`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${sessionToken}` },
      }
    );
    if (res.ok) {
      const body = await res.json();
      setFeedbackBanner(body.message);
      await loadCatalog();
      await refreshProfile(apiUrl);
      onCoinsChanged?.();
    }
  };

  const handleDeleteArtwork = async (artId: number) => {
    if (!sessionToken) return;
    const res = await fetch(`${apiUrl}/student/fun-zone/drawing/artworks/${artId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${sessionToken}` },
    });
    if (res.ok) {
      if (editingArtworkId === artId) setEditingArtworkId(null);
      setConfirmDeleteArtId(null);
      await loadCatalog();
    }
  };

  const filteredTemplates = useMemo(
    () => templates.filter((tpl) => tpl.category === selectedCat),
    [templates, selectedCat]
  );

  const lessonSteps: { step: number; en: string; ta: string; part: string }[] = useMemo(
    () => (Array.isArray(activeLesson?.svg_paths_json?.steps) ? activeLesson!.svg_paths_json.steps : []),
    [activeLesson]
  );

  const currentLessonStep = lessonSteps[lessonStepIdx] || null;
  const lessonGuideUri = useMemo(() => {
    if (mode !== 'lesson' || !activeLesson) return null;
    return getColouringTemplateUri(String(activeLesson.svg_paths_json?.template_key || 'fruit_apple'));
  }, [mode, activeLesson]);

  return (
    <View style={styles.root}>
      {/* COMPACT WOODEN HEADER BAR MATCHING REFERENCE IMAGE 2 */}
      <View style={styles.topCompactHeader}>
        <FunZoneMascot activity="painting" size={isCompact ? 46 : 62} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <WoodenTitleBoard
            title={`🎨 ${t('Drawing & Colouring', 'வரைதல் & வண்ணம் தீட்டுதல்')}`}
            compact
          />
        </View>
      </View>

      {/* 3-TAB MODE SWITCHER: Free Drawing | Colouring Book | Learn to Draw */}
      <View style={styles.modesRow}>
        {(
          [
            { key: 'free', icon: '✏️', en: 'Free Drawing', ta: 'சுய வரைதல்' },
            { key: 'colouring', icon: '📖', en: 'Colouring Book', ta: 'வண்ணப் புத்தகம்' },
            { key: 'lesson', icon: '🔗', en: 'Learn to Draw', ta: 'வரையக் கற்றுக்கொள்' },
          ] as const
        ).map((m) => {
          const active = mode === m.key;
          return (
            <Pressable
              key={m.key}
              accessibilityRole="button"
              onPress={() => {
                setEditingArtworkId(null);
                setMode(m.key);
              }}
              style={({ pressed }) => [
                styles.modePill,
                active && styles.modePillActive,
                pressed && { opacity: 0.88 },
              ]}
            >
              <Text numberOfLines={1} style={[styles.modePillTxt, active && styles.modePillTxtActive]}>
                {m.icon} {t(m.en, m.ta)}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* HORIZONTAL CATEGORY RAIL WITH < > ARROWS */}
      <View style={styles.catStripShell}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Scroll categories left"
          onPress={() => catScrollRef.current?.scrollTo({ x: 0, animated: true })}
          style={styles.catArrowBtn}
        >
          <Text style={styles.catArrowTxt}>‹</Text>
        </Pressable>
        <ScrollView
          ref={catScrollRef}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.catListRow}
          style={{ flex: 1, minWidth: 0 }}
        >
          {TEMPLATE_CATEGORIES.map((cat) => {
            const active = selectedCat === cat.key;
            return (
              <Pressable
                key={cat.key}
                accessibilityRole="button"
                onPress={() => {
                  setSelectedCat(cat.key);
                  setEditingArtworkId(null);
                  if (mode === 'free') setMode('colouring');
                  const first = templates.find((tp) => tp.category === cat.key);
                  if (first) setActiveTemplate(first);
                }}
                style={[styles.catChipCard, active && styles.catChipCardActive]}
              >
                <Text style={styles.catChipIcon}>{cat.icon}</Text>
                <Text numberOfLines={1} style={[styles.catChipTxt, active && styles.catChipTxtActive]}>
                  {t(cat.en, cat.ta)}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Scroll categories right"
          onPress={() => catScrollRef.current?.scrollToEnd({ animated: true })}
          style={styles.catArrowBtn}
        >
          <Text style={styles.catArrowTxt}>›</Text>
        </Pressable>
      </View>

      {/* COMPACT COLOURING TEMPLATE PICKER WHEN IN COLOURING MODE */}
      {mode === 'colouring' && filteredTemplates.length > 1 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.subTemplateRow}>
          {filteredTemplates.map((tpl) => {
            const selected = activeTemplate?.code === tpl.code;
            const thumbSrc = tpl.image_url
              ? `${apiUrl}${tpl.image_url}`
              : getColouringTemplateUri(String(tpl.svg_paths_json?.template_key || 'dino_happy'));
            return (
              <Pressable
                key={tpl.code}
                accessibilityRole="button"
                onPress={() => {
                  setEditingArtworkId(null);
                  setActiveTemplate(tpl);
                }}
                style={[styles.thumbBox, selected && styles.thumbBoxActive]}
              >
                <Image source={{ uri: thumbSrc }} style={styles.thumbImg} resizeMode="contain" />
                <Text numberOfLines={1} style={styles.thumbLbl}>
                  {t(tpl.title, tpl.tamil_title || tpl.title)}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      ) : null}

      {feedbackBanner ? (
        <View style={styles.feedbackBar}>
          <Text style={styles.feedbackTxt}>🎉 {feedbackBanner}</Text>
          <Pressable accessibilityRole="button" onPress={() => setFeedbackBanner(null)}>
            <Text style={styles.feedbackDismiss}>✕</Text>
          </Pressable>
        </View>
      ) : null}

      {/* LEARN TO DRAW STEP GUIDE BAR */}
      {mode === 'lesson' && activeLesson ? (
        <View style={styles.lessonGuideBar}>
          <View style={styles.lessonSelectRow}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
              {lessons.map((l) => (
                <Pressable
                  key={l.code}
                  accessibilityRole="button"
                  onPress={() => {
                    setActiveLesson(l);
                    setLessonStepIdx(0);
                    setEditingArtworkId(null);
                  }}
                  style={[
                    styles.lessonChip,
                    activeLesson.code === l.code && styles.lessonChipActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.lessonChipTxt,
                      activeLesson.code === l.code && styles.lessonChipTxtActive,
                    ]}
                  >
                    {l.completed ? '✓ ' : ''}{t(l.title, l.tamil_title || l.title)}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>

          {currentLessonStep ? (
            <View style={styles.stepInstructRow}>
              <Text style={styles.stepInstructTxt}>
                {t(`Step ${lessonStepIdx + 1}/${lessonSteps.length}: `, `படி ${lessonStepIdx + 1}/${lessonSteps.length}: `)}
                {t(currentLessonStep.en, currentLessonStep.ta)}
              </Text>
              <View style={styles.stepBtns}>
                <Pressable
                  accessibilityRole="button"
                  disabled={lessonStepIdx === 0}
                  onPress={() => setLessonStepIdx((i) => Math.max(0, i - 1))}
                  style={[styles.stepNavBtn, lessonStepIdx === 0 && { opacity: 0.45 }]}
                >
                  <Text style={styles.stepNavTxt}>◀ {t('Prev', 'முந்தைய')}</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  onPress={executeConfirmedClear}
                  style={styles.stepNavBtn}
                >
                  <Text style={styles.stepNavTxt}>↻ {t('Retry', 'மீண்டும்')}</Text>
                </Pressable>
                {lessonStepIdx < lessonSteps.length - 1 ? (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => setLessonStepIdx((i) => Math.min(lessonSteps.length - 1, i + 1))}
                    style={[styles.stepNavBtn, styles.stepNextBtn]}
                  >
                    <Text style={styles.stepNextTxt}>{t('Next', 'அடுத்து')} ▶</Text>
                  </Pressable>
                ) : (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => void handleFinishLesson()}
                    style={[styles.stepNavBtn, styles.stepFinishBtn]}
                  >
                    <Text style={styles.stepNextTxt}>✓ {t('Finish', 'முடிந்தது')}</Text>
                  </Pressable>
                )}
              </View>
            </View>
          ) : null}
        </View>
      ) : null}

      {/* PRIMARY DRAWING CANVAS (FULL-WIDTH / PROMINENT FOCUS MATCHING REFERENCE 2) */}
      <View style={[styles.canvasFrame, canvasZoomed && styles.canvasFrameZoomed]}>
        {loadingCatalog ? <ActivityIndicator size="large" color="#16A34A" /> : null}
        {Platform.OS === 'web' ? (
          <View style={styles.webCanvasContainer}>
            {mode === 'lesson' && lessonGuideUri ? (
              <Image
                source={{ uri: lessonGuideUri }}
                style={styles.lessonTraceGhost}
                resizeMode="contain"
              />
            ) : null}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={canvasZoomed ? t('Normal canvas size', 'சாதாரண அளவு') : t('Expand canvas', 'பெரிதாக்கு')}
              onPress={() => setCanvasZoomed((z) => !z)}
              style={styles.canvasZoomBtn}
            >
              <Text style={styles.canvasZoomTxt}>{canvasZoomed ? '🔍−' : '🔍+'}</Text>
            </Pressable>
            <View
              style={{
                position: 'relative',
                width: '100%',
                backgroundColor: '#FFFFFF',
                borderRadius: 14,
                overflow: 'hidden',
                overscrollBehavior: 'none',
                touchAction: 'none',
              } as any}
            >
              <canvas
                ref={canvasRef}
                width={CANVAS_W}
                height={CANVAS_H}
                aria-label="Dino Drawing Canvas"
                onPointerDown={onCanvasPointerDown}
                onPointerMove={onCanvasPointerMove}
                onPointerUp={onCanvasPointerUp}
                onPointerCancel={onCanvasPointerUp}
                onPointerLeave={onCanvasPointerUp}
                style={{
                  width: '100%',
                  height: 'auto',
                  aspectRatio: '720 / 500',
                  borderRadius: 14,
                  touchAction: 'none',
                  cursor: activeTool === 'fill' ? 'cell' : 'crosshair',
                  display: 'block',
                  backgroundColor: 'transparent',
                  position: 'relative',
                  zIndex: 1,
                }}
              />
              <canvas
                ref={templateCanvasRef}
                width={CANVAS_W}
                height={CANVAS_H}
                aria-label="Immutable Drawing Template Layer"
                style={{
                  position: 'absolute',
                  inset: 0,
                  width: '100%',
                  height: '100%',
                  pointerEvents: 'none',
                  zIndex: 2,
                }}
              />
            </View>
          </View>
        ) : (
          <Text style={styles.nativeFallbackTxt}>
            {t('Interactive canvas drawing runs in web & touch browsers.', 'வரைதல் தளம் உலாவியில் செயல்படும்.')}
          </Text>
        )}
      </View>

      {/* COLOUR PALETTE DOTS STRIP + BRUSH SIZE */}
      <View style={styles.paletteStripCard}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.swatchesRow}>
          {PALETTE_COLOURS.map((hex) => {
            const selected = brushColour.toUpperCase() === hex && activeTool !== 'eraser';
            return (
              <Pressable
                key={hex}
                accessibilityRole="button"
                accessibilityLabel={`Colour ${hex}`}
                onPress={() => {
                  setBrushColour(hex);
                  if (activeTool === 'eraser') setActiveTool('pencil');
                }}
                style={[
                  styles.swatchCircle,
                  { backgroundColor: hex },
                  hex === '#FFFFFF' && { borderColor: '#CBD5E1', borderWidth: 1.5 },
                  selected && styles.swatchSelected,
                ]}
              >
                {selected ? (
                  <Text style={[styles.swatchCheck, { color: hex === '#FFFFFF' || hex === '#FACC15' ? '#0F172A' : '#FFFFFF' }]}>
                    ✓
                  </Text>
                ) : null}
              </Pressable>
            );
          })}
          {Platform.OS === 'web' ? (
            <input
              type="color"
              aria-label="Custom colour picker"
              value={brushColour}
              onChange={(e: any) => {
                setBrushColour(e.target.value);
                if (activeTool === 'eraser') setActiveTool('pencil');
              }}
              style={{
                width: 28,
                height: 28,
                borderRadius: 999,
                border: '2px solid #CBD5E1',
                cursor: 'pointer',
                padding: 0,
                flexShrink: 0,
              }}
            />
          ) : null}
        </ScrollView>
        <View style={styles.brushDotsRow}>
          {[4, 10, 18].map((sz, idx) => (
            <Pressable
              key={sz}
              accessibilityRole="button"
              accessibilityLabel={`Brush size ${idx === 0 ? 'S' : idx === 1 ? 'M' : 'L'}`}
              onPress={() => setBrushSize(sz)}
              style={[styles.sizeDotBtn, brushSize === sz && styles.sizeDotBtnActive]}
            >
              <View
                style={{
                  width: 6 + idx * 4,
                  height: 6 + idx * 4,
                  borderRadius: 999,
                  backgroundColor: activeTool === 'eraser' ? '#64748B' : brushColour === '#FFFFFF' ? '#475569' : brushColour,
                }}
              />
            </Pressable>
          ))}
        </View>
      </View>

      {/* COMPACT TOOLS & UNDO/REDO/CLEAR BAR MATCHING REFERENCE 2 */}
      <View style={styles.toolsBarRow}>
        {(
          [
            { key: 'pencil', icon: '✏️', en: 'Pencil', ta: 'பென்சில்' },
            { key: 'brush', icon: '🖌️', en: 'Brush', ta: 'தூரிகை' },
            { key: 'eraser', icon: '🧼', en: 'Eraser', ta: 'அழி' },
            { key: 'fill', icon: '🪣', en: 'Fill', ta: 'நிரப்பு' },
          ] as const
        ).map((tool) => {
          const active = activeTool === tool.key;
          return (
            <Pressable
              key={tool.key}
              accessibilityRole="button"
              onPress={() => setActiveTool(tool.key)}
              style={[styles.toolChipBtn, active && styles.toolChipBtnActive]}
            >
              <Text style={styles.toolChipIcon}>{tool.icon}</Text>
              <Text numberOfLines={1} style={[styles.toolChipTxt, active && styles.toolChipTxtActive]}>
                {t(tool.en, tool.ta)}
              </Text>
            </Pressable>
          );
        })}

        <Pressable
          accessibilityRole="button"
          disabled={!canUndo}
          onPress={handleUndo}
          style={[styles.toolChipBtn, !canUndo && { opacity: 0.45 }]}
        >
          <Text style={styles.toolChipIcon}>↩️</Text>
          <Text style={styles.toolChipTxt}>{t('Undo', 'பின்')}</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          disabled={!canRedo}
          onPress={handleRedo}
          style={[styles.toolChipBtn, !canRedo && { opacity: 0.45 }]}
        >
          <Text style={styles.toolChipIcon}>↪️</Text>
          <Text style={styles.toolChipTxt}>{t('Redo', 'முன்')}</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            if (isDirty) setConfirmClearModal(true);
            else executeConfirmedClear();
          }}
          style={[styles.toolChipBtn, styles.clearChipBtn]}
        >
          <Text style={styles.toolChipIcon}>🗑️</Text>
          <Text style={[styles.toolChipTxt, { color: '#BE123C' }]}>{t('Clear', 'அழி')}</Text>
        </Pressable>
      </View>

      {/* BOTTOM ACTION BUTTONS: SAVE DRAWING | MY ART GALLERY */}
      <View style={styles.bottomCtaRow}>
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            setArtworkTitle(
              activeTemplate && mode === 'colouring'
                ? activeTemplate.title
                : activeLesson && mode === 'lesson'
                  ? activeLesson.title
                  : 'My Dino Art'
            );
            setShowSaveModal(true);
          }}
          style={styles.saveDrawingBtn}
        >
          <Text style={styles.saveDrawingTxt}>💾 {t('Save Drawing', 'ஓவியத்தைச் சேமி')}</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={() => setShowGalleryModal((v) => !v)}
          style={styles.galleryToggleBtn}
        >
          <Text style={styles.galleryToggleTxt}>
            🖼️ {t(`My Art Gallery (${artworks.length})`, `ஓவியக் கூடம் (${artworks.length})`)}
          </Text>
        </Pressable>
      </View>

      {/* INLINE CONFIRM CLEAR BANNER */}
      {confirmClearModal ? (
        <View style={styles.confirmOverlayCard}>
          <Text style={styles.confirmTitle}>
            {t('Clear your unsaved artwork on the canvas?', 'தற்போதைய ஓவியத்தை அழிக்கவா?')}
          </Text>
          <View style={styles.confirmRow}>
            <Pressable accessibilityRole="button" onPress={() => setConfirmClearModal(false)} style={styles.cancelBtn}>
              <Text style={styles.cancelTxt}>{t('Keep Drawing', 'தொடர்க')}</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={executeConfirmedClear} style={styles.dangerBtn}>
              <Text style={styles.dangerTxt}>{t('Yes, Clear', 'ஆம், அழி')}</Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      {/* SAVE DRAWING MODAL PANEL */}
      {showSaveModal ? (
        <View style={styles.confirmOverlayCard}>
          <Text style={styles.confirmTitle}>🎨 {t('Save Your Artwork to My Art Gallery', 'ஓவியத்தைச் சேமிக்கவும்')}</Text>
          <TextInput
            value={artworkTitle}
            onChangeText={setArtworkTitle}
            placeholder={t('Enter artwork title...', 'ஓவியத்தின் தலைப்பு...')}
            style={styles.titleInput}
          />
          <View style={styles.confirmRow}>
            <Pressable accessibilityRole="button" onPress={() => setShowSaveModal(false)} style={styles.cancelBtn}>
              <Text style={styles.cancelTxt}>{t('Cancel', 'ரத்து')}</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              disabled={savingArt}
              onPress={() => void handleSaveDrawing()}
              style={styles.okGreenBtn}
            >
              <Text style={styles.okGreenTxt}>
                {savingArt ? t('Saving...', 'சேமிக்கிறது...') : t('Confirm Save', 'சேமி')}
              </Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      {/* MY ART GALLERY SECTION */}
      {showGalleryModal ? (
        <View style={styles.galleryPanel}>
          <View style={styles.galleryHead}>
            <Text style={styles.galleryHeadTitle}>
              🖼️ {t('My Art Gallery (Private Collection)', 'என் ஓவியக் கூடம்')}
            </Text>
            <Pressable accessibilityRole="button" onPress={() => setShowGalleryModal(false)}>
              <Text style={styles.closeTxt}>{t('Close ✕', 'மூடு ✕')}</Text>
            </Pressable>
          </View>
          {artworks.length === 0 ? (
            <Text style={styles.emptyGalleryTxt}>
              {t('Draw or colour something above and click Save Drawing!', 'மேலே படம் வரைந்து சேமியுங்கள்!')}
            </Text>
          ) : (
            <View style={styles.galleryGrid}>
              {artworks.map((art) => (
                <View key={art.id} style={styles.galleryCard}>
                  <Image source={{ uri: art.thumbnail_url }} style={styles.galleryImg} resizeMode="contain" />
                  <Text numberOfLines={1} style={styles.galleryArtTitle}>{art.title}</Text>
                  <View style={styles.galleryCardBtns}>
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => {
                        setEditingArtworkId(art.id);
                        setShowGalleryModal(false);
                        drawArtworkToStudentCanvas(art.canvas_data, art.template_code);
                      }}
                      style={styles.reopenBtn}
                    >
                      <Text style={styles.reopenTxt}>✏️ {t('Edit', 'திருத்து')}</Text>
                    </Pressable>
                    {confirmDeleteArtId === art.id ? (
                      <Pressable
                        accessibilityRole="button"
                        onPress={() => void handleDeleteArtwork(art.id)}
                        style={styles.delConfirmBtn}
                      >
                        <Text style={styles.delConfirmTxt}>{t('Confirm?', 'உறுதி?')}</Text>
                      </Pressable>
                    ) : (
                      <Pressable
                        accessibilityRole="button"
                        onPress={() => setConfirmDeleteArtId(art.id)}
                        style={styles.delBtn}
                      >
                        <Text style={styles.delTxt}>🗑️</Text>
                      </Pressable>
                    )}
                  </View>
                </View>
              ))}
            </View>
          )}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 8, width: '100%', maxWidth: 960, alignSelf: 'center' },
  topCompactHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  modesRow: { flexDirection: 'row', gap: 6, width: '100%' },
  modePill: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#DCFCE7',
    paddingHorizontal: 8,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modePillActive: {
    backgroundColor: '#15803D',
    borderColor: '#14532D',
  },
  modePillTxt: { fontSize: 12, fontWeight: '800', color: '#1E293B', textAlign: 'center' },
  modePillTxtActive: { color: '#FFFFFF' },
  catStripShell: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.88)',
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: '#DCFCE7',
    padding: 6,
  },
  catArrowBtn: {
    width: 28,
    height: 44,
    borderRadius: 10,
    backgroundColor: '#F0FDF4',
    alignItems: 'center',
    justifyContent: 'center',
  },
  catArrowTxt: { fontSize: 20, fontWeight: '900', color: '#15803D', lineHeight: 22 },
  catChipCard: {
    minWidth: 74,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    paddingHorizontal: 10,
    paddingVertical: 6,
    alignItems: 'center',
    gap: 2,
  },
  catChipCardActive: {
    backgroundColor: '#FEF08A',
    borderColor: '#EAB308',
    borderWidth: 2,
  },
  catChipIcon: { fontSize: 18 },
  catChipTxt: { fontSize: 11, fontWeight: '800', color: '#1E293B' },
  catChipTxtActive: { color: '#713F12', fontWeight: '900' },
  subTemplateRow: { gap: 8, paddingVertical: 2 },
  canvasFrame: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: radii.xl,
    borderWidth: 3,
    borderColor: '#22C55E',
    padding: 5,
    justifyContent: 'center',
    alignItems: 'center',
  },
  canvasFrameZoomed: {
    borderColor: '#15803D',
    transform: [{ scale: 1.02 }],
    zIndex: 10,
  },
  canvasZoomBtn: {
    position: 'absolute',
    top: 10,
    right: 10,
    zIndex: 8,
    backgroundColor: '#16A34A',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  canvasZoomTxt: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '900' },
  paletteStripCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    backgroundColor: 'rgba(255,255,255,0.95)',
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: '#DCFCE7',
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  swatchesRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  swatchCheck: { fontSize: 12, fontWeight: '900', textAlign: 'center', lineHeight: 22 },
  toolsBarRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    justifyContent: 'space-between',
    backgroundColor: 'rgba(255,255,255,0.95)',
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: '#DCFCE7',
    padding: 6,
  },
  toolChipBtn: {
    flexGrow: 1,
    minWidth: 52,
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    paddingVertical: 6,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  toolChipBtnActive: {
    backgroundColor: '#FEF08A',
    borderColor: '#EAB308',
    borderWidth: 2,
  },
  clearChipBtn: { backgroundColor: '#FFF1F2', borderColor: '#FECDD3' },
  toolChipIcon: { fontSize: 15 },
  toolChipTxt: { fontSize: 10.5, fontWeight: '800', color: '#1E293B', textAlign: 'center' },
  toolChipTxtActive: { color: '#713F12', fontWeight: '900' },
  bottomCtaRow: {
    flexDirection: 'row',
    gap: 8,
    width: '100%',
  },
  feedbackBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#DCFCE7',
    borderColor: '#22C55E',
    borderWidth: 1.5,
    borderRadius: radii.md,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  feedbackTxt: { fontSize: 13.5, fontWeight: '800', color: '#14532D', flex: 1 },
  feedbackDismiss: { fontSize: 16, fontWeight: '900', color: '#14532D', paddingLeft: 10 },
  lessonGuideBar: {
    backgroundColor: '#FFFBEB',
    borderColor: '#FCD34D',
    borderWidth: 1.5,
    borderRadius: radii.lg,
    padding: 10,
    gap: 8,
  },
  lessonSelectRow: { width: '100%' },
  lessonChip: {
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: '#FDE68A',
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  lessonChipActive: { backgroundColor: '#D97706', borderColor: '#B45309' },
  lessonChipTxt: { fontSize: 12.5, fontWeight: '800', color: '#78350F' },
  lessonChipTxtActive: { color: '#FFFFFF' },
  stepInstructRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  stepInstructTxt: { fontSize: 14, fontWeight: '900', color: '#78350F', flex: 1, minWidth: 220 },
  stepBtns: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  stepNavBtn: {
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    paddingHorizontal: 11,
    paddingVertical: 5,
  },
  stepNavTxt: { fontSize: 12.5, fontWeight: '800', color: '#1E293B' },
  stepNextBtn: { backgroundColor: '#2563EB', borderColor: '#1D4ED8' },
  stepFinishBtn: { backgroundColor: '#16A34A', borderColor: '#15803D' },
  stepNextTxt: { fontSize: 12.5, fontWeight: '900', color: '#FFFFFF' },
  studioRow: { flexDirection: 'row', alignItems: 'stretch', gap: 10, width: '100%' },
  studioCol: { flexDirection: 'column' },
  fullWidth: { width: '100%' },
  leftTemplatesCard: {
    width: 158,
    backgroundColor: '#FEFCE8',
    borderRadius: radii.lg,
    borderWidth: 2,
    borderColor: '#FDE047',
    padding: 8,
    gap: 6,
  },
  panelTitle: { fontSize: 13, fontWeight: '900', color: '#14532D', textAlign: 'center' },
  catListCol: { gap: 4 },
  catListRow: { flexDirection: 'row', gap: 6 },
  catBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  catBtnActive: { backgroundColor: '#16A34A', borderColor: '#15803D' },
  catIcon: { fontSize: 14 },
  catTxt: { fontSize: 12, fontWeight: '800', color: '#1E293B', flexShrink: 1 },
  catTxtActive: { color: '#FFFFFF' },
  paletteCard: {
    width: 126,
    backgroundColor: '#FFFBEB',
    borderRadius: radii.lg,
    borderWidth: 2,
    borderColor: '#FDE68A',
    padding: 8,
    alignItems: 'center',
    gap: 8,
  },
  swatchesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 6,
  },
  swatchCircle: {
    width: 28,
    height: 28,
    borderRadius: 999,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOpacity: 0.14,
    shadowRadius: 2,
  },
  swatchSelected: {
    borderColor: '#0F172A',
    borderWidth: 3,
    transform: [{ scale: 1.08 }],
  },
  customPickerWrap: { marginTop: 2 },
  brushLbl: { fontSize: 12, fontWeight: '900', color: '#6D28D9' },
  brushDotsRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 },
  sizeDotBtn: {
    width: 24,
    height: 24,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sizeDotBtnActive: { borderColor: '#EC4899', borderWidth: 2, backgroundColor: '#FDF2F8' },
  webCanvasContainer: {
    width: '100%',
    position: 'relative',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    overflow: 'hidden',
  },
  lessonTraceGhost: {
    position: 'absolute',
    inset: 0,
    width: '100%',
    height: '100%',
    opacity: 0.24,
    pointerEvents: 'none' as any,
  },
  nativeFallbackTxt: { padding: 24, fontSize: 14, fontWeight: '700', color: '#64748B' },
  rightToolsCard: {
    width: 158,
    backgroundColor: '#FEFCE8',
    borderRadius: radii.lg,
    borderWidth: 2,
    borderColor: '#FDE047',
    padding: 8,
    gap: 8,
    justifyContent: 'space-between',
  },
  toolsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'space-between' },
  toolBtn: {
    width: '47.5%',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    paddingVertical: 8,
    alignItems: 'center',
    gap: 2,
  },
  toolBtnActive: { backgroundColor: '#DCFCE7', borderColor: '#16A34A', borderWidth: 2 },
  toolIcon: { fontSize: 18 },
  toolTxt: { fontSize: 11, fontWeight: '800', color: '#1E293B', textAlign: 'center' },
  toolTxtActive: { color: '#14532D' },
  undoRedoRow: { flexDirection: 'row', gap: 6 },
  miniActionBtn: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    paddingVertical: 7,
    alignItems: 'center',
  },
  miniActionTxt: { fontSize: 11.5, fontWeight: '800', color: '#1E293B' },
  clearBtn: {
    backgroundColor: '#FFF1F2',
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#FECDD3',
    paddingVertical: 8,
    alignItems: 'center',
  },
  clearBtnTxt: { fontSize: 12.5, fontWeight: '900', color: '#BE123C' },
  saveDrawingBtn: {
    flex: 1,
    backgroundColor: '#15803D',
    borderRadius: 999,
    paddingVertical: 11,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveDrawingTxt: { fontSize: 13.5, fontWeight: '900', color: '#FFFFFF' },
  bottomGalleryStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(255,255,255,0.94)',
    borderRadius: radii.xl,
    borderWidth: 2,
    borderColor: '#FDE68A',
    padding: 8,
  },
  galleryToggleBtn: {
    flex: 1,
    backgroundColor: '#EDE9FE',
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: '#C4B5FD',
    paddingHorizontal: 12,
    paddingVertical: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  galleryToggleTxt: { fontSize: 13, fontWeight: '900', color: '#4C1D95' },
  thumbBox: {
    width: 84,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    padding: 4,
    alignItems: 'center',
    gap: 2,
  },
  thumbBoxActive: { borderColor: '#16A34A', borderWidth: 2.5, backgroundColor: '#ECFDF5' },
  thumbImg: { width: 70, height: 48 },
  thumbLbl: { fontSize: 10.5, fontWeight: '800', color: '#1E293B' },
  confirmOverlayCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: radii.lg,
    borderWidth: 2,
    borderColor: '#86EFAC',
    padding: 14,
    gap: 10,
  },
  confirmTitle: { fontSize: 15, fontWeight: '900', color: '#0F172A' },
  titleInput: {
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  confirmRow: { flexDirection: 'row', gap: 8, justifyContent: 'flex-end' },
  cancelBtn: {
    backgroundColor: '#F1F5F9',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  cancelTxt: { fontSize: 13, fontWeight: '800', color: '#334155' },
  dangerBtn: {
    backgroundColor: '#E11D48',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  dangerTxt: { fontSize: 13, fontWeight: '900', color: '#FFFFFF' },
  okGreenBtn: {
    backgroundColor: '#16A34A',
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 7,
  },
  okGreenTxt: { fontSize: 13, fontWeight: '900', color: '#FFFFFF' },
  galleryPanel: {
    backgroundColor: '#FFFFFF',
    borderRadius: radii.xl,
    borderWidth: 2,
    borderColor: '#DDD6FE',
    padding: 14,
    gap: 10,
  },
  galleryHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  galleryHeadTitle: { fontSize: 16, fontWeight: '900', color: '#4C1D95' },
  closeTxt: { fontSize: 13, fontWeight: '900', color: '#64748B' },
  emptyGalleryTxt: { fontSize: 13.5, fontWeight: '700', color: '#64748B' },
  galleryGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  galleryCard: {
    width: 152,
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    padding: 8,
    gap: 6,
  },
  galleryImg: { width: '100%', height: 92, backgroundColor: '#FFFFFF', borderRadius: 10 },
  galleryArtTitle: { fontSize: 12.5, fontWeight: '800', color: '#0F172A' },
  galleryCardBtns: { flexDirection: 'row', gap: 6 },
  reopenBtn: {
    flex: 1,
    backgroundColor: '#16A34A',
    borderRadius: 999,
    paddingVertical: 5,
    alignItems: 'center',
  },
  reopenTxt: { fontSize: 11.5, fontWeight: '900', color: '#FFFFFF' },
  delBtn: {
    backgroundColor: '#FFE4E6',
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  delTxt: { fontSize: 12 },
  delConfirmBtn: {
    backgroundColor: '#E11D48',
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  delConfirmTxt: { fontSize: 11, fontWeight: '900', color: '#FFFFFF' },
});
