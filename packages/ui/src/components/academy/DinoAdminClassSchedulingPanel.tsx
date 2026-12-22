/// <reference path="../../assets.d.ts" />
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import dinoTeacherPointing from '../../assets/dino-teacher-pointing.webp';
import { useResponsive } from '../../hooks/useResponsive';
import { useLanguage } from '../../theme/LanguageContext';
import { radii } from '../../theme/tokens';
import { DinoAdminAssignClassModal } from '../DinoAdminAssignClassModal';
import type { AdminTeacherSummary } from '../DinoAdminTeachersPanel';
import type { TeacherAssignedClassItem } from '../teacher/DinoTeacherPortalScreen';

export interface DinoAdminClassSchedulingPanelProps {
  apiUrl: string;
  authToken: string;
  onSessionExpired: () => void;
}

interface SchedulingHistoryItem {
  id: number;
  action: string;
  admin_username: string;
  detail: string;
  created_at: string;
}

interface SchedulingListPayload {
  kpis: {
    total_scheduled: number;
    todays_classes: number;
    upcoming_classes: number;
    completed_classes: number;
    cancelled_classes: number;
    draft_classes: number;
  };
  filtered_count: number;
  page: number;
  page_size: number;
  total_pages: number;
  teachers: AdminTeacherSummary[];
  available_subjects: string[];
  available_boards: string[];
  items: TeacherAssignedClassItem[];
  calendar_items: TeacherAssignedClassItem[];
}

function buildPhoto(apiUrl: string, photoUrl?: string | null): string | null {
  if (!photoUrl) return null;
  if (photoUrl.startsWith('http://') || photoUrl.startsWith('https://')) return photoUrl;
  return `${apiUrl.replace(/\/+$/, '')}${photoUrl.startsWith('/') ? photoUrl : `/${photoUrl}`}`;
}

function initials(name?: string | null): string {
  const parts = (name || 'T').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'T';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function getStatusPillStyle(cls: TeacherAssignedClassItem, t: (en: string, ta: string) => string) {
  const ds = (cls.display_status || cls.status || 'scheduled').toLowerCase();
  const st = (cls.status || '').toLowerCase();
  if (st === 'cancelled' || ds === 'cancelled') {
    return { label: t('Cancelled', 'ரத்து'), bg: '#FEE2E2', border: '#FCA5A5', text: '#DC2626', icon: '❌' };
  }
  if (st === 'completed' || st === 'ended' || ds === 'completed') {
    return { label: t('Completed', 'முடிந்தது'), bg: '#D1FAE5', border: '#6EE7B7', text: '#047857', icon: '✅' };
  }
  if (st === 'draft' || !cls.is_published) {
    return { label: t('Draft', 'வரைவு'), bg: '#EDE9FE', border: '#C4B5FD', text: '#6D28D9', icon: '📄' };
  }
  if (ds === 'ready_to_start') {
    return { label: t('Ready to Start', 'தொடங்கத் தயார்'), bg: '#FEF3C7', border: '#FCD34D', text: '#B45309', icon: '⏳' };
  }
  if (ds === 'todays_class' || cls.is_today) {
    return { label: t("Today's Class", 'இன்றைய வகுப்பு'), bg: '#E0F2FE', border: '#7DD3FC', text: '#0369A1', icon: '📅' };
  }
  if (ds === 'upcoming') {
    return { label: t('Upcoming', 'வரவிருக்கும்'), bg: '#FEF3C7', border: '#FCD34D', text: '#B45309', icon: '⏳' };
  }
  return { label: t('Scheduled', 'திட்டமிடப்பட்டது'), bg: '#E0F2FE', border: '#7DD3FC', text: '#0369A1', icon: '🗓️' };
}

export function DinoAdminClassSchedulingPanel({
  apiUrl,
  authToken,
  onSessionExpired,
}: DinoAdminClassSchedulingPanelProps) {
  const { width } = useResponsive();
  const { t } = useLanguage();
  const isWide = width >= 960;
  const isCompact = width < 640;

  const [viewMode, setViewMode] = useState<'list' | 'calendar'>('list');
  const [dateRange, setDateRange] = useState<'all' | 'today' | 'week' | 'month'>('all');
  const [filterTeacherId, setFilterTeacherId] = useState<number | null>(null);
  const [filterClassLevel, setFilterClassLevel] = useState<number | null>(null);
  const [filterSubject, setFilterSubject] = useState<string>('all');
  const [filterBoard, setFilterBoard] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [page, setPage] = useState(1);
  const [openMenu, setOpenMenu] = useState<
    null | 'teacher' | 'class' | 'subject' | 'board' | 'status'
  >(null);

  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<SchedulingListPayload | null>(null);
  const [banner, setBanner] = useState<{ ok: boolean; msg: string } | null>(null);

  // Assign / Edit / Reschedule Modal state
  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [assignMode, setAssignMode] = useState<'create' | 'edit' | 'reschedule'>('create');
  const [editingClass, setEditingClass] = useState<TeacherAssignedClassItem | null>(null);

  // View Details Modal + History
  const [detailTarget, setDetailTarget] = useState<TeacherAssignedClassItem | null>(null);
  const [detailHistory, setDetailHistory] = useState<SchedulingHistoryItem[]>([]);
  const [loadingDetail, setLoadingDetail] = useState(false);

  // Cancel Confirmation Modal
  const [cancelTarget, setCancelTarget] = useState<TeacherAssignedClassItem | null>(null);
  const [cancelReason, setCancelReason] = useState('Cancelled by administrator');
  const [cancelling, setCancelling] = useState(false);

  const fetchSchedule = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        date_range: dateRange,
        subject: filterSubject,
        board: filterBoard,
        status: filterStatus,
        search: appliedSearch,
        page: String(page),
        page_size: '8',
      });
      if (filterTeacherId !== null) qs.set('teacher_id', String(filterTeacherId));
      if (filterClassLevel !== null) qs.set('class_level', String(filterClassLevel));

      const res = await fetch(`${apiUrl}/admin/scheduling?${qs.toString()}`, {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.status === 401 || res.status === 403) {
        onSessionExpired();
        return;
      }
      const body = await res.json().catch(() => null);
      if (!res.ok || !body) {
        setBanner({
          ok: false,
          msg:
            body?.detail ||
            t('Failed to load scheduled classes.', 'வகுப்பு அட்டவணையை ஏற்ற முடியவில்லை.'),
        });
        return;
      }
      setData(body as SchedulingListPayload);
    } catch {
      setBanner({
        ok: false,
        msg: t('Unable to connect to scheduling API.', 'அட்டவணை சேவையை அணுக முடியவில்லை.'),
      });
    } finally {
      setLoading(false);
    }
  }, [
    apiUrl,
    appliedSearch,
    authToken,
    dateRange,
    filterBoard,
    filterClassLevel,
    filterStatus,
    filterSubject,
    filterTeacherId,
    onSessionExpired,
    page,
    t,
  ]);

  useEffect(() => {
    void fetchSchedule();
  }, [fetchSchedule]);

  async function openViewDetails(cls: TeacherAssignedClassItem) {
    setDetailTarget(cls);
    setDetailHistory([]);
    setLoadingDetail(true);
    try {
      const res = await fetch(`${apiUrl}/admin/scheduling/${cls.id}`, {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.ok) {
        const body = await res.json().catch(() => null);
        if (body?.scheduled_class) setDetailTarget(body.scheduled_class);
        if (Array.isArray(body?.history)) setDetailHistory(body.history);
      }
    } finally {
      setLoadingDetail(false);
    }
  }

  async function handleConfirmCancel() {
    if (!cancelTarget || cancelling) return;
    setCancelling(true);
    try {
      const res = await fetch(`${apiUrl}/admin/scheduling/${cancelTarget.id}/cancel`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          reason: cancelReason.trim() || 'Cancelled by administrator',
        }),
      });
      if (res.status === 401 || res.status === 403) {
        onSessionExpired();
        return;
      }
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        setBanner({
          ok: false,
          msg: body?.detail || t('Could not cancel class.', 'வகுப்பை ரத்து செய்ய முடியவில்லை.'),
        });
        setCancelTarget(null);
        return;
      }
      setCancelTarget(null);
      setBanner({
        ok: true,
        msg: t(
          'Class cancelled cleanly. Historical record preserved and Teacher Portal updated.',
          'வகுப்பு ரத்து செய்யப்பட்டது. வரலாற்றுப் பதிவு பாதுகாக்கப்பட்டது.'
        ),
      });
      void fetchSchedule();
    } finally {
      setCancelling(false);
    }
  }

  const kpis = data?.kpis ?? {
    total_scheduled: 0,
    todays_classes: 0,
    upcoming_classes: 0,
    completed_classes: 0,
    cancelled_classes: 0,
    draft_classes: 0,
  };
  const teachers = data?.teachers ?? [];
  const items = data?.items ?? [];
  const calendarItems = data?.calendar_items ?? [];

  // Group calendar items by IST date
  const groupedDates = calendarItems.reduce<Record<string, TeacherAssignedClassItem[]>>((acc, item) => {
    const key = item.scheduled_date_ist || t('Unscheduled', 'தேதி இல்லை');
    if (!acc[key]) acc[key] = [];
    acc[key].push(item);
    return acc;
  }, {});

  const selectedTeacherObj = teachers.find((x) => x.id === filterTeacherId) || null;

  return (
    <View style={styles.container}>
      {/* TOP BANNER HEADER (Reference Image 3) */}
      <View style={styles.bannerCard}>
        <View style={styles.bannerLeft}>
          <View style={styles.bannerTitleRow}>
            <Text style={{ fontSize: 26 }}>📅</Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.bannerTitle}>
                {t('Class Scheduling', 'வகுப்பு அட்டவணை')}
              </Text>
              <Text style={styles.bannerSub}>
                {t(
                  'Create, assign and manage live & scheduled classes for teachers (IST).',
                  'ஆசிரியர்களுக்கான நேரலை மற்றும் திட்டமிட்ட வகுப்புகளை உருவாக்கி நிர்வகிக்கவும்.'
                )}
              </Text>
            </View>
          </View>
        </View>
        <Image
          source={dinoTeacherPointing}
          style={[styles.bannerMascot, isCompact && styles.bannerMascotCompact]}
          resizeMode="contain"
          accessibilityLabel="DinoSpeak Class Scheduling Mascot"
        />
      </View>

      {banner ? (
        <View style={[styles.feedbackBanner, banner.ok ? styles.feedbackOk : styles.feedbackErr]}>
          <Text style={[styles.feedbackTxt, { color: banner.ok ? '#15803D' : '#B91C1C' }]}>
            {banner.ok ? '✅ ' : '⚠️ '}
            {banner.msg}
          </Text>
          <Pressable onPress={() => setBanner(null)}>
            <Text style={{ fontWeight: '900', color: '#475569' }}>✕</Text>
          </Pressable>
        </View>
      ) : null}

      {/* 6 PASTEL KPI CARDS (Reference Image 3) */}
      <View style={styles.kpiGrid}>
        {[
          {
            id: 'total',
            label: t('Total Scheduled Classes', 'மொத்த திட்டமிட்ட வகுப்புகள்'),
            val: String(kpis.total_scheduled).padStart(2, '0'),
            icon: '📅',
            bg: '#F3E8FF',
            border: '#D8B4FE',
            color: '#6D28D9',
          },
          {
            id: 'today',
            label: t("Today's Classes", 'இன்றைய வகுப்புகள்'),
            val: String(kpis.todays_classes).padStart(2, '0'),
            icon: '🟢',
            bg: '#DCFCE7',
            border: '#86EFAC',
            color: '#15803D',
          },
          {
            id: 'upcoming',
            label: t('Upcoming Classes', 'வரவிருக்கும் வகுப்புகள்'),
            val: String(kpis.upcoming_classes).padStart(2, '0'),
            icon: '🗓️',
            bg: '#FEF3C7',
            border: '#FCD34D',
            color: '#B45309',
          },
          {
            id: 'completed',
            label: t('Completed Classes', 'முடிந்த வகுப்புகள்'),
            val: String(kpis.completed_classes).padStart(2, '0'),
            icon: '✅',
            bg: '#E0F2FE',
            border: '#7DD3FC',
            color: '#0369A1',
          },
          {
            id: 'cancelled',
            label: t('Cancelled Classes', 'ரத்து வகுப்புகள்'),
            val: String(kpis.cancelled_classes).padStart(2, '0'),
            icon: '❌',
            bg: '#FFE4E6',
            border: '#FDA4AF',
            color: '#DC2626',
          },
          {
            id: 'draft',
            label: t('Draft Classes', 'வரைவு வகுப்புகள்'),
            val: String(kpis.draft_classes).padStart(2, '0'),
            icon: '📝',
            bg: '#EDE9FE',
            border: '#C4B5FD',
            color: '#5B21B6',
          },
        ].map((card) => (
          <View
            key={card.id}
            style={[
              styles.kpiCard,
              {
                backgroundColor: card.bg,
                borderColor: card.border,
                minWidth: isCompact ? '47%' : 152,
              },
            ]}
          >
            <Text style={{ fontSize: 22 }}>{card.icon}</Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.kpiLabel} numberOfLines={2}>
                {card.label}
              </Text>
              <Text style={[styles.kpiValue, { color: card.color }]}>{card.val}</Text>
            </View>
          </View>
        ))}
      </View>

      {/* PRIMARY ACTION BAR: + Schedule New Class | Calendar/List View | Today/Week/Month */}
      <View style={styles.controlsBar}>
        <Pressable
          onPress={() => {
            setAssignMode('create');
            setEditingClass(null);
            setAssignModalOpen(true);
          }}
          style={styles.scheduleNewBtn}
        >
          <Text style={styles.scheduleNewText}>
            + {t('Schedule New Class', 'புதிய வகுப்பை அட்டவணையிடு')}
          </Text>
        </Pressable>

        <View style={styles.toggleGroup}>
          <Pressable
            onPress={() => setViewMode('calendar')}
            style={[styles.togglePill, viewMode === 'calendar' && styles.togglePillActive]}
          >
            <Text style={[styles.togglePillText, viewMode === 'calendar' && styles.togglePillTextActive]}>
              📅 {t('Calendar View', 'நாட்காட்டி காட்சி')}
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setViewMode('list')}
            style={[styles.togglePill, viewMode === 'list' && styles.togglePillActive]}
          >
            <Text style={[styles.togglePillText, viewMode === 'list' && styles.togglePillTextActive]}>
              ☰ {t('List View', 'பட்டியல் காட்சி')}
            </Text>
          </Pressable>
        </View>

        <View style={styles.toggleGroup}>
          {[
            { k: 'all' as const, lbl: t('All', 'அனைத்தும்') },
            { k: 'today' as const, lbl: t('Today', 'இன்று') },
            { k: 'week' as const, lbl: t('Week', 'வாரம்') },
            { k: 'month' as const, lbl: t('Month', 'மாதம்') },
          ].map((rng) => (
            <Pressable
              key={rng.k}
              onPress={() => {
                setDateRange(rng.k);
                setPage(1);
              }}
              style={[styles.rangePill, dateRange === rng.k && styles.rangePillActive]}
            >
              <Text style={[styles.rangePillText, dateRange === rng.k && styles.rangePillTextActive]}>
                {rng.lbl}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      {/* FILTER BAR (Teacher, Class, Subject, Board, Status, Search Classes) */}
      <View style={styles.filterCard}>
        <View style={styles.filterRow}>
          {/* Teacher Filter */}
          <View style={styles.filterField}>
            <Text style={styles.filterTitle}>👩‍🏫 {t('Teacher', 'ஆசிரியர்')}</Text>
            <Pressable
              onPress={() => setOpenMenu((m) => (m === 'teacher' ? null : 'teacher'))}
              style={styles.dropdownBtn}
            >
              <Text style={styles.dropdownBtnTxt} numberOfLines={1}>
                {selectedTeacherObj ? selectedTeacherObj.full_name : t('All Teachers', 'அனைத்து ஆசிரியர்கள்')} ▾
              </Text>
            </Pressable>
            {openMenu === 'teacher' ? (
              <View style={styles.dropdownPop}>
                <Pressable
                  onPress={() => {
                    setFilterTeacherId(null);
                    setOpenMenu(null);
                    setPage(1);
                  }}
                  style={styles.dropdownOpt}
                >
                  <Text style={styles.dropdownOptTxt}>{t('All Teachers', 'அனைத்து ஆசிரியர்கள்')}</Text>
                </Pressable>
                {teachers.map((tch) => (
                  <Pressable
                    key={tch.id}
                    onPress={() => {
                      setFilterTeacherId(tch.id);
                      setOpenMenu(null);
                      setPage(1);
                    }}
                    style={styles.dropdownOpt}
                  >
                    <Text style={styles.dropdownOptTxt}>
                      {tch.full_name} ({tch.teacher_code})
                    </Text>
                  </Pressable>
                ))}
              </View>
            ) : null}
          </View>

          {/* Class Filter */}
          <View style={styles.filterField}>
            <Text style={styles.filterTitle}>🎓 {t('Class', 'வகுப்பு')}</Text>
            <Pressable
              onPress={() => setOpenMenu((m) => (m === 'class' ? null : 'class'))}
              style={styles.dropdownBtn}
            >
              <Text style={styles.dropdownBtnTxt}>
                {filterClassLevel !== null
                  ? t(`Class ${filterClassLevel}`, `வகுப்பு ${filterClassLevel}`)
                  : t('All Classes', 'அனைத்து வகுப்புகள்')}{' '}
                ▾
              </Text>
            </Pressable>
            {openMenu === 'class' ? (
              <View style={styles.dropdownPop}>
                <Pressable
                  onPress={() => {
                    setFilterClassLevel(null);
                    setOpenMenu(null);
                    setPage(1);
                  }}
                  style={styles.dropdownOpt}
                >
                  <Text style={styles.dropdownOptTxt}>{t('All Classes', 'அனைத்து வகுப்புகள்')}</Text>
                </Pressable>
                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((lv) => (
                  <Pressable
                    key={lv}
                    onPress={() => {
                      setFilterClassLevel(lv);
                      setOpenMenu(null);
                      setPage(1);
                    }}
                    style={styles.dropdownOpt}
                  >
                    <Text style={styles.dropdownOptTxt}>{t(`Class ${lv}`, `வகுப்பு ${lv}`)}</Text>
                  </Pressable>
                ))}
              </View>
            ) : null}
          </View>

          {/* Subject Filter */}
          <View style={styles.filterField}>
            <Text style={styles.filterTitle}>📘 {t('Subject', 'பாடம்')}</Text>
            <Pressable
              onPress={() => setOpenMenu((m) => (m === 'subject' ? null : 'subject'))}
              style={styles.dropdownBtn}
            >
              <Text style={styles.dropdownBtnTxt} numberOfLines={1}>
                {filterSubject === 'all' ? t('All Subjects', 'அனைத்து பாடங்கள்') : filterSubject} ▾
              </Text>
            </Pressable>
            {openMenu === 'subject' ? (
              <View style={styles.dropdownPop}>
                <Pressable
                  onPress={() => {
                    setFilterSubject('all');
                    setOpenMenu(null);
                    setPage(1);
                  }}
                  style={styles.dropdownOpt}
                >
                  <Text style={styles.dropdownOptTxt}>{t('All Subjects', 'அனைத்து பாடங்கள்')}</Text>
                </Pressable>
                {(data?.available_subjects ?? []).map((sub) => (
                  <Pressable
                    key={sub}
                    onPress={() => {
                      setFilterSubject(sub);
                      setOpenMenu(null);
                      setPage(1);
                    }}
                    style={styles.dropdownOpt}
                  >
                    <Text style={styles.dropdownOptTxt}>{sub}</Text>
                  </Pressable>
                ))}
              </View>
            ) : null}
          </View>

          {/* Board Filter */}
          <View style={styles.filterField}>
            <Text style={styles.filterTitle}>🏛️ {t('Board', 'வாரியம்')}</Text>
            <Pressable
              onPress={() => setOpenMenu((m) => (m === 'board' ? null : 'board'))}
              style={styles.dropdownBtn}
            >
              <Text style={styles.dropdownBtnTxt} numberOfLines={1}>
                {filterBoard === 'all' ? t('All Boards', 'அனைத்து வாரியங்கள்') : filterBoard} ▾
              </Text>
            </Pressable>
            {openMenu === 'board' ? (
              <View style={styles.dropdownPop}>
                <Pressable
                  onPress={() => {
                    setFilterBoard('all');
                    setOpenMenu(null);
                    setPage(1);
                  }}
                  style={styles.dropdownOpt}
                >
                  <Text style={styles.dropdownOptTxt}>{t('All Boards', 'அனைத்து வாரியங்கள்')}</Text>
                </Pressable>
                {(data?.available_boards ?? []).map((b) => (
                  <Pressable
                    key={b}
                    onPress={() => {
                      setFilterBoard(b);
                      setOpenMenu(null);
                      setPage(1);
                    }}
                    style={styles.dropdownOpt}
                  >
                    <Text style={styles.dropdownOptTxt}>{b}</Text>
                  </Pressable>
                ))}
              </View>
            ) : null}
          </View>

          {/* Status Filter */}
          <View style={styles.filterField}>
            <Text style={styles.filterTitle}>🏷️ {t('Status', 'நிலை')}</Text>
            <Pressable
              onPress={() => setOpenMenu((m) => (m === 'status' ? null : 'status'))}
              style={styles.dropdownBtn}
            >
              <Text style={styles.dropdownBtnTxt}>{filterStatus === 'all' ? t('All Status', 'அனைத்து நிலை') : filterStatus} ▾</Text>
            </Pressable>
            {openMenu === 'status' ? (
              <View style={styles.dropdownPop}>
                {[
                  { k: 'all', lbl: t('All Status', 'அனைத்து நிலை') },
                  { k: 'today', lbl: t("Today's Class", 'இன்றைய வகுப்பு') },
                  { k: 'upcoming', lbl: t('Upcoming', 'வரவிருக்கும்') },
                  { k: 'scheduled', lbl: t('Scheduled', 'திட்டமிடப்பட்டது') },
                  { k: 'draft', lbl: t('Draft', 'வரைவு') },
                  { k: 'completed', lbl: t('Completed', 'முடிந்தது') },
                  { k: 'cancelled', lbl: t('Cancelled', 'ரத்து') },
                ].map((opt) => (
                  <Pressable
                    key={opt.k}
                    onPress={() => {
                      setFilterStatus(opt.k);
                      setOpenMenu(null);
                      setPage(1);
                    }}
                    style={styles.dropdownOpt}
                  >
                    <Text style={styles.dropdownOptTxt}>{opt.lbl}</Text>
                  </Pressable>
                ))}
              </View>
            ) : null}
          </View>
        </View>

        <View style={styles.searchRow}>
          <TextInput
            value={searchInput}
            onChangeText={setSearchInput}
            placeholder={t(
              'Search by teacher, subject, chapter, topic or board...',
              'ஆசிரியர், பாடம், தலைப்பு மூலம் தேடு...'
            )}
            placeholderTextColor="#64748B"
            style={styles.searchInput}
          />
          <Pressable
            onPress={() => {
              setAppliedSearch(searchInput.trim());
              setPage(1);
            }}
            style={styles.searchSubmitBtn}
          >
            <Text style={styles.searchSubmitTxt}>🔍 {t('Search Classes', 'தேடு')}</Text>
          </Pressable>
        </View>
      </View>

      {loading ? (
        <ActivityIndicator size="large" color="#16A34A" style={{ marginVertical: 20 }} />
      ) : null}

      {/* VIEW CONTENT: CALENDAR VIEW vs LIST VIEW */}
      {viewMode === 'calendar' ? (
        <View style={styles.tableCard}>
          <Text style={styles.calendarSectionHead}>
            📅 {t('Calendar Schedule (Asia/Kolkata IST)', 'நாட்காட்டி அட்டவணை (IST)')} ({calendarItems.length})
          </Text>
          {Object.keys(groupedDates).length > 0 ? (
            Object.entries(groupedDates).map(([dateKey, dayItems]) => (
              <View key={dateKey} style={styles.calDayGroup}>
                <View style={styles.calDateBadge}>
                  <Text style={styles.calDateBadgeText}>📆 {dateKey}</Text>
                  <Text style={styles.calDateCount}>
                    {dayItems.length} {t('Class(es)', 'வகுப்பு')}
                  </Text>
                </View>
                <View style={styles.calSlotsWrap}>
                  {dayItems.map((cls) => {
                    const stPill = getStatusPillStyle(cls, t);
                    const locked = ['completed', 'ended', 'cancelled'].includes(
                      (cls.status || '').toLowerCase()
                    );
                    return (
                      <View key={cls.id} style={styles.calSlotCard}>
                        <View style={styles.calSlotTop}>
                          <Text style={styles.calTimeText}>
                            🕒 {cls.start_time_ist || '—'} – {cls.end_time_ist || '—'} ({cls.duration_minutes}m)
                          </Text>
                          <View
                            style={[
                              styles.statusBadge,
                              { backgroundColor: stPill.bg, borderColor: stPill.border },
                            ]}
                          >
                            <Text style={[styles.statusBadgeTxt, { color: stPill.text }]}>
                              {stPill.icon} {stPill.label}
                            </Text>
                          </View>
                        </View>
                        <Text style={styles.calSlotTitle}>
                          {cls.class_label} • {cls.subject} — {cls.chapter || cls.topic || cls.title}
                        </Text>
                        <Text style={styles.calSlotMeta}>
                          👩‍🏫 {cls.teacher_name || '—'} ({cls.teacher_code || '—'}) • 🏛️ {cls.board}
                        </Text>
                        <View style={styles.actionBtnRow}>
                          <Pressable
                            onPress={() => void openViewDetails(cls)}
                            style={[styles.miniBtn, styles.miniView]}
                          >
                            <Text style={styles.miniViewTxt}>👁️ {t('View', 'பார்')}</Text>
                          </Pressable>
                          <Pressable
                            disabled={locked}
                            onPress={() => {
                              setAssignMode('edit');
                              setEditingClass(cls);
                              setAssignModalOpen(true);
                            }}
                            style={[styles.miniBtn, styles.miniEdit, locked && styles.miniDisabled]}
                          >
                            <Text style={styles.miniEditTxt}>✏️ {t('Edit', 'திருத்து')}</Text>
                          </Pressable>
                          <Pressable
                            disabled={locked}
                            onPress={() => {
                              setAssignMode('reschedule');
                              setEditingClass(cls);
                              setAssignModalOpen(true);
                            }}
                            style={[styles.miniBtn, styles.miniResched, locked && styles.miniDisabled]}
                          >
                            <Text style={styles.miniReschedTxt}>🔄 {t('Reschedule', 'நேர மாற்றம்')}</Text>
                          </Pressable>
                          <Pressable
                            disabled={locked}
                            onPress={() => {
                              setCancelReason('Cancelled by administrator');
                              setCancelTarget(cls);
                            }}
                            style={[styles.miniBtn, styles.miniCancel, locked && styles.miniDisabled]}
                          >
                            <Text style={styles.miniCancelTxt}>🗑️ {t('Cancel', 'ரத்து')}</Text>
                          </Pressable>
                        </View>
                      </View>
                    );
                  })}
                </View>
              </View>
            ))
          ) : (
            <View style={styles.emptyState}>
              <Text style={styles.emptyTitle}>
                {t('No classes scheduled for this filter', 'இந்த வடிகட்டிக்கு வகுப்புகள் இல்லை')}
              </Text>
            </View>
          )}
        </View>
      ) : (
        <View style={styles.tableCard}>
          {isWide ? (
            <View style={styles.tableHeaderRow}>
              <Text style={[styles.thCell, { width: 34 }]}>#</Text>
              <Text style={[styles.thCell, { flex: 1.2 }]}>{t('Teacher Name', 'ஆசிரியர்')}</Text>
              <Text style={[styles.thCell, { width: 82 }]}>{t('Class', 'வகுப்பு')}</Text>
              <Text style={[styles.thCell, { flex: 0.9 }]}>{t('Subject', 'பாடம்')}</Text>
              <Text style={[styles.thCell, { flex: 1.5 }]}>{t('Lesson or Topic', 'பாடம் / தலைப்பு')}</Text>
              <Text style={[styles.thCell, { width: 96 }]}>{t('Date', 'தேதி')}</Text>
              <Text style={[styles.thCell, { width: 132 }]}>{t('Time (IST)', 'நேரம்')}</Text>
              <Text style={[styles.thCell, { width: 64 }]}>{t('Dur.', 'நேரம்')}</Text>
              <Text style={[styles.thCell, { width: 118 }]}>{t('Status', 'நிலை')}</Text>
              <Text style={[styles.thCell, { width: 230 }]}>{t('Actions', 'செயல்கள்')}</Text>
            </View>
          ) : null}

          {items.length > 0 ? (
            items.map((cls, idx) => {
              const stPill = getStatusPillStyle(cls, t);
              const locked = ['completed', 'ended', 'cancelled'].includes(
                (cls.status || '').toLowerCase()
              );
              const photoUri = buildPhoto(apiUrl, cls.teacher_photo_url);
              const rowNum = ((data?.page ?? 1) - 1) * (data?.page_size ?? 8) + idx + 1;
              return isWide ? (
                <View key={cls.id} style={styles.tableRow}>
                  <Text style={[styles.tdCell, { width: 34, fontWeight: '800' }]}>{rowNum}</Text>
                  <View style={[styles.teacherCell, { flex: 1.2 }]}>
                    {photoUri ? (
                      <Image source={{ uri: photoUri }} style={styles.rowPhoto} />
                    ) : (
                      <View style={styles.rowInitial}>
                        <Text style={styles.rowInitialTxt}>{initials(cls.teacher_name)}</Text>
                      </View>
                    )}
                    <View style={{ flex: 1 }}>
                      <Text style={styles.tdStrong} numberOfLines={1}>
                        {cls.teacher_name || '—'}
                      </Text>
                      <Text style={styles.tdSub}>{cls.teacher_code || '—'}</Text>
                    </View>
                  </View>
                  <View style={{ width: 82 }}>
                    <View style={styles.classBadge}>
                      <Text style={styles.classBadgeTxt}>{cls.class_label}</Text>
                    </View>
                  </View>
                  <Text style={[styles.tdCell, { flex: 0.9, fontWeight: '800' }]} numberOfLines={1}>
                    {cls.subject}
                  </Text>
                  <View style={{ flex: 1.5, paddingRight: 6 }}>
                    <Text style={styles.tdStrong} numberOfLines={1}>
                      {cls.chapter || cls.title}
                    </Text>
                    <Text style={styles.tdSub} numberOfLines={1}>
                      {cls.topic}
                    </Text>
                  </View>
                  <Text style={[styles.tdCell, { width: 96 }]}>{cls.scheduled_date_ist || '—'}</Text>
                  <Text style={[styles.tdCell, { width: 132 }]}>
                    {cls.start_time_ist || '—'} – {cls.end_time_ist || '—'}
                  </Text>
                  <Text style={[styles.tdCell, { width: 64 }]}>{cls.duration_minutes}m</Text>
                  <View style={{ width: 118 }}>
                    <View
                      style={[
                        styles.statusBadge,
                        { backgroundColor: stPill.bg, borderColor: stPill.border },
                      ]}
                    >
                      <Text style={[styles.statusBadgeTxt, { color: stPill.text }]} numberOfLines={1}>
                        {stPill.icon} {stPill.label}
                      </Text>
                    </View>
                  </View>
                  <View style={[styles.actionBtnRow, { width: 230 }]}>
                    <Pressable
                      onPress={() => void openViewDetails(cls)}
                      style={[styles.miniBtn, styles.miniView]}
                    >
                      <Text style={styles.miniViewTxt}>👁️</Text>
                    </Pressable>
                    <Pressable
                      disabled={locked}
                      onPress={() => {
                        setAssignMode('edit');
                        setEditingClass(cls);
                        setAssignModalOpen(true);
                      }}
                      style={[styles.miniBtn, styles.miniEdit, locked && styles.miniDisabled]}
                    >
                      <Text style={styles.miniEditTxt}>✏️</Text>
                    </Pressable>
                    <Pressable
                      disabled={locked}
                      onPress={() => {
                        setAssignMode('reschedule');
                        setEditingClass(cls);
                        setAssignModalOpen(true);
                      }}
                      style={[styles.miniBtn, styles.miniResched, locked && styles.miniDisabled]}
                    >
                      <Text style={styles.miniReschedTxt}>🔄</Text>
                    </Pressable>
                    <Pressable
                      disabled={locked}
                      onPress={() => {
                        setCancelReason('Cancelled by administrator');
                        setCancelTarget(cls);
                      }}
                      style={[styles.miniBtn, styles.miniCancel, locked && styles.miniDisabled]}
                    >
                      <Text style={styles.miniCancelTxt}>🗑️</Text>
                    </Pressable>
                  </View>
                </View>
              ) : (
                <View key={cls.id} style={styles.mobileRowCard}>
                  <View style={styles.mobileRowTop}>
                    <Text style={styles.tdStrong}>
                      {cls.class_label} • {cls.subject}
                    </Text>
                    <View
                      style={[
                        styles.statusBadge,
                        { backgroundColor: stPill.bg, borderColor: stPill.border },
                      ]}
                    >
                      <Text style={[styles.statusBadgeTxt, { color: stPill.text }]}>
                        {stPill.icon} {stPill.label}
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.tdCell}>
                    👩‍🏫 {cls.teacher_name || '—'} • 📖 {cls.chapter || cls.topic || cls.title}
                  </Text>
                  <Text style={styles.tdSub}>
                    📅 {cls.scheduled_date_ist || '—'} • 🕒 {cls.start_time_ist || '—'} –{' '}
                    {cls.end_time_ist || '—'} ({cls.duration_minutes}m)
                  </Text>
                  <View style={styles.actionBtnRow}>
                    <Pressable
                      onPress={() => void openViewDetails(cls)}
                      style={[styles.miniBtn, styles.miniView]}
                    >
                      <Text style={styles.miniViewTxt}>👁️ {t('View', 'பார்')}</Text>
                    </Pressable>
                    <Pressable
                      disabled={locked}
                      onPress={() => {
                        setAssignMode('edit');
                        setEditingClass(cls);
                        setAssignModalOpen(true);
                      }}
                      style={[styles.miniBtn, styles.miniEdit, locked && styles.miniDisabled]}
                    >
                      <Text style={styles.miniEditTxt}>✏️ {t('Edit', 'திருத்து')}</Text>
                    </Pressable>
                    <Pressable
                      disabled={locked}
                      onPress={() => {
                        setAssignMode('reschedule');
                        setEditingClass(cls);
                        setAssignModalOpen(true);
                      }}
                      style={[styles.miniBtn, styles.miniResched, locked && styles.miniDisabled]}
                    >
                      <Text style={styles.miniReschedTxt}>🔄 {t('Reschedule', 'நேர மாற்றம்')}</Text>
                    </Pressable>
                    <Pressable
                      disabled={locked}
                      onPress={() => {
                        setCancelReason('Cancelled by administrator');
                        setCancelTarget(cls);
                      }}
                      style={[styles.miniBtn, styles.miniCancel, locked && styles.miniDisabled]}
                    >
                      <Text style={styles.miniCancelTxt}>🗑️ {t('Cancel', 'ரத்து')}</Text>
                    </Pressable>
                  </View>
                </View>
              );
            })
          ) : (
            <View style={styles.emptyState}>
              <Text style={styles.emptyTitle}>
                {t('No scheduled classes found', 'திட்டமிட்ட வகுப்புகள் எதுவும் இல்லை')}
              </Text>
              <Text style={styles.tdSub}>
                {t(
                  'Click "+ Schedule New Class" to allot a class to any eligible teacher.',
                  'புதிய வகுப்பை ஒதுக்க "+ புதிய வகுப்பை அட்டவணையிடு" என்பதை அழுத்தவும்.'
                )}
              </Text>
            </View>
          )}

          {/* PAGINATION FOOTER */}
          {(data?.total_pages ?? 1) > 1 ? (
            <View style={styles.paginationRow}>
              <Text style={styles.tdSub}>
                {t(
                  `Page ${data?.page ?? 1} of ${data?.total_pages ?? 1} (${data?.filtered_count ?? 0} total)`,
                  `பக்கம் ${data?.page ?? 1} / ${data?.total_pages ?? 1} (மொத்தம் ${data?.filtered_count ?? 0})`
                )}
              </Text>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                <Pressable
                  disabled={page <= 1}
                  onPress={() => setPage((p) => Math.max(1, p - 1))}
                  style={[styles.pageBtn, page <= 1 && { opacity: 0.4 }]}
                >
                  <Text style={styles.pageBtnTxt}>‹</Text>
                </Pressable>
                <Pressable
                  disabled={page >= (data?.total_pages ?? 1)}
                  onPress={() => setPage((p) => p + 1)}
                  style={[styles.pageBtn, page >= (data?.total_pages ?? 1) && { opacity: 0.4 }]}
                >
                  <Text style={styles.pageBtnTxt}>›</Text>
                </Pressable>
              </View>
            </View>
          ) : null}
        </View>
      )}

      {/* ASSIGN / EDIT / RESCHEDULE MODAL */}
      <DinoAdminAssignClassModal
        visible={assignModalOpen}
        mode={assignMode}
        apiUrl={apiUrl}
        authToken={authToken}
        teachers={teachers}
        initialClass={editingClass}
        availableSubjects={data?.available_subjects}
        availableBoards={data?.available_boards}
        onClose={() => setAssignModalOpen(false)}
        onSessionExpired={onSessionExpired}
        onSuccess={(_saved, msg) => {
          setAssignModalOpen(false);
          setBanner({ ok: true, msg });
          void fetchSchedule();
        }}
      />

      {/* VIEW DETAILS + HISTORY MODAL */}
      <Modal
        visible={Boolean(detailTarget)}
        transparent
        animationType="fade"
        onRequestClose={() => setDetailTarget(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>📅 {detailTarget?.title}</Text>
            <ScrollView style={{ maxHeight: 420 }}>
              <View style={{ gap: 6 }}>
                <Text style={styles.detailLine}>
                  👩‍🏫 {t('Teacher:', 'ஆசிரியர்:')} {detailTarget?.teacher_name} ({detailTarget?.teacher_code})
                </Text>
                <Text style={styles.detailLine}>
                  🎓 {t('Class & Subject:', 'வகுப்பு & பாடம்:')} {detailTarget?.class_label} —{' '}
                  {detailTarget?.subject}
                </Text>
                <Text style={styles.detailLine}>
                  🏛️ {t('Board & Medium:', 'வாரியம் & மொழி:')} {detailTarget?.board} ({detailTarget?.language})
                </Text>
                <Text style={styles.detailLine}>
                  📖 {t('Chapter:', 'அத்தியாயம்:')} {detailTarget?.chapter || '—'}
                </Text>
                <Text style={styles.detailLine}>
                  🎯 {t('Topic:', 'தலைப்பு:')} {detailTarget?.topic || '—'}
                </Text>
                {detailTarget?.description ? (
                  <Text style={styles.detailLine}>
                    📝 {t('Description:', 'விளக்கம்:')} {detailTarget.description}
                  </Text>
                ) : null}
                <Text style={styles.detailLine}>
                  🗓️ {t('Date & Time (IST):', 'தேதி & நேரம் (IST):')}{' '}
                  {detailTarget?.scheduled_date_ist} • {detailTarget?.start_time_ist} –{' '}
                  {detailTarget?.end_time_ist} ({detailTarget?.duration_minutes} min)
                </Text>
                <Text style={styles.detailLine}>
                  👥 {t('Max Participants:', 'அதிகபட்ச மாணவர்கள்:')}{' '}
                  {detailTarget?.max_participants ?? 40}
                </Text>
                {detailTarget?.cancel_reason ? (
                  <Text style={[styles.detailLine, { color: '#DC2626', fontWeight: '800' }]}>
                    ❌ {t('Cancel Reason:', 'ரத்து காரணம்:')} {detailTarget.cancel_reason}
                  </Text>
                ) : null}

                <Text style={[styles.modalSectionHead, { marginTop: 10 }]}>
                  🕒 {t('Schedule Audit History', 'அட்டவணை வரலாறு')}
                </Text>
                {loadingDetail ? (
                  <ActivityIndicator size="small" color="#16A34A" />
                ) : detailHistory.length > 0 ? (
                  detailHistory.map((h) => (
                    <View key={h.id} style={styles.historyRow}>
                      <Text style={styles.historyAction}>
                        • {h.action.toUpperCase()} ({h.admin_username})
                      </Text>
                      <Text style={styles.historyDetail}>{h.detail}</Text>
                    </View>
                  ))
                ) : (
                  <Text style={styles.tdSub}>{t('No audit entries yet.', 'வரலாறு இல்லை.')}</Text>
                )}
              </View>
            </ScrollView>
            <Pressable
              onPress={() => setDetailTarget(null)}
              style={[styles.scheduleNewBtn, { marginTop: 12, alignSelf: 'flex-end' }]}
            >
              <Text style={styles.scheduleNewText}>{t('Close', 'மூடு')}</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* CANCEL CONFIRMATION MODAL */}
      <Modal
        visible={Boolean(cancelTarget)}
        transparent
        animationType="fade"
        onRequestClose={() => setCancelTarget(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>
              ⚠️ {t('Cancel Scheduled Class?', 'வகுப்பை ரத்து செய்யவா?')}
            </Text>
            <Text style={styles.detailLine}>
              {cancelTarget?.class_label} • {cancelTarget?.subject} ({cancelTarget?.scheduled_date_ist}{' '}
              {cancelTarget?.start_time_ist})
            </Text>
            <Text style={styles.tdSub}>
              {t(
                'Cancelling preserves the historical record, notifies the Teacher Portal, and frees the teacher time slot.',
                'ரத்து செய்தால் வரலாற்றுப் பதிவு பாதுகாக்கப்படும் மற்றும் ஆசிரியர் நேரம் விடுவிக்கப்படும்.'
              )}
            </Text>
            <TextInput
              value={cancelReason}
              onChangeText={setCancelReason}
              placeholder={t('Cancellation reason...', 'ரத்து செய்வதற்கான காரணம்...')}
              placeholderTextColor="#64748B"
              style={[styles.searchInput, { marginTop: 8 }]}
            />
            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 14 }}>
              <Pressable onPress={() => setCancelTarget(null)} style={styles.rangePill}>
                <Text style={styles.rangePillText}>{t('Keep Class', 'ரத்து வேண்டாம்')}</Text>
              </Pressable>
              <Pressable
                disabled={cancelling}
                onPress={() => void handleConfirmCancel()}
                style={[styles.scheduleNewBtn, { backgroundColor: '#DC2626' }]}
              >
                <Text style={styles.scheduleNewText}>
                  {cancelling ? t('Cancelling...', 'ரத்து செய்கிறது...') : t('Confirm Cancel', 'ரத்து செய்')}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 14,
  },
  bannerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#ECFDF5',
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: '#86EFAC',
    paddingHorizontal: 18,
    paddingVertical: 12,
    gap: 12,
  },
  bannerLeft: {
    flex: 1,
  },
  bannerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  bannerTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: '#064E3B',
  },
  bannerSub: {
    fontSize: 13,
    fontWeight: '600',
    color: '#15803D',
  },
  bannerMascot: {
    width: 68,
    height: 68,
  },
  bannerMascotCompact: {
    width: 50,
    height: 50,
  },
  feedbackBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1.5,
  },
  feedbackOk: {
    backgroundColor: '#F0FDF4',
    borderColor: '#86EFAC',
  },
  feedbackErr: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FCA5A5',
  },
  feedbackTxt: {
    fontSize: 13,
    fontWeight: '800',
    flex: 1,
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  kpiCard: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 18,
    borderWidth: 1.5,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  kpiLabel: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#334155',
  },
  kpiValue: {
    fontSize: 22,
    fontWeight: '900',
  },
  controlsBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  scheduleNewBtn: {
    backgroundColor: '#16A34A',
    borderRadius: radii.pill,
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  scheduleNewText: {
    fontSize: 13.5,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  toggleGroup: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderRadius: radii.pill,
    padding: 3,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    gap: 3,
  },
  togglePill: {
    borderRadius: radii.pill,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  togglePillActive: {
    backgroundColor: '#064E3B',
  },
  togglePillText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#334155',
  },
  togglePillTextActive: {
    color: '#FFFFFF',
  },
  rangePill: {
    borderRadius: radii.pill,
    paddingHorizontal: 11,
    paddingVertical: 6,
    backgroundColor: '#FFFFFF',
  },
  rangePillActive: {
    backgroundColor: '#064E3B',
  },
  rangePillText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#334155',
  },
  rangePillTextActive: {
    color: '#FFFFFF',
  },
  filterCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    padding: 12,
    gap: 10,
    zIndex: 30,
  },
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    zIndex: 30,
  },
  filterField: {
    flex: 1,
    minWidth: 145,
    gap: 4,
    position: 'relative',
  },
  filterTitle: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#475569',
  },
  dropdownBtn: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  dropdownBtnTxt: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#0F172A',
  },
  dropdownPop: {
    position: 'absolute',
    top: 56,
    left: 0,
    right: 0,
    maxHeight: 220,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#16A34A',
    paddingVertical: 4,
    zIndex: 90,
    elevation: 8,
  },
  dropdownOpt: {
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  dropdownOptTxt: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#0F172A',
  },
  searchRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  searchInput: {
    flex: 1,
    minWidth: 200,
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 13,
    color: '#0F172A',
  },
  searchSubmitBtn: {
    backgroundColor: '#15803D',
    borderRadius: radii.pill,
    paddingHorizontal: 16,
    paddingVertical: 9,
    justifyContent: 'center',
  },
  searchSubmitTxt: {
    fontSize: 13,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  tableCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    padding: 12,
    gap: 8,
  },
  tableHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#DCFCE7',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 9,
    gap: 6,
  },
  thCell: {
    fontSize: 12,
    fontWeight: '900',
    color: '#064E3B',
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    paddingHorizontal: 10,
    paddingVertical: 10,
    gap: 6,
  },
  tdCell: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#334155',
  },
  tdStrong: {
    fontSize: 13,
    fontWeight: '900',
    color: '#0F172A',
  },
  tdSub: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#64748B',
  },
  teacherCell: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  rowPhoto: {
    width: 30,
    height: 30,
    borderRadius: 15,
  },
  rowInitial: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#DCFCE7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowInitialTxt: {
    fontSize: 11,
    fontWeight: '900',
    color: '#15803D',
  },
  classBadge: {
    backgroundColor: '#EDE9FE',
    borderRadius: radii.pill,
    paddingHorizontal: 8,
    paddingVertical: 3,
    alignSelf: 'flex-start',
  },
  classBadgeTxt: {
    fontSize: 11.5,
    fontWeight: '900',
    color: '#5B21B6',
  },
  statusBadge: {
    borderRadius: radii.pill,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 3,
    alignSelf: 'flex-start',
  },
  statusBadgeTxt: {
    fontSize: 11,
    fontWeight: '900',
  },
  actionBtnRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 5,
  },
  miniBtn: {
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderWidth: 1,
  },
  miniView: { backgroundColor: '#EFF6FF', borderColor: '#BFDBFE' },
  miniViewTxt: { fontSize: 11.5, fontWeight: '800', color: '#1D4ED8' },
  miniEdit: { backgroundColor: '#FEFCE8', borderColor: '#FDE047' },
  miniEditTxt: { fontSize: 11.5, fontWeight: '800', color: '#A16207' },
  miniResched: { backgroundColor: '#F5F3FF', borderColor: '#DDD6FE' },
  miniReschedTxt: { fontSize: 11.5, fontWeight: '800', color: '#6D28D9' },
  miniCancel: { backgroundColor: '#FEF2F2', borderColor: '#FECACA' },
  miniCancelTxt: { fontSize: 11.5, fontWeight: '800', color: '#DC2626' },
  miniDisabled: { opacity: 0.38 },
  mobileRowCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 12,
    gap: 6,
  },
  mobileRowTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  calendarSectionHead: {
    fontSize: 16,
    fontWeight: '900',
    color: '#064E3B',
    marginBottom: 4,
  },
  calDayGroup: {
    gap: 8,
    marginBottom: 10,
  },
  calDateBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#DCFCE7',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  calDateBadgeText: {
    fontSize: 13.5,
    fontWeight: '900',
    color: '#064E3B',
  },
  calDateCount: {
    fontSize: 12,
    fontWeight: '800',
    color: '#15803D',
  },
  calSlotsWrap: {
    gap: 8,
  },
  calSlotCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    padding: 12,
    gap: 5,
  },
  calSlotTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  calTimeText: {
    fontSize: 12.5,
    fontWeight: '900',
    color: '#15803D',
  },
  calSlotTitle: {
    fontSize: 14,
    fontWeight: '900',
    color: '#0F172A',
  },
  calSlotMeta: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  paginationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 8,
  },
  pageBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: '#16A34A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pageBtnTxt: {
    fontSize: 16,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 26,
    gap: 6,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '900',
    color: '#0F172A',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.52)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  modalBox: {
    width: '100%',
    maxWidth: 500,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 2,
    borderColor: '#86EFAC',
    padding: 18,
    gap: 6,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: '#064E3B',
    marginBottom: 4,
  },
  detailLine: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#334155',
  },
  modalSectionHead: {
    fontSize: 14,
    fontWeight: '900',
    color: '#064E3B',
  },
  historyRow: {
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    padding: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  historyAction: {
    fontSize: 11.5,
    fontWeight: '900',
    color: '#15803D',
  },
  historyDetail: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
});
