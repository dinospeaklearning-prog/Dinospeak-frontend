/// <reference path="../assets.d.ts" />
import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import dinoMascot from '../assets/dino-mascot.jpg';
import { useLanguage } from '../theme/LanguageContext';
import { useStudentAuth } from '../theme/StudentAuthContext';
import { colors, radii, spacing, typography } from '../theme/tokens';
import { DinoBadge } from './DinoBadge';
import { DinoLanguageSwitch } from './DinoLanguageSwitch';

export interface DinoHeaderProps {
  platformLabel?: string;
  phaseLabel?: string;
  pointsBadgeLabel?: string;
  coinsOverride?: number;
  levelOverride?: number;
  showStudentSession?: boolean;
}

const RAINBOW_LETTERS = [
  { ch: 'D', color: colors.dinoGreen },
  { ch: 'i', color: colors.sunnyAmberDark },
  { ch: 'n', color: colors.dinoGreenDark },
  { ch: 'o', color: colors.skyBlue },
  { ch: 'S', color: colors.lavenderNote },
  { ch: 'p', color: colors.berryCoral },
  { ch: 'e', color: colors.lavenderNote },
  { ch: 'a', color: colors.skyBlue },
  { ch: 'k', color: colors.dinoGreenDark },
];

export function DinoHeader({
  platformLabel: _platformLabel,
  phaseLabel,
  pointsBadgeLabel,
  coinsOverride,
  levelOverride,
  showStudentSession = true,
}: DinoHeaderProps) {
  const { t } = useLanguage();
  const { student } = useStudentAuth();

  return (
    <View style={styles.container}>
      <View style={styles.topRow}>
        <View style={styles.brandRow}>
          <View
            style={styles.mascotCircle}
            accessible
            accessibilityRole="image"
            accessibilityLabel={t('DinoSpeak baby dinosaur mascot', 'டைனோஸ்பீக் டைனோசர் சின்னம்')}
          >
            <Image
              source={dinoMascot}
              style={styles.mascotImage}
              resizeMode="cover"
              accessibilityIgnoresInvertColors
            />
          </View>
          <View style={styles.titleBlock}>
            <Text
              numberOfLines={1}
              style={styles.rainbowRow}
              accessibilityRole="header"
              accessibilityLabel={t('DinoSpeak', 'டைனோஸ்பீக்')}
            >
              {RAINBOW_LETTERS.map((item, idx) => (
                <Text key={`${item.ch}-${idx}`} style={[styles.rainbowChar, { color: item.color }]}>
                  {item.ch}
                </Text>
              ))}
            </Text>
            <Text style={styles.brandTagline}>
              {t('Your AI Learning Buddy', 'உங்கள் AI கற்றல் நண்பன்')}
            </Text>
          </View>
        </View>

        <View style={styles.topRight}>
          <DinoLanguageSwitch />
        </View>
      </View>

      {(showStudentSession && student) || (!student && pointsBadgeLabel) || phaseLabel ? (
        <View style={styles.badgesRow}>
          {showStudentSession && student ? (
            <>
              <View style={styles.badgesLeft}>
                <DinoBadge
                  label={phaseLabel ? `📍 ${phaseLabel}` : `🏠 ${t('Dashboard', 'டாஷ்போர்டு')}`}
                  tone="green"
                />
                <DinoBadge label={`🪙 ${coinsOverride ?? student.coinsBalance}`} tone="amber" />
                <DinoBadge
                  label={`${t('Level', 'நிலை')} ${levelOverride ?? student.level} ★`}
                  tone="lavender"
                />
              </View>
              <View style={styles.badgesRight}>
                <DinoBadge label={`👤 ${student.fullName}`} tone="sky" />
              </View>
            </>
          ) : null}
          {!student && pointsBadgeLabel ? <DinoBadge label={pointsBadgeLabel} tone="amber" /> : null}
          {!student && phaseLabel ? <DinoBadge label={phaseLabel} tone="green" /> : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.sm,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 4,
    borderRadius: radii.lg,
    borderWidth: 1.5,
    borderColor: colors.border,
  },
  topRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    width: '100%',
    minWidth: 0,
  },
  topRight: {
    alignSelf: 'flex-start',
    marginLeft: 'auto',
    flexShrink: 0,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm + 2,
    flexShrink: 1,
    minWidth: 0,
  },
  mascotCircle: {
    width: 48,
    height: 48,
    borderRadius: radii.md,
    backgroundColor: colors.dinoGreen,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    flexShrink: 0,
  },
  mascotImage: {
    width: 48,
    height: 48,
    transform: [{ scale: 1.24 }],
  },
  titleBlock: {
    flexShrink: 1,
    minWidth: 0,
    gap: 1,
  },
  rainbowRow: {
    fontSize: 22,
    lineHeight: 26,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  rainbowChar: {
    fontSize: 22,
    lineHeight: 26,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  brandTagline: {
    ...typography.caption,
    fontSize: 12,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  badgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs + 2,
    width: '100%',
    flexShrink: 1,
    maxWidth: '100%',
    minWidth: 0,
  },
  badgesLeft: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.xs + 2,
    flexShrink: 1,
    minWidth: 0,
  },
  badgesRight: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 'auto',
    flexShrink: 0,
  },
});
