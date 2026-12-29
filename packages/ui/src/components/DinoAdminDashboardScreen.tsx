/// <reference path="../assets.d.ts" />
import React, { useCallback, useEffect, useState } from 'react';
import {
  Image,
  ImageBackground,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import dinoBuddy from '../assets/dino-buddy.webp';
import dinoPeek from '../assets/dino-peek.webp';
import jungleBackdrop from '../assets/jungle-backdrop.webp';
import { useResponsive } from '../hooks/useResponsive';
import { useAdminAuth } from '../theme/AdminAuthContext';
import { useLanguage } from '../theme/LanguageContext';
import { cardShadow, colors, radii, spacing, typography } from '../theme/tokens';
import { DinoAdminAdventurePanel } from './DinoAdminAdventurePanel';
import { DinoAdminAdvertisementsPanel } from './DinoAdminAdvertisementsPanel';
import { DinoAdminClassesPanel } from './DinoAdminClassesPanel';
import { DinoAdminEngagementPanel } from './DinoAdminEngagementPanel';
import { DinoAdminLearningPanel } from './DinoAdminLearningPanel';
import { DinoAdminNotesPanel } from './DinoAdminNotesPanel';
import { DinoAdminRoundsPanel } from './DinoAdminRoundsPanel';
import { DinoAdminTeachersPanel } from './DinoAdminTeachersPanel';
import { DinoAdminFunZonePanel } from './fun_zone/DinoAdminFunZonePanel';
import { DinoAdminAcademyPanel } from './academy/DinoAdminAcademyPanel';
import { DinoAdminCoursesPanel } from './courses/DinoAdminCoursesPanel';
import {
  AdminPaymentSubPage,
  DinoAdminPaymentPortal,
} from './payments/DinoAdminPaymentPortal';
import { DinoAdminAttendanceReportsPanel } from './academy/DinoAdminStep6Panels';
import {
  StudentsByClassChartCard,
  WeeklyLearningActivityChartCard,
} from './DinoAdminOverviewCharts';
import {
  AdminStudentDetailData,
  DinoAdminStudentModal,
} from './DinoAdminStudentModal';
import { DinoBadge } from './DinoBadge';
import { DinoButton } from './DinoButton';
import { DinoCard } from './DinoCard';
import { DinoLanguageSwitch } from './DinoLanguageSwitch';
import { DinoBody, DinoHeading, DinoLabel } from './DinoText';
import { DinoTextInput } from './DinoTextInput';

export interface DinoAdminDashboardScreenProps {
  apiUrl: string;
  platformLabel: string;
  initialSection?: AdminSection;
  initialAcademySubTab?: 'classes' | 'scheduling' | 'live_host' | 'tasks' | 'enrollments';
  onNavigateHome?: () => void;
  onRequireAdminLogin?: () => void;
  onOpenTeacherPortal?: () => void;
}

interface StudentRecord {
  id: number;
  full_name: string;
  email?: string | null;
  phone_number: string;
  class_level: number;
  class_label: string;
  location: string;
  account_status?: string;
  created_at: string;
  last_login_at?: string | null;
  quiz_attempts?: number;
  speaking_attempts?: number;
  games_played?: number;
  best_game_score?: number;
  total_xp?: number;
  coins_balance?: number;
  streak_days?: number;
  progress_percent?: number;
  badges_count?: number;
}

interface AdminGameScoreItem {
  id: number;
  student_id: number;
  student_name: string;
  class_level: number;
  game_type: string;
  challenge_title: string;
  score_percent: number;
  points_earned: number;
  created_at: string;
}

interface ClassCountItem {
  class_level: number;
  label: string;
  count: number;
}

interface DailyCountItem {
  date: string;
  label: string;
  count: number;
}

interface DailyActivityItem {
  date: string;
  label: string;
  quizzes: number;
  speaking: number;
  games: number;
  total: number;
}

interface AdminDashboardData {
  total_students: number;
  filtered_count: number;
  today_registrations: number;
  active_students_count: number;
  total_pdfs: number;
  total_notes: number;
  draft_notes?: number;
  published_notes: number;
  total_quiz_attempts?: number;
  total_speaking_attempts?: number;
  total_game_attempts?: number;
  total_xp_earned?: number;
  ai_status?: string;
  ai_status_label?: string;
  ai_status_detail?: string;
  fallback_active?: boolean;
  class_counts: ClassCountItem[];
  students: StudentRecord[];
  recent_registrations?: StudentRecord[];
  registration_trends?: DailyCountItem[];
  weekly_learning_activity?: DailyActivityItem[];
  recent_game_scores: AdminGameScoreItem[];
}

interface AdminStudentsDirectoryData {
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
  items: StudentRecord[];
}

interface AdminSecuritySettingsData {
  active_admin_username: string;
  active_admin_count: number;
  inactive_admin_count: number;
  active_sessions_count: number;
  last_login_at: string | null;
  ai_status?: string;
  ai_status_label?: string;
  ai_status_detail?: string;
  fallback_active?: boolean;
  scheduled_features: {
    step: string;
    title: string;
    description: string;
    status: string;
  }[];
}

export type AdminSection =
  | 'dashboard'
  | 'students'
  | 'teachers'
  | 'courses'
  | 'payments'
  | 'classes'
  | 'materials'
  | 'direct_pdf'
  | 'notes'
  | 'rounds'
  | 'games'
  | 'fun_zone'
  | 'academy'
  | 'advertisements'
  | 'reports'
  | 'settings';

type DateFilterKey = 'all' | 'today' | '7d' | '30d';
type SortByKey =
  | 'newest'
  | 'oldest'
  | 'name_asc'
  | 'name_desc'
  | 'class_asc'
  | 'points_desc'
  | 'progress_desc';

export function DinoAdminDashboardScreen({
  apiUrl,
  initialSection = 'dashboard',
  initialAcademySubTab,
  onRequireAdminLogin,
  onOpenTeacherPortal,
}: DinoAdminDashboardScreenProps) {
  const { width } = useResponsive();
  const { t, mode: lang } = useLanguage();
  const {
    adminToken: authToken,
    adminUsername: signedInUser,
    hydrated,
    signOutAdmin,
    handleAdminUnauthorized,
  } = useAdminAuth();

  const isDesktop = width >= 960;
  const isCompact = width < 640;

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeSection, setActiveSection] = useState<AdminSection>(initialSection);
  const [paymentMenuExpanded, setPaymentMenuExpanded] = useState(true);
  const [paymentSubPage, setPaymentSubPage] = useState<AdminPaymentSubPage>('pay_dashboard');

  const [dashboard, setDashboard] = useState<AdminDashboardData | null>(null);
  const [loadingDashboard, setLoadingDashboard] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);

  // Student Directory state
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedClass, setSelectedClass] = useState<number | null>(null);
  const [dateFilter, setDateFilter] = useState<DateFilterKey>('all');
  const [sortBy, setSortBy] = useState<SortByKey>('newest');
  const [page, setPage] = useState(1);
  const [directoryData, setDirectoryData] = useState<AdminStudentsDirectoryData | null>(null);
  const [loadingDirectory, setLoadingDirectory] = useState(false);

  // Student Details Modal state
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [selectedStudentDetail, setSelectedStudentDetail] =
    useState<AdminStudentDetailData | null>(null);

  // Reports studio sub-toggle & Settings state
  const [showLearningStudio, setShowLearningStudio] = useState(false);
  const [settingsData, setSettingsData] = useState<AdminSecuritySettingsData | null>(null);
  const [loadingSettings, setLoadingSettings] = useState(false);

  const handleAuthFail = useCallback(() => {
    setDashboard(null);
    handleAdminUnauthorized(
      t(
        'Your admin session expired or was revoked. Please sign in again.',
        'உங்கள் நிர்வாகி அமர்வு முடிந்தது அல்லது ரத்து செய்யப்பட்டது. மீண்டும் உள்நுழையவும்.'
      )
    );
  }, [handleAdminUnauthorized, t]);

  const fetchDashboard = useCallback(
    async (token: string) => {
      setLoadingDashboard(true);
      setDataError(null);
      try {
        const res = await fetch(`${apiUrl}/admin/dashboard`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.status === 401 || res.status === 403) {
          handleAuthFail();
          return;
        }
        const body = await res.json().catch(() => null);
        if (!res.ok) {
          setDataError(body?.error?.message || body?.detail || 'Failed to load dashboard.');
          return;
        }
        const parsedDash = body as AdminDashboardData;
        setDashboard(parsedDash);
      } catch {
        setDataError(
          t(
            `Unable to reach DinoSpeak API at ${apiUrl}.`,
            `DinoSpeak சேவையகத்தைத் தொடர்பு கொள்ள முடியவில்லை.`
          )
        );
      } finally {
        setLoadingDashboard(false);
      }
    },
    [apiUrl, handleAuthFail, t]
  );

  const fetchDirectory = useCallback(
    async (
      token: string,
      opts: {
        search: string;
        classLevel: number | null;
        dateFilter: DateFilterKey;
        sortBy: SortByKey;
        page: number;
      }
    ) => {
      setLoadingDirectory(true);
      try {
        const params = new URLSearchParams();
        if (opts.search.trim()) params.set('search', opts.search.trim());
        if (opts.classLevel !== null) params.set('class_level', String(opts.classLevel));
        params.set('date_filter', opts.dateFilter);
        params.set('sort_by', opts.sortBy);
        params.set('page', String(opts.page));
        params.set('page_size', '8');

        const res = await fetch(`${apiUrl}/admin/students/directory?${params.toString()}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.status === 401 || res.status === 403) {
          handleAuthFail();
          return;
        }
        const body = await res.json().catch(() => null);
        if (res.ok && body) {
          setDirectoryData(body as AdminStudentsDirectoryData);
        }
      } finally {
        setLoadingDirectory(false);
      }
    },
    [apiUrl, handleAuthFail]
  );

  const fetchSettings = useCallback(
    async (token: string) => {
      setLoadingSettings(true);
      try {
        const res = await fetch(`${apiUrl}/admin/settings`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.status === 401 || res.status === 403) {
          handleAuthFail();
          return;
        }
        const body = await res.json().catch(() => null);
        if (res.ok && body) {
          setSettingsData(body as AdminSecuritySettingsData);
        }
      } finally {
        setLoadingSettings(false);
      }
    },
    [apiUrl, handleAuthFail]
  );

  const openStudentDetails = useCallback(
    async (studentId: number) => {
      if (!authToken) return;
      setDetailModalOpen(true);
      setLoadingDetail(true);
      setDetailError(null);
      setSelectedStudentDetail(null);
      try {
        const res = await fetch(`${apiUrl}/admin/students/${studentId}`, {
          headers: { Authorization: `Bearer ${authToken}` },
        });
        if (res.status === 401 || res.status === 403) {
          setDetailModalOpen(false);
          handleAuthFail();
          return;
        }
        const body = await res.json().catch(() => null);
        if (!res.ok) {
          setDetailError(body?.error?.message || body?.detail || 'Failed to load student details.');
          return;
        }
        setSelectedStudentDetail(body as AdminStudentDetailData);
      } catch {
        setDetailError(t('Network error loading student profile.', 'மாணவர் விவரம் பெறுவதில் பிழை.'));
      } finally {
        setLoadingDetail(false);
      }
    },
    [apiUrl, authToken, handleAuthFail, t]
  );

  useEffect(() => {
    if (!hydrated) return;
    if (!authToken) {
      setDashboard(null);
      onRequireAdminLogin?.();
      return;
    }
    void fetchDashboard(authToken);
    void fetchDirectory(authToken, {
      search: searchQuery,
      classLevel: selectedClass,
      dateFilter,
      sortBy,
      page,
    });
    void fetchSettings(authToken);
    // Initial hydration fetch when session becomes ready
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, authToken]);

  useEffect(() => {
    if (!authToken) return;
    void fetchDirectory(authToken, {
      search: searchQuery,
      classLevel: selectedClass,
      dateFilter,
      sortBy,
      page,
    });
  }, [authToken, selectedClass, dateFilter, sortBy, page, fetchDirectory]);

  async function handleLogout() {
    setDashboard(null);
    setDirectoryData(null);
    setSettingsData(null);
    setActiveSection('dashboard');
    await signOutAdmin(apiUrl);
    onRequireAdminLogin?.();
  }

  function handleSelectNav(section: AdminSection) {
    setActiveSection(section);
    setMobileMenuOpen(false);
    if (authToken && section === 'settings') {
      void fetchSettings(authToken);
    }
    if (authToken && (section === 'dashboard' || section === 'games')) {
      void fetchDashboard(authToken);
    }
  }

  function handleClearFilters() {
    setSearchQuery('');
    setSelectedClass(null);
    setDateFilter('all');
    setSortBy('newest');
    setPage(1);
    if (authToken) {
      void fetchDirectory(authToken, {
        search: '',
        classLevel: null,
        dateFilter: 'all',
        sortBy: 'newest',
        page: 1,
      });
    }
  }

  function handleRefreshAll() {
    if (!authToken) return;
    void fetchDashboard(authToken);
    void fetchDirectory(authToken, {
      search: searchQuery,
      classLevel: selectedClass,
      dateFilter,
      sortBy,
      page,
    });
    void fetchSettings(authToken);
  }

  if (!hydrated || !authToken) {
    return null;
  }

  const navItems: { id: AdminSection; icon: string; label: string }[] = [
    { id: 'dashboard', icon: '📊', label: t('Dashboard', 'டாஷ்போர்டு') },
    { id: 'students', icon: '👩‍🎓', label: t('Students', 'மாணவர்கள்') },
    { id: 'teachers', icon: '👩‍🏫', label: t('Teachers', 'ஆசிரியர்கள்') },
    { id: 'courses', icon: '📚', label: t('Courses & Batches', 'பாடங்கள் & குழுக்கள்') },
    { id: 'classes', icon: '🏫', label: t('Class Management', 'வகுப்பு மேலாண்மை') },
    { id: 'direct_pdf', icon: '📄', label: t('Direct PDF Upload', 'நேரடி PDF பதிவேற்றம்') },
    { id: 'notes', icon: '📒', label: t('My Smart Notes', 'என் ஸ்மார்ட் குறிப்புகள்') },
    { id: 'rounds', icon: '🎯', label: t('Learning Rounds (20+)', 'கற்றல் சுற்றுகள் (20+)') },
    { id: 'games', icon: '🎮', label: t('Games & Rewards', 'விளையாட்டு & வெகுமதி') },
    { id: 'fun_zone', icon: '🎡', label: t('Dino Fun Zone', 'டைனோ மகிழ் உலகம்') },
    { id: 'academy', icon: '🎓', label: t('Dino Academy', 'டைனோ அகாடமி') },
    { id: 'advertisements', icon: '📢', label: t('Advertisements', 'விளம்பரங்கள்') },
    { id: 'reports', icon: '📈', label: t('Reports & Analytics', 'அறிக்கைகள் & பகுப்பாய்வு') },
    { id: 'settings', icon: '⚙️', label: t('Settings', 'அமைப்புகள்') },
  ];

  const populatedClassesCount = (dashboard?.class_counts ?? []).filter((c) => c.count > 0).length;
  const recent7DaysRegs = (dashboard?.registration_trends ?? []).reduce((s, d) => s + d.count, 0);

  return (
    <SafeAreaView style={styles.rootBg}>
      <View style={styles.shellRow}>
        {/* DESKTOP EMERALD SIDEBAR (Matching Reference Layout) */}
        {isDesktop ? (
          <View style={styles.sidebarOuter}>
            {/* Top-left White Brand Header */}
            <View style={styles.sidebarBrandTop}>
              <Image source={dinoPeek} style={styles.sidebarLogoImg} resizeMode="contain" />
              <View style={styles.sidebarBrandText}>
                <Text style={styles.brandWordmark}>
                  <Text style={styles.brandDino}>Dino</Text>
                  <Text style={styles.brandSpeak}>Speak</Text>
                </Text>
                <Text style={styles.brandTagline}>
                  {t('Your AI Learning Buddy', 'உங்கள் AI கற்றல் நண்பன்')}
                </Text>
              </View>
            </View>

            {/* Deep Emerald Sidebar Body */}
            <View style={styles.sidebar}>
              <View style={styles.adminPortalPill}>
                <Text style={styles.adminPortalPillText}>
                  👑 {t('Admin Portal', 'நிர்வாக தளம்')}
                </Text>
              </View>

              <ScrollView
                style={styles.sidebarNavScroll}
                contentContainerStyle={styles.navStack}
                showsVerticalScrollIndicator={false}
              >
                {navItems.map((item) => {
                  const active = activeSection === item.id;
                  return (
                    <React.Fragment key={item.id}>
                      <Pressable
                        accessibilityRole="button"
                        onPress={() => handleSelectNav(item.id)}
                        style={[styles.navBtn, active && styles.navBtnActive]}
                      >
                        <Text style={styles.navIcon}>{item.icon}</Text>
                        <Text
                          numberOfLines={1}
                          style={[styles.navText, active && styles.navTextActive]}
                        >
                          {item.label}
                        </Text>
                      </Pressable>

                      {item.id === 'courses' ? (
                        <View style={styles.payGroupWrap}>
                          <Pressable
                            accessibilityRole="button"
                            onPress={() => {
                              setPaymentMenuExpanded((v) => !v);
                              handleSelectNav('payments');
                            }}
                            style={[styles.navBtn, activeSection === 'payments' && styles.navBtnActive]}
                          >
                            <Text style={styles.navIcon}>💳</Text>
                            <Text
                              numberOfLines={1}
                              style={[styles.navText, activeSection === 'payments' && styles.navTextActive]}
                            >
                              {t('Payment Management', 'கட்டண மேலாண்மை')}
                            </Text>
                            <Text style={[styles.navChevron, activeSection === 'payments' && { color: '#065F46' }]}>
                              {paymentMenuExpanded ? '▾' : '▸'}
                            </Text>
                          </Pressable>

                          {paymentMenuExpanded ? (
                            <View style={styles.paySubList}>
                              {(
                                [
                                  { id: 'pay_dashboard', label: t('Payment Dashboard', 'கட்டண டாஷ்போர்டு') },
                                  { id: 'pay_verification', label: t('Payment Verification', 'கட்டணச் சரிபார்ப்பு') },
                                  { id: 'pay_records', label: t('All Payment Records', 'அனைத்து பதிவுகள்') },
                                  { id: 'pay_coupons', label: t('Discount Coupons', 'தள்ளுபடி கூப்பன்கள்') },
                                  { id: 'pay_offline_record', label: t('Record Offline Payment', 'நேரடிக் கட்டணப் பதிவு') },
                                  { id: 'pay_reports', label: t('Reports & Downloads', 'அறிக்கைகள்') },
                                  { id: 'pay_settings', label: t('Payment Settings', 'கட்டண அமைப்புகள்') },
                                ] as { id: AdminPaymentSubPage; label: string }[]
                              ).map((sub) => {
                                const subActive = activeSection === 'payments' && paymentSubPage === sub.id;
                                return (
                                  <Pressable
                                    key={sub.id}
                                    onPress={() => {
                                      setPaymentSubPage(sub.id);
                                      handleSelectNav('payments');
                                    }}
                                    style={[styles.paySubBtn, subActive && styles.paySubBtnActive]}
                                  >
                                    <Text
                                      numberOfLines={1}
                                      style={[styles.paySubTxt, subActive && styles.paySubTxtActive]}
                                    >
                                      • {sub.label}
                                    </Text>
                                  </Pressable>
                                );
                              })}
                            </View>
                          ) : null}
                        </View>
                      ) : null}
                    </React.Fragment>
                  );
                })}
              </ScrollView>

              <View style={styles.sidebarFooter}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('Admin Logout', 'நிர்வாகி வெளியேறு')}
                  onPress={() => void handleLogout()}
                  style={styles.logoutBtn}
                >
                  <Text style={styles.navIcon}>🚪</Text>
                  <Text style={styles.logoutText}>{t('Logout', 'வெளியேறு')}</Text>
                </Pressable>
              </View>
            </View>
          </View>
        ) : null}

        {/* RIGHT MAIN WORKSPACE */}
        <View style={styles.mainColumn}>
          {/* TOP HEADER BAR */}
          <View style={styles.topHeader}>
            <View style={styles.topHeaderLeft}>
              {!isDesktop ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('Toggle admin navigation', 'வழிசெலுத்தலைத் திற')}
                  onPress={() => setMobileMenuOpen((v) => !v)}
                  style={styles.hamburgerBtn}
                >
                  <Text style={styles.hamburgerText}>{mobileMenuOpen ? '✕' : '☰'}</Text>
                </Pressable>
              ) : (
                <View style={styles.headerMonitorBadge}>
                  <Text style={styles.headerMonitorIcon}>
                    {activeSection === 'academy' ? '🎓' : '🖥️'}
                  </Text>
                </View>
              )}
              <View>
                <Text style={styles.headerPortalTitle}>
                  {activeSection === 'dashboard'
                    ? t('Admin Dashboard', 'நிர்வாகி டாஷ்போர்டு')
                    : activeSection === 'payments'
                    ? t('Payment Management', 'கட்டண மேலாண்மை')
                    : navItems.find((n) => n.id === activeSection)?.label || 'Admin Dashboard'}
                </Text>
                <Text style={styles.headerSub}>
                  {activeSection === 'academy'
                    ? t(
                        'Manage live & recorded classes, students, and learning activities',
                        'நேரலை & பதிவு வகுப்புகள், மாணவர்கள் மற்றும் கற்றல் செயல்பாடுகளை நிர்வகிக்கவும்'
                      )
                    : t(
                        'Manage students, content and learning activities',
                        'மாணவர்கள், பாடங்கள் மற்றும் கற்றல் செயல்பாடுகளை நிர்வகிக்கவும்'
                      )}
                </Text>
              </View>
            </View>

            <View style={styles.topHeaderRight}>
              <DinoLanguageSwitch />

              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('View recent registrations', 'சமீபத்திய பதிவுகள்')}
                onPress={() => handleSelectNav('students')}
                style={styles.bellBtn}
              >
                <Text style={styles.bellIcon}>🔔</Text>
                {(dashboard?.today_registrations ?? 0) > 0 ? (
                  <View style={styles.bellDot} />
                ) : null}
              </Pressable>

              <Pressable
                accessibilityRole="button"
                onPress={() => handleSelectNav('settings')}
                style={styles.profilePill}
              >
                <Image source={dinoPeek} style={styles.profileAvatar} resizeMode="contain" />
                {!isCompact ? (
                  <View>
                    <Text style={styles.profileName}>{signedInUser ?? 'Admin'}</Text>
                    <Text style={styles.profileRole}>{t('Administrator', 'நிர்வாகி')}</Text>
                  </View>
                ) : null}
              </Pressable>
            </View>
          </View>

          {/* MOBILE / TABLET COLLAPSIBLE NAV DRAWER */}
          {!isDesktop && mobileMenuOpen ? (
            <View style={styles.mobileDrawer}>
              <View style={styles.mobileBrandRow}>
                <Image source={dinoPeek} style={styles.mobileLogo} resizeMode="contain" />
                <View>
                  <Text style={styles.brandTitle}>DinoSpeak</Text>
                  <Text style={styles.brandTagline}>
                    {t('Your AI Learning Buddy', 'உங்கள் AI கற்றல் நண்பன்')}
                  </Text>
                </View>
              </View>
              <View style={styles.mobileNavGrid}>
                {navItems.map((item) => {
                  const active = activeSection === item.id;
                  return (
                    <Pressable
                      key={item.id}
                      accessibilityRole="button"
                      onPress={() => handleSelectNav(item.id)}
                      style={[styles.mobileNavChip, active && styles.mobileNavChipActive]}
                    >
                      <Text
                        style={[
                          styles.mobileNavChipText,
                          active && styles.mobileNavChipTextActive,
                        ]}
                      >
                        {item.icon} {item.label}
                      </Text>
                    </Pressable>
                  );
                })}
                {(
                  [
                    { id: 'pay_dashboard', label: t('Payment Dashboard', 'கட்டண டாஷ்போர்டு') },
                    { id: 'pay_verification', label: t('Verify Payments', 'சரிபார்') },
                    { id: 'pay_records', label: t('Payment Records', 'பதிவுகள்') },
                    { id: 'pay_coupons', label: t('Coupons', 'கூப்பன்கள்') },
                    { id: 'pay_offline_record', label: t('Record Offline', 'நேரடிப் பதிவு') },
                    { id: 'pay_reports', label: t('Payment Reports', 'அறிக்கைகள்') },
                    { id: 'pay_settings', label: t('Payment Settings', 'அமைப்புகள்') },
                  ] as { id: AdminPaymentSubPage; label: string }[]
                ).map((sub) => {
                  const subAct = activeSection === 'payments' && paymentSubPage === sub.id;
                  return (
                    <Pressable
                      key={sub.id}
                      accessibilityRole="button"
                      onPress={() => {
                        setPaymentSubPage(sub.id);
                        handleSelectNav('payments');
                      }}
                      style={[styles.mobileNavChip, subAct && styles.mobileNavChipActive]}
                    >
                      <Text
                        style={[
                          styles.mobileNavChipText,
                          subAct && styles.mobileNavChipTextActive,
                        ]}
                      >
                        💳 {sub.label}
                      </Text>
                    </Pressable>
                  );
                })}
                <Pressable
                  accessibilityRole="button"
                  onPress={() => void handleLogout()}
                  style={[styles.mobileNavChip, styles.mobileLogoutChip]}
                >
                  <Text style={styles.logoutText}>🚪 {t('Logout', 'வெளியேறு')}</Text>
                </Pressable>
              </View>
            </View>
          ) : null}

          <ScrollView
            style={styles.scrollArea}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            {dataError ? (
              <View style={styles.errorBanner} accessibilityRole="alert">
                <DinoLabel color={colors.error}>{dataError}</DinoLabel>
              </View>
            ) : null}

            {/* SECTION 1: DASHBOARD OVERVIEW (Matching Reference Design) */}
            {activeSection === 'dashboard' ? (
              <View style={styles.sectionStack}>
                {/* Welcome Back Jungle Banner */}
                <ImageBackground
                  source={jungleBackdrop}
                  style={styles.welcomeBanner}
                  imageStyle={styles.welcomeBannerImg}
                >
                  <View style={styles.welcomeOverlay}>
                    <View style={styles.welcomeTextCol}>
                      <Text style={styles.welcomeTitle}>
                        {t(
                          `Welcome Back, ${signedInUser ?? 'Admin'}! 👋`,
                          `நல்வரவு, ${signedInUser ?? 'நிர்வாகி'}! 👋`
                        )}
                      </Text>
                      <Text style={styles.welcomeSub}>
                        {t(
                          "Here's what's happening in DinoSpeak today.",
                          'இன்று DinoSpeak தளத்தில் நடைபெறும் செயல்பாடுகள்.'
                        )}
                      </Text>
                    </View>
                    <Image source={dinoBuddy} style={styles.welcomeMascot} resizeMode="contain" />
                  </View>
                </ImageBackground>

                {/* Zero-Cost Local Engine Status Bar */}
                <DinoCard tone="green" softBackground>
                  <View style={styles.cardInner}>
                    <View style={styles.cardHeadRow}>
                      <View style={styles.recentInfo}>
                        <DinoBadge
                          label={`🟢 ${t('Built-in Free Local Engine Active', 'இலவச உள்ளூர் இயந்திரம் செயல்பாட்டில்')}`}
                          tone="green"
                        />
                        <DinoBody muted>
                          {t(
                            'Zero paid APIs • Keyless Vosk Speech Recognition, Rule-Based English Tutor, Speak with Dino, and Direct PDF Publishing.',
                            'கட்டண API-கள் இல்லை • Vosk பேச்சு அங்கீகாரம், ஆங்கில ஆசிரியர், டைனோ உரையாடல் மற்றும் நேரடி PDF வெளியீடு.'
                          )}
                        </DinoBody>
                      </View>
                    </View>
                  </View>
                </DinoCard>

                {/* 4 Pastel KPI Cards Row */}
                <View style={styles.kpiGrid}>
                  <DinoCard tone="green" softBackground style={styles.kpiCard}>
                    <View style={styles.kpiInnerRow}>
                      <View style={[styles.kpiIconBox, { backgroundColor: '#DCFCE7' }]}>
                        <Text style={styles.kpiIconEmoji}>👥</Text>
                      </View>
                      <View style={styles.kpiMetaCol}>
                        <DinoLabel caption color="#334155">
                          {t('Total Students', 'மொத்த மாணவர்கள்')}
                        </DinoLabel>
                        <DinoHeading variant="h1" color="#0F172A">
                          {dashboard?.total_students ?? 0}
                        </DinoHeading>
                        <DinoLabel caption color="#059669">
                          ↑ +{recent7DaysRegs} {t('last 7 days', 'கடந்த 7 நாட்கள்')}
                        </DinoLabel>
                      </View>
                    </View>
                  </DinoCard>

                  <DinoCard tone="lavender" softBackground style={styles.kpiCard}>
                    <View style={styles.kpiInnerRow}>
                      <View style={[styles.kpiIconBox, { backgroundColor: '#EDE9FE' }]}>
                        <Text style={styles.kpiIconEmoji}>🎓</Text>
                      </View>
                      <View style={styles.kpiMetaCol}>
                        <DinoLabel caption color="#334155">
                          {t('Total Classes', 'மொத்த வகுப்புகள்')}
                        </DinoLabel>
                        <DinoHeading variant="h1" color="#0F172A">
                          12
                        </DinoHeading>
                        <DinoLabel caption color="#6D28D9">
                          {populatedClassesCount} {t('classes enrolled', 'வகுப்புகள் பதிவு')}
                        </DinoLabel>
                      </View>
                    </View>
                  </DinoCard>

                  <DinoCard tone="amber" softBackground style={styles.kpiCard}>
                    <View style={styles.kpiInnerRow}>
                      <View style={[styles.kpiIconBox, { backgroundColor: '#FFEDD5' }]}>
                        <Text style={styles.kpiIconEmoji}>📄</Text>
                      </View>
                      <View style={styles.kpiMetaCol}>
                        <DinoLabel caption color="#334155">
                          {t('Study Materials', 'பாடப் பொருட்கள்')}
                        </DinoLabel>
                        <DinoHeading variant="h1" color="#0F172A">
                          {dashboard?.total_pdfs ?? 0}
                        </DinoHeading>
                        <DinoLabel caption color="#B45309">
                          {t('Uploaded PDFs', 'பதிவேற்றிய PDFகள்')}
                        </DinoLabel>
                      </View>
                    </View>
                  </DinoCard>

                  <DinoCard tone="sky" softBackground style={styles.kpiCard}>
                    <View style={styles.kpiInnerRow}>
                      <View style={[styles.kpiIconBox, { backgroundColor: '#DBEAFE' }]}>
                        <Text style={styles.kpiIconEmoji}>✨</Text>
                      </View>
                      <View style={styles.kpiMetaCol}>
                        <DinoLabel caption color="#334155">
                          {t('Smart Notes', 'ஸ்மார்ட் குறிப்புகள்')}
                        </DinoLabel>
                        <DinoHeading variant="h1" color="#0F172A">
                          {dashboard?.total_notes ?? 0}
                        </DinoHeading>
                        <DinoLabel caption color="#0369A1">
                          {t('Published', 'வெளியிட்டவை')}: {dashboard?.published_notes ?? 0}
                        </DinoLabel>
                      </View>
                    </View>
                  </DinoCard>
                </View>

                {/* Two Charts Row: Students by Class Donut + Weekly Learning Activity Line */}
                <View style={[styles.twoColRow, isCompact && styles.twoColStack]}>
                  <StudentsByClassChartCard
                    totalStudents={dashboard?.total_students ?? 0}
                    classCounts={dashboard?.class_counts ?? []}
                    onSelectClass={(lvl) => {
                      setSelectedClass(lvl);
                      setPage(1);
                      setActiveSection('students');
                    }}
                  />
                  <WeeklyLearningActivityChartCard
                    weeklyActivity={dashboard?.weekly_learning_activity ?? []}
                  />
                </View>

                {/* Bottom Row: Recent Registrations Table + 2x2 Quick Actions */}
                <View style={[styles.twoColRow, !isDesktop && styles.twoColStack]}>
                  <DinoCard tone="green" style={styles.recentCardCol}>
                    <View style={styles.cardInner}>
                      <View style={styles.cardHeadRow}>
                        <DinoHeading variant="h2" color="#0F172A">
                          {t('Recent Registrations', 'சமீபத்திய பதிவுகள்')}
                        </DinoHeading>
                        <Pressable
                          accessibilityRole="button"
                          onPress={() => handleSelectNav('students')}
                        >
                          <Text style={styles.viewAllLink}>
                            {t('View All →', 'அனைத்தும் காண்க →')}
                          </Text>
                        </Pressable>
                      </View>

                      {(dashboard?.recent_registrations ?? []).length === 0 ? (
                        <DinoBody muted>
                          {t(
                            'No student registrations recorded yet.',
                            'இன்னும் மாணவர்கள் பதிவு செய்யவில்லை.'
                          )}
                        </DinoBody>
                      ) : isCompact ? (
                        <View style={styles.listStack}>
                          {(dashboard?.recent_registrations ?? []).slice(0, 5).map((st) => (
                            <Pressable
                              key={st.id}
                              accessibilityRole="button"
                              onPress={() => void openStudentDetails(st.id)}
                              style={styles.recentRow}
                            >
                              <View style={styles.recentInfo}>
                                <DinoLabel color={colors.textPrimary}>{st.full_name}</DinoLabel>
                                <DinoLabel caption color={colors.textSecondary}>
                                  {st.class_label} • {st.email || st.phone_number}
                                </DinoLabel>
                              </View>
                              <DinoBadge
                                label={new Date(st.created_at).toLocaleDateString()}
                                tone="green"
                              />
                            </Pressable>
                          ))}
                        </View>
                      ) : (
                        <View style={styles.tableWrap}>
                          <View style={styles.tableHeaderRow}>
                            <Text style={[styles.tableTh, styles.colName]}>
                              {t('Student Name', 'மாணவர் பெயர்')}
                            </Text>
                            <Text style={[styles.tableTh, styles.colClass]}>
                              {t('Class', 'வகுப்பு')}
                            </Text>
                            <Text style={[styles.tableTh, styles.colEmail]}>
                              {t('Email', 'மின்னஞ்சல்')}
                            </Text>
                            <Text style={[styles.tableTh, styles.colJoined]}>
                              {t('Joined On', 'இணைந்த தேதி')}
                            </Text>
                          </View>

                          {(dashboard?.recent_registrations ?? []).slice(0, 5).map((st) => (
                            <Pressable
                              key={st.id}
                              accessibilityRole="button"
                              onPress={() => void openStudentDetails(st.id)}
                              style={styles.tableBodyRow}
                            >
                              <View style={[styles.colName, styles.tableNameCell]}>
                                <View style={styles.avatarCircle}>
                                  <Text style={styles.avatarInitial}>
                                    {st.full_name.charAt(0).toUpperCase()}
                                  </Text>
                                </View>
                                <Text numberOfLines={1} style={styles.tableTdBold}>
                                  {st.full_name}
                                </Text>
                              </View>
                              <Text style={[styles.tableTd, styles.colClass]}>
                                {st.class_level}
                              </Text>
                              <Text numberOfLines={1} style={[styles.tableTdMuted, styles.colEmail]}>
                                {st.email || st.phone_number}
                              </Text>
                              <Text style={[styles.tableTdMuted, styles.colJoined]}>
                                {new Date(st.created_at).toLocaleDateString('en-GB', {
                                  day: '2-digit',
                                  month: 'short',
                                  year: 'numeric',
                                })}
                              </Text>
                            </Pressable>
                          ))}
                        </View>
                      )}
                    </View>
                  </DinoCard>

                  <DinoCard tone="green" style={styles.quickActionsCol}>
                    <View style={styles.cardInner}>
                      <DinoHeading variant="h2" color="#0F172A">
                        {t('Quick Actions', 'விரைவு செயல்கள்')}
                      </DinoHeading>

                      <View style={styles.quickGrid}>
                        <Pressable
                          accessibilityRole="button"
                          onPress={() => handleSelectNav('direct_pdf')}
                          style={[
                            styles.quickTile,
                            { backgroundColor: '#ECFDF5', borderColor: '#A7F3D0' },
                          ]}
                        >
                          <View style={[styles.quickIconCircle, { backgroundColor: '#D1FAE5' }]}>
                            <Text style={styles.quickEmoji}>☁️</Text>
                          </View>
                          <Text style={styles.quickTitle}>
                            {t('Direct PDF Upload', 'நேரடி PDF பதிவேற்று')}
                          </Text>
                          <Text style={styles.quickSub}>
                            {t('Upload class PDF', 'வகுப்பு PDF சேர்க்க')}
                          </Text>
                        </Pressable>

                        <Pressable
                          accessibilityRole="button"
                          onPress={() => handleSelectNav('rounds')}
                          style={[
                            styles.quickTile,
                            { backgroundColor: '#F3E8FF', borderColor: '#DDD6FE' },
                          ]}
                        >
                          <View style={[styles.quickIconCircle, { backgroundColor: '#EDE9FE' }]}>
                            <Text style={styles.quickEmoji}>🎯</Text>
                          </View>
                          <Text style={styles.quickTitle}>
                            {t('Learning Rounds', 'கற்றல் சுற்றுகள்')}
                          </Text>
                          <Text style={styles.quickSub}>
                            {t('Manage & publish', 'சுற்றுகளை நிர்வகி')}
                          </Text>
                        </Pressable>

                        <Pressable
                          accessibilityRole="button"
                          onPress={() => handleSelectNav('notes')}
                          style={[
                            styles.quickTile,
                            { backgroundColor: '#FEF3C7', borderColor: '#FDE68A' },
                          ]}
                        >
                          <View style={[styles.quickIconCircle, { backgroundColor: '#FFEDD5' }]}>
                            <Text style={styles.quickEmoji}>📖</Text>
                          </View>
                          <Text style={styles.quickTitle}>
                            {t('Publish Notes', 'குறிப்பு வெளியிடு')}
                          </Text>
                          <Text style={styles.quickSub}>
                            {t('Share with students', 'மாணவர்களுடன் பகிர்')}
                          </Text>
                        </Pressable>

                        <Pressable
                          accessibilityRole="button"
                          onPress={() => handleSelectNav('reports')}
                          style={[
                            styles.quickTile,
                            { backgroundColor: '#E0F2FE', borderColor: '#BAE6FD' },
                          ]}
                        >
                          <View style={[styles.quickIconCircle, { backgroundColor: '#DBEAFE' }]}>
                            <Text style={styles.quickEmoji}>📊</Text>
                          </View>
                          <Text style={styles.quickTitle}>
                            {t('View Reports', 'அறிக்கை காண்க')}
                          </Text>
                          <Text style={styles.quickSub}>
                            {t('Track learning progress', 'முன்னேற்றத்தைக் கண்காணி')}
                          </Text>
                        </Pressable>
                      </View>
                    </View>
                  </DinoCard>
                </View>
              </View>
            ) : null}

            {/* SECTION 2: STUDENT MANAGEMENT */}
            {activeSection === 'students' ? (
              <View style={styles.sectionStack}>
                <DinoCard tone="green" softBackground>
                  <View style={styles.cardInner}>
                    <View style={styles.cardHeadRow}>
                      <DinoHeading variant="h1" color="#064E3B">
                        👩‍🎓 {t('Student Directory', 'மாணவர் பட்டியல்')}
                      </DinoHeading>
                      <View style={styles.recentActions}>
                        <DinoBadge
                          label={`${t('Total Matches', 'மொத்தம்')}: ${directoryData?.total ?? 0}`}
                          tone="green"
                        />
                        <DinoButton
                          label={loadingDashboard || loadingDirectory ? t('Refreshing...', 'புதுப்பிக்கிறது...') : t('↻ Refresh', '↻ புதுப்பி')}
                          variant="outline"
                          disabled={loadingDirectory || loadingDashboard}
                          onPress={handleRefreshAll}
                        />
                      </View>
                    </View>

                    <View style={[styles.searchRow, !isCompact && styles.searchRowWide]}>
                      <View style={styles.searchInputWrap}>
                        <DinoTextInput
                          label={t(
                            'Search by Name, Email, or Mobile Number',
                            'பெயர், மின்னஞ்சல் அல்லது கைபேசி எண் மூலம் தேடுக'
                          )}
                          placeholder={t('Type name, email, or phone...', 'தேடுக...')}
                          value={searchQuery}
                          onChangeText={setSearchQuery}
                          onSubmitEditing={() => {
                            setPage(1);
                            if (authToken) {
                              void fetchDirectory(authToken, {
                                search: searchQuery,
                                classLevel: selectedClass,
                                dateFilter,
                                sortBy,
                                page: 1,
                              });
                            }
                          }}
                        />
                      </View>
                      <View style={styles.searchActions}>
                        <DinoButton
                          label={t('Search', 'தேடு')}
                          onPress={() => {
                            setPage(1);
                            if (authToken) {
                              void fetchDirectory(authToken, {
                                search: searchQuery,
                                classLevel: selectedClass,
                                dateFilter,
                                sortBy,
                                page: 1,
                              });
                            }
                          }}
                        />
                        <DinoButton
                          label={t('Clear Filters', 'வடிகட்டியை அழி')}
                          variant="outline"
                          onPress={handleClearFilters}
                        />
                      </View>
                    </View>

                    {/* Class Filters */}
                    <DinoLabel caption color={colors.textSecondary}>
                      {t('Filter by Class (1–12)', 'வகுப்பு வடிகட்டி (1–12)')}
                    </DinoLabel>
                    <View style={styles.chipsWrap}>
                      <Pressable
                        accessibilityRole="button"
                        onPress={() => {
                          setSelectedClass(null);
                          setPage(1);
                        }}
                        style={[styles.chip, selectedClass === null && styles.chipActive]}
                      >
                        <Text
                          style={[
                            styles.chipText,
                            selectedClass === null && styles.chipTextActive,
                          ]}
                        >
                          {t('All Classes', 'அனைத்து வகுப்புகள்')} ({dashboard?.total_students ?? 0})
                        </Text>
                      </Pressable>
                      {(dashboard?.class_counts ?? []).map((cls) => {
                        const active = selectedClass === cls.class_level;
                        return (
                          <Pressable
                            key={cls.class_level}
                            accessibilityRole="button"
                            onPress={() => {
                              setSelectedClass(cls.class_level);
                              setPage(1);
                            }}
                            style={[styles.chip, active && styles.chipActive]}
                          >
                            <Text style={[styles.chipText, active && styles.chipTextActive]}>
                              {t(`Class ${cls.class_level}`, `வகுப்பு ${cls.class_level}`)} ({cls.count})
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>

                    {/* Registration Date Filter & Sorting */}
                    <View style={styles.filterMetaRow}>
                      <View style={styles.filterGroup}>
                        <DinoLabel caption color={colors.textSecondary}>
                          {t('Registration Date', 'பதிவு தேதி')}
                        </DinoLabel>
                        <View style={styles.chipsWrap}>
                          {(
                            [
                              { key: 'all', label: t('All Time', 'அனைத்தும்') },
                              { key: 'today', label: t('Today', 'இன்று') },
                              { key: '7d', label: t('7 Days', '7 நாட்கள்') },
                              { key: '30d', label: t('30 Days', '30 நாட்கள்') },
                            ] as { key: DateFilterKey; label: string }[]
                          ).map((opt) => (
                            <Pressable
                              key={opt.key}
                              accessibilityRole="button"
                              onPress={() => {
                                setDateFilter(opt.key);
                                setPage(1);
                              }}
                              style={[
                                styles.chipSm,
                                dateFilter === opt.key && styles.chipActive,
                              ]}
                            >
                              <Text
                                style={[
                                  styles.chipText,
                                  dateFilter === opt.key && styles.chipTextActive,
                                ]}
                              >
                                {opt.label}
                              </Text>
                            </Pressable>
                          ))}
                        </View>
                      </View>

                      <View style={styles.filterGroup}>
                        <DinoLabel caption color={colors.textSecondary}>
                          {t('Sort Order', 'வரிசைப்படுத்து')}
                        </DinoLabel>
                        <View style={styles.chipsWrap}>
                          {(
                            [
                              { key: 'newest', label: t('Newest', 'புதியவை') },
                              { key: 'oldest', label: t('Oldest', 'பழையவை') },
                              { key: 'name_asc', label: t('Name A–Z', 'பெயர் A–Z') },
                              { key: 'class_asc', label: t('Class 1–12', 'வகுப்பு 1–12') },
                              { key: 'points_desc', label: t('Dino Coins', 'நாணயங்கள்') },
                              { key: 'progress_desc', label: t('Progress %', 'முன்னேற்றம் %') },
                            ] as { key: SortByKey; label: string }[]
                          ).map((opt) => (
                            <Pressable
                              key={opt.key}
                              accessibilityRole="button"
                              onPress={() => {
                                setSortBy(opt.key);
                                setPage(1);
                              }}
                              style={[
                                styles.chipSm,
                                sortBy === opt.key && styles.chipActive,
                              ]}
                            >
                              <Text
                                style={[
                                  styles.chipText,
                                  sortBy === opt.key && styles.chipTextActive,
                                ]}
                              >
                                {opt.label}
                              </Text>
                            </Pressable>
                          ))}
                        </View>
                      </View>
                    </View>
                  </View>
                </DinoCard>

                {/* Directory Rows / Responsive Student Cards */}
                <DinoCard tone="lavender">
                  <View style={styles.cardInner}>
                    {loadingDirectory ? (
                      <DinoBody muted>
                        {t('Loading students from PostgreSQL...', 'மாணவர் பட்டியலைப் பெறுகிறது...')}
                      </DinoBody>
                    ) : !directoryData || directoryData.items.length === 0 ? (
                      <DinoBody muted>
                        {t(
                          'No registered students match these filters.',
                          'இந்த வடிகட்டலுக்குப் பொருந்தும் மாணவர்கள் இல்லை.'
                        )}
                      </DinoBody>
                    ) : (
                      <View style={styles.listStack}>
                        {directoryData.items.map((st) => (
                          <View
                            key={st.id}
                            style={[styles.directoryRow, isDesktop && styles.directoryRowDesktop]}
                          >
                            <View style={styles.dirIdentity}>
                              <DinoHeading variant="h3" color="#064E3B">
                                #{st.id} • {st.full_name}
                              </DinoHeading>
                              <DinoLabel caption color={colors.textSecondary}>
                                📧 {st.email || t('No email', 'மின்னஞ்சல் இல்லை')} • 📱{' '}
                                {st.phone_number}
                              </DinoLabel>
                              <DinoLabel caption color={colors.textMuted}>
                                📅 {t('Registered', 'பதிவு')}:{' '}
                                {new Date(st.created_at).toLocaleDateString()}
                              </DinoLabel>
                            </View>

                            <View style={styles.dirMetrics}>
                              <DinoBadge label={st.class_label} tone="sky" />
                              <DinoBadge
                                label={
                                  st.account_status === 'active'
                                    ? t('Active', 'செயலில்')
                                    : st.account_status || t('Active', 'செயலில்')
                                }
                                tone="green"
                              />
                              <DinoBadge
                                label={`⭐ ${st.total_xp ?? 0} ${t('Pts', 'புள்ளி')}`}
                                tone="amber"
                              />
                              <View style={styles.progressMiniBox}>
                                <DinoLabel caption color="#065F46">
                                  {t('Progress', 'முன்னேற்றம்')}: {st.progress_percent ?? 0}%
                                </DinoLabel>
                                <View style={styles.progressMiniTrack}>
                                  <View
                                    style={[
                                      styles.progressMiniFill,
                                      { width: `${Math.min(100, st.progress_percent ?? 0)}%` },
                                    ]}
                                  />
                                </View>
                              </View>
                              <DinoButton
                                label={t('View Details', 'விவரம் காண்க')}
                                variant="outline"
                                onPress={() => void openStudentDetails(st.id)}
                              />
                            </View>
                          </View>
                        ))}

                        {/* Pagination */}
                        <View style={styles.paginationBar}>
                          <DinoButton
                            label={t('← Previous', '← முந்தையது')}
                            variant="outline"
                            disabled={directoryData.page <= 1}
                            onPress={() => setPage((p) => Math.max(1, p - 1))}
                          />
                          <DinoLabel color={colors.textSecondary}>
                            {t(
                              `Page ${directoryData.page} of ${directoryData.total_pages}`,
                              `பக்கம் ${directoryData.page} / ${directoryData.total_pages}`
                            )}
                          </DinoLabel>
                          <DinoButton
                            label={t('Next →', 'அடுத்தது →')}
                            variant="outline"
                            disabled={directoryData.page >= directoryData.total_pages}
                            onPress={() =>
                              setPage((p) => Math.min(directoryData.total_pages, p + 1))
                            }
                          />
                        </View>
                      </View>
                    )}
                  </View>
                </DinoCard>
              </View>
            ) : null}

            {/* SECTION 3: CLASS MANAGEMENT (1-12) */}
            {activeSection === 'classes' ? (
              <DinoAdminClassesPanel
                apiUrl={apiUrl}
                authToken={authToken}
                onSessionExpired={handleAuthFail}
                onSelectStudent={(id) => void openStudentDetails(id)}
              />
            ) : null}

            {activeSection === 'teachers' ? (
              <DinoAdminTeachersPanel
                apiUrl={apiUrl}
                authToken={authToken}
                onSessionExpired={handleAuthFail}
                onOpenTeacherPortal={onOpenTeacherPortal}
              />
            ) : null}

            {activeSection === 'courses' ? (
              <DinoAdminCoursesPanel
                apiUrl={apiUrl}
                authToken={authToken}
                onUnauthorized={handleAuthFail}
              />
            ) : null}

            {activeSection === 'payments' ? (
              <DinoAdminPaymentPortal
                apiUrl={apiUrl}
                authToken={authToken}
                subPage={paymentSubPage}
                onChangeSubPage={(next) => setPaymentSubPage(next)}
                onNavigateToBatches={() => handleSelectNav('courses')}
                onUnauthorized={handleAuthFail}
              />
            ) : null}

            {/* SECTIONS 4B & 5: DIRECT PDF UPLOAD & MY SMART NOTES */}
            {activeSection === 'materials' || activeSection === 'direct_pdf' || activeSection === 'notes' ? (
              <DinoAdminNotesPanel
                apiUrl={apiUrl}
                authToken={authToken}
                focusSection={activeSection === 'notes' ? 'manage' : 'all'}
                initialStudyMode="direct"
                onSessionExpired={handleAuthFail}
              />
            ) : null}

            {activeSection === 'rounds' ? (
              <DinoAdminRoundsPanel
                apiUrl={apiUrl}
                authToken={authToken}
                onSessionExpired={handleAuthFail}
              />
            ) : null}

            {/* SECTION 6: GAMES & REWARDS */}
            {activeSection === 'fun_zone' ? (
              <DinoAdminFunZonePanel
                apiUrl={apiUrl}
                authToken={authToken}
                onUnauthorized={handleAuthFail}
              />
            ) : null}

            {activeSection === 'academy' ? (
              <DinoAdminAcademyPanel
                apiUrl={apiUrl}
                adminToken={authToken}
                lang={lang}
                initialSubTab={initialAcademySubTab}
              />
            ) : null}

            {activeSection === 'games' ? (
              <View style={styles.sectionStack}>
                <DinoCard tone="coral" softBackground>
                  <View style={styles.cardInner}>
                    <DinoHeading variant="h1" color="#9F1239">
                      🎮 {t('Games & Rewards Overview', 'விளையாட்டுகள் & வெகுமதிகள்')}
                    </DinoHeading>
                    <View style={styles.roadmapRow}>
                      <DinoBadge
                        label={`${t('Total Game Sessions', 'மொத்த விளையாட்டுகள்')}: ${
                          dashboard?.total_game_attempts ?? 0
                        }`}
                        tone="green"
                      />
                      <DinoBadge
                        label={`${t('Total Dino XP Awarded', 'மொத்த XP')}: ${
                          dashboard?.total_xp_earned ?? 0
                        }`}
                        tone="amber"
                      />
                    </View>
                  </View>
                </DinoCard>

                <DinoAdminAdventurePanel
                  apiUrl={apiUrl}
                  authToken={authToken}
                  onSessionExpired={handleAuthFail}
                />

                <DinoCard tone="sky">
                  <View style={styles.cardInner}>
                    <DinoHeading variant="h2" color="#075985">
                      🏅 {t('Recent Student Game Scores', 'சமீபத்திய விளையாட்டு மதிப்பெண்கள்')}
                    </DinoHeading>
                    {(dashboard?.recent_game_scores ?? []).length === 0 ? (
                      <DinoBody muted>
                        {t(
                          'No interactive game scores recorded yet.',
                          'இன்னும் விளையாட்டு மதிப்பெண்கள் பதிவு செய்யவில்லை.'
                        )}
                      </DinoBody>
                    ) : (
                      <View style={styles.listStack}>
                        {(dashboard?.recent_game_scores ?? []).map((g) => (
                          <View key={g.id} style={styles.recentRow}>
                            <View style={styles.recentInfo}>
                              <DinoLabel color={colors.textPrimary}>
                                {g.student_name} •{' '}
                                {t(`Class ${g.class_level}`, `வகுப்பு ${g.class_level}`)}
                              </DinoLabel>
                              <DinoLabel caption color={colors.textSecondary}>
                                {g.challenge_title} ({g.game_type}) •{' '}
                                {new Date(g.created_at).toLocaleDateString()}
                              </DinoLabel>
                            </View>
                            <View style={styles.recentActions}>
                              <DinoBadge
                                label={`${g.score_percent}% • +${g.points_earned} XP`}
                                tone={g.score_percent >= 80 ? 'green' : 'amber'}
                              />
                              <DinoButton
                                label={t('Student Profile', 'மாணவர்')}
                                variant="outline"
                                onPress={() => void openStudentDetails(g.student_id)}
                              />
                            </View>
                          </View>
                        ))}
                      </View>
                    )}
                  </View>
                </DinoCard>

                <DinoAdminEngagementPanel
                  apiUrl={apiUrl}
                  adminToken={authToken}
                  onSessionExpired={handleAuthFail}
                />

                <DinoAdminAttendanceReportsPanel
                  apiUrl={apiUrl}
                  adminToken={authToken}
                  onSessionExpired={handleAuthFail}
                />
              </View>
            ) : null}

            {/* SECTION 6B: ADMIN ADVERTISEMENTS MANAGEMENT */}
            {activeSection === 'advertisements' ? (
              <DinoAdminAdvertisementsPanel
                apiUrl={apiUrl}
                authToken={authToken}
                onUnauthorized={handleAuthFail}
              />
            ) : null}

            {/* SECTION 7: REPORTS & ANALYTICS (+ Optional Grades 1-9 Studio) */}
            {activeSection === 'reports' ? (
              <View style={styles.sectionStack}>
                <DinoAdminEngagementPanel
                  apiUrl={apiUrl}
                  adminToken={authToken}
                  onSessionExpired={handleAuthFail}
                />

                <DinoAdminAttendanceReportsPanel
                  apiUrl={apiUrl}
                  adminToken={authToken}
                  onSessionExpired={handleAuthFail}
                />

                <DinoCard tone="green">
                  <View style={styles.cardInner}>
                    <View style={styles.cardHeadRow}>
                      <View style={{ flex: 1 }}>
                        <DinoHeading variant="h3" color="#065F46">
                          📘 {t('Grades 1–9 Curriculum Studio', 'வகுப்பு 1–9 பாடத்திட்டம்')}
                        </DinoHeading>
                        <DinoLabel caption color={colors.textSecondary}>
                          {t(
                            'Manage Grades 1–9 topics, examples, and quizzes.',
                            'வகுப்பு 1–9 பாடங்கள் மற்றும் வினாடி-வினாக்களை நிர்வகிக்கவும்.'
                          )}
                        </DinoLabel>
                      </View>
                      <DinoButton
                        label={
                          showLearningStudio
                            ? t('Hide Studio', 'மறை')
                            : t('Open Studio', 'திற')
                        }
                        variant="outline"
                        onPress={() => setShowLearningStudio((v) => !v)}
                      />
                    </View>
                  </View>
                </DinoCard>

                {showLearningStudio ? (
                  <DinoAdminLearningPanel
                    apiUrl={apiUrl}
                    authToken={authToken}
                    onSessionExpired={handleAuthFail}
                  />
                ) : null}
              </View>
            ) : null}

            {/* SECTION 8: SETTINGS */}
            {activeSection === 'settings' ? (
              <View style={styles.sectionStack}>
                <DinoCard tone="green" softBackground>
                  <View style={styles.cardInner}>
                    <View style={styles.cardHeadRow}>
                      <DinoHeading variant="h1" color="#064E3B">
                        ⚙️ {t('Owner Admin & Security Settings', 'உரிமையாளர் நிர்வாகி & பாதுகாப்பு')}
                      </DinoHeading>
                      <DinoButton
                        label={
                          loadingSettings ? t('Checking...', 'சோதிக்கிறது...') : t('↻ Check Status', '↻ சரிபார்')
                        }
                        variant="outline"
                        onPress={() => void fetchSettings(authToken)}
                      />
                    </View>

                    <View style={styles.settingsGrid}>
                      <View style={styles.settingBox}>
                        <DinoLabel caption color={colors.textMuted}>
                          {t('Authorized Owner Username', 'அங்கீகரிக்கப்பட்ட உரிமையாளர்')}
                        </DinoLabel>
                        <DinoHeading variant="h3" color="#047857">
                          {settingsData?.active_admin_username ?? signedInUser ?? 'owner'}
                        </DinoHeading>
                      </View>

                      <View style={styles.settingBox}>
                        <DinoLabel caption color={colors.textMuted}>
                          {t('Active Admin Accounts', 'செயலில் உள்ள நிர்வாகி கணக்குகள்')}
                        </DinoLabel>
                        <DinoHeading variant="h3" color="#047857">
                          {settingsData?.active_admin_count ?? 1} / 1 (
                          {t('Single Owner Enforced', 'ஒரே நிர்வாகி')})
                        </DinoHeading>
                      </View>

                      <View style={styles.settingBox}>
                        <DinoLabel caption color={colors.textMuted}>
                          {t('Active DB Sessions / Revoked Prior Admins', 'செயலில் உள்ள அமர்வுகள்')}
                        </DinoLabel>
                        <DinoHeading variant="h3" color={colors.textPrimary}>
                          {settingsData?.active_sessions_count ?? 1}{' '}
                          {t('Active', 'செயலில்')} • {settingsData?.inactive_admin_count ?? 0}{' '}
                          {t('Disabled', 'நிறுத்தப்பட்டது')}
                        </DinoHeading>
                      </View>
                    </View>

                    <View style={styles.cliBox}>
                      <DinoLabel color="#065F46">
                        🔐{' '}
                        {t(
                          'Rotate Owner Credentials Securely (Local Terminal Only)',
                          'உரிமையாளர் கடவுச்சொல்லைப் பாதுகாப்பாக மாற்ற (முனையம் மட்டும்)'
                        )}
                      </DinoLabel>
                      <DinoBody muted>
                        {t(
                          'Public admin signup is permanently disabled. To rotate the sole authorized administrator password via hidden terminal input:',
                          'பொது நிர்வாகி பதிவு நிரந்தரமாக நிறுத்தப்பட்டுள்ளது. முனையம் வழியாக புதிய கடவுச்சொல்லை அமைக்க:'
                        )}
                      </DinoBody>
                      <Text style={styles.cliCode}>
                        d:\DinoSpeak\backend\.venv\Scripts\python.exe d:\DinoSpeak\backend\scripts\setup_admin.py
                      </Text>
                    </View>
                  </View>
                </DinoCard>

                <DinoCard tone="green" softBackground>
                  <View style={styles.cardInner}>
                    <DinoHeading variant="h2" color="#0F172A">
                      🛡️ {t('Zero-Cost Open-Source Engine', 'கட்டணமில்லா திறந்த மூல இயந்திரம்')}
                    </DinoHeading>
                    <DinoBadge
                      label={`🟢 ${t('Active • Vosk STT + Rule-Based Tutor + Direct PDF', 'செயல்பாட்டில் • Vosk + Direct PDF')}`}
                      tone="green"
                    />
                    <DinoBody muted>
                      {t(
                        'All student learning modules, speech recognition, and PDF study materials run completely free on built-in open-source engines without any paid AI APIs.',
                        'அனைத்து கற்றல் தொகுதிகளும் கட்டண AI இன்றி முற்றிலும் இலவச திறந்த மூல இயந்திரங்களில் இயங்குகின்றன.'
                      )}
                    </DinoBody>
                  </View>
                </DinoCard>

                <DinoCard tone="lavender">
                  <View style={styles.cardInner}>
                    <DinoHeading variant="h2" color="#5B21B6">
                      🌐 {t('Language Preference', 'மொழி விருப்பம்')}
                    </DinoHeading>
                    <View style={styles.recentRow}>
                      <DinoBody muted>
                        {t(
                          'Switch the entire Admin Portal interface cleanly between English and Tamil:',
                          'நிர்வாகி தளத்தின் மொழியை ஆங்கிலம் மற்றும் தமிழ் இடையே மாற்றவும்:'
                        )}
                      </DinoBody>
                      <DinoLanguageSwitch />
                    </View>
                  </View>
                </DinoCard>

                <DinoCard tone="amber" softBackground>
                  <View style={styles.cardInner}>
                    <DinoHeading variant="h2" color="#92400E">
                      🗓️ {t('Scheduled Development Phases (Steps 5–7)', 'திட்டமிடப்பட்ட படிகள் (5–7)')}
                    </DinoHeading>
                    {(settingsData?.scheduled_features ?? []).map((item) => (
                      <View key={item.step} style={styles.recentRow}>
                        <View style={styles.recentInfo}>
                          <DinoLabel color={colors.textPrimary}>
                            {item.step}: {item.title}
                          </DinoLabel>
                          <DinoLabel caption color={colors.textSecondary}>
                            {item.description}
                          </DinoLabel>
                        </View>
                        <DinoBadge label={t('Scheduled', 'திட்டமிடப்பட்டது')} tone="amber" />
                      </View>
                    ))}
                  </View>
                </DinoCard>
              </View>
            ) : null}
          </ScrollView>
        </View>
      </View>

      <DinoAdminStudentModal
        visible={detailModalOpen}
        loading={loadingDetail}
        error={detailError}
        detail={selectedStudentDetail}
        onClose={() => setDetailModalOpen(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  rootBg: {
    flex: 1,
    minHeight: 0,
    backgroundColor: '#F0FDF4',
    ...(Platform.OS === 'web'
      ? {
          height: '100%' as unknown as number,
          maxHeight: '100dvh' as unknown as number,
          overflow: 'hidden' as unknown as 'hidden',
          overflowX: 'hidden' as unknown as 'hidden',
        }
      : {}),
  },
  shellRow: {
    flex: 1,
    minHeight: 0,
    flexDirection: 'row',
    width: '100%',
    maxWidth: '100%',
  },
  sidebarOuter: {
    width: 248,
    backgroundColor: '#064E3B',
    borderRightWidth: 1,
    borderRightColor: '#047857',
  },
  sidebarBrandTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: '#FFFFFF',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: '#D1FAE5',
  },
  sidebar: {
    flex: 1,
    backgroundColor: '#064E3B',
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
    paddingHorizontal: spacing.md,
    gap: spacing.sm,
  },
  sidebarLogoImg: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: '#ECFDF5',
  },
  sidebarBrandText: {
    flex: 1,
  },
  brandWordmark: {
    fontSize: 18,
    fontWeight: '900',
  },
  brandDino: {
    color: '#16A34A',
  },
  brandSpeak: {
    color: '#EF4444',
  },
  brandTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  brandTagline: {
    fontSize: 10,
    fontWeight: '700',
    color: '#64748B',
  },
  adminPortalPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: spacing.md,
    borderRadius: radii.md,
    backgroundColor: '#047857',
    borderWidth: 1,
    borderColor: '#10B981',
    marginBottom: spacing.xs,
  },
  adminPortalPillText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FDE68A',
  },
  sidebarNavScroll: {
    flex: 1,
    minHeight: 0,
  },
  navStack: {
    gap: 4,
    paddingBottom: spacing.xs,
  },
  sidebarFooter: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(167, 243, 208, 0.22)',
    paddingTop: spacing.sm,
  },
  navBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: 8,
    paddingHorizontal: spacing.md,
    borderRadius: radii.md,
  },
  navBtnActive: {
    backgroundColor: '#DCFCE7',
    ...cardShadow,
  },
  navIcon: {
    fontSize: 16,
  },
  navText: {
    ...typography.label,
    fontWeight: '700',
    color: '#D1FAE5',
    flex: 1,
  },
  navTextActive: {
    color: '#065F46',
    fontWeight: '900',
  },
  navChevron: {
    fontSize: 12,
    color: '#A7F3D0',
    fontWeight: '900',
  },
  payGroupWrap: {
    gap: 3,
  },
  paySubList: {
    paddingLeft: 18,
    gap: 2,
    marginBottom: 4,
  },
  paySubBtn: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 10,
  },
  paySubBtnActive: {
    backgroundColor: 'rgba(220, 252, 231, 0.92)',
  },
  paySubTxt: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#A7F3D0',
  },
  paySubTxtActive: {
    color: '#064E3B',
    fontWeight: '900',
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: 10,
    paddingHorizontal: spacing.md,
    borderRadius: radii.md,
    marginTop: spacing.xs,
    backgroundColor: 'rgba(225, 29, 72, 0.22)',
  },
  logoutText: {
    ...typography.label,
    color: '#FFE4E6',
    fontWeight: '800',
  },
  mainColumn: {
    flex: 1,
    minHeight: 0,
    minWidth: 0,
    backgroundColor: '#F0FDF4',
  },
  topHeader: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: '#FFFFFF',
    paddingVertical: spacing.sm + 4,
    paddingHorizontal: spacing.lg,
    borderBottomWidth: 1.5,
    borderBottomColor: '#E2E8F0',
  },
  topHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flexShrink: 1,
  },
  headerMonitorBadge: {
    width: 38,
    height: 38,
    borderRadius: radii.md,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerMonitorIcon: {
    fontSize: 18,
  },
  hamburgerBtn: {
    width: 40,
    height: 40,
    borderRadius: radii.md,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  hamburgerText: {
    fontSize: 20,
    fontWeight: '800',
    color: '#065F46',
  },
  headerPortalTitle: {
    fontSize: 19,
    fontWeight: '900',
    color: '#0F172A',
  },
  headerSub: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  topHeaderRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
  bellBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  bellIcon: {
    fontSize: 17,
  },
  bellDot: {
    position: 'absolute',
    top: 7,
    right: 8,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#EF4444',
  },
  profilePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: radii.pill,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  profileAvatar: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#DCFCE7',
  },
  profileName: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
  },
  profileRole: {
    fontSize: 10,
    fontWeight: '700',
    color: '#0284C7',
  },
  mobileDrawer: {
    backgroundColor: '#064E3B',
    padding: spacing.md,
    gap: spacing.sm,
  },
  mobileBrandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  mobileLogo: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#ECFDF5',
  },
  mobileNavGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  mobileNavChip: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  mobileNavChipActive: {
    backgroundColor: '#10B981',
  },
  mobileNavChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#D1FAE5',
  },
  mobileNavChipTextActive: {
    color: '#FFFFFF',
    fontWeight: '900',
  },
  mobileLogoutChip: {
    backgroundColor: 'rgba(225, 29, 72, 0.35)',
  },
  scrollArea: {
    flex: 1,
    minHeight: 0,
  },
  scrollContent: {
    padding: spacing.md,
    gap: spacing.lg,
    width: '100%',
    maxWidth: 1240,
    alignSelf: 'center',
    paddingBottom:
      Platform.OS === 'web'
        ? ('calc(96px + env(safe-area-inset-bottom, 24px))' as unknown as number)
        : spacing.xl * 2,
  },
  errorBanner: {
    backgroundColor: colors.errorSoft,
    borderColor: colors.error,
    borderWidth: 1,
    borderRadius: radii.md,
    padding: spacing.md,
  },
  sectionStack: {
    gap: spacing.md + 4,
    width: '100%',
  },
  welcomeBanner: {
    borderRadius: radii.xl,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: '#A7F3D0',
    ...cardShadow,
  },
  welcomeBannerImg: {
    borderRadius: radii.xl,
  },
  welcomeOverlay: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingVertical: spacing.md + 4,
    paddingHorizontal: spacing.lg,
    backgroundColor: 'rgba(236, 253, 245, 0.86)',
  },
  welcomeTextCol: {
    flex: 1,
    minWidth: 220,
    gap: 4,
    alignItems: 'flex-start',
  },
  welcomeTitle: {
    fontSize: 24,
    fontWeight: '900',
    color: '#064E3B',
  },
  welcomeSub: {
    ...typography.body,
    color: '#1E293B',
    fontWeight: '600',
  },
  welcomeMascot: {
    width: 108,
    height: 108,
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  kpiCard: {
    flex: 1,
    minWidth: 180,
  },
  kpiInnerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm + 2,
  },
  kpiIconBox: {
    width: 48,
    height: 48,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiIconEmoji: {
    fontSize: 22,
  },
  kpiMetaCol: {
    flex: 1,
    gap: 2,
  },
  cardInner: {
    gap: spacing.md,
  },
  cardHeadRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
  },
  twoColRow: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  twoColStack: {
    flexDirection: 'column',
  },
  recentCardCol: {
    flex: 1.35,
    minWidth: 200,
    backgroundColor: '#FFFFFF',
  },
  quickActionsCol: {
    flex: 1,
    minWidth: 200,
    backgroundColor: '#FFFFFF',
  },
  viewAllLink: {
    fontSize: 13,
    fontWeight: '800',
    color: '#059669',
  },
  tableWrap: {
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: radii.md,
    overflow: 'hidden',
  },
  tableHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    paddingVertical: 10,
    paddingHorizontal: spacing.sm + 2,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  tableTh: {
    fontSize: 11,
    fontWeight: '800',
    color: '#475569',
  },
  tableBodyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: spacing.sm + 2,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    backgroundColor: '#FFFFFF',
  },
  colName: {
    flex: 1.4,
    paddingRight: 6,
  },
  colClass: {
    flex: 0.6,
  },
  colEmail: {
    flex: 1.5,
    paddingRight: 6,
  },
  colJoined: {
    flex: 1,
    textAlign: 'right',
  },
  tableNameCell: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  avatarCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#DCFCE7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: {
    fontSize: 12,
    fontWeight: '900',
    color: '#065F46',
  },
  tableTd: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F172A',
  },
  tableTdBold: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0F172A',
    flexShrink: 1,
  },
  tableTdMuted: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  quickGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  quickTile: {
    flexBasis: '47%',
    flexGrow: 1,
    minWidth: 130,
    borderRadius: radii.lg,
    borderWidth: 1.5,
    padding: spacing.md,
    alignItems: 'center',
    gap: 6,
  },
  quickIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickEmoji: {
    fontSize: 20,
  },
  quickTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
    textAlign: 'center',
  },
  quickSub: {
    fontSize: 11,
    fontWeight: '600',
    color: '#475569',
    textAlign: 'center',
  },
  listStack: {
    gap: spacing.sm,
  },
  recentRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: radii.md,
    padding: spacing.sm + 2,
  },
  recentInfo: {
    flex: 1,
    minWidth: 180,
    gap: 2,
  },
  recentActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.xs,
  },
  searchRow: {
    gap: spacing.sm,
  },
  searchRowWide: {
    flexDirection: 'row',
    alignItems: 'flex-end',
  },
  searchInputWrap: {
    flex: 1,
    minWidth: 210,
  },
  searchActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs + 2,
  },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderRadius: radii.pill,
    borderWidth: 1.5,
    borderColor: '#A7F3D0',
    backgroundColor: '#FFFFFF',
  },
  chipSm: {
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 6,
    borderRadius: radii.pill,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
  },
  chipActive: {
    backgroundColor: '#059669',
    borderColor: '#047857',
  },
  chipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#064E3B',
  },
  chipTextActive: {
    color: '#FFFFFF',
  },
  filterMetaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
    paddingTop: spacing.xs,
  },
  filterGroup: {
    flex: 1,
    minWidth: 230,
    gap: 4,
  },
  directoryRow: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#D1FAE5',
    borderRadius: radii.md,
    padding: spacing.md,
    gap: spacing.sm,
  },
  directoryRowDesktop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  dirIdentity: {
    flex: 1,
    minWidth: 220,
    gap: 3,
  },
  dirMetrics: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.sm,
  },
  progressMiniBox: {
    minWidth: 110,
    gap: 3,
  },
  progressMiniTrack: {
    height: 7,
    borderRadius: radii.pill,
    backgroundColor: '#D1FAE5',
    overflow: 'hidden',
  },
  progressMiniFill: {
    height: '100%',
    backgroundColor: '#059669',
  },
  paginationBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  roadmapRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  settingsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  settingBox: {
    flex: 1,
    minWidth: 200,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#A7F3D0',
    borderRadius: radii.md,
    padding: spacing.md,
    gap: 4,
  },
  cliBox: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#A7F3D0',
    borderRadius: radii.md,
    padding: spacing.md,
    gap: spacing.xs,
  },
  cliCode: {
    fontFamily: Platform.OS === 'web' ? 'monospace' : undefined,
    fontSize: 12,
    fontWeight: '700',
    color: '#064E3B',
    backgroundColor: '#ECFDF5',
    padding: spacing.sm,
    borderRadius: radii.sm,
  },
});
