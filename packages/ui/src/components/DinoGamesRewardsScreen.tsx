/// <reference path="../assets.d.ts" />
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Image, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLanguage } from '../theme/LanguageContext';
import { useRegisterBackStep } from '../theme/NavigationHistoryContext';
import { TalkingDinoAvatar } from './TalkingDinoAvatar';
import { useStudentAuth } from '../theme/StudentAuthContext';
import { AccentTone, accentTones, colors, radii, spacing, typography } from '../theme/tokens';
import { useResponsive } from '../hooks/useResponsive';
import { useAdBusyGuard, useAdvertisementEngine } from './ads/DinoAdvertisementContext';
import { DinoBadge } from './DinoBadge';
import { DinoButton } from './DinoButton';
import { DinoCard } from './DinoCard';
import { DinoHeader } from './DinoHeader';
import { DinoLanguageSwitch } from './DinoLanguageSwitch';
import { DinoModuleRoundsRunner } from './DinoModuleRoundsRunner';
import { DinoScreenContainer } from './DinoScreenContainer';
import { DinoShopPanel } from './DinoShopPanel';
import { DinoStudentSignInCard } from './DinoStudentSignInCard';
import { DinoBody, DinoHeading, DinoLabel } from './DinoText';
import { DinoTextInput } from './DinoTextInput';
import {
  DinoAdventureMapView,
  AdventureMapData,
  AdventureMapNode,
} from './DinoAdventureMapView';
import {
  DinoAdventureBadgesView,
  AdventureBadgeItem,
  AdventureMilestoneItem,
} from './DinoAdventureBadgesView';
import {
  DinoAdventureGameplayModal,
  AdventureRoundDetail,
  AdventureSubmitResult,
} from './DinoAdventureGameplayModal';

export interface DinoGamesRewardsScreenProps {
  apiUrl: string;
  platformLabel: string;
  initialTab?: 'games' | 'badges' | 'shop' | 'progress';
  onNavigateHome?: () => void;
  onNavigateRegister?: () => void;
}

type GameType = 'word_scramble' | 'vocab_match' | 'sentence_builder' | 'grammar_quest';

interface ScramblePuzzle {
  id: string;
  scrambled: string;
  hint: string;
  category: string;
  letter_count: number;
}

interface VocabPair {
  id: string;
  word: string;
  options: string[];
}

interface SentencePuzzle {
  id: string;
  prompt_hint: string;
  shuffled_tokens: string[];
}

interface GrammarQuestion {
  id: string;
  question: string;
  options: string[];
  grammar_rule: string;
}

interface GameChallenge {
  id: string;
  game_type: GameType;
  title: string;
  subtitle: string;
  grade_band: string;
  points_reward: number;
  scramble_puzzles: ScramblePuzzle[];
  vocab_pairs: VocabPair[];
  sentence_puzzles: SentencePuzzle[];
  grammar_questions: GrammarQuestion[];
}

interface RewardBadge {
  id: number;
  code: string;
  title: string;
  description: string;
  category: string;
  points_value: number;
  badge_icon_key: string;
  color_tone: string;
  unlocked: boolean;
  awarded_at: string | null;
  earned_via: string | null;
}

interface ActivityProgress {
  activity_key: string;
  label: string;
  activity_type: string;
  status: string;
  attempts_count: number;
  best_score_percent: number;
}

interface RecentGameAttempt {
  id: number;
  game_type: string;
  challenge_title: string;
  score_percent: number;
  correct_count: number;
  total_count: number;
  points_earned: number;
  stars_earned: number;
  created_at: string;
}

interface ShopItem {
  code: string;
  title: string;
  description: string;
  emoji: string;
  cost_coins: number;
  owned: boolean;
}

interface UnifiedProgressSummary {
  total_xp: number;
  coins_balance: number;
  level: number;
  level_title: string;
  next_level_xp: intOrNum;
  xp_in_current_level: number;
  total_stars: number;
  quiz_attempts_count: number;
  speaking_attempts_count: number;
  game_attempts_count: number;
  published_notes_count: number;
  unlocked_badges_count: number;
  total_badges_count: number;
  activities: ActivityProgress[];
}

type intOrNum = number;

interface GamesHubData {
  student_id: number;
  student_name: string;
  class_level: number;
  class_label: string;
  progress: UnifiedProgressSummary;
  challenges: GameChallenge[];
  badges: RewardBadge[];
  recent_games: RecentGameAttempt[];
  shop_items: ShopItem[];
}

interface GameItemFeedback {
  item_id: string;
  is_correct: boolean;
  submitted_answer: string;
  expected_answer: string;
  explanation: string;
}

interface GameSubmitResult {
  attempt: RecentGameAttempt;
  feedback_message: string;
  item_results: GameItemFeedback[];
  newly_unlocked_badges: RewardBadge[];
  progress: UnifiedProgressSummary;
}

const GAME_META: Record<GameType, { label: string; taLabel: string; emoji: string; tone: AccentTone }> = {
  word_scramble: { label: 'Word Adventure', taLabel: 'சொல் சாகசம்', emoji: '🐘', tone: 'amber' },
  vocab_match: { label: 'Vocab Match', taLabel: 'சொல் பொருத்தம்', emoji: '📘', tone: 'sky' },
  sentence_builder: { label: 'Sentence Builder', taLabel: 'வாக்கிய அமைப்பு', emoji: '🧩', tone: 'lavender' },
  grammar_quest: { label: 'Grammar Quest', taLabel: 'இலக்கண வேட்டை', emoji: '🛡️', tone: 'coral' },
};

const TILE_PALETTES: AccentTone[] = ['green', 'sky', 'amber', 'lavender', 'coral'];

const VALID_TONES: AccentTone[] = ['green', 'amber', 'sky', 'coral', 'lavender'];
function safeTone(tone: string): AccentTone {
  return VALID_TONES.includes(tone as AccentTone) ? (tone as AccentTone) : 'amber';
}

// Fast per-student scoped memory + sessionStorage cache & request deduplication
const ADVENTURE_MAP_CACHE = new Map<string, AdventureMapData>();
const INFLIGHT_ADVENTURE_REQ = new Map<string, Promise<AdventureMapData | null>>();

const STATIC_WORLD_SEEDS: Array<{ world_number: number; world_name: string; world_theme: string }> = [
  { world_number: 1, world_name: 'Dino Forest', world_theme: 'forest' },
  { world_number: 2, world_name: 'Magic Waterfall', world_theme: 'waterfall' },
  { world_number: 3, world_name: 'Crystal Cave', world_theme: 'crystal' },
  { world_number: 4, world_name: 'Rainbow River', world_theme: 'rainbow' },
  { world_number: 5, world_name: 'Treasure Island', world_theme: 'island' },
  { world_number: 6, world_name: 'Golden Desert', world_theme: 'desert' },
  { world_number: 7, world_name: 'Snow Mountain', world_theme: 'snow' },
  { world_number: 8, world_name: 'Volcano Valley', world_theme: 'volcano' },
  { world_number: 9, world_name: 'Sky Kingdom', world_theme: 'sky' },
  { world_number: 10, world_name: 'Grand Dino Castle', world_theme: 'castle' },
];

function buildAdventureCacheKey(apiUrl: string, studentId?: number | null, token?: string | null): string {
  return `${apiUrl}::${studentId ? `sid_${studentId}` : token?.slice(-16) || 'anon'}`;
}

function readScopedStorageMap(cacheKey: string, expectedStudentId?: number | null): AdventureMapData | null {
  const mem = ADVENTURE_MAP_CACHE.get(cacheKey);
  if (mem && (!expectedStudentId || mem.student_id === expectedStudentId)) {
    return mem;
  }
  if (Platform.OS !== 'web' || typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage?.getItem(`dinospeak_adv_v3:${cacheKey}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AdventureMapData;
    if (expectedStudentId && parsed.student_id !== expectedStudentId) {
      window.sessionStorage.removeItem(`dinospeak_adv_v3:${cacheKey}`);
      return null;
    }
    ADVENTURE_MAP_CACHE.set(cacheKey, parsed);
    return parsed;
  } catch {
    return null;
  }
}

function writeScopedStorageMap(cacheKey: string, data: AdventureMapData): void {
  ADVENTURE_MAP_CACHE.set(cacheKey, data);
  if (Platform.OS !== 'web' || typeof window === 'undefined') return;
  try {
    window.sessionStorage?.setItem(`dinospeak_adv_v3:${cacheKey}`, JSON.stringify(data));
  } catch {
    // ignore storage quota limits
  }
}

export function clearScopedAdventureCache(apiUrl?: string, studentId?: number | null): void {
  if (!apiUrl || !studentId) {
    ADVENTURE_MAP_CACHE.clear();
  } else {
    const k = buildAdventureCacheKey(apiUrl, studentId);
    ADVENTURE_MAP_CACHE.delete(k);
  }
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    try {
      const keysToDrop: string[] = [];
      for (let i = 0; i < window.sessionStorage.length; i++) {
        const sk = window.sessionStorage.key(i);
        if (sk && sk.startsWith('dinospeak_adv_v3:')) {
          if (!studentId || sk.includes(`sid_${studentId}`)) keysToDrop.push(sk);
        }
      }
      keysToDrop.forEach((k) => window.sessionStorage.removeItem(k));
    } catch {
      // ignore
    }
  }
}

export async function prefetchAdventureMap(
  apiUrl: string,
  token: string,
  studentId?: number | null
): Promise<AdventureMapData | null> {
  if (!token) return null;
  const cacheKey = buildAdventureCacheKey(apiUrl, studentId, token);
  const existing = readScopedStorageMap(cacheKey, studentId);
  if (existing && (existing.rounds?.length ?? 0) >= 90) {
    return existing;
  }
  const inflight = INFLIGHT_ADVENTURE_REQ.get(`${cacheKey}:full`);
  if (inflight) return inflight;

  const req = (async () => {
    try {
      const res = await fetch(`${apiUrl}/student/adventure/map?scope=full`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return null;
      const json = (await res.json().catch(() => null)) as AdventureMapData | null;
      if (!json || (studentId && json.student_id !== studentId)) return null;
      writeScopedStorageMap(cacheKey, json);
      return json;
    } catch {
      return null;
    } finally {
      INFLIGHT_ADVENTURE_REQ.delete(`${cacheKey}:full`);
    }
  })();

  INFLIGHT_ADVENTURE_REQ.set(`${cacheKey}:full`, req);
  return req;
}

function buildImmediateAdventureScaffold(student: {
  id?: number;
  fullName?: string;
  classLevel?: number;
  totalXp?: number;
  coinsBalance?: number;
  streakDays?: number;
} | null): AdventureMapData {
  const cls = Number(student?.classLevel ?? 5);
  const band = cls <= 4 ? '1-4' : cls <= 8 ? '5-8' : '9-12';
  const totalXp = Number(student?.totalXp ?? 0);
  const worlds = STATIC_WORLD_SEEDS.map((w) => ({
    world_number: w.world_number,
    world_name: w.world_name,
    world_theme: w.world_theme,
    start_round: (w.world_number - 1) * 10 + 1,
    end_round: w.world_number * 10,
    published_rounds_count: 10,
    completed_rounds_count: 0,
    total_stars_earned: 0,
    max_stars: 30,
  }));
  const world1Rounds: AdventureMapNode[] = Array.from({ length: 10 }, (_, idx) => {
    const rn = idx + 1;
    return {
      round_number: rn,
      world_number: 1,
      world_name: 'Dino Forest',
      world_theme: 'forest',
      title: `Round ${rn}`,
      activity_type: rn % 5 === 0 ? 'treasure_quiz' : 'vocab',
      status: rn === 1 ? 'current' : 'locked',
      is_published: true,
      min_pass_score: 60,
      xp_reward: rn % 5 === 0 ? 40 : 25,
      points_reward: rn % 5 === 0 ? 25 : 15,
      best_score_percent: 0,
      latest_score_percent: 0,
      attempts_count: 0,
      best_stars: 0,
      is_milestone: rn % 5 === 0,
      is_major_world_milestone: rn % 10 === 0,
      milestone_claimed: false,
    };
  });
  return {
    student_id: Number(student?.id ?? 0),
    student_name: student?.fullName || 'Explorer',
    class_level: cls,
    class_label: `Class ${cls}`,
    grade_band: band,
    total_rounds: 100,
    published_rounds_count: 100,
    completed_rounds_count: 0,
    current_round: 1,
    highest_completed_round: 0,
    resumable_round: null,
    total_xp: totalXp,
    coins_balance: Number(student?.coinsBalance ?? 0),
    level: Math.floor(totalXp / 100) + 1,
    level_title: 'Explorer',
    total_stars: 0,
    streak_days: Number(student?.streakDays ?? 0),
    unlocked_badges_count: 0,
    total_badges_count: 15,
    worlds,
    rounds: world1Rounds,
    badges: [],
    milestones: [],
  };
}

export function DinoGamesRewardsScreen({
  apiUrl,
  platformLabel,
  initialTab,
  onNavigateHome,
  onNavigateRegister,
}: DinoGamesRewardsScreenProps) {
  const { isDesktop, isTablet, width } = useResponsive();
  const { t } = useLanguage();
  const { sessionToken, student, hydrated, handleUnauthorized, signOut } = useStudentAuth();

  const [authError, setAuthError] = useState<string | null>(null);
  const [mapError, setMapError] = useState<string | null>(null);
  const [loadingHub, setLoadingHub] = useState(false);
  const [loadingMap, setLoadingMap] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const [hub, setHub] = useState<GamesHubData | null>(null);
  const [activeTab, setActiveTab] = useState<
    'games' | 'word_rounds' | 'english_rounds' | 'classic' | 'badges' | 'shop' | 'progress'
  >(initialTab ?? 'games');
  const [selectedChallengeId, setSelectedChallengeId] = useState<string | null>(null);

  // Instant scoped cache check or immediate scaffold so Adventure World never stalls behind a spinner
  const cacheKey = useMemo(
    () => buildAdventureCacheKey(apiUrl, student?.id, sessionToken),
    [apiUrl, student?.id, sessionToken]
  );

  // Dino Adventure World state (100 Rounds, 10 Worlds, 15 Badges & Milestones)
  const [adventureMap, setAdventureMap] = useState<AdventureMapData | null>(() =>
    sessionToken ? readScopedStorageMap(cacheKey, student?.id) : null
  );
  const [advBadges, setAdvBadges] = useState<AdventureBadgeItem[]>(
    () => adventureMap?.badges ?? []
  );
  const [advMilestones, setAdvMilestones] = useState<AdventureMilestoneItem[]>(
    () => adventureMap?.milestones ?? []
  );
  const [playModalOpen, setPlayModalOpen] = useState(false);
  const [loadingRound, setLoadingRound] = useState(false);
  const [activeRoundData, setActiveRoundData] = useState<AdventureRoundDetail | null>(null);

  useRegisterBackStep(
    Boolean(activeRoundData || playModalOpen),
    `adventure-round-${activeRoundData?.round_number ?? 'open'}`,
    () => {
      setActiveRoundData(null);
      setPlayModalOpen(false);
    },
  );
  const [advSubmitResult, setAdvSubmitResult] = useState<AdventureSubmitResult | null>(null);
  const adEngine = useAdvertisementEngine();
  useAdBusyGuard(
    'games_or_adventure_active',
    Boolean((playModalOpen || activeRoundData) && !advSubmitResult) ||
      Boolean(selectedChallengeId)
  );
  useEffect(() => {
    if (!adEngine || !advSubmitResult) return;
    const timer = setTimeout(() => adEngine.notifyEligibleTransition('activity_complete'), 380);
    return () => clearTimeout(timer);
  }, [adEngine, advSubmitResult]);
  const [submittingRound, setSubmittingRound] = useState(false);
  const [advError, setAdvError] = useState<string | null>(null);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [animationsEnabled, setAnimationsEnabled] = useState(true);
  const outerScrollRef = useRef<{ scrollTo: (opts: { x?: number; y?: number; animated?: boolean }) => void } | null>(null);
  const adventureMapTopRef = useRef(0);
  const [adventureScrollY, setAdventureScrollY] = useState(0);

  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);

  // Per-item answers keyed by item_id
  const [scrambleAnswers, setScrambleAnswers] = useState<Record<string, string>>({});
  const [scrambleTilesByItem, setScrambleTilesByItem] = useState<Record<string, string[]>>({});
  const [scrambleUsedIndices, setScrambleUsedIndices] = useState<Record<string, number[]>>({});
  const [revealedHints, setRevealedHints] = useState<Record<string, boolean>>({});
  const [vocabAnswers, setVocabAnswers] = useState<Record<string, string>>({});
  const [sentenceTokens, setSentenceTokens] = useState<Record<string, string[]>>({});
  const [grammarAnswers, setGrammarAnswers] = useState<Record<string, string>>({});

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitResult, setSubmitResult] = useState<GameSubmitResult | null>(null);
  const [buyingCode, setBuyingCode] = useState<string | null>(null);
  const [shopNotice, setShopNotice] = useState<string | null>(null);

  const loadAdventureMapFast = useCallback(
    async (token: string, forceNetwork = false) => {
      const ck = buildAdventureCacheKey(apiUrl, student?.id, token);
      const cached = readScopedStorageMap(ck, student?.id);
      if (cached && !forceNetwork) {
        setAdventureMap(cached);
        if (cached.badges?.length) setAdvBadges(cached.badges);
        if (cached.milestones?.length) setAdvMilestones(cached.milestones);
      }

      setLoadingMap(true);
      setMapError(null);
      try {
        // Phase A: If no cached data yet, quickly grab initial active world first for immediate interactivity
        if (!cached && !forceNetwork) {
          const initRes = await fetch(`${apiUrl}/student/adventure/map?scope=initial`, {
            headers: { Authorization: `Bearer ${token}` },
          });
          if (initRes.status === 401) {
            handleUnauthorized('Session expired. Please sign in again.');
            return;
          }
          if (initRes.ok) {
            const initJson = (await initRes.json().catch(() => null)) as AdventureMapData | null;
            if (initJson && (!student?.id || initJson.student_id === student.id)) {
              setAdventureMap(initJson);
            }
          }
        }

        // Phase B: Reconcile complete 10-world / 100-round map cleanly in background (deduplicated per student)
        const inflightKey = `${ck}:full`;
        let fullPromise = !forceNetwork ? INFLIGHT_ADVENTURE_REQ.get(inflightKey) : undefined;
        if (!fullPromise) {
          fullPromise = (async () => {
            const res = await fetch(`${apiUrl}/student/adventure/map?scope=full`, {
              headers: { Authorization: `Bearer ${token}` },
            });
            const mapJson = (await res.json().catch(() => null)) as
              | (AdventureMapData & { error?: { message?: string }; detail?: string })
              | null;
            if (res.status === 401) {
              handleUnauthorized('Session expired. Please sign in again.');
              return null;
            }
            if (!res.ok || !mapJson) {
              if (!cached) {
                setMapError(
                  mapJson?.error?.message ||
                    mapJson?.detail ||
                    t('Could not load Dino Adventure World.', 'டைனோ சாகச உலகத்தை ஏற்ற முடியவில்லை.')
                );
              }
              return null;
            }
            if (student?.id && mapJson.student_id !== student.id) {
              return null;
            }
            writeScopedStorageMap(ck, mapJson);
            return mapJson;
          })().finally(() => {
            INFLIGHT_ADVENTURE_REQ.delete(inflightKey);
          });
          INFLIGHT_ADVENTURE_REQ.set(inflightKey, fullPromise);
        }

        const fullData = await fullPromise;
        if (fullData) {
          setAdventureMap(fullData);
          if (fullData.badges) setAdvBadges(fullData.badges);
          if (fullData.milestones) setAdvMilestones(fullData.milestones);
        }
      } catch {
        if (!cached) {
          setMapError(
            t(
              `Network error connecting to DinoSpeak backend at ${apiUrl}.`,
              'சர்வருடன் இணைப்பதில் இணையப் பிழை.'
            )
          );
        }
      } finally {
        setLoadingMap(false);
      }
    },
    [apiUrl, handleUnauthorized, student?.id, t]
  );

  const loadHub = useCallback(
    async (token: string) => {
      setLoadingHub(true);
      setAuthError(null);
      try {
        const res = await fetch(`${apiUrl}/student/games/hub`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const body = await res.json().catch(() => null);
        if (res.status === 401) {
          handleUnauthorized('Session expired. Please sign in again.');
          return;
        }
        if (res.status === 403) {
          setAuthError(
            body?.error?.message ||
              body?.detail ||
              'Access denied for this Games & Rewards section.'
          );
          return;
        }
        if (!res.ok) {
          setAuthError(body?.error?.message || body?.detail || 'Could not load Games & Rewards Hub.');
          return;
        }
        const data = body as GamesHubData;
        setHub(data);
        setSelectedChallengeId((prev) =>
          data.challenges.some((c) => c.id === prev) ? prev : data.challenges[0]?.id ?? null
        );
      } catch {
        setAuthError(`Network error connecting to DinoSpeak backend at ${apiUrl}.`);
      } finally {
        setLoadingHub(false);
      }
    },
    [apiUrl, handleUnauthorized]
  );

  const openAdventureRound = useCallback(
    async (roundNumber: number) => {
      if (!sessionToken) return;
      setPlayModalOpen(true);
      setLoadingRound(true);
      setAdvError(null);
      setAdvSubmitResult(null);
      try {
        const res = await fetch(`${apiUrl}/student/adventure/rounds/${roundNumber}`, {
          headers: { Authorization: `Bearer ${sessionToken}` },
        });
        const body = await res.json().catch(() => null);
        if (!res.ok) {
          setAdvError(
            body?.detail ||
              body?.error?.message ||
              t(
                'This round is not unlocked yet. Complete previous rounds first!',
                'இந்த சுற்று இன்னும் திறக்கப்படவில்லை. முந்தைய சுற்றுகளை முதலில் முடிக்கவும்!'
              )
          );
          setActiveRoundData(null);
          return;
        }
        setActiveRoundData(body as AdventureRoundDetail);
      } catch {
        setAdvError(t('Network error loading adventure round.', 'சுற்றை ஏற்றுவதில் இணையப் பிழை.'));
        setActiveRoundData(null);
      } finally {
        setLoadingRound(false);
      }
    },
    [apiUrl, sessionToken, t]
  );

  const handleSaveAndExitRound = useCallback(
    async (currentIndex: number, answers: Record<string, string>) => {
      if (sessionToken && activeRoundData) {
        try {
          await fetch(
            `${apiUrl}/student/adventure/rounds/${activeRoundData.round_number}/save-progress`,
            {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${sessionToken}`,
              },
              body: JSON.stringify({ current_index: currentIndex, answers }),
            }
          );
          void loadHub(sessionToken);
        } catch {
          // Best-effort checkpoint; close cleanly even on transient error.
        }
      }
      setPlayModalOpen(false);
      setActiveRoundData(null);
      setAdvSubmitResult(null);
    },
    [apiUrl, sessionToken, activeRoundData, loadHub]
  );

  const handleSubmitAdventureRound = useCallback(
    async (answers: Record<string, string>) => {
      if (!sessionToken || !activeRoundData) return;
      setSubmittingRound(true);
      setAdvError(null);
      try {
        const payload = {
          answers: activeRoundData.questions.map((q) => ({
            question_id: q.id,
            answer: answers[q.id] ?? '',
          })),
        };
        const res = await fetch(
          `${apiUrl}/student/adventure/rounds/${activeRoundData.round_number}/submit`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${sessionToken}`,
            },
            body: JSON.stringify(payload),
          }
        );
        const body = await res.json().catch(() => null);
        if (!res.ok) {
          setAdvError(body?.detail || body?.error?.message || 'Could not submit round answers.');
          return;
        }
        setAdvSubmitResult(body as AdventureSubmitResult);
        void loadAdventureMapFast(sessionToken, true);
      } catch {
        setAdvError(t('Network error submitting round.', 'பதில்களைச் சமர்ப்பிப்பதில் பிழை.'));
      } finally {
        setSubmittingRound(false);
      }
    },
    [apiUrl, sessionToken, activeRoundData, loadAdventureMapFast, t]
  );

  useEffect(() => {
    if (!hydrated) return;
    if (!sessionToken) {
      setHub(null);
      setAdventureMap(null);
      setSubmitResult(null);
      return;
    }
    if (activeTab === 'games' || activeTab === 'badges') {
      void loadAdventureMapFast(sessionToken);
    } else if (!hub) {
      void loadHub(sessionToken);
    }
  }, [hydrated, sessionToken, activeTab, hub, loadAdventureMapFast, loadHub]);

  function handleSelectChallenge(challengeId: string) {
    setSelectedChallengeId(challengeId);
    setSubmitResult(null);
    setSubmitError(null);
  }

  const activeChallenge = useMemo(
    () => hub?.challenges.find((c) => c.id === selectedChallengeId) ?? hub?.challenges[0] ?? null,
    [hub, selectedChallengeId]
  );

  function getTilesForPuzzle(p: ScramblePuzzle): string[] {
    return scrambleTilesByItem[p.id] ?? p.scrambled.replace(/\s+/g, '').split('');
  }

  function handleTapScrambleTile(p: ScramblePuzzle, tileIdx: number, ch: string) {
    const used = scrambleUsedIndices[p.id] ?? [];
    if (used.includes(tileIdx)) return;
    setScrambleUsedIndices((prev) => ({ ...prev, [p.id]: [...used, tileIdx] }));
    setScrambleAnswers((prev) => ({ ...prev, [p.id]: `${prev[p.id] ?? ''}${ch}` }));
  }

  function handleUndoScramble(itemId: string) {
    const used = scrambleUsedIndices[itemId] ?? [];
    if (used.length > 0) {
      setScrambleUsedIndices((prev) => ({ ...prev, [itemId]: used.slice(0, -1) }));
    }
    setScrambleAnswers((prev) => {
      const val = prev[itemId] ?? '';
      return { ...prev, [itemId]: val.slice(0, -1) };
    });
  }

  function handleClearScramble(itemId: string) {
    setScrambleUsedIndices((prev) => ({ ...prev, [itemId]: [] }));
    setScrambleAnswers((prev) => ({ ...prev, [itemId]: '' }));
  }

  function handleMixScrambleTiles(p: ScramblePuzzle) {
    const arr = [...getTilesForPuzzle(p)];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = arr[i];
      arr[i] = arr[j] ?? arr[i];
      arr[j] = tmp;
    }
    setScrambleTilesByItem((prev) => ({ ...prev, [p.id]: arr }));
    setScrambleUsedIndices((prev) => ({ ...prev, [p.id]: [] }));
    setScrambleAnswers((prev) => ({ ...prev, [p.id]: '' }));
  }

  async function handleBuyShopItem(itemCode: string) {
    if (!sessionToken) return;
    setShopNotice(null);
    setBuyingCode(itemCode);
    try {
      const res = await fetch(`${apiUrl}/student/games/shop/buy`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sessionToken}`,
        },
        body: JSON.stringify({ item_code: itemCode }),
      });
      const body = await res.json().catch(() => null);
      if (res.status === 401) {
        handleUnauthorized();
        return;
      }
      if (!res.ok) {
        setShopNotice(body?.error?.message || body?.detail || 'Could not purchase item.');
        return;
      }
      setShopNotice(body.message as string);
      await loadHub(sessionToken);
    } catch {
      setShopNotice('Network error unlocking shop item.');
    } finally {
      setBuyingCode(null);
    }
  }

  function addSentenceToken(itemId: string, token: string, indexKey: string) {
    setSentenceTokens((prev) => {
      const current = prev[itemId] ?? [];
      // Track tokens with unique index tags using a separator so duplicate words work if any
      if (current.includes(indexKey)) return prev;
      return { ...prev, [itemId]: [...current, indexKey] };
    });
    void token;
  }

  function undoSentenceToken(itemId: string) {
    setSentenceTokens((prev) => {
      const current = prev[itemId] ?? [];
      if (current.length === 0) return prev;
      return { ...prev, [itemId]: current.slice(0, -1) };
    });
  }

  function clearSentenceTokens(itemId: string) {
    setSentenceTokens((prev) => ({ ...prev, [itemId]: [] }));
  }

  async function handleSubmitRound() {
    if (!sessionToken || !activeChallenge) return;
    setSubmitError(null);

    let answersPayload: { item_id: string; answer: string }[] = [];
    if (activeChallenge.game_type === 'word_scramble') {
      answersPayload = activeChallenge.scramble_puzzles.map((p) => ({
        item_id: p.id,
        answer: (scrambleAnswers[p.id] ?? '').trim(),
      }));
    } else if (activeChallenge.game_type === 'vocab_match') {
      answersPayload = activeChallenge.vocab_pairs.map((p) => ({
        item_id: p.id,
        answer: vocabAnswers[p.id] ?? '',
      }));
    } else if (activeChallenge.game_type === 'sentence_builder') {
      answersPayload = activeChallenge.sentence_puzzles.map((p) => {
        const pickedKeys = sentenceTokens[p.id] ?? [];
        const words = pickedKeys.map((k) => {
          const idx = Number(k.split('::')[0]);
          return p.shuffled_tokens[idx] ?? '';
        });
        return {
          item_id: p.id,
          answer: words.join(' ').trim(),
        };
      });
    } else {
      answersPayload = activeChallenge.grammar_questions.map((q) => ({
        item_id: q.id,
        answer: grammarAnswers[q.id] ?? '',
      }));
    }

    if (answersPayload.some((a) => !a.answer)) {
      setSubmitError('Please answer every item in this round before submitting!');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(
        `${apiUrl}/student/games/${activeChallenge.game_type}/submit`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${sessionToken}`,
          },
          body: JSON.stringify({
            challenge_id: activeChallenge.id,
            answers: answersPayload,
          }),
        }
      );
      const body = await res.json().catch(() => null);
      if (res.status === 401) {
        handleUnauthorized();
        return;
      }
      if (!res.ok) {
        setSubmitError(body?.error?.message || body?.detail || 'Could not submit game answers.');
        return;
      }
      setSubmitResult(body as GameSubmitResult);
      await loadHub(sessionToken);
    } catch {
      setSubmitError('Network error while grading game round.');
    } finally {
      setSubmitting(false);
    }
  }

  function handleResetCurrentGame() {
    if (!activeChallenge) return;
    setSubmitResult(null);
    setSubmitError(null);
    if (activeChallenge.game_type === 'word_scramble') {
      const next = { ...scrambleAnswers };
      activeChallenge.scramble_puzzles.forEach((p) => delete next[p.id]);
      setScrambleAnswers(next);
    } else if (activeChallenge.game_type === 'vocab_match') {
      const next = { ...vocabAnswers };
      activeChallenge.vocab_pairs.forEach((p) => delete next[p.id]);
      setVocabAnswers(next);
    } else if (activeChallenge.game_type === 'sentence_builder') {
      const next = { ...sentenceTokens };
      activeChallenge.sentence_puzzles.forEach((p) => delete next[p.id]);
      setSentenceTokens(next);
    } else {
      const next = { ...grammarAnswers };
      activeChallenge.grammar_questions.forEach((q) => delete next[q.id]);
      setGrammarAnswers(next);
    }
  }

  const xpPercent = hub
    ? Math.min(100, Math.round((hub.progress.xp_in_current_level / hub.progress.next_level_xp) * 100))
    : 0;

  const isAdventureMode = activeTab === 'games' || activeTab === 'badges';

  const handleAdventureScroll = useCallback((event: any) => {
    const y = Number(event?.nativeEvent?.contentOffset?.y ?? 0);
    setAdventureScrollY(y);
  }, []);

  const handleScrollToMapY = useCallback((localY: number) => {
    const targetY = Math.max(0, adventureMapTopRef.current + localY - 8);
    outerScrollRef.current?.scrollTo({ y: targetY, animated: true });
  }, []);

  return (
    <DinoScreenContainer
      maxWidth={isAdventureMode ? 1120 : 1060}
      scrollRef={outerScrollRef}
      onScroll={isAdventureMode ? handleAdventureScroll : undefined}
    >
      {isAdventureMode ? (
        /* SHARED GREEN-ORANGE DINOSPEAK APPLICATION HEADER matching Reference & Student Portal */
        <>
          <View style={[styles.sharedTopHeader, width < 420 && styles.sharedTopHeaderCompact]}>
            <View style={[styles.sharedTopLeft, width < 420 && { gap: 5 }]}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('Open navigation menu', 'வழிசெலுத்தல் பட்டியைத் திற')}
                onPress={() => setDrawerOpen(true)}
                style={({ pressed }) => [
                  styles.sharedHamburgerBtn,
                  width < 420 && { width: 32, height: 32, borderRadius: 9 },
                  pressed && { opacity: 0.78 },
                ]}
              >
                <Text style={[styles.sharedHamburgerIcon, width < 420 && { fontSize: 16 }]}>☰</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  if (activeTab === 'badges') {
                    setActiveTab('games');
                  } else {
                    onNavigateHome?.();
                  }
                }}
              >
                <Text
                  numberOfLines={1}
                  style={[
                    styles.sharedBrandTxt,
                    width < 420 && { fontSize: 16.5 },
                    width < 350 && { fontSize: 14 },
                  ]}
                >
                  <Text style={styles.sharedBrandDino}>Dino</Text>
                  <Text style={styles.sharedBrandSpeak}>Speak</Text>
                </Text>
              </Pressable>
            </View>

            <View style={[styles.sharedTopRight, width < 420 && { gap: 4 }]}>
              <DinoLanguageSwitch variant={width < 480 ? 'header' : 'auth'} />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('Notifications & live classes', 'அறிவிப்புகள் & நேரலை வகுப்புகள்')}
                onPress={() => onNavigateHome?.()}
                style={[
                  styles.sharedBellBtn,
                  width < 420 && { width: 30, height: 30, borderRadius: 15 },
                ]}
              >
                <Text style={{ fontSize: width < 420 ? 14 : 16 }}>🔔</Text>
                <View style={styles.sharedBellDot} />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('Open student profile', 'மாணவர் சுயவிவரம்')}
                onPress={() => onNavigateHome?.()}
                style={[
                  styles.sharedProfileBtn,
                  width < 420 && { width: 30, height: 30, borderRadius: 15 },
                ]}
              >
                <Text style={{ fontSize: width < 420 ? 13 : 15 }}>👤</Text>
              </Pressable>
            </View>
          </View>

          <Modal
            visible={drawerOpen}
            transparent
            animationType="fade"
            onRequestClose={() => setDrawerOpen(false)}
          >
            <View style={styles.drawerBackdrop}>
              <View style={styles.drawerPanel}>
                <View style={styles.drawerHeader}>
                  <Text style={styles.sharedBrandTxt}>
                    <Text style={styles.sharedBrandDino}>Dino</Text>
                    <Text style={styles.sharedBrandSpeak}>Speak</Text>
                  </Text>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => setDrawerOpen(false)}
                    style={styles.drawerCloseBtn}
                  >
                    <Text style={{ fontSize: 15, fontWeight: '900', color: '#14532D' }}>✕</Text>
                  </Pressable>
                </View>

                <ScrollView contentContainerStyle={styles.drawerNavList}>
                  {(
                    [
                      { icon: '🏠', label: t('Dashboard', 'முகப்பு'), action: () => onNavigateHome?.() },
                      { icon: '🗺️', label: t('Dino Adventure World', 'டைனோ சாகச உலகம்'), action: () => setActiveTab('games'), active: activeTab === 'games' },
                      { icon: '🏆', label: t('My Badges', 'என் பதக்கங்கள்'), action: () => setActiveTab('badges'), active: activeTab === 'badges' },
                      { icon: '🔤', label: t('Word Games', 'சொல் விளையாட்டு'), action: () => setActiveTab('word_rounds') },
                      { icon: '🎮', label: t('English Games', 'ஆங்கில விளையாட்டு'), action: () => setActiveTab('english_rounds') },
                      { icon: '🛒', label: t('Dino Shop', 'டைனோ கடை'), action: () => setActiveTab('shop') },
                    ] as { icon: string; label: string; action: () => void; active?: boolean }[]
                  ).map((nav) => (
                    <Pressable
                      key={nav.label}
                      accessibilityRole="button"
                      onPress={() => {
                        setDrawerOpen(false);
                        nav.action();
                      }}
                      style={[styles.drawerNavRow, nav.active && styles.drawerNavRowActive]}
                    >
                      <Text style={{ fontSize: 17 }}>{nav.icon}</Text>
                      <Text style={[styles.drawerNavTxt, nav.active && styles.drawerNavTxtActive]}>
                        {nav.label}
                      </Text>
                    </Pressable>
                  ))}

                  {sessionToken ? (
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => {
                        setDrawerOpen(false);
                        setHub(null);
                        setAdventureMap(null);
                        void signOut(apiUrl);
      clearScopedAdventureCache(apiUrl, student?.id);
                      }}
                      style={styles.drawerLogoutBtn}
                    >
                      <Text style={styles.drawerLogoutTxt}>🚪 {t('Log Out', 'வெளியேறு')}</Text>
                    </Pressable>
                  ) : null}
                </ScrollView>
              </View>
              <Pressable style={{ flex: 1 }} onPress={() => setDrawerOpen(false)} />
            </View>
          </Modal>
        </>
      ) : (
        <>
          <DinoHeader
            platformLabel={platformLabel}
            phaseLabel={t('Games & Rewards', 'விளையாட்டு & வெகுமதிகள்')}
            coinsOverride={hub?.progress.coins_balance}
            levelOverride={hub?.progress.level}
            pointsBadgeLabel={
              hub
                ? `💰 ${hub.progress.coins_balance} ${t('Coins', 'நாணயங்கள்')}`
                : undefined
            }
          />

          {onNavigateHome || sessionToken ? (
            <View style={styles.topActionRow}>
              {onNavigateHome ? (
                <DinoButton
                  label={t('← Back to Home', '← முகப்புக்குத் திரும்பு')}
                  variant="outline"
                  onPress={onNavigateHome}
                />
              ) : null}
              {sessionToken ? (
                <DinoButton
                  label={t('Log Out', 'வெளியேறு')}
                  variant="outline"
                  onPress={() => {
                    setHub(null);
                    setSubmitResult(null);
                    void signOut(apiUrl);
      clearScopedAdventureCache(apiUrl, student?.id);
                  }}
                />
              ) : null}
            </View>
          ) : null}
        </>
      )}

      {!hydrated ? (
        <View style={styles.skeletonBannerCard}>
          <ActivityIndicator size="large" color="#16A34A" />
          <Text style={styles.skeletonTitleTxt}>
            {t('Checking student session...', 'மாணவர் அமர்வு சரிபார்க்கப்படுகிறது...')}
          </Text>
        </View>
      ) : !sessionToken ? (
        <DinoStudentSignInCard
          apiUrl={apiUrl}
          moduleTitle={t('Dino Adventure World', 'டைனோ சாகச உலகம்')}
          tone="amber"
          onNavigateRegister={onNavigateRegister}
        />
      ) : isAdventureMode ? (
        <View
          style={styles.hubStack}
          onLayout={(e) => {
            adventureMapTopRef.current = e.nativeEvent.layout.y;
          }}
        >
          {activeTab === 'games' ? (
            <DinoAdventureMapView
              mapData={adventureMap ?? buildImmediateAdventureScaffold(student)}
              animationsEnabled={animationsEnabled}
              syncing={loadingMap}
              errorMessage={mapError}
              onRetryLoad={() => {
                if (sessionToken) void loadAdventureMapFast(sessionToken, true);
              }}
              parentScrollY={Math.max(0, adventureScrollY - adventureMapTopRef.current)}
              scrollToMapY={handleScrollToMapY}
              onSelectRound={(node: AdventureMapNode) => {
                void openAdventureRound(node.round_number);
              }}
              onOpenBadges={() => setActiveTab('badges')}
            />
          ) : advBadges.length > 0 ? (
            <DinoAdventureBadgesView
              badges={advBadges}
              milestones={advMilestones}
              unlockedCount={adventureMap?.unlocked_badges_count ?? advBadges.filter((b) => b.unlocked).length}
              totalCount={adventureMap?.total_badges_count ?? advBadges.length}
              onBackToMap={() => setActiveTab('games')}
              onOpenProgress={() => setActiveTab('progress')}
              onOpenShop={() => setActiveTab('shop')}
            />
          ) : (
            <View style={styles.skeletonBannerCard}>
              <ActivityIndicator size="small" color="#7C3AED" />
              <Text style={styles.skeletonTitleTxt}>
                {t('Loading your Dino Badges...', 'பதக்கங்கள் ஏற்றப்படுகின்றன...')}
              </Text>
            </View>
          )}
        </View>
      ) : !hub ? (
        <DinoCard tone="amber" style={styles.authCard}>
          <View style={styles.heroTextCol}>
            <DinoHeading style={styles.sectionTitle}>
              {loadingHub
                ? t('Loading Games Hub...', 'விளையாட்டு மையம் ஏற்றப்படுகிறது...')
                : t('Could not load Games Hub', 'விளையாட்டு மையத்தை ஏற்ற முடியவில்லை')}
            </DinoHeading>
            {authError ? <Text style={styles.errorText}>{authError}</Text> : null}
            {!loadingHub ? (
              <DinoButton
                label={t('Retry', 'மீண்டும் முயற்சி')}
                onPress={() => void loadHub(sessionToken)}
              />
            ) : null}
          </View>
        </DinoCard>
      ) : (
        <View style={styles.hubStack}>
          <View style={styles.wrapRow}>
            {(
              [
                { id: 'games', label: t('🗺️ Adventure Map (100)', '🗺️ சாகச வரைபடம் (100)') },
                { id: 'word_rounds', label: t('🔤 Word Games (100)', '🔤 சொல் விளையாட்டு (100)') },
                { id: 'english_rounds', label: t('🎮 English Games (100)', '🎮 ஆங்கில விளையாட்டு (100)') },
                { id: 'classic', label: t('⚡ Quick Arcade (4)', '⚡ விரைவு விளையாட்டு (4)') },
                {
                  id: 'badges',
                  label: t(
                    `🏆 Badges (${adventureMap?.unlocked_badges_count ?? hub.progress.unlocked_badges_count}/${adventureMap?.total_badges_count ?? hub.progress.total_badges_count})`,
                    `🏆 பதக்கங்கள் (${adventureMap?.unlocked_badges_count ?? hub.progress.unlocked_badges_count}/${adventureMap?.total_badges_count ?? hub.progress.total_badges_count})`
                  ),
                },
                { id: 'shop', label: t('🛒 Dino Shop', '🛒 டைனோ கடை') },
                { id: 'progress', label: t('📊 Progress', '📊 முன்னேற்றம்') },
              ] as const
            ).map((tab) => {
              const active = activeTab === tab.id;
              return (
                <Pressable
                  key={tab.id}
                  accessibilityRole="button"
                  accessibilityLabel={tab.label}
                  onPress={() => setActiveTab(tab.id)}
                  style={[styles.tabPill, active && styles.tabPillActive]}
                >
                  <Text style={[styles.tabPillText, active && styles.tabPillTextActive]}>
                    {tab.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <DinoCard tone="green">
            <View style={[styles.profileBannerRow, !(isDesktop || isTablet) && styles.heroColumn]}>
              <TalkingDinoAvatar
                size="sm"
                apiUrl={apiUrl}
                accessories={student?.equippedAccessories ?? []}
                showControls={false}
                showSpeechBubble={false}
              />
              <View style={styles.heroTextCol}>
                <View style={styles.wrapRow}>
                  <DinoBadge
                    label={`${hub.student_name} • ${t(`Class ${hub.class_level}`, `வகுப்பு ${hub.class_level}`)}`}
                    tone="green"
                  />
                  <DinoBadge
                    label={`${t('Level', 'நிலை')} ${hub.progress.level}: ${hub.progress.level_title}`}
                    tone="amber"
                  />
                  <DinoBadge
                    label={`💰 ${hub.progress.coins_balance} ${t('Coins', 'நாணயங்கள்')} • ${hub.progress.total_xp} XP • ★ ${hub.progress.total_stars}`}
                    tone="sky"
                  />
                </View>

                <View style={styles.xpBarOuter}>
                  <View style={[styles.xpBarInner, { width: `${xpPercent}%` }]} />
                </View>
                <Text style={styles.xpCaption}>
                  {t('Level Progress', 'நிலை முன்னேற்றம்')}: {hub.progress.xp_in_current_level}/
                  {hub.progress.next_level_xp} XP • {t('Badges', 'பதக்கங்கள்')}:{' '}
                  {hub.progress.unlocked_badges_count}/{hub.progress.total_badges_count}
                </Text>
              </View>
            </View>
          </DinoCard>

          {activeTab === 'word_rounds' ? (
            <DinoModuleRoundsRunner
              apiUrl={apiUrl}
              moduleKey="word_games"
              moduleTitle="Word Games & Scramble Path"
              moduleTamilTitle="சொல் விளையாட்டுச் சுற்றுகள்"
              moduleEmoji="🔤"
              equippedAccessories={student?.equippedAccessories ?? []}
              onProgressUpdated={() => sessionToken && void loadHub(sessionToken)}
            />
          ) : null}

          {activeTab === 'english_rounds' ? (
            <DinoModuleRoundsRunner
              apiUrl={apiUrl}
              moduleKey="english_games"
              moduleTitle="English Learning Games Path"
              moduleTamilTitle="ஆங்கில கற்றல் விளையாட்டுச் சுற்றுகள்"
              moduleEmoji="🎮"
              equippedAccessories={student?.equippedAccessories ?? []}
              onProgressUpdated={() => sessionToken && void loadHub(sessionToken)}
            />
          ) : null}

          {activeTab === 'classic' ? (
            <View style={styles.hubStack}>
              {/* Game Selector */}
              <DinoCard tone="sky">
                <DinoHeading style={styles.subHeading}>
                  {t('Choose Your English Game', 'உங்கள் ஆங்கில விளையாட்டைத் தேர்ந்தெடுக்கவும்')} (
                  {activeChallenge?.grade_band ?? hub.class_label})
                </DinoHeading>
                <View style={styles.wrapRow}>
                  {hub.challenges.map((ch) => {
                    const meta = GAME_META[ch.game_type];
                    const selected = activeChallenge?.id === ch.id;
                    return (
                      <Pressable
                        key={ch.id}
                        accessibilityRole="button"
                        accessibilityLabel={meta.label}
                        onPress={() => handleSelectChallenge(ch.id)}
                        style={[styles.gameCardBtn, selected && styles.gameCardBtnSelected]}
                      >
                        <Text style={styles.gameCardTitle}>
                          {meta.emoji} {meta.label}
                        </Text>
                        <Text style={styles.gameCardSub}>+{ch.points_reward} XP max</Text>
                      </Pressable>
                    );
                  })}
                </View>
              </DinoCard>

              {/* Active Game Board */}
              {activeChallenge ? (
                <DinoCard tone={GAME_META[activeChallenge.game_type].tone}>
                  <View style={styles.wrapRow}>
                    <DinoBadge
                      label={`${GAME_META[activeChallenge.game_type].emoji} ${GAME_META[activeChallenge.game_type].label}`}
                      tone={GAME_META[activeChallenge.game_type].tone}
                    />
                    <DinoBadge label={activeChallenge.grade_band} tone="green" />
                    <DinoBadge label={`Reward: up to ${activeChallenge.points_reward} XP`} tone="amber" />
                  </View>

                  <DinoHeading style={styles.sectionTitle}>{activeChallenge.title}</DinoHeading>
                  <DinoBody style={styles.subtitleGap}>{activeChallenge.subtitle}</DinoBody>

                  {/* 1. WORD ADVENTURE (JUNGLE TILES + HINT + MIX) */}
                  {activeChallenge.game_type === 'word_scramble' ? (
                    <View style={styles.puzzleStack}>
                      <View style={styles.jungleHeader}>
                        <View style={styles.jungleTitleCol}>
                          <Text style={styles.jungleBannerTitle}>
                            🌿🐘 {t('WORD ADVENTURE', 'சொல் சாகசம்')} 🐒🦜
                          </Text>
                          <Text style={styles.jungleBannerSub}>
                            {t(
                              'Tap colourful letter tiles in order to build each English word!',
                              'சரியான ஆங்கில சொல்லை உருவாக்க எழுத்து ஓடுகளைத் தட்டவும்!'
                            )}
                          </Text>
                        </View>
                        <View style={styles.wrapRow}>
                          <DinoBadge
                            label={`💰 ${t('SCORE', 'மதிப்பெண்')}: ${hub.progress.coins_balance}`}
                            tone="amber"
                          />
                          <DinoBadge
                            label={`★ ${t('LEVEL', 'நிலை')} ${hub.progress.level}`}
                            tone="green"
                          />
                        </View>
                      </View>

                      {activeChallenge.scramble_puzzles.map((p, idx) => {
                        const tiles = getTilesForPuzzle(p);
                        const used = scrambleUsedIndices[p.id] ?? [];
                        const currentVal = (scrambleAnswers[p.id] ?? '').toUpperCase();
                        const slots = Array.from({ length: p.letter_count }, (_, i) => currentVal[i] ?? '');
                        return (
                          <View key={p.id} style={styles.puzzleBox}>
                            <View style={styles.wrapRow}>
                              <DinoBadge label={`Word ${idx + 1} • ${p.category}`} tone="amber" />
                              <DinoBadge label={`${p.letter_count} letters`} tone="sky" />
                            </View>

                            {/* Puzzle Slot Bar (Reference 2) */}
                            <View style={styles.puzzleSlotRow}>
                              <Text style={styles.puzzleLabel}>PUZZLE:</Text>
                              {slots.map((ch, sIdx) => (
                                <View
                                  key={`${p.id}-slot-${sIdx}`}
                                  style={[styles.slotBox, ch ? styles.slotBoxFilled : undefined]}
                                >
                                  <Text style={styles.slotChar}>{ch || '_'}</Text>
                                </View>
                              ))}
                            </View>

                            {/* Colourful Tappable Letter Tiles (Reference 2) */}
                            <View style={styles.wrapRow}>
                              {tiles.map((ch, tIdx) => {
                                const isUsed = used.includes(tIdx);
                                const tone = TILE_PALETTES[tIdx % TILE_PALETTES.length];
                                const pal = accentTones[tone];
                                return (
                                  <Pressable
                                    key={`${p.id}-tile-${tIdx}`}
                                    accessibilityRole="button"
                                    accessibilityLabel={`Letter tile ${ch}`}
                                    disabled={isUsed}
                                    onPress={() => handleTapScrambleTile(p, tIdx, ch)}
                                    style={[
                                      styles.letterTile,
                                      { backgroundColor: pal.bg, borderColor: pal.border },
                                      isUsed && styles.letterTileUsed,
                                    ]}
                                  >
                                    <Text style={[styles.letterTileText, { color: pal.fg }]}>
                                      {ch}
                                    </Text>
                                  </Pressable>
                                );
                              })}
                            </View>

                            {/* HINT, MIX, UNDO, CLEAR Controls */}
                            <View style={styles.wrapRow}>
                              <DinoButton
                                label="💡 HINT"
                                variant="secondary"
                                onPress={() =>
                                  setRevealedHints((prev) => ({
                                    ...prev,
                                    [p.id]: !prev[p.id],
                                  }))
                                }
                              />
                              <DinoButton
                                label="🔀 MIX"
                                variant="outline"
                                onPress={() => handleMixScrambleTiles(p)}
                              />
                              <DinoButton
                                label="⌫ Undo"
                                variant="outline"
                                disabled={!currentVal}
                                onPress={() => handleUndoScramble(p.id)}
                              />
                              <DinoButton
                                label="Clear"
                                variant="outline"
                                disabled={!currentVal}
                                onPress={() => handleClearScramble(p.id)}
                              />
                            </View>

                            {revealedHints[p.id] ? (
                              <Text style={styles.hintRevealed}>
                                💡 Dino Clue ({p.category}, {p.letter_count} letters): {p.hint}
                              </Text>
                            ) : (
                              <Text style={styles.hintText}>Dino Hint: {p.hint}</Text>
                            )}

                            <DinoTextInput
                              label={`Unscrambled Word ${idx + 1}`}
                              placeholder="Tap colourful tiles above or type word..."
                              autoCapitalize="characters"
                              value={scrambleAnswers[p.id] ?? ''}
                              onChangeText={(txt) => {
                                setScrambleUsedIndices((prev) => ({ ...prev, [p.id]: [] }));
                                setScrambleAnswers((prev) => ({ ...prev, [p.id]: txt }));
                              }}
                            />
                          </View>
                        );
                      })}
                    </View>
                  ) : null}

                  {/* 2. VOCABULARY MATCH */}
                  {activeChallenge.game_type === 'vocab_match' ? (
                    <View style={styles.puzzleStack}>
                      {activeChallenge.vocab_pairs.map((pair, idx) => (
                        <View key={pair.id} style={styles.puzzleBox}>
                          <Text style={styles.questionPrompt}>
                            {idx + 1}. Match word: <Text style={styles.highlightWord}>{pair.word}</Text>
                          </Text>
                          <View style={styles.optionsCol}>
                            {pair.options.map((opt) => {
                              const picked = vocabAnswers[pair.id] === opt;
                              return (
                                <Pressable
                                  key={opt}
                                  accessibilityRole="button"
                                  accessibilityLabel={`${pair.word}: ${opt}`}
                                  onPress={() =>
                                    setVocabAnswers((prev) => ({ ...prev, [pair.id]: opt }))
                                  }
                                  style={[styles.optionBtn, picked && styles.optionBtnSelected]}
                                >
                                  <Text
                                    style={[
                                      styles.optionBtnText,
                                      picked && styles.optionBtnTextSelected,
                                    ]}
                                  >
                                    {picked ? '● ' : '○ '}
                                    {opt}
                                  </Text>
                                </Pressable>
                              );
                            })}
                          </View>
                        </View>
                      ))}
                    </View>
                  ) : null}

                  {/* 3. SENTENCE BUILDER */}
                  {activeChallenge.game_type === 'sentence_builder' ? (
                    <View style={styles.puzzleStack}>
                      {activeChallenge.sentence_puzzles.map((sp, idx) => {
                        const pickedKeys = sentenceTokens[sp.id] ?? [];
                        const builtWords = pickedKeys.map((k) => {
                          const i = Number(k.split('::')[0]);
                          return sp.shuffled_tokens[i] ?? '';
                        });
                        return (
                          <View key={sp.id} style={styles.puzzleBox}>
                            <Text style={styles.questionPrompt}>
                              {idx + 1}. {sp.prompt_hint}
                            </Text>
                            <View style={styles.builtSentenceBox}>
                              <Text style={styles.builtSentenceLabel}>Your Sentence:</Text>
                              <Text style={styles.builtSentenceText}>
                                {builtWords.length > 0
                                  ? builtWords.join(' ')
                                  : 'Tap word tiles below in order...'}
                              </Text>
                            </View>
                            <View style={styles.wrapRow}>
                              {sp.shuffled_tokens.map((tok, tokIdx) => {
                                const key = `${tokIdx}::${tok}`;
                                const used = pickedKeys.includes(key);
                                return (
                                  <Pressable
                                    key={key}
                                    accessibilityRole="button"
                                    accessibilityLabel={`Tile ${tok}`}
                                    disabled={used}
                                    onPress={() => addSentenceToken(sp.id, tok, key)}
                                    style={[styles.wordTile, used && styles.wordTileUsed]}
                                  >
                                    <Text
                                      style={[
                                        styles.wordTileText,
                                        used && styles.wordTileTextUsed,
                                      ]}
                                    >
                                      {tok}
                                    </Text>
                                  </Pressable>
                                );
                              })}
                            </View>
                            <View style={styles.wrapRow}>
                              <DinoButton
                                label="Undo Last Word"
                                variant="outline"
                                onPress={() => undoSentenceToken(sp.id)}
                                disabled={pickedKeys.length === 0}
                              />
                              <DinoButton
                                label="Clear"
                                variant="outline"
                                onPress={() => clearSentenceTokens(sp.id)}
                                disabled={pickedKeys.length === 0}
                              />
                            </View>
                          </View>
                        );
                      })}
                    </View>
                  ) : null}

                  {/* 4. GRAMMAR QUEST */}
                  {activeChallenge.game_type === 'grammar_quest' ? (
                    <View style={styles.puzzleStack}>
                      {activeChallenge.grammar_questions.map((gq, idx) => (
                        <View key={gq.id} style={styles.puzzleBox}>
                          <Text style={styles.questionPrompt}>
                            {idx + 1}. {gq.question}
                          </Text>
                          <View style={styles.wrapRow}>
                            {gq.options.map((opt) => {
                              const picked = grammarAnswers[gq.id] === opt;
                              return (
                                <Pressable
                                  key={opt}
                                  accessibilityRole="button"
                                  accessibilityLabel={`Grammar choice ${opt}`}
                                  onPress={() =>
                                    setGrammarAnswers((prev) => ({ ...prev, [gq.id]: opt }))
                                  }
                                  style={[styles.grammarChip, picked && styles.grammarChipSelected]}
                                >
                                  <Text
                                    style={[
                                      styles.grammarChipText,
                                      picked && styles.grammarChipTextSelected,
                                    ]}
                                  >
                                    {opt}
                                  </Text>
                                </Pressable>
                              );
                            })}
                          </View>
                        </View>
                      ))}
                    </View>
                  ) : null}

                  {submitError ? <Text style={styles.errorText}>{submitError}</Text> : null}

                  <View style={[styles.wrapRow, { marginTop: spacing.md }]}>
                    <DinoButton
                      label={submitting ? 'Checking Answers...' : 'Submit Game Answers'}
                      onPress={() => void handleSubmitRound()}
                      disabled={submitting}
                    />
                    <DinoButton
                      label="Reset Round"
                      variant="outline"
                      onPress={handleResetCurrentGame}
                      disabled={submitting}
                    />
                  </View>

                  {/* Result & Newly Unlocked Badges Banner */}
                  {submitResult ? (
                    <View style={styles.resultBanner}>
                      <View style={styles.wrapRow}>
                        <DinoBadge
                          label={`Score: ${submitResult.attempt.score_percent}% (${submitResult.attempt.correct_count}/${submitResult.attempt.total_count})`}
                          tone={submitResult.attempt.score_percent >= 70 ? 'green' : 'amber'}
                        />
                        <DinoBadge
                          label={`+${submitResult.attempt.points_earned} XP`}
                          tone="sky"
                        />
                        <DinoBadge
                          label={`${'★'.repeat(submitResult.attempt.stars_earned)} (${submitResult.attempt.stars_earned} Stars)`}
                          tone="amber"
                        />
                      </View>
                      <Text style={styles.resultTitle}>{submitResult.feedback_message}</Text>

                      {submitResult.newly_unlocked_badges.length > 0 ? (
                        <View style={styles.unlockedBox}>
                          <Text style={styles.unlockedTitle}>
                            🎉 New Badge{submitResult.newly_unlocked_badges.length > 1 ? 's' : ''} Unlocked!
                          </Text>
                          <View style={styles.wrapRow}>
                            {submitResult.newly_unlocked_badges.map((b) => (
                              <DinoBadge
                                key={b.code}
                                label={`🏆 ${b.title} (+${b.points_value} XP)`}
                                tone={safeTone(b.color_tone)}
                              />
                            ))}
                          </View>
                        </View>
                      ) : null}

                      <View style={styles.puzzleStack}>
                        {submitResult.item_results.map((r) => (
                          <View
                            key={r.item_id}
                            style={[
                              styles.itemFeedbackRow,
                              r.is_correct ? styles.feedbackOk : styles.feedbackRetry,
                            ]}
                          >
                            <Text style={styles.feedbackHead}>
                              {r.is_correct ? '✅ Correct' : '💡 Check Answer'} — Expected: {r.expected_answer}
                            </Text>
                            <Text style={styles.feedbackSub}>
                              Your answer: {r.submitted_answer} • {r.explanation}
                            </Text>
                          </View>
                        ))}
                      </View>
                    </View>
                  ) : null}
                </DinoCard>
              ) : null}
            </View>
          ) : null}

          {activeTab === 'shop' ? (
            <DinoShopPanel
              apiUrl={apiUrl}
              onBalanceChanged={() => {
                if (sessionToken) void loadHub(sessionToken);
              }}
              onEarnCoins={() => setActiveTab('games')}
            />
          ) : null}

          {activeTab === 'progress' ? (
            <View style={styles.hubStack}>
              <DinoCard tone="sky">
                <DinoHeading style={styles.sectionTitle}>
                  Unified Cross-Module Progress ({hub.class_label})
                </DinoHeading>
                <View style={styles.wrapRow}>
                  <DinoBadge label={`Quizzes: ${hub.progress.quiz_attempts_count}`} tone="amber" />
                  <DinoBadge label={`Speaking: ${hub.progress.speaking_attempts_count}`} tone="sky" />
                  <DinoBadge label={`Games: ${hub.progress.game_attempts_count}`} tone="green" />
                  <DinoBadge label={`Class Notes: ${hub.progress.published_notes_count}`} tone="lavender" />
                </View>
                <View style={styles.puzzleStack}>
                  {hub.progress.activities.map((act) => (
                    <View key={act.activity_key} style={styles.progressRow}>
                      <View style={styles.progressTextCol}>
                        <Text style={styles.progressLabel}>{act.label}</Text>
                        <Text style={styles.progressMeta}>
                          Attempts: {act.attempts_count} • Best Score: {act.best_score_percent}%
                        </Text>
                      </View>
                      <DinoBadge
                        label={
                          act.status === 'completed'
                            ? 'Completed'
                            : act.status === 'in_progress'
                              ? 'In Progress'
                              : 'Ready'
                        }
                        tone={act.status === 'completed' ? 'green' : 'amber'}
                      />
                    </View>
                  ))}
                </View>
              </DinoCard>

              <DinoCard tone="green">
                <DinoHeading style={styles.subHeading}>Recent Game Sessions</DinoHeading>
                {hub.recent_games.length === 0 ? (
                  <DinoBody>No games played yet. Switch to Play Games to start!</DinoBody>
                ) : (
                  <View style={styles.puzzleStack}>
                    {hub.recent_games.map((g) => (
                      <View key={g.id} style={styles.progressRow}>
                        <View style={styles.progressTextCol}>
                          <Text style={styles.progressLabel}>{g.challenge_title}</Text>
                          <Text style={styles.progressMeta}>
                            {g.correct_count}/{g.total_count} correct ({g.score_percent}%) • +{g.points_earned} XP • {'★'.repeat(g.stars_earned)}
                          </Text>
                        </View>
                        <DinoBadge label={g.game_type.replace('_', ' ')} tone="sky" />
                      </View>
                    ))}
                  </View>
                )}
              </DinoCard>
            </View>
          ) : null}
        </View>
      )}

      <DinoAdventureGameplayModal
        apiUrl={apiUrl}
        visible={playModalOpen}
        loading={loadingRound}
        roundData={activeRoundData}
        submitResult={advSubmitResult}
        submitting={submittingRound}
        errorMessage={advError}
        soundEnabled={soundEnabled}
        animationsEnabled={animationsEnabled}
        onToggleSound={() => setSoundEnabled((prev) => !prev)}
        onToggleAnimations={() => setAnimationsEnabled((prev) => !prev)}
        onSaveAndExit={(idx, answers) => {
          void handleSaveAndExitRound(idx, answers);
        }}
        onSubmitRound={(answers) => {
          void handleSubmitAdventureRound(answers);
        }}
        onReplayRound={(roundNum) => {
          void openAdventureRound(roundNum);
        }}
        onNextRound={(roundNum) => {
          void openAdventureRound(roundNum);
        }}
        onCloseToMap={() => {
          setPlayModalOpen(false);
          setActiveRoundData(null);
          setAdvSubmitResult(null);
          setAdvError(null);
        }}
      />
    </DinoScreenContainer>
  );
}

const styles = StyleSheet.create({
  topActionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    width: '100%',
    maxWidth: '100%',
    flexShrink: 1,
    minWidth: 0,
  },
  authCard: {
    gap: spacing.md,
  },
  hubStack: {
    gap: spacing.lg,
    width: '100%',
  },
  heroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    width: '100%',
  },
  profileBannerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    width: '100%',
    marginBottom: spacing.sm,
  },
  heroColumn: {
    flexDirection: 'column',
    alignItems: 'flex-start',
  },
  heroAvatar: {
    width: 112,
    height: 112,
    borderRadius: radii.lg,
    borderWidth: 2,
    borderColor: accentTones.amber.border,
  },
  smallAvatar: {
    width: 72,
    height: 72,
    borderRadius: radii.md,
    borderWidth: 2,
    borderColor: accentTones.green.border,
  },
  heroTextCol: {
    flex: 1,
    gap: spacing.xs + 2,
    minWidth: 0,
    width: '100%',
  },
  sectionTitle: {
    marginTop: spacing.xs,
  },
  subHeading: {
    fontSize: 18,
    marginBottom: spacing.xs,
  },
  subtitleGap: {
    marginBottom: spacing.sm,
  },
  fieldGroup: {
    gap: spacing.xs,
    width: '100%',
  },
  wrapRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    width: '100%',
    maxWidth: '100%',
    flexShrink: 1,
    minWidth: 0,
  },
  classChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 3,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  classChipSelected: {
    backgroundColor: colors.dinoGreen,
    borderColor: colors.dinoGreen,
  },
  classChipText: {
    ...typography.caption,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  classChipTextSelected: {
    color: '#FFFFFF',
  },
  xpBarOuter: {
    height: 12,
    width: '100%',
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceMuted,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
  },
  xpBarInner: {
    height: '100%',
    backgroundColor: colors.dinoGreen,
    borderRadius: radii.pill,
  },
  xpCaption: {
    ...typography.caption,
    color: colors.textSecondary,
    fontWeight: '600',
  },
  tabPill: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radii.pill,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  tabPillActive: {
    backgroundColor: colors.dinoGreen,
    borderColor: colors.dinoGreen,
  },
  tabPillText: {
    ...typography.caption,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  tabPillTextActive: {
    color: '#FFFFFF',
  },
  gameCardBtn: {
    flexGrow: 1,
    minWidth: 145,
    padding: spacing.md,
    borderRadius: radii.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    gap: 4,
  },
  gameCardBtnSelected: {
    borderColor: colors.dinoGreen,
    backgroundColor: accentTones.green.bg,
  },
  gameCardTitle: {
    ...typography.body,
    fontWeight: '700',
    fontSize: 15,
    color: colors.textPrimary,
  },
  gameCardSub: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  puzzleStack: {
    gap: spacing.md,
    width: '100%',
  },
  puzzleBox: {
    padding: spacing.md,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.sm,
    width: '100%',
  },
  scrambleLetters: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: 3,
    color: colors.dinoGreenDark,
  },
  hintText: {
    ...typography.body,
    color: colors.textSecondary,
    fontStyle: 'italic',
  },
  questionPrompt: {
    ...typography.body,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  highlightWord: {
    color: colors.dinoGreenDark,
    fontWeight: '800',
  },
  optionsCol: {
    gap: spacing.xs + 2,
    width: '100%',
  },
  optionBtn: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceMuted,
  },
  optionBtnSelected: {
    backgroundColor: accentTones.green.bg,
    borderColor: colors.dinoGreen,
  },
  optionBtnText: {
    ...typography.body,
    color: colors.textPrimary,
  },
  optionBtnTextSelected: {
    fontWeight: '700',
    color: colors.dinoGreenDark,
  },
  builtSentenceBox: {
    padding: spacing.sm + 2,
    borderRadius: radii.md,
    backgroundColor: accentTones.lavender.bg,
    borderWidth: 1,
    borderColor: accentTones.lavender.border,
    gap: 4,
  },
  builtSentenceLabel: {
    ...typography.caption,
    fontWeight: '700',
    color: accentTones.lavender.fg,
  },
  builtSentenceText: {
    ...typography.body,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  wordTile: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 4,
    borderRadius: radii.md,
    borderWidth: 1.5,
    borderColor: accentTones.lavender.border,
    backgroundColor: colors.surface,
  },
  wordTileUsed: {
    opacity: 0.4,
    backgroundColor: colors.surfaceMuted,
  },
  wordTileText: {
    ...typography.body,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  wordTileTextUsed: {
    color: colors.textSecondary,
  },
  grammarChip: {
    paddingHorizontal: spacing.md + 4,
    paddingVertical: spacing.sm,
    borderRadius: radii.pill,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surfaceMuted,
  },
  grammarChipSelected: {
    backgroundColor: colors.dinoGreen,
    borderColor: colors.dinoGreen,
  },
  grammarChipText: {
    ...typography.body,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  grammarChipTextSelected: {
    color: '#FFFFFF',
  },
  resultBanner: {
    marginTop: spacing.md,
    padding: spacing.md,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
    borderWidth: 2,
    borderColor: colors.dinoGreen,
    gap: spacing.sm,
  },
  resultTitle: {
    ...typography.body,
    fontWeight: '700',
    color: colors.dinoGreenDark,
  },
  unlockedBox: {
    padding: spacing.sm + 2,
    borderRadius: radii.md,
    backgroundColor: accentTones.amber.bg,
    borderWidth: 1,
    borderColor: accentTones.amber.border,
    gap: spacing.xs,
  },
  unlockedTitle: {
    ...typography.body,
    fontWeight: '700',
    color: accentTones.amber.fg,
  },
  itemFeedbackRow: {
    padding: spacing.sm,
    borderRadius: radii.sm,
    borderWidth: 1,
    gap: 2,
  },
  feedbackOk: {
    backgroundColor: accentTones.green.bg,
    borderColor: accentTones.green.border,
  },
  feedbackRetry: {
    backgroundColor: accentTones.amber.bg,
    borderColor: accentTones.amber.border,
  },
  feedbackHead: {
    ...typography.caption,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  feedbackSub: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  badgeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
    width: '100%',
    maxWidth: '100%',
    flexShrink: 1,
    minWidth: 0,
  },
  badgeCard: {
    width: '100%',
    padding: spacing.md,
    borderRadius: radii.md,
    borderWidth: 1.5,
    borderColor: colors.dinoGreen,
    backgroundColor: colors.surface,
    gap: spacing.xs,
  },
  badgeCardWide: {
    width: '48%',
    flexGrow: 1,
  },
  badgeCardLocked: {
    borderColor: colors.border,
    backgroundColor: colors.surfaceMuted,
    opacity: 0.85,
  },
  badgeTitle: {
    ...typography.body,
    fontWeight: '700',
    fontSize: 16,
    color: colors.textPrimary,
  },
  badgeDesc: {
    ...typography.body,
    color: colors.textSecondary,
  },
  progressRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    width: '100%',
    maxWidth: '100%',
    flexShrink: 1,
    minWidth: 0,
  },
  progressTextCol: {
    flex: 1,
    minWidth: 180,
    gap: 2,
  },
  progressLabel: {
    ...typography.body,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  progressMeta: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  errorText: {
    ...typography.body,
    fontWeight: '700',
    color: colors.error,
  },
  jungleHeader: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radii.md,
    backgroundColor: colors.dinoGreenSoft,
    borderWidth: 1.5,
    borderColor: colors.dinoGreen,
    width: '100%',
    maxWidth: '100%',
    flexShrink: 1,
    minWidth: 0,
  },
  jungleTitleCol: {
    flex: 1,
    minWidth: 180,
    gap: 2,
  },
  jungleBannerTitle: {
    ...typography.h3,
    fontWeight: '800',
    color: colors.dinoGreenDark,
  },
  jungleBannerSub: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  puzzleSlotRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.xs + 2,
    padding: spacing.sm,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.border,
    width: '100%',
    maxWidth: '100%',
    flexShrink: 1,
    minWidth: 0,
  },
  puzzleLabel: {
    ...typography.caption,
    fontWeight: '800',
    color: colors.textSecondary,
    marginRight: spacing.xs,
  },
  slotBox: {
    width: 34,
    height: 38,
    borderRadius: radii.sm,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  slotBoxFilled: {
    borderColor: colors.dinoGreen,
    backgroundColor: colors.dinoGreenSoft,
  },
  slotChar: {
    ...typography.h3,
    fontWeight: '800',
    color: colors.dinoGreenDark,
  },
  letterTile: {
    minWidth: 42,
    height: 44,
    paddingHorizontal: spacing.sm,
    borderRadius: radii.md,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  letterTileUsed: {
    opacity: 0.35,
  },
  letterTileText: {
    fontSize: 20,
    fontWeight: '800',
  },
  hintRevealed: {
    ...typography.body,
    fontWeight: '700',
    color: colors.sunnyAmberDark,
    backgroundColor: colors.sunnyAmberSoft,
    padding: spacing.sm,
    borderRadius: radii.sm,
  },
  shopEmoji: {
    fontSize: 32,
  },
  sharedTopHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: '#DCFCE7',
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 8,
    width: '100%',
  },
  sharedTopHeaderCompact: {
    paddingHorizontal: 8,
    paddingVertical: 7,
    gap: 4,
  },
  sharedTopLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minWidth: 0,
    flexShrink: 1,
  },
  sharedHamburgerBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#F0FDF4',
    borderWidth: 1.5,
    borderColor: '#BBF7D0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sharedHamburgerIcon: {
    fontSize: 18,
    fontWeight: '900',
    color: '#14532D',
  },
  sharedBrandTxt: {
    fontSize: 20,
    fontWeight: '900',
    letterSpacing: -0.3,
  },
  sharedBrandDino: {
    color: '#16A34A',
  },
  sharedBrandSpeak: {
    color: '#F59E0B',
  },
  sharedTopRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 0,
  },
  sharedBellBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  sharedBellDot: {
    position: 'absolute',
    top: 4,
    right: 5,
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#EF4444',
  },
  sharedProfileBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#E0F2FE',
    borderWidth: 1.5,
    borderColor: '#38BDF8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  drawerBackdrop: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: 'rgba(15, 23, 42, 0.52)',
  },
  drawerPanel: {
    width: '80%',
    maxWidth: 310,
    height: '100%',
    backgroundColor: '#F0FDF4',
    borderRightWidth: 2,
    borderRightColor: '#86EFAC',
    padding: 14,
    gap: 12,
  },
  drawerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 8,
    borderBottomWidth: 1.5,
    borderBottomColor: '#DCFCE7',
  },
  drawerCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#DCFCE7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  drawerNavList: {
    gap: 6,
    paddingVertical: 4,
  },
  drawerNavRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  drawerNavRowActive: {
    backgroundColor: '#16A34A',
    borderColor: '#15803D',
  },
  drawerNavTxt: {
    fontSize: 14.5,
    fontWeight: '800',
    color: '#1E293B',
  },
  drawerNavTxtActive: {
    color: '#FFFFFF',
  },
  drawerLogoutBtn: {
    marginTop: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: '#FEF2F2',
    borderWidth: 1.5,
    borderColor: '#FECACA',
    alignItems: 'center',
  },
  drawerLogoutTxt: {
    fontSize: 14,
    fontWeight: '900',
    color: '#DC2626',
  },
  skeletonBannerCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: '#BBF7D0',
    padding: 24,
    alignItems: 'center',
    gap: 10,
  },
  skeletonTitleTxt: {
    fontSize: 15.5,
    fontWeight: '800',
    color: '#14532D',
    textAlign: 'center',
  },
  skeletonContainer: {
    gap: 12,
    width: '100%',
  },
  skeletonHeroBox: {
    height: 220,
    borderRadius: 22,
    backgroundColor: '#14532D',
    borderWidth: 2,
    borderColor: '#4ADE80',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  skeletonHeroTxt: {
    color: '#FEF08A',
    fontSize: 15,
    fontWeight: '900',
  },
  skeletonCarouselRow: {
    flexDirection: 'row',
    gap: 8,
  },
  skeletonWorldCard: {
    flex: 1,
    height: 102,
    borderRadius: 16,
    backgroundColor: 'rgba(20, 83, 45, 0.22)',
    borderWidth: 1.5,
    borderColor: 'rgba(74, 222, 128, 0.5)',
  },
  skeletonMapCard: {
    height: 360,
    borderRadius: 20,
    backgroundColor: 'rgba(15, 23, 42, 0.14)',
    borderWidth: 2,
    borderColor: '#86EFAC',
  },
});
