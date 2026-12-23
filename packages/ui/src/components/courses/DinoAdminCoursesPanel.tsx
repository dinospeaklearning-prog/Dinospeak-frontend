import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useLanguage } from '../../theme/LanguageContext';
import { radii } from '../../theme/tokens';

export interface DinoAdminCoursesPanelProps {
  apiUrl: string;
  authToken: string;
  onUnauthorized: () => void;
}

type CoursesAdminTab = 'courses' | 'registrations' | 'batches' | 'scheduling' | 'payments';

export function DinoAdminCoursesPanel({
  apiUrl,
  authToken,
  onUnauthorized,
}: DinoAdminCoursesPanelProps) {
  const { t } = useLanguage();
  const [tab, setTab] = useState<CoursesAdminTab>('courses');
  const [loading, setLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const [courses, setCourses] = useState<any[]>([]);
  const [registrations, setRegistrations] = useState<any[]>([]);
  const [batches, setBatches] = useState<any[]>([]);
  const [teachers, setTeachers] = useState<any[]>([]);
  const [teachersLoading, setTeachersLoading] = useState(false);
  const [teachersError, setTeachersError] = useState<string | null>(null);
  const [teacherPickerOpen, setTeacherPickerOpen] = useState(false);
  const [schedules, setSchedules] = useState<any[]>([]);
  const [payConfig, setPayConfig] = useState<any | null>(null);
  const [paymentLedger, setPaymentLedger] = useState<any[]>([]);
  const [payCourseFilter, setPayCourseFilter] = useState<number | 'all'>('all');
  const [payStatusFilter, setPayStatusFilter] = useState<string>('all');
  const [payBatchFilter, setPayBatchFilter] = useState<string>('all');
  const [paySearch, setPaySearch] = useState('');

  // Course Create/Edit State
  const [cEditId, setCEditId] = useState<number | null>(null);
  const [cName, setCName] = useState('');
  const [cTamilName, setCTamilName] = useState('');
  const [cDesc, setCDesc] = useState('');
  const [cBenefits, setCBenefits] = useState('');
  const [cDuration, setCDuration] = useState('8 Weeks • Interactive Live');
  const [cFee, setCFee] = useState('1499');
  const [cIconKey, setCIconKey] = useState('vedic_maths');
  const [cImageUrl, setCImageUrl] = useState('');

  // Registration Filters
  const [regCourseFilter, setRegCourseFilter] = useState<number | 'all'>('all');
  const [regStatusFilter, setRegStatusFilter] = useState<'all' | 'waiting_batch' | 'enrolled'>('all');
  const [regSearch, setRegSearch] = useState('');

  // Manual Batch Creation / Edit State
  const [bEditId, setBEditId] = useState<number | null>(null);
  const [bCourseId, setBCourseId] = useState<number | null>(null);
  const [bName, setBName] = useState('');
  const [bCode, setBCode] = useState('');
  const [bCapacity, setBCapacity] = useState('15');
  const [bTeacherId, setBTeacherId] = useState<number | null>(null);
  const [bStartDate, setBStartDate] = useState('2026-12-24');
  const [bEndDate, setBEndDate] = useState('2027-02-28');
  const [bDays, setBDays] = useState('Mon, Wed, Fri');
  const [bTiming, setBTiming] = useState('04:00 PM - 05:00 PM');
  const [bStatus, setBStatus] = useState<'active' | 'inactive' | 'completed'>('active');
  const [bSelectedSids, setBSelectedSids] = useState<Record<number, boolean>>({});
  const [transferTargetByKey, setTransferTargetByKey] = useState<Record<string, number>>({});

  // Course & Batch Live Class Scheduling State
  const [sCourseId, setSCourseId] = useState<number | null>(null);
  const [sBatchId, setSBatchId] = useState<number | null>(null);
  const [sTopic, setSTopic] = useState('');
  const [sDate, setSDate] = useState('2026-12-23');
  const [sStart, setSStart] = useState('16:00');
  const [sEnd, setSEnd] = useState('17:00');

  const authHeaders = useMemo(
    () => ({ Authorization: `Bearer ${authToken}`, 'Content-Type': 'application/json' }),
    [authToken]
  );

  const loadActiveTeachers = useCallback(async () => {
    if (!authToken) return;
    setTeachersLoading(true);
    setTeachersError(null);
    try {
      const firstRes = await fetch(`${apiUrl}/admin/teachers?status=active&page=1&page_size=50`, {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (firstRes.status === 401 || firstRes.status === 403) {
        onUnauthorized();
        return;
      }
      const firstBody = await firstRes.json().catch(() => null);
      if (!firstRes.ok) {
        setTeachers([]);
        setTeachersError(firstBody?.detail || firstBody?.error?.message || 'Could not load active teachers.');
        return;
      }
      let collected: any[] = Array.isArray(firstBody)
        ? firstBody
        : Array.isArray(firstBody?.items)
          ? firstBody.items
          : Array.isArray(firstBody?.teachers)
            ? firstBody.teachers
            : [];
      const totalPages = Number(firstBody?.total_pages || 1);
      if (totalPages > 1) {
        for (let p = 2; p <= totalPages; p += 1) {
          const pRes = await fetch(`${apiUrl}/admin/teachers?status=active&page=${p}&page_size=50`, {
            headers: { Authorization: `Bearer ${authToken}` },
          });
          if (pRes.ok) {
            const pBody = await pRes.json().catch(() => null);
            const pItems = Array.isArray(pBody) ? pBody : pBody?.items || pBody?.teachers || [];
            collected = collected.concat(pItems);
          }
        }
      }
      const activeOnly = collected.filter((tc) => tc && tc.is_active !== false);
      setTeachers(activeOnly);
      setBTeacherId((prev) => (prev && activeOnly.some((tc) => tc.id === prev) ? prev : null));
    } catch {
      setTeachersError('Network error while loading active teachers.');
    } finally {
      setTeachersLoading(false);
    }
  }, [apiUrl, authToken, onUnauthorized]);

  const loadAll = useCallback(async () => {
    if (!authToken) return;
    setLoading(true);
    try {
      const [cRes, rRes, bRes, sRes, pcRes, plRes] = await Promise.all([
        fetch(`${apiUrl}/admin/courses`, { headers: { Authorization: `Bearer ${authToken}` } }),
        fetch(`${apiUrl}/admin/courses/registrations`, { headers: { Authorization: `Bearer ${authToken}` } }),
        fetch(`${apiUrl}/admin/courses/batches`, { headers: { Authorization: `Bearer ${authToken}` } }),
        fetch(`${apiUrl}/admin/courses/schedule`, { headers: { Authorization: `Bearer ${authToken}` } }),
        fetch(`${apiUrl}/admin/payments/config-status`, { headers: { Authorization: `Bearer ${authToken}` } }),
        fetch(`${apiUrl}/admin/payments/transactions`, { headers: { Authorization: `Bearer ${authToken}` } }),
        loadActiveTeachers(),
      ]);
      if ([cRes, rRes, bRes, sRes, pcRes, plRes].some((r) => r.status === 401 || r.status === 403)) {
        onUnauthorized();
        return;
      }
      if (cRes.ok) {
        const list = await cRes.json();
        setCourses(list);
        if (list.length > 0) {
          setBCourseId((prev) => prev || list[0].id);
          setSCourseId((prev) => prev || list[0].id);
        }
      }
      if (rRes.ok) setRegistrations(await rRes.json());
      if (bRes.ok) setBatches(await bRes.json());
      if (sRes.ok) setSchedules(await sRes.json());
      if (pcRes.ok) setPayConfig(await pcRes.json());
      if (plRes.ok) setPaymentLedger(await plRes.json());
    } finally {
      setLoading(false);
    }
  }, [apiUrl, authToken, loadActiveTeachers, onUnauthorized]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const resetCourseForm = () => {
    setCEditId(null);
    setCName('');
    setCTamilName('');
    setCDesc('');
    setCBenefits('');
    setCDuration('8 Weeks • Interactive Live');
    setCFee('1499');
    setCIconKey('vedic_maths');
    setCImageUrl('');
  };

  const handleSaveCourse = async () => {
    setErrMsg(null);
    setStatusMsg(null);
    if (!cName.trim()) {
      setErrMsg('Course name is required.');
      return;
    }
    const benefitsArr = cBenefits
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    const payload = {
      name: cName.trim(),
      tamil_name: cTamilName.trim() || cName.trim(),
      description: cDesc.trim(),
      tamil_description: cDesc.trim(),
      benefits: benefitsArr,
      tamil_benefits: benefitsArr,
      illustration_key: cIconKey,
      image_url: cImageUrl.trim() || null,
      duration_label: cDuration.trim() || '8 Weeks',
      fee_amount: Math.max(0, Number(cFee) || 0),
      is_active: true,
    };
    const res = await fetch(
      cEditId ? `${apiUrl}/admin/courses/${cEditId}` : `${apiUrl}/admin/courses`,
      {
        method: cEditId ? 'PATCH' : 'POST',
        headers: authHeaders,
        body: JSON.stringify(payload),
      }
    );
    const body = await res.json().catch(() => null);
    if (!res.ok) {
      setErrMsg(body?.detail || 'Failed to save course.');
      return;
    }
    setStatusMsg(cEditId ? 'Course updated cleanly!' : 'New course created!');
    resetCourseForm();
    await loadAll();
  };

  const handleToggleCourseActive = async (courseId: number, nextVal: boolean) => {
    const res = await fetch(`${apiUrl}/admin/courses/${courseId}`, {
      method: 'PATCH',
      headers: authHeaders,
      body: JSON.stringify({ is_active: nextVal }),
    });
    if (res.ok) {
      setStatusMsg(nextVal ? 'Course activated.' : 'Course deactivated.');
      await loadAll();
    }
  };

  const resetBatchForm = () => {
    setBEditId(null);
    setBName('');
    setBCode('');
    setBCapacity('15');
    setBDays('Mon, Wed, Fri');
    setBTiming('04:00 PM - 05:00 PM');
    setBStatus('active');
    setBTeacherId(null);
    setTeacherPickerOpen(false);
    setBSelectedSids({});
  };

  const handleSaveBatch = async () => {
    setErrMsg(null);
    setStatusMsg(null);
    const validTeacher = teachers.find((tc) => tc.id === bTeacherId && tc.is_active !== false);
    if (!bCourseId || !bName.trim() || !bCode.trim() || !validTeacher) {
      setErrMsg('Course, Batch Name, Unique Batch ID, and a valid Active Teacher selection are required.');
      return;
    }
    const chosenIds = Object.entries(bSelectedSids)
      .filter(([, checked]) => checked)
      .map(([sid]) => Number(sid));

    if (bEditId) {
      const res = await fetch(`${apiUrl}/admin/courses/batches/${bEditId}`, {
        method: 'PATCH',
        headers: authHeaders,
        body: JSON.stringify({
          batch_name: bName.trim(),
          batch_code: bCode.trim().toUpperCase(),
          capacity: Math.max(1, Number(bCapacity) || 15),
          teacher_id: bTeacherId,
          start_date: bStartDate.trim(),
          end_date: bEndDate.trim(),
          class_days: bDays.trim(),
          class_timing: bTiming.trim(),
          status: bStatus,
        }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        setErrMsg(body?.detail || 'Could not update batch.');
        return;
      }
      if (chosenIds.length > 0) {
        await fetch(`${apiUrl}/admin/courses/batches/${bEditId}/students`, {
          method: 'POST',
          headers: authHeaders,
          body: JSON.stringify({ student_ids: chosenIds }),
        });
      }
      setStatusMsg('Batch updated and synchronized cleanly!');
    } else {
      const res = await fetch(`${apiUrl}/admin/courses/batches`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          course_id: bCourseId,
          batch_name: bName.trim(),
          batch_code: bCode.trim().toUpperCase(),
          capacity: Math.max(1, Number(bCapacity) || 15),
          teacher_id: bTeacherId,
          student_ids: chosenIds,
          start_date: bStartDate.trim(),
          end_date: bEndDate.trim(),
          class_days: bDays.trim(),
          class_timing: bTiming.trim(),
          status: bStatus,
        }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        setErrMsg(body?.detail || 'Could not create batch.');
        return;
      }
      setStatusMsg(`Batch '${body.batch_name}' created with ${body.assigned_count} students!`);
    }
    resetBatchForm();
    await loadAll();
  };

  const handleRemoveFromBatch = async (batchId: number, studentId: number) => {
    setErrMsg(null);
    const res = await fetch(`${apiUrl}/admin/courses/batches/${batchId}/students/${studentId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${authToken}` },
    });
    if (res.ok) {
      setStatusMsg('Removed student from batch (attendance history preserved).');
      await loadAll();
    }
  };

  const handleTransferStudent = async (studentId: number, targetBatchId: number) => {
    setErrMsg(null);
    const res = await fetch(`${apiUrl}/admin/courses/batches/transfer`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ student_id: studentId, target_batch_id: targetBatchId }),
    });
    const body = await res.json().catch(() => null);
    if (!res.ok) {
      setErrMsg(body?.detail || 'Transfer failed.');
      return;
    }
    setStatusMsg(`Transferred student to ${body.batch_name}!`);
    await loadAll();
  };

  const handleScheduleCourseClass = async () => {
    setErrMsg(null);
    setStatusMsg(null);
    if (!sCourseId || !sBatchId || !sTopic.trim() || !sDate.trim() || !sStart.trim() || !sEnd.trim()) {
      setErrMsg('Course, Batch, Lesson/Topic, Date, Start Time, and End Time are required.');
      return;
    }
    const res = await fetch(`${apiUrl}/admin/courses/schedule`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        course_id: sCourseId,
        batch_id: sBatchId,
        topic: sTopic.trim(),
        class_date: sDate.trim(),
        start_time: sStart.trim(),
        end_time: sEnd.trim(),
        publish_now: true,
      }),
    });
    const body = await res.json().catch(() => null);
    if (!res.ok) {
      setErrMsg(body?.detail || 'Could not schedule class.');
      return;
    }
    setStatusMsg(`Scheduled "${body.topic}" for ${body.batch_name} (${body.teacher_name})!`);
    setSTopic('');
    await loadAll();
  };

  const handleUpdateRefundStatus = async (txId: number, refundStatus: 'initiated' | 'processed') => {
    setErrMsg(null);
    const res = await fetch(`${apiUrl}/admin/payments/transactions/${txId}/refund-status`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ refund_status: refundStatus }),
    });
    const body = await res.json().catch(() => null);
    if (!res.ok) {
      setErrMsg(body?.detail || 'Could not update refund status.');
      return;
    }
    setStatusMsg(`Updated refund status to ${refundStatus.toUpperCase()}.`);
    await loadAll();
  };

  const handleKeepManualUnpaidPolicy = async () => {
    setErrMsg(null);
    const res = await fetch(`${apiUrl}/admin/payments/migration-policy`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ policy: 'keep_manual_unpaid_authorized', registration_ids: [] }),
    });
    const body = await res.json().catch(() => null);
    if (res.ok) {
      setStatusMsg(body?.note || 'Existing manual unpaid enrollments preserved without marking Paid.');
      await loadAll();
    }
  };

  const filteredPayments = paymentLedger.filter((p) => {
    if (payCourseFilter !== 'all' && p.course_id !== payCourseFilter) return false;
    if (payStatusFilter !== 'all' && p.payment_status !== payStatusFilter) return false;
    if (payBatchFilter !== 'all' && p.batch_allocation_status !== payBatchFilter) return false;
    if (paySearch.trim()) {
      const q = paySearch.trim().toLowerCase();
      const hay = `${p.student_name} ${p.student_code} ${p.email} ${p.course_name} ${p.transaction_reference || ''} ${p.razorpay_order_id || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const filteredRegistrations = registrations.filter((r) => {
    if (regCourseFilter !== 'all' && r.course_id !== regCourseFilter) return false;
    if (regStatusFilter !== 'all' && r.status !== regStatusFilter) return false;
    if (regSearch.trim()) {
      const q = regSearch.trim().toLowerCase();
      const hay = `${r.student_name} ${r.student_code} ${r.email} ${r.phone_number} ${r.course_name}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const eligibleForSelectedCourse = registrations.filter(
    (r) => r.course_id === bCourseId && r.status !== 'inactive'
  );

  const batchesForScheduleCourse = batches.filter(
    (b) => b.course_id === sCourseId && b.status === 'active'
  );
  const selectedScheduleBatch = batchesForScheduleCourse.find((b) => b.id === sBatchId) || null;

  return (
    <View style={styles.root}>
      <View style={styles.headCard}>
        <Text style={styles.headTitle}>
          🎓 {t('Courses & Manual Batch Management', 'பாடப்பிரிவுகள் & குழு மேலாண்மை')}
        </Text>
        <Text style={styles.headSub}>
          {t(
            'Manage Vedic Maths, Abacus, Phonics & Chess, view student registrations, manually create batches, assign teachers & schedule live classes.',
            'பாடப்பிரிவுகள், மாணவர் பதிவுகள், கைமுறை குழு உருவாக்கம், ஆசிரியர் ஒதுக்கீடு & நேரலை வகுப்பு அட்டவணை.'
          )}
        </Text>
      </View>

      <View style={styles.tabsRow}>
        {(
          [
            { id: 'courses', lbl: `📚 All Courses (${courses.length})` },
            { id: 'registrations', lbl: `📝 Registered Students (${registrations.length})` },
            { id: 'batches', lbl: `🧩 Batch Management (${batches.length})` },
            { id: 'scheduling', lbl: `📅 Course Class Scheduling (${schedules.length})` },
            { id: 'payments', lbl: `💳 Payments & Razorpay (${paymentLedger.length})` },
          ] as const
        ).map((tb) => (
          <Pressable
            key={tb.id}
            accessibilityRole="button"
            onPress={() => setTab(tb.id)}
            style={[styles.tabBtn, tab === tb.id && styles.tabBtnActive]}
          >
            <Text style={[styles.tabTxt, tab === tb.id && styles.tabTxtActive]}>{tb.lbl}</Text>
          </Pressable>
        ))}
      </View>

      {statusMsg ? (
        <View style={styles.okBanner}>
          <Text style={styles.okTxt}>✅ {statusMsg}</Text>
        </View>
      ) : null}
      {errMsg ? (
        <View style={styles.errBanner}>
          <Text style={styles.errTxt}>⚠️ {errMsg}</Text>
        </View>
      ) : null}
      {loading ? <ActivityIndicator size="large" color="#16A34A" /> : null}

      {/* ── TAB 1: ALL COURSES ───────────────────────────────────────────── */}
      {tab === 'courses' ? (
        <View style={{ gap: 12 }}>
          <View style={styles.formCard}>
            <Text style={styles.formTitle}>
              {cEditId ? `✏️ Edit Course #${cEditId}` : '➕ Create New Course'}
            </Text>
            <View style={styles.formRow}>
              <TextInput value={cName} onChangeText={setCName} placeholder="Course Name (EN)" style={styles.input} />
              <TextInput value={cTamilName} onChangeText={setCTamilName} placeholder="Tamil Name (TA)" style={styles.input} />
              <TextInput value={cDuration} onChangeText={setCDuration} placeholder="Duration (e.g. 8 Weeks)" style={styles.input} />
              <TextInput value={cFee} onChangeText={setCFee} placeholder="Future Fee (INR)" style={[styles.input, { maxWidth: 140 }]} />
            </View>
            <TextInput value={cDesc} onChangeText={setCDesc} placeholder="Course description..." style={styles.input} />
            <TextInput
              value={cBenefits}
              onChangeText={setCBenefits}
              multiline
              placeholder="Learning benefits (one per line)..."
              style={[styles.input, { minHeight: 54 }]}
            />
            <View style={styles.formRow}>
              {['vedic_maths', 'abacus', 'phonics', 'chess'].map((k) => (
                <Pressable
                  key={k}
                  onPress={() => setCIconKey(k)}
                  style={[styles.pillChoice, cIconKey === k && styles.pillChoiceActive]}
                >
                  <Text style={styles.pillChoiceTxt}>{k}</Text>
                </Pressable>
              ))}
              <TextInput value={cImageUrl} onChangeText={setCImageUrl} placeholder="Optional Image URL" style={styles.input} />
            </View>
            <View style={styles.formRow}>
              <Pressable onPress={() => void handleSaveCourse()} style={styles.addBtn}>
                <Text style={styles.addBtnTxt}>{cEditId ? '💾 Update Course' : '+ Save Course'}</Text>
              </Pressable>
              {cEditId ? (
                <Pressable onPress={resetCourseForm} style={styles.cancelBtn}>
                  <Text style={styles.cancelBtnTxt}>Cancel</Text>
                </Pressable>
              ) : null}
            </View>
          </View>

          {courses.map((c) => (
            <View key={c.id} style={styles.itemCard}>
              <View style={{ flex: 1, gap: 3 }}>
                <Text style={styles.itemTitle}>
                  {c.name} ({c.code}) • {c.is_active ? 'Active' : 'Inactive'}
                </Text>
                <Text style={styles.itemSub}>
                  Duration: {c.duration_label} • Future Fee: ₹{c.fee_amount} • Registered: {c.registered_count} (Waiting: {c.waiting_count}) • Batches: {c.batch_count}
                </Text>
              </View>
              <View style={styles.rowBtns}>
                <Pressable
                  onPress={() => {
                    setCEditId(c.id);
                    setCName(c.name);
                    setCTamilName(c.tamil_name || '');
                    setCDesc(c.description || '');
                    setCBenefits((c.benefits || []).join('\n'));
                    setCDuration(c.duration_label || '');
                    setCFee(String(c.fee_amount || 0));
                    setCIconKey(c.illustration_key || 'vedic_maths');
                    setCImageUrl(c.image_url || '');
                  }}
                  style={styles.editBtn}
                >
                  <Text style={styles.editBtnTxt}>Edit</Text>
                </Pressable>
                <Pressable
                  onPress={() => void handleToggleCourseActive(c.id, !c.is_active)}
                  style={[styles.pubBtn, !c.is_active && styles.pubBtnGreen]}
                >
                  <Text style={[styles.pubBtnTxt, !c.is_active && { color: '#FFFFFF' }]}>
                    {c.is_active ? 'Deactivate' : 'Activate'}
                  </Text>
                </Pressable>
              </View>
            </View>
          ))}
        </View>
      ) : null}

      {/* ── TAB 2: REGISTERED STUDENTS ───────────────────────────────────── */}
      {tab === 'registrations' ? (
        <View style={{ gap: 10 }}>
          <View style={styles.formCard}>
            <View style={styles.formRow}>
              <TextInput
                value={regSearch}
                onChangeText={setRegSearch}
                placeholder="Search student name, ID, email, phone..."
                style={styles.input}
              />
            </View>
            <View style={styles.formRow}>
              <Pressable
                onPress={() => setRegCourseFilter('all')}
                style={[styles.pillChoice, regCourseFilter === 'all' && styles.pillChoiceActive]}
              >
                <Text style={styles.pillChoiceTxt}>All Courses</Text>
              </Pressable>
              {courses.map((c) => (
                <Pressable
                  key={c.id}
                  onPress={() => setRegCourseFilter(c.id)}
                  style={[styles.pillChoice, regCourseFilter === c.id && styles.pillChoiceActive]}
                >
                  <Text style={styles.pillChoiceTxt}>{c.name}</Text>
                </Pressable>
              ))}
            </View>
            <View style={styles.formRow}>
              {(
                [
                  { id: 'all', lbl: 'All Status' },
                  { id: 'waiting_batch', lbl: 'Waiting for Batch' },
                  { id: 'enrolled', lbl: 'Batch Assigned' },
                ] as const
              ).map((st) => (
                <Pressable
                  key={st.id}
                  onPress={() => setRegStatusFilter(st.id)}
                  style={[styles.pillChoice, regStatusFilter === st.id && styles.pillChoiceActive]}
                >
                  <Text style={styles.pillChoiceTxt}>{st.lbl}</Text>
                </Pressable>
              ))}
            </View>
          </View>

          <ScrollView style={{ maxHeight: 460 }} contentContainerStyle={{ gap: 8 }}>
            {filteredRegistrations.map((r) => (
              <View key={r.registration_id} style={styles.itemCard}>
                <View style={{ flex: 1, gap: 3 }}>
                  <Text style={styles.itemTitle}>
                    {r.student_name} ({r.student_code}) • Class {r.class_level}
                  </Text>
                  <Text style={styles.itemSub}>
                    📧 {r.email} • 📱 {r.phone_number} • 🎓 Course: {r.course_name}
                  </Text>
                  <Text style={styles.itemSub}>
                    📅 Registered: {new Date(r.registered_at).toLocaleDateString()} • Payment: {r.payment_status.toUpperCase()}
                  </Text>
                </View>
                <View style={[styles.badgePill, r.status === 'enrolled' ? styles.badgeGreen : styles.badgeAmber]}>
                  <Text style={styles.badgeTxt}>
                    {r.status === 'enrolled'
                      ? `✅ ${r.batch_name} (${r.batch_code})`
                      : '⏳ Waiting for Batch'}
                  </Text>
                </View>
              </View>
            ))}
          </ScrollView>
        </View>
      ) : null}

      {/* ── TAB 3: MANUAL BATCH MANAGEMENT ───────────────────────────────── */}
      {tab === 'batches' ? (
        <View style={{ gap: 12 }}>
          <View style={styles.formCard}>
            <Text style={styles.formTitle}>
              {bEditId ? `✏️ Edit Batch #${bEditId}` : '➕ Create Manual Batch & Allocate Students'}
            </Text>

            <Text style={styles.fieldLbl}>1. Select Course:</Text>
            <View style={styles.formRow}>
              {courses.map((c) => (
                <Pressable
                  key={c.id}
                  disabled={Boolean(bEditId)}
                  onPress={() => {
                    setBCourseId(c.id);
                    setBSelectedSids({});
                  }}
                  style={[styles.pillChoice, bCourseId === c.id && styles.pillChoiceActive]}
                >
                  <Text style={styles.pillChoiceTxt}>{c.name}</Text>
                </Pressable>
              ))}
            </View>

            <View style={styles.formRow}>
              <TextInput value={bName} onChangeText={setBName} placeholder="Batch Name (e.g. Batch A)" style={styles.input} />
              <TextInput value={bCode} onChangeText={setBCode} placeholder="Unique Batch ID (e.g. VM-A)" style={styles.input} />
              <TextInput value={bCapacity} onChangeText={setBCapacity} placeholder="Capacity (e.g. 15)" style={[styles.input, { maxWidth: 130 }]} />
            </View>

            <View style={styles.formRow}>
              <TextInput value={bStartDate} onChangeText={setBStartDate} placeholder="Start Date (YYYY-MM-DD)" style={styles.input} />
              <TextInput value={bEndDate} onChangeText={setBEndDate} placeholder="End Date (YYYY-MM-DD)" style={styles.input} />
              <TextInput value={bDays} onChangeText={setBDays} placeholder="Class Days (Mon, Wed, Fri)" style={styles.input} />
              <TextInput value={bTiming} onChangeText={setBTiming} placeholder="Timing (04:00 PM - 05:00 PM)" style={styles.input} />
            </View>

            <Text style={styles.fieldLbl}>2. Assign Active Teacher:</Text>
            {teachersLoading ? (
              <View style={styles.formRow}>
                <ActivityIndicator size="small" color="#16A34A" />
                <Text style={styles.itemSub}>Loading active teachers...</Text>
              </View>
            ) : teachersError ? (
              <View style={styles.errBanner}>
                <Text style={styles.errTxt}>⚠️ {teachersError}</Text>
                <Pressable onPress={() => void loadActiveTeachers()} style={[styles.editBtn, { marginTop: 6, alignSelf: 'flex-start' }]}>
                  <Text style={styles.editBtnTxt}>↻ Retry Loading Teachers</Text>
                </Pressable>
              </View>
            ) : teachers.length === 0 ? (
              <View style={styles.waitBanner}>
                <Text style={styles.waitBannerTxt}>
                  ⚠️ No active teachers found. Activate or add a teacher in Teachers Management before creating a batch.
                </Text>
                <Pressable onPress={() => void loadActiveTeachers()} style={[styles.editBtn, { marginTop: 6, alignSelf: 'flex-start' }]}>
                  <Text style={styles.editBtnTxt}>↻ Refresh Teachers</Text>
                </Pressable>
              </View>
            ) : Platform.OS === 'web' ? (
              <View style={styles.formRow}>
                <select
                  aria-label="Assign Active Teacher"
                  value={bTeacherId ? String(bTeacherId) : ''}
                  onChange={(e) => {
                    const val = e.target.value;
                    setBTeacherId(val ? Number(val) : null);
                  }}
                  style={{
                    flex: 1,
                    minWidth: 220,
                    maxWidth: 420,
                    backgroundColor: '#F8FAFC',
                    borderRadius: 10,
                    border: '1.5px solid #16A34A',
                    padding: '9px 12px',
                    fontSize: 13.5,
                    fontWeight: 800,
                    color: '#0F172A',
                  }}
                >
                  <option value="">-- Select Active Teacher ({teachers.length} available) --</option>
                  {teachers.map((tc) => (
                    <option key={tc.id} value={String(tc.id)}>
                      {tc.full_name} ({tc.teacher_code || `TEA${String(tc.id).padStart(3, '0')}`})
                    </option>
                  ))}
                </select>
                <Pressable onPress={() => void loadActiveTeachers()} style={styles.editBtn}>
                  <Text style={styles.editBtnTxt}>↻ Refresh</Text>
                </Pressable>
              </View>
            ) : (
              <View style={{ gap: 6 }}>
                <Pressable
                  onPress={() => setTeacherPickerOpen((prev) => !prev)}
                  style={styles.dropdownTrigger}
                >
                  <Text style={styles.dropdownTriggerTxt}>
                    {bTeacherId
                      ? (() => {
                          const found = teachers.find((tc) => tc.id === bTeacherId);
                          return found
                            ? `👩‍🏫 ${found.full_name} (${found.teacher_code || `TEA${found.id}`})`
                            : '-- Select Active Teacher --';
                        })()
                      : `-- Select Active Teacher (${teachers.length} active) --`}
                  </Text>
                  <Text style={styles.dropdownChevron}>{teacherPickerOpen ? '▲' : '▼'}</Text>
                </Pressable>
                {teacherPickerOpen ? (
                  <View style={styles.dropdownMenu}>
                    {teachers.map((tc) => (
                      <Pressable
                        key={tc.id}
                        onPress={() => {
                          setBTeacherId(tc.id);
                          setTeacherPickerOpen(false);
                        }}
                        style={[styles.dropdownOption, bTeacherId === tc.id && styles.dropdownOptionActive]}
                      >
                        <Text style={styles.pillChoiceTxt}>
                          👩‍🏫 {tc.full_name} ({tc.teacher_code || `TEA${tc.id}`})
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                ) : null}
              </View>
            )}

            <Text style={styles.fieldLbl}>3. Batch Status:</Text>
            <View style={styles.formRow}>
              {(['active', 'inactive', 'completed'] as const).map((st) => (
                <Pressable
                  key={st}
                  onPress={() => setBStatus(st)}
                  style={[styles.pillChoice, bStatus === st && styles.pillChoiceActive]}
                >
                  <Text style={styles.pillChoiceTxt}>{st.toUpperCase()}</Text>
                </Pressable>
              ))}
            </View>

            <Text style={styles.fieldLbl}>
              4. Select Registered Students for this Course ({eligibleForSelectedCourse.length} eligible):
            </Text>
            {eligibleForSelectedCourse.length === 0 ? (
              <Text style={styles.itemSub}>No students registered for this course yet.</Text>
            ) : (
              <View style={styles.checkboxGrid}>
                {eligibleForSelectedCourse.map((r) => {
                  const checked = Boolean(bSelectedSids[r.student_id]);
                  return (
                    <Pressable
                      key={r.student_id}
                      onPress={() =>
                        setBSelectedSids((prev) => ({
                          ...prev,
                          [r.student_id]: !prev[r.student_id],
                        }))
                      }
                      style={[styles.studentCheckPill, checked && styles.studentCheckPillActive]}
                    >
                      <Text style={styles.studentCheckTxt}>
                        {checked ? '☑️' : '⬜'} {r.student_name} ({r.student_code}) —{' '}
                        {r.batch_name ? `In ${r.batch_name}` : 'Waiting'}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            )}

            <View style={styles.formRow}>
              <Pressable
                disabled={teachersLoading || teachers.length === 0 || !bTeacherId}
                onPress={() => void handleSaveBatch()}
                style={[styles.addBtn, (teachersLoading || teachers.length === 0 || !bTeacherId) && { opacity: 0.55 }]}
              >
                <Text style={styles.addBtnTxt}>
                  {bEditId ? '💾 Update Batch & Add Selected' : '+ Create Batch & Assign Students'}
                </Text>
              </Pressable>
              {bEditId ? (
                <Pressable onPress={resetBatchForm} style={styles.cancelBtn}>
                  <Text style={styles.cancelBtnTxt}>Cancel Edit</Text>
                </Pressable>
              ) : null}
            </View>
          </View>

          {batches.map((b) => {
            const peerBatches = batches.filter((pb) => pb.course_id === b.course_id && pb.id !== b.id);
            return (
              <View key={b.id} style={styles.batchCard}>
                <View style={styles.batchHeadRow}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={styles.itemTitle}>
                      {b.course_name} — {b.batch_name} ({b.batch_code})
                    </Text>
                    <Text style={styles.itemSub}>
                      👩‍🏫 {b.teacher_name} • 👥 {b.assigned_count}/{b.capacity} Students • 📅 {b.class_days} • 🕒 {b.class_timing} • Status: {b.status.toUpperCase()}
                    </Text>
                  </View>
                  <Pressable
                    onPress={() => {
                      setBEditId(b.id);
                      setBCourseId(b.course_id);
                      setBName(b.batch_name);
                      setBCode(b.batch_code);
                      setBCapacity(String(b.capacity));
                      setBTeacherId(b.teacher_id);
                      setBStartDate(b.start_date || '');
                      setBEndDate(b.end_date || '');
                      setBDays(b.class_days || '');
                      setBTiming(b.class_timing || '');
                      setBStatus(b.status);
                      setBSelectedSids({});
                    }}
                    style={styles.editBtn}
                  >
                    <Text style={styles.editBtnTxt}>Edit Batch / Add Students</Text>
                  </Pressable>
                </View>

                {(b.students || []).length > 0 ? (
                  <View style={{ gap: 6, marginTop: 6 }}>
                    {(b.students || []).map((st: any) => {
                      const tKey = `${b.id}-${st.student_id}`;
                      const targetId = transferTargetByKey[tKey] || (peerBatches[0]?.id ?? 0);
                      return (
                        <View key={st.student_id} style={styles.studentRosterRow}>
                          <Text style={styles.rosterName}>
                            🎓 {st.student_name} ({st.student_code}) • Class {st.class_level}
                          </Text>
                          <View style={styles.rowBtns}>
                            {peerBatches.length > 0 ? (
                              <>
                                {peerBatches.map((pb) => (
                                  <Pressable
                                    key={pb.id}
                                    onPress={() => void handleTransferStudent(st.student_id, pb.id)}
                                    style={styles.transferBtn}
                                  >
                                    <Text style={styles.transferBtnTxt}>⇄ Move to {pb.batch_name}</Text>
                                  </Pressable>
                                ))}
                              </>
                            ) : null}
                            <Pressable
                              onPress={() => void handleRemoveFromBatch(b.id, st.student_id)}
                              style={styles.removeBtn}
                            >
                              <Text style={styles.removeBtnTxt}>Remove</Text>
                            </Pressable>
                          </View>
                        </View>
                      );
                    })}
                  </View>
                ) : (
                  <Text style={styles.itemSub}>No students currently assigned to this batch.</Text>
                )}
              </View>
            );
          })}
        </View>
      ) : null}

      {/* ── TAB 4: COURSE & BATCH CLASS SCHEDULING ───────────────────────── */}
      {tab === 'scheduling' ? (
        <View style={{ gap: 12 }}>
          <View style={styles.formCard}>
            <Text style={styles.formTitle}>📅 Schedule Live Class for Course Batch</Text>

            <Text style={styles.fieldLbl}>1. Select Course:</Text>
            <View style={styles.formRow}>
              {courses.map((c) => (
                <Pressable
                  key={c.id}
                  onPress={() => {
                    setSCourseId(c.id);
                    setSBatchId(null);
                  }}
                  style={[styles.pillChoice, sCourseId === c.id && styles.pillChoiceActive]}
                >
                  <Text style={styles.pillChoiceTxt}>{c.name}</Text>
                </Pressable>
              ))}
            </View>

            <Text style={styles.fieldLbl}>2. Select Active Batch:</Text>
            <View style={styles.formRow}>
              {batchesForScheduleCourse.length === 0 ? (
                <Text style={styles.itemSub}>Create an active batch for this course first.</Text>
              ) : (
                batchesForScheduleCourse.map((b) => (
                  <Pressable
                    key={b.id}
                    onPress={() => setSBatchId(b.id)}
                    style={[styles.pillChoice, sBatchId === b.id && styles.pillChoiceActive]}
                  >
                    <Text style={styles.pillChoiceTxt}>
                      {b.batch_name} ({b.batch_code}) • {b.teacher_name} • {b.assigned_count} Students
                    </Text>
                  </Pressable>
                ))
              )}
            </View>

            {selectedScheduleBatch ? (
              <View style={styles.autoFetchBanner}>
                <Text style={styles.autoFetchTxt}>
                  ✅ Assigned Teacher: {selectedScheduleBatch.teacher_name} • Eligible Batch Students:{' '}
                  {selectedScheduleBatch.assigned_count}
                </Text>
              </View>
            ) : null}

            <View style={styles.formRow}>
              <TextInput value={sTopic} onChangeText={setSTopic} placeholder="Lesson / Topic Name" style={[styles.input, { minWidth: 220 }]} />
              <TextInput value={sDate} onChangeText={setSDate} placeholder="Date (YYYY-MM-DD)" style={[styles.input, { maxWidth: 150 }]} />
              <TextInput value={sStart} onChangeText={setSStart} placeholder="Start HH:MM (16:00)" style={[styles.input, { maxWidth: 130 }]} />
              <TextInput value={sEnd} onChangeText={setSEnd} placeholder="End HH:MM (17:00)" style={[styles.input, { maxWidth: 130 }]} />
            </View>

            <Pressable onPress={() => void handleScheduleCourseClass()} style={styles.addBtn}>
              <Text style={styles.addBtnTxt}>+ Publish & Schedule Live Class</Text>
            </Pressable>
          </View>

          {schedules.map((sc) => (
            <View key={sc.id} style={styles.itemCard}>
              <View style={{ flex: 1, gap: 3 }}>
                <Text style={styles.itemTitle}>
                  {sc.course_name} — {sc.batch_name} ({sc.batch_code}) • {sc.topic}
                </Text>
                <Text style={styles.itemSub}>
                  👩‍🏫 {sc.teacher_name} • 👥 {sc.student_count} Students • 📅 {sc.scheduled_date_ist} • 🕒 {sc.start_time_ist} – {sc.end_time_ist} • Status: {sc.display_status}
                </Text>
              </View>
            </View>
          ))}
        </View>
      ) : null}

      {/* ── TAB 5: PAYMENT MANAGEMENT & RAZORPAY READINESS ───────────────── */}
      {tab === 'payments' ? (
        <View style={{ gap: 12 }}>
          <View style={styles.formCard}>
            <Text style={styles.formTitle}>💳 Razorpay Payment Gateway Configuration & Readiness</Text>
            <Text style={styles.itemSub}>
              {payConfig?.status_note ||
                'Payments are currently disabled (PAYMENT_ENABLED=false). Pre-payment registrations remain marked Manual / Unpaid.'}
            </Text>
            <View style={styles.formRow}>
              <View style={[styles.badgePill, payConfig?.payment_enabled ? styles.badgeGreen : styles.badgeAmber]}>
                <Text style={styles.badgeTxt}>
                  PAYMENT_ENABLED: {payConfig?.payment_enabled ? 'TRUE (LIVE CHECKOUT)' : 'FALSE (MANUAL MODE)'}
                </Text>
              </View>
              <View style={[styles.badgePill, payConfig?.key_id_configured ? styles.badgeGreen : styles.badgeAmber]}>
                <Text style={styles.badgeTxt}>
                  KEY_ID: {payConfig?.key_id_configured ? 'Configured' : 'Pending'}
                </Text>
              </View>
              <View style={[styles.badgePill, payConfig?.key_secret_configured ? styles.badgeGreen : styles.badgeAmber]}>
                <Text style={styles.badgeTxt}>
                  KEY_SECRET: {payConfig?.key_secret_configured ? 'Configured' : 'Pending'}
                </Text>
              </View>
              <View style={[styles.badgePill, payConfig?.webhook_secret_configured ? styles.badgeGreen : styles.badgeAmber]}>
                <Text style={styles.badgeTxt}>
                  WEBHOOK_SECRET: {payConfig?.webhook_secret_configured ? 'Configured' : 'Pending'}
                </Text>
              </View>
            </View>
            <Text style={styles.itemSub}>
              Webhook Endpoint: {payConfig?.webhook_endpoint_path || '/api/v1/payments/razorpay/webhook'} • Manual Unpaid Enrollments: {payConfig?.manual_unpaid_enrollments_count ?? 0} • Verified Paid Enrollments: {payConfig?.paid_verified_enrollments_count ?? 0}
            </Text>
            <Pressable onPress={() => void handleKeepManualUnpaidPolicy()} style={styles.editBtn}>
              <Text style={styles.editBtnTxt}>
                🛡️ Apply Safe Migration Policy (Preserve Existing Manual Enrollments as Unpaid/Deferred)
              </Text>
            </Pressable>
          </View>

          <View style={styles.formCard}>
            <TextInput
              value={paySearch}
              onChangeText={setPaySearch}
              placeholder="Search student name, STD ID, course, order/payment ID..."
              style={styles.input}
            />
            <View style={styles.formRow}>
              <Pressable
                onPress={() => setPayCourseFilter('all')}
                style={[styles.pillChoice, payCourseFilter === 'all' && styles.pillChoiceActive]}
              >
                <Text style={styles.pillChoiceTxt}>All Courses</Text>
              </Pressable>
              {courses.map((c) => (
                <Pressable
                  key={c.id}
                  onPress={() => setPayCourseFilter(c.id)}
                  style={[styles.pillChoice, payCourseFilter === c.id && styles.pillChoiceActive]}
                >
                  <Text style={styles.pillChoiceTxt}>{c.name}</Text>
                </Pressable>
              ))}
            </View>
            <View style={styles.formRow}>
              {[
                { id: 'all', lbl: 'All Payments' },
                { id: 'deferred', lbl: 'Manual Unpaid / Deferred' },
                { id: 'paid', lbl: 'Paid' },
                { id: 'pending', lbl: 'Pending' },
                { id: 'failed', lbl: 'Failed' },
                { id: 'refunded', lbl: 'Refunded' },
              ].map((st) => (
                <Pressable
                  key={st.id}
                  onPress={() => setPayStatusFilter(st.id)}
                  style={[styles.pillChoice, payStatusFilter === st.id && styles.pillChoiceActive]}
                >
                  <Text style={styles.pillChoiceTxt}>{st.lbl}</Text>
                </Pressable>
              ))}
            </View>
          </View>

          <ScrollView style={{ maxHeight: 460 }} contentContainerStyle={{ gap: 8 }}>
            {filteredPayments.length === 0 ? (
              <Text style={styles.itemSub}>No matching payment or registration ledger entries found.</Text>
            ) : (
              filteredPayments.map((p) => (
                <View key={p.registration_id} style={styles.itemCard}>
                  <View style={{ flex: 1, gap: 3 }}>
                    <Text style={styles.itemTitle}>
                      {p.student_name} ({p.student_code}) • {p.course_name} • Fee: ₹{p.course_fee}
                    </Text>
                    <Text style={styles.itemSub}>
                      Enrollment Mode: {p.enrollment_mode === 'manual_unpaid' ? 'Unpaid / Manual Enrollment' : 'Online Razorpay'} • Batch:{' '}
                      {p.batch_name ? `${p.batch_name} (${p.batch_code})` : 'Waiting for Batch'}
                    </Text>
                    <Text style={styles.itemSub}>
                      Payment: {p.payment_status.toUpperCase()} • Verification: {p.verification_status.toUpperCase()} • Refund: {p.refund_status.toUpperCase()}
                      {p.transaction_reference ? ` • Ref: ${p.transaction_reference}` : ''}
                      {p.razorpay_order_id ? ` • Order: ${p.razorpay_order_id}` : ''}
                      {p.payment_date ? ` • Paid At: ${new Date(p.payment_date).toLocaleString()}` : ''}
                    </Text>
                  </View>
                  <View style={styles.rowBtns}>
                    <View
                      style={[
                        styles.badgePill,
                        p.payment_verified && p.payment_status === 'paid' ? styles.badgeGreen : styles.badgeAmber,
                      ]}
                    >
                      <Text style={styles.badgeTxt}>
                        {p.payment_verified && p.payment_status === 'paid'
                          ? '✅ VERIFIED PAID'
                          : p.enrollment_mode === 'manual_unpaid'
                            ? '📝 MANUAL UNPAID'
                            : p.payment_status.toUpperCase()}
                      </Text>
                    </View>
                    {p.transaction_id && p.payment_status === 'captured' ? (
                      <Pressable
                        onPress={() => void handleUpdateRefundStatus(p.transaction_id, 'processed')}
                        style={styles.removeBtn}
                      >
                        <Text style={styles.removeBtnTxt}>Mark Refunded</Text>
                      </Pressable>
                    ) : null}
                  </View>
                </View>
              ))
            )}
          </ScrollView>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 14, width: '100%' },
  headCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: radii.xl,
    borderWidth: 1.5,
    borderColor: '#BBF7D0',
    padding: 16,
    gap: 4,
  },
  headTitle: { fontSize: 20, fontWeight: '900', color: '#065F46' },
  headSub: { fontSize: 13, fontWeight: '600', color: '#475569' },
  tabsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tabBtn: {
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  tabBtnActive: { backgroundColor: '#059669', borderColor: '#047857' },
  tabTxt: { fontSize: 12.5, fontWeight: '800', color: '#1E293B' },
  tabTxtActive: { color: '#FFFFFF' },
  okBanner: { backgroundColor: '#DCFCE7', borderRadius: 12, padding: 10 },
  okTxt: { fontSize: 13, fontWeight: '800', color: '#14532D' },
  errBanner: { backgroundColor: '#FEF2F2', borderRadius: 12, padding: 10 },
  errTxt: { fontSize: 13, fontWeight: '800', color: '#B91C1C' },
  formCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: radii.lg,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    padding: 14,
    gap: 10,
  },
  formTitle: { fontSize: 15.5, fontWeight: '900', color: '#0F172A' },
  fieldLbl: { fontSize: 12.5, fontWeight: '900', color: '#065F46' },
  formRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
  input: {
    flex: 1,
    minWidth: 150,
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    paddingHorizontal: 10,
    paddingVertical: 7,
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  pillChoice: { backgroundColor: '#F1F5F9', borderRadius: 999, paddingHorizontal: 11, paddingVertical: 6 },
  pillChoiceActive: { backgroundColor: '#DCFCE7', borderWidth: 1.5, borderColor: '#16A34A' },
  pillChoiceTxt: { fontSize: 12, fontWeight: '800', color: '#1E293B' },
  addBtn: { backgroundColor: '#059669', borderRadius: 999, paddingHorizontal: 16, paddingVertical: 9, alignSelf: 'flex-start' },
  addBtnTxt: { color: '#FFFFFF', fontSize: 13, fontWeight: '900' },
  cancelBtn: { backgroundColor: '#FEE2E2', borderRadius: 999, paddingHorizontal: 14, paddingVertical: 9 },
  cancelBtnTxt: { color: '#B91C1C', fontSize: 13, fontWeight: '900' },
  itemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 10,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 12,
  },
  itemTitle: { fontSize: 14, fontWeight: '900', color: '#0F172A' },
  itemSub: { fontSize: 12, fontWeight: '600', color: '#475569' },
  rowBtns: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' },
  editBtn: { backgroundColor: '#EFF6FF', borderRadius: 999, borderWidth: 1, borderColor: '#93C5FD', paddingHorizontal: 11, paddingVertical: 6 },
  editBtnTxt: { fontSize: 12, fontWeight: '800', color: '#1D4ED8' },
  pubBtn: { backgroundColor: '#E2E8F0', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  pubBtnGreen: { backgroundColor: '#16A34A' },
  pubBtnTxt: { fontSize: 12, fontWeight: '900', color: '#0F172A' },
  badgePill: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },
  badgeGreen: { backgroundColor: '#DCFCE7' },
  badgeAmber: { backgroundColor: '#FEF3C7' },
  badgeTxt: { fontSize: 12, fontWeight: '900', color: '#0F172A' },
  checkboxGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  studentCheckPill: {
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  studentCheckPillActive: { backgroundColor: '#DCFCE7', borderColor: '#16A34A' },
  studentCheckTxt: { fontSize: 12.5, fontWeight: '800', color: '#0F172A' },
  batchCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: '#BBF7D0',
    padding: 12,
    gap: 8,
  },
  batchHeadRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  studentRosterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    padding: 8,
  },
  rosterName: { fontSize: 12.5, fontWeight: '800', color: '#1E293B' },
  transferBtn: { backgroundColor: '#FEF3C7', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  transferBtnTxt: { fontSize: 11.5, fontWeight: '800', color: '#92400E' },
  removeBtn: { backgroundColor: '#FEE2E2', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  removeBtnTxt: { fontSize: 11.5, fontWeight: '800', color: '#B91C1C' },
  autoFetchBanner: { backgroundColor: '#ECFDF5', borderRadius: 10, padding: 10, borderWidth: 1, borderColor: '#86EFAC' },
  autoFetchTxt: { fontSize: 12.5, fontWeight: '900', color: '#14532D' },
  waitBanner: { backgroundColor: '#FEF9C3', borderRadius: 12, borderWidth: 1.5, borderColor: '#FACC15', padding: 10 },
  waitBannerTxt: { fontSize: 12.5, fontWeight: '800', color: '#854D0E' },
  dropdownTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: '#16A34A',
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  dropdownTriggerTxt: { fontSize: 13.5, fontWeight: '800', color: '#0F172A' },
  dropdownChevron: { fontSize: 12, fontWeight: '900', color: '#16A34A' },
  dropdownMenu: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    padding: 6,
    gap: 4,
  },
  dropdownOption: { borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8 },
  dropdownOptionActive: { backgroundColor: '#DCFCE7' },
});
