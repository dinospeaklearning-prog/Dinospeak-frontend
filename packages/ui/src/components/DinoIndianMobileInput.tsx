import React from 'react';
import { Platform, StyleSheet, Text, TextInput, View } from 'react-native';
import { useLanguage } from '../theme/LanguageContext';
import { processStrictIndianMobileChange } from '../utils/indianMobile';

export interface DinoIndianMobileInputProps {
  value: string;
  onChangeDigits: (nextDigits: string, inlineErr: string | null) => void;
  placeholder?: string;
  accessibilityLabel?: string;
  focused?: boolean;
  hasError?: boolean;
  onFocus?: () => void;
  onBlur?: () => void;
  editable?: boolean;
  compact?: boolean;
}

export function DinoIndianMobileInput({
  value,
  onChangeDigits,
  placeholder,
  accessibilityLabel,
  focused = false,
  hasError = false,
  onFocus,
  onBlur,
  editable = true,
  compact = false,
}: DinoIndianMobileInputProps) {
  const { t } = useLanguage();

  const handleChangeText = (raw: string) => {
    const res = processStrictIndianMobileChange(raw, value, t);
    onChangeDigits(res.nextDigits, res.error);
  };

  return (
    <View
      style={[
        styles.shell,
        compact && styles.shellCompact,
        focused && styles.shellFocused,
        hasError && styles.shellError,
        !editable && styles.shellDisabled,
      ]}
    >
      <View style={[styles.prefixBox, compact && styles.prefixBoxCompact]}>
        <Text style={styles.prefixTxt}>+91</Text>
      </View>
      <TextInput
        style={[styles.input, compact && styles.inputCompact]}
        value={value}
        editable={editable}
        onChangeText={handleChangeText}
        onFocus={onFocus}
        onBlur={onBlur}
        placeholder={placeholder ?? t('10-digit mobile number', '10 இலக்க கைபேசி எண்')}
        placeholderTextColor="#64748B"
        keyboardType="number-pad"
        autoCapitalize="none"
        autoCorrect={false}
        accessibilityLabel={accessibilityLabel ?? t('Mobile Number', 'கைபேசி எண்')}
        {...(Platform.OS === 'web'
          ? ({ inputMode: 'numeric', pattern: '[0-9]*' } as Record<string, string>)
          : {})}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  shell: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    overflow: 'hidden',
    minHeight: 46,
  },
  shellCompact: {
    minHeight: 42,
    borderRadius: 12,
  },
  shellFocused: {
    borderColor: '#16A34A',
    backgroundColor: '#FAFFFC',
  },
  shellError: {
    borderColor: '#DC2626',
    backgroundColor: '#FEF2F2',
  },
  shellDisabled: {
    opacity: 0.7,
    backgroundColor: '#F8FAFC',
  },
  prefixBox: {
    paddingHorizontal: 12,
    alignSelf: 'stretch',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#ECFDF5',
    borderRightWidth: 1.5,
    borderRightColor: '#CBD5E1',
  },
  prefixBoxCompact: {
    paddingHorizontal: 10,
  },
  prefixTxt: {
    fontSize: 14.5,
    fontWeight: '900',
    color: '#065F46',
  },
  input: {
    flex: 1,
    minWidth: 0,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14.5,
    fontWeight: '700',
    color: '#0F172A',
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as Record<string, string>) : {}),
  },
  inputCompact: {
    paddingVertical: 8,
    fontSize: 13.5,
  },
});
