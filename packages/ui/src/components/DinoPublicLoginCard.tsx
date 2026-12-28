import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useLanguage } from '../theme/LanguageContext';
import { useStudentAuth } from '../theme/StudentAuthContext';
import { colors, radii } from '../theme/tokens';
import { DinoAuthJungleShell } from './DinoAuthJungleShell';
import { DinoIndianMobileInput } from './DinoIndianMobileInput';
import {
  normalizeIndianMobileToPlus91,
  validateIndianMobileForSubmit,
} from '../utils/indianMobile';

export interface DinoPublicLoginCardProps {
  apiUrl: string;
  onNavigateRegister?: () => void;
}

const EMAIL_RE = /^[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}$/;

export function DinoPublicLoginCard({
  apiUrl,
  onNavigateRegister,
}: DinoPublicLoginCardProps) {
  const { t } = useLanguage();
  const {
    signInWithEmail,
    sessionNotice,
    clearSessionNotice,
    postRegistrationBanner,
    clearPostRegistrationBanner,
  } = useStudentAuth();

  const [email, setEmail] = useState(postRegistrationBanner?.email ?? '');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [focusedField, setFocusedField] = useState<'email' | 'password' | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Forgot Password modal state
  const [forgotOpen, setForgotOpen] = useState(false);
  const [fpEmail, setFpEmail] = useState('');
  const [fpPhone, setFpPhone] = useState('');
  const [fpClass, setFpClass] = useState<number>(6);
  const [fpNewPass, setFpNewPass] = useState('');
  const [fpConfirmPass, setFpConfirmPass] = useState('');
  const [fpBusy, setFpBusy] = useState(false);
  const [fpError, setFpError] = useState<string | null>(null);
  const [fpSuccess, setFpSuccess] = useState<string | null>(null);

  async function handleForgotSubmit() {
    if (fpBusy) return;
    setFpError(null);
    setFpSuccess(null);
    if (!EMAIL_RE.test(fpEmail.trim().toLowerCase())) {
      setFpError(t('Enter your registered email address.', 'பதிவு செய்யப்பட்ட மின்னஞ்சலை உள்ளிடவும்.'));
      return;
    }
    const mobileErr = validateIndianMobileForSubmit(fpPhone, t);
    if (mobileErr) {
      setFpError(mobileErr);
      return;
    }
    if (fpNewPass.trim().length < 6) {
      setFpError(t('New password must be at least 6 characters.', 'புதிய கடவுச்சொல் குறைந்தது 6 எழுத்துகள் இருக்க வேண்டும்.'));
      return;
    }
    if (fpNewPass.trim() !== fpConfirmPass.trim()) {
      setFpError(t('New passwords do not match.', 'புதிய கடவுச்சொற்கள் பொருந்தவில்லை.'));
      return;
    }
    setFpBusy(true);
    try {
      const res = await fetch(`${apiUrl}/students/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: fpEmail.trim().toLowerCase(),
          phone_number: normalizeIndianMobileToPlus91(fpPhone),
          class_level: fpClass,
          new_password: fpNewPass.trim(),
          confirm_password: fpConfirmPass.trim(),
        }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        setFpError(body?.error?.message || body?.detail || t('Could not verify student account.', 'கணக்கைச் சரிபார்க்க முடியவில்லை.'));
        return;
      }
      setEmail(fpEmail.trim().toLowerCase());
      setFpSuccess(body?.message || t('Password updated! You can now log in.', 'கடவுச்சொல் புதுப்பிக்கப்பட்டது! இப்போது உள்நுழையலாம்.'));
      setFpNewPass('');
      setFpConfirmPass('');
    } catch {
      setFpError(t('Unable to reach server. Please retry.', 'சேவையகத்துடன் இணைக்க முடியவில்லை.'));
    } finally {
      setFpBusy(false);
    }
  }

  useEffect(() => {
    if (postRegistrationBanner?.email && !email) {
      setEmail(postRegistrationBanner.email);
    }
  }, [postRegistrationBanner, email]);

  async function handleLogin() {
    if (submitting) return;
    setError(null);
    clearSessionNotice();

    const cleanedEmail = email.trim().toLowerCase();
    const cleanedPassword = password.trim();

    if (!cleanedEmail || !EMAIL_RE.test(cleanedEmail)) {
      setError(
        t('Please enter a valid registered email address.', 'சரியான மின்னஞ்சல் முகவரியை உள்ளிடவும்.')
      );
      return;
    }
    if (cleanedPassword.length < 4) {
      setError(t('Please enter your password.', 'உங்கள் கடவுச்சொல்லை உள்ளிடவும்.'));
      return;
    }

    setSubmitting(true);
    const result = await signInWithEmail(apiUrl, cleanedEmail, cleanedPassword, rememberMe);
    setSubmitting(false);

    if (!result.ok) {
      setError(
        result.error ||
          t('Invalid email address or password.', 'தவறான மின்னஞ்சல் அல்லது கடவுச்சொல்.')
      );
      return;
    }
    clearPostRegistrationBanner();
  }

  return (
    <DinoAuthJungleShell mode="login">
      <View style={styles.formStack}>
        <Text style={styles.heading} accessibilityRole="header">
          {t('Welcome Back!', 'மீண்டும் வருக!')}
        </Text>

        {postRegistrationBanner ? (
          <View style={styles.successBanner} accessibilityRole="alert">
            <Text style={styles.successText}>{postRegistrationBanner.message}</Text>
          </View>
        ) : null}

        {sessionNotice && !postRegistrationBanner ? (
          <View style={styles.infoBanner}>
            <Text style={styles.infoText}>{sessionNotice}</Text>
          </View>
        ) : null}

        {error ? (
          <View style={styles.errorBanner} accessibilityRole="alert">
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}

        {/* Email Field */}
        <View
          style={[
            styles.inputShell,
            focusedField === 'email' && styles.inputShellFocused,
          ]}
        >
          <Text style={styles.fieldIcon}>✉️</Text>
          <TextInput
            style={styles.input}
            value={email}
            onChangeText={(text) => {
              setEmail(text);
              if (error) setError(null);
            }}
            onFocus={() => setFocusedField('email')}
            onBlur={() => setFocusedField(null)}
            placeholder={t('Email Address', 'மின்னஞ்சல் முகவரி')}
            placeholderTextColor="#64748B"
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            accessibilityLabel={t('Email Address', 'மின்னஞ்சல் முகவரி')}
            returnKeyType="next"
          />
        </View>

        {/* Password Field with Show/Hide Toggle */}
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
            placeholder={t('Password', 'கடவுச்சொல்')}
            placeholderTextColor="#64748B"
            secureTextEntry={!showPassword}
            autoCapitalize="none"
            autoCorrect={false}
            accessibilityLabel={t('Password', 'கடவுச்சொல்')}
            onSubmitEditing={() => void handleLogin()}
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

        {/* Remember Me + Forgot Password Row */}
        <View style={styles.rememberRow}>
          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: rememberMe }}
            accessibilityLabel={t('Remember Me', 'என்னை நினைவில் கொள்')}
            onPress={() => setRememberMe((prev) => !prev)}
            style={styles.checkboxRow}
          >
            <View style={[styles.checkboxBox, rememberMe && styles.checkboxBoxChecked]}>
              {rememberMe ? <Text style={styles.checkMark}>✓</Text> : null}
            </View>
            <Text style={styles.rememberLabel}>
              {t('Remember Me', 'என்னை நினைவில் கொள்')}
            </Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            onPress={() => {
              setFpEmail(email.trim());
              setFpError(null);
              setFpSuccess(null);
              setForgotOpen(true);
            }}
          >
            <Text style={styles.forgotLinkText}>
              {t('Forgot Password?', 'கடவுச்சொல் மறந்ததா?')}
            </Text>
          </Pressable>
        </View>

        {/* Green Gradient Primary Login Button */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('Login', 'உள்நுழைவு')}
          disabled={submitting}
          onPress={() => void handleLogin()}
          style={({ pressed }) => [
            styles.primaryBtn,
            pressed && !submitting && styles.btnPressed,
            submitting && styles.btnDisabled,
          ]}
        >
          {submitting ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Text style={styles.primaryBtnText}>
              ↪ {t('Login', 'உள்நுழைவு')}
            </Text>
          )}
        </Pressable>

        {/* Divider + New Student Registration Prompt */}
        <View style={styles.dividerRow}>
          <View style={styles.dividerLine} />
          <Text style={styles.newPromptText}>
            {t('New to DinoSpeak?', 'DinoSpeak-க்கு புதியவரா?')}
          </Text>
          <View style={styles.dividerLine} />
        </View>

        {/* Purple Secondary Register Now Button */}
        {onNavigateRegister ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('Register Now', 'இப்போது பதிவு செய்க')}
            onPress={onNavigateRegister}
            style={({ pressed }) => [
              styles.secondaryBtn,
              pressed && styles.btnPressed,
            ]}
          >
            <Text style={styles.secondaryBtnText}>
              👤+ {t('Register Now', 'இப்போது பதிவு செய்க')}
            </Text>
          </Pressable>
        ) : null}
      </View>

      <Modal visible={forgotOpen} transparent animationType="fade" onRequestClose={() => setForgotOpen(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalHeading}>{t('Reset Student Password', 'மாணவர் கடவுச்சொல் மீட்டமைப்பு')}</Text>
            <Text style={styles.modalSub}>
              {t(
                'Verify your registered email, mobile number, and class to set a new password.',
                'புதிய கடவுச்சொல்லை அமைக்க மின்னஞ்சல், கைபேசி எண் மற்றும் வகுப்பை உறுதிப்படுத்தவும்.'
              )}
            </Text>

            {fpError ? (
              <View style={styles.errorBanner}>
                <Text style={styles.errorText}>{fpError}</Text>
              </View>
            ) : null}
            {fpSuccess ? (
              <View style={styles.successBanner}>
                <Text style={styles.successText}>{fpSuccess}</Text>
              </View>
            ) : null}

            <TextInput
              style={styles.modalInput}
              value={fpEmail}
              onChangeText={setFpEmail}
              placeholder={t('Registered Email Address', 'பதிவு செய்த மின்னஞ்சல்')}
              autoCapitalize="none"
              keyboardType="email-address"
            />
            <DinoIndianMobileInput
              value={fpPhone}
              compact
              hasError={Boolean(fpError && fpError.toLowerCase().includes('mobile'))}
              onChangeDigits={(nextDigits, inlineErr) => {
                setFpPhone(nextDigits);
                if (inlineErr) setFpError(inlineErr);
                else if (fpError) setFpError(null);
              }}
              accessibilityLabel={t('Registered Mobile Number', 'பதிவு செய்த கைபேசி எண்')}
            />

            <Text style={styles.modalLabel}>{t('Select Your Class (1–12)', 'உங்கள் வகுப்பைத் தேர்ந்தெடுக்கவும் (1–12)')}</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.clsChips}>
              {Array.from({ length: 12 }, (_, idx) => idx + 1).map((c) => (
                <Pressable
                  key={c}
                  onPress={() => setFpClass(c)}
                  style={[styles.clsChip, fpClass === c && styles.clsChipActive]}
                >
                  <Text style={[styles.clsChipText, fpClass === c && styles.clsChipTextActive]}>{c}</Text>
                </Pressable>
              ))}
            </ScrollView>

            <TextInput
              style={styles.modalInput}
              value={fpNewPass}
              onChangeText={setFpNewPass}
              placeholder={t('New Password (min 6 chars)', 'புதிய கடவுச்சொல் (குறைந்தது 6 எழுத்து)')}
              secureTextEntry
            />
            <TextInput
              style={styles.modalInput}
              value={fpConfirmPass}
              onChangeText={setFpConfirmPass}
              placeholder={t('Confirm New Password', 'புதிய கடவுச்சொல்லை உறுதி செய்க')}
              secureTextEntry
            />

            <View style={styles.modalActions}>
              <Pressable onPress={() => setForgotOpen(false)} style={styles.modalCancelBtn}>
                <Text style={styles.modalCancelText}>{t('Close', 'மூடு')}</Text>
              </Pressable>
              <Pressable onPress={() => void handleForgotSubmit()} disabled={fpBusy} style={styles.modalSubmitBtn}>
                <Text style={styles.modalSubmitText}>
                  {fpBusy ? t('Updating...', 'புதுப்பிக்கிறது...') : t('Update Password', 'கடவுச்சொல் புதுப்பி')}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </DinoAuthJungleShell>
  );
}

const styles = StyleSheet.create({
  formStack: {
    gap: 14,
    width: '100%',
  },
  heading: {
    fontSize: 30,
    lineHeight: 36,
    fontWeight: '900',
    color: '#6D28D9',
    textAlign: 'center',
    marginBottom: 4,
  },
  successBanner: {
    backgroundColor: '#DCFCE7',
    borderWidth: 1.5,
    borderColor: '#16A34A',
    borderRadius: radii.md,
    padding: 10,
  },
  successText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#166534',
    textAlign: 'center',
  },
  infoBanner: {
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#F59E0B',
    borderRadius: radii.md,
    padding: 10,
  },
  infoText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#92400E',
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
  inputShell: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 50,
    borderRadius: radii.pill,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 14,
    gap: 10,
  },
  inputShellFocused: {
    borderColor: '#7C3AED',
    backgroundColor: '#FFFFFF',
    ...(Platform.OS === 'web'
      ? { boxShadow: '0px 0px 0px 3px rgba(124, 58, 237, 0.16)' }
      : {}),
  },
  fieldIcon: {
    fontSize: 17,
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
    fontSize: 17,
  },
  rememberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 10,
    width: '100%',
    paddingHorizontal: 4,
  },
  checkboxRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 32,
  },
  checkboxBox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: '#94A3B8',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxBoxChecked: {
    backgroundColor: '#16A34A',
    borderColor: '#15803D',
  },
  checkMark: {
    fontSize: 13,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  rememberLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: '#334155',
  },
  forgotLinkText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#6D28D9',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.62)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  modalCard: {
    width: '100%',
    maxWidth: 440,
    backgroundColor: '#FFFFFF',
    borderRadius: radii.xl,
    padding: 20,
    gap: 10,
    borderWidth: 2,
    borderColor: '#C4B5FD',
  },
  modalHeading: {
    fontSize: 20,
    fontWeight: '900',
    color: '#6D28D9',
  },
  modalSub: {
    fontSize: 13,
    color: '#475569',
    lineHeight: 18,
  },
  modalLabel: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#334155',
  },
  modalInput: {
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    borderRadius: radii.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#0F172A',
    backgroundColor: '#F8FAFC',
  },
  clsChips: {
    gap: 6,
    paddingVertical: 4,
  },
  clsChip: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F8FAFC',
  },
  clsChipActive: {
    backgroundColor: '#6D28D9',
    borderColor: '#6D28D9',
  },
  clsChipText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#334155',
  },
  clsChipTextActive: {
    color: '#FFFFFF',
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 6,
  },
  modalCancelBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: radii.pill,
    backgroundColor: '#F1F5F9',
  },
  modalCancelText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#334155',
  },
  modalSubmitBtn: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: radii.pill,
    backgroundColor: '#16A34A',
  },
  modalSubmitText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  primaryBtn: {
    minHeight: 52,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#16A34A',
    ...(Platform.OS === 'web'
      ? {
          backgroundImage: 'linear-gradient(180deg, #34D399 0%, #16A34A 60%, #15803D 100%)',
          boxShadow: '0px 8px 18px rgba(22, 163, 74, 0.34)',
          cursor: 'pointer',
        }
      : {}),
  },
  primaryBtnText: {
    fontSize: 18,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 2,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#E2E8F0',
  },
  newPromptText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#334155',
  },
  secondaryBtn: {
    minHeight: 50,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.lavenderNote,
    ...(Platform.OS === 'web'
      ? {
          backgroundImage: 'linear-gradient(180deg, #9333EA 0%, #7C3AED 70%, #6D28D9 100%)',
          boxShadow: '0px 8px 18px rgba(124, 58, 237, 0.30)',
          cursor: 'pointer',
        }
      : {}),
  },
  secondaryBtnText: {
    fontSize: 17,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  btnPressed: {
    opacity: 0.9,
    transform: [{ scale: 0.988 }],
  },
  btnDisabled: {
    opacity: 0.65,
  },
});
