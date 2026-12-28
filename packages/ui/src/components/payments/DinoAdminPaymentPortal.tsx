import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useResponsive } from '../../hooks/useResponsive';
import { useLanguage } from '../../theme/LanguageContext';
import { radii } from '../../theme/tokens';
import {
  downloadAuthenticatedBinary,
  resolveApiMediaUrl,
  SubmissionDto,
} from '../courses/StudentCoursePaymentFlow';

export type AdminPaymentSubPage =
  | 'pay_dashboard'
  | 'pay_verification'
  | 'pay_records'
  | 'pay_coupons'
  | 'pay_offline_record'
  | 'pay_reports'
  | 'pay_settings';

interface CourseFeeSetting {
  course_id: number;
  code: string;
  name: string;
  tamil_name: string;
  fee_amount: number;
  currency: string;
  is_active: boolean;
}

interface AdminSettingsDto {
  institution_name: string;
  account_holder_name: string;
  upi_id: string;
  qr_configured: boolean;
  qr_image_url: string | null;
  qr_mismatch_warning: string;
  online_upi_enabled: boolean;
  offline_payment_enabled: boolean;
  online_upi_ready: boolean;
  online_unavailable_reason: string | null;
  payment_instructions: string;
  receipt_footer_note: string;
  qr_image_blob_id: number | null;
  qr_image_filename: string;
  updated_by_admin: string;
  course_fees: CourseFeeSetting[];
}

interface DashboardDto {
  total_verified_received_inr: number;
  pending_count: number;
  verified_count: number;
  rejected_count: number;
  online_verified_inr: number;
  online_verified_count: number;
  offline_verified_inr: number;
  offline_verified_count: number;
  zero_fee_verified_count: number;
  total_verified_discount_inr: number;
  waiting_batch_paid_count: number;
  unpaid_legacy_count: number;
  active_coupons_count: number;
  recent_pending: SubmissionDto[];
  recent_verified: SubmissionDto[];
}

interface CouponDto {
  id: number;
  code: string;
  description: string;
  discount_type: 'percentage' | 'fixed';
  discount_value: number;
  applicable_course_ids: number[];
  starts_at: string | null;
  expires_at: string | null;
  max_total_uses: number | null;
  max_uses_per_student: number;
  min_course_fee: number;
  allowed_student_ids: number[];
  reserved_count: number;
  redeemed_count: number;
  is_active: boolean;
  computed_status: string;
}

interface AuditLogDto {
  id: number;
  submission_id: number | null;
  actor_role: string;
  actor_id: string;
  action: string;
  detail: string;
  created_at: string;
}

interface LegacyLedgerRow {
  id: number;
  student_code: string;
  student_name: string;
  course_name: string;
  batch_name: string | null;
  external_order_ref: string | null;
  external_payment_ref: string | null;
  amount_inr: number;
  enrollment_mode: string;
  payment_verified: boolean;
  payment_status: string;
  batch_allocation_status: string;
}

interface StudentOption {
  id: number;
  student_code: string;
  full_name: string;
  class_level: number;
  phone_number: string;
}

interface ReportSummaryDto {
  generated_at: string;
  institution_name: string;
  period_label: string;
  total_verified_inr: number;
  online_verified_inr: number;
  offline_verified_inr: number;
  total_discount_inr: number;
  verified_count: number;
  pending_count: number;
  rejected_count: number;
  unpaid_requests_count: number;
  coupon_redemption_count: number;
  offline_snapshot_notice: string;
  rows: {
    payment_reference: string;
    receipt_number: string;
    student_code: string;
    student_name: string;
    student_phone: string;
    course_name: string;
    payment_channel: string;
    payment_method: string;
    upi_transaction_id: string;
    paid_to_staff: string;
    original_fee_inr: number;
    coupon_code: string;
    discount_amount_inr: number;
    final_payable_inr: number;
    verified_received_inr: number | null;
    verification_status: string;
    payment_date: string;
    verified_by_admin: string;
    batch_name: string;
  }[];
}

interface Props {
  apiUrl: string;
  authToken: string | null;
  subPage: AdminPaymentSubPage;
  onChangeSubPage: (next: AdminPaymentSubPage) => void;
  onNavigateToBatches: () => void;
  onUnauthorized: () => void;
}

function todayIso(): string {
  try {
    return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

export function DinoAdminPaymentPortal({
  apiUrl,
  authToken,
  subPage,
  onChangeSubPage,
  onNavigateToBatches,
  onUnauthorized,
}: Props) {
  const { width } = useResponsive();
  const isWide = width >= 960;
  const { t } = useLanguage();

  const [banner, setBanner] = useState<{ ok: boolean; text: string } | null>(null);
  const [loading, setLoading] = useState(false);

  // Core data slices
  const [dash, setDash] = useState<DashboardDto | null>(null);
  const [settingsData, setSettingsData] = useState<AdminSettingsDto | null>(null);
  const [coupons, setCoupons] = useState<CouponDto[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogDto[]>([]);
  const [legacyLedger, setLegacyLedger] = useState<LegacyLedgerRow[]>([]);

  // Verification & Records filter/pagination
  const [subs, setSubs] = useState<SubmissionDto[]>([]);
  const [subsTotal, setSubsTotal] = useState(0);
  const [subsPage, setSubsPage] = useState(1);
  const [subsTotalPages, setSubsTotalPages] = useState(1);
  const [fSearch, setFSearch] = useState('');
  const [fChannel, setFChannel] = useState('all');
  const [fStatus, setFStatus] = useState(subPage === 'pay_verification' ? 'pending_verification' : 'all');
  const [fCourseId, setFCourseId] = useState<string>('all');
  const [recordsTab, setRecordsTab] = useState<'submissions' | 'audit' | 'legacy'>('submissions');

  // Verification Review Modal
  const [reviewSub, setReviewSub] = useState<SubmissionDto | null>(null);
  const [reviewProofUrl, setReviewProofUrl] = useState<string | null>(null);
  const [fullScreenProof, setFullScreenProof] = useState(false);
  const [chkAmount, setChkAmount] = useState(false);
  const [chkRef, setChkRef] = useState(false);
  const [chkMethod, setChkMethod] = useState(false);
  const [verifyAmtInput, setVerifyAmtInput] = useState('');
  const [adminRemarksInput, setAdminRemarksInput] = useState('');
  const [rejectMode, setRejectMode] = useState(false);
  const [rejectReasonInput, setRejectReasonInput] = useState('');
  const [reviewBusy, setReviewBusy] = useState(false);

  // Coupon Create / Edit state
  const [cEditId, setCEditId] = useState<number | null>(null);
  const [cCode, setCCode] = useState('');
  const [cDesc, setCDesc] = useState('');
  const [cType, setCType] = useState<'percentage' | 'fixed'>('percentage');
  const [cVal, setCVal] = useState('50');
  const [cCourseIds, setCCourseIds] = useState<number[]>([]);
  const [cMaxTotal, setCMaxTotal] = useState('');
  const [cMaxStudent, setCMaxStudent] = useState('1');
  const [cMinFee, setCMinFee] = useState('0');
  const [cExpiry, setCExpiry] = useState('');
  const [cAllowedStudents, setCAllowedStudents] = useState('');
  const [cActive, setCActive] = useState(true);
  const [couponBusy, setCouponBusy] = useState(false);

  // Offline Direct Entry state
  const [stuQuery, setStuQuery] = useState('');
  const [stuResults, setStuResults] = useState<StudentOption[]>([]);
  const [selectedStu, setSelectedStu] = useState<StudentOption | null>(null);
  const [offCourseId, setOffCourseId] = useState<number>(1);
  const [offMethod, setOffMethod] = useState<'cash' | 'direct_upi' | 'bank_transfer'>('cash');
  const [offDate, setOffDate] = useState(todayIso);
  const [offStaff, setOffStaff] = useState('');
  const [offReceiptNo, setOffReceiptNo] = useState('');
  const [offUtr, setOffUtr] = useState('');
  const [offAmt, setOffAmt] = useState('1');
  const [offCoupon, setOffCoupon] = useState('');
  const [offRemarks, setOffRemarks] = useState('');
  const [offProofBlobId, setOffProofBlobId] = useState<number | null>(null);
  const [offProofName, setOffProofName] = useState('');
  const [offVerifyNow, setOffVerifyNow] = useState(true);
  const [offBusy, setOffBusy] = useState(false);

  // Reports state
  const [repPreset, setRepPreset] = useState<'all' | 'daily' | 'weekly' | 'monthly'>('all');
  const [repFrom, setRepFrom] = useState('');
  const [repTo, setRepTo] = useState('');
  const [repChannel, setRepChannel] = useState('all');
  const [repStatus, setRepStatus] = useState('all');
  const [repCourseId, setRepCourseId] = useState('all');
  const [repCouponOnly, setRepCouponOnly] = useState(false);
  const [repSummary, setRepSummary] = useState<ReportSummaryDto | null>(null);
  const [exportBusy, setExportBusy] = useState(false);

  // Settings Form State
  const [sInstName, setSInstName] = useState('DinoSpeak Academy');
  const [sHolder, setSHolder] = useState('');
  const [sUpiId, setSUpiId] = useState('');
  const [sOnlineOn, setSOnlineOn] = useState(true);
  const [sOfflineOn, setSOfflineOn] = useState(true);
  const [sInst, setSInst] = useState('');
  const [sFooter, setSFooter] = useState('');
  const [feeInputs, setFeeInputs] = useState<Record<number, string>>({});
  const [savingSettings, setSavingSettings] = useState(false);

  useEffect(() => {
    if (subPage === 'pay_verification') setFStatus('pending_verification');
    else if (subPage === 'pay_records') setFStatus('all');
    setSubsPage(1);
    setBanner(null);
  }, [subPage]);

  const loadSettings = useCallback(async () => {
    if (!authToken) return;
    const res = await fetch(`${apiUrl}/admin/payments/settings`, {
      headers: { Authorization: `Bearer ${authToken}` },
    });
    if (res.status === 401 || res.status === 403) {
      onUnauthorized();
      return;
    }
    if (res.ok) {
      const d: AdminSettingsDto = await res.json();
      setSettingsData(d);
      setSInstName(d.institution_name || 'DinoSpeak Academy');
      setSHolder(d.account_holder_name || '');
      setSUpiId(d.upi_id || '');
      setSOnlineOn(Boolean(d.online_upi_enabled));
      setSOfflineOn(Boolean(d.offline_payment_enabled));
      setSInst(d.payment_instructions || '');
      setSFooter(d.receipt_footer_note || '');
      const fMap: Record<number, string> = {};
      for (const cf of d.course_fees || []) {
        fMap[cf.course_id] = String(cf.fee_amount);
      }
      setFeeInputs(fMap);
      if (d.course_fees?.length) {
        setOffCourseId((prev) => prev || d.course_fees[0].course_id);
        setOffAmt((prev) => prev || String(d.course_fees[0].fee_amount));
      }
    }
  }, [apiUrl, authToken, onUnauthorized]);

  const loadDashboard = useCallback(async () => {
    if (!authToken) return;
    setLoading(true);
    try {
      const res = await fetch(`${apiUrl}/admin/payments/dashboard`, {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.status === 401 || res.status === 403) {
        onUnauthorized();
        return;
      }
      if (res.ok) setDash(await res.json());
    } finally {
      setLoading(false);
    }
  }, [apiUrl, authToken, onUnauthorized]);

  const loadSubmissions = useCallback(async () => {
    if (!authToken) return;
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.set('page', String(subsPage));
      params.set('page_size', '15');
      if (fSearch.trim()) params.set('q', fSearch.trim());
      if (fChannel !== 'all') params.set('payment_channel', fChannel);
      if (fStatus !== 'all') params.set('verification_status', fStatus);
      if (fCourseId !== 'all') params.set('course_id', fCourseId);

      const res = await fetch(`${apiUrl}/admin/payments/submissions?${params.toString()}`, {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.status === 401 || res.status === 403) {
        onUnauthorized();
        return;
      }
      if (res.ok) {
        const d = await res.json();
        setSubs(d.items || []);
        setSubsTotal(d.total || 0);
        setSubsTotalPages(d.total_pages || 1);
      }
    } finally {
      setLoading(false);
    }
  }, [apiUrl, authToken, fChannel, fCourseId, fSearch, fStatus, onUnauthorized, subsPage]);

  const loadCoupons = useCallback(async () => {
    if (!authToken) return;
    const res = await fetch(`${apiUrl}/admin/payments/coupons`, {
      headers: { Authorization: `Bearer ${authToken}` },
    });
    if (res.ok) setCoupons(await res.json());
  }, [apiUrl, authToken]);

  const loadAuditAndLegacy = useCallback(async () => {
    if (!authToken) return;
    const [aRes, lRes] = await Promise.all([
      fetch(`${apiUrl}/admin/payments/audit-logs?limit=80`, { headers: { Authorization: `Bearer ${authToken}` } }),
      fetch(`${apiUrl}/admin/payments/transactions`, { headers: { Authorization: `Bearer ${authToken}` } }),
    ]);
    if (aRes.ok) setAuditLogs(await aRes.json());
    if (lRes.ok) setLegacyLedger(await lRes.json());
  }, [apiUrl, authToken]);

  const loadReport = useCallback(async () => {
    if (!authToken) return;
    setLoading(true);
    try {
      const p = new URLSearchParams();
      p.set('preset', repPreset);
      if (repFrom.trim()) p.set('date_from', repFrom.trim());
      if (repTo.trim()) p.set('date_to', repTo.trim());
      if (repChannel !== 'all') p.set('payment_channel', repChannel);
      if (repStatus !== 'all') p.set('verification_status', repStatus);
      if (repCourseId !== 'all') p.set('course_id', repCourseId);
      if (repCouponOnly) p.set('coupon_only', 'true');
      const res = await fetch(`${apiUrl}/admin/payments/reports/summary?${p.toString()}`, {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.ok) setRepSummary(await res.json());
    } finally {
      setLoading(false);
    }
  }, [apiUrl, authToken, repChannel, repCouponOnly, repCourseId, repFrom, repPreset, repStatus, repTo]);

  useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  useEffect(() => {
    if (subPage === 'pay_dashboard') void loadDashboard();
    else if (subPage === 'pay_verification' || subPage === 'pay_records') {
      void loadSubmissions();
      if (subPage === 'pay_records') void loadAuditAndLegacy();
    } else if (subPage === 'pay_coupons') void loadCoupons();
    else if (subPage === 'pay_reports') void loadReport();
  }, [loadAuditAndLegacy, loadCoupons, loadDashboard, loadReport, loadSubmissions, subPage]);

  // Authenticated proof loader when opening Review Modal
  const openReviewModal = (s: SubmissionDto) => {
    setReviewSub(s);
    setChkAmount(Boolean(s.verified_received_inr !== null || s.verification_status === 'verified'));
    setChkRef(Boolean(s.verification_status === 'verified'));
    setChkMethod(Boolean(s.verification_status === 'verified'));
    setVerifyAmtInput(String(s.verified_received_inr ?? s.final_payable_inr));
    setAdminRemarksInput(s.admin_remarks || '');
    setRejectMode(false);
    setRejectReasonInput('');
  };

  useEffect(() => {
    let alive = true;
    let objUrl: string | null = null;
    if (!reviewSub?.proof_url || !authToken || Platform.OS !== 'web') {
      setReviewProofUrl(null);
      return;
    }
    const url = resolveApiMediaUrl(apiUrl, reviewSub.proof_url);
    if (!url) return;
    fetch(url, { headers: { Authorization: `Bearer ${authToken}` } })
      .then((r) => (r.ok ? r.blob() : null))
      .then((b) => {
        if (!alive || !b) return;
        objUrl = URL.createObjectURL(b);
        setReviewProofUrl(objUrl);
      })
      .catch(() => {});
    return () => {
      alive = false;
      if (objUrl) URL.revokeObjectURL(objUrl);
    };
  }, [apiUrl, authToken, reviewSub?.proof_url]);

  const handleVerifyApprove = async () => {
    if (!authToken || !reviewSub) return;
    setReviewBusy(true);
    setBanner(null);
    try {
      const res = await fetch(`${apiUrl}/admin/payments/submissions/${reviewSub.id}/verify`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${authToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          verified_received_inr: Math.max(0, Number(verifyAmtInput) || 0),
          checklist: {
            amount_verified: chkAmount,
            reference_verified: chkRef,
            method_verified: chkMethod,
          },
          admin_remarks: adminRemarksInput.trim(),
        }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        setBanner({ ok: false, text: body?.detail || 'Verification failed.' });
        return;
      }
      setReviewSub(body);
      setBanner({
        ok: true,
        text: `Verified & Approved! Receipt ${body.receipt_number} issued. You can now assign ${body.student_name} to a batch.`,
      });
      await Promise.all([loadDashboard(), loadSubmissions()]);
    } finally {
      setReviewBusy(false);
    }
  };

  const handleReject = async () => {
    if (!authToken || !reviewSub) return;
    if (rejectReasonInput.trim().length < 3) {
      setBanner({ ok: false, text: 'Rejection reason (minimum 3 characters) is mandatory.' });
      return;
    }
    setReviewBusy(true);
    setBanner(null);
    try {
      const res = await fetch(`${apiUrl}/admin/payments/submissions/${reviewSub.id}/reject`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${authToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          rejection_reason: rejectReasonInput.trim(),
          admin_remarks: adminRemarksInput.trim(),
        }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        setBanner({ ok: false, text: body?.detail || 'Could not reject submission.' });
        return;
      }
      setReviewSub(body);
      setRejectMode(false);
      setBanner({ ok: true, text: `Rejected payment ${body.payment_reference}. Coupon slot released if applicable.` });
      await Promise.all([loadDashboard(), loadSubmissions()]);
    } finally {
      setReviewBusy(false);
    }
  };

  const handleSaveSettings = async () => {
    if (!authToken) return;
    setSavingSettings(true);
    setBanner(null);
    try {
      const courseFeesPayload = (settingsData?.course_fees || []).map((cf) => ({
        course_id: cf.course_id,
        fee_amount: Math.max(1, Number(feeInputs[cf.course_id] ?? cf.fee_amount) || 1),
      }));
      const res = await fetch(`${apiUrl}/admin/payments/settings`, {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${authToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          institution_name: sInstName.trim() || 'DinoSpeak Academy',
          account_holder_name: sHolder.trim(),
          upi_id: sUpiId.trim(),
          online_upi_enabled: sOnlineOn,
          offline_payment_enabled: sOfflineOn,
          payment_instructions: sInst.trim(),
          receipt_footer_note: sFooter.trim(),
          course_fees: courseFeesPayload,
        }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        setBanner({ ok: false, text: body?.detail || 'Failed to save payment settings.' });
        return;
      }
      setSettingsData(body);
      setBanner({ ok: true, text: 'Payment settings & course fees updated cleanly!' });
      await loadSettings();
    } finally {
      setSavingSettings(false);
    }
  };

  const handleUploadQrImage = () => {
    if (Platform.OS !== 'web' || typeof document === 'undefined' || !authToken) return;
    const inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = 'image/png,image/jpeg,image/webp';
    inp.onchange = async () => {
      const f = inp.files?.[0];
      if (!f) return;
      setSavingSettings(true);
      setBanner(null);
      try {
        const fd = new FormData();
        fd.append('file', f);
        const res = await fetch(`${apiUrl}/admin/payments/settings/qr-image`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${authToken}` },
          body: fd,
        });
        const body = await res.json().catch(() => null);
        if (!res.ok) {
          setBanner({ ok: false, text: body?.detail || 'Failed to upload QR image.' });
          return;
        }
        setSettingsData(body);
        setBanner({ ok: true, text: `QR scanner image '${f.name}' uploaded & saved to PostgreSQL!` });
      } finally {
        setSavingSettings(false);
      }
    };
    inp.click();
  };

  const handleRemoveQrImage = async () => {
    if (!authToken) return;
    setSavingSettings(true);
    try {
      const res = await fetch(`${apiUrl}/admin/payments/settings/qr-image`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.ok) {
        setSettingsData(await res.json());
        setBanner({ ok: true, text: 'Uploaded QR image removed.' });
      }
    } finally {
      setSavingSettings(false);
    }
  };

  const handleSaveCoupon = async () => {
    if (!authToken) return;
    setCouponBusy(true);
    setBanner(null);
    try {
      const allowedSids = cAllowedStudents
        .split(',')
        .map((x) => Number(x.trim()))
        .filter((n) => Number.isFinite(n) && n > 0);
      const payload = {
        code: cCode.trim().toUpperCase(),
        description: cDesc.trim(),
        discount_type: cType,
        discount_value: Math.max(1, Number(cVal) || 1),
        applicable_course_ids: cCourseIds,
        expires_at: cExpiry.trim() ? `${cExpiry.trim()}T23:59:59+05:30` : null,
        max_total_uses: cMaxTotal.trim() ? Math.max(1, Number(cMaxTotal)) : null,
        max_uses_per_student: Math.max(1, Number(cMaxStudent) || 1),
        min_course_fee: Math.max(0, Number(cMinFee) || 0),
        allowed_student_ids: allowedSids,
        is_active: cActive,
      };
      const res = await fetch(
        cEditId ? `${apiUrl}/admin/payments/coupons/${cEditId}` : `${apiUrl}/admin/payments/coupons`,
        {
          method: cEditId ? 'PATCH' : 'POST',
          headers: { Authorization: `Bearer ${authToken}`, 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        }
      );
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        setBanner({ ok: false, text: body?.detail || 'Could not save coupon.' });
        return;
      }
      setBanner({ ok: true, text: `Coupon '${body.code}' saved cleanly!` });
      setCEditId(null);
      setCCode('');
      setCDesc('');
      setCVal('50');
      setCCourseIds([]);
      setCMaxTotal('');
      setCExpiry('');
      setCAllowedStudents('');
      await loadCoupons();
    } finally {
      setCouponBusy(false);
    }
  };

  const handleToggleCouponActive = async (c: CouponDto) => {
    if (!authToken) return;
    const res = await fetch(`${apiUrl}/admin/payments/coupons/${c.id}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${authToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ is_active: !c.is_active }),
    });
    if (res.ok) await loadCoupons();
  };

  const searchStudentsForOffline = async (qStr: string) => {
    setStuQuery(qStr);
    if (!authToken) return;
    const res = await fetch(
      `${apiUrl}/admin/payments/students-search?q=${encodeURIComponent(qStr.trim())}`,
      { headers: { Authorization: `Bearer ${authToken}` } }
    );
    if (res.ok) setStuResults(await res.json());
  };

  const handleUploadOfflineProofWeb = () => {
    if (Platform.OS !== 'web' || typeof document === 'undefined' || !authToken) return;
    const inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = 'image/png,image/jpeg,image/webp';
    inp.onchange = async () => {
      const f = inp.files?.[0];
      if (!f) return;
      const fd = new FormData();
      fd.append('file', f);
      const res = await fetch(`${apiUrl}/admin/payments/upload-proof`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${authToken}` },
        body: fd,
      });
      if (res.ok) {
        const d = await res.json();
        setOffProofBlobId(d.blob_id);
        setOffProofName(d.filename || f.name);
      }
    };
    inp.click();
  };

  const handleSubmitAdminOfflineRecord = async () => {
    if (!authToken || !selectedStu) {
      setBanner({ ok: false, text: 'Please search and select a Student first.' });
      return;
    }
    if (!offStaff.trim()) {
      setBanner({ ok: false, text: 'Please enter the collecting staff name.' });
      return;
    }
    setOffBusy(true);
    setBanner(null);
    try {
      const res = await fetch(`${apiUrl}/admin/payments/offline-record`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${authToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          student_id: selectedStu.id,
          course_id: offCourseId,
          payment_method: offMethod,
          payment_date: offDate.trim() || todayIso(),
          paid_to_staff: offStaff.trim(),
          offline_receipt_number: offReceiptNo.trim(),
          upi_transaction_id: offUtr.trim(),
          reported_paid_inr: Math.max(0, Number(offAmt) || 0),
          coupon_code: offCoupon.trim() ? offCoupon.trim().toUpperCase() : null,
          proof_blob_id: offProofBlobId,
          admin_remarks: offRemarks.trim(),
          verify_immediately: offVerifyNow,
          checklist: {
            amount_verified: true,
            reference_verified: true,
            method_verified: true,
          },
        }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        setBanner({ ok: false, text: body?.detail || 'Failed to record offline payment.' });
        return;
      }
      setBanner({
        ok: true,
        text: `Recorded ${body.payment_reference} for ${selectedStu.full_name} (${body.verification_status}${body.receipt_number ? ` • ${body.receipt_number}` : ''}).`,
      });
      setOffStaff('');
      setOffReceiptNo('');
      setOffUtr('');
      setOffCoupon('');
      setOffRemarks('');
      setOffProofBlobId(null);
      setOffProofName('');
    } finally {
      setOffBusy(false);
    }
  };

  const handleDownloadReport = async (kind: 'xlsx' | 'pdf') => {
    if (!authToken) return;
    setExportBusy(true);
    try {
      const p = new URLSearchParams();
      p.set('preset', repPreset);
      if (repFrom.trim()) p.set('date_from', repFrom.trim());
      if (repTo.trim()) p.set('date_to', repTo.trim());
      if (repChannel !== 'all') p.set('payment_channel', repChannel);
      if (repStatus !== 'all') p.set('verification_status', repStatus);
      if (repCourseId !== 'all') p.set('course_id', repCourseId);
      if (repCouponOnly) p.set('coupon_only', 'true');
      const ok = await downloadAuthenticatedBinary(
        apiUrl,
        `/admin/payments/reports/export.${kind}?${p.toString()}`,
        authToken,
        `DinoSpeak_Payment_Report.${kind}`
      );
      if (!ok) setBanner({ ok: false, text: 'Could not export report.' });
    } finally {
      setExportBusy(false);
    }
  };

  const subTabs: { id: AdminPaymentSubPage; label: string }[] = [
    { id: 'pay_dashboard', label: t('Dashboard', 'டாஷ்போர்டு') },
    { id: 'pay_verification', label: t('Verification', 'சரிபார்ப்பு') },
    { id: 'pay_records', label: t('All Records', 'பதிவுகள்') },
    { id: 'pay_coupons', label: t('Coupons', 'கூப்பன்கள்') },
    { id: 'pay_offline_record', label: t('Record Offline', 'நேரடிப் பதிவு') },
    { id: 'pay_reports', label: t('Reports', 'அறிக்கைகள்') },
    { id: 'pay_settings', label: t('Settings', 'அமைப்புகள்') },
  ];

  return (
    <View style={styles.root}>
      {/* Sub-navigation bar */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabsBar}>
        {subTabs.map((tb) => {
          const act = tb.id === subPage;
          return (
            <Pressable
              key={tb.id}
              onPress={() => onChangeSubPage(tb.id)}
              style={[styles.tabPill, act && styles.tabPillActive]}
            >
              <Text style={[styles.tabPillTxt, act && styles.tabPillTxtActive]}>{tb.label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {banner ? (
        <View style={[styles.banner, banner.ok ? styles.bannerOk : styles.bannerErr]}>
          <Text style={[styles.bannerTxt, { color: banner.ok ? '#065F46' : '#991B1B' }]}>
            {banner.ok ? '✅' : '⚠️'} {banner.text}
          </Text>
          {banner.ok && reviewSub?.verification_status === 'verified' ? (
            <Pressable onPress={onNavigateToBatches} style={styles.batchJumpBtn}>
              <Text style={styles.batchJumpTxt}>🏫 {t('Assign to Batch →', 'குழுவில் சேர் →')}</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      {/* 1. PAYMENT DASHBOARD */}
      {subPage === 'pay_dashboard' ? (
        <View style={{ gap: 12 }}>
          {loading && !dash ? <ActivityIndicator size="large" color="#059669" /> : null}
          {dash ? (
            <>
              <View style={[styles.kpiGrid, isWide && { gap: 12 }]}>
                <View style={[styles.kpiCard, { borderColor: '#22C55E', backgroundColor: '#F0FDF4' }]}>
                  <Text style={styles.kpiLbl}>💰 {t('Total Verified Received', 'மொத்த சரிபார்க்கப்பட்ட வருவாய்')}</Text>
                  <Text style={[styles.kpiVal, { color: '#15803D' }]}>
                    ₹{dash.total_verified_received_inr.toLocaleString('en-IN')}
                  </Text>
                  <Text style={styles.kpiSub}>{dash.verified_count} verified payment(s)</Text>
                </View>

                <Pressable
                  onPress={() => onChangeSubPage('pay_verification')}
                  style={[styles.kpiCard, { borderColor: '#F59E0B', backgroundColor: '#FFFBEB' }]}
                >
                  <Text style={styles.kpiLbl}>⏳ {t('Pending Verification', 'சரிபார்ப்பு நிலுவை')}</Text>
                  <Text style={[styles.kpiVal, { color: '#B45309' }]}>{dash.pending_count}</Text>
                  <Text style={styles.kpiSub}>{t('Tap to review queue →', 'சரிபார்க்க அழுத்தவும் →')}</Text>
                </Pressable>

                <View style={[styles.kpiCard, { borderColor: '#3B82F6', backgroundColor: '#EFF6FF' }]}>
                  <Text style={styles.kpiLbl}>📱 {t('Online UPI Verified', 'ஆன்லைன் UPI வருவாய்')}</Text>
                  <Text style={[styles.kpiVal, { color: '#1D4ED8' }]}>₹{dash.online_verified_inr.toLocaleString('en-IN')}</Text>
                  <Text style={styles.kpiSub}>{dash.online_verified_count} submissions</Text>
                </View>

                <View style={[styles.kpiCard, { borderColor: '#8B5CF6', backgroundColor: '#F5F3FF' }]}>
                  <Text style={styles.kpiLbl}>🏫 {t('Offline Verified', 'நேரடி வசூல்')}</Text>
                  <Text style={[styles.kpiVal, { color: '#6D28D9' }]}>₹{dash.offline_verified_inr.toLocaleString('en-IN')}</Text>
                  <Text style={styles.kpiSub}>{dash.offline_verified_count} submissions</Text>
                </View>

                <View style={styles.kpiCard}>
                  <Text style={styles.kpiLbl}>🎟️ {t('Verified Discounts', 'மொத்தத் தள்ளுபடி')}</Text>
                  <Text style={styles.kpiVal}>₹{dash.total_verified_discount_inr.toLocaleString('en-IN')}</Text>
                  <Text style={styles.kpiSub}>
                    {dash.zero_fee_verified_count} free-coupon • {dash.active_coupons_count} active coupons
                  </Text>
                </View>

                <View style={styles.kpiCard}>
                  <Text style={styles.kpiLbl}>❌ {t('Rejected', 'நிராகரிக்கப்பட்டது')} / 🏫 {t('Waiting Batch', 'குழுக் காத்திருப்பு')}</Text>
                  <Text style={styles.kpiVal}>
                    {dash.rejected_count} / {dash.waiting_batch_paid_count}
                  </Text>
                  <Text style={styles.kpiSub}>Legacy unpaid preserved: {dash.unpaid_legacy_count}</Text>
                </View>
              </View>

              <View style={styles.panelCard}>
                <Text style={styles.panelTitle}>⏳ {t('Recent Pending Submissions', 'சமீபத்திய நிலுவைப் பரிவர்த்தனைகள்')}</Text>
                {dash.recent_pending.length === 0 ? (
                  <Text style={styles.mutedTxt}>✅ No pending submissions right now.</Text>
                ) : (
                  dash.recent_pending.map((s) => (
                    <View key={s.id} style={styles.rowCard}>
                      <View style={{ flex: 1, minWidth: 180 }}>
                        <Text style={styles.rowTitle}>
                          {s.student_name} ({s.student_code}) • {s.course_name}
                        </Text>
                        <Text style={styles.mutedTxt}>
                          {s.payment_reference} • ₹{s.final_payable_inr} • {s.payment_method}
                          {s.upi_transaction_id ? ` • UTR: ${s.upi_transaction_id}` : ''}
                        </Text>
                      </View>
                      <Pressable onPress={() => openReviewModal(s)} style={styles.inspectBtn}>
                        <Text style={styles.inspectBtnTxt}>{t('Inspect & Verify', 'ஆய்வு & சரிபார்')}</Text>
                      </Pressable>
                    </View>
                  ))
                )}
              </View>
            </>
          ) : null}
        </View>
      ) : null}

      {/* 2 & 3. VERIFICATION QUEUE & ALL RECORDS */}
      {subPage === 'pay_verification' || subPage === 'pay_records' ? (
        <View style={{ gap: 12 }}>
          {subPage === 'pay_records' ? (
            <View style={styles.tabsBar}>
              {(['submissions', 'audit', 'legacy'] as const).map((rt) => (
                <Pressable
                  key={rt}
                  onPress={() => setRecordsTab(rt)}
                  style={[styles.tabPill, recordsTab === rt && styles.tabPillActive]}
                >
                  <Text style={[styles.tabPillTxt, recordsTab === rt && styles.tabPillTxtActive]}>
                    {rt === 'submissions'
                      ? '🧾 Payment Ledger'
                      : rt === 'audit'
                      ? `📜 Audit Logs (${auditLogs.length})`
                      : `🕰️ Legacy Unpaid / History (${legacyLedger.length})`}
                  </Text>
                </Pressable>
              ))}
            </View>
          ) : null}

          {recordsTab === 'submissions' || subPage === 'pay_verification' ? (
            <View style={styles.panelCard}>
              <Text style={styles.panelTitle}>
                {subPage === 'pay_verification'
                  ? `🔍 ${t('Payment Verification Queue', 'கட்டணச் சரிபார்ப்பு வரிசை')} (${subsTotal})`
                  : `📚 ${t('All Payment Records', 'அனைத்து கட்டணப் பதிவுகள்')} (${subsTotal})`}
              </Text>

              <View style={styles.filterRow}>
                <TextInput
                  value={fSearch}
                  onChangeText={setFSearch}
                  placeholder="Search student, phone, ref, UTR, receipt..."
                  style={[styles.input, { flex: 1, minWidth: 200 }]}
                />
                <Pressable onPress={() => { setSubsPage(1); void loadSubmissions(); }} style={styles.applyFilterBtn}>
                  <Text style={styles.applyFilterTxt}>🔍 Search</Text>
                </Pressable>
              </View>

              <View style={styles.pillsRow}>
                {(['pending_verification', 'verified', 'rejected', 'all'] as const).map((st) => (
                  <Pressable
                    key={st}
                    onPress={() => { setFStatus(st); setSubsPage(1); }}
                    style={[styles.filterChip, fStatus === st && styles.filterChipActive]}
                  >
                    <Text style={[styles.filterChipTxt, fStatus === st && styles.filterChipTxtActive]}>
                      {st === 'all' ? 'All Status' : st.replace('_', ' ').toUpperCase()}
                    </Text>
                  </Pressable>
                ))}
              </View>

              <View style={styles.pillsRow}>
                {(['all', 'online_upi', 'offline_institution', 'zero_fee_coupon'] as const).map((ch) => (
                  <Pressable
                    key={ch}
                    onPress={() => { setFChannel(ch); setSubsPage(1); }}
                    style={[styles.filterChip, fChannel === ch && styles.filterChipActive]}
                  >
                    <Text style={[styles.filterChipTxt, fChannel === ch && styles.filterChipTxtActive]}>
                      {ch === 'all' ? 'All Channels' : ch}
                    </Text>
                  </Pressable>
                ))}
                {(settingsData?.course_fees || []).map((cf) => (
                  <Pressable
                    key={cf.course_id}
                    onPress={() => { setFCourseId(fCourseId === String(cf.course_id) ? 'all' : String(cf.course_id)); setSubsPage(1); }}
                    style={[styles.filterChip, fCourseId === String(cf.course_id) && styles.filterChipActive]}
                  >
                    <Text style={[styles.filterChipTxt, fCourseId === String(cf.course_id) && styles.filterChipTxtActive]}>
                      {cf.name}
                    </Text>
                  </Pressable>
                ))}
              </View>

              {loading ? <ActivityIndicator size="small" color="#059669" /> : null}
              {subs.length === 0 ? (
                <Text style={styles.mutedTxt}>No payment submissions match these filters.</Text>
              ) : (
                subs.map((s) => (
                  <View key={s.id} style={styles.rowCard}>
                    <View style={{ flex: 1, minWidth: 210, gap: 2 }}>
                      <Text style={styles.rowTitle}>
                        {s.student_name} ({s.student_code}) • {s.course_name}
                      </Text>
                      <Text style={styles.mutedTxt}>
                        {s.payment_reference} • Payable: ₹{s.final_payable_inr}
                        {s.coupon_code ? ` (Coupon ${s.coupon_code}: -₹${s.discount_amount_inr})` : ''} • {s.payment_channel} ({s.payment_method})
                      </Text>
                      <Text style={styles.mutedTxt}>
                        Date: {s.payment_date}
                        {s.upi_transaction_id ? ` • UTR: ${s.upi_transaction_id}` : ''}
                        {s.paid_to_staff ? ` • Staff: ${s.paid_to_staff}` : ''}
                        {s.receipt_number ? ` • Receipt: ${s.receipt_number}` : ''}
                      </Text>
                    </View>
                    <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                      <View
                        style={[
                          styles.statusTag,
                          s.verification_status === 'verified'
                            ? { backgroundColor: '#DCFCE7', borderColor: '#22C55E' }
                            : s.verification_status === 'rejected'
                            ? { backgroundColor: '#FEE2E2', borderColor: '#EF4444' }
                            : { backgroundColor: '#FEF3C7', borderColor: '#F59E0B' },
                        ]}
                      >
                        <Text style={styles.statusTagTxt}>{s.verification_status.toUpperCase()}</Text>
                      </View>
                      <Pressable onPress={() => openReviewModal(s)} style={styles.inspectBtn}>
                        <Text style={styles.inspectBtnTxt}>
                          {s.verification_status === 'pending_verification' ? 'Review / Verify' : 'View'}
                        </Text>
                      </Pressable>
                      {s.receipt_number && authToken ? (
                        <Pressable
                          onPress={() =>
                            void downloadAuthenticatedBinary(
                              apiUrl,
                              `/payments/receipt/${encodeURIComponent(s.receipt_number!)}/pdf`,
                              authToken,
                              `${s.receipt_number}.pdf`
                            )
                          }
                          style={styles.miniOutlineBtn}
                        >
                          <Text style={styles.miniOutlineTxt}>⬇️ Receipt</Text>
                        </Pressable>
                      ) : null}
                    </View>
                  </View>
                ))
              )}

              {subsTotalPages > 1 ? (
                <View style={styles.paginationRow}>
                  <Pressable
                    disabled={subsPage <= 1}
                    onPress={() => setSubsPage((p) => Math.max(1, p - 1))}
                    style={[styles.miniOutlineBtn, subsPage <= 1 && { opacity: 0.4 }]}
                  >
                    <Text style={styles.miniOutlineTxt}>← Previous</Text>
                  </Pressable>
                  <Text style={styles.mutedTxt}>
                    Page {subsPage} of {subsTotalPages}
                  </Text>
                  <Pressable
                    disabled={subsPage >= subsTotalPages}
                    onPress={() => setSubsPage((p) => Math.min(subsTotalPages, p + 1))}
                    style={[styles.miniOutlineBtn, subsPage >= subsTotalPages && { opacity: 0.4 }]}
                  >
                    <Text style={styles.miniOutlineTxt}>Next →</Text>
                  </Pressable>
                </View>
              ) : null}
            </View>
          ) : recordsTab === 'audit' ? (
            <View style={styles.panelCard}>
              <Text style={styles.panelTitle}>📜 Payment Audit Trail</Text>
              {auditLogs.map((a) => (
                <View key={a.id} style={styles.rowCard}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.rowTitle}>
                      {a.action} ({a.actor_role}: {a.actor_id})
                    </Text>
                    <Text style={styles.mutedTxt}>{a.detail}</Text>
                    <Text style={styles.mutedTxt}>{new Date(a.created_at).toLocaleString()}</Text>
                  </View>
                </View>
              ))}
            </View>
          ) : (
            <View style={styles.panelCard}>
              <Text style={styles.panelTitle}>🕰️ Legacy Manual Unpaid & Historical Ledger</Text>
              {legacyLedger.map((r, i) => (
                <View key={`${r.id}_${i}`} style={styles.rowCard}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.rowTitle}>
                      {r.student_name} ({r.student_code}) • {r.course_name}
                    </Text>
                    <Text style={styles.mutedTxt}>
                      Mode: {r.enrollment_mode} • Status: {r.payment_status} • Verified: {r.payment_verified ? 'Yes' : 'No'} • Amount: ₹{r.amount_inr}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          )}
        </View>
      ) : null}

      {/* 4. DISCOUNT COUPONS */}
      {subPage === 'pay_coupons' ? (
        <View style={{ gap: 12 }}>
          <View style={styles.panelCard}>
            <Text style={styles.panelTitle}>
              {cEditId ? '✏️ Edit Coupon' : '🎟️ Create Discount Coupon'}
            </Text>
            <View style={styles.twoCol}>
              <View style={styles.colBox}>
                <Text style={styles.lbl}>Coupon Code *</Text>
                <TextInput
                  value={cCode}
                  onChangeText={setCCode}
                  editable={!cEditId}
                  placeholder="e.g., DINO50 or FREE100"
                  autoCapitalize="characters"
                  style={styles.input}
                />
              </View>
              <View style={styles.colBox}>
                <Text style={styles.lbl}>Description</Text>
                <TextInput value={cDesc} onChangeText={setCDesc} placeholder="Festival or Scholarship offer" style={styles.input} />
              </View>
            </View>

            <View style={styles.twoCol}>
              <View style={styles.colBox}>
                <Text style={styles.lbl}>Discount Type *</Text>
                <View style={styles.pillsRow}>
                  <Pressable
                    onPress={() => setCType('percentage')}
                    style={[styles.filterChip, cType === 'percentage' && styles.filterChipActive]}
                  >
                    <Text style={[styles.filterChipTxt, cType === 'percentage' && styles.filterChipTxtActive]}>
                      Percentage (%)
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => setCType('fixed')}
                    style={[styles.filterChip, cType === 'fixed' && styles.filterChipActive]}
                  >
                    <Text style={[styles.filterChipTxt, cType === 'fixed' && styles.filterChipTxtActive]}>
                      Fixed INR (₹)
                    </Text>
                  </Pressable>
                </View>
              </View>
              <View style={styles.colBox}>
                <Text style={styles.lbl}>Discount Value ({cType === 'percentage' ? '%' : '₹'}) *</Text>
                <TextInput value={cVal} onChangeText={setCVal} keyboardType="numeric" style={styles.input} />
              </View>
            </View>

            <Text style={styles.lbl}>Restrict to Courses (leave unselected for ALL courses):</Text>
            <View style={styles.pillsRow}>
              {(settingsData?.course_fees || []).map((cf) => {
                const picked = cCourseIds.includes(cf.course_id);
                return (
                  <Pressable
                    key={cf.course_id}
                    onPress={() =>
                      setCCourseIds((prev) =>
                        picked ? prev.filter((x) => x !== cf.course_id) : [...prev, cf.course_id]
                      )
                    }
                    style={[styles.filterChip, picked && styles.filterChipActive]}
                  >
                    <Text style={[styles.filterChipTxt, picked && styles.filterChipTxtActive]}>{cf.name}</Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.twoCol}>
              <View style={styles.colBox}>
                <Text style={styles.lbl}>Max Total Uses (blank = unlimited)</Text>
                <TextInput value={cMaxTotal} onChangeText={setCMaxTotal} keyboardType="numeric" placeholder="e.g., 50" style={styles.input} />
              </View>
              <View style={styles.colBox}>
                <Text style={styles.lbl}>Max Uses Per Student *</Text>
                <TextInput value={cMaxStudent} onChangeText={setCMaxStudent} keyboardType="numeric" style={styles.input} />
              </View>
              <View style={styles.colBox}>
                <Text style={styles.lbl}>Min Course Fee (₹)</Text>
                <TextInput value={cMinFee} onChangeText={setCMinFee} keyboardType="numeric" style={styles.input} />
              </View>
              <View style={styles.colBox}>
                <Text style={styles.lbl}>Expiry Date (YYYY-MM-DD, optional)</Text>
                <TextInput value={cExpiry} onChangeText={setCExpiry} placeholder="2027-03-31" style={styles.input} />
              </View>
            </View>

            <Text style={styles.lbl}>Specific Eligible Student IDs (optional comma-separated numeric IDs)</Text>
            <TextInput value={cAllowedStudents} onChangeText={setCAllowedStudents} placeholder="e.g., 12, 18" style={styles.input} />

            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Switch value={cActive} onValueChange={setCActive} />
              <Text style={styles.lbl}>Coupon Active</Text>
            </View>

            <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}>
              <Pressable disabled={couponBusy} onPress={() => void handleSaveCoupon()} style={styles.primaryBtn}>
                <Text style={styles.primaryBtnTxt}>{couponBusy ? 'Saving...' : cEditId ? 'Save Changes' : 'Create Coupon'}</Text>
              </Pressable>
              {cEditId ? (
                <Pressable onPress={() => { setCEditId(null); setCCode(''); }} style={styles.miniOutlineBtn}>
                  <Text style={styles.miniOutlineTxt}>Cancel Edit</Text>
                </Pressable>
              ) : null}
            </View>
          </View>

          <View style={styles.panelCard}>
            <Text style={styles.panelTitle}>📋 Existing Coupons ({coupons.length})</Text>
            {coupons.map((c) => (
              <View key={c.id} style={styles.rowCard}>
                <View style={{ flex: 1, minWidth: 200 }}>
                  <Text style={styles.rowTitle}>
                    {c.code} • {c.discount_type === 'percentage' ? `${c.discount_value}% OFF` : `₹${c.discount_value} OFF`}
                  </Text>
                  <Text style={styles.mutedTxt}>
                    Status: {c.computed_status.toUpperCase()} • Redeemed: {c.redeemed_count} • Reserved: {c.reserved_count}
                    {c.max_total_uses ? ` / ${c.max_total_uses}` : ''} • Min Fee: ₹{c.min_course_fee}
                  </Text>
                </View>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <Pressable
                    onPress={() => {
                      setCEditId(c.id);
                      setCCode(c.code);
                      setCDesc(c.description);
                      setCType(c.discount_type);
                      setCVal(String(c.discount_value));
                      setCCourseIds(c.applicable_course_ids);
                      setCMaxTotal(c.max_total_uses ? String(c.max_total_uses) : '');
                      setCMaxStudent(String(c.max_uses_per_student));
                      setCMinFee(String(c.min_course_fee));
                      setCExpiry(c.expires_at ? c.expires_at.slice(0, 10) : '');
                      setCAllowedStudents(c.allowed_student_ids.join(', '));
                      setCActive(c.is_active);
                    }}
                    style={styles.miniOutlineBtn}
                  >
                    <Text style={styles.miniOutlineTxt}>Edit</Text>
                  </Pressable>
                  <Pressable onPress={() => void handleToggleCouponActive(c)} style={styles.inspectBtn}>
                    <Text style={styles.inspectBtnTxt}>{c.is_active ? 'Deactivate' : 'Activate'}</Text>
                  </Pressable>
                </View>
              </View>
            ))}
          </View>
        </View>
      ) : null}

      {/* 5. RECORD OFFLINE PAYMENT */}
      {subPage === 'pay_offline_record' ? (
        <View style={styles.panelCard}>
          <Text style={styles.panelTitle}>💵 {t('Record Offline Course Payment', 'நேரடிக் கட்டணத்தை நேரடியாகப் பதிவு செய்')}</Text>

          <Text style={styles.lbl}>1. Search & Select Student *</Text>
          <View style={styles.filterRow}>
            <TextInput
              value={stuQuery}
              onChangeText={(val) => void searchStudentsForOffline(val)}
              placeholder="Type student name or phone number..."
              style={[styles.input, { flex: 1, minWidth: 200 }]}
            />
            <Pressable onPress={() => void searchStudentsForOffline(stuQuery)} style={styles.applyFilterBtn}>
              <Text style={styles.applyFilterTxt}>Search</Text>
            </Pressable>
          </View>

          {selectedStu ? (
            <View style={styles.selectedStuBox}>
              <Text style={styles.rowTitle}>
                ✅ Selected: {selectedStu.full_name} ({selectedStu.student_code}) • Class {selectedStu.class_level} • {selectedStu.phone_number}
              </Text>
              <Pressable onPress={() => setSelectedStu(null)}>
                <Text style={{ color: '#DC2626', fontWeight: '800' }}>Change</Text>
              </Pressable>
            </View>
          ) : stuResults.length > 0 ? (
            <View style={{ gap: 6, maxHeight: 190 }}>
              {stuResults.slice(0, 6).map((st) => (
                <Pressable key={st.id} onPress={() => setSelectedStu(st)} style={styles.stuPickRow}>
                  <Text style={styles.rowTitle}>
                    {st.full_name} ({st.student_code})
                  </Text>
                  <Text style={styles.mutedTxt}>
                    Class {st.class_level} • {st.phone_number}
                  </Text>
                </Pressable>
              ))}
            </View>
          ) : null}

          <Text style={styles.lbl}>2. Select Course *</Text>
          <View style={styles.pillsRow}>
            {(settingsData?.course_fees || []).map((cf) => (
              <Pressable
                key={cf.course_id}
                onPress={() => {
                  setOffCourseId(cf.course_id);
                  setOffAmt(String(cf.fee_amount));
                }}
                style={[styles.filterChip, offCourseId === cf.course_id && styles.filterChipActive]}
              >
                <Text style={[styles.filterChipTxt, offCourseId === cf.course_id && styles.filterChipTxtActive]}>
                  {cf.name} (₹{cf.fee_amount})
                </Text>
              </Pressable>
            ))}
          </View>

          <Text style={styles.lbl}>3. Payment Method *</Text>
          <View style={styles.pillsRow}>
            {(['cash', 'direct_upi', 'bank_transfer'] as const).map((m) => (
              <Pressable
                key={m}
                onPress={() => setOffMethod(m)}
                style={[styles.filterChip, offMethod === m && styles.filterChipActive]}
              >
                <Text style={[styles.filterChipTxt, offMethod === m && styles.filterChipTxtActive]}>
                  {m.replace('_', ' ').toUpperCase()}
                </Text>
              </Pressable>
            ))}
          </View>

          <View style={styles.twoCol}>
            <View style={styles.colBox}>
              <Text style={styles.lbl}>Payment Date *</Text>
              <TextInput value={offDate} onChangeText={setOffDate} style={styles.input} />
            </View>
            <View style={styles.colBox}>
              <Text style={styles.lbl}>Collected By Staff *</Text>
              <TextInput value={offStaff} onChangeText={setOffStaff} placeholder="Staff / Coordinator Name" style={styles.input} />
            </View>
            <View style={styles.colBox}>
              <Text style={styles.lbl}>Amount Received (₹) *</Text>
              <TextInput value={offAmt} onChangeText={setOffAmt} keyboardType="numeric" style={styles.input} />
            </View>
            <View style={styles.colBox}>
              <Text style={styles.lbl}>Optional Coupon Code</Text>
              <TextInput value={offCoupon} onChangeText={setOffCoupon} placeholder="Coupon code" autoCapitalize="characters" style={styles.input} />
            </View>
            <View style={styles.colBox}>
              <Text style={styles.lbl}>Offline Receipt No.</Text>
              <TextInput value={offReceiptNo} onChangeText={setOffReceiptNo} placeholder="e.g., REC-2026-01" style={styles.input} />
            </View>
            {offMethod !== 'cash' ? (
              <View style={styles.colBox}>
                <Text style={styles.lbl}>UPI / Bank Reference *</Text>
                <TextInput value={offUtr} onChangeText={setOffUtr} placeholder="UTR / Ref No." style={styles.input} />
              </View>
            ) : null}
          </View>

          <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
            <Pressable onPress={handleUploadOfflineProofWeb} style={styles.miniOutlineBtn}>
              <Text style={styles.miniOutlineTxt}>
                {offProofBlobId ? `✅ ${offProofName}` : '📤 Upload Proof / Receipt Photo (Optional)'}
              </Text>
            </Pressable>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Switch value={offVerifyNow} onValueChange={setOffVerifyNow} />
              <Text style={styles.lbl}>Verify & Issue Official Receipt Immediately</Text>
            </View>
          </View>

          <TextInput value={offRemarks} onChangeText={setOffRemarks} placeholder="Admin remarks..." style={styles.input} />

          <Pressable disabled={offBusy} onPress={() => void handleSubmitAdminOfflineRecord()} style={styles.primaryBtn}>
            <Text style={styles.primaryBtnTxt}>{offBusy ? 'Recording...' : '✅ Save Offline Payment Record'}</Text>
          </Pressable>
        </View>
      ) : null}

      {/* 6. REPORTS & DOWNLOADS */}
      {subPage === 'pay_reports' ? (
        <View style={{ gap: 12 }}>
          <View style={styles.panelCard}>
            <Text style={styles.panelTitle}>📊 {t('Payment Reports & Offline Exports', 'கட்டண அறிக்கைகள் & பதிவிறக்கங்கள்')}</Text>

            <View style={styles.pillsRow}>
              {(['all', 'daily', 'weekly', 'monthly'] as const).map((pr) => (
                <Pressable
                  key={pr}
                  onPress={() => setRepPreset(pr)}
                  style={[styles.filterChip, repPreset === pr && styles.filterChipActive]}
                >
                  <Text style={[styles.filterChipTxt, repPreset === pr && styles.filterChipTxtActive]}>
                    {pr === 'all' ? 'All Dates' : pr.toUpperCase()}
                  </Text>
                </Pressable>
              ))}
              <Pressable
                onPress={() => setRepCouponOnly((v) => !v)}
                style={[styles.filterChip, repCouponOnly && styles.filterChipActive]}
              >
                <Text style={[styles.filterChipTxt, repCouponOnly && styles.filterChipTxtActive]}>
                  🎟️ Coupon Usage Only
                </Text>
              </Pressable>
            </View>

            <View style={styles.twoCol}>
              <View style={styles.colBox}>
                <Text style={styles.lbl}>Date From (YYYY-MM-DD)</Text>
                <TextInput value={repFrom} onChangeText={setRepFrom} placeholder="2026-12-01" style={styles.input} />
              </View>
              <View style={styles.colBox}>
                <Text style={styles.lbl}>Date To (YYYY-MM-DD)</Text>
                <TextInput value={repTo} onChangeText={setRepTo} placeholder="2026-12-31" style={styles.input} />
              </View>
            </View>

            <View style={styles.pillsRow}>
              {(['all', 'online_upi', 'offline_institution', 'zero_fee_coupon'] as const).map((ch) => (
                <Pressable
                  key={ch}
                  onPress={() => setRepChannel(ch)}
                  style={[styles.filterChip, repChannel === ch && styles.filterChipActive]}
                >
                  <Text style={[styles.filterChipTxt, repChannel === ch && styles.filterChipTxtActive]}>{ch}</Text>
                </Pressable>
              ))}
              {(['all', 'verified', 'pending_verification', 'rejected'] as const).map((st) => (
                <Pressable
                  key={st}
                  onPress={() => setRepStatus(st)}
                  style={[styles.filterChip, repStatus === st && styles.filterChipActive]}
                >
                  <Text style={[styles.filterChipTxt, repStatus === st && styles.filterChipTxtActive]}>{st}</Text>
                </Pressable>
              ))}
            </View>

            <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}>
              <Pressable onPress={() => void loadReport()} style={styles.applyFilterBtn}>
                <Text style={styles.applyFilterTxt}>🔄 Refresh Report</Text>
              </Pressable>
              <Pressable
                disabled={exportBusy}
                onPress={() => void handleDownloadReport('xlsx')}
                style={[styles.primaryBtn, { backgroundColor: '#15803D' }]}
              >
                <Text style={styles.primaryBtnTxt}>📊 Download Excel (.xlsx)</Text>
              </Pressable>
              <Pressable
                disabled={exportBusy}
                onPress={() => void handleDownloadReport('pdf')}
                style={[styles.primaryBtn, { backgroundColor: '#DC2626' }]}
              >
                <Text style={styles.primaryBtnTxt}>📄 Download PDF (.pdf)</Text>
              </Pressable>
              {Platform.OS === 'web' && typeof window !== 'undefined' ? (
                <Pressable onPress={() => window.print()} style={styles.miniOutlineBtn}>
                  <Text style={styles.miniOutlineTxt}>🖨️ Print</Text>
                </Pressable>
              ) : null}
            </View>
          </View>

          {repSummary ? (
            <View style={styles.panelCard}>
              <View style={styles.snapshotNotice}>
                <Text style={styles.snapshotTxt}>ℹ️ {repSummary.offline_snapshot_notice}</Text>
              </View>
              <Text style={styles.rowTitle}>
                Period: {repSummary.period_label} • Verified Collection: ₹{repSummary.total_verified_inr.toLocaleString('en-IN')} (Online ₹{repSummary.online_verified_inr} + Offline ₹{repSummary.offline_verified_inr}) • Discounts: ₹{repSummary.total_discount_inr}
              </Text>
              <Text style={styles.mutedTxt}>
                Verified: {repSummary.verified_count} • Pending: {repSummary.pending_count} • Rejected: {repSummary.rejected_count} • Unpaid Enrollments: {repSummary.unpaid_requests_count} • Coupons Redeemed: {repSummary.coupon_redemption_count}
              </Text>

              {repSummary.rows.map((r) => (
                <View key={r.payment_reference} style={styles.rowCard}>
                  <View style={{ flex: 1, minWidth: 200 }}>
                    <Text style={styles.rowTitle}>
                      {r.payment_reference} {r.receipt_number ? `(${r.receipt_number})` : ''} • {r.student_name}
                    </Text>
                    <Text style={styles.mutedTxt}>
                      {r.course_name} • {r.payment_method} • Payable: ₹{r.final_payable_inr} • Verified: {r.verified_received_inr !== null ? `₹${r.verified_received_inr}` : '-'} • {r.verification_status}
                    </Text>
                  </View>
                  {r.receipt_number && authToken ? (
                    <Pressable
                      onPress={() =>
                        void downloadAuthenticatedBinary(
                          apiUrl,
                          `/payments/receipt/${encodeURIComponent(r.receipt_number)}/pdf`,
                          authToken,
                          `${r.receipt_number}.pdf`
                        )
                      }
                      style={styles.miniOutlineBtn}
                    >
                      <Text style={styles.miniOutlineTxt}>⬇️ Receipt</Text>
                    </Pressable>
                  ) : null}
                </View>
              ))}
            </View>
          ) : null}
        </View>
      ) : null}

      {/* 7. PAYMENT SETTINGS (UPI ID, QR UPLOAD/REMOVE, TOGGLES, COURSE FEES) */}
      {subPage === 'pay_settings' ? (
        <View style={{ gap: 12 }}>
          <View style={styles.panelCard}>
            <Text style={styles.panelTitle}>⚙️ {t('UPI, QR Scanner & Institution Settings', 'UPI, QR & கட்டண அமைப்புகள்')}</Text>

            <View style={styles.twoCol}>
              <View style={styles.colBox}>
                <Text style={styles.lbl}>Institution Name *</Text>
                <TextInput value={sInstName} onChangeText={setSInstName} style={styles.input} />
              </View>
              <View style={styles.colBox}>
                <Text style={styles.lbl}>Account Holder / Beneficiary Name</Text>
                <TextInput value={sHolder} onChangeText={setSHolder} placeholder="e.g., DinoSpeak Educational Trust" style={styles.input} />
              </View>
              <View style={styles.colBox}>
                <Text style={styles.lbl}>Official UPI ID *</Text>
                <TextInput value={sUpiId} onChangeText={setSUpiId} placeholder="e.g., dinospeak@okicici" autoCapitalize="none" style={styles.input} />
              </View>
            </View>

            <View style={{ flexDirection: 'row', gap: 18, flexWrap: 'wrap' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Switch value={sOnlineOn} onValueChange={setSOnlineOn} />
                <Text style={styles.lbl}>Enable Online UPI Payment</Text>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Switch value={sOfflineOn} onValueChange={setSOfflineOn} />
                <Text style={styles.lbl}>Enable Offline Payment Submission</Text>
              </View>
            </View>

            <Text style={styles.lbl}>Official UPI QR Scanner Image (PNG / JPG / WEBP)</Text>
            <View style={styles.qrAdminRow}>
              {settingsData?.qr_image_url ? (
                <Image
                  source={{ uri: resolveApiMediaUrl(apiUrl, settingsData.qr_image_url) || undefined }}
                  style={styles.qrAdminThumb}
                  resizeMode="contain"
                />
              ) : (
                <View style={styles.qrEmptyBox}>
                  <Text style={styles.mutedTxt}>No custom QR uploaded (dynamic ₹ QR used when UPI ID is saved)</Text>
                </View>
              )}
              <View style={{ gap: 8 }}>
                <Pressable onPress={handleUploadQrImage} style={styles.applyFilterBtn}>
                  <Text style={styles.applyFilterTxt}>
                    {settingsData?.qr_configured ? '🔄 Replace QR Image' : '📤 Upload QR Image'}
                  </Text>
                </Pressable>
                {settingsData?.qr_configured ? (
                  <Pressable onPress={() => void handleRemoveQrImage()} style={[styles.miniOutlineBtn, { borderColor: '#FCA5A5' }]}>
                    <Text style={[styles.miniOutlineTxt, { color: '#DC2626' }]}>🗑️ Remove QR</Text>
                  </Pressable>
                ) : null}
              </View>
            </View>

            <Text style={styles.lbl}>Student Payment Instructions</Text>
            <TextInput value={sInst} onChangeText={setSInst} multiline style={[styles.input, { minHeight: 62 }]} />

            <Text style={styles.lbl}>Official Receipt Footer Note</Text>
            <TextInput value={sFooter} onChangeText={setSFooter} style={styles.input} />

            <Text style={[styles.panelTitle, { marginTop: 8 }]}>💰 Editable Course Fees (INR ₹)</Text>
            <View style={styles.twoCol}>
              {(settingsData?.course_fees || []).map((cf) => (
                <View key={cf.course_id} style={styles.colBox}>
                  <Text style={styles.lbl}>
                    {cf.name} ({cf.code}) — ₹
                  </Text>
                  <TextInput
                    value={feeInputs[cf.course_id] ?? String(cf.fee_amount)}
                    onChangeText={(val) => setFeeInputs((prev) => ({ ...prev, [cf.course_id]: val }))}
                    keyboardType="numeric"
                    style={styles.input}
                  />
                </View>
              ))}
            </View>

            <Pressable disabled={savingSettings} onPress={() => void handleSaveSettings()} style={styles.primaryBtn}>
              <Text style={styles.primaryBtnTxt}>
                {savingSettings ? 'Saving Settings & Fees...' : '💾 Save Payment Settings & Course Fees'}
              </Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      {/* ADMIN PAYMENT VERIFICATION MODAL (3A / 3B) */}
      <Modal visible={Boolean(reviewSub)} transparent animationType="fade" onRequestClose={() => setReviewSub(null)}>
        <View style={styles.modalBackdrop}>
          <ScrollView contentContainerStyle={styles.modalScrollWrap}>
            {reviewSub ? (
              <View style={styles.modalCard}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text style={styles.panelTitle}>
                    🔎 Verify {reviewSub.payment_channel === 'online_upi' ? 'Online UPI' : reviewSub.payment_channel === 'zero_fee_coupon' ? '₹0 Coupon' : 'Offline'} Payment
                  </Text>
                  <Pressable onPress={() => setReviewSub(null)} style={styles.miniOutlineBtn}>
                    <Text style={styles.miniOutlineTxt}>✕ Close</Text>
                  </Pressable>
                </View>

                <View style={styles.detailBox}>
                  <Text style={styles.rowTitle}>
                    {reviewSub.student_name} ({reviewSub.student_code}) • Class {reviewSub.student_class_level} • {reviewSub.student_phone}
                  </Text>
                  <Text style={styles.mutedTxt}>
                    Course: {reviewSub.course_name} • Ref: {reviewSub.payment_reference} • Status: {reviewSub.verification_status.toUpperCase()}
                  </Text>
                  <Text style={styles.mutedTxt}>
                    Original: ₹{reviewSub.original_fee_inr}
                    {reviewSub.coupon_code ? ` • Coupon ${reviewSub.coupon_code}: -₹${reviewSub.discount_amount_inr}` : ''} •{' '}
                    Final Payable: ₹{reviewSub.final_payable_inr} • Reported Paid: ₹{reviewSub.reported_paid_inr}
                  </Text>
                  <Text style={styles.mutedTxt}>
                    Method: {reviewSub.payment_method} • Date: {reviewSub.payment_date}
                    {reviewSub.upi_transaction_id ? ` • UTR/Ref: ${reviewSub.upi_transaction_id}` : ''}
                    {reviewSub.paid_to_staff ? ` • Paid To: ${reviewSub.paid_to_staff}` : ''}
                    {reviewSub.offline_receipt_number ? ` • Offline Rcpt: ${reviewSub.offline_receipt_number}` : ''}
                  </Text>
                  {reviewSub.student_remarks ? <Text style={styles.mutedTxt}>Remarks: {reviewSub.student_remarks}</Text> : null}
                </View>

                {reviewProofUrl ? (
                  <View style={styles.detailBox}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Text style={styles.lbl}>🖼️ Uploaded Payment Proof ({reviewSub.proof_filename})</Text>
                      <Pressable onPress={() => setFullScreenProof(true)} style={styles.miniOutlineBtn}>
                        <Text style={styles.miniOutlineTxt}>🔍 Full-Screen Preview</Text>
                      </Pressable>
                    </View>
                    <Image source={{ uri: reviewProofUrl }} style={{ width: '100%', height: 220, borderRadius: 10, backgroundColor: '#F1F5F9' }} resizeMode="contain" />
                  </View>
                ) : null}

                {reviewSub.verification_status === 'pending_verification' ? (
                  <>
                    <Text style={styles.lbl}>Verified Amount Received (INR ₹)</Text>
                    <TextInput value={verifyAmtInput} onChangeText={setVerifyAmtInput} keyboardType="numeric" style={styles.input} />

                    <Text style={styles.lbl}>Mandatory 3-Point Admin Checklist *</Text>
                    <Pressable onPress={() => setChkAmount((v) => !v)} style={styles.checkRow}>
                      <Text style={styles.checkBox}>{chkAmount ? '☑️' : '⬜'}</Text>
                      <Text style={styles.checkTxt}>Amount matches ₹{reviewSub.final_payable_inr} final payable fee</Text>
                    </Pressable>
                    <Pressable onPress={() => setChkRef((v) => !v)} style={styles.checkRow}>
                      <Text style={styles.checkBox}>{chkRef ? '☑️' : '⬜'}</Text>
                      <Text style={styles.checkTxt}>UTR / Staff receipt / Coupon eligibility confirmed</Text>
                    </Pressable>
                    <Pressable onPress={() => setChkMethod((v) => !v)} style={styles.checkRow}>
                      <Text style={styles.checkBox}>{chkMethod ? '☑️' : '⬜'}</Text>
                      <Text style={styles.checkTxt}>Payment proof, date & channel authentic</Text>
                    </Pressable>

                    <Text style={styles.lbl}>Admin Remarks (Optional)</Text>
                    <TextInput value={adminRemarksInput} onChangeText={setAdminRemarksInput} placeholder="Verified against bank statement..." style={styles.input} />

                    {rejectMode ? (
                      <View style={{ gap: 8, backgroundColor: '#FEF2F2', padding: 10, borderRadius: 12 }}>
                        <Text style={[styles.lbl, { color: '#991B1B' }]}>Rejection Reason (Mandatory) *</Text>
                        <TextInput value={rejectReasonInput} onChangeText={setRejectReasonInput} placeholder="e.g., UTR not found / Blurry screenshot" style={styles.input} />
                        <View style={{ flexDirection: 'row', gap: 8 }}>
                          <Pressable disabled={reviewBusy} onPress={() => void handleReject()} style={[styles.primaryBtn, { backgroundColor: '#DC2626', flex: 1 }]}>
                            <Text style={styles.primaryBtnTxt}>{reviewBusy ? 'Rejecting...' : 'Confirm Reject'}</Text>
                          </Pressable>
                          <Pressable onPress={() => setRejectMode(false)} style={styles.miniOutlineBtn}>
                            <Text style={styles.miniOutlineTxt}>Cancel</Text>
                          </Pressable>
                        </View>
                      </View>
                    ) : (
                      <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}>
                        <Pressable
                          disabled={reviewBusy || !chkAmount || !chkRef || !chkMethod}
                          onPress={() => void handleVerifyApprove()}
                          style={[
                            styles.primaryBtn,
                            { flex: 1 },
                            (reviewBusy || !chkAmount || !chkRef || !chkMethod) && { opacity: 0.45 },
                          ]}
                        >
                          <Text style={styles.primaryBtnTxt}>
                            {reviewBusy ? 'Verifying...' : '✅ Verify & Approve Payment'}
                          </Text>
                        </Pressable>
                        <Pressable onPress={() => setRejectMode(true)} style={[styles.primaryBtn, { backgroundColor: '#DC2626' }]}>
                          <Text style={styles.primaryBtnTxt}>❌ Reject Payment</Text>
                        </Pressable>
                      </View>
                    )}
                  </>
                ) : (
                  <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}>
                    {reviewSub.receipt_number && authToken ? (
                      <Pressable
                        onPress={() =>
                          void downloadAuthenticatedBinary(
                            apiUrl,
                            `/payments/receipt/${encodeURIComponent(reviewSub.receipt_number!)}/pdf`,
                            authToken,
                            `${reviewSub.receipt_number}.pdf`
                          )
                        }
                        style={styles.primaryBtn}
                      >
                        <Text style={styles.primaryBtnTxt}>⬇️ Download Receipt ({reviewSub.receipt_number})</Text>
                      </Pressable>
                    ) : null}
                    {reviewSub.verification_status === 'verified' ? (
                      <Pressable
                        onPress={() => {
                          setReviewSub(null);
                          onNavigateToBatches();
                        }}
                        style={styles.applyFilterBtn}
                      >
                        <Text style={styles.applyFilterTxt}>🏫 Assign to Batch →</Text>
                      </Pressable>
                    ) : null}
                  </View>
                )}
              </View>
            ) : null}
          </ScrollView>
        </View>
      </Modal>

      {/* FULL-SCREEN PROOF MODAL */}
      <Modal visible={fullScreenProof && Boolean(reviewProofUrl)} transparent animationType="fade" onRequestClose={() => setFullScreenProof(false)}>
        <View style={[styles.modalBackdrop, { padding: 12 }]}>
          <Pressable onPress={() => setFullScreenProof(false)} style={[styles.miniOutlineBtn, { alignSelf: 'flex-end', marginBottom: 8 }]}>
            <Text style={styles.miniOutlineTxt}>✕ Close Full-Screen</Text>
          </Pressable>
          {reviewProofUrl ? (
            <Image source={{ uri: reviewProofUrl }} style={{ width: '96%', height: '82%' }} resizeMode="contain" />
          ) : null}
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { width: '100%', gap: 12 },
  tabsBar: { flexDirection: 'row', gap: 8, paddingVertical: 2, flexWrap: 'wrap' },
  tabPill: {
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  tabPillActive: { backgroundColor: '#065F46', borderColor: '#064E3B' },
  tabPillTxt: { fontSize: 12.5, fontWeight: '800', color: '#1E293B' },
  tabPillTxtActive: { color: '#FFFFFF' },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
    borderRadius: 14,
    borderWidth: 1.5,
    padding: 12,
  },
  bannerOk: { backgroundColor: '#ECFDF5', borderColor: '#10B981' },
  bannerErr: { backgroundColor: '#FEF2F2', borderColor: '#FCA5A5' },
  bannerTxt: { fontSize: 13, fontWeight: '900', flex: 1 },
  batchJumpBtn: { backgroundColor: '#065F46', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  batchJumpTxt: { color: '#FFFFFF', fontSize: 12, fontWeight: '900' },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  kpiCard: {
    flex: 1,
    minWidth: 190,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    padding: 14,
    gap: 4,
  },
  kpiLbl: { fontSize: 12, fontWeight: '800', color: '#475569' },
  kpiVal: { fontSize: 22, fontWeight: '900', color: '#0F172A' },
  kpiSub: { fontSize: 11.5, fontWeight: '700', color: '#64748B' },
  panelCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: radii.xl,
    borderWidth: 1.5,
    borderColor: '#D1FAE5',
    padding: 16,
    gap: 10,
  },
  panelTitle: { fontSize: 17, fontWeight: '900', color: '#064E3B' },
  rowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 10,
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 11,
  },
  rowTitle: { fontSize: 13.5, fontWeight: '900', color: '#0F172A' },
  mutedTxt: { fontSize: 12, fontWeight: '600', color: '#475569' },
  inspectBtn: { backgroundColor: '#059669', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 7 },
  inspectBtnTxt: { color: '#FFFFFF', fontSize: 12, fontWeight: '900' },
  miniOutlineBtn: { backgroundColor: '#FFFFFF', borderRadius: 10, borderWidth: 1.5, borderColor: '#CBD5E1', paddingHorizontal: 11, paddingVertical: 6 },
  miniOutlineTxt: { color: '#0F172A', fontSize: 12, fontWeight: '800' },
  filterRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap', alignItems: 'center' },
  pillsRow: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  filterChip: { backgroundColor: '#F1F5F9', borderRadius: 999, borderWidth: 1, borderColor: '#CBD5E1', paddingHorizontal: 11, paddingVertical: 5 },
  filterChipActive: { backgroundColor: '#065F46', borderColor: '#064E3B' },
  filterChipTxt: { fontSize: 11.5, fontWeight: '800', color: '#334155' },
  filterChipTxtActive: { color: '#FFFFFF' },
  applyFilterBtn: { backgroundColor: '#2563EB', borderRadius: 10, paddingHorizontal: 14, paddingVertical: 9 },
  applyFilterTxt: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '900' },
  statusTag: { borderRadius: 999, borderWidth: 1, paddingHorizontal: 9, paddingVertical: 4 },
  statusTagTxt: { fontSize: 10.5, fontWeight: '900', color: '#0F172A' },
  paginationRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 6 },
  twoCol: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  colBox: { flex: 1, minWidth: 210, gap: 4 },
  lbl: { fontSize: 12.5, fontWeight: '800', color: '#1E293B' },
  input: {
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    paddingHorizontal: 11,
    paddingVertical: 8,
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  primaryBtn: { backgroundColor: '#16A34A', borderRadius: 12, paddingHorizontal: 16, paddingVertical: 11, alignItems: 'center' },
  primaryBtnTxt: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '900' },
  selectedStuBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    backgroundColor: '#DCFCE7',
    borderRadius: 10,
    padding: 10,
  },
  stuPickRow: { backgroundColor: '#F8FAFC', borderRadius: 10, borderWidth: 1, borderColor: '#CBD5E1', padding: 9 },
  snapshotNotice: { backgroundColor: '#EFF6FF', borderRadius: 10, borderWidth: 1, borderColor: '#BFDBFE', padding: 10 },
  snapshotTxt: { fontSize: 12, fontWeight: '700', color: '#1E40AF' },
  qrAdminRow: { flexDirection: 'row', alignItems: 'center', gap: 12, flexWrap: 'wrap' },
  qrAdminThumb: { width: 120, height: 120, borderRadius: 12, borderWidth: 1.5, borderColor: '#CBD5E1', backgroundColor: '#FFFFFF' },
  qrEmptyBox: { width: 180, height: 90, borderRadius: 12, borderWidth: 1, borderStyle: 'dashed', borderColor: '#CBD5E1', justifyContent: 'center', alignItems: 'center', padding: 10 },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.6)', justifyContent: 'center', padding: 16 },
  modalScrollWrap: { flexGrow: 1, justifyContent: 'center', alignItems: 'center' },
  modalCard: { width: '100%', maxWidth: 640, backgroundColor: '#FFFFFF', borderRadius: 20, padding: 18, gap: 10 },
  detailBox: { backgroundColor: '#F8FAFC', borderRadius: 12, borderWidth: 1, borderColor: '#E2E8F0', padding: 10, gap: 4 },
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4 },
  checkBox: { fontSize: 18 },
  checkTxt: { fontSize: 13, fontWeight: '800', color: '#0F172A', flex: 1 },
});
