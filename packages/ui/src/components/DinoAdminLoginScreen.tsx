/// <reference path="../assets.d.ts" />
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  ImageBackground,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import dinoPeek from '../assets/dino-peek.webp';
import jungleBackdrop from '../assets/jungle-backdrop.webp';
import { useResponsive } from '../hooks/useResponsive';
import { useAdminAuth } from '../theme/AdminAuthContext';
import { useLanguage } from '../theme/LanguageContext';
import { radii } from '../theme/tokens';
import { DinoLanguageSwitch } from './DinoLanguageSwitch';

export interface DinoAdminLoginScreenProps {
  apiUrl: string;
  onLoginSuccess: () => void;
}

export function DinoAdminLoginScreen({
  apiUrl,
  onLoginSuccess,
}: DinoAdminLoginScreenProps) {
  const { width } = useResponsive();
  const { t } = useLanguage();
  const {
    adminToken,
    hydrated,
    adminNotice,
    clearAdminNotice,
    signInAdmin,
  } = useAdminAuth();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [focusedField, setFocusedField] = useState<'username' | 'password' | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (hydrated && adminToken) {
      onLoginSuccess();
    }
  }, [hydrated, adminToken, onLoginSuccess]);

  async function handleSignIn() {
    if (submitting) return;
    setError(null);
    clearAdminNotice();

    const cleanUser = username.trim();
    if (!cleanUser) {
      setError(t('Please enter your administrator username.', 'நிர்வாகி பயனர்பெயரை உள்ளிடவும்.'));
      return;
    }
    if (!password) {
      setError(t('Please enter your administrator password.', 'நிர்வாகி கடவுச்சொல்லை உள்ளிடவும்.'));
      return;
    }

    setSubmitting(true);
    const result = await signInAdmin(apiUrl, cleanUser, password);
    setSubmitting(false);

    if (!result.ok) {
      setError(
        result.error ||
          t(
            'Invalid administrator username or password.',
            'தவறான நிர்வாகி பயனர்பெயர் அல்லது கடவுச்சொல்.'
          )
      );
      return;
    }
    setPassword('');
    onLoginSuccess();
  }

  return (
    <ImageBackground
      source={jungleBackdrop}
      resizeMode="cover"
      style={styles.pageBg}
      imageStyle={styles.pageBgImg}
    >
      <View style={styles.emeraldTintOverlay}>
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[
            styles.scrollContent,
            { paddingHorizontal: width < 480 ? 14 : 24 },
          ]}
          keyboardShouldPersistTaps="handled"
        >
          {/* Top-right English | தமிழ் Sliding Toggle */}
          <View style={styles.topBar}>
            <DinoLanguageSwitch variant={width < 420 ? 'header' : 'auth'} />
          </View>

          <View style={styles.centerWrap}>
            <View style={styles.card}>
              {/* DinoSpeak Brand Header inside Card */}
              <View style={styles.brandRow}>
                <View style={styles.logoRing}>
                  <Image
                    source={dinoPeek}
                    style={styles.logoImg}
                    resizeMode="cover"
                    accessibilityLabel="DinoSpeak logo"
                  />
                </View>
                <View style={styles.brandTextCol}>
                  <Text style={styles.brandTitle}>DinoSpeak</Text>
                  <Text style={styles.brandTagline}>
                    {t('Your AI Learning Buddy', 'உங்கள் AI கற்றல் நண்பன்')}
                  </Text>
                </View>
              </View>

              {/* Shield Security Badge & Heading */}
              <View style={styles.shieldPill}>
                <Text style={styles.shieldIcon}>🛡️</Text>
                <Text style={styles.shieldText}>
                  {t('Authorized Administrator Portal', 'அங்கீகரிக்கப்பட்ட நிர்வாகத் தளம்')}
                </Text>
              </View>

              <Text style={styles.heading} accessibilityRole="header">
                {t('Admin Login', 'நிர்வாகி உள்நுழைவு')}
              </Text>

              {adminNotice ? (
                <View style={styles.noticeBanner}>
                  <Text style={styles.noticeText}>{adminNotice}</Text>
                </View>
              ) : null}

              {error ? (
                <View style={styles.errorBanner} accessibilityRole="alert">
                  <Text style={styles.errorText}>{error}</Text>
                </View>
              ) : null}

              {/* Username Field */}
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>
                  {t('Username', 'பயனர்பெயர்')}
                </Text>
                <View
                  style={[
                    styles.inputShell,
                    focusedField === 'username' && styles.inputShellFocused,
                  ]}
                >
                  <Text style={styles.fieldIcon}>👤</Text>
                  <TextInput
                    style={styles.input}
                    value={username}
                    onChangeText={(text) => {
                      setUsername(text);
                      if (error) setError(null);
                    }}
                    onFocus={() => setFocusedField('username')}
                    onBlur={() => setFocusedField(null)}
                    placeholder={t('Enter admin username', 'நிர்வாகி பயனர்பெயரை உள்ளிடவும்')}
                    placeholderTextColor="#64748B"
                    autoCapitalize="none"
                    autoCorrect={false}
                    accessibilityLabel={t('Username', 'பயனர்பெயர்')}
                    returnKeyType="next"
                  />
                </View>
              </View>

              {/* Password Field + Show/Hide Toggle */}
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>
                  {t('Password', 'கடவுச்சொல்')}
                </Text>
                <View
                  style={[
                    styles.inputShell,
                    focusedField === 'password' && styles.inputShellFocused,
                  ]}
                >
                  <Text style={styles.fieldIcon}>🔒</Text>
                  <TextInput
                    style={styles.input}
                    value={password}
                    onChangeText={(text) => {
                      setPassword(text);
                      if (error) setError(null);
                    }}
                    onFocus={() => setFocusedField('password')}
                    onBlur={() => setFocusedField(null)}
                    placeholder={t('Enter admin password', 'கடவுச்சொல்லை உள்ளிடவும்')}
                    placeholderTextColor="#64748B"
                    secureTextEntry={!showPassword}
                    autoCapitalize="none"
                    autoCorrect={false}
                    accessibilityLabel={t('Password', 'கடவுச்சொல்')}
                    onSubmitEditing={() => void handleSignIn()}
                    returnKeyType="done"
                  />
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={
                      showPassword
                        ? t('Hide password', 'கடவுச்சொல்லை மறை')
                        : t('Show password', 'கடவுச்சொல்லைக் காட்டு')
                    }
                    onPress={() => setShowPassword((prev) => !prev)}
                    style={styles.eyeBtn}
                  >
                    <Text style={styles.eyeIcon}>{showPassword ? '🙈' : '👁️'}</Text>
                  </Pressable>
                </View>
              </View>

              {/* Emerald Green Secure Sign In Button */}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('Secure Sign In', 'பாதுகாப்பான உள்நுழைவு')}
                disabled={submitting}
                onPress={() => void handleSignIn()}
                style={({ pressed }) => [
                  styles.signInBtn,
                  pressed && !submitting && styles.btnPressed,
                  submitting && styles.btnDisabled,
                ]}
              >
                {submitting ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.signInBtnText}>
                    🔐 {t('Secure Sign In', 'பாதுகாப்பான உள்நுழைவு')}
                  </Text>
                )}
              </Pressable>

              <Text style={styles.footerSecurityNote}>
                {t(
                  'Protected administrator session. Student credentials do not grant access.',
                  'பாதுகாக்கப்பட்ட நிர்வாகி அமர்வு. மாணவர் கணக்குகளுக்கு அனுமதி இல்லை.'
                )}
              </Text>
            </View>
          </View>
        </ScrollView>
      </View>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  pageBg: {
    flex: 1,
    minHeight: 0,
    width: '100%',
    ...(Platform.OS === 'web'
      ? ({ height: '100%', maxHeight: '100dvh', overflow: 'hidden' } as any)
      : {}),
  },
  pageBgImg: {
    width: '100%',
    height: '100%',
  },
  emeraldTintOverlay: {
    flex: 1,
    minHeight: 0,
    backgroundColor: 'rgba(236, 253, 245, 0.86)',
  },
  scroll: {
    flex: 1,
    minHeight: 0,
  },
  scrollContent: {
    flexGrow: 1,
    paddingTop: 16,
    paddingBottom:
      Platform.OS === 'web'
        ? ('calc(72px + env(safe-area-inset-bottom, 20px))' as any)
        : 40,
    alignItems: 'center',
  },
  topBar: {
    width: '100%',
    maxWidth: 1080,
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginBottom: 12,
  },
  centerWrap: {
    flex: 1,
    width: '100%',
    maxWidth: 460,
    justifyContent: 'center',
    alignItems: 'center',
    marginVertical: 'auto',
  },
  card: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 26,
    borderWidth: 2,
    borderColor: '#A7F3D0',
    padding: 26,
    gap: 14,
    ...(Platform.OS === 'web'
      ? { boxShadow: '0px 18px 40px rgba(6, 78, 59, 0.14)' }
      : {
          shadowColor: '#064E3B',
          shadowOpacity: 0.14,
          shadowRadius: 16,
          shadowOffset: { width: 0, height: 6 },
          elevation: 8,
        }),
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  logoRing: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: '#D1FAE5',
    borderWidth: 2,
    borderColor: '#10B981',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  logoImg: {
    width: 50,
    height: 50,
  },
  brandTextCol: {
    gap: 1,
    flexShrink: 1,
  },
  brandTitle: {
    fontSize: 26,
    lineHeight: 30,
    fontWeight: '900',
    color: '#047857',
  },
  brandTagline: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#475569',
  },
  shieldPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    gap: 6,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#6EE7B7',
    borderRadius: radii.pill,
    paddingHorizontal: 14,
    paddingVertical: 5,
  },
  shieldIcon: {
    fontSize: 15,
  },
  shieldText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#065F46',
  },
  heading: {
    fontSize: 27,
    lineHeight: 34,
    fontWeight: '900',
    color: '#064E3B',
    textAlign: 'center',
  },
  noticeBanner: {
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#10B981',
    borderRadius: radii.md,
    padding: 10,
  },
  noticeText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#065F46',
    textAlign: 'center',
  },
  errorBanner: {
    backgroundColor: '#FEE2E2',
    borderWidth: 1.5,
    borderColor: '#DC2626',
    borderRadius: radii.md,
    padding: 10,
  },
  errorText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#B91C1C',
    textAlign: 'center',
  },
  fieldGroup: {
    gap: 6,
    width: '100%',
  },
  fieldLabel: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#064E3B',
    paddingHorizontal: 4,
  },
  inputShell: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 48,
    borderRadius: radii.md,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 14,
    gap: 10,
  },
  inputShellFocused: {
    borderColor: '#059669',
    backgroundColor: '#FFFFFF',
    ...(Platform.OS === 'web'
      ? { boxShadow: '0px 0px 0px 3px rgba(5, 150, 105, 0.16)' }
      : {}),
  },
  fieldIcon: {
    fontSize: 16,
  },
  input: {
    flex: 1,
    fontSize: 15.5,
    color: '#0F172A',
    paddingVertical: 10,
    minWidth: 0,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : {}),
  },
  eyeBtn: {
    padding: 6,
    minWidth: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  eyeIcon: {
    fontSize: 16,
  },
  signInBtn: {
    marginTop: 4,
    minHeight: 50,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#059669',
    ...(Platform.OS === 'web'
      ? {
          backgroundImage: 'linear-gradient(180deg, #10B981 0%, #059669 65%, #047857 100%)',
          boxShadow: '0px 8px 18px rgba(5, 150, 105, 0.30)',
          cursor: 'pointer',
        }
      : {}),
  },
  signInBtnText: {
    fontSize: 17,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  footerSecurityNote: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 17,
  },
  btnPressed: {
    opacity: 0.9,
  },
  btnDisabled: {
    opacity: 0.65,
  },
});
