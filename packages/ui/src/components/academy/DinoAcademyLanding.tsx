/// <reference path="../../assets.d.ts" />
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import forestBannerBg from '../../assets/funzone-forest-banner.webp';
import dinoAcademyGradMascot from '../../assets/dino-academy-grad.webp';
import { useResponsive } from '../../hooks/useResponsive';
import { useLanguage } from '../../theme/LanguageContext';
import { useStudentAuth } from '../../theme/StudentAuthContext';
import {
  ACADEMY_BOOKS_STACK_URI,
  ACADEMY_GRAD_CAP_URI,
  ACADEMY_WOOD_SIGN_URI,
  ICON_CLASS_SCHEDULE_URI,
  ICON_LIVE_CLASSES_URI,
  ICON_MY_CLASSES_URI,
  ICON_MY_PROGRESS_URI,
  ICON_NEXT_LIVE_CAL_URI,
  ICON_PRACTICE_QUIZZES_URI,
  ICON_RECORDED_CLASSES_URI,
  STAT_COINS_ICON_URI,
  STAT_PROGRESS_ICON_URI,
  STAT_XP_ICON_URI,
  getSubjectThumbnailUri,
} from './AcademyArtwork';
import { AcademyXpUnlockModal } from './AcademyShared';
import {
  AcademyClassOut,
  AcademyLandingResponse,
  AcademySectionKey,
  formatLocalSchedule,
  resolveAcademyAssetUrl,
} from './AcademyTypes';

export interface DinoAcademyLandingProps {
  apiUrl: string;
  overallProgressPercent?: number;
  onNavigate: (sec: AcademySectionKey, classId?: number) => void;
  onNavigateTab?: (tabKey: string) => void;
}

// Instant stale-while-revalidate cache per student so returning to Dino Academy skips spinners
const academyLandingCache = new Map<string, AcademyLandingResponse>();

export function invalidateAcademyLandingCache() {
  academyLandingCache.clear();
}

export function DinoAcademyLanding({
  apiUrl,
  overallProgressPercent,
  onNavigate,
  onNavigateTab,
}: DinoAcademyLandingProps) {
  const { width } = useResponsive();
  const { mode: lang, t } = useLanguage();
  const { sessionToken, student, profileLoading, handleUnauthorized } = useStudentAuth();

  const cacheKey = `${apiUrl}:${student?.id ?? 0}`;
  const [data, setData] = useState<AcademyLandingResponse | null>(
    () => academyLandingCache.get(cacheKey) ?? null
  );
  const [loading, setLoading] = useState<boolean>(
    () => !academyLandingCache.has(cacheKey)
  );
  const [unlockTarget, setUnlockTarget] = useState<AcademyClassOut | null>(null);
  const [unlockBusy, setUnlockBusy] = useState(false);
  const [unlockErr, setUnlockErr] = useState<string | null>(null);

  const isWide = width >= 740;
  const isTightPhone = width < 370;

  const loadLanding = useCallback(async () => {
    if (!sessionToken) return;
    const cached = academyLandingCache.get(cacheKey);
    if (cached) {
      setData(cached);
      setLoading(false);
    } else {
      setLoading(true);
    }
    try {
      const res = await fetch(`${apiUrl}/student/academy/landing`, {
        headers: { Authorization: `Bearer ${sessionToken}` },
      });
      if (res.status === 401) {
        handleUnauthorized();
        return;
      }
      if (res.ok) {
        const body = (await res.json()) as AcademyLandingResponse;
        academyLandingCache.set(cacheKey, body);
        setData(body);
      }
    } catch {
      // Keep cached / visible view on transient offline error
    } finally {
      setLoading(false);
    }
  }, [apiUrl, cacheKey, sessionToken, handleUnauthorized]);

  useEffect(() => {
    void loadLanding();
  }, [loadLanding]);

  const handleOpenOrUnlock = (cls: AcademyClassOut) => {
    if (cls.is_unlocked || cls.required_xp === 0) {
      onNavigate(cls.class_type === 'live' ? 'academy_live' : 'academy_recorded', cls.id);
      return;
    }
    setUnlockErr(null);
    setUnlockTarget(cls);
  };

  const handleConfirmUnlock = async () => {
    if (!unlockTarget || !sessionToken) return;
    setUnlockBusy(true);
    setUnlockErr(null);
    try {
      const res = await fetch(`${apiUrl}/student/academy/classes/${unlockTarget.id}/unlock`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${sessionToken}` },
      });
      if (res.status === 401) {
        handleUnauthorized();
        return;
      }
      const body = await res.json();
      if (!res.ok || !body.unlocked) {
        setUnlockErr(body.message || body.detail || 'Could not unlock class.');
        return;
      }
      const target = unlockTarget;
      setUnlockTarget(null);
      await loadLanding();
      onNavigate(target.class_type === 'live' ? 'academy_live' : 'academy_recorded', target.id);
    } catch {
      setUnlockErr(lang === 'ta' ? 'பிணையப் பிழை ஏற்பட்டது.' : 'Network error. Please retry.');
    } finally {
      setUnlockBusy(false);
    }
  };

  // Real student progress / XP / Coins values (no hardcoded numbers; lightweight placeholder if unhydrated)
  const displayXp: number | null =
    data?.total_earned_xp ?? (student && !profileLoading ? student.totalXp : student?.totalXp ?? null);
  const displayCoins: number | null =
    data?.coins_balance ?? (student && !profileLoading ? student.coinsBalance : student?.coinsBalance ?? null);

  let displayProgressPct: number | null = null;
  if (typeof overallProgressPercent === 'number' && !Number.isNaN(overallProgressPercent)) {
    displayProgressPct = Math.max(0, Math.min(100, Math.round(overallProgressPercent)));
  } else if (student && student.lessonsTotal > 0) {
    displayProgressPct = Math.max(
      0,
      Math.min(100, Math.round((student.lessonsCompleted / student.lessonsTotal) * 100))
    );
  } else if (data) {
    const totalItems = data.live_classes.length + data.recorded_classes.length;
    displayProgressPct =
      totalItems > 0 ? Math.max(0, Math.min(100, Math.round((data.completed_count / totalItems) * 100))) : 0;
  }

  // Pick next active or upcoming authorized live class (NEVER show completed/ended/cancelled)
  const liveCandidates: AcademyClassOut[] = (
    data?.live_classes && data.live_classes.length > 0
      ? data.live_classes
      : data?.upcoming_schedule && data.upcoming_schedule.length > 0
        ? data.upcoming_schedule
        : []
  ).filter((c) => c.status === 'live' || c.status === 'scheduled' || c.status === 'published');

  const hasActiveLiveNow = liveCandidates.some((c) => c.status === 'live');

  const nextLiveClass: AcademyClassOut | null =
    liveCandidates.find((c) => c.status === 'live') ??
    liveCandidates[0] ??
    null;

  const nextClassTitle = nextLiveClass
    ? lang === 'ta' && nextLiveClass.tamil_title
      ? nextLiveClass.tamil_title
      : nextLiveClass.title
    : '';
  const rawTopic = nextLiveClass
    ? nextLiveClass.topic || nextLiveClass.chapter || nextLiveClass.subject || ''
    : '';
  const nextTopicUnique =
    rawTopic && !nextClassTitle.toLowerCase().includes(rawTopic.toLowerCase()) ? rawTopic : '';

  const nextThumbUri = nextLiveClass
    ? resolveAcademyAssetUrl(apiUrl, nextLiveClass.thumbnail_url) ||
      getSubjectThumbnailUri(nextLiveClass.subject, nextLiveClass.topic || nextLiveClass.title)
    : undefined;

  const cards: {
    key: string;
    labelEn: string;
    labelTa: string;
    iconUri: string;
    bg: string;
    border: string;
    showLiveBadge?: boolean;
    onPress: () => void;
  }[] = [
    {
      key: 'live',
      labelEn: 'Live Classes',
      labelTa: 'நேரலை வகுப்புகள்',
      iconUri: ICON_LIVE_CLASSES_URI,
      bg: '#EAF5FF',
      border: '#60A5FA',
      showLiveBadge: hasActiveLiveNow,
      onPress: () => onNavigate('academy_live'),
    },
    {
      key: 'recorded',
      labelEn: 'Recorded\nClasses',
      labelTa: 'பதிவு\nவகுப்புகள்',
      iconUri: ICON_RECORDED_CLASSES_URI,
      bg: '#FFF9DB',
      border: '#FCD34D',
      onPress: () => onNavigate('academy_recorded'),
    },
    {
      key: 'practice',
      labelEn: 'Practice\n& Quizzes',
      labelTa: 'பயிற்சி &\nவினாடி வினா',
      iconUri: ICON_PRACTICE_QUIZZES_URI,
      bg: '#F4EBFF',
      border: '#C084FC',
      onPress: () => onNavigate('academy_homework'),
    },
    {
      key: 'my_classes',
      labelEn: 'My Classes',
      labelTa: 'என் வகுப்புகள்',
      iconUri: ICON_MY_CLASSES_URI,
      bg: '#FFEBF3',
      border: '#F472B6',
      onPress: () => onNavigate('academy_my_classes'),
    },
    {
      key: 'my_progress',
      labelEn: 'My Progress',
      labelTa: 'என் முன்னேற்றம்',
      iconUri: ICON_MY_PROGRESS_URI,
      bg: '#E8FCEB',
      border: '#4ADE80',
      onPress: () => {
        if (onNavigateTab) {
          onNavigateTab('progress');
        } else {
          onNavigate('academy_my_classes');
        }
      },
    },
    {
      key: 'schedule',
      labelEn: 'Class\nSchedule',
      labelTa: 'வகுப்பு\nஅட்டவணை',
      iconUri: ICON_CLASS_SCHEDULE_URI,
      bg: '#EAF5FF',
      border: '#60A5FA',
      onPress: () => onNavigate('academy_schedule'),
    },
  ];

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.centerShell}>
        {/* HERO JUNGLE BANNER WITH GRADUATION LEO + WOODEN SIGN + BOOKS */}
        <View style={[styles.bannerOuter, isWide && styles.bannerOuterWide]}>
          <Image source={forestBannerBg} style={styles.forestBgImg} resizeMode="cover" />
          <View style={styles.bannerGrassEdge} />

          <View style={[styles.heroRow, isTightPhone && styles.heroRowTight]}>
            <View
              style={[
                styles.mascotBox,
                {
                  width: isWide ? 142 : isTightPhone ? 86 : 104,
                  height: isWide ? 168 : isTightPhone ? 112 : 132,
                },
              ]}
            >
              <Image
                source={dinoAcademyGradMascot}
                style={styles.mascotImg}
                resizeMode="contain"
              />
            </View>

            <View style={[styles.boardCol, isWide && { paddingRight: 64 }]}>
              <Image
                source={{ uri: ACADEMY_GRAD_CAP_URI }}
                style={styles.gradCapIcon}
                resizeMode="contain"
              />
              <View style={[styles.woodBoardBox, isWide && styles.woodBoardBoxWide]}>
                <Image
                  source={{ uri: ACADEMY_WOOD_SIGN_URI }}
                  style={styles.woodSignImg}
                  resizeMode="stretch"
                />
                <View style={styles.woodTitleOverlay}>
                  <Text
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.78}
                    style={[styles.woodTitleTxt, isWide && styles.woodTitleTxtWide]}
                  >
                    {t('Dino Academy', 'டைனோ அகாடமி')}
                  </Text>
                </View>
              </View>

              <View style={styles.subtitlePill}>
                <Text style={styles.subtitleTxt}>
                  {t('Learn • Practice • Attend • Grow', 'கற்க • பயிற்சி • பங்கேற்க • வளர')}
                </Text>
              </View>
            </View>
          </View>

          {isWide ? (
            <Image
              source={{ uri: ACADEMY_BOOKS_STACK_URI }}
              style={styles.cornerBooks}
              resizeMode="contain"
            />
          ) : null}
        </View>

        {/* COMPACT WHITE SUMMARY BAR: MY PROGRESS | MY XP | DINO COINS */}
        <View style={styles.summaryCard}>
          {/* My Progress */}
          <View style={styles.summaryCol}>
            <View style={styles.summaryLabelRow}>
              <Image source={{ uri: STAT_PROGRESS_ICON_URI }} style={styles.summaryTinyIcon} resizeMode="contain" />
              <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={styles.summaryLabel}>
                {t('My Progress', 'முன்னேற்றம்')}
              </Text>
            </View>
            <Text style={styles.progressValTxt}>
              {displayProgressPct !== null ? `${displayProgressPct}%` : '...'}
            </Text>
            <View style={styles.progressTrack}>
              <View
                style={[
                  styles.progressFill,
                  { width: `${displayProgressPct !== null ? Math.max(displayProgressPct > 0 ? 6 : 0, displayProgressPct) : 0}%` },
                ]}
              />
            </View>
          </View>

          <View style={styles.summaryDivider} />

          {/* My XP */}
          <View style={styles.summaryCol}>
            <View style={styles.summaryLabelRow}>
              <Image source={{ uri: STAT_XP_ICON_URI }} style={styles.summaryTinyIcon} resizeMode="contain" />
              <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={styles.summaryLabel}>
                {t('My XP', 'என் XP')}
              </Text>
            </View>
            <View style={styles.xpBadgePill}>
              <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={styles.xpBadgeTxt}>
                {displayXp !== null ? `${displayXp.toLocaleString()} XP` : '...'}
              </Text>
            </View>
          </View>

          <View style={styles.summaryDivider} />

          {/* Dino Coins */}
          <View style={styles.summaryCol}>
            <View style={styles.summaryLabelRow}>
              <Image source={{ uri: STAT_COINS_ICON_URI }} style={styles.summaryTinyIcon} resizeMode="contain" />
              <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={styles.summaryLabel}>
                {t('Dino Coins', 'நாணயங்கள்')}
              </Text>
            </View>
            <View style={styles.coinsBadgePill}>
              <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={styles.coinsBadgeTxt}>
                {displayCoins !== null ? displayCoins.toLocaleString() : '...'}
              </Text>
            </View>
          </View>
        </View>

        {/* EXACT 3-COLUMN × 2-ROW ACADEMY FEATURE GRID */}
        <View style={[styles.gridWrap, isWide && styles.gridWrapWide]}>
          {cards.map((card) => (
            <Pressable
              key={card.key}
              accessibilityRole="button"
              onPress={card.onPress}
              style={({ pressed }) => [
                styles.gridCard,
                {
                  backgroundColor: card.bg,
                  borderColor: card.border,
                },
                isWide && styles.gridCardWide,
                pressed && styles.gridCardPressed,
              ]}
            >
              {card.showLiveBadge ? (
                <View style={styles.liveTagPill}>
                  <Text style={styles.liveTagSignal}>((•))</Text>
                  <Text style={styles.liveTagTxt}>LIVE</Text>
                </View>
              ) : null}
              <View style={styles.gridIconBox}>
                <Image
                  source={{ uri: card.iconUri }}
                  style={[styles.gridIconImg, isWide && styles.gridIconImgWide]}
                  resizeMode="contain"
                />
              </View>
              <Text
                numberOfLines={2}
                adjustsFontSizeToFit
                minimumFontScale={0.8}
                style={[styles.gridCardTitle, isWide && styles.gridCardTitleWide]}
              >
                {lang === 'ta' ? card.labelTa : card.labelEn}
              </Text>
            </Pressable>
          ))}
        </View>

        {/* COMPACT "NEXT LIVE CLASS" CARD */}
        <View style={styles.nextLiveOuter}>
          <View style={styles.nextLiveHeader}>
            <View style={styles.nextLiveHeaderLeft}>
              <Image source={{ uri: ICON_NEXT_LIVE_CAL_URI }} style={styles.nextLiveCalIcon} resizeMode="contain" />
              <Text style={styles.nextLiveHeaderTxt}>
                {t('Next Live Class', 'அடுத்த நேரலை வகுப்பு')}
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              onPress={() => onNavigate('academy_live')}
              style={({ pressed }) => [styles.viewAllBtn, pressed && { opacity: 0.8 }]}
            >
              <Text style={styles.viewAllTxt}>{t('View All ›', 'அனைத்தும் ›')}</Text>
            </Pressable>
          </View>

          <View style={styles.nextLiveBody}>
            {loading && !data && !nextLiveClass ? (
              <View style={styles.nextLoadingRow}>
                <ActivityIndicator size="small" color="#7C3AED" />
                <Text style={styles.nextLoadingTxt}>
                  {t('Checking upcoming & live classes...', 'வரவிருக்கும் வகுப்புகள் சரிபார்க்கப்படுகிறது...')}
                </Text>
              </View>
            ) : !nextLiveClass ? (
              <View style={styles.nextEmptyRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.nextEmptyTitle}>
                    {t('No live class scheduled right now', 'தற்போது நேரலை வகுப்புகள் எதுவும் இல்லை')}
                  </Text>
                  <Text style={styles.nextEmptySub}>
                    {t(
                      'Check Recorded Classes or Class Schedule for upcoming sessions.',
                      'பதிவு செய்யப்பட்ட வகுப்புகள் அல்லது அட்டவணையைப் பார்க்கவும்.'
                    )}
                  </Text>
                </View>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => onNavigate('academy_schedule')}
                  style={({ pressed }) => [styles.scheduleOutlineBtn, pressed && { opacity: 0.85 }]}
                >
                  <Text style={styles.scheduleOutlineTxt}>
                    {t('Class Schedule', 'அட்டவணை')}
                  </Text>
                </Pressable>
              </View>
            ) : (
              <View style={[styles.nextClassRow, isTightPhone && styles.nextClassRowStack]}>
                <View style={styles.nextThumbFrame}>
                  {nextThumbUri ? (
                    <Image source={{ uri: nextThumbUri }} style={styles.nextThumbImg} resizeMode="cover" />
                  ) : null}
                  {nextLiveClass.status === 'live' ? (
                    <View style={styles.thumbLiveChip}>
                      <Text style={styles.thumbLiveChipTxt}>LIVE</Text>
                    </View>
                  ) : null}
                </View>

                <View style={styles.nextInfoCol}>
                  <Text style={styles.nextTitleTxt}>
                    {nextClassTitle}
                  </Text>
                  {nextTopicUnique ? (
                    <Text style={styles.nextTopicTxt}>
                      {nextTopicUnique}
                    </Text>
                  ) : null}
                  <View style={styles.nextMetaRow}>
                    <Text style={styles.nextMetaItem}>
                      📅 {formatLocalSchedule(nextLiveClass.scheduled_at, lang)}
                    </Text>
                    <Text style={styles.nextMetaSep}>|</Text>
                    <Text style={styles.nextMetaItem}>
                      👤 {nextLiveClass.teacher_name}
                    </Text>
                  </View>
                </View>

                {nextLiveClass.status === 'live' ? (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => handleOpenOrUnlock(nextLiveClass)}
                    style={({ pressed }) => [styles.joinGreenBtn, pressed && { opacity: 0.86 }]}
                  >
                    <Text style={styles.joinGreenTxt}>
                      ▶ {nextLiveClass.is_unlocked || nextLiveClass.required_xp === 0
                        ? t('Join Class', 'வகுப்பில் சேர்')
                        : t('Unlock & Join', 'திற & சேர்')}
                    </Text>
                  </Pressable>
                ) : (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => handleOpenOrUnlock(nextLiveClass)}
                    style={({ pressed }) => [styles.upcomingPillBtn, pressed && { opacity: 0.85 }]}
                  >
                    <Text style={styles.upcomingPillTxt}>
                      {nextLiveClass.is_unlocked || nextLiveClass.required_xp === 0
                        ? t('Upcoming', 'விரைவில்')
                        : `⭐ ${nextLiveClass.required_xp} XP`}
                    </Text>
                  </Pressable>
                )}
              </View>
            )}
          </View>
        </View>
        {/* MASTERY TROPHY ROOM & QUIZ JOURNEY QUICK ACCESS */}
        <View style={styles.masteryStripCard}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={styles.masteryStripTitle}>
              🌟 {t('Quiz Mastery & Trophies', 'வினாடி தேர்ச்சி & கோப்பைகள்')}
            </Text>
            <Text style={styles.masteryStripSub}>
              {t('Collect Mastery Stars in live quizzes & unlock 5 grand trophies!', 'நேரலை வினாடிகளில் நட்சத்திரங்களைப் பெற்று 5 கோப்பைகளைத் திறந்திடுங்கள்!')}
            </Text>
          </View>
          <View style={styles.masteryBtnRow}>
            <Pressable
              accessibilityRole="button"
              onPress={() => onNavigate('academy_trophy_room')}
              style={({ pressed }) => [styles.trophyQuickBtn, pressed && { opacity: 0.86 }]}
            >
              <Text style={styles.trophyQuickTxt}>🏆 {t('My Trophy Room', 'கோப்பை அறை')}</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => onNavigate('academy_quiz_journey')}
              style={({ pressed }) => [styles.journeyQuickBtn, pressed && { opacity: 0.86 }]}
            >
              <Text style={styles.journeyQuickTxt}>📊 {t('Quiz Journey', 'வினாடி பயணம்')}</Text>
            </Pressable>
          </View>
        </View>
      </View>

      <AcademyXpUnlockModal
        visible={!!unlockTarget}
        targetClass={unlockTarget}
        availableXp={data?.available_xp ?? student?.totalXp ?? 0}
        totalEarnedXp={data?.total_earned_xp ?? student?.totalXp ?? 0}
        busy={unlockBusy}
        errorMsg={unlockErr}
        onClose={() => setUnlockTarget(null)}
        onConfirm={() => void handleConfirmUnlock()}
        onGoEarnXp={() => {
          setUnlockTarget(null);
          onNavigate('academy_homework');
        }}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    width: '100%',
    backgroundColor: 'transparent',
  },
  scrollContent: {
    paddingHorizontal: 4,
    paddingTop: 4,
    paddingBottom: 22,
    alignItems: 'center',
  },
  centerShell: {
    width: '100%',
    maxWidth: 880,
    gap: 10,
  },
  bannerOuter: {
    position: 'relative',
    width: '100%',
    borderRadius: 20,
    overflow: 'hidden',
    backgroundColor: '#BAE6FD',
    borderWidth: 2,
    borderColor: '#86EFAC',
    paddingTop: 8,
    paddingBottom: 20,
    paddingHorizontal: 10,
  },
  bannerOuterWide: {
    paddingTop: 12,
    paddingBottom: 22,
    paddingHorizontal: 18,
  },
  forestBgImg: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    height: '100%',
  },
  bannerGrassEdge: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 18,
    backgroundColor: '#4ADE80',
    opacity: 0.45,
  },
  heroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    zIndex: 2,
  },
  heroRowTight: {
    gap: 4,
  },
  mascotBox: {
    alignItems: 'center',
    justifyContent: 'flex-end',
    flexShrink: 0,
    marginBottom: -4,
  },
  mascotImg: {
    width: '100%',
    height: '100%',
  },
  boardCol: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  gradCapIcon: {
    width: 62,
    height: 30,
    marginBottom: -2,
    zIndex: 3,
  },
  woodBoardBox: {
    position: 'relative',
    width: '100%',
    maxWidth: 420,
    minHeight: 74,
    paddingHorizontal: 22,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  woodBoardBoxWide: {
    maxWidth: 460,
    minHeight: 88,
    paddingVertical: 14,
  },
  woodSignImg: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    height: '100%',
  },
  woodTitleOverlay: {
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    zIndex: 2,
  },
  woodTitleTxt: {
    fontSize: 23,
    lineHeight: 28,
    fontWeight: '900',
    color: '#FDE047',
    textAlign: 'center',
    letterSpacing: 0.3,
    textShadowColor: '#451A03',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 3,
  },
  woodTitleTxtWide: {
    fontSize: 28,
    lineHeight: 33,
  },
  subtitlePill: {
    backgroundColor: '#FEF9E7',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderWidth: 1.5,
    borderColor: '#86EFAC',
    maxWidth: '100%',
    shadowColor: '#14532D',
    shadowOpacity: 0.14,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
  },
  subtitleTxt: {
    fontSize: 11.5,
    lineHeight: 15,
    fontWeight: '900',
    color: '#582C0B',
    textAlign: 'center',
  },
  cornerBooks: {
    position: 'absolute',
    right: 8,
    bottom: 2,
    width: 66,
    height: 44,
    zIndex: 3,
  },

  summaryCard: {
    marginTop: -12,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 2,
    borderColor: '#D1FAE5',
    paddingVertical: 10,
    paddingHorizontal: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    shadowColor: '#14532D',
    shadowOpacity: 0.1,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
    zIndex: 4,
  },
  summaryCol: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    gap: 3,
  },
  summaryLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    maxWidth: '100%',
  },
  summaryTinyIcon: {
    width: 17,
    height: 17,
    flexShrink: 0,
  },
  summaryLabel: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#1E293B',
  },
  progressValTxt: {
    fontSize: 15,
    fontWeight: '900',
    color: '#0F172A',
    lineHeight: 18,
  },
  progressTrack: {
    width: '88%',
    maxWidth: 112,
    height: 8,
    borderRadius: 999,
    backgroundColor: '#E2E8F0',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: '#22C55E',
  },
  xpBadgePill: {
    backgroundColor: '#7C3AED',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 4,
    minWidth: 68,
    alignItems: 'center',
  },
  xpBadgeTxt: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '900',
  },
  coinsBadgePill: {
    backgroundColor: '#FACC15',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 4,
    minWidth: 60,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#EAB308',
  },
  coinsBadgeTxt: {
    color: '#451A03',
    fontSize: 13,
    fontWeight: '900',
  },
  summaryDivider: {
    width: 1,
    height: 38,
    backgroundColor: '#E2E8F0',
  },

  gridWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 10,
    columnGap: 8,
    width: '100%',
    marginTop: 2,
  },
  gridWrapWide: {
    rowGap: 14,
    columnGap: 14,
  },
  gridCard: {
    position: 'relative',
    width: '31.5%',
    minHeight: 116,
    borderRadius: 18,
    borderWidth: 2,
    paddingTop: 10,
    paddingBottom: 10,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'space-between',
    shadowColor: '#0F172A',
    shadowOpacity: 0.06,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  gridCardWide: {
    width: '31.8%',
    minHeight: 138,
    paddingTop: 14,
    paddingBottom: 14,
  },
  gridCardPressed: {
    transform: [{ scale: 0.97 }],
    opacity: 0.9,
  },
  liveTagPill: {
    position: 'absolute',
    top: 6,
    right: 6,
    backgroundColor: '#DC2626',
    borderRadius: 999,
    paddingHorizontal: 6,
    paddingVertical: 2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    zIndex: 3,
    borderWidth: 1,
    borderColor: '#FFFFFF',
  },
  liveTagSignal: {
    color: '#FEF2F2',
    fontSize: 8.5,
    fontWeight: '900',
  },
  liveTagTxt: {
    color: '#FFFFFF',
    fontSize: 8.5,
    fontWeight: '900',
    letterSpacing: 0.3,
  },
  gridIconBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    paddingTop: 4,
  },
  gridIconImg: {
    width: 72,
    height: 54,
  },
  gridIconImgWide: {
    width: 88,
    height: 66,
  },
  gridCardTitle: {
    fontSize: 13,
    lineHeight: 16,
    fontWeight: '900',
    color: '#0F172A',
    textAlign: 'center',
    marginTop: 4,
  },
  gridCardTitleWide: {
    fontSize: 15,
    lineHeight: 19,
  },

  nextLiveOuter: {
    width: '100%',
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#DDD6FE',
    overflow: 'hidden',
    shadowColor: '#4C1D95',
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
    marginTop: 2,
  },
  nextLiveHeader: {
    backgroundColor: '#7C3AED',
    paddingHorizontal: 14,
    paddingVertical: 9,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  nextLiveHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  nextLiveCalIcon: {
    width: 22,
    height: 22,
  },
  nextLiveHeaderTxt: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '900',
  },
  viewAllBtn: {
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  viewAllTxt: {
    color: '#F5F3FF',
    fontSize: 12.5,
    fontWeight: '800',
  },
  nextLiveBody: {
    padding: 11,
  },
  nextLoadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    justifyContent: 'center',
  },
  nextLoadingTxt: {
    fontSize: 13,
    fontWeight: '700',
    color: '#64748B',
  },
  nextEmptyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingVertical: 4,
  },
  nextEmptyTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#1E293B',
  },
  nextEmptySub: {
    fontSize: 11.5,
    color: '#64748B',
    marginTop: 2,
  },
  scheduleOutlineBtn: {
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: '#7C3AED',
    paddingHorizontal: 12,
    paddingVertical: 7,
    backgroundColor: '#F5F3FF',
  },
  scheduleOutlineTxt: {
    color: '#6D28D9',
    fontSize: 12,
    fontWeight: '900',
  },
  nextClassRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  nextClassRowStack: {
    flexWrap: 'wrap',
  },
  nextThumbFrame: {
    position: 'relative',
    width: 88,
    height: 62,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#0F172A',
    flexShrink: 0,
    borderWidth: 1.5,
    borderColor: '#BAE6FD',
  },
  nextThumbImg: {
    width: '100%',
    height: '100%',
  },
  thumbLiveChip: {
    position: 'absolute',
    top: 4,
    left: 4,
    backgroundColor: '#DC2626',
    borderRadius: 999,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  thumbLiveChipTxt: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '900',
  },
  nextInfoCol: {
    flex: 1,
    minWidth: 120,
    gap: 2,
  },
  nextTitleTxt: {
    fontSize: 14,
    fontWeight: '900',
    color: '#0F172A',
  },
  nextTopicTxt: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },
  nextMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 2,
    flexWrap: 'wrap',
  },
  nextMetaItem: {
    fontSize: 11,
    fontWeight: '800',
    color: '#334155',
    flexShrink: 1,
  },
  nextMetaSep: {
    fontSize: 11,
    color: '#CBD5E1',
    fontWeight: '800',
  },
  joinGreenBtn: {
    backgroundColor: '#16A34A',
    borderRadius: 999,
    paddingHorizontal: 13,
    paddingVertical: 9,
    flexShrink: 0,
    shadowColor: '#14532D',
    shadowOpacity: 0.2,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
  },
  joinGreenTxt: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '900',
  },
  upcomingPillBtn: {
    backgroundColor: '#EFF6FF',
    borderWidth: 1.5,
    borderColor: '#60A5FA',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
    flexShrink: 0,
  },
  upcomingPillTxt: {
    color: '#1D4ED8',
    fontSize: 12,
    fontWeight: '900',
  },
  masteryStripCard: {
    backgroundColor: '#2E1065',
    borderRadius: 18,
    borderWidth: 2,
    borderColor: '#C084FC',
    padding: 13,
    gap: 10,
  },
  masteryStripTitle: {
    color: '#FACC15',
    fontSize: 15,
    fontWeight: '900',
  },
  masteryStripSub: {
    color: '#EDE9FE',
    fontSize: 12,
    fontWeight: '700',
  },
  masteryBtnRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  trophyQuickBtn: {
    flex: 1,
    minWidth: 140,
    backgroundColor: '#FACC15',
    borderRadius: 12,
    paddingVertical: 9,
    paddingHorizontal: 12,
    alignItems: 'center',
  },
  trophyQuickTxt: {
    color: '#3B0764',
    fontSize: 12.5,
    fontWeight: '900',
  },
  journeyQuickBtn: {
    flex: 1,
    minWidth: 140,
    backgroundColor: '#6D28D9',
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#C084FC',
    paddingVertical: 9,
    paddingHorizontal: 12,
    alignItems: 'center',
  },
  journeyQuickTxt: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '900',
  },
});
