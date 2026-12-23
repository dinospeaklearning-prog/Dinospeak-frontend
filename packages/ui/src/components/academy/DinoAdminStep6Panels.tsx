import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Modal, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useLanguage } from '../../theme/LanguageContext';
import { radii } from '../../theme/tokens';
import {
  AttendancePolicyOut,
  AttendanceRecordOut,
  RecordingClassOut,
  formatDurationClock,
  resolveAcademyAssetUrl,
} from './AcademyTypes';

export function DinoAdminRecordedReviewPanel({
  apiUrl,
  adminToken,
  onSessionExpired,
}: {
  apiUrl: string;
  adminToken: string;
  onSessionExpired?: () => void;
}) {
  const { t } = useLanguage();
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [items, setItems] = useState<RecordingClassOut[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [rejectTarget, setRejectTarget] = useState<RecordingClassOut | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [previewItem, setPreviewItem] = useState<{ rec: RecordingClassOut; streamUrl: string } | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const loadList = useCallback(async () => {
    setLoading(true);
    try {
      const p = new URLSearchParams();
      if (statusFilter !== 'all') p.set('status', statusFilter);
      if (search.trim()) p.set('search', search.trim());
      const res = await fetch(`${apiUrl}/admin/academy/recorded?${p.toString()}`, {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      if (res.status === 401) {
        onSessionExpired?.();
        return;
      }
      if (res.ok) setItems((await res.json()) as RecordingClassOut[]);
    } finally {
      setLoading(false);
    }
  }, [adminToken, apiUrl, onSessionExpired, search, statusFilter]);

  useEffect(() => {
    void loadList();
  }, [loadList]);

  async function handleReview(classId: number, action: 'approve_publish' | 'reject' | 'unpublish', reason = '') {
    setBusyId(classId);
    setMsg(null);
    try {
      const res = await fetch(`${apiUrl}/admin/academy/recorded/${classId}/review`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify({ action, rejection_reason: reason }),
      });
      if (res.status === 401) {
        onSessionExpired?.();
        return;
      }
      if (res.ok) {
        setRejectTarget(null);
        setRejectReason('');
        setMsg(
          action === 'approve_publish'
            ? t('Recording approved & published to eligible students!', 'பதிவு அங்கீகரிக்கப்பட்டு வெளியிடப்பட்டது!')
            : action === 'reject'
              ? t('Recording rejected with feedback.', 'பதிவு நிராகரிக்கப்பட்டது.')
              : t('Recording unpublished to draft.', 'பதிவு வெளியீடு நிறுத்தப்பட்டது.')
        );
        await loadList();
      }
    } finally {
      setBusyId(null);
    }
  }

  async function openPreview(rec: RecordingClassOut) {
    const res = await fetch(`${apiUrl}/admin/academy/classes/${rec.id}/preview-token`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    if (res.ok) {
      const body = await res.json();
      const full = resolveAcademyAssetUrl(apiUrl, body.stream_url) || body.stream_url;
      setPreviewItem({ rec, streamUrl: full });
    }
  }

  return (
    <View style={styles.wrap}>
      <View style={styles.card}>
        <Text style={styles.heading}>🎬 {t('Teacher Recorded Classes Review & Approval', 'ஆசிரியர் பதிவு வகுப்புகள் மதிப்பாய்வு')}</Text>
        <View style={styles.chipRow}>
          {[
            { k: 'all', lbl: t('All', 'அனைத்தும்') },
            { k: 'pending_review', lbl: t('Pending Review', 'மதிப்பாய்வில்') },
            { k: 'published', lbl: t('Published', 'வெளியிடப்பட்டது') },
            { k: 'draft', lbl: t('Draft', 'வரைவு') },
            { k: 'rejected', lbl: t('Rejected', 'நிராகரிக்கப்பட்டது') },
          ].map((f) => (
            <Pressable
              key={f.k}
              onPress={() => setStatusFilter(f.k)}
              style={[styles.chip, statusFilter === f.k && styles.chipActive]}
            >
              <Text style={[styles.chipTxt, statusFilter === f.k && styles.chipTxtActive]}>{f.lbl}</Text>
            </Pressable>
          ))}
        </View>

        <View style={styles.rowGap}>
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder={t('Search title, teacher, subject...', 'தலைப்பு, ஆசிரியர் தேடுக...')}
            style={[styles.input, { flex: 1, minWidth: 180 }]}
          />
          <Pressable onPress={() => void loadList()} style={styles.blueBtn}>
            <Text style={styles.btnTxt}>↻ {t('Refresh', 'புதுப்பி')}</Text>
          </Pressable>
        </View>

        {msg ? <Text style={styles.okTxt}>✅ {msg}</Text> : null}

        {loading ? (
          <ActivityIndicator color="#16A34A" />
        ) : items.length === 0 ? (
          <Text style={styles.emptyTxt}>{t('No recorded classes in this category.', 'இந்தப் பிரிவில் பதிவுகள் இல்லை.')}</Text>
        ) : (
          items.map((r) => {
            const stColor =
              r.status === 'published'
                ? '#15803D'
                : r.status === 'pending_review'
                  ? '#D97706'
                  : r.status === 'rejected'
                    ? '#DC2626'
                    : '#475569';
            return (
              <View key={r.id} style={styles.listRow}>
                <View style={{ flex: 1, gap: 2 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <Text style={styles.itemTitle}>{r.title}</Text>
                    <View style={[styles.badge, { backgroundColor: stColor }]}>
                      <Text style={styles.badgeTxt}>{r.status.replace('_', ' ').toUpperCase()}</Text>
                    </View>
                  </View>
                  <Text style={styles.itemMeta}>
                    👩‍🏫 {r.teacher_name} • {r.class_label} • {r.subject} • {r.board} • {r.duration_minutes}m
                  </Text>
                  {r.rejection_reason ? <Text style={styles.rejTxt}>Reason: {r.rejection_reason}</Text> : null}
                </View>

                <View style={styles.rowGap}>
                  {r.video_url ? (
                    <Pressable onPress={() => void openPreview(r)} style={styles.blueBtn}>
                      <Text style={styles.btnTxt}>▶ {t('Preview', 'பார்')}</Text>
                    </Pressable>
                  ) : null}
                  {r.status !== 'published' ? (
                    <Pressable
                      disabled={busyId === r.id}
                      onPress={() => void handleReview(r.id, 'approve_publish')}
                      style={styles.greenBtn}
                    >
                      <Text style={styles.btnTxt}>✅ {t('Approve & Publish', 'வெளியிடு')}</Text>
                    </Pressable>
                  ) : (
                    <Pressable
                      disabled={busyId === r.id}
                      onPress={() => void handleReview(r.id, 'unpublish')}
                      style={styles.amberBtn}
                    >
                      <Text style={styles.btnTxt}>📤 {t('Unpublish', 'நிறுத்து')}</Text>
                    </Pressable>
                  )}
                  {r.status !== 'rejected' ? (
                    <Pressable
                      onPress={() => {
                        setRejectTarget(r);
                        setRejectReason('');
                      }}
                      style={styles.redBtn}
                    >
                      <Text style={styles.btnTxt}>✕ {t('Reject', 'நிராகரி')}</Text>
                    </Pressable>
                  ) : null}
                </View>
              </View>
            );
          })
        )}
      </View>

      {/* REJECT REASON MODAL */}
      <Modal visible={Boolean(rejectTarget)} transparent animationType="fade" onRequestClose={() => setRejectTarget(null)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.heading}>❌ Reject "{rejectTarget?.title}"</Text>
            <TextInput
              value={rejectReason}
              onChangeText={setRejectReason}
              placeholder="Explain what the teacher should fix..."
              multiline
              style={[styles.input, { minHeight: 70 }]}
            />
            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 8 }}>
              <Pressable onPress={() => setRejectTarget(null)} style={styles.grayBtn}>
                <Text style={styles.grayBtnTxt}>Cancel</Text>
              </Pressable>
              <Pressable
                disabled={rejectReason.trim().length < 2}
                onPress={() => rejectTarget && void handleReview(rejectTarget.id, 'reject', rejectReason.trim())}
                style={[styles.redBtn, rejectReason.trim().length < 2 && { opacity: 0.5 }]}
              >
                <Text style={styles.btnTxt}>Confirm Reject</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* VIDEO PREVIEW MODAL */}
      <Modal visible={Boolean(previewItem)} transparent animationType="fade" onRequestClose={() => setPreviewItem(null)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { maxWidth: 680 }]}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={styles.heading}>🎬 {previewItem?.rec.title}</Text>
              <Pressable onPress={() => setPreviewItem(null)}>
                <Text style={{ fontSize: 18, fontWeight: '900' }}>✕</Text>
              </Pressable>
            </View>
            {Platform.OS === 'web' && previewItem ? (
              <video src={previewItem.streamUrl} controls autoPlay style={{ width: '100%', maxHeight: 360, borderRadius: 12, backgroundColor: '#000' }} />
            ) : null}
          </View>
        </View>
      </Modal>
    </View>
  );
}

export function DinoAdminAttendanceReportsPanel({
  apiUrl,
  adminToken,
  onSessionExpired,
}: {
  apiUrl: string;
  adminToken: string;
  onSessionExpired?: () => void;
}) {
  const { t } = useLanguage();
  const [loading, setLoading] = useState(true);
  const [report, setReport] = useState<Record<string, any> | null>(null);
  const [search, setSearch] = useState('');
  const [classFilter, setClassFilter] = useState<string>('');
  const [minPct, setMinPct] = useState('75');
  const [graceMins, setGraceMins] = useState('10');
  const [minDurMins, setMinDurMins] = useState('5');
  const [savingPol, setSavingPol] = useState(false);
  const [polMsg, setPolMsg] = useState<string | null>(null);

  const loadReports = useCallback(async () => {
    setLoading(true);
    try {
      const p = new URLSearchParams();
      if (classFilter.trim()) p.set('class_level', classFilter.trim());
      if (search.trim()) p.set('search', search.trim());
      const res = await fetch(`${apiUrl}/admin/academy/reports?${p.toString()}`, {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      if (res.status === 401) {
        onSessionExpired?.();
        return;
      }
      if (res.ok) {
        const body = await res.json();
        setReport(body);
        const pol = body.policy as AttendancePolicyOut | undefined;
        if (pol) {
          setMinPct(String(pol.present_min_percent));
          setGraceMins(String(pol.late_join_grace_minutes));
          setMinDurMins(String(pol.min_duration_minutes));
        }
      }
    } finally {
      setLoading(false);
    }
  }, [adminToken, apiUrl, classFilter, onSessionExpired, search]);

  useEffect(() => {
    void loadReports();
  }, [loadReports]);

  async function savePolicy() {
    setSavingPol(true);
    setPolMsg(null);
    try {
      const res = await fetch(`${apiUrl}/admin/academy/attendance-policy`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify({
          present_min_percent: Math.max(25, Math.min(100, Number(minPct) || 75)),
          late_join_grace_minutes: Math.max(1, Math.min(60, Number(graceMins) || 10)),
          min_duration_minutes: Math.max(1, Math.min(60, Number(minDurMins) || 5)),
        }),
      });
      if (res.ok) {
        setPolMsg(t('Attendance thresholds saved!', 'வருகை விதிகள் சேமிக்கப்பட்டன!'));
        await loadReports();
      }
    } finally {
      setSavingPol(false);
    }
  }

  const kpis = report?.kpis || {};
  const records = (report?.attendance_records || []) as AttendanceRecordOut[];
  const quizReps = (report?.quiz_reports || []) as Array<Record<string, any>>;
  const teacherSum = (report?.teacher_summary || []) as Array<Record<string, any>>;

  return (
    <View style={styles.wrap}>
      {/* KPI CARDS */}
      <View style={styles.kpiGrid}>
        {[
          { lbl: t('Conducted Classes', 'நடத்தப்பட்ட வகுப்புகள்'), val: kpis.total_conducted_classes ?? 0, bg: '#EEF2FF' },
          { lbl: t('Attended Entries', 'பங்கேற்றவர்கள்'), val: kpis.actual_attended_entries ?? 0, bg: '#E0F2FE' },
          { lbl: t('Avg Attendance', 'சராசரி வருகை'), val: `${kpis.average_attendance_percent ?? 0}%`, bg: '#DCFCE7' },
          { lbl: t('Live Quizzes Run', 'நேரலை வினாடி-வினா'), val: kpis.total_live_quizzes ?? 0, bg: '#FEF3C7' },
          { lbl: t('Quiz Responses', 'வினாடி-வினா பதில்கள்'), val: kpis.total_quiz_responses ?? 0, bg: '#FCE7F3' },
        ].map((k, idx) => (
          <View key={idx} style={[styles.kpiCard, { backgroundColor: k.bg }]}>
            <Text style={styles.kpiNum}>{k.val}</Text>
            <Text style={styles.kpiLbl}>{k.lbl}</Text>
          </View>
        ))}
      </View>

      {/* CONFIGURABLE ATTENDANCE THRESHOLDS */}
      <View style={styles.card}>
        <Text style={styles.heading}>⚖️ {t('Configurable Attendance Rules', 'வகுப்பு வருகை விதிகள்')}</Text>
        <View style={styles.rowGap}>
          <View style={{ flex: 1, minWidth: 140 }}>
            <Text style={styles.lbl}>Present Min %</Text>
            <TextInput value={minPct} onChangeText={setMinPct} keyboardType="numeric" style={styles.input} />
          </View>
          <View style={{ flex: 1, minWidth: 140 }}>
            <Text style={styles.lbl}>Late Grace (mins)</Text>
            <TextInput value={graceMins} onChangeText={setGraceMins} keyboardType="numeric" style={styles.input} />
          </View>
          <View style={{ flex: 1, minWidth: 140 }}>
            <Text style={styles.lbl}>Min Duration (mins)</Text>
            <TextInput value={minDurMins} onChangeText={setMinDurMins} keyboardType="numeric" style={styles.input} />
          </View>
          <Pressable disabled={savingPol} onPress={() => void savePolicy()} style={[styles.greenBtn, { alignSelf: 'flex-end' }]}>
            <Text style={styles.btnTxt}>{savingPol ? '...' : t('Save Policy', 'விதியைச் சேமி')}</Text>
          </Pressable>
        </View>
        {polMsg ? <Text style={styles.okTxt}>✅ {polMsg}</Text> : null}
      </View>

      {/* FILTERS */}
      <View style={styles.card}>
        <View style={styles.rowGap}>
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder={t('Search student or class...', 'மாணவர் அல்லது வகுப்பு தேடுக...')}
            style={[styles.input, { flex: 1, minWidth: 180 }]}
          />
          <TextInput
            value={classFilter}
            onChangeText={setClassFilter}
            placeholder="Class (1-12)"
            keyboardType="numeric"
            style={[styles.input, { width: 120 }]}
          />
          <Pressable onPress={() => void loadReports()} style={styles.blueBtn}>
            <Text style={styles.btnTxt}>↻ {t('Filter', 'வடிகட்டு')}</Text>
          </Pressable>
        </View>
      </View>

      {loading ? (
        <ActivityIndicator color="#16A34A" />
      ) : (
        <>
          {/* TEACHER-WISE SUMMARY */}
          <View style={styles.card}>
            <Text style={styles.heading}>👩‍🏫 {t('Teacher-Wise Attendance Summary', 'ஆசிரியர் வாரியான வருகை')}</Text>
            {teacherSum.length === 0 ? (
              <Text style={styles.emptyTxt}>No conducted class attendance yet.</Text>
            ) : (
              teacherSum.map((ts, idx) => (
                <View key={idx} style={styles.listRow}>
                  <Text style={styles.itemTitle}>{ts.teacher_name}</Text>
                  <Text style={styles.itemMeta}>
                    {ts.conducted_classes} classes • {ts.present_count}/{ts.total_records} present • Avg {ts.avg_attendance_percent}%
                  </Text>
                </View>
              ))
            )}
          </View>

          {/* LIVE QUIZ PERFORMANCE */}
          <View style={styles.card}>
            <Text style={styles.heading}>🏆 {t('Live Quiz Performance Reports', 'நேரலை வினாடி-வினா அறிக்கைகள்')}</Text>
            {quizReps.length === 0 ? (
              <Text style={styles.emptyTxt}>No live quizzes conducted yet.</Text>
            ) : (
              quizReps.map((qr) => (
                <View key={qr.live_quiz_id} style={styles.listRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.itemTitle}>
                      {qr.quiz_title} — Class {qr.class_level} ({qr.subject})
                    </Text>
                    <Text style={styles.itemMeta}>
                      {qr.participants_count} participants • {qr.responses_count} responses • Avg {qr.avg_score} pts
                      {qr.top_winner ? ` • 🥇 ${qr.top_winner}` : ''}
                    </Text>
                  </View>
                </View>
              ))
            )}
          </View>

          {/* STUDENT ATTENDANCE LOGS */}
          <View style={styles.card}>
            <Text style={styles.heading}>📋 {t('Student Attendance Details', 'மாணவர் வருகைப் பதிவுகள்')} ({records.length})</Text>
            {records.length === 0 ? (
              <Text style={styles.emptyTxt}>No matching attendance entries.</Text>
            ) : (
              records.slice(0, 60).map((r, i) => (
                <View key={`${r.class_id}_${r.student_id}_${i}`} style={styles.listRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.itemTitle}>
                      {r.student_name} (Class {r.class_level}) — {r.class_title}
                    </Text>
                    <Text style={styles.itemMeta}>
                      {formatDurationClock(r.total_duration_seconds)} / {formatDurationClock(r.actual_class_duration_seconds)} •{' '}
                      {r.attendance_percent}% • {r.attendance_status.toUpperCase()}
                    </Text>
                  </View>
                </View>
              ))
            )}
          </View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 14 },
  card: { backgroundColor: '#FFFFFF', borderRadius: 18, borderWidth: 1.5, borderColor: '#BBF7D0', padding: 15, gap: 10 },
  heading: { fontSize: 15.5, fontWeight: '900', color: '#064E3B' },
  lbl: { fontSize: 11.5, fontWeight: '800', color: '#334155', marginBottom: 3 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { backgroundColor: '#F1F5F9', borderRadius: radii.pill, paddingHorizontal: 11, paddingVertical: 5, borderWidth: 1, borderColor: '#CBD5E1' },
  chipActive: { backgroundColor: '#15803D', borderColor: '#14532D' },
  chipTxt: { fontSize: 12, fontWeight: '800', color: '#334155' },
  chipTxtActive: { color: '#FFFFFF' },
  rowGap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
  input: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
    fontSize: 13,
    color: '#0F172A',
  },
  blueBtn: { backgroundColor: '#0284C7', borderRadius: radii.pill, paddingHorizontal: 12, paddingVertical: 7 },
  greenBtn: { backgroundColor: '#16A34A', borderRadius: radii.pill, paddingHorizontal: 12, paddingVertical: 7 },
  amberBtn: { backgroundColor: '#D97706', borderRadius: radii.pill, paddingHorizontal: 12, paddingVertical: 7 },
  redBtn: { backgroundColor: '#DC2626', borderRadius: radii.pill, paddingHorizontal: 12, paddingVertical: 7 },
  grayBtn: { backgroundColor: '#E2E8F0', borderRadius: radii.pill, paddingHorizontal: 12, paddingVertical: 7 },
  btnTxt: { color: '#FFFFFF', fontSize: 12, fontWeight: '900' },
  grayBtnTxt: { color: '#334155', fontSize: 12, fontWeight: '900' },
  okTxt: { color: '#15803D', fontSize: 12.5, fontWeight: '800' },
  rejTxt: { color: '#DC2626', fontSize: 12, fontWeight: '700' },
  emptyTxt: { color: '#64748B', fontSize: 12.5, fontWeight: '600', textAlign: 'center', paddingVertical: 10 },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    flexWrap: 'wrap',
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 11,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  itemTitle: { fontSize: 13.5, fontWeight: '900', color: '#0F172A' },
  itemMeta: { fontSize: 11.5, fontWeight: '600', color: '#64748B' },
  badge: { borderRadius: radii.pill, paddingHorizontal: 8, paddingVertical: 2 },
  badgeTxt: { fontSize: 10, fontWeight: '900', color: '#FFFFFF' },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  kpiCard: { flex: 1, minWidth: 115, borderRadius: 14, padding: 12, alignItems: 'center', borderWidth: 1, borderColor: '#E2E8F0' },
  kpiNum: { fontSize: 20, fontWeight: '900', color: '#0F172A' },
  kpiLbl: { fontSize: 11.5, fontWeight: '800', color: '#475569', textAlign: 'center' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.55)', justifyContent: 'center', alignItems: 'center', padding: 16 },
  modalCard: { width: '100%', maxWidth: 480, backgroundColor: '#FFFFFF', borderRadius: 20, padding: 18, gap: 10 },
});
