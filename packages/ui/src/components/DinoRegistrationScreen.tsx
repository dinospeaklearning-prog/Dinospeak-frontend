import React, { useState } from 'react';
import {
  ActivityIndicator,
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

export interface DinoRegistrationScreenProps {
  apiUrl: string;
  platformLabel?: string;
  onNavigateHome?: () => void;
}

const CLASS_LEVELS = Array.from({ length: 12 }, (_, idx) => idx + 1);
const EMAIL_VALID_REGEX = /^[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}$/;
const PHONE_CLEAN_REGEX = /[\s\-().]+/g;
const INDIAN_MOBILE_REGEX = /^(?:\+91|91|0)?([6-9]\d{9})$/;
const NAME_ALPHA_OR_TAMIL_REGEX = /[A-Za-z\u0B80-\u0BFF]/;

type PasswordStrengthLevel = 'empty' | 'weak' | 'fair' | 'good' | 'strong';

function getPasswordStrength(pw: string): {
  level: PasswordStrengthLevel;
  score: number;
  en: string;
  ta: string;
  color: string;
} {
  if (!pw) {
    return { level: 'empty', score: 0, en: '', ta: '', color: '#CBD5E1' };
  }
  let pts = 0;
  if (pw.length >= 8) pts += 1;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) pts += 1;
  if (/\d/.test(pw)) pts += 1;
  if (/[^A-Za-z0-9]/.test(pw) || pw.length >= 12) pts += 1;

  if (pw.length < 8 || pts <= 1) {
    return {
      level: 'weak',
      score: 1,
      en: 'Weak (min 8 characters)',
      ta: 'பலவீனமானது (குறைந்தது 8 எழுத்துகள்)',
      color: '#EF4444',
    };
  }
  if (pts === 2) {
    return {
      level: 'fair',
      score: 2,
      en: 'Fair — add numbers or symbols',
      ta: 'சாதாரணம் — எண் அல்லது குறியீடு சேர்க்கவும்',
      color: '#F59E0B',
    };
  }
  if (pts === 3) {
    return {
      level: 'good',
      score: 3,
      en: 'Good password',
      ta: 'நல்ல கடவுச்சொல்',
      color: '#0284C7',
    };
  }
  return {
    level: 'strong',
    score: 4,
    en: 'Strong password',
    ta: 'வலுவான கடவுச்சொல்',
    color: '#16A34A',
  };
}

export function DinoRegistrationScreen({
  apiUrl,
  onNavigateHome,
}: DinoRegistrationScreenProps) {
  const { t } = useLanguage();
  const {
    student: activeStudent,
    setPostRegistrationBanner,
    signOut,
  } = useStudentAuth();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [classLevel, setClassLevel] = useState<number | null>(null);
  const [classDropdownOpen, setClassDropdownOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [focusedField, setFocusedField] = useState<string | null>(null);

  const [fieldErrors, setFieldErrors] = useState<{
    fullName?: string;
    email?: string;
    phoneNumber?: string;
    classLevel?: string;
    password?: string;
    confirmPassword?: string;
  }>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const strength = getPasswordStrength(password);

  function validateForm(): boolean {
    const errors: typeof fieldErrors = {};
    const trimmedName = ' '.concat(fullName.trim()).trim().replace(/\s+/g, ' ');
    const cleanedEmail = email.trim().toLowerCase();
    const cleanedPhone = phoneNumber.trim().replace(PHONE_CLEAN_REGEX, '');
    const trimmedPassword = password.trim();
    const trimmedConfirm = confirmPassword.trim();

    if (trimmedName.length < 2 || !NAME_ALPHA_OR_TAMIL_REGEX.test(trimmedName)) {
      errors.fullName = t(
        'Enter your full name (at least 2 English or Tamil letters).',
        'உங்கள் முழுப் பெயரை உள்ளிடவும் (குறைந்தது 2 எழுத்துகள்).'
      );
    }
    if (!cleanedEmail || !EMAIL_VALID_REGEX.test(cleanedEmail)) {
      errors.email = t(
        'Enter a valid email address.',
        'சரியான மின்னஞ்சல் முகவரியை உள்ளிடவும்.'
      );
    }
    if (!INDIAN_MOBILE_REGEX.test(cleanedPhone)) {
      errors.phoneNumber = t(
        'Enter a valid 10-digit Indian mobile number (optional +91).',
        'சரியான 10 இலக்க இந்திய கைபேசி எண்ணை உள்ளிடவும் (+91 விருப்பம்).'
      );
    }
    if (classLevel === null || classLevel < 1 || classLevel > 12) {
      errors.classLevel = t(
        'Select your class (Class 1 to Class 12).',
        'உங்கள் வகுப்பைத் தேர்ந்தெடுக்கவும் (வகுப்பு 1 முதல் 12 வரை).'
      );
    }
    if (trimmedPassword.length < 8) {
      errors.password = t(
        'Password must be at least 8 characters long.',
        'கடவுச்சொல் குறைந்தது 8 எழுத்துகள் இருக்க வேண்டும்.'
      );
    }
    if (!trimmedConfirm || trimmedConfirm !== trimmedPassword) {
      errors.confirmPassword = t(
        'Passwords do not match.',
        'கடவுச்சொற்கள் பொருந்தவில்லை.'
      );
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  }

  async function handleSubmit() {
    if (submitting) return;
    setSubmitError(null);
    if (!validateForm() || classLevel === null) {
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch(`${apiUrl}/students/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          full_name: fullName.trim().replace(/\s+/g, ' '),
          email: email.trim().toLowerCase(),
          phone_number: phoneNumber.trim(),
          class_level: classLevel,
          location: '',
          password: password.trim(),
          confirm_password: confirmPassword.trim(),
        }),
      });

      const body = await response.json().catch(() => null);
      if (!response.ok) {
        const message =
          body?.error?.message ||
          body?.detail ||
          t(
            'Registration failed. Please check your details.',
            'பதிவு தோல்வியடைந்தது. விவரங்களைச் சரிபார்க்கவும்.'
          );
        setSubmitError(message);
        return;
      }

      const registeredEmail = String(body?.email || email.trim().toLowerCase());
      setPostRegistrationBanner({
        message: t(
          'Registration successful! Please log in with your email and password.',
          'பதிவு வெற்றிகரமாக முடிந்தது! உங்கள் மின்னஞ்சல் மற்றும் கடவுச்சொல்லுடன் உள்நுழையவும்.'
        ),
        email: registeredEmail,
      });

      if (onNavigateHome) {
        onNavigateHome();
      }
    } catch {
      setSubmitError(
        t(
          'Unable to reach the DinoSpeak server. Please try again.',
          'DinoSpeak சேவையகத்தைத் தொடர்பு கொள்ள முடியவில்லை. மீண்டும் முயற்சிக்கவும்.'
        )
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (activeStudent) {
    return (
      <DinoAuthJungleShell mode="register">
        <View style={styles.formStack}>
          <Text style={styles.heading}>
            {t('Already Logged In', 'ஏற்கனவே உள்நுழைந்துள்ளீர்கள்')}
          </Text>
          <View style={styles.infoBanner}>
            <Text style={styles.infoText}>
              {t(
                `Signed in as ${activeStudent.fullName} (Class ${activeStudent.classLevel}).`,
                `${activeStudent.fullName} (வகுப்பு ${activeStudent.classLevel}) ஆக உள்நுழைந்துள்ளீர்கள்.`
              )}
            </Text>
          </View>
          {onNavigateHome ? (
            <Pressable
              accessibilityRole="button"
              onPress={onNavigateHome}
              style={({ pressed }) => [styles.primaryBtn, pressed && styles.btnPressed]}
            >
              <Text style={styles.primaryBtnText}>
                {t('Open Dashboard', 'டாஷ்போர்டைத் திற')}
              </Text>
            </Pressable>
          ) : null}
          <Pressable
            accessibilityRole="button"
            onPress={() => void signOut(apiUrl)}
            style={({ pressed }) => [styles.secondarySmallBtn, pressed && styles.btnPressed]}
          >
            <Text style={styles.secondaryBtnText}>
              {t('Log Out', 'வெளியேறு')}
            </Text>
          </Pressable>
        </View>
      </DinoAuthJungleShell>
    );
  }

  return (
    <DinoAuthJungleShell mode="register">
      <View style={styles.formStack}>
        <Text style={styles.heading} accessibilityRole="header">
          🌿 {t('Create Your Account', 'புதிய கணக்கை உருவாக்குங்கள்')} 🌿
        </Text>

        {submitError ? (
          <View style={styles.errorBanner} accessibilityRole="alert">
            <Text style={styles.errorBannerText}>{submitError}</Text>
          </View>
        ) : null}

        {/* 1. Full Name */}
        <View style={styles.fieldBlock}>
          <View
            style={[
              styles.inputShell,
              focusedField === 'fullName' && styles.inputShellFocused,
              Boolean(fieldErrors.fullName) && styles.inputShellError,
            ]}
          >
            <Text style={styles.fieldIcon}>👤</Text>
            <TextInput
              style={styles.input}
              value={fullName}
              onChangeText={(text) => {
                setFullName(text);
                if (fieldErrors.fullName) {
                  setFieldErrors((prev) => ({ ...prev, fullName: undefined }));
                }
              }}
              onFocus={() => setFocusedField('fullName')}
              onBlur={() => setFocusedField(null)}
              placeholder={t('Full Name', 'முழுப் பெயர்')}
              placeholderTextColor="#64748B"
              autoCapitalize="words"
              accessibilityLabel={t('Full Name', 'முழுப் பெயர்')}
            />
          </View>
          {fieldErrors.fullName ? (
            <Text style={styles.fieldError}>{fieldErrors.fullName}</Text>
          ) : null}
        </View>

        {/* 2. Email Address */}
        <View style={styles.fieldBlock}>
          <View
            style={[
              styles.inputShell,
              focusedField === 'email' && styles.inputShellFocused,
              Boolean(fieldErrors.email) && styles.inputShellError,
            ]}
          >
            <Text style={styles.fieldIcon}>✉️</Text>
            <TextInput
              style={styles.input}
              value={email}
              onChangeText={(text) => {
                setEmail(text);
                if (fieldErrors.email) {
                  setFieldErrors((prev) => ({ ...prev, email: undefined }));
                }
              }}
              onFocus={() => setFocusedField('email')}
              onBlur={() => setFocusedField(null)}
              placeholder={t('Email', 'மின்னஞ்சல்')}
              placeholderTextColor="#64748B"
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              accessibilityLabel={t('Email', 'மின்னஞ்சல்')}
            />
          </View>
          {fieldErrors.email ? (
            <Text style={styles.fieldError}>{fieldErrors.email}</Text>
          ) : null}
        </View>

        {/* 3. Mobile Number */}
        <View style={styles.fieldBlock}>
          <View
            style={[
              styles.inputShell,
              focusedField === 'phone' && styles.inputShellFocused,
              Boolean(fieldErrors.phoneNumber) && styles.inputShellError,
            ]}
          >
            <Text style={styles.fieldIcon}>📞</Text>
            <TextInput
              style={styles.input}
              value={phoneNumber}
              onChangeText={(text) => {
                setPhoneNumber(text);
                if (fieldErrors.phoneNumber) {
                  setFieldErrors((prev) => ({ ...prev, phoneNumber: undefined }));
                }
              }}
              onFocus={() => setFocusedField('phone')}
              onBlur={() => setFocusedField(null)}
              placeholder={t('Mobile Number', 'கைபேசி எண்')}
              placeholderTextColor="#64748B"
              keyboardType="phone-pad"
              accessibilityLabel={t('Mobile Number', 'கைபேசி எண்')}
            />
          </View>
          {fieldErrors.phoneNumber ? (
            <Text style={styles.fieldError}>{fieldErrors.phoneNumber}</Text>
          ) : null}
        </View>

        {/* 4. Class Dropdown (Class 1 to Class 12) */}
        <View style={styles.fieldBlock}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('Class', 'வகுப்பு')}
            accessibilityState={{ expanded: classDropdownOpen }}
            onPress={() => setClassDropdownOpen((prev) => !prev)}
            style={[
              styles.inputShell,
              styles.dropdownTrigger,
              classDropdownOpen && styles.inputShellFocused,
              Boolean(fieldErrors.classLevel) && styles.inputShellError,
            ]}
          >
            <Text style={styles.fieldIcon}>🎓</Text>
            <Text
              style={[
                styles.dropdownValueText,
                classLevel === null && styles.dropdownPlaceholderText,
              ]}
            >
              {classLevel === null
                ? t('Class', 'வகுப்பு')
                : t(`Class ${classLevel}`, `வகுப்பு ${classLevel}`)}
            </Text>
            <Text style={styles.chevron}>{classDropdownOpen ? '⌃' : '⌄'}</Text>
          </Pressable>

          {classDropdownOpen ? (
            <View style={styles.dropdownMenu}>
              <ScrollView style={styles.dropdownScroll} nestedScrollEnabled>
                {CLASS_LEVELS.map((lvl) => {
                  const selected = classLevel === lvl;
                  return (
                    <Pressable
                      key={lvl}
                      accessibilityRole="button"
                      accessibilityLabel={`Class ${lvl}`}
                      accessibilityState={{ selected }}
                      onPress={() => {
                        setClassLevel(lvl);
                        setClassDropdownOpen(false);
                        if (fieldErrors.classLevel) {
                          setFieldErrors((prev) => ({ ...prev, classLevel: undefined }));
                        }
                      }}
                      style={({ pressed }) => [
                        styles.dropdownOption,
                        selected && styles.dropdownOptionSelected,
                        pressed && styles.dropdownOptionPressed,
                      ]}
                    >
                      <Text
                        style={[
                          styles.dropdownOptionText,
                          selected && styles.dropdownOptionTextSelected,
                        ]}
                      >
                        {t(`Class ${lvl}`, `வகுப்பு ${lvl}`)}
                      </Text>
                      {selected ? <Text style={styles.dropdownTick}>✓</Text> : null}
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>
          ) : null}

          {fieldErrors.classLevel ? (
            <Text style={styles.fieldError}>{fieldErrors.classLevel}</Text>
          ) : null}
        </View>

        {/* 5. Password + Visibility Toggle + Strength Indicator */}
        <View style={styles.fieldBlock}>
          <View
            style={[
              styles.inputShell,
              focusedField === 'password' && styles.inputShellFocused,
              Boolean(fieldErrors.password) && styles.inputShellError,
            ]}
          >
            <Text style={styles.fieldIcon}>🔒</Text>
            <TextInput
              style={styles.input}
              value={password}
              onChangeText={(text) => {
                setPassword(text);
                if (fieldErrors.password) {
                  setFieldErrors((prev) => ({ ...prev, password: undefined }));
                }
              }}
              onFocus={() => setFocusedField('password')}
              onBlur={() => setFocusedField(null)}
              placeholder={t('Password', 'கடவுச்சொல்')}
              placeholderTextColor="#64748B"
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              autoCorrect={false}
              accessibilityLabel={t('Password', 'கடவுச்சொல்')}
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

          {password.length > 0 ? (
            <View style={styles.strengthBox}>
              <View style={styles.strengthBarsRow}>
                {[1, 2, 3, 4].map((step) => (
                  <View
                    key={step}
                    style={[
                      styles.strengthBar,
                      {
                        backgroundColor:
                          step <= strength.score ? strength.color : '#E2E8F0',
                      },
                    ]}
                  />
                ))}
              </View>
              <Text style={[styles.strengthLabel, { color: strength.color }]}>
                {t(strength.en, strength.ta)}
              </Text>
            </View>
          ) : null}

          {fieldErrors.password ? (
            <Text style={styles.fieldError}>{fieldErrors.password}</Text>
          ) : null}
        </View>

        {/* 6. Confirm Password + Visibility Toggle */}
        <View style={styles.fieldBlock}>
          <View
            style={[
              styles.inputShell,
              focusedField === 'confirmPassword' && styles.inputShellFocused,
              Boolean(fieldErrors.confirmPassword) && styles.inputShellError,
            ]}
          >
            <Text style={styles.fieldIcon}>🔒</Text>
            <TextInput
              style={styles.input}
              value={confirmPassword}
              onChangeText={(text) => {
                setConfirmPassword(text);
                if (fieldErrors.confirmPassword) {
                  setFieldErrors((prev) => ({ ...prev, confirmPassword: undefined }));
                }
              }}
              onFocus={() => setFocusedField('confirmPassword')}
              onBlur={() => setFocusedField(null)}
              placeholder={t('Confirm Password', 'கடவுச்சொல்லை உறுதிப்படுத்து')}
              placeholderTextColor="#64748B"
              secureTextEntry={!showConfirmPassword}
              autoCapitalize="none"
              autoCorrect={false}
              accessibilityLabel={t('Confirm Password', 'கடவுச்சொல்லை உறுதிப்படுத்து')}
              onSubmitEditing={() => void handleSubmit()}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                showConfirmPassword
                  ? t('Hide confirm password', 'உறுதி கடவுச்சொல்லை மறை')
                  : t('Show confirm password', 'உறுதி கடவுச்சொல்லைக் காட்டு')
              }
              onPress={() => setShowConfirmPassword((prev) => !prev)}
              style={styles.eyeBtn}
            >
              <Text style={styles.eyeIcon}>{showConfirmPassword ? '🙈' : '👁️'}</Text>
            </Pressable>
          </View>
          {fieldErrors.confirmPassword ? (
            <Text style={styles.fieldError}>{fieldErrors.confirmPassword}</Text>
          ) : null}
        </View>

        <Text style={styles.privacyHint}>
          {t(
            'Student details remain private. Parent/guardian consent applies for learners under 18.',
            'மாணவர் விவரங்கள் பாதுகாப்பாக வைக்கப்படுகின்றன. 18 வயதிற்குட்பட்டவர்களுக்கு பெற்றோர் அனுமதி பொருந்தும்.'
          )}
        </Text>

        {/* Green Gradient Primary Register Button */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('Register', 'பதிவு செய்க')}
          disabled={submitting}
          onPress={() => void handleSubmit()}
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
              👤+ {t('Register', 'பதிவு செய்க')}
            </Text>
          )}
        </Pressable>

        {/* Bottom Prompt: Already have an account? + Purple Login Now Button */}
        <View style={styles.bottomLoginRow}>
          <Text style={styles.alreadyText}>
            {t('Already have an account?', 'ஏற்கனவே கணக்கு உள்ளதா?')}
          </Text>
          {onNavigateHome ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('Login Now', 'உள்நுழையவும்')}
              onPress={onNavigateHome}
              style={({ pressed }) => [styles.loginNowBtn, pressed && styles.btnPressed]}
            >
              <Text style={styles.loginNowBtnText}>
                {t('Login Now ›', 'உள்நுழையவும் ›')}
              </Text>
            </Pressable>
          ) : null}
        </View>
      </View>
    </DinoAuthJungleShell>
  );
}

const styles = StyleSheet.create({
  formStack: {
    gap: 11,
    width: '100%',
  },
  heading: {
    fontSize: 25,
    lineHeight: 32,
    fontWeight: '900',
    color: '#6D28D9',
    textAlign: 'center',
    marginBottom: 2,
  },
  fieldBlock: {
    gap: 4,
    width: '100%',
  },
  inputShell: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 46,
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
  inputShellError: {
    borderColor: colors.error,
  },
  fieldIcon: {
    fontSize: 16,
  },
  input: {
    flex: 1,
    fontSize: 15,
    color: '#0F172A',
    paddingVertical: 8,
    minWidth: 0,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : {}),
  },
  eyeBtn: {
    padding: 5,
    minWidth: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  eyeIcon: {
    fontSize: 16,
  },
  dropdownTrigger: {
    justifyContent: 'space-between',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : {}),
  },
  dropdownValueText: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
  },
  dropdownPlaceholderText: {
    fontWeight: '400',
    color: '#64748B',
  },
  chevron: {
    fontSize: 18,
    fontWeight: '800',
    color: '#475569',
    marginBottom: 2,
  },
  dropdownMenu: {
    marginTop: 4,
    borderRadius: radii.md,
    borderWidth: 1.5,
    borderColor: '#DDD6FE',
    backgroundColor: '#FFFFFF',
    maxHeight: 196,
    overflow: 'hidden',
    ...(Platform.OS === 'web'
      ? { boxShadow: '0px 10px 24px rgba(15, 23, 42, 0.14)' }
      : { elevation: 6 }),
  },
  dropdownScroll: {
    maxHeight: 196,
  },
  dropdownOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  dropdownOptionSelected: {
    backgroundColor: '#EDE9FE',
  },
  dropdownOptionPressed: {
    backgroundColor: '#F8FAFC',
  },
  dropdownOptionText: {
    fontSize: 14.5,
    fontWeight: '600',
    color: '#1E293B',
  },
  dropdownOptionTextSelected: {
    fontWeight: '800',
    color: '#6D28D9',
  },
  dropdownTick: {
    fontSize: 15,
    fontWeight: '900',
    color: '#16A34A',
  },
  strengthBox: {
    paddingHorizontal: 6,
    gap: 3,
  },
  strengthBarsRow: {
    flexDirection: 'row',
    gap: 5,
  },
  strengthBar: {
    flex: 1,
    height: 5,
    borderRadius: radii.pill,
  },
  strengthLabel: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  fieldError: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.error,
    paddingHorizontal: 8,
  },
  errorBanner: {
    backgroundColor: '#FEE2E2',
    borderWidth: 1.5,
    borderColor: '#DC2626',
    borderRadius: radii.md,
    padding: 9,
  },
  errorBannerText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#B91C1C',
    textAlign: 'center',
  },
  infoBanner: {
    backgroundColor: '#DCFCE7',
    borderWidth: 1,
    borderColor: '#16A34A',
    borderRadius: radii.md,
    padding: 10,
  },
  infoText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#166534',
    textAlign: 'center',
  },
  privacyHint: {
    fontSize: 11.5,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 16,
  },
  primaryBtn: {
    minHeight: 48,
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
    fontSize: 17,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  bottomLoginRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    marginTop: 2,
  },
  alreadyText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#334155',
  },
  loginNowBtn: {
    minHeight: 38,
    paddingHorizontal: 18,
    paddingVertical: 7,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.lavenderNote,
    ...(Platform.OS === 'web'
      ? {
          backgroundImage: 'linear-gradient(180deg, #9333EA 0%, #7C3AED 70%, #6D28D9 100%)',
          boxShadow: '0px 6px 14px rgba(124, 58, 237, 0.28)',
          cursor: 'pointer',
        }
      : {}),
  },
  loginNowBtnText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  secondarySmallBtn: {
    minHeight: 42,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.lavenderNote,
  },
  secondaryBtnText: {
    fontSize: 15,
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
