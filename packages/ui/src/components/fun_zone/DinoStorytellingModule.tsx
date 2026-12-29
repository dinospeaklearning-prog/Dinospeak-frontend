import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useResponsive } from '../../hooks/useResponsive';
import { useAdBusyGuard } from '../ads/DinoAdvertisementContext';
import { useLanguage } from '../../theme/LanguageContext';
import { useRegisterBackStep } from '../../theme/NavigationHistoryContext';
import { useStudentAuth } from '../../theme/StudentAuthContext';
import { radii } from '../../theme/tokens';
import forestBannerBg from '../../assets/funzone-forest-banner.webp';
import { getStorySceneUri } from './FunZoneArtAssets';
import { FunZoneMascot, WoodenTitleBoard } from './FunZoneShared';
import { extractYoutubeIdClient, YouTubeEmbedPlayer } from './YouTubeEmbedPlayer';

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
  description?: string;
  cover_key: string;
  cover_image_url?: string | null;
  thumbnail_url?: string | null;
  video_url?: string | null;
  youtube_video_id?: string | null;
  duration_seconds: number;
  subtitles_vtt?: string | null;
  moral_en: string;
  moral_ta: string;
  language_mode: string;
  class_min: number;
  class_max: number;
  read_completed: boolean;
  quiz_completed: boolean;
  quiz_score_percent: number;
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
  { key: 'all', icon: '📖', en: 'All Stories', ta: 'அனைத்து கதைகள்' },
  { key: 'moral', icon: '⭐', en: 'Moral Stories', ta: 'நீதிக் கதைகள்' },
  { key: 'animal', icon: '🐾', en: 'Animal Stories', ta: 'விலங்குக் கதைகள்' },
  { key: 'bedtime', icon: '🌙', en: 'Bedtime Stories', ta: 'இரவு கதைகள்' },
  { key: 'educational', icon: '🎓', en: 'Educational Stories', ta: 'கல்விக் கதைகள்' },
  { key: 'folk', icon: '🌸', en: 'Folk Tales', ta: 'நாட்டுப்புறக் கதைகள்' },
];

const CARD_PALETTES = [
  { bg: '#FEF9C3', border: '#FDE047' },
  { bg: '#FCE7F3', border: '#F9A8D4' },
  { bg: '#E0F2FE', border: '#7DD3FC' },
  { bg: '#DCFCE7', border: '#86EFAC' },
  { bg: '#F3E8FF', border: '#D8B4FE' },
];

const storiesCache = new Map<string, StorySummary[]>();

function fmtTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem < 10 ? '0' : ''}${rem}`;
}

interface VttCue {
  start: number;
  end: number;
  text: string;
}

function parseVttTimestamp(ts: string): number {
  const parts = ts.trim().replace(',', '.').split(':');
  if (parts.length === 3) {
    return Number(parts[0]) * 3600 + Number(parts[1]) * 60 + Number(parts[2]);
  }
  if (parts.length === 2) {
    return Number(parts[0]) * 60 + Number(parts[1]);
  }
  return Number(parts[0]) || 0;
}

function parseVttCues(vtt?: string | null): VttCue[] {
  if (!vtt) return [];
  const lines = vtt.replace(/\r/g, '').split('\n');
  const cues: VttCue[] = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line.includes('-->')) continue;
    const [startRaw, endRaw] = line.split('-->');
    const start = parseVttTimestamp(startRaw);
    const end = parseVttTimestamp((endRaw || '').trim().split(' ')[0]);
    const textLines: string[] = [];
    i++;
    while (i < lines.length && lines[i].trim() !== '') {
      textLines.push(lines[i].trim());
      i++;
    }
    if (textLines.length > 0 && !Number.isNaN(start) && !Number.isNaN(end)) {
      cues.push({ start, end, text: textLines.join(' ') });
    }
  }
  return cues;
}

export function DinoStorytellingModule({ apiUrl, onCoinsChanged }: DinoStorytellingModuleProps) {
  const { width } = useResponsive();
  const { isTamil, t } = useLanguage();
  const { sessionToken, handleUnauthorized, refreshProfile } = useStudentAuth();

  const isWide = width >= 760;
  const isTightPhone = width < 360;
  const activeLang: 'en' | 'ta' = isTamil ? 'ta' : 'en';

  const [category, setCategory] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const initialCacheKey = `${activeLang}:all:`;
  const [stories, setStories] = useState<StorySummary[]>(
    () => storiesCache.get(initialCacheKey) ?? []
  );
  const [selectedStory, setSelectedStory] = useState<StorySummary | null>(null);
  const [quizQuestions, setQuizQuestions] = useState<StoryQuizQuestion[]>([]);
  const [loadingList, setLoadingList] = useState<boolean>(
    () => !storiesCache.has(initialCacheKey)
  );
  const [listError, setListError] = useState<string | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [brokenThumbs, setBrokenThumbs] = useState<Record<number, boolean>>({});

  // Video ended -> Story Completed -> Moral + Start Quiz
  const [videoEnded, setVideoEnded] = useState(false);
  const [videoRewardMsg, setVideoRewardMsg] = useState<string | null>(null);
  const [playerReplayKey, setPlayerReplayKey] = useState(0);
  const [captionsOn, setCaptionsOn] = useState(true);
  const [curVideoSec, setCurVideoSec] = useState(0);
  const [durVideoSec, setDurVideoSec] = useState(0);
  const [watchWarning, setWatchWarning] = useState<string | null>(null);
  useAdBusyGuard('storytelling_playback_active', selectedStory !== null);

  const watchedSecondsRef = useRef(0);
  const isPlayingRef = useRef(false);
  const lastTickMsRef = useRef(0);
  const quizAdvanceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const autoReturnTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // 5-Question Comprehension Quiz state
  const [quizOpen, setQuizOpen] = useState(false);

  useRegisterBackStep(
    Boolean(selectedStory),
    `story-player-${selectedStory?.id ?? 'none'}`,
    () => {
      setSelectedStory(null);
      setQuizOpen(false);
    },
  );
  useRegisterBackStep(
    Boolean(selectedStory && quizOpen),
    `story-quiz-${selectedStory?.id ?? 'none'}`,
    () => setQuizOpen(false),
  );
  const [qIdx, setQIdx] = useState(0);
  const [selectedAns, setSelectedAns] = useState<number[]>([]);
  const [checkedQuestions, setCheckedQuestions] = useState<Record<number, boolean>>({});
  const [submittingQuiz, setSubmittingQuiz] = useState(false);
  const [quizResult, setQuizResult] = useState<{
    score_percent: number;
    correct_count: number;
    total_questions: number;
    passed: boolean;
    message: string;
  } | null>(null);

  const loadStories = useCallback(async () => {
    if (!sessionToken) return;
    const trimmedQ = searchQuery.trim();
    const cacheKey = `${activeLang}:${category}:${trimmedQ.toLowerCase()}`;
    const cached = storiesCache.get(cacheKey);
    if (cached) {
      setStories(cached);
      setLoadingList(false);
    } else {
      setLoadingList(true);
    }
    setListError(null);
    try {
      const params = new URLSearchParams();
      params.set('language', activeLang);
      if (category !== 'all') params.set('category', category);
      if (trimmedQ) params.set('q', trimmedQ);
      const res = await fetch(`${apiUrl}/student/fun-zone/stories?${params.toString()}`, {
        headers: { Authorization: `Bearer ${sessionToken}` },
      });
      if (res.status === 401) {
        handleUnauthorized();
        return;
      }
      if (!res.ok) {
        if (!cached) {
          setListError(
            t('Could not load stories right now. Please tap Retry.', 'கதைகளை ஏற்ற முடியவில்லை. மீண்டும் முயற்சிக்கவும்.')
          );
        }
        return;
      }
      const list = (await res.json()) as StorySummary[];
      storiesCache.set(cacheKey, list);
      setStories(list);
    } catch {
      if (!cached) {
        setListError(
          t('Network error while loading stories. Please tap Retry.', 'இணைய பிழை. மீண்டும் முயற்சிக்கவும்.')
        );
      }
    } finally {
      setLoadingList(false);
    }
  }, [apiUrl, activeLang, category, searchQuery, sessionToken, handleUnauthorized, t]);

  useEffect(() => {
    setSelectedStory(null);
    setQuizOpen(false);
    setQuizResult(null);
    setVideoEnded(false);
    setVideoRewardMsg(null);
  }, [activeLang]);

  useEffect(() => {
    const delay = searchQuery.trim() ? 160 : 0;
    const timer = setTimeout(() => {
      void loadStories();
    }, delay);
    return () => clearTimeout(timer);
  }, [category, searchQuery, activeLang, loadStories]);

  const clearAllTimers = useCallback(() => {
    if (quizAdvanceTimerRef.current) {
      clearTimeout(quizAdvanceTimerRef.current);
      quizAdvanceTimerRef.current = null;
    }
    if (autoReturnTimerRef.current) {
      clearTimeout(autoReturnTimerRef.current);
      autoReturnTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => clearAllTimers();
  }, [clearAllTimers]);

  const openStory = useCallback(
    async (summary: StorySummary) => {
      if (!sessionToken) return;
      clearAllTimers();
      watchedSecondsRef.current = 0;
      isPlayingRef.current = false;
      lastTickMsRef.current = 0;
      setCurVideoSec(0);
      setDurVideoSec(summary.duration_seconds || 0);
      setWatchWarning(null);
      setSelectedStory(summary);
      setQuizQuestions([]);
      setQuizOpen(false);
      setQuizResult(null);
      setVideoRewardMsg(null);
      setVideoEnded(Boolean(summary.read_completed));
      setQIdx(0);
      setSelectedAns([]);
      setCheckedQuestions({});
      setLoadingDetail(true);
      try {
        const res = await fetch(`${apiUrl}/student/fun-zone/stories/${summary.id}`, {
          headers: { Authorization: `Bearer ${sessionToken}` },
        });
        if (res.status === 401) {
          handleUnauthorized();
          return;
        }
        if (res.ok) {
          const data = await res.json();
          if (data.story) setSelectedStory(data.story);
          setQuizQuestions(data.quiz_questions || []);
          const qCount = (data.quiz_questions || []).length;
          setSelectedAns(new Array(qCount).fill(-1));
        }
      } finally {
        setLoadingDetail(false);
      }
    },
    [apiUrl, sessionToken, handleUnauthorized, clearAllTimers]
  );

  const handleVideoEnded = useCallback(async () => {
    if (!selectedStory || !sessionToken) return;
    if (isPlayingRef.current && lastTickMsRef.current > 0) {
      watchedSecondsRef.current += Math.min(2, (Date.now() - lastTickMsRef.current) / 1000);
      isPlayingRef.current = false;
    }
    const effectiveDur = durVideoSec || selectedStory.duration_seconds || 30;
    const minRequired = Math.min(20, Math.max(4, Math.floor(effectiveDur * 0.45)));
    if (!selectedStory.read_completed && watchedSecondsRef.current < minRequired) {
      setWatchWarning(
        t(
          'Watch the full story video first instead of skipping to the end so we know you heard it!',
          'கதையை முன்னோக்கித் தள்ளாமல் முழுமையாகப் பார்த்த பின்னரே வினாடி வினா திறக்கும்!'
        )
      );
      return;
    }
    setWatchWarning(null);
    setVideoEnded(true);
    try {
      const res = await fetch(`${apiUrl}/student/fun-zone/stories/${selectedStory.id}/progress`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${sessionToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ last_page_number: 1, mark_read_completed: true }),
      });
      if (res.status === 401) {
        handleUnauthorized();
        return;
      }
      if (res.ok) {
        const data = await res.json();
        setVideoRewardMsg(data?.message || null);
        setSelectedStory((prev) => (prev ? { ...prev, read_completed: true } : prev));
        setStories((prev) =>
          prev.map((s) => (s.id === selectedStory.id ? { ...s, read_completed: true } : s))
        );
        void refreshProfile(apiUrl);
        onCoinsChanged?.();
      }
    } catch {
      // keep videoEnded = true so Start Quiz stays unlocked
    }
  }, [apiUrl, selectedStory, durVideoSec, sessionToken, handleUnauthorized, refreshProfile, onCoinsChanged, t]);

  const startQuiz = useCallback(() => {
    clearAllTimers();
    setQuizOpen(true);
    setQIdx(0);
    setSelectedAns(new Array(quizQuestions.length).fill(-1));
    setCheckedQuestions({});
    setQuizResult(null);
  }, [quizQuestions.length, clearAllTimers]);

  const submitQuiz = useCallback(async () => {
    if (!selectedStory || !sessionToken) return;
    setSubmittingQuiz(true);
    try {
      const res = await fetch(`${apiUrl}/student/fun-zone/stories/${selectedStory.id}/quiz`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${sessionToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ selected_indices: selectedAns }),
      });
      if (res.status === 401) {
        handleUnauthorized();
        return;
      }
      if (res.ok) {
        const data = await res.json();
        setQuizResult({
          score_percent: data.score_percent,
          correct_count: data.correct_count,
          total_questions: data.total_questions,
          passed: data.passed,
          message: data.reward?.message || '',
        });
        if (data.passed) {
          setSelectedStory((prev) =>
            prev ? { ...prev, quiz_completed: true, quiz_score_percent: data.score_percent } : prev
          );
          setStories((prev) =>
            prev.map((s) =>
              s.id === selectedStory.id
                ? { ...s, quiz_completed: true, quiz_score_percent: data.score_percent }
                : s
            )
          );
        }
        void refreshProfile(apiUrl);
        onCoinsChanged?.();
        clearAllTimers();
        autoReturnTimerRef.current = setTimeout(() => {
          setSelectedStory(null);
          setQuizOpen(false);
          setQuizResult(null);
        }, 2800);
      }
    } finally {
      setSubmittingQuiz(false);
    }
  }, [apiUrl, selectedStory, sessionToken, selectedAns, handleUnauthorized, refreshProfile, onCoinsChanged, clearAllTimers]);

  const displayTitle = (s: StorySummary) =>
    activeLang === 'ta' ? s.title_ta || s.title_en : s.title_en;

  const displayDescription = (s: StorySummary) => {
    if (activeLang === 'ta') {
      if (s.language_mode === 'ta' && s.description) return s.description;
      return s.moral_ta || s.description || s.moral_en;
    }
    return s.description || s.moral_en;
  };

  const displayMoral = (s: StorySummary) =>
    activeLang === 'ta' ? s.moral_ta || s.moral_en : s.moral_en;

  const getThumbUrl = (s: StorySummary): string => {
    if (brokenThumbs[s.id]) return getStorySceneUri(s.cover_key);
    if (s.thumbnail_url) return s.thumbnail_url;
    if (s.cover_image_url) return s.cover_image_url;
    const ytId = s.youtube_video_id || extractYoutubeIdClient(s.video_url);
    if (ytId) return `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg`;
    return getStorySceneUri(s.cover_key);
  };

  // ── 5-QUESTION COMPREHENSION QUIZ VIEW ────────────────────────────────────
  if (selectedStory && quizOpen) {
    const totalQ = quizQuestions.length;
    const currentQ = quizQuestions[qIdx];

    if (quizResult) {
      return (
        <View style={styles.root}>
          <View style={styles.quizCard}>
            <Text style={styles.quizResultEmoji}>{quizResult.passed ? '🏆' : '🌟'}</Text>
            <Text style={styles.quizResultTitle}>
              {quizResult.passed
                ? t('Awesome Job! Story Quiz Passed!', 'அருமை! கதை வினாடி வினாவில் வெற்றி!')
                : t('Good Effort! Try Again for 60%+', 'நல்ல முயற்சி! மீண்டும் முயற்சி செய்யுங்கள்')}
            </Text>
            <View style={styles.scoreBadgeBig}>
              <Text style={styles.scoreBadgeBigTxt}>
                {quizResult.correct_count} / {quizResult.total_questions} ({quizResult.score_percent}%)
              </Text>
            </View>
            {quizResult.message ? (
              <Text style={styles.quizRewardText}>{quizResult.message}</Text>
            ) : null}

            <View style={styles.moralCard}>
              <Text style={styles.moralTitle}>⭐ {t('Moral of the Story', 'கதையின் நீதி')}</Text>
              <Text style={styles.moralBody}>{displayMoral(selectedStory)}</Text>
            </View>

            <View style={styles.quizEndBtns}>
              <Pressable accessibilityRole="button" onPress={startQuiz} style={styles.retryBtn}>
                <Text style={styles.retryBtnTxt}>↻ {t('Retry Quiz', 'மீண்டும் வினாடி வினா')}</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  clearAllTimers();
                  setQuizOpen(false);
                  setQuizResult(null);
                  setPlayerReplayKey((k) => k + 1);
                }}
                style={styles.watchAgainBtn}
              >
                <Text style={styles.watchAgainBtnTxt}>🎬 {t('Watch Story Again', 'கதையை மீண்டும் பார்')}</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  clearAllTimers();
                  setSelectedStory(null);
                  setQuizOpen(false);
                  setQuizResult(null);
                }}
                style={styles.backToListBtn}
              >
                <Text style={styles.backToListBtnTxt}>📚 {t('Back to Stories', 'கதைகளுக்குத் திரும்பு')}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      );
    }

    if (!currentQ) {
      return (
        <View style={styles.root}>
          <Pressable accessibilityRole="button" onPress={() => setQuizOpen(false)} style={styles.backPill}>
            <Text style={styles.backPillTxt}>← {t('Back to Story Video', 'வீடியோவுக்குத் திரும்பு')}</Text>
          </Pressable>
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>{t('Quiz questions are being prepared.', 'வினாக்கள் தயாராகின்றன.')}</Text>
          </View>
        </View>
      );
    }

    const chosen = selectedAns[qIdx] ?? -1;
    const isChecked = Boolean(checkedQuestions[qIdx]);
    const isCorrect = chosen === currentQ.correct_index;
    const qText = activeLang === 'ta' ? currentQ.question_ta || currentQ.question_en : currentQ.question_en;
    const opts =
      activeLang === 'ta' && currentQ.options_ta_json?.length
        ? currentQ.options_ta_json
        : currentQ.options_en_json;
    const expl =
      activeLang === 'ta'
        ? currentQ.explanation_ta || currentQ.explanation_en
        : currentQ.explanation_en;
    const optionLetters = ['A', 'B', 'C', 'D', 'E', 'F'];

    return (
      <View style={styles.root}>
        <View style={styles.playerTopRow}>
          <Pressable
            accessibilityRole="button"
            onPress={() => setQuizOpen(false)}
            style={styles.backPill}
          >
            <Text style={styles.backPillTxt}>← {t('Back to Video', 'வீடியோவுக்குத் திரும்பு')}</Text>
          </Pressable>
          <View style={styles.durationTopPill}>
            <Text style={styles.durationTopTxt}>
              {qIdx + 1} / {totalQ}
            </Text>
          </View>
        </View>

        <View style={styles.quizCard}>
          <View style={styles.quizHeaderRow}>
            <Text style={styles.quizHeaderTitle}>
              📋 {t(`Comprehension Quiz (${totalQ}/${totalQ})`, `கதைப் புரிதல் வினாக்கள் (${totalQ}/${totalQ})`)}
            </Text>
          </View>

          <Text style={styles.questionPrompt}>
            {qIdx + 1}. {qText}
          </Text>

          <View style={{ gap: 8 }}>
            {opts.map((opt, idx) => {
              const selected = chosen === idx;
              const showRight = isChecked && idx === currentQ.correct_index;
              const showWrong = isChecked && selected && idx !== currentQ.correct_index;
              return (
                <Pressable
                  key={idx}
                  accessibilityRole="button"
                  disabled={isChecked}
                  onPress={() =>
                    setSelectedAns((prev) => {
                      const next = [...prev];
                      next[qIdx] = idx;
                      return next;
                    })
                  }
                  style={[
                    styles.optionBtn,
                    selected && !isChecked && styles.optionBtnSelected,
                    showRight && styles.optionBtnRight,
                    showWrong && styles.optionBtnWrong,
                  ]}
                >
                  <View style={[styles.letterBadge, showRight && styles.letterBadgeRight]}>
                    <Text style={[styles.letterBadgeTxt, showRight && { color: '#FFFFFF' }]}>
                      {optionLetters[idx] || String(idx + 1)}
                    </Text>
                  </View>
                  <Text style={styles.optionTxt}>{opt}</Text>
                  {showRight ? <Text style={styles.checkMark}>✅</Text> : null}
                  {showWrong ? <Text style={styles.checkMark}>❌</Text> : null}
                </Pressable>
              );
            })}
          </View>

          {isChecked ? (
            <View style={[styles.feedbackBox, isCorrect ? styles.feedbackOk : styles.feedbackBad]}>
              <Text style={styles.feedbackTitle}>
                {isCorrect ? `✅ ${t('Correct!', 'சரி! 🎉')}` : `💡 ${t('Not quite right!', 'சற்று கவனிக்கவும்!')}`}
              </Text>
              {expl ? <Text style={styles.feedbackBody}>{expl}</Text> : null}
            </View>
          ) : null}

          <View style={styles.quizNavRow}>
            <Pressable
              accessibilityRole="button"
              disabled={qIdx === 0}
              onPress={() => setQIdx((i) => Math.max(0, i - 1))}
              style={[styles.quizPrevBtn, qIdx === 0 && { opacity: 0.45 }]}
            >
              <Text style={styles.quizPrevTxt}>‹ {t('Previous', 'முந்தையது')}</Text>
            </Pressable>

            <Text style={styles.quizStepCounter}>
              {qIdx + 1} / {totalQ}
            </Text>

            {!isChecked ? (
              <Pressable
                accessibilityRole="button"
                disabled={chosen < 0}
                onPress={() => {
                  setCheckedQuestions((prev) => ({
                    ...prev,
                    [qIdx]: true,
                  }));
                  clearAllTimers();
                  quizAdvanceTimerRef.current = setTimeout(() => {
                    if (qIdx < totalQ - 1) {
                      setQIdx((i) => Math.min(totalQ - 1, i + 1));
                    }
                  }, 1500);
                }}
                style={[styles.quizNextBtn, chosen < 0 && { opacity: 0.45 }]}
              >
                <Text style={styles.quizNextTxt}>{t('Submit Answer', 'பதில் சமர்ப்பி')}</Text>
              </Pressable>
            ) : qIdx < totalQ - 1 ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  clearAllTimers();
                  setQIdx((i) => Math.min(totalQ - 1, i + 1));
                }}
                style={styles.quizNextBtn}
              >
                <Text style={styles.quizNextTxt}>{t('Next Question', 'அடுத்த கேள்வி')} ›</Text>
              </Pressable>
            ) : (
              <Pressable
                accessibilityRole="button"
                disabled={submittingQuiz}
                onPress={() => void submitQuiz()}
                style={styles.quizFinishBtn}
              >
                <Text style={styles.quizNextTxt}>
                  {submittingQuiz ? '...' : t('See Score', 'மதிப்பெண் பார்')} 🏆
                </Text>
              </Pressable>
            )}
          </View>
        </View>
      </View>
    );
  }

  // ── DEDICATED STORY VIDEO PLAYBACK VIEW ───────────────────────────────────
  if (selectedStory) {
    const ytId = selectedStory.youtube_video_id || extractYoutubeIdClient(selectedStory.video_url);
    const vttCues = parseVttCues(selectedStory.subtitles_vtt);
    const activeCue = vttCues.find((c) => curVideoSec >= c.start && curVideoSec <= c.end);

    return (
      <View style={styles.root}>
        <View style={styles.playerTopRow}>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              clearAllTimers();
              setSelectedStory(null);
              setQuizOpen(false);
              setVideoEnded(false);
            }}
            style={styles.backPill}
          >
            <Text style={styles.backPillTxt}>← {t('Back to Stories', 'கதைகளுக்குத் திரும்பு')}</Text>
          </Pressable>
          <View style={styles.durationTopPill}>
            <Text style={styles.durationTopTxt}>
              ⏱ {fmtTime(selectedStory.duration_seconds)} •{' '}
              {selectedStory.quiz_completed
                ? t(`Quiz Passed (${selectedStory.quiz_score_percent}%)`, `வினாடி வினா (${selectedStory.quiz_score_percent}%)`)
                : t('5-Question Quiz', '5 கேள்வி வினாடி வினா')}
            </Text>
          </View>
        </View>

        <View style={styles.greenTitlePill}>
          <Text style={styles.greenTitleTxt} numberOfLines={2}>
            📖 {displayTitle(selectedStory)}
          </Text>
        </View>

        {loadingDetail ? <ActivityIndicator size="small" color="#16A34A" /> : null}

        {ytId ? (
          <View style={{ gap: 8 }}>
            <YouTubeEmbedPlayer
              key={`story-yt-${selectedStory.id}-${ytId}-${playerReplayKey}`}
              videoId={ytId}
              title={displayTitle(selectedStory)}
              thumbnailUrl={getThumbUrl(selectedStory)}
              autoplay
              showFullscreenButton={false}
              onStateChange={(st) => {
                const now = Date.now();
                if (st === 'playing') {
                  isPlayingRef.current = true;
                  lastTickMsRef.current = now;
                } else {
                  if (isPlayingRef.current && lastTickMsRef.current > 0) {
                    watchedSecondsRef.current += Math.min(2, (now - lastTickMsRef.current) / 1000);
                  }
                  isPlayingRef.current = false;
                }
              }}
              onTimeUpdate={(cur, dur) => {
                const now = Date.now();
                if (isPlayingRef.current && lastTickMsRef.current > 0) {
                  watchedSecondsRef.current += Math.min(1.5, (now - lastTickMsRef.current) / 1000);
                  lastTickMsRef.current = now;
                }
                setCurVideoSec(cur);
                if (dur > 0) setDurVideoSec(dur);
              }}
              onEnded={() => void handleVideoEnded()}
              unavailableText={t(
                'This story video is unavailable or embedding was disabled. You can watch on YouTube or try another story.',
                'இந்தக் கதை வீடியோ தற்போது உட்பொதிக்க முடியவில்லை. YouTube-இல் பார்க்கலாம் அல்லது வேறு கதையைத் தேர்ந்தெடுக்கலாம்.'
              )}
              openExternalLabel={t('Watch on YouTube', 'YouTube-இல் பார்க்க')}
              replayLabel={t('Replay', 'மீண்டும்')}
            />
            <View style={styles.captionBarRow}>
              <Pressable
                accessibilityRole="button"
                onPress={() => setCaptionsOn((v) => !v)}
                style={[styles.ccToggleBtn, captionsOn && styles.ccToggleBtnActive]}
              >
                <Text style={[styles.ccToggleTxt, captionsOn && styles.ccToggleTxtActive]}>
                  CC {captionsOn ? t('On', 'இயக்கம்') : t('Off', 'நிறுத்தம்')}
                </Text>
              </Pressable>
              {captionsOn ? (
                <View style={styles.subtitleStrip}>
                  <Text style={styles.subtitleStripTxt} numberOfLines={2}>
                    {activeCue?.text ||
                      selectedStory.description ||
                      displayMoral(selectedStory)}
                  </Text>
                </View>
              ) : null}
            </View>
          </View>
        ) : (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>
              {t('YouTube story link not configured yet.', 'கதை வீடியோ இணைப்பு இன்னும் சேர்க்கப்படவில்லை.')}
            </Text>
          </View>
        )}

        {watchWarning ? (
          <View style={styles.watchWarnBanner}>
            <Text style={styles.watchWarnTxt}>⏱ {watchWarning}</Text>
          </View>
        ) : null}

        {videoEnded ? (
          <View style={styles.storyCompletedCard}>
            <Text style={styles.storyCompletedTitle}>
              🎉 {t('Story Completed!', 'கதை முடிந்தது!')}
            </Text>
            {videoRewardMsg ? (
              <Text style={styles.storyRewardSub}>{videoRewardMsg}</Text>
            ) : null}
            <View style={styles.moralCard}>
              <Text style={styles.moralTitle}>⭐ {t('Story Moral', 'கதையின் நீதி')}</Text>
              <Text style={styles.moralBody}>{displayMoral(selectedStory)}</Text>
            </View>
            <View style={styles.storyCompleteActions}>
              <Pressable
                accessibilityRole="button"
                disabled={quizQuestions.length === 0}
                onPress={startQuiz}
                style={[styles.startQuizBtn, quizQuestions.length === 0 && { opacity: 0.5 }]}
              >
                <Text style={styles.startQuizBtnTxt}>
                  📝 {t(`Start Quiz (${quizQuestions.length || 5} Questions)`, `வினாடி வினா தொடங்கு (${quizQuestions.length || 5} கேள்விகள்)`)}
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => setPlayerReplayKey((k) => k + 1)}
                style={styles.watchAgainBtn}
              >
                <Text style={styles.watchAgainBtnTxt}>↺ {t('Watch Again', 'மீண்டும் பார்')}</Text>
              </Pressable>
            </View>
          </View>
        ) : (
          <View style={styles.preCompleteRow}>
            <View style={styles.moralCardCompact}>
              <Text style={styles.moralTitle}>⭐ {t('Moral of the Story', 'கதையின் நீதி')}</Text>
              <Text style={styles.moralBody}>{displayMoral(selectedStory)}</Text>
            </View>
            <View style={styles.afterWatchNote}>
              <Text style={styles.afterWatchTxt}>
                🎬{' '}
                {t(
                  'Watch the full animated story! The 5-question Comprehension Quiz opens automatically when the video ends.',
                  'முழு அனிமேஷன் கதையையும் பாருங்கள்! வீடியோ முடிந்ததும் 5 கேள்வி வினாடி வினா தானாகத் திறக்கும்.'
                )}
              </Text>
            </View>
          </View>
        )}
      </View>
    );
  }

  // ── STORYTELLING DASHBOARD VIEW ───────────────────────────────────────────
  return (
    <View style={styles.root}>
      {/* Jungle Forest Banner + Book Dino + Wooden Storytelling Title Board */}
      <View style={styles.forestStage}>
        <Image source={forestBannerBg} style={styles.forestBgImg} resizeMode="cover" />
        <View style={[styles.heroTopRow, isTightPhone && styles.heroTopRowTight]}>
          <View style={styles.mascotWrap}>
            <FunZoneMascot activity="reading" size={isWide ? 106 : isTightPhone ? 72 : 86} />
          </View>
          <View style={styles.heroBoardCol}>
            <WoodenTitleBoard
              title={t('📖 Storytelling', '📖 கதை நேரம்')}
              subtitle={t('Watch • Listen • Learn • Think', 'பார் • கேள் • கற்று சிந்தி')}
              compact={!isWide}
            />
          </View>
        </View>
      </View>

      {/* Search Bar */}
      <View style={styles.searchWrap}>
        <Text style={styles.searchIcon}>🔍</Text>
        <TextInput
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder={t('Search stories by title or topic...', 'கதை தலைப்பு அல்லது கருப்பொருளைத் தேடுங்கள்...')}
          placeholderTextColor="#64748B"
          style={styles.searchInput}
        />
        {searchQuery ? (
          <Pressable accessibilityRole="button" onPress={() => setSearchQuery('')}>
            <Text style={styles.clearSearchTxt}>✕</Text>
          </Pressable>
        ) : null}
      </View>

      {/* Category Filter Pills */}
      <View style={styles.catWrapRow}>
        {STORY_CATEGORIES.map((c) => {
          const active = category === c.key;
          return (
            <Pressable
              key={c.key}
              accessibilityRole="button"
              onPress={() => setCategory(c.key)}
              style={[styles.catPill, active && styles.catPillActive]}
            >
              <Text style={[styles.catPillTxt, active && styles.catPillTxtActive]}>
                {c.icon} {t(c.en, c.ta)}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {listError ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>⚠️ {listError}</Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => void loadStories()}
            style={styles.listRetryBtn}
          >
            <Text style={styles.listRetryBtnTxt}>🔄 {t('Retry', 'மீண்டும் முயற்சி')}</Text>
          </Pressable>
        </View>
      ) : loadingList && stories.length === 0 ? (
        <View style={styles.loaderBox}>
          <ActivityIndicator size="large" color="#16A34A" />
        </View>
      ) : stories.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>📚 {t('No stories found', 'கதைகள் எதுவும் கிடைக்கவில்லை')}</Text>
          <Text style={styles.emptySub}>
            {t(
              'Try clearing the search or choosing "All Stories".',
              'தேடலை மாற்றி அல்லது "அனைத்து கதைகள்" என்பதைத் தேர்ந்தெடுக்கவும்.'
            )}
          </Text>
        </View>
      ) : (
        <View style={styles.cardsStack}>
          {stories.map((item, idx) => {
            const pal = CARD_PALETTES[idx % CARD_PALETTES.length];
            const isDone = Boolean(item.read_completed || item.quiz_completed);
            return (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                onPress={() => void openStory(item)}
                style={({ pressed }) => [
                  styles.storyCard,
                  { backgroundColor: pal.bg, borderColor: pal.border },
                  pressed && styles.cardPressed,
                ]}
              >
                <View style={[styles.thumbFrame, isWide && styles.thumbFrameWide, isTightPhone && styles.thumbFrameTight]}>
                  <Image
                    source={{ uri: getThumbUrl(item) }}
                    style={styles.cardThumb}
                    resizeMode="cover"
                    onError={() => setBrokenThumbs((prev) => ({ ...prev, [item.id]: true }))}
                  />
                </View>

                <View style={styles.cardInfo}>
                  <Text style={[styles.cardTitle, isWide && styles.cardTitleWide]} numberOfLines={2}>
                    {displayTitle(item)}
                  </Text>
                  <Text style={styles.cardDesc} numberOfLines={2}>
                    {displayDescription(item)}
                  </Text>
                  <View style={styles.cardMetaRow}>
                    <Text style={styles.cardMetaTxt}>
                      📖 {t(`Class ${item.class_min}–${item.class_max}`, `வகுப்பு ${item.class_min}–${item.class_max}`)}
                    </Text>
                    <Text style={styles.cardMetaDivider}>|</Text>
                    <Text style={styles.cardMetaTxt}>🕒 {fmtTime(item.duration_seconds)}</Text>
                  </View>
                </View>

                <Pressable
                  accessibilityRole="button"
                  onPress={() => void openStory(item)}
                  style={[
                    styles.ctaPillBtn,
                    isDone ? styles.ctaReadAgain : styles.ctaStart,
                  ]}
                >
                  <Text style={styles.ctaPillTxt} numberOfLines={1}>
                    ▶ {isDone ? t('Read Again', 'மீண்டும் படி') : t('Start', 'தொடங்கு')}
                  </Text>
                </Pressable>
              </Pressable>
            );
          })}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { width: '100%', maxWidth: 920, alignSelf: 'center', gap: 11, paddingBottom: 16 },
  forestStage: {
    position: 'relative',
    width: '100%',
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: '#86EFAC',
    paddingHorizontal: 10,
    paddingTop: 10,
    paddingBottom: 14,
    minHeight: 110,
    justifyContent: 'center',
    backgroundColor: '#DCFCE7',
  },
  forestBgImg: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, width: '100%', height: '100%' },
  heroTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, zIndex: 2 },
  heroTopRowTight: { gap: 4 },
  mascotWrap: { alignItems: 'center', justifyContent: 'center' },
  heroBoardCol: { flex: 1, minWidth: 0, alignItems: 'center', justifyContent: 'center' },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: '#BBF7D0',
    paddingHorizontal: 14,
    paddingVertical: 7,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 5,
    elevation: 2,
  },
  searchIcon: { fontSize: 15 },
  searchInput: { flex: 1, fontSize: 13.5, fontWeight: '700', color: '#0F172A', paddingVertical: 3 },
  clearSearchTxt: { fontSize: 14, fontWeight: '900', color: '#64748B', paddingHorizontal: 4 },
  catRow: { gap: 8, paddingVertical: 2 },
  catWrapRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 7, paddingVertical: 2 },
  captionBarRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  ccToggleBtn: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  ccToggleBtnActive: { backgroundColor: '#1E293B', borderColor: '#0F172A' },
  ccToggleTxt: { fontSize: 12, fontWeight: '900', color: '#334155' },
  ccToggleTxtActive: { color: '#FFFFFF' },
  subtitleStrip: {
    flex: 1,
    minWidth: 180,
    backgroundColor: '#0F172A',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  subtitleStripTxt: { fontSize: 12.5, fontWeight: '800', color: '#FEF08A' },
  watchWarnBanner: {
    backgroundColor: '#FEF3C7',
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#F59E0B',
    padding: 10,
  },
  watchWarnTxt: { fontSize: 12.5, fontWeight: '800', color: '#92400E', textAlign: 'center' },
  catPill: {
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: '#BBF7D0',
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  catPillActive: { backgroundColor: '#15803D', borderColor: '#14532D' },
  catPillTxt: { fontSize: 12.5, fontWeight: '800', color: '#14532D' },
  catPillTxtActive: { color: '#FFFFFF' },
  loaderBox: { paddingVertical: 36, alignItems: 'center' },
  emptyCard: {
    backgroundColor: '#FFFBEB',
    borderRadius: radii.xl,
    borderWidth: 2,
    borderColor: '#FDE68A',
    padding: 20,
    alignItems: 'center',
    gap: 8,
  },
  emptyTitle: { fontSize: 15.5, fontWeight: '900', color: '#92400E', textAlign: 'center' },
  emptySub: { fontSize: 13, fontWeight: '700', color: '#78350F', textAlign: 'center' },
  listRetryBtn: {
    backgroundColor: '#16A34A',
    borderRadius: 999,
    paddingHorizontal: 18,
    paddingVertical: 8,
  },
  listRetryBtnTxt: { color: '#FFFFFF', fontSize: 13, fontWeight: '900' },
  cardsStack: { width: '100%', gap: 11 },
  storyCard: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 20,
    borderWidth: 2.5,
    padding: 9,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 3,
  },
  cardPressed: { opacity: 0.94, transform: [{ scale: 0.992 }] },
  thumbFrame: {
    width: 104,
    height: 74,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    padding: 2.5,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    overflow: 'hidden',
    flexShrink: 0,
  },
  thumbFrameWide: { width: 148, height: 98, borderRadius: 16 },
  thumbFrameTight: { width: 88, height: 64 },
  cardThumb: { width: '100%', height: '100%', borderRadius: 11, backgroundColor: '#E2E8F0' },
  cardInfo: { flex: 1, minWidth: 0, gap: 3 },
  cardTitle: { fontSize: 14.5, fontWeight: '900', color: '#1E1B4B', lineHeight: 18 },
  cardTitleWide: { fontSize: 17, lineHeight: 21 },
  cardDesc: { fontSize: 12, fontWeight: '600', color: '#334155', lineHeight: 16 },
  cardMetaRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 5, marginTop: 2 },
  cardMetaTxt: { fontSize: 11.5, fontWeight: '800', color: '#334155' },
  cardMetaDivider: { fontSize: 11, fontWeight: '700', color: '#94A3B8' },
  ctaPillBtn: {
    borderRadius: 999,
    paddingHorizontal: 13,
    paddingVertical: 9,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    borderWidth: 1.5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.14,
    shadowRadius: 4,
    elevation: 2,
  },
  ctaStart: { backgroundColor: '#16A34A', borderColor: '#22C55E' },
  ctaReadAgain: { backgroundColor: '#9333EA', borderColor: '#A855F7' },
  ctaPillTxt: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '900' },
  playerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    flexWrap: 'wrap',
  },
  backPill: {
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: '#16A34A',
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  backPillTxt: { fontSize: 13, fontWeight: '900', color: '#14532D' },
  durationTopPill: {
    backgroundColor: '#DCFCE7',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  durationTopTxt: { fontSize: 12, fontWeight: '800', color: '#14532D' },
  greenTitlePill: {
    alignSelf: 'center',
    backgroundColor: '#15803D',
    borderRadius: 999,
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  greenTitleTxt: { color: '#FFFFFF', fontSize: 15.5, fontWeight: '900', textAlign: 'center' },
  storyCompletedCard: {
    backgroundColor: '#F0FDF4',
    borderRadius: 20,
    borderWidth: 2,
    borderColor: '#22C55E',
    padding: 16,
    gap: 12,
  },
  storyCompletedTitle: { fontSize: 19, fontWeight: '900', color: '#14532D', textAlign: 'center' },
  storyRewardSub: { fontSize: 13, fontWeight: '800', color: '#15803D', textAlign: 'center' },
  storyCompleteActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'center' },
  startQuizBtn: {
    backgroundColor: '#16A34A',
    borderRadius: 999,
    paddingHorizontal: 20,
    paddingVertical: 11,
  },
  startQuizBtnTxt: { color: '#FFFFFF', fontSize: 14.5, fontWeight: '900' },
  preCompleteRow: { gap: 10 },
  moralCard: {
    backgroundColor: '#FEF9C3',
    borderRadius: 16,
    borderWidth: 2,
    borderColor: '#FACC15',
    padding: 12,
    gap: 4,
  },
  moralCardCompact: {
    backgroundColor: '#FEF9C3',
    borderRadius: 16,
    borderWidth: 2,
    borderColor: '#FACC15',
    padding: 12,
    gap: 4,
  },
  moralTitle: { fontSize: 14, fontWeight: '900', color: '#854D0E' },
  moralBody: { fontSize: 13.5, fontWeight: '800', color: '#422006', lineHeight: 20 },
  afterWatchNote: {
    backgroundColor: 'rgba(255,255,255,0.9)',
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#BBF7D0',
    padding: 10,
  },
  afterWatchTxt: { fontSize: 12.5, fontWeight: '800', color: '#14532D', textAlign: 'center' },
  quizCard: {
    backgroundColor: 'rgba(255,255,255,0.97)',
    borderRadius: 22,
    borderWidth: 2,
    borderColor: '#BBF7D0',
    padding: 16,
    gap: 12,
  },
  quizHeaderRow: { alignItems: 'center' },
  quizHeaderTitle: { fontSize: 17, fontWeight: '900', color: '#14532D' },
  questionPrompt: { fontSize: 16, fontWeight: '900', color: '#0F172A', lineHeight: 22 },
  optionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    padding: 10,
  },
  optionBtnSelected: { borderColor: '#2563EB', backgroundColor: '#EFF6FF' },
  optionBtnRight: { borderColor: '#16A34A', backgroundColor: '#DCFCE7' },
  optionBtnWrong: { borderColor: '#EF4444', backgroundColor: '#FEE2E2' },
  letterBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  letterBadgeRight: { backgroundColor: '#16A34A' },
  letterBadgeTxt: { fontSize: 13, fontWeight: '900', color: '#334155' },
  optionTxt: { flex: 1, fontSize: 14, fontWeight: '800', color: '#0F172A' },
  checkMark: { fontSize: 16 },
  feedbackBox: { borderRadius: 14, padding: 12, gap: 4, borderWidth: 1.5 },
  feedbackOk: { backgroundColor: '#DCFCE7', borderColor: '#16A34A' },
  feedbackBad: { backgroundColor: '#FEF2F2', borderColor: '#EF4444' },
  feedbackTitle: { fontSize: 14, fontWeight: '900', color: '#0F172A' },
  feedbackBody: { fontSize: 13, fontWeight: '700', color: '#334155' },
  quizNavRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 4,
  },
  quizPrevBtn: {
    backgroundColor: '#F1F5F9',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  quizPrevTxt: { fontSize: 13, fontWeight: '800', color: '#334155' },
  quizStepCounter: { fontSize: 13.5, fontWeight: '900', color: '#1E293B' },
  quizNextBtn: {
    backgroundColor: '#16A34A',
    borderRadius: 999,
    paddingHorizontal: 18,
    paddingVertical: 9,
  },
  quizFinishBtn: {
    backgroundColor: '#EA580C',
    borderRadius: 999,
    paddingHorizontal: 18,
    paddingVertical: 9,
  },
  quizNextTxt: { fontSize: 13.5, fontWeight: '900', color: '#FFFFFF' },
  quizResultEmoji: { fontSize: 44, textAlign: 'center' },
  quizResultTitle: { fontSize: 19, fontWeight: '900', color: '#14532D', textAlign: 'center' },
  scoreBadgeBig: {
    alignSelf: 'center',
    backgroundColor: '#DCFCE7',
    borderRadius: 999,
    borderWidth: 2,
    borderColor: '#16A34A',
    paddingHorizontal: 20,
    paddingVertical: 8,
  },
  scoreBadgeBigTxt: { fontSize: 18, fontWeight: '900', color: '#14532D' },
  quizRewardText: { fontSize: 13.5, fontWeight: '800', color: '#15803D', textAlign: 'center' },
  quizEndBtns: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 10 },
  retryBtn: { backgroundColor: '#2563EB', borderRadius: 999, paddingHorizontal: 16, paddingVertical: 10 },
  retryBtnTxt: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '900' },
  watchAgainBtn: { backgroundColor: '#FFFFFF', borderRadius: 999, borderWidth: 1.5, borderColor: '#16A34A', paddingHorizontal: 16, paddingVertical: 10 },
  watchAgainBtnTxt: { color: '#14532D', fontSize: 13.5, fontWeight: '900' },
  backToListBtn: { backgroundColor: '#16A34A', borderRadius: 999, paddingHorizontal: 16, paddingVertical: 10 },
  backToListBtnTxt: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '900' },
});
