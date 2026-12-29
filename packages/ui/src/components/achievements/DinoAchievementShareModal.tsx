import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useLanguage } from '../../theme/LanguageContext';
import {
  RenderedAchievementCard,
  renderAchievementShareCardPng,
} from '../../utils/achievementCardRenderer';
import { useAdBusyGuard } from '../ads/DinoAdvertisementContext';
import { PrivacyNameMode, StudentAchievementItem } from './achievementTypes';

export interface DinoAchievementShareModalProps {
  visible: boolean;
  achievement: StudentAchievementItem | null;
  studentFullName: string;
  studentFirstName: string;
  onShareLogged?: (achievementId: number, platform: string, nameMode: PrivacyNameMode) => void;
  onClose: () => void;
}

export function resolvePrivacyDisplayName(
  mode: PrivacyNameMode,
  firstName: string,
  fullName: string,
  customNickname: string,
  lang: 'en' | 'ta'
): string {
  const cleanFirst = (firstName || '').trim() || 'Champion';
  const cleanFull = (fullName || '').trim() || cleanFirst;
  if (mode === 'hidden') {
    return lang === 'ta' ? 'டினோஸ்பீக் சாம்பியன்' : 'DinoSpeak Champion';
  }
  if (mode === 'nickname') {
    return (customNickname || '').trim().slice(0, 32) || cleanFirst;
  }
  if (mode === 'full_name') {
    return cleanFull;
  }
  return cleanFirst;
}

export function DinoAchievementShareModal({
  visible,
  achievement,
  studentFullName,
  studentFirstName,
  onShareLogged,
  onClose,
}: DinoAchievementShareModalProps) {
  const { mode: lang, t } = useLanguage();
  useAdBusyGuard('achievement_share_preview_modal', Boolean(visible && achievement));

  // Privacy-safe default: First Name only!
  const [nameMode, setNameMode] = useState<PrivacyNameMode>('first_name');
  const [nickname, setNickname] = useState('');
  const [rendering, setRendering] = useState(false);
  const [rendered, setRendered] = useState<RenderedAchievementCard | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [guideBox, setGuideBox] = useState<'whatsapp' | 'instagram' | null>(null);

  const effectiveDisplayName = useMemo(
    () => resolvePrivacyDisplayName(nameMode, studentFirstName, studentFullName, nickname, lang),
    [nameMode, studentFirstName, studentFullName, nickname, lang]
  );

  const generatePreview = useCallback(async () => {
    if (!visible || !achievement) return;
    setRendering(true);
    setStatusNotice(null);
    try {
      const result = await renderAchievementShareCardPng(achievement, {
        lang,
        displayName: effectiveDisplayName,
      });
      setRendered(result);
    } catch {
      setStatusNotice(
        t('Could not generate share card image. Please try again.', 'பகிர்வு அட்டையை உருவாக்க முடியவில்லை.')
      );
    } finally {
      setRendering(false);
    }
  }, [visible, achievement, lang, effectiveDisplayName, t]);

  useEffect(() => {
    if (visible && achievement) {
      setGuideBox(null);
      setStatusNotice(null);
      void generatePreview();
    } else {
      setRendered(null);
    }
  }, [visible, achievement?.id, generatePreview]);

  if (!visible || !achievement) return null;

  const titleLabel = lang === 'ta' ? achievement.title_ta || achievement.title_en : achievement.title_en;

  const supportsWebFileShare =
    Platform.OS === 'web' &&
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    Boolean(rendered?.file) &&
    (typeof (navigator as any).canShare !== 'function' ||
      (() => {
        try {
          return Boolean(rendered?.file && (navigator as any).canShare({ files: [rendered.file] }));
        } catch {
          return false;
        }
      })());

  const triggerDownloadImage = (): boolean => {
    if (Platform.OS !== 'web' || typeof document === 'undefined' || !rendered?.dataUrl) return false;
    try {
      const link = document.createElement('a');
      link.href = rendered.dataUrl;
      link.download = rendered.filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      return true;
    } catch {
      return false;
    }
  };

  async function handleSystemShare(preferredTarget: 'system' | 'whatsapp' | 'instagram') {
    if (!achievement) return;
    setGuideBox(null);
    const shareMessage = `${titleLabel} — ${effectiveDisplayName} (${lang === 'ta' ? achievement.description_ta || achievement.description_en : achievement.description_en})`;

    if (Platform.OS !== 'web') {
      try {
        await Share.share({
          title: titleLabel,
          message: shareMessage,
        });
        onShareLogged?.(achievement.id, preferredTarget, nameMode);
      } catch {
        setStatusNotice(t('Sharing was cancelled or unavailable.', 'பகிர்வு ரத்து செய்யப்பட்டது.'));
      }
      return;
    }

    if (supportsWebFileShare && rendered?.file && preferredTarget !== 'instagram') {
      try {
        await navigator.share({
          title: `DinoSpeak — ${titleLabel}`,
          text: shareMessage,
          files: [rendered.file],
        });
        onShareLogged?.(achievement.id, preferredTarget, nameMode);
        setStatusNotice(
          t('Share sheet opened! Choose WhatsApp or any app to post your achievement.', 'பகிர்வுப் பட்டியல் திறக்கப்பட்டது! WhatsApp அல்லது விரும்பிய செயலியைத் தேர்ந்தெடுக்கவும்.')
        );
        return;
      } catch (err: any) {
        if (err?.name === 'AbortError') return;
        // Fall through to Save Image + truthful manual guide
      }
    }

    // Fallback when direct file sharing or Instagram Story sheet isn't directly supported
    const saved = triggerDownloadImage();
    onShareLogged?.(achievement.id, preferredTarget, nameMode);
    if (preferredTarget === 'whatsapp' || preferredTarget === 'instagram') {
      setGuideBox(preferredTarget);
      setStatusNotice(
        saved
          ? t(
              '1080×1920 image saved! Follow the steps below to post on your status/story.',
              '1080×1920 படம் சேமிக்கப்பட்டது! கீழே உள்ள எளிய வழிமுறைகளைப் பின்பற்றவும்.'
            )
          : t('Please save the image first using Save Image below.', 'கீழே உள்ள Save Image பொத்தானை அழுத்தி சேமிக்கவும்.')
      );
    } else if (saved) {
      setStatusNotice(
        t(
          'High-resolution 1080×1920 card saved to Downloads! You can share it anywhere.',
          'உயர்தர 1080×1920 அட்டை பதிவிறக்கப்பட்டது!'
        )
      );
    }
  }

  function handleSaveImageOnly() {
    if (!achievement) return;
    setGuideBox(null);
    const saved = triggerDownloadImage();
    onShareLogged?.(achievement.id, 'save_image', nameMode);
    if (saved) {
      setStatusNotice(
        t(
          `Saved ${rendered?.filename || 'card'} (${rendered?.width || 1080}×${rendered?.height || 1920} PNG). Ready for WhatsApp Status & Instagram Stories!`,
          `உயர்தர படம் (${rendered?.width || 1080}×${rendered?.height || 1920} PNG) சேமிக்கப்பட்டது!`
        )
      );
    } else {
      setStatusNotice(
        t('Use the Share button to save or export this card on your device.', 'உங்கள் சாதனத்தில் சேமிக்க Share பொத்தானைப் பயன்படுத்தவும்.')
      );
    }
  }

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.modalCard}>
          {/* Header */}
          <View style={styles.headerRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.headerTitle}>
                🌟 {t('Share Achievement Card', 'சாதனை அட்டைப் பகிர்வு')}
              </Text>
              <Text style={styles.headerSub}>
                {t('High-Resolution 1080 × 1920 (9:16 Status & Story Ready)', 'உயர்தர 1080 × 1920 (WhatsApp Status / IG Story)')}
              </Text>
            </View>
            <Pressable accessibilityRole="button" onPress={onClose} style={styles.closeBtn}>
              <Text style={styles.closeBtnTxt}>✕</Text>
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.scrollBody} showsVerticalScrollIndicator={false}>
            {/* Privacy-Friendly Student Name Controls (Requirement 10) */}
            <View style={styles.privacyCard}>
              <Text style={styles.privacyTitle}>
                🛡️ {t('Privacy-Safe Name Display (Optional Sharing)', 'தனியுரிமைப் பெயர் தேர்வு')}
              </Text>
              <View style={styles.modePillsRow}>
                {(
                  [
                    { key: 'first_name', en: 'First Name', ta: 'முதல் பெயர்' },
                    { key: 'nickname', en: 'Nickname', ta: 'செல்லப்பெயர்' },
                    { key: 'full_name', en: 'Full Name', ta: 'முழு பெயர்' },
                    { key: 'hidden', en: 'Hide Name', ta: 'பெயர் மறை' },
                  ] as Array<{ key: PrivacyNameMode; en: string; ta: string }>
                ).map((opt) => {
                  const active = nameMode === opt.key;
                  return (
                    <Pressable
                      key={opt.key}
                      accessibilityRole="button"
                      onPress={() => setNameMode(opt.key)}
                      style={[styles.modePill, active && styles.modePillActive]}
                    >
                      <Text style={[styles.modePillTxt, active && styles.modePillTxtActive]}>
                        {lang === 'ta' ? opt.ta : opt.en}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              {nameMode === 'nickname' ? (
                <TextInput
                  value={nickname}
                  onChangeText={setNickname}
                  maxLength={32}
                  placeholder={t('Enter nickname (e.g. Little Star)', 'செல்லப்பெயரை உள்ளிடவும்')}
                  placeholderTextColor="#94A3B8"
                  style={styles.nickInput}
                />
              ) : null}

              <Text style={styles.privacyHint}>
                {t('Card displays:', 'அட்டையில் தோன்றும் பெயர்:')}{' '}
                <Text style={{ fontWeight: '900', color: '#14532D' }}>{effectiveDisplayName}</Text>
                {' • '}
                {t('No email, phone or ID included.', 'தொலைபேசி எண்/மின்னஞ்சல் இல்லை.')}
              </Text>
            </View>

            {/* Actual Generated 1080×1920 Portrait Image Preview */}
            <View style={styles.previewFrame}>
              {rendering ? (
                <View style={styles.loadingState}>
                  <ActivityIndicator size="large" color="#16A34A" />
                  <Text style={styles.loadingTxt}>
                    {t('Generating 1080×1920 Award Card...', '1080×1920 சாதனை அட்டை உருவாக்கப்படுகிறது...')}
                  </Text>
                </View>
              ) : rendered?.dataUrl ? (
                <Image
                  source={{ uri: rendered.dataUrl }}
                  style={styles.previewImage}
                  resizeMode="contain"
                />
              ) : (
                <View style={styles.loadingState}>
                  <Text style={styles.fallbackTitle}>{titleLabel}</Text>
                  <Text style={styles.fallbackSub}>{effectiveDisplayName}</Text>
                </View>
              )}
            </View>

            {statusNotice ? (
              <View style={styles.noticeBanner}>
                <Text style={styles.noticeTxt}>{statusNotice}</Text>
              </View>
            ) : null}

            {guideBox ? (
              <View style={styles.guideBox}>
                <Text style={styles.guideTitle}>
                  {guideBox === 'whatsapp'
                    ? `💬 ${t('How to post on WhatsApp Status', 'WhatsApp Status-ல் பகிரும் முறை')}`
                    : `📸 ${t('How to post on Instagram Stories', 'Instagram Story-ல் பகிரும் முறை')}`}
                </Text>
                <Text style={styles.guideBody}>
                  {guideBox === 'whatsapp'
                    ? t(
                        '1. Your 9:16 card is saved in Downloads/Gallery.\n2. Open WhatsApp → Updates → My Status.\n3. Pick the saved DinoSpeak image and tap Send!',
                        '1. 9:16 படம் உங்கள் சாதனத்தில் சேமிக்கப்பட்டது.\n2. WhatsApp → Updates → My Status திறக்கவும்.\n3. சேமித்த படத்தைத் தேர்ந்தெடுத்து அனுப்பவும்!'
                      )
                    : t(
                        '1. Your 9:16 card is saved in Downloads/Photos.\n2. Open Instagram → + Create → Story.\n3. Select the saved DinoSpeak achievement card and post!',
                        '1. 9:16 படம் உங்கள் சாதனத்தில் சேமிக்கப்பட்டது.\n2. Instagram → + Story திறக்கவும்.\n3. சேமித்த சாதனை அட்டையைத் தேர்ந்தெடுத்துப் பகிரவும்!'
                      )}
                </Text>
              </View>
            ) : null}

            {/* Sharing Buttons */}
            <View style={styles.actionsGrid}>
              <Pressable
                accessibilityRole="button"
                disabled={rendering}
                onPress={() => void handleSystemShare('system')}
                style={[styles.btnShareMain, rendering && { opacity: 0.6 }]}
              >
                <Text style={styles.btnWhiteTxt}>
                  📤 {t('Share Achievement', 'சாதனை பகிர்க')}
                </Text>
              </Pressable>

              <View style={styles.rowTwo}>
                <Pressable
                  accessibilityRole="button"
                  disabled={rendering}
                  onPress={() => void handleSystemShare('whatsapp')}
                  style={[styles.btnWa, rendering && { opacity: 0.6 }]}
                >
                  <Text style={styles.btnWhiteTxt}>💬 WhatsApp Status</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  disabled={rendering}
                  onPress={() => void handleSystemShare('instagram')}
                  style={[styles.btnIg, rendering && { opacity: 0.6 }]}
                >
                  <Text style={styles.btnWhiteTxt}>📸 Instagram Story</Text>
                </Pressable>
              </View>

              <View style={styles.rowTwo}>
                <Pressable
                  accessibilityRole="button"
                  disabled={rendering}
                  onPress={handleSaveImageOnly}
                  style={[styles.btnSave, rendering && { opacity: 0.6 }]}
                >
                  <Text style={styles.btnDarkTxt}>
                    ⬇️ {t('Save Image (PNG)', 'படம் சேமிக்க (PNG)')}
                  </Text>
                </Pressable>
                <Pressable accessibilityRole="button" onPress={onClose} style={styles.btnCancel}>
                  <Text style={styles.btnDarkTxt}>{t('Close', 'மூடு')}</Text>
                </Pressable>
              </View>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 23, 0.82)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
  },
  modalCard: {
    width: '100%',
    maxWidth: 500,
    maxHeight: Platform.OS === 'web' ? ('94dvh' as any) : '94%',
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    borderWidth: 2.5,
    borderColor: '#FACC15',
    overflow: 'hidden',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#064E3B',
  },
  headerTitle: {
    fontSize: 16.5,
    fontWeight: '900',
    color: '#FEF08A',
  },
  headerSub: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#A7F3D0',
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBtnTxt: {
    fontSize: 15,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  scrollBody: {
    padding: 14,
    gap: 12,
    alignItems: 'center',
  },
  privacyCard: {
    width: '100%',
    backgroundColor: '#F0FDF4',
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: '#86EFAC',
    padding: 11,
    gap: 8,
  },
  privacyTitle: {
    fontSize: 13,
    fontWeight: '900',
    color: '#14532D',
  },
  modePillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  modePill: {
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: '#BBF7D0',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  modePillActive: {
    backgroundColor: '#16A34A',
    borderColor: '#15803D',
  },
  modePillTxt: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#166534',
  },
  modePillTxtActive: {
    color: '#FFFFFF',
  },
  nickInput: {
    borderWidth: 1.5,
    borderColor: '#86EFAC',
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 10,
    paddingVertical: 7,
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  privacyHint: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#166534',
  },
  previewFrame: {
    width: 248,
    height: 440,
    borderRadius: 20,
    backgroundColor: '#022C22',
    borderWidth: 2,
    borderColor: '#FDE047',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewImage: {
    width: '100%',
    height: '100%',
  },
  loadingState: {
    padding: 20,
    alignItems: 'center',
    gap: 10,
  },
  loadingTxt: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#ECFDF5',
    textAlign: 'center',
  },
  fallbackTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: '#FDE047',
    textAlign: 'center',
  },
  fallbackSub: {
    fontSize: 14,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  noticeBanner: {
    width: '100%',
    backgroundColor: '#EFF6FF',
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#93C5FD',
    padding: 10,
  },
  noticeTxt: {
    fontSize: 12,
    fontWeight: '800',
    color: '#1E3A8A',
    textAlign: 'center',
  },
  guideBox: {
    width: '100%',
    backgroundColor: '#FFFBEB',
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#FCD34D',
    padding: 11,
    gap: 4,
  },
  guideTitle: {
    fontSize: 13,
    fontWeight: '900',
    color: '#92400E',
  },
  guideBody: {
    fontSize: 12,
    fontWeight: '700',
    color: '#78350F',
    lineHeight: 18,
  },
  actionsGrid: {
    width: '100%',
    gap: 8,
  },
  rowTwo: {
    flexDirection: 'row',
    gap: 8,
  },
  btnShareMain: {
    width: '100%',
    backgroundColor: '#7C3AED',
    borderRadius: 14,
    paddingVertical: 12,
    alignItems: 'center',
  },
  btnWa: {
    flex: 1,
    backgroundColor: '#16A34A',
    borderRadius: 13,
    paddingVertical: 11,
    alignItems: 'center',
  },
  btnIg: {
    flex: 1,
    backgroundColor: '#DB2777',
    borderRadius: 13,
    paddingVertical: 11,
    alignItems: 'center',
  },
  btnSave: {
    flex: 1.3,
    backgroundColor: '#FEF3C7',
    borderRadius: 13,
    borderWidth: 1.5,
    borderColor: '#F59E0B',
    paddingVertical: 10,
    alignItems: 'center',
  },
  btnCancel: {
    flex: 0.7,
    backgroundColor: '#F1F5F9',
    borderRadius: 13,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    paddingVertical: 10,
    alignItems: 'center',
  },
  btnWhiteTxt: {
    fontSize: 13.5,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  btnDarkTxt: {
    fontSize: 13,
    fontWeight: '900',
    color: '#1E293B',
  },
});
