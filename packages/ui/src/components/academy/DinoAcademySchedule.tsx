import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useResponsive } from '../../hooks/useResponsive';
import { useLanguage } from '../../theme/LanguageContext';
import { useStudentAuth } from '../../theme/StudentAuthContext';
import {
  AcademyRightRecommendations,
  AcademySubjectFilterBar,
  AcademyWoodHeader,
  AcademyXpUnlockModal,
} from './AcademyShared';
import {
  AcademyClassOut,
  AcademyLandingResponse,
  AcademySectionKey,
  formatLocalSchedule,
} from './AcademyTypes';

export interface DinoAcademyScheduleProps {
  apiUrl: string;
  onNavigate: (sec: AcademySectionKey, classId?: number) => void;
  onNavigateTab?: (tabKey: string) => void;
}

export function DinoAcademySchedule({
  apiUrl,
  onNavigate,
  onNavigateTab,
}: DinoAcademyScheduleProps) {
  const { width } = useResponsive();
  const { mode: lang } = useLanguage();
  const { sessionToken, handleUnauthorized } = useStudentAuth();

  const [subject, setSubject] = useState('all');
  const [viewMode, setViewMode] = useState<'week' | 'month'>('week');
  const [statusFilter, setStatusFilter] = useState<'all' | 'today' | 'upcoming' | 'completed' | 'cancelled'>('all');
  const [scheduleList, setScheduleList] = useState<AcademyClassOut[]>([]);
  const [landing, setLanding] = useState<AcademyLandingResponse | null>(null);
  const [selectedDayKey, setSelectedDayKey] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const [unlockTarget, setUnlockTarget] = useState<AcademyClassOut | null>(null);
  const [unlockBusy, setUnlockBusy] = useState(false);
  const [unlockErr, setUnlockErr] = useState<string | null>(null);

  const isDesktop = width >= 940;
  const isTablet = width >= 760;

  const loadSchedule = useCallback(async () => {
    if (!sessionToken) return;
    setLoading(true);
    try {
      const qs = subject !== 'all' ? `?subject=${encodeURIComponent(subject)}` : '';
      const [sRes, lRes] = await Promise.all([
        fetch(`${apiUrl}/student/academy/schedule${qs}`, {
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
      if (sRes.ok) setScheduleList(await sRes.json());
      if (lRes.ok) setLanding(await lRes.json());
    } finally {
      setLoading(false);
    }
  }, [apiUrl, sessionToken, subject, handleUnauthorized]);

  useEffect(() => {
    loadSchedule();
  }, [loadSchedule]);

  const now = new Date();
  const todayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

  // Build calendar cells (7 days for week view, full month grid for month view)
  const calendarDays = useMemo(() => {
    const base = new Date();
    if (viewMode === 'week') {
      const startOfWeek = new Date(base);
      startOfWeek.setDate(base.getDate() - base.getDay());
      return Array.from({ length: 7 }, (_, i) => {
        const d = new Date(startOfWeek);
        d.setDate(startOfWeek.getDate() + i);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        return { date: d, key, label: String(d.getDate()), weekday: d.toLocaleDateString([], { weekday: 'short' }) };
      });
    }
    const year = base.getFullYear();
    const month = base.getMonth();
    const lastDay = new Date(year, month + 1, 0).getDate();
    return Array.from({ length: lastDay }, (_, i) => {
      const d = new Date(year, month, i + 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      return { date: d, key, label: String(i + 1), weekday: d.toLocaleDateString([], { weekday: 'short' }) };
    });
  }, [viewMode]);

  const countByDay = useMemo(() => {
    const map: Record<string, number> = {};
    scheduleList.forEach((c) => {
      if (!c.scheduled_at) return;
      const d = new Date(c.scheduled_at);
      if (Number.isNaN(d.getTime())) return;
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      map[key] = (map[key] || 0) + 1;
    });
    return map;
  }, [scheduleList]);

  const filteredClasses = useMemo(() => {
    return scheduleList.filter((c) => {
      const d = c.scheduled_at ? new Date(c.scheduled_at) : null;
      const dKey = d && !Number.isNaN(d.getTime())
        ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
        : null;
      if (selectedDayKey && dKey !== selectedDayKey) return false;
      if (statusFilter === 'today') return dKey === todayKey;
      if (statusFilter === 'upcoming') return c.status === 'scheduled' || c.status === 'live' || c.status === 'published';
      if (statusFilter === 'completed') return c.status === 'completed';
      if (statusFilter === 'cancelled') return c.status === 'cancelled';
      return true;
    });
  }, [scheduleList, selectedDayKey, statusFilter, todayKey]);

  const startingSoon = useMemo(() => {
    const msNow = Date.now();
    return scheduleList.filter((c) => {
      if (c.status === 'live') return true;
      if (!c.scheduled_at || c.status !== 'scheduled') return false;
      const diff = new Date(c.scheduled_at).getTime() - msNow;
      return diff >= -600000 && diff <= 7200000;
    });
  }, [scheduleList]);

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
      setUnlockTarget(null);
      await loadSchedule();
    } catch {
      setUnlockErr('Network error.');
    } finally {
      setUnlockBusy(false);
    }
  };

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.scrollContent}>
      <AcademyWoodHeader
        title="Dino Academy"
        subtitle={lang === 'ta' ? 'வகுப்பு அட்டவணை' : 'Class Schedule'}
        tagline={lang === 'ta' ? 'உங்கள் நேரலை வகுப்புகளையும் நினைவூட்டல்களையும் திட்டமிடுங்கள்!' : 'Plan your live sessions with local time & smart reminders!'}
        availableXp={landing?.available_xp ?? 0}
        totalEarnedXp={landing?.total_earned_xp ?? 0}
        compact
        isWide={isTablet}
      />

      <AcademySubjectFilterBar selected={subject} onSelect={setSubject} />

      {startingSoon.length > 0 ? (
        <View style={styles.reminderBanner}>
          <Text style={styles.reminderTxt}>
            🔔 {lang === 'ta' ? 'நினைவூட்டல்:' : 'Reminder:'}{' '}
            {startingSoon.map((c) => `${c.title} (${formatLocalSchedule(c.scheduled_at, lang)})`).join(' • ')}
          </Text>
          <Pressable onPress={() => handleOpenOrUnlock(startingSoon[0])} style={styles.reminderBtn}>
            <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '900' }}>
              {startingSoon[0].status === 'live' ? 'Join LIVE Now →' : 'Open Classroom →'}
            </Text>
          </Pressable>
        </View>
      ) : null}

      <View style={[styles.mainGrid, !isDesktop && { flexDirection: 'column' }]}>
        <View style={styles.leftCol}>
          {/* Interactive Week/Month Calendar Card */}
          <View style={styles.panelCard}>
            <View style={styles.calTopBar}>
              <Text style={styles.panelTitle}>
                📅 {now.toLocaleDateString([], { month: 'long', year: 'numeric' })} (
                {Intl.DateTimeFormat().resolvedOptions().timeZone})
              </Text>
              <View style={styles.modeToggleRow}>
                {(['week', 'month'] as const).map((m) => (
                  <Pressable
                    key={m}
                    onPress={() => {
                      setViewMode(m);
                      setSelectedDayKey(null);
                    }}
                    style={[styles.modeBtn, viewMode === m && styles.modeBtnActive]}
                  >
                    <Text style={[styles.modeBtnTxt, viewMode === m && { color: '#FFFFFF' }]}>
                      {m === 'week' ? (lang === 'ta' ? 'வாரம்' : 'Week') : (lang === 'ta' ? 'மாதம்' : 'Month')}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>

            <View style={styles.calGrid}>
              {calendarDays.map((cell) => {
                const count = countByDay[cell.key] || 0;
                const isToday = cell.key === todayKey;
                const isSelected = selectedDayKey === cell.key;
                return (
                  <Pressable
                    key={cell.key}
                    onPress={() => setSelectedDayKey((prev) => (prev === cell.key ? null : cell.key))}
                    style={[
                      styles.calCell,
                      { width: viewMode === 'week' ? '13%' : '13%' },
                      isToday && styles.calCellToday,
                      isSelected && styles.calCellSelected,
                    ]}
                  >
                    <Text style={[styles.calWeekTxt, isSelected && { color: '#FFFFFF' }]}>{cell.weekday}</Text>
                    <Text style={[styles.calNumTxt, isSelected && { color: '#FFFFFF' }]}>{cell.label}</Text>
                    {count > 0 ? (
                      <View style={styles.calCountPill}>
                        <Text style={{ color: '#FFFFFF', fontSize: 10, fontWeight: '900' }}>{count}</Text>
                      </View>
                    ) : null}
                  </Pressable>
                );
              })}
            </View>

            {/* Status Chips */}
            <View style={styles.statusChipRow}>
              {(
                [
                  { k: 'all', en: 'All' },
                  { k: 'today', en: 'Today' },
                  { k: 'upcoming', en: 'Upcoming' },
                  { k: 'completed', en: 'Completed' },
                  { k: 'cancelled', en: 'Cancelled' },
                ] as const
              ).map((st) => (
                <Pressable
                  key={st.k}
                  onPress={() => setStatusFilter(st.k)}
                  style={[styles.stChip, statusFilter === st.k && styles.stChipActive]}
                >
                  <Text style={[styles.stChipTxt, statusFilter === st.k && { color: '#FFFFFF' }]}>{st.en}</Text>
                </Pressable>
              ))}
              {selectedDayKey ? (
                <Pressable onPress={() => setSelectedDayKey(null)} style={styles.clearDayBtn}>
                  <Text style={{ color: '#DC2626', fontSize: 11.5, fontWeight: '800' }}>Clear Day ✕</Text>
                </Pressable>
              ) : null}
            </View>
          </View>

          {/* Filtered Class Timetable List */}
          <View style={styles.panelCard}>
            <Text style={styles.panelTitle}>
              🕒 {lang === 'ta' ? 'நேரலை வகுப்பு பட்டியல்' : 'Scheduled Sessions'} ({filteredClasses.length})
            </Text>
            {loading ? (
              <ActivityIndicator size="small" color="#16A34A" />
            ) : filteredClasses.length === 0 ? (
              <View style={styles.emptyBox}>
                <Text style={styles.emptyTitle}>
                  {lang === 'ta' ? 'தேர்ந்தெடுத்த நேரத்தில் வகுப்புகள் இல்லை' : 'No Classes Match Selected Schedule Filter'}
                </Text>
                <Text style={styles.emptySub}>
                  Teachers can schedule new live sessions in the Admin Portal and they will appear automatically in your timezone.
                </Text>
              </View>
            ) : (
              filteredClasses.map((cls) => (
                <View key={cls.id} style={styles.schedRow}>
                  <View style={{ flex: 1, gap: 3 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      <View
                        style={[
                          styles.statusBadge,
                          cls.status === 'live'
                            ? { backgroundColor: '#DC2626' }
                            : cls.status === 'cancelled'
                            ? { backgroundColor: '#94A3B8' }
                            : cls.status === 'completed'
                            ? { backgroundColor: '#16A34A' }
                            : { backgroundColor: '#2563EB' },
                        ]}
                      >
                        <Text style={{ color: '#FFFFFF', fontSize: 10, fontWeight: '900' }}>
                          {cls.status.toUpperCase()}
                        </Text>
                      </View>
                      <Text style={styles.schedTitle}>{cls.title}</Text>
                    </View>
                    <Text style={styles.schedMeta}>
                      📖 {cls.subject} • Class {cls.class_level} • 👨‍🏫 {cls.teacher_name}
                    </Text>
                    <Text style={styles.schedTime}>
                      📅 {formatLocalSchedule(cls.scheduled_at, lang)} • ⏱ {cls.duration_minutes} mins
                    </Text>
                  </View>

                  <View style={{ alignItems: 'flex-end', gap: 6 }}>
                    <Text style={styles.xpBadgeTxt}>
                      {cls.is_unlocked ? '✅ Unlocked' : cls.required_xp > 0 ? `⭐ ${cls.required_xp} XP` : '⭐ Free'}
                    </Text>
                    {cls.status !== 'cancelled' ? (
                      <Pressable onPress={() => handleOpenOrUnlock(cls)} style={styles.joinBtn}>
                        <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '900' }}>
                          {cls.status === 'live'
                            ? 'Join Live'
                            : cls.is_unlocked || cls.required_xp === 0
                            ? 'Open Class'
                            : 'Unlock'}
                        </Text>
                      </Pressable>
                    ) : null}
                  </View>
                </View>
              ))
            )}
          </View>
        </View>

        <View style={[styles.rightCol, !isDesktop && { width: '100%' }]}>
          <AcademyRightRecommendations
            apiUrl={apiUrl}
            recommendations={landing?.recommendations || []}
            onOpenClass={handleOpenOrUnlock}
            onNavigate={onNavigate}
          />
        </View>
      </View>

      <AcademyXpUnlockModal
        visible={Boolean(unlockTarget)}
        targetClass={unlockTarget}
        availableXp={landing?.available_xp ?? 0}
        totalEarnedXp={landing?.total_earned_xp ?? 0}
        busy={unlockBusy}
        errorMsg={unlockErr}
        onConfirm={handleConfirmUnlock}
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
  root: { flex: 1 },
  scrollContent: { paddingBottom: 24 },
  reminderBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 10,
    backgroundColor: '#FEF3C7',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 2,
    borderColor: '#F59E0B',
    marginBottom: 12,
  },
  reminderTxt: { flex: 1, color: '#92400E', fontSize: 13, fontWeight: '800' },
  reminderBtn: { backgroundColor: '#DC2626', borderRadius: 999, paddingHorizontal: 14, paddingVertical: 7 },
  mainGrid: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  leftCol: { flex: 1.75, gap: 12, minWidth: 0 },
  rightCol: { width: 280, gap: 12 },
  panelCard: {
    backgroundColor: 'rgba(255,255,255,0.96)',
    borderRadius: 18,
    padding: 13,
    gap: 10,
    borderWidth: 1.5,
    borderColor: '#BBF7D0',
  },
  calTopBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  panelTitle: { fontSize: 15, fontWeight: '900', color: '#0F172A' },
  modeToggleRow: { flexDirection: 'row', gap: 6, backgroundColor: '#F1F5F9', padding: 3, borderRadius: 999 },
  modeBtn: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 999 },
  modeBtnActive: { backgroundColor: '#16A34A' },
  modeBtnTxt: { fontSize: 12, fontWeight: '800', color: '#334155' },
  calGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  calCell: {
    minWidth: 44,
    paddingVertical: 8,
    paddingHorizontal: 4,
    borderRadius: 12,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    gap: 2,
  },
  calCellToday: { borderColor: '#2563EB', backgroundColor: '#EFF6FF' },
  calCellSelected: { backgroundColor: '#16A34A', borderColor: '#14532D' },
  calWeekTxt: { fontSize: 10, fontWeight: '700', color: '#64748B' },
  calNumTxt: { fontSize: 14, fontWeight: '900', color: '#0F172A' },
  calCountPill: {
    backgroundColor: '#7C3AED',
    borderRadius: 999,
    paddingHorizontal: 6,
    paddingVertical: 1,
    marginTop: 2,
  },
  statusChipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' },
  stChip: { backgroundColor: '#F1F5F9', borderRadius: 999, paddingHorizontal: 11, paddingVertical: 5 },
  stChipActive: { backgroundColor: '#7C3AED' },
  stChipTxt: { fontSize: 11.5, fontWeight: '800', color: '#334155' },
  clearDayBtn: { marginLeft: 4 },
  emptyBox: { backgroundColor: '#F0FDF4', borderRadius: 12, padding: 16, gap: 4 },
  emptyTitle: { fontSize: 14, fontWeight: '900', color: '#15803D' },
  emptySub: { fontSize: 12, color: '#475569', fontWeight: '600' },
  schedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    padding: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  statusBadge: { borderRadius: 6, paddingHorizontal: 7, paddingVertical: 2 },
  schedTitle: { fontSize: 14.5, fontWeight: '900', color: '#0F172A' },
  schedMeta: { fontSize: 12, color: '#475569', fontWeight: '700' },
  schedTime: { fontSize: 12, color: '#1D4ED8', fontWeight: '800' },
  xpBadgeTxt: { fontSize: 12, fontWeight: '900', color: '#D97706' },
  joinBtn: { backgroundColor: '#7C3AED', borderRadius: 999, paddingHorizontal: 14, paddingVertical: 6 },
});
