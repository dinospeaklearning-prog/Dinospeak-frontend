import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useLanguage } from '../theme/LanguageContext';
import { colors, radii, spacing, typography } from '../theme/tokens';

export type BottomNavKey = 'home' | 'lessons' | 'practice' | 'games' | 'profile';

export interface DinoBottomTabBarProps {
  activeTab: BottomNavKey;
  onSelectHome?: () => void;
  onSelectLessons?: () => void;
  onSelectPractice?: () => void;
  onSelectGames?: () => void;
  onSelectProfile?: () => void;
}

export function DinoBottomTabBar({
  activeTab,
  onSelectHome,
  onSelectLessons,
  onSelectPractice,
  onSelectGames,
  onSelectProfile,
}: DinoBottomTabBarProps) {
  const { t } = useLanguage();

  const items: {
    key: BottomNavKey;
    icon: string;
    en: string;
    ta: string;
    onPress?: () => void;
  }[] = [
    { key: 'home', icon: '🏠', en: 'Home', ta: 'முகப்பு', onPress: onSelectHome },
    { key: 'lessons', icon: '📘', en: 'Lessons', ta: 'பாடங்கள்', onPress: onSelectLessons },
    { key: 'practice', icon: '🎙️', en: 'Practice', ta: 'பயிற்சி', onPress: onSelectPractice },
    { key: 'games', icon: '🎮', en: 'Games', ta: 'விளையாட்டு', onPress: onSelectGames },
    { key: 'profile', icon: '📒', en: 'Notes', ta: 'குறிப்புகள்', onPress: onSelectProfile },
  ];

  return (
    <View style={styles.bar} accessibilityRole="tablist">
      {items.map((item) => {
        const active = activeTab === item.key;
        const label = t(item.en, item.ta);
        return (
          <Pressable
            key={item.key}
            accessibilityRole="tab"
            accessibilityLabel={label}
            accessibilityState={{ selected: active }}
            onPress={item.onPress}
            style={({ pressed }) => [
              styles.tabItem,
              active && styles.tabItemActive,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.icon}>{item.icon}</Text>
            <Text style={[styles.enLabel, active && styles.labelActive]} numberOfLines={1}>
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1.5,
    borderColor: colors.border,
    paddingHorizontal: spacing.xs,
    paddingVertical: spacing.xs + 2,
    gap: spacing.xs,
    width: '100%',
    maxWidth: '100%',
    flexShrink: 1,
    minWidth: 0,
  },
  tabItem: {
    flex: 1,
    minWidth: 58,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.xs,
    borderRadius: radii.md,
    gap: 1,
  },
  tabItemActive: {
    backgroundColor: colors.dinoGreenSoft,
    borderWidth: 1,
    borderColor: '#BBE7CD',
  },
  pressed: {
    opacity: 0.85,
  },
  icon: {
    fontSize: 16,
  },
  enLabel: {
    ...typography.caption,
    fontSize: 11,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  taLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: colors.textMuted,
  },
  labelActive: {
    color: colors.dinoGreenDark,
  },
});
