/// <reference path="../../assets.d.ts" />
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Linking,
  Modal,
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
import { useRegisterBackStep } from '../../theme/NavigationHistoryContext';
import { useStudentAuth } from '../../theme/StudentAuthContext';
import {
  ACADEMY_BOOKS_STACK_URI,
  LIVE_WOOD_SIGN_URI,
  TARGET_BULLSEYE_URI,
  getLiveClassThumbUri,
} from './AcademyArtwork';
import { AcademyXpUnlockModal } from './AcademyShared';
import {
  AcademyClassOut,
  AcademyLandingResponse,
  AcademyMyClassesResponse,
  AcademySectionKey,
  resolveAcademyAssetUrl,
} from './AcademyTypes';

export interface DinoAcademyMyClassesProps {
  apiUrl: string;
  onNavigate: (sec: AcademySectionKey, classId?: number) => void;
  onNavigateTab?: (tabKey: string) => void;
}

const myClassesCache = new Map<string, AcademyMyClassesResponse>();
const myClassesLandingCache = new Map<string, AcademyLandingResponse>();

type UnifiedStatus = 'completed' | 'in_progress' | 'upcoming';

interface UnifiedClassRow {
  cls: AcademyClassOut;
  bucket: UnifiedStatus;
}

export function DinoAcademyMyClasses({
  apiUrl,
  onNavigate,
  onNavigateTab,
}: DinoAcademyMyClassesProps) {
  const { width } = useResponsive();
  const { mode: lang, t } = useLanguage();
  const { sessionToken, student, handleUnauthorized } = useStudentAuth();

  const cacheKey = `${apiUrl}:${student?.id ?? 0}`;
  const [data, setData] = useState<AcademyMyClassesResponse | null>(
    () => myClassesCache.get(cacheKey) ?? null
  );
  const [landing, setLanding] = useState<AcademyLandingResponse | null>(
    () => myClassesLandingCache.get(cacheKey) ?? null
  );
  const [loading, setLoading] = useState<boolean>(
    () => !myClassesCache.has(cacheKey)
  );
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [filterKey, setFilterKey] = useState<'all' | UnifiedStatus>('all');
  const [detailsClass, setDetailsClass] = useState<AcademyClassOut | null>(null);

  const [unlockTarget, setUnlockTarget] = useState<AcademyClassOut | null>(null);
  const [unlockBusy, setUnlockBusy] = useState(false);
  const [unlockErr, setUnlockErr] = useState<string | null>(null);

  const isWide = width >= 760;
  const isTightPhone = width < 370;

  const loadMyClasses = useCallback(
    async (silent = false) => {
      if (!sessionToken) return;
      if (!silent && !myClassesCache.has(cacheKey)) {
        setLoading(true);
      }
      setLoadErr(null);
      try {
        const [mcRes, lRes] = await Promise.all([
          fetch(`${apiUrl}/student/academy/my-classes`, {
            headers: { Authorization: `Bearer ${sessionToken}` },
          }),
          fetch(`${apiUrl}/student/academy/landing`, {
            headers: { Authorization: `Bearer ${sessionToken}` },
          }),
        ]);
        if (mcRes.status === 401 || lRes.status === 401) {
          handleUnauthorized();
          return;
        }
        if (mcRes.ok) {
          const body = (await mcRes.json()) as AcademyMyClassesResponse;
          myClassesCache.set(cacheKey, body);
          setData(body);
        } else {
          setLoadErr(t('Could not refresh your classes right now.', 'உங்கள் வகுப்புகளை ஏற்ற முடியவில்லை.'));
        }
        if (lRes.ok) {
          const lBody = (await lRes.json()) as AcademyLandingResponse;
          myClassesLandingCache.set(cacheKey, lBody);
          setLanding(lBody);
        }
      } catch {
        if (!myClassesCache.has(cacheKey)) {
          setLoadErr(t('Network error loading classes. Please retry.', 'பிணையப் பிழை. மீண்டும் முயல்க.'));
        }
      } finally {
        setLoading(false);
      }
    },
    [apiUrl, cacheKey, sessionToken, handleUnauthorized, t]
  );

  useEffect(() => {
    void loadMyClasses(false);
  }, [loadMyClasses]);

  useRegisterBackStep(
    detailsClass !== null,
    `my-classes-details-${detailsClass?.id ?? 0}`,
    () => setDetailsClass(null)
  );

  const recordedCatalog = useMemo(() => landing?.recorded_classes || [], [landing]);

  const findAuthorizedRecording = useCallback(
    (cls: AcademyClassOut): AcademyClassOut | null => {
      if (cls.class_type === 'recorded') return cls;
      if (recordedCatalog.length === 0) return null;
      const cSub = (cls.subject || '').toLowerCase();
      const cTopic = (cls.topic || '').toLowerCase();
      const cChap = (cls.chapter || '').toLowerCase();
      const cTitle = (cls.title || '').toLowerCase();
      return (
        recordedCatalog.find((r) => {
          if ((r.subject || '').toLowerCase() !== cSub) return false;
          const hay = `${r.title} ${r.topic} ${r.chapter}`.toLowerCase();
          return (
            (cTopic && hay.includes(cTopic)) ||
            (cChap && hay.includes(cChap)) ||
            (cTitle && hay.includes(cTitle))
          );
        }) ?? null
      );
    },
    [recordedCatalog]
  );

  // Build single strictly-deduplicated class list (no duplicate cards across sections)
  const unifiedRows = useMemo<UnifiedClassRow[]>(() => {
    if (!data && !landing) return [];
    const seen = new Map<number, UnifiedClassRow>();

    const classify = (c: AcademyClassOut): UnifiedStatus | null => {
      if (c.status === 'cancelled' || c.status === 'archived') return null;
      if (
        c.watch_completed ||
        c.status === 'completed' ||
        c.status === 'ended'
      ) {
        return 'completed';
      }
      if (
        c.status === 'live' ||
        (c.class_type === 'recorded' && c.watch_progress_percent > 0 && c.watch_progress_percent < 100) ||
        (c.class_type === 'recorded' && c.is_unlocked)
      ) {
        return 'in_progress';
      }
      return 'upcoming';
    };

    const candidates: AcademyClassOut[] = [
      ...(data?.continue_watching || []),
      ...(data?.unlocked_live || []),
      ...(data?.unlocked_recorded || []),
      ...(data?.completed_classes || []),
      ...(data?.upcoming_enrolled || []),
      ...(landing?.live_classes || []),
    ];

    candidates.forEach((c) => {
      if (seen.has(c.id)) return;
      const bucket = classify(c);
      if (bucket) {
        seen.set(c.id, { cls: c, bucket });
      }
    });

    const rank = (r: UnifiedClassRow) => {
      if (r.cls.status === 'live') return 0;
      if (r.bucket === 'in_progress') return 1;
      if (r.bucket === 'upcoming') return 2;
      return 3;
    };

    return Array.from(seen.values()).sort((a, b) => rank(a) - rank(b));
  }, [data, landing]);

  const completedCount = useMemo(
    () => unifiedRows.filter((r) => r.bucket === 'completed').length,
    [unifiedRows]
  );
  const inProgressCount = useMemo(
    () => unifiedRows.filter((r) => r.bucket === 'in_progress').length,
    [unifiedRows]
  );
  const upcomingCount = useMemo(
    () => unifiedRows.filter((r) => r.bucket === 'upcoming').length,
    [unifiedRows]
  );
  const totalCount = unifiedRows.length;
  const progressPct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  const filteredRows = useMemo(
    () => (filterKey === 'all' ? unifiedRows : unifiedRows.filter((r) => r.bucket === filterKey)),
    [unifiedRows, filterKey]
  );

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
        setUnlockErr(body.message || body.detail || 'Could not unlock.');
        return;
      }
      const target = unlockTarget;
      setUnlockTarget(null);
      await loadMyClasses(false);
      onNavigate(target.class_type === 'live' ? 'academy_live' : 'academy_recorded', target.id);
    } catch {
      setUnlockErr(t('Network error.', 'பிணையப் பிழை.'));
    } finally {
      setUnlockBusy(false);
    }
  };

  const formatDateTimeLine = (c: AcademyClassOut) => {
    if (c.scheduled_at) {
      const dt = new Date(c.scheduled_at);
      if (!Number.isNaN(dt.getTime())) {
        const dateStr = dt.toLocaleDateString(lang === 'ta' ? 'ta-IN' : 'en-GB', {
          weekday: 'short',
          day: 'numeric',
          month: 'short',
        });
        const timeStr = dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        return `${dateStr}  |  ${timeStr}`;
      }
    }
    if (c.scheduled_date_ist && c.start_time_ist) {
      return `${c.scheduled_date_ist}  |  ${c.start_time_ist}`;
    }
    return c.duration_minutes > 0 ? `${c.duration_minutes} ${t('mins', 'நிமி')}` : t('Self-paced', 'சுய கற்றல்');
  };

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.centerShell}>
        {/* HERO JUNGLE BANNER WITH ORIGINAL GRADUATION LEO + WOODEN "MY CLASSES" BOARD */}
        <View style={[styles.bannerOuter, isWide && styles.bannerOuterWide]}>
          <Image source={forestBannerBg} style={styles.forestBgImg} resizeMode="cover" />
          <View style={styles.bannerGrassEdge} />

          <View style={[styles.heroRow, isTightPhone && styles.heroRowTight]}>
            <View
              style={[
                styles.mascotBox,
                {
                  width: isWide ? 124 : isTightPhone ? 72 : 88,
                  height: isWide ? 142 : isTightPhone ? 92 : 110,
                },
              ]}
            >
              <Image source={dinoAcademyGradMascot} style={styles.mascotImg} resizeMode="contain" />
            </View>

            <View style={[styles.boardCol, width >= 540 && { paddingRight: 64 }]}>
              <View style={styles.eyebrowPill}>
                <Text style={styles.eyebrowTxt}>{t('Dino Academy', 'டைனோ அகாடமி')}</Text>
              </View>

              <View style={[styles.woodBoardBox, isWide && styles.woodBoardBoxWide]}>
                <Image
                  source={{ uri: LIVE_WOOD_SIGN_URI }}
                  style={styles.woodSignImg}
                  resizeMode="stretch"
                />
                <View style={styles.woodTitleInner}>
                  <Text
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.78}
                    style={[styles.woodTitleTxt, isWide && styles.woodTitleTxtWide]}
                  >
                    {t('My Classes', 'என் வகுப்புகள்')}
                  </Text>
                </View>
              </View>

              <View style={styles.taglinePill}>
                <Text style={styles.taglineTxt}>
                  {t(
                    'All your enrolled, unlocked and completed classes in one place!',
                    'உங்கள் அனைத்து வகுப்புகளும் ஒரே இடத்தில்!'
                  )}
                </Text>
              </View>
            </View>
          </View>

          {width >= 540 ? (
            <Image
              source={{ uri: ACADEMY_BOOKS_STACK_URI }}
              style={styles.cornerBooks}
              resizeMode="contain"
            />
          ) : null}
        </View>

        {/* 4-COLUMN COMPACT STATS CAPSULE */}
        <View style={styles.statsCard}>
          {[
            {
              icon: '🎓',
              label: t('Total Classes', 'மொத்த வகுப்புகள்'),
              val: loading && !data ? '...' : totalCount,
              bg: '#E0F2FE',
              fg: '#0369A1',
            },
            {
              icon: '✅',
              label: t('Completed', 'முடிந்தவை'),
              val: loading && !data ? '...' : completedCount,
              bg: '#DCFCE7',
              fg: '#15803D',
            },
            {
              icon: '▶️',
              label: t('In Progress', 'தொடரும்'),
              val: loading && !data ? '...' : inProgressCount,
              bg: '#FEF9C3',
              fg: '#92400E',
            },
            {
              icon: '📅',
              label: t('Upcoming', 'வரவிருக்கும்'),
              val: loading && !data ? '...' : upcomingCount,
              bg: '#F3E8FF',
              fg: '#6B21A8',
            },
          ].map((s, i) => (
            <React.Fragment key={s.label}>
              {i > 0 ? <View style={styles.statsDivider} /> : null}
              <View style={styles.statCol}>
                <Text style={styles.statTopIcon}>{s.icon}</Text>
                <Text
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.7}
                  style={styles.statLbl}
                >
                  {s.label}
                </Text>
                <View style={[styles.statValPill, { backgroundColor: s.bg }]}>
                  <Text style={[styles.statValTxt, { color: s.fg }]}>{s.val}</Text>
                </View>
              </View>
            </React.Fragment>
          ))}
        </View>

        {/* CLASS FILTER PILLS */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
          style={styles.filterScroll}
        >
          {(
            [
              { k: 'all', icon: '📖', en: 'All Classes', ta: 'அனைத்து வகுப்புகள்' },
              { k: 'in_progress', icon: '▶️', en: 'In Progress', ta: 'தொடரும்' },
              { k: 'completed', icon: '✅', en: 'Completed', ta: 'முடிந்தவை' },
              { k: 'upcoming', icon: '📅', en: 'Upcoming', ta: 'வரவிருக்கும்' },
            ] as const
          ).map((f) => {
            const active = filterKey === f.k;
            return (
              <Pressable
                key={f.k}
                accessibilityRole="button"
                onPress={() => setFilterKey(f.k)}
                style={[styles.filterPill, active && styles.filterPillActive]}
              >
                <Text style={styles.filterPillIcon}>{f.icon}</Text>
                <Text style={[styles.filterPillTxt, active && styles.filterPillTxtActive]}>
                  {lang === 'ta' ? f.ta : f.en}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* ERROR RETRY BANNER */}
        {loadErr ? (
          <View style={styles.errCard}>
            <Text style={styles.errTxt}>{loadErr}</Text>
            <Pressable onPress={() => void loadMyClasses(false)} style={styles.retryBtn}>
              <Text style={styles.retryBtnTxt}>{t('Retry', 'மீண்டும் முயல்க')}</Text>
            </Pressable>
          </View>
        ) : null}

        {/* CLASS CARDS (1-COL MOBILE, BALANCED 2-COL TABLET/DESKTOP) */}
        {loading && unifiedRows.length === 0 ? (
          <View style={styles.loadingCard}>
            <ActivityIndicator size="small" color="#16A34A" />
            <Text style={styles.loadingTxt}>
              {t('Loading your enrolled classes...', 'உங்கள் வகுப்புகள் ஏற்றப்படுகின்றன...')}
            </Text>
          </View>
        ) : filteredRows.length === 0 ? (
          <View style={styles.emptyCard}>
            <Image source={dinoAcademyGradMascot} style={styles.emptyDino} resizeMode="contain" />
            <Text style={styles.emptyTitle}>
              {filterKey === 'all'
                ? t('No Enrolled Classes Yet', 'இன்னும் வகுப்புகள் எதுவும் இல்லை')
                : t('No Classes in This Filter', 'இந்த வடிப்பானில் வகுப்புகள் இல்லை')}
            </Text>
            <Text style={styles.emptySub}>
              {t(
                'Explore Dino Academy live and recorded lessons to start building your learning journey!',
                'நேரலை மற்றும் பதிவு செய்யப்பட்ட வகுப்புகளைப் பார்த்து கற்கத் தொடங்குங்கள்!'
              )}
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() =>
                filterKey !== 'all' ? setFilterKey('all') : onNavigate('academy_recorded')
              }
              style={styles.emptyCtaBtn}
            >
              <Text style={styles.emptyCtaTxt}>
                {filterKey !== 'all'
                  ? t('Show All Classes', 'அனைத்து வகுப்புகளையும் காட்டு')
                  : t('Explore Recorded Classes →', 'வகுப்புகளைக் காண்க →')}
              </Text>
            </Pressable>
          </View>
        ) : (
          <View style={[styles.cardsGrid, isWide && styles.cardsGridWide]}>
            {filteredRows.map(({ cls, bucket }) => {
              const isLiveNow = cls.status === 'live';
              const isCompleted = bucket === 'completed';
              const isUpcoming = bucket === 'upcoming';
              const isInProgress = bucket === 'in_progress';
              const matchedRecording = isCompleted ? findAuthorizedRecording(cls) : null;

              const thumbUri =
                resolveAcademyAssetUrl(apiUrl, cls.thumbnail_url) ||
                getLiveClassThumbUri(cls.subject, cls.title, cls.topic || cls.chapter);

              const cardTitle = lang === 'ta' && cls.tamil_title ? cls.tamil_title : cls.title;
              const rawTopic = cls.topic || cls.chapter || cls.subject || '';
              const showTopic =
                rawTopic && !cardTitle.toLowerCase().includes(rawTopic.toLowerCase())
                  ? rawTopic
                  : '';

              return (
                <View
                  key={cls.id}
                  style={[
                    styles.classCard,
                    isWide && styles.classCardHalf,
                    isLiveNow
                      ? styles.cardLiveBorder
                      : isCompleted
                        ? styles.cardCompletedBorder
                        : isInProgress
                          ? styles.cardInProgBorder
                          : styles.cardUpcomingBorder,
                  ]}
                >
                  <View style={styles.cardThumbBox}>
                    <Image source={{ uri: thumbUri }} style={styles.cardThumbImg} resizeMode="cover" />
                  </View>

                  <View style={styles.cardMidCol}>
                    <Text style={styles.cardTitle}>{cardTitle}</Text>
                    {showTopic ? <Text style={styles.cardTopic}>{showTopic}</Text> : null}
                    <Text style={styles.cardMetaLine}>📅 {formatDateTimeLine(cls)}</Text>
                    <Text style={styles.cardMetaLine}>👤 {cls.teacher_name}</Text>
                  </View>

                  <View style={styles.cardRightCol}>
                    {isLiveNow ? (
                      <>
                        <View style={styles.liveChip}>
                          <Text style={styles.liveChipTxt}>((•)) {t('Live Now', 'நேரலை')}</Text>
                        </View>
                        <Pressable
                          accessibilityRole="button"
                          onPress={() => handleOpenOrUnlock(cls)}
                          style={({ pressed }) => [styles.joinGreenBtn, pressed && { opacity: 0.86 }]}
                        >
                          <Text style={styles.joinGreenTxt}>
                            ▶ {t('Join Live Class', 'வகுப்பில் சேர்')}
                          </Text>
                        </Pressable>
                      </>
                    ) : isCompleted ? (
                      <>
                        <View style={styles.completedTag}>
                          <Text style={styles.completedTagTxt}>✓ {t('Completed', 'முடிந்தது')}</Text>
                        </View>
                        {matchedRecording ? (
                          <Pressable
                            accessibilityRole="button"
                            onPress={() => handleOpenOrUnlock(matchedRecording)}
                            style={({ pressed }) => [styles.watchOutlineBtn, pressed && { opacity: 0.85 }]}
                          >
                            <Text style={styles.watchOutlinePlay}>▶</Text>
                            <Text style={styles.watchOutlineTxt}>
                              {t('Watch Recording', 'பதிவைப் பார்')}
                            </Text>
                          </Pressable>
                        ) : null}
                        <Pressable
                          accessibilityRole="button"
                          onPress={() => setDetailsClass(cls)}
                          style={({ pressed }) => [styles.detailsBtn, pressed && { opacity: 0.85 }]}
                        >
                          <Text style={styles.detailsBtnTxt}>{t('View Details', 'விவரம்')}</Text>
                        </Pressable>
                      </>
                    ) : isInProgress ? (
                      <>
                        <View style={styles.inProgTag}>
                          <Text style={styles.inProgTagTxt}>▶ {t('In Progress', 'தொடரும்')}</Text>
                        </View>
                        <Pressable
                          accessibilityRole="button"
                          onPress={() => handleOpenOrUnlock(cls)}
                          style={({ pressed }) => [styles.purpleCtaBtn, pressed && { opacity: 0.86 }]}
                        >
                          <Text style={styles.purpleCtaTxt}>▶ {t('Continue', 'தொடர்')}</Text>
                        </Pressable>
                      </>
                    ) : isUpcoming ? (
                      <>
                        <View style={styles.upcomingTag}>
                          <Text style={styles.upcomingTagTxt}>🕒 {t('Upcoming', 'வரவிருக்கும்')}</Text>
                        </View>
                        <Pressable
                          accessibilityRole="button"
                          onPress={() => handleOpenOrUnlock(cls)}
                          style={({ pressed }) => [styles.purpleCtaBtn, pressed && { opacity: 0.86 }]}
                        >
                          <Text style={styles.purpleCtaTxt}>
                            🔔 {t('Waiting Room', 'காத்திருப்பு அறை')}
                          </Text>
                        </Pressable>
                      </>
                    ) : null}
                  </View>
                </View>
              );
            })}
          </View>
        )}

        {/* COMPACT BOTTOM "MY CLASS PROGRESS" CARD */}
        <View style={styles.bottomProgCard}>
          <Image source={{ uri: TARGET_BULLSEYE_URI }} style={styles.bullseyeImg} resizeMode="contain" />
          <View style={styles.bottomProgCol}>
            <View style={styles.bottomProgTopRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.bottomProgTitle}>
                  {t('My Class Progress', 'என் வகுப்பு முன்னேற்றம்')}
                </Text>
                <Text style={styles.bottomProgSub}>
                  {t(
                    `${completedCount} of ${totalCount} classes completed`,
                    `${totalCount} வகுப்புகளில் ${completedCount} முடிந்தது`
                  )}
                </Text>
              </View>
              <Text style={styles.bottomProgPct}>{progressPct}%</Text>
            </View>
            <View style={styles.bottomProgTrack}>
              <View
                style={[
                  styles.bottomProgFill,
                  { width: `${progressPct > 0 ? Math.max(5, progressPct) : 0}%` },
                ]}
              />
            </View>
          </View>
        </View>
      </View>

      {/* Completed Class Details Modal */}
      <Modal
        visible={detailsClass !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setDetailsClass(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>📘 {t('Class Details', 'வகுப்பு விவரங்கள்')}</Text>
              <Pressable onPress={() => setDetailsClass(null)} style={styles.modalCloseBtn}>
                <Text style={styles.modalCloseTxt}>✕</Text>
              </Pressable>
            </View>
            {detailsClass ? (
              <View style={{ gap: 8 }}>
                <Text style={styles.detailTitle}>
                  {lang === 'ta' && detailsClass.tamil_title
                    ? detailsClass.tamil_title
                    : detailsClass.title}
                </Text>
                <Text style={styles.detailLine}>
                  📖 {detailsClass.topic || detailsClass.chapter || detailsClass.subject}
                </Text>
                <Text style={styles.detailLine}>📅 {formatDateTimeLine(detailsClass)}</Text>
                <Text style={styles.detailLine}>👤 {detailsClass.teacher_name}</Text>
                {(detailsClass.tamil_description && lang === 'ta') || detailsClass.description ? (
                  <View style={styles.detailNotesBox}>
                    <Text style={styles.detailNotesTxt}>
                      {(lang === 'ta' && detailsClass.tamil_description) ||
                        detailsClass.description}
                    </Text>
                  </View>
                ) : null}
                {(detailsClass.materials_json || []).map((m, i) => (
                  <Pressable
                    key={`${m.title}-${i}`}
                    onPress={() => {
                      const u = resolveAcademyAssetUrl(apiUrl, m.file_url);
                      if (u) void Linking.openURL(u);
                    }}
                    style={styles.detailMatRow}
                  >
                    <Text style={{ fontSize: 13, fontWeight: '800', color: '#1D4ED8', flex: 1 }}>
                      📄 {m.title}
                    </Text>
                    <Text style={{ fontSize: 14, fontWeight: '900', color: '#2563EB' }}>⬇</Text>
                  </Pressable>
                ))}
              </View>
            ) : null}
          </View>
        </View>
      </Modal>

      <AcademyXpUnlockModal
        visible={Boolean(unlockTarget)}
        targetClass={unlockTarget}
        availableXp={data?.available_xp ?? student?.totalXp ?? 0}
        totalEarnedXp={data?.total_earned_xp ?? student?.totalXp ?? 0}
        busy={unlockBusy}
        errorMsg={unlockErr}
        onConfirm={() => void handleConfirmUnlock()}
        onClose={() => setUnlockTarget(null)}
        onGoEarnXp={() => {
          setUnlockTarget(null);
          if (onNavigateTab) onNavigateTab('quizzes');
          else onNavigate('academy_homework');
        }}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, width: '100%', backgroundColor: 'transparent' },
  scrollContent: {
    paddingHorizontal: 4,
    paddingTop: 4,
    paddingBottom: 26,
    alignItems: 'center',
  },
  centerShell: { width: '100%', maxWidth: 960, gap: 10 },

  bannerOuter: {
    position: 'relative',
    width: '100%',
    borderRadius: 20,
    overflow: 'hidden',
    backgroundColor: '#BAE6FD',
    borderWidth: 2,
    borderColor: '#86EFAC',
    paddingTop: 8,
    paddingBottom: 18,
    paddingHorizontal: 8,
  },
  bannerOuterWide: { paddingTop: 12, paddingBottom: 20, paddingHorizontal: 18 },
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
    height: 16,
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
  heroRowTight: { gap: 4 },
  mascotBox: { alignItems: 'center', justifyContent: 'flex-end', flexShrink: 0 },
  mascotImg: { width: '100%', height: '100%' },
  boardCol: { flex: 1, minWidth: 0, alignItems: 'center', justifyContent: 'center', gap: 5 },
  eyebrowPill: {
    backgroundColor: '#FEF3C7',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 3,
    borderWidth: 2,
    borderColor: '#582C0B',
  },
  eyebrowTxt: { fontSize: 11, fontWeight: '900', color: '#582C0B' },
  woodBoardBox: {
    position: 'relative',
    width: '100%',
    maxWidth: 420,
    minHeight: 70,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 22,
    paddingVertical: 11,
  },
  woodBoardBoxWide: { maxWidth: 460, minHeight: 84, paddingVertical: 13 },
  woodSignImg: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    height: '100%',
  },
  woodTitleInner: { alignItems: 'center', justifyContent: 'center', width: '100%', zIndex: 2 },
  woodTitleTxt: {
    fontSize: 22,
    lineHeight: 27,
    fontWeight: '900',
    color: '#FDE047',
    textAlign: 'center',
    textShadowColor: '#451A03',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 3,
  },
  woodTitleTxtWide: { fontSize: 27, lineHeight: 32 },
  taglinePill: {
    backgroundColor: '#FEF9E7',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 4.5,
    borderWidth: 1.5,
    borderColor: '#CA8A04',
    maxWidth: '100%',
  },
  taglineTxt: {
    fontSize: 11,
    lineHeight: 14.5,
    fontWeight: '900',
    color: '#451A03',
    textAlign: 'center',
  },
  cornerBooks: {
    position: 'absolute',
    right: 10,
    bottom: 4,
    width: 66,
    height: 44,
    zIndex: 3,
  },

  statsCard: {
    marginTop: -12,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 2,
    borderColor: '#D1FAE5',
    paddingVertical: 9,
    paddingHorizontal: 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    shadowColor: '#14532D',
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
    zIndex: 4,
  },
  statCol: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 2,
    gap: 3,
  },
  statTopIcon: { fontSize: 16 },
  statLbl: { fontSize: 10.5, fontWeight: '800', color: '#1E293B', textAlign: 'center' },
  statValPill: {
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 3,
    minWidth: 44,
    alignItems: 'center',
  },
  statValTxt: { fontSize: 13.5, fontWeight: '900' },
  statsDivider: { width: 1, height: 42, backgroundColor: '#E2E8F0' },

  filterScroll: { width: '100%', flexGrow: 0 },
  filterRow: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingVertical: 2 },
  filterPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: '#BBF7D0',
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  filterPillActive: { backgroundColor: '#16A34A', borderColor: '#15803D' },
  filterPillIcon: { fontSize: 12 },
  filterPillTxt: { fontSize: 12.5, fontWeight: '900', color: '#1E293B' },
  filterPillTxtActive: { color: '#FFFFFF' },

  errCard: {
    backgroundColor: '#FEF3C7',
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: '#F59E0B',
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  errTxt: { flex: 1, fontSize: 12.5, fontWeight: '800', color: '#92400E' },
  retryBtn: {
    backgroundColor: '#16A34A',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  retryBtnTxt: { color: '#FFFFFF', fontSize: 12, fontWeight: '900' },

  loadingCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: '#BBF7D0',
    padding: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  loadingTxt: { fontSize: 13.5, fontWeight: '800', color: '#15803D' },

  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 2,
    borderColor: '#BBF7D0',
    padding: 22,
    alignItems: 'center',
    gap: 8,
  },
  emptyDino: { width: 88, height: 100 },
  emptyTitle: { fontSize: 16, fontWeight: '900', color: '#0F172A', textAlign: 'center' },
  emptySub: { fontSize: 12.5, color: '#64748B', textAlign: 'center', maxWidth: 440 },
  emptyCtaBtn: {
    marginTop: 4,
    backgroundColor: '#16A34A',
    borderRadius: 999,
    paddingHorizontal: 18,
    paddingVertical: 9,
  },
  emptyCtaTxt: { color: '#FFFFFF', fontSize: 13, fontWeight: '900' },

  cardsGrid: { gap: 10, width: '100%' },
  cardsGridWide: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 12,
    columnGap: 12,
  },
  classCard: {
    width: '100%',
    borderRadius: 18,
    borderWidth: 2,
    padding: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    shadowColor: '#0F172A',
    shadowOpacity: 0.06,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  classCardHalf: { width: '49%' },
  cardLiveBorder: { backgroundColor: '#F0FDF4', borderColor: '#4ADE80' },
  cardCompletedBorder: { backgroundColor: '#F0F9FF', borderColor: '#60A5FA' },
  cardInProgBorder: { backgroundColor: '#FFFBEB', borderColor: '#FBBF24' },
  cardUpcomingBorder: { backgroundColor: '#FFF1F6', borderColor: '#F9A8D4' },

  cardThumbBox: {
    width: 82,
    height: 78,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: '#0F172A',
    flexShrink: 0,
  },
  cardThumbImg: { width: '100%', height: '100%' },
  cardMidCol: { flex: 1, minWidth: 0, gap: 2 },
  cardTitle: { fontSize: 14.5, fontWeight: '900', color: '#0F172A' },
  cardTopic: { fontSize: 12, fontWeight: '700', color: '#475569', marginBottom: 2 },
  cardMetaLine: { fontSize: 11.5, fontWeight: '800', color: '#1E293B' },

  cardRightCol: {
    flexShrink: 0,
    alignItems: 'flex-end',
    justifyContent: 'center',
    gap: 6,
  },
  liveChip: {
    backgroundColor: '#DC2626',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  liveChipTxt: { color: '#FFFFFF', fontSize: 10, fontWeight: '900' },
  joinGreenBtn: {
    backgroundColor: '#16A34A',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  joinGreenTxt: { color: '#FFFFFF', fontSize: 12, fontWeight: '900' },
  completedTag: {
    backgroundColor: '#DCFCE7',
    borderColor: '#22C55E',
    borderWidth: 1.5,
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  completedTagTxt: { color: '#15803D', fontSize: 11, fontWeight: '900' },
  watchOutlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FFFFFF',
    borderColor: '#CBD5E1',
    borderWidth: 1.5,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  watchOutlinePlay: { color: '#16A34A', fontSize: 11.5, fontWeight: '900' },
  watchOutlineTxt: { color: '#0F172A', fontSize: 11.5, fontWeight: '900' },
  detailsBtn: {
    backgroundColor: '#FFFFFF',
    borderColor: '#94A3B8',
    borderWidth: 1.2,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  detailsBtnTxt: { color: '#334155', fontSize: 11, fontWeight: '900' },
  inProgTag: {
    backgroundColor: '#EFF6FF',
    borderColor: '#60A5FA',
    borderWidth: 1.5,
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  inProgTagTxt: { color: '#1D4ED8', fontSize: 11, fontWeight: '900' },
  upcomingTag: {
    backgroundColor: '#EFF6FF',
    borderColor: '#60A5FA',
    borderWidth: 1.5,
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  upcomingTagTxt: { color: '#1D4ED8', fontSize: 11, fontWeight: '900' },
  purpleCtaBtn: {
    backgroundColor: '#7C3AED',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  purpleCtaTxt: { color: '#FFFFFF', fontSize: 12, fontWeight: '900' },

  bottomProgCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: '#BBF7D0',
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    shadowColor: '#0F172A',
    shadowOpacity: 0.05,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 2 },
  },
  bullseyeImg: { width: 42, height: 42, flexShrink: 0 },
  bottomProgCol: { flex: 1, minWidth: 0, gap: 6 },
  bottomProgTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  bottomProgTitle: { fontSize: 14.5, fontWeight: '900', color: '#0F172A' },
  bottomProgSub: { fontSize: 12, fontWeight: '700', color: '#475569' },
  bottomProgPct: { fontSize: 16, fontWeight: '900', color: '#15803D' },
  bottomProgTrack: {
    width: '100%',
    height: 10,
    borderRadius: 999,
    backgroundColor: '#E2E8F0',
    overflow: 'hidden',
  },
  bottomProgFill: { height: '100%', borderRadius: 999, backgroundColor: '#16A34A' },

  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  modalCard: {
    width: '100%',
    maxWidth: 440,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 2,
    borderColor: '#BBF7D0',
    padding: 16,
    gap: 10,
  },
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  modalTitle: { fontSize: 16, fontWeight: '900', color: '#0F172A' },
  modalCloseBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCloseTxt: { fontSize: 14, fontWeight: '900', color: '#475569' },
  detailTitle: { fontSize: 16, fontWeight: '900', color: '#0F172A' },
  detailLine: { fontSize: 13, fontWeight: '700', color: '#334155' },
  detailNotesBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  detailNotesTxt: { fontSize: 12.5, color: '#334155', lineHeight: 18 },
  detailMatRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#EFF6FF',
    borderRadius: 10,
    padding: 9,
  },
});
