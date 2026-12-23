import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useLanguage } from '../../theme/LanguageContext';
import { radii } from '../../theme/tokens';
import { TeacherAttendanceSummaryOut, formatDurationClock } from '../academy/AcademyTypes';

export interface DinoTeacherAttendancePanelProps {
  apiUrl: string;
  teacherToken: string;
  eligibleClasses: number[];
  assignedClasses: Array<{ id: number; title: string; class_level: number; subject: string }>;
  onSessionExpired?: () => void;
}

export function DinoTeacherAttendancePanel({
  apiUrl,
  teacherToken,
  eligibleClasses,
  assignedClasses,
  onSessionExpired,
}: DinoTeacherAttendancePanelProps) {
  const { t } = useLanguage();
  const [data, setData] = useState<TeacherAttendanceSummaryOut | null>(null);
  const [loading, setLoading] = useState(true);
  const [classId, setClassId] = useState<number | null>(null);
  const [classLevel, setClassLevel] = useState<number | null>(null);
  const [dateIst, setDateIst] = useState('');
  const [search, setSearch] = useState('');
  const [exportMsg, setExportMsg] = useState<string | null>(null);

  const loadAttendance = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (classId !== null) params.set('class_id', String(classId));
      if (classLevel !== null) params.set('class_level', String(classLevel));
      if (dateIst.trim()) params.set('date_ist', dateIst.trim());
      if (search.trim()) params.set('search', search.trim());
      const qs = params.toString() ? `?${params.toString()}` : '';
      const res = await fetch(`${apiUrl}/teacher/academy/attendance${qs}`, {
        headers: { Authorization: `Bearer ${teacherToken}` },
      });
      if (res.status === 401) {
        onSessionExpired?.();
        return;
      }
      if (res.ok) setData((await res.json()) as TeacherAttendanceSummaryOut);
    } finally {
      setLoading(false);
    }
  }, [apiUrl, classId, classLevel, dateIst, onSessionExpired, search, teacherToken]);

  useEffect(() => {
    void loadAttendance();
  }, [loadAttendance]);

  async function handleExportCsv() {
    if (Platform.OS !== 'web') return;
    setExportMsg(null);
    const params = new URLSearchParams();
    if (classId !== null) params.set('class_id', String(classId));
    if (classLevel !== null) params.set('class_level', String(classLevel));
    if (dateIst.trim()) params.set('date_ist', dateIst.trim());
    const qs = params.toString() ? `?${params.toString()}` : '';
    const res = await fetch(`${apiUrl}/teacher/academy/attendance/export${qs}`, {
      headers: { Authorization: `Bearer ${teacherToken}` },
    });
    if (!res.ok) {
      setExportMsg(t('Could not export CSV.', 'CSV ஏற்றுமதி தோல்வியடைந்தது.'));
      return;
    }
    const text = await res.text();
    const blob = new Blob([text], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'dinospeak_attendance_report.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setExportMsg(t('Attendance CSV downloaded.', 'வருகைப் பதிவு CSV பதிவிறக்கப்பட்டது.'));
  }

  return (
    <View style={styles.wrap}>
      {/* RULE TRANSPARENCY BANNER */}
      {data?.policy?.rule_summary ? (
        <View style={styles.ruleBanner}>
          <Text style={styles.ruleTxt}>⚖️ {data.policy.rule_summary}</Text>
        </View>
      ) : null}

      {/* KPI GRID */}
      <View style={styles.kpiGrid}>
        {[
          { lbl: t('Eligible Students', 'தகுதியான மாணவர்கள்'), val: data?.total_eligible_students ?? 0, bg: '#EEF2FF' },
          { lbl: t('Attended', 'பங்கேற்றவர்'), val: data?.actual_attended_students ?? 0, bg: '#E0F2FE' },
          { lbl: t('Present', 'வருகை'), val: data?.present_students ?? 0, bg: '#DCFCE7' },
          { lbl: t('Late Joiners', 'தாமத வருகை'), val: data?.late_joiners ?? 0, bg: '#FEF3C7' },
          { lbl: t('Absent', 'வராதவர்'), val: data?.absent_students ?? 0, bg: '#FEE2E2' },
          { lbl: t('Avg %', 'சராசரி %'), val: `${data?.average_attendance_percent ?? 0}%`, bg: '#F0FDF4' },
        ].map((k, idx) => (
          <View key={idx} style={[styles.kpiCard, { backgroundColor: k.bg }]}>
            <Text style={styles.kpiNum}>{k.val}</Text>
            <Text style={styles.kpiLbl}>{k.lbl}</Text>
          </View>
        ))}
      </View>

      {/* FILTERS */}
      <View style={styles.filterCard}>
        <Text style={styles.sectionHeading}>🔍 {t('Filter Attendance Records', 'வருகைப் பதிவுகளை வடிகட்டு')}</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
          <Pressable onPress={() => setClassId(null)} style={[styles.chip, classId === null && styles.chipActive]}>
            <Text style={[styles.chipTxt, classId === null && styles.chipTxtActive]}>{t('All Assigned Classes', 'அனைத்து வகுப்புகள்')}</Text>
          </Pressable>
          {assignedClasses.map((ac) => (
            <Pressable key={ac.id} onPress={() => setClassId(ac.id)} style={[styles.chip, classId === ac.id && styles.chipActive]}>
              <Text style={[styles.chipTxt, classId === ac.id && styles.chipTxtActive]}>
                {ac.title} (C{ac.class_level})
              </Text>
            </Pressable>
          ))}
        </ScrollView>

        {eligibleClasses.length > 0 ? (
          <View style={styles.chipRow}>
            <Pressable onPress={() => setClassLevel(null)} style={[styles.chip, classLevel === null && styles.chipActive]}>
              <Text style={[styles.chipTxt, classLevel === null && styles.chipTxtActive]}>{t('All Levels', 'அனைத்து நிலைகள்')}</Text>
            </Pressable>
            {eligibleClasses.map((lvl) => (
              <Pressable key={lvl} onPress={() => setClassLevel(lvl)} style={[styles.chip, classLevel === lvl && styles.chipActive]}>
                <Text style={[styles.chipTxt, classLevel === lvl && styles.chipTxtActive]}>Class {lvl}</Text>
              </Pressable>
            ))}
          </View>
        ) : null}

        <View style={styles.filterInputRow}>
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder={t('Search student name...', 'மாணவர் பெயர் தேடுக...')}
            style={[styles.input, { flex: 1, minWidth: 160 }]}
          />
          <TextInput
            value={dateIst}
            onChangeText={setDateIst}
            placeholder="YYYY-MM-DD"
            style={[styles.input, { width: 135 }]}
          />
          <Pressable onPress={() => void loadAttendance()} style={styles.refreshBtn}>
            <Text style={styles.refreshTxt}>↻ {t('Refresh', 'புதுப்பி')}</Text>
          </Pressable>
          <Pressable onPress={() => void handleExportCsv()} style={styles.csvBtn}>
            <Text style={styles.csvTxt}>⬇ CSV</Text>
          </Pressable>
        </View>
        {exportMsg ? <Text style={styles.okTxt}>✅ {exportMsg}</Text> : null}
      </View>

      {/* RECORDS LIST */}
      <View style={styles.filterCard}>
        <Text style={styles.sectionHeading}>
          📋 {t(`Student Attendance (${data?.records.length ?? 0})`, `மாணவர் வருகை (${data?.records.length ?? 0})`)}
        </Text>
        {loading ? (
          <ActivityIndicator color="#16A34A" />
        ) : !data || data.records.length === 0 ? (
          <Text style={styles.emptyTxt}>
            {t(
              'No live class attendance records match the selected filters yet.',
              'தேர்ந்தெடுத்த வடிகட்டிகளுக்கு வருகைப் பதிவுகள் இன்னும் இல்லை.'
            )}
          </Text>
        ) : (
          data.records.map((r, idx) => {
            const tone =
              r.attendance_status === 'present'
                ? '#15803D'
                : r.attendance_status === 'late'
                  ? '#B45309'
                  : r.attendance_status === 'partial'
                    ? '#0284C7'
                    : '#DC2626';
            return (
              <View key={`${r.class_id}_${r.student_id}_${idx}`} style={styles.recRow}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={styles.recName}>
                    {r.student_name} • Class {r.class_level}
                  </Text>
                  <Text style={styles.recMeta}>
                    {r.class_title} ({r.subject}) {r.scheduled_date_ist ? `• ${r.scheduled_date_ist}` : ''}
                  </Text>
                  <Text style={styles.recMeta}>
                    ⏱ {formatDurationClock(r.total_duration_seconds)} / {formatDurationClock(r.actual_class_duration_seconds)} •{' '}
                    {t('Rejoins:', 'மீண்டும் இணைப்பு:')} {r.rejoin_count}
                  </Text>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 4 }}>
                  <View style={[styles.statusBadge, { backgroundColor: tone }]}>
                    <Text style={styles.statusBadgeTxt}>
                      {r.attendance_status.toUpperCase()} {r.is_late ? '• LATE' : ''}
                    </Text>
                  </View>
                  <Text style={[styles.pctTxt, { color: tone }]}>{r.attendance_percent}%</Text>
                </View>
              </View>
            );
          })
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 14 },
  ruleBanner: { backgroundColor: '#ECFDF5', borderRadius: 14, padding: 11, borderWidth: 1, borderColor: '#86EFAC' },
  ruleTxt: { fontSize: 12.5, fontWeight: '800', color: '#065F46' },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  kpiCard: { flex: 1, minWidth: 110, borderRadius: 14, padding: 12, alignItems: 'center', borderWidth: 1, borderColor: '#E2E8F0' },
  kpiNum: { fontSize: 20, fontWeight: '900', color: '#0F172A' },
  kpiLbl: { fontSize: 11.5, fontWeight: '800', color: '#475569', textAlign: 'center' },
  filterCard: { backgroundColor: '#FFFFFF', borderRadius: 18, borderWidth: 1.5, borderColor: '#BBF7D0', padding: 15, gap: 10 },
  sectionHeading: { fontSize: 15.5, fontWeight: '900', color: '#064E3B' },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { backgroundColor: '#F1F5F9', borderRadius: radii.pill, paddingHorizontal: 11, paddingVertical: 5, borderWidth: 1, borderColor: '#CBD5E1' },
  chipActive: { backgroundColor: '#15803D', borderColor: '#14532D' },
  chipTxt: { fontSize: 12, fontWeight: '800', color: '#334155' },
  chipTxtActive: { color: '#FFFFFF' },
  filterInputRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
  input: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    borderRadius: 11,
    paddingHorizontal: 11,
    paddingVertical: 8,
    fontSize: 13.5,
    color: '#0F172A',
  },
  refreshBtn: { backgroundColor: '#0284C7', borderRadius: radii.pill, paddingHorizontal: 14, paddingVertical: 9 },
  refreshTxt: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '900' },
  csvBtn: { backgroundColor: '#16A34A', borderRadius: radii.pill, paddingHorizontal: 14, paddingVertical: 9 },
  csvTxt: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '900' },
  okTxt: { color: '#15803D', fontSize: 12.5, fontWeight: '800' },
  emptyTxt: { color: '#64748B', fontSize: 13, fontWeight: '600', textAlign: 'center', paddingVertical: 14 },
  recRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: '#F8FAFC',
    borderRadius: 13,
    padding: 11,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  recName: { fontSize: 13.5, fontWeight: '900', color: '#0F172A' },
  recMeta: { fontSize: 11.5, fontWeight: '600', color: '#64748B' },
  statusBadge: { borderRadius: radii.pill, paddingHorizontal: 9, paddingVertical: 3 },
  statusBadgeTxt: { fontSize: 10.5, fontWeight: '900', color: '#FFFFFF' },
  pctTxt: { fontSize: 14, fontWeight: '900' },
});
