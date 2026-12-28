/// <reference path="../assets.d.ts" />
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Image, Platform, StyleSheet, Text, View } from 'react-native';
import { useLanguage } from '../theme/LanguageContext';
import { EquippedAccessory } from '../theme/StudentAuthContext';
import { radii, spacing } from '../theme/tokens';
import {
  AccessoryFitConfig,
  AccessoryGraphicSpec,
  getAccessorySlot,
  getAccessoryThumbnailUri,
  getWearableLayerUris,
  resolveAccessoryImageUrl,
} from '../utils/dinoGarmentArtwork';
import {
  ArticulatedWearableParts,
  getArticulatedWearableParts,
  getShopThumbSource,
  LEO_RIG_ASSETS,
} from '../utils/shopAssetManifest';

export type DinoMood =
  | 'idle'
  | 'happy'
  | 'celebrating'
  | 'encouraging'
  | 'thinking'
  | 'listening'
  | 'waving'
  | 'speaking';

export type DinoMotion = 'idle' | 'walking' | 'jumping' | 'waving';

export type DinoReactionTrigger = 'tryon' | 'purchase' | 'equip' | 'celebrate';

export interface TalkingDinoAvatarProps {
  message?: string;
  tamilMessage?: string;
  autoSpeak?: boolean;
  mood?: DinoMood;
  motion?: DinoMotion;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl';
  accessories?: EquippedAccessory[];
  apiUrl?: string;
  celebrateKey?: number;
  reactionTrigger?: DinoReactionTrigger;
  paused?: boolean;
  showControls?: boolean;
  showSpeechBubble?: boolean;
  speechRate?: number;
}

const CUSTOM_IMAGE_SLOT_ANCHORS: Record<
  string,
  { leftPct: number; topPct: number; widthPct: number; heightPct: number }
> = {
  head_top: { leftPct: 24, topPct: 4, widthPct: 40, heightPct: 24 },
  eyes: { leftPct: 22, topPct: 30, widthPct: 36, heightPct: 12 },
  ears: { leftPct: 20, topPct: 16, widthPct: 44, heightPct: 26 },
  neck: { leftPct: 28, topPct: 52, widthPct: 28, heightPct: 16 },
  torso: { leftPct: 21, topPct: 54, widthPct: 40, heightPct: 28 },
  back: { leftPct: 54, topPct: 50, widthPct: 24, heightPct: 26 },
  feet: { leftPct: 22, topPct: 86, widthPct: 42, heightPct: 13 },
  hand: { leftPct: 10, topPct: 60, widthPct: 18, heightPct: 20 },
};

const SLOT_Z_INDEX: Record<string, number> = {
  feet: 2,
  torso: 3,
  neck: 5,
  hand: 4,
  eyes: 6,
  head_top: 8,
  ears: 7,
};

function pivotTransform(
  avatarW: number,
  avatarH: number,
  nx: number,
  ny: number,
  ops: any[]
) {
  const dx = (nx - 0.5) * avatarW;
  const dy = (ny - 0.5) * avatarH;
  return [
    { translateX: dx },
    { translateY: dy },
    ...ops,
    { translateX: -dx },
    { translateY: -dy },
  ];
}

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined' || !window.matchMedia) {
      return;
    }
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduced(Boolean(mq.matches));
    const onChange = (e: MediaQueryListEvent) => setReduced(Boolean(e.matches));
    if (mq.addEventListener) {
      mq.addEventListener('change', onChange);
      return () => mq.removeEventListener('change', onChange);
    }
    return undefined;
  }, []);
  return reduced;
}

export function DinoAccessoryThumbnail({
  item,
  apiUrl = '',
  size = 54,
}: {
  item: AccessoryGraphicSpec;
  apiUrl?: string;
  size?: number;
}) {
  const customUri = resolveAccessoryImageUrl(apiUrl, item.image_url);
  const bundledThumb = !customUri ? getShopThumbSource(item) : null;
  const fallbackUri = !customUri && !bundledThumb ? getAccessoryThumbnailUri(item) : null;
  return (
    <Image
      source={customUri ? { uri: customUri } : bundledThumb ?? { uri: fallbackUri! }}
      style={{ width: size, height: size }}
      resizeMode="contain"
      accessibilityLabel={item.code || item.category}
    />
  );
}

interface ResolvedLayer {
  slot: string;
  acc: EquippedAccessory;
  customUri: string | null;
  parts: ArticulatedWearableParts;
  backUri: string | null;
  frontUri: string | null;
  zIndex: number;
  transform: any[];
}

/**
 * Articulated 7-bone Leo character rig with independent eye gaze, natural varied blinking,
 * gentle idle sway/weight-shift, joyful purchase & try-on hops, and bone-attached 3D clothing
 * across all portals without voice or mouth lip-sync.
 */
export function TalkingDinoAvatar({
  message = "Hi! I'm Leo, your DinoSpeak AI Learning Buddy!",
  tamilMessage,
  mood = 'idle',
  motion = 'idle',
  size = 'md',
  accessories = [],
  apiUrl = '',
  celebrateKey = 0,
  reactionTrigger,
  paused = false,
  showSpeechBubble = false,
}: TalkingDinoAvatarProps) {
  const { isTamil } = useLanguage();
  const displayBubbleText = isTamil && tamilMessage ? tamilMessage : message;
  const prefersReducedMotion = usePrefersReducedMotion();
  const animationsPaused = paused || prefersReducedMotion;

  const avatarW =
    size === 'xs'
      ? 62
      : size === 'sm'
        ? 70
        : size === 'lg'
          ? 128
          : size === 'xl'
            ? 244
            : size === '2xl'
              ? 278
              : 96;
  const avatarH = Math.round(avatarW * 1.15);

  // Articulated rig animation channels
  const breathVal = useRef(new Animated.Value(0)).current;
  const swayVal = useRef(new Animated.Value(0)).current;
  const tailVal = useRef(new Animated.Value(0)).current;
  const headTiltVal = useRef(new Animated.Value(0)).current;
  const gazeXVal = useRef(new Animated.Value(0)).current;
  const gazeYVal = useRef(new Animated.Value(0)).current;
  const waveVal = useRef(new Animated.Value(0)).current;
  const jumpYVal = useRef(new Animated.Value(0)).current;
  const bounceScaleVal = useRef(new Animated.Value(1)).current;
  const sparkleVal = useRef(new Animated.Value(0)).current;
  const blinkProgVal = useRef(new Animated.Value(0)).current;
  const [happySquint, setHappySquint] = useState(false);

  // Continuous natural idle breathing + body weight-shift + gentle tail wag (zero mechanical ticking)
  useEffect(() => {
    if (animationsPaused) {
      breathVal.setValue(0.35);
      swayVal.setValue(0);
      tailVal.setValue(0);
      return;
    }
    const breathLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(breathVal, {
          toValue: 1,
          duration: 1550,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: false,
        }),
        Animated.timing(breathVal, {
          toValue: 0,
          duration: 1550,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: false,
        }),
      ])
    );
    const swayLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(swayVal, {
          toValue: 1,
          duration: 2400,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: false,
        }),
        Animated.timing(swayVal, {
          toValue: -1,
          duration: 2600,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: false,
        }),
        Animated.timing(swayVal, {
          toValue: 0,
          duration: 1700,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: false,
        }),
      ])
    );
    const tailLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(tailVal, {
          toValue: 1,
          duration: 1150,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: false,
        }),
        Animated.timing(tailVal, {
          toValue: -1,
          duration: 1250,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: false,
        }),
      ])
    );

    breathLoop.start();
    swayLoop.start();
    tailLoop.start();
    return () => {
      breathLoop.stop();
      swayLoop.stop();
      tailLoop.stop();
    };
  }, [animationsPaused, breathVal, swayVal, tailVal]);

  // Organic varied blinking (random 2.8s-4.7s pauses + occasional natural double blink)
  useEffect(() => {
    if (animationsPaused) {
      blinkProgVal.setValue(0);
      return;
    }
    let alive = true;
    let timerId: ReturnType<typeof setTimeout> | null = null;

    const triggerSingleBlink = (thenDouble: boolean) => {
      Animated.sequence([
        Animated.timing(blinkProgVal, {
          toValue: 1,
          duration: 68,
          easing: Easing.out(Easing.quad),
          useNativeDriver: false,
        }),
        Animated.timing(blinkProgVal, {
          toValue: 0,
          duration: 92,
          easing: Easing.in(Easing.quad),
          useNativeDriver: false,
        }),
        ...(thenDouble
          ? [
              Animated.delay(110),
              Animated.timing(blinkProgVal, {
                toValue: 1,
                duration: 64,
                easing: Easing.out(Easing.quad),
                useNativeDriver: false,
              }),
              Animated.timing(blinkProgVal, {
                toValue: 0,
                duration: 90,
                easing: Easing.in(Easing.quad),
                useNativeDriver: false,
              }),
            ]
          : []),
      ]).start(() => {
        if (alive) scheduleNextBlink();
      });
    };

    const scheduleNextBlink = () => {
      const waitMs = 2600 + Math.floor(Math.random() * 2100);
      const isDouble = Math.random() < 0.24;
      timerId = setTimeout(() => {
        if (alive) triggerSingleBlink(isDouble);
      }, waitMs);
    };

    scheduleNextBlink();
    return () => {
      alive = false;
      if (timerId) clearTimeout(timerId);
    };
  }, [animationsPaused, blinkProgVal]);

  // Curious head tilts, eye glances & relaxed periodic wave gesture loop
  useEffect(() => {
    if (animationsPaused) {
      headTiltVal.setValue(0);
      gazeXVal.setValue(0);
      gazeYVal.setValue(0);
      if (motion !== 'waving' && mood !== 'waving') waveVal.setValue(0);
      return;
    }

    const curiosityLoop = Animated.loop(
      Animated.sequence([
        Animated.delay(1500),
        Animated.parallel([
          Animated.timing(gazeXVal, { toValue: -1, duration: 520, easing: Easing.inOut(Easing.sin), useNativeDriver: false }),
          Animated.timing(gazeYVal, { toValue: -0.5, duration: 520, easing: Easing.inOut(Easing.sin), useNativeDriver: false }),
          Animated.timing(headTiltVal, { toValue: -0.75, duration: 700, easing: Easing.inOut(Easing.sin), useNativeDriver: false }),
        ]),
        Animated.delay(1100),
        Animated.parallel([
          Animated.timing(gazeXVal, { toValue: 1, duration: 600, easing: Easing.inOut(Easing.sin), useNativeDriver: false }),
          Animated.timing(gazeYVal, { toValue: 0.2, duration: 600, easing: Easing.inOut(Easing.sin), useNativeDriver: false }),
          Animated.timing(headTiltVal, { toValue: 0.85, duration: 760, easing: Easing.inOut(Easing.sin), useNativeDriver: false }),
        ]),
        Animated.delay(1200),
        Animated.parallel([
          Animated.timing(gazeXVal, { toValue: 0, duration: 500, easing: Easing.inOut(Easing.sin), useNativeDriver: false }),
          Animated.timing(gazeYVal, { toValue: 0, duration: 500, easing: Easing.inOut(Easing.sin), useNativeDriver: false }),
          Animated.timing(headTiltVal, { toValue: 0, duration: 640, easing: Easing.inOut(Easing.sin), useNativeDriver: false }),
        ]),
        Animated.delay(1900),
      ])
    );
    curiosityLoop.start();

    let waveTimer: ReturnType<typeof setInterval> | null = null;
    if (motion === 'waving' || mood === 'waving') {
      const activeWave = Animated.loop(
        Animated.sequence([
          Animated.timing(waveVal, { toValue: 1, duration: 320, easing: Easing.inOut(Easing.sin), useNativeDriver: false }),
          Animated.timing(waveVal, { toValue: 0.55, duration: 280, easing: Easing.inOut(Easing.sin), useNativeDriver: false }),
          Animated.timing(waveVal, { toValue: 1, duration: 280, easing: Easing.inOut(Easing.sin), useNativeDriver: false }),
          Animated.timing(waveVal, { toValue: 0, duration: 480, easing: Easing.inOut(Easing.quad), useNativeDriver: false }),
          Animated.delay(1400),
        ])
      );
      activeWave.start();
      return () => {
        curiosityLoop.stop();
        activeWave.stop();
      };
    }

    // Friendly periodic mini-wave in idle (~every 8.5s)
    waveTimer = setInterval(() => {
      Animated.sequence([
        Animated.timing(waveVal, { toValue: 0.85, duration: 290, easing: Easing.out(Easing.quad), useNativeDriver: false }),
        Animated.timing(waveVal, { toValue: 0.45, duration: 240, easing: Easing.inOut(Easing.sin), useNativeDriver: false }),
        Animated.timing(waveVal, { toValue: 0.85, duration: 240, easing: Easing.inOut(Easing.sin), useNativeDriver: false }),
        Animated.timing(waveVal, { toValue: 0, duration: 420, easing: Easing.inOut(Easing.quad), useNativeDriver: false }),
      ]).start();
    }, 8500);

    return () => {
      curiosityLoop.stop();
      if (waveTimer) clearInterval(waveTimer);
    };
  }, [animationsPaused, motion, mood, gazeXVal, gazeYVal, headTiltVal, waveVal]);

  // Joyful purchase jump, excited try-on hop, & showcase equip pose
  const accSignature = useMemo(
    () => accessories.map((a) => `${a.code}:${a.visual_key}`).join('|'),
    [accessories]
  );
  const firstRenderRef = useRef(true);
  useEffect(() => {
    const isInitialMount = firstRenderRef.current && celebrateKey === 0 && mood !== 'celebrating' && motion !== 'jumping';
    firstRenderRef.current = false;
    if (isInitialMount || prefersReducedMotion) return;

    const isBigCelebrate =
      reactionTrigger === 'purchase' ||
      reactionTrigger === 'celebrate' ||
      mood === 'celebrating' ||
      motion === 'jumping';

    setHappySquint(true);
    const squintTimeout = setTimeout(() => setHappySquint(false), isBigCelebrate ? 920 : 540);

    sparkleVal.setValue(1);
    const jumpArc = isBigCelebrate ? -Math.max(10, Math.round(avatarH * 0.085)) : -Math.max(5, Math.round(avatarH * 0.04));

    Animated.parallel([
      Animated.sequence([
        Animated.timing(jumpYVal, {
          toValue: jumpArc,
          duration: isBigCelebrate ? 185 : 140,
          easing: Easing.out(Easing.quad),
          useNativeDriver: false,
        }),
        Animated.spring(jumpYVal, {
          toValue: 0,
          friction: 5,
          tension: 120,
          useNativeDriver: false,
        }),
      ]),
      Animated.sequence([
        Animated.timing(bounceScaleVal, {
          toValue: isBigCelebrate ? 1.08 : 1.045,
          duration: 160,
          easing: Easing.out(Easing.quad),
          useNativeDriver: false,
        }),
        Animated.spring(bounceScaleVal, {
          toValue: 1,
          friction: 5,
          tension: 100,
          useNativeDriver: false,
        }),
      ]),
      Animated.sequence([
        Animated.timing(waveVal, {
          toValue: isBigCelebrate ? 1.05 : 0.78,
          duration: 210,
          easing: Easing.out(Easing.quad),
          useNativeDriver: false,
        }),
        Animated.timing(waveVal, {
          toValue: 0.4,
          duration: 180,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: false,
        }),
        Animated.timing(waveVal, {
          toValue: isBigCelebrate ? 1.0 : 0.72,
          duration: 190,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: false,
        }),
        Animated.timing(waveVal, {
          toValue: 0,
          duration: 360,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: false,
        }),
      ]),
      Animated.timing(sparkleVal, {
        toValue: 0,
        duration: isBigCelebrate ? 960 : 720,
        easing: Easing.out(Easing.quad),
        useNativeDriver: false,
      }),
    ]).start();

    return () => clearTimeout(squintTimeout);
  }, [accSignature, celebrateKey, reactionTrigger, mood, motion, prefersReducedMotion, avatarH, jumpYVal, bounceScaleVal, waveVal, sparkleVal]);

  // Deduplicate compatible clothing slots (at most one active item per anatomical slot)
  const resolvedLayers = useMemo<ResolvedLayer[]>(() => {
    const bySlot = new Map<string, EquippedAccessory>();
    for (const acc of accessories) {
      const slot = String((acc.fit_config as AccessoryFitConfig | undefined)?.slot || getAccessorySlot(acc.category));
      bySlot.set(slot, acc);
    }
    return Array.from(bySlot.entries()).map(([slot, acc]) => {
      const fit = (acc.fit_config || {}) as AccessoryFitConfig;
      const offsetX = Number(fit.offsetX || 0) * (avatarW / 240);
      const offsetY = Number(fit.offsetY || 0) * (avatarH / 276);
      const scale = Math.max(0.5, Math.min(1.6, Number(fit.scale || 1)));
      const rotateDeg = Number(fit.rotateDeg || 0);
      const customUri = resolveAccessoryImageUrl(apiUrl, acc.image_url);
      const parts = !customUri
        ? getArticulatedWearableParts({
            code: acc.code,
            category: acc.category,
            visual_key: acc.visual_key,
          })
        : {
            backSource: null,
            frontSource: null,
            torsoSource: null,
            sleeveLSource: null,
            sleeveRSource: null,
            shoeLSource: null,
            shoeRSource: null,
          };
      const hasBundledArt = Boolean(
        parts.frontSource || parts.backSource || parts.torsoSource || parts.shoeLSource
      );
      const svgPair =
        customUri || hasBundledArt
          ? { backUri: null, frontUri: null }
          : getWearableLayerUris({
              code: acc.code,
              category: acc.category,
              visual_key: acc.visual_key,
              color_hex: acc.color_hex,
              fit_config: acc.fit_config,
            });
      return {
        slot,
        acc,
        customUri,
        parts,
        backUri: svgPair.backUri,
        frontUri: svgPair.frontUri,
        zIndex: SLOT_Z_INDEX[slot] ?? 5,
        transform: [
          { translateX: offsetX },
          { translateY: offsetY },
          { scale },
          ...(rotateDeg ? [{ rotate: `${rotateDeg}deg` }] : []),
        ],
      };
    });
  }, [accessories, apiUrl, avatarW, avatarH]);

  const headLayers = useMemo(
    () => resolvedLayers.filter((l) => l.slot === 'head_top' || l.slot === 'eyes' || l.slot === 'ears'),
    [resolvedLayers]
  );
  const backLayers = useMemo(
    () => resolvedLayers.filter((l) => l.parts.backSource || l.backUri),
    [resolvedLayers]
  );
  const feetLayers = useMemo(() => resolvedLayers.filter((l) => l.slot === 'feet'), [resolvedLayers]);
  const torsoAndNeckLayers = useMemo(
    () => resolvedLayers.filter((l) => l.slot === 'torso' || l.slot === 'neck'),
    [resolvedLayers]
  );
  const handLayers = useMemo(() => resolvedLayers.filter((l) => l.slot === 'hand'), [resolvedLayers]);

  // Kinematic bone transforms anchored to real Leo socket coordinates
  const stageTranslateX = swayVal.interpolate({
    inputRange: [-1, 1],
    outputRange: [-avatarW * 0.011, avatarW * 0.011],
  });
  const torsoSwayDeg = swayVal.interpolate({
    inputRange: [-1, 1],
    outputRange: ['-1.5deg', '1.5deg'],
  });
  const torsoBreathScaleY = breathVal.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.022],
  });
  const torsoBreathScaleX = breathVal.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.012],
  });
  const tailWagDeg = tailVal.interpolate({
    inputRange: [-1, 1],
    outputRange: ['-6deg', '8deg'],
  });
  const legLScaleY = swayVal.interpolate({
    inputRange: [-1, 0, 1],
    outputRange: [0.985, 1, 1.012],
  });
  const legRScaleY = swayVal.interpolate({
    inputRange: [-1, 0, 1],
    outputRange: [1.012, 1, 0.985],
  });
  // Arm L waves counterclockwise upward (`-42deg`) + swings slightly while breathing
  const armLRotateDeg = Animated.add(
    waveVal.interpolate({ inputRange: [0, 1], outputRange: [0, -44] }),
    Animated.add(
      breathVal.interpolate({ inputRange: [0, 1], outputRange: [0, -4.5] }),
      swayVal.interpolate({ inputRange: [-1, 1], outputRange: [-3, 3] })
    )
  ).interpolate({
    inputRange: [-54, 10],
    outputRange: ['-54deg', '10deg'],
  });
  const armRRotateDeg = Animated.add(
    waveVal.interpolate({ inputRange: [0, 1], outputRange: [0, 12] }),
    Animated.add(
      breathVal.interpolate({ inputRange: [0, 1], outputRange: [0, 4] }),
      swayVal.interpolate({ inputRange: [-1, 1], outputRange: [-2.5, 2.5] })
    )
  ).interpolate({
    inputRange: [-10, 24],
    outputRange: ['-10deg', '24deg'],
  });
  const headRotateDeg = Animated.add(
    headTiltVal.interpolate({ inputRange: [-1, 1], outputRange: [-4.2, 4.2] }),
    swayVal.interpolate({ inputRange: [-1, 1], outputRange: [1.2, -1.2] })
  ).interpolate({
    inputRange: [-8, 8],
    outputRange: ['-8deg', '8deg'],
  });
  const headTranslateY = breathVal.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -avatarH * 0.008],
  });

  const irisShiftX = gazeXVal.interpolate({
    inputRange: [-1, 1],
    outputRange: [-avatarW * 0.015, avatarW * 0.015],
  });
  const irisShiftY = gazeYVal.interpolate({
    inputRange: [-1, 1],
    outputRange: [-avatarH * 0.008, avatarH * 0.008],
  });

  const renderSlotCustomOrFallback = (l: ResolvedLayer, overrideSource?: number | null) => {
    if (l.customUri) {
      const box = CUSTOM_IMAGE_SLOT_ANCHORS[l.slot] || CUSTOM_IMAGE_SLOT_ANCHORS.hand;
      return (
        <Image
          key={`custom-${l.acc.code}`}
          source={{ uri: l.customUri }}
          style={{
            position: 'absolute',
            left: `${box.leftPct}%`,
            top: `${box.topPct}%`,
            width: `${box.widthPct}%`,
            height: `${box.heightPct}%`,
            zIndex: l.zIndex,
            transform: l.transform,
          }}
          resizeMode="contain"
        />
      );
    }
    const chosenSource = overrideSource ?? l.parts.frontSource;
    if (chosenSource) {
      return (
        <Image
          key={`raster-${l.acc.code}-${l.slot}`}
          source={chosenSource}
          style={[
            styles.fullOverlay,
            { width: avatarW, height: avatarH, zIndex: l.zIndex, transform: l.transform },
          ]}
          resizeMode="contain"
        />
      );
    }
    if (l.frontUri) {
      return (
        <Image
          key={`svg-${l.acc.code}-${l.slot}`}
          source={{ uri: l.frontUri }}
          style={[
            styles.fullOverlay,
            { width: avatarW, height: avatarH, zIndex: l.zIndex, transform: l.transform },
          ]}
          resizeMode="contain"
        />
      );
    }
    return null;
  };

  return (
    <View style={styles.wrapper}>
      <Animated.View
        style={[
          styles.avatarStage,
          {
            width: avatarW,
            height: avatarH,
            transform: [
              { translateX: stageTranslateX },
              { translateY: jumpYVal },
              { scale: bounceScaleVal },
            ],
          },
        ]}
        accessibilityLabel="Leo the DinoSpeak Mascot"
      >
        {/* BONE 0: Back-worn items attached inside Torso sway (Backpack main pack, Cape drape) */}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.boneLayer,
            {
              width: avatarW,
              height: avatarH,
              zIndex: 0,
              transform: pivotTransform(avatarW, avatarH, 0.4, 0.783, [
                { rotate: torsoSwayDeg },
                { scaleX: torsoBreathScaleX },
                { scaleY: torsoBreathScaleY },
              ]),
            },
          ]}
        >
          {backLayers.map((l) => (
            <Image
              key={`back-${l.acc.code}`}
              source={l.parts.backSource ?? { uri: l.backUri! }}
              style={[styles.fullOverlay, { width: avatarW, height: avatarH, zIndex: 0, transform: l.transform }]}
              resizeMode="contain"
            />
          ))}
        </Animated.View>

        {/* BONE 1: Articulated Tail (wagging naturally behind hips) */}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.boneLayer,
            {
              width: avatarW,
              height: avatarH,
              zIndex: 1,
              transform: pivotTransform(avatarW, avatarH, 0.5975, 0.824, [{ rotate: tailWagDeg }]),
            },
          ]}
        >
          <Image source={LEO_RIG_ASSETS.tail} style={[styles.fullOverlay, { width: avatarW, height: avatarH }]} resizeMode="contain" />
        </Animated.View>

        {/* BONE 2A: Articulated Left Leg + Left Shoe */}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.boneLayer,
            {
              width: avatarW,
              height: avatarH,
              zIndex: 2,
              transform: pivotTransform(avatarW, avatarH, 0.3225, 0.826, [{ scaleY: legLScaleY }]),
            },
          ]}
        >
          <Image source={LEO_RIG_ASSETS.legL} style={[styles.fullOverlay, { width: avatarW, height: avatarH, zIndex: 1 }]} resizeMode="contain" />
          {feetLayers.map((l) => renderSlotCustomOrFallback(l, l.parts.shoeLSource ?? l.parts.frontSource))}
        </Animated.View>

        {/* BONE 2B: Articulated Right Leg + Right Shoe */}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.boneLayer,
            {
              width: avatarW,
              height: avatarH,
              zIndex: 2,
              transform: pivotTransform(avatarW, avatarH, 0.5325, 0.826, [{ scaleY: legRScaleY }]),
            },
          ]}
        >
          <Image source={LEO_RIG_ASSETS.legR} style={[styles.fullOverlay, { width: avatarW, height: avatarH, zIndex: 1 }]} resizeMode="contain" />
          {feetLayers.map((l) =>
            l.parts.shoeRSource ? (
              <Image
                key={`shoeR-${l.acc.code}`}
                source={l.parts.shoeRSource}
                style={[styles.fullOverlay, { width: avatarW, height: avatarH, zIndex: 2, transform: l.transform }]}
                resizeMode="contain"
              />
            ) : null
          )}
        </Animated.View>

        {/* BONE 3: Articulated Left Arm + Left Sleeve + Magic Pencil (waves seamlessly from shoulder socket) */}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.boneLayer,
            {
              width: avatarW,
              height: avatarH,
              zIndex: 3,
              transform: pivotTransform(avatarW, avatarH, 0.2675, 0.565, [{ rotate: armLRotateDeg }]),
            },
          ]}
        >
          <Image source={LEO_RIG_ASSETS.armL} style={[styles.fullOverlay, { width: avatarW, height: avatarH, zIndex: 1 }]} resizeMode="contain" />
          {torsoAndNeckLayers.map((l) =>
            l.parts.sleeveLSource ? (
              <Image
                key={`sleeveL-${l.acc.code}`}
                source={l.parts.sleeveLSource}
                style={[styles.fullOverlay, { width: avatarW, height: avatarH, zIndex: 3, transform: l.transform }]}
                resizeMode="contain"
              />
            ) : null
          )}
          {handLayers.map((l) => renderSlotCustomOrFallback(l))}
        </Animated.View>

        {/* BONE 4: Articulated Torso + Fitted Garment Core + Backpack Straps + Neckwear */}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.boneLayer,
            {
              width: avatarW,
              height: avatarH,
              zIndex: 4,
              transform: pivotTransform(avatarW, avatarH, 0.4, 0.783, [
                { rotate: torsoSwayDeg },
                { scaleX: torsoBreathScaleX },
                { scaleY: torsoBreathScaleY },
              ]),
            },
          ]}
        >
          <Image source={LEO_RIG_ASSETS.torso} style={[styles.fullOverlay, { width: avatarW, height: avatarH, zIndex: 1 }]} resizeMode="contain" />
          {torsoAndNeckLayers.map((l) => renderSlotCustomOrFallback(l, l.parts.torsoSource ?? l.parts.frontSource))}
        </Animated.View>

        {/* BONE 5: Articulated Right Arm + Right Sleeve (moves cleanly over right belly flank) */}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.boneLayer,
            {
              width: avatarW,
              height: avatarH,
              zIndex: 5,
              transform: pivotTransform(avatarW, avatarH, 0.545, 0.567, [{ rotate: armRRotateDeg }]),
            },
          ]}
        >
          <Image source={LEO_RIG_ASSETS.armR} style={[styles.fullOverlay, { width: avatarW, height: avatarH, zIndex: 1 }]} resizeMode="contain" />
          {torsoAndNeckLayers.map((l) =>
            l.parts.sleeveRSource ? (
              <Image
                key={`sleeveR-${l.acc.code}`}
                source={l.parts.sleeveRSource}
                style={[styles.fullOverlay, { width: avatarW, height: avatarH, zIndex: 3, transform: l.transform }]}
                resizeMode="contain"
              />
            ) : null
          )}
        </Animated.View>

        {/* BONE 6: Articulated Head + Moving Eyes/Irises + Organic Blink Lids + Glasses + Headphones + Hats */}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.boneLayer,
            {
              width: avatarW,
              height: avatarH,
              zIndex: 6,
              transform: pivotTransform(avatarW, avatarH, 0.41875, 0.527, [
                { translateY: headTranslateY },
                { rotate: headRotateDeg },
              ]),
            },
          ]}
        >
          <Image source={LEO_RIG_ASSETS.head} style={[styles.fullOverlay, { width: avatarW, height: avatarH, zIndex: 1 }]} resizeMode="contain" />

          {/* Living eyes glancing gently left / center / right inside sclera sockets */}
          <Animated.Image
            source={LEO_RIG_ASSETS.irisL}
            style={{
              position: 'absolute',
              left: avatarW * (195 / 800),
              top: avatarH * (291 / 920),
              width: avatarW * (60 / 800),
              height: avatarH * (68 / 920),
              zIndex: 2,
              transform: [{ translateX: irisShiftX }, { translateY: irisShiftY }],
            }}
            resizeMode="contain"
          />
          <Animated.Image
            source={LEO_RIG_ASSETS.irisR}
            style={{
              position: 'absolute',
              left: avatarW * (351 / 800),
              top: avatarH * (292 / 920),
              width: avatarW * (66 / 800),
              height: avatarH * (72 / 920),
              zIndex: 2,
              transform: [{ translateX: irisShiftX }, { translateY: irisShiftY }],
            }}
            resizeMode="contain"
          />

          {/* Curved 3D-shaded organic eyelids closing smoothly on blink + happy squint */}
          <Animated.View
            style={[
              styles.eyelidCurve,
              {
                left: avatarW * (189 / 800),
                top: avatarH * (284 / 920),
                width: avatarW * (76 / 800),
                height: avatarH * (80 / 920),
                zIndex: 3,
                opacity: happySquint
                  ? 0.92
                  : blinkProgVal.interpolate({ inputRange: [0, 0.25, 1], outputRange: [0, 0.95, 1] }),
                transform: [
                  { translateY: -avatarH * (40 / 920) },
                  {
                    scaleY: happySquint
                      ? 0.48
                      : blinkProgVal.interpolate({ inputRange: [0, 1], outputRange: [0.05, 1.02] }),
                  },
                  { translateY: avatarH * (40 / 920) },
                ],
              },
            ]}
          />
          <Animated.View
            style={[
              styles.eyelidCurve,
              {
                left: avatarW * (344 / 800),
                top: avatarH * (285 / 920),
                width: avatarW * (82 / 800),
                height: avatarH * (84 / 920),
                zIndex: 3,
                opacity: happySquint
                  ? 0.92
                  : blinkProgVal.interpolate({ inputRange: [0, 0.25, 1], outputRange: [0, 0.95, 1] }),
                transform: [
                  { translateY: -avatarH * (42 / 920) },
                  {
                    scaleY: happySquint
                      ? 0.48
                      : blinkProgVal.interpolate({ inputRange: [0, 1], outputRange: [0.05, 1.02] }),
                  },
                  { translateY: avatarH * (42 / 920) },
                ],
              },
            ]}
          />

          {/* Headwear, glasses, and studio headphones move 100% locked to Leo's head */}
          {headLayers.map((l) => renderSlotCustomOrFallback(l))}
        </Animated.View>

        {/* LAYER 8: Joyful Purchase / Equip / Try-On Sparkles */}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.sparkleOverlay,
            {
              opacity: sparkleVal,
              transform: [
                {
                  scale: sparkleVal.interpolate({ inputRange: [0, 1], outputRange: [1.18, 0.9] }),
                },
              ],
            },
          ]}
        >
          <Text style={[styles.sparkleStar, { top: 4, left: 8 }]}>✨</Text>
          <Text style={[styles.sparkleStar, { top: 10, right: 6 }]}>⭐</Text>
          <Text style={[styles.sparkleStar, { bottom: 26, right: 8 }]}>✨</Text>
        </Animated.View>
      </Animated.View>

      {showSpeechBubble && displayBubbleText ? (
        <View style={styles.bubbleCol}>
          <View style={styles.speechBubble}>
            <Text style={styles.speechText}>{displayBubbleText}</Text>
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.md,
    flexShrink: 1,
    minWidth: 0,
  },
  avatarStage: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'visible',
  },
  boneLayer: {
    position: 'absolute',
    left: 0,
    top: 0,
    overflow: 'visible',
  },
  fullOverlay: {
    position: 'absolute',
    left: 0,
    top: 0,
    pointerEvents: 'none',
  },
  eyelidCurve: {
    position: 'absolute',
    backgroundColor: '#76BF3A',
    borderTopLeftRadius: 999,
    borderTopRightRadius: 999,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    borderTopWidth: 2,
    borderTopColor: '#98D954',
    borderBottomWidth: 2.5,
    borderBottomColor: '#1E4620',
  },
  sparkleOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 10,
  },
  sparkleStar: {
    position: 'absolute',
    fontSize: 18,
  },
  bubbleCol: {
    flex: 1,
    minWidth: 180,
    gap: 6,
  },
  speechBubble: {
    backgroundColor: '#FFFFFF',
    borderRadius: radii.lg,
    borderWidth: 1.5,
    borderColor: '#A7F3D0',
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  speechText: {
    fontSize: 13.5,
    lineHeight: 19,
    fontWeight: '700',
    color: '#065F46',
  },
});
