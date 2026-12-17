import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, TextInputProps, View } from 'react-native';
import { colors, radii, spacing, typography } from '../theme/tokens';
import { DinoLabel } from './DinoText';

export interface DinoTextInputProps extends TextInputProps {
  label: string;
  error?: string;
  helperText?: string;
}

export function DinoTextInput({
  label,
  error,
  helperText,
  secureTextEntry,
  style,
  ...rest
}: DinoTextInputProps) {
  const [hidden, setHidden] = useState(Boolean(secureTextEntry));

  return (
    <View style={styles.wrapper}>
      <DinoLabel color={colors.textPrimary}>{label}</DinoLabel>
      <View style={styles.inputRow}>
        <TextInput
          accessibilityLabel={label}
          placeholderTextColor={colors.textMuted}
          secureTextEntry={secureTextEntry ? hidden : false}
          style={[
            styles.input,
            secureTextEntry ? styles.inputWithToggle : null,
            error ? styles.inputError : null,
            style,
          ]}
          {...rest}
        />
        {secureTextEntry ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={hidden ? 'Show password' : 'Hide password'}
            onPress={() => setHidden((prev) => !prev)}
            style={styles.eyeButton}
          >
            <Text style={styles.eyeText}>{hidden ? '👁️' : '🙈'}</Text>
          </Pressable>
        ) : null}
      </View>
      {error ? (
        <DinoLabel caption color={colors.error}>
          {error}
        </DinoLabel>
      ) : helperText ? (
        <DinoLabel caption color={colors.textMuted}>
          {helperText}
        </DinoLabel>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: spacing.xs + 2,
    width: '100%',
  },
  inputRow: {
    position: 'relative',
    width: '100%',
    justifyContent: 'center',
  },
  input: {
    minHeight: 48,
    width: '100%',
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    ...typography.body,
    color: colors.textPrimary,
  },
  inputWithToggle: {
    paddingRight: 48,
  },
  inputError: {
    borderColor: colors.error,
  },
  eyeButton: {
    position: 'absolute',
    right: 10,
    minWidth: 34,
    minHeight: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  eyeText: {
    fontSize: 18,
  },
});
