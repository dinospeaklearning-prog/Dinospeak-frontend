import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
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
import { fetchNaturalTtsUrl, stopSpeaking } from '../../utils/speechSupport';
import { getStorySceneUri } from './FunZoneArtAssets';
import { FunZoneMascot, WoodenTitleBoard } from './FunZoneShared';

export interface DinoStorytellingModuleProps {
  apiUrl: string;
  onCoinsChanged?: () => void;
}

interface StorySummary {
  id: number;
  code: string;
  category: string;
  title_en: string;
  title_ta: string;
  cover_key: string;
  cover_image_url?: string | null;
  video_url?: string | null;
  subtitles_vtt?: string | null;
  moral_en: string;
  moral_ta: string;
  page_count: number;
  last_page_number: number;
  read_completed: boolean;
  quiz_completed: boolean;
  quiz_score_percent: number;
}

interface StoryPage {
  id: number;
  page_number: number;
  text_en: string;
  text_ta: string;
  illustration_key: string;
  illustration_image_url?: string | null;
  audio_en_url?: string | null;
  audio_ta_url?: string | null;
}

interface StoryQuizQuestion {
  id: number;
  question_order: number;
  question_en: string;
  question_ta: string;
  options_en_json: string[];
  options_ta_json: string[];
  correct_index: number;
  explanation_en: string;
  explanation_ta: string;
}

const STORY_CATEGORIES: { key: string; icon: string; en: string; ta: string }[] = [
  { key: 'all', icon: '📚', en: 'All Stories', ta: 'அனைத்து கதைகள்' },
  { key: 'moral', icon: '⭐', en: 'Moral Stories', ta: 'நீதிக் கதைகள்' },
  { key: 'animal', icon: '🦊', en: 'Animal Stories', ta: 'விலங்குக் கதைகள்' },
  { key: 'adventure', icon: '⛰️', en: 'Adventure', ta: 'சாகசக் கதைகள்' },
  { key: 'friendship', icon: '🤝', en: 'Friendship', ta: 'நட்புக் கதைகள்' },
  { key: 'bedtime', icon: '🌙', en: 'Bedtime', ta: 'இரவு கதைகள்' },
  { key: 'habits', icon: '🌿', en: 'Good Habits', ta: 'நல்ல பழக்கங்கள்' },
  { key: 'educational', icon: '🔬', en: 'Educational', ta: 'கல்விக் கதைகள்' },
];

function parseVttSeconds(ts: string): number {
  const m = ts.trim().match(/(?:(\d+):)?(\d{2}):(\d{2})[.,](\d{3})/);
  if (!m) return 0;
  return Number(m[1] || 0) * 3600 + Number(m[2]) * 60 + Number(m[3]) + Number(m[4]) / 1000;
}

interface ParsedStoryCue {
  scene: number;
  startSec: number;
  endSec: number;
  en: string;
  ta: string;
}

function parseStoryVttCues(vtt?: string | null): ParsedStoryCue[] {
  if (!vtt) return [];
  const blocks = vtt.split(/\r?\n\r?\n/);
  const out: ParsedStoryCue[] = [];
  for (const blk of blocks) {
    const lines = blk.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const arrowLineIdx = lines.findIndex((l) => l.includes('-->'));
    if (arrowLineIdx < 0) continue;
    const [rawStart, rawEnd] = lines[arrowLineIdx].split('-->').map((s) => s.trim().split(/\s+/)[0]);
    const payloadRaw = lines.slice(arrowLineIdx + 1).join(' ');
    let scene = out.length + 1;
    let en = payloadRaw;
    let ta = payloadRaw;
    try {
      const parsed = JSON.parse(payloadRaw);
      if (parsed && typeof parsed === 'object') {
        scene = Number(parsed.scene || scene);
        en = String(parsed.en || en);
        ta = String(parsed.ta || en);
      }
    } catch {
      // plain text VTT fallback
    }
    out.push({
      scene,
      startSec: parseVttSeconds(rawStart),
      endSec: parseVttSeconds(rawEnd),
      en,
      ta,
    });
  }
  return out;
}

export function DinoStorytellingModule({ apiUrl, onCoinsChanged }: DinoStorytellingModuleProps) {
  const { width } = useResponsive();
  const { isTamil, t } = useLanguage();
  const { sessionToken, handleUnauthorized, refreshProfile } = useStudentAuth();

  const isDesktop = width >= 980;
  const isCompact = width < 680;

  const [category, setCategory] = useState('all');
  const [storyLang, setStoryLang] = useState<'en' | 'ta'>(isTamil ? 'ta' : 'en');
  const [speedMode, setSpeedMode] = useState<'normal' | 'slow'>('normal');

  const [stories, setStories] = useState<StorySummary[]>([]);
  const [selectedStoryId, setSelectedStoryId] = useState<number | null>(null);
  const [pages, setPages] = useState<StoryPage[]>([]);
  const [quizQuestions, setQuizQuestions] = useState<StoryQuizQuestion[]>([]);
  const [pageIdx, setPageIdx] = useState(0);
  const [loading, setLoading] = useState(false);

  // Continuous Cartoon Cinema playback state
  const [isPlaying, setIsPlaying] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [sceneProgressPct, setSceneProgressPct] = useState(0);
  const [sceneElapsedSec, setSceneElapsedSec] = useState(0);
  const [sceneDurSec, setSceneDurSec] = useState(6);
  const [watchCompleted, setWatchCompleted] = useState(false);
  const [volume, setVolume] = useState(1.0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [customVideoFailed, setCustomVideoFailed] = useState(false);
  const [videoTimeSec, setVideoTimeSec] = useState(0);
  const [videoDurSec, setVideoDurSec] = useState(0);
  const [videoPlaying, setVideoPlaying] = useState(false);
  const [voiceWarning, setVoiceWarning] = useState<string | null>(null);

  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const videoElRef = useRef<HTMLVideoElement | null>(null);
  const theaterHostRef = useRef<any>(null);
  const sceneTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const playEpochRef = useRef(0);
  const sceneAnim = useRef(new Animated.Value(0)).current;
  const cartoonBob = useRef(new Animated.Value(0)).current;
  const cloudDrift = useRef(new Animated.Value(0)).current;

  // Story Quiz state
  const [quizOpen, setQuizOpen] = useState(false);
  const [qIdx, setQIdx] = useState(0);
  const [selectedAns, setSelectedAns] = useState<number[]>([]);
  const [quizFeedback, setQuizFeedback] = useState<string | null>(null);
  const [quizResult, setQuizResult] = useState<{
    score_percent: number;
    correct_count: number;
    total_questions: number;
    passed: boolean;
    message: string;
  } | null>(null);

  const clearSceneTimer = useCallback(() => {
    if (sceneTimerRef.current) {
      clearInterval(sceneTimerRef.current);
      sceneTimerRef.current = null;
    }
  }, []);

  const stopNarration = useCallback(() => {
    playEpochRef.current += 1;
    clearSceneTimer();
    stopSpeaking();
    if (audioElRef.current) {
      audioElRef.current.pause();
      audioElRef.current.currentTime = 0;
      audioElRef.current = null;
    }
    if (videoElRef.current) {
      videoElRef.current.pause();
      videoElRef.current.currentTime = 0;
    }
    if (Platform.OS === 'web' && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setVideoPlaying(false);
    setVideoTimeSec(0);
    setSceneProgressPct(0);
    setSceneElapsedSec(0);
    setIsPlaying(false);
    setIsPaused(false);
  }, [clearSceneTimer]);

  useEffect(() => {
    const bobLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(cartoonBob, { toValue: 1, duration: 900, useNativeDriver: false }),
        Animated.timing(cartoonBob, { toValue: 0, duration: 900, useNativeDriver: false }),
      ])
    );
    const cloudLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(cloudDrift, { toValue: 1, duration: 5200, useNativeDriver: false }),
        Animated.timing(cloudDrift, { toValue: 0, duration: 5200, useNativeDriver: false }),
      ])
    );
    bobLoop.start();
    cloudLoop.start();
    return () => {
      bobLoop.stop();
      cloudLoop.stop();
    };
  }, [cartoonBob, cloudDrift]);

  // Always stop narration on unmount or navigation away
  useEffect(() => () => stopNarration(), [stopNarration]);

  useEffect(() => {
    setStoryLang(isTamil ? 'ta' : 'en');
  }, [isTamil]);

  const loadStories = useCallback(async () => {
    if (!sessionToken) return;
    setLoading(true);
    try {
      const res = await fetch(`${apiUrl}/student/fun-zone/stories?category=${encodeURIComponent(category)}`, {
        headers: { Authorization: `Bearer ${sessionToken}` },
      });
      if (res.status === 401) {
        handleUnauthorized();
        return;
      }
      if (res.ok) {
        const list: StorySummary[] = await res.json();
        setStories(list);
        if (list.length > 0) {
          setSelectedStoryId((prev) => (prev && list.some((s) => s.id === prev) ? prev : list[0].id));
        }
      }
    } finally {
      setLoading(false);
    }
  }, [apiUrl, category, sessionToken, handleUnauthorized]);

  useEffect(() => {
    void loadStories();
  }, [loadStories]);

  const loadStoryDetail = useCallback(
    async (sid: number) => {
      if (!sessionToken) return;
      stopNarration();
      setQuizOpen(false);
      setQuizResult(null);
      setQuizFeedback(null);
      const res = await fetch(`${apiUrl}/student/fun-zone/stories/${sid}`, {
        headers: { Authorization: `Bearer ${sessionToken}` },
      });
      if (res.ok) {
        const body = await res.json();
        const pgs: StoryPage[] = body.pages || [];
        if (body.story) {
          setStories((prev) =>
            prev.map((s) => (s.id === sid ? { ...s, ...body.story } : s))
          );
        }
        setPages(pgs);
        setQuizQuestions(body.quiz_questions || []);
        setPageIdx(0);
        setWatchCompleted(Boolean(body.story?.read_completed));
        setCustomVideoFailed(false);
      }
    },
    [apiUrl, sessionToken, stopNarration]
  );

  useEffect(() => {
    if (selectedStoryId !== null) void loadStoryDetail(selectedStoryId);
  }, [selectedStoryId, loadStoryDetail]);

  const currentStory = useMemo(
    () => stories.find((s) => s.id === selectedStoryId) || null,
    [stories, selectedStoryId]
  );
  const vttCues = useMemo(() => parseStoryVttCues(currentStory?.subtitles_vtt), [currentStory?.subtitles_vtt]);
  const activeVttCue = useMemo(() => {
    if (!vttCues.length) return null;
    const found = vttCues.find((c) => videoTimeSec >= c.startSec && videoTimeSec <= c.endSec);
    return found || vttCues[0];
  }, [vttCues, videoTimeSec]);
  const currentPage = pages[pageIdx] || null;
  const pageText = useMemo(() => {
    if (!currentPage) return '';
    return storyLang === 'ta' ? currentPage.text_ta : currentPage.text_en;
  }, [currentPage, storyLang]);

  const sentences = useMemo(
    () =>
      pageText
        .split(/(?<=[.!?।])\s+/)
        .map((s) => s.trim())
        .filter(Boolean),
    [pageText]
  );

  const persistProgress = useCallback(
    async (pNum: number, done: boolean) => {
      if (!sessionToken || !currentStory) return;
      const res = await fetch(`${apiUrl}/student/fun-zone/stories/${currentStory.id}/progress`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${sessionToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ last_page_number: pNum, mark_read_completed: done }),
      });
      if (res.ok) {
        const body = await res.json();
        if (body.xp_earned > 0) {
          await refreshProfile(apiUrl);
          onCoinsChanged?.();
        }
        setStories((prev) =>
          prev.map((s) =>
            s.id === currentStory.id
              ? { ...s, last_page_number: pNum, read_completed: s.read_completed || done }
              : s
          )
        );
      }
    },
    [apiUrl, currentStory, sessionToken, refreshProfile, onCoinsChanged]
  );

  const handlePlaySceneAt = useCallback(
    async (targetIdx: number, speedOverride?: 'normal' | 'slow') => {
      if (!pages.length || !currentStory) return;
      const clampedIdx = Math.max(0, Math.min(pages.length - 1, targetIdx));
      const spd = speedOverride ?? speedMode;
      clearSceneTimer();
      stopSpeaking();
      if (audioElRef.current) {
        audioElRef.current.pause();
        audioElRef.current = null;
      }

      playEpochRef.current += 1;
      const myEpoch = playEpochRef.current;

      setPageIdx(clampedIdx);
      setIsPlaying(true);
      setIsPaused(false);
      setVoiceWarning(null);
      setSceneElapsedSec(0);
      setSceneProgressPct(0);

      const pageObj = pages[clampedIdx];
      const textToSpeak = storyLang === 'ta' ? pageObj.text_ta : pageObj.text_en;
      const customUrl = storyLang === 'ta' ? pageObj.audio_ta_url : pageObj.audio_en_url;

      // Prefetch next scene audio in parallel so scene advance is instant
      if (clampedIdx + 1 < pages.length) {
        const nextPageObj = pages[clampedIdx + 1];
        const nextText = storyLang === 'ta' ? nextPageObj.text_ta : nextPageObj.text_en;
        void fetchNaturalTtsUrl(nextText, storyLang, spd).catch(() => null);
      }

      const advanceAfterScene = () => {
        if (myEpoch !== playEpochRef.current) return;
        if (clampedIdx + 1 < pages.length) {
          void persistProgress(clampedIdx + 2, clampedIdx + 1 === pages.length - 1);
          void handlePlaySceneAt(clampedIdx + 1, spd);
        } else {
          setIsPlaying(false);
          setIsPaused(false);
          setSceneProgressPct(100);
          setWatchCompleted(true);
          void persistProgress(pages.length, true);
        }
      };

      let resolvedUrl: string | null = customUrl
        ? customUrl.startsWith('http')
          ? customUrl
          : `${apiUrl}${customUrl}`
        : null;
      if (!resolvedUrl && Platform.OS === 'web') {
        resolvedUrl = await fetchNaturalTtsUrl(textToSpeak, storyLang, spd).catch(() => null);
      }
      if (myEpoch !== playEpochRef.current) return;

      if (resolvedUrl && Platform.OS === 'web' && typeof Audio !== 'undefined') {
        const audio = new window.Audio(resolvedUrl);
        audio.volume = volume;
        audioElRef.current = audio;
        audio.onloadedmetadata = () => {
          if (audio.duration && !Number.isNaN(audio.duration)) {
            setSceneDurSec(audio.duration);
          }
        };
        audio.ontimeupdate = () => {
          if (myEpoch !== playEpochRef.current) return;
          const d = audio.duration && !Number.isNaN(audio.duration) ? audio.duration : 6;
          setSceneDurSec(d);
          setSceneElapsedSec(audio.currentTime);
          setSceneProgressPct(Math.min(100, Math.round((audio.currentTime / Math.max(0.5, d)) * 100)));
        };
        audio.onended = advanceAfterScene;
        audio.onerror = () => {
          if (myEpoch !== playEpochRef.current) return;
          // Seamless silent/timed fallback if audio stream errors
          let ticks = 0;
          const totalMs = Math.max(4200, Math.min(9000, textToSpeak.length * 65));
          setSceneDurSec(totalMs / 1000);
          sceneTimerRef.current = setInterval(() => {
            if (myEpoch !== playEpochRef.current) {
              clearSceneTimer();
              return;
            }
            ticks += 250;
            setSceneElapsedSec(ticks / 1000);
            setSceneProgressPct(Math.min(100, Math.round((ticks / totalMs) * 100)));
            if (ticks >= totalMs) {
              clearSceneTimer();
              advanceAfterScene();
            }
          }, 250);
        };
        try {
          await audio.play();
          return;
        } catch {
          // Continue to browser TTS/timer fallback
        }
      }

      if (Platform.OS === 'web' && typeof window !== 'undefined' && 'speechSynthesis' in window) {
        const voices = window.speechSynthesis.getVoices?.() ?? [];
        const prefix = storyLang === 'ta' ? 'ta' : 'en';
        const matched = voices.find((v) => v.lang.toLowerCase().startsWith(prefix));
        if (matched || storyLang === 'en') {
          window.speechSynthesis.cancel();
          const utt = new SpeechSynthesisUtterance(textToSpeak);
          if (matched) utt.voice = matched;
          utt.lang = storyLang === 'ta' ? 'ta-IN' : 'en-IN';
          utt.rate = spd === 'slow' ? 0.78 : 0.96;
          utt.volume = volume;
          const estSec = Math.max(4.5, Math.min(10, textToSpeak.length * 0.065));
          setSceneDurSec(estSec);
          const startedAt = Date.now();
          sceneTimerRef.current = setInterval(() => {
            const elapsed = (Date.now() - startedAt) / 1000;
            setSceneElapsedSec(elapsed);
            setSceneProgressPct(Math.min(96, Math.round((elapsed / estSec) * 100)));
          }, 250);
          utt.onend = () => {
            clearSceneTimer();
            advanceAfterScene();
          };
          utt.onerror = () => {
            clearSceneTimer();
            advanceAfterScene();
          };
          window.speechSynthesis.speak(utt);
          return;
        }
      }

      // Timed animated cartoon storyboard fallback (never freezes!)
      let ticks = 0;
      const totalMs = Math.max(4200, Math.min(8500, textToSpeak.length * 60));
      setSceneDurSec(totalMs / 1000);
      sceneTimerRef.current = setInterval(() => {
        if (myEpoch !== playEpochRef.current) {
          clearSceneTimer();
          return;
        }
        ticks += 250;
        setSceneElapsedSec(ticks / 1000);
        setSceneProgressPct(Math.min(100, Math.round((ticks / totalMs) * 100)));
        if (ticks >= totalMs) {
          clearSceneTimer();
          advanceAfterScene();
        }
      }, 250);
    },
    [pages, currentStory, speedMode, storyLang, apiUrl, volume, clearSceneTimer, persistProgress]
  );

  const handlePlayCartoon = () => {
    if (isPaused && audioElRef.current) {
      void audioElRef.current.play().catch(() => {});
      setIsPaused(false);
      setIsPlaying(true);
      return;
    }
    void handlePlaySceneAt(pageIdx);
  };

  const handlePauseCartoon = () => {
    if (audioElRef.current) {
      audioElRef.current.pause();
    }
    if (Platform.OS === 'web' && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    clearSceneTimer();
    setIsPaused(true);
    setIsPlaying(false);
  };

  const handleReplayCartoon = () => {
    setWatchCompleted(false);
    void handlePlaySceneAt(0);
  };

  const handleToggleFullscreen = () => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const el = theaterHostRef.current as HTMLElement | null;
    if (!el) return;
    if (document.fullscreenElement) {
      void document.exitFullscreen?.();
      setIsFullscreen(false);
    } else if (typeof el.requestFullscreen === 'function') {
      void el.requestFullscreen().then(() => setIsFullscreen(true)).catch(() => {});
    }
  };

  useEffect(() => {
    if (audioElRef.current) {
      audioElRef.current.volume = volume;
    }
  }, [volume]);

  useEffect(() => {
    sceneAnim.setValue(0);
    Animated.timing(sceneAnim, { toValue: 1, duration: 420, useNativeDriver: false }).start();
  }, [pageIdx, selectedStoryId, sceneAnim]);

  const handleSubmitQuiz = async () => {
    if (!sessionToken || !currentStory) return;
    const res = await fetch(`${apiUrl}/student/fun-zone/stories/${currentStory.id}/quiz`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${sessionToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ selected_indices: selectedAns }),
    });
    if (res.ok) {
      const body = await res.json();
      setQuizResult({
        score_percent: body.score_percent,
        correct_count: body.correct_count,
        total_questions: body.total_questions,
        passed: body.passed,
        message: body.reward?.message || 'Completed!',
      });
      await loadStories();
      await refreshProfile(apiUrl);
      onCoinsChanged?.();
    }
  };

  return (
    <View style={styles.root}>
      {/* HEADER WOODEN BANNER + READING LEO */}
      <View style={[styles.heroRow, !isDesktop && styles.heroCol]}>
        <FunZoneMascot activity="reading" size={isCompact ? 76 : 96} />
        <View style={styles.heroMid}>
          <WoodenTitleBoard
            title={t('Dino Storytelling', 'டைனோ கதை நேரம்')}
            subtitle={t('Watch Cartoon • Learn Moral • Take 5-Q Quiz', 'கார்ட்டூன் பார் • நீதி கற்று • 5 கேள்வி வினாடி வினா')}
            compact={isCompact}
          />
          <View style={styles.topActionStrip}>
            <View style={styles.langPick}>
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  stopNarration();
                  setStoryLang('en');
                }}
                style={[styles.langBtn, storyLang === 'en' && styles.langBtnActive]}
              >
                <Text style={[styles.langTxt, storyLang === 'en' && styles.langTxtActive]}>EN</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  stopNarration();
                  setStoryLang('ta');
                }}
                style={[styles.langBtn, storyLang === 'ta' && styles.langBtnActive]}
              >
                <Text style={[styles.langTxt, storyLang === 'ta' && styles.langTxtActive]}>தமிழ்</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </View>

      {/* CATEGORY TABS */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.catBar}>
        {STORY_CATEGORIES.map((c) => {
          const active = category === c.key;
          return (
            <Pressable
              key={c.key}
              accessibilityRole="button"
              onPress={() => setCategory(c.key)}
              style={[styles.catPill, active && styles.catPillActive]}
            >
              <Text style={styles.catIcon}>{c.icon}</Text>
              <Text style={[styles.catTxt, active && styles.catTxtActive]}>{t(c.en, c.ta)}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {voiceWarning ? (
        <View style={styles.voiceWarnBanner}>
          <Text style={styles.voiceWarnTxt}>ℹ️ {voiceWarning}</Text>
        </View>
      ) : null}

      {/* MAIN COLLECTION + OPEN BOOK WORKSPACE */}
      <View style={[styles.mainRow, !isDesktop && styles.mainCol]}>
        {/* LEFT ILLUSTRATED STORY COLLECTION (Desktop sidebar / Mobile horizontal cards) */}
        <View style={[styles.storyListPanel, !isDesktop && styles.fullWidth]}>
          <Text style={styles.listHeader}>
            🎬 {t(`Story Collection (${stories.length})`, `கதைத் தொகுப்பு (${stories.length})`)}
          </Text>
          {loading ? <ActivityIndicator size="small" color="#16A34A" /> : null}
          <ScrollView
            horizontal={!isDesktop}
            showsHorizontalScrollIndicator={false}
            style={isDesktop ? { maxHeight: 460 } : undefined}
            contentContainerStyle={{ gap: 8 }}
          >
            {stories.map((st) => {
              const active = st.id === selectedStoryId;
              const thumbUri = st.cover_image_url ? `${apiUrl}${st.cover_image_url}` : getStorySceneUri(st.cover_key);
              return (
                <Pressable
                  key={st.id}
                  accessibilityRole="button"
                  onPress={() => {
                    stopNarration();
                    setQuizOpen(false);
                    setSelectedStoryId(st.id);
                  }}
                  style={[
                    styles.storyRowCard,
                    !isDesktop && { width: 176, flexShrink: 0 },
                    active && styles.storyRowActive,
                  ]}
                >
                  <Image source={{ uri: thumbUri }} style={styles.storyThumb} resizeMode="cover" />
                  <View style={styles.storyRowTextCol}>
                    <Text numberOfLines={2} style={[styles.storyTitleTxt, active && styles.storyTitleActive]}>
                      {storyLang === 'ta' ? st.title_ta : st.title_en}
                    </Text>
                    <Text style={[styles.storyMetaTxt, active && styles.storyMetaActive]}>
                      {st.quiz_completed
                        ? `✓ ${st.quiz_score_percent}%`
                        : st.read_completed
                          ? `✓ ${t('Watched', 'பார்த்தது')}`
                          : `${st.page_count} ${t('scenes', 'காட்சிகள்')}`}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {/* CENTER-RIGHT CONTINUOUS CARTOON VIDEO PLAYER OR 5-QUESTION QUIZ */}
        <View style={[styles.bookOuterWrap, !isDesktop && styles.fullWidth]}>
          {quizOpen && currentStory ? (
            <View style={styles.quizCard}>
              <View style={styles.quizHeaderRow}>
                <Text style={styles.quizTitle}>
                  📝 {t('Story Quiz:', 'கதை வினாடி வினா:')} {storyLang === 'ta' ? currentStory.title_ta : currentStory.title_en}
                </Text>
                <Pressable accessibilityRole="button" onPress={() => setQuizOpen(false)} style={styles.backToBookBtn}>
                  <Text style={styles.backToBookTxt}>🎬 {t('Back to Cartoon', 'கதைக்குத் திரும்பு')}</Text>
                </Pressable>
              </View>

              {quizResult ? (
                <View style={styles.quizResultBox}>
                  <Text style={styles.resultScore}>
                    {quizResult.passed ? '🎉 ' : '💪 '}
                    {t(
                      `Score: ${quizResult.correct_count} / ${quizResult.total_questions} (${quizResult.score_percent}%)`,
                      `மதிப்பெண்: ${quizResult.correct_count} / ${quizResult.total_questions} (${quizResult.score_percent}%)`
                    )}
                  </Text>
                  <Text style={styles.resultMsg}>{quizResult.message}</Text>
                  <View style={styles.quizBtnsRow}>
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => {
                        setQuizOpen(false);
                        setQuizResult(null);
                        handleReplayCartoon();
                      }}
                      style={styles.retryQuizBtn}
                    >
                      <Text style={styles.retryQuizTxt}>↻ {t('Replay Story', 'மீண்டும் பார்')}</Text>
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => {
                        setQuizResult(null);
                        setSelectedAns([]);
                        setQIdx(0);
                        setQuizFeedback(null);
                      }}
                      style={styles.backToBookBtn}
                    >
                      <Text style={styles.backToBookTxt}>📝 {t('Retry Quiz', 'மீண்டும் செய்')}</Text>
                    </Pressable>
                    {stories.length > 1 ? (
                      <Pressable
                        accessibilityRole="button"
                        onPress={() => {
                          const curIdx = stories.findIndex((s) => s.id === currentStory.id);
                          const nextSt = stories[(curIdx + 1) % stories.length];
                          if (nextSt) {
                            setQuizOpen(false);
                            setQuizResult(null);
                            setSelectedStoryId(nextSt.id);
                          }
                        }}
                        style={styles.nextQBtn}
                      >
                        <Text style={styles.nextQTxt}>{t('Next Story', 'அடுத்த கதை')} ▶</Text>
                      </Pressable>
                    ) : null}
                  </View>
                </View>
              ) : quizQuestions[qIdx] ? (
                (() => {
                  const q = quizQuestions[qIdx];
                  const opts = storyLang === 'ta' ? q.options_ta_json : q.options_en_json;
                  const chosen = selectedAns[qIdx];
                  return (
                    <View style={styles.qInner}>
                      <Text style={styles.qCounter}>
                        {t(`Question ${qIdx + 1} of ${quizQuestions.length}`, `கேள்வி ${qIdx + 1} / ${quizQuestions.length}`)}
                      </Text>
                      <Text style={styles.qPrompt}>{storyLang === 'ta' ? q.question_ta : q.question_en}</Text>
                      <View style={styles.optsList}>
                        {opts.map((opt, oi) => {
                          const picked = chosen === oi;
                          return (
                            <Pressable
                              key={oi}
                              testID={`story-opt-${oi}`}
                              accessibilityRole="button"
                              onPress={() => {
                                const next = [...selectedAns];
                                next[qIdx] = oi;
                                setSelectedAns(next);
                                setQuizFeedback(
                                  oi === q.correct_index
                                    ? `✓ ${t('Great answer!', 'சரியான விடை!')} ${storyLang === 'ta' ? q.explanation_ta : q.explanation_en}`
                                    : t('Good try! Think about the story event and try another.', 'நல்ல முயற்சி! கதையை நினைத்துப் பாருங்கள்.')
                                );
                              }}
                              style={[styles.optBtn, picked && styles.optBtnPicked]}
                            >
                              <Text style={[styles.optTxt, picked && styles.optTxtPicked]}>{opt}</Text>
                            </Pressable>
                          );
                        })}
                      </View>
                      {quizFeedback ? <Text style={styles.qFeedbackTxt}>{quizFeedback}</Text> : null}
                      <View style={styles.quizBtnsRow}>
                        {qIdx < quizQuestions.length - 1 ? (
                          <Pressable
                            accessibilityRole="button"
                            disabled={chosen === undefined}
                            onPress={() => {
                              setQIdx((i) => i + 1);
                              setQuizFeedback(null);
                            }}
                            style={[styles.nextQBtn, chosen === undefined && { opacity: 0.45 }]}
                          >
                            <Text style={styles.nextQTxt}>{t('Next Question', 'அடுத்த கேள்வி')} ▶</Text>
                          </Pressable>
                        ) : (
                          <Pressable
                            accessibilityRole="button"
                            disabled={chosen === undefined}
                            onPress={() => void handleSubmitQuiz()}
                            style={[styles.finishQuizBtn, chosen === undefined && { opacity: 0.45 }]}
                          >
                            <Text style={styles.nextQTxt}>✓ {t('Finish Quiz', 'விடைகளைச் சமர்ப்பி')}</Text>
                          </Pressable>
                        )}
                      </View>
                    </View>
                  );
                })()
              ) : null}
            </View>
          ) : currentStory && currentPage ? (
            (() => {
              const useCustomVideo =
                Boolean(currentStory.video_url) &&
                !String(currentStory.video_url).includes('/media/story_cartoon/') &&
                !String(currentStory.video_url).includes('/media/cartoon/') &&
                !customVideoFailed &&
                storyLang === 'en' &&
                Platform.OS === 'web';
              const totalTimelineSteps = Math.max(1, pages.length);
              const overallProgressPct = Math.min(
                100,
                Math.round(((pageIdx + sceneProgressPct / 100) / totalTimelineSteps) * 100)
              );
              const sceneImgUri = currentPage.illustration_image_url
                ? `${apiUrl}${currentPage.illustration_image_url}`
                : getStorySceneUri(currentPage.illustration_key);

              return (
                <View
                  ref={theaterHostRef}
                  style={{
                    backgroundColor: '#0F172A',
                    borderRadius: 20,
                    overflow: 'hidden',
                    borderWidth: 2,
                    borderColor: '#22C55E',
                    padding: isCompact ? 10 : 14,
                    gap: 10,
                  }}
                >
                  {/* TITLE + SCENE COUNTER HEADER */}
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                    <Text style={{ color: '#FFFFFF', fontWeight: '900', fontSize: isCompact ? 15 : 17 }}>
                      🎬 {storyLang === 'ta' ? currentStory.title_ta : currentStory.title_en}
                    </Text>
                    <View style={{ backgroundColor: '#1E293B', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4, borderWidth: 1, borderColor: '#334155' }}>
                      <Text style={{ color: '#86EFAC', fontSize: 11.5, fontWeight: '900' }}>
                        {t(`Scene ${pageIdx + 1} / ${pages.length}`, `காட்சி ${pageIdx + 1} / ${pages.length}`)}
                      </Text>
                    </View>
                  </View>

                  {useCustomVideo ? (
                    <video
                      ref={videoElRef}
                      src={currentStory.video_url!.startsWith('http') ? currentStory.video_url! : `${apiUrl}${currentStory.video_url}`}
                      controls
                      preload="auto"
                      playsInline
                      onError={() => setCustomVideoFailed(true)}
                      onLoadedMetadata={() => {
                        const v = videoElRef.current;
                        if (v) {
                          v.volume = volume;
                          if (v.duration && !Number.isNaN(v.duration)) setVideoDurSec(v.duration);
                        }
                      }}
                      onPlay={() => setVideoPlaying(true)}
                      onPause={() => setVideoPlaying(false)}
                      onTimeUpdate={() => {
                        const v = videoElRef.current;
                        if (v) {
                          setVideoTimeSec(v.currentTime);
                          if (v.duration && !Number.isNaN(v.duration)) setVideoDurSec(v.duration);
                        }
                      }}
                      onEnded={() => {
                        setVideoPlaying(false);
                        setWatchCompleted(true);
                        void persistProgress(pages.length, true);
                      }}
                      style={{ width: '100%', maxHeight: 340, borderRadius: 12, backgroundColor: '#020617' }}
                    />
                  ) : (
                    /* CONTINUOUS ANIMATED CARTOON STAGE (Mobile + Desktop + Vercel Safe!) */
                    <View
                      style={{
                        width: '100%',
                        minHeight: isCompact ? 220 : 290,
                        borderRadius: 16,
                        overflow: 'hidden',
                        backgroundColor: '#BAE6FD',
                        borderWidth: 2,
                        borderColor: '#38BDF8',
                        position: 'relative',
                        justifyContent: 'center',
                        alignItems: 'center',
                        padding: 12,
                      }}
                    >
                      {/* Animated sky clouds & golden sun */}
                      <Animated.View
                        style={{
                          position: 'absolute',
                          top: 12,
                          left: 24,
                          transform: [
                            { translateX: cloudDrift.interpolate({ inputRange: [0, 1], outputRange: [0, 42] }) },
                          ],
                          opacity: 0.9,
                        }}
                      >
                        <Text style={{ fontSize: 28 }}>☁️</Text>
                      </Animated.View>
                      <Animated.View
                        style={{
                          position: 'absolute',
                          top: 16,
                          right: 26,
                          transform: [
                            { translateX: cloudDrift.interpolate({ inputRange: [0, 1], outputRange: [0, -34] }) },
                          ],
                        }}
                      >
                        <Text style={{ fontSize: 24 }}>☀️</Text>
                      </Animated.View>

                      {/* Lush green ground horizon */}
                      <View
                        style={{
                          position: 'absolute',
                          left: 0,
                          right: 0,
                          bottom: 0,
                          height: '28%',
                          backgroundColor: '#4ADE80',
                          borderTopWidth: 3,
                          borderTopColor: '#16A34A',
                        }}
                      />

                      {/* Scene illustration + live bobbing Leo mascot */}
                      <Animated.View
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: 10,
                          width: '100%',
                          opacity: sceneAnim.interpolate({ inputRange: [0, 1], outputRange: [0.35, 1] }),
                          transform: [
                            {
                              scale: sceneAnim.interpolate({ inputRange: [0, 1], outputRange: [0.95, 1] }),
                            },
                            {
                              translateY: cartoonBob.interpolate({
                                inputRange: [0, 1],
                                outputRange: [0, isPlaying ? -6 : -2],
                              }),
                            },
                          ],
                        }}
                      >
                        <Image
                          source={{ uri: sceneImgUri }}
                          style={{
                            width: isCompact ? 180 : 250,
                            height: isCompact ? 150 : 200,
                            borderRadius: 14,
                          }}
                          resizeMode="contain"
                        />
                        <Animated.View
                          style={{
                            transform: [
                              {
                                translateY: cartoonBob.interpolate({
                                  inputRange: [0, 1],
                                  outputRange: [0, isPlaying ? 5 : 1],
                                }),
                              },
                            ],
                          }}
                        >
                          <FunZoneMascot activity="reading" size={isCompact ? 76 : 104} />
                        </Animated.View>
                      </Animated.View>

                      {/* Overlay Play CTA when paused/idle at start */}
                      {!isPlaying && !watchCompleted ? (
                        <Pressable
                          accessibilityRole="button"
                          onPress={handlePlayCartoon}
                          style={{
                            position: 'absolute',
                            backgroundColor: 'rgba(22, 163, 74, 0.92)',
                            paddingHorizontal: 20,
                            paddingVertical: 11,
                            borderRadius: 999,
                            borderWidth: 2,
                            borderColor: '#FFFFFF',
                          }}
                        >
                          <Text style={{ color: '#FFFFFF', fontWeight: '900', fontSize: 14 }}>
                            ▶ {isPaused ? t('Resume Cartoon', 'தொடரவும்') : t('Play Cartoon', 'கதை இயக்கு')}
                          </Text>
                        </Pressable>
                      ) : null}
                    </View>
                  )}

                  {/* SYNCHRONIZED SUBTITLE CAPTIONS (STRICT EN / TA SEPARATION) */}
                  <View
                    style={{
                      backgroundColor: 'rgba(30, 41, 59, 0.95)',
                      borderRadius: 12,
                      paddingHorizontal: 14,
                      paddingVertical: 10,
                      borderWidth: 1,
                      borderColor: '#334155',
                    }}
                  >
                    <Text style={{ color: '#FEF08A', textAlign: 'center', fontWeight: '800', fontSize: isCompact ? 13.5 : 15, lineHeight: 22 }}>
                      {pageText}
                    </Text>
                  </View>

                  {/* CONTINUOUS TIMELINE & CARTOON CONTROLS (Play/Pause, Replay, Speed, Seek, Volume, Fullscreen) */}
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    {useCustomVideo ? (
                      <Pressable
                        accessibilityRole="button"
                        onPress={() => {
                          const v = videoElRef.current;
                          if (!v) return;
                          if (v.paused) void v.play().catch(() => {});
                          else v.pause();
                        }}
                        style={{ backgroundColor: '#16A34A', borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 }}
                      >
                        <Text style={{ color: '#FFFFFF', fontWeight: '900', fontSize: 12.5 }}>
                          {videoPlaying ? `⏸ ${t('Pause', 'நிறுத்து')}` : `▶ ${t('Play', 'இயக்கு')}`}
                        </Text>
                      </Pressable>
                    ) : (
                      <Pressable
                        accessibilityRole="button"
                        onPress={() => (isPlaying ? handlePauseCartoon() : handlePlayCartoon())}
                        style={{ backgroundColor: '#16A34A', borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 }}
                      >
                        <Text style={{ color: '#FFFFFF', fontWeight: '900', fontSize: 12.5 }}>
                          {isPlaying ? `⏸ ${t('Pause', 'நிறுத்து')}` : `▶ ${t('Play', 'இயக்கு')}`}
                        </Text>
                      </Pressable>
                    )}

                    <Pressable
                      accessibilityRole="button"
                      onPress={() => {
                        if (useCustomVideo && videoElRef.current) {
                          videoElRef.current.currentTime = 0;
                          setVideoTimeSec(0);
                          void videoElRef.current.play().catch(() => {});
                        } else {
                          handleReplayCartoon();
                        }
                      }}
                      style={{ backgroundColor: '#334155', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8 }}
                    >
                      <Text style={{ color: '#FFFFFF', fontWeight: '800', fontSize: 12 }}>
                        ↻ {t('Replay', 'மீண்டும்')}
                      </Text>
                    </Pressable>

                    {!useCustomVideo ? (
                      <Pressable
                        accessibilityRole="button"
                        onPress={() => {
                          const nxt = speedMode === 'normal' ? 'slow' : 'normal';
                          setSpeedMode(nxt);
                          if (isPlaying) void handlePlaySceneAt(pageIdx, nxt);
                        }}
                        style={{ backgroundColor: '#1E293B', borderWidth: 1, borderColor: '#475569', borderRadius: 999, paddingHorizontal: 11, paddingVertical: 7 }}
                      >
                        <Text style={{ color: '#E2E8F0', fontWeight: '800', fontSize: 12 }}>
                          {speedMode === 'slow' ? `🐢 ${t('Slow', 'மெதுவாக')}` : `🎚️ ${t('Normal', 'இயல்பு')}`}
                        </Text>
                      </Pressable>
                    ) : null}

                    {Platform.OS === 'web' ? (
                      <input
                        type="range"
                        aria-label="Seek story cartoon"
                        min={0}
                        max={useCustomVideo ? Math.max(1, Math.round(videoDurSec || 24)) : Math.max(1, pages.length - 1)}
                        value={
                          useCustomVideo
                            ? Math.min(Math.round(videoDurSec || 24), Math.round(videoTimeSec))
                            : pageIdx
                        }
                        onChange={(e: any) => {
                          const nxt = Number(e.target.value);
                          if (useCustomVideo && videoElRef.current) {
                            setVideoTimeSec(nxt);
                            videoElRef.current.currentTime = nxt;
                          } else {
                            void handlePlaySceneAt(nxt);
                          }
                        }}
                        style={{ flex: 1, minWidth: 90, accentColor: '#22C55E', cursor: 'pointer' }}
                      />
                    ) : null}

                    <Pressable
                      accessibilityRole="button"
                      onPress={() => setVolume((v) => (v > 0.2 ? 0.0 : 1.0))}
                      style={{ backgroundColor: '#1E293B', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 7 }}
                    >
                      <Text style={{ color: '#FFFFFF', fontWeight: '800', fontSize: 12 }}>
                        {volume > 0 ? '🔊' : '🔇'}
                      </Text>
                    </Pressable>

                    {Platform.OS === 'web' ? (
                      <Pressable
                        accessibilityRole="button"
                        onPress={handleToggleFullscreen}
                        style={{ backgroundColor: '#1E293B', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 7 }}
                      >
                        <Text style={{ color: '#FFFFFF', fontWeight: '800', fontSize: 12 }}>
                          {isFullscreen ? '🗗' : '⛶'}
                        </Text>
                      </Pressable>
                    ) : null}
                  </View>

                  {/* PROGRESS BAR */}
                  <View style={{ height: 6, borderRadius: 999, backgroundColor: '#1E293B', overflow: 'hidden' }}>
                    <View style={{ width: `${useCustomVideo && videoDurSec > 0 ? Math.round((videoTimeSec / videoDurSec) * 100) : overallProgressPct}%`, height: '100%', backgroundColor: '#22C55E' }} />
                  </View>

                  {/* MORAL OF THE STORY & 5-QUESTION QUIZ LAUNCH */}
                  <View
                    style={{
                      backgroundColor: watchCompleted ? '#FEF9C3' : '#1E293B',
                      borderRadius: 14,
                      borderWidth: 1.5,
                      borderColor: watchCompleted ? '#FACC15' : '#334155',
                      padding: 12,
                      gap: 10,
                    }}
                  >
                    <Text style={{ color: watchCompleted ? '#78350F' : '#FDE047', fontWeight: '900', fontSize: 13.5 }}>
                      ⭐ {t('Moral of the Story:', 'கதையின் நீதி:')}{' '}
                      {storyLang === 'ta' ? currentStory.moral_ta : currentStory.moral_en}
                    </Text>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, alignItems: 'center', justifyContent: 'space-between' }}>
                      <Text style={{ color: watchCompleted ? '#166534' : '#94A3B8', fontSize: 12, fontWeight: '800', flex: 1, minWidth: 160 }}>
                        {watchCompleted
                          ? t('Story complete! Take the 5-question quiz to earn XP & Dino Coins.', 'கதை முடிந்தது! XP & நாணயங்கள் பெற 5 கேள்வி வினாடி வினாவைச் செய்யுங்கள்.')
                          : t(`Watch through scene ${pages.length} to unlock completion, or take the quiz anytime:`, `அனைத்து காட்சிகளையும் பார்த்து முடியுங்கள் அல்லது வினாடி வினாவைத் தொடங்குங்கள்:`)}
                      </Text>
                      <Pressable
                        accessibilityRole="button"
                        onPress={() => {
                          stopNarration();
                          setQuizOpen(true);
                          setQIdx(0);
                          setSelectedAns([]);
                          setQuizFeedback(null);
                          setQuizResult(null);
                        }}
                        style={styles.storyQuizBtn}
                      >
                        <Text style={styles.storyQuizTxt}>
                          📝 {t(`Start ${quizQuestions.length}-Q Quiz`, `${quizQuestions.length} கேள்வி வினாடி வினா`)}
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                </View>
              );
            })()
          ) : null}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 12, width: '100%' },
  heroRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  heroCol: { flexDirection: 'column' },
  heroMid: { flex: 1, alignItems: 'center', gap: 8, minWidth: 0 },
  topActionStrip: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', gap: 10 },
  modeSeg: { flexDirection: 'row', gap: 6, backgroundColor: '#FFFFFF', borderRadius: 999, padding: 4 },
  segBtn: { borderRadius: 999, paddingHorizontal: 14, paddingVertical: 6 },
  segBtnActive: { backgroundColor: '#16A34A' },
  segBtnPurple: { backgroundColor: '#7C3AED' },
  segTxt: { fontSize: 13, fontWeight: '800', color: '#334155' },
  segTxtActive: { color: '#FFFFFF' },
  langPick: { flexDirection: 'row', backgroundColor: '#FFFFFF', borderRadius: 999, padding: 3, borderWidth: 1.5, borderColor: '#BBF7D0' },
  langBtn: { borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5 },
  langBtnActive: { backgroundColor: '#16A34A' },
  langTxt: { fontSize: 12, fontWeight: '900', color: '#1E293B' },
  langTxtActive: { color: '#FFFFFF' },
  catBar: { gap: 8, paddingVertical: 2 },
  catPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: '#FDE68A',
    paddingHorizontal: 13,
    paddingVertical: 6,
  },
  catPillActive: { backgroundColor: '#EC4899', borderColor: '#DB2777' },
  catIcon: { fontSize: 14 },
  catTxt: { fontSize: 12.5, fontWeight: '800', color: '#1E293B' },
  catTxtActive: { color: '#FFFFFF' },
  voiceWarnBanner: {
    backgroundColor: '#FEF3C7',
    borderColor: '#F59E0B',
    borderWidth: 1.5,
    borderRadius: radii.md,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  voiceWarnTxt: { fontSize: 12.5, fontWeight: '800', color: '#78350F' },
  mainRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  mainCol: { flexDirection: 'column' },
  fullWidth: { width: '100%' },
  storyListPanel: {
    width: 242,
    backgroundColor: '#FEFCE8',
    borderRadius: radii.xl,
    borderWidth: 2,
    borderColor: '#FDE047',
    padding: 10,
    gap: 8,
  },
  listHeader: { fontSize: 14, fontWeight: '900', color: '#14532D' },
  storyRowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    padding: 6,
  },
  storyRowActive: { backgroundColor: '#16A34A', borderColor: '#15803D' },
  storyThumb: { width: 52, height: 44, borderRadius: 8 },
  storyRowTextCol: { flex: 1, minWidth: 0, gap: 2 },
  storyTitleTxt: { fontSize: 12.5, fontWeight: '900', color: '#0F172A' },
  storyTitleActive: { color: '#FFFFFF' },
  storyMetaTxt: { fontSize: 11, fontWeight: '700', color: '#64748B' },
  storyMetaActive: { color: '#DCFCE7' },
  bookOuterWrap: { flex: 1, minWidth: 0, gap: 12 },
  openBookFrame: {
    flexDirection: 'row',
    backgroundColor: '#FFFBEB',
    borderRadius: radii.xl,
    borderWidth: 5,
    borderColor: '#B45309',
    padding: 12,
    gap: 12,
    minHeight: 350,
  },
  openBookCol: { flexDirection: 'column' },
  bookLeftPage: {
    flex: 1,
    minWidth: 0,
    backgroundColor: '#FEFCE8',
    borderRadius: radii.lg,
    borderWidth: 1.5,
    borderColor: '#FDE68A',
    padding: 8,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  storyBookDinoOverlay: {
    position: 'absolute',
    bottom: 24,
    left: 24,
    pointerEvents: 'none' as any,
  },
  bookSceneImg: { width: '100%', height: 270, borderRadius: 12 },
  bookSpineLine: { width: 4, backgroundColor: '#D97706', borderRadius: 999, opacity: 0.45 },
  bookRightPage: {
    flex: 1,
    minWidth: 0,
    backgroundColor: '#FEFCE8',
    borderRadius: radii.lg,
    borderWidth: 1.5,
    borderColor: '#FDE68A',
    padding: 14,
    justifyContent: 'space-between',
    gap: 10,
  },
  chapterWoodRibbon: {
    alignSelf: 'center',
    backgroundColor: '#92400E',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 6,
  },
  chapterWoodTxt: { fontSize: 15, fontWeight: '900', color: '#FEF08A', textAlign: 'center' },
  storySentencesBox: { flexDirection: 'row', flexWrap: 'wrap' },
  storyBodyTxt: { fontSize: 16.5, lineHeight: 26, fontWeight: '700', color: '#1E293B' },
  storySentenceActive: { backgroundColor: '#FEF08A', borderRadius: 4, color: '#14532D' },
  moralCard: {
    backgroundColor: '#FEF3C7',
    borderColor: '#FBBF24',
    borderWidth: 1.5,
    borderRadius: 12,
    padding: 10,
  },
  moralTxt: { fontSize: 13.5, fontWeight: '900', color: '#78350F' },
  audioBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#ECFDF5',
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: '#86EFAC',
    padding: 6,
  },
  audioPlayBtn: {
    width: 36,
    height: 36,
    borderRadius: 999,
    backgroundColor: '#16A34A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  audioPlayTxt: { color: '#FFFFFF', fontSize: 15, fontWeight: '900' },
  audioSubBtn: {
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#BBF7D0',
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  audioSubTxt: { fontSize: 12, fontWeight: '800', color: '#14532D' },
  bookBottomNav: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    backgroundColor: 'rgba(255,255,255,0.92)',
    borderRadius: radii.lg,
    padding: 10,
    borderWidth: 1.5,
    borderColor: '#BBF7D0',
  },
  pageBtn: {
    backgroundColor: '#EDE9FE',
    borderColor: '#C4B5FD',
    borderWidth: 1.5,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  pageBtnTxt: { fontSize: 13, fontWeight: '900', color: '#4C1D95' },
  pageDotsCol: { alignItems: 'center', gap: 4 },
  pageNumTxt: { fontSize: 12.5, fontWeight: '900', color: '#1E293B' },
  dotsRow: { flexDirection: 'row', gap: 5 },
  dot: { width: 8, height: 8, borderRadius: 999, backgroundColor: '#CBD5E1' },
  dotActive: { backgroundColor: '#16A34A', width: 16 },
  storyQuizBtn: {
    backgroundColor: '#F59E0B',
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 9,
  },
  storyQuizTxt: { fontSize: 13.5, fontWeight: '900', color: '#FFFFFF' },
  quizCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: radii.xl,
    borderWidth: 3,
    borderColor: '#FCD34D',
    padding: 18,
    gap: 14,
  },
  quizHeaderRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  quizTitle: { fontSize: 17, fontWeight: '900', color: '#78350F', flex: 1 },
  backToBookBtn: { backgroundColor: '#F1F5F9', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  backToBookTxt: { fontSize: 12.5, fontWeight: '800', color: '#0F172A' },
  qInner: { gap: 10 },
  qCounter: { fontSize: 12.5, fontWeight: '800', color: '#64748B' },
  qPrompt: { fontSize: 17, fontWeight: '900', color: '#0F172A' },
  optsList: { gap: 8 },
  optBtn: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    padding: 12,
  },
  optBtnPicked: { backgroundColor: '#DCFCE7', borderColor: '#16A34A', borderWidth: 2 },
  optTxt: { fontSize: 14.5, fontWeight: '800', color: '#1E293B' },
  optTxtPicked: { color: '#14532D' },
  qFeedbackTxt: { fontSize: 13.5, fontWeight: '800', color: '#15803D' },
  quizBtnsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'center' },
  retryQuizBtn: { backgroundColor: '#E2E8F0', borderRadius: 999, paddingHorizontal: 16, paddingVertical: 9 },
  retryQuizTxt: { fontSize: 13.5, fontWeight: '900', color: '#1E293B' },
  nextQBtn: { backgroundColor: '#2563EB', borderRadius: 999, paddingHorizontal: 18, paddingVertical: 9 },
  finishQuizBtn: { backgroundColor: '#16A34A', borderRadius: 999, paddingHorizontal: 18, paddingVertical: 9 },
  nextQTxt: { fontSize: 13.5, fontWeight: '900', color: '#FFFFFF' },
  quizResultBox: { alignItems: 'center', gap: 10, paddingVertical: 14 },
  resultScore: { fontSize: 22, fontWeight: '900', color: '#15803D' },
  resultMsg: { fontSize: 14.5, fontWeight: '800', color: '#334155', textAlign: 'center' },
});
