/// <reference path="../../assets.d.ts" />
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  ImageBackground,
  Modal,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import dinoPeek from '../../assets/dino-peek.webp';
import dinoTeacherLaptop from '../../assets/dino-teacher-laptop.webp';
import dinoTeacherPointing from '../../assets/dino-teacher-pointing.webp';
import jungleBackdrop from '../../assets/jungle-backdrop.webp';
import { useResponsive } from '../../hooks/useResponsive';
import { useLanguage } from '../../theme/LanguageContext';
import { useNavigationHistory, useRegisterBackStep } from '../../theme/NavigationHistoryContext';
import { TeacherSessionUser, useTeacherAuth } from '../../theme/TeacherAuthContext';
import { radii } from '../../theme/tokens';
import { DinoLanguageSwitch } from '../DinoLanguageSwitch';
import { DinoLiveClassroomStage } from '../academy/DinoLiveClassroomStage';
import { DinoTeacherAttendancePanel } from './DinoTeacherAttendancePanel';
import { DinoTeacherQuizzesPanel } from './DinoTeacherQuizzesPanel';
import { DinoTeacherRecordedPanel } from './DinoTeacherRecordedPanel';
import {
  DinoTeacherMyBatchesPanel,
  DinoTeacherMyStudentsPanel,
} from '../courses/DinoTeacherCoursesPanels';

export type TeacherNavKey =
  | 'dashboard'
  | 'batches'
  | 'classes'
  | 'live'
  | 'recorded'
  | 'quizzes'
  | 'attendance'
  | 'students'
  | 'reports'
  | 'profile'
  | 'settings';

export interface TeacherAssignedClassItem {
  id: number;
  code: string;
  title: string;
  tamil_title?: string;
  class_level: number;
  class_label: string;
  subject: string;
  chapter?: string;
  topic: string;
  description?: string;
  board: string;
  language?: string;
  class_type: string;
  status: string;
  display_status?: string;
  is_today?: boolean;
  is_published?: boolean;
  scheduled_at?: string | null;
  end_at?: string | null;
  scheduled_date_ist?: string | null;
  start_time_ist?: string | null;
  end_time_ist?: string | null;
  duration_minutes: number;
  max_participants?: number;
  student_count: number;
  teacher_id?: number | null;
  teacher_code?: string | null;
  teacher_name?: string | null;
  teacher_photo_url?: string | null;
  cancel_reason?: string | null;
  live_classroom_available?: boolean;
  live_classroom_note?: string | null;
  course_id?: number | null;
  batch_id?: number | null;
  is_course_batch_class?: boolean;
  quiz_count?: number;
  ready_quiz_count?: number;
  draft_quiz_count?: number;
  quiz_status_label?: string;
  latest_quiz_id?: number | null;
}

interface TeacherDashboardPayload {
  teacher: TeacherSessionUser;
  stats: {
    total_assigned_classes?: number;
    todays_classes_count: number;
    upcoming_classes_count: number;
    completed_classes_count: number;
    cancelled_classes_count?: number;
    assigned_classes_count: number;
    my_students_count: number;
    attendance_percent: number | null;
  };
  todays_classes: TeacherAssignedClassItem[];
  upcoming_classes: TeacherAssignedClassItem[];
  completed_classes: TeacherAssignedClassItem[];
  notifications: string[];
}

export interface DinoTeacherPortalScreenProps {
  apiUrl: string;
  onRequireTeacherLogin: () => void;
}

function formatShortSchedule(iso?: string | null): string {
  if (!iso) return 'Schedule pending';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return 'Schedule pending';
  return dt.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function getInitials(name?: string | null): string {
  const parts = (name || 'T').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'T';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function buildTeacherMediaUri(apiUrl: string, photoUrl?: string | null): string | null {
  if (!photoUrl) return null;
  if (photoUrl.startsWith('http://') || photoUrl.startsWith('https://')) {
    return photoUrl;
  }
  const cleanBase = apiUrl.replace(/\/+$/, '');
  const cleanPath = photoUrl.startsWith('/') ? photoUrl : `/${photoUrl}`;
  return `${cleanBase}${cleanPath}`;
}

function formatDurationLabel(minutes: number, t: (en: string, ta: string) => string): string {
  if (!minutes || minutes <= 0) return t('45 min', '45 நிமிடம்');
  if (minutes === 60) return t('1 Hour', '1 மணி நேரம்');
  if (minutes % 60 === 0) {
    const hrs = minutes / 60;
    return t(`${hrs} Hours`, `${hrs} மணி நேரம்`);
  }
  return t(`${minutes} min`, `${minutes} நிமிடம்`);
}

function getSubjectVisual(subject: string): { icon: string; bg: string; pillBg: string; pillColor: string } {
  const s = (subject || '').toLowerCase();
  if (s.includes('science') || s.includes('physics') || s.includes('chem') || s.includes('bio')) {
    return { icon: '🧪', bg: '#E0F2FE', pillBg: '#4F46E5', pillColor: '#FFFFFF' };
  }
  if (s.includes('math')) {
    return { icon: '📐', bg: '#FEF3C7', pillBg: '#7C3AED', pillColor: '#FFFFFF' };
  }
  if (s.includes('tamil')) {
    return { icon: '🌺', bg: '#FCE7F3', pillBg: '#DB2777', pillColor: '#FFFFFF' };
  }
  if (s.includes('social') || s.includes('history') || s.includes('geo')) {
    return { icon: '🌍', bg: '#DCFCE7', pillBg: '#0D9488', pillColor: '#FFFFFF' };
  }
  if (s.includes('comp')) {
    return { icon: '💻', bg: '#EDE9FE', pillBg: '#6366F1', pillColor: '#FFFFFF' };
  }
  return { icon: '📚', bg: '#EDE9FE', pillBg: '#6366F1', pillColor: '#FFFFFF' };
}

function getTeacherStatusMeta(
  cls: TeacherAssignedClassItem,
  t: (en: string, ta: string) => string
): { label: string; icon: string; bg: string; border: string; text: string } {
  const st = (cls.status || '').toLowerCase();
  const ds = (cls.display_status || cls.status || 'scheduled').toLowerCase();
  if (st === 'live' || ds === 'live now') {
    return { label: t('LIVE NOW', 'நேரலை'), icon: '🔴', bg: '#FEE2E2', border: '#EF4444', text: '#B91C1C' };
  }
  if (ds === 'cancelled') {
    return { label: t('Cancelled', 'ரத்து செய்யப்பட்டது'), icon: '❌', bg: '#FEE2E2', border: '#FCA5A5', text: '#DC2626' };
  }
  if (ds === 'completed') {
    return { label: t('Completed', 'முடிந்தது'), icon: '✅', bg: '#D1FAE5', border: '#6EE7B7', text: '#047857' };
  }
  if (ds === 'ready_to_start') {
    return { label: t('Ready to Start', 'தொடங்கத் தயார்'), icon: '🔔', bg: '#FEF3C7', border: '#FCD34D', text: '#B45309' };
  }
  if (ds === 'todays_class' || cls.is_today) {
    return { label: t("Today's Class", 'இன்றைய வகுப்பு'), icon: '📅', bg: '#E0F2FE', border: '#7DD3FC', text: '#0369A1' };
  }
  if (ds === 'upcoming') {
    return { label: t('Upcoming', 'வரவிருக்கும்'), icon: '🗓️', bg: '#DCFCE7', border: '#86EFAC', text: '#15803D' };
  }
  return { label: t('Scheduled', 'திட்டமிடப்பட்டது'), icon: '🗓️', bg: '#F3E8FF', border: '#D8B4FE', text: '#7C3AED' };
}

export function DinoTeacherPortalScreen({
  apiUrl,
  onRequireTeacherLogin,
}: DinoTeacherPortalScreenProps) {
  const { width } = useResponsive();
  const { t, mode, setMode } = useLanguage();
  const {
    teacherToken,
    teacher,
    hydrated,
    signOutTeacher,
    updateLocalTeacher,
    handleTeacherUnauthorized,
  } = useTeacherAuth();

  const isDesktop = width >= 960;
  const isCompact = width < 640;

  const [activeSection, setActiveSection] = useState<TeacherNavKey>('dashboard');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [selectedClassDetail, setSelectedClassDetail] =
    useState<TeacherAssignedClassItem | null>(null);
  const [liveRoomClass, setLiveRoomClass] = useState<TeacherAssignedClassItem | null>(null);
  const [rosterModalBatch, setRosterModalBatch] = useState<any | null>(null);
  const [loadingBatchRoster, setLoadingBatchRoster] = useState(false);

  const navHistory = useNavigationHistory();
  useRegisterBackStep(
    activeSection !== 'dashboard' && !liveRoomClass,
    `teacher-section-${activeSection}`,
    () => setActiveSection('dashboard'),
  );

  async function handleOpenBatchStudentsModal(batchId: number) {
    if (!teacherToken) return;
    setLoadingBatchRoster(true);
    try {
      const res = await fetch(`${apiUrl}/teacher/courses/batches/${batchId}/students`, {
        headers: { Authorization: `Bearer ${teacherToken}` },
      });
      if (res.ok) {
        setRosterModalBatch(await res.json());
      }
    } finally {
      setLoadingBatchRoster(false);
    }
  }

  const [loadingDash, setLoadingDash] = useState(false);
  const [dashError, setDashError] = useState<string | null>(null);
  const [dashboard, setDashboard] = useState<TeacherDashboardPayload | null>(null);
  const [classesCatalog, setClassesCatalog] = useState<TeacherAssignedClassItem[]>([]);
  const [loadingClasses, setLoadingClasses] = useState(false);
  const [filterClassLevel, setFilterClassLevel] = useState<number | null>(null);
  const [filterSubject, setFilterSubject] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [classSearch, setClassSearch] = useState('');
  const [openFilterMenu, setOpenFilterMenu] = useState<'class' | 'subject' | 'status' | null>(null);
  const [quizPrefillClassId, setQuizPrefillClassId] = useState<number | null>(null);

  // Profile form states
  const [editFullName, setEditFullName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editBio, setEditBio] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileFeedback, setProfileFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (hydrated && !teacherToken) {
      onRequireTeacherLogin();
    }
  }, [hydrated, teacherToken, onRequireTeacherLogin]);

  const fetchClassesCatalog = useCallback(
    async (tok: string) => {
      setLoadingClasses(true);
      try {
        const res = await fetch(`${apiUrl}/teacher/classes`, {
          headers: { Authorization: `Bearer ${tok}` },
        });
        if (res.ok) {
          const body = await res.json().catch(() => null);
          if (body) {
            const combined: TeacherAssignedClassItem[] = [
              ...(body.assigned_classes || []),
              ...(body.completed_classes || []),
            ];
            setClassesCatalog(combined);
          }
        }
      } catch {
        // fallback to dashboard arrays cleanly
      } finally {
        setLoadingClasses(false);
      }
    },
    [apiUrl]
  );

  const fetchDashboard = useCallback(
    async (tok: string) => {
      setLoadingDash(true);
      setDashError(null);
      try {
        const res = await fetch(`${apiUrl}/teacher/dashboard`, {
          headers: { Authorization: `Bearer ${tok}` },
        });
        if (res.status === 401 || res.status === 403) {
          handleTeacherUnauthorized(
            t(
              'Your Teacher Portal session expired. Please sign in again.',
              'உங்கள் ஆசிரியர் தள அமர்வு முடிந்தது. மீண்டும் உள்நுழையவும்.'
            )
          );
          onRequireTeacherLogin();
          return;
        }
        const body = await res.json().catch(() => null);
        if (!res.ok || !body) {
          setDashError(
            body?.error?.message ||
              body?.detail ||
              t('Failed to load dashboard data.', 'டாஷ்போர்டு தகவலை ஏற்ற முடியவில்லை.')
          );
          return;
        }
        const parsed = body as TeacherDashboardPayload;
        setDashboard(parsed);
        updateLocalTeacher(parsed.teacher);
        setEditFullName(parsed.teacher.full_name || '');
        setEditPhone(parsed.teacher.phone_number || '');
        setEditBio(parsed.teacher.bio || '');
        void fetchClassesCatalog(tok);
      } catch {
        setDashError(
          t(
            'Unable to connect to DinoSpeak backend.',
            'DinoSpeak சேவையகத்துடன் இணைக்க முடியவில்லை.'
          )
        );
      } finally {
        setLoadingDash(false);
      }
    },
    [apiUrl, fetchClassesCatalog, handleTeacherUnauthorized, onRequireTeacherLogin, t, updateLocalTeacher]
  );

  useEffect(() => {
    if (hydrated && teacherToken) {
      void fetchDashboard(teacherToken);
    }
  }, [hydrated, teacherToken, fetchDashboard]);

  useEffect(() => {
    if (teacher) {
      setEditFullName(teacher.full_name || '');
      setEditPhone(teacher.phone_number || '');
      setEditBio(teacher.bio || '');
    }
  }, [teacher]);

  const navItems: {
    id: TeacherNavKey;
    icon: string;
    label: string;
  }[] = [
    { id: 'dashboard', icon: '🏠', label: t('Dashboard', 'முகப்பு') },
    { id: 'batches', icon: '🧩', label: t('My Batches', 'என் குழுக்கள்') },
    { id: 'classes', icon: '📅', label: t('My Classes', 'என் வகுப்புகள்') },
    { id: 'live', icon: '📡', label: t('Live Classes', 'நேரலை வகுப்புகள்') },
    { id: 'recorded', icon: '▶️', label: t('Recorded Classes', 'பதிவு வகுப்புகள்') },
    {
      id: 'quizzes',
      icon: '❓',
      label: t('Homework & Quizzes', 'வீட்டுப்பாடம் & வினாடி வினா'),
    },
    { id: 'attendance', icon: '📋', label: t('Attendance', 'வருகைப் பதிவு') },
    { id: 'students', icon: '👥', label: t('My Students', 'என் மாணவர்கள்') },
    { id: 'reports', icon: '📊', label: t('Reports', 'அறிக்கைகள்') },
    { id: 'profile', icon: '👤', label: t('Profile', 'சுயவிவரம்') },
    { id: 'settings', icon: '⚙️', label: t('Settings', 'அமைப்புகள்') },
  ];

  function handleSelectNav(next: TeacherNavKey) {
    setActiveSection(next);
    setDrawerOpen(false);
    setNotifOpen(false);
  }

  async function handleLogout() {
    setDrawerOpen(false);
    await signOutTeacher(apiUrl);
    onRequireTeacherLogin();
  }

  async function handleSaveProfile() {
    if (!teacherToken || savingProfile) return;
    setSavingProfile(true);
    setProfileFeedback(null);
    try {
      const res = await fetch(`${apiUrl}/teacher/profile`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${teacherToken}`,
        },
        body: JSON.stringify({
          full_name: editFullName.trim(),
          phone_number: editPhone.trim() || null,
          bio: editBio.trim(),
          preferred_language: mode,
        }),
      });
      if (res.status === 401 || res.status === 403) {
        handleTeacherUnauthorized();
        onRequireTeacherLogin();
        return;
      }
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        setProfileFeedback(
          body?.error?.message ||
            body?.detail ||
            t('Could not update profile.', 'சுயவிவரத்தைப் புதுப்பிக்க முடியவில்லை.')
        );
        return;
      }
      updateLocalTeacher(body as TeacherSessionUser);
      setDashboard((prev) => (prev ? { ...prev, teacher: body } : prev));
      setProfileFeedback(
        t('Profile updated cleanly!', 'சுயவிவரம் வெற்றிகரமாக புதுப்பிக்கப்பட்டது!')
      );
    } finally {
      setSavingProfile(false);
    }
  }

  if (!hydrated || !teacherToken) {
    return (
      <View style={styles.loadingScreen}>
        <ActivityIndicator size="large" color="#16A34A" />
        <Text style={styles.loadingText}>
          {t('Loading Teacher Portal...', 'ஆசிரியர் தளம் ஏற்றப்படுகிறது...')}
        </Text>
      </View>
    );
  }

  const profile = dashboard?.teacher ?? teacher;
  const stats = dashboard?.stats ?? {
    todays_classes_count: 0,
    upcoming_classes_count: 0,
    completed_classes_count: 0,
    assigned_classes_count: 0,
    my_students_count: 0,
    attendance_percent: null,
  };
  const todaysList = dashboard?.todays_classes ?? [];
  const upcomingList = dashboard?.upcoming_classes ?? [];
  const completedList = dashboard?.completed_classes ?? [];
  const combinedFallback = [...todaysList, ...upcomingList, ...completedList];
  const mergedAssignedList = classesCatalog.length > 0 ? classesCatalog : combinedFallback;
  const cancelledCount =
    stats.cancelled_classes_count ??
    mergedAssignedList.filter((c) => (c.display_status || c.status) === 'cancelled').length;
  const totalAssignedCount = stats.total_assigned_classes ?? mergedAssignedList.length;
  const availableClassLevels = Array.from(
    new Set(mergedAssignedList.map((c) => c.class_level))
  ).sort((a, b) => a - b);
  const availableSubjects = Array.from(
    new Set(mergedAssignedList.map((c) => c.subject).filter(Boolean))
  ).sort();
  const filteredAssignedClasses = mergedAssignedList.filter((cls) => {
    if (filterClassLevel !== null && cls.class_level !== filterClassLevel) return false;
    if (filterSubject !== 'all' && cls.subject !== filterSubject) return false;
    const ds = (cls.display_status || cls.status || '').toLowerCase();
    if (filterStatus === 'today' && !cls.is_today && ds !== 'todays_class' && ds !== 'ready_to_start') {
      return false;
    }
    if (filterStatus === 'upcoming' && ds !== 'upcoming' && ds !== 'scheduled') return false;
    if (filterStatus === 'completed' && ds !== 'completed') return false;
    if (filterStatus === 'cancelled' && ds !== 'cancelled') return false;
    if (classSearch.trim()) {
      const q = classSearch.trim().toLowerCase();
      const hay = `${cls.title} ${cls.subject} ${cls.chapter || ''} ${cls.topic || ''} ${cls.board || ''} ${cls.class_label || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const teacherName = profile?.full_name || 'Teacher';
  const teacherPhotoUri = buildTeacherMediaUri(apiUrl, profile?.photo_url);
  const teacherCodeLabel = profile?.teacher_code || (profile?.id ? `TEA${String(profile.id).padStart(3, '0')}` : '');
  const assignedClassLevels = Array.from(
    new Set(classesCatalog.map((c) => c.class_level).filter((lv) => lv >= 1 && lv <= 12))
  ).sort((a, b) => a - b);
  const assignedCountLabel =
    stats.assigned_classes_count > 0
      ? `${stats.assigned_classes_count} ${t('Assigned Classes', 'ஒதுக்கப்பட்ட வகுப்புகள்')}`
      : t('No classes assigned yet', 'வகுப்புகள் இன்னும் ஒதுக்கப்படவில்லை');

  const attendanceValue =
    stats.attendance_percent !== null && stats.attendance_percent !== undefined
      ? `${stats.attendance_percent}%`
      : t('N/A', 'இல்லை');

  const currentNavLabel =
    navItems.find((n) => n.id === activeSection)?.label ||
    t('Teacher Dashboard', 'ஆசிரியர் முகப்பு');

  return (
    <ImageBackground
      source={jungleBackdrop}
      resizeMode="cover"
      style={styles.outerBg}
      imageStyle={styles.outerBgImg}
    >
      <SafeAreaView style={styles.safeArea}>
        <View style={[styles.shellContainer, isDesktop && styles.shellRow]}>
          {/* DESKTOP DARK GREEN SIDEBAR (Reference Image 2) */}
          {isDesktop ? (
            <View style={styles.sidebarCard}>
              <View style={styles.sidebarBrand}>
                <Image
                  source={dinoPeek}
                  style={styles.sidebarLogo}
                  resizeMode="cover"
                  accessibilityLabel="DinoSpeak Teacher Portal"
                />
                <View>
                  <View style={styles.sidebarWordRow}>
                    <Text style={styles.sidebarDino}>Dino</Text>
                    <Text style={styles.sidebarSpeak}>Speak</Text>
                  </View>
                  <View style={styles.sidebarRolePill}>
                    <Text style={styles.sidebarRoleText}>
                      {t('Teacher Portal', 'ஆசிரியர் தளம்')}
                    </Text>
                  </View>
                </View>
              </View>

              <ScrollView
                style={styles.sidebarNavScroll}
                contentContainerStyle={styles.sidebarNavList}
                showsVerticalScrollIndicator={false}
              >
                {navItems.map((item) => {
                  const active = activeSection === item.id;
                  return (
                    <Pressable
                      key={item.id}
                      accessibilityRole="button"
                      onPress={() => handleSelectNav(item.id)}
                      style={[
                        styles.sidebarNavItem,
                        active && styles.sidebarNavItemActive,
                      ]}
                    >
                      <Text style={styles.sidebarNavIcon}>{item.icon}</Text>
                      <Text
                        style={[
                          styles.sidebarNavText,
                          active && styles.sidebarNavTextActive,
                        ]}
                        numberOfLines={1}
                      >
                        {item.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('Logout', 'வெளியேறு')}
                onPress={() => void handleLogout()}
                style={styles.sidebarLogoutBtn}
              >
                <Text style={styles.sidebarLogoutText}>
                  🚪 {t('Logout', 'வெளியேறு')}
                </Text>
              </Pressable>
            </View>
          ) : null}

          {/* MAIN WORKSPACE PANEL */}
          <View style={styles.mainCanvas}>
            {/* TOP HEADER BAR */}
            <View style={styles.topHeaderBar}>
              <View style={styles.headerLeft}>
                {!isDesktop ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t('Open menu', 'பட்டியலைத் திற')}
                    onPress={() => setDrawerOpen(true)}
                    style={styles.hamburgerBtn}
                  >
                    <Text style={styles.hamburgerIcon}>☰</Text>
                  </Pressable>
                ) : null}

                {!isDesktop ? (
                  <View style={styles.mobileHeaderBrand}>
                    <Image
                      source={dinoPeek}
                      style={styles.mobileHeaderAvatar}
                      resizeMode="cover"
                    />
                    <View>
                      <Text style={styles.mobileHeaderSection} numberOfLines={1}>
                        {activeSection === 'dashboard'
                          ? t('DinoSpeak Teacher', 'DinoSpeak ஆசிரியர்')
                          : currentNavLabel}
                      </Text>
                    </View>
                  </View>
                ) : (
                  <View>
                    <Text style={styles.desktopHeaderTitle}>
                      {activeSection === 'dashboard'
                        ? t('Teacher Dashboard', 'ஆசிரியர் டாஷ்போர்டு')
                        : currentNavLabel}
                    </Text>
                    <Text style={styles.desktopHeaderSub}>
                      {t('Learn • Practice • Play', 'கற்றல் • பயிற்சி • விளையாட்டு')}
                    </Text>
                  </View>
                )}
              </View>

              <View style={styles.headerRight}>
                <DinoLanguageSwitch variant="header" />

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('Notifications', 'அறிவிப்புகள்')}
                  onPress={() => setNotifOpen((prev) => !prev)}
                  style={styles.iconCircleBtn}
                >
                  <Text style={styles.iconEmoji}>🔔</Text>
                  {(dashboard?.notifications?.length ?? 0) > 0 ? (
                    <View style={styles.notifDot} />
                  ) : null}
                </Pressable>

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('Teacher profile', 'ஆசிரியர் சுயவிவரம்')}
                  onPress={() => handleSelectNav('profile')}
                  style={styles.headerProfileChip}
                >
                  {teacherPhotoUri ? (
                    <Image
                      source={{ uri: teacherPhotoUri }}
                      style={styles.headerAvatarImg}
                      resizeMode="cover"
                    />
                  ) : (
                    <View style={styles.avatarCircleSmall}>
                      <Text style={styles.avatarInitialsSmall}>
                        {getInitials(teacherName)}
                      </Text>
                    </View>
                  )}
                </Pressable>
              </View>
            </View>

            {/* NOTIFICATIONS POPOVER */}
            {notifOpen ? (
              <View style={styles.notifDropdown}>
                <View style={styles.notifHeader}>
                  <Text style={styles.notifTitle}>
                    🔔 {t('Notifications', 'அறிவிப்புகள்')}
                  </Text>
                  <Pressable onPress={() => setNotifOpen(false)}>
                    <Text style={styles.notifClose}>✕</Text>
                  </Pressable>
                </View>
                {dashboard?.notifications && dashboard.notifications.length > 0 ? (
                  dashboard.notifications.map((msg, idx) => (
                    <Text key={idx} style={styles.notifItem}>
                      • {msg}
                    </Text>
                  ))
                ) : (
                  <Text style={styles.notifEmpty}>
                    {t(
                      'No new notifications yet.',
                      'புதிய அறிவிப்புகள் எதுவும் இல்லை.'
                    )}
                  </Text>
                )}
              </View>
            ) : null}

            {dashError ? (
              <View style={styles.errorBanner}>
                <Text style={styles.errorText}>{dashError}</Text>
              </View>
            ) : null}

            {/* MAIN CONTENT SCROLL */}
            <ScrollView
              style={styles.bodyScroll}
              contentContainerStyle={styles.bodyContent}
              showsVerticalScrollIndicator={false}
            >
              {loadingDash && !dashboard ? (
                <View style={styles.centerLoad}>
                  <ActivityIndicator size="large" color="#16A34A" />
                </View>
              ) : activeSection === 'dashboard' ? (
                <>
                  {/* HERO ROW: Welcome Banner + Teacher Profile Card */}
                  <View style={[styles.heroRow, isDesktop && styles.heroRowDesktop]}>
                    <View style={[styles.welcomeCard, isDesktop && styles.welcomeCardFlex]}>
                      <Image
                        source={dinoTeacherPointing}
                        style={[
                          styles.welcomeMascot,
                          isCompact && styles.welcomeMascotCompact,
                        ]}
                        resizeMode="contain"
                        accessibilityLabel="Teacher Dino mascot"
                      />
                      <View style={styles.welcomeCopy}>
                        <Text style={[styles.welcomeHeading, isCompact && styles.welcomeHeadingCompact]}>
                          {t(`Welcome, ${teacherName}! 👋`, `வணக்கம், ${teacherName}! 👋`)}
                        </Text>
                        <View style={styles.subjectBadgePill}>
                          <Text style={styles.subjectBadgeText}>
                            {teacherCodeLabel ? `🎓 ${teacherCodeLabel}` : t('DinoSpeak Educator', 'டைனோஸ்பீக் ஆசிரியர்')}
                          </Text>
                        </View>
                        <Text style={styles.welcomeSub}>
                          {t(
                            "Let's make learning joyful and engaging for our students! 🌱",
                            'நமது மாணவர்களுக்குக் கற்றலை இனிமையாகவும் பயனுள்ளதாகவும் மாற்றுவோம்! 🌱'
                          )}
                        </Text>
                      </View>
                    </View>

                    <View style={[styles.profileSummaryCard, isDesktop && styles.profileSummaryFlex]}>
                      <View style={styles.profileSummaryTop}>
                        {teacherPhotoUri ? (
                          <Image
                            source={{ uri: teacherPhotoUri }}
                            style={styles.avatarPhotoLarge}
                            resizeMode="cover"
                          />
                        ) : (
                          <View style={styles.avatarCircleLarge}>
                            <Text style={styles.avatarInitialsLarge}>
                              {getInitials(teacherName)}
                            </Text>
                          </View>
                        )}
                        <View style={styles.profileMetaCol}>
                          <Text style={styles.profileCardName} numberOfLines={1}>
                            {teacherName} {teacherCodeLabel ? `(${teacherCodeLabel})` : ''}
                          </Text>
                          <Text style={styles.profileCardLine} numberOfLines={1}>
                            ✉️ {profile?.email || '—'}
                          </Text>
                          <Text style={styles.profileCardLine} numberOfLines={1}>
                            🪪 @{profile?.username || 'teacher'}
                          </Text>
                          <Text style={styles.profileCardLine} numberOfLines={1}>
                            📞 {profile?.phone_number || '—'}
                          </Text>
                          <Text style={styles.profileCardLine} numberOfLines={1}>
                            📚 {assignedCountLabel}
                          </Text>
                        </View>
                      </View>
                    </View>
                  </View>

                  {/* 5 PASTEL STATISTICS CARDS (Real Database Data Only) */}
                  <View style={styles.statsGrid}>
                    {[
                      {
                        id: 'today',
                        label: t("Today's Classes", 'இன்றைய வகுப்புகள்'),
                        val: String(stats.todays_classes_count),
                        icon: '📅',
                        bg: '#F3E8FF',
                        border: '#D8B4FE',
                        iconBg: '#7C3AED',
                      },
                      {
                        id: 'upcoming',
                        label: t('Upcoming Classes', 'வரவிருக்கும் வகுப்புகள்'),
                        val: String(stats.upcoming_classes_count),
                        icon: '▶️',
                        bg: '#E0F2FE',
                        border: '#7DD3FC',
                        iconBg: '#0284C7',
                      },
                      {
                        id: 'completed',
                        label: t('Completed Classes', 'முடிந்த வகுப்புகள்'),
                        val: String(stats.completed_classes_count),
                        icon: '🏅',
                        bg: '#DCFCE7',
                        border: '#86EFAC',
                        iconBg: '#16A34A',
                      },
                      {
                        id: 'students',
                        label: t('My Students', 'என் மாணவர்கள்'),
                        val: String(stats.my_students_count),
                        icon: '👥',
                        bg: '#FEF3C7',
                        border: '#FCD34D',
                        iconBg: '#D97706',
                      },
                      {
                        id: 'attendance',
                        label: t('Attendance Summary', 'வருகைச் சுருக்கம்'),
                        val: attendanceValue,
                        icon: '✅',
                        bg: '#FCE7F3',
                        border: '#F9A8D4',
                        iconBg: '#DB2777',
                      },
                    ].map((st) => (
                      <View
                        key={st.id}
                        style={[
                          styles.statCard,
                          {
                            backgroundColor: st.bg,
                            borderColor: st.border,
                            minWidth: isCompact ? '47%' : 155,
                          },
                        ]}
                      >
                        <View style={[styles.statIconWrap, { backgroundColor: st.iconBg }]}>
                          <Text style={styles.statIconEmoji}>{st.icon}</Text>
                        </View>
                        <View style={styles.statTextWrap}>
                          <Text style={styles.statLabel} numberOfLines={2}>
                            {st.label}
                          </Text>
                          <Text style={styles.statValue}>{st.val}</Text>
                        </View>
                      </View>
                    ))}
                  </View>

                  {/* MIDDLE TWO-COLUMN: Today's Classes & Upcoming Classes */}
                  <View style={[styles.twoColRow, isDesktop && styles.twoColRowDesktop]}>
                    {/* Today's Classes Card */}
                    <View style={[styles.sectionCard, isDesktop && styles.sectionCardHalf]}>
                      <View style={styles.sectionCardHead}>
                        <Text style={styles.sectionCardTitle}>
                          📅 {t("Today's Classes", 'இன்றைய வகுப்புகள்')}
                        </Text>
                        <Pressable onPress={() => handleSelectNav('classes')}>
                          <Text style={styles.viewAllLink}>
                            {t('View All →', 'அனைத்தும் →')}
                          </Text>
                        </Pressable>
                      </View>

                      {todaysList.length > 0 ? (
                        todaysList.map((cls) => {
                          const stMeta = getTeacherStatusMeta(cls, t);
                          return (
                            <View key={cls.id} style={styles.classItemRow}>
                              <View style={styles.classBookBadge}>
                                <Text style={styles.classBookIcon}>📚</Text>
                              </View>
                              <View style={styles.classItemInfo}>
                                <View style={[styles.classStatusPill, { backgroundColor: stMeta.bg, borderColor: stMeta.border, borderWidth: 1 }]}>
                                  <Text style={[styles.classStatusText, { color: stMeta.text }]}>
                                    {stMeta.icon} {stMeta.label}
                                  </Text>
                                </View>
                                <Text style={styles.classItemTitle} numberOfLines={1}>
                                  {cls.subject} — {cls.chapter || cls.topic || cls.title}
                                </Text>
                                <Text style={styles.classItemMeta}>
                                  {cls.class_label} • {cls.scheduled_date_ist || formatShortSchedule(cls.scheduled_at)} • {cls.start_time_ist || ''}
                                  {cls.end_time_ist ? ` – ${cls.end_time_ist}` : ''}
                                </Text>
                              </View>
                              <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
                                {cls.live_classroom_available ? (
                                  <Pressable
                                    onPress={() => {
                                      setLiveRoomClass(cls);
                                      setActiveSection('live');
                                    }}
                                    style={[
                                      styles.detailsBtn,
                                      { backgroundColor: cls.status === 'live' ? '#DC2626' : '#16A34A' },
                                    ]}
                                  >
                                    <Text style={[styles.detailsBtnText, { color: '#FFFFFF' }]}>
                                      {cls.status === 'live' ? '🔴 Live' : `▶ ${t('Start', 'தொடங்கு')}`}
                                    </Text>
                                  </Pressable>
                                ) : null}
                                <Pressable
                                  onPress={() => setSelectedClassDetail(cls)}
                                  style={styles.detailsBtn}
                                >
                                  <Text style={styles.detailsBtnText}>
                                    {t('View Details', 'விவரம்')}
                                  </Text>
                                </Pressable>
                              </View>
                            </View>
                          );
                        })
                      ) : (
                        <View style={styles.emptyBox}>
                          <Text style={styles.emptyEmoji}>🌿</Text>
                          <Text style={styles.emptyTitle}>
                            {t('No classes assigned yet', 'இன்னும் வகுப்புகள் ஒதுக்கப்படவில்லை')}
                          </Text>
                          <Text style={styles.emptySub}>
                            {t(
                              'Classes assigned by the DinoSpeak Admin will appear here.',
                              'DinoSpeak நிர்வாகி ஒதுக்கும் வகுப்புகள் இங்கே தோன்றும்.'
                            )}
                          </Text>
                        </View>
                      )}
                    </View>

                    {/* Upcoming Classes Card */}
                    <View style={[styles.sectionCard, isDesktop && styles.sectionCardHalf]}>
                      <View style={styles.sectionCardHead}>
                        <Text style={styles.sectionCardTitle}>
                          🗓️ {t('Upcoming Classes', 'வரவிருக்கும் வகுப்புகள்')}
                        </Text>
                        <Pressable onPress={() => handleSelectNav('classes')}>
                          <Text style={styles.viewAllLink}>
                            {t('View All →', 'அனைத்தும் →')}
                          </Text>
                        </Pressable>
                      </View>

                      {upcomingList.length > 0 ? (
                        upcomingList.map((cls) => {
                          const stMeta = getTeacherStatusMeta(cls, t);
                          return (
                            <View key={cls.id} style={styles.classItemRow}>
                              <View style={styles.classBookBadge}>
                                <Text style={styles.classBookIcon}>📖</Text>
                              </View>
                              <View style={styles.classItemInfo}>
                                <View style={[styles.classStatusPill, { backgroundColor: stMeta.bg, borderColor: stMeta.border, borderWidth: 1 }]}>
                                  <Text style={[styles.classStatusText, { color: stMeta.text }]}>
                                    {stMeta.icon} {stMeta.label}
                                  </Text>
                                </View>
                                <Text style={styles.classItemTitle} numberOfLines={1}>
                                  {cls.subject} — {cls.chapter || cls.topic || cls.title}
                                </Text>
                                <Text style={styles.classItemMeta}>
                                  {cls.class_label} • {cls.scheduled_date_ist || formatShortSchedule(cls.scheduled_at)} • {cls.start_time_ist || ''}
                                  {cls.end_time_ist ? ` – ${cls.end_time_ist}` : ''}
                                </Text>
                              </View>
                              <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
                                {cls.live_classroom_available ? (
                                  <Pressable
                                    onPress={() => {
                                      setLiveRoomClass(cls);
                                      setActiveSection('live');
                                    }}
                                    style={[
                                      styles.detailsBtn,
                                      { backgroundColor: cls.status === 'live' ? '#DC2626' : '#16A34A' },
                                    ]}
                                  >
                                    <Text style={[styles.detailsBtnText, { color: '#FFFFFF' }]}>
                                      {cls.status === 'live' ? '🔴 Live' : `▶ ${t('Start', 'தொடங்கு')}`}
                                    </Text>
                                  </Pressable>
                                ) : null}
                                <Pressable
                                  onPress={() => setSelectedClassDetail(cls)}
                                  style={styles.detailsBtn}
                                >
                                  <Text style={styles.detailsBtnText}>
                                    {t('View Details', 'விவரம்')}
                                  </Text>
                                </Pressable>
                              </View>
                            </View>
                          );
                        })
                      ) : (
                        <View style={styles.emptyBox}>
                          <Text style={styles.emptyEmoji}>📆</Text>
                          <Text style={styles.emptyTitle}>
                            {t('No upcoming classes', 'வரவிருக்கும் வகுப்புகள் இல்லை')}
                          </Text>
                          <Text style={styles.emptySub}>
                            {t(
                              'Upcoming scheduled classes will appear once assigned.',
                              'வகுப்புகள் திட்டமிடப்பட்டவுடன் இங்கே காண்பிக்கப்படும்.'
                            )}
                          </Text>
                        </View>
                      )}
                    </View>
                  </View>

                  {/* BOTTOM QUICK-ACTION CARDS + TEACHER DINO WITH LAPTOP */}
                  <View style={styles.quickRowWrap}>
                    <View style={styles.quickGrid}>
                      {[
                        {
                          id: 'live' as TeacherNavKey,
                          label: t('Live Classes', 'நேரலை வகுப்புகள்'),
                          icon: '📡',
                          bg: '#DCFCE7',
                          border: '#86EFAC',
                          color: '#16A34A',
                        },
                        {
                          id: 'recorded' as TeacherNavKey,
                          label: t('Recorded Classes', 'பதிவு வகுப்புகள்'),
                          icon: '▶️',
                          bg: '#E0F2FE',
                          border: '#7DD3FC',
                          color: '#0284C7',
                        },
                        {
                          id: 'quizzes' as TeacherNavKey,
                          label: t('Create Quiz', 'வினாடி வினா'),
                          icon: '📝',
                          bg: '#FEF3C7',
                          border: '#FCD34D',
                          color: '#D97706',
                        },
                        {
                          id: 'attendance' as TeacherNavKey,
                          label: t('Attendance', 'வருகைப் பதிவு'),
                          icon: '📋',
                          bg: '#F3E8FF',
                          border: '#D8B4FE',
                          color: '#7C3AED',
                        },
                        {
                          id: 'reports' as TeacherNavKey,
                          label: t('Reports', 'அறிக்கைகள்'),
                          icon: '📊',
                          bg: '#FFE4E6',
                          border: '#FDA4AF',
                          color: '#E11D48',
                        },
                      ].map((qa) => (
                        <Pressable
                          key={qa.id}
                          accessibilityRole="button"
                          onPress={() => handleSelectNav(qa.id)}
                          style={({ pressed }) => [
                            styles.quickCard,
                            {
                              backgroundColor: qa.bg,
                              borderColor: qa.border,
                              minWidth: isCompact ? '46%' : 122,
                            },
                            pressed && { opacity: 0.88 },
                          ]}
                        >
                          <View style={[styles.quickIconCircle, { borderColor: qa.border }]}>
                            <Text style={styles.quickIconEmoji}>{qa.icon}</Text>
                          </View>
                          <Text style={[styles.quickLabel, { color: qa.color }]}>
                            {qa.label}
                          </Text>
                        </Pressable>
                      ))}
                    </View>

                    {!isCompact ? (
                      <Image
                        source={dinoTeacherLaptop}
                        style={styles.cornerLaptopMascot}
                        resizeMode="contain"
                        accessibilityLabel="Teacher Dino with laptop"
                      />
                    ) : null}
                  </View>
                </>
              ) : (activeSection === 'classes' || activeSection === 'live') && liveRoomClass ? (
                <DinoLiveClassroomStage
                  apiUrl={apiUrl}
                  token={teacherToken}
                  role="teacher"
                  classId={liveRoomClass.id}
                  classTitle={liveRoomClass.title}
                  classLevel={liveRoomClass.class_level}
                  classLabel={liveRoomClass.class_label}
                  isCourseBatchClass={liveRoomClass.is_course_batch_class}
                  subject={liveRoomClass.subject}
                  board={liveRoomClass.board}
                  chapter={liveRoomClass.chapter}
                  topic={liveRoomClass.topic}
                  descriptionText={liveRoomClass.description}
                  teacherName={teacherName}
                  teacherPhotoUrl={profile?.photo_url}
                  scheduledDateIst={liveRoomClass.scheduled_date_ist || ''}
                  startTimeIst={liveRoomClass.start_time_ist || ''}
                  endTimeIst={liveRoomClass.end_time_ist || ''}
                  durationMinutes={liveRoomClass.duration_minutes}
                  maxParticipants={
                    liveRoomClass.is_course_batch_class && liveRoomClass.student_count > 0
                      ? liveRoomClass.student_count
                      : (liveRoomClass.max_participants ?? 12)
                  }
                  initialStatus={liveRoomClass.status}
                  onSessionExpired={() => {
                    handleTeacherUnauthorized();
                    onRequireTeacherLogin();
                  }}
                  onGoBackWithoutEnding={() => {
                    setLiveRoomClass(null);
                    setActiveSection('classes');
                  }}
                  onExitClassroom={(endedNormally) => {
                    setLiveRoomClass(null);
                    if (endedNormally) setActiveSection('classes');
                    void fetchDashboard(teacherToken);
                  }}
                />
              ) : activeSection === 'classes' || activeSection === 'live' ? (
                /* MY ASSIGNED CLASSES VIEW (Step 4 Reference Image 2) */
                <View style={styles.assignedWrapper}>
                  {/* WOODEN SIGN BANNER + ORIGINAL DINOSPEAK TEACHER MASCOT */}
                  <View style={styles.assignedHeroBanner}>
                    <Image
                      source={dinoTeacherPointing}
                      style={[
                        styles.assignedHeroMascot,
                        isCompact && styles.assignedHeroMascotCompact,
                      ]}
                      resizeMode="contain"
                      accessibilityLabel="DinoSpeak Teacher Mascot"
                    />
                    <View style={styles.woodenSignPlaque}>
                      <Text style={styles.woodenSignText}>
                        {activeSection === 'live'
                          ? t('Live Classes Schedule', 'நேரலை வகுப்பு அட்டவணை')
                          : t('My Assigned Classes', 'என் ஒதுக்கப்பட்ட வகுப்புகள்')}
                      </Text>
                    </View>
                    {!isCompact ? (
                      <Pressable
                        onPress={() => void (teacherToken && fetchDashboard(teacherToken))}
                        style={styles.refreshChipBtn}
                      >
                        <Text style={styles.refreshChipText}>
                          🔄 {t('Refresh', 'புதுப்பி')}
                        </Text>
                      </Pressable>
                    ) : null}
                  </View>

                  {/* 5 KPI CARDS ROW (Reference Image 2) */}
                  <View style={styles.statsGrid}>
                    {[
                      {
                        id: 'total',
                        label: t('Total Assigned Classes', 'மொத்த ஒதுக்கப்பட்ட வகுப்புகள்'),
                        val: String(totalAssignedCount),
                        icon: '📚',
                        bg: '#F3E8FF',
                        border: '#D8B4FE',
                        color: '#6D28D9',
                      },
                      {
                        id: 'today',
                        label: t("Today's Classes", 'இன்றைய வகுப்புகள்'),
                        val: String(stats.todays_classes_count),
                        icon: '📅',
                        bg: '#FEF3C7',
                        border: '#FCD34D',
                        color: '#B45309',
                      },
                      {
                        id: 'upcoming',
                        label: t('Upcoming Classes', 'வரவிருக்கும் வகுப்புகள்'),
                        val: String(stats.upcoming_classes_count),
                        icon: '🗓️',
                        bg: '#E0F2FE',
                        border: '#7DD3FC',
                        color: '#0369A1',
                      },
                      {
                        id: 'completed',
                        label: t('Completed Classes', 'முடிந்த வகுப்புகள்'),
                        val: String(stats.completed_classes_count),
                        icon: '✅',
                        bg: '#DCFCE7',
                        border: '#86EFAC',
                        color: '#15803D',
                      },
                      {
                        id: 'cancelled',
                        label: t('Cancelled Classes', 'ரத்து செய்யப்பட்ட வகுப்புகள்'),
                        val: String(cancelledCount),
                        icon: '❌',
                        bg: '#FFE4E6',
                        border: '#FDA4AF',
                        color: '#DC2626',
                      },
                    ].map((st) => (
                      <View
                        key={st.id}
                        style={[
                          styles.statCard,
                          {
                            backgroundColor: st.bg,
                            borderColor: st.border,
                            minWidth: isCompact ? '47%' : 155,
                          },
                        ]}
                      >
                        <Text style={{ fontSize: 22 }}>{st.icon}</Text>
                        <View style={styles.statTextWrap}>
                          <Text style={styles.statLabel} numberOfLines={2}>
                            {st.label}
                          </Text>
                          <Text style={[styles.statValue, { color: st.color }]}>{st.val}</Text>
                        </View>
                      </View>
                    ))}
                  </View>

                  {/* FILTER BAR & ASSIGNED CLASSES LIST CARD */}
                  <View style={styles.sectionCard}>
                    <View style={styles.assignedFilterBar}>
                      <Text style={styles.sectionCardTitle}>
                        📅 {t('Assigned Classes', 'ஒதுக்கப்பட்ட வகுப்புகள்')} ({filteredAssignedClasses.length})
                      </Text>

                      <View style={styles.filterControlsRow}>
                        {/* Class dropdown pill */}
                        <View style={{ position: 'relative' }}>
                          <Pressable
                            onPress={() =>
                              setOpenFilterMenu((prev) => (prev === 'class' ? null : 'class'))
                            }
                            style={styles.filterDropdownBtn}
                          >
                            <Text style={styles.filterDropdownText}>
                              {filterClassLevel !== null
                                ? `${t('Class', 'வகுப்பு')} ${filterClassLevel}`
                                : t('All Classes', 'அனைத்து வகுப்புகள்')}{' '}
                              ▾
                            </Text>
                          </Pressable>
                          {openFilterMenu === 'class' ? (
                            <View style={styles.dropdownMenuCard}>
                              <Pressable
                                onPress={() => {
                                  setFilterClassLevel(null);
                                  setOpenFilterMenu(null);
                                }}
                                style={styles.dropdownMenuItem}
                              >
                                <Text style={styles.dropdownMenuItemText}>
                                  {t('All Classes', 'அனைத்து வகுப்புகள்')}
                                </Text>
                              </Pressable>
                              {(availableClassLevels.length > 0
                                ? availableClassLevels
                                : [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]
                              ).map((lv) => (
                                <Pressable
                                  key={lv}
                                  onPress={() => {
                                    setFilterClassLevel(lv);
                                    setOpenFilterMenu(null);
                                  }}
                                  style={styles.dropdownMenuItem}
                                >
                                  <Text style={styles.dropdownMenuItemText}>
                                    {t(`Class ${lv}`, `வகுப்பு ${lv}`)}
                                  </Text>
                                </Pressable>
                              ))}
                            </View>
                          ) : null}
                        </View>

                        {/* Subject dropdown pill */}
                        <View style={{ position: 'relative' }}>
                          <Pressable
                            onPress={() =>
                              setOpenFilterMenu((prev) => (prev === 'subject' ? null : 'subject'))
                            }
                            style={styles.filterDropdownBtn}
                          >
                            <Text style={styles.filterDropdownText}>
                              {filterSubject === 'all'
                                ? t('All Subjects', 'அனைத்து பாடங்கள்')
                                : filterSubject}{' '}
                              ▾
                            </Text>
                          </Pressable>
                          {openFilterMenu === 'subject' ? (
                            <View style={styles.dropdownMenuCard}>
                              <Pressable
                                onPress={() => {
                                  setFilterSubject('all');
                                  setOpenFilterMenu(null);
                                }}
                                style={styles.dropdownMenuItem}
                              >
                                <Text style={styles.dropdownMenuItemText}>
                                  {t('All Subjects', 'அனைத்து பாடங்கள்')}
                                </Text>
                              </Pressable>
                              {availableSubjects.map((sub) => (
                                <Pressable
                                  key={sub}
                                  onPress={() => {
                                    setFilterSubject(sub);
                                    setOpenFilterMenu(null);
                                  }}
                                  style={styles.dropdownMenuItem}
                                >
                                  <Text style={styles.dropdownMenuItemText}>{sub}</Text>
                                </Pressable>
                              ))}
                            </View>
                          ) : null}
                        </View>

                        {/* Status dropdown pill */}
                        <View style={{ position: 'relative' }}>
                          <Pressable
                            onPress={() =>
                              setOpenFilterMenu((prev) => (prev === 'status' ? null : 'status'))
                            }
                            style={styles.filterDropdownBtn}
                          >
                            <Text style={styles.filterDropdownText}>
                              {filterStatus === 'all'
                                ? t('All Status', 'அனைத்து நிலை')
                                : filterStatus === 'today'
                                  ? t("Today's Class", 'இன்றைய வகுப்பு')
                                  : filterStatus === 'upcoming'
                                    ? t('Upcoming', 'வரவிருக்கும்')
                                    : filterStatus === 'completed'
                                      ? t('Completed', 'முடிந்தது')
                                      : t('Cancelled', 'ரத்து')}{' '}
                              ▾
                            </Text>
                          </Pressable>
                          {openFilterMenu === 'status' ? (
                            <View style={styles.dropdownMenuCard}>
                              {[
                                { k: 'all', lbl: t('All Status', 'அனைத்து நிலை') },
                                { k: 'today', lbl: t("Today's Class", 'இன்றைய வகுப்பு') },
                                { k: 'upcoming', lbl: t('Upcoming', 'வரவிருக்கும்') },
                                { k: 'completed', lbl: t('Completed', 'முடிந்தது') },
                                { k: 'cancelled', lbl: t('Cancelled', 'ரத்து') },
                              ].map((opt) => (
                                <Pressable
                                  key={opt.k}
                                  onPress={() => {
                                    setFilterStatus(opt.k);
                                    setOpenFilterMenu(null);
                                  }}
                                  style={styles.dropdownMenuItem}
                                >
                                  <Text style={styles.dropdownMenuItemText}>{opt.lbl}</Text>
                                </Pressable>
                              ))}
                            </View>
                          ) : null}
                        </View>

                        <TextInput
                          value={classSearch}
                          onChangeText={setClassSearch}
                          placeholder={t('Search classes...', 'வகுப்புகளைத் தேடு...')}
                          placeholderTextColor="#64748B"
                          style={styles.assignedSearchInput}
                        />
                      </View>
                    </View>

                    {loadingClasses ? (
                      <ActivityIndicator size="small" color="#16A34A" style={{ marginVertical: 14 }} />
                    ) : null}

                    {filteredAssignedClasses.length > 0 ? (
                      <View style={{ gap: 12 }}>
                        {filteredAssignedClasses.map((cls) => {
                          const subVis = getSubjectVisual(cls.subject);
                          const stMeta = getTeacherStatusMeta(cls, t);
                          const lessonTitle =
                            cls.chapter && cls.topic
                              ? `${cls.chapter} – ${cls.topic}`
                              : cls.chapter || cls.topic || cls.title;
                          return (
                            <View
                              key={cls.id}
                              style={[
                                styles.assignedClassCard,
                                !isCompact && styles.assignedClassCardWide,
                              ]}
                            >
                              {/* Left: Subject icon + Class Pill + Subject */}
                              <View style={styles.assignedCardLeft}>
                                <View style={[styles.subjectStickerBox, { backgroundColor: subVis.bg }]}>
                                  <Text style={{ fontSize: 28 }}>{subVis.icon}</Text>
                                </View>
                                <View style={{ alignItems: isCompact ? 'flex-start' : 'center', gap: 4 }}>
                                  <View style={[styles.classLevelPill, { backgroundColor: subVis.pillBg }]}>
                                    <Text style={[styles.classLevelPillText, { color: subVis.pillColor }]}>
                                      {cls.class_label}
                                    </Text>
                                  </View>
                                  <Text style={styles.subjectNameBold}>{cls.subject}</Text>
                                </View>
                              </View>

                              {/* Middle: Key-Value Schedule Specs */}
                              <View style={styles.assignedCardMid}>
                                <View style={styles.kvLine}>
                                  <Text style={styles.kvKey}>
                                    🎓{' '}
                                    {cls.is_course_batch_class
                                      ? t('Course & Batch', 'பாடம் & குழு')
                                      : t('Education Board', 'கல்வி வாரியம்')}{' '}
                                    :
                                  </Text>
                                  <Text style={styles.kvVal}>{cls.board}</Text>
                                </View>
                                <View style={styles.kvLine}>
                                  <Text style={styles.kvKey}>📖 {t('Lesson / Topic', 'பாடம் / தலைப்பு')} :</Text>
                                  <Text style={styles.kvValStrong} numberOfLines={2}>
                                    {lessonTitle}
                                  </Text>
                                </View>
                                <View style={styles.kvLine}>
                                  <Text style={styles.kvKey}>📅 {t('Scheduled Date', 'திட்டமிட்ட தேதி')} :</Text>
                                  <Text style={styles.kvVal}>
                                    {cls.scheduled_date_ist || formatShortSchedule(cls.scheduled_at)}
                                  </Text>
                                </View>
                                <View style={styles.kvLine}>
                                  <Text style={styles.kvKey}>🕒 {t('Start Time', 'தொடக்க நேரம்')} :</Text>
                                  <Text style={styles.kvVal}>{cls.start_time_ist || '—'}</Text>
                                </View>
                                <View style={styles.kvLine}>
                                  <Text style={styles.kvKey}>🕔 {t('End Time', 'முடிவு நேரம்')} :</Text>
                                  <Text style={styles.kvVal}>{cls.end_time_ist || '—'}</Text>
                                </View>
                                <View style={styles.kvLine}>
                                  <Text style={styles.kvKey}>⏳ {t('Duration', 'கால அளவு')} :</Text>
                                  <Text style={styles.kvVal}>
                                    {formatDurationLabel(cls.duration_minutes, t)} • 👥 {cls.student_count} {t('Students', 'மாணவர்கள்')}
                                  </Text>
                                </View>
                              </View>

                              {/* Right: Status Badge, Disabled Start Live Class + Step 5 Note, View Details */}
                              <View
                                style={[
                                  styles.assignedCardRight,
                                  isCompact && styles.assignedCardRightCompact,
                                ]}
                              >
                                    <View style={{ alignItems: isCompact ? 'flex-start' : 'center', gap: 6 }}>
                                  <Text style={styles.classStatusHeading}>
                                    {t('Class Status', 'வகுப்பு நிலை')}
                                  </Text>
                                  <View
                                    style={[
                                      styles.statusBadgeLarge,
                                      { backgroundColor: stMeta.bg, borderColor: stMeta.border },
                                    ]}
                                  >
                                    <Text style={[styles.statusBadgeLargeText, { color: stMeta.text }]}>
                                      {stMeta.icon} {stMeta.label}
                                    </Text>
                                  </View>

                                  {/* Quiz Preparation Status Pill on Class Card */}
                                  <View
                                    style={[
                                      styles.quizStatusChip,
                                      (cls.ready_quiz_count ?? 0) > 0
                                        ? styles.quizStatusReady
                                        : (cls.draft_quiz_count ?? 0) > 0
                                          ? styles.quizStatusDraft
                                          : styles.quizStatusNone,
                                    ]}
                                  >
                                    <Text
                                      style={[
                                        styles.quizStatusChipTxt,
                                        (cls.ready_quiz_count ?? 0) > 0
                                          ? { color: '#15803D' }
                                          : (cls.draft_quiz_count ?? 0) > 0
                                            ? { color: '#B45309' }
                                            : { color: '#475569' },
                                      ]}
                                    >
                                      🎯 {t('Quiz:', 'வினாடி:')} {cls.quiz_status_label || t('Not Created', 'இல்லை')}
                                      {(cls.quiz_count ?? 0) > 0 ? ` (${cls.quiz_count})` : ''}
                                    </Text>
                                  </View>

                                  <Pressable
                                    accessibilityRole="button"
                                    onPress={() => {
                                      setQuizPrefillClassId(cls.id);
                                      handleSelectNav('quizzes');
                                    }}
                                    style={styles.createQuizGoldBtn}
                                  >
                                    <Text style={styles.createQuizGoldTxt}>
                                      + {t('Create Quiz', 'வினாடி உருவாக்கு')}
                                    </Text>
                                  </Pressable>

                                  <Pressable
                                    disabled={!cls.live_classroom_available}
                                    accessibilityRole="button"
                                    accessibilityState={{ disabled: !cls.live_classroom_available }}
                                    onPress={() => {
                                      setLiveRoomClass(cls);
                                      setActiveSection('live');
                                    }}
                                    style={[
                                      styles.disabledStartBtn,
                                      cls.live_classroom_available && {
                                        backgroundColor: cls.status === 'live' ? '#DC2626' : '#16A34A',
                                        opacity: 1,
                                      },
                                    ]}
                                  >
                                    <Text
                                      style={[
                                        styles.disabledStartBtnText,
                                        cls.live_classroom_available && { color: '#FFFFFF' },
                                      ]}
                                    >
                                      {cls.status === 'live'
                                        ? `🔴 ${t('Rejoin Live Class', 'நேரலை வகுப்பில் இணைக')}`
                                        : `▶ ${t('Start Live Class', 'நேரலை வகுப்பைத் தொடங்கு')}`}
                                    </Text>
                                  </Pressable>
                                  <Text style={styles.step5HintText}>
                                    {cls.live_classroom_available
                                      ? `✅ ${t('Ready to start classroom', 'வகுப்பைத் தொடங்கத் தயார்')}`
                                      : `ℹ️ ${cls.live_classroom_note || t('Available on scheduled date', 'திட்டமிட்ட தேதியில் கிடைக்கும்')}`}
                                  </Text>
                                </View>

                                {cls.is_course_batch_class && cls.batch_id ? (
                                  <Pressable
                                    onPress={() => void handleOpenBatchStudentsModal(cls.batch_id!)}
                                    style={[styles.viewDetailsOutlineBtn, { borderColor: '#16A34A', backgroundColor: '#F0FDF4' }]}
                                  >
                                    <Text style={[styles.viewDetailsOutlineText, { color: '#15803D' }]}>
                                      {loadingBatchRoster
                                        ? t('Loading...', 'ஏற்றுகிறது...')
                                        : `👥 ${t('View Students', 'மாணவர்கள்')} (${cls.student_count})`}
                                    </Text>
                                  </Pressable>
                                ) : null}

                                <Pressable
                                  onPress={() => setSelectedClassDetail(cls)}
                                  style={styles.viewDetailsOutlineBtn}
                                >
                                  <Text style={styles.viewDetailsOutlineText}>
                                    {t('View Details →', 'விவரம் காண்க →')}
                                  </Text>
                                </Pressable>
                              </View>
                            </View>
                          );
                        })}
                      </View>
                    ) : (
                      <View style={styles.emptyBox}>
                        <Text style={styles.emptyEmoji}>📚</Text>
                        <Text style={styles.emptyTitle}>
                          {t('No assigned classes match this filter', 'ஒதுக்கப்பட்ட வகுப்புகள் இல்லை')}
                        </Text>
                        <Text style={styles.emptySub}>
                          {t(
                            'Classes assigned and published by the DinoSpeak Admin appear here immediately.',
                            'DinoSpeak நிர்வாகி ஒதுக்கி வெளியிட்ட வகுப்புகள் இங்கே தோன்றும்.'
                          )}
                        </Text>
                      </View>
                    )}
                  </View>
                </View>
              ) : activeSection === 'profile' ? (
                /* PROFILE VIEW */
                <View style={styles.sectionCard}>
                  <View style={styles.subPageHeader}>
                    <Pressable
                      onPress={() => handleSelectNav('dashboard')}
                      style={styles.backArrowBtn}
                    >
                      <Text style={styles.backArrowText}>←</Text>
                    </Pressable>
                    <Text style={styles.subPageTitle}>
                      {t('Teacher Profile', 'ஆசிரியர் சுயவிவரம்')}
                    </Text>
                  </View>

                  <View style={styles.readonlyGrid}>
                    <View style={styles.readonlyChip}>
                      <Text style={styles.readonlyLabel}>{t('Teacher ID', 'ஆசிரியர் எண்')}</Text>
                      <Text style={styles.readonlyVal}>{teacherCodeLabel || '—'}</Text>
                    </View>
                    <View style={styles.readonlyChip}>
                      <Text style={styles.readonlyLabel}>{t('Username', 'பயனர்பெயர்')}</Text>
                      <Text style={styles.readonlyVal}>{profile?.username}</Text>
                    </View>
                    <View style={styles.readonlyChip}>
                      <Text style={styles.readonlyLabel}>{t('Email', 'மின்னஞ்சல்')}</Text>
                      <Text style={styles.readonlyVal}>{profile?.email}</Text>
                    </View>
                    <View style={styles.readonlyChip}>
                      <Text style={styles.readonlyLabel}>{t('Assigned Classes', 'ஒதுக்கப்பட்ட வகுப்புகள்')}</Text>
                      <Text style={styles.readonlyVal}>{assignedCountLabel}</Text>
                    </View>
                  </View>

                  <Text style={styles.formLabel}>{t('Full Name', 'முழுப் பெயர்')}</Text>
                  <TextInput
                    value={editFullName}
                    onChangeText={setEditFullName}
                    style={styles.formInput}
                  />

                  <Text style={styles.formLabel}>{t('Mobile Number', 'கைபேசி எண்')}</Text>
                  <TextInput
                    value={editPhone}
                    onChangeText={setEditPhone}
                    keyboardType="phone-pad"
                    style={styles.formInput}
                  />

                  <Text style={styles.formLabel}>{t('Bio / Teaching Note', 'அறிமுகம்')}</Text>
                  <TextInput
                    value={editBio}
                    onChangeText={setEditBio}
                    multiline
                    style={[styles.formInput, { height: 84, paddingTop: 10 }]}
                  />

                  {profileFeedback ? (
                    <Text style={styles.feedbackOk}>{profileFeedback}</Text>
                  ) : null}

                  <Pressable
                    onPress={() => void handleSaveProfile()}
                    disabled={savingProfile}
                    style={styles.primaryGreenBtn}
                  >
                    <Text style={styles.primaryGreenBtnText}>
                      {savingProfile
                        ? t('Saving...', 'சேமிக்கிறது...')
                        : t('Save Profile Changes', 'மாற்றங்களைச் சேமி')}
                    </Text>
                  </Pressable>
                </View>
              ) : activeSection === 'settings' ? (
                /* SETTINGS VIEW */
                <View style={styles.sectionCard}>
                  <View style={styles.subPageHeader}>
                    <Pressable
                      onPress={() => handleSelectNav('dashboard')}
                      style={styles.backArrowBtn}
                    >
                      <Text style={styles.backArrowText}>←</Text>
                    </Pressable>
                    <Text style={styles.subPageTitle}>
                      {t('Portal Settings', 'தள அமைப்புகள்')}
                    </Text>
                  </View>

                  <View style={styles.settingRowBox}>
                    <Text style={styles.settingLabel}>
                      🌐 {t('Display Language', 'மொழி விருப்பம்')}
                    </Text>
                    <View style={styles.langBtnsRow}>
                      <Pressable
                        onPress={() => setMode('en')}
                        style={[
                          styles.langChip,
                          mode === 'en' && styles.langChipActive,
                        ]}
                      >
                        <Text
                          style={[
                            styles.langChipText,
                            mode === 'en' && styles.langChipTextActive,
                          ]}
                        >
                          English
                        </Text>
                      </Pressable>
                      <Pressable
                        onPress={() => setMode('ta')}
                        style={[
                          styles.langChip,
                          mode === 'ta' && styles.langChipActive,
                        ]}
                      >
                        <Text
                          style={[
                            styles.langChipText,
                            mode === 'ta' && styles.langChipTextActive,
                          ]}
                        >
                          தமிழ்
                        </Text>
                      </Pressable>
                    </View>
                  </View>

                  <View style={styles.emptyBox}>
                    <Text style={styles.emptyTitle}>
                      🔒 {t('Admin-Managed Account Security', 'நிர்வாகியால் நிர்வகிக்கப்படும் கடவுச்சொல்')}
                    </Text>
                    <Text style={styles.emptySub}>
                      {t(
                        'Teacher passwords are created and reset only by your DinoSpeak Administrator. Please contact your administrator to reset your password.',
                        'ஆசிரியர் கடவுச்சொற்கள் நிர்வாகியால் மட்டுமே நிர்வகிக்கப்படுகின்றன. கடவுச்சொல்லை மீட்டமைக்க உங்கள் நிர்வாகியைத் தொடர்பு கொள்ளவும்.'
                      )}
                    </Text>
                  </View>
                </View>
              ) : activeSection === 'quizzes' && teacherToken ? (
                <View style={styles.sectionCard}>
                  <View style={styles.subPageHeader}>
                    <Pressable onPress={() => handleSelectNav('dashboard')} style={styles.backArrowBtn}>
                      <Text style={styles.backArrowText}>←</Text>
                    </Pressable>
                    <Text style={styles.subPageTitle}>{currentNavLabel}</Text>
                  </View>
                  <DinoTeacherQuizzesPanel
                    apiUrl={apiUrl}
                    teacherToken={teacherToken}
                    eligibleClasses={assignedClassLevels}
                    defaultSubject={classesCatalog[0]?.subject || 'English'}
                    defaultBoard={classesCatalog[0]?.board || 'Tamil Nadu State Board'}
                    assignedClasses={classesCatalog.map((c) => ({
                      id: c.id,
                      title: c.title,
                      class_level: c.class_level,
                      subject: c.subject,
                      board: c.board,
                      chapter: c.chapter,
                      topic: c.topic,
                      class_label: c.class_label,
                      is_course_batch_class: c.is_course_batch_class,
                    }))}
                    initialClassId={quizPrefillClassId}
                    onSessionExpired={handleTeacherUnauthorized}
                    onQuizSaved={() => {
                      if (teacherToken) {
                        void fetchClassesCatalog(teacherToken);
                      }
                    }}
                  />
                </View>
              ) : (activeSection === 'attendance' || activeSection === 'reports') && teacherToken ? (
                <View style={styles.sectionCard}>
                  <View style={styles.subPageHeader}>
                    <Pressable onPress={() => handleSelectNav('dashboard')} style={styles.backArrowBtn}>
                      <Text style={styles.backArrowText}>←</Text>
                    </Pressable>
                    <Text style={styles.subPageTitle}>{currentNavLabel}</Text>
                  </View>
                  <DinoTeacherAttendancePanel
                    apiUrl={apiUrl}
                    teacherToken={teacherToken}
                    eligibleClasses={assignedClassLevels}
                    assignedClasses={classesCatalog.map((c) => ({
                      id: c.id,
                      title: c.title,
                      class_level: c.class_level,
                      subject: c.subject,
                    }))}
                    onSessionExpired={handleTeacherUnauthorized}
                  />
                </View>
              ) : activeSection === 'recorded' && teacherToken ? (
                <View style={styles.sectionCard}>
                  <View style={styles.subPageHeader}>
                    <Pressable onPress={() => handleSelectNav('dashboard')} style={styles.backArrowBtn}>
                      <Text style={styles.backArrowText}>←</Text>
                    </Pressable>
                    <Text style={styles.subPageTitle}>{currentNavLabel}</Text>
                  </View>
                  <DinoTeacherRecordedPanel
                    apiUrl={apiUrl}
                    teacherToken={teacherToken}
                    eligibleClasses={assignedClassLevels}
                    defaultSubject={classesCatalog[0]?.subject || 'English'}
                    defaultBoard={classesCatalog[0]?.board || 'Tamil Nadu State Board'}
                    onSessionExpired={handleTeacherUnauthorized}
                  />
                </View>
              ) : activeSection === 'batches' ? (
                <View style={styles.sectionCard}>
                  <DinoTeacherMyBatchesPanel
                    apiUrl={apiUrl}
                    teacherToken={teacherToken}
                    onUnauthorized={handleTeacherUnauthorized}
                    onOpenSchedule={() => handleSelectNav('classes')}
                  />
                </View>
              ) : activeSection === 'students' ? (
                <View style={styles.sectionCard}>
                  <DinoTeacherMyStudentsPanel
                    apiUrl={apiUrl}
                    teacherToken={teacherToken}
                    onUnauthorized={handleTeacherUnauthorized}
                  />
                </View>
              ) : (
                /* HONEST EMPTY-STATE VIEWS FOR SUBSEQUENT STEPS */
                <View style={styles.sectionCard}>
                  <View style={styles.subPageHeader}>
                    <Pressable
                      onPress={() => handleSelectNav('dashboard')}
                      style={styles.backArrowBtn}
                    >
                      <Text style={styles.backArrowText}>←</Text>
                    </Pressable>
                    <Text style={styles.subPageTitle}>{currentNavLabel}</Text>
                  </View>

                  <View style={styles.emptyBox}>
                    <Image
                      source={dinoTeacherLaptop}
                      style={styles.emptyStateMascot}
                      resizeMode="contain"
                    />
                    <Text style={styles.emptyTitle}>
                      {activeSection === 'attendance'
                          ? t(
                              'Attendance data not available yet',
                              'வருகைப் பதிவுத் தரவு இன்னும் இல்லை'
                            )
                          : activeSection === 'recorded'
                              ? t(
                                  'No recorded classes assigned yet',
                                  'பதிவு வகுப்புகள் இன்னும் ஒதுக்கப்படவில்லை'
                                )
                              : activeSection === 'quizzes'
                                ? t(
                                    'No homework or quizzes assigned yet',
                                    'வீட்டுப்பாடம் அல்லது வினாடி வினா இன்னும் இல்லை'
                                  )
                                : t(
                                    'No class reports available yet',
                                    'வகுப்பு அறிக்கைகள் இன்னும் இல்லை'
                                  )}
                    </Text>
                    <Text style={styles.emptySub}>
                      {t(
                        'Once Admin assigns teachers and classes in Step 2 and links classroom modules, real data will appear automatically here.',
                        'அடுத்த நிலைகளில் நிர்வாகி வகுப்புகளை ஒதுக்கியவுடன் உண்மையான தகவல்கள் இங்கே காண்பிக்கப்படும்.'
                      )}
                    </Text>
                    <Pressable
                      onPress={() => handleSelectNav('dashboard')}
                      style={[styles.primaryGreenBtn, { marginTop: 14, paddingHorizontal: 22 }]}
                    >
                      <Text style={styles.primaryGreenBtnText}>
                        ← {t('Back to Dashboard', 'முகப்புக்குத் திரும்பு')}
                      </Text>
                    </Pressable>
                  </View>
                </View>
              )}
            </ScrollView>
          </View>
        </View>

        {/* MOBILE LEFT SLIDE-IN HAMBURGER DRAWER (Reference Image 3) */}
        <Modal
          visible={!isDesktop && drawerOpen}
          transparent
          animationType="fade"
          onRequestClose={() => setDrawerOpen(false)}
        >
          <View style={styles.drawerOverlayRow}>
            <View style={styles.drawerPanel}>
              <View style={styles.drawerTopHeader}>
                <View style={styles.drawerLogoRow}>
                  <Image source={dinoPeek} style={styles.drawerLogoImg} resizeMode="cover" />
                  <View>
                    <View style={styles.brandWordRowDrawer}>
                      <Text style={styles.drawerBrandDino}>Dino</Text>
                      <Text style={styles.drawerBrandSpeak}>Speak</Text>
                    </View>
                    <View style={styles.drawerRolePill}>
                      <Text style={styles.drawerRoleText}>
                        {t('Teacher Portal', 'ஆசிரியர் தளம்')}
                      </Text>
                    </View>
                  </View>
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('Close menu', 'பட்டியலை மூடு')}
                  onPress={() => setDrawerOpen(false)}
                  style={styles.drawerCloseBtn}
                >
                  <Text style={styles.drawerCloseIcon}>✕</Text>
                </Pressable>
              </View>

              <View style={styles.drawerTeacherProfile}>
                {teacherPhotoUri ? (
                  <Image
                    source={{ uri: teacherPhotoUri }}
                    style={styles.headerAvatarImg}
                    resizeMode="cover"
                  />
                ) : (
                  <View style={styles.avatarCircleSmall}>
                    <Text style={styles.avatarInitialsSmall}>
                      {getInitials(teacherName)}
                    </Text>
                  </View>
                )}
                <View style={{ flex: 1 }}>
                  <Text style={styles.drawerTeacherName} numberOfLines={1}>
                    {teacherName}
                  </Text>
                  <Text style={styles.drawerTeacherSubject} numberOfLines={1}>
                    @{profile?.username || 'teacher'}
                  </Text>
                </View>
              </View>

              <ScrollView
                style={styles.drawerNavScroll}
                contentContainerStyle={styles.drawerNavList}
                showsVerticalScrollIndicator
              >
                {navItems.map((item) => {
                  const active = activeSection === item.id;
                  return (
                    <Pressable
                      key={item.id}
                      accessibilityRole="button"
                      onPress={() => handleSelectNav(item.id)}
                      style={[
                        styles.drawerNavItem,
                        active && styles.drawerNavItemActive,
                      ]}
                    >
                      <Text style={styles.drawerNavIcon}>{item.icon}</Text>
                      <Text
                        style={[
                          styles.drawerNavText,
                          active && styles.drawerNavTextActive,
                        ]}
                      >
                        {item.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>

              <Pressable
                accessibilityRole="button"
                onPress={() => void handleLogout()}
                style={styles.drawerLogoutBtn}
              >
                <Text style={styles.drawerLogoutText}>
                  🚪 {t('Logout', 'வெளியேறு')}
                </Text>
              </Pressable>
            </View>

            {/* Tap outside dimmed overlay to dismiss */}
            <Pressable
              style={styles.drawerDimTapArea}
              onPress={() => setDrawerOpen(false)}
            />
          </View>
        </Modal>

        {/* ASSIGNED COURSE BATCH STUDENTS MODAL */}
        <Modal
          visible={Boolean(rosterModalBatch)}
          transparent
          animationType="fade"
          onRequestClose={() => setRosterModalBatch(null)}
        >
          <View style={styles.detailOverlay}>
            <View style={[styles.detailCard, { maxWidth: 500 }]}>
              <Text style={styles.detailTitle}>
                👥 {rosterModalBatch?.course_name} — {rosterModalBatch?.batch_name} ({rosterModalBatch?.batch_code})
              </Text>
              <ScrollView style={{ maxHeight: 340 }} contentContainerStyle={{ gap: 8 }}>
                {(rosterModalBatch?.students || []).length === 0 ? (
                  <Text style={styles.detailLine}>
                    {t('No students assigned to this batch yet.', 'இன்னும் மாணவர்கள் ஒதுக்கப்படவில்லை.')}
                  </Text>
                ) : (
                  (rosterModalBatch?.students || []).map((st: any) => (
                    <View
                      key={st.student_id}
                      style={{
                        backgroundColor: '#F8FAFC',
                        borderRadius: 12,
                        borderWidth: 1,
                        borderColor: '#E2E8F0',
                        padding: 10,
                        gap: 2,
                      }}
                    >
                      <Text style={{ fontWeight: '900', color: '#0F172A', fontSize: 13.5 }}>
                        🎓 {st.student_name} ({st.student_code}) • Class {st.class_level}
                      </Text>
                      <Text style={{ fontWeight: '700', color: '#475569', fontSize: 12 }}>
                        Attendance: {st.attendance_percent}% • Quiz Avg: {st.quiz_score_avg}% • XP: {st.learning_xp}
                      </Text>
                    </View>
                  ))
                )}
              </ScrollView>
              <Pressable
                onPress={() => setRosterModalBatch(null)}
                style={[styles.viewDetailsOutlineBtn, { alignSelf: 'flex-end', marginTop: 8 }]}
              >
                <Text style={styles.viewDetailsOutlineText}>{t('Close', 'மூடு')}</Text>
              </Pressable>
            </View>
          </View>
        </Modal>

        {/* CLASS DETAILS MODAL */}
        <Modal
          visible={Boolean(selectedClassDetail)}
          transparent
          animationType="fade"
          onRequestClose={() => setSelectedClassDetail(null)}
        >
          <View style={styles.detailOverlay}>
            <View style={[styles.detailCard, { maxWidth: 480 }]}>
              <Text style={styles.detailTitle}>
                📚 {selectedClassDetail?.title}
              </Text>
              <Text style={styles.detailLine}>
                🎓 {t('Class:', 'வகுப்பு:')} {selectedClassDetail?.class_label}
              </Text>
              <Text style={styles.detailLine}>
                📘 {t('Subject:', 'பாடம்:')} {selectedClassDetail?.subject}
              </Text>
              <Text style={styles.detailLine}>
                🏛️ {t('Board:', 'வாரியம்:')} {selectedClassDetail?.board}
              </Text>
              {selectedClassDetail?.language ? (
                <Text style={styles.detailLine}>
                  🌐 {t('Medium:', 'பயிற்று மொழி:')} {selectedClassDetail.language}
                </Text>
              ) : null}
              {selectedClassDetail?.chapter ? (
                <Text style={styles.detailLine}>
                  📖 {t('Chapter / Lesson:', 'பாடம்:')} {selectedClassDetail.chapter}
                </Text>
              ) : null}
              <Text style={styles.detailLine}>
                📝 {t('Topic:', 'தலைப்பு:')}{' '}
                {selectedClassDetail?.topic || t('General', 'பொது')}
              </Text>
              {selectedClassDetail?.description ? (
                <Text style={styles.detailLine}>
                  ℹ️ {t('Description:', 'விளக்கம்:')} {selectedClassDetail.description}
                </Text>
              ) : null}
              <Text style={styles.detailLine}>
                🗓️ {t('Scheduled Date:', 'தேதி:')}{' '}
                {selectedClassDetail?.scheduled_date_ist ||
                  formatShortSchedule(selectedClassDetail?.scheduled_at)}
              </Text>
              <Text style={styles.detailLine}>
                🕒 {t('Time (IST):', 'நேரம் (IST):')}{' '}
                {selectedClassDetail?.start_time_ist || '—'} –{' '}
                {selectedClassDetail?.end_time_ist || '—'} (
                {selectedClassDetail
                  ? formatDurationLabel(selectedClassDetail.duration_minutes, t)
                  : ''}
                )
              </Text>
              <Text style={styles.detailLine}>
                👥 {t('Max Participants:', 'அதிகபட்ச மாணவர்கள்:')}{' '}
                {selectedClassDetail?.max_participants ?? 50} • {t('Enrolled:', 'சேர்ந்தவர்:')}{' '}
                {selectedClassDetail?.student_count ?? 0}
              </Text>
              {selectedClassDetail?.cancel_reason ? (
                <Text style={[styles.detailLine, { color: '#DC2626', fontWeight: '800' }]}>
                  ❌ {t('Cancel Reason:', 'ரத்து காரணம்:')} {selectedClassDetail.cancel_reason}
                </Text>
              ) : null}
              <Text style={[styles.step5HintText, { marginTop: 6, textAlign: 'left' }]}>
                ℹ️{' '}
                {t(
                  selectedClassDetail?.live_classroom_note ||
                    'Live classroom will be available in Step 5',
                  'நேரலை வகுப்பறை படி 5-ல் கிடைக்கும்'
                )}
              </Text>
              <Pressable
                onPress={() => setSelectedClassDetail(null)}
                style={[styles.primaryGreenBtn, { marginTop: 12 }]}
              >
                <Text style={styles.primaryGreenBtnText}>
                  {t('Close', 'மூடு')}
                </Text>
              </Pressable>
            </View>
          </View>
        </Modal>
      </SafeAreaView>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  outerBg: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
  outerBgImg: {
    opacity: 0.94,
  },
  safeArea: {
    flex: 1,
    backgroundColor: 'rgba(6, 78, 59, 0.14)',
  },
  loadingScreen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F0FDF4',
    gap: 10,
  },
  loadingText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#065F46',
  },
  shellContainer: {
    flex: 1,
    padding: 8,
    maxWidth: 1360,
    width: '100%',
    alignSelf: 'center',
  },
  shellRow: {
    flexDirection: 'row',
    gap: 12,
    padding: 12,
  },
  sidebarCard: {
    width: 234,
    backgroundColor: '#053B2B',
    borderRadius: 24,
    paddingVertical: 16,
    paddingHorizontal: 14,
    borderWidth: 1.5,
    borderColor: '#10B981',
    ...(Platform.OS === 'web'
      ? { boxShadow: '0 14px 32px rgba(5, 59, 43, 0.35)' }
      : {}),
  },
  sidebarBrand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 18,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.14)',
  },
  sidebarLogo: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 2,
    borderColor: '#FACC15',
  },
  sidebarWordRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  sidebarDino: {
    fontSize: 19,
    fontWeight: '900',
    color: '#86EFAC',
  },
  sidebarSpeak: {
    fontSize: 19,
    fontWeight: '900',
    color: '#FB923C',
  },
  sidebarRolePill: {
    backgroundColor: '#7C3AED',
    borderRadius: radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 2,
    marginTop: 2,
    alignSelf: 'flex-start',
  },
  sidebarRoleText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  sidebarNavScroll: {
    flex: 1,
  },
  sidebarNavList: {
    gap: 4,
    paddingBottom: 10,
  },
  sidebarNavItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 9.5,
    paddingHorizontal: 12,
    borderRadius: 12,
  },
  sidebarNavItemActive: {
    backgroundColor: '#16A34A',
  },
  sidebarNavIcon: {
    fontSize: 16,
  },
  sidebarNavText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#D1FAE5',
    flex: 1,
  },
  sidebarNavTextActive: {
    color: '#FFFFFF',
    fontWeight: '900',
  },
  sidebarLogoutBtn: {
    marginTop: 8,
    borderRadius: radii.pill,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.3)',
    paddingVertical: 9,
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  sidebarLogoutText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '800',
  },
  mainCanvas: {
    flex: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.96)',
    borderRadius: 24,
    borderWidth: 2,
    borderColor: '#A7F3D0',
    overflow: 'hidden',
    ...(Platform.OS === 'web'
      ? { boxShadow: '0 14px 36px rgba(6, 78, 59, 0.18)' }
      : {}),
  },
  topHeaderBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
    gap: 8,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flexShrink: 1,
  },
  hamburgerBtn: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: '#ECFDF5',
    borderWidth: 1.5,
    borderColor: '#6EE7B7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  hamburgerIcon: {
    fontSize: 20,
    fontWeight: '900',
    color: '#065F46',
  },
  mobileHeaderBrand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 1,
  },
  mobileHeaderAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: '#22C55E',
  },
  mobileHeaderSection: {
    fontSize: 16,
    fontWeight: '900',
    color: '#064E3B',
  },
  desktopHeaderTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: '#064E3B',
  },
  desktopHeaderSub: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748B',
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconCircleBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  iconEmoji: {
    fontSize: 16,
  },
  notifDot: {
    position: 'absolute',
    top: 5,
    right: 6,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#EF4444',
  },
  headerProfileChip: {
    padding: 2,
  },
  avatarCircleSmall: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#16A34A',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#BBF7D0',
  },
  avatarInitialsSmall: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '900',
  },
  notifDropdown: {
    position: 'absolute',
    top: 58,
    right: 16,
    zIndex: 50,
    width: 260,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1.5,
    borderColor: '#BBF7D0',
    ...(Platform.OS === 'web'
      ? { boxShadow: '0 10px 26px rgba(15, 23, 42, 0.16)' }
      : {}),
  },
  notifHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  notifTitle: {
    fontSize: 14,
    fontWeight: '900',
    color: '#064E3B',
  },
  notifClose: {
    fontSize: 15,
    fontWeight: '800',
    color: '#64748B',
  },
  notifItem: {
    fontSize: 12.5,
    color: '#334155',
    marginBottom: 4,
  },
  notifEmpty: {
    fontSize: 12.5,
    color: '#64748B',
    fontStyle: 'italic',
  },
  errorBanner: {
    backgroundColor: '#FEE2E2',
    borderColor: '#EF4444',
    borderWidth: 1,
    margin: 12,
    borderRadius: 12,
    padding: 10,
  },
  errorText: {
    color: '#B91C1C',
    fontSize: 13,
    fontWeight: '700',
  },
  bodyScroll: {
    flex: 1,
  },
  bodyContent: {
    padding: 14,
    paddingBottom: 26,
    gap: 14,
  },
  centerLoad: {
    paddingVertical: 60,
    alignItems: 'center',
  },
  heroRow: {
    flexDirection: 'column',
    gap: 12,
  },
  heroRowDesktop: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  welcomeCard: {
    backgroundColor: '#ECFDF5',
    borderRadius: 20,
    padding: 14,
    borderWidth: 1.5,
    borderColor: '#6EE7B7',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  welcomeCardFlex: {
    flex: 1.45,
  },
  welcomeMascot: {
    width: 96,
    height: 112,
  },
  welcomeMascotCompact: {
    width: 74,
    height: 88,
  },
  welcomeCopy: {
    flex: 1,
    gap: 5,
  },
  welcomeHeading: {
    fontSize: 22,
    fontWeight: '900',
    color: '#064E3B',
  },
  welcomeHeadingCompact: {
    fontSize: 18,
  },
  subjectBadgePill: {
    backgroundColor: '#16A34A',
    borderRadius: radii.pill,
    paddingHorizontal: 12,
    paddingVertical: 3,
    alignSelf: 'flex-start',
  },
  subjectBadgeText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  welcomeSub: {
    fontSize: 13,
    fontWeight: '600',
    color: '#1E293B',
    lineHeight: 18,
  },
  profileSummaryCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 14,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    justifyContent: 'center',
  },
  profileSummaryFlex: {
    flex: 0.9,
  },
  profileSummaryTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  headerAvatarImg: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 2,
    borderColor: '#22C55E',
  },
  avatarPhotoLarge: {
    width: 54,
    height: 54,
    borderRadius: 27,
    borderWidth: 2.5,
    borderColor: '#22C55E',
  },
  avatarCircleLarge: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: '#F59E0B',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FEF3C7',
  },
  avatarInitialsLarge: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '900',
  },
  profileMetaCol: {
    flex: 1,
    gap: 2,
  },
  profileCardName: {
    fontSize: 16.5,
    fontWeight: '900',
    color: '#0F172A',
  },
  profileCardLine: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#475569',
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  statCard: {
    flex: 1,
    borderRadius: 16,
    borderWidth: 1.5,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  statIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statIconEmoji: {
    fontSize: 18,
  },
  statTextWrap: {
    flex: 1,
  },
  statLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },
  statValue: {
    fontSize: 20,
    fontWeight: '900',
    color: '#0F172A',
  },
  twoColRow: {
    flexDirection: 'column',
    gap: 12,
  },
  twoColRowDesktop: {
    flexDirection: 'row',
  },
  sectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 14,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
  },
  sectionCardHalf: {
    flex: 1,
  },
  sectionCardHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  sectionCardTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: '#064E3B',
  },
  viewAllLink: {
    fontSize: 13,
    fontWeight: '800',
    color: '#15803D',
  },
  classItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    padding: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 8,
  },
  classBookBadge: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#DCFCE7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  classBookIcon: {
    fontSize: 20,
  },
  classItemInfo: {
    flex: 1,
    gap: 2,
  },
  classStatusPill: {
    backgroundColor: '#E0F2FE',
    borderRadius: radii.pill,
    paddingHorizontal: 8,
    paddingVertical: 1,
    alignSelf: 'flex-start',
  },
  classStatusText: {
    fontSize: 10,
    fontWeight: '900',
    color: '#0369A1',
  },
  classItemTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
  },
  classItemMeta: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  detailsBtn: {
    backgroundColor: '#EDE9FE',
    borderRadius: radii.pill,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  detailsBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#5B21B6',
  },
  emptyBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 22,
    paddingHorizontal: 14,
    backgroundColor: '#F8FAFC',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 6,
  },
  emptyEmoji: {
    fontSize: 30,
  },
  emptyStateMascot: {
    width: 112,
    height: 112,
    marginBottom: 6,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '900',
    color: '#0F172A',
    textAlign: 'center',
  },
  emptySub: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#64748B',
    textAlign: 'center',
    maxWidth: 420,
    lineHeight: 18,
  },
  quickRowWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  quickGrid: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  quickCard: {
    flex: 1,
    borderRadius: 18,
    borderWidth: 1.5,
    paddingVertical: 14,
    paddingHorizontal: 10,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  quickIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickIconEmoji: {
    fontSize: 21,
  },
  quickLabel: {
    fontSize: 13,
    fontWeight: '900',
    textAlign: 'center',
  },
  cornerLaptopMascot: {
    width: 118,
    height: 120,
  },
  subPageHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 14,
  },
  backArrowBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#ECFDF5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  backArrowText: {
    fontSize: 18,
    fontWeight: '900',
    color: '#065F46',
  },
  subPageTitle: {
    fontSize: 19,
    fontWeight: '900',
    color: '#064E3B',
  },
  tabSwitchRow: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderRadius: radii.pill,
    padding: 4,
    marginBottom: 14,
    gap: 6,
  },
  tabPill: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: radii.pill,
    alignItems: 'center',
  },
  tabPillActive: {
    backgroundColor: '#16A34A',
  },
  tabPillText: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#475569',
  },
  tabPillTextActive: {
    color: '#FFFFFF',
  },
  readonlyGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 14,
  },
  readonlyChip: {
    minWidth: 165,
    flex: 1,
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  readonlyLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B',
  },
  readonlyVal: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#0F172A',
    marginTop: 2,
  },
  formLabel: {
    fontSize: 13,
    fontWeight: '800',
    color: '#334155',
    marginBottom: 5,
  },
  formInput: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 44,
    fontSize: 14,
    color: '#0F172A',
    marginBottom: 12,
  },
  settingRowBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 10,
    backgroundColor: '#F8FAFC',
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 16,
  },
  settingLabel: {
    fontSize: 14.5,
    fontWeight: '800',
    color: '#0F172A',
  },
  langBtnsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  langChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: radii.pill,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  langChipActive: {
    backgroundColor: '#16A34A',
    borderColor: '#15803D',
  },
  langChipText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#475569',
  },
  langChipTextActive: {
    color: '#FFFFFF',
  },
  pwSectionHeading: {
    fontSize: 15.5,
    fontWeight: '900',
    color: '#064E3B',
    marginBottom: 10,
  },
  feedbackOk: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#15803D',
    marginBottom: 10,
  },
  feedbackErr: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#DC2626',
    marginBottom: 10,
  },
  primaryGreenBtn: {
    backgroundColor: '#16A34A',
    borderRadius: radii.pill,
    paddingVertical: 11,
    paddingHorizontal: 18,
    alignItems: 'center',
    alignSelf: 'flex-start',
  },
  primaryGreenBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '900',
  },
  drawerOverlayRow: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
  },
  drawerPanel: {
    width: '78%',
    maxWidth: 315,
    backgroundColor: '#FFFFFF',
    height: '100%',
    paddingTop: 18,
    paddingBottom: 16,
    paddingHorizontal: 14,
    borderTopRightRadius: 24,
    borderBottomRightRadius: 24,
  },
  drawerDimTapArea: {
    flex: 1,
  },
  drawerTopHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  drawerLogoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  drawerLogoImg: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1.5,
    borderColor: '#22C55E',
  },
  brandWordRowDrawer: {
    flexDirection: 'row',
  },
  drawerBrandDino: {
    fontSize: 17,
    fontWeight: '900',
    color: '#15803D',
  },
  drawerBrandSpeak: {
    fontSize: 17,
    fontWeight: '900',
    color: '#EA580C',
  },
  drawerRolePill: {
    backgroundColor: '#DCFCE7',
    borderRadius: radii.pill,
    paddingHorizontal: 8,
    paddingVertical: 1,
    alignSelf: 'flex-start',
  },
  drawerRoleText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#065F46',
  },
  drawerCloseBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  drawerCloseIcon: {
    fontSize: 16,
    fontWeight: '900',
    color: '#334155',
  },
  drawerTeacherProfile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#F8FAFC',
    padding: 10,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 12,
  },
  drawerTeacherName: {
    fontSize: 14.5,
    fontWeight: '900',
    color: '#0F172A',
  },
  drawerTeacherSubject: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  drawerNavScroll: {
    flex: 1,
  },
  drawerNavList: {
    gap: 4,
    paddingBottom: 12,
  },
  drawerNavItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 12,
  },
  drawerNavItemActive: {
    backgroundColor: '#16A34A',
  },
  drawerNavIcon: {
    fontSize: 16,
  },
  drawerNavText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#334155',
  },
  drawerNavTextActive: {
    color: '#FFFFFF',
    fontWeight: '900',
  },
  drawerLogoutBtn: {
    marginTop: 8,
    backgroundColor: '#FEE2E2',
    borderRadius: radii.pill,
    paddingVertical: 11,
    alignItems: 'center',
  },
  drawerLogoutText: {
    fontSize: 14,
    fontWeight: '900',
    color: '#DC2626',
  },
  detailOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 18,
  },
  detailCard: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 20,
    borderWidth: 2,
    borderColor: '#86EFAC',
    gap: 6,
  },
  detailTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: '#064E3B',
    marginBottom: 6,
  },
  detailLine: {
    fontSize: 14,
    fontWeight: '600',
    color: '#334155',
  },
  assignedWrapper: {
    gap: 14,
  },
  assignedHeroBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#DCFCE7',
    borderRadius: 20,
    borderWidth: 2,
    borderColor: '#86EFAC',
    paddingHorizontal: 14,
    paddingVertical: 8,
    gap: 10,
  },
  assignedHeroMascot: {
    width: 72,
    height: 72,
  },
  assignedHeroMascotCompact: {
    width: 54,
    height: 54,
  },
  woodenSignPlaque: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FDE68A',
    borderRadius: 16,
    borderWidth: 3,
    borderColor: '#B45309',
    paddingVertical: 10,
    paddingHorizontal: 16,
  },
  woodenSignText: {
    fontSize: 20,
    fontWeight: '900',
    color: '#451A03',
    textAlign: 'center',
  },
  refreshChipBtn: {
    backgroundColor: '#FFFFFF',
    borderRadius: radii.pill,
    borderWidth: 1.5,
    borderColor: '#16A34A',
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  refreshChipText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#15803D',
  },
  assignedFilterBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 14,
    zIndex: 20,
  },
  filterControlsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    zIndex: 20,
  },
  filterDropdownBtn: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    borderRadius: radii.pill,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  filterDropdownText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#1E293B',
  },
  dropdownMenuCard: {
    position: 'absolute',
    top: 38,
    left: 0,
    minWidth: 165,
    maxHeight: 240,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    paddingVertical: 4,
    zIndex: 50,
    shadowColor: '#000',
    shadowOpacity: 0.14,
    shadowRadius: 8,
    elevation: 6,
  },
  dropdownMenuItem: {
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  dropdownMenuItemText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#0F172A',
  },
  assignedSearchInput: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    borderRadius: radii.pill,
    paddingHorizontal: 12,
    paddingVertical: 6,
    fontSize: 12.5,
    color: '#0F172A',
    minWidth: 160,
  },
  assignedClassCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: '#BBF7D0',
    padding: 14,
    gap: 12,
  },
  assignedClassCardWide: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  assignedCardLeft: {
    alignItems: 'center',
    gap: 8,
    minWidth: 112,
  },
  subjectStickerBox: {
    width: 60,
    height: 60,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
  },
  classLevelPill: {
    borderRadius: radii.pill,
    paddingHorizontal: 12,
    paddingVertical: 3,
  },
  classLevelPillText: {
    fontSize: 12,
    fontWeight: '900',
  },
  subjectNameBold: {
    fontSize: 15,
    fontWeight: '900',
    color: '#0F172A',
    textAlign: 'center',
  },
  assignedCardMid: {
    flex: 1,
    gap: 4,
  },
  kvLine: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  kvKey: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#475569',
    minWidth: 145,
  },
  kvVal: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#0F172A',
    flexShrink: 1,
  },
  kvValStrong: {
    fontSize: 13,
    fontWeight: '900',
    color: '#064E3B',
    flexShrink: 1,
  },
  assignedCardRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  assignedCardRightCompact: {
    flexDirection: 'column',
    alignItems: 'flex-start',
  },
  classStatusHeading: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#475569',
  },
  statusBadgeLarge: {
    borderRadius: radii.pill,
    borderWidth: 1.5,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  statusBadgeLargeText: {
    fontSize: 12,
    fontWeight: '900',
  },
  disabledStartBtn: {
    backgroundColor: '#CBD5E1',
    borderRadius: radii.pill,
    paddingHorizontal: 14,
    paddingVertical: 8,
    opacity: 0.9,
  },
  disabledStartBtnText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#475569',
  },
  step5HintText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#64748B',
    textAlign: 'center',
    maxWidth: 190,
  },
  viewDetailsOutlineBtn: {
    backgroundColor: '#FFFFFF',
    borderRadius: radii.pill,
    borderWidth: 1.5,
    borderColor: '#16A34A',
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  viewDetailsOutlineText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#15803D',
  },
  quizStatusChip: {
    borderRadius: radii.pill,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  quizStatusReady: { backgroundColor: '#DCFCE7', borderColor: '#86EFAC' },
  quizStatusDraft: { backgroundColor: '#FEF3C7', borderColor: '#FCD34D' },
  quizStatusNone: { backgroundColor: '#F1F5F9', borderColor: '#CBD5E1' },
  quizStatusChipTxt: { fontSize: 11, fontWeight: '900' },
  createQuizGoldBtn: {
    backgroundColor: '#FACC15',
    borderRadius: radii.pill,
    borderWidth: 1.5,
    borderColor: '#CA8A04',
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  createQuizGoldTxt: {
    fontSize: 12,
    fontWeight: '900',
    color: '#3B0764',
  },
});
