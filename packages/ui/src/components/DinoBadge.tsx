import React from 'react';
import { StyleSheet, Text, View, ViewProps } from 'react-native';
import { AccentTone, accentTones, radii, spacing, typography } from '../theme/tokens';

export interface DinoBadgeProps extends ViewProps {
  label: string;
  tone?: AccentTone;
}

export function DinoBadge({ label, tone = 'green', style, ...rest }: DinoBadgeProps) {
  const palette = accentTones[tone];

  return (
    <View
      style={[
        styles.badge,
        { backgroundColor: palette.bg, borderColor: palette.border },
        style,
      ]}
      {...rest}
    >
      <Text allowFontScaling style={[styles.text, { color: palette.fg }]}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.md - 2,
    paddingVertical: spacing.xs + 1,
    borderRadius: radii.pill,
    borderWidth: 1,
  },
  text: {
    ...typography.caption,
    fontWeight: '700',
  },
});
