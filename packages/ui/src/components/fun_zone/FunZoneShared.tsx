/// <reference path="../../assets.d.ts" />
import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import dinoStandingBase from '../../assets/dino-standing-base.webp';
import dinoFunPainting from '../../assets/dino-fun-painting.webp';
import dinoFunTracing from '../../assets/dino-fun-tracing.webp';
import dinoFunStorytelling from '../../assets/dino-fun-storytelling.webp';
import dinoFunMusic from '../../assets/dino-fun-music.webp';

export function svgToDataUri(svg: string): string {
  if (typeof globalThis.btoa === 'function') {
    const bytes = new TextEncoder().encode(svg);
    let bin = '';
    for (let i = 0; i < bytes.length; i += 1) {
      bin += String.fromCharCode(bytes[i]);
    }
    return `data:image/svg+xml;base64,${globalThis.btoa(bin)}`;
  }
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

const WOOD_BOARD_URI = svgToDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" width="600" height="110" viewBox="0 0 600 110">
  <defs>
    <linearGradient id="wd" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#B97236"/>
      <stop offset="48%" stop-color="#9A5924"/>
      <stop offset="100%" stop-color="#764016"/>
    </linearGradient>
    <linearGradient id="leafL" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#86EFAC"/>
      <stop offset="100%" stop-color="#16A34A"/>
    </linearGradient>
  </defs>
  <!-- Left & right jungle leaves sprouting behind wooden sign -->
  <ellipse cx="44" cy="36" rx="34" ry="14" transform="rotate(-24 44 36)" fill="url(#leafL)" stroke="#14532D" stroke-width="2"/>
  <ellipse cx="32" cy="64" rx="28" ry="11" transform="rotate(14 32 64)" fill="#22C55E" stroke="#14532D" stroke-width="2"/>
  <ellipse cx="556" cy="34" rx="34" ry="14" transform="rotate(24 556 34)" fill="url(#leafL)" stroke="#14532D" stroke-width="2"/>
  <ellipse cx="568" cy="64" rx="28" ry="11" transform="rotate(-14 568 64)" fill="#22C55E" stroke="#14532D" stroke-width="2"/>
  <!-- Outer wooden drop shadow -->
  <rect x="28" y="16" width="544" height="84" rx="22" fill="#431E08" opacity="0.35"/>
  <!-- Main wooden board -->
  <rect x="26" y="12" width="548" height="82" rx="22" fill="url(#wd)" stroke="#582C0B" stroke-width="4"/>
  <rect x="36" y="18" width="528" height="68" rx="16" fill="none" stroke="#D99B58" stroke-width="2" opacity="0.6"/>
  <!-- Wood grain lines -->
  <path d="M56 34 Q220 28 380 35 T540 32" fill="none" stroke="#6E3B13" stroke-width="2" opacity="0.4"/>
  <path d="M60 74 Q260 80 420 72 T535 76" fill="none" stroke="#5E300D" stroke-width="2" opacity="0.4"/>
  <!-- Brass rivets -->
  <circle cx="46" cy="52" r="5" fill="#FDE047" stroke="#854D0E" stroke-width="2"/>
  <circle cx="554" cy="52" r="5" fill="#FDE047" stroke="#854D0E" stroke-width="2"/>
</svg>
`);

export function WoodenTitleBoard({
  title,
  subtitle,
  compact = false,
}: {
  title: string;
  subtitle?: string;
  compact?: boolean;
}) {
  return (
    <View style={[styles.woodWrap, compact && styles.woodWrapCompact]}>
      <Image
        source={{ uri: WOOD_BOARD_URI }}
        style={styles.woodBgImg}
        resizeMode="stretch"
      />
      <View style={styles.woodTextCenter}>
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.75}
          style={[
            styles.woodTitleTxt,
            compact && styles.woodTitleTxtCompact,
            compact && title.length > 14 && { fontSize: 15.5 },
          ]}
        >
          {title}
        </Text>
        {subtitle ? (
          <View style={styles.woodSubRibbon}>
            <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={styles.woodSubTxt}>
              {subtitle}
            </Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}

export function FunZoneMascot({
  activity,
  size = 116,
}: {
  activity: 'painting' | 'tracing' | 'reading' | 'music' | 'landing';
  size?: number;
}) {
  const source =
    activity === 'painting'
      ? dinoFunPainting
      : activity === 'tracing'
        ? dinoFunTracing
        : activity === 'reading'
          ? dinoFunStorytelling
          : activity === 'music'
            ? dinoFunMusic
            : dinoStandingBase;
  const height = activity === 'landing' ? Math.round(size * 1.15) : size;
  return (
    <View style={{ width: size, height, position: 'relative', alignItems: 'center', justifyContent: 'center' }}>
      <Image
        source={source}
        style={{ width: size, height }}
        resizeMode="contain"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  woodWrap: {
    position: 'relative',
    minHeight: 74,
    paddingHorizontal: 28,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    minWidth: 240,
    maxWidth: '100%',
  },
  woodWrapCompact: {
    minHeight: 58,
    paddingHorizontal: 22,
    paddingVertical: 7,
    minWidth: 0,
    width: '100%',
  },
  woodBgImg: {
    position: 'absolute',
    inset: 0,
    width: '100%',
    height: '100%',
  },
  woodTextCenter: {
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
    gap: 2,
  },
  woodTitleTxt: {
    fontSize: 25,
    fontWeight: '900',
    color: '#FDE047',
    textShadowColor: '#451A03',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 3,
    letterSpacing: 0.4,
    textAlign: 'center',
  },
  woodTitleTxtCompact: {
    fontSize: 20,
  },
  woodSubRibbon: {
    backgroundColor: '#FEF3C7',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderWidth: 1.5,
    borderColor: '#CA8A04',
    maxWidth: '100%',
  },
  woodSubTxt: {
    fontSize: 10.5,
    fontWeight: '900',
    color: '#713F12',
    textAlign: 'center',
  },
});
