import { Platform, ViewStyle } from 'react-native';

export const colors = {
  // Brand & Friendly Dinosaur Palette
  dinoGreen: '#2E9E5B',
  dinoGreenDark: '#1E7A43',
  dinoGreenSoft: '#E6F7ED',

  // Educational Accents
  sunnyAmber: '#F59E0B',
  sunnyAmberDark: '#B45309',
  sunnyAmberSoft: '#FEF3C7',

  skyBlue: '#0284C7',
  skyBlueSoft: '#E0F2FE',

  berryCoral: '#E11D48',
  berryCoralSoft: '#FFE4E6',

  lavenderNote: '#7C3AED',
  lavenderNoteSoft: '#EDE9FE',

  // Neutrals & Surfaces
  background: '#F7FBF7',
  surface: '#FFFFFF',
  surfaceMuted: '#F1F5F9',
  border: '#D6E6DC',

  // Accessible Text Colors
  textPrimary: '#132A1E',
  textSecondary: '#475569',
  textMuted: '#64748B',
  textOnPrimary: '#FFFFFF',

  // Semantic Status
  success: '#16A34A',
  successSoft: '#DCFCE7',
  warning: '#D97706',
  warningSoft: '#FEF3C7',
  error: '#DC2626',
  errorSoft: '#FEE2E2',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
} as const;

export const radii = {
  sm: 10,
  md: 16,
  lg: 24,
  xl: 32,
  pill: 999,
} as const;

export const typography = {
  display: {
    fontSize: 32,
    lineHeight: 40,
    fontWeight: '800' as const,
    letterSpacing: -0.5,
  },
  h1: {
    fontSize: 26,
    lineHeight: 34,
    fontWeight: '700' as const,
    letterSpacing: -0.3,
  },
  h2: {
    fontSize: 20,
    lineHeight: 28,
    fontWeight: '700' as const,
  },
  h3: {
    fontSize: 17,
    lineHeight: 24,
    fontWeight: '600' as const,
  },
  bodyLarge: {
    fontSize: 17,
    lineHeight: 26,
    fontWeight: '400' as const,
  },
  body: {
    fontSize: 15,
    lineHeight: 23,
    fontWeight: '400' as const,
  },
  label: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '600' as const,
  },
  caption: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '500' as const,
  },
} as const;

export const breakpoints = {
  tablet: 768,
  desktop: 1024,
} as const;

export const cardShadow: ViewStyle = Platform.select({
  web: {
    boxShadow: '0px 4px 16px rgba(19, 42, 30, 0.06)',
  } as ViewStyle,
  ios: {
    shadowColor: '#132A1E',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
  },
  default: {
    elevation: 3,
  },
});

export type AccentTone = 'green' | 'amber' | 'sky' | 'coral' | 'lavender';

export const accentTones: Record<AccentTone, { bg: string; fg: string; border: string }> = {
  green: {
    bg: colors.dinoGreenSoft,
    fg: colors.dinoGreenDark,
    border: '#BBE7CD',
  },
  amber: {
    bg: colors.sunnyAmberSoft,
    fg: colors.sunnyAmberDark,
    border: '#FDE68A',
  },
  sky: {
    bg: colors.skyBlueSoft,
    fg: colors.skyBlue,
    border: '#BAE6FD',
  },
  coral: {
    bg: colors.berryCoralSoft,
    fg: colors.berryCoral,
    border: '#FECDD3',
  },
  lavender: {
    bg: colors.lavenderNoteSoft,
    fg: colors.lavenderNote,
    border: '#DDD6FE',
  },
};
