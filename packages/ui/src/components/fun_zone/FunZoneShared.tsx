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
<svg xmlns="http://www.w3.org/2000/svg" width="600" height="104" viewBox="0 0 600 104">
  <defs>
    <linearGradient id="wd" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#C87E36"/>
      <stop offset="50%" stop-color="#9E5A24"/>
      <stop offset="100%" stop-color="#763E14"/>
    </linearGradient>
    <linearGradient id="leafL" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#86EFAC"/>
      <stop offset="100%" stop-color="#16A34A"/>
    </linearGradient>
  </defs>
  <!-- Subtle side jungle leaves tucked at far corners without stealing title width -->
  <ellipse cx="22" cy="30" rx="18" ry="9" transform="rotate(-24 22 30)" fill="url(#leafL)" stroke="#14532D" stroke-width="2"/>
  <ellipse cx="16" cy="58" rx="15" ry="7" transform="rotate(14 16 58)" fill="#22C55E" stroke="#14532D" stroke-width="2"/>
  <ellipse cx="578" cy="30" rx="18" ry="9" transform="rotate(24 578 30)" fill="url(#leafL)" stroke="#14532D" stroke-width="2"/>
  <ellipse cx="584" cy="58" rx="15" ry="7" transform="rotate(-14 584 58)" fill="#22C55E" stroke="#14532D" stroke-width="2"/>
  <!-- Outer wooden drop shadow -->
  <rect x="14" y="10" width="572" height="88" rx="24" fill="#431E08" opacity="0.32"/>
  <!-- Full-height main wooden board -->
  <rect x="12" y="5" width="576" height="88" rx="24" fill="url(#wd)" stroke="#582C0B" stroke-width="4.5"/>
  <rect x="22" y="13" width="556" height="72" rx="18" fill="none" stroke="#DFA160" stroke-width="2" opacity="0.65"/>
  <!-- Subtle wood grain lines -->
  <path d="M46 28 Q220 22 380 29 T552 26" fill="none" stroke="#6E3B13" stroke-width="2" opacity="0.35"/>
  <path d="M50 74 Q260 80 420 72 T548 76" fill="none" stroke="#5E300D" stroke-width="2" opacity="0.35"/>
  <!-- Brass corner rivets -->
  <circle cx="32" cy="49" r="4.5" fill="#FDE047" stroke="#854D0E" stroke-width="2"/>
  <circle cx="568" cy="49" r="4.5" fill="#FDE047" stroke="#854D0E" stroke-width="2"/>
</svg>
`);

export function WoodenTitleBoard({
  title,
  subtitle,
  topBadge,
  subBoardTitle,
  compact = false,
}: {
  title: string;
  subtitle?: string;
  topBadge?: string;
  subBoardTitle?: string;
  compact?: boolean;
}) {
  const isLong = title.length > 16;
  return (
    <View style={styles.woodOuterCol}>
      {topBadge ? (
        <View style={styles.woodTopBadgePill}>
          <Text style={styles.woodTopBadgeTxt}>{topBadge}</Text>
        </View>
      ) : null}

      <View style={[styles.woodWrap, compact && styles.woodWrapCompact]}>
        <Image
          source={{ uri: WOOD_BOARD_URI }}
          style={styles.woodBgImg}
          resizeMode="stretch"
        />
        <View style={styles.woodTextCenter}>
          <Text
            adjustsFontSizeToFit
            minimumFontScale={0.78}
            numberOfLines={compact && title.length > 18 ? 2 : 1}
            style={[
              styles.woodTitleTxt,
              compact && styles.woodTitleTxtCompact,
              compact && isLong && styles.woodTitleTxtLongCompact,
            ]}
          >
            {title}
          </Text>
        </View>
      </View>

      {subBoardTitle ? (
        <View style={[styles.woodSubBoardWrap, compact && styles.woodSubBoardWrapCompact]}>
          <Image
            source={{ uri: WOOD_BOARD_URI }}
            style={styles.woodBgImg}
            resizeMode="stretch"
          />
          <View style={styles.woodSubBoardInner}>
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.8}
              style={[styles.woodSubBoardTxt, compact && styles.woodSubBoardTxtCompact]}
            >
              {subBoardTitle}
            </Text>
          </View>
        </View>
      ) : null}

      {subtitle ? (
        <View style={styles.woodSubRibbon}>
          <Text style={styles.woodSubTxt}>
            {subtitle}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

export function HangingWoodCountSign({ label, compact = false }: { label: string; compact?: boolean }) {
  return (
    <View style={styles.hangWrap}>
      <View style={styles.hangRope} />
      <View style={[styles.hangPlank, compact && styles.hangPlankCompact]}>
        <Image source={{ uri: WOOD_BOARD_URI }} style={styles.woodBgImg} resizeMode="stretch" />
        <Text style={[styles.hangTxt, compact && styles.hangTxtCompact]}>⭐ {label}</Text>
      </View>
    </View>
  );
}

const DRAWING_EASEL_BOARD_URI = svgToDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" width="320" height="170" viewBox="0 0 320 170">
  <!-- Wooden board easel with rainbow drawing & palette -->
  <rect x="18" y="14" width="284" height="142" rx="18" fill="#854D0E" stroke="#451A03" stroke-width="5"/>
  <rect x="28" y="24" width="264" height="122" rx="12" fill="#B45309"/>
  <!-- Left wooden palette with bright paint dots -->
  <ellipse cx="92" cy="88" rx="48" ry="38" fill="#FDE68A" stroke="#78350F" stroke-width="3.5"/>
  <circle cx="116" cy="100" r="8" fill="#B45309" stroke="#78350F" stroke-width="2.5"/>
  <circle cx="68" cy="74" r="9" fill="#EF4444"/>
  <circle cx="88" cy="60" r="9" fill="#FACC15"/>
  <circle cx="114" cy="66" r="9" fill="#22C55E"/>
  <circle cx="62" cy="96" r="9" fill="#3B82F6"/>
  <circle cx="84" cy="112" r="9" fill="#A855F7"/>
  <!-- Paintbrush angled beside palette -->
  <path d="M132 126 L152 54 L160 56 L140 128 Z" fill="#F59E0B" stroke="#451A03" stroke-width="2"/>
  <path d="M150 56 C152 38, 165 36, 164 58 Z" fill="#EF4444" stroke="#451A03" stroke-width="2"/>
  <!-- Pinned white drawing paper with colourful rainbow & clouds -->
  <rect x="166" y="34" width="112" height="100" rx="8" fill="#FFFFFF" stroke="#E2E8F0" stroke-width="2.5"/>
  <circle cx="222" cy="34" r="4" fill="#EF4444"/>
  <path d="M180 106 A42 42 0 0 1 264 106" fill="none" stroke="#EF4444" stroke-width="7"/>
  <path d="M187 106 A35 35 0 0 1 257 106" fill="none" stroke="#F97316" stroke-width="7"/>
  <path d="M194 106 A28 28 0 0 1 250 106" fill="none" stroke="#FACC15" stroke-width="7"/>
  <path d="M201 106 A21 21 0 0 1 243 106" fill="none" stroke="#22C55E" stroke-width="7"/>
  <path d="M208 106 A14 14 0 0 1 236 106" fill="none" stroke="#3B82F6" stroke-width="7"/>
  <ellipse cx="188" cy="110" rx="14" ry="9" fill="#E0F2FE" stroke="#60A5FA" stroke-width="2"/>
  <ellipse cx="254" cy="110" rx="14" ry="9" fill="#E0F2FE" stroke="#60A5FA" stroke-width="2"/>
</svg>
`);

const DINO_BERET_THUMBSUP_URI = svgToDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" width="160" height="170" viewBox="0 0 160 170">
  <!-- Orange spikes matching DinoSpeak mascot -->
  <polygon points="56,36 42,24 58,52" fill="#F97316" stroke="#166534" stroke-width="2"/>
  <polygon points="44,72 28,64 46,88" fill="#F97316" stroke="#166534" stroke-width="2"/>
  <polygon points="42,104 24,102 44,118" fill="#FACC15" stroke="#166534" stroke-width="2"/>
  <!-- Green cute dino body & tail -->
  <path d="M40 124 C22 126, 20 144, 46 146 L52 152 L74 152 L76 144 L92 144 L94 152 L114 152 L114 134 C118 110, 108 94, 96 86 C116 82, 126 66, 122 46 C118 28, 86 22, 62 34 C44 44, 42 74, 48 96 C44 106, 42 114, 40 124 Z" fill="#4ADE80" stroke="#14532D" stroke-width="3.5" stroke-linejoin="round"/>
  <!-- Yellow belly patch -->
  <ellipse cx="82" cy="118" rx="18" ry="22" fill="#FEF08A" stroke="#16A34A" stroke-width="2"/>
  <!-- Red artist beret -->
  <path d="M48 38 C46 14, 96 8, 120 26 C128 34, 114 44, 84 42 C64 41, 52 42, 48 38 Z" fill="#EF4444" stroke="#7F1D1D" stroke-width="3"/>
  <path d="M84 12 L88 4" stroke="#7F1D1D" stroke-width="4" stroke-linecap="round"/>
  <!-- Expressive original DinoSpeak eyes & smile -->
  <circle cx="72" cy="54" r="9" fill="#0F172A"/>
  <circle cx="70" cy="51" r="3.2" fill="#FFFFFF"/>
  <circle cx="102" cy="54" r="9" fill="#0F172A"/>
  <circle cx="100" cy="51" r="3.2" fill="#FFFFFF"/>
  <path d="M76 70 Q90 82 104 70" fill="none" stroke="#14532D" stroke-width="3.5" stroke-linecap="round"/>
  <!-- Thumbs-up paw -->
  <path d="M112 96 L128 96 L128 80 C128 74, 136 74, 136 82 L136 98 L142 102 C145 108, 140 116, 132 116 L112 116 Z" fill="#4ADE80" stroke="#14532D" stroke-width="3" stroke-linejoin="round"/>
</svg>
`);

const TRIPOD_RAINBOW_EASEL_URI = svgToDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" width="160" height="170" viewBox="0 0 160 170">
  <!-- Standing wooden easel legs -->
  <line x1="80" y1="8" x2="36" y2="162" stroke="#78350F" stroke-width="10" stroke-linecap="round"/>
  <line x1="80" y1="8" x2="124" y2="162" stroke="#78350F" stroke-width="10" stroke-linecap="round"/>
  <line x1="80" y1="12" x2="80" y2="156" stroke="#92400E" stroke-width="9" stroke-linecap="round"/>
  <!-- Bottom ledge tray -->
  <rect x="20" y="114" width="120" height="12" rx="5" fill="#B45309" stroke="#451A03" stroke-width="2.5"/>
  <!-- Framed crisp white canvas -->
  <rect x="26" y="24" width="108" height="90" rx="8" fill="#FFFFFF" stroke="#92400E" stroke-width="4.5"/>
  <!-- Rainbow + Clouds matching reference easel -->
  <path d="M40 86 A40 40 0 0 1 120 86" fill="none" stroke="#EF4444" stroke-width="7"/>
  <path d="M47 86 A33 33 0 0 1 113 86" fill="none" stroke="#F97316" stroke-width="7"/>
  <path d="M54 86 A26 26 0 0 1 106 86" fill="none" stroke="#FACC15" stroke-width="7"/>
  <path d="M61 86 A19 19 0 0 1 99 86" fill="none" stroke="#22C55E" stroke-width="7"/>
  <path d="M68 86 A12 12 0 0 1 92 86" fill="none" stroke="#3B82F6" stroke-width="7"/>
  <ellipse cx="46" cy="90" rx="15" ry="10" fill="#E0F2FE" stroke="#60A5FA" stroke-width="2"/>
  <ellipse cx="114" cy="90" rx="15" ry="10" fill="#E0F2FE" stroke="#60A5FA" stroke-width="2"/>
</svg>
`);

export function DrawingEaselArtwork({ width = 152, height = 84 }: { width?: number; height?: number }) {
  return <Image source={{ uri: DRAWING_EASEL_BOARD_URI }} style={{ width, height }} resizeMode="contain" />;
}

export function TripodRainbowEaselArtwork({ width = 94, height = 98 }: { width?: number; height?: number }) {
  return <Image source={{ uri: TRIPOD_RAINBOW_EASEL_URI }} style={{ width, height }} resizeMode="contain" />;
}

export function DinoBeretMascot({ size = 86 }: { size?: number }) {
  return <Image source={{ uri: DINO_BERET_THUMBSUP_URI }} style={{ width: size, height: Math.round(size * 1.05) }} resizeMode="contain" />;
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
  woodOuterCol: {
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    maxWidth: '100%',
    gap: 6,
  },
  woodWrap: {
    position: 'relative',
    width: '100%',
    minHeight: 78,
    paddingHorizontal: 26,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    maxWidth: 460,
  },
  woodWrapCompact: {
    minHeight: 64,
    paddingHorizontal: 20,
    paddingVertical: 11,
    width: '100%',
  },
  woodSubBoardWrap: {
    position: 'relative',
    minHeight: 44,
    paddingHorizontal: 24,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    minWidth: 220,
    maxWidth: '96%',
  },
  woodSubBoardWrapCompact: {
    minHeight: 38,
    paddingHorizontal: 18,
    paddingVertical: 6,
    minWidth: 180,
  },
  woodSubBoardInner: {
    zIndex: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  woodSubBoardTxt: {
    fontSize: 16.5,
    fontWeight: '900',
    color: '#FEF3C7',
    textShadowColor: '#451A03',
    textShadowOffset: { width: 0, height: 1.5 },
    textShadowRadius: 2,
    textAlign: 'center',
  },
  woodSubBoardTxtCompact: {
    fontSize: 14,
  },
  hangWrap: {
    alignItems: 'center',
    justifyContent: 'flex-start',
  },
  hangRope: {
    width: 3,
    height: 18,
    backgroundColor: '#92400E',
    borderRadius: 2,
  },
  hangPlank: {
    position: 'relative',
    minWidth: 84,
    minHeight: 36,
    paddingHorizontal: 14,
    paddingVertical: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hangPlankCompact: {
    minWidth: 72,
    minHeight: 32,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  hangTxt: {
    zIndex: 2,
    fontSize: 14,
    fontWeight: '900',
    color: '#FEF3C7',
    textShadowColor: '#451A03',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  hangTxtCompact: {
    fontSize: 12.5,
  },
  woodTopBadgePill: {
    zIndex: 4,
    backgroundColor: '#9A5924',
    borderWidth: 2,
    borderColor: '#582C0B',
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 3,
    elevation: 2,
  },
  woodTopBadgeTxt: {
    fontSize: 12,
    fontWeight: '900',
    color: '#FEF3C7',
  },
  woodBgImg: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    height: '100%',
  },
  woodTextCenter: {
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
    width: '100%',
  },
  woodTitleTxt: {
    fontSize: 25,
    lineHeight: 30,
    fontWeight: '900',
    color: '#FDE047',
    textShadowColor: '#451A03',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 3,
    letterSpacing: 0.3,
    textAlign: 'center',
  },
  woodTitleTxtCompact: {
    fontSize: 20,
    lineHeight: 24,
  },
  woodTitleTxtLongCompact: {
    fontSize: 17.5,
    lineHeight: 22,
  },
  woodSubRibbon: {
    backgroundColor: '#FEF9E7',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderWidth: 1.5,
    borderColor: '#CA8A04',
    maxWidth: '100%',
    shadowColor: '#14532D',
    shadowOpacity: 0.1,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
  },
  woodSubTxt: {
    fontSize: 11.5,
    lineHeight: 15,
    fontWeight: '900',
    color: '#713F12',
    textAlign: 'center',
  },
});
