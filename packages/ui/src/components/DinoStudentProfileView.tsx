import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import dinoFunMusic from '../assets/dino-fun-music.webp';
import forestBannerBg from '../assets/funzone-forest-banner.webp';
import { useResponsive } from '../hooks/useResponsive';
import { useLanguage } from '../theme/LanguageContext';
import { StudentSessionUser, useStudentAuth } from '../theme/StudentAuthContext';
import {
  extractTenDigitsFromStoredPhone,
  formatDisplayIndianMobile,
  normalizeIndianMobileToPlus91,
  validateIndianMobileForSubmit,
} from '../utils/indianMobile';
import { DinoIndianMobileInput } from './DinoIndianMobileInput';
import { svgToDataUri } from './fun_zone/FunZoneShared';
import { TalkingDinoAvatar } from './TalkingDinoAvatar';

const EMAIL_VALID_RE = /^[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}$/;
const NAME_ALPHA_OR_TAMIL_RE = /[A-Za-z\u0B80-\u0BFF]/;

function svgUri(svg: string): string {
  return svgToDataUri(svg.trim());
}

const ICON_URIS = {
  profileBadge: svgUri(
    `<svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 36 36"><rect x="2" y="2" width="32" height="32" rx="9" fill="#16A34A"/><circle cx="18" cy="13.5" r="5" fill="#FFFFFF"/><path d="M9.5 27.5c0-4.2 3.8-7 8.5-7s8.5 2.8 8.5 7" fill="#FFFFFF"/></svg>`
  ),
  sparkles: svgUri(
    `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><path d="M6 12L14 5" stroke="#F59E0B" stroke-width="3.6" stroke-linecap="round"/><path d="M10 17L25 14" stroke="#FBBF24" stroke-width="3.6" stroke-linecap="round"/><path d="M11 23L20 26" stroke="#F59E0B" stroke-width="3.6" stroke-linecap="round"/></svg>`
  ),
  person: svgUri(
    `<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 28 28"><circle cx="14" cy="9.5" r="4.8" fill="#3B82F6"/><path d="M5 24c0-4.6 4-7.5 9-7.5s9 2.9 9 7.5" fill="#2563EB"/></svg>`
  ),
  gradCap: svgUri(
    `<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 28 28"><path d="M2 11l12-6 12 6-12 6-12-6z" fill="#16A34A"/><path d="M7 14v5.5c0 2 3.1 3.8 7 3.8s7-1.8 7-3.8V14l-7 3.5L7 14z" fill="#15803D"/><path d="M24 12v7.5" stroke="#16A34A" stroke-width="2" stroke-linecap="round"/></svg>`
  ),
  envelope: svgUri(
    `<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 28 28"><rect x="3" y="6" width="22" height="16" rx="3.5" fill="#F59E0B"/><path d="M4 7.5l10 7.5 10-7.5" fill="none" stroke="#FFFBEB" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`
  ),
  phone: svgUri(
    `<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 28 28"><path d="M7.5 4.5h3.8l1.7 4.4-2.1 1.9c1.2 2.4 3.1 4.3 5.5 5.5l1.9-2.1 4.4 1.7v3.8c0 1.4-1.2 2.5-2.6 2.4C11.4 21.6 6.4 16.6 5.9 7.1c-.1-1.4 1-2.6 1.6-2.6z" fill="#38BDF8"/></svg>`
  ),
  pencil: svgUri(
    `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><path d="M4 17.2V20h2.8l9.9-9.9-2.8-2.8L4 17.2zM19.3 7.5c.4-.4.4-1 0-1.4l-1.4-1.4c-.4-.4-1-.4-1.4 0l-1.3 1.3 2.8 2.8 1.3-1.3z" fill="#15803D"/></svg>`
  ),
  trophy: svgUri(
    `<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 28 28"><path d="M8 5h12v6.5c0 3.4-2.7 6-6 6s-6-2.6-6-6V5z" fill="#F59E0B"/><path d="M8 7H4.5c0 3.5 1.5 5.5 3.5 6M20 7h3.5c0 3.5-1.5 5.5-3.5 6" fill="none" stroke="#FBBF24" stroke-width="2.2"/><rect x="12" y="17" width="4" height="4.5" fill="#D97706"/><rect x="8.5" y="21.5" width="11" height="3" rx="1.2" fill="#B45309"/></svg>`
  ),
  coin: svgUri(
    `<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 40 40"><circle cx="20" cy="20" r="17" fill="#FACC15" stroke="#CA8A04" stroke-width="2.5"/><circle cx="20" cy="20" r="12.5" fill="#FDE047" stroke="#EAB308" stroke-width="1.5"/><path d="M20 11.5l2.5 5.2 5.7.8-4.1 4 1 5.7-5.1-2.7-5.1 2.7 1-5.7-4.1-4 5.7-.8z" fill="#D97706"/></svg>`
  ),
  star: svgUri(
    `<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 40 40"><path d="M20 4l4.8 9.9 10.9 1.5-7.9 7.7 1.9 10.8L20 28.8l-9.7 5.1 1.9-10.8-7.9-7.7 10.9-1.5z" fill="#FACC15" stroke="#D97706" stroke-width="2" stroke-linejoin="round"/></svg>`
  ),
  book: svgUri(
    `<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 40 40"><rect x="4" y="9" width="32" height="23" rx="4" fill="#DC2626"/><path d="M7 10.5c4.5-1.5 9-.8 13 2 4-2.8 8.5-3.5 13-2v18.5c-4.5-1.2-9-.5-13 2-4-2.5-8.5-3.2-13-2V10.5z" fill="#FFFFFF"/><path d="M20 12.5v18.5" stroke="#CBD5E1" stroke-width="1.8"/><path d="M10 16h7M10 20h7M10 24h6M23 16h7M23 20h7M23 24h6" stroke="#94A3B8" stroke-width="1.8" stroke-linecap="round"/></svg>`
  ),
  gift: svgUri(
    `<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 40 40"><rect x="6" y="16" width="28" height="19" rx="3" fill="#EF4444"/><rect x="4.5" y="11.5" width="31" height="6" rx="2" fill="#DC2626"/><rect x="17.5" y="11.5" width="5" height="23.5" fill="#FACC15"/><path d="M20 11.5c-3-4.5-8.5-4.2-8.5-1 0 2 3.8 2 8.5 1zM20 11.5c3-4.5 8.5-4.2 8.5-1 0 2-3.8 2-8.5 1z" fill="none" stroke="#FACC15" stroke-width="2.4"/></svg>`
  ),
  logoutRed: svgUri(
    `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><path d="M10 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h5" fill="none" stroke="#DC2626" stroke-width="2.3" stroke-linecap="round"/><path d="M15 8l4 4-4 4M19 12H9" fill="none" stroke="#DC2626" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/></svg>`
  ),
};

export interface DinoStudentProfileViewProps {
  apiUrl: string;
  student: StudentSessionUser;
  onNavigateProgress: () => void;
  onNavigateShop: () => void;
  onConfirmLogout: () => Promise<void>;
}

export function DinoStudentProfileView({
  apiUrl,
  student,
  onNavigateProgress,
  onNavigateShop,
  onConfirmLogout,
}: DinoStudentProfileViewProps) {
  const { width } = useResponsive();
  const isNarrow = width < 380;
  const { t } = useLanguage();
  const { updateStudentProfile } = useStudentAuth();

  // Edit Profile state
  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState(student.fullName);
  const [editEmail, setEditEmail] = useState(student.email || '');
  const [editPhoneDigits, setEditPhoneDigits] = useState(() =>
    extractTenDigitsFromStoredPhone(student.phoneNumber)
  );
  const [currentPassword, setCurrentPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{
    fullName?: string;
    email?: string;
    phone?: string;
    password?: string;
  }>({});
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [saving, setSaving] = useState(false);

  // Logout confirmation modal
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    if (!editing) {
      setEditName(student.fullName);
      setEditEmail(student.email || '');
      setEditPhoneDigits(extractTenDigitsFromStoredPhone(student.phoneNumber));
    }
  }, [editing, student.email, student.fullName, student.phoneNumber]);

  const origDigits = extractTenDigitsFromStoredPhone(student.phoneNumber);
  const emailChanged = editEmail.trim().toLowerCase() !== (student.email || '').trim().toLowerCase();
  const phoneChanged = editPhoneDigits.trim() !== origDigits;
  const requiresPasswordCheck = emailChanged || phoneChanged;

  const openEditMode = () => {
    setEditName(student.fullName);
    setEditEmail(student.email || '');
    setEditPhoneDigits(origDigits);
    setCurrentPassword('');
    setFieldErrors({});
    setSaveError(null);
    setSaveSuccess(false);
    setEditing(true);
  };

  const handleSaveProfile = async () => {
    if (saving) return;
    setSaveError(null);
    setSaveSuccess(false);
    const errs: typeof fieldErrors = {};

    const cleanName = editName.trim().replace(/\s+/g, ' ');
    if (cleanName.length < 2 || !NAME_ALPHA_OR_TAMIL_RE.test(cleanName)) {
      errs.fullName = t(
        'Enter your full name (at least 2 letters).',
        'உங்கள் முழுப் பெயரை உள்ளிடவும் (குறைந்தது 2 எழுத்துகள்).'
      );
    }

    const cleanEmail = editEmail.trim().toLowerCase();
    if (!cleanEmail || !EMAIL_VALID_RE.test(cleanEmail)) {
      errs.email = t(
        'Enter a valid email address.',
        'சரியான மின்னஞ்சல் முகவரியை உள்ளிடவும்.'
      );
    }

    const mobileErr = validateIndianMobileForSubmit(editPhoneDigits, t);
    if (mobileErr) {
      errs.phone = mobileErr;
    }

    if (requiresPasswordCheck && currentPassword.trim().length < 4) {
      errs.password = t(
        'Enter your current password to update email or mobile number.',
        'மின்னஞ்சல் அல்லது கைபேசி எண்ணை மாற்ற தற்போதைய கடவுச்சொல்லை உள்ளிடவும்.'
      );
    }

    setFieldErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setSaving(true);
    const result = await updateStudentProfile(apiUrl, {
      fullName: cleanName,
      email: cleanEmail,
      phoneNumber: normalizeIndianMobileToPlus91(editPhoneDigits),
      ...(requiresPasswordCheck ? { currentPassword: currentPassword.trim() } : {}),
    });
    setSaving(false);

    if (!result.ok) {
      setSaveError(result.error || t('Could not update profile.', 'சுயவிவரத்தைப் புதுப்பிக்க முடியவில்லை.'));
      return;
    }

    setEditing(false);
    setCurrentPassword('');
    setSaveSuccess(true);
  };

  const handleConfirmLogoutPress = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      setLogoutModalOpen(false);
      await onConfirmLogout();
    } finally {
      setLoggingOut(false);
    }
  };

  const displayPhone = formatDisplayIndianMobile(student.phoneNumber);

  return (
    <View style={styles.outerWrap}>
      <View style={styles.centerContainer}>
        {/* PROFILE BANNER matching approved reference */}
        <View style={styles.bannerCard}>
          <Image
            source={forestBannerBg}
            style={styles.bannerBgImg}
            resizeMode="cover"
          />
          <View style={styles.bannerOverlay}>
            <Image
              source={dinoFunMusic}
              style={[styles.bannerMascot, isNarrow && { width: 82, height: 82 }]}
              resizeMode="contain"
            />
            <View style={styles.bannerTextCol}>
              <View style={styles.bannerTitleRow}>
                <Image source={{ uri: ICON_URIS.profileBadge }} style={styles.bannerTitleBadge} resizeMode="contain" />
                <Text style={[styles.bannerTitle, isNarrow && { fontSize: 21 }]}>
                  {t('My Profile', 'என் சுயவிவரம்')}
                </Text>
                <Image source={{ uri: ICON_URIS.sparkles }} style={styles.bannerSparkles} resizeMode="contain" />
              </View>
              <Text style={styles.bannerSub}>
                {t('View & manage your details', 'உங்கள் விவரங்களைப் பார்த்து நிர்வகிக்கவும்')}
              </Text>
            </View>
          </View>
        </View>

        {saveSuccess ? (
          <View style={styles.successBanner} accessibilityRole="alert">
            <Text style={styles.successTxt}>
              ✅ {t('Profile updated cleanly!', 'சுயவிவரம் வெற்றிகரமாகப் புதுப்பிக்கப்பட்டது!')}
            </Text>
          </View>
        ) : null}

        {/* WHITE ROUNDED STUDENT PROFILE CARD */}
        <View style={styles.profileCard}>
          {/* Top Identity Row: Circular 3D Mascot Avatar + Name + Class Badge + Edit Button */}
          <View style={styles.cardHeaderRow}>
            <View style={styles.avatarRing}>
              <View style={styles.avatarClip}>
                <TalkingDinoAvatar
                  size="sm"
                  apiUrl={apiUrl}
                  accessories={student.equippedAccessories ?? []}
                  showControls={false}
                  showSpeechBubble={false}
                />
              </View>
            </View>

            <View style={styles.identityMiddle}>
              <Text style={[styles.studentBigName, isNarrow && { fontSize: 17.5 }]} numberOfLines={2}>
                {student.fullName}
              </Text>
              <View style={styles.classCapsule}>
                <Image source={{ uri: ICON_URIS.gradCap }} style={styles.classCapsuleIcon} resizeMode="contain" />
                <Text style={styles.classCapsuleTxt}>
                  {t(`Class ${student.classLevel}`, `வகுப்பு ${student.classLevel}`)}
                </Text>
              </View>
            </View>

            {!editing ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('Edit Profile', 'சுயவிவரத்தைத் திருத்து')}
                onPress={openEditMode}
                style={({ pressed }) => [styles.editPillBtn, pressed && { opacity: 0.85 }]}
              >
                <Image source={{ uri: ICON_URIS.pencil }} style={styles.editPillIcon} resizeMode="contain" />
                <Text style={styles.editPillTxt}>{t('Edit', 'திருத்து')}</Text>
              </Pressable>
            ) : null}
          </View>

          {editing ? (
            <View style={styles.editFormBox}>
              <Text style={styles.editSectionTitle}>
                ✏️ {t('Edit Profile Details', 'சுயவிவர விவரங்களைத் திருத்து')}
              </Text>

              {saveError ? (
                <View style={styles.errBox} accessibilityRole="alert">
                  <Text style={styles.errTxt}>⚠️ {saveError}</Text>
                </View>
              ) : null}

              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLbl}>{t('Full Name *', 'முழுப் பெயர் *')}</Text>
                <TextInput
                  style={[styles.editInput, Boolean(fieldErrors.fullName) && styles.editInputErr]}
                  value={editName}
                  onChangeText={(txt) => {
                    setEditName(txt);
                    if (fieldErrors.fullName) setFieldErrors((p) => ({ ...p, fullName: undefined }));
                  }}
                  placeholder={t('Full Name', 'முழுப் பெயர்')}
                />
                {fieldErrors.fullName ? <Text style={styles.fieldErr}>{fieldErrors.fullName}</Text> : null}
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLbl}>{t('Email Address *', 'மின்னஞ்சல் முகவரி *')}</Text>
                <TextInput
                  style={[styles.editInput, Boolean(fieldErrors.email) && styles.editInputErr]}
                  value={editEmail}
                  onChangeText={(txt) => {
                    setEditEmail(txt);
                    if (fieldErrors.email) setFieldErrors((p) => ({ ...p, email: undefined }));
                  }}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  placeholder={t('Email Address', 'மின்னஞ்சல் முகவரி')}
                />
                {fieldErrors.email ? <Text style={styles.fieldErr}>{fieldErrors.email}</Text> : null}
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLbl}>{t('Mobile Number *', 'கைபேசி எண் *')}</Text>
                <DinoIndianMobileInput
                  value={editPhoneDigits}
                  compact
                  hasError={Boolean(fieldErrors.phone)}
                  onChangeDigits={(nextDigits, inlineErr) => {
                    setEditPhoneDigits(nextDigits);
                    setFieldErrors((p) => ({ ...p, phone: inlineErr ?? undefined }));
                  }}
                />
                {fieldErrors.phone ? <Text style={styles.fieldErr}>{fieldErrors.phone}</Text> : null}
              </View>

              <View style={styles.readonlyNoteBox}>
                <Text style={styles.readonlyNoteTxt}>
                  🔒 {t(`Class ${student.classLevel}`, `வகுப்பு ${student.classLevel}`)} •{' '}
                  {t('Class, coins, XP and course access are managed by Admin.', 'வகுப்பு, நாணயங்கள், XP மற்றும் பாட அனுமதி நிர்வாகியால் நிர்வகிக்கப்படுகிறது.')}
                </Text>
              </View>

              {requiresPasswordCheck ? (
                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLbl}>
                    🔐 {t('Current Password * (required to change email or mobile)', 'தற்போதைய கடவுச்சொல் * (மின்னஞ்சல்/கைபேசி மாற்ற)')}
                  </Text>
                  <TextInput
                    style={[styles.editInput, Boolean(fieldErrors.password) && styles.editInputErr]}
                    value={currentPassword}
                    onChangeText={(txt) => {
                      setCurrentPassword(txt);
                      if (fieldErrors.password) setFieldErrors((p) => ({ ...p, password: undefined }));
                    }}
                    secureTextEntry
                    placeholder={t('Enter current password', 'தற்போதைய கடவுச்சொல்லை உள்ளிடவும்')}
                  />
                  {fieldErrors.password ? <Text style={styles.fieldErr}>{fieldErrors.password}</Text> : null}
                </View>
              ) : null}

              <View style={styles.editBtnRow}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('Cancel', 'ரத்து')}
                  disabled={saving}
                  onPress={() => {
                    setEditing(false);
                    setSaveError(null);
                    setFieldErrors({});
                  }}
                  style={styles.cancelEditBtn}
                >
                  <Text style={styles.cancelEditTxt}>{t('Cancel', 'ரத்து')}</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('Save Changes', 'மாற்றங்களைச் சேமி')}
                  disabled={saving}
                  onPress={() => void handleSaveProfile()}
                  style={[styles.saveEditBtn, saving && { opacity: 0.65 }]}
                >
                  {saving ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Text style={styles.saveEditTxt}>{t('Save Changes', 'மாற்றங்களைச் சேமி')}</Text>
                  )}
                </Pressable>
              </View>
            </View>
          ) : (
            /* 4 PERSONAL INFO ROWS matching approved reference */
            <View style={styles.infoList}>
              <View style={styles.infoRow}>
                <View style={styles.infoLabelCol}>
                  <Image source={{ uri: ICON_URIS.person }} style={styles.rowIcon} resizeMode="contain" />
                  <Text style={styles.rowLabel}>{t('Full Name', 'முழுப் பெயர்')}</Text>
                </View>
                <Text style={styles.rowValue}>{student.fullName}</Text>
              </View>

              <View style={styles.infoRow}>
                <View style={styles.infoLabelCol}>
                  <Image source={{ uri: ICON_URIS.gradCap }} style={styles.rowIcon} resizeMode="contain" />
                  <Text style={styles.rowLabel}>{t('Class', 'வகுப்பு')}</Text>
                </View>
                <Text style={styles.rowValue}>
                  {t(`Class ${student.classLevel}`, `வகுப்பு ${student.classLevel}`)}
                </Text>
              </View>

              <View style={styles.infoRow}>
                <View style={styles.infoLabelCol}>
                  <Image source={{ uri: ICON_URIS.envelope }} style={styles.rowIcon} resizeMode="contain" />
                  <Text style={styles.rowLabel}>{t('Email Address', 'மின்னஞ்சல் முகவரி')}</Text>
                </View>
                <Text
                  style={[
                    styles.rowValue,
                    (student.email || '').length > 22 && { fontSize: isNarrow ? 12 : 12.5 },
                  ]}
                  numberOfLines={2}
                >
                  {student.email || t('Not added', 'சேர்க்கப்படவில்லை')}
                </Text>
              </View>

              <View style={[styles.infoRow, { borderBottomWidth: 0, paddingBottom: 2 }]}>
                <View style={styles.infoLabelCol}>
                  <Image source={{ uri: ICON_URIS.phone }} style={styles.rowIcon} resizeMode="contain" />
                  <Text style={styles.rowLabel}>{t('Mobile Number', 'கைபேசி எண்')}</Text>
                </View>
                <Text style={styles.rowValue}>{displayPhone}</Text>
              </View>
            </View>
          )}

          {/* MY REWARDS SECTION inside bottom of card */}
          <View style={styles.rewardsBox}>
            <View style={styles.rewardsHeader}>
              <View style={styles.rewardsTitleLeft}>
                <Image source={{ uri: ICON_URIS.trophy }} style={styles.trophyIcon} resizeMode="contain" />
                <Text style={styles.rewardsTitle}>{t('My Rewards', 'என் வெகுமதிகள்')}</Text>
              </View>
              <Image source={{ uri: ICON_URIS.sparkles }} style={styles.rewardsSparkles} resizeMode="contain" />
            </View>

            <View style={styles.rewardsRow}>
              <View style={styles.coinsCard}>
                <Image source={{ uri: ICON_URIS.coin }} style={styles.rewardArtIcon} resizeMode="contain" />
                <View style={{ minWidth: 0, flexShrink: 1 }}>
                  <Text style={styles.rewardCount}>{student.coinsBalance.toLocaleString('en-IN')}</Text>
                  <Text style={styles.rewardSub}>
                    {t('Dino Coins', 'டைனோ நாணயங்கள்')}
                  </Text>
                </View>
              </View>

              <View style={styles.xpCard}>
                <Image source={{ uri: ICON_URIS.star }} style={styles.rewardArtIcon} resizeMode="contain" />
                <View style={{ minWidth: 0, flexShrink: 1 }}>
                  <Text style={styles.rewardCount}>
                    {student.totalXp.toLocaleString('en-IN')} XP
                  </Text>
                </View>
              </View>
            </View>
          </View>
        </View>

        {/* TWO SIDE-BY-SIDE QUICK ACTION BUTTONS */}
        <View style={[styles.quickActionsRow, width < 330 && { flexDirection: 'column' }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('My Learning Journey', 'என் கற்றல் பயணம்')}
            onPress={onNavigateProgress}
            style={({ pressed }) => [styles.journeyBtn, pressed && { opacity: 0.9 }]}
          >
            <Image source={{ uri: ICON_URIS.book }} style={styles.quickArtIcon} resizeMode="contain" />
            <Text style={styles.quickBtnTxt} numberOfLines={2}>
              {t('My Learning Journey', 'என் கற்றல் பயணம்')}
            </Text>
            <Text style={styles.quickArrow}>›</Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('Accessories Shop', 'அணிகலன்கள் கடை')}
            onPress={onNavigateShop}
            style={({ pressed }) => [styles.shopBtn, pressed && { opacity: 0.9 }]}
          >
            <Image source={{ uri: ICON_URIS.gift }} style={styles.quickArtIcon} resizeMode="contain" />
            <Text style={styles.quickBtnTxt} numberOfLines={2}>
              {t('Accessories Shop', 'அணிகலன்கள் கடை')}
            </Text>
            <Text style={styles.quickArrow}>›</Text>
          </Pressable>
        </View>

        {/* MANDATORY RED OUTLINED LOGOUT BUTTON */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('Logout', 'வெளியேறு')}
          onPress={() => setLogoutModalOpen(true)}
          style={({ pressed }) => [styles.logoutOutlineBtn, pressed && { opacity: 0.85 }]}
        >
          <Image source={{ uri: ICON_URIS.logoutRed }} style={styles.logoutIconImg} resizeMode="contain" />
          <Text style={styles.logoutBtnTxt}>{t('Logout', 'வெளியேறு')}</Text>
        </Pressable>
      </View>

      {/* LOGOUT CONFIRMATION DIALOG */}
      <Modal
        visible={logoutModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setLogoutModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Image source={{ uri: ICON_URIS.logoutRed }} style={{ width: 38, height: 38 }} resizeMode="contain" />
            <Text style={styles.modalTitle}>
              {t('Are you sure you want to log out?', 'நீங்கள் நிச்சயமாக வெளியேற விரும்புகிறீர்களா?')}
            </Text>
            <Text style={styles.modalSub}>
              {t(
                'Your progress, coins, XP, badges and courses are safely saved.',
                'உங்கள் முன்னேற்றம், நாணயங்கள், XP மற்றும் பாடங்கள் பாதுகாப்பாகச் சேமிக்கப்பட்டுள்ளன.'
              )}
            </Text>
            <View style={styles.modalBtnRow}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('Cancel', 'ரத்து')}
                disabled={loggingOut}
                onPress={() => setLogoutModalOpen(false)}
                style={styles.modalCancelBtn}
              >
                <Text style={styles.modalCancelTxt}>{t('Cancel', 'ரத்து')}</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('Logout', 'வெளியேறு')}
                disabled={loggingOut}
                onPress={() => void handleConfirmLogoutPress()}
                style={styles.modalLogoutBtn}
              >
                <Text style={styles.modalLogoutTxt}>
                  {loggingOut ? '...' : t('Logout', 'வெளியேறு')}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  outerWrap: {
    width: '100%',
    alignItems: 'center',
    paddingBottom: 14,
  },
  centerContainer: {
    width: '100%',
    maxWidth: 520,
    gap: 12,
  },
  bannerCard: {
    borderRadius: 18,
    overflow: 'hidden',
    backgroundColor: '#DCF7EE',
    minHeight: 108,
    position: 'relative',
  },
  bannerBgImg: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    height: '100%',
    opacity: 0.6,
  },
  bannerOverlay: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingTop: 8,
    paddingBottom: 6,
    gap: 8,
  },
  bannerMascot: {
    width: 98,
    height: 98,
    flexShrink: 0,
    alignSelf: 'flex-end',
  },
  bannerTextCol: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  bannerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    flexWrap: 'nowrap',
  },
  bannerTitleBadge: {
    width: 28,
    height: 28,
    flexShrink: 0,
  },
  bannerTitle: {
    fontSize: 23,
    fontWeight: '900',
    color: '#0F172A',
    flexShrink: 1,
  },
  bannerSparkles: {
    width: 24,
    height: 24,
    flexShrink: 0,
  },
  bannerSub: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#334155',
    paddingLeft: 2,
  },
  successBanner: {
    backgroundColor: '#DCFCE7',
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#22C55E',
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  successTxt: {
    fontSize: 13,
    fontWeight: '900',
    color: '#14532D',
  },
  profileCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    borderWidth: 1.5,
    borderColor: '#D1FAE5',
    padding: 16,
    gap: 14,
    ...(Platform.OS === 'web'
      ? ({ boxShadow: '0 8px 24px rgba(15, 23, 42, 0.08)' } as any)
      : { elevation: 4 }),
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatarRing: {
    width: 82,
    height: 82,
    borderRadius: 41,
    borderWidth: 2.5,
    borderColor: '#BBF7D0',
    backgroundColor: '#ECFDF5',
    padding: 3,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  avatarClip: {
    width: 74,
    height: 74,
    borderRadius: 37,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F0FDF4',
  },
  identityMiddle: {
    flex: 1,
    minWidth: 0,
    gap: 5,
  },
  studentBigName: {
    fontSize: 19.5,
    fontWeight: '900',
    color: '#0F172A',
  },
  classCapsule: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#ECFDF5',
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#BBF7D0',
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  classCapsuleIcon: {
    width: 14,
    height: 14,
  },
  classCapsuleTxt: {
    fontSize: 12,
    fontWeight: '800',
    color: '#15803D',
  },
  editPillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: '#16A34A',
    paddingHorizontal: 12,
    paddingVertical: 6,
    flexShrink: 0,
  },
  editPillIcon: {
    width: 14,
    height: 14,
  },
  editPillTxt: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#15803D',
  },
  infoList: {
    gap: 2,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  infoLabelCol: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    flexShrink: 0,
  },
  rowIcon: {
    width: 20,
    height: 20,
  },
  rowLabel: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#475569',
  },
  rowValue: {
    flex: 1,
    minWidth: 0,
    fontSize: 13.5,
    fontWeight: '900',
    color: '#0F172A',
    textAlign: 'right',
  },
  editFormBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    padding: 12,
    gap: 10,
  },
  editSectionTitle: {
    fontSize: 15,
    fontWeight: '900',
    color: '#064E3B',
  },
  errBox: {
    backgroundColor: '#FEF2F2',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#FCA5A5',
    padding: 9,
  },
  errTxt: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#B91C1C',
  },
  fieldGroup: {
    gap: 4,
  },
  fieldLbl: {
    fontSize: 12,
    fontWeight: '800',
    color: '#334155',
  },
  editInput: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13.5,
    fontWeight: '700',
    color: '#0F172A',
  },
  editInputErr: {
    borderColor: '#DC2626',
    backgroundColor: '#FEF2F2',
  },
  fieldErr: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#DC2626',
  },
  readonlyNoteBox: {
    backgroundColor: '#ECFDF5',
    borderRadius: 10,
    padding: 8,
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  readonlyNoteTxt: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#065F46',
  },
  editBtnRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  cancelEditBtn: {
    flex: 1,
    backgroundColor: '#E2E8F0',
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
  },
  cancelEditTxt: {
    fontSize: 13,
    fontWeight: '800',
    color: '#1E293B',
  },
  saveEditBtn: {
    flex: 1.3,
    backgroundColor: '#16A34A',
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
  },
  saveEditTxt: {
    fontSize: 13.5,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  rewardsBox: {
    backgroundColor: '#F3F7FB',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 12,
    gap: 10,
  },
  rewardsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  rewardsTitleLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  trophyIcon: {
    width: 22,
    height: 22,
  },
  rewardsTitle: {
    fontSize: 15.5,
    fontWeight: '900',
    color: '#0F172A',
  },
  rewardsSparkles: {
    width: 22,
    height: 22,
  },
  rewardsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  coinsCard: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    backgroundColor: '#FEF6D3',
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#FDE68A',
    paddingHorizontal: 11,
    paddingVertical: 10,
    minHeight: 64,
  },
  xpCard: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    backgroundColor: '#F2EBFF',
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#E9D5FF',
    paddingHorizontal: 11,
    paddingVertical: 10,
    minHeight: 64,
  },
  rewardArtIcon: {
    width: 34,
    height: 34,
    flexShrink: 0,
  },
  rewardCount: {
    fontSize: 19,
    fontWeight: '900',
    color: '#0F172A',
  },
  rewardSub: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#475569',
  },
  quickActionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  journeyBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    backgroundColor: '#FCD34D',
    borderRadius: 16,
    borderWidth: 2,
    borderColor: '#F59E0B',
    paddingHorizontal: 12,
    paddingVertical: 11,
    minHeight: 62,
  },
  shopBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    backgroundColor: '#ECFDF5',
    borderRadius: 16,
    borderWidth: 2,
    borderColor: '#16A34A',
    paddingHorizontal: 12,
    paddingVertical: 11,
    minHeight: 62,
  },
  quickArtIcon: {
    width: 32,
    height: 32,
    flexShrink: 0,
  },
  quickBtnTxt: {
    flex: 1,
    minWidth: 0,
    fontSize: 13.5,
    fontWeight: '900',
    color: '#0F172A',
  },
  quickArrow: {
    fontSize: 22,
    fontWeight: '800',
    color: '#1E293B',
    lineHeight: 24,
  },
  logoutOutlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    borderWidth: 1.8,
    borderColor: '#DC2626',
    paddingVertical: 11,
    paddingHorizontal: 24,
    width: '84%',
    maxWidth: 320,
    alignSelf: 'center',
    minHeight: 46,
  },
  logoutIconImg: {
    width: 21,
    height: 21,
  },
  logoutBtnTxt: {
    fontSize: 16,
    fontWeight: '900',
    color: '#DC2626',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.56)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    borderWidth: 2,
    borderColor: '#FECACA',
    padding: 20,
    alignItems: 'center',
    gap: 10,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '900',
    color: '#0F172A',
    textAlign: 'center',
  },
  modalSub: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#475569',
    textAlign: 'center',
  },
  modalBtnRow: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
    marginTop: 6,
  },
  modalCancelBtn: {
    flex: 1,
    backgroundColor: '#F1F5F9',
    borderRadius: 12,
    paddingVertical: 11,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
  },
  modalCancelTxt: {
    fontSize: 14,
    fontWeight: '800',
    color: '#1E293B',
  },
  modalLogoutBtn: {
    flex: 1,
    backgroundColor: '#DC2626',
    borderRadius: 12,
    paddingVertical: 11,
    alignItems: 'center',
  },
  modalLogoutTxt: {
    fontSize: 14,
    fontWeight: '900',
    color: '#FFFFFF',
  },
});
