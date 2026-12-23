import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useLanguage } from '../../theme/LanguageContext';
import { radii } from '../../theme/tokens';

export interface DinoTeacherMyBatchesPanelProps {
  apiUrl: string;
  teacherToken: string;
  onUnauthorized: () => void;
  onOpenSchedule: () => void;
}

export function DinoTeacherMyBatchesPanel({
  apiUrl,
  teacherToken,
  onUnauthorized,
  onOpenSchedule,
}: DinoTeacherMyBatchesPanelProps) {
  const { t } = useLanguage();
  const [loading, setLoading] = useState(false);
  const [batches, setBatches] = useState<any[]>([]);
  const [openRosterId, setOpenRosterId] = useState<number | null>(null);

  const loadBatches = useCallback(async () => {
    if (!teacherToken) return;
    setLoading(true);
    try {
      const res = await fetch(`${apiUrl}/teacher/courses/batches`, {
        headers: { Authorization: `Bearer ${teacherToken}` },
      });
      if (res.status === 401 || res.status === 403) {
        onUnauthorized();
        return;
      }
      if (res.ok) setBatches(await res.json());
    } finally {
      setLoading(false);
    }
  }, [apiUrl, teacherToken, onUnauthorized]);

  useEffect(() => {
    void loadBatches();
  }, [loadBatches]);

  return (
    <View style={styles.root}>
      <View style={styles.heroCard}>
        <Text style={styles.heroTitle}>🧩 {t('My Batches', 'என் குழுக்கள்')}</Text>
        <Text style={styles.heroSub}>
          {t(
            'View your Admin-assigned course batches, exact assigned student rosters, and schedules.',
            'நிர்வாகியால் ஒதுக்கப்பட்ட உங்கள் பாடக்குழுக்கள் மற்றும் மாணவர் பட்டியலைப் பார்க்கவும்.'
          )}
        </Text>
      </View>

      {loading ? <ActivityIndicator size="large" color="#16A34A" /> : null}

      {!loading && batches.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyTxt}>
            {t(
              'No course batches assigned to you yet. Contact Admin for batch assignment.',
              'இன்னும் உங்களுக்குக் குழுக்கள் ஒதுக்கப்படவில்லை.'
            )}
          </Text>
        </View>
      ) : (
        <View style={{ gap: 12 }}>
          {batches.map((b) => {
            const rosterOpen = openRosterId === b.id;
            return (
              <View key={b.id} style={styles.batchCard}>
                <View style={styles.batchTopRow}>
                  <View style={{ flex: 1, gap: 3 }}>
                    <Text style={styles.batchTitle}>
                      {b.course_name} — {b.batch_name} ({b.batch_code})
                    </Text>
                    <Text style={styles.batchMeta}>
                      👥 {b.assigned_count} {t('Assigned Students', 'மாணவர்கள்')} • 📅 {b.class_days} • 🕒 {b.class_timing}
                    </Text>
                  </View>
                  <View style={styles.actionRow}>
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => setOpenRosterId(rosterOpen ? null : b.id)}
                      style={styles.rosterBtn}
                    >
                      <Text style={styles.rosterBtnTxt}>
                        👥 {rosterOpen ? t('Hide Students', 'மறை') : t('View Students', 'மாணவர்களைப் பார்')} ({b.assigned_count})
                      </Text>
                    </Pressable>
                    <Pressable accessibilityRole="button" onPress={onOpenSchedule} style={styles.schedBtn}>
                      <Text style={styles.schedBtnTxt}>📅 {t('View Schedule', 'அட்டவணை')}</Text>
                    </Pressable>
                  </View>
                </View>

                {rosterOpen ? (
                  <View style={styles.rosterBox}>
                    <Text style={styles.rosterBoxHeading}>
                      📋 {t('Assigned Batch Roster', 'குழு மாணவர் பட்டியல்')} ({(b.students || []).length})
                    </Text>
                    {(b.students || []).length === 0 ? (
                      <Text style={styles.batchMeta}>No students assigned to this batch yet.</Text>
                    ) : (
                      (b.students || []).map((st: any) => (
                        <View key={st.student_id} style={styles.rosterRow}>
                          <Text style={styles.rosterStudentName}>
                            🎓 {st.student_name} ({st.student_code}) • Class {st.class_level}
                          </Text>
                          <Text style={styles.batchMeta}>
                            Attendance: {st.attendance_percent}% • Quiz: {st.quiz_score_avg}%
                          </Text>
                        </View>
                      ))
                    )}
                  </View>
                ) : null}
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
}

export interface DinoTeacherMyStudentsPanelProps {
  apiUrl: string;
  teacherToken: string;
  onUnauthorized: () => void;
}

export function DinoTeacherMyStudentsPanel({
  apiUrl,
  teacherToken,
  onUnauthorized,
}: DinoTeacherMyStudentsPanelProps) {
  const { t } = useLanguage();
  const [loading, setLoading] = useState(false);
  const [students, setStudents] = useState<any[]>([]);
  const [courseFilter, setCourseFilter] = useState<number | 'all'>('all');
  const [batchFilter, setBatchFilter] = useState<number | 'all'>('all');

  const loadStudents = useCallback(async () => {
    if (!teacherToken) return;
    setLoading(true);
    try {
      const res = await fetch(`${apiUrl}/teacher/courses/students`, {
        headers: { Authorization: `Bearer ${teacherToken}` },
      });
      if (res.status === 401 || res.status === 403) {
        onUnauthorized();
        return;
      }
      if (res.ok) setStudents(await res.json());
    } finally {
      setLoading(false);
    }
  }, [apiUrl, teacherToken, onUnauthorized]);

  useEffect(() => {
    void loadStudents();
  }, [loadStudents]);

  const uniqueCourses = Array.from(
    new Map(students.map((s) => [s.course_id, { id: s.course_id, name: s.course_name }])).values()
  );
  const uniqueBatches = Array.from(
    new Map(
      students
        .filter((s) => courseFilter === 'all' || s.course_id === courseFilter)
        .map((s) => [s.batch_id, { id: s.batch_id, name: `${s.batch_name} (${s.batch_code})` }])
    ).values()
  );

  const visible = students.filter((s) => {
    if (courseFilter !== 'all' && s.course_id !== courseFilter) return false;
    if (batchFilter !== 'all' && s.batch_id !== batchFilter) return false;
    return true;
  });

  return (
    <View style={styles.root}>
      <View style={styles.heroCard}>
        <Text style={styles.heroTitle}>👥 {t('My Students', 'என் மாணவர்கள்')}</Text>
        <Text style={styles.heroSub}>
          {t(
            'Students assigned across your course batches with live attendance, quiz performance & progress.',
            'உங்கள் குழுக்களில் உள்ள மாணவர்களின் வருகை, வினாடி வினா மதிப்பெண் & கற்றல் முன்னேற்றம்.'
          )}
        </Text>
      </View>

      <View style={styles.filterCard}>
        <View style={styles.actionRow}>
          <Pressable
            onPress={() => {
              setCourseFilter('all');
              setBatchFilter('all');
            }}
            style={[styles.pillChoice, courseFilter === 'all' && styles.pillChoiceActive]}
          >
            <Text style={styles.pillTxt}>All Courses</Text>
          </Pressable>
          {uniqueCourses.map((c) => (
            <Pressable
              key={c.id}
              onPress={() => {
                setCourseFilter(c.id);
                setBatchFilter('all');
              }}
              style={[styles.pillChoice, courseFilter === c.id && styles.pillChoiceActive]}
            >
              <Text style={styles.pillTxt}>{c.name}</Text>
            </Pressable>
          ))}
        </View>
        {uniqueBatches.length > 0 ? (
          <View style={styles.actionRow}>
            <Pressable
              onPress={() => setBatchFilter('all')}
              style={[styles.pillChoice, batchFilter === 'all' && styles.pillChoiceActive]}
            >
              <Text style={styles.pillTxt}>All Batches</Text>
            </Pressable>
            {uniqueBatches.map((b) => (
              <Pressable
                key={b.id}
                onPress={() => setBatchFilter(b.id)}
                style={[styles.pillChoice, batchFilter === b.id && styles.pillChoiceActive]}
              >
                <Text style={styles.pillTxt}>{b.name}</Text>
              </Pressable>
            ))}
          </View>
        ) : null}
      </View>

      {loading ? <ActivityIndicator size="large" color="#16A34A" /> : null}

      <ScrollView style={{ maxHeight: 520 }} contentContainerStyle={{ gap: 8 }}>
        {visible.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTxt}>No students assigned to your batches yet.</Text>
          </View>
        ) : (
          visible.map((s) => (
            <View key={`${s.batch_id}-${s.student_id}`} style={styles.rosterRow}>
              <View style={{ flex: 1, minWidth: 160, gap: 2 }}>
                <Text style={styles.rosterStudentName}>
                  🎓 {s.student_name} ({s.student_code}) • Class {s.class_level}
                </Text>
                <Text style={styles.batchMeta}>
                  {s.course_name} • {s.batch_name} ({s.batch_code})
                </Text>
              </View>
              <View style={styles.metricsGroup}>
                <View style={styles.metricPill}>
                  <Text style={styles.metricTxt}>📋 {s.attendance_percent}% Att</Text>
                </View>
                <View style={styles.metricPill}>
                  <Text style={styles.metricTxt}>🏆 {s.quiz_performance_percent}% Quiz</Text>
                </View>
                <View style={styles.metricPill}>
                  <Text style={styles.metricTxt}>⭐ {s.learning_xp} XP</Text>
                </View>
              </View>
            </View>
          ))
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { width: '100%', gap: 12 },
  heroCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: radii.xl,
    borderWidth: 1.5,
    borderColor: '#BBF7D0',
    padding: 16,
    gap: 4,
  },
  heroTitle: { fontSize: 20, fontWeight: '900', color: '#14532D' },
  heroSub: { fontSize: 13, fontWeight: '600', color: '#475569' },
  emptyCard: {
    backgroundColor: '#FFFBEB',
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: '#FDE68A',
    padding: 20,
    alignItems: 'center',
  },
  emptyTxt: { fontSize: 13.5, fontWeight: '800', color: '#92400E', textAlign: 'center' },
  batchCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 2,
    borderColor: '#BBF7D0',
    padding: 14,
    gap: 10,
  },
  batchTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 },
  batchTitle: { fontSize: 15.5, fontWeight: '900', color: '#0F172A' },
  batchMeta: { fontSize: 12.5, fontWeight: '700', color: '#475569' },
  actionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
  rosterBtn: { backgroundColor: '#EFF6FF', borderRadius: 999, borderWidth: 1.5, borderColor: '#93C5FD', paddingHorizontal: 12, paddingVertical: 7 },
  rosterBtnTxt: { fontSize: 12.5, fontWeight: '800', color: '#1D4ED8' },
  schedBtn: { backgroundColor: '#16A34A', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7 },
  schedBtnTxt: { fontSize: 12.5, fontWeight: '900', color: '#FFFFFF' },
  rosterBox: { backgroundColor: '#F8FAFC', borderRadius: 12, padding: 10, gap: 6, borderWidth: 1, borderColor: '#E2E8F0' },
  rosterBoxHeading: { fontSize: 12.5, fontWeight: '900', color: '#14532D' },
  rosterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 10,
  },
  rosterStudentName: { fontSize: 13.5, fontWeight: '800', color: '#0F172A' },
  filterCard: { backgroundColor: '#FFFFFF', borderRadius: 14, borderWidth: 1, borderColor: '#E2E8F0', padding: 12, gap: 8 },
  pillChoice: { backgroundColor: '#F1F5F9', borderRadius: 999, paddingHorizontal: 11, paddingVertical: 6 },
  pillChoiceActive: { backgroundColor: '#DCFCE7', borderWidth: 1.5, borderColor: '#16A34A' },
  pillTxt: { fontSize: 12, fontWeight: '800', color: '#1E293B' },
  metricsGroup: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  metricPill: { backgroundColor: '#F0FDF4', borderRadius: 999, borderWidth: 1, borderColor: '#BBF7D0', paddingHorizontal: 9, paddingVertical: 4 },
  metricTxt: { fontSize: 11.5, fontWeight: '800', color: '#14532D' },
});
