/// <reference path="../assets.d.ts" />
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Image,
  ImageBackground,
  Modal,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import dinoPeek from '../assets/dino-peek.webp';
import forestBannerBg from '../assets/funzone-forest-banner.webp';
import jungleBackdrop from '../assets/jungle-backdrop.webp';
import { useResponsive } from '../hooks/useResponsive';
import { useLanguage } from '../theme/LanguageContext';
import { useNavigationHistory, useRegisterBackStep } from '../theme/NavigationHistoryContext';
import { StudentSessionUser, useStudentAuth } from '../theme/StudentAuthContext';
import { cardShadow, colors, radii } from '../theme/tokens';
import { getChevronSvgUri } from '../utils/dinoGarmentArtwork';
import { configureSpeechApi } from '../utils/speechSupport';
import {
  DINO_3D_ASSETS,
  DINO_CARD_ART,
  DINO_PROP_BADGES,
  getBottomNavIconUri,
} from './DinoCardIllustrations';
import {
  AdventureBadgeItem,
  AdventureMilestoneItem,
  DinoAdventureBadgesView,
} from './DinoAdventureBadgesView';
import { DinoAiTutorChatPanel } from './DinoAiTutorChatPanel';
import { DinoBadge } from './DinoBadge';
import { DinoButton } from './DinoButton';
import { DinoCircularProgressRing } from './DinoCircularProgressRing';
import { DinoLanguageSwitch } from './DinoLanguageSwitch';
import { DinoGrammarPracticeModule } from './DinoGrammarPracticeModule';
import { DinoListeningPracticeModule } from './DinoListeningPracticeModule';
import { DinoModuleRoundsRunner } from './DinoModuleRoundsRunner';
import { DinoPronunciationPracticeModule } from './DinoPronunciationPracticeModule';
import { DinoReadingPracticeModule } from './DinoReadingPracticeModule';
import { DinoShopPanel } from './DinoShopPanel';
import { DinoSpeakingPracticeModule } from './DinoSpeakingPracticeModule';
import { DinoVocabularyPracticeModule } from './DinoVocabularyPracticeModule';
import { DinoBody, DinoHeading, DinoLabel } from './DinoText';
import { DinoTextInput } from './DinoTextInput';
import { TalkingDinoAvatar } from './TalkingDinoAvatar';
import { DinoDrawingStudio } from './fun_zone/DinoDrawingStudio';
import { DinoFunZoneLanding } from './fun_zone/DinoFunZoneLanding';
import { DinoRhymesModule } from './fun_zone/DinoRhymesModule';
import { DinoStorytellingModule } from './fun_zone/DinoStorytellingModule';
import { DinoTraceModule } from './fun_zone/DinoTraceModule';
import {
  ACADEMY_BOOKS_STACK_URI,
  LIVE_WOOD_SIGN_URI,
  STAT_COINS_ICON_URI,
  STAT_PROGRESS_ICON_URI,
  STAT_XP_ICON_URI,
  TARGET_BULLSEYE_URI,
  getLiveClassThumbUri,
} from './academy/AcademyArtwork';
import {
  AcademyClassOut,
  AcademySectionKey,
  resolveAcademyAssetUrl,
} from './academy/AcademyTypes';

function formatDashboardFullDate(
  iso?: string | null,
  fallbackDateStr?: string | null,
  lang: 'en' | 'ta' = 'en',
): string {
  const source = iso || fallbackDateStr;
  if (!source) return lang === 'ta' ? 'தேதி விரைவில்' : 'Date TBD';
  try {
    const dt = new Date(source);
    if (!Number.isNaN(dt.getTime())) {
      return dt.toLocaleDateString('en-GB', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });
    }
  } catch {
    // ignore parse failure
  }
  return String(source);
}
import { DinoAcademyHomeworkQuizzes } from './academy/DinoAcademyHomeworkQuizzes';
import { DinoAcademyLanding } from './academy/DinoAcademyLanding';
import { DinoAcademyLiveClasses } from './academy/DinoAcademyLiveClasses';
import { DinoAcademyMyClasses } from './academy/DinoAcademyMyClasses';
import { DinoAcademyRecordedClasses } from './academy/DinoAcademyRecordedClasses';
import { DinoAcademySchedule } from './academy/DinoAcademySchedule';
import { DinoStudentCoursesModule } from './courses/DinoStudentCoursesModule';

export type DashboardSubView =
  | 'dashboard'
  | 'module'
  | 'progress'
  | 'shop'
  | 'badges'
  | 'profile'
  | 'fun_zone'
  | 'fun_drawing'
  | 'fun_tracing'
  | 'fun_storytelling'
  | 'fun_rhymes'
  | 'academy'
  | 'academy_live'
  | 'academy_recorded'
  | 'academy_schedule'
  | 'academy_my_classes'
  | 'academy_homework'
  | 'courses_explore'
  | 'courses_my';

export interface ActiveModuleSpec {
  module_key: string;
  title: string;
  tamil_title: string;
  emoji: string;
  round_number?: number;
}

export interface DinoStudentDashboardViewProps {
  apiUrl: string;
  student: StudentSessionUser;
  onNavigateLearn?: () => void;
  onNavigateTutor?: () => void;
  onNavigateSpeak?: () => void;
  onNavigateListen?: () => void;
  onNavigateGames?: () => void;
  onNavigateRewards?: () => void;
  onNavigateNotes?: () => void;
}

const LEARNING_DROPDOWN_ITEMS: {
  module_key: string;
  icon: string;
  title: string;
  tamil_title: string;
}[] = [
  { module_key: 'ai_tutor', icon: '🎓', title: 'English Tutor', tamil_title: 'ஆங்கில ஆசிரியர்' },
  { module_key: 'speak_with_dino', icon: '💬', title: 'Speak with Dino', tamil_title: 'டைனோவுடன் பேசுங்கள்' },
  { module_key: 'speaking', icon: '🎙️', title: 'Speaking Practice', tamil_title: 'பேச்சுப் பயிற்சி' },
  { module_key: 'pronunciation', icon: '🗣️', title: 'Pronunciation Practice', tamil_title: 'உச்சரிப்புப் பயிற்சி' },
  { module_key: 'listening', icon: '🎧', title: 'Listening Exercises', tamil_title: 'கேட்டல் பயிற்சிகள்' },
  { module_key: 'grammar', icon: '📗', title: 'Grammar Practice', tamil_title: 'இலக்கணப் பயிற்சி' },
  { module_key: 'vocabulary', icon: '🔤', title: 'Vocabulary Practice', tamil_title: 'சொல்லகராதி பயிற்சி' },
  { module_key: 'reading', icon: '📖', title: 'Reading Practice', tamil_title: 'வாசிப்புப் பயிற்சி' },
];

export function DinoStudentDashboardView({
  apiUrl,
  student,
  onNavigateLearn,
  onNavigateGames,
  onNavigateRewards,
  onNavigateNotes,
}: DinoStudentDashboardViewProps) {
  const { width } = useResponsive();
  const { t, mode } = useLanguage();
  const { sessionToken, profileLoading, signOut, refreshProfile, completeStudentProfile } =
    useStudentAuth();

  const isDesktopLayout = width >= 960;
  const isThreeColModuleGrid = width >= 355;
  const isCompactHeader = width < 520;
  const isTinyMobile = width < 360;
  const isStatsHydrating =
    profileLoading &&
    student.totalXp === 0 &&
    student.coinsBalance === 0 &&
    student.streakDays === 0;

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const drawerWidth = Math.min(340, Math.max(250, Math.round(width * 0.8)));
  const drawerSlideAnim = useRef(new Animated.Value(-360)).current;

  useEffect(() => {
    if (!isDesktopLayout && mobileMenuOpen) {
      drawerSlideAnim.setValue(-drawerWidth);
      Animated.timing(drawerSlideAnim, {
        toValue: 0,
        duration: 210,
        useNativeDriver: true,
      }).start();
    }
  }, [isDesktopLayout, mobileMenuOpen, drawerWidth, drawerSlideAnim]);
  const [learningDropdownOpen, setLearningDropdownOpen] = useState(false);
  const [gamesDropdownOpen, setGamesDropdownOpen] = useState(false);
  const [funZoneDropdownOpen, setFunZoneDropdownOpen] = useState(false);
  const [academyDropdownOpen, setAcademyDropdownOpen] = useState(false);
  const [coursesDropdownOpen, setCoursesDropdownOpen] = useState(false);
  const [rewardsDropdownOpen, setRewardsDropdownOpen] = useState(false);
  const [selectedAcademyClassId, setSelectedAcademyClassId] = useState<number | null>(null);
  const [homeworkInitialTab, setHomeworkInitialTab] = useState<'homework' | 'quiz'>('homework');

  const [badgesPayload, setBadgesPayload] = useState<{
    badges: AdventureBadgeItem[];
    milestones: AdventureMilestoneItem[];
    unlocked_count: number;
    total_count: number;
  }>({ badges: [], milestones: [], unlocked_count: 0, total_count: 0 });

  const [activeView, setActiveView] = useState<DashboardSubView>('dashboard');
  const [activeModule, setActiveModule] = useState<ActiveModuleSpec | null>(null);
  const [liveRoomActive, setLiveRoomActive] = useState(false);
  const [liveJoinedFromCourses, setLiveJoinedFromCourses] = useState(false);

  const navHistory = useNavigationHistory();
  const handleStepBackSubView = useCallback(() => {
    if (
      activeView === 'fun_drawing' ||
      activeView === 'fun_tracing' ||
      activeView === 'fun_storytelling' ||
      activeView === 'fun_rhymes'
    ) {
      setActiveView('fun_zone');
    } else if (activeView === 'academy_live' && liveJoinedFromCourses) {
      setLiveJoinedFromCourses(false);
      setActiveView('courses_my');
    } else if (
      activeView === 'academy_live' ||
      activeView === 'academy_recorded' ||
      activeView === 'academy_schedule' ||
      activeView === 'academy_my_classes' ||
      activeView === 'academy_homework'
    ) {
      setActiveView('academy');
    } else {
      setActiveView('dashboard');
    }
    setActiveModule(null);
  }, [activeView, liveJoinedFromCourses]);

  useRegisterBackStep(
    activeView !== 'dashboard' && !(activeView === 'academy_live' && liveRoomActive),
    `student-view-${activeView}-${activeModule?.module_key || 'root'}`,
    handleStepBackSubView,
  );

  const [refreshing, setRefreshing] = useState(false);
  const [canvasScrollLock, setCanvasScrollLock] = useState(false);
  const [legacyEmailInput, setLegacyEmailInput] = useState('');
  const [legacyStatus, setLegacyStatus] = useState<string | null>(null);
  const [savingEmail, setSavingEmail] = useState(false);

  const [modulesOverview, setModulesOverview] = useState<{
    total_completed_rounds: number;
    total_published_rounds: number;
    recommended_module_key: string;
    recommended_round_number: number;
    modules: {
      module_key: string;
      title: string;
      tamil_title: string;
      emoji: string;
      color_hex: string;
      published_rounds: number;
      completed_rounds: number;
      current_round_number: number;
      progress_percent: number;
    }[];
  } | null>(null);

  const [progressHub, setProgressHub] = useState<{
    progress: {
      total_xp: number;
      coins_balance: number;
      level: number;
      level_title: string;
      next_level_xp: number;
      xp_in_current_level: number;
      total_stars: number;
      quiz_attempts_count: number;
      speaking_attempts_count: number;
      game_attempts_count: number;
      unlocked_badges_count: number;
      total_badges_count: number;
      activities: {
        activity_key: string;
        label: string;
        activity_type: string;
        status: string;
        attempts_count: number;
        best_score_percent: number;
      }[];
    };
    badges: {
      id: number;
      code: string;
      title: string;
      description: string;
      points_value: number;
      unlocked: boolean;
    }[];
    recent_games: {
      id: number;
      game_type: string;
      challenge_title: string;
      score_percent: number;
      correct_count: number;
      total_count: number;
      points_earned: number;
      stars_earned: number;
    }[];
  } | null>(null);
  const [liveAcademyPreview, setLiveAcademyPreview] = useState<AcademyClassOut[]>([]);
  const [recordedAcademyPreview, setRecordedAcademyPreview] = useState<AcademyClassOut[]>([]);

  const loadModulesOverview = useCallback(async () => {
    if (!sessionToken) return;
    try {
      const [ovRes, hubRes, bdgRes, acadRes] = await Promise.all([
        fetch(`${apiUrl}/student/modules/overview`, {
          headers: { Authorization: `Bearer ${sessionToken}` },
        }),
        fetch(`${apiUrl}/student/games/hub`, {
          headers: { Authorization: `Bearer ${sessionToken}` },
        }),
        fetch(`${apiUrl}/student/adventure/badges`, {
          headers: { Authorization: `Bearer ${sessionToken}` },
        }),
        fetch(`${apiUrl}/student/academy/landing`, {
          headers: { Authorization: `Bearer ${sessionToken}` },
        }),
      ]);
      if (ovRes.ok) {
        setModulesOverview(await ovRes.json());
      }
      if (hubRes.ok) {
        setProgressHub(await hubRes.json());
      }
      if (bdgRes.ok) {
        const bj = await bdgRes.json();
        setBadgesPayload({
          badges: bj.badges || [],
          milestones: bj.milestones || [],
          unlocked_count: Number(bj.unlocked_count || 0),
          total_count: Number(bj.total_count || 0),
        });
      }
      if (acadRes.ok) {
        const aj = await acadRes.json();
        const liveList: AcademyClassOut[] = Array.isArray(aj?.live_classes)
          ? aj.live_classes
          : Array.isArray(aj?.upcoming_schedule)
            ? aj.upcoming_schedule
            : [];
        const recList: AcademyClassOut[] = Array.isArray(aj?.recorded_classes)
          ? aj.recorded_classes
          : [];
        setLiveAcademyPreview(liveList.slice(0, 4));
        setRecordedAcademyPreview(recList.slice(0, 6));
      }
    } catch {
      // Non-blocking overview fetch
    }
  }, [apiUrl, sessionToken]);

  useEffect(() => {
    void loadModulesOverview();
  }, [loadModulesOverview]);

  useEffect(() => {
    configureSpeechApi(apiUrl, () => sessionToken);
  }, [apiUrl, sessionToken]);

  useEffect(() => {
    setCanvasScrollLock(false);
  }, [activeView]);

  const practiceTarget = Math.max(1, student.practiceTarget || 10);
  const practicePercent = Math.min(
    100,
    Math.round((student.practiceCompleted / practiceTarget) * 100)
  );
  const lessonsPercent =
    student.lessonsTotal > 0
      ? Math.min(100, Math.round((student.lessonsCompleted / student.lessonsTotal) * 100))
      : 0;
  const fallbackProgressPercent =
    student.lessonsTotal > 0
      ? Math.round((practicePercent + lessonsPercent) / 2)
      : practicePercent;
  const overallProgressPercent =
    modulesOverview && modulesOverview.total_published_rounds > 0
      ? modulesOverview.total_completed_rounds > 0
        ? Math.max(
            1,
            Math.round(
              (modulesOverview.total_completed_rounds / modulesOverview.total_published_rounds) * 100
            )
          )
        : 0
      : fallbackProgressPercent;
  const unifiedBadgesCount =
    student.unlockedBadgesCount ?? badgesPayload.unlocked_count ?? 0;

  const firstName = student.fullName.trim().split(/\s+/)[0] || student.fullName;

  function openStandaloneModule(spec: ActiveModuleSpec) {
    setActiveModule(spec);
    if (LEARNING_DROPDOWN_ITEMS.some((it) => it.module_key === spec.module_key)) {
      setLearningDropdownOpen(true);
    }
    setActiveView('module');
    setMobileMenuOpen(false);
  }

  function handleContinueLearning() {
    if (!modulesOverview) {
      openStandaloneModule({
        module_key: 'ai_tutor',
        title: 'English Tutor',
        tamil_title: 'ஆங்கில ஆசிரியர்',
        emoji: '🎓',
        round_number: 1,
      });
      return;
    }
    const targetMod = modulesOverview.modules.find(
      (m) => m.module_key === modulesOverview.recommended_module_key
    );
    if (modulesOverview.recommended_module_key === 'adventure_world') {
      onNavigateGames?.();
      return;
    }
    if (targetMod) {
      openStandaloneModule({
        module_key: targetMod.module_key,
        title: targetMod.title,
        tamil_title: targetMod.tamil_title,
        emoji: targetMod.emoji,
        round_number: targetMod.current_round_number,
      });
    } else {
      openStandaloneModule({
        module_key: 'grammar',
        title: 'Grammar Practice',
        tamil_title: 'இலக்கணப் பயிற்சி',
        emoji: '📗',
        round_number: 1,
      });
    }
  }

  async function handleRefreshStats() {
    if (refreshing) return;
    setRefreshing(true);
    await refreshProfile(apiUrl);
    await loadModulesOverview();
    setRefreshing(false);
  }

  async function handleSaveMissingEmail() {
    if (savingEmail || !legacyEmailInput.trim()) return;
    setSavingEmail(true);
    setLegacyStatus(null);
    const out = await completeStudentProfile(apiUrl, legacyEmailInput);
    setSavingEmail(false);
    setLegacyStatus(
      out.ok
        ? t('Email saved cleanly!', 'மின்னஞ்சல் சேமிக்கப்பட்டது!')
        : out.error || t('Could not save email.', 'மின்னஞ்சலைச் சேமிக்க முடியவில்லை.')
    );
  }

  // 9 Core Learning & Smart Notes Cards (Genuine 3D Leo Assets + Props, zero flat 2D cartoons)
  const dashboardCards: Array<{
    id: string;
    icon: string;
    dinoImg: any;
    propBadgeUri?: string;
    artUri?: string;
    title: string;
    sub: string;
    bg: string;
    border: string;
    onPress: () => void;
  }> = [
    {
      id: 'ai_tutor',
      icon: '🎓',
      dinoImg: DINO_3D_ASSETS.tutorLaptop,
      title: t('English Tutor', 'ஆங்கில ஆசிரியர்'),
      sub: t('Guided Lessons', 'வழிகாட்டு பாடங்கள்'),
      bg: '#F3E8FF',
      border: '#D8B4FE',
      onPress: () =>
        openStandaloneModule({
          module_key: 'ai_tutor',
          title: 'English Tutor',
          tamil_title: 'ஆங்கில ஆசிரியர்',
          emoji: '🎓',
        }),
    },
    {
      id: 'speak_with_dino',
      icon: '💬',
      dinoImg: DINO_3D_ASSETS.standingBase,
      propBadgeUri: DINO_PROP_BADGES.chatBubbles,
      title: t('Speak with Dino', 'டைனோவுடன் பேசு'),
      sub: t('Friendly Chat', 'நட்பு உரையாடல்'),
      bg: '#E0F2FE',
      border: '#7DD3FC',
      onPress: () =>
        openStandaloneModule({
          module_key: 'speak_with_dino',
          title: 'Speak with Dino',
          tamil_title: 'டைனோவுடன் பேசுங்கள்',
          emoji: '💬',
        }),
    },
    {
      id: 'speaking',
      icon: '🎙️',
      dinoImg: DINO_3D_ASSETS.standingBase,
      propBadgeUri: DINO_PROP_BADGES.microphone,
      title: t('Speaking Practice', 'பேச்சுப் பயிற்சி'),
      sub: t('Practice conversation', 'உரையாடல் பயிற்சி'),
      bg: '#FCE7F3',
      border: '#F9A8D4',
      onPress: () =>
        openStandaloneModule({
          module_key: 'speaking',
          title: 'Speaking Practice',
          tamil_title: 'பேச்சுப் பயிற்சி',
          emoji: '🎙️',
        }),
    },
    {
      id: 'pronunciation',
      icon: '🗣️',
      dinoImg: DINO_3D_ASSETS.funMusic,
      propBadgeUri: DINO_PROP_BADGES.soundWaves,
      title: t('Pronunciation Practice', 'உச்சரிப்புப் பயிற்சி'),
      sub: t('Clear speech mastery', 'தெளிவான உச்சரிப்பு'),
      bg: '#FEF9C3',
      border: '#FCD34D',
      onPress: () =>
        openStandaloneModule({
          module_key: 'pronunciation',
          title: 'Pronunciation Practice',
          tamil_title: 'உச்சரிப்புப் பயிற்சி',
          emoji: '🗣️',
        }),
    },
    {
      id: 'listening',
      icon: '🎧',
      dinoImg: DINO_3D_ASSETS.liveTablet,
      propBadgeUri: DINO_PROP_BADGES.listenAudio,
      title: t('Listening Exercises', 'கேட்டல் பயிற்சிகள்'),
      sub: t('Listen & Answer', 'கேட்டு பதிலளிக்கவும்'),
      bg: '#E0F7FA',
      border: '#67E8F9',
      onPress: () =>
        openStandaloneModule({
          module_key: 'listening',
          title: 'Listening Exercises',
          tamil_title: 'கேட்டல் பயிற்சிகள்',
          emoji: '🎧',
        }),
    },
    {
      id: 'grammar',
      icon: '📗',
      dinoImg: DINO_3D_ASSETS.teacherPointing,
      propBadgeUri: DINO_PROP_BADGES.checklist,
      title: t('Grammar Practice', 'இலக்கணப் பயிற்சி'),
      sub: t('Learn & practice grammar', 'இலக்கணம் கற்கவும்'),
      bg: '#DCFCE7',
      border: '#86EFAC',
      onPress: () =>
        openStandaloneModule({
          module_key: 'grammar',
          title: 'Grammar Practice',
          tamil_title: 'இலக்கணப் பயிற்சி',
          emoji: '📗',
        }),
    },
    {
      id: 'vocabulary',
      icon: '🔤',
      dinoImg: DINO_3D_ASSETS.buddy,
      propBadgeUri: DINO_PROP_BADGES.abcBlocks,
      title: t('Vocabulary Practice', 'சொல்லகராதி பயிற்சி'),
      sub: t('Build new words', 'புதிய சொற்கள் கற்கவும்'),
      bg: '#EDE9FE',
      border: '#C4B5FD',
      onPress: () =>
        openStandaloneModule({
          module_key: 'vocabulary',
          title: 'Vocabulary Practice',
          tamil_title: 'சொல்லகராதி பயிற்சி',
          emoji: '🔤',
        }),
    },
    {
      id: 'reading',
      icon: '📖',
      dinoImg: DINO_3D_ASSETS.funStorytelling,
      title: t('Reading Practice', 'வாசிப்புப் பயிற்சி'),
      sub: t('Read, learn & answer', 'படித்து பதிலளிக்கவும்'),
      bg: '#ECFEFF',
      border: '#A5F3FC',
      onPress: () =>
        openStandaloneModule({
          module_key: 'reading',
          title: 'Reading Practice',
          tamil_title: 'வாசிப்புப் பயிற்சி',
          emoji: '📖',
        }),
    },
    {
      id: 'smart_notes',
      icon: '📒',
      dinoImg: null,
      artUri: DINO_CARD_ART.smartNotes,
      title: t('Smart Notes', 'ஸ்மார்ட் குறிப்புகள்'),
      sub: t('Visual class notes', 'வண்ணக் குறிப்புகள்'),
      bg: '#FFF7ED',
      border: '#FDBA74',
      onPress: () => {
        setMobileMenuOpen(false);
        onNavigateNotes?.();
      },
    },
  ];

  const isLearningActive =
    activeView === 'module' &&
    LEARNING_DROPDOWN_ITEMS.some((it) => it.module_key === activeModule?.module_key);
  const isGamesActive =
    activeView === 'module' &&
    (activeModule?.module_key === 'word_games' || activeModule?.module_key === 'english_games');
  const isFunZoneActive =
    activeView === 'fun_zone' ||
    activeView === 'fun_drawing' ||
    activeView === 'fun_tracing' ||
    activeView === 'fun_storytelling' ||
    activeView === 'fun_rhymes';
  const isAcademyActive =
    activeView === 'academy' ||
    activeView === 'academy_live' ||
    activeView === 'academy_recorded' ||
    activeView === 'academy_schedule' ||
    activeView === 'academy_my_classes' ||
    activeView === 'academy_homework';
  const isCoursesActive =
    activeView === 'courses_explore' || activeView === 'courses_my';
  const isRewardsActive = activeView === 'badges' || activeView === 'shop';

  const featuredLiveClass = (() => {
    if (liveAcademyPreview.length === 0) return null;
    const liveItem = liveAcademyPreview.find((c) => c.status === 'live');
    if (liveItem) return liveItem;
    const upcomingItem = liveAcademyPreview.find(
      (c) => c.status === 'scheduled' || c.status === 'published',
    );
    return upcomingItem ?? liveAcademyPreview[0];
  })();

  function renderDashboardModuleCardsGrid() {
    const colBasis = isThreeColModuleGrid ? '31.5%' : '48%';
    const colMaxWidth = isThreeColModuleGrid ? '32.6%' : '49%';
    const compactCard = width < 440;
    return (
      <View style={[styles.cardsGrid, compactCard && styles.cardsGridCompact]}>
        {dashboardCards.map((card) => (
          <Pressable
            key={card.id}
            accessibilityRole="button"
            accessibilityLabel={card.title}
            onPress={card.onPress}
            style={({ pressed }) => [
              styles.featureCard,
              compactCard && styles.featureCardCompact,
              {
                backgroundColor: card.bg,
                borderColor: card.border,
                flexBasis: colBasis,
                maxWidth: colMaxWidth,
              },
              pressed && styles.cardPressed,
            ]}
          >
            <View style={[styles.featureArtStage, compactCard && styles.featureArtStageCompact]}>
              {card.dinoImg ? (
                <Image
                  source={card.dinoImg}
                  style={[styles.feature3dImg, compactCard && styles.feature3dImgCompact]}
                  resizeMode="contain"
                />
              ) : card.artUri ? (
                <Image
                  source={{ uri: card.artUri }}
                  style={[styles.feature3dImg, compactCard && styles.feature3dImgCompact]}
                  resizeMode="contain"
                />
              ) : null}
              {card.propBadgeUri ? (
                <Image
                  source={{ uri: card.propBadgeUri }}
                  style={[styles.featurePropBadgeImg, compactCard && styles.featurePropBadgeImgCompact]}
                  resizeMode="contain"
                />
              ) : null}
            </View>
            <Text
              numberOfLines={2}
              style={[
                styles.featureTitle,
                compactCard && styles.featureTitleCompact,
                isTinyMobile && { fontSize: 11.5, lineHeight: 14 },
              ]}
            >
              {card.title}
            </Text>
            <Text
              numberOfLines={2}
              style={[
                styles.featureSub,
                compactCard && styles.featureSubCompact,
              ]}
            >
              {card.sub}
            </Text>
          </Pressable>
        ))}
      </View>
    );
  }

  function renderUpcomingClassCard() {
    const lc = featuredLiveClass;
    const isLiveNow = lc?.status === 'live';
    const isCancelled = lc?.status === 'cancelled';
    const isCompleted = lc?.status === 'completed' || lc?.status === 'ended';
    const isWaitingEligible = lc?.status === 'scheduled' || lc?.status === 'published';
    const matchingRecording = lc
      ? recordedAcademyPreview.find(
          (r) =>
            r.subject.toLowerCase() === lc.subject.toLowerCase() &&
            (!lc.topic || r.topic?.toLowerCase() === lc.topic.toLowerCase()),
        ) ?? null
      : null;

    const thumbUri = lc
      ? resolveAcademyAssetUrl(apiUrl, lc.thumbnail_url) ||
        getLiveClassThumbUri(lc.subject, lc.topic || lc.title)
      : getLiveClassThumbUri('Mathematics', 'Live Class');

    const scheduleDayText = lc
      ? formatDashboardFullDate(lc.scheduled_at, lc.scheduled_date_ist, mode)
      : '';
    const scheduleTimeRange = lc
      ? lc.start_time_ist && lc.end_time_ist
        ? `${lc.start_time_ist} - ${lc.end_time_ist}`
        : lc.start_time_ist || ''
      : '';
    const stackFooterCta = width < 500;

    return (
      <View style={styles.upcomingSectionCard}>
        <View style={styles.upcomingPurpleHeader}>
          <View style={styles.upcomingHeaderLeft}>
            <Text style={styles.upcomingHeaderIcon}>📅</Text>
            <Text style={styles.upcomingHeaderTitle}>
              {t('Upcoming Class', 'வரவிருக்கும் வகுப்பு')}
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              setAcademyDropdownOpen(true);
              setSelectedAcademyClassId(null);
              setActiveView('academy_live');
            }}
            style={({ pressed }) => [pressed && { opacity: 0.8 }]}
          >
            <Text style={styles.upcomingViewAllTxt}>{t('View All →', 'அனைத்தும் →')}</Text>
          </Pressable>
        </View>

        {lc ? (
          <View style={styles.upcomingCardInner}>
            <View style={styles.upcomingTopRow}>
              <Image
                source={{ uri: thumbUri }}
                style={[styles.upcomingThumbImg, width < 400 && { width: 64, height: 64 }]}
                resizeMode="cover"
              />
              <View style={styles.upcomingMetaCol}>
                <Text style={styles.upcomingClassTitle}>
                  {mode === 'ta' && lc.tamil_title ? lc.tamil_title : lc.title}
                </Text>
                {lc.topic ? (
                  <Text style={styles.upcomingTopicTxt}>
                    {lc.topic}
                  </Text>
                ) : null}
                <Text style={styles.upcomingScheduleLine}>
                  📅 {scheduleDayText}
                </Text>
                <Text style={styles.upcomingScheduleLine}>
                  {scheduleTimeRange ? `🕒 ${scheduleTimeRange}  •  ` : ''}
                  👩‍🏫 {lc.teacher_name}
                </Text>
              </View>

              {!stackFooterCta ? (
                <View style={styles.upcomingCtaCol}>
                  <View
                    style={[
                      styles.upcomingStatusPill,
                      isLiveNow
                        ? styles.statusPillLive
                        : isCancelled
                          ? styles.statusPillCancelled
                          : isCompleted
                            ? styles.statusPillCompleted
                            : styles.statusPillUpcoming,
                    ]}
                  >
                    <Text
                      style={[
                        styles.upcomingStatusTxt,
                        isLiveNow
                          ? { color: '#FFFFFF' }
                          : isCancelled
                            ? { color: '#991B1B' }
                            : isCompleted
                              ? { color: '#166534' }
                              : { color: '#1D4ED8' },
                      ]}
                    >
                      {isLiveNow
                        ? '● LIVE'
                        : isCancelled
                          ? t('Cancelled', 'ரத்து')
                          : isCompleted
                            ? `✓ ${t('Completed', 'முடிந்தது')}`
                            : `🕒 ${t('Upcoming', 'விரைவில்')}`}
                    </Text>
                  </View>

                  {!isCancelled ? (
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => {
                        setAcademyDropdownOpen(true);
                        if (isLiveNow) {
                          setSelectedAcademyClassId(lc.id);
                          setActiveView('academy_live');
                        } else if (isWaitingEligible) {
                          setSelectedAcademyClassId(lc.id);
                          setActiveView('academy_live');
                        } else if (isCompleted && matchingRecording) {
                          setSelectedAcademyClassId(matchingRecording.id);
                          setActiveView('academy_recorded');
                        } else {
                          setSelectedAcademyClassId(null);
                          setActiveView('academy_live');
                        }
                      }}
                      style={({ pressed }) => [
                        styles.upcomingJoinBtn,
                        isLiveNow
                          ? styles.upcomingJoinBtnLive
                          : isCompleted
                            ? styles.upcomingJoinBtnSecondary
                            : styles.upcomingJoinBtnWait,
                        pressed && { opacity: 0.9 },
                      ]}
                    >
                      <Text
                        style={[
                          styles.upcomingJoinBtnTxt,
                          isCompleted && !matchingRecording && { color: '#1E293B' },
                        ]}
                      >
                        {isLiveNow
                          ? `▶ ${t('Join Class', 'வகுப்பில் சேர்')}`
                          : isCompleted
                            ? matchingRecording
                              ? `▶ ${t('Watch Recording', 'பதிவு பார்')}`
                              : t('View Completed', 'முடிந்த வகுப்பு')
                            : `🔔 ${t('Waiting Room', 'காத்திருப்பு அறை')}`}
                      </Text>
                    </Pressable>
                  ) : null}
                </View>
              ) : null}
            </View>

            {stackFooterCta ? (
              <View style={styles.upcomingMobileFooterRow}>
                <View
                  style={[
                    styles.upcomingStatusPill,
                    isLiveNow
                      ? styles.statusPillLive
                      : isCancelled
                        ? styles.statusPillCancelled
                        : isCompleted
                          ? styles.statusPillCompleted
                          : styles.statusPillUpcoming,
                  ]}
                >
                  <Text
                    style={[
                      styles.upcomingStatusTxt,
                      isLiveNow
                        ? { color: '#FFFFFF' }
                        : isCancelled
                          ? { color: '#991B1B' }
                          : isCompleted
                            ? { color: '#166534' }
                            : { color: '#1D4ED8' },
                    ]}
                  >
                    {isLiveNow
                      ? '● LIVE'
                      : isCancelled
                        ? t('Cancelled', 'ரத்து')
                        : isCompleted
                          ? `✓ ${t('Completed', 'முடிந்தது')}`
                          : `🕒 ${t('Upcoming', 'விரைவில்')}`}
                  </Text>
                </View>

                {!isCancelled ? (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => {
                      setAcademyDropdownOpen(true);
                      if (isLiveNow || isWaitingEligible) {
                        setSelectedAcademyClassId(lc.id);
                        setActiveView('academy_live');
                      } else if (isCompleted && matchingRecording) {
                        setSelectedAcademyClassId(matchingRecording.id);
                        setActiveView('academy_recorded');
                      } else {
                        setSelectedAcademyClassId(null);
                        setActiveView('academy_live');
                      }
                    }}
                    style={({ pressed }) => [
                      styles.upcomingJoinBtn,
                      isLiveNow
                        ? styles.upcomingJoinBtnLive
                        : isCompleted
                          ? styles.upcomingJoinBtnSecondary
                          : styles.upcomingJoinBtnWait,
                      pressed && { opacity: 0.9 },
                    ]}
                  >
                    <Text
                      style={[
                        styles.upcomingJoinBtnTxt,
                        isCompleted && !matchingRecording && { color: '#1E293B' },
                      ]}
                    >
                      {isLiveNow
                        ? `▶ ${t('Join Class', 'வகுப்பில் சேர்')}`
                        : isCompleted
                          ? matchingRecording
                            ? `▶ ${t('Watch Recording', 'பதிவு பார்')}`
                            : t('View Completed', 'முடிந்த வகுப்பு')
                          : `🔔 ${t('Waiting Room', 'காத்திருப்பு அறை')}`}
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            ) : null}
          </View>
        ) : (
          <View style={styles.upcomingEmptyRow}>
            <Text style={styles.upcomingEmptyTxt}>
              {t('No live class scheduled right now.', 'தற்போது நேரலை வகுப்பு திட்டமிடப்படவில்லை.')}
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setAcademyDropdownOpen(true);
                setSelectedAcademyClassId(null);
                setActiveView('academy_live');
              }}
              style={styles.upcomingExplorePill}
            >
              <Text style={styles.upcomingExplorePillTxt}>{t('Explore Classes →', 'வகுப்புகளைப் பார் →')}</Text>
            </Pressable>
          </View>
        )}
      </View>
    );
  }

  function renderThreeExploreRow() {
    const narrowRow = width < 350;
    const verticalCardStyle = width < 760 || isDesktopLayout;
    const showDesc = width >= 820 && !isDesktopLayout;
    return (
      <View style={[styles.exploreThreeRow, narrowRow && styles.bottomSummaryCol]}>
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            setRewardsDropdownOpen(true);
            setActiveView('shop');
          }}
          style={({ pressed }) => [
            styles.exploreCard,
            verticalCardStyle && styles.exploreCardVertical,
            { backgroundColor: '#FDF2F8', borderColor: '#F9A8D4' },
            pressed && styles.cardPressed,
          ]}
        >
          <Image
            source={{ uri: DINO_CARD_ART.dinoShop }}
            style={[styles.exploreArtImg, verticalCardStyle && styles.exploreArtImgCenter]}
            resizeMode="contain"
          />
          <View style={verticalCardStyle ? styles.exploreTextCenter : { flex: 1, minWidth: 0 }}>
            <Text style={[styles.exploreTitle, verticalCardStyle && styles.exploreTitleCenter]}>
              {t('Dino Shop', 'டைனோ கடை')}
            </Text>
            {showDesc ? (
              <Text style={styles.exploreSub}>{t('Dress Leo with hats & outfits', 'உடைகள் & அணிகலன்கள்')}</Text>
            ) : null}
          </View>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          onPress={() => {
            setRewardsDropdownOpen(true);
            setActiveView('badges');
          }}
          style={({ pressed }) => [
            styles.exploreCard,
            verticalCardStyle && styles.exploreCardVertical,
            { backgroundColor: '#FFFBEB', borderColor: '#FDE68A' },
            pressed && styles.cardPressed,
          ]}
        >
          <Image
            source={{ uri: DINO_CARD_ART.badges }}
            style={[styles.exploreArtImg, verticalCardStyle && styles.exploreArtImgCenter]}
            resizeMode="contain"
          />
          <View style={verticalCardStyle ? styles.exploreTextCenter : { flex: 1, minWidth: 0 }}>
            <Text style={[styles.exploreTitle, verticalCardStyle && styles.exploreTitleCenter]}>
              {t('My Badges', 'என் பதக்கங்கள்')}
            </Text>
            <Text style={[styles.exploreBadgeSub, verticalCardStyle && styles.exploreSubCenter]}>
              {t(
                `${isStatsHydrating ? '...' : unifiedBadgesCount} trophies`,
                `${isStatsHydrating ? '...' : unifiedBadgesCount} பதக்கங்கள்`
              )}
            </Text>
          </View>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          onPress={() => onNavigateGames?.()}
          style={({ pressed }) => [
            styles.exploreCard,
            verticalCardStyle && styles.exploreCardVertical,
            { backgroundColor: '#ECFEFF', borderColor: '#67E8F9' },
            pressed && styles.cardPressed,
          ]}
        >
          <Image
            source={{ uri: DINO_CARD_ART.adventureBanner }}
            style={[styles.exploreArtImg, verticalCardStyle && styles.exploreArtImgCenter]}
            resizeMode="contain"
          />
          <View style={verticalCardStyle ? styles.exploreTextCenter : { flex: 1, minWidth: 0 }}>
            <Text style={[styles.exploreTitle, verticalCardStyle && styles.exploreTitleCenter]}>
              {t('Adventure World', 'சாகச உலகம்')}
            </Text>
            {showDesc ? (
              <Text style={styles.exploreSub}>{t('100 rounds & treasure islands', 'சாகச சுற்றுகள்')}</Text>
            ) : null}
          </View>
        </Pressable>
      </View>
    );
  }

  function renderProgressAndRewards(stackVertically: boolean) {
    return (
      <View style={[styles.bottomSummaryRow, stackVertically && styles.bottomSummaryCol]}>
        {/* Card 1: Today's Progress */}
        <View style={styles.summaryCard}>
          <View style={styles.summaryHeaderRow}>
            <Text style={styles.summaryCardTitle}>
              {t("Today's Progress", 'இன்றைய முன்னேற்றம்')}
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => setActiveView('progress')}
            >
              <Text style={styles.linkText}>
                {t('My Learning Journey →', 'என் கற்றல் பயணம் →')}
              </Text>
            </Pressable>
          </View>

          <View style={styles.progressDetailRow}>
            <DinoCircularProgressRing
              percent={overallProgressPercent}
              color="#22C55E"
              trackColor="#DCFCE7"
              centerLabel={`${overallProgressPercent}%`}
              size={72}
            />
            <View style={styles.progressBarCol}>
              <Text style={styles.progressStatusMsg}>
                {overallProgressPercent > 0
                  ? t("Keep going! You're doing great!", 'தொடருங்கள்! அருமை!')
                  : t('Start a round to grow your goal!', 'முதல் சுற்றைத் தொடங்குங்கள்!')}
              </Text>
              <View style={styles.linearBarTrack}>
                <View
                  style={[
                    styles.linearBarFill,
                    { width: `${overallProgressPercent}%` },
                  ]}
                />
              </View>
              <Text style={styles.progressCaption}>
                🎯 {t('Published Rounds:', 'வெளியிடப்பட்ட சுற்றுகள்:')}{' '}
                {modulesOverview?.total_completed_rounds ?? student.practiceCompleted}/
                {modulesOverview?.total_published_rounds ?? practiceTarget}{' '}
                {t('Completed', 'முடிந்தது')}
              </Text>
            </View>
          </View>
        </View>

        {/* Card 2: My Rewards */}
        <View style={styles.summaryCard}>
          <View style={styles.summaryHeaderRow}>
            <Text style={styles.summaryCardTitle}>
              🎁 {t('My Rewards', 'என் வெகுமதிகள்')}
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => setActiveView('shop')}
            >
              <Text style={styles.linkText}>
                {t('Shop →', 'கடை →')}
              </Text>
            </Pressable>
          </View>

          <View style={styles.miniRewardsGrid}>
            <View style={styles.miniRewardTile}>
              <Image source={{ uri: STAT_COINS_ICON_URI }} style={styles.miniTileSvgIcon} resizeMode="contain" />
              <Text style={styles.miniTileVal}>
                {isStatsHydrating ? '...' : student.coinsBalance}
              </Text>
              <Text style={styles.miniTileLbl}>{t('Dino Coins', 'நாணயங்கள்')}</Text>
            </View>
            <View style={styles.miniRewardTile}>
              <Image source={{ uri: STAT_XP_ICON_URI }} style={styles.miniTileSvgIcon} resizeMode="contain" />
              <Text style={styles.miniTileVal}>
                {isStatsHydrating ? '...' : student.totalXp}
              </Text>
              <Text style={styles.miniTileLbl}>XP</Text>
            </View>
            <View style={styles.miniRewardTile}>
              <Text style={styles.miniTileIcon}>🏆</Text>
              <Text style={styles.miniTileVal}>
                {isStatsHydrating ? '...' : unifiedBadgesCount}
              </Text>
              <Text style={styles.miniTileLbl}>{t('Badges', 'பதக்கங்கள்')}</Text>
            </View>
            <View style={styles.miniRewardTile}>
              <Text style={styles.miniTileIcon}>🔥</Text>
              <Text style={styles.miniTileVal}>
                {isStatsHydrating ? '...' : student.streakDays}
              </Text>
              <Text style={styles.miniTileLbl}>{t('Streak', 'தொடர்ச்சி')}</Text>
            </View>
          </View>
        </View>
      </View>
    );
  }

  function renderCategoryCardsSection() {
    const categories = [
      {
        id: 'cat_academy',
        title: t('Dino Academy', 'டைனோ அகாடமி'),
        sub: t('Live, Recorded & Quizzes', 'நேரலை & பதிவு வகுப்புகள்'),
        img: DINO_3D_ASSETS.academyGrad,
        bg: '#EFF6FF',
        border: '#93C5FD',
        onPress: () => {
          setAcademyDropdownOpen(true);
          setActiveView('academy');
        },
      },
      {
        id: 'cat_funzone',
        title: t('Dino Fun Zone', 'மகிழ் உலகம்'),
        sub: t('Draw, Trace, Stories & Rhymes', 'வரைதல், கதை & பாடல்'),
        img: DINO_3D_ASSETS.funPainting,
        bg: '#FFFBEB',
        border: '#FCD34D',
        onPress: () => {
          setFunZoneDropdownOpen(true);
          setActiveView('fun_zone');
        },
      },
      {
        id: 'cat_courses',
        title: t('Courses', 'பாடப்பிரிவுகள்'),
        sub: t('Explore & My Batches', 'வகுப்புகள் & தொகுதிகள்'),
        img: DINO_3D_ASSETS.buddy,
        bg: '#ECFDF5',
        border: '#86EFAC',
        onPress: () => {
          setCoursesDropdownOpen(true);
          setActiveView('courses_explore');
        },
      },
      {
        id: 'cat_games',
        title: t('Games', 'விளையாட்டுகள்'),
        sub: t('Word & English Challenges', 'ஆங்கில விளையாட்டுகள்'),
        img: DINO_3D_ASSETS.adventureChest,
        bg: '#F3E8FF',
        border: '#D8B4FE',
        onPress: () => {
          setGamesDropdownOpen(true);
          openStandaloneModule({
            module_key: 'word_games',
            title: 'Word Games',
            tamil_title: 'சொல் விளையாட்டு',
            emoji: '🎮',
          });
        },
      },
    ];

    const colBasis = width < 350 ? '100%' : '48%';
    return (
      <View style={styles.categoryGrid}>
        {categories.map((cat) => (
          <Pressable
            key={cat.id}
            accessibilityRole="button"
            accessibilityLabel={cat.title}
            onPress={cat.onPress}
            style={({ pressed }) => [
              styles.categoryTileCard,
              {
                backgroundColor: cat.bg,
                borderColor: cat.border,
                flexBasis: colBasis,
                maxWidth: width < 350 ? '100%' : '49%',
              },
              pressed && styles.cardPressed,
            ]}
          >
            <Image source={cat.img} style={styles.categoryTileImg} resizeMode="contain" />
            <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
              <Text style={styles.categoryTileTitle}>{cat.title}</Text>
              <Text style={styles.categoryTileSub}>{cat.sub}</Text>
            </View>
          </Pressable>
        ))}
      </View>
    );
  }

  function renderSidebarNavContent(compactMode: boolean) {

    return (
      <ScrollView
        style={styles.sidebarNavScroll}
        contentContainerStyle={styles.sidebarNavList}
        showsVerticalScrollIndicator={false}
      >
        {/* 1. Dashboard */}
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            setActiveView('dashboard');
            setActiveModule(null);
            setMobileMenuOpen(false);
          }}
          style={({ pressed }) => [
            styles.navRow,
            activeView === 'dashboard' && styles.navRowActive,
            compactMode && styles.navRowCentered,
            pressed && styles.navRowPressed,
          ]}
        >
          <Text style={styles.navIcon}>🏠</Text>
          {!compactMode ? (
            <Text
              numberOfLines={1}
              style={[styles.navLabel, activeView === 'dashboard' && styles.navLabelActive]}
            >
              {t('Dashboard', 'டாஷ்போர்டு')}
            </Text>
          ) : null}
        </Pressable>

        {/* 2. Learning Modules Dropdown (Collapsed by default) */}
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            if (compactMode) {
              setSidebarCollapsed(false);
              setLearningDropdownOpen(true);
            } else {
              setLearningDropdownOpen((v) => !v);
            }
          }}
          style={({ pressed }) => [
            styles.navRow,
            isLearningActive && styles.navRowSubActive,
            compactMode && styles.navRowCentered,
            pressed && styles.navRowPressed,
          ]}
        >
          <Text style={styles.navIcon}>📚</Text>
          {!compactMode ? (
            <>
              <Text
                numberOfLines={1}
                style={[styles.navLabel, isLearningActive && styles.navLabelSubActive]}
              >
                {t('Learning Modules', 'கற்றல் பிரிவுகள்')}
              </Text>
              <View
                style={[
                  styles.chevronWrap,
                  Platform.OS === 'web'
                    ? ({
                        transition: 'transform 180ms ease',
                        transform: [{ rotate: learningDropdownOpen ? '180deg' : '0deg' }],
                      } as any)
                    : undefined,
                ]}
              >
                <Image
                  source={{
                    uri: getChevronSvgUri(
                      'down',
                      isLearningActive ? '#15803D' : '#334155'
                    ),
                  }}
                  style={styles.chevronIconImg}
                  resizeMode="contain"
                />
              </View>
            </>
          ) : null}
        </Pressable>

        {!compactMode && learningDropdownOpen ? (
          <View style={styles.subMenuStack}>
            {LEARNING_DROPDOWN_ITEMS.map((item) => {
              const selected =
                activeView === 'module' && activeModule?.module_key === item.module_key;
              return (
                <Pressable
                  key={item.module_key}
                  accessibilityRole="button"
                  onPress={() => openStandaloneModule({ ...item, emoji: item.icon })}
                  style={({ pressed }) => [
                    styles.subNavRow,
                    selected && styles.subNavRowActive,
                    pressed && styles.navRowPressed,
                  ]}
                >
                  <Text style={styles.subNavIcon}>{item.icon}</Text>
                  <Text
                    numberOfLines={1}
                    style={[styles.subNavLabel, selected && styles.subNavLabelActive]}
                  >
                    {t(item.title, item.tamil_title)}
                  </Text>
                </Pressable>
              );
            })}
            {student.classLevel <= 9 && onNavigateLearn ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  setMobileMenuOpen(false);
                  onNavigateLearn();
                }}
                style={({ pressed }) => [styles.subNavRow, pressed && styles.navRowPressed]}
              >
                <Text style={styles.subNavIcon}>📘</Text>
                <Text numberOfLines={1} style={styles.subNavLabel}>
                  {t(`Class ${student.classLevel} Lessons`, `வகுப்பு ${student.classLevel} பாடங்கள்`)}
                </Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}

        {/* 3. Games Dropdown (Collapsed by default) */}
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            if (compactMode) {
              setSidebarCollapsed(false);
              setGamesDropdownOpen(true);
            } else {
              setGamesDropdownOpen((v) => !v);
            }
          }}
          style={({ pressed }) => [
            styles.navRow,
            isGamesActive && styles.navRowSubActive,
            compactMode && styles.navRowCentered,
            pressed && styles.navRowPressed,
          ]}
        >
          <Text style={styles.navIcon}>🎮</Text>
          {!compactMode ? (
            <>
              <Text
                numberOfLines={1}
                style={[styles.navLabel, isGamesActive && styles.navLabelSubActive]}
              >
                {t('Games & Adventure', 'விளையாட்டுகள்')}
              </Text>
              <View
                style={[
                  styles.chevronWrap,
                  Platform.OS === 'web'
                    ? ({
                        transition: 'transform 180ms ease',
                        transform: [{ rotate: gamesDropdownOpen ? '180deg' : '0deg' }],
                      } as any)
                    : undefined,
                ]}
              >
                <Image
                  source={{
                    uri: getChevronSvgUri(
                      'down',
                      isGamesActive ? '#15803D' : '#334155'
                    ),
                  }}
                  style={styles.chevronIconImg}
                  resizeMode="contain"
                />
              </View>
            </>
          ) : null}
        </Pressable>

        {!compactMode && gamesDropdownOpen ? (
          <View style={styles.subMenuStack}>
            <Pressable
              accessibilityRole="button"
              onPress={() =>
                openStandaloneModule({
                  module_key: 'word_games',
                  title: 'Word Games',
                  tamil_title: 'சொல் விளையாட்டு',
                  emoji: '🔠',
                })
              }
              style={({ pressed }) => [
                styles.subNavRow,
                activeView === 'module' && activeModule?.module_key === 'word_games' && styles.subNavRowActive,
                pressed && styles.navRowPressed,
              ]}
            >
              <Text style={styles.subNavIcon}>🔠</Text>
              <Text
                numberOfLines={1}
                style={[
                  styles.subNavLabel,
                  activeView === 'module' &&
                    activeModule?.module_key === 'word_games' &&
                    styles.subNavLabelActive,
                ]}
              >
                {t('Word Games', 'சொல் விளையாட்டு')}
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              onPress={() =>
                openStandaloneModule({
                  module_key: 'english_games',
                  title: 'English Learning Games',
                  tamil_title: 'ஆங்கில விளையாட்டுகள்',
                  emoji: '🧩',
                })
              }
              style={({ pressed }) => [
                styles.subNavRow,
                activeView === 'module' && activeModule?.module_key === 'english_games' && styles.subNavRowActive,
                pressed && styles.navRowPressed,
              ]}
            >
              <Text style={styles.subNavIcon}>🧩</Text>
              <Text
                numberOfLines={1}
                style={[
                  styles.subNavLabel,
                  activeView === 'module' &&
                    activeModule?.module_key === 'english_games' &&
                    styles.subNavLabelActive,
                ]}
              >
                {t('English Learning Games', 'ஆங்கில விளையாட்டுகள்')}
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setMobileMenuOpen(false);
                onNavigateGames?.();
              }}
              style={({ pressed }) => [styles.subNavRow, pressed && styles.navRowPressed]}
            >
              <Text style={styles.subNavIcon}>🗺️</Text>
              <Text numberOfLines={1} style={styles.subNavLabel}>
                {t('Dino Adventure World', 'டைனோ சாகச உலகம்')}
              </Text>
            </Pressable>
          </View>
        ) : null}

        {/* 3.5. Independent Expandable Dino Fun Zone Section */}
        <View
          style={[
            styles.navRow,
            styles.funZoneSplitRow,
            activeView === 'fun_zone'
              ? styles.navRowActive
              : isFunZoneActive
                ? styles.navRowSubActive
                : null,
            compactMode && styles.navRowCentered,
          ]}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('Dino Fun Zone', 'டைனோ மகிழ் உலகம்')}
            onPress={() => {
              if (compactMode) {
                setSidebarCollapsed(false);
              }
              setActiveView('fun_zone');
              setActiveModule(null);
              setFunZoneDropdownOpen(true);
              setMobileMenuOpen(false);
            }}
            style={styles.funZoneTitleTap}
          >
            <Text style={styles.navIcon}>🎡</Text>
            {!compactMode ? (
              <Text
                numberOfLines={1}
                style={[
                  styles.navLabel,
                  activeView === 'fun_zone'
                    ? styles.navLabelActive
                    : isFunZoneActive
                      ? styles.navLabelSubActive
                      : null,
                ]}
              >
                {t('Dino Fun Zone', 'டைனோ மகிழ் உலகம்')}
              </Text>
            ) : null}
          </Pressable>
          {!compactMode ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('Toggle Dino Fun Zone menu', 'டைனோ மகிழ் உலகப் பட்டியல்')}
              onPress={() => setFunZoneDropdownOpen((v) => !v)}
              style={[
                styles.chevronWrap,
                Platform.OS === 'web'
                  ? ({
                      transition: 'transform 180ms ease',
                      transform: [{ rotate: funZoneDropdownOpen ? '180deg' : '0deg' }],
                    } as any)
                  : undefined,
              ]}
            >
              <Image
                source={{
                  uri: getChevronSvgUri(
                    'down',
                    activeView === 'fun_zone'
                      ? '#FFFFFF'
                      : isFunZoneActive
                        ? '#15803D'
                        : '#334155'
                  ),
                }}
                style={styles.chevronIconImg}
                resizeMode="contain"
              />
            </Pressable>
          ) : null}
        </View>

        {!compactMode && funZoneDropdownOpen ? (
          <View style={styles.subMenuStack}>
            {(
              [
                { view: 'fun_drawing', icon: '🎨', en: 'Drawing & Colouring', ta: 'வரைதல் & வண்ணம்' },
                { view: 'fun_tracing', icon: '✏️', en: 'Trace with Dino', ta: 'டைனோவுடன் எழுது' },
                { view: 'fun_storytelling', icon: '📖', en: 'Storytelling', ta: 'கதை நேரம்' },
                { view: 'fun_rhymes', icon: '🎵', en: 'Rhymes', ta: 'பாடல்கள்' },
              ] as const
            ).map((fz) => {
              const selected = activeView === fz.view;
              return (
                <Pressable
                  key={fz.view}
                  accessibilityRole="button"
                  onPress={() => {
                    setActiveView(fz.view);
                    setActiveModule(null);
                    setFunZoneDropdownOpen(true);
                    setMobileMenuOpen(false);
                  }}
                  style={({ pressed }) => [
                    styles.subNavRow,
                    selected && styles.subNavRowActive,
                    pressed && styles.navRowPressed,
                  ]}
                >
                  <Text style={styles.subNavIcon}>{fz.icon}</Text>
                  <Text
                    numberOfLines={1}
                    style={[styles.subNavLabel, selected && styles.subNavLabelActive]}
                  >
                    {t(fz.en, fz.ta)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ) : null}

        {/* 3.6. Independent Expandable Courses Section */}
        <View
          style={[
            styles.navRow,
            styles.funZoneSplitRow,
            isCoursesActive ? styles.navRowSubActive : null,
            compactMode && styles.navRowCentered,
          ]}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('Courses', 'பாடப்பிரிவுகள்')}
            onPress={() => {
              if (compactMode) setSidebarCollapsed(false);
              setActiveView('courses_explore');
              setActiveModule(null);
              setCoursesDropdownOpen(true);
              setMobileMenuOpen(false);
            }}
            style={styles.funZoneTitleTap}
          >
            <Text style={styles.navIcon}>📚</Text>
            {!compactMode ? (
              <Text
                numberOfLines={1}
                style={[styles.navLabel, isCoursesActive ? styles.navLabelSubActive : null]}
              >
                {t('Courses', 'பாடப்பிரிவுகள்')}
              </Text>
            ) : null}
          </Pressable>
          {!compactMode ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('Toggle Courses menu', 'பாடப்பிரிவுகள் பட்டியல்')}
              onPress={() => setCoursesDropdownOpen((v) => !v)}
              style={styles.chevronWrap}
            >
              <Image
                source={{ uri: getChevronSvgUri('down', isCoursesActive ? '#15803D' : '#334155') }}
                style={styles.chevronIconImg}
                resizeMode="contain"
              />
            </Pressable>
          ) : null}
        </View>

        {!compactMode && coursesDropdownOpen ? (
          <View style={styles.subMenuStack}>
            {(
              [
                { view: 'courses_explore', icon: '🧭', en: 'Explore Courses', ta: 'பாடப்பிரிவுகள்' },
                { view: 'courses_my', icon: '📖', en: 'My Courses', ta: 'என் பாடப்பிரிவுகள்' },
              ] as const
            ).map((sub) => {
              const subActive = activeView === sub.view;
              return (
                <Pressable
                  key={sub.view}
                  accessibilityRole="button"
                  onPress={() => {
                    setActiveView(sub.view);
                    setActiveModule(null);
                    setMobileMenuOpen(false);
                  }}
                  style={[styles.subNavRow, subActive && styles.subNavRowActive]}
                >
                  <Text style={styles.subNavIcon}>{sub.icon}</Text>
                  <Text style={[styles.subNavLabel, subActive && styles.subNavLabelActive]} numberOfLines={1}>
                    {t(sub.en, sub.ta)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ) : null}

        {/* 3.7. Independent Expandable Dino Academy Section (below Fun Zone, above Smart Notes) */}
        <View
          style={[
            styles.navRow,
            styles.funZoneSplitRow,
            activeView === 'academy'
              ? styles.navRowActive
              : isAcademyActive
                ? styles.navRowSubActive
                : null,
            compactMode && styles.navRowCentered,
          ]}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('Dino Academy', 'டைனோ அகாடமி')}
            onPress={() => {
              if (compactMode) {
                setSidebarCollapsed(false);
              }
              setActiveView('academy');
              setActiveModule(null);
              setAcademyDropdownOpen(true);
              setMobileMenuOpen(false);
            }}
            style={styles.funZoneTitleTap}
          >
            <Text style={styles.navIcon}>🎓</Text>
            {!compactMode ? (
              <Text
                numberOfLines={1}
                style={[
                  styles.navLabel,
                  activeView === 'academy'
                    ? styles.navLabelActive
                    : isAcademyActive
                      ? styles.navLabelSubActive
                      : null,
                ]}
              >
                {t('Dino Academy', 'டைனோ அகாடமி')}
              </Text>
            ) : null}
          </Pressable>
          {!compactMode ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('Toggle Dino Academy menu', 'டைனோ அகாடமி பட்டியல்')}
              onPress={() => setAcademyDropdownOpen((v) => !v)}
              style={[
                styles.chevronWrap,
                Platform.OS === 'web'
                  ? ({
                      transition: 'transform 180ms ease',
                      transform: [{ rotate: academyDropdownOpen ? '180deg' : '0deg' }],
                    } as any)
                  : undefined,
              ]}
            >
              <Image
                source={{
                  uri: getChevronSvgUri(
                    'down',
                    activeView === 'academy'
                      ? '#FFFFFF'
                      : isAcademyActive
                        ? '#15803D'
                        : '#334155'
                  ),
                }}
                style={styles.chevronIconImg}
                resizeMode="contain"
              />
            </Pressable>
          ) : null}
        </View>

        {!compactMode && academyDropdownOpen ? (
          <View style={styles.subMenuStack}>
            {(
              [
                { view: 'academy_live', icon: '📡', en: 'Live Classes', ta: 'நேரலை வகுப்புகள்' },
                { view: 'academy_recorded', icon: '🎬', en: 'Recorded Classes', ta: 'பதிவு வகுப்புகள்' },
                { view: 'academy_schedule', icon: '📅', en: 'Class Schedule', ta: 'வகுப்பு அட்டவணை' },
                { view: 'academy_my_classes', icon: '📖', en: 'My Classes', ta: 'என் வகுப்புகள்' },
                { view: 'academy_homework', icon: '✅', en: 'Homework & Quizzes', ta: 'வீட்டுப்பாடம் & வினாடி வினா' },
              ] as const
            ).map((ac) => {
              const selected = activeView === ac.view;
              return (
                <Pressable
                  key={ac.view}
                  accessibilityRole="button"
                  onPress={() => {
                    setActiveView(ac.view);
                    setActiveModule(null);
                    setAcademyDropdownOpen(true);
                    setMobileMenuOpen(false);
                  }}
                  style={({ pressed }) => [
                    styles.subNavRow,
                    selected && styles.subNavRowActive,
                    pressed && styles.navRowPressed,
                  ]}
                >
                  <Text style={styles.subNavIcon}>{ac.icon}</Text>
                  <Text
                    numberOfLines={1}
                    style={[styles.subNavLabel, selected && styles.subNavLabelActive]}
                  >
                    {t(ac.en, ac.ta)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ) : null}

        {/* 4. Smart Notes */}
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            setMobileMenuOpen(false);
            onNavigateNotes?.();
          }}
          style={({ pressed }) => [
            styles.navRow,
            compactMode && styles.navRowCentered,
            pressed && styles.navRowPressed,
          ]}
        >
          <Text style={styles.navIcon}>📒</Text>
          {!compactMode ? (
            <Text numberOfLines={1} style={styles.navLabel}>
              {t('Smart Notes', 'ஸ்மார்ட் குறிப்புகள்')}
            </Text>
          ) : null}
        </Pressable>

        {/* 5. My Learning Journey */}
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            setActiveView('progress');
            setMobileMenuOpen(false);
          }}
          style={({ pressed }) => [
            styles.navRow,
            activeView === 'progress' && styles.navRowActive,
            compactMode && styles.navRowCentered,
            pressed && styles.navRowPressed,
          ]}
        >
          <Text style={styles.navIcon}>🧭</Text>
          {!compactMode ? (
            <Text
              numberOfLines={1}
              style={[styles.navLabel, activeView === 'progress' && styles.navLabelActive]}
            >
              {t('My Learning Journey', 'என் கற்றல் பயணம்')}
            </Text>
          ) : null}
        </Pressable>

        {/* 6. Expandable Rewards & Accessories (Dino Shop + My Badges & Achievements) */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('Rewards & Accessories', 'வெகுமதி & கடை')}
          onPress={() => {
            if (compactMode) {
              setSidebarCollapsed(false);
              setRewardsDropdownOpen(true);
            } else {
              setRewardsDropdownOpen((o) => !o);
            }
          }}
          style={({ pressed }) => [
            styles.navRow,
            (activeView === 'shop' || activeView === 'badges') && styles.navRowSubActive,
            compactMode && styles.navRowCentered,
            pressed && styles.navRowPressed,
          ]}
        >
          <Text style={styles.navIcon}>🎁</Text>
          {!compactMode ? (
            <>
              <Text
                numberOfLines={1}
                style={[
                  styles.navLabel,
                  (activeView === 'shop' || activeView === 'badges') && styles.navLabelSubActive,
                ]}
              >
                {t('Rewards & Shop', 'வெகுமதி & கடை')}
              </Text>
              <View
                style={[
                  styles.chevronWrap,
                  Platform.OS === 'web'
                    ? ({
                        transition: 'transform 180ms ease',
                        transform: [{ rotate: rewardsDropdownOpen ? '180deg' : '0deg' }],
                      } as any)
                    : undefined,
                ]}
              >
                <Image
                  source={{
                    uri: getChevronSvgUri(
                      'down',
                      activeView === 'shop' || activeView === 'badges' ? '#15803D' : '#334155'
                    ),
                  }}
                  style={styles.chevronIconImg}
                  resizeMode="contain"
                />
              </View>
            </>
          ) : null}
        </Pressable>

        {!compactMode && rewardsDropdownOpen ? (
          <View style={styles.subMenuStack}>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setActiveView('shop');
                setMobileMenuOpen(false);
              }}
              style={({ pressed }) => [
                styles.subNavRow,
                activeView === 'shop' && styles.subNavRowActive,
                pressed && styles.navRowPressed,
              ]}
            >
              <Text style={styles.subNavIcon}>🛍️</Text>
              <Text
                numberOfLines={1}
                style={[styles.subNavLabel, activeView === 'shop' && styles.subNavLabelActive]}
              >
                {t('Dino Shop', 'டைனோ கடை')}
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setActiveView('badges');
                setMobileMenuOpen(false);
              }}
              style={({ pressed }) => [
                styles.subNavRow,
                activeView === 'badges' && styles.subNavRowActive,
                pressed && styles.navRowPressed,
              ]}
            >
              <Text style={styles.subNavIcon}>🏆</Text>
              <Text
                numberOfLines={1}
                style={[styles.subNavLabel, activeView === 'badges' && styles.subNavLabelActive]}
              >
                {t('My Badges & Achievements', 'பதக்கங்கள் & சாதனைகள்')}
              </Text>
            </Pressable>
          </View>
        ) : null}

        {/* 7. Profile */}
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            setActiveView('profile');
            setMobileMenuOpen(false);
          }}
          style={({ pressed }) => [
            styles.navRow,
            activeView === 'profile' && styles.navRowActive,
            compactMode && styles.navRowCentered,
            pressed && styles.navRowPressed,
          ]}
        >
          <Text style={styles.navIcon}>👤</Text>
          {!compactMode ? (
            <Text
              numberOfLines={1}
              style={[styles.navLabel, activeView === 'profile' && styles.navLabelActive]}
            >
              {t('Profile', 'சுயவிவரம்')}
            </Text>
          ) : null}
        </Pressable>

        {/* 8. Logout */}
        <Pressable
          accessibilityRole="button"
          onPress={() => void signOut(apiUrl)}
          style={({ pressed }) => [
            styles.navRow,
            styles.navRowLogout,
            compactMode && styles.navRowCentered,
            pressed && styles.navRowPressed,
          ]}
        >
          <Text style={styles.navIcon}>🚪</Text>
          {!compactMode ? (
            <Text numberOfLines={1} style={[styles.navLabel, styles.navLabelLogout]}>
              {t('Logout', 'வெளியேறு')}
            </Text>
          ) : null}
        </Pressable>
      </ScrollView>
    );
  }

  return (
    <SafeAreaView style={styles.safeRoot}>
      <View style={[styles.shellRow, !isDesktopLayout && styles.shellCol]}>
        {/* DESKTOP WHITE SIDEBAR MATCHING REFERENCE */}
        {isDesktopLayout ? (
          <View
            style={[
              styles.sidebar,
              sidebarCollapsed ? styles.sidebarCollapsed : styles.sidebarExpanded,
            ]}
          >
            <View style={styles.sidebarBrandRow}>
              <Image
                source={dinoPeek}
                style={styles.sidebarLogoImg}
                accessibilityLabel="DinoSpeak logo"
              />
              {!sidebarCollapsed ? (
                <View style={styles.sidebarBrandTextCol}>
                  <Text style={styles.brandWordmark}>
                    <Text style={styles.brandDino}>Dino</Text>
                    <Text style={styles.brandSpeak}>Speak</Text>
                  </Text>
                  <Text style={styles.sidebarTagline} numberOfLines={1}>
                    {t('Your AI Learning Buddy', 'உங்கள் AI கற்றல் நண்பன்')}
                  </Text>
                </View>
              ) : null}
            </View>

            {renderSidebarNavContent(sidebarCollapsed)}

            {/* Static Bottom-Left Jungle Leaf Accent matching Reference Sidebar */}
            {!sidebarCollapsed ? (
              <View style={styles.sidebarFoliageAccent} pointerEvents="none">
                <Text style={styles.sidebarFoliageText}>🌿 🌼 🌱</Text>
              </View>
            ) : null}
          </View>
        ) : null}

        {/* RIGHT MAIN JUNGLE WORKSPACE (Full available width beside sidebar) */}
        <View style={styles.mainColumn}>
          {/* Top Header Bar: Hamburger + Class (Left) | EN/Tamil + Profile (Right) */}
          <View style={[styles.topHeader, width < 420 && styles.topHeaderCompact]}>
            <View style={styles.topHeaderLeft}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('Toggle navigation menu', 'பட்டியை மாற்று')}
                onPress={() => {
                  if (isDesktopLayout) {
                    setSidebarCollapsed((c) => !c);
                  } else {
                    setMobileMenuOpen((m) => !m);
                  }
                }}
                style={styles.hamburgerBtn}
              >
                <Text style={styles.hamburgerIcon}>☰</Text>
              </Pressable>

              {!isDesktopLayout && (width >= 450 || activeView !== 'dashboard') ? (
                <Text style={[styles.mobileBrandTitle, width < 480 && { fontSize: 16 }]}>
                  <Text style={styles.brandDino}>Dino</Text>
                  <Text style={styles.brandSpeak}>Speak</Text>
                </Text>
              ) : null}

              {activeView === 'dashboard' ? (
                <View style={styles.headerDashboardPill}>
                  <Text style={styles.headerPageTitleTxt}>
                    {width >= 355 ? '🏠 ' : ''}{t('Dashboard', 'முகப்பு')}
                  </Text>
                </View>
              ) : (
                <View style={styles.subpageHeaderGroup}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t('Back', 'பின்செல்')}
                    onPress={() => {
                      if (navHistory?.goBack()) {
                        return;
                      }
                      handleStepBackSubView();
                    }}
                    style={({ pressed }) => [
                      styles.cleanBackIconBtn,
                      pressed && styles.navRowPressed,
                    ]}
                  >
                    <Image
                      source={{ uri: getChevronSvgUri('left', '#14532D') }}
                      style={styles.backArrowIconImg}
                      resizeMode="contain"
                    />
                    {!isCompactHeader ? (
                      <Text style={styles.cleanBackBtnTxt}>
                        {t('Back', 'திரும்பு')}
                      </Text>
                    ) : null}
                  </Pressable>
                  {width >= 680 ? (
                    <View style={styles.headerPageTitlePill}>
                      <Text numberOfLines={1} style={styles.headerPageTitleTxt}>
                        {activeView === 'shop'
                          ? t('Dino Shop & Outfit Studio', 'டைனோ கடை & உடைகள்')
                          : activeView === 'badges'
                            ? t('My Badges & Achievements', 'பதக்கங்கள் & சாதனைகள்')
                            : activeView === 'progress'
                              ? t('My Learning Journey', 'என் கற்றல் பயணம்')
                              : activeView === 'profile'
                                ? t('Profile', 'சுயவிவரம்')
                                : activeView === 'fun_zone'
                                  ? t('Dino Fun Zone', 'டைனோ மகிழ் உலகம்')
                                  : activeView === 'fun_drawing'
                                    ? t('Drawing & Colouring', 'வரைதல் & வண்ணம்')
                                    : activeView === 'fun_tracing'
                                      ? t('Trace with Dino', 'டைனோவுடன் எழுது')
                                      : activeView === 'fun_storytelling'
                                        ? t('Storytelling', 'கதை நேரம்')
                                        : activeView === 'fun_rhymes'
                                          ? t('Rhymes', 'பாடல்கள்')
                                          : activeView === 'academy'
                                            ? t('Dino Academy', 'டைனோ அகாடமி')
                                            : activeView === 'academy_live'
                                              ? t('Live Classes', 'நேரலை வகுப்புகள்')
                                              : activeView === 'academy_recorded'
                                                ? t('Recorded Classes', 'பதிவு வகுப்புகள்')
                                                : activeView === 'academy_schedule'
                                                  ? t('Class Schedule', 'வகுப்பு அட்டவணை')
                                                  : activeView === 'academy_my_classes'
                                                    ? t('My Classes', 'என் வகுப்புகள்')
                                                    : activeView === 'academy_homework'
                                                      ? t('Homework & Quizzes', 'வீட்டுப்பாடம் & வினாடி வினா')
                                                      : activeView === 'courses_explore'
                                                        ? t('Explore Courses', 'பாடப்பிரிவுகள்')
                                                        : activeView === 'courses_my'
                                                          ? t('My Courses', 'என் பாடப்பிரிவுகள்')
                                                          : activeModule
                                                        ? t(activeModule.title, activeModule.tamil_title)
                                                        : t('Dashboard', 'டாஷ்போர்டு')}
                      </Text>
                    </View>
                  ) : null}
                </View>
              )}
            </View>

            <View style={styles.topHeaderRight}>
              <DinoLanguageSwitch variant={isCompactHeader ? 'header' : 'auth'} />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('Open student profile', 'மாணவர் சுயவிவரத்தைத் திற')}
                onPress={() => {
                  setActiveView('profile');
                  setMobileMenuOpen(false);
                }}
                style={({ pressed }) => [
                  styles.avatarPill,
                  isCompactHeader && styles.avatarPillCompact,
                  pressed && styles.navRowPressed,
                ]}
              >
                <Text style={styles.avatarEmoji}>👤</Text>
                {!isCompactHeader ? (
                  <Text style={styles.avatarName} numberOfLines={1}>
                    {firstName}
                  </Text>
                ) : null}
              </Pressable>
            </View>
          </View>

          {/* Adaptive Mobile Subpage Title Strip (Omitted for module, fun_zone, drawing, tracing, storytelling, rhymes & active live classroom whose views render title cleanly) */}
          {width < 680 &&
          activeView !== 'dashboard' &&
          activeView !== 'module' &&
          activeView !== 'fun_zone' &&
          activeView !== 'fun_drawing' &&
          activeView !== 'fun_tracing' &&
          activeView !== 'fun_storytelling' &&
          activeView !== 'fun_rhymes' &&
          activeView !== 'academy' &&
          activeView !== 'academy_live' &&
          activeView !== 'academy_recorded' &&
          activeView !== 'academy_schedule' &&
          activeView !== 'academy_my_classes' &&
          activeView !== 'academy_homework' ? (
            <View style={styles.mobileSubpageTitleBar}>
              <Text style={styles.mobileSubpageTitleTxt}>
                {activeView === 'shop'
                  ? `🛍️ ${t('Dino Shop & Outfit Studio', 'டைனோ கடை & உடைகள்')}`
                  : activeView === 'badges'
                    ? `🏆 ${t('My Badges & Achievements', 'பதக்கங்கள் & சாதனைகள்')}`
                    : activeView === 'progress'
                      ? `🧭 ${t('My Learning Journey', 'என் கற்றல் பயணம்')}`
                      : activeView === 'profile'
                        ? `👤 ${t('Student Profile', 'மாணவர் சுயவிவரம்')}`
                        : activeView === 'courses_explore'
                                                ? `🧭 ${t('Explore Courses', 'பாடப்பிரிவுகள்')}`
                                                : activeView === 'courses_my'
                                                  ? `📖 ${t('My Courses', 'என் பாடப்பிரிவுகள்')}`
                                                  : activeModule
                                                ? `${activeModule.emoji} ${t(activeModule.title, activeModule.tamil_title)}`
                                                : t('Dashboard', 'டாஷ்போர்டு')}
              </Text>
            </View>
          ) : null}

          {/* Slide-In Mobile / Tablet Navigation Drawer Modal (80% width, dimmed backdrop, locks background scroll) */}
          <Modal
            visible={!isDesktopLayout && mobileMenuOpen}
            transparent
            animationType="fade"
            onRequestClose={() => setMobileMenuOpen(false)}
          >
            <View style={styles.drawerBackdropRoot}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('Close navigation menu', 'பட்டியை மூடு')}
                onPress={() => setMobileMenuOpen(false)}
                style={styles.drawerDimOverlay}
              />
              <Animated.View
                style={[
                  styles.mobileDrawerPanel,
                  {
                    width: drawerWidth,
                    transform: [{ translateX: drawerSlideAnim }],
                  },
                ]}
              >
                <View style={styles.drawerTopBrandRow}>
                  <View style={styles.drawerBrandLeft}>
                    <Image
                      source={dinoPeek}
                      style={styles.drawerLogoImg}
                      accessibilityLabel="DinoSpeak logo"
                    />
                    <View>
                      <Text style={styles.drawerBrandWordmark}>
                        <Text style={styles.brandDino}>Dino</Text>
                        <Text style={styles.brandSpeak}>Speak</Text>
                      </Text>
                      <Text style={styles.drawerTagline}>
                        {t('Learn • Practice • Play', 'கற்று • பேசி • மகிழுங்கள்')}
                      </Text>
                    </View>
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t('Close menu', 'மூடு')}
                    onPress={() => setMobileMenuOpen(false)}
                    style={({ pressed }) => [styles.drawerCloseBtn, pressed && styles.navRowPressed]}
                  >
                    <Text style={styles.drawerCloseTxt}>✕</Text>
                  </Pressable>
                </View>

                <View style={styles.drawerStudentBox}>
                  <View style={styles.drawerAvatarCircle}>
                    <Text style={styles.drawerAvatarEmoji}>🧒</Text>
                  </View>
                  <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
                    <Text style={styles.drawerStudentName} numberOfLines={1}>
                      {student.fullName}
                    </Text>
                    <View style={styles.drawerClassPill}>
                      <Text style={styles.drawerStudentClass} numberOfLines={1}>
                        {t(`Class ${student.classLevel}`, `வகுப்பு ${student.classLevel}`)}
                      </Text>
                    </View>
                  </View>
                  <View style={styles.drawerStatsCol}>
                    <Text style={styles.drawerStatTxt} numberOfLines={1}>
                      ⭐ XP {student.totalXp.toLocaleString()}
                    </Text>
                    <Text style={styles.drawerStatTxt} numberOfLines={1}>
                      🪙 {student.coinsBalance.toLocaleString()}
                    </Text>
                  </View>
                </View>

                <View style={styles.drawerNavWrap}>
                  {renderSidebarNavContent(false)}
                </View>

                <View style={styles.drawerBottomFoliage} pointerEvents="none">
                  <Text style={styles.sidebarFoliageText}>🌿 🌼 🌱</Text>
                </View>
              </Animated.View>
            </View>
          </Modal>

          {/* Full-Bleed Static Jungle Workspace Canvas */}
          <ImageBackground
            source={jungleBackdrop}
            resizeMode="cover"
            style={styles.jungleCanvasBg}
            imageStyle={styles.jungleCanvasBgImg}
          >
            <ScrollView
              style={styles.bodyScroll}
              scrollEnabled={!canvasScrollLock}
              contentContainerStyle={[
                styles.bodyScrollContent,
                width < 480 && styles.bodyScrollContentCompact,
              ]}
            >
              {/* Optional Legacy Account Email Notice */}
              {!student.email ? (
                <View style={styles.noticeCard}>
                  <Text style={styles.noticeTitle}>
                    {t(
                      'Add your email address to complete your profile',
                      'உங்கள் சுயவிவரத்தை முடிக்க மின்னஞ்சலைச் சேர்க்கவும்'
                    )}
                  </Text>
                  <View style={styles.legacyRow}>
                    <View style={styles.legacyInputWrap}>
                      <DinoTextInput
                        label={t('Email Address', 'மின்னஞ்சல் முகவரி')}
                        placeholder="name@example.com"
                        value={legacyEmailInput}
                        onChangeText={setLegacyEmailInput}
                        keyboardType="email-address"
                        autoCapitalize="none"
                      />
                    </View>
                    <DinoButton
                      label={savingEmail ? t('Saving...', 'சேமிக்கிறது...') : t('Save', 'சேமி')}
                      disabled={savingEmail}
                      onPress={() => void handleSaveMissingEmail()}
                    />
                  </View>
                  {legacyStatus ? (
                    <DinoLabel caption color={colors.dinoGreenDark}>{legacyStatus}</DinoLabel>
                  ) : null}
                </View>
              ) : null}

              {/* VIEW 1: PREMIUM REFERENCE-MATCHED STUDENT DASHBOARD */}
              {activeView === 'dashboard' ? (
                <View style={styles.viewStack}>
                  {/* Lush Jungle Welcome Banner + Large Wooden Sign + Large Original 3D Leo + 5 Individual Cream Stat Pills */}
                  <View style={styles.heroOuterWrap}>
                    <ImageBackground
                      source={forestBannerBg}
                      style={[
                        styles.welcomeJungleBanner,
                        width < 520 && styles.welcomeJungleBannerCompact,
                      ]}
                      imageStyle={styles.welcomeJungleBgImg}
                      resizeMode="stretch"
                    >
                      {/* Centered Prominent Wooden Title Board */}
                      <View style={styles.heroWoodWrap}>
                        <View style={[styles.heroWoodBoard, width >= 620 && styles.heroWoodBoardWide]}>
                          <Image
                            source={{ uri: LIVE_WOOD_SIGN_URI }}
                            style={styles.heroWoodSignBg}
                            resizeMode="stretch"
                          />
                          <View
                            style={[
                              styles.heroWoodTitleOverlay,
                              width < 420 && { paddingHorizontal: 14 },
                            ]}
                          >
                            <Text
                              style={[
                                styles.heroWoodTitleTxt,
                                width < 360
                                  ? { fontSize: 11 }
                                  : mode === 'ta' && width < 460
                                    ? { fontSize: 11.5 }
                                    : width >= 620
                                      ? { fontSize: 15 }
                                      : null,
                              ]}
                            >
                              🪵 {t('DinoSpeak • AI Learning Buddy', 'DinoSpeak • AI கற்றல் நண்பன்')}
                            </Text>
                          </View>
                        </View>
                      </View>

                      {/* Greeting + Subtitle (Left, clean transparent air, NO rectangle box) + Large 3D Leo Mascot (Right) */}
                      <View style={styles.welcomeCornerRow}>
                        <View style={styles.welcomeTextCol}>
                          <Text
                            style={[
                              styles.welcomeHeading,
                              width < 520 && styles.welcomeHeadingCompact,
                            ]}
                          >
                            {t(
                              `Hello, ${student.fullName}! 👋`,
                              `வணக்கம், ${student.fullName}! 👋`
                            )}
                          </Text>
                          <Text
                            style={[
                              styles.welcomeSub,
                              width < 520 && styles.welcomeSubCompact,
                            ]}
                          >
                            {t(
                              "Let's learn, explore skills, and earn rewards today!",
                              'இன்று கற்று, திறன்களை வளர்த்து வெகுமதிகளைப் பெறுவோம்!'
                            )}
                          </Text>
                        </View>

                        <View style={styles.welcomeCornerMascot}>
                          {width >= 520 ? (
                            <Image
                              source={{ uri: ACADEMY_BOOKS_STACK_URI }}
                              style={styles.heroBooksAccent}
                              resizeMode="contain"
                            />
                          ) : null}
                          <View
                            style={
                              width >= 360
                                ? { transform: [{ scale: width < 520 ? 1.12 : 1.04 }] }
                                : undefined
                            }
                          >
                            <TalkingDinoAvatar
                              size={width < 350 ? 'sm' : width < 760 ? 'md' : 'lg'}
                              apiUrl={apiUrl}
                              accessories={student.equippedAccessories ?? []}
                              showControls={false}
                              showSpeechBubble={false}
                            />
                          </View>
                        </View>
                      </View>
                    </ImageBackground>

                    {/* 5 Individual Cream-White Oval Stat Pills straddling bottom banner edge */}
                    <View style={[styles.statsIndividualRow, width < 355 && styles.statsIndividualWrap]}>
                      {[
                        {
                          key: 'class',
                          emoji: '🎓',
                          val: String(student.classLevel),
                          lbl: t('Class', 'வகுப்பு'),
                        },
                        {
                          key: 'coins',
                          svg: STAT_COINS_ICON_URI,
                          val: isStatsHydrating ? '...' : String(student.coinsBalance),
                          lbl: t('Coins', 'நாணயம்'),
                        },
                        {
                          key: 'xp',
                          svg: STAT_XP_ICON_URI,
                          val: isStatsHydrating ? '...' : String(student.totalXp),
                          lbl: 'XP',
                        },
                        {
                          key: 'prog',
                          svg: STAT_PROGRESS_ICON_URI,
                          val: isStatsHydrating ? '...' : `${overallProgressPercent}%`,
                          lbl: t('Progress', 'முன்னேற்றம்'),
                        },
                        {
                          key: 'streak',
                          emoji: '🔥',
                          val: isStatsHydrating ? '...' : String(student.streakDays),
                          lbl: t('Streak', 'தொடர்ச்சி'),
                        },
                      ].map((st) => {
                        const stackPill = width < 480;
                        return (
                          <View
                            key={st.key}
                            style={[
                              styles.statIndividualPill,
                              stackPill && styles.statIndividualPillStacked,
                            ]}
                          >
                            <View style={styles.statTopPairRow}>
                              {st.svg ? (
                                <Image source={{ uri: st.svg }} style={styles.statSegSvg} resizeMode="contain" />
                              ) : (
                                <Text style={styles.statSegEmoji}>{st.emoji}</Text>
                              )}
                              <Text
                                style={[styles.statSegVal, width < 390 && { fontSize: 11.5 }]}
                                numberOfLines={1}
                              >
                                {st.val}
                              </Text>
                            </View>
                            <Text
                              numberOfLines={1}
                              style={[
                                styles.statSegLbl,
                                stackPill && { textAlign: 'center' },
                                mode === 'ta' && width < 440 && { fontSize: 8.5 },
                              ]}
                            >
                              {st.lbl}
                            </Text>
                          </View>
                        );
                      })}
                    </View>
                  </View>

                  {/* Recommended Next Strip */}
                  <Pressable
                    accessibilityRole="button"
                    onPress={handleContinueLearning}
                    style={({ pressed }) => [
                      styles.topContinueStrip,
                      width < 480 && styles.topContinueStripCompact,
                      pressed && { opacity: 0.92 },
                    ]}
                  >
                    <View style={styles.topContinueLeft}>
                      <Image
                        source={{ uri: TARGET_BULLSEYE_URI }}
                        style={[
                          styles.topContinueTargetImg,
                          width < 480 && { width: 28, height: 28 },
                        ]}
                        resizeMode="contain"
                      />
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Text style={[styles.topContinueLabel, width < 420 && { fontSize: 12.5 }]} numberOfLines={1}>
                          {t('Recommended Next', 'அடுத்த பரிந்துரை')}
                        </Text>
                        <Text style={[styles.topContinueSub, width < 420 && { fontSize: 10.5 }]} numberOfLines={1}>
                          {modulesOverview
                            ? t(
                                `Round ${modulesOverview.recommended_round_number} • ${overallProgressPercent}% complete`,
                                `சுற்று ${modulesOverview.recommended_round_number} • ${overallProgressPercent}% முடிந்தது`
                              )
                            : t('Jump straight into your learning!', 'உங்கள் கற்றலில் உடனே இணையுங்கள்!')}
                        </Text>
                      </View>
                    </View>
                    <View style={[styles.topContinuePill, width < 480 && styles.topContinuePillCompact]}>
                      <Text style={[styles.topContinuePillTxt, width < 480 && { fontSize: 11.5 }]}>
                        ▶ {width < 360 ? t('Continue', 'தொடர்') : t('Continue Learning →', 'தொடர்ந்து கற்க →')}
                      </Text>
                    </View>
                  </Pressable>

                  {/* Main Body: Spacious 2-Column Workspace on Desktop (>= 960) | Reference Order on Mobile/Tablet */}
                  {isDesktopLayout ? (
                    <View style={styles.desktopDashboardColumns}>
                      <View style={styles.desktopLeftCol}>
                        {renderDashboardModuleCardsGrid()}
                        {renderThreeExploreRow()}
                        {renderCategoryCardsSection()}
                      </View>
                      <View style={styles.desktopRightCol}>
                        {renderUpcomingClassCard()}
                        {renderProgressAndRewards(true)}
                      </View>
                    </View>
                  ) : (
                    <>
                      {renderDashboardModuleCardsGrid()}
                      {renderUpcomingClassCard()}
                      {renderThreeExploreRow()}
                      {renderProgressAndRewards(width < 680)}
                      {renderCategoryCardsSection()}
                    </>
                  )}
                </View>
              ) : null}

              {/* VIEW 2: INDEPENDENT MODULE WORKSPACE */}
              {activeView === 'module' && activeModule ? (
                <View style={styles.viewStack}>
                  {activeModule.module_key === 'ai_tutor' ? (
                    <DinoModuleRoundsRunner
                      apiUrl={apiUrl}
                      moduleKey="ai_tutor"
                      moduleTitle="English Tutor"
                      moduleTamilTitle="ஆங்கில ஆசிரியர்"
                      moduleEmoji="🎓"
                      studentFirstName={firstName}
                      initialRoundNumber={activeModule.round_number}
                      equippedAccessories={student.equippedAccessories ?? []}
                      onProgressUpdated={() => void loadModulesOverview()}
                      onBackToDashboard={() => setActiveView('dashboard')}
                    />
                  ) : activeModule.module_key === 'speak_with_dino' ? (
                    <View style={{ gap: 12 }}>
                      <DinoAiTutorChatPanel apiUrl={apiUrl} />
                    </View>
                  ) : activeModule.module_key === 'speaking' ? (
                    <DinoSpeakingPracticeModule
                      apiUrl={apiUrl}
                      studentFirstName={firstName}
                      initialRoundNumber={activeModule.round_number}
                      equippedAccessories={student.equippedAccessories ?? []}
                      onProgressUpdated={() => void loadModulesOverview()}
                      onBackToDashboard={() => {
                        setActiveView('dashboard');
                        setActiveModule(null);
                      }}
                    />
                  ) : activeModule.module_key === 'pronunciation' ? (
                    <DinoPronunciationPracticeModule
                      apiUrl={apiUrl}
                      studentFirstName={firstName}
                      initialRoundNumber={activeModule.round_number}
                      equippedAccessories={student.equippedAccessories ?? []}
                      onProgressUpdated={() => void loadModulesOverview()}
                      onBackToDashboard={() => {
                        setActiveView('dashboard');
                        setActiveModule(null);
                      }}
                    />
                  ) : activeModule.module_key === 'listening' ? (
                    <DinoListeningPracticeModule
                      apiUrl={apiUrl}
                      studentFirstName={firstName}
                      initialRoundNumber={activeModule.round_number}
                      equippedAccessories={student.equippedAccessories ?? []}
                      onProgressUpdated={() => void loadModulesOverview()}
                      onBackToDashboard={() => {
                        setActiveView('dashboard');
                        setActiveModule(null);
                      }}
                    />
                  ) : activeModule.module_key === 'grammar' ? (
                    <DinoGrammarPracticeModule
                      apiUrl={apiUrl}
                      studentFirstName={firstName}
                      initialRoundNumber={activeModule.round_number}
                      equippedAccessories={student.equippedAccessories ?? []}
                      onProgressUpdated={() => void loadModulesOverview()}
                      onBackToDashboard={() => {
                        setActiveView('dashboard');
                        setActiveModule(null);
                      }}
                    />
                  ) : activeModule.module_key === 'vocabulary' ? (
                    <DinoVocabularyPracticeModule
                      apiUrl={apiUrl}
                      studentFirstName={firstName}
                      initialRoundNumber={activeModule.round_number}
                      equippedAccessories={student.equippedAccessories ?? []}
                      onProgressUpdated={() => void loadModulesOverview()}
                      onBackToDashboard={() => {
                        setActiveView('dashboard');
                        setActiveModule(null);
                      }}
                    />
                  ) : activeModule.module_key === 'reading' ? (
                    <DinoReadingPracticeModule
                      apiUrl={apiUrl}
                      studentFirstName={firstName}
                      initialRoundNumber={activeModule.round_number}
                      equippedAccessories={student.equippedAccessories ?? []}
                      onProgressUpdated={() => void loadModulesOverview()}
                      onBackToDashboard={() => {
                        setActiveView('dashboard');
                        setActiveModule(null);
                      }}
                    />
                  ) : (
                    <DinoModuleRoundsRunner
                      apiUrl={apiUrl}
                      moduleKey={activeModule.module_key}
                      moduleTitle={activeModule.title}
                      moduleTamilTitle={activeModule.tamil_title}
                      moduleEmoji={activeModule.emoji}
                      studentFirstName={firstName}
                      initialRoundNumber={activeModule.round_number}
                      equippedAccessories={student.equippedAccessories ?? []}
                      onProgressUpdated={() => void loadModulesOverview()}
                      onBackToDashboard={() => setActiveView('dashboard')}
                    />
                  )}
                </View>
              ) : null}

              {/* VIEW 3: MY LEARNING JOURNEY VIEW (Complete XP, Levels, Accuracy, Weekly Activity, Daily Goal & Module Breakdown) */}
              {activeView === 'progress' ? (
                <View style={styles.viewStack}>
                  <View style={styles.sectionTopRow}>
                    <DinoHeading variant="h1">
                      🧭 {t('My Learning Journey', 'என் கற்றல் பயணம்')}
                    </DinoHeading>
                    <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
                      <DinoButton
                        label={`▶ ${t('Continue Learning', 'தொடர்ந்து கற்க')}`}
                        variant="primary"
                        onPress={handleContinueLearning}
                      />
                      <DinoButton
                        label={refreshing ? t('Refreshing...', 'புதுப்பிக்கிறது...') : t('↻ Refresh', '↻ புதுப்பி')}
                        variant="outline"
                        disabled={refreshing}
                        onPress={() => void handleRefreshStats()}
                      />
                    </View>
                  </View>

                  {/* XP & Level Progression Banner (Real PostgreSQL values) */}
                  {(() => {
                    const pLevel = progressHub?.progress.level ?? student.level;
                    const pTitle = progressHub?.progress.level_title ?? student.levelTitle;
                    const pTotalXp = progressHub?.progress.total_xp ?? student.totalXp;
                    const pInLvl = progressHub?.progress.xp_in_current_level ?? pTotalXp % 100;
                    const pNextXp = Math.max(1, progressHub?.progress.next_level_xp ?? 100);
                    const pCoins = progressHub?.progress.coins_balance ?? student.coinsBalance;
                    const xpNeeded = Math.max(0, pNextXp - pInLvl);
                    const xpPct = Math.min(100, Math.round((pInLvl / pNextXp) * 100));
                    const allActivities = progressHub?.progress.activities ?? [];
                    const attemptedActs = allActivities.filter((a) => a.attempts_count > 0);
                    const completedActs = allActivities.filter((a) => a.status === 'completed' || a.attempts_count > 0).length;
                    const avgAccuracy =
                      attemptedActs.length > 0
                        ? Math.round(
                            attemptedActs.reduce((acc, a) => acc + a.best_score_percent, 0) /
                              attemptedActs.length
                          )
                        : overallProgressPercent;
                    const dynCompletedRounds = modulesOverview?.total_completed_rounds ?? student.practiceCompleted;
                    const dynPublishedRounds = modulesOverview?.total_published_rounds ?? practiceTarget;
                    const dailyGoalDone = Math.min(practiceTarget, student.practiceCompleted);
                    const dailyGoalPct = Math.min(100, Math.round((dailyGoalDone / Math.max(1, practiceTarget)) * 100));

                    return (
                      <>
                        <View style={styles.summaryCard}>
                          <View style={[styles.summaryHeaderRow, { flexWrap: 'wrap', gap: 10 }]}>
                            <View style={{ gap: 4 }}>
                              <Text style={styles.summaryCardTitle}>
                                🧭 {t(`Level ${pLevel}: ${pTitle}`, `நிலை ${pLevel}: ${pTitle}`)}
                              </Text>
                              <Text style={styles.progressCaption}>
                                {t(
                                  `Next Level: Level ${pLevel + 1} (${xpNeeded} XP needed to level up!)`,
                                  `அடுத்த நிலை: நிலை ${pLevel + 1} (மேலும் ${xpNeeded} XP தேவை)`
                                )}
                              </Text>
                            </View>
                            <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
                              <DinoBadge label={`⭐ ${pTotalXp} ${t('Lifetime XP', 'மொத்த XP')}`} tone="amber" />
                              <DinoBadge label={`🪙 ${pCoins} ${t('Dino Coins', 'நாணயங்கள்')}`} tone="green" />
                              <DinoBadge label={`✅ ${completedActs}/${Math.max(1, allActivities.length)} ${t('Activities', 'செயல்பாடுகள்')}`} tone="sky" />
                              <DinoBadge label={`🔥 ${student.streakDays} ${t('Day Streak', 'தொடர்ச்சி')}`} tone="lavender" />
                            </View>
                          </View>

                          <View style={styles.linearBarTrack}>
                            <View style={[styles.linearBarFill, { width: `${xpPct}%` }]} />
                          </View>
                          <Text style={styles.progressCaption}>
                            {pInLvl} / {pNextXp} XP {t('toward next level', 'அடுத்த நிலை நோக்கி')} ({xpPct}%) •{' '}
                            {t('Rounds Completed:', 'முடித்த சுற்றுகள்:')}{' '}
                            {dynCompletedRounds}/{dynPublishedRounds}
                          </Text>
                        </View>

                        <View style={styles.progressGrid}>
                          <View
                            style={[
                              styles.summaryCard,
                              {
                                flexBasis: width >= 900 ? '23.6%' : width >= 480 ? '48.2%' : '100%',
                                maxWidth: width >= 900 ? '24.5%' : width >= 480 ? '49%' : '100%',
                                flexGrow: width >= 900 ? 0 : 1,
                              },
                            ]}
                          >
                            <DinoCircularProgressRing
                              percent={lessonsPercent}
                              color={colors.dinoGreen}
                              trackColor={colors.dinoGreenSoft}
                              centerLabel={`${lessonsPercent}%`}
                              subLabel={`${student.lessonsCompleted}/${student.lessonsTotal}`}
                            />
                            <Text style={styles.featureTitle}>
                              📚 {t('Lessons Completed', 'முடித்த பாடங்கள்')}
                            </Text>
                          </View>

                          <View
                            style={[
                              styles.summaryCard,
                              {
                                flexBasis: width >= 900 ? '23.6%' : width >= 480 ? '48.2%' : '100%',
                                maxWidth: width >= 900 ? '24.5%' : width >= 480 ? '49%' : '100%',
                                flexGrow: width >= 900 ? 0 : 1,
                              },
                            ]}
                          >
                            <DinoCircularProgressRing
                              percent={dailyGoalPct}
                              color="#EC4899"
                              trackColor="#FCE7F3"
                              centerLabel={`${dailyGoalPct}%`}
                              subLabel={`${dailyGoalDone}/${practiceTarget}`}
                            />
                            <Text style={styles.featureTitle}>
                              🎯 {t('Daily Learning Goal', 'தினசரி கற்றல் இலக்கு')}
                            </Text>
                          </View>

                          <View
                            style={[
                              styles.summaryCard,
                              {
                                flexBasis: width >= 900 ? '23.6%' : width >= 480 ? '48.2%' : '100%',
                                maxWidth: width >= 900 ? '24.5%' : width >= 480 ? '49%' : '100%',
                                flexGrow: width >= 900 ? 0 : 1,
                              },
                            ]}
                          >
                            <DinoCircularProgressRing
                              percent={avgAccuracy}
                              color={colors.skyBlue}
                              trackColor={colors.skyBlueSoft}
                              centerLabel={`${avgAccuracy}%`}
                              subLabel={`${dynCompletedRounds}/${dynPublishedRounds}`}
                            />
                            <Text style={styles.featureTitle}>
                              🧠 {t('Accuracy & Mastery', 'துல்லியமும் திறனும்')}
                            </Text>
                          </View>

                          <View
                            style={[
                              styles.summaryCard,
                              {
                                flexBasis: width >= 900 ? '23.6%' : width >= 480 ? '48.2%' : '100%',
                                maxWidth: width >= 900 ? '24.5%' : width >= 480 ? '49%' : '100%',
                                flexGrow: width >= 900 ? 0 : 1,
                              },
                            ]}
                          >
                            <DinoCircularProgressRing
                              percent={Math.min(100, student.streakDays * 14)}
                              color={colors.sunnyAmber}
                              trackColor={colors.sunnyAmberSoft}
                              centerLabel={`${student.streakDays}`}
                              subLabel={t('Days', 'நாட்கள்')}
                            />
                            <Text style={styles.featureTitle}>
                              🔥 {t('Learning Streak', 'கற்றல் தொடர்ச்சி')}
                            </Text>
                          </View>
                        </View>

                        {/* Weekly Learning Activity Overview */}
                        <View style={styles.summaryCard}>
                          <Text style={styles.summaryCardTitle}>
                            📅 {t('Weekly Activity & Daily Practice', 'வாராந்திர செயல்பாடு')}
                          </Text>
                          <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}>
                            <DinoBadge label={`🎮 ${progressHub?.progress.game_attempts_count ?? 0} ${t('Game Plays', 'விளையாட்டுகள்')}`} tone="green" />
                            <DinoBadge label={`📝 ${progressHub?.progress.quiz_attempts_count ?? 0} ${t('Quizzes', 'வினாடி வினா')}`} tone="sky" />
                            <DinoBadge label={`🎙️ ${progressHub?.progress.speaking_attempts_count ?? 0} ${t('Speaking', 'பேச்சு')}`} tone="amber" />
                            <DinoBadge label={`⭐ ${progressHub?.progress.total_stars ?? 0} ${t('Stars Earned', 'நட்சத்திரங்கள்')}`} tone="lavender" />
                          </View>
                        </View>
                      </>
                    );
                  })()}

                  {modulesOverview ? (
                    <View style={styles.summaryCard}>
                      <Text style={styles.summaryCardTitle}>
                        🚀 {t('Module-Wise Round Progress', 'பிரிவு வாரியான சுற்று முன்னேற்றம்')}
                      </Text>
                      <View style={styles.modulePillsGrid}>
                        {modulesOverview.modules.map((mod) => (
                          <Pressable
                            key={mod.module_key}
                            onPress={() => {
                              if (mod.module_key === 'adventure_world') {
                                onNavigateGames?.();
                              } else {
                                openStandaloneModule({
                                  module_key: mod.module_key,
                                  title: mod.title,
                                  tamil_title: mod.tamil_title,
                                  emoji: mod.emoji,
                                });
                              }
                            }}
                            style={styles.moduleProgChip}
                          >
                            <Text style={styles.moduleProgTitle}>
                              {mod.emoji} {t(mod.title, mod.tamil_title)}
                            </Text>
                            <View style={styles.linearBarTrack}>
                              <View
                                style={[
                                  styles.linearBarFill,
                                  {
                                    width: `${mod.progress_percent}%`,
                                    backgroundColor: mod.color_hex || '#16A34A',
                                  },
                                ]}
                              />
                            </View>
                            <Text style={styles.progressCaption}>
                              {mod.completed_rounds}/{mod.published_rounds} {t('rounds', 'சுற்றுகள்')} ({mod.progress_percent}%)
                            </Text>
                          </Pressable>
                        ))}
                      </View>
                    </View>
                  ) : null}

                  {/* Achievements & Unlocked Badges */}
                  {progressHub && progressHub.badges.length > 0 ? (
                    <View style={styles.summaryCard}>
                      <Text style={styles.summaryCardTitle}>
                        🏆 {t('Achievements & Unlocked Badges', 'சாதனைகள் & பதக்கங்கள்')} (
                        {progressHub.progress.unlocked_badges_count}/{progressHub.progress.total_badges_count})
                      </Text>
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                        {progressHub.badges.slice(0, 10).map((b) => (
                          <DinoBadge
                            key={b.id}
                            label={`${b.unlocked ? '🏆' : '🔒'} ${b.title} (+${b.points_value} XP)`}
                            tone={b.unlocked ? 'amber' : 'lavender'}
                          />
                        ))}
                      </View>
                    </View>
                  ) : null}

                  {/* Recent Learning Activities */}
                  {progressHub && progressHub.recent_games.length > 0 ? (
                    <View style={styles.summaryCard}>
                      <Text style={styles.summaryCardTitle}>
                        🎮 {t('Recent Learning & Game Activities', 'சமீபத்திய கற்றல் செயல்பாடுகள்')}
                      </Text>
                      <View style={{ gap: 8 }}>
                        {progressHub.recent_games.slice(0, 5).map((g) => (
                          <View
                            key={g.id}
                            style={{
                              flexDirection: 'row',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              backgroundColor: '#F8FAFC',
                              borderRadius: 12,
                              paddingHorizontal: 12,
                              paddingVertical: 8,
                            }}
                          >
                            <Text style={{ fontSize: 13, fontWeight: '800', color: '#0F172A' }}>
                              {g.challenge_title}
                            </Text>
                            <Text style={{ fontSize: 12.5, fontWeight: '800', color: '#15803D' }}>
                              {g.score_percent}% • +{g.points_earned} XP
                            </Text>
                          </View>
                        ))}
                      </View>
                    </View>
                  ) : null}
                </View>
              ) : null}

              {/* VIEW 4: REWARDS & ACCESSORIES SHOP (Reference-matched Dino Shop Stage) */}
              {activeView === 'shop' ? (
                <View style={styles.viewStack}>
                  <DinoShopPanel
                    apiUrl={apiUrl}
                    onBalanceChanged={() => {
                      void refreshProfile(apiUrl);
                    }}
                    onEarnCoins={() => {
                      setActiveView('dashboard');
                      setActiveModule(null);
                    }}
                  />
                  {onNavigateRewards || onNavigateGames ? (
                    <View style={{ alignItems: 'flex-end' }}>
                      <DinoButton
                        label={t('🏆 Open Badges & Adventure World', '🏆 பதக்கங்கள் & சாகச உலகம்')}
                        variant="secondary"
                        onPress={onNavigateRewards ?? onNavigateGames}
                      />
                    </View>
                  ) : null}
                </View>
              ) : null}

              {/* VIEW 4B: MY BADGES & ACHIEVEMENTS */}
              {activeView === 'badges' ? (
                <View style={styles.viewStack}>
                  <DinoAdventureBadgesView
                    badges={badgesPayload.badges}
                    milestones={badgesPayload.milestones}
                    unlockedCount={badgesPayload.unlocked_count}
                    totalCount={badgesPayload.total_count}
                    onBackToMap={() => onNavigateGames?.()}
                    onOpenProgress={() => setActiveView('progress')}
                    onOpenShop={() => setActiveView('shop')}
                  />
                </View>
              ) : null}

              {/* VIEW 6: DINO FUN ZONE (LANDING + 4 ACTIVITIES) */}
              {activeView === 'fun_zone' ? (
                <DinoFunZoneLanding
                  apiUrl={apiUrl}
                  onSelectActivity={(act) => {
                    setFunZoneDropdownOpen(true);
                    setActiveView(
                      act === 'drawing'
                        ? 'fun_drawing'
                        : act === 'tracing'
                          ? 'fun_tracing'
                          : act === 'storytelling'
                            ? 'fun_storytelling'
                            : 'fun_rhymes'
                    );
                  }}
                />
              ) : null}

              {activeView === 'fun_drawing' ? (
                <DinoDrawingStudio
                  apiUrl={apiUrl}
                  onCoinsChanged={() => void refreshProfile(apiUrl)}
                  onInteractionLockChange={setCanvasScrollLock}
                  onBackToFunZone={() => setActiveView('fun_zone')}
                />
              ) : null}

              {activeView === 'fun_tracing' ? (
                <DinoTraceModule
                  apiUrl={apiUrl}
                  onCoinsChanged={() => void refreshProfile(apiUrl)}
                  onInteractionLockChange={setCanvasScrollLock}
                  onBackToFunZone={() => setActiveView('fun_zone')}
                />
              ) : null}

              {activeView === 'fun_storytelling' ? (
                <DinoStorytellingModule
                  apiUrl={apiUrl}
                  onCoinsChanged={() => void refreshProfile(apiUrl)}
                />
              ) : null}

              {activeView === 'fun_rhymes' ? (
                <DinoRhymesModule
                  apiUrl={apiUrl}
                  onCoinsChanged={() => void refreshProfile(apiUrl)}
                />
              ) : null}

              {/* VIEW 7: DINO ACADEMY SECTIONS (All upgraded Academy pages render their own custom wooden jungle headers cleanly without duplicate horizontal tabs) */}

              {activeView === 'courses_explore' || activeView === 'courses_my' ? (
                <DinoStudentCoursesModule
                  apiUrl={apiUrl}
                  mode={activeView === 'courses_explore' ? 'explore' : 'my_courses'}
                  onSwitchMode={(nextMode) =>
                    setActiveView(nextMode === 'explore' ? 'courses_explore' : 'courses_my')
                  }
                  onJoinLiveClass={(cid) => {
                    setSelectedAcademyClassId(cid);
                    setLiveJoinedFromCourses(true);
                    setAcademyDropdownOpen(true);
                    setActiveView('academy_live');
                  }}
                />
              ) : null}

              {activeView === 'academy' ? (
                <DinoAcademyLanding
                  apiUrl={apiUrl}
                  overallProgressPercent={overallProgressPercent}
                  onNavigate={(sec: AcademySectionKey, classId?: number) => {
                    setSelectedAcademyClassId(classId ?? null);
                    setAcademyDropdownOpen(true);
                    setActiveView(sec);
                  }}
                  onNavigateTab={(tab) => {
                    if (tab === 'progress') {
                      setActiveView('progress');
                    } else if (tab === 'quizzes' || tab === 'quiz') {
                      setHomeworkInitialTab('quiz');
                      setActiveView('academy_homework');
                    } else if (tab === 'homework') {
                      setHomeworkInitialTab('homework');
                      setActiveView('academy_homework');
                    }
                  }}
                />
              ) : null}

              {activeView === 'academy_live' ? (
                <DinoAcademyLiveClasses
                  apiUrl={apiUrl}
                  initialClassId={selectedAcademyClassId}
                  onLiveRoomActiveChange={setLiveRoomActive}
                  onExitLiveRoom={(endedNormally, isCourseBatch) => {
                    setLiveRoomActive(false);
                    setSelectedAcademyClassId(null);
                    if (liveJoinedFromCourses || (endedNormally && isCourseBatch)) {
                      setLiveJoinedFromCourses(false);
                      setActiveView('courses_my');
                    }
                  }}
                  onNavigate={(sec: AcademySectionKey, classId?: number) => {
                    setSelectedAcademyClassId(classId ?? null);
                    setLiveJoinedFromCourses(false);
                    setActiveView(sec);
                  }}
                  onNavigateTab={(tab) => {
                    if (tab === 'notes') {
                      onNavigateNotes?.();
                    } else if (tab === 'homework') {
                      setHomeworkInitialTab('homework');
                      setActiveView('academy_homework');
                    } else if (tab === 'quiz' || tab === 'quizzes') {
                      setHomeworkInitialTab('quiz');
                      setActiveView('academy_homework');
                    } else if (tab === 'progress') {
                      setActiveView('progress');
                    }
                  }}
                />
              ) : null}

              {activeView === 'academy_recorded' ? (
                <DinoAcademyRecordedClasses
                  apiUrl={apiUrl}
                  initialClassId={selectedAcademyClassId}
                  onNavigate={(sec: AcademySectionKey, classId?: number) => {
                    if (classId) setSelectedAcademyClassId(classId);
                    setActiveView(sec);
                  }}
                />
              ) : null}

              {activeView === 'academy_schedule' ? (
                <DinoAcademySchedule
                  apiUrl={apiUrl}
                  onNavigate={(sec: AcademySectionKey, classId?: number) => {
                    setSelectedAcademyClassId(classId ?? null);
                    setLiveJoinedFromCourses(false);
                    setActiveView(sec);
                  }}
                  onNavigateTab={(tab) => {
                    if (tab === 'quizzes' || tab === 'quiz') {
                      setHomeworkInitialTab('quiz');
                      setActiveView('academy_homework');
                    } else if (tab === 'homework') {
                      setHomeworkInitialTab('homework');
                      setActiveView('academy_homework');
                    }
                  }}
                />
              ) : null}

              {activeView === 'academy_my_classes' ? (
                <DinoAcademyMyClasses
                  apiUrl={apiUrl}
                  onNavigate={(sec: AcademySectionKey, classId?: number) => {
                    if (classId) setSelectedAcademyClassId(classId);
                    setActiveView(sec);
                  }}
                  onNavigateTab={(tab) => {
                    if (tab === 'rewards') setActiveView('shop');
                  }}
                />
              ) : null}

              {activeView === 'academy_homework' ? (
                <DinoAcademyHomeworkQuizzes
                  apiUrl={apiUrl}
                  initialTab={homeworkInitialTab}
                  onNavigate={(sec: AcademySectionKey, classId?: number) => {
                    setSelectedAcademyClassId(classId ?? null);
                    setActiveView(sec);
                  }}
                />
              ) : null}

              {/* VIEW 5: AUTHENTICATED STUDENT PROFILE */}
              {activeView === 'profile' ? (
                <View style={styles.viewStack}>
                  <DinoHeading variant="h1">
                    👤 {t('Student Profile', 'மாணவர் சுயவிவரம்')}
                  </DinoHeading>

                  <View style={styles.summaryCard}>
                    <View style={styles.profileHeaderRow}>
                      <TalkingDinoAvatar
                        size="md"
                        apiUrl={apiUrl}
                        accessories={student.equippedAccessories ?? []}
                        showControls={false}
                        showSpeechBubble={false}
                      />
                      <View style={styles.learnRowText}>
                        <DinoHeading variant="h2">{student.fullName}</DinoHeading>
                        <DinoBadge
                          label={t(`Class ${student.classLevel}`, `வகுப்பு ${student.classLevel}`)}
                          tone="green"
                        />
                      </View>
                    </View>

                    <View style={styles.profileDetailsList}>
                      <View style={styles.profileDetailItem}>
                        <Text style={styles.detailLabel}>{t('Full Name', 'முழுப் பெயர்')}</Text>
                        <Text style={styles.detailValue}>{student.fullName}</Text>
                      </View>
                      <View style={styles.profileDetailItem}>
                        <Text style={styles.detailLabel}>{t('Class', 'வகுப்பு')}</Text>
                        <Text style={styles.detailValue}>
                          {t(`Class ${student.classLevel}`, `வகுப்பு ${student.classLevel}`)}
                        </Text>
                      </View>
                      <View style={styles.profileDetailItem}>
                        <Text style={styles.detailLabel}>{t('Email Address', 'மின்னஞ்சல் முகவரி')}</Text>
                        <Text style={styles.detailValue}>
                          {student.email || t('Not added yet', 'இன்னும் சேர்க்கப்படவில்லை')}
                        </Text>
                      </View>
                      <View style={styles.profileDetailItem}>
                        <Text style={styles.detailLabel}>{t('Mobile Number', 'கைபேசி எண்')}</Text>
                        <Text style={styles.detailValue}>{student.phoneNumber}</Text>
                      </View>
                      <View style={styles.profileDetailItem}>
                        <Text style={styles.detailLabel}>{t('Reward Summary', 'வெகுமதி சுருக்கம்')}</Text>
                        <Text style={styles.detailValue}>
                          🪙 {student.coinsBalance} {t('Dino Coins', 'டைனோ நாணயங்கள்')} • ⭐ {student.totalXp} XP
                        </Text>
                      </View>
                    </View>

                    <View style={styles.actionsWrap}>
                      <DinoButton
                        label={t('🧭 My Learning Journey', '🧭 என் கற்றல் பயணம்')}
                        variant="secondary"
                        onPress={() => setActiveView('progress')}
                      />
                      <DinoButton
                        label={t('🎁 Accessories Shop', '🎁 டைனோ கடை')}
                        variant="outline"
                        onPress={() => setActiveView('shop')}
                      />
                      <DinoButton
                        label={t('🚪 Logout', '🚪 வெளியேறு')}
                        variant="outline"
                        onPress={() => void signOut(apiUrl)}
                      />
                    </View>
                  </View>
                </View>
              ) : null}
            </ScrollView>
          </ImageBackground>

          {/* Docked Mobile/Tablet Bottom Navigation Bar (5 Tabs Matching Reference Icons & Highlight) */}
          {!isDesktopLayout && !(activeView === 'academy_live' && liveRoomActive) ? (
            <View style={styles.mobileBottomNav}>
              {([
                {
                  key: 'home' as const,
                  label: t('Home', 'முகப்பு'),
                  active: activeView === 'dashboard',
                  onPress: () => {
                    setActiveModule(null);
                    setActiveView('dashboard');
                  },
                },
                {
                  key: 'academy' as const,
                  label: t('Academy', 'அகாடமி'),
                  active: isAcademyActive,
                  onPress: () => {
                    setAcademyDropdownOpen(true);
                    setActiveView('academy');
                  },
                },
                {
                  key: 'fun_zone' as const,
                  label: t('Fun Zone', 'மகிழ்வு'),
                  active: isFunZoneActive,
                  onPress: () => {
                    setFunZoneDropdownOpen(true);
                    setActiveView('fun_zone');
                  },
                },
                {
                  key: 'rewards' as const,
                  label: t('Rewards', 'வெகுமதி'),
                  active: isRewardsActive,
                  onPress: () => {
                    setRewardsDropdownOpen(true);
                    setActiveView('badges');
                  },
                },
                {
                  key: 'profile' as const,
                  label: t('Profile', 'சுயவிவரம்'),
                  active: activeView === 'profile',
                  onPress: () => {
                    setActiveView('profile');
                  },
                },
              ]).map((tab) => (
                <Pressable
                  key={tab.key}
                  accessibilityRole="button"
                  accessibilityLabel={tab.label}
                  onPress={tab.onPress}
                  style={({ pressed }) => [
                    styles.mobileBottomTabBtn,
                    tab.active && styles.mobileBottomTabActive,
                    pressed && { opacity: 0.85 },
                  ]}
                >
                  <Image
                    source={{ uri: getBottomNavIconUri(tab.key, tab.active) }}
                    style={styles.mobileBottomTabSvg}
                    resizeMode="contain"
                  />
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.mobileBottomTabLbl,
                      mode === 'ta' && width < 420 && { fontSize: 9.5 },
                      tab.active && styles.mobileBottomTabLblActive,
                    ]}
                  >
                    {tab.label}
                  </Text>
                </Pressable>
              ))}
            </View>
          ) : null}
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeRoot: {
    flex: 1,
    minHeight: 0,
    backgroundColor: '#EAFBF0',
    ...(Platform.OS === 'web'
      ? ({ height: '100%', maxHeight: '100dvh', overflow: 'hidden' } as any)
      : {}),
  },
  shellRow: {
    flex: 1,
    minHeight: 0,
    flexDirection: 'row',
    width: '100%',
    minWidth: 0,
  },
  shellCol: {
    flexDirection: 'column',
  },
  sidebar: {
    backgroundColor: '#FFFFFF',
    borderRightWidth: 1.5,
    borderRightColor: '#DCEEE2',
    paddingVertical: 14,
    paddingHorizontal: 10,
    gap: 10,
  },
  sidebarExpanded: {
    width: 254,
  },
  sidebarCollapsed: {
    width: 72,
    alignItems: 'center',
  },
  sidebarBrandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 6,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#E2EFE6',
  },
  sidebarLogoImg: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#DCFCE7',
    flexShrink: 0,
  },
  sidebarBrandTextCol: {
    flex: 1,
    minWidth: 0,
  },
  brandWordmark: {
    fontSize: 20,
    fontWeight: '900',
  },
  brandDino: {
    color: '#16A34A',
  },
  brandSpeak: {
    color: '#F59E0B',
  },
  sidebarTagline: {
    fontSize: 11,
    fontWeight: '700',
    color: '#334155',
  },
  sidebarNavScroll: {
    flex: 1,
    width: '100%',
  },
  sidebarNavList: {
    gap: 4,
    paddingVertical: 4,
  },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: radii.md,
    minHeight: 42,
  },
  navRowCentered: {
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  navRowActive: {
    backgroundColor: '#16A34A',
  },
  navRowSubActive: {
    backgroundColor: '#DCFCE7',
  },
  navRowLogout: {
    marginTop: 6,
    backgroundColor: '#FFF1F2',
  },
  navRowPressed: {
    opacity: 0.84,
  },
  navIcon: {
    fontSize: 17,
  },
  navLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1E293B',
    flex: 1,
  },
  navLabelActive: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  navLabelSubActive: {
    color: '#166534',
    fontWeight: '800',
  },
  navLabelLogout: {
    color: '#E11D48',
    fontWeight: '800',
  },
  chevronWrap: {
    width: 24,
    height: 24,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 'auto',
  },
  funZoneSplitRow: {
    justifyContent: 'space-between',
    paddingRight: 8,
  },
  funZoneTitleTap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    minWidth: 0,
  },
  chevronIconImg: {
    width: 15,
    height: 15,
  },
  subMenuStack: {
    marginLeft: 14,
    paddingLeft: 10,
    borderLeftWidth: 2,
    borderLeftColor: '#BBF7D0',
    gap: 4,
    marginBottom: 4,
  },
  subNavRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 7,
    paddingHorizontal: 10,
    borderRadius: radii.md,
  },
  subNavRowActive: {
    backgroundColor: '#16A34A',
  },
  subNavIcon: {
    fontSize: 15,
  },
  subNavLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#334155',
    flex: 1,
  },
  subNavLabelActive: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  sidebarFoliageAccent: {
    paddingTop: 6,
    paddingHorizontal: 8,
  },
  sidebarFoliageText: {
    fontSize: 18,
    opacity: 0.85,
  },
  mainColumn: {
    flex: 1,
    minHeight: 0,
    minWidth: 0,
    width: '100%',
  },
  mobileSubpageTitleBar: {
    backgroundColor: '#F0FDF4',
    borderBottomWidth: 1.5,
    borderBottomColor: '#DCFCE7',
    paddingHorizontal: 14,
    paddingVertical: 7,
    width: '100%',
  },
  mobileSubpageTitleTxt: {
    fontSize: 14,
    fontWeight: '900',
    color: '#14532D',
  },
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1.5,
    borderBottomColor: '#DCEEE2',
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 8,
    width: '100%',
    minWidth: 0,
  },
  topHeaderCompact: {
    paddingHorizontal: 10,
    gap: 6,
  },
  topHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flexShrink: 1,
    minWidth: 0,
  },
  hamburgerBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  hamburgerIcon: {
    fontSize: 19,
    fontWeight: '800',
    color: '#0F172A',
  },
  mobileBrandTitle: {
    fontSize: 18,
    fontWeight: '900',
  },
  subpageHeaderGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 1,
    minWidth: 0,
  },
  cleanBackIconBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 34,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: '#ECFDF5',
    borderWidth: 1.5,
    borderColor: '#86EFAC',
  },
  backArrowIconImg: {
    width: 15,
    height: 15,
  },
  cleanBackBtnTxt: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#14532D',
  },
  headerPageTitlePill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#DCFCE7',
    flexShrink: 1,
    minWidth: 0,
  },
  headerPageTitleTxt: {
    fontSize: 13.5,
    fontWeight: '900',
    color: '#14532D',
  },
  topHeaderRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 0,
  },
  avatarPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 36,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: radii.pill,
    backgroundColor: '#F1F5F9',
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
  },
  avatarPillCompact: {
    width: 36,
    paddingHorizontal: 0,
    justifyContent: 'center',
  },
  avatarEmoji: {
    fontSize: 15,
  },
  avatarName: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#0F172A',
    maxWidth: 110,
  },
  drawerBackdropRoot: {
    flex: 1,
    flexDirection: 'row',
    position: 'relative',
  },
  drawerDimOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.54)',
  },
  mobileDrawerPanel: {
    height: '100%',
    backgroundColor: '#FFFFFF',
    borderTopRightRadius: 24,
    borderBottomRightRadius: 24,
    paddingTop: Platform.OS === 'web' ? ('max(14px, env(safe-area-inset-top, 14px))' as any) : 14,
    paddingBottom: Platform.OS === 'web' ? ('max(14px, env(safe-area-inset-bottom, 14px))' as any) : 14,
    paddingHorizontal: 14,
    borderRightWidth: 2,
    borderRightColor: '#BBF7D0',
    shadowColor: '#0F172A',
    shadowOffset: { width: 6, height: 0 },
    shadowOpacity: 0.2,
    shadowRadius: 18,
    elevation: 14,
    zIndex: 2,
  },
  drawerTopBrandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#ECFDF5',
  },
  drawerBrandLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  drawerLogoImg: {
    width: 38,
    height: 38,
    borderRadius: 12,
  },
  drawerBrandWordmark: {
    fontSize: 20,
    fontWeight: '900',
    lineHeight: 22,
  },
  drawerTagline: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#475569',
  },
  drawerCloseBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  drawerCloseTxt: {
    fontSize: 16,
    fontWeight: '900',
    color: '#334155',
  },
  drawerStudentBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#F0FDF4',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#BBF7D0',
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginVertical: 10,
  },
  drawerAvatarCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#DCFCE7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  drawerAvatarEmoji: {
    fontSize: 20,
  },
  drawerStudentName: {
    fontSize: 14.5,
    fontWeight: '900',
    color: '#064E3B',
  },
  drawerClassPill: {
    alignSelf: 'flex-start',
    backgroundColor: '#DCFCE7',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  drawerStudentClass: {
    fontSize: 11,
    fontWeight: '800',
    color: '#15803D',
  },
  drawerStatsCol: {
    alignItems: 'flex-end',
    gap: 3,
  },
  drawerStatTxt: {
    fontSize: 11.5,
    fontWeight: '900',
    color: '#0F172A',
  },
  drawerNavWrap: {
    flex: 1,
    minHeight: 0,
  },
  drawerBottomFoliage: {
    paddingTop: 6,
    paddingHorizontal: 4,
    alignItems: 'flex-start',
  },
  jungleCanvasBg: {
    flex: 1,
    minHeight: 0,
    width: '100%',
  },
  jungleCanvasBgImg: {
    opacity: 0.42,
  },
  bodyScroll: {
    flex: 1,
    minHeight: 0,
  },
  bodyScrollContent: {
    padding: 18,
    paddingBottom:
      Platform.OS === 'web'
        ? ('calc(28px + env(safe-area-inset-bottom, 12px))' as any)
        : 32,
    gap: 14,
    width: '100%',
  },
  bodyScrollContentCompact: {
    padding: 12,
    paddingBottom:
      Platform.OS === 'web'
        ? ('calc(28px + env(safe-area-inset-bottom, 12px))' as any)
        : 32,
    gap: 12,
  },
  viewStack: {
    gap: 14,
    width: '100%',
  },
  noticeCard: {
    backgroundColor: '#FFFBEB',
    borderRadius: radii.lg,
    borderWidth: 1.5,
    borderColor: '#FCD34D',
    padding: 14,
    gap: 8,
  },
  noticeTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#92400E',
  },
  legacyRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    alignItems: 'flex-end',
  },
  legacyInputWrap: {
    flex: 1,
    minWidth: 200,
  },
  welcomeCardBox: {
    gap: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.80)',
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: '#BBF7D0',
    paddingHorizontal: 18,
    paddingVertical: 14,
  },
  welcomeCornerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  welcomeCornerMascot: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'flex-end',
    gap: 6,
    flexShrink: 0,
  },
  welcomeInnerCompact: {
    paddingHorizontal: 12,
    paddingVertical: 11,
    gap: 8,
  },
  welcomeTextCol: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  topContinueStrip: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: '#86EFAC',
    paddingHorizontal: 12,
    paddingVertical: 9,
    ...cardShadow,
  },
  topContinueStripCompact: {
    flexWrap: 'nowrap',
    paddingHorizontal: 9,
    paddingVertical: 8,
    gap: 6,
  },
  topContinueLabel: {
    fontSize: 13.5,
    fontWeight: '900',
    color: '#065F46',
  },
  topContinueSub: {
    fontSize: 12,
    fontWeight: '700',
    color: '#15803D',
  },
  topContinuePill: {
    backgroundColor: '#16A34A',
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 999,
    flexShrink: 0,
  },
  topContinuePillCompact: {
    paddingHorizontal: 11,
    paddingVertical: 7,
  },
  topContinuePillTxt: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '900',
  },
  welcomeHeading: {
    fontSize: 26,
    lineHeight: 32,
    fontWeight: '900',
    color: '#052E16',
    textShadowColor: 'rgba(255, 255, 255, 0.85)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  welcomeHeadingCompact: {
    fontSize: 20,
    lineHeight: 25,
  },
  welcomeSub: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
    textShadowColor: 'rgba(255, 255, 255, 0.9)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  welcomeSubCompact: {
    fontSize: 12,
    lineHeight: 16,
  },
  statsChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 6,
  },
  statsChipsRowCentered: {
    justifyContent: 'center',
  },
  statPillWhite: {
    backgroundColor: '#FFFFFF',
    borderColor: '#CBD5E1',
    borderWidth: 1.5,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: radii.pill,
    ...cardShadow,
  },
  statPillText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#0F172A',
  },
  cardsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 10,
    width: '100%',
  },
  cardsGridCompact: {
    gap: 7,
  },
  featureCard: {
    borderRadius: 18,
    borderWidth: 1.5,
    paddingVertical: 10,
    paddingHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    minHeight: 114,
    ...cardShadow,
  },
  featureCardCompact: {
    paddingVertical: 8,
    paddingHorizontal: 5,
    minHeight: 102,
    borderRadius: 15,
    gap: 3,
  },
  cardPressed: {
    opacity: 0.9,
  },
  featureIconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  featureArtImg: {
    width: 44,
    height: 44,
  },
  promoArtImg: {
    width: 42,
    height: 42,
    flexShrink: 0,
  },
  exploreArtImg: {
    width: 44,
    height: 44,
    flexShrink: 0,
  },
  featureEmoji: {
    fontSize: 24,
  },
  featureTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
    textAlign: 'center',
  },
  featureSub: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
    textAlign: 'center',
  },
  bottomSummaryRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 12,
    width: '100%',
  },
  bottomSummaryCol: {
    flexDirection: 'column',
  },
  summaryCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: '#DCEEE2',
    padding: 16,
    gap: 12,
    ...cardShadow,
  },
  summaryHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  summaryCardTitle: {
    fontSize: 16.5,
    fontWeight: '800',
    color: '#0F172A',
  },
  linkText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#16A34A',
  },
  progressDetailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  progressBarCol: {
    flex: 1,
    minWidth: 0,
    gap: 6,
  },
  progressStatusMsg: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1E293B',
  },
  linearBarTrack: {
    width: '100%',
    height: 10,
    borderRadius: radii.pill,
    backgroundColor: '#DCFCE7',
    overflow: 'hidden',
  },
  linearBarFill: {
    height: '100%',
    borderRadius: radii.pill,
    backgroundColor: '#16A34A',
  },
  progressCaption: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#475569',
  },
  miniRewardsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    justifyContent: 'space-between',
  },
  miniRewardTile: {
    flex: 1,
    minWidth: 68,
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 14,
    paddingVertical: 8,
    paddingHorizontal: 6,
    alignItems: 'center',
    gap: 2,
  },
  miniTileIcon: {
    fontSize: 18,
  },
  miniTileVal: {
    fontSize: 14,
    fontWeight: '900',
    color: '#0F172A',
  },
  miniTileLbl: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B',
    textAlign: 'center',
  },
  continueCtaWrap: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  continueGreenBtn: {
    backgroundColor: '#16A34A',
    paddingHorizontal: 22,
    paddingVertical: 16,
    borderRadius: 999,
    borderWidth: 2,
    borderColor: '#BBF7D0',
    ...cardShadow,
  },
  continueGreenBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '900',
  },
  tutorSwitchCard: {
    gap: 14,
  },
  tutorHeroStage: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    backgroundColor: 'rgba(255,255,255,0.72)',
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: '#BBF7D0',
    padding: 14,
  },
  tutorHeroStageCol: {
    flexDirection: 'column',
  },
  tutorMascotCol: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  tutorRightHeroCol: {
    flex: 1,
    minWidth: 0,
    width: '100%',
    gap: 10,
  },
  tutorTitleBanner: {
    alignItems: 'center',
    gap: 2,
  },
  tutorHeaderTitle: {
    fontSize: 26,
    fontWeight: '900',
    color: '#0F172A',
  },
  tutorTagSub: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#334155',
    textAlign: 'center',
  },
  tutorChoiceRow: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
  },
  tutorChoiceCol: {
    flexDirection: 'column',
  },
  tutorChoiceCard: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 18,
    borderWidth: 2,
    paddingHorizontal: 14,
    paddingVertical: 12,
    ...cardShadow,
  },
  tutorChoicePurple: {
    backgroundColor: '#F3E8FF',
    borderColor: '#D8B4FE',
  },
  tutorChoiceAmber: {
    backgroundColor: '#FEF9C3',
    borderColor: '#FDE047',
  },
  tutorChoiceActive: {
    borderColor: '#7C3AED',
    backgroundColor: '#EDE9FE',
  },
  tutorChoiceActiveAmber: {
    borderColor: '#D97706',
    backgroundColor: '#FEF3C7',
  },
  tutorChoiceIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  tutorChoiceEmoji: {
    fontSize: 22,
  },
  tutorChoiceHeading: {
    fontSize: 16,
    fontWeight: '900',
    color: '#0F172A',
  },
  tutorChoiceSub: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  sectionTopRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  progressGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  modulePillsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  moduleProgChip: {
    flexGrow: 1,
    minWidth: 170,
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderRadius: radii.md,
    padding: 10,
    gap: 5,
  },
  moduleProgTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#1E293B',
  },
  actionsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 6,
  },
  profileHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  learnRowText: {
    flex: 1,
    minWidth: 0,
  },
  profileDetailsList: {
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: '#E2EFE6',
    paddingTop: 10,
  },
  profileDetailItem: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 6,
    paddingVertical: 4,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  detailLabel: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#64748B',
  },
  detailValue: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
  },
  woodenWelcomeTag: {
    alignSelf: 'flex-start',
    backgroundColor: '#92400E',
    borderWidth: 2,
    borderColor: '#D97706',
    borderRadius: radii.pill,
    paddingHorizontal: 12,
    paddingVertical: 4,
    marginBottom: 4,
  },
  woodenWelcomeTxt: {
    color: '#FEF3C7',
    fontSize: 11.5,
    fontWeight: '900',
  },
  promoBannersRow: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
  },
  promoBannerCard: {
    flex: 1,
    minWidth: 0,
    borderRadius: 20,
    borderWidth: 1.5,
    padding: 16,
    gap: 12,
    ...cardShadow,
  },
  funZonePromoBg: {
    backgroundColor: '#FFFBEB',
    borderColor: '#FCD34D',
  },
  academyPromoBg: {
    backgroundColor: '#EFF6FF',
    borderColor: '#93C5FD',
  },
  promoHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  promoTitle: {
    fontSize: 17,
    fontWeight: '900',
    color: '#0F172A',
  },
  promoSub: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#475569',
  },
  promoOpenBtn: {
    backgroundColor: '#D97706',
    borderRadius: radii.pill,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  promoOpenBtnTxt: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '900',
  },
  promoChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  promoQuickChip: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: radii.pill,
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  promoQuickChipTxt: {
    fontSize: 12,
    fontWeight: '800',
    color: '#1E293B',
  },
  exploreThreeRow: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
  },
  exploreCard: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 18,
    borderWidth: 1.5,
    padding: 14,
    ...cardShadow,
  },
  exploreEmoji: {
    fontSize: 30,
  },
  exploreTitle: {
    fontSize: 15,
    fontWeight: '900',
    color: '#0F172A',
  },
  exploreSub: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },
  welcomeJungleBanner: {
    backgroundColor: '#BAE6FD',
    borderRadius: 22,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: '#86EFAC',
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 14,
    gap: 6,
    ...cardShadow,
  },
  welcomeJungleBannerCompact: {
    paddingHorizontal: 12,
    paddingTop: 8,
    paddingBottom: 10,
    borderRadius: 18,
  },
  welcomeJungleBgImg: {
    width: '100%',
    height: '100%',
    opacity: 0.94,
  },
  heroOuterWrap: {
    gap: 8,
    width: '100%',
  },
  headerDashboardPill: {
    flexShrink: 0,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: '#ECFDF5',
    borderWidth: 1.5,
    borderColor: '#86EFAC',
  },
  heroWoodWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroWoodBoard: {
    position: 'relative',
    width: '94%',
    maxWidth: 380,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroWoodBoardWide: {
    maxWidth: 440,
    height: 54,
  },
  heroWoodSignBg: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    height: '100%',
  },
  heroWoodTitleOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroWoodTitleTxt: {
    color: '#FEF3C7',
    fontSize: 13.5,
    fontWeight: '900',
    textAlign: 'center',
    textShadowColor: 'rgba(69, 26, 3, 0.78)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  heroBooksAccent: {
    width: 68,
    height: 44,
    marginTop: -8,
  },
  statsIndividualRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    justifyContent: 'space-between',
    gap: 5,
    width: '100%',
  },
  statsIndividualWrap: {
    flexWrap: 'wrap',
    justifyContent: 'center',
  },
  statIndividualPill: {
    flex: 1,
    minWidth: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.96)',
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: '#BBF7D0',
    paddingHorizontal: 5,
    paddingVertical: 6,
    gap: 4,
    ...cardShadow,
  },
  statIndividualPillStacked: {
    flexDirection: 'column',
    paddingHorizontal: 3,
    paddingVertical: 5,
    gap: 2,
  },
  statTopPairRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  statSegEmoji: {
    fontSize: 13.5,
  },
  statSegSvg: {
    width: 15,
    height: 15,
    flexShrink: 0,
  },
  statSegTextCol: {
    minWidth: 0,
    alignItems: 'flex-start',
  },
  statSegVal: {
    fontSize: 12.5,
    fontWeight: '900',
    color: '#0F172A',
    lineHeight: 14,
  },
  statSegLbl: {
    fontSize: 9.5,
    fontWeight: '700',
    color: '#475569',
    lineHeight: 11,
  },
  topContinueLeft: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  topContinueTargetImg: {
    width: 34,
    height: 34,
    flexShrink: 0,
  },
  desktopDashboardColumns: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 16,
    width: '100%',
  },
  desktopLeftCol: {
    flex: 1.55,
    minWidth: 0,
    gap: 14,
  },
  desktopRightCol: {
    flex: 1,
    minWidth: 0,
    gap: 14,
  },
  featureArtStage: {
    position: 'relative',
    width: 78,
    height: 66,
    alignItems: 'center',
    justifyContent: 'center',
  },
  featureArtStageCompact: {
    width: 72,
    height: 60,
  },
  feature3dImg: {
    width: 72,
    height: 66,
  },
  feature3dImgCompact: {
    width: 64,
    height: 58,
  },
  featurePropBadgeImg: {
    position: 'absolute',
    right: -2,
    bottom: 0,
    width: 24,
    height: 24,
  },
  featurePropBadgeImgCompact: {
    width: 21,
    height: 21,
  },
  featureTitleCompact: {
    fontSize: 12,
    lineHeight: 14.5,
  },
  featureSubCompact: {
    fontSize: 10,
    lineHeight: 12.5,
  },
  upcomingSectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: '#C4B5FD',
    overflow: 'hidden',
    ...cardShadow,
  },
  upcomingPurpleHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#7C3AED',
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  upcomingHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
    minWidth: 0,
  },
  upcomingHeaderIcon: {
    fontSize: 16,
  },
  upcomingHeaderTitle: {
    fontSize: 15,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  upcomingViewAllTxt: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#FDE68A',
  },
  upcomingCardInner: {
    padding: 12,
    gap: 10,
  },
  upcomingTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  upcomingMobileFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    gap: 8,
  },
  upcomingThumbImg: {
    width: 72,
    height: 72,
    borderRadius: 14,
    backgroundColor: '#EFF6FF',
    flexShrink: 0,
  },
  upcomingMetaCol: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  upcomingClassTitle: {
    fontSize: 14.5,
    fontWeight: '900',
    color: '#0F172A',
    flexWrap: 'wrap',
  },
  upcomingTopicTxt: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#475569',
    flexWrap: 'wrap',
  },
  upcomingScheduleLine: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
    flexWrap: 'wrap',
  },
  upcomingCtaCol: {
    alignItems: 'flex-end',
    justifyContent: 'center',
    gap: 6,
    flexShrink: 0,
  },
  upcomingStatusPill: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  statusPillLive: {
    backgroundColor: '#EF4444',
  },
  statusPillUpcoming: {
    backgroundColor: '#DBEAFE',
  },
  statusPillCompleted: {
    backgroundColor: '#DCFCE7',
  },
  statusPillCancelled: {
    backgroundColor: '#FEE2E2',
  },
  upcomingStatusTxt: {
    fontSize: 11.5,
    fontWeight: '900',
  },
  upcomingJoinBtn: {
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  upcomingJoinBtnLive: {
    backgroundColor: '#16A34A',
  },
  upcomingJoinBtnWait: {
    backgroundColor: '#7C3AED',
  },
  upcomingJoinBtnSecondary: {
    backgroundColor: '#E2E8F0',
  },
  upcomingJoinBtnTxt: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '900',
  },
  upcomingEmptyRow: {
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 10,
  },
  upcomingEmptyTxt: {
    fontSize: 13,
    fontWeight: '700',
    color: '#475569',
  },
  upcomingExplorePill: {
    backgroundColor: '#EDE9FE',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  upcomingExplorePillTxt: {
    fontSize: 12,
    fontWeight: '800',
    color: '#5B21B6',
  },
  exploreCardVertical: {
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    paddingHorizontal: 6,
    gap: 6,
    borderRadius: 16,
  },
  exploreArtImgCenter: {
    width: 44,
    height: 44,
  },
  exploreTextCenter: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    width: '100%',
  },
  exploreTitleCenter: {
    fontSize: 12.5,
    textAlign: 'center',
  },
  exploreBadgeSub: {
    fontSize: 11,
    fontWeight: '700',
    color: '#92400E',
  },
  exploreSubCenter: {
    fontSize: 10.5,
    textAlign: 'center',
  },
  miniTileSvgIcon: {
    width: 22,
    height: 22,
  },
  categoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 10,
    width: '100%',
  },
  categoryTileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 18,
    borderWidth: 1.5,
    paddingHorizontal: 11,
    paddingVertical: 10,
    minHeight: 72,
    ...cardShadow,
  },
  categoryTileImg: {
    width: 46,
    height: 46,
    flexShrink: 0,
  },
  categoryTileTitle: {
    fontSize: 13.5,
    fontWeight: '900',
    color: '#0F172A',
  },
  categoryTileSub: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
  },
  mobileBottomNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1.5,
    borderTopColor: '#DCFCE7',
    paddingTop: 6,
    paddingHorizontal: 6,
    paddingBottom:
      Platform.OS === 'web'
        ? ('calc(6px + env(safe-area-inset-bottom, 4px))' as any)
        : 8,
    width: '100%',
  },
  mobileBottomTabBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    paddingVertical: 5,
    paddingHorizontal: 4,
    gap: 3,
  },
  mobileBottomTabActive: {
    backgroundColor: '#EDE9FE',
  },
  mobileBottomTabSvg: {
    width: 21,
    height: 21,
  },
  mobileBottomTabLbl: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
  },
  mobileBottomTabLblActive: {
    color: '#5B21B6',
    fontWeight: '900',
  },
});
