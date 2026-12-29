import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLanguage } from '../theme/LanguageContext';
import { cardShadow, radii } from '../theme/tokens';
import { DinoButton } from './DinoButton';
import { useAchievementEngine } from './achievements/DinoAchievementContext';
import type { StudentModuleRoundItem } from './DinoModuleRoundsRunner';

export interface DinoModuleRoundSelectorProps {
  moduleTitleEn: string;
  moduleTitleTa: string;
  rounds: StudentModuleRoundItem[];
  activeRoundNumber: number | null;
  onSelectRound: (round: StudentModuleRoundItem) => void;
  compactLimit?: number;
}

const TOPIC_ICON_MAP: Array<[RegExp, string]> = [
  [/daily|morning|wake|routine/i, '🌅'],
  [/school|class|teacher|bell/i, '🏫'],
  [/hobby|art|draw|sport|music|flute|cricket/i, '🎨'],
  [/travel|train|bus|map|direction|madurai/i, '🚆'],
  [/environment|tree|nature|mangrove|recycle|forest/i, '🌿'],
  [/food|fruit|picnic|mango|baking|healthy|nutrition/i, '🍎'],
  [/animal|bird|puppy|butterfly|dolphin/i, '🐾'],
  [/science|space|wind|physics|experiment/i, '🔬'],
  [/weather|rain|umbrella|mountain|season/i, '🌦️'],
  [/polite|manner|family|home|help|debate|oath/i, '🤝'],
  [/library|book|story|word|basic/i, '📖'],
  [/occupation|helper|career/i, '👩‍🏫'],
  [/silent|v vs w|rhythm|pronun/i, '🗣️'],
  [/sleep|night/i, '😴'],
  [/bicycle|cycle/i, '🚲'],
];

export function pickTopicIcon(title: string): string {
  for (const [rx, icon] of TOPIC_ICON_MAP) {
    if (rx.test(title)) return icon;
  }
  return '🎯';
}

export function cleanRoundHeading(title: string): string {
  return title.replace(/^(Round\s+\d+):/i, 'Round ' + (title.match(/\d+/)?.[0] ?? '') + ' —').replace(/^Round\s+\d+\s+—\s+Round\s+\d+\s*:?\s*/i, (m) => m).trim();
}

export function formatRoundCardText(round: StudentModuleRoundItem): {
  roundLabel: string;
  topicTitle: string;
} {
  const cleanTitle = round.title.replace(/^Round\s+\d+\s*[:—-]\s*/i, '').trim() || round.title;
  return {
    roundLabel: `Round ${round.round_number}`,
    topicTitle: cleanTitle,
  };
}

export function DinoModuleRoundSelector({
  moduleTitleEn,
  moduleTitleTa,
  rounds,
  activeRoundNumber,
  onSelectRound,
  compactLimit = 6,
}: DinoModuleRoundSelectorProps) {
  const { t } = useLanguage();
  const achEngine = useAchievementEngine();
  const [allOpen, setAllOpen] = useState(false);

  const publishedTotal = rounds.length;
  const completedCount = rounds.filter((r) => r.status === 'completed').length;
  const moduleKey = rounds[0]?.module_key;
  const moduleMasterAch =
    completedCount >= publishedTotal && publishedTotal > 0 && moduleKey
      ? achEngine?.achievements.find((a) => a.achievement_key === `module_master:${moduleKey}`)
      : undefined;
  const nextAvailableNum =
    rounds.find((r) => r.status === 'unlocked')?.round_number ??
    activeRoundNumber ??
    rounds[0]?.round_number ??
    1;

  // Center visible window smoothly around active/next available round
  const focusNum = activeRoundNumber ?? nextAvailableNum;
  const startIdx = Math.max(0, Math.min(Math.max(0, publishedTotal - compactLimit), focusNum - 2));
  const visibleRounds = rounds.slice(startIdx, startIdx + compactLimit);

  return (
    <View style={styles.card}>
      <View style={styles.headRow}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text numberOfLines={1} style={styles.headingTxt}>
            {t('Select a Round', 'சுற்றைத் தேர்ந்தெடுக்கவும்')}
          </Text>
          <Text numberOfLines={1} style={styles.subTxt}>
            {completedCount}/{publishedTotal} {t('Completed', 'முடிந்தது')} • {publishedTotal}{' '}
            {t('Published', 'வெளியிடப்பட்டது')}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          onPress={() => setAllOpen(true)}
          style={({ pressed }) => [styles.viewAllBtn, pressed && styles.pressed]}
        >
          <Text style={styles.viewAllTxt}>
            {t(`View All Rounds (${publishedTotal})`, `அனைத்து சுற்றுகள் (${publishedTotal})`)} ›
          </Text>
        </Pressable>
      </View>

      {moduleMasterAch ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => achEngine?.openSharePreview(moduleMasterAch)}
          style={{
            backgroundColor: '#FFFBEB',
            borderRadius: 14,
            borderWidth: 1.5,
            borderColor: '#FACC15',
            paddingHorizontal: 12,
            paddingVertical: 8,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <Text style={{ fontSize: 12.5, fontWeight: '900', color: '#78350F', flex: 1 }}>
            🏆 {t(`${moduleTitleEn} Completed!`, `${moduleTitleTa} முடிந்தது!`)}
          </Text>
          <Text style={{ fontSize: 12, fontWeight: '900', color: '#B45309' }}>
            📤 {t('Share Card', 'பகிர்')}
          </Text>
        </Pressable>
      ) : null}

      <View style={styles.listStack}>
        {visibleRounds.map((r) => {
          const isSelected = activeRoundNumber === r.round_number;
          const isDone = r.status === 'completed';
          const isLocked = r.status === 'locked';
          const isNextUp = r.round_number === nextAvailableNum && !isDone;
          const { roundLabel, topicTitle } = formatRoundCardText(r);
          const icon = pickTopicIcon(r.title);

          return (
            <Pressable
              key={r.id}
              accessibilityRole="button"
              disabled={isLocked}
              onPress={() => onSelectRound(r)}
              style={({ pressed }) => [
                styles.rowCard,
                isDone && styles.rowDone,
                isNextUp && styles.rowNextUp,
                isSelected && styles.rowSelected,
                isLocked && styles.rowLocked,
                pressed && !isLocked && styles.pressed,
              ]}
            >
              <View
                style={[
                  styles.topicIconBadge,
                  isDone && styles.topicIconDone,
                  isNextUp && styles.topicIconNext,
                  isLocked && styles.topicIconLocked,
                ]}
              >
                <Text style={styles.topicIconTxt}>{icon}</Text>
              </View>

              <View style={styles.textCol}>
                <View style={styles.titleLine}>
                  <Text
                    numberOfLines={1}
                    style={[styles.roundNumTxt, isLocked && styles.textLocked]}
                  >
                    {roundLabel}
                  </Text>
                  {isNextUp ? (
                    <View style={styles.nextBadge}>
                      <Text style={styles.nextBadgeTxt}>{t('Next', 'அடுத்தது')}</Text>
                    </View>
                  ) : null}
                </View>
                <Text
                  numberOfLines={1}
                  style={[styles.topicTitleTxt, isLocked && styles.textLocked]}
                >
                  {topicTitle}
                </Text>
              </View>

              {/* Single clear status indicator ONLY (never duplicate icons) */}
              <View
                style={[
                  styles.statusCircle,
                  isDone
                    ? styles.statusDone
                    : isLocked
                      ? styles.statusLocked
                      : styles.statusPlay,
                ]}
              >
                <Text
                  style={[
                    styles.statusSymbol,
                    isDone || !isLocked ? { color: '#FFFFFF' } : { color: '#64748B' },
                  ]}
                >
                  {isDone ? '✓' : isLocked ? '🔒' : '▶'}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </View>

      {/* Dynamic All Published Rounds Modal (never hardcoded to 20) */}
      <Modal
        visible={allOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setAllOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHead}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text numberOfLines={1} style={styles.modalTitle}>
                  {t(moduleTitleEn, moduleTitleTa)}
                </Text>
                <Text style={styles.subTxt}>
                  {completedCount} / {publishedTotal} {t('Completed', 'முடிந்தது')}
                </Text>
              </View>
              <DinoButton
                label={t('✕ Close', '✕ மூடு')}
                variant="outline"
                onPress={() => setAllOpen(false)}
              />
            </View>

            <ScrollView style={{ maxHeight: 440 }} contentContainerStyle={styles.modalList}>
              {rounds.map((r) => {
                const isSelected = activeRoundNumber === r.round_number;
                const isDone = r.status === 'completed';
                const isLocked = r.status === 'locked';
                const isNextUp = r.round_number === nextAvailableNum && !isDone;
                const { roundLabel, topicTitle } = formatRoundCardText(r);
                const icon = pickTopicIcon(r.title);

                return (
                  <Pressable
                    key={r.id}
                    accessibilityRole="button"
                    disabled={isLocked}
                    onPress={() => {
                      setAllOpen(false);
                      onSelectRound(r);
                    }}
                    style={[
                      styles.rowCard,
                      isDone && styles.rowDone,
                      isNextUp && styles.rowNextUp,
                      isSelected && styles.rowSelected,
                      isLocked && styles.rowLocked,
                    ]}
                  >
                    <View
                      style={[
                        styles.topicIconBadge,
                        isDone && styles.topicIconDone,
                        isNextUp && styles.topicIconNext,
                        isLocked && styles.topicIconLocked,
                      ]}
                    >
                      <Text style={styles.topicIconTxt}>{icon}</Text>
                    </View>
                    <View style={styles.textCol}>
                      <View style={styles.titleLine}>
                        <Text
                          numberOfLines={1}
                          style={[styles.roundNumTxt, isLocked && styles.textLocked]}
                        >
                          {roundLabel}
                        </Text>
                        {isNextUp ? (
                          <View style={styles.nextBadge}>
                            <Text style={styles.nextBadgeTxt}>{t('Next', 'அடுத்தது')}</Text>
                          </View>
                        ) : null}
                      </View>
                      <Text
                        numberOfLines={1}
                        style={[styles.topicTitleTxt, isLocked && styles.textLocked]}
                      >
                        {topicTitle}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.statusCircle,
                        isDone
                          ? styles.statusDone
                          : isLocked
                            ? styles.statusLocked
                            : styles.statusPlay,
                      ]}
                    >
                      <Text
                        style={[
                          styles.statusSymbol,
                          isDone || !isLocked ? { color: '#FFFFFF' } : { color: '#64748B' },
                        ]}
                      >
                        {isDone ? '✓' : isLocked ? '🔒' : '▶'}
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    width: '100%',
    backgroundColor: 'rgba(255,255,255,0.96)',
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: '#BBF7D0',
    padding: 14,
    gap: 10,
    ...cardShadow,
  },
  headRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  headingTxt: {
    fontSize: 15.5,
    fontWeight: '900',
    color: '#064E3B',
  },
  subTxt: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },
  viewAllBtn: {
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#86EFAC',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
    flexShrink: 0,
  },
  viewAllTxt: {
    fontSize: 12,
    fontWeight: '800',
    color: '#15803D',
  },
  pressed: {
    opacity: 0.88,
  },
  listStack: {
    width: '100%',
    gap: 8,
  },
  rowCard: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: radii.lg,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
  },
  rowDone: {
    backgroundColor: '#F0FDF4',
    borderColor: '#86EFAC',
  },
  rowNextUp: {
    backgroundColor: '#FFFBEB',
    borderColor: '#F59E0B',
  },
  rowSelected: {
    borderWidth: 2,
    borderColor: '#16A34A',
    backgroundColor: '#ECFDF5',
  },
  rowLocked: {
    backgroundColor: '#F8FAFC',
    borderColor: '#E2E8F0',
    opacity: 0.72,
  },
  topicIconBadge: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#FEF3C7',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  topicIconDone: {
    backgroundColor: '#DCFCE7',
  },
  topicIconNext: {
    backgroundColor: '#FDE68A',
  },
  topicIconLocked: {
    backgroundColor: '#E2E8F0',
  },
  topicIconTxt: {
    fontSize: 18,
  },
  textCol: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  titleLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  roundNumTxt: {
    fontSize: 13.5,
    fontWeight: '900',
    color: '#064E3B',
  },
  topicTitleTxt: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#334155',
  },
  textLocked: {
    color: '#64748B',
  },
  nextBadge: {
    backgroundColor: '#F59E0B',
    borderRadius: 999,
    paddingHorizontal: 7,
    paddingVertical: 1,
  },
  nextBadgeTxt: {
    fontSize: 10.5,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  statusCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  statusDone: {
    backgroundColor: '#16A34A',
  },
  statusPlay: {
    backgroundColor: '#22C55E',
  },
  statusLocked: {
    backgroundColor: '#E2E8F0',
  },
  statusSymbol: {
    fontSize: 13,
    fontWeight: '900',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.58)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  modalCard: {
    width: '100%',
    maxWidth: 560,
    maxHeight: '88%',
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    borderWidth: 2,
    borderColor: '#86EFAC',
    padding: 16,
    gap: 12,
    ...cardShadow,
  },
  modalHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '900',
    color: '#064E3B',
  },
  modalList: {
    gap: 8,
    paddingBottom: 6,
  },
});
