import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, typography } from '../theme/tokens';

export interface DinoCircularProgressRingProps {
  percent: number;
  size?: number;
  strokeWidth?: number;
  color: string;
  trackColor?: string;
  centerLabel: string;
  subLabel?: string;
}

/**
 * Cross-platform circular progress ring built with pure React Native views
 * so it renders cleanly on Expo Web and Android/iOS without SVG native dependencies.
 */
export function DinoCircularProgressRing({
  percent,
  size = 86,
  strokeWidth = 9,
  color,
  trackColor = colors.surfaceMuted,
  centerLabel,
  subLabel,
}: DinoCircularProgressRingProps) {
  const clamped = Math.max(0, Math.min(100, percent));
  const half = size / 2;
  const rightDeg = clamped > 50 ? 180 : (clamped / 50) * 180;
  const leftDeg = clamped > 50 ? ((clamped - 50) / 50) * 180 : 0;

  return (
    <View style={[styles.root, { width: size, height: size }]}>
      {/* Background track ring */}
      <View
        style={[
          styles.track,
          {
            width: size,
            height: size,
            borderRadius: half,
            borderWidth: strokeWidth,
            borderColor: trackColor,
          },
        ]}
      />

      {/* Right half clip (0% to 50%) */}
      <View
        style={[
          styles.halfClipRight,
          { left: half, width: half, height: size },
        ]}
      >
        <View
          style={[
            styles.halfCircleRight,
            {
              width: size,
              height: size,
              left: -half,
              borderRadius: half,
              borderWidth: strokeWidth,
              borderColor: 'transparent',
              borderTopColor: color,
              borderRightColor: color,
              transform: [{ rotate: `${-135 + rightDeg}deg` }],
            },
          ]}
        />
      </View>

      {/* Left half clip (50% to 100%) */}
      {clamped > 50 ? (
        <View
          style={[
            styles.halfClipLeft,
            { left: 0, width: half, height: size },
          ]}
        >
          <View
            style={[
              styles.halfCircleLeft,
              {
                width: size,
                height: size,
                left: 0,
                borderRadius: half,
                borderWidth: strokeWidth,
                borderColor: 'transparent',
                borderBottomColor: color,
                borderLeftColor: color,
                transform: [{ rotate: `${-135 + leftDeg}deg` }],
              },
            ]}
          />
        </View>
      ) : null}

      {/* Inner label circle */}
      <View
        style={[
          styles.centerCircle,
          {
            width: size - strokeWidth * 2,
            height: size - strokeWidth * 2,
            borderRadius: (size - strokeWidth * 2) / 2,
          },
        ]}
      >
        <Text style={styles.centerText}>{centerLabel}</Text>
        {subLabel ? <Text style={styles.subText}>{subLabel}</Text> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  track: {
    position: 'absolute',
  },
  halfClipRight: {
    position: 'absolute',
    top: 0,
    overflow: 'hidden',
  },
  halfClipLeft: {
    position: 'absolute',
    top: 0,
    overflow: 'hidden',
  },
  halfCircleRight: {
    position: 'absolute',
    top: 0,
  },
  halfCircleLeft: {
    position: 'absolute',
    top: 0,
  },
  centerCircle: {
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerText: {
    ...typography.h3,
    fontSize: 17,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  subText: {
    ...typography.caption,
    fontSize: 11,
    fontWeight: '700',
    color: colors.textSecondary,
  },
});
