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
  ICON_CLASS_SCHEDULE_URI,
  ICON_NEXT_LIVE_CAL_URI,
  LIVE_WOOD_SIGN_URI,
  STAT_COINS_ICON_URI,
  STAT_PROGRESS_ICON_URI,
  STAT_XP_ICON_URI,
  getLiveClassThumbUri,
} from './AcademyArtwork';
import { AcademyXpUnlockModal } from './AcademyShared';
import {
  AcademyClassOut,
  AcademyLandingResponse,
  AcademySectionKey,
  resolveAcademyAssetUrl,
} from './AcademyTypes';

export interface DinoAcademyScheduleProps {
  apiUrl: string;
  onNavigate: (sec: AcademySectionKey, classId?: number) => void;
  onNavigateTab?: (tabKey: string) => void;
}

// Stale-while-revalidate caches so Class Schedule opens instantaneously
const scheduleListCache = new Map<string, AcademyClassOut[]>();
const scheduleLandingCache = new Map<string, AcademyLandingResponse>();

function toDateKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function getLocalClassDateKey(c: AcademyClassOut): string | null {
  if (c.scheduled_at) {
    const dt = new Date(c.scheduled_at);
    if (!Number.isNaN(dt.getTime())) {
      return toDateKey(dt);
    }
  }
  return null;
}

export function DinoAcademySchedule({
  apiUrl,
  onNavigate,
  onNavigateTab,
}: DinoAcademyScheduleProps) {
  const { width } = useResponsive();
  const { mode: lang, t } = useLanguage();
  const { sessionToken, student, profileLoading, handleUnauthorized } = useStudentAuth();

  const cacheKey = `${apiUrl}:${student?.id ?? 0}`;
  const [scheduleList, setScheduleList] = useState<AcademyClassOut[]>(
    () => scheduleListCache.get(cacheKey) ?? []
  );
  const [landing, setLanding] = useState<AcademyLandingResponse | null>(
    () => scheduleLandingCache.get(cacheKey) ?? null
  );
  const [loading, setLoading] = useState<boolean>(
    () => !scheduleListCache.has(cacheKey)
  );

  const [viewMode, setViewMode] = useState<'week' | 'month'>('week');
  const [anchorDate, setAnchorDate] = useState<Date>(() => new Date());
  const [selectedDayKey, setSelectedDayKey] = useState<string | null>(null);
  const [didAutoSelectToday, setDidAutoSelectToday] = useState(false);
  const [statusFilter, setStatusFilter] = useState<
    'all' | 'live' | 'upcoming' | 'completed' | 'cancelled'
  >('all');

  const [detailsClass, setDetailsClass] = useState<AcademyClassOut | null>(null);
  const [unlockTarget, setUnlockTarget] = useState<AcademyClassOut | null>(null);
  const [unlockBusy, setUnlockBusy] = useState(false);
  const [unlockErr, setUnlockErr] = useState<string | null>(null);

  const isWide = width >= 740;
  const isTightPhone = width < 365;

  const loadSchedule = useCallback(
    async (silent = false) => {
      if (!sessionToken) return;
      if (!silent && !scheduleListCache.has(cacheKey)) {
        setLoading(true);
      }
      try {
        const [sRes, lRes] = await Promise.all([
          fetch(`${apiUrl}/student/academy/schedule`, {
            headers: { Authorization: `Bearer ${sessionToken}` },
          }),
          fetch(`${apiUrl}/student/academy/landing`, {
            headers: { Authorization: `Bearer ${sessionToken}` },
          }),
        ]);
        if (sRes.status === 401 || lRes.status === 401) {
          handleUnauthorized();
          return;
        }
        if (sRes.ok) {
          const rows = (await sRes.json()) as AcademyClassOut[];
          scheduleListCache.set(cacheKey, rows);
          setScheduleList(rows);
        }
        if (lRes.ok) {
          const land = (await lRes.json()) as AcademyLandingResponse;
          scheduleLandingCache.set(cacheKey, land);
          setLanding(land);
        }
      } catch {
        // Keep cached schedule cleanly on transient offline error
      } finally {
        setLoading(false);
      }
    },
    [apiUrl, cacheKey, sessionToken, handleUnauthorized]
  );

  useEffect(() => {
    void loadSchedule(false);
  }, [loadSchedule]);

  // Keep live/upcoming status synced every 12 seconds automatically
  useEffect(() => {
    if (!sessionToken) return;
    const timer = setInterval(() => {
      void loadSchedule(true);
    }, 12000);
    return () => clearInterval(timer);
  }, [loadSchedule, sessionToken]);

  useRegisterBackStep(
    detailsClass !== null,
    `schedule-details-${detailsClass?.id ?? 0}`,
    () => setDetailsClass(null)
  );

  const todayKey = useMemo(() => toDateKey(new Date()), []);

  // Default highlight Today if Today actually has scheduled classes; otherwise keep all dates visible
  useEffect(() => {
    if (didAutoSelectToday || scheduleList.length === 0) return;
    const hasToday = scheduleList.some((c) => getLocalClassDateKey(c) === todayKey);
    if (hasToday) {
      setSelectedDayKey(todayKey);
    }
    setDidAutoSelectToday(true);
  }, [didAutoSelectToday, scheduleList, todayKey]);

  const calendarCells = useMemo(() => {
    const weekdayNamesEn = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const weekdayNamesTa = ['ஞா', 'தி', 'செ', 'பு', 'வி', 'வெ', 'ச'];

    if (viewMode === 'week') {
      const startOfWeek = new Date(anchorDate);
      startOfWeek.setHours(0, 0, 0, 0);
      startOfWeek.setDate(startOfWeek.getDate() - startOfWeek.getDay());
      return Array.from({ length: 7 }, (_, i) => {
        const d = new Date(startOfWeek);
        d.setDate(startOfWeek.getDate() + i);
        const key = toDateKey(d);
        return {
          key,
          dayNum: d.getDate(),
          weekday: lang === 'ta' ? weekdayNamesTa[d.getDay()] : weekdayNamesEn[d.getDay()],
          inMonth: true,
        };
      });
    }

    // Month calendar grid aligned to 7 columns (Sun–Sat)
    const year = anchorDate.getFullYear();
    const month = anchorDate.getMonth();
    const firstDay = new Date(year, month, 1);
    const startPad = firstDay.getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const totalCells = Math.ceil((startPad + daysInMonth) / 7) * 7;

    return Array.from({ length: totalCells }, (_, idx) => {
      const offset = idx - startPad;
      const d = new Date(year, month, 1 + offset);
      const key = toDateKey(d);
      return {
        key,
        dayNum: d.getDate(),
        weekday: lang === 'ta' ? weekdayNamesTa[d.getDay()] : weekdayNamesEn[d.getDay()],
        inMonth: d.getMonth() === month,
      };
    });
  }, [anchorDate, viewMode, lang]);

  const monthHeading = useMemo(() => {
    return anchorDate.toLocaleDateString(lang === 'ta' ? 'ta-IN' : 'en-US', {
      month: 'long',
      year: 'numeric',
    });
  }, [anchorDate, lang]);

  const countByDay = useMemo(() => {
    const map: Record<string, number> = {};
    scheduleList.forEach((c) => {
      const k = getLocalClassDateKey(c);
      if (k) {
        map[k] = (map[k] || 0) + 1;
      }
    });
    return map;
  }, [scheduleList]);

  const handleShiftCalendar = (dir: -1 | 1) => {
    setAnchorDate((prev) => {
      const next = new Date(prev);
      if (viewMode === 'week') {
        next.setDate(prev.getDate() + dir * 7);
      } else {
        next.setMonth(prev.getMonth() + dir);
      }
      return next;
    });
  };

  // Helper: find genuinely published & authorized recorded lesson matching a completed live session
  const recordedClasses = useMemo(() => landing?.recorded_classes || [], [landing]);
  const findAuthorizedRecording = useCallback(
    (cls: AcademyClassOut): AcademyClassOut | null => {
      if (cls.class_type === 'recorded') return cls;
      if (recordedClasses.length === 0) return null;
      const cTitle = (cls.title || '').toLowerCase();
      const cTopic = (cls.topic || '').toLowerCase();
      const cChapter = (cls.chapter || '').toLowerCase();
      const cSubj = (cls.subject || '').toLowerCase();
      return (
        recordedClasses.find((r) => {
          if ((r.subject || '').toLowerCase() !== cSubj) return false;
          const rText = `${r.title} ${r.topic} ${r.chapter}`.toLowerCase();
          if (cTopic && rText.includes(cTopic)) return true;
          if (cChapter && rText.includes(cChapter)) return true;
          if (cTitle && rText.includes(cTitle)) return true;
          return false;
        }) ?? null
      );
    },
    [recordedClasses]
  );

  const filteredClasses = useMemo(() => {
    const list = scheduleList.filter((c) => {
      if (selectedDayKey) {
        const dk = getLocalClassDateKey(c);
        if (dk !== selectedDayKey) return false;
      }
      if (statusFilter === 'live') return c.status === 'live';
      if (statusFilter === 'upcoming') {
        return c.status === 'scheduled' || c.status === 'published';
      }
      if (statusFilter === 'completed') {
        return c.status === 'completed' || c.status === 'ended';
      }
      if (statusFilter === 'cancelled') return c.status === 'cancelled';
      return true;
    });

    // Prioritize: live first -> upcoming -> completed -> cancelled, ordered by scheduled_at
    return [...list].sort((a, b) => {
      const rank = (s: AcademyClassOut['status']) =>
        s === 'live' ? 0 : s === 'scheduled' || s === 'published' ? 1 : s === 'completed' || s === 'ended' ? 2 : 3;
      const ra = rank(a.status);
      const rb = rank(b.status);
      if (ra !== rb) return ra - rb;
      return (a.scheduled_at || '9999').localeCompare(b.scheduled_at || '9999');
    });
  }, [scheduleList, selectedDayKey, statusFilter]);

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
      await loadSchedule(false);
      onNavigate(target.class_type === 'live' ? 'academy_live' : 'academy_recorded', target.id);
    } catch {
      setUnlockErr(lang === 'ta' ? 'பிணையப் பிழை ஏற்பட்டது.' : 'Network error.');
    } finally {
      setUnlockBusy(false);
    }
  };

  const formatDateLine = (c: AcademyClassOut) => {
    if (c.scheduled_at) {
      const dt = new Date(c.scheduled_at);
      if (!Number.isNaN(dt.getTime())) {
        return dt.toLocaleDateString(lang === 'ta' ? 'ta-IN' : 'en-GB', {
          weekday: 'short',
          day: 'numeric',
          month: 'short',
        });
      }
    }
    return c.scheduled_date_ist || t('Scheduled', 'திட்டமிடப்பட்டது');
  };

  const formatTimeLine = (c: AcademyClassOut) => {
    if (c.scheduled_at) {
      const start = new Date(c.scheduled_at);
      if (!Number.isNaN(start.getTime())) {
        const end = new Date(start.getTime() + Math.max(15, c.duration_minutes || 45) * 60000);
        const fmt = (d: Date) =>
          d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        return `${fmt(start)} – ${fmt(end)}`;
      }
    }
    if (c.start_time_ist && c.end_time_ist) {
      return `${c.start_time_ist} – ${c.end_time_ist}`;
    }
    return `${c.duration_minutes || 45} ${t('mins', 'நிமி')}`;
  };

  // Live backend / student summary values
  const displayXp: number | null =
    landing?.total_earned_xp ?? (student && !profileLoading ? student.totalXp : student?.totalXp ?? null);
  const displayCoins: number | null =
    landing?.coins_balance ?? (student && !profileLoading ? student.coinsBalance : student?.coinsBalance ?? null);
  const attendedCount: number | null =
    scheduleList.length > 0 || landing
      ? (landing?.live_classes || scheduleList).filter((c) => c.attended).length
      : null;

  const hasCancelledInSchedule = scheduleList.some((c) => c.status === 'cancelled');

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.centerShell}>
        {/* 1. JUNGLE HERO BANNER: GRAD DINO + WOOD "CLASS SCHEDULE" BOARD + CALENDAR/CLOCK */}
        <View style={[styles.bannerOuter, isWide && styles.bannerOuterWide]}>
          <Image source={forestBannerBg} style={styles.forestBgImg} resizeMode="cover" />
          <View style={styles.bannerGrassEdge} />

          <View style={[styles.heroRow, isTightPhone && styles.heroRowTight]}>
            <View
              style={[
                styles.mascotBox,
                {
                  width: isWide ? 118 : isTightPhone ? 68 : 82,
                  height: isWide ? 138 : isTightPhone ? 90 : 106,
                },
              ]}
            >
              <Image source={dinoAcademyGradMascot} style={styles.mascotImg} resizeMode="contain" />
            </View>

            <View style={styles.boardCol}>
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
                    {t('Class Schedule', 'வகுப்பு அட்டவணை')}
                  </Text>
                </View>
              </View>

              <View style={styles.taglineAndCalRow}>
                <View style={styles.taglinePill}>
                  <Text style={styles.taglineTxt}>
                    {t('Plan your live sessions with smart reminders!', 'உங்கள் நேரலை வகுப்புகளைத் திட்டமிடுங்கள்!')}
                  </Text>
                </View>
                <View
                  style={[
                    styles.calDecorBox,
                    {
                      width: isWide ? 66 : isTightPhone ? 42 : 52,
                      height: isWide ? 66 : isTightPhone ? 42 : 52,
                    },
                  ]}
                >
                  <Image
                    source={{ uri: ICON_CLASS_SCHEDULE_URI }}
                    style={styles.calDecorImg}
                    resizeMode="contain"
                  />
                </View>
              </View>
            </View>
          </View>
        </View>

        {/* 2. COMPACT WHITE 3-STAT SUMMARY CARD */}
        <View style={styles.summaryCard}>
          <View style={styles.summaryCol}>
            <View style={styles.summaryLabelRow}>
              <Image source={{ uri: STAT_XP_ICON_URI }} style={styles.summaryIcon} resizeMode="contain" />
              <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72} style={styles.summaryLabel}>
                {t('My XP', 'என் XP')}
              </Text>
            </View>
            <View style={styles.xpPill}>
              <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={styles.xpPillTxt}>
                {displayXp !== null ? `${displayXp.toLocaleString()} XP` : '...'}
              </Text>
            </View>
          </View>

          <View style={styles.summaryDivider} />

          <View style={styles.summaryCol}>
            <View style={styles.summaryLabelRow}>
              <Image source={{ uri: STAT_COINS_ICON_URI }} style={styles.summaryIcon} resizeMode="contain" />
              <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72} style={styles.summaryLabel}>
                {t('Dino Coins', 'நாணயங்கள்')}
              </Text>
            </View>
            <View style={styles.coinsPill}>
              <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={styles.coinsPillTxt}>
                {displayCoins !== null ? displayCoins.toLocaleString() : '...'}
              </Text>
            </View>
          </View>

          <View style={styles.summaryDivider} />

          <View style={styles.summaryCol}>
            <View style={styles.summaryLabelRow}>
              <Image source={{ uri: STAT_PROGRESS_ICON_URI }} style={styles.summaryIcon} resizeMode="contain" />
              <Text numberOfLines={2} style={styles.summaryLabelCenter}>
                {t('Classes\nAttended', 'பங்கேற்ற\nவகுப்புகள்')}
              </Text>
            </View>
            <View style={styles.attendedPill}>
              <Text style={styles.attendedPillTxt}>
                {attendedCount !== null ? attendedCount : '...'}
              </Text>
            </View>
          </View>
        </View>

        {/* 3. INTERACTIVE CALENDAR CARD (SINGLE 7-DAY ROW SUN–SAT + PREV/NEXT + COMPACT WEEK/MONTH) */}
        <View style={styles.calCard}>
          <View style={styles.calTopRow}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('Previous', 'முந்தைய')}
              onPress={() => handleShiftCalendar(-1)}
              style={({ pressed }) => [styles.calNavCircle, pressed && { opacity: 0.75 }]}
            >
              <Text style={styles.calNavArrow}>‹</Text>
            </Pressable>

            <View style={styles.calMonthCenter}>
              <Image source={{ uri: ICON_NEXT_LIVE_CAL_URI }} style={styles.calHeaderIcon} resizeMode="contain" />
              <Text style={styles.calMonthTitle}>{monthHeading}</Text>
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('Next', 'அடுத்தது')}
              onPress={() => handleShiftCalendar(1)}
              style={({ pressed }) => [styles.calNavCircle, pressed && { opacity: 0.75 }]}
            >
              <Text style={styles.calNavArrow}>›</Text>
            </Pressable>
          </View>

          {/* Compact Week / Month + All Dates Bar */}
          <View style={styles.calSubControlRow}>
            <View style={styles.modeSwitchPill}>
              {(['week', 'month'] as const).map((m) => {
                const active = viewMode === m;
                return (
                  <Pressable
                    key={m}
                    accessibilityRole="button"
                    onPress={() => setViewMode(m)}
                    style={[styles.modeSwitchBtn, active && styles.modeSwitchBtnActive]}
                  >
                    <Text style={[styles.modeSwitchTxt, active && styles.modeSwitchTxtActive]}>
                      {m === 'week' ? t('Week', 'வாரம்') : t('Month', 'மாதம்')}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {selectedDayKey ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => setSelectedDayKey(null)}
                style={styles.allDatesPill}
              >
                <Text style={styles.allDatesTxt}>{t('All Dates ✕', 'அனைத்து நாட்கள் ✕')}</Text>
              </Pressable>
            ) : (
              <Text style={styles.allDatesHint}>
                {t('Showing all scheduled dates', 'அனைத்து திட்டமிடப்பட்ட நாட்கள்')}
              </Text>
            )}
          </View>

          {/* Weekday Headers for Month View */}
          {viewMode === 'month' ? (
            <View style={styles.weekSevenRow}>
              {(lang === 'ta'
                ? ['ஞா', 'தி', 'செ', 'பு', 'வி', 'வெ', 'ச']
                : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
              ).map((wd) => (
                <View key={wd} style={styles.monthHeaderCell}>
                  <Text style={styles.monthHeaderTxt}>{wd}</Text>
                </View>
              ))}
            </View>
          ) : null}

          {/* Strict 7-Column Calendar Row / Month Grid */}
          <View style={styles.calGridContainer}>
            {Array.from({ length: Math.ceil(calendarCells.length / 7) }, (_, rowIdx) => {
              const rowCells = calendarCells.slice(rowIdx * 7, rowIdx * 7 + 7);
              return (
                <View key={rowIdx} style={styles.weekSevenRow}>
                  {rowCells.map((cell) => {
                    const isSelected = selectedDayKey === cell.key;
                    const isToday = cell.key === todayKey;
                    const dayCount = countByDay[cell.key] || 0;
                    return (
                      <Pressable
                        key={cell.key}
                        accessibilityRole="button"
                        onPress={() =>
                          setSelectedDayKey((prev) => (prev === cell.key ? null : cell.key))
                        }
                        style={[
                          styles.dayCell,
                          !cell.inMonth && styles.dayCellMuted,
                          isToday && !isSelected && styles.dayCellToday,
                          isSelected && styles.dayCellSelected,
                        ]}
                      >
                        {viewMode === 'week' ? (
                          <Text
                            numberOfLines={1}
                            style={[styles.dayWeekTxt, isSelected && styles.dayWeekTxtSelected]}
                          >
                            {cell.weekday}
                          </Text>
                        ) : null}
                        <Text
                          style={[
                            styles.dayNumTxt,
                            !cell.inMonth && { color: '#94A3B8' },
                            isSelected && styles.dayNumTxtSelected,
                          ]}
                        >
                          {cell.dayNum}
                        </Text>
                        {dayCount > 0 ? (
                          <View
                            style={[
                              styles.dayEventDot,
                              isSelected && { backgroundColor: '#FDE047' },
                            ]}
                          />
                        ) : (
                          <View style={styles.dayDotSpacer} />
                        )}
                      </Pressable>
                    );
                  })}
                </View>
              );
            })}
          </View>
        </View>

        {/* 4. CLASS STATUS FILTER PILLS */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterPillsRow}
          style={styles.filterPillsScroll}
        >
          {(
            [
              { k: 'all', icon: '', en: 'All Classes', ta: 'அனைத்து வகுப்புகள்', activeBg: '#16A34A' },
              { k: 'live', icon: '((•))', en: 'Live Now', ta: 'நேரலை', activeBg: '#DC2626' },
              { k: 'upcoming', icon: '🕒', en: 'Upcoming', ta: 'வரவிருக்கும்', activeBg: '#2563EB' },
              { k: 'completed', icon: '✓', en: 'Completed', ta: 'முடிந்தவை', activeBg: '#15803D' },
              ...(hasCancelledInSchedule || statusFilter === 'cancelled'
                ? [{ k: 'cancelled' as const, icon: '✕', en: 'Cancelled', ta: 'ரத்து', activeBg: '#64748B' }]
                : []),
            ] as const
          ).map((f) => {
            const active = statusFilter === f.k;
            return (
              <Pressable
                key={f.k}
                accessibilityRole="button"
                onPress={() => setStatusFilter(f.k)}
                style={[
                  styles.statusFilterPill,
                  active && { backgroundColor: f.activeBg, borderColor: f.activeBg },
                ]}
              >
                {f.icon ? (
                  <Text
                    style={[
                      styles.statusFilterIcon,
                      f.k === 'live' && !active && { color: '#EA580C' },
                      f.k === 'upcoming' && !active && { color: '#2563EB' },
                      f.k === 'completed' && !active && { color: '#16A34A' },
                      active && { color: '#FFFFFF' },
                    ]}
                  >
                    {f.icon}
                  </Text>
                ) : null}
                <Text style={[styles.statusFilterTxt, active && styles.statusFilterTxtActive]}>
                  {lang === 'ta' ? f.ta : f.en}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* 5. PASTEL SCHEDULED CLASS CARDS */}
        <View style={styles.cardsStack}>
          {loading && scheduleList.length === 0 ? (
            <View style={styles.loadingCard}>
              <ActivityIndicator size="small" color="#16A34A" />
              <Text style={styles.loadingTxt}>
                {t('Loading class schedule...', 'வகுப்பு அட்டவணை ஏற்றப்படுகிறது...')}
              </Text>
            </View>
          ) : filteredClasses.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyEmoji}>📅</Text>
              <Text style={styles.emptyTitle}>
                {selectedDayKey
                  ? t('No classes scheduled for this date', 'இந்தத் தேதியில் வகுப்புகள் எதுவும் இல்லை')
                  : t('No classes match the selected filter', 'தேர்ந்தெடுத்த வடிப்பானுக்கு வகுப்புகள் இல்லை')}
              </Text>
              <Text style={styles.emptySub}>
                {t(
                  'Try selecting another date or tapping All Dates to view your full schedule.',
                  'மற்றொரு நாளைத் தேர்ந்தெடுக்கவும் அல்லது அனைத்து நாட்கள் என்பதை அழுத்தவும்.'
                )}
              </Text>
              {selectedDayKey || statusFilter !== 'all' ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    setSelectedDayKey(null);
                    setStatusFilter('all');
                  }}
                  style={styles.resetFilterBtn}
                >
                  <Text style={styles.resetFilterTxt}>
                    {t('Show Full Schedule', 'முழு அட்டவணையைக் காட்டு')}
                  </Text>
                </Pressable>
              ) : null}
            </View>
          ) : (
            filteredClasses.map((cls) => {
              const isLive = cls.status === 'live';
              const isUpcoming = cls.status === 'scheduled' || cls.status === 'published';
              const isCompleted = cls.status === 'completed' || cls.status === 'ended';
              const isCancelled = cls.status === 'cancelled';
              const needsUnlock = !cls.is_unlocked && cls.required_xp > 0;
              const matchedRecording = isCompleted ? findAuthorizedRecording(cls) : null;

              const thumbUri =
                resolveAcademyAssetUrl(apiUrl, cls.thumbnail_url) ||
                getLiveClassThumbUri(cls.subject, cls.title, cls.topic || cls.chapter);

              const cardTitle =
                lang === 'ta' && cls.tamil_title ? cls.tamil_title : cls.title;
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
                    isLive
                      ? styles.classCardLive
                      : isUpcoming
                        ? styles.classCardUpcoming
                        : isCancelled
                          ? styles.classCardCancelled
                          : styles.classCardCompleted,
                    isWide && styles.classCardWide,
                  ]}
                >
                  {/* Thumbnail + Optional ((o)) LIVE Pill on Top-Right */}
                  <View style={[styles.cardThumbBox, isWide && styles.cardThumbBoxWide]}>
                    <Image
                      source={{ uri: thumbUri }}
                      style={styles.cardThumbImg}
                      resizeMode="cover"
                    />
                    {isLive ? (
                      <View style={styles.thumbLiveBadge}>
                        <Text style={styles.thumbLiveSignal}>((•))</Text>
                        <Text style={styles.thumbLiveTxt}>LIVE</Text>
                      </View>
                    ) : null}
                  </View>

                  {/* Middle Info */}
                  <View style={styles.cardInfoCol}>
                    <Text style={[styles.cardTitle, isWide && styles.cardTitleWide]}>
                      {cardTitle}
                    </Text>
                    {showTopic ? <Text style={styles.cardTopic}>{showTopic}</Text> : null}

                    <View style={styles.cardDetailRow}>
                      <Text style={styles.cardDetailIcon}>📅</Text>
                      <Text style={styles.cardDetailTxt}>{formatDateLine(cls)}</Text>
                    </View>
                    <View style={styles.cardDetailRow}>
                      <Text style={styles.cardDetailIcon}>🕒</Text>
                      <Text style={styles.cardDetailTxt}>{formatTimeLine(cls)}</Text>
                    </View>
                    <View style={styles.cardDetailRow}>
                      <Text style={styles.cardDetailIcon}>👤</Text>
                      <Text style={styles.cardDetailTxt}>{cls.teacher_name}</Text>
                    </View>
                  </View>

                  {/* Right Status Badge + Action Button */}
                  <View style={styles.cardActionCol}>
                    {isLive ? (
                      needsUnlock ? (
                        <Pressable
                          accessibilityRole="button"
                          onPress={() => handleOpenOrUnlock(cls)}
                          style={({ pressed }) => [styles.unlockBtn, pressed && { opacity: 0.85 }]}
                        >
                          <Text style={styles.unlockBtnTxt}>⭐ {cls.required_xp} XP</Text>
                        </Pressable>
                      ) : (
                        <Pressable
                          accessibilityRole="button"
                          onPress={() => handleOpenOrUnlock(cls)}
                          style={({ pressed }) => [styles.joinGreenBtn, pressed && { opacity: 0.86 }]}
                        >
                          <Text style={styles.joinGreenTxt}>▶ {t('Join Class', 'வகுப்பில் சேர்')}</Text>
                        </Pressable>
                      )
                    ) : isUpcoming ? (
                      <>
                        <View style={styles.upcomingTag}>
                          <Text style={styles.upcomingTagTxt}>🕒 {t('Upcoming', 'வரவிருக்கும்')}</Text>
                        </View>
                        <Pressable
                          accessibilityRole="button"
                          onPress={() => handleOpenOrUnlock(cls)}
                          style={({ pressed }) => [styles.waitingPurpleBtn, pressed && { opacity: 0.86 }]}
                        >
                          <Text style={styles.waitingPurpleTxt}>
                            🔔 {t('Waiting\nRoom', 'காத்திருப்பு\nஅறை')}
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
                            style={({ pressed }) => [styles.watchRecBtn, pressed && { opacity: 0.85 }]}
                          >
                            <Text style={styles.watchRecPlay}>▶</Text>
                            <Text style={styles.watchRecTxt}>
                              {t('Watch\nRecording', 'பதிவைப்\nபார்')}
                            </Text>
                          </Pressable>
                        ) : null}
                        <Pressable
                          accessibilityRole="button"
                          onPress={() => setDetailsClass(cls)}
                          style={({ pressed }) => [styles.viewDetailsBtn, pressed && { opacity: 0.85 }]}
                        >
                          <Text style={styles.viewDetailsTxt}>
                            {t('View Details', 'விவரம் பார்')}
                          </Text>
                        </Pressable>
                      </>
                    ) : (
                      <View style={styles.cancelledTag}>
                        <Text style={styles.cancelledTagTxt}>✕ {t('Cancelled', 'ரத்து')}</Text>
                      </View>
                    )}
                  </View>
                </View>
              );
            })
          )}
        </View>
      </View>

      {/* Compact Class Details Modal for Completed Sessions */}
      <Modal
        visible={detailsClass !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setDetailsClass(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                📘 {t('Class Details', 'வகுப்பு விவரங்கள்')}
              </Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => setDetailsClass(null)}
                style={styles.modalCloseBtn}
              >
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
                <Text style={styles.detailLine}>
                  📅 {formatDateLine(detailsClass)} • 🕒 {formatTimeLine(detailsClass)}
                </Text>
                <Text style={styles.detailLine}>👤 {detailsClass.teacher_name}</Text>
                <Text style={styles.detailLine}>
                  {detailsClass.attended
                    ? `✅ ${t('Attendance: Attended', 'வருகை: கலந்துகொண்டீர்கள்')}`
                    : `📋 ${t('Status: Completed Session', 'நிலை: முடிந்த வகுப்பு')}`}
                </Text>
                {(detailsClass.tamil_description && lang === 'ta') || detailsClass.description ? (
                  <View style={styles.detailNotesBox}>
                    <Text style={styles.detailNotesTxt}>
                      {(lang === 'ta' && detailsClass.tamil_description) ||
                        detailsClass.description}
                    </Text>
                  </View>
                ) : null}
                {(detailsClass.materials_json || []).map((m, idx) => (
                  <Pressable
                    key={`${m.title}-${idx}`}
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
        availableXp={landing?.available_xp ?? student?.totalXp ?? 0}
        totalEarnedXp={landing?.total_earned_xp ?? student?.totalXp ?? 0}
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
  root: {
    flex: 1,
    width: '100%',
    backgroundColor: 'transparent',
  },
  scrollContent: {
    paddingHorizontal: 4,
    paddingTop: 4,
    paddingBottom: 24,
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
    paddingBottom: 18,
    paddingHorizontal: 8,
  },
  bannerOuterWide: {
    paddingTop: 12,
    paddingBottom: 20,
    paddingHorizontal: 16,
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
    height: 16,
    backgroundColor: '#4ADE80',
    opacity: 0.45,
  },
  heroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
    zIndex: 2,
  },
  heroRowTight: {
    gap: 4,
  },
  mascotBox: {
    alignItems: 'center',
    justifyContent: 'flex-end',
    flexShrink: 0,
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
    gap: 4,
  },
  eyebrowPill: {
    backgroundColor: '#FEF3C7',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 3,
    borderWidth: 2,
    borderColor: '#582C0B',
  },
  eyebrowTxt: {
    fontSize: 11,
    fontWeight: '900',
    color: '#582C0B',
  },
  woodBoardBox: {
    position: 'relative',
    width: '100%',
    maxWidth: 400,
    minHeight: 68,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  woodBoardBoxWide: {
    maxWidth: 440,
    minHeight: 82,
    paddingVertical: 12,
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
  woodTitleInner: {
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    zIndex: 2,
  },
  woodTitleTxt: {
    fontSize: 21,
    lineHeight: 26,
    fontWeight: '900',
    color: '#FDE047',
    textAlign: 'center',
    textShadowColor: '#451A03',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 3,
  },
  woodTitleTxtWide: {
    fontSize: 26,
    lineHeight: 31,
  },
  taglineAndCalRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  taglinePill: {
    flex: 1,
    minWidth: 0,
    backgroundColor: '#FEF9E7',
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 4.5,
    borderWidth: 1.5,
    borderColor: '#CA8A04',
  },
  taglineTxt: {
    fontSize: 11,
    lineHeight: 14.5,
    fontWeight: '900',
    color: '#451A03',
    textAlign: 'center',
  },
  calDecorBox: {
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  calDecorImg: {
    width: '100%',
    height: '100%',
  },

  // Summary Bar
  summaryCard: {
    marginTop: -12,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 2,
    borderColor: '#D1FAE5',
    paddingVertical: 9,
    paddingHorizontal: 6,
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
  summaryCol: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
    gap: 4,
  },
  summaryLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    maxWidth: '100%',
  },
  summaryIcon: { width: 17, height: 17, flexShrink: 0 },
  summaryLabel: { fontSize: 11.5, fontWeight: '800', color: '#1E293B' },
  summaryLabelCenter: {
    fontSize: 10.5,
    lineHeight: 12.5,
    fontWeight: '800',
    color: '#1E293B',
    textAlign: 'left',
  },
  xpPill: {
    backgroundColor: '#7C3AED',
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 4,
    minWidth: 64,
    alignItems: 'center',
  },
  xpPillTxt: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '900' },
  coinsPill: {
    backgroundColor: '#FACC15',
    borderRadius: 999,
    paddingHorizontal: 13,
    paddingVertical: 4,
    minWidth: 58,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#EAB308',
  },
  coinsPillTxt: { color: '#451A03', fontSize: 13, fontWeight: '900' },
  attendedPill: {
    backgroundColor: '#BBF7D0',
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 4,
    minWidth: 54,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#86EFAC',
  },
  attendedPillTxt: { color: '#14532D', fontSize: 13, fontWeight: '900' },
  summaryDivider: { width: 1, height: 36, backgroundColor: '#E2E8F0' },

  // Interactive Calendar Card
  calCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: '#BBF7D0',
    padding: 12,
    gap: 8,
    shadowColor: '#0F172A',
    shadowOpacity: 0.06,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  calTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  calNavCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  calNavArrow: { fontSize: 18, fontWeight: '900', color: '#334155', lineHeight: 20 },
  calMonthCenter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  calHeaderIcon: { width: 22, height: 22 },
  calMonthTitle: { fontSize: 16, fontWeight: '900', color: '#0F172A' },
  calSubControlRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    flexWrap: 'wrap',
  },
  modeSwitchPill: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderRadius: 999,
    padding: 2,
    gap: 2,
  },
  modeSwitchBtn: {
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 4,
  },
  modeSwitchBtnActive: { backgroundColor: '#16A34A' },
  modeSwitchTxt: { fontSize: 11.5, fontWeight: '800', color: '#475569' },
  modeSwitchTxtActive: { color: '#FFFFFF' },
  allDatesPill: {
    backgroundColor: '#F3E8FF',
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#C084FC',
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  allDatesTxt: { fontSize: 11.5, fontWeight: '900', color: '#6B21A8' },
  allDatesHint: { fontSize: 11.5, fontWeight: '700', color: '#64748B' },

  calGridContainer: { gap: 4 },
  weekSevenRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 4,
    width: '100%',
  },
  monthHeaderCell: { flex: 1, alignItems: 'center', paddingVertical: 2 },
  monthHeaderTxt: { fontSize: 11, fontWeight: '800', color: '#64748B' },
  dayCell: {
    flex: 1,
    minWidth: 0,
    borderRadius: 12,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingVertical: 7,
    paddingHorizontal: 2,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  dayCellMuted: { opacity: 0.45 },
  dayCellToday: { borderColor: '#7C3AED', backgroundColor: '#F5F3FF' },
  dayCellSelected: { backgroundColor: '#7C3AED', borderColor: '#5B21B6' },
  dayWeekTxt: { fontSize: 10.5, fontWeight: '700', color: '#475569' },
  dayWeekTxtSelected: { color: '#EDE9FE' },
  dayNumTxt: { fontSize: 15, fontWeight: '900', color: '#0F172A' },
  dayNumTxtSelected: { color: '#FFFFFF' },
  dayEventDot: { width: 5, height: 5, borderRadius: 2.5, backgroundColor: '#16A34A' },
  dayDotSpacer: { width: 5, height: 5 },

  // Status Filter Pills
  filterPillsScroll: { width: '100%', flexGrow: 0 },
  filterPillsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingVertical: 2,
  },
  statusFilterPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: '#BBF7D0',
    paddingHorizontal: 12,
    paddingVertical: 7,
    shadowColor: '#0F172A',
    shadowOpacity: 0.04,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
  },
  statusFilterIcon: { fontSize: 11.5, fontWeight: '900' },
  statusFilterTxt: { fontSize: 12.5, fontWeight: '900', color: '#1E293B' },
  statusFilterTxtActive: { color: '#FFFFFF' },

  // Scheduled Cards Stack
  cardsStack: { gap: 10, width: '100%' },
  loadingCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: '#BBF7D0',
    padding: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  loadingTxt: { fontSize: 13.5, fontWeight: '800', color: '#15803D' },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: '#BBF7D0',
    padding: 20,
    alignItems: 'center',
    gap: 6,
  },
  emptyEmoji: { fontSize: 30 },
  emptyTitle: { fontSize: 15, fontWeight: '900', color: '#0F172A', textAlign: 'center' },
  emptySub: { fontSize: 12.5, color: '#64748B', textAlign: 'center', maxWidth: 420 },
  resetFilterBtn: {
    marginTop: 6,
    backgroundColor: '#16A34A',
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  resetFilterTxt: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '900' },

  classCard: {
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
  classCardWide: { padding: 14, gap: 14 },
  classCardLive: { backgroundColor: '#F0FDF4', borderColor: '#4ADE80' },
  classCardUpcoming: { backgroundColor: '#FFFBEB', borderColor: '#FBBF24' },
  classCardCompleted: { backgroundColor: '#F0F9FF', borderColor: '#60A5FA' },
  classCardCancelled: { backgroundColor: '#FFF1F2', borderColor: '#FDA4AF', opacity: 0.9 },

  cardThumbBox: {
    position: 'relative',
    width: 82,
    height: 78,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: '#0F172A',
    flexShrink: 0,
  },
  cardThumbBoxWide: { width: 102, height: 90 },
  cardThumbImg: { width: '100%', height: '100%' },
  thumbLiveBadge: {
    position: 'absolute',
    top: 4,
    right: 4,
    backgroundColor: '#DC2626',
    borderRadius: 999,
    paddingHorizontal: 6,
    paddingVertical: 2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    borderWidth: 1,
    borderColor: '#FFFFFF',
  },
  thumbLiveSignal: { color: '#FEF2F2', fontSize: 7.5, fontWeight: '900' },
  thumbLiveTxt: { color: '#FFFFFF', fontSize: 8.5, fontWeight: '900' },

  cardInfoCol: { flex: 1, minWidth: 0, gap: 2 },
  cardTitle: { fontSize: 14.5, fontWeight: '900', color: '#0F172A' },
  cardTitleWide: { fontSize: 16 },
  cardTopic: { fontSize: 12, fontWeight: '700', color: '#475569', marginBottom: 2 },
  cardDetailRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  cardDetailIcon: { fontSize: 11.5 },
  cardDetailTxt: { fontSize: 11.5, fontWeight: '800', color: '#1E293B', flexShrink: 1 },

  cardActionCol: {
    flexShrink: 0,
    alignItems: 'flex-end',
    justifyContent: 'center',
    gap: 6,
  },
  joinGreenBtn: {
    backgroundColor: '#16A34A',
    borderRadius: 999,
    paddingHorizontal: 13,
    paddingVertical: 9,
  },
  joinGreenTxt: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '900' },
  unlockBtn: {
    backgroundColor: '#6D28D9',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  unlockBtnTxt: { color: '#FFFFFF', fontSize: 12, fontWeight: '900' },
  upcomingTag: {
    backgroundColor: '#EFF6FF',
    borderColor: '#60A5FA',
    borderWidth: 1.5,
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  upcomingTagTxt: { color: '#1D4ED8', fontSize: 11, fontWeight: '900' },
  waitingPurpleBtn: {
    backgroundColor: '#7C3AED',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  waitingPurpleTxt: {
    color: '#FFFFFF',
    fontSize: 11.5,
    lineHeight: 14,
    fontWeight: '900',
    textAlign: 'center',
  },
  completedTag: {
    backgroundColor: '#DCFCE7',
    borderColor: '#22C55E',
    borderWidth: 1.5,
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  completedTagTxt: { color: '#15803D', fontSize: 11, fontWeight: '900' },
  watchRecBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#FFFFFF',
    borderColor: '#CBD5E1',
    borderWidth: 1.5,
    borderRadius: 16,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  watchRecPlay: { color: '#16A34A', fontSize: 12, fontWeight: '900' },
  watchRecTxt: {
    color: '#0F172A',
    fontSize: 11,
    lineHeight: 13.5,
    fontWeight: '900',
    textAlign: 'center',
  },
  viewDetailsBtn: {
    backgroundColor: '#FFFFFF',
    borderColor: '#94A3B8',
    borderWidth: 1.5,
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  viewDetailsTxt: { color: '#1E293B', fontSize: 11.5, fontWeight: '900' },
  cancelledTag: {
    backgroundColor: '#FEE2E2',
    borderColor: '#FCA5A5',
    borderWidth: 1.5,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  cancelledTagTxt: { color: '#B91C1C', fontSize: 11, fontWeight: '900' },

  // Class Details Modal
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
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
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
