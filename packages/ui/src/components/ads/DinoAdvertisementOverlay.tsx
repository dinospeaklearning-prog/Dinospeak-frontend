import React, { useEffect, useRef, useState } from 'react';
import {
  Image,
  Modal,
  Platform,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useResponsive } from '../../hooks/useResponsive';
import { useLanguage } from '../../theme/LanguageContext';

export interface DisplayAdvertisementItem {
  id: number;
  media_type: 'image' | 'video';
  mime_type: string;
  media_url: string;
  aspect_ratio?: number | null;
  redirect_url?: string | null;
  redirect_kind?: 'none' | 'internal_route' | 'external_https';
  action_button_text?: string | null;
}

export interface DinoAdvertisementOverlayProps {
  visible: boolean;
  ad: DisplayAdvertisementItem | null;
  resolvedMediaUrl: string;
  previewMode?: boolean;
  onMediaLoaded?: () => void;
  onMediaError?: () => void;
  onSkip: () => void;
  onActionClick?: () => void;
  onVideoEnded?: () => void;
}

export function resolveAdMediaUrl(apiUrl: string, mediaUrl?: string | null): string {
  const raw = (mediaUrl || '').trim();
  if (!raw) return '';
  if (raw.startsWith('https://') || raw.startsWith('http://') || raw.startsWith('blob:') || raw.startsWith('data:')) {
    return raw;
  }
  const originBase = apiUrl.replace(/\/api\/v1\/?$/i, '').replace(/\/+$/, '');
  return `${originBase}${raw.startsWith('/') ? raw : `/${raw}`}`;
}

export function DinoAdvertisementOverlay({
  visible,
  ad,
  resolvedMediaUrl,
  previewMode = false,
  onMediaLoaded,
  onMediaError,
  onSkip,
  onActionClick,
  onVideoEnded,
}: DinoAdvertisementOverlayProps) {
  const { width } = useResponsive();
  const { height } = useWindowDimensions();
  const { t } = useLanguage();
  const isMobile = width < 640;

  const [muted, setMuted] = useState(true);
  const [mediaReady, setMediaReady] = useState(false);
  const videoElRef = useRef<HTMLVideoElement | null>(null);
  const loadedNotifiedRef = useRef(false);
  const endedNotifiedRef = useRef(false);

  useEffect(() => {
    setMuted(true);
    setMediaReady(false);
    loadedNotifiedRef.current = false;
    endedNotifiedRef.current = false;

    return () => {
      if (Platform.OS === 'web' && videoElRef.current) {
        try {
          videoElRef.current.pause();
          videoElRef.current.removeAttribute('src');
          videoElRef.current.load();
        } catch {
          // ignore cleanup failure
        }
        videoElRef.current = null;
      }
    };
  }, [ad?.id, resolvedMediaUrl, visible]);

  if (!visible || !ad || !resolvedMediaUrl) {
    return null;
  }

  const hasRedirect = Boolean((ad.redirect_url || '').trim());
  const ctaLabel =
    (ad.action_button_text || '').trim() ||
    (ad.redirect_kind === 'external_https'
      ? t('Open Link', 'இணைப்பைத் திற')
      : t('Learn More', 'மேலும் அறிக'));

  const markMediaLoadedOnce = () => {
    setMediaReady(true);
    if (!loadedNotifiedRef.current) {
      loadedNotifiedRef.current = true;
      onMediaLoaded?.();
    }
  };

  const handleClose = () => {
    if (Platform.OS === 'web' && videoElRef.current) {
      try {
        videoElRef.current.pause();
        videoElRef.current.removeAttribute('src');
        videoElRef.current.load();
      } catch {
        // ignore
      }
    }
    onSkip();
  };

  const handleMediaTap = () => {
    if (!hasRedirect || !onActionClick) return;
    onActionClick();
  };

  const stageMaxWidth = isMobile ? width : Math.min(680, Math.max(320, width - 48));
  const stageMaxHeight = isMobile
    ? Math.max(260, height - (hasRedirect ? 156 : 112))
    : Math.max(280, Math.min(560, height - 180));

  const renderMediaContent = () => {
    if (Platform.OS === 'web') {
      if (ad.media_type === 'video') {
        return (
          <video
            key={`${ad.id}-${resolvedMediaUrl}`}
            ref={(el) => {
              videoElRef.current = el;
            }}
            src={resolvedMediaUrl}
            autoPlay
            muted={muted}
            playsInline
            preload="metadata"
            controls={false}
            onLoadedData={markMediaLoadedOnce}
            onPlay={markMediaLoadedOnce}
            onEnded={() => {
              if (!endedNotifiedRef.current) {
                endedNotifiedRef.current = true;
                onVideoEnded?.();
              }
            }}
            onError={() => onMediaError?.()}
            style={{
              width: '100%',
              height: '100%',
              maxWidth: '100%',
              maxHeight: stageMaxHeight,
              objectFit: 'contain',
              display: 'block',
              borderRadius: isMobile ? 12 : 14,
              backgroundColor: '#090D16',
              cursor: hasRedirect ? 'pointer' : 'default',
            }}
          />
        );
      }

      return (
        <img
          src={resolvedMediaUrl}
          alt={t('Advertisement', 'விளம்பரம்')}
          onLoad={markMediaLoadedOnce}
          onError={() => onMediaError?.()}
          style={{
            width: '100%',
            height: '100%',
            maxWidth: '100%',
            maxHeight: stageMaxHeight,
            objectFit: 'contain',
            display: 'block',
            borderRadius: isMobile ? 12 : 14,
            cursor: hasRedirect ? 'pointer' : 'default',
            userSelect: 'none',
          }}
        />
      );
    }

    if (ad.media_type === 'video') {
      return (
        <View style={styles.nativeFallbackBox}>
          <Text style={styles.nativeFallbackTitle}>
            🎬 {t('Promotional Video', 'விளம்பர வீடியோ')}
          </Text>
          <Text style={styles.nativeFallbackSub}>
            {t(
              'Video playback is supported inside DinoSpeak Web Browser.',
              'உலாவியில் இந்த வீடியோ விளம்பரம் இயங்கும்.'
            )}
          </Text>
        </View>
      );
    }

    return (
      <Image
        source={{ uri: resolvedMediaUrl }}
        style={{
          width: '100%',
          height: stageMaxHeight,
          borderRadius: 12,
        }}
        resizeMode="contain"
        onLoad={markMediaLoadedOnce}
        onError={() => onMediaError?.()}
      />
    );
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={handleClose}
    >
      <SafeAreaView
        style={[
          styles.backdrop,
          isMobile ? styles.backdropMobile : styles.backdropDesktop,
        ]}
      >
        <View
          style={[
            styles.card,
            isMobile
              ? styles.cardMobile
              : [styles.cardDesktop, { width: stageMaxWidth }],
          ]}
        >
          {/* TOP BAR: Subtle Advertisement Label + Optional Mute Toggle + Accessible Skip/Close Button */}
          <View style={styles.topBar}>
            <View style={styles.topLeftGroup}>
              <View style={styles.adLabelPill}>
                <Text style={styles.adLabelTxt}>
                  {previewMode
                    ? `${t('Advertisement Preview', 'விளம்பர முன்னோட்டம்')}`
                    : t('Advertisement', 'விளம்பரம்')}
                </Text>
              </View>
              {ad.media_type === 'video' ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={muted ? t('Unmute video', 'ஒலியை இயக்கு') : t('Mute video', 'ஒலியை நிறுத்து')}
                  onPress={() => {
                    const next = !muted;
                    setMuted(next);
                    if (Platform.OS === 'web' && videoElRef.current) {
                      videoElRef.current.muted = next;
                    }
                  }}
                  style={styles.soundToggleBtn}
                >
                  <Text style={styles.soundToggleTxt}>
                    {muted ? '🔇' : '🔊'}
                  </Text>
                </Pressable>
              ) : null}
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('Skip advertisement', 'விளம்பரத்தைத் தவிர்')}
              onPress={handleClose}
              style={({ pressed }) => [styles.skipBtn, pressed && styles.skipBtnPressed]}
            >
              <Text style={styles.skipBtnTxt}>
                ✕ {t('Skip', 'தவிர்')}
              </Text>
            </Pressable>
          </View>

          {/* CLEAN PRESERVED-ASPECT MEDIA STAGE (No clutter / overlays over content) */}
          <Pressable
            disabled={!hasRedirect}
            onPress={handleMediaTap}
            accessibilityRole={hasRedirect ? 'link' : 'image'}
            style={[
              styles.mediaStage,
              { maxHeight: stageMaxHeight, minHeight: isMobile ? 220 : 240 },
            ]}
          >
            {renderMediaContent()}
            {!mediaReady && Platform.OS === 'web' ? (
              <View style={styles.subtleLoadingNote} pointerEvents="none">
                <Text style={styles.subtleLoadingTxt}>
                  {t('Loading...', 'ஏற்றப்படுகிறது...')}
                </Text>
              </View>
            ) : null}
          </Pressable>

          {/* OPTIONAL ACTION FOOTER (Only rendered when redirect_url is configured!) */}
          {hasRedirect ? (
            <View style={styles.footerBar}>
              {ad.redirect_kind === 'external_https' ? (
                <Text style={styles.externalNote} numberOfLines={1}>
                  ↗ {t('External link opens safely in a new tab', 'வெளி இணைப்பு புதிய தாவலில் திறக்கும்')}
                </Text>
              ) : (
                <Text style={styles.externalNote} numberOfLines={1}>
                  ✨ {t('DinoSpeak Feature', 'DinoSpeak சிறப்பு')}
                </Text>
              )}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={ctaLabel}
                onPress={() => onActionClick?.()}
                style={({ pressed }) => [styles.ctaBtn, pressed && styles.ctaBtnPressed]}
              >
                <Text style={styles.ctaBtnTxt}>
                  {ctaLabel} {ad.redirect_kind === 'external_https' ? '↗' : '→'}
                </Text>
              </Pressable>
            </View>
          ) : null}
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.88)',
  },
  backdropMobile: {
    justifyContent: 'center',
    alignItems: 'stretch',
    padding: 8,
  },
  backdropDesktop: {
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  card: {
    backgroundColor: '#0F172A',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.4,
    shadowRadius: 24,
    elevation: 16,
  },
  cardMobile: {
    width: '100%',
    maxHeight: '96%',
    padding: 10,
    gap: 10,
  },
  cardDesktop: {
    maxWidth: '94%',
    maxHeight: '90%',
    padding: 14,
    gap: 12,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    zIndex: 4,
  },
  topLeftGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  adLabelPill: {
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  adLabelTxt: {
    color: '#E2E8F0',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  soundToggleBtn: {
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.22)',
  },
  soundToggleTxt: {
    fontSize: 13,
    color: '#FFFFFF',
  },
  skipBtn: {
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 7,
    minHeight: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  skipBtnPressed: {
    opacity: 0.85,
    transform: [{ scale: 0.97 }],
  },
  skipBtnTxt: {
    color: '#0F172A',
    fontSize: 13,
    fontWeight: '900',
  },
  mediaStage: {
    width: '100%',
    backgroundColor: '#090D16',
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    position: 'relative',
  },
  subtleLoadingNote: {
    position: 'absolute',
    alignSelf: 'center',
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  subtleLoadingTxt: {
    color: '#CBD5E1',
    fontSize: 12,
    fontWeight: '700',
  },
  footerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    flexWrap: 'wrap',
    paddingTop: 2,
  },
  externalNote: {
    flex: 1,
    minWidth: 120,
    color: '#94A3B8',
    fontSize: 11.5,
    fontWeight: '700',
  },
  ctaBtn: {
    backgroundColor: '#F97316',
    borderRadius: 999,
    paddingHorizontal: 18,
    paddingVertical: 10,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaBtnPressed: {
    opacity: 0.9,
    transform: [{ scale: 0.98 }],
  },
  ctaBtnTxt: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '900',
  },
  nativeFallbackBox: {
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  nativeFallbackTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '900',
  },
  nativeFallbackSub: {
    color: '#CBD5E1',
    fontSize: 12.5,
    textAlign: 'center',
  },
});
