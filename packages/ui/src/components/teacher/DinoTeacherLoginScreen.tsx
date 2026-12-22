/// <reference path="../../assets.d.ts" />
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  ImageBackground,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import dinoPeek from '../../assets/dino-peek.webp';
import dinoTeacherPointing from '../../assets/dino-teacher-pointing.webp';
import jungleBackdrop from '../../assets/jungle-backdrop.webp';
import { useResponsive } from '../../hooks/useResponsive';
import { useLanguage } from '../../theme/LanguageContext';
import { useTeacherAuth } from '../../theme/TeacherAuthContext';
import { radii } from '../../theme/tokens';
import { DinoLanguageSwitch } from '../DinoLanguageSwitch';

export interface DinoTeacherLoginScreenProps {
  apiUrl: string;
  onLoginSuccess: () => void;
}

export function DinoTeacherLoginScreen({
  apiUrl,
  onLoginSuccess,
}: DinoTeacherLoginScreenProps) {
  const { width } = useResponsive();
  const { t } = useLanguage();
  const {
    teacherToken,
    hydrated,
    teacherNotice,
    clearTeacherNotice,
    signInTeacher,
  } = useTeacherAuth();

  const isDesktop = width >= 920;
  const isCompact = width < 480;

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [focusedField, setFocusedField] = useState<'id' | 'pw' | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [forgotVisible, setForgotVisible] = useState(false);
  const [forgotIdentifier, setForgotIdentifier] = useState('');
  const [forgotBusy, setForgotBusy] = useState(false);
  const [forgotMessage, setForgotMessage] = useState<string | null>(null);

  useEffect(() => {
    if (hydrated && teacherToken) {
      onLoginSuccess();
    }
  }, [hydrated, teacherToken, onLoginSuccess]);

  async function handleSignIn() {
    if (submitting) return;
    setError(null);
    clearTeacherNotice();

    const cleanId = identifier.trim();
    if (!cleanId) {
      setError(
        t(
          'Please enter your registered teacher email or username.',
          'உங்கள் பதிவு செய்யப்பட்ட ஆசிரியர் மின்னஞ்சல் அல்லது பயனர்பெயரை உள்ளிடவும்.'
        )
      );
      return;
    }
    if (!password) {
      setError(
        t('Please enter your password.', 'உங்கள் கடவுச்சொல்லை உள்ளிடவும்.')
      );
      return;
    }

    setSubmitting(true);
    const result = await signInTeacher(apiUrl, cleanId, password, rememberMe);
    setSubmitting(false);

    if (!result.ok) {
      setError(
        result.error ||
          t(
            'Invalid email/username or password.',
            'தவறான மின்னஞ்சல்/பயனர்பெயர் அல்லது கடவுச்சொல்.'
          )
      );
      return;
    }
    setPassword('');
    onLoginSuccess();
  }

  async function handleForgotSubmit() {
    if (forgotBusy) return;
    const clean = (forgotIdentifier || identifier).trim();
    if (clean.length < 2) {
      setForgotMessage(
        t(
          'Please enter your email or username first, then contact the DinoSpeak Admin.',
          'முதலில் உங்கள் மின்னஞ்சல் அல்லது பயனர்பெயரை உள்ளிட்டு DinoSpeak நிர்வாகியைத் தொடர்பு கொள்ளவும்.'
        )
      );
      return;
    }
    setForgotBusy(true);
    try {
      const res = await fetch(`${apiUrl}/teacher/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: clean }),
      });
      const body = await res.json().catch(() => null);
      setForgotMessage(
        body
          ? t(body.message, body.tamil_message)
          : t(
              'Teacher passwords are managed securely by your DinoSpeak Administrator.',
              'ஆசிரியர் கடவுச்சொற்களை DinoSpeak நிர்வாகி மட்டுமே மீட்டமைக்க முடியும்.'
            )
      );
    } catch {
      setForgotMessage(
        t(
          'Please contact your DinoSpeak Administrator to reset your Teacher Portal password.',
          'உங்கள் ஆசிரியர் தள கடவுச்சொல்லை மீட்டமைக்க DinoSpeak நிர்வாகியைத் தொடர்பு கொள்ளவும்.'
        )
      );
    } finally {
      setForgotBusy(false);
    }
  }

  return (
    <ImageBackground
      source={jungleBackdrop}
      resizeMode="cover"
      style={styles.pageBg}
      imageStyle={styles.pageBgImg}
    >
      <View style={styles.jungleOverlay}>
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[
            styles.scrollContent,
            { paddingHorizontal: isCompact ? 12 : 24 },
          ]}
          keyboardShouldPersistTaps="handled"
        >
          {/* Top Bar: Original DinoSpeak Pill Logo + English/Tamil Switch */}
          <View style={styles.topHeader}>
            <View style={[styles.brandPill, isCompact && styles.brandPillCompact]}>
              <Image
                source={dinoPeek}
                style={styles.brandMascotIcon}
                resizeMode="cover"
                accessibilityLabel="DinoSpeak mascot"
              />
              <View>
                <View style={styles.brandTitleRow}>
                  <Text style={[styles.brandDino, isCompact && styles.brandTextCompact]}>
                    Dino
                  </Text>
                  <Text style={[styles.brandSpeak, isCompact && styles.brandTextCompact]}>
                    Speak
                  </Text>
                </View>
                <Text style={styles.brandTagline}>
                  {t('Learn • Practice • Play', 'கற்றல் • பயிற்சி • விளையாட்டு')}
                </Text>
              </View>
            </View>

            <DinoLanguageSwitch variant={isCompact ? 'header' : 'auth'} />
          </View>

          {/* Main 2-Column Desktop / Stacked Mobile Layout */}
          <View style={[styles.stageGrid, isDesktop ? styles.stageRow : styles.stageCol]}>
            {/* LEFT: Chalkboard + Original Teacher Dino Mascot */}
            <View style={[styles.leftStage, isDesktop && styles.leftStageDesktop]}>
              {/* Compact header badge matching Reference Image 3 on mobile */}
              {!isDesktop ? (
                <View style={styles.mobileTeacherPill}>
                  <Text style={styles.mobileTeacherPillText}>
                    🎓 {t('Teacher Portal', 'ஆசிரியர் தளம்')}
                  </Text>
                </View>
              ) : null}

              <View style={[styles.classroomShowcase, !isDesktop && styles.classroomMobile]}>
                {/* Classroom Chalkboard (matching Reference Image 1) */}
                {isDesktop ? (
                  <View style={styles.chalkboardFrame}>
                    <View style={styles.chalkboardInner}>
                      <View style={styles.chalkChecklist}>
                        {[
                          { en: 'Teach', ta: 'கற்பிக்க' },
                          { en: 'Guide', ta: 'வழிகாட்ட' },
                          { en: 'Engage', ta: 'ஈடுபடுத்த' },
                          { en: 'Grow', ta: 'வளர' },
                        ].map((item) => (
                          <View key={item.en} style={styles.chalkRow}>
                            <Text style={styles.chalkLabel}>
                              {t(item.en, item.ta)}
                            </Text>
                            <View style={styles.chalkBox}>
                              <Text style={styles.chalkTick}>✓</Text>
                            </View>
                          </View>
                        ))}
                      </View>
                    </View>
                  </View>
                ) : null}

                {/* Original DinoSpeak Dinosaur Mascot dressed as Teacher */}
                <Image
                  source={dinoTeacherPointing}
                  style={[
                    styles.teacherMascotHero,
                    !isDesktop && styles.teacherMascotMobile,
                  ]}
                  resizeMode="contain"
                  accessibilityLabel="DinoSpeak Teacher Mascot"
                />

                {isDesktop ? (
                  <View style={styles.booksDecorRow}>
                    <Text style={styles.booksEmoji}>📚💡</Text>
                  </View>
                ) : null}
              </View>
            </View>

            {/* RIGHT: Clean Teacher Login Card */}
            <View style={[styles.loginCard, isDesktop && styles.loginCardDesktop]}>
              <View style={styles.cardBrandRow}>
                <Text style={styles.capIcon}>🎓</Text>
                <Text style={styles.cardBrandDino}>Dino</Text>
                <Text style={styles.cardBrandSpeak}>Speak</Text>
              </View>

              <View style={styles.portalBanner}>
                <Text style={styles.sparkleLeft}>✨</Text>
                <Text style={styles.portalBannerText}>
                  {t('Teacher Portal', 'ஆசிரியர் தளம்')}
                </Text>
                <Text style={styles.sparkleRight}>✨</Text>
              </View>

              <Text style={styles.cardHeading}>
                {t('Teacher Login', 'ஆசிரியர் உள்நுழைவு')}
              </Text>
              <Text style={styles.cardSubtitle}>
                {t(
                  'Access your classes, students, and teaching tools',
                  'உங்கள் வகுப்புகள், மாணவர்கள் மற்றும் கற்பித்தல் கருவிகளை அணுகவும்'
                )}
              </Text>

              {teacherNotice ? (
                <View style={styles.noticeBanner}>
                  <Text style={styles.noticeText}>{teacherNotice}</Text>
                </View>
              ) : null}

              {error ? (
                <View style={styles.errorBanner} accessibilityRole="alert">
                  <Text style={styles.errorText}>{error}</Text>
                </View>
              ) : null}

              {/* Email or Username */}
              <View style={styles.fieldWrap}>
                <View
                  style={[
                    styles.inputShell,
                    focusedField === 'id' && styles.inputShellFocused,
                  ]}
                >
                  <Text style={styles.fieldIcon}>👤</Text>
                  <TextInput
                    value={identifier}
                    onChangeText={(txt) => {
                      setIdentifier(txt);
                      if (error) setError(null);
                    }}
                    onFocus={() => setFocusedField('id')}
                    onBlur={() => setFocusedField(null)}
                    placeholder={t('Email or Username', 'மின்னஞ்சல் அல்லது பயனர்பெயர்')}
                    placeholderTextColor="#64748B"
                    autoCapitalize="none"
                    autoCorrect={false}
                    returnKeyType="next"
                    accessibilityLabel={t('Email or Username', 'மின்னஞ்சல் அல்லது பயனர்பெயர்')}
                    style={styles.textInput}
                  />
                </View>
              </View>

              {/* Password + Show/Hide Toggle */}
              <View style={styles.fieldWrap}>
                <View
                  style={[
                    styles.inputShell,
                    focusedField === 'pw' && styles.inputShellFocused,
                  ]}
                >
                  <Text style={styles.fieldIcon}>🔒</Text>
                  <TextInput
                    value={password}
                    onChangeText={(txt) => {
                      setPassword(txt);
                      if (error) setError(null);
                    }}
                    onFocus={() => setFocusedField('pw')}
                    onBlur={() => setFocusedField(null)}
                    placeholder={t('Password', 'கடவுச்சொல்')}
                    placeholderTextColor="#64748B"
                    secureTextEntry={!showPassword}
                    autoCapitalize="none"
                    autoCorrect={false}
                    returnKeyType="go"
                    onSubmitEditing={() => void handleSignIn()}
                    accessibilityLabel={t('Password', 'கடவுச்சொல்')}
                    style={styles.textInput}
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

              {/* Remember Me + Forgot Password */}
              <View style={styles.optionsRow}>
                <Pressable
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: rememberMe }}
                  onPress={() => setRememberMe((prev) => !prev)}
                  style={styles.rememberRow}
                >
                  <View
                    style={[
                      styles.checkboxBox,
                      rememberMe && styles.checkboxBoxChecked,
                    ]}
                  >
                    {rememberMe ? <Text style={styles.checkboxMark}>✓</Text> : null}
                  </View>
                  <Text style={styles.rememberText}>
                    {t('Remember Me', 'என்னை நினைவில் கொள்')}
                  </Text>
                </Pressable>

                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    setForgotIdentifier(identifier);
                    setForgotMessage(null);
                    setForgotVisible(true);
                  }}
                >
                  <Text style={styles.forgotLink}>
                    {t('Forgot Password?', 'கடவுச்சொல் மறந்ததா?')}
                  </Text>
                </Pressable>
              </View>

              {/* Green Login Button */}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('Login', 'உள்நுழைவு')}
                onPress={() => void handleSignIn()}
                disabled={submitting}
                style={({ pressed }) => [
                  styles.loginBtn,
                  (pressed || submitting) && styles.loginBtnPressed,
                ]}
              >
                {submitting ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <Text style={styles.loginBtnText}>
                    ↪ {t('Login', 'உள்நுழைவு')}
                  </Text>
                )}
              </Pressable>

              {/* Footer Security Note (No Public Registration) */}
              <View style={styles.footerInfoRow}>
                <Text style={styles.footerLeaf}>🌿</Text>
                <Text style={styles.footerNote}>
                  {t(
                    'Authorized Teacher access only • Accounts managed by Admin',
                    'அங்கீகரிக்கப்பட்ட ஆசிரியர்களுக்கு மட்டும் • கணக்குகள் நிர்வாகியால் நிர்வகிக்கப்படுகின்றன'
                  )}
                </Text>
                <Text style={styles.footerLeaf}>🌿</Text>
              </View>
            </View>
          </View>
        </ScrollView>
      </View>

      {/* Forgot Password / Contact Admin Modal */}
      <Modal
        visible={forgotVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setForgotVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>
              🔑 {t('Teacher Password Recovery', 'ஆசிரியர் கடவுச்சொல் மீட்பு')}
            </Text>
            <Text style={styles.modalDesc}>
              {t(
                'Teacher accounts are provisioned securely by your DinoSpeak Administrator. Enter your email or username to confirm recovery guidance.',
                'ஆசிரியர் கணக்குகள் DinoSpeak நிர்வாகியால் பாதுகாப்பாக நிர்வகிக்கப்படுகின்றன. வழிகாட்டுதலைப் பெற உங்கள் மின்னஞ்சல் அல்லது பயனர்பெயரை உள்ளிடவும்.'
              )}
            </Text>

            <TextInput
              value={forgotIdentifier}
              onChangeText={setForgotIdentifier}
              placeholder={t('Email or Username', 'மின்னஞ்சல் அல்லது பயனர்பெயர்')}
              placeholderTextColor="#64748B"
              autoCapitalize="none"
              style={styles.modalInput}
            />

            {forgotMessage ? (
              <View style={styles.modalInfoBox}>
                <Text style={styles.modalInfoText}>{forgotMessage}</Text>
              </View>
            ) : null}

            <View style={styles.modalBtnRow}>
              <Pressable
                accessibilityRole="button"
                onPress={() => setForgotVisible(false)}
                style={styles.modalCancelBtn}
              >
                <Text style={styles.modalCancelText}>{t('Close', 'மூடு')}</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => void handleForgotSubmit()}
                disabled={forgotBusy}
                style={styles.modalConfirmBtn}
              >
                <Text style={styles.modalConfirmText}>
                  {forgotBusy
                    ? t('Checking...', 'சரிபார்க்கிறது...')
                    : t('Contact Admin Guide', 'நிர்வாகி வழிகாட்டி')}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  pageBg: {
    flex: 1,
    width: '100%',
    minHeight: '100%',
  },
  pageBgImg: {
    opacity: 0.96,
  },
  jungleOverlay: {
    flex: 1,
    backgroundColor: 'rgba(236, 253, 245, 0.24)',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingTop: 16,
    paddingBottom: 28,
    maxWidth: 1180,
    width: '100%',
    alignSelf: 'center',
    justifyContent: 'space-between',
  },
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    flexWrap: 'wrap',
    marginBottom: 14,
  },
  brandPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    borderRadius: radii.pill,
    paddingVertical: 7,
    paddingHorizontal: 16,
    borderWidth: 1.5,
    borderColor: '#BBF7D0',
    ...(Platform.OS === 'web'
      ? { boxShadow: '0 6px 18px rgba(6, 78, 59, 0.14)' }
      : {}),
  },
  brandPillCompact: {
    paddingVertical: 5,
    paddingHorizontal: 12,
    gap: 8,
  },
  brandMascotIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: '#22C55E',
  },
  brandTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  brandDino: {
    fontSize: 22,
    fontWeight: '900',
    color: '#15803D',
    letterSpacing: -0.4,
  },
  brandSpeak: {
    fontSize: 22,
    fontWeight: '900',
    color: '#EA580C',
    letterSpacing: -0.4,
  },
  brandTextCompact: {
    fontSize: 18,
  },
  brandTagline: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#475569',
    marginTop: -2,
  },
  stageGrid: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 24,
  },
  stageRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  stageCol: {
    flexDirection: 'column',
    alignItems: 'center',
  },
  leftStage: {
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    maxWidth: 500,
  },
  leftStageDesktop: {
    flex: 1.05,
  },
  mobileTeacherPill: {
    backgroundColor: '#DCFCE7',
    borderColor: '#4ADE80',
    borderWidth: 1.5,
    borderRadius: radii.pill,
    paddingHorizontal: 16,
    paddingVertical: 5,
    marginBottom: 8,
  },
  mobileTeacherPillText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#065F46',
  },
  classroomShowcase: {
    position: 'relative',
    width: '100%',
    minHeight: 330,
    alignItems: 'center',
    justifyContent: 'center',
  },
  classroomMobile: {
    minHeight: 160,
  },
  chalkboardFrame: {
    position: 'absolute',
    right: 6,
    top: 16,
    width: 270,
    backgroundColor: '#B4692E',
    borderRadius: 16,
    padding: 9,
    borderWidth: 2,
    borderColor: '#7C4215',
    ...(Platform.OS === 'web'
      ? { boxShadow: '0 10px 24px rgba(15, 23, 42, 0.22)' }
      : {}),
  },
  chalkboardInner: {
    backgroundColor: '#0B4D38',
    borderRadius: 10,
    paddingVertical: 18,
    paddingHorizontal: 18,
  },
  chalkChecklist: {
    gap: 10,
    paddingLeft: 26,
  },
  chalkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  chalkLabel: {
    fontSize: 19,
    fontWeight: '800',
    color: '#FEF9C3',
    fontStyle: 'italic',
  },
  chalkBox: {
    width: 20,
    height: 20,
    borderRadius: 4,
    borderWidth: 1.8,
    borderColor: '#FDE047',
    alignItems: 'center',
    justifyContent: 'center',
  },
  chalkTick: {
    color: '#FDE047',
    fontSize: 13,
    fontWeight: '900',
  },
  teacherMascotHero: {
    width: 265,
    height: 300,
    marginRight: 145,
    zIndex: 2,
  },
  teacherMascotMobile: {
    width: 155,
    height: 175,
    marginRight: 0,
  },
  booksDecorRow: {
    position: 'absolute',
    right: 36,
    bottom: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.88)',
    borderRadius: radii.pill,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: '#BBF7D0',
  },
  booksEmoji: {
    fontSize: 20,
  },
  loginCard: {
    width: '100%',
    maxWidth: 455,
    backgroundColor: 'rgba(255, 255, 255, 0.98)',
    borderRadius: 28,
    paddingVertical: 24,
    paddingHorizontal: 24,
    borderWidth: 2,
    borderColor: '#86EFAC',
    ...(Platform.OS === 'web'
      ? { boxShadow: '0 16px 38px rgba(6, 78, 59, 0.22)' }
      : {}),
  },
  loginCardDesktop: {
    flex: 0.95,
  },
  cardBrandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    marginBottom: 8,
  },
  capIcon: {
    fontSize: 24,
    marginRight: 4,
  },
  cardBrandDino: {
    fontSize: 24,
    fontWeight: '900',
    color: '#15803D',
  },
  cardBrandSpeak: {
    fontSize: 24,
    fontWeight: '900',
    color: '#EA580C',
  },
  portalBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    gap: 8,
    backgroundColor: '#DCFCE7',
    borderColor: '#4ADE80',
    borderWidth: 1.5,
    borderRadius: radii.pill,
    paddingHorizontal: 20,
    paddingVertical: 6,
    marginBottom: 14,
  },
  sparkleLeft: {
    fontSize: 13,
  },
  sparkleRight: {
    fontSize: 13,
  },
  portalBannerText: {
    fontSize: 16,
    fontWeight: '900',
    color: '#065F46',
  },
  cardHeading: {
    fontSize: 25,
    fontWeight: '900',
    color: '#0F172A',
    textAlign: 'center',
  },
  cardSubtitle: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#475569',
    textAlign: 'center',
    marginTop: 4,
    marginBottom: 18,
  },
  noticeBanner: {
    backgroundColor: '#FEF3C7',
    borderColor: '#F59E0B',
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
    marginBottom: 12,
  },
  noticeText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#92400E',
    textAlign: 'center',
  },
  errorBanner: {
    backgroundColor: '#FEE2E2',
    borderColor: '#EF4444',
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
    marginBottom: 12,
  },
  errorText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#B91C1C',
    textAlign: 'center',
  },
  fieldWrap: {
    marginBottom: 12,
  },
  inputShell: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 48,
    gap: 10,
  },
  inputShellFocused: {
    borderColor: '#16A34A',
    backgroundColor: '#FFFFFF',
  },
  fieldIcon: {
    fontSize: 16,
  },
  textInput: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
    color: '#0F172A',
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : {}),
  },
  eyeBtn: {
    padding: 4,
  },
  eyeIcon: {
    fontSize: 17,
  },
  optionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    flexWrap: 'wrap',
    marginTop: 2,
    marginBottom: 16,
  },
  rememberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  checkboxBox: {
    width: 19,
    height: 19,
    borderRadius: 5,
    borderWidth: 1.8,
    borderColor: '#94A3B8',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxBoxChecked: {
    backgroundColor: '#16A34A',
    borderColor: '#16A34A',
  },
  checkboxMark: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '900',
  },
  rememberText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#334155',
  },
  forgotLink: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#15803D',
  },
  loginBtn: {
    backgroundColor: '#16A34A',
    borderRadius: radii.pill,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#15803D',
    ...(Platform.OS === 'web'
      ? { boxShadow: '0 6px 16px rgba(22, 163, 74, 0.34)' }
      : {}),
  },
  loginBtnPressed: {
    opacity: 0.9,
    transform: [{ scale: 0.99 }],
  },
  loginBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 0.3,
  },
  footerInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 14,
  },
  footerLeaf: {
    fontSize: 13,
  },
  footerNote: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#64748B',
    textAlign: 'center',
    flexShrink: 1,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 18,
  },
  modalCard: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 20,
    borderWidth: 2,
    borderColor: '#86EFAC',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: '#064E3B',
    marginBottom: 8,
  },
  modalDesc: {
    fontSize: 13.5,
    lineHeight: 20,
    color: '#475569',
    marginBottom: 14,
  },
  modalInput: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 44,
    fontSize: 14.5,
    color: '#0F172A',
    marginBottom: 12,
  },
  modalInfoBox: {
    backgroundColor: '#ECFDF5',
    borderColor: '#6EE7B7',
    borderWidth: 1,
    borderRadius: 12,
    padding: 11,
    marginBottom: 12,
  },
  modalInfoText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#065F46',
    lineHeight: 19,
  },
  modalBtnRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
  },
  modalCancelBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
  },
  modalCancelText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#475569',
  },
  modalConfirmBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: '#16A34A',
  },
  modalConfirmText: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
});
