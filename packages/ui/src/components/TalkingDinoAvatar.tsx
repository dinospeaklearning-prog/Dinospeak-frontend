/// <reference path="../assets.d.ts" />
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Image, StyleSheet, Text, View } from 'react-native';
import dinoStandingBase from '../assets/dino-standing-base.webp';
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
  getShopThumbSource,
  getWearableRasterSources,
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
  neck: 4,
  hand: 5,
  eyes: 6,
  head_top: 7,
  ears: 8,
};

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

/**
 * Official DinoSpeak Leo mascot (full-body standing base with free hands, no default props)
 * with Talking Tom-style anatomical layered garments, subtle idle breathing, natural blinking,
 * and joyful reaction pulse when trying on or equipping accessories.
 */
export function TalkingDinoAvatar({
  message = "Hi! I'm Leo, your DinoSpeak AI Learning Buddy!",
  tamilMessage,
  size = 'md',
  accessories = [],
  apiUrl = '',
  celebrateKey = 0,
  showSpeechBubble = false,
}: TalkingDinoAvatarProps) {
  const { isTamil } = useLanguage();
  const displayBubbleText = isTamil && tamilMessage ? tamilMessage : message;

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

  const breathVal = useRef(new Animated.Value(0)).current;
  const bounceVal = useRef(new Animated.Value(1)).current;
  const sparkleVal = useRef(new Animated.Value(0)).current;
  const [isBlinking, setIsBlinking] = useState(false);

  // Subtle idle breathing loop
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(breathVal, {
          toValue: 1,
          duration: 1450,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: false,
        }),
        Animated.timing(breathVal, {
          toValue: 0,
          duration: 1450,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: false,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [breathVal]);

  // Natural periodic eye blink every ~3.8s
  useEffect(() => {
    let innerTimeout: ReturnType<typeof setTimeout> | null = null;
    const interval = setInterval(() => {
      setIsBlinking(true);
      innerTimeout = setTimeout(() => setIsBlinking(false), 140);
    }, 3800);
    return () => {
      clearInterval(interval);
      if (innerTimeout) clearTimeout(innerTimeout);
    };
  }, []);

  // Happy reaction + sparkle burst when trying on, equipping, or celebrating
  const accSignature = useMemo(
    () => accessories.map((a) => `${a.code}:${a.visual_key}`).join('|'),
    [accessories]
  );
  const firstRenderRef = useRef(true);
  useEffect(() => {
    if (firstRenderRef.current && celebrateKey === 0) {
      firstRenderRef.current = false;
      return;
    }
    firstRenderRef.current = false;
    bounceVal.setValue(1);
    sparkleVal.setValue(1);
    Animated.parallel([
      Animated.sequence([
        Animated.timing(bounceVal, {
          toValue: 1.07,
          duration: 170,
          easing: Easing.out(Easing.quad),
          useNativeDriver: false,
        }),
        Animated.spring(bounceVal, {
          toValue: 1,
          friction: 5,
          tension: 90,
          useNativeDriver: false,
        }),
      ]),
      Animated.timing(sparkleVal, {
        toValue: 0,
        duration: 850,
        easing: Easing.out(Easing.quad),
        useNativeDriver: false,
      }),
    ]).start();
  }, [accSignature, celebrateKey, bounceVal, sparkleVal]);

  // Deduplicate compatible clothing slots (at most one active item per anatomical slot)
  const resolvedLayers = useMemo(() => {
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
      const rasterPair = !customUri
        ? getWearableRasterSources({
            code: acc.code,
            category: acc.category,
            visual_key: acc.visual_key,
          })
        : { backSource: null, frontSource: null };
      const svgPair =
        customUri || rasterPair.frontSource || rasterPair.backSource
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
        backSource: rasterPair.backSource,
        frontSource: rasterPair.frontSource,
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

  const breathScaleY = breathVal.interpolate({ inputRange: [0, 1], outputRange: [1, 1.015] });
  const breathTranslateY = breathVal.interpolate({ inputRange: [0, 1], outputRange: [0, -1.6] });

  return (
    <View style={styles.wrapper}>
      <Animated.View
        style={[
          styles.avatarStage,
          {
            width: avatarW,
            height: avatarH,
            transform: [
              { scale: bounceVal },
              { scaleY: breathScaleY },
              { translateY: breathTranslateY },
            ],
          },
        ]}
      >
        {/* LAYER 0: Back-worn items (Backpack main pack, Superhero Cape behind spine) */}
        {resolvedLayers
          .filter((l) => l.backSource || l.backUri)
          .map((l) => (
            <Image
              key={`back-${l.acc.code}`}
              source={l.backSource ?? { uri: l.backUri! }}
              style={[
                styles.fullOverlay,
                { width: avatarW, height: avatarH, zIndex: 0, transform: l.transform },
              ]}
              resizeMode="contain"
            />
          ))}

        {/* LAYER 1: Original Full-Body Standing Dino Base (no book, no default backpack, free hands) */}
        <Image
          source={dinoStandingBase}
          style={[styles.mascotImg, { width: avatarW, height: avatarH, zIndex: 1 }]}
          resizeMode="contain"
          accessibilityLabel="Leo the DinoSpeak Mascot"
        />

        {/* Subtle Natural Eyelid Blink Overlay over eye domes */}
        {isBlinking ? (
          <View pointerEvents="none" style={[styles.fullOverlay, { width: avatarW, height: avatarH, zIndex: 2 }]}>
            <View
              style={[
                styles.eyelidPatch,
                {
                  left: avatarW * 0.23,
                  top: avatarH * 0.305,
                  width: avatarW * 0.115,
                  height: avatarH * 0.088,
                },
              ]}
            />
            <View
              style={[
                styles.eyelidPatch,
                {
                  left: avatarW * 0.422,
                  top: avatarH * 0.308,
                  width: avatarW * 0.122,
                  height: avatarH * 0.09,
                },
              ]}
            />
          </View>
        ) : null}

        {/* LAYERS 2..7: Shoes, Torso Clothes, Backpack Straps, Neckwear, Extra, Glasses, Hats/Headphones */}
        {resolvedLayers.map((l) => {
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
          if (l.frontSource) {
            return (
              <Image
                key={`raster-${l.acc.code}`}
                source={l.frontSource}
                style={[
                  styles.fullOverlay,
                  { width: avatarW, height: avatarH, zIndex: l.zIndex, transform: l.transform },
                ]}
                resizeMode="contain"
              />
            );
          }
          if (!l.frontUri) return null;
          return (
            <Image
              key={`front-${l.acc.code}`}
              source={{ uri: l.frontUri }}
              style={[
                styles.fullOverlay,
                { width: avatarW, height: avatarH, zIndex: l.zIndex, transform: l.transform },
              ]}
              resizeMode="contain"
            />
          );
        })}

        {/* LAYER 8: Joyful Purchase / Equip Sparkles */}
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
  mascotImg: {
    position: 'relative',
  },
  fullOverlay: {
    position: 'absolute',
    left: 0,
    top: 0,
    pointerEvents: 'none',
  },
  eyelidPatch: {
    position: 'absolute',
    backgroundColor: '#72B939',
    borderRadius: 999,
    borderBottomWidth: 2,
    borderBottomColor: '#1E4620',
  },
  sparkleOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 8,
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
