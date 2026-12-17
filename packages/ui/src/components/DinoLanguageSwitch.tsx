import React, { useCallback, useEffect, useRef } from 'react';
import {
  Animated,
  PanResponder,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { colors, radii } from '../theme/tokens';
import { LanguageMode, useLanguage } from '../theme/LanguageContext';

export interface DinoLanguageSwitchProps {
  variant?: 'header' | 'auth';
}

export function DinoLanguageSwitch({ variant = 'header' }: DinoLanguageSwitchProps) {
  const { mode, setMode } = useLanguage();
  const isAuth = variant === 'auth';
  const trackWidth = isAuth ? 164 : 118;
  const padding = 3;
  const thumbWidth = (trackWidth - padding * 2) / 2;
  const slideDistance = thumbWidth;

  const slideAnim = useRef(new Animated.Value(mode === 'ta' ? slideDistance : 0)).current;
  const modeRef = useRef<LanguageMode>(mode);
  modeRef.current = mode;

  useEffect(() => {
    Animated.spring(slideAnim, {
      toValue: mode === 'ta' ? slideDistance : 0,
      friction: 8,
      tension: 120,
      useNativeDriver: Platform.OS !== 'web',
    }).start();
  }, [mode, slideAnim, slideDistance]);

  const handleSwipeSelect = useCallback(
    (next: LanguageMode) => {
      if (modeRef.current !== next) {
        setMode(next);
      }
    },
    [setMode]
  );

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: (_, gs) =>
        Math.abs(gs.dx) > 6 && Math.abs(gs.dx) > Math.abs(gs.dy),
      onPanResponderMove: (_, gs) => {
        const base = modeRef.current === 'ta' ? slideDistance : 0;
        const clamped = Math.max(0, Math.min(slideDistance, base + gs.dx));
        slideAnim.setValue(clamped);
      },
      onPanResponderRelease: (_, gs) => {
        if (gs.dx > 8) {
          handleSwipeSelect('ta');
          return;
        }
        if (gs.dx < -8) {
          handleSwipeSelect('en');
          return;
        }
        Animated.spring(slideAnim, {
          toValue: modeRef.current === 'ta' ? slideDistance : 0,
          friction: 8,
          tension: 120,
          useNativeDriver: Platform.OS !== 'web',
        }).start();
      },
    })
  ).current;

  return (
    <View
      style={[
        styles.track,
        { width: trackWidth, height: isAuth ? 40 : 34, padding },
        isAuth ? styles.trackAuth : styles.trackHeader,
      ]}
      accessibilityRole="tablist"
      accessibilityLabel="Language Switch English or Tamil"
      {...panResponder.panHandlers}
    >
      <Animated.View
        pointerEvents="none"
        style={[
          styles.thumb,
          {
            left: padding,
            top: padding - 0.5,
            width: thumbWidth,
            height: isAuth ? 32 : 26,
            backgroundColor: isAuth ? '#16A34A' : colors.lavenderNote,
            transform: [{ translateX: slideAnim }],
          },
        ]}
      />
      <Pressable
        accessibilityRole="tab"
        accessibilityLabel="English"
        accessibilityState={{ selected: mode === 'en' }}
        onPress={() => setMode('en')}
        style={[styles.option, { width: thumbWidth, height: isAuth ? 32 : 26 }]}
      >
        <Text
          style={[
            styles.label,
            isAuth ? styles.labelAuth : styles.labelHeader,
            mode === 'en' && styles.labelActive,
          ]}
        >
          {isAuth ? 'English' : 'EN'}
        </Text>
      </Pressable>
      <Pressable
        accessibilityRole="tab"
        accessibilityLabel="தமிழ்"
        accessibilityState={{ selected: mode === 'ta' }}
        onPress={() => setMode('ta')}
        style={[styles.option, { width: thumbWidth, height: isAuth ? 32 : 26 }]}
      >
        <Text
          style={[
            styles.label,
            isAuth ? styles.labelAuth : styles.labelHeader,
            mode === 'ta' && styles.labelActive,
          ]}
        >
          தமிழ்
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    borderRadius: radii.pill,
    borderWidth: 1.5,
    flexDirection: 'row',
    alignItems: 'center',
    position: 'relative',
    flexShrink: 0,
  },
  trackHeader: {
    backgroundColor: colors.lavenderNoteSoft,
    borderColor: colors.lavenderNote,
  },
  trackAuth: {
    backgroundColor: '#FFFFFF',
    borderColor: '#D6F3DF',
    ...(Platform.OS === 'web'
      ? { boxShadow: '0px 6px 18px rgba(15, 23, 42, 0.16)' }
      : {
          shadowColor: '#0F172A',
          shadowOpacity: 0.16,
          shadowRadius: 8,
          shadowOffset: { width: 0, height: 3 },
          elevation: 5,
        }),
  },
  thumb: {
    position: 'absolute',
    borderRadius: radii.pill,
  },
  option: {
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  label: {
    fontWeight: '800',
  },
  labelHeader: {
    fontSize: 12,
    color: colors.lavenderNote,
  },
  labelAuth: {
    fontSize: 13.5,
    color: '#1E293B',
  },
  labelActive: {
    color: '#FFFFFF',
  },
});
