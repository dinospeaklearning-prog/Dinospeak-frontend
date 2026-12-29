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
  useWindowDimensions,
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
  _lang: 'en' | 'ta'
): string {
  const cleanFirst = (firstName || '').trim() || 'Champion';
  const cleanFull = (fullName || '').trim() || cleanFirst;
  if (mode === 'hidden') {
    // Omitted cleanly from the card when Hide Name is selected
    return '';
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
  const { width: winWidth, height: winHeight } = useWindowDimensions();
  useAdBusyGuard('achievement_share_preview_modal', Boolean(visible && achievement));

  // Privacy-preserving school-safe default: Hide Name!
  const [nameMode, setNameMode] = useState<PrivacyNameMode>('hidden');
  const [nickname, setNickname] = useState('');
  const [rendering, setRendering] = useState(false);
  const [rendered, setRendered] = useState<RenderedAchievementCard | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [guideBox, setGuideBox] = useState<'whatsapp' | 'instagram' | null>(null);

  const effectiveDisplayName = useMemo(
    () => resolvePrivacyDisplayName(nameMode, studentFirstName, studentFullName, nickname, lang),
    [nameMode, studentFirstName, studentFullName, nickname, lang]
  );

  // Proportional 9:16 card preview sizing so mobile buttons are NEVER pushed off-screen
  const previewDims = useMemo(() => {
    const isSmall = winHeight < 760 || winWidth < 520;
    const maxH = isSmall
      ? Math.max(200, Math.min(325, Math.round(winHeight * 0.39)))
      : Math.max(280, Math.min(430, Math.round(winHeight * 0.48)));
    const wFromH = Math.round((maxH * 9) / 16);
    const maxW = Math.min(wFromH, Math.max(120, winWidth - 64));
    const h = Math.round((maxW * 16) / 9);
    return { width: maxW, height: h };
  }, [winWidth, winHeight]);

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
    const shareTitle = effectiveDisplayName ? `${titleLabel} — ${effectiveDisplayName}` : titleLabel;
    const shareMessage = `${shareTitle} (${lang === 'ta' ? achievement.description_ta || achievement.description_en : achievement.description_en})`;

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
          t('Share sheet opened! Pick WhatsApp or another app to share your card.', 'பகிர்வுப் பட்டியல் திறக்கப்பட்டது!')
        );
        return;
      } catch (err: any) {
        if (err?.name === 'AbortError') return;
      }
    }

    const saved = triggerDownloadImage();
    onShareLogged?.(achievement.id, preferredTarget, nameMode);
    if (preferredTarget === 'whatsapp' || preferredTarget === 'instagram') {
      setGuideBox(preferredTarget);
      setStatusNotice(
        saved
          ? t('1080×1920 PNG saved! Follow the steps below to post.', '1080×1920 படம் சேமிக்கப்பட்டது!')
          : t('Tap Save Image (PNG) below to download your card.', 'Save Image பொத்தானை அழுத்தவும்.')
      );
    } else if (saved) {
      setStatusNotice(
        t('1080×1920 PNG saved to Downloads! Ready to share.', '1080×1920 படம் பதிவிறக்கப்பட்டது!')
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
          `Saved ${rendered?.filename || 'card'} (${rendered?.width || 1080}×${rendered?.height || 1920} PNG). Ready for WhatsApp Status & Instagram Story!`,
          `படம் (${rendered?.width || 1080}×${rendered?.height || 1920} PNG) சேமிக்கப்பட்டது!`
        )
      );
    } else {
      setStatusNotice(t('Use Share to export on this device.', 'பகிர் பொத்தானைப் பயன்படுத்தவும்.'));
    }
  }

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.modalCard}>
          {/* Fixed Compact Header */}
          <View style={styles.headerRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.headerTitle} numberOfLines={1}>
                🌟 {titleLabel}
              </Text>
              <Text style={styles.headerSub} numberOfLines={1}>
                {t('1080 × 1920 PNG • WhatsApp Status & Story Ready', '1080 × 1920 PNG • பகிர்வு அட்டை')}
              </Text>
            </View>
            <Pressable accessibilityRole="button" onPress={onClose} style={styles.closeBtn}>
              <Text style={styles.closeBtnTxt}>✕</Text>
            </Pressable>
          </View>

          {/* Flexible Middle Area: Compact Name Privacy Bar + Proportional 9:16 Card Preview */}
          <ScrollView
            style={styles.middleScroll}
            contentContainerStyle={styles.scrollBody}
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.privacyBar}>
              <Text style={styles.privacyLabel}>
                🛡️ {t('Name on Card:', 'அட்டையில் பெயர்:')}
              </Text>
              <View style={styles.modePillsRow}>
                {(
                  [
                    { key: 'hidden', en: 'Hide Name', ta: 'மறை' },
                    { key: 'first_name', en: 'First Name', ta: 'முதல் பெயர்' },
                    { key: 'nickname', en: 'Nickname', ta: 'செல்லப்பெயர்' },
                    { key: 'full_name', en: 'Full Name', ta: 'முழு பெயர்' },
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
            </View>

            {/* Full 9:16 Generated Award Preview (Never cropped!) */}
            <View style={[styles.previewFrame, { width: previewDims.width, height: previewDims.height }]}>
              {rendering ? (
                <View style={styles.loadingState}>
                  <ActivityIndicator size="large" color="#16A34A" />
                  <Text style={styles.loadingTxt}>
                    {t('Generating 1080×1920 Card...', '1080×1920 அட்டை உருவாக்கப்படுகிறது...')}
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
                    ? `💬 ${t('WhatsApp Status Steps', 'WhatsApp Status வழிமுறை')}`
                    : `📸 ${t('Instagram Story Steps', 'Instagram Story வழிமுறை')}`}
                </Text>
                <Text style={styles.guideBody}>
                  {guideBox === 'whatsapp'
                    ? t(
                        '1. Saved in Downloads/Photos.\n2. Open WhatsApp → Updates → My Status → Pick image!',
                        '1. Downloads-ல் சேமிக்கப்பட்டது.\n2. WhatsApp → Updates → My Status → படத்தைத் தேர்ந்தெடுக்கவும்!'
                      )
                    : t(
                        '1. Saved in Downloads/Photos.\n2. Open Instagram → + Create → Story → Select saved card!',
                        '1. Downloads-ல் சேமிக்கப்பட்டது.\n2. Instagram → + Story → சேமித்த படத்தைத் தேர்ந்தெடுக்கவும்!'
                      )}
                </Text>
              </View>
            ) : null}
          </ScrollView>

          {/* Sticky Bottom Action Bar (Guaranteed visible & unclipped on all phones!) */}
          <View style={styles.stickyFooter}>
            <View style={styles.rowTwo}>
              <Pressable
                accessibilityRole="button"
                disabled={rendering}
                onPress={() => void handleSystemShare('system')}
                style={[styles.btnShareMain, rendering && { opacity: 0.6 }]}
              >
                <Text style={styles.btnWhiteTxt}>📤 {t('Share Achievement', 'பகிர்க')}</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                disabled={rendering}
                onPress={handleSaveImageOnly}
                style={[styles.btnSave, rendering && { opacity: 0.6 }]}
              >
                <Text style={styles.btnDarkTxt}>⬇️ {t('Save PNG', 'சேமி (PNG)')}</Text>
              </Pressable>
            </View>

            <View style={styles.rowTwo}>
              <Pressable
                accessibilityRole="button"
                disabled={rendering}
                onPress={() => void handleSystemShare('whatsapp')}
                style={[styles.btnWa, rendering && { opacity: 0.6 }]}
              >
                <Text style={styles.btnWhiteTxt}>💬 WhatsApp</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                disabled={rendering}
                onPress={() => void handleSystemShare('instagram')}
                style={[styles.btnIg, rendering && { opacity: 0.6 }]}
              >
                <Text style={styles.btnWhiteTxt}>📸 Instagram</Text>
              </Pressable>
              <Pressable accessibilityRole="button" onPress={onClose} style={styles.btnCancel}>
                <Text style={styles.btnDarkTxt}>{t('Close', 'மூடு')}</Text>
              </Pressable>
            </View>
          </View>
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
    padding: 10,
  },
  modalCard: {
    width: '100%',
    maxWidth: 480,
    maxHeight: Platform.OS === 'web' ? ('94dvh' as any) : '94%',
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    borderWidth: 2,
    borderColor: '#FACC15',
    overflow: 'hidden',
    display: 'flex',
    flexDirection: 'column',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 9,
    backgroundColor: '#064E3B',
  },
  headerTitle: {
    fontSize: 15,
    fontWeight: '900',
    color: '#FEF08A',
  },
  headerSub: {
    fontSize: 11,
    fontWeight: '700',
    color: '#A7F3D0',
  },
  closeBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBtnTxt: {
    fontSize: 14,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  middleScroll: {
    flexShrink: 1,
  },
  scrollBody: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 8,
    alignItems: 'center',
  },
  privacyBar: {
    width: '100%',
    backgroundColor: '#F0FDF4',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#86EFAC',
    paddingHorizontal: 10,
    paddingVertical: 7,
    gap: 6,
  },
  privacyLabel: {
    fontSize: 11.5,
    fontWeight: '900',
    color: '#14532D',
  },
  modePillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 5,
  },
  modePill: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#BBF7D0',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  modePillActive: {
    backgroundColor: '#16A34A',
    borderColor: '#15803D',
  },
  modePillTxt: {
    fontSize: 11,
    fontWeight: '800',
    color: '#166534',
  },
  modePillTxtActive: {
    color: '#FFFFFF',
  },
  nickInput: {
    borderWidth: 1,
    borderColor: '#86EFAC',
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 9,
    paddingVertical: 5,
    fontSize: 12.5,
    fontWeight: '700',
    color: '#0F172A',
  },
  previewFrame: {
    borderRadius: 16,
    backgroundColor: '#022C22',
    borderWidth: 1.5,
    borderColor: '#FACC15',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewImage: {
    width: '100%',
    height: '100%',
  },
  loadingState: {
    padding: 16,
    alignItems: 'center',
    gap: 8,
  },
  loadingTxt: {
    fontSize: 12,
    fontWeight: '800',
    color: '#ECFDF5',
    textAlign: 'center',
  },
  fallbackTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: '#FDE047',
    textAlign: 'center',
  },
  noticeBanner: {
    width: '100%',
    backgroundColor: '#EFF6FF',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#93C5FD',
    padding: 8,
  },
  noticeTxt: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#1E3A8A',
    textAlign: 'center',
  },
  guideBox: {
    width: '100%',
    backgroundColor: '#FFFBEB',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#FCD34D',
    padding: 8,
    gap: 3,
  },
  guideTitle: {
    fontSize: 12,
    fontWeight: '900',
    color: '#92400E',
  },
  guideBody: {
    fontSize: 11,
    fontWeight: '700',
    color: '#78350F',
    lineHeight: 16,
  },
  stickyFooter: {
    paddingHorizontal: 12,
    paddingTop: 8,
    paddingBottom: Platform.OS === 'web' ? ('max(12px, env(safe-area-inset-bottom, 12px))' as any) : 12,
    backgroundColor: '#F8FAFC',
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    gap: 7,
  },
  rowTwo: {
    flexDirection: 'row',
    gap: 7,
  },
  btnShareMain: {
    flex: 1.3,
    backgroundColor: '#7C3AED',
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnSave: {
    flex: 0.9,
    backgroundColor: '#FEF3C7',
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#F59E0B',
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnWa: {
    flex: 1,
    backgroundColor: '#16A34A',
    borderRadius: 11,
    paddingVertical: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnIg: {
    flex: 1,
    backgroundColor: '#DB2777',
    borderRadius: 11,
    paddingVertical: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnCancel: {
    flex: 0.75,
    backgroundColor: '#E2E8F0',
    borderRadius: 11,
    paddingVertical: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnWhiteTxt: {
    fontSize: 12.5,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  btnDarkTxt: {
    fontSize: 12.5,
    fontWeight: '900',
    color: '#1E293B',
  },
});
