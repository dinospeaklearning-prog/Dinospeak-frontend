/// <reference path="../assets.d.ts" />
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Image,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useAdaptiveSpeechRecorder } from '../hooks/useAdaptiveSpeechRecorder';
import { useLanguage } from '../theme/LanguageContext';
import { useStudentAuth } from '../theme/StudentAuthContext';
import { useAchievementEngine, useCelebrationPauseGuard } from './achievements/DinoAchievementContext';
import { accentTones, AccentTone, colors, radii, spacing } from '../theme/tokens';
import { ADVENTURE_PROPS, getWorldVisual } from './DinoAdventureArtwork';
import { DinoBadge } from './DinoBadge';
import { DinoButton } from './DinoButton';
import { DinoHeading, DinoLabel } from './DinoText';
import { DinoTextInput } from './DinoTextInput';

export interface AdventureQuestionItem {
  id: string;
  kind: 'choice' | 'missing_letters' | 'spelling' | 'sentence' | 'listening' | 'speaking';
  prompt: string;
  hint: string;
  options: string[];
  masked_word: string;
  letter_tiles: string[];
  shuffled_tokens: string[];
  audio_text: string;
  target_sentence: string;
  visual_emoji: string;
}

export interface AdventureRoundDetail {
  round_number: number;
  world_number: number;
  world_name: string;
  world_theme: string;
  title: string;
  description: string;
  activity_type: string;
  grade_band: string;
  min_pass_score: number;
  xp_reward: number;
  points_reward: number;
  is_replay: boolean;
  previous_best_score: number;
  previous_latest_score: number;
  previous_stars: number;
  attempts_count: number;
  saved_progress: {
    current_index?: number;
    answers?: Record<string, string>;
  };
  questions: AdventureQuestionItem[];
}

export interface AdventureSubmitResult {
  round_number: number;
  world_number: number;
  world_name: string;
  round_title: string;
  passed: boolean;
  is_first_completion: boolean;
  is_replay: boolean;
  score_percent: number;
  accuracy_percent: number;
  correct_count: number;
  total_count: number;
  stars_earned: number;
  previous_best_score: number;
  best_score_percent: number;
  xp_earned: number;
  points_earned: number;
  total_xp: number;
  coins_balance: number;
  level: number;
  level_title: string;
  total_stars: number;
  completed_rounds_count: number;
  total_rounds_count: number;
  next_round_number: number | null;
  next_round_unlocked: boolean;
  next_round_published: boolean;
  dino_message: string;
  improvement_feedback: string;
  item_results: {
    question_id: string;
    prompt: string;
    is_correct: boolean;
    submitted_answer: string;
    expected_answer: string;
    explanation: string;
  }[];
  newly_unlocked_badges: { code: string; title: string; points_value: number }[];
  milestone_unlocked: {
    milestone_round: number;
    is_major_world_reward: boolean;
    title: string;
    xp_awarded: number;
    points_awarded: number;
    stars_awarded: number;
    badge_title: string | null;
  } | null;
}

export interface DinoAdventureGameplayModalProps {
  apiUrl?: string;
  visible: boolean;
  loading: boolean;
  roundData: AdventureRoundDetail | null;
  submitResult: AdventureSubmitResult | null;
  submitting: boolean;
  errorMessage: string | null;
  soundEnabled: boolean;
  animationsEnabled: boolean;
  onToggleSound: () => void;
  onToggleAnimations: () => void;
  onSaveAndExit: (currentIndex: number, answers: Record<string, string>) => void;
  onSubmitRound: (answers: Record<string, string>) => void;
  onReplayRound: (roundNumber: number) => void;
  onNextRound: (roundNumber: number) => void;
  onCloseToMap: () => void;
}

const TILE_TONES: AccentTone[] = ['green', 'sky', 'amber', 'lavender', 'coral'];

function playSuccessChime(enabled: boolean) {
  if (!enabled || Platform.OS !== 'web') return;
  try {
    const g = globalThis as unknown as {
      AudioContext?: new () => {
        currentTime: number;
        destination: unknown;
        createOscillator: () => {
          type: string;
          frequency: { setValueAtTime: (f: number, t: number) => void };
          connect: (dest: unknown) => void;
          start: (t?: number) => void;
          stop: (t?: number) => void;
        };
        createGain: () => {
          gain: { setValueAtTime: (v: number, t: number) => void; exponentialRampToValueAtTime: (v: number, t: number) => void };
          connect: (dest: unknown) => void;
        };
      };
    };
    if (!g.AudioContext) return;
    const ctx = new g.AudioContext();
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, ctx.currentTime + i * 0.08);
      gain.gain.setValueAtTime(0.08, ctx.currentTime + i * 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.08 + 0.18);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + i * 0.08);
      osc.stop(ctx.currentTime + i * 0.08 + 0.19);
    });
  } catch {
    // Ignore audio context restrictions silently
  }
}

export function DinoAdventureGameplayModal({
  apiUrl = 'https://dinospeak-backend.vercel.app/api/v1',
  visible,
  loading,
  roundData,
  submitResult,
  submitting,
  errorMessage,
  soundEnabled,
  animationsEnabled,
  onToggleSound,
  onToggleAnimations,
  onSaveAndExit,
  onSubmitRound,
  onReplayRound,
  onNextRound,
  onCloseToMap,
}: DinoAdventureGameplayModalProps) {
  const { t } = useLanguage();
  const { sessionToken } = useStudentAuth();
  const achEngine = useAchievementEngine();
  useCelebrationPauseGuard('adventure_round_active', Boolean(visible && !submitResult));
  const [qIndex, setQIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [showHint, setShowHint] = useState(false);
  const [mixedTilesByQ, setMixedTilesByQ] = useState<Record<string, string[]>>({});
  const [usedTileIndices, setUsedTileIndices] = useState<Record<string, number[]>>({});
  const [listeningSpoken, setListeningSpoken] = useState(false);
  const [micStatus, setMicStatus] = useState<string | null>(null);
  const micTargetQuestionRef = useRef<string | null>(null);

  const adaptiveMic = useAdaptiveSpeechRecorder({
    apiUrl,
    authToken: sessionToken,
    silenceMode: 'sentence',
    maxDurationSec: 30,
    onSilentAttempt: (msg) => setMicStatus(msg),
    onAutoResult: (res) => {
      const qid = micTargetQuestionRef.current;
      if (res.transcript.trim() && qid) {
        const cleanTxt = res.transcript.trim();
        setAnswers((prev) => ({ ...prev, [qid]: cleanTxt }));
        setMicStatus(`You Said: "${cleanTxt}"`);
      } else if (res.sttMessage) {
        setMicStatus(res.sttMessage);
      }
    },
  });

  const celebrateScale = useRef(new Animated.Value(0.95)).current;
  const dinoJumpAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (roundData) {
      const savedAnswers = roundData.saved_progress?.answers ?? {};
      const savedIdx = Math.min(
        Math.max(0, roundData.saved_progress?.current_index ?? 0),
        Math.max(0, roundData.questions.length - 1)
      );
      setAnswers(savedAnswers);
      setQIndex(savedIdx);
      setShowHint(false);
      setUsedTileIndices({});
      setMixedTilesByQ({});
      setMicStatus(null);
    }
  }, [roundData]);

  useEffect(() => {
    if (submitResult?.passed) {
      void achEngine?.syncAndCelebrateNewAchievements();
      playSuccessChime(soundEnabled);
      if (animationsEnabled) {
        celebrateScale.setValue(0.88);
        Animated.spring(celebrateScale, {
          toValue: 1,
          friction: 5,
          useNativeDriver: true,
        }).start();

        const loop = Animated.loop(
          Animated.sequence([
            Animated.timing(dinoJumpAnim, { toValue: -10, duration: 550, useNativeDriver: true }),
            Animated.timing(dinoJumpAnim, { toValue: 0, duration: 550, useNativeDriver: true }),
          ])
        );
        loop.start();
        return () => loop.stop();
      } else {
        celebrateScale.setValue(1);
      }
    }
  }, [submitResult, soundEnabled, animationsEnabled, celebrateScale, dinoJumpAnim]);

  function speakText(text: string, slow = false) {
    if (Platform.OS !== 'web') return;
    try {
      const g = globalThis as unknown as {
        speechSynthesis?: {
          cancel: () => void;
          speak: (u: unknown) => void;
        };
        SpeechSynthesisUtterance?: new (t: string) => { rate: number; lang: string };
      };
      if (g.speechSynthesis && g.SpeechSynthesisUtterance) {
        g.speechSynthesis.cancel();
        const utter = new g.SpeechSynthesisUtterance(text);
        utter.rate = slow ? 0.72 : 0.96;
        utter.lang = 'en-US';
        g.speechSynthesis.speak(utter);
        setListeningSpoken(true);
      }
    } catch {
      // Text fallback remains always visible below
    }
  }

  function startMicInput(questionId: string) {
    if (Platform.OS !== 'web') return;
    if (adaptiveMic.isListeningOrRecording) {
      adaptiveMic.stopRecording();
      return;
    }
    micTargetQuestionRef.current = questionId;
    setMicStatus('Listening to you...');
    void adaptiveMic.startRecording();
  }

  const questions = roundData?.questions ?? [];
  const activeQ = questions[qIndex] ?? null;
  const activeVal = activeQ ? answers[activeQ.id] ?? '' : '';

  const worldVis = roundData ? getWorldVisual(roundData.world_theme) : getWorldVisual('forest');
  const modalBgSource = submitResult
    ? ADVENTURE_PROPS.celebrationBg
    : worldVis.image;

  const textShadow =
    Platform.OS === 'web'
      ? ({ textShadow: '0 2px 4px rgba(0, 0, 0, 0.78)' } as object)
      : {};

  function handleSelectTile(q: AdventureQuestionItem, idx: number, ch: string) {
    const used = usedTileIndices[q.id] ?? [];
    if (used.includes(idx)) return;
    setUsedTileIndices((prev) => ({ ...prev, [q.id]: [...used, idx] }));
    setAnswers((prev) => ({ ...prev, [q.id]: `${prev[q.id] ?? ''}${ch}` }));
  }

  function handleUndoTile(qId: string) {
    const used = usedTileIndices[qId] ?? [];
    if (used.length > 0) {
      setUsedTileIndices((prev) => ({ ...prev, [qId]: used.slice(0, -1) }));
    }
    setAnswers((prev) => ({ ...prev, [qId]: (prev[qId] ?? '').slice(0, -1) }));
  }

  function handleMixTiles(q: AdventureQuestionItem) {
    const base = [...(mixedTilesByQ[q.id] ?? q.letter_tiles)];
    for (let i = base.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [base[i], base[j]] = [base[j], base[i]];
    }
    setMixedTilesByQ((prev) => ({ ...prev, [q.id]: base }));
    setUsedTileIndices((prev) => ({ ...prev, [q.id]: [] }));
    setAnswers((prev) => ({ ...prev, [q.id]: '' }));
  }

  function handleTapSentenceWord(qId: string, token: string) {
    setAnswers((prev) => {
      const curr = (prev[qId] ?? '').trim();
      const next = curr ? `${curr} ${token}` : token;
      return { ...prev, [qId]: next };
    });
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCloseToMap}>
      <View style={styles.backdrop}>
        <ScrollView contentContainerStyle={styles.scrollCenter}>
          <View style={styles.gameFrame}>
            <Image
              source={modalBgSource}
              style={styles.fullBleedBgImg}
              resizeMode="cover"
            />
            <View style={styles.frameScrim}>
              {/* Top Game HUD Bar */}
              <View style={styles.topHudRow}>
                <View style={styles.badgesRow}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Back to Adventure Map"
                    onPress={onCloseToMap}
                    style={styles.homeCircleBtn}
                  >
                    <Text style={styles.homeCircleIcon}>🏠</Text>
                  </Pressable>
                  {roundData ? (
                    <View style={styles.hudRoundTag}>
                      <Text style={styles.hudRoundTagText}>
                        Round {roundData.round_number} • {roundData.world_name} • Grades {roundData.grade_band}
                      </Text>
                    </View>
                  ) : null}
                </View>

                <View style={styles.badgesRow}>
                  <Pressable
                    accessibilityRole="button"
                    onPress={onToggleSound}
                    style={styles.hudPillBtn}
                  >
                    <Text style={styles.hudPillBtnText}>
                      {soundEnabled ? '🔊 Sound On' : '🔇 Sound Off'}
                    </Text>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    onPress={onToggleAnimations}
                    style={styles.hudPillBtn}
                  >
                    <Text style={styles.hudPillBtnText}>
                      {animationsEnabled ? '✨ FX On' : '✨ FX Off'}
                    </Text>
                  </Pressable>
                  {!submitResult && roundData ? (
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => onSaveAndExit(qIndex, answers)}
                      style={styles.saveExitBtn}
                    >
                      <Text style={styles.hudPillBtnText}>
                        {t('💾 Save & Exit', '💾 சேமி')}
                      </Text>
                    </Pressable>
                  ) : (
                    <Pressable
                      accessibilityRole="button"
                      onPress={onCloseToMap}
                      style={styles.hudPillBtn}
                    >
                      <Text style={styles.hudPillBtnText}>✕ Close</Text>
                    </Pressable>
                  )}
                </View>
              </View>

              {errorMessage ? (
                <View style={styles.errorBox}>
                  <DinoLabel color={colors.error}>{errorMessage}</DinoLabel>
                </View>
              ) : null}

              {loading ? (
                <View style={styles.parchmentPanel}>
                  <View style={styles.centerBox}>
                    <ActivityIndicator size="large" color="#16A34A" />
                    <DinoHeading variant="h3">Loading Adventure World...</DinoHeading>
                  </View>
                </View>
              ) : submitResult ? (
                /* REFERENCE 3: ROUND COMPLETION & REWARDS CELEBRATION SCREEN */
                <Animated.View
                  style={[
                    styles.celebrateWrap,
                    animationsEnabled ? { transform: [{ scale: celebrateScale }] } : undefined,
                  ]}
                >
                  {/* Reference 3 Top Brand + Level Pill */}
                  <View style={styles.celBrandBar}>
                    <Text style={[styles.celBrandTitle, textShadow]}>
                      🎓 DinoSpeak • {t('Your AI Learning Buddy', 'உங்கள் AI கற்றல் நண்பன்')}
                    </Text>
                    <View style={styles.levelBadgePill}>
                      <Text style={styles.levelBadgeText}>
                        ⭐ Level {submitResult.level}
                      </Text>
                    </View>
                  </View>

                  {/* Wooden Board + Purple Glossy Ribbon */}
                  <View style={styles.woodPlankHeader}>
                    <Text style={[styles.woodPlankRound, textShadow]}>
                      {submitResult.passed
                        ? `Round ${submitResult.round_number}`
                        : `Round ${submitResult.round_number}`}
                    </Text>
                    <View style={styles.purpleRibbonBanner}>
                      <Text style={[styles.completedBannerText, textShadow]}>
                        {submitResult.passed
                          ? `🎉 Completed!`
                          : `💪 Keep Exploring!`}
                      </Text>
                    </View>
                  </View>

                  {/* Centerpiece Trio: Celebrating Dino + 3 Gold Stars + Open Treasure Chest + Wooden Signpost */}
                  <View style={styles.celebrationStage}>
                    <Animated.Image
                      source={ADVENTURE_PROPS.dinoBuddy}
                      style={[
                        styles.celebrateDino,
                        animationsEnabled
                          ? { transform: [{ translateY: dinoJumpAnim }] }
                          : undefined,
                      ]}
                      resizeMode="contain"
                    />

                    <View style={styles.chestStarsCol}>
                      <View style={styles.bigStarsRow}>
                        {[1, 2, 3].map((stIdx) => (
                          <Text
                            key={stIdx}
                            style={[
                              styles.bigGoldStar,
                              textShadow,
                              stIdx > submitResult.stars_earned && styles.dimBigStar,
                            ]}
                          >
                            ★
                          </Text>
                        ))}
                      </View>
                      <Image
                        source={ADVENTURE_PROPS.chest}
                        style={styles.celebrateChestImg}
                        resizeMode="contain"
                      />
                    </View>

                    <View style={styles.woodenSignpost}>
                      <View style={styles.signPinkTag}>
                        <Text style={styles.signPinkText}>
                          {submitResult.passed ? 'Great Job!' : 'Almost There!'}
                        </Text>
                      </View>
                      <Text style={styles.signpostBody}>
                        {submitResult.passed
                          ? `You Completed\nRound ${submitResult.round_number}!`
                          : `Score: ${submitResult.score_percent}%\nNeed 60%`}
                      </Text>
                      <Text style={styles.signpostCrown}>👑</Text>
                    </View>
                  </View>

                  <Text style={[styles.dinoMsgText, textShadow]}>
                    {submitResult.dino_message}
                  </Text>

                  {/* Reference 3 Pastel Rewards Capsule (+XP | +Dino Points) */}
                  <View style={styles.rewardsCapsule}>
                    <View style={styles.xpStarChip}>
                      <Text style={styles.xpRewardText}>⭐ +{submitResult.xp_earned} XP</Text>
                    </View>
                    <Text style={styles.capsuleDivider}>|</Text>
                    <View style={styles.xpStarChip}>
                      <Text style={styles.pointsRewardText}>
                        🪙 +{submitResult.points_earned} Dino Coins
                      </Text>
                    </View>
                  </View>

                  {/* Reference 3 Glass Stats Strip (Score | Accuracy | Round Progress dots) */}
                  <View style={styles.glassStatsBar}>
                    <View style={styles.statSegment}>
                      <Text style={styles.statLabel}>🎯 Your Score</Text>
                      <Text style={styles.statVal}>
                        {submitResult.correct_count} / {submitResult.total_count}
                      </Text>
                    </View>
                    <View style={styles.statSegment}>
                      <Text style={styles.statLabel}>📊 Accuracy</Text>
                      <Text style={styles.statVal}>{submitResult.accuracy_percent}%</Text>
                    </View>
                    <View style={styles.statSegment}>
                      <Text style={styles.statLabel}>⭐ Round Progress</Text>
                      <Text style={styles.statVal}>
                        {submitResult.completed_rounds_count} / {submitResult.total_rounds_count}
                      </Text>
                    </View>
                  </View>

                  {/* Reference 3 Exact Glossy 3D Action Buttons — right above fold! */}
                  <View style={styles.celPrimaryActions}>
                    {submitResult.next_round_unlocked &&
                    submitResult.next_round_published &&
                    submitResult.next_round_number ? (
                      <Pressable
                        accessibilityRole="button"
                        onPress={() =>
                          submitResult.next_round_number
                            ? onNextRound(submitResult.next_round_number)
                            : undefined
                        }
                        style={({ pressed }) => [
                          styles.glossyNextRoundBtn,
                          pressed && { transform: [{ scale: 0.97 }] },
                        ]}
                      >
                        <Text style={[styles.glossyNextRoundText, textShadow]}>
                          ▶ Next Round (Round {submitResult.next_round_number}) »
                        </Text>
                      </Pressable>
                    ) : null}

                    <View style={styles.celSecondaryRow}>
                      <Pressable
                        accessibilityRole="button"
                        onPress={() => onReplayRound(submitResult.round_number)}
                        style={({ pressed }) => [
                          styles.glossyReplayBtn,
                          pressed && { transform: [{ scale: 0.97 }] },
                        ]}
                      >
                        <Text style={[styles.glossySubBtnText, textShadow]}>
                          🔄 Replay Round
                        </Text>
                      </Pressable>

                      <Pressable
                        accessibilityRole="button"
                        onPress={onCloseToMap}
                        style={({ pressed }) => [
                          styles.glossyBackMapBtn,
                          pressed && { transform: [{ scale: 0.97 }] },
                        ]}
                      >
                        <Text style={[styles.glossySubBtnText, textShadow]}>
                          🗺️ Back to Adventure Map
                        </Text>
                      </Pressable>
                    </View>
                  </View>

                  {/* Milestone Treasure Bonus / New Achievement Badges */}
                  {submitResult.milestone_unlocked ? (
                    <View style={styles.milestoneBanner}>
                      <Text style={styles.milestoneBannerTitle}>
                        🧰 {submitResult.milestone_unlocked.title}
                      </Text>
                      <Text style={styles.milestoneBannerSub}>
                        Bonus: +{submitResult.milestone_unlocked.xp_awarded} XP • +
                        {submitResult.milestone_unlocked.points_awarded} Dino Coins • +
                        {submitResult.milestone_unlocked.stars_awarded} Stars!
                      </Text>
                    </View>
                  ) : null}

                  {submitResult.newly_unlocked_badges.length > 0 ? (
                    <View style={styles.badgesUnlockBanner}>
                      <Text style={styles.milestoneBannerTitle}>
                        🏆 New Achievement Badge
                        {submitResult.newly_unlocked_badges.length > 1 ? 's' : ''} Unlocked!
                      </Text>
                      <View style={styles.badgesRow}>
                        {submitResult.newly_unlocked_badges.map((b) => (
                          <DinoBadge
                            key={b.code}
                            label={`🏆 ${b.title} (+${b.points_value} XP)`}
                            tone="green"
                          />
                        ))}
                      </View>
                    </View>
                  ) : null}

                  {submitResult.passed && !submitResult.next_round_published ? (
                    <View style={styles.comingSoonFinishBox}>
                      <Text style={styles.comingSoonFinishText}>
                        🌟 Congratulations, Dino Explorer! Your next adventure is coming soon!
                      </Text>
                    </View>
                  ) : null}

                  {/* Question Feedback & Explanations */}
                  <View style={styles.reviewPanel}>
                    <Text style={styles.reviewHeading}>
                      📖 Question Review • {submitResult.improvement_feedback}
                    </Text>
                    {submitResult.item_results.map((r, i) => (
                      <View
                        key={r.question_id}
                        style={[
                          styles.reviewRow,
                          r.is_correct ? styles.reviewOk : styles.reviewRetry,
                        ]}
                      >
                        <Text style={styles.reviewTitle}>
                          {r.is_correct ? '✅' : '💡'} Q{i + 1}: {r.prompt}
                        </Text>
                        <Text style={styles.reviewSub}>
                          Your Answer: {r.submitted_answer} • Correct: {r.expected_answer}
                        </Text>
                        {r.explanation ? (
                          <Text style={styles.reviewExp}>{r.explanation}</Text>
                        ) : null}
                      </View>
                    ))}
                  </View>
                </Animated.View>
              ) : roundData && activeQ ? (
                /* IMMERSIVE WORLD GAMEPLAY INTERFACE */
                <View style={styles.playWrap}>
                  <View style={styles.worldIntroPlaque}>
                    <Image
                      source={ADVENTURE_PROPS.dinoBuddy}
                      style={styles.playDino}
                      resizeMode="contain"
                    />
                    <View style={styles.playHeaderInfo}>
                      <Text style={styles.playRoundTitle}>
                        Round {roundData.round_number}: {roundData.title}
                      </Text>
                      <Text style={styles.playRoundDesc}>{roundData.description}</Text>
                      <View style={styles.badgesRow}>
                        {roundData.is_replay ? (
                          <DinoBadge
                            label={`🔄 Replay • Best: ${roundData.previous_best_score}% (★${roundData.previous_stars})`}
                            tone="amber"
                          />
                        ) : (
                          <DinoBadge
                            label={`Pass ≥ ${roundData.min_pass_score}% to Unlock Round ${roundData.round_number + 1} (+${roundData.xp_reward} XP)`}
                            tone="green"
                          />
                        )}
                      </View>
                    </View>
                  </View>

                  {/* Question Step Dots & Question Parchment */}
                  <View style={styles.parchmentPanel}>
                    <View style={styles.qProgressRow}>
                      <Text style={styles.qProgressLabel}>
                        Question {qIndex + 1} of {questions.length}
                      </Text>
                      <View style={styles.qDotsRow}>
                        {questions.map((q, idx) => {
                          const answered = Boolean((answers[q.id] ?? '').trim());
                          return (
                            <Pressable
                              key={q.id}
                              accessibilityRole="button"
                              onPress={() => setQIndex(idx)}
                              style={[
                                styles.qDot,
                                answered && styles.qDotDone,
                                idx === qIndex && styles.qDotActive,
                              ]}
                            >
                              <Text
                                style={[
                                  styles.qDotText,
                                  idx === qIndex && { color: '#FFFFFF' },
                                ]}
                              >
                                {idx + 1}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>
                    </View>

                    <View style={styles.qCardInner}>
                      <Text style={styles.qPrompt}>
                        {activeQ.visual_emoji} {activeQ.prompt}
                      </Text>

                      {activeQ.masked_word && activeQ.kind === 'missing_letters' ? (
                        <Text style={styles.maskedWord}>{activeQ.masked_word}</Text>
                      ) : null}

                      {/* 1) Choice / Missing Letters / Listening Options */}
                      {activeQ.kind === 'listening' ? (
                        <View style={styles.audioBox}>
                          <View style={styles.badgesRow}>
                            <DinoButton
                              label="🔊 Listen Normal"
                              onPress={() => speakText(activeQ.audio_text, false)}
                            />
                            <DinoButton
                              label="🐢 Listen Slowly"
                              variant="secondary"
                              onPress={() => speakText(activeQ.audio_text, true)}
                            />
                          </View>
                          <Text style={styles.transcriptHint}>
                            {listeningSpoken
                              ? `Audio Story: "${activeQ.audio_text}"`
                              : `Read-Aloud Text Fallback: "${activeQ.audio_text}"`}
                          </Text>
                        </View>
                      ) : null}

                      {(activeQ.kind === 'choice' ||
                        activeQ.kind === 'missing_letters' ||
                        activeQ.kind === 'listening') &&
                      activeQ.options.length > 0 ? (
                        <View style={styles.optionsGrid}>
                          {activeQ.options.map((opt, oIdx) => {
                            const selected = activeVal === opt;
                            const pal = accentTones[TILE_TONES[oIdx % TILE_TONES.length]];
                            return (
                              <Pressable
                                key={opt}
                                accessibilityRole="button"
                                onPress={() =>
                                  setAnswers((prev) => ({ ...prev, [activeQ.id]: opt }))
                                }
                                style={[
                                  styles.optionBtn,
                                  {
                                    backgroundColor: selected ? '#22C55E' : pal.bg,
                                    borderColor: selected ? '#15803D' : pal.border,
                                  },
                                ]}
                              >
                                <Text
                                  style={[
                                    styles.optionBtnText,
                                    { color: selected ? '#FFFFFF' : '#0F172A' },
                                  ]}
                                >
                                  {selected ? '✓ ' : ''}
                                  {opt}
                                </Text>
                              </Pressable>
                            );
                          })}
                        </View>
                      ) : null}

                      {/* 2) Word Spelling Letter Tiles */}
                      {activeQ.kind === 'spelling' ? (
                        <View style={styles.spellingWrap}>
                          <View style={styles.puzzleBar}>
                            <Text style={styles.puzzleLabel}>WORD:</Text>
                            {Array.from(
                              {
                                length:
                                  activeQ.masked_word.length || activeQ.letter_tiles.length,
                              },
                              (_, idx) => (
                                <View key={idx} style={styles.slotBox}>
                                  <Text style={styles.slotChar}>
                                    {(activeVal[idx] ?? '_').toUpperCase()}
                                  </Text>
                                </View>
                              )
                            )}
                          </View>
                          <View style={styles.tilesWrap}>
                            {(mixedTilesByQ[activeQ.id] ?? activeQ.letter_tiles).map((ch, idx) => {
                              const used = (usedTileIndices[activeQ.id] ?? []).includes(idx);
                              const pal = accentTones[TILE_TONES[idx % TILE_TONES.length]];
                              return (
                                <Pressable
                                  key={`${ch}-${idx}`}
                                  accessibilityRole="button"
                                  disabled={used}
                                  onPress={() => handleSelectTile(activeQ, idx, ch)}
                                  style={[
                                    styles.letterTile,
                                    { backgroundColor: pal.bg, borderColor: pal.border },
                                    used && styles.letterTileUsed,
                                  ]}
                                >
                                  <Text style={[styles.letterTileText, { color: pal.fg }]}>
                                    {ch}
                                  </Text>
                                </Pressable>
                              );
                            })}
                          </View>
                          <View style={styles.badgesRow}>
                            <DinoButton
                              label="🔀 MIX"
                              variant="outline"
                              onPress={() => handleMixTiles(activeQ)}
                            />
                            <DinoButton
                              label="⌫ Undo"
                              variant="outline"
                              onPress={() => handleUndoTile(activeQ.id)}
                            />
                            <DinoButton
                              label="Clear"
                              variant="outline"
                              onPress={() => {
                                setUsedTileIndices((p) => ({ ...p, [activeQ.id]: [] }));
                                setAnswers((p) => ({ ...p, [activeQ.id]: '' }));
                              }}
                            />
                          </View>
                          <DinoTextInput
                            label="Or type spelling directly"
                            value={activeVal}
                            onChangeText={(v) =>
                              setAnswers((p) => ({ ...p, [activeQ.id]: v.toUpperCase() }))
                            }
                            autoCapitalize="characters"
                          />
                        </View>
                      ) : null}

                      {/* 3) Sentence Builder Chips */}
                      {activeQ.kind === 'sentence' ? (
                        <View style={styles.spellingWrap}>
                          <View style={styles.tilesWrap}>
                            {activeQ.shuffled_tokens.map((tok, idx) => (
                              <Pressable
                                key={`${tok}-${idx}`}
                                accessibilityRole="button"
                                onPress={() => handleTapSentenceWord(activeQ.id, tok)}
                                style={styles.wordChip}
                              >
                                <Text style={styles.wordChipText}>{tok}</Text>
                              </Pressable>
                            ))}
                          </View>
                          <DinoTextInput
                            label="Formed Sentence (or edit directly)"
                            value={activeVal}
                            onChangeText={(v) => setAnswers((p) => ({ ...p, [activeQ.id]: v }))}
                          />
                          <DinoButton
                            label="Clear Sentence"
                            variant="outline"
                            onPress={() => setAnswers((p) => ({ ...p, [activeQ.id]: '' }))}
                          />
                        </View>
                      ) : null}

                      {/* 4) Speaking Prompt */}
                      {activeQ.kind === 'speaking' ? (
                        <View style={styles.spellingWrap}>
                          <View style={styles.speakTargetBox}>
                            <Text style={styles.speakTargetText}>
                              “{activeQ.target_sentence}”
                            </Text>
                          </View>
                          <View style={styles.badgesRow}>
                            <DinoButton
                              label="🔊 Hear Leo Say It"
                              variant="secondary"
                              onPress={() => speakText(activeQ.target_sentence, true)}
                            />
                            <DinoButton
                              label={
                                adaptiveMic.phase === 'processing'
                                  ? '⏳ Checking...'
                                  : adaptiveMic.isListeningOrRecording
                                    ? '⏹️ Done Speaking'
                                    : '🎙️ Speak Now'
                              }
                              disabled={adaptiveMic.phase === 'processing'}
                              onPress={() => startMicInput(activeQ.id)}
                            />
                          </View>
                          {micStatus ? (
                            <DinoLabel caption color="#5B21B6">
                              {micStatus}
                            </DinoLabel>
                          ) : null}
                          <DinoTextInput
                            label="Spoken / Typed English Sentence"
                            placeholder="Speak using microphone or type sentence here..."
                            value={activeVal}
                            onChangeText={(v) => setAnswers((p) => ({ ...p, [activeQ.id]: v }))}
                          />
                        </View>
                      ) : null}

                      {/* Optional Hint */}
                      {activeQ.hint ? (
                        <View style={styles.hintWrap}>
                          <DinoButton
                            label={showHint ? 'Hide Dino Hint' : '💡 Need a Hint?'}
                            variant="outline"
                            onPress={() => setShowHint((h) => !h)}
                          />
                          {showHint ? (
                            <Text style={styles.hintBody}>💡 {activeQ.hint}</Text>
                          ) : null}
                        </View>
                      ) : null}
                    </View>

                    {/* Question Navigation & Submit Bar */}
                    <View style={styles.footerNav}>
                      <DinoButton
                        label="← Previous"
                        variant="outline"
                        disabled={qIndex === 0}
                        onPress={() => {
                          setShowHint(false);
                          setQIndex((i) => Math.max(0, i - 1));
                        }}
                      />
                      {qIndex < questions.length - 1 ? (
                        <DinoButton
                          label="Next Question →"
                          onPress={() => {
                            setShowHint(false);
                            setQIndex((i) => Math.min(questions.length - 1, i + 1));
                          }}
                        />
                      ) : (
                        <DinoButton
                          label={submitting ? 'Checking Answers...' : '🏆 Complete Round & Claim Rewards!'}
                          disabled={submitting}
                          onPress={() => onSubmitRound(answers)}
                        />
                      )}
                    </View>
                  </View>
                </View>
              ) : null}
            </View>
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(6, 24, 16, 0.78)',
    padding: spacing.sm + 4,
  },
  scrollCenter: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  gameFrame: {
    width: '100%',
    maxWidth: 840,
    borderRadius: radii.xl,
    borderWidth: 3.5,
    borderColor: '#4ADE80',
    overflow: 'hidden',
    position: 'relative',
  },
  fullBleedBgImg: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    height: '100%',
  },
  frameScrim: {
    backgroundColor: 'rgba(15, 23, 42, 0.28)',
    padding: spacing.md,
    gap: spacing.md,
  },
  topHudRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
  },
  badgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs + 2,
    alignItems: 'center',
  },
  homeCircleBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#7C3AED',
    borderColor: '#FDE047',
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  homeCircleIcon: {
    fontSize: 17,
  },
  hudRoundTag: {
    backgroundColor: 'rgba(15, 23, 42, 0.76)',
    borderColor: '#4ADE80',
    borderWidth: 1.5,
    borderRadius: radii.pill,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  hudRoundTagText: {
    color: '#FEF9C3',
    fontSize: 12,
    fontWeight: '800',
  },
  hudPillBtn: {
    backgroundColor: 'rgba(15, 23, 42, 0.78)',
    borderColor: 'rgba(255,255,255,0.45)',
    borderWidth: 1.5,
    borderRadius: radii.pill,
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  saveExitBtn: {
    backgroundColor: '#7C3AED',
    borderColor: '#DDD6FE',
    borderWidth: 1.5,
    borderRadius: radii.pill,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  hudPillBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  errorBox: {
    backgroundColor: colors.errorSoft,
    borderWidth: 1.5,
    borderColor: colors.error,
    borderRadius: radii.md,
    padding: spacing.sm + 2,
  },
  parchmentPanel: {
    backgroundColor: 'rgba(255, 253, 245, 0.95)',
    borderColor: '#D97706',
    borderWidth: 2.5,
    borderRadius: radii.xl,
    padding: spacing.md,
    gap: spacing.md,
  },
  centerBox: {
    padding: spacing.xl,
    alignItems: 'center',
    gap: spacing.md,
  },
  celebrateWrap: {
    alignItems: 'center',
    gap: spacing.md,
  },
  celBrandBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    width: '100%',
    gap: spacing.sm,
  },
  celBrandTitle: {
    color: '#FEF08A',
    fontSize: 14,
    fontWeight: '900',
  },
  levelBadgePill: {
    backgroundColor: '#6D28D9',
    borderColor: '#FDE047',
    borderWidth: 2,
    borderRadius: radii.pill,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  levelBadgeText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '900',
  },
  woodPlankHeader: {
    backgroundColor: '#78350F',
    borderColor: '#FBBF24',
    borderWidth: 2.5,
    borderBottomWidth: 5,
    borderRadius: radii.xl,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.sm,
    alignItems: 'center',
    gap: 4,
  },
  woodPlankRound: {
    color: '#FEF08A',
    fontSize: 20,
    fontWeight: '900',
  },
  purpleRibbonBanner: {
    backgroundColor: '#7C3AED',
    borderColor: '#FDE047',
    borderWidth: 2,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.xl,
    paddingVertical: 5,
  },
  completedBannerText: {
    fontSize: 22,
    fontWeight: '900',
    color: '#FFFFFF',
    textAlign: 'center',
  },
  celebrationStage: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    width: '100%',
    paddingVertical: spacing.xs,
  },
  celebrateDino: {
    width: 96,
    height: 96,
  },
  chestStarsCol: {
    alignItems: 'center',
    gap: 2,
  },
  bigStarsRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: -8,
    zIndex: 2,
  },
  bigGoldStar: {
    fontSize: 32,
    color: '#FACC15',
  },
  dimBigStar: {
    color: '#94A3B8',
    opacity: 0.45,
  },
  celebrateChestImg: {
    width: 96,
    height: 96,
  },
  woodenSignpost: {
    backgroundColor: '#FEF3C7',
    borderColor: '#B45309',
    borderWidth: 3,
    borderBottomWidth: 6,
    borderRadius: radii.xl,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    alignItems: 'center',
    gap: 4,
    minWidth: 145,
  },
  signPinkTag: {
    backgroundColor: '#EC4899',
    borderColor: '#FFFFFF',
    borderWidth: 2,
    borderRadius: radii.pill,
    paddingHorizontal: 12,
    paddingVertical: 3,
    marginTop: -14,
  },
  signPinkText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '900',
  },
  signpostBody: {
    color: '#78350F',
    fontSize: 13,
    fontWeight: '900',
    textAlign: 'center',
  },
  signpostCrown: {
    fontSize: 20,
  },
  dinoMsgText: {
    fontSize: 16,
    fontWeight: '900',
    color: '#FFFFFF',
    textAlign: 'center',
  },
  rewardsCapsule: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    backgroundColor: 'rgba(255, 241, 242, 0.96)',
    borderColor: '#F472B6',
    borderWidth: 2.5,
    borderBottomWidth: 5,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.sm + 2,
  },
  xpStarChip: {
    alignItems: 'center',
  },
  xpRewardText: {
    fontSize: 17,
    fontWeight: '900',
    color: '#7C3AED',
  },
  capsuleDivider: {
    fontSize: 18,
    color: '#CBD5E1',
  },
  pointsRewardText: {
    fontSize: 17,
    fontWeight: '900',
    color: '#B45309',
  },
  glassStatsBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    width: '100%',
    backgroundColor: 'rgba(255, 255, 255, 0.92)',
    borderColor: '#F9A8D4',
    borderWidth: 2,
    borderRadius: radii.xl,
    padding: spacing.sm + 2,
  },
  statSegment: {
    flex: 1,
    minWidth: 110,
    alignItems: 'center',
    paddingVertical: 4,
  },
  statLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#475569',
  },
  statVal: {
    fontSize: 18,
    fontWeight: '900',
    color: '#0F172A',
  },
  milestoneBanner: {
    width: '100%',
    backgroundColor: '#FEF3C7',
    borderColor: '#F59E0B',
    borderWidth: 2,
    borderRadius: radii.lg,
    padding: spacing.md,
    alignItems: 'center',
    gap: 4,
  },
  badgesUnlockBanner: {
    width: '100%',
    backgroundColor: 'rgba(236, 253, 245, 0.96)',
    borderColor: '#22C55E',
    borderWidth: 2,
    borderRadius: radii.lg,
    padding: spacing.md,
    alignItems: 'center',
    gap: 6,
  },
  milestoneBannerTitle: {
    fontSize: 15,
    fontWeight: '900',
    color: '#78350F',
    textAlign: 'center',
  },
  milestoneBannerSub: {
    fontSize: 13,
    fontWeight: '700',
    color: '#92400E',
    textAlign: 'center',
  },
  comingSoonFinishBox: {
    width: '100%',
    backgroundColor: '#EDE9FE',
    borderColor: '#8B5CF6',
    borderWidth: 2,
    borderRadius: radii.lg,
    padding: spacing.md,
    alignItems: 'center',
  },
  comingSoonFinishText: {
    fontSize: 15,
    fontWeight: '900',
    color: '#5B21B6',
    textAlign: 'center',
  },
  celPrimaryActions: {
    width: '100%',
    alignItems: 'center',
    gap: spacing.sm,
  },
  glossyNextRoundBtn: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: '#16A34A',
    borderColor: '#86EFAC',
    borderWidth: 2.5,
    borderBottomWidth: 6,
    borderRadius: radii.pill,
    paddingVertical: 13,
    paddingHorizontal: spacing.lg,
    alignItems: 'center',
  },
  glossyNextRoundText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '900',
  },
  celSecondaryRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: spacing.sm,
    width: '100%',
  },
  glossyReplayBtn: {
    backgroundColor: '#7C3AED',
    borderColor: '#DDD6FE',
    borderWidth: 2,
    borderBottomWidth: 5,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.lg,
    paddingVertical: 10,
  },
  glossyBackMapBtn: {
    backgroundColor: '#0284C7',
    borderColor: '#BAE6FD',
    borderWidth: 2,
    borderBottomWidth: 5,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.lg,
    paddingVertical: 10,
  },
  glossySubBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '900',
  },
  reviewPanel: {
    width: '100%',
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
    borderColor: '#CBD5E1',
    borderWidth: 1.5,
    borderRadius: radii.xl,
    padding: spacing.md,
    gap: spacing.xs + 2,
  },
  reviewHeading: {
    fontSize: 13,
    fontWeight: '900',
    color: '#0F172A',
    marginBottom: 4,
  },
  reviewRow: {
    borderRadius: radii.md,
    borderWidth: 1,
    padding: spacing.sm,
    gap: 2,
  },
  reviewOk: {
    backgroundColor: '#F0FDF4',
    borderColor: '#86EFAC',
  },
  reviewRetry: {
    backgroundColor: '#FEFCE8',
    borderColor: '#FDE047',
  },
  reviewTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
  },
  reviewSub: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },
  reviewExp: {
    fontSize: 12,
    color: '#475569',
  },
  playWrap: {
    gap: spacing.md,
  },
  worldIntroPlaque: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: 'rgba(236, 253, 245, 0.94)',
    borderRadius: radii.xl,
    borderWidth: 2.5,
    borderColor: '#22C55E',
    padding: spacing.md,
  },
  playDino: {
    width: 72,
    height: 72,
  },
  playHeaderInfo: {
    flex: 1,
    minWidth: 220,
    gap: 4,
  },
  playRoundTitle: {
    fontSize: 19,
    fontWeight: '900',
    color: '#064E3B',
  },
  playRoundDesc: {
    fontSize: 13,
    fontWeight: '700',
    color: '#334155',
  },
  qProgressRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
  },
  qProgressLabel: {
    color: '#5B21B6',
    fontSize: 13,
    fontWeight: '900',
  },
  qDotsRow: {
    flexDirection: 'row',
    gap: 6,
  },
  qDot: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  qDotDone: {
    backgroundColor: '#86EFAC',
  },
  qDotActive: {
    backgroundColor: '#7C3AED',
  },
  qDotText: {
    fontSize: 12,
    fontWeight: '900',
    color: '#0F172A',
  },
  qCardInner: {
    gap: spacing.md,
  },
  qPrompt: {
    fontSize: 19,
    fontWeight: '900',
    color: '#0F172A',
  },
  maskedWord: {
    fontSize: 24,
    fontWeight: '900',
    letterSpacing: 3,
    color: '#6D28D9',
    textAlign: 'center',
  },
  optionsGrid: {
    gap: spacing.sm,
  },
  optionBtn: {
    borderWidth: 2,
    borderBottomWidth: 5,
    borderRadius: radii.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  optionBtnText: {
    fontSize: 16,
    fontWeight: '800',
  },
  spellingWrap: {
    gap: spacing.sm + 2,
  },
  puzzleBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#F1F5F9',
    padding: spacing.sm,
    borderRadius: radii.md,
  },
  puzzleLabel: {
    fontSize: 13,
    fontWeight: '900',
    color: '#334155',
  },
  slotBox: {
    width: 34,
    height: 38,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: '#94A3B8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  slotChar: {
    fontSize: 18,
    fontWeight: '900',
    color: '#065F46',
  },
  tilesWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs + 4,
  },
  letterTile: {
    width: 46,
    height: 46,
    borderRadius: radii.md,
    borderWidth: 2,
    borderBottomWidth: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  letterTileUsed: {
    opacity: 0.35,
  },
  letterTileText: {
    fontSize: 20,
    fontWeight: '900',
  },
  wordChip: {
    backgroundColor: '#EDE9FE',
    borderColor: '#8B5CF6',
    borderWidth: 2,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
  },
  wordChipText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#5B21B6',
  },
  audioBox: {
    backgroundColor: '#E0F2FE',
    borderColor: '#38BDF8',
    borderWidth: 1.5,
    borderRadius: radii.md,
    padding: spacing.md,
    gap: spacing.sm,
  },
  transcriptHint: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0C4A6E',
  },
  speakTargetBox: {
    backgroundColor: '#F5F3FF',
    borderColor: '#A78BFA',
    borderWidth: 1.5,
    borderRadius: radii.md,
    padding: spacing.md,
  },
  speakTargetText: {
    fontSize: 17,
    fontWeight: '800',
    color: '#4C1D95',
  },
  hintWrap: {
    alignItems: 'flex-start',
    gap: 6,
  },
  hintBody: {
    fontSize: 13,
    fontWeight: '700',
    color: '#92400E',
  },
  footerNav: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
});
