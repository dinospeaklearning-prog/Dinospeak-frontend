import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useLanguage } from '../theme/LanguageContext';
import { colors, radii, spacing, typography } from '../theme/tokens';
import { DinoBadge } from './DinoBadge';
import { DinoButton } from './DinoButton';
import { DinoCard } from './DinoCard';
import { DinoBody, DinoHeading, DinoLabel } from './DinoText';

export interface ClassRosterStudent {
  id: number;
  full_name: string;
  email?: string | null;
  phone_number: string;
  class_level: number;
  class_label: string;
  total_xp?: number;
  progress_percent?: number;
}

export interface AdminClassSummary {
  class_level: number;
  label: string;
  students_count: number;
  active_students_count: number;
  materials_count: number;
  generated_notes_count: number;
  published_notes_count: number;
  learning_topics_count: number;
  published_topics_count: number;
  avg_progress_percent: number;
  students: ClassRosterStudent[];
}

export interface DinoAdminClassesPanelProps {
  apiUrl: string;
  authToken: string;
  onSessionExpired: () => void;
  onSelectStudent: (studentId: number) => void;
  onOpenClassMaterials?: (classLevel: number) => void;
}

export function DinoAdminClassesPanel({
  apiUrl,
  authToken,
  onSessionExpired,
  onSelectStudent,
}: DinoAdminClassesPanelProps) {
  const { t } = useLanguage();
  const [classes, setClasses] = useState<AdminClassSummary[]>([]);
  const [expandedClass, setExpandedClass] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadClasses = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${apiUrl}/admin/classes`, {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.status === 401 || res.status === 403) {
        onSessionExpired();
        return;
      }
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        setError(body?.error?.message || body?.detail || 'Failed to load class breakdown.');
        return;
      }
      setClasses(body as AdminClassSummary[]);
    } catch {
      setError(t('Network error loading class data.', 'வகுப்பு தரவைப் பெறுவதில் பிழை.'));
    } finally {
      setLoading(false);
    }
  }, [apiUrl, authToken, onSessionExpired, t]);

  useEffect(() => {
    void loadClasses();
  }, [loadClasses]);

  return (
    <View style={styles.stack}>
      <DinoCard tone="green" softBackground>
        <View style={styles.headerRow}>
          <View style={styles.titleCol}>
            <DinoHeading variant="h1" color="#064E3B">
              🏫 {t('Class Management (Classes 1–12)', 'வகுப்பு மேலாண்மை (வகுப்புகள் 1–12)')}
            </DinoHeading>
            <DinoBody muted>
              {t(
                'View registered student counts, study materials, published Smart Notes, and class-wise average learning progress.',
                'வகுப்பு வாரியான மாணவர் எண்ணிக்கை, பாடக் குறிப்புகள் மற்றும் கற்றல் முன்னேற்றத்தைக் காண்க.'
              )}
            </DinoBody>
          </View>
          <DinoButton
            label={loading ? t('Refreshing...', 'புதுப்பிக்கிறது...') : t('↻ Refresh', '↻ புதுப்பி')}
            variant="outline"
            disabled={loading}
            onPress={() => void loadClasses()}
          />
        </View>

        {error ? (
          <View style={styles.errorBox}>
            <DinoLabel color={colors.error}>{error}</DinoLabel>
          </View>
        ) : null}
      </DinoCard>

      <View style={styles.grid}>
        {classes.map((cls) => {
          const isExpanded = expandedClass === cls.class_level;
          const isSenior = cls.class_level >= 10;
          return (
            <DinoCard
              key={cls.class_level}
              tone={isSenior ? 'lavender' : 'green'}
              style={styles.classCard}
            >
              <View style={styles.classTop}>
                <View style={styles.classTitleRow}>
                  <DinoHeading variant="h2" color={isSenior ? '#5B21B6' : '#065F46'}>
                    {t(`Class ${cls.class_level}`, `வகுப்பு ${cls.class_level}`)}
                  </DinoHeading>
                  <DinoBadge
                    label={
                      isSenior
                        ? t('Senior Hub (10–12)', 'உயர்நிலை (10–12)')
                        : t('Junior (1–9)', 'தொடக்க/நடுநிலை (1–9)')
                    }
                    tone={isSenior ? 'lavender' : 'green'}
                  />
                </View>

                <View style={styles.statsChips}>
                  <DinoBadge
                    label={`${t('Students', 'மாணவர்கள்')}: ${cls.students_count}`}
                    tone="sky"
                  />
                  <DinoBadge
                    label={`${t('Active', 'செயலில்')}: ${cls.active_students_count}`}
                    tone="green"
                  />
                  <DinoBadge
                    label={`${t('PDFs', 'PDFகள்')}: ${cls.materials_count}`}
                    tone="amber"
                  />
                  <DinoBadge
                    label={`${t('Published Notes', 'வெளியிட்ட குறிப்புகள்')}: ${cls.published_notes_count}`}
                    tone="lavender"
                  />
                </View>

                <View style={styles.progressWrap}>
                  <View style={styles.progressLabelRow}>
                    <DinoLabel caption color={colors.textSecondary}>
                      {t('Average Class Progress', 'சராசரி வகுப்பு முன்னேற்றம்')}
                    </DinoLabel>
                    <DinoLabel caption color="#047857">
                      {cls.avg_progress_percent}%
                    </DinoLabel>
                  </View>
                  <View style={styles.progressTrack}>
                    <View
                      style={[
                        styles.progressFill,
                        { width: `${Math.min(100, cls.avg_progress_percent)}%` },
                      ]}
                    />
                  </View>
                </View>

                <Pressable
                  accessibilityRole="button"
                  onPress={() => setExpandedClass(isExpanded ? null : cls.class_level)}
                  style={styles.toggleRosterBtn}
                >
                  <Text style={styles.toggleRosterText}>
                    {isExpanded
                      ? t('▲ Hide Student Roster', '▲ மாணவர் பட்டியலை மறை')
                      : t(
                          `▼ View Students (${cls.students_count})`,
                          `▼ மாணவர்களைக் காண்க (${cls.students_count})`
                        )}
                  </Text>
                </Pressable>

                {isExpanded ? (
                  <View style={styles.rosterList}>
                    {cls.students.length === 0 ? (
                      <DinoBody muted>
                        {t(
                          'No students registered in this class yet.',
                          'இந்த வகுப்பில் இன்னும் மாணவர்கள் பதிவு செய்யவில்லை.'
                        )}
                      </DinoBody>
                    ) : (
                      cls.students.map((st) => (
                        <View key={st.id} style={styles.rosterRow}>
                          <View style={styles.rosterInfo}>
                            <DinoLabel color={colors.textPrimary}>
                              #{st.id} • {st.full_name}
                            </DinoLabel>
                            <DinoLabel caption color={colors.textSecondary}>
                              {st.email || st.phone_number} • {st.progress_percent ?? 0}% •{' '}
                              {st.total_xp ?? 0} XP
                            </DinoLabel>
                          </View>
                          <DinoButton
                            label={t('View Details', 'விவரம்')}
                            variant="outline"
                            onPress={() => onSelectStudent(st.id)}
                          />
                        </View>
                      ))
                    )}
                  </View>
                ) : null}
              </View>
            </DinoCard>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stack: {
    gap: spacing.lg,
  },
  headerRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
  },
  titleCol: {
    flex: 1,
    minWidth: 220,
    gap: 4,
  },
  errorBox: {
    marginTop: spacing.sm,
    backgroundColor: colors.errorSoft,
    padding: spacing.sm,
    borderRadius: radii.md,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  classCard: {
    flex: 1,
    minWidth: 280,
  },
  classTop: {
    gap: spacing.sm,
  },
  classTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.xs,
    flexWrap: 'wrap',
  },
  statsChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  progressWrap: {
    gap: 4,
  },
  progressLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  progressTrack: {
    height: 8,
    borderRadius: radii.pill,
    backgroundColor: '#E2E8F0',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: radii.pill,
    backgroundColor: '#059669',
  },
  toggleRosterBtn: {
    paddingVertical: spacing.xs + 2,
    paddingHorizontal: spacing.sm,
    borderRadius: radii.md,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    alignSelf: 'flex-start',
  },
  toggleRosterText: {
    ...typography.caption,
    fontWeight: '800',
    color: '#065F46',
  },
  rosterList: {
    gap: spacing.xs,
    paddingTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  rosterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: '#F8FAFC',
    borderRadius: radii.sm,
    padding: spacing.xs + 2,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  rosterInfo: {
    flex: 1,
    minWidth: 160,
    gap: 2,
  },
});
