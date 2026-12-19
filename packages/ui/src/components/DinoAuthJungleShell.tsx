/// <reference path="../assets.d.ts" />
import React from 'react';
import {
  Image,
  ImageBackground,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import dinoBuddy from '../assets/dino-buddy.webp';
import dinoPeek from '../assets/dino-peek.webp';
import jungleBackdrop from '../assets/jungle-backdrop.webp';
import { useResponsive } from '../hooks/useResponsive';
import { useLanguage } from '../theme/LanguageContext';
import { radii, spacing } from '../theme/tokens';
import { DinoLanguageSwitch } from './DinoLanguageSwitch';

export interface DinoAuthJungleShellProps {
  mode: 'login' | 'register';
  children: React.ReactNode;
}

const FEATURE_CARDS = [
  {
    id: 'tutor',
    icon: '🤖',
    en: 'AI English Tutor',
    ta: 'AI ஆங்கில ஆசிரியர்',
    bg: '#E8F6FF',
    border: '#7DD3FC',
    iconBg: '#BAE6FD',
  },
  {
    id: 'speak',
    icon: '🎙️',
    en: 'Speaking Practice',
    ta: 'பேச்சுப் பயிற்சி',
    bg: '#FFF8DF',
    border: '#FCD34D',
    iconBg: '#FDE68A',
  },
  {
    id: 'listen',
    icon: '🎧',
    en: 'Listening Exercises',
    ta: 'கேட்டல் பயிற்சிகள்',
    bg: '#EDF2FF',
    border: '#93C5FD',
    iconBg: '#C7D2FE',
  },
  {
    id: 'notes',
    icon: '📝',
    en: 'Smart Notes',
    ta: 'ஸ்மார்ட் குறிப்புகள்',
    bg: '#FCEEF7',
    border: '#F9A8D4',
    iconBg: '#FBCFE8',
  },
  {
    id: 'progress',
    icon: '📈',
    en: 'Learning Progress',
    ta: 'கற்றல் முன்னேற்றம்',
    bg: '#EAFAEE',
    border: '#86EFAC',
    iconBg: '#BBF7D0',
  },
] as const;

export function DinoAuthJungleShell({ mode, children }: DinoAuthJungleShellProps) {
  const { width, isTablet } = useResponsive();
  const { t } = useLanguage();
  const isTwoCol = width >= 900;
  const isCompactMobile = width < 480;
  const isTinyMobile = width < 380;

  return (
    <ImageBackground
      source={jungleBackdrop}
      resizeMode="cover"
      style={styles.pageBg}
      imageStyle={styles.pageBgImage}
    >
      <View style={styles.skyMistOverlay}>
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[
            styles.scrollContent,
            { paddingHorizontal: isTinyMobile ? 10 : isCompactMobile ? 14 : isTablet ? 20 : 28 },
          ]}
          keyboardShouldPersistTaps="handled"
        >
          {/* Top-right floating Language Switch (English | தமிழ்) */}
          <View style={styles.topBar}>
            <DinoLanguageSwitch variant="auth" />
          </View>

          <View style={[styles.mainGrid, isTwoCol ? styles.mainGridRow : styles.mainGridCol]}>
            {/* LEFT SECTION: Wooden DinoSpeak Plaque + Buddy Mascot + Feature Cards */}
            <View style={[styles.leftCol, isTwoCol && styles.leftColDesktop]}>
              {/* Wooden DinoSpeak Plaque Logo (No "AI" in brand logo) */}
              <View style={styles.woodWrapper}>
                <View style={styles.crestBadge} accessible={false}>
                  <Text style={styles.crestEmoji}>📖🎓</Text>
                </View>

                <View style={[styles.woodBoard, isTinyMobile && styles.woodBoardCompact]}>
                  <Text style={styles.leafLeft}>🌿</Text>
                  <Text style={styles.leafRight}>🌿</Text>
                  <View
                    style={styles.brandWordRow}
                    accessibilityRole="header"
                    accessibilityLabel="DinoSpeak"
                  >
                    <Text style={[styles.brandLetters, isTinyMobile && styles.brandLettersCompact, styles.brandDino]}>Dino</Text>
                    <Text style={[styles.brandLetters, isTinyMobile && styles.brandLettersCompact, styles.brandSpeak]}>Speak</Text>
                  </View>
                </View>

                <View style={styles.taglineRibbon}>
                  <Text style={styles.taglineText}>
                    ★ {t('Your AI Learning Buddy', 'உங்கள் AI கற்றல் நண்பன்')} ★
                  </Text>
                </View>
              </View>

              {/* Desktop / Tablet: Mascot + Feature Cards beside form */}
              {isTwoCol && mode === 'login' ? (
                <View
                  style={[
                    styles.heroStage,
                    width >= 540 ? styles.heroStageRow : styles.heroStageCol,
                  ]}
                >
                  <Image
                    source={dinoBuddy}
                    style={[
                      styles.mascotHero,
                      isCompactMobile && styles.mascotHeroSmall,
                    ]}
                    resizeMode="contain"
                    accessibilityLabel={t(
                      'Cute green DinoSpeak mascot wearing purple backpack holding Learn English book',
                      'ஆங்கிலப் புத்தகத்துடன் கூடிய டைனோஸ்பீக் சின்னம்'
                    )}
                  />

                  <View style={styles.featureStack}>
                    {FEATURE_CARDS.map((card) => (
                      <View
                        key={card.id}
                        style={[
                          styles.featurePill,
                          { backgroundColor: card.bg, borderColor: card.border },
                        ]}
                      >
                        <View
                          style={[
                            styles.featureIconCircle,
                            { backgroundColor: card.iconBg },
                          ]}
                        >
                          <Text style={styles.featureEmoji}>{card.icon}</Text>
                        </View>
                        <Text style={styles.featureText}>{t(card.en, card.ta)}</Text>
                      </View>
                    ))}
                  </View>
                </View>
              ) : isTwoCol ? (
                <View style={styles.registerHeroStage}>
                  <Image
                    source={dinoBuddy}
                    style={[
                      styles.mascotRegister,
                      isCompactMobile && styles.mascotHeroSmall,
                    ]}
                    resizeMode="contain"
                    accessibilityLabel={t(
                      'Cute green DinoSpeak mascot holding Learn English book',
                      'ஆங்கிலப் புத்தகத்துடன் கூடிய டைனோஸ்பீக் சின்னம்'
                    )}
                  />
                  <View style={styles.studyMiniRow}>
                    <View style={styles.studyBookChip}>
                      <Text style={styles.studyBookText}>
                        📚 {t('Classes 1–12', 'வகுப்பு 1–12')}
                      </Text>
                    </View>
                    <View style={styles.studyBookChip}>
                      <Text style={styles.studyBookText}>
                        ✏️ {t('Smart Learning', 'ஸ்மார்ட் கற்றல்')}
                      </Text>
                    </View>
                  </View>
                </View>
              ) : null}
            </View>

            {/* RIGHT SECTION: White Rounded Auth Form Card + Peeking Dino Top Badge */}
            <View style={[styles.rightCol, isTwoCol && styles.rightColDesktop]}>
              <View style={styles.formOuterWrap}>
                <View style={styles.peekCircle}>
                  <Image
                    source={dinoPeek}
                    style={styles.peekImage}
                    resizeMode="cover"
                    accessibilityLabel="DinoSpeak buddy peeking"
                  />
                </View>
                <View style={[styles.formCard, isTinyMobile && styles.formCardCompact]}>{children}</View>
              </View>
            </View>

            {/* Mobile: Compact Mascot + Feature Chips below the Auth Card so login/register fits above the fold */}
            {!isTwoCol ? (
              <View style={styles.mobileFooterShowcase}>
                <View style={styles.mobileChipsGrid}>
                  {FEATURE_CARDS.map((card) => (
                    <View
                      key={card.id}
                      style={[
                        styles.mobileFeatureChip,
                        { backgroundColor: card.bg, borderColor: card.border },
                      ]}
                    >
                      <Text style={styles.mobileFeatureChipTxt}>
                        {card.icon} {t(card.en, card.ta)}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>
            ) : null}
          </View>
        </ScrollView>
      </View>
    </ImageBackground>
  );
}

const cardShadow =
  Platform.OS === 'web'
    ? { boxShadow: '0px 18px 42px rgba(15, 23, 42, 0.22)' }
    : {
        shadowColor: '#0F172A',
        shadowOpacity: 0.22,
        shadowRadius: 18,
        shadowOffset: { width: 0, height: 8 },
        elevation: 10,
      };

const pillShadow =
  Platform.OS === 'web'
    ? { boxShadow: '0px 6px 14px rgba(15, 23, 42, 0.14)' }
    : {
        shadowColor: '#0F172A',
        shadowOpacity: 0.12,
        shadowRadius: 6,
        shadowOffset: { width: 0, height: 3 },
        elevation: 4,
      };

const styles = StyleSheet.create({
  pageBg: {
    flex: 1,
    width: '100%',
    minHeight: 0,
    ...(Platform.OS === 'web' ? ({ height: '100%', maxHeight: '100dvh' } as any) : {}),
  },
  pageBgImage: {
    width: '100%',
    height: '100%',
  },
  skyMistOverlay: {
    flex: 1,
    minHeight: 0,
    backgroundColor: 'rgba(230, 248, 255, 0.10)',
  },
  scroll: {
    flex: 1,
    minHeight: 0,
  },
  scrollContent: {
    flexGrow: 1,
    paddingTop: 14,
    paddingBottom:
      Platform.OS === 'web'
        ? ('calc(72px + env(safe-area-inset-bottom, 20px))' as any)
        : 56,
    alignItems: 'center',
  },
  topBar: {
    width: '100%',
    maxWidth: 1180,
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginBottom: 8,
  },
  mainGrid: {
    width: '100%',
    maxWidth: 1180,
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 20,
    marginVertical: 'auto',
  },
  mainGridRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  mainGridCol: {
    flexDirection: 'column',
  },
  leftCol: {
    width: '100%',
    alignItems: 'center',
    gap: 14,
    minWidth: 0,
  },
  leftColDesktop: {
    flex: 1.08,
    paddingRight: 8,
  },
  woodWrapper: {
    alignItems: 'center',
    position: 'relative',
    paddingTop: 18,
    maxWidth: '100%',
  },
  crestBadge: {
    position: 'absolute',
    top: 0,
    zIndex: 3,
    backgroundColor: '#FFFBEB',
    paddingHorizontal: 14,
    paddingVertical: 3,
    borderRadius: radii.pill,
    borderWidth: 2,
    borderColor: '#92400E',
    ...pillShadow,
  },
  crestEmoji: {
    fontSize: 18,
  },
  woodBoard: {
    backgroundColor: '#C97A32',
    borderWidth: 3.5,
    borderColor: '#7C3F10',
    borderRadius: 22,
    paddingHorizontal: 28,
    paddingTop: 16,
    paddingBottom: 18,
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web'
      ? {
          backgroundImage: 'linear-gradient(180deg, #E39B4B 0%, #C7742B 55%, #A5581B 100%)',
          boxShadow: '0px 10px 22px rgba(71, 35, 7, 0.34)',
        }
      : {
          shadowColor: '#472307',
          shadowOpacity: 0.32,
          shadowRadius: 10,
          shadowOffset: { width: 0, height: 5 },
          elevation: 8,
        }),
  },
  woodBoardCompact: {
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 16,
  },
  leafLeft: {
    position: 'absolute',
    left: -10,
    top: -6,
    fontSize: 20,
  },
  leafRight: {
    position: 'absolute',
    right: -10,
    bottom: 6,
    fontSize: 20,
  },
  brandWordRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  brandLetters: {
    fontSize: 38,
    lineHeight: 44,
    fontWeight: '900',
    letterSpacing: -0.6,
    ...(Platform.OS === 'web'
      ? {
          textShadow:
            '-2px -2px 0 #FFFFFF, 2px -2px 0 #FFFFFF, -2px 2px 0 #FFFFFF, 2px 2px 0 #FFFFFF, 0px 4px 8px rgba(0,0,0,0.22)',
        }
      : {
          textShadowColor: '#FFFFFF',
          textShadowOffset: { width: 1, height: 1 },
          textShadowRadius: 3,
        }),
  },
  brandLettersCompact: {
    fontSize: 31,
    lineHeight: 37,
  },
  brandDino: {
    color: '#15803D',
  },
  brandSpeak: {
    color: '#6D28D9',
  },
  taglineRibbon: {
    marginTop: -12,
    zIndex: 2,
    backgroundColor: '#FDE047',
    borderWidth: 2,
    borderColor: '#B45309',
    borderRadius: radii.pill,
    paddingHorizontal: 18,
    paddingVertical: 5,
    ...pillShadow,
  },
  taglineText: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#422006',
    textAlign: 'center',
  },
  heroStage: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    marginTop: 4,
  },
  heroStageRow: {
    flexDirection: 'row',
  },
  heroStageCol: {
    flexDirection: 'column',
  },
  mascotHero: {
    width: 245,
    height: 270,
    flexShrink: 0,
  },
  mascotRegister: {
    width: 270,
    height: 295,
  },
  mascotHeroSmall: {
    width: 195,
    height: 215,
  },
  registerHeroStage: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 4,
  },
  studyMiniRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    justifyContent: 'center',
  },
  studyBookChip: {
    backgroundColor: 'rgba(255,255,255,0.92)',
    borderWidth: 1.5,
    borderColor: '#C4B5FD',
    borderRadius: radii.pill,
    paddingHorizontal: 12,
    paddingVertical: 5,
    ...pillShadow,
  },
  studyBookText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#4C1D95',
  },
  featureStack: {
    gap: 9,
    minWidth: 210,
    maxWidth: 265,
    width: '100%',
    flexShrink: 1,
  },
  featurePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: radii.pill,
    borderWidth: 1.8,
    ...pillShadow,
  },
  featureIconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  featureEmoji: {
    fontSize: 18,
  },
  featureText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#1E293B',
    flexShrink: 1,
  },
  rightCol: {
    width: '100%',
    maxWidth: 465,
    alignItems: 'center',
    minWidth: 0,
  },
  rightColDesktop: {
    flex: 0.92,
    maxWidth: 470,
  },
  formOuterWrap: {
    width: '100%',
    alignItems: 'center',
    paddingTop: 38,
    position: 'relative',
  },
  peekCircle: {
    position: 'absolute',
    top: 0,
    zIndex: 5,
    width: 82,
    height: 82,
    borderRadius: 41,
    backgroundColor: '#DFF4FF',
    borderWidth: 4,
    borderColor: '#FFFFFF',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    ...pillShadow,
  },
  peekImage: {
    width: 78,
    height: 78,
  },
  formCard: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 28,
    borderWidth: 2.5,
    borderColor: '#DDD6FE',
    paddingTop: 48,
    paddingBottom: spacing.lg,
    paddingHorizontal: spacing.lg,
    ...cardShadow,
  },
  formCardCompact: {
    borderRadius: 22,
    paddingHorizontal: 14,
    paddingBottom: 18,
  },
  mobileFooterShowcase: {
    width: '100%',
    maxWidth: 465,
    alignItems: 'center',
    marginTop: 4,
  },
  mobileChipsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
  },
  mobileFeatureChip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: radii.pill,
    borderWidth: 1.5,
    ...pillShadow,
  },
  mobileFeatureChipTxt: {
    fontSize: 12,
    fontWeight: '800',
    color: '#1E293B',
  },
});
