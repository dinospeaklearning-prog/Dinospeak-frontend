import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useLanguage } from '../theme/LanguageContext';
import { useStudentAuth } from '../theme/StudentAuthContext';
import { colors, radii, spacing } from '../theme/tokens';
import { DinoBadge } from './DinoBadge';
import { DinoButton } from './DinoButton';
import { DinoCard } from './DinoCard';
import { DinoIndianMobileInput } from './DinoIndianMobileInput';
import { DinoBody, DinoHeading, DinoLabel } from './DinoText';
import { DinoTextInput } from './DinoTextInput';
import {
  normalizeIndianMobileToPlus91,
  validateIndianMobileForSubmit,
} from '../utils/indianMobile';

export interface DinoStudentSignInCardProps {
  apiUrl: string;
  moduleTitle: string;
  subtitle?: string;
  tone?: 'green' | 'amber' | 'sky' | 'coral' | 'lavender';
  onNavigateRegister?: () => void;
  onBackToRoles?: () => void;
}

export function DinoStudentSignInCard({
  apiUrl,
  moduleTitle,
  subtitle,
  tone = 'lavender',
  onNavigateRegister,
  onBackToRoles,
}: DinoStudentSignInCardProps) {
  const { t } = useLanguage();
  const { signInWithCredentials, sessionNotice, clearSessionNotice } = useStudentAuth();
  const [phoneNumber, setPhoneNumber] = useState('');
  const [passcode, setPasscode] = useState('');
  const [signingIn, setSigningIn] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit() {
    setError(null);
    clearSessionNotice();
    const mobileErr = validateIndianMobileForSubmit(phoneNumber, t);
    if (mobileErr) {
      setError(mobileErr);
      return;
    }
    if (passcode.trim().length < 4) {
      setError(
        t(
          'Enter your 4+ character passcode.',
          'உங்கள் 4+ எழுத்து கடவுச்சொல்லை உள்ளிடவும்.'
        )
      );
      return;
    }
    setSigningIn(true);
    const result = await signInWithCredentials(
      apiUrl,
      normalizeIndianMobileToPlus91(phoneNumber),
      passcode
    );
    setSigningIn(false);
    if (!result.ok) {
      setError(result.error || t('Could not sign in.', 'உள்நுழைய முடியவில்லை.'));
    }
  }

  return (
    <DinoCard tone={tone}>
      <View style={styles.sectionGap}>
        <DinoBadge label={t('Student Login', 'மாணவர் உள்நுழைவு')} tone={tone} />
        <DinoHeading variant="h1">
          {t(moduleTitle, 'மாணவர் உள்நுழைவு')}
        </DinoHeading>
        {subtitle ? <DinoBody muted>{subtitle}</DinoBody> : null}

        {sessionNotice ? (
          <View style={styles.noticeBanner}>
            <DinoLabel color={colors.sunnyAmberDark}>{sessionNotice}</DinoLabel>
          </View>
        ) : null}

        {error ? (
          <View style={styles.errorBanner} accessibilityRole="alert">
            <DinoLabel color={colors.error}>{error}</DinoLabel>
          </View>
        ) : null}

        <View style={{ gap: 6 }}>
          <DinoLabel>{t('Mobile Number', 'கைபேசி எண்')}</DinoLabel>
          <DinoIndianMobileInput
            value={phoneNumber}
            hasError={Boolean(error)}
            onChangeDigits={(nextDigits, inlineErr) => {
              setPhoneNumber(nextDigits);
              setError(inlineErr);
            }}
            accessibilityLabel={t('Mobile Number', 'கைபேசி எண்')}
          />
        </View>

        <DinoTextInput
          label={t('Passcode', 'கடவுச்சொல்')}
          placeholder={t('Enter passcode', 'கடவுச்சொல்லை உள்ளிடவும்')}
          value={passcode}
          onChangeText={(text) => {
            setPasscode(text);
            if (error) setError(null);
          }}
          secureTextEntry
        />

        <View style={styles.actionsRow}>
          <DinoButton
            label={
              signingIn
                ? t('Signing In...', 'உள்நுழைகிறது...')
                : t('Student Login', 'மாணவர் உள்நுழைவு')
            }
            disabled={signingIn}
            onPress={() => void handleSubmit()}
          />
          {onNavigateRegister ? (
            <DinoButton
              label={t('New Student? Register Here →', 'புதிய மாணவரா? பதிவு செய்யவும் →')}
              variant="secondary"
              onPress={onNavigateRegister}
            />
          ) : null}
          {onBackToRoles ? (
            <DinoButton
              label={t('← Back to Role Selection', '← பங்கு தேர்வுக்குத் திரும்பு')}
              variant="outline"
              onPress={onBackToRoles}
            />
          ) : null}
        </View>
      </View>
    </DinoCard>
  );
}

const styles = StyleSheet.create({
  sectionGap: {
    gap: spacing.md,
    width: '100%',
    maxWidth: '100%',
  },
  noticeBanner: {
    backgroundColor: '#FEF3C7',
    borderColor: colors.sunnyAmber,
    borderWidth: 1.5,
    borderRadius: radii.md,
    padding: spacing.md,
  },
  errorBanner: {
    backgroundColor: '#FEE2E2',
    borderColor: colors.error,
    borderWidth: 1.5,
    borderRadius: radii.md,
    padding: spacing.md,
  },
  actionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    alignItems: 'center',
    width: '100%',
    maxWidth: '100%',
    flexShrink: 1,
    minWidth: 0,
  },
});
