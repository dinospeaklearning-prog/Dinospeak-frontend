import React from 'react';
import { Platform, SafeAreaView, ScrollView, StyleSheet, View } from 'react-native';
import { useResponsive } from '../hooks/useResponsive';
import { colors, spacing } from '../theme/tokens';

export interface DinoScreenContainerProps {
  children: React.ReactNode;
  maxWidth?: number;
}

export function DinoScreenContainer({
  children,
  maxWidth = 1120,
}: DinoScreenContainerProps) {
  const { width, contentPadding } = useResponsive();
  const constrainedMaxWidth =
    width > 0 ? Math.min(maxWidth, Math.max(0, width - contentPadding * 2)) : maxWidth;

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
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
    backgroundColor: '#EDFBF0',
    paddingTop: Platform.OS === 'android' ? spacing.sm : 0,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    alignItems: 'center',
  },
  inner: {
    width: '100%',
    minWidth: 0,
    gap: spacing.md,
  },
});
