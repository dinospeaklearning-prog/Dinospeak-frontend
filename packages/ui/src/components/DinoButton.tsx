import React from 'react';
import { Pressable, PressableProps, StyleSheet, Text, ViewStyle } from 'react-native';
import { colors, radii, spacing, typography } from '../theme/tokens';

export type DinoButtonVariant = 'primary' | 'secondary' | 'outline';

export interface DinoButtonProps extends Omit<PressableProps, 'style'> {
  label: string;
  variant?: DinoButtonVariant;
  style?: ViewStyle;
}

export function DinoButton({
  label,
  variant = 'primary',
  disabled = false,
  style,
  ...rest
}: DinoButtonProps) {
  const isOutline = variant === 'outline';
  const isSecondary = variant === 'secondary';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: Boolean(disabled) }}
      disabled={disabled}
      style={({ pressed }) => [
        styles.base,
        variant === 'primary' && styles.primary,
        isSecondary && styles.secondary,
        isOutline && styles.outline,
        pressed && !disabled && styles.pressed,
        disabled && styles.disabled,
        style,
      ]}
      {...rest}
    >
      <Text
        allowFontScaling
        style={[
          styles.label,
          isOutline && styles.outlineLabel,
          isSecondary && styles.secondaryLabel,
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 48,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm + 4,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primary: {
    backgroundColor: colors.dinoGreen,
  },
  secondary: {
    backgroundColor: colors.sunnyAmber,
  },
  outline: {
    backgroundColor: colors.surface,
    borderWidth: 2,
    borderColor: colors.dinoGreen,
  },
  pressed: {
    opacity: 0.88,
    transform: [{ scale: 0.985 }],
  },
  disabled: {
    opacity: 0.5,
  },
  label: {
    ...typography.label,
    fontSize: 16,
    color: colors.textOnPrimary,
  },
  secondaryLabel: {
    color: colors.textPrimary,
  },
  outlineLabel: {
    color: colors.dinoGreenDark,
  },
});
