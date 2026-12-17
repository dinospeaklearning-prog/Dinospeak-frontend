import { useWindowDimensions } from 'react-native';
import { breakpoints, spacing } from '../theme/tokens';

export interface ResponsiveState {
  width: number;
  isMobile: boolean;
  isTablet: boolean;
  isDesktop: boolean;
  contentPadding: number;
  columns: 1 | 2;
}

export function useResponsive(): ResponsiveState {
  const { width } = useWindowDimensions();
  const isDesktop = width >= breakpoints.desktop;
  const isTablet = width >= breakpoints.tablet && width < breakpoints.desktop;
  const isMobile = width < breakpoints.tablet;

  return {
    width,
    isMobile,
    isTablet,
    isDesktop,
    contentPadding: isDesktop ? spacing.xl : isTablet ? spacing.lg : spacing.md,
    columns: isMobile ? 1 : 2,
  };
}
