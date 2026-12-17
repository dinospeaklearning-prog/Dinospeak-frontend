/// <reference path="../../assets.d.ts" />
import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import dinoStandingBase from '../../assets/dino-standing-base.webp';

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
  <rect x="44" y="16" width="512" height="84" rx="22" fill="#431E08" opacity="0.35"/>
  <!-- Main wooden board -->
  <rect x="42" y="12" width="516" height="82" rx="22" fill="url(#wd)" stroke="#582C0B" stroke-width="4"/>
  <rect x="52" y="18" width="496" height="68" rx="16" fill="none" stroke="#D99B58" stroke-width="2" opacity="0.6"/>
  <!-- Wood grain lines -->
  <path d="M72 34 Q220 28 380 35 T525 32" fill="none" stroke="#6E3B13" stroke-width="2" opacity="0.4"/>
  <path d="M76 74 Q260 80 420 72 T520 76" fill="none" stroke="#5E300D" stroke-width="2" opacity="0.4"/>
  <!-- Brass rivets -->
  <circle cx="64" cy="52" r="5" fill="#FDE047" stroke="#854D0E" stroke-width="2"/>
  <circle cx="536" cy="52" r="5" fill="#FDE047" stroke="#854D0E" stroke-width="2"/>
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
          style={[styles.woodTitleTxt, compact && styles.woodTitleTxtCompact]}
        >
          {title}
        </Text>
        {subtitle ? (
          <View style={styles.woodSubRibbon}>
            <Text numberOfLines={1} style={styles.woodSubTxt}>
              {subtitle}
            </Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}

const CAP_OVERLAY_URI = svgToDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" width="200" height="230" viewBox="0 0 200 230">
  <defs>
    <linearGradient id="capG" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#38BDF8"/>
      <stop offset="100%" stop-color="#1D4ED8"/>
    </linearGradient>
  </defs>
  <path d="M51 54 C54 27, 118 25, 123 55 Z" fill="url(#capG)" stroke="#1E3A8A" stroke-width="2.2"/>
  <path d="M36 57 C55 48, 98 48, 121 56 C98 63, 52 63, 36 57 Z" fill="#0284C7" stroke="#1E3A8A" stroke-width="1.8"/>
  <polygon points="84,33 87,40 94,40 88,45 90,52 84,48 78,52 80,45 74,40 81,40" fill="#FACC15"/>
</svg>
`);

const PAINTING_PROP_URI = svgToDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" width="200" height="230" viewBox="0 0 200 230">
  <!-- Paint palette in paw -->
  <ellipse cx="145" cy="146" rx="30" ry="22" transform="rotate(-14 145 146)" fill="#FDE68A" stroke="#92400E" stroke-width="2.5"/>
  <circle cx="132" cy="142" r="5" fill="#EF4444"/>
  <circle cx="144" cy="134" r="5" fill="#FACC15"/>
  <circle cx="158" cy="138" r="5" fill="#3B82F6"/>
  <circle cx="156" cy="153" r="5" fill="#22C55E"/>
  <circle cx="140" cy="155" r="4" fill="#A855F7"/>
  <!-- Paintbrush held upward -->
  <line x1="156" y1="142" x2="178" y2="90" stroke="#92400E" stroke-width="6" stroke-linecap="round"/>
  <path d="M174 92 L182 95 L188 78 C184 74, 178 76, 174 92 Z" fill="#F97316"/>
</svg>
`);

const TRACING_PENCIL_URI = svgToDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" width="200" height="230" viewBox="0 0 200 230">
  <!-- Giant yellow pencil held by Leo -->
  <g transform="rotate(24 148 136)">
    <rect x="136" y="76" width="18" height="84" rx="4" fill="#FACC15" stroke="#B45309" stroke-width="2.5"/>
    <rect x="136" y="70" width="18" height="12" rx="3" fill="#F472B6" stroke="#9D174D" stroke-width="2"/>
    <polygon points="136,160 154,160 145,178" fill="#FDE68A" stroke="#B45309" stroke-width="2"/>
    <polygon points="142,172 148,172 145,179" fill="#1E293B"/>
  </g>
</svg>
`);

const READING_BOOK_URI = svgToDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" width="200" height="230" viewBox="0 0 200 230">
  <path d="M98 136 L146 122 L152 164 L104 176 Z" fill="#7C3AED" stroke="#4C1D95" stroke-width="2.5"/>
  <path d="M100 138 L142 126 L146 160 L104 172 Z" fill="#FFFBEB"/>
  <line x1="110" y1="144" x2="136" y2="137" stroke="#A855F7" stroke-width="2.5"/>
  <line x1="111" y1="152" x2="137" y2="145" stroke="#C084FC" stroke-width="2.5"/>
  <polygon points="154,104 157,111 164,111 158,116 160,123 154,119 148,123 150,116 144,111 151,111" fill="#FACC15"/>
</svg>
`);

const MUSIC_HEADPHONES_URI = svgToDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" width="200" height="230" viewBox="0 0 200 230">
  <path d="M40 76 C44 26, 128 24, 132 76" fill="none" stroke="#6D28D9" stroke-width="9" stroke-linecap="round"/>
  <ellipse cx="42" cy="84" rx="12" ry="18" fill="#F43F5E" stroke="#881337" stroke-width="2.5"/>
  <ellipse cx="130" cy="84" rx="12" ry="18" fill="#3B82F6" stroke="#1E3A8A" stroke-width="2.5"/>
  <circle cx="42" cy="84" r="5" fill="#FDE047"/>
  <circle cx="130" cy="84" r="5" fill="#FDE047"/>
  <text x="152" y="54" font-size="22" font-weight="bold" fill="#FACC15">♫</text>
  <text x="14" y="50" font-size="20" font-weight="bold" fill="#F472B6">♪</text>
</svg>
`);

export function FunZoneMascot({
  activity,
  size = 116,
}: {
  activity: 'painting' | 'tracing' | 'reading' | 'music' | 'landing';
  size?: number;
}) {
  const height = Math.round(size * 1.15);
  return (
    <View style={{ width: size, height, position: 'relative' }}>
      <Image
        source={dinoStandingBase}
        style={{ width: size, height }}
        resizeMode="contain"
      />
      {activity === 'painting' || activity === 'tracing' || activity === 'reading' ? (
        <Image
          source={{ uri: CAP_OVERLAY_URI }}
          style={{ position: 'absolute', top: 0, left: 0, width: size, height }}
          resizeMode="contain"
        />
      ) : null}
      {activity === 'painting' ? (
        <Image
          source={{ uri: PAINTING_PROP_URI }}
          style={{ position: 'absolute', top: 0, left: 0, width: size, height }}
          resizeMode="contain"
        />
      ) : null}
      {activity === 'tracing' ? (
        <Image
          source={{ uri: TRACING_PENCIL_URI }}
          style={{ position: 'absolute', top: 0, left: 0, width: size, height }}
          resizeMode="contain"
        />
      ) : null}
      {activity === 'reading' ? (
        <Image
          source={{ uri: READING_BOOK_URI }}
          style={{ position: 'absolute', top: 0, left: 0, width: size, height }}
          resizeMode="contain"
        />
      ) : null}
      {activity === 'music' ? (
        <Image
          source={{ uri: MUSIC_HEADPHONES_URI }}
          style={{ position: 'absolute', top: 0, left: 0, width: size, height }}
          resizeMode="contain"
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  woodWrap: {
    position: 'relative',
    minHeight: 74,
    paddingHorizontal: 36,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    minWidth: 280,
    maxWidth: '100%',
  },
  woodWrapCompact: {
    minHeight: 62,
    paddingHorizontal: 26,
    minWidth: 220,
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
  },
  woodTitleTxtCompact: {
    fontSize: 19,
  },
  woodSubRibbon: {
    backgroundColor: '#FEF08A',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 2,
    borderWidth: 1.5,
    borderColor: '#CA8A04',
  },
  woodSubTxt: {
    fontSize: 11.5,
    fontWeight: '900',
    color: '#713F12',
  },
});
