/// <reference path="../../assets.d.ts" />
import achBadgeShield from '../../assets/achievements/ach-badge-shield.webp';
import achBronzeMedal from '../../assets/achievements/ach-bronze-medal.webp';
import achCourseGraduate from '../../assets/achievements/ach-course-graduate.webp';
import achModuleListening from '../../assets/achievements/ach-module-listening.webp';
import achModuleReading from '../../assets/achievements/ach-module-reading.webp';
import achModuleSpeaking from '../../assets/achievements/ach-module-speaking.webp';
import achRoyalCrown from '../../assets/achievements/ach-royal-crown.webp';
import achSilverMedal from '../../assets/achievements/ach-silver-medal.webp';
import achStreakShield from '../../assets/achievements/ach-streak-shield.webp';
import achTrophyGold from '../../assets/achievements/ach-trophy-gold.webp';
import achUltimateChampion from '../../assets/achievements/ach-ultimate-champion.webp';
import achWordWizard from '../../assets/achievements/ach-word-wizard.webp';
import achWorldExplorer from '../../assets/achievements/ach-world-explorer.webp';

export interface AchievementThemeStyle {
  artworkAsset: any;
  /** Vertical focal anchor [0..1] inside full-bleed hero zone so dino + props never crop awkwardly */
  artFocusY: number;
  bgTop: string;
  bgMid: string;
  bgBottom: string;
  frameGoldLight: string;
  frameGoldDark: string;
  plaqueBgTop: string;
  plaqueBgBottom: string;
  plaqueBorder: string;
  pillBg: string;
  pillText: string;
  accentColor: string;
  topRibbonBgTop: string;
  topRibbonBgBottom: string;
  rewardBoxBgTop: string;
  rewardBoxBgBottom: string;
  rewardBoxText: string;
  rewardValueText: string;
  congratsScriptColor: string;
  emblemLabel?: string;
}

export function resolveAchievementTheme(templateKey: string, category: string): AchievementThemeStyle {
  const tk = (templateKey || '').toLowerCase();

  // B2: Silver 2nd place
  if (tk === 'quiz_rank_2') {
    return {
      artworkAsset: achSilverMedal,
      artFocusY: 0.25,
      bgTop: '#0F172A',
      bgMid: '#1E3A8A',
      bgBottom: '#0F172A',
      frameGoldLight: '#E2E8F0',
      frameGoldDark: '#64748B',
      plaqueBgTop: '#1E293B',
      plaqueBgBottom: '#0F172A',
      plaqueBorder: '#CBD5E1',
      pillBg: '#F8FAFC',
      pillText: '#1E3A8A',
      accentColor: '#93C5FD',
      topRibbonBgTop: '#1D4ED8',
      topRibbonBgBottom: '#1E3A8A',
      rewardBoxBgTop: '#EFF6FF',
      rewardBoxBgBottom: '#DBEAFE',
      rewardBoxText: '#1E3A8A',
      rewardValueText: '#1D4ED8',
      congratsScriptColor: '#E2E8F0',
      emblemLabel: '2nd',
    };
  }

  // B3: Bronze 3rd place
  if (tk === 'quiz_rank_3') {
    return {
      artworkAsset: achBronzeMedal,
      artFocusY: 0.28,
      bgTop: '#14532D',
      bgMid: '#78350F',
      bgBottom: '#1C1917',
      frameGoldLight: '#FDBA74',
      frameGoldDark: '#9A3412',
      plaqueBgTop: '#7C2D12',
      plaqueBgBottom: '#431407',
      plaqueBorder: '#FB923C',
      pillBg: '#FFF7ED',
      pillText: '#9A3412',
      accentColor: '#FDBA74',
      topRibbonBgTop: '#B45309',
      topRibbonBgBottom: '#7C2D12',
      rewardBoxBgTop: '#FFFBEB',
      rewardBoxBgBottom: '#FED7AA',
      rewardBoxText: '#7C2D12',
      rewardValueText: '#9A3412',
      congratsScriptColor: '#FDBA74',
      emblemLabel: '3rd',
    };
  }

  // A / B1 / Golden Egg 100%: Golden Star Trophy Champion
  if (
    tk === 'quiz_perfect' ||
    tk === 'quiz_rank_1' ||
    tk === 'badge_perfect_trophy' ||
    category === 'live_quiz_full_marks'
  ) {
    return {
      artworkAsset: achTrophyGold,
      artFocusY: 0.36,
      bgTop: '#064E3B',
      bgMid: '#15803D',
      bgBottom: '#022C22',
      frameGoldLight: '#FEF08A',
      frameGoldDark: '#B45309',
      plaqueBgTop: '#065F46',
      plaqueBgBottom: '#022C22',
      plaqueBorder: '#FACC15',
      pillBg: '#FEFCE8',
      pillText: '#7F1D1D',
      accentColor: '#FACC15',
      topRibbonBgTop: '#047857',
      topRibbonBgBottom: '#064E3B',
      rewardBoxBgTop: '#FFFBEB',
      rewardBoxBgBottom: '#FEF3C7',
      rewardBoxText: '#78350F',
      rewardValueText: '#6D28D9',
      congratsScriptColor: '#FDE047',
      emblemLabel: tk === 'quiz_rank_1' ? '1st' : undefined,
    };
  }

  // C1: Word Wizard, Vocab Explorer, Grammar Guardian, Sentence Architect
  if (tk === 'badge_word_wizard') {
    return {
      artworkAsset: achWordWizard,
      artFocusY: 0.32,
      bgTop: '#0F172A',
      bgMid: '#4C1D95',
      bgBottom: '#042F2E',
      frameGoldLight: '#FDE047',
      frameGoldDark: '#7C3AED',
      plaqueBgTop: '#5B21B6',
      plaqueBgBottom: '#3B0764',
      plaqueBorder: '#FACC15',
      pillBg: '#FAF5FF',
      pillText: '#4C1D95',
      accentColor: '#C084FC',
      topRibbonBgTop: '#6D28D9',
      topRibbonBgBottom: '#4C1D95',
      rewardBoxBgTop: '#FFFBEB',
      rewardBoxBgBottom: '#F3E8FF',
      rewardBoxText: '#581C87',
      rewardValueText: '#6D28D9',
      congratsScriptColor: '#FDE047',
    };
  }

  // C2: General Special Badges (Jeweled Purple & Gold Shield Dino - distinct from Crown!)
  if (tk === 'badge_shield' || (category === 'special_badge' && !tk.startsWith('badge_') && !tk.startsWith('world_') && tk !== 'ultimate_champion')) {
    return {
      artworkAsset: achBadgeShield,
      artFocusY: 0.30,
      bgTop: '#064E3B',
      bgMid: '#312E81',
      bgBottom: '#022C22',
      frameGoldLight: '#FDE047',
      frameGoldDark: '#6D28D9',
      plaqueBgTop: '#4C1D95',
      plaqueBgBottom: '#2E1065',
      plaqueBorder: '#FACC15',
      pillBg: '#FEFCE8',
      pillText: '#4C1D95',
      accentColor: '#FACC15',
      topRibbonBgTop: '#047857',
      topRibbonBgBottom: '#064E3B',
      rewardBoxBgTop: '#FFFBEB',
      rewardBoxBgBottom: '#EDE9FE',
      rewardBoxText: '#4C1D95',
      rewardValueText: '#6D28D9',
      congratsScriptColor: '#FDE047',
    };
  }

  // D: Streak Milestones (7, 30, 100)
  if (tk.startsWith('streak_') || category === 'streak_milestone') {
    const is100 = tk === 'streak_100';
    return {
      artworkAsset: achStreakShield,
      artFocusY: 0.35,
      bgTop: is100 ? '#1E1B4B' : '#0B3B2E',
      bgMid: is100 ? '#581C87' : '#3B0764',
      bgBottom: '#052E16',
      frameGoldLight: '#FDE047',
      frameGoldDark: '#C2410C',
      plaqueBgTop: is100 ? '#D97706' : '#EAB308',
      plaqueBgBottom: '#B45309',
      plaqueBorder: '#FEF08A',
      pillBg: '#FFFBEB',
      pillText: '#4C1D95',
      accentColor: '#FB923C',
      topRibbonBgTop: '#5B21B6',
      topRibbonBgBottom: '#3B0764',
      rewardBoxBgTop: '#6D28D9',
      rewardBoxBgBottom: '#4C1D95',
      rewardBoxText: '#FEF08A',
      rewardValueText: '#FFFFFF',
      congratsScriptColor: '#FDE047',
    };
  }

  // F: Ultimate Adventure World Champion (10 Worlds & 100 Rounds)
  if (tk === 'ultimate_champion' || category === 'ultimate_adventure') {
    return {
      artworkAsset: achUltimateChampion,
      artFocusY: 0.42,
      bgTop: '#064E3B',
      bgMid: '#3B0764',
      bgBottom: '#042F2E',
      frameGoldLight: '#FDE047',
      frameGoldDark: '#B45309',
      plaqueBgTop: '#6D28D9',
      plaqueBgBottom: '#4C1D95',
      plaqueBorder: '#FACC15',
      pillBg: '#FEFCE8',
      pillText: '#581C87',
      accentColor: '#FACC15',
      topRibbonBgTop: '#78350F',
      topRibbonBgBottom: '#451A03',
      rewardBoxBgTop: '#FFFBEB',
      rewardBoxBgBottom: '#FEF3C7',
      rewardBoxText: '#6D28D9',
      rewardValueText: '#5B21B6',
      congratsScriptColor: '#FDE047',
    };
  }

  // E: Individual Adventure World Completion (Explorer Dino w/ telescope & chest)
  if (tk.startsWith('world_') || category === 'world_complete') {
    return {
      artworkAsset: achWorldExplorer,
      artFocusY: 0.34,
      bgTop: '#065F46',
      bgMid: '#0F766E',
      bgBottom: '#064E3B',
      frameGoldLight: '#FDE047',
      frameGoldDark: '#D97706',
      plaqueBgTop: '#047857',
      plaqueBgBottom: '#064E3B',
      plaqueBorder: '#FACC15',
      pillBg: '#ECFDF5',
      pillText: '#065F46',
      accentColor: '#34D399',
      topRibbonBgTop: '#0F766E',
      topRibbonBgBottom: '#134E4A',
      rewardBoxBgTop: '#FFFBEB',
      rewardBoxBgBottom: '#FEF3C7',
      rewardBoxText: '#065F46',
      rewardValueText: '#B45309',
      congratsScriptColor: '#FDE047',
    };
  }

  // G: Learning Modules & Listening/Speaking Badges (distinct props per skill)
  if (
    tk.startsWith('module_') ||
    tk === 'badge_listening' ||
    tk === 'badge_speaking' ||
    category === 'module_master'
  ) {
    if (tk.includes('listening') || tk.includes('pronunciation')) {
      return {
        artworkAsset: achModuleListening,
        artFocusY: 0.30,
        bgTop: '#0F172A',
        bgMid: '#312E81',
        bgBottom: '#1E1B4B',
        frameGoldLight: '#FDE047',
        frameGoldDark: '#4F46E5',
        plaqueBgTop: '#4338CA',
        plaqueBgBottom: '#312E81',
        plaqueBorder: '#FDE047',
        pillBg: '#EEF2FF',
        pillText: '#312E81',
        accentColor: '#818CF8',
        topRibbonBgTop: '#4F46E5',
        topRibbonBgBottom: '#3730A3',
        rewardBoxBgTop: '#FFFBEB',
        rewardBoxBgBottom: '#E0E7FF',
        rewardBoxText: '#312E81',
        rewardValueText: '#4338CA',
        congratsScriptColor: '#FDE047',
      };
    }
    if (tk.includes('speaking') || tk.includes('word_games') || tk.includes('english_games')) {
      return {
        artworkAsset: achModuleSpeaking,
        artFocusY: 0.28,
        bgTop: '#064E3B',
        bgMid: '#9A3412',
        bgBottom: '#14532D',
        frameGoldLight: '#FDE047',
        frameGoldDark: '#EA580C',
        plaqueBgTop: '#C2410C',
        plaqueBgBottom: '#7C2D12',
        plaqueBorder: '#FDE047',
        pillBg: '#FFF7ED',
        pillText: '#7C2D12',
        accentColor: '#FB923C',
        topRibbonBgTop: '#B45309',
        topRibbonBgBottom: '#78350F',
        rewardBoxBgTop: '#FFFBEB',
        rewardBoxBgBottom: '#FFEDD5',
        rewardBoxText: '#7C2D12',
        rewardValueText: '#C2410C',
        congratsScriptColor: '#FDE047',
      };
    }
    // Reading, English Tutor, Grammar, Vocabulary
    return {
      artworkAsset: achModuleReading,
      artFocusY: 0.34,
      bgTop: '#042F2E',
      bgMid: '#134E4A',
      bgBottom: '#0F172A',
      frameGoldLight: '#FDE047',
      frameGoldDark: '#0D9488',
      plaqueBgTop: '#0F766E',
      plaqueBgBottom: '#115E59',
      plaqueBorder: '#FDE047',
      pillBg: '#F0FDFA',
      pillText: '#115E59',
      accentColor: '#2DD4BF',
      topRibbonBgTop: '#0D9488',
      topRibbonBgBottom: '#115E59',
      rewardBoxBgTop: '#FFFBEB',
      rewardBoxBgBottom: '#CCFBF1',
      rewardBoxText: '#115E59',
      rewardValueText: '#0F766E',
      congratsScriptColor: '#FDE047',
    };
  }

  // H: Course Achiever (Graduation cap + diploma scroll + abacus/chess)
  if (tk.startsWith('course_') || category === 'course_complete') {
    return {
      artworkAsset: achCourseGraduate,
      artFocusY: 0.24,
      bgTop: '#064E3B',
      bgMid: '#1E1B4B',
      bgBottom: '#022C22',
      frameGoldLight: '#FEF08A',
      frameGoldDark: '#B45309',
      plaqueBgTop: '#14532D',
      plaqueBgBottom: '#064E3B',
      plaqueBorder: '#FACC15',
      pillBg: '#FEFCE8',
      pillText: '#064E3B',
      accentColor: '#FACC15',
      topRibbonBgTop: '#15803D',
      topRibbonBgBottom: '#14532D',
      rewardBoxBgTop: '#FFFBEB',
      rewardBoxBgBottom: '#FEF3C7',
      rewardBoxText: '#064E3B',
      rewardValueText: '#B45309',
      congratsScriptColor: '#FDE047',
    };
  }

  // I: Level Milestone Legend (Royal Crown & Cape Dino reserved ONLY for Level Milestones!)
  return {
    artworkAsset: achRoyalCrown,
    artFocusY: 0.30,
    bgTop: '#2E1065',
    bgMid: '#581C87',
    bgBottom: '#1E1B4B',
    frameGoldLight: '#FDE047',
    frameGoldDark: '#B45309',
    plaqueBgTop: '#6D28D9',
    plaqueBgBottom: '#4C1D95',
    plaqueBorder: '#FACC15',
    pillBg: '#FAF5FF',
    pillText: '#4C1D95',
    accentColor: '#E879F9',
    topRibbonBgTop: '#7E22CE',
    topRibbonBgBottom: '#4C1D95',
    rewardBoxBgTop: '#FFFBEB',
    rewardBoxBgBottom: '#F3E8FF',
    rewardBoxText: '#581C87',
    rewardValueText: '#6D28D9',
    congratsScriptColor: '#FDE047',
  };
}
