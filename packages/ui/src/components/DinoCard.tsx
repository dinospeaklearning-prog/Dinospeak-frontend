import React from 'react';
import { StyleSheet, View, ViewProps } from 'react-native';
import { AccentTone, accentTones, cardShadow, colors, radii, spacing } from '../theme/tokens';

export interface DinoCardProps extends ViewProps {
  tone?: AccentTone;
  softBackground?: boolean;
}

export function DinoCard({
  tone,
  softBackground = false,
  style,
  children,
  ...rest
}: DinoCardProps) {
  const tonePalette = tone ? accentTones[tone] : undefined;

  return (
    <View
      style={[
        styles.card,
        tonePalette && {
          borderColor: tonePalette.border,
          backgroundColor: softBackground ? tonePalette.bg : colors.surface,
        },
        style,
      ]}
      {...rest}
    >
      {tonePalette && !softBackground ? (
        <View style={[styles.accentStrip, { backgroundColor: tonePalette.fg }]} />
      ) : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1.5,
    borderColor: colors.border,
    padding: spacing.lg,
    overflow: 'hidden',
    ...cardShadow,
  },
  accentStrip: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 6,
  },
});
