import React from 'react';
import { Platform, SafeAreaView, ScrollView, StyleSheet, View } from 'react-native';
import { useResponsive } from '../hooks/useResponsive';
import { colors, spacing } from '../theme/tokens';

export interface DinoScreenScrollHandle {
  scrollTo: (opts: { x?: number; y?: number; animated?: boolean }) => void;
}

export interface DinoScreenContainerProps {
  children: React.ReactNode;
  maxWidth?: number;
  scrollRef?: React.MutableRefObject<DinoScreenScrollHandle | null>;
  onScroll?: (event: any) => void;
}

export function DinoScreenContainer({
  children,
  maxWidth = 1120,
  scrollRef,
  onScroll,
}: DinoScreenContainerProps) {
  const { width, contentPadding } = useResponsive();
  const constrainedMaxWidth =
    width > 0 ? Math.min(maxWidth, Math.max(0, width - contentPadding * 2)) : maxWidth;

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        ref={scrollRef as any}
        onScroll={onScroll}
        scrollEventThrottle={80}
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          { padding: contentPadding },
        ]}
      >
        <View style={[styles.inner, { maxWidth: constrainedMaxWidth }]}>{children}</View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    minHeight: 0,
    backgroundColor: '#EDFBF0',
    paddingTop: Platform.OS === 'android' ? spacing.sm : 0,
    ...(Platform.OS === 'web'
      ? ({ height: '100%', maxHeight: '100dvh', overflow: 'hidden' } as any)
      : {}),
  },
  scroll: {
    flex: 1,
    minHeight: 0,
  },
  scrollContent: {
    flexGrow: 1,
    alignItems: 'center',
    paddingBottom:
      Platform.OS === 'web'
        ? ('calc(28px + env(safe-area-inset-bottom, 12px))' as any)
        : 32,
  },
  inner: {
    width: '100%',
    minWidth: 0,
    gap: spacing.md,
  },
});
