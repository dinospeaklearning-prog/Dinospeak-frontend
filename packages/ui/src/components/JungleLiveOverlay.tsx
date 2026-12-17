import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, StyleSheet, Text, View } from 'react-native';

export interface JungleLiveOverlayProps {
  variant?: 'auth' | 'dashboard' | 'adventure' | 'compact';
  showWaterfall?: boolean;
  showCoins?: boolean;
}

export function JungleLiveOverlay({
  variant = 'dashboard',
  showWaterfall = false,
  showCoins = true,
}: JungleLiveOverlayProps) {
  const [reduceMotion, setReduceMotion] = useState(false);

  const cloudDrift = useRef(new Animated.Value(0)).current;
  const wingFlap = useRef(new Animated.Value(1)).current;
  const butterflyFloat = useRef(new Animated.Value(0)).current;
  const beeFloat = useRef(new Animated.Value(0)).current;
  const birdFlight = useRef(new Animated.Value(0)).current;
  const leafSway = useRef(new Animated.Value(0)).current;
  const sparklePulse = useRef(new Animated.Value(0)).current;
  const waterFallLoop = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled?.()
      .then((res) => setReduceMotion(Boolean(res)))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (reduceMotion) return;

    const clouds = Animated.loop(
      Animated.sequence([
        Animated.timing(cloudDrift, {
          toValue: 1,
          duration: 14000,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(cloudDrift, {
          toValue: 0,
          duration: 14000,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );

    const wings = Animated.loop(
      Animated.sequence([
        Animated.timing(wingFlap, {
          toValue: 0.42,
          duration: 170,
          easing: Easing.linear,
          useNativeDriver: true,
        }),
        Animated.timing(wingFlap, {
          toValue: 1,
          duration: 170,
          easing: Easing.linear,
          useNativeDriver: true,
        }),
      ])
    );

    const butterfly = Animated.loop(
      Animated.sequence([
        Animated.timing(butterflyFloat, {
          toValue: 1,
          duration: 4600,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(butterflyFloat, {
          toValue: 0,
          duration: 4600,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );

    const bee = Animated.loop(
      Animated.sequence([
        Animated.timing(beeFloat, {
          toValue: 1,
          duration: 3200,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(beeFloat, {
          toValue: 0,
          duration: 3200,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
      ])
    );

    const birds = Animated.loop(
      Animated.sequence([
        Animated.timing(birdFlight, {
          toValue: 1,
          duration: 11000,
          easing: Easing.linear,
          useNativeDriver: true,
        }),
        Animated.timing(birdFlight, {
          toValue: 0,
          duration: 0,
          useNativeDriver: true,
        }),
      ])
    );

    const leaves = Animated.loop(
      Animated.sequence([
        Animated.timing(leafSway, {
          toValue: 1,
          duration: 2800,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(leafSway, {
          toValue: -1,
          duration: 2800,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );

    const sparkles = Animated.loop(
      Animated.sequence([
        Animated.timing(sparklePulse, {
          toValue: 1,
          duration: 1600,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(sparklePulse, {
          toValue: 0,
          duration: 1600,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );

    const waterfall = Animated.loop(
      Animated.timing(waterFallLoop, {
        toValue: 1,
        duration: 1400,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );

    clouds.start();
    wings.start();
    butterfly.start();
    bee.start();
    birds.start();
    leaves.start();
    sparkles.start();
    waterfall.start();

    return () => {
      clouds.stop();
      wings.stop();
      butterfly.stop();
      bee.stop();
      birds.stop();
      leaves.stop();
      sparkles.stop();
      waterfall.stop();
    };
  }, [
    reduceMotion,
    cloudDrift,
    wingFlap,
    butterflyFloat,
    beeFloat,
    birdFlight,
    leafSway,
    sparklePulse,
    waterFallLoop,
  ]);

  const cloudTranslateX = cloudDrift.interpolate({ inputRange: [0, 1], outputRange: [-18, 22] });
  const butterflyX = butterflyFloat.interpolate({ inputRange: [0, 1], outputRange: [-8, 26] });
  const butterflyY = butterflyFloat.interpolate({ inputRange: [0, 0.5, 1], outputRange: [6, -12, 4] });
  const beeX = beeFloat.interpolate({ inputRange: [0, 1], outputRange: [12, -16] });
  const beeY = beeFloat.interpolate({ inputRange: [0, 0.5, 1], outputRange: [-6, 8, -4] });
  const birdX = birdFlight.interpolate({ inputRange: [0, 1], outputRange: [-40, 260] });
  const birdY = birdFlight.interpolate({ inputRange: [0, 0.5, 1], outputRange: [4, -10, 2] });
  const leafRotate = leafSway.interpolate({ inputRange: [-1, 1], outputRange: ['-6deg', '6deg'] });
  const coinFloatY = sparklePulse.interpolate({ inputRange: [0, 1], outputRange: [0, -7] });
  const starOpacity = sparklePulse.interpolate({ inputRange: [0, 1], outputRange: [0.45, 0.98] });
  const waterY = waterFallLoop.interpolate({ inputRange: [0, 1], outputRange: [-14, 24] });

  const isCompact = variant === 'compact';

  return (
    <View pointerEvents="none" style={styles.root}>
      {/* Moving Clouds */}
      <Animated.Text
        style={[styles.cloudTop, { transform: [{ translateX: cloudTranslateX }] }]}
      >
        ☁️
      </Animated.Text>
      {!isCompact ? (
        <Animated.Text
          style={[
            styles.cloudRight,
            { transform: [{ translateX: Animated.multiply(cloudTranslateX, -0.8) }] },
          ]}
        >
          ⛅
        </Animated.Text>
      ) : null}

      {/* Soaring Bird */}
      <Animated.Text
        style={[styles.birdSprite, { transform: [{ translateX: birdX }, { translateY: birdY }] }]}
      >
        🕊️
      </Animated.Text>

      {/* Flying Butterfly with Flapping Wings */}
      <Animated.View
        style={[
          styles.butterflyBox,
          {
            transform: [
              { translateX: butterflyX },
              { translateY: butterflyY },
              { scaleX: wingFlap },
            ],
          },
        ]}
      >
        <Text style={styles.critterText}>🦋</Text>
      </Animated.View>

      {/* Buzzing Bee */}
      {!isCompact ? (
        <Animated.View
          style={[
            styles.beeBox,
            {
              transform: [
                { translateX: beeX },
                { translateY: beeY },
                { scaleY: wingFlap },
              ],
            },
          ]}
        >
          <Text style={styles.critterText}>🐝</Text>
        </Animated.View>
      ) : null}

      {/* Swaying Jungle Foliage Corners */}
      <Animated.Text
        style={[styles.foliageLeft, { transform: [{ rotate: leafRotate }] }]}
      >
        🌿
      </Animated.Text>
      <Animated.Text
        style={[styles.foliageRight, { transform: [{ rotate: leafRotate }] }]}
      >
        🌴
      </Animated.Text>

      {/* Optional Cascading Waterfall Shimmer */}
      {showWaterfall ? (
        <View style={styles.waterfallColumn}>
          <Animated.View style={[styles.waterfallStreak, { transform: [{ translateY: waterY }] }]} />
          <Animated.View
            style={[
              styles.waterfallStreakSecond,
              { transform: [{ translateY: Animated.multiply(waterY, 0.7) }] },
            ]}
          />
        </View>
      ) : null}

      {/* Floating Coins & Sparkling Stars */}
      {showCoins ? (
        <>
          <Animated.Text
            style={[
              styles.floatingCoin,
              { opacity: starOpacity, transform: [{ translateY: coinFloatY }] },
            ]}
          >
            🪙
          </Animated.Text>
          <Animated.Text style={[styles.sparkleStar, { opacity: starOpacity }]}>✨</Animated.Text>
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    overflow: 'hidden',
    zIndex: 1,
  },
  cloudTop: {
    position: 'absolute',
    top: 8,
    left: '14%',
    fontSize: 24,
    opacity: 0.78,
  },
  cloudRight: {
    position: 'absolute',
    top: 14,
    right: '16%',
    fontSize: 22,
    opacity: 0.72,
  },
  birdSprite: {
    position: 'absolute',
    top: 24,
    left: '8%',
    fontSize: 16,
    opacity: 0.85,
  },
  butterflyBox: {
    position: 'absolute',
    top: '22%',
    left: '6%',
  },
  beeBox: {
    position: 'absolute',
    top: '30%',
    right: '8%',
  },
  critterText: {
    fontSize: 18,
  },
  foliageLeft: {
    position: 'absolute',
    bottom: 6,
    left: 6,
    fontSize: 20,
    opacity: 0.75,
  },
  foliageRight: {
    position: 'absolute',
    bottom: 6,
    right: 6,
    fontSize: 22,
    opacity: 0.75,
  },
  waterfallColumn: {
    position: 'absolute',
    right: '24%',
    top: '20%',
    width: 18,
    height: '62%',
    overflow: 'hidden',
    opacity: 0.38,
    borderRadius: 10,
    backgroundColor: 'rgba(125, 211, 252, 0.25)',
  },
  waterfallStreak: {
    width: 6,
    height: 36,
    marginLeft: 3,
    borderRadius: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.85)',
  },
  waterfallStreakSecond: {
    width: 4,
    height: 28,
    marginLeft: 10,
    marginTop: 8,
    borderRadius: 4,
    backgroundColor: 'rgba(224, 242, 254, 0.8)',
  },
  floatingCoin: {
    position: 'absolute',
    bottom: 14,
    right: '14%',
    fontSize: 16,
  },
  sparkleStar: {
    position: 'absolute',
    top: 12,
    right: '6%',
    fontSize: 16,
  },
});
