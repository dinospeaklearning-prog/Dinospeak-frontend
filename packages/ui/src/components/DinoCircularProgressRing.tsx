import React from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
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
 * Cross-platform circular progress ring:
 * - Web uses true SVG strokeDashoffset with round caps so 0% renders zero colored fill
 *   and any percentage transitions smoothly clockwise from 12 o'clock.
 * - Native uses guarded half-clip arcs so 0% renders zero colored wedge.
 */
export function DinoCircularProgressRing({
  percent,
  size = 78,
  strokeWidth = 8,
  color,
  trackColor = colors.surfaceMuted,
  centerLabel,
  subLabel,
}: DinoCircularProgressRingProps) {
  const clamped = Math.max(0, Math.min(100, percent));
  const half = size / 2;
  const radius = Math.max(4, (size - strokeWidth) / 2);
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - clamped / 100);
  const rightDeg = clamped > 50 ? 180 : (clamped / 50) * 180;
  const leftDeg = clamped > 50 ? ((clamped - 50) / 50) * 180 : 0;

  return (
    <View style={[styles.root, { width: size, height: size }]}>
      {Platform.OS === 'web' ? (
        <View pointerEvents="none" style={styles.svgLayer}>
          {React.createElement(
            'svg',
            {
              width: size,
              height: size,
              viewBox: `0 0 ${size} ${size}`,
              style: { display: 'block', transform: 'rotate(-90deg)' },
            },
            React.createElement('circle', {
              cx: half,
              cy: half,
              r: radius,
              fill: 'none',
              stroke: trackColor,
              strokeWidth,
            }),
            clamped > 0
              ? React.createElement('circle', {
                  cx: half,
                  cy: half,
                  r: radius,
                  fill: 'none',
                  stroke: color,
                  strokeWidth,
                  strokeLinecap: 'round',
                  strokeDasharray: `${circumference}`,
                  strokeDashoffset: `${dashOffset}`,
                  style: { transition: 'stroke-dashoffset 550ms ease' },
                })
              : null,
          )}
        </View>
      ) : (
        <>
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

          {clamped > 0 ? (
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
          ) : null}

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
        </>
      )}

      <View
        style={[
          styles.centerCircle,
          {
            width: Math.max(24, size - strokeWidth * 2),
            height: Math.max(24, size - strokeWidth * 2),
            borderRadius: Math.max(12, (size - strokeWidth * 2) / 2),
          },
        ]}
      >
        <Text style={[styles.centerText, size < 74 && { fontSize: 15 }]} numberOfLines={1}>
          {centerLabel}
        </Text>
        {subLabel ? (
          <Text style={[styles.subText, size <= 78 && { fontSize: 9.5, lineHeight: 12 }]} numberOfLines={1}>
            {subLabel}
          </Text>
        ) : null}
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
  svgLayer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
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
    backgroundColor: 'rgba(255,255,255,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  centerText: {
    ...typography.h3,
    fontSize: 17,
    fontWeight: '900',
    color: colors.textPrimary,
    lineHeight: 20,
  },
  subText: {
    ...typography.caption,
    fontSize: 11,
    fontWeight: '700',
    color: colors.textSecondary,
    lineHeight: 13,
  },
});
