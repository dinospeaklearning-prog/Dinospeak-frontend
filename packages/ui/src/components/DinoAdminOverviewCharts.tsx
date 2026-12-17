import React, { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useLanguage } from '../theme/LanguageContext';
import { colors, radii, spacing, typography } from '../theme/tokens';
import { DinoCard } from './DinoCard';
import { DinoBody, DinoHeading, DinoLabel } from './DinoText';

export interface ClassCountItem {
  class_level: number;
  label: string;
  count: number;
}

export interface DailyActivityItem {
  date: string;
  label: string;
  quizzes: number;
  speaking: number;
  games: number;
  total: number;
}

const DONUT_PALETTE = [
  '#38BDF8', // C1
  '#818CF8', // C2
  '#34D399', // C3
  '#FBBF24', // C4
  '#FB7185', // C5
  '#60A5FA', // C6
  '#A78BFA', // C7
  '#10B981', // C8
  '#F59E0B', // C9
  '#F472B6', // C10
  '#14B8A6', // C11
  '#6366F1', // C12
];

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeDonutArc(
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  startAngle: number,
  endAngle: number
): string {
  const safeEnd = endAngle - startAngle >= 359.9 ? startAngle + 359.85 : endAngle;
  const largeArc = safeEnd - startAngle > 180 ? 1 : 0;
  const p1 = polarToCartesian(cx, cy, outerR, startAngle);
  const p2 = polarToCartesian(cx, cy, outerR, safeEnd);
  const p3 = polarToCartesian(cx, cy, innerR, safeEnd);
  const p4 = polarToCartesian(cx, cy, innerR, startAngle);
  return [
    `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`,
    `A ${outerR} ${outerR} 0 ${largeArc} 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`,
    `L ${p3.x.toFixed(2)} ${p3.y.toFixed(2)}`,
    `A ${innerR} ${innerR} 0 ${largeArc} 0 ${p4.x.toFixed(2)} ${p4.y.toFixed(2)}`,
    'Z',
  ].join(' ');
}

export interface StudentsByClassChartCardProps {
  totalStudents: number;
  classCounts: ClassCountItem[];
  onSelectClass: (classLevel: number) => void;
}

export function StudentsByClassChartCard({
  totalStudents,
  classCounts,
  onSelectClass,
}: StudentsByClassChartCardProps) {
  const { t } = useLanguage();
  const [showAllBars, setShowAllBars] = useState(false);

  const nonZero = classCounts.filter((c) => c.count > 0);
  const legendItems = nonZero.length > 0 ? nonZero : classCounts.slice(0, 6);
  const maxCount = Math.max(1, ...classCounts.map((c) => c.count));
  const sumPopulated = nonZero.reduce((acc, c) => acc + c.count, 0);

  let cursorAngle = 0;
  const segments = nonZero.map((c) => {
    const sliceDeg = sumPopulated > 0 ? (c.count / sumPopulated) * 360 : 0;
    const start = cursorAngle;
    const end = cursorAngle + sliceDeg;
    cursorAngle = end;
    return {
      ...c,
      color: DONUT_PALETTE[(c.class_level - 1) % DONUT_PALETTE.length],
      path: describeDonutArc(80, 80, 68, 42, start, end),
    };
  });

  return (
    <DinoCard tone="green" style={styles.card}>
      <View style={styles.cardHeader}>
        <DinoHeading variant="h2" color="#0F172A">
          {t('Students by Class', 'வகுப்பு வாரியாக மாணவர்கள்')}
        </DinoHeading>
        <Pressable
          accessibilityRole="button"
          onPress={() => setShowAllBars((v) => !v)}
          style={styles.toggleChip}
        >
          <Text style={styles.toggleChipText}>
            {showAllBars
              ? t('Donut View', 'வட்ட விளக்கப்படம்')
              : t('All 1–12', 'அனைத்து 1–12')}
          </Text>
        </Pressable>
      </View>

      {showAllBars ? (
        <View style={styles.barsContainer}>
          {classCounts.map((item) => {
            const pct =
              item.count > 0 ? Math.max(14, Math.round((item.count / maxCount) * 100)) : 6;
            const barColor =
              item.count > 0
                ? DONUT_PALETTE[(item.class_level - 1) % DONUT_PALETTE.length]
                : '#E2E8F0';
            return (
              <Pressable
                key={item.class_level}
                accessibilityRole="button"
                onPress={() => onSelectClass(item.class_level)}
                style={styles.barCol}
              >
                <Text style={styles.barVal}>{item.count}</Text>
                <View style={styles.barTrack}>
                  <View
                    style={[
                      styles.barFill,
                      { height: `${pct}%`, backgroundColor: barColor },
                    ]}
                  />
                </View>
                <Text style={styles.barLbl}>C{item.class_level}</Text>
              </Pressable>
            );
          })}
        </View>
      ) : (
        <View style={styles.donutRow}>
          {Platform.OS === 'web' ? (
            <View style={styles.svgDonutWrap}>
              {React.createElement(
                'svg',
                {
                  width: 160,
                  height: 160,
                  viewBox: '0 0 160 160',
                  role: 'img',
                  'aria-label': 'Students by Class Donut Chart',
                },
                segments.length === 0
                  ? React.createElement('circle', {
                      cx: 80,
                      cy: 80,
                      r: 55,
                      fill: 'none',
                      stroke: '#E2E8F0',
                      strokeWidth: 26,
                    })
                  : segments.map((seg) =>
                      React.createElement('path', {
                        key: seg.class_level,
                        d: seg.path,
                        fill: seg.color,
                        style: { cursor: 'pointer' },
                        onClick: () => onSelectClass(seg.class_level),
                      })
                    )
              )}
              <View pointerEvents="none" style={styles.donutCenterOverlay}>
                <Text style={styles.donutCenterNum}>{totalStudents}</Text>
                <Text style={styles.donutCenterSub}>{t('Students', 'மாணவர்கள்')}</Text>
              </View>
            </View>
          ) : (
            <View style={styles.nativeCircleFallback}>
              <Text style={styles.donutCenterNum}>{totalStudents}</Text>
              <Text style={styles.donutCenterSub}>{t('Students', 'மாணவர்கள்')}</Text>
            </View>
          )}

          <View style={styles.legendCol}>
            {legendItems.slice(0, 7).map((item) => {
              const dotColor = DONUT_PALETTE[(item.class_level - 1) % DONUT_PALETTE.length];
              return (
                <Pressable
                  key={item.class_level}
                  accessibilityRole="button"
                  onPress={() => onSelectClass(item.class_level)}
                  style={styles.legendItem}
                >
                  <View style={styles.legendLeft}>
                    <View style={[styles.legendDot, { backgroundColor: dotColor }]} />
                    <Text style={styles.legendLabel}>
                      {t(`Class ${item.class_level}`, `வகுப்பு ${item.class_level}`)}
                    </Text>
                  </View>
                  <Text style={styles.legendCount}>{item.count}</Text>
                </Pressable>
              );
            })}
            {nonZero.length === 0 ? (
              <DinoBody muted>
                {t('No student registrations yet.', 'இன்னும் மாணவர்கள் இல்லை.')}
              </DinoBody>
            ) : null}
          </View>
        </View>
      )}
    </DinoCard>
  );
}

export interface WeeklyLearningActivityChartCardProps {
  weeklyActivity: DailyActivityItem[];
}

export function WeeklyLearningActivityChartCard({
  weeklyActivity,
}: WeeklyLearningActivityChartCardProps) {
  const { t } = useLanguage();

  const pointsData =
    weeklyActivity.length > 0
      ? weeklyActivity
      : [
          { date: '1', label: 'Mon', quizzes: 0, speaking: 0, games: 0, total: 0 },
          { date: '2', label: 'Tue', quizzes: 0, speaking: 0, games: 0, total: 0 },
          { date: '3', label: 'Wed', quizzes: 0, speaking: 0, games: 0, total: 0 },
          { date: '4', label: 'Thu', quizzes: 0, speaking: 0, games: 0, total: 0 },
          { date: '5', label: 'Fri', quizzes: 0, speaking: 0, games: 0, total: 0 },
          { date: '6', label: 'Sat', quizzes: 0, speaking: 0, games: 0, total: 0 },
          { date: '7', label: 'Sun', quizzes: 0, speaking: 0, games: 0, total: 0 },
        ];

  const rawMax = Math.max(1, ...pointsData.map((d) => d.total));
  const step = Math.max(1, Math.ceil(rawMax / 4));
  const scaleMax = step * 4;
  const ticks = [0, step, step * 2, step * 3, scaleMax];

  // SVG coordinate layout (viewBox 340 x 170)
  const leftPad = 30;
  const rightPad = 14;
  const topPad = 16;
  const bottomPad = 26;
  const chartW = 340 - leftPad - rightPad;
  const chartH = 170 - topPad - bottomPad;

  const coords = pointsData.map((d, idx) => {
    const x =
      pointsData.length === 1
        ? leftPad + chartW / 2
        : leftPad + (idx / (pointsData.length - 1)) * chartW;
    const y = topPad + chartH - (d.total / scaleMax) * chartH;
    return { ...d, x, y };
  });

  const linePoints = coords.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const areaPath =
    coords.length > 0
      ? `M ${coords[0].x.toFixed(1)} ${(topPad + chartH).toFixed(1)} ` +
        coords.map((p) => `L ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ') +
        ` L ${coords[coords.length - 1].x.toFixed(1)} ${(topPad + chartH).toFixed(1)} Z`
      : '';

  const totalWeekly = pointsData.reduce((sum, d) => sum + d.total, 0);

  return (
    <DinoCard tone="green" style={styles.card}>
      <View style={styles.cardHeader}>
        <DinoHeading variant="h2" color="#0F172A">
          {t('Weekly Learning Activity', 'வாராந்திர கற்றல் செயல்பாடு')}
        </DinoHeading>
        <DinoLabel caption color="#059669">
          {totalWeekly} {t('activities', 'செயல்பாடுகள்')}
        </DinoLabel>
      </View>

      {Platform.OS === 'web' ? (
        <View style={styles.svgLineWrap}>
          {React.createElement(
            'svg',
            {
              width: '100%',
              height: 175,
              viewBox: '0 0 340 170',
              role: 'img',
              'aria-label': 'Weekly Learning Activity Line Chart',
            },
            React.createElement(
              'defs',
              null,
              React.createElement(
                'linearGradient',
                { id: 'dinoWeeklyGrad', x1: '0', y1: '0', x2: '0', y2: '1' },
                React.createElement('stop', { offset: '0%', stopColor: '#22C55E', stopOpacity: 0.32 }),
                React.createElement('stop', { offset: '100%', stopColor: '#22C55E', stopOpacity: 0.02 })
              )
            ),
            // Horizontal grid lines & Y-axis labels
            ...ticks.map((tick) => {
              const ty = topPad + chartH - (tick / scaleMax) * chartH;
              return React.createElement(
                'g',
                { key: `t-${tick}` },
                React.createElement('line', {
                  x1: leftPad,
                  y1: ty,
                  x2: 340 - rightPad,
                  y2: ty,
                  stroke: '#E2E8F0',
                  strokeWidth: 1,
                }),
                React.createElement(
                  'text',
                  {
                    x: leftPad - 6,
                    y: ty + 4,
                    textAnchor: 'end',
                    fontSize: 10,
                    fill: '#64748B',
                    fontWeight: '600',
                  },
                  String(tick)
                )
              );
            }),
            // Area fill
            areaPath
              ? React.createElement('path', {
                  d: areaPath,
                  fill: 'url(#dinoWeeklyGrad)',
                })
              : null,
            // Line stroke
            linePoints
              ? React.createElement('polyline', {
                  fill: 'none',
                  stroke: '#16A34A',
                  strokeWidth: 2.5,
                  strokeLinejoin: 'round',
                  strokeLinecap: 'round',
                  points: linePoints,
                })
              : null,
            // Nodes + X-axis labels
            ...coords.map((p) =>
              React.createElement(
                'g',
                { key: p.date },
                React.createElement('circle', {
                  cx: p.x,
                  cy: p.y,
                  r: 4,
                  fill: '#FFFFFF',
                  stroke: '#16A34A',
                  strokeWidth: 2.4,
                }),
                React.createElement(
                  'text',
                  {
                    x: p.x,
                    y: 162,
                    textAnchor: 'middle',
                    fontSize: 10,
                    fill: '#475569',
                    fontWeight: '600',
                  },
                  p.label
                )
              )
            )
          )}
        </View>
      ) : (
        <View style={styles.barsContainer}>
          {pointsData.map((day) => {
            const pct = day.total > 0 ? Math.max(16, Math.round((day.total / scaleMax) * 100)) : 8;
            return (
              <View key={day.date} style={styles.barCol}>
                <Text style={styles.barVal}>{day.total}</Text>
                <View style={styles.barTrack}>
                  <View
                    style={[
                      styles.barFill,
                      {
                        height: `${pct}%`,
                        backgroundColor: day.total > 0 ? '#16A34A' : '#E2E8F0',
                      },
                    ]}
                  />
                </View>
                <Text style={styles.barLbl}>{day.label}</Text>
              </View>
            );
          })}
        </View>
      )}
    </DinoCard>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    minWidth: 260,
    gap: spacing.md,
    backgroundColor: '#FFFFFF',
  },
  cardHeader: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.xs,
  },
  toggleChip: {
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 5,
    borderRadius: radii.pill,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  toggleChipText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#065F46',
  },
  donutRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  svgDonutWrap: {
    width: 160,
    height: 160,
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
  },
  nativeCircleFallback: {
    width: 120,
    height: 120,
    borderRadius: 60,
    borderWidth: 12,
    borderColor: '#10B981',
    alignItems: 'center',
    justifyContent: 'center',
  },
  donutCenterOverlay: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  donutCenterNum: {
    fontSize: 22,
    fontWeight: '900',
    color: '#0F172A',
  },
  donutCenterSub: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  legendCol: {
    flex: 1,
    minWidth: 145,
    gap: 8,
  },
  legendItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 3,
    paddingHorizontal: 6,
    borderRadius: radii.sm,
  },
  legendLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  legendLabel: {
    ...typography.caption,
    fontWeight: '700',
    color: '#334155',
  },
  legendCount: {
    ...typography.caption,
    fontWeight: '900',
    color: '#0F172A',
  },
  svgLineWrap: {
    width: '100%',
    minHeight: 175,
    justifyContent: 'center',
  },
  barsContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: 164,
    gap: 4,
    paddingTop: spacing.sm,
  },
  barCol: {
    flex: 1,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 4,
    minWidth: 16,
  },
  barVal: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.textSecondary,
  },
  barTrack: {
    width: '72%',
    maxWidth: 24,
    height: 110,
    borderRadius: radii.sm,
    backgroundColor: '#F1F5F9',
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  barFill: {
    width: '100%',
    borderRadius: radii.sm,
  },
  barLbl: {
    fontSize: 10,
    fontWeight: '800',
    color: '#334155',
  },
});
