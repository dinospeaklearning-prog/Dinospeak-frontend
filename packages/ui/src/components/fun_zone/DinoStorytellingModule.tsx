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
  const [listenMode, setListenMode] = useState<'read' | 'listen'>('read');

  const [stories, setStories] = useState<StorySummary[]>([]);
  const [selectedStoryId, setSelectedStoryId] = useState<number | null>(null);
  const [pages, setPages] = useState<StoryPage[]>([]);
  const [quizQuestions, setQuizQuestions] = useState<StoryQuizQuestion[]>([]);
  const [pageIdx, setPageIdx] = useState(0);
  const [loading, setLoading] = useState(false);

  // Narration audio state (uploaded MP3/WAV or free Web SpeechSynthesis)
  const [isPlaying, setIsPlaying] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [speechRate, setSpeechRate] = useState(0.95);
  const [volume, setVolume] = useState(1.0);
  const [activeSentenceIdx, setActiveSentenceIdx] = useState<number>(-1);
  const [autoAdvanceStory, setAutoAdvanceStory] = useState(true);
  const [videoTimeSec, setVideoTimeSec] = useState(0);
  const [videoDurSec, setVideoDurSec] = useState(0);
  const [videoPlaying, setVideoPlaying] = useState(false);
  const [voiceWarning, setVoiceWarning] = useState<string | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const videoElRef = useRef<HTMLVideoElement | null>(null);
  const sceneAnim = useRef(new Animated.Value(0)).current;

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

  const stopNarration = useCallback(() => {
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
    setIsPlaying(false);
    setIsPaused(false);
    setActiveSentenceIdx(-1);
  }, []);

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
        const resumePage = Math.max(0, Math.min(pgs.length - 1, (body.story?.last_page_number || 1) - 1));
        setPageIdx(resumePage);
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

  const handlePlayNarration = () => {
    if (!currentPage) return;
    setVoiceWarning(null);

    if (isPaused) {
      if (audioElRef.current) {
        void audioElRef.current.play();
        setIsPaused(false);
        setIsPlaying(true);
        return;
      }
      if (Platform.OS === 'web' && 'speechSynthesis' in window) {
        window.speechSynthesis.resume();
        setIsPaused(false);
        setIsPlaying(true);
        return;
      }
    }

    stopNarration();
    setListenMode('listen');

    const audioUrl = storyLang === 'ta' ? currentPage.audio_ta_url : currentPage.audio_en_url;
    if (audioUrl && Platform.OS === 'web') {
      const audio = new window.Audio(audioUrl.startsWith('http') ? audioUrl : `${apiUrl}${audioUrl}`);
      audio.volume = volume;
      audio.playbackRate = speechRate;
      audio.onended = () => stopNarration();
      audioElRef.current = audio;
      setIsPlaying(true);
      void audio.play();
      return;
    }

    if (Platform.OS !== 'web' || typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setVoiceWarning(
        t(
          'Audio speech synthesis is unavailable on this browser. Please enjoy Read Along mode!',
          'உங்கள் உலாவியில் குரல் வாசிப்பு வசதி இல்லை. தயவுசெய்து வாசிப்பு முறையில் படியுங்கள்!'
        )
      );
      return;
    }

    const voices = window.speechSynthesis.getVoices();
    const targetPrefix = storyLang === 'ta' ? 'ta' : 'en';
    const matchedVoice = voices.find((v) => v.lang.toLowerCase().startsWith(targetPrefix));
    if (storyLang === 'ta' && !matchedVoice) {
      setVoiceWarning(
        t(
          'Tamil speech voice is not installed on this device. Enjoy bilingual Read Along mode or ask Admin to upload Tamil audio!',
          'இந்தச் சாதனத்தில் தமிழ் குரல் இல்லை. வாசிப்பு முறையில் படியுங்கள்!'
        )
      );
      return;
    }

    // Play sentence-by-sentence with real synchronized highlighting & optional auto-scene advance!
    let idx = 0;
    setIsPlaying(true);
    const speakNext = () => {
      if (idx >= sentences.length) {
        if (autoAdvanceStory && pageIdx < pages.length - 1) {
          setPageIdx((p) => p + 1);
          void persistProgress(pageIdx + 2, pageIdx + 1 === pages.length - 1);
          setActiveSentenceIdx(-1);
          setIsPlaying(false);
          setIsPaused(false);
        } else {
          stopNarration();
          void persistProgress(pageIdx + 1, true);
        }
        return;
      }
      setActiveSentenceIdx(idx);
      const utt = new SpeechSynthesisUtterance(sentences[idx]);
      if (matchedVoice) utt.voice = matchedVoice;
      utt.lang = storyLang === 'ta' ? 'ta-IN' : 'en-US';
      utt.rate = speechRate;
      utt.volume = volume;
      utt.onend = () => {
        idx += 1;
        speakNext();
      };
      utt.onerror = () => stopNarration();
      window.speechSynthesis.speak(utt);
    };
    speakNext();
  };

  const handlePauseNarration = () => {
    if (audioElRef.current) {
      audioElRef.current.pause();
      setIsPaused(true);
      setIsPlaying(false);
    } else if (Platform.OS === 'web' && 'speechSynthesis' in window) {
      window.speechSynthesis.pause();
      setIsPaused(true);
      setIsPlaying(false);
    }
  };

  const goToPage = useCallback(
    (nextIdx: number) => {
      stopNarration();
      const clamped = Math.max(0, Math.min(pages.length - 1, nextIdx));
      setPageIdx(clamped);
      const isLast = clamped === pages.length - 1;
      void persistProgress(clamped + 1, isLast);
    },
    [stopNarration, pages.length, persistProgress]
  );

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
            subtitle={t('Read • Listen • Learn • Grow', 'படி • கேள் • கற்றுக்கொள் • வளர்')}
            compact={isCompact}
          />
          <View style={styles.topActionStrip}>
            <View style={styles.modeSeg}>
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  stopNarration();
                  setListenMode('read');
                }}
                style={[styles.segBtn, listenMode === 'read' && styles.segBtnActive]}
              >
                <Text style={[styles.segTxt, listenMode === 'read' && styles.segTxtActive]}>
                  📖 {t('Read Along', 'சேர்ந்து படி')}
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  setListenMode('listen');
                  handlePlayNarration();
                }}
                style={[styles.segBtn, listenMode === 'listen' && styles.segBtnPurple]}
              >
                <Text style={[styles.segTxt, listenMode === 'listen' && styles.segTxtActive]}>
                  🎧 {t('Listen to Story', 'கதையைக் கேள்')}
                </Text>
              </Pressable>
            </View>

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
        {/* LEFT ILLUSTRATED STORY COLLECTION */}
        <View style={[styles.storyListPanel, !isDesktop && styles.fullWidth]}>
          <Text style={styles.listHeader}>
            📚 {t(`Story Collection (${stories.length})`, `கதைகள் (${stories.length})`)}
          </Text>
          {loading ? <ActivityIndicator size="small" color="#16A34A" /> : null}
          <ScrollView style={isDesktop ? { maxHeight: 440 } : { maxHeight: 220 }} contentContainerStyle={{ gap: 6 }}>
            {stories.map((st) => {
              const active = st.id === selectedStoryId;
              const thumbUri = st.cover_image_url ? `${apiUrl}${st.cover_image_url}` : getStorySceneUri(st.cover_key);
              return (
                <Pressable
                  key={st.id}
                  accessibilityRole="button"
                  onPress={() => setSelectedStoryId(st.id)}
                  style={[styles.storyRowCard, active && styles.storyRowActive]}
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
                          ? `✓ ${t('Read', 'படித்தது')}`
                          : `${st.page_count} ${t('pages', 'பக்கங்கள்')}`}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {/* CENTER-RIGHT OPEN BOOK OR STORY QUIZ */}
        <View style={[styles.bookOuterWrap, !isDesktop && styles.fullWidth]}>
          {quizOpen && currentStory ? (
            <View style={styles.quizCard}>
              <View style={styles.quizHeaderRow}>
                <Text style={styles.quizTitle}>
                  📝 {t('Story Quiz:', 'கதை வினாடி வினா:')} {storyLang === 'ta' ? currentStory.title_ta : currentStory.title_en}
                </Text>
                <Pressable accessibilityRole="button" onPress={() => setQuizOpen(false)} style={styles.backToBookBtn}>
                  <Text style={styles.backToBookTxt}>📖 {t('Back to Book', 'புத்தகத்திற்குத் திரும்பு')}</Text>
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
                        setQuizResult(null);
                        setSelectedAns([]);
                        setQIdx(0);
                        setQuizFeedback(null);
                      }}
                      style={styles.retryQuizBtn}
                    >
                      <Text style={styles.retryQuizTxt}>↻ {t('Retry Quiz', 'மீண்டும் செய்')}</Text>
                    </Pressable>
                    <Pressable accessibilityRole="button" onPress={() => setQuizOpen(false)} style={styles.nextQBtn}>
                      <Text style={styles.nextQTxt}>📖 {t('Back to Story', 'கதைக்குச் செல்')}</Text>
                    </Pressable>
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
            <>
              {/* STORY CARTOON STATUS BANNER */}
              <View style={{ backgroundColor: currentStory.video_url ? '#ECFDF5' : '#FFFBEB', borderRadius: 12, borderWidth: 1, borderColor: currentStory.video_url ? '#86EFAC' : '#FCD34D', paddingHorizontal: 12, paddingVertical: 8 }}>
                <Text style={{ fontSize: 12, fontWeight: '800', color: currentStory.video_url ? '#166534' : '#92400E' }}>
                  {storyLang === 'ta' && currentStory.video_url && !currentPage.audio_ta_url
                    ? t('🎬 Animated Cartoon Video playing with synchronized Tamil subtitles (Voice track uses English narration unless custom Tamil audio is uploaded).', '🎬 அனிமேஷன் கதை வீடியோ + தமிழ்த் துணைத் தலைப்புகளுடன் இயங்குகிறது (தனித் தமிழ் குரல் பதிவேற்றும் வரை ஆங்கிலக் குரல் ஒலிக்கும்).')
                    : currentStory.video_url
                    ? t('🎬 Animated Cartoon Story Video with Continuous Scene Playback & Synced Subtitles', '🎬 தொடர் காட்சி மாற்றம் மற்றும் துணைத் தலைப்புகளுடன் அனிமேஷன் கதை வீடியோ!')
                    : t('📖 Animated Scene-Transition Storyboard & Auto-Advance Playback.', '📖 தானியங்கி காட்சி மாற்றம் + குரல் வாசிப்பு.')}
                </Text>
              </View>

              {/* ANIMATED CARTOON MP4/WEBM WITH PLAY, PAUSE, REPLAY, SEEK & SYNCHRONIZED BILINGUAL SUBTITLES */}
              {currentStory.video_url && Platform.OS === 'web' ? (
                <View style={{ backgroundColor: '#0F172A', borderRadius: 18, overflow: 'hidden', borderWidth: 2, borderColor: '#22C55E', padding: 10, gap: 8 }}>
                  <video
                    ref={videoElRef}
                    src={currentStory.video_url.startsWith('http') ? currentStory.video_url : `${apiUrl}${currentStory.video_url}`}
                    controls
                    preload="auto"
                    playsInline
                    onLoadedMetadata={() => {
                      const v = videoElRef.current;
                      if (v) {
                        v.volume = volume;
                        v.playbackRate = speechRate;
                        if (v.duration && !Number.isNaN(v.duration)) setVideoDurSec(v.duration);
                      }
                    }}
                    onPlay={() => setVideoPlaying(true)}
                    onPause={() => setVideoPlaying(false)}
                    onTimeUpdate={() => {
                      const v = videoElRef.current;
                      if (v) {
                        const tNow = v.currentTime;
                        setVideoTimeSec(tNow);
                        if (v.duration && !Number.isNaN(v.duration)) setVideoDurSec(v.duration);
                        const cueMatch = vttCues.find((c) => tNow >= c.startSec && tNow <= c.endSec);
                        if (cueMatch && pages.length > 0) {
                          const targetIdx = Math.max(0, Math.min(pages.length - 1, cueMatch.scene - 1));
                          if (targetIdx !== pageIdx) setPageIdx(targetIdx);
                        }
                      }
                    }}
                    onEnded={() => {
                      setVideoPlaying(false);
                      void persistProgress(pages.length, true);
                    }}
                    style={{ width: '100%', maxHeight: 340, borderRadius: 12, backgroundColor: '#020617' }}
                  />
                  {/* SYNCHRONIZED SUBTITLE CAPTIONS */}
                  <View style={{ backgroundColor: 'rgba(15,23,42,0.88)', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8, borderWidth: 1, borderColor: '#334155' }}>
                    <Text style={{ color: '#FEF08A', textAlign: 'center', fontWeight: '800', fontSize: 13.5, lineHeight: 20 }}>
                      {activeVttCue
                        ? (storyLang === 'ta' ? activeVttCue.ta : activeVttCue.en)
                        : (sentences[Math.max(0, activeSentenceIdx)] || pageText)}
                    </Text>
                  </View>
                  {/* UNIFIED PLAY, PAUSE, REPLAY & TIMELINE SEEK CONTROLS */}
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => {
                        const v = videoElRef.current;
                        if (!v) return;
                        if (v.paused) {
                          void v.play().catch(() => {});
                        } else {
                          v.pause();
                        }
                      }}
                      style={{ backgroundColor: '#16A34A', borderRadius: 999, paddingHorizontal: 14, paddingVertical: 7 }}
                    >
                      <Text style={{ color: '#FFFFFF', fontWeight: '900', fontSize: 12.5 }}>
                        {videoPlaying ? `⏸ ${t('Pause Cartoon', 'இடைநிறுத்து')}` : `▶ ${t('Play Cartoon', 'கதை இயக்கு')}`}
                      </Text>
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => {
                        const v = videoElRef.current;
                        if (!v) return;
                        v.currentTime = 0;
                        setVideoTimeSec(0);
                        void v.play().catch(() => {});
                      }}
                      style={{ backgroundColor: '#334155', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7 }}
                    >
                      <Text style={{ color: '#FFFFFF', fontWeight: '800', fontSize: 12 }}>
                        ↻ {t('Replay Cartoon', 'மீண்டும் இயக்கு')}
                      </Text>
                    </Pressable>
                    <input
                      type="range"
                      aria-label="Seek story cartoon"
                      min={0}
                      max={Math.max(1, Math.round(videoDurSec || 24))}
                      value={Math.min(Math.round(videoDurSec || 24), Math.round(videoTimeSec))}
                      onChange={(e: any) => {
                        const nxt = Number(e.target.value);
                        setVideoTimeSec(nxt);
                        if (videoElRef.current) videoElRef.current.currentTime = nxt;
                      }}
                      style={{ flex: 1, minWidth: 110, accentColor: '#22C55E', cursor: 'pointer' }}
                    />
                    <Text style={{ color: '#E2E8F0', fontWeight: '800', fontSize: 12 }}>
                      {Math.floor(videoTimeSec)}s / {Math.floor(videoDurSec || 24)}s
                    </Text>
                  </View>
                </View>
              ) : null}

              {/* OPEN DOUBLE-PAGE DIGITAL STORYBOOK WITH ANIMATED SCENE TRANSITIONS */}
              <View style={[styles.openBookFrame, !isDesktop && styles.openBookCol]}>
                {/* LEFT ILLUSTRATED ANIMATED SCENE */}
                <Animated.View
                  style={[
                    styles.bookLeftPage,
                    {
                      opacity: sceneAnim.interpolate({ inputRange: [0, 1], outputRange: [0.35, 1] }),
                      transform: [{ scale: sceneAnim.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1] }) }],
                    },
                  ]}
                >
                  <Image
                    source={{
                      uri: currentPage.illustration_image_url
                        ? `${apiUrl}${currentPage.illustration_image_url}`
                        : getStorySceneUri(currentPage.illustration_key),
                    }}
                    style={styles.bookSceneImg}
                    resizeMode="contain"
                  />
                  {!currentPage.illustration_image_url &&
                  (currentStory.cover_key === 'kind_dino' || currentPage.illustration_key.includes('dino')) ? (
                    <View style={styles.storyBookDinoOverlay}>
                      <FunZoneMascot activity="reading" size={114} />
                    </View>
                  ) : null}
                </Animated.View>

                {/* CENTER BOOK SPINE CREASE ON DESKTOP */}
                {isDesktop ? <View style={styles.bookSpineLine} /> : null}

                {/* RIGHT STORY TEXT PAGE */}
                <View style={styles.bookRightPage}>
                  <View style={styles.chapterWoodRibbon}>
                    <Text style={styles.chapterWoodTxt}>
                      {storyLang === 'ta' ? currentStory.title_ta : currentStory.title_en}
                    </Text>
                  </View>

                  <View style={styles.storySentencesBox}>
                    {sentences.map((sent, sIdx) => {
                      const active = isPlaying && activeSentenceIdx === sIdx;
                      return (
                        <Text key={sIdx} style={[styles.storyBodyTxt, active && styles.storySentenceActive]}>
                          {sent}{' '}
                        </Text>
                      );
                    })}
                  </View>

                  <View style={styles.moralCard}>
                    <Text style={styles.moralTxt}>
                      ⭐ {t('Moral:', 'நீதி:')} {storyLang === 'ta' ? currentStory.moral_ta : currentStory.moral_en}
                    </Text>
                  </View>

                  {/* BOOK AUDIO NARRATION CONTROLS */}
                  <View style={styles.audioBar}>
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => (isPlaying ? handlePauseNarration() : handlePlayNarration())}
                      style={styles.audioPlayBtn}
                    >
                      <Text style={styles.audioPlayTxt}>{isPlaying ? '⏸' : '▶'}</Text>
                    </Pressable>
                    <Pressable accessibilityRole="button" onPress={handlePlayNarration} style={styles.audioSubBtn}>
                      <Text style={styles.audioSubTxt}>↻ {t('Replay', 'மீண்டும்')}</Text>
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => setSpeechRate((r) => (r >= 1.1 ? 0.8 : Number((r + 0.15).toFixed(2))))}
                      style={styles.audioSubBtn}
                    >
                      <Text style={styles.audioSubTxt}>{speechRate}x</Text>
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => setAutoAdvanceStory((a) => !a)}
                      style={[styles.audioSubBtn, autoAdvanceStory && { backgroundColor: '#DCFCE7', borderColor: '#16A34A' }]}
                    >
                      <Text style={styles.audioSubTxt}>
                        🎞️ {autoAdvanceStory ? t('Auto-Scene ON', 'தானியங்கி காட்சி ON') : t('Auto-Scene OFF', 'தானியங்கி OFF')}
                      </Text>
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => setVolume((v) => (v > 0.2 ? 0.0 : 1.0))}
                      style={styles.audioSubBtn}
                    >
                      <Text style={styles.audioSubTxt}>{volume > 0 ? '🔊' : '🔇'}</Text>
                    </Pressable>
                  </View>
                </View>
              </View>

              {/* BOTTOM PAGE NAVIGATION + STORY QUIZ CTA */}
              <View style={styles.bookBottomNav}>
                <Pressable
                  accessibilityRole="button"
                  disabled={pageIdx <= 0}
                  onPress={() => goToPage(pageIdx - 1)}
                  style={[styles.pageBtn, pageIdx <= 0 && { opacity: 0.45 }]}
                >
                  <Text style={styles.pageBtnTxt}>◀ {t('Previous Page', 'முந்தைய பக்கம்')}</Text>
                </Pressable>

                <View style={styles.pageDotsCol}>
                  <Text style={styles.pageNumTxt}>
                    {t(`Page ${pageIdx + 1} of ${pages.length}`, `பக்கம் ${pageIdx + 1} / ${pages.length}`)}
                  </Text>
                  <View style={styles.dotsRow}>
                    {pages.map((p, pi) => (
                      <View key={p.id} style={[styles.dot, pi === pageIdx && styles.dotActive]} />
                    ))}
                  </View>
                </View>

                <Pressable
                  accessibilityRole="button"
                  disabled={pageIdx >= pages.length - 1}
                  onPress={() => goToPage(pageIdx + 1)}
                  style={[styles.pageBtn, pageIdx >= pages.length - 1 && { opacity: 0.45 }]}
                >
                  <Text style={styles.pageBtnTxt}>{t('Next Page', 'அடுத்த பக்கம்')} ▶</Text>
                </Pressable>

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
                  <Text style={styles.storyQuizTxt}>📝 {t('Story Quiz', 'கதை வினாடி வினா')}</Text>
                </Pressable>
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
  quizBtnsRow: { flexDirection: 'row', gap: 10, justifyContent: 'flex-end' },
  retryQuizBtn: { backgroundColor: '#E2E8F0', borderRadius: 999, paddingHorizontal: 16, paddingVertical: 9 },
  retryQuizTxt: { fontSize: 13.5, fontWeight: '900', color: '#1E293B' },
  nextQBtn: { backgroundColor: '#2563EB', borderRadius: 999, paddingHorizontal: 18, paddingVertical: 9 },
  finishQuizBtn: { backgroundColor: '#16A34A', borderRadius: 999, paddingHorizontal: 18, paddingVertical: 9 },
  nextQTxt: { fontSize: 13.5, fontWeight: '900', color: '#FFFFFF' },
  quizResultBox: { alignItems: 'center', gap: 10, paddingVertical: 14 },
  resultScore: { fontSize: 22, fontWeight: '900', color: '#15803D' },
  resultMsg: { fontSize: 14.5, fontWeight: '800', color: '#334155', textAlign: 'center' },
});
