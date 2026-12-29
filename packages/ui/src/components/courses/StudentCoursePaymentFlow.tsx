import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Linking,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import dinoBuddy from '../../assets/dino-buddy.webp';
import { useResponsive } from '../../hooks/useResponsive';
import { useAdBusyGuard } from '../ads/DinoAdvertisementContext';
import { useLanguage } from '../../theme/LanguageContext';
import { useStudentAuth } from '../../theme/StudentAuthContext';
import { radii } from '../../theme/tokens';

export interface CourseItemForPay {
  id: number;
  code: string;
  name: string;
  tamil_name: string;
  description: string;
  tamil_description: string;
  benefits: string[];
  tamil_benefits: string[];
  illustration_key: string;
  image_url: string | null;
  duration_label: string;
  fee_amount: number;
  currency: string;
  is_active: boolean;
  registration_id: number | null;
  registration_status: string | null;
  batch_id: number | null;
  batch_code: string | null;
  batch_name: string | null;
  teacher_name: string | null;
}

export interface PaymentConfigDto {
  institution_name: string;
  account_holder_name: string;
  upi_id: string;
  qr_configured: boolean;
  qr_image_url: string | null;
  qr_detected_upi_id: string;
  qr_detected_fixed_amount: number | null;
  qr_mismatch_warning: string;
  online_upi_enabled: boolean;
  offline_payment_enabled: boolean;
  online_upi_ready: boolean;
  online_unavailable_reason: string | null;
  payment_instructions: string;
  receipt_footer_note: string;
}

export interface CouponValidateDto {
  valid: boolean;
  coupon_id: number | null;
  coupon_code: string;
  discount_type: string | null;
  discount_value: number;
  original_fee_inr: number;
  discount_amount_inr: number;
  final_payable_inr: number;
  is_zero_fee: boolean;
  message: string;
}

export interface SubmissionDto {
  id: number;
  payment_reference: string;
  student_id: number;
  student_code: string;
  student_name: string;
  student_email?: string | null;
  student_phone: string;
  student_class_level: number;
  course_id: number;
  course_code: string;
  course_name: string;
  tamil_course_name: string;
  original_fee_inr: number;
  coupon_code: string | null;
  discount_amount_inr: number;
  final_payable_inr: number;
  reported_paid_inr: number;
  verified_received_inr: number | null;
  payment_channel: string;
  payment_method: string;
  upi_transaction_id: string | null;
  payment_date: string;
  paid_to_staff: string;
  offline_receipt_number: string;
  student_remarks: string;
  proof_blob_id: number | null;
  proof_filename: string;
  proof_url: string | null;
  verification_status: string;
  verified_by_admin: string | null;
  verified_at: string | null;
  admin_remarks: string;
  rejection_reason: string;
  receipt_number: string | null;
  receipt_url: string | null;
  registration_status: string | null;
  batch_name: string | null;
  teacher_name: string | null;
  submitted_at: string | null;
  created_at: string;
}

export interface ReceiptDto {
  id: number;
  receipt_number: string;
  payment_reference: string;
  student_name: string;
  student_code: string;
  student_class_level: number;
  course_name: string;
  original_fee_inr: number;
  coupon_code: string | null;
  discount_amount_inr: number;
  final_payable_inr: number;
  verified_received_inr: number;
  payment_channel: string;
  payment_method: string;
  transaction_reference: string;
  payment_date: string;
  verified_at: string;
  verified_by_admin: string;
  institution_name: string;
  footer_note: string;
  download_pdf_url: string;
}

export interface CoursePaymentStatusDto {
  course_id: number;
  course_code: string;
  course_name: string;
  tamil_course_name: string;
  enrollment_stage: string;
  registration_id: number | null;
  registration_status: string | null;
  payment_status: string | null;
  payment_verified: boolean;
  batch_id: number | null;
  batch_code: string | null;
  batch_name: string | null;
  teacher_name: string | null;
  latest_submission: SubmissionDto | null;
  receipt: ReceiptDto | null;
  can_resubmit: boolean;
  can_join_live: boolean;
}

interface QuoteDto {
  course_id: number;
  course_code: string;
  course_name: string;
  tamil_course_name: string;
  duration_label: string;
  original_fee_inr: number;
  currency: string;
  coupon: CouponValidateDto | null;
  discount_amount_inr: number;
  final_payable_inr: number;
  is_zero_fee: boolean;
  config: PaymentConfigDto;
  dynamic_upi_uri: string | null;
  dynamic_qr_svg_data_uri: string | null;
  existing_status: CoursePaymentStatusDto | null;
}

export type StudentPaymentStep =
  | 'details'
  | 'fee_coupon'
  | 'method'
  | 'online_upi'
  | 'offline_form'
  | 'submitted'
  | 'status';

interface Props {
  apiUrl: string;
  course: CourseItemForPay;
  initialStep: StudentPaymentStep;
  onExitToExplore: () => void;
  onGoToMyCourses: () => void;
}

export function resolveApiMediaUrl(apiUrl: string, path: string | null | undefined): string | null {
  if (!path) return null;
  if (/^https?:\/\//i.test(path) || path.startsWith('data:')) return path;
  const base = apiUrl.replace(/\/api\/v1\/?$/, '');
  if (path.startsWith('/api/v1/')) return `${base}${path}`;
  return `${apiUrl}${path.startsWith('/') ? '' : '/'}${path}`;
}

export async function downloadAuthenticatedBinary(
  apiUrl: string,
  path: string,
  token: string,
  filename: string
): Promise<boolean> {
  const url = resolveApiMediaUrl(apiUrl, path);
  if (!url) return false;
  const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) return false;
  const blob = await res.blob();
  if (Platform.OS === 'web' && typeof document !== 'undefined') {
    const objUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = objUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(objUrl), 2500);
    return true;
  }
  return true;
}

function todayIsoDate(): string {
  try {
    return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

function makeIdemKey(courseId: number): string {
  return `pay_${courseId}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function StudentCoursePaymentFlow({
  apiUrl,
  course,
  initialStep,
  onExitToExplore,
  onGoToMyCourses,
}: Props) {
  const { width } = useResponsive();
  const isCompact = width < 520;
  const { t, isTamil } = useLanguage();
  const { sessionToken, student } = useStudentAuth();
  useAdBusyGuard('course_payment_checkout', true);

  const [step, setStep] = useState<StudentPaymentStep>(initialStep);
  const [quote, setQuote] = useState<QuoteDto | null>(null);
  const [loadingQuote, setLoadingQuote] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Page 3: Coupon state
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<CouponValidateDto | null>(null);
  const [couponBusy, setCouponBusy] = useState(false);
  const [couponFeedback, setCouponFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  // Shared proof upload state (Pages 5A / 5B)
  const [proofBlobId, setProofBlobId] = useState<number | null>(null);
  const [proofFilename, setProofFilename] = useState('');
  const [proofLocalPreview, setProofLocalPreview] = useState<string | null>(null);
  const [uploadingProof, setUploadingProof] = useState(false);

  // Page 5A: Online UPI state
  const [onlineMethod, setOnlineMethod] = useState<'upi_qr' | 'upi_app'>('upi_qr');
  const [qrViewMode, setQrViewMode] = useState<'uploaded' | 'dynamic'>('uploaded');
  const [copiedUpi, setCopiedUpi] = useState(false);
  const [utrInput, setUtrInput] = useState('');
  const [payDate, setPayDate] = useState(todayIsoDate);
  const [paidAmountInput, setPaidAmountInput] = useState('');
  const [remarks, setRemarks] = useState('');

  // Page 5B: Offline state
  const [offlineMethod, setOfflineMethod] = useState<'cash' | 'direct_upi' | 'bank_transfer'>('cash');
  const [paidToStaff, setPaidToStaff] = useState('');
  const [offlineReceiptNo, setOfflineReceiptNo] = useState('');

  // Page 6 / 7 submission & authenticated preview state
  const [submitting, setSubmitting] = useState(false);
  const [idemKey, setIdemKey] = useState(() => makeIdemKey(course.id));
  const [submittedRecord, setSubmittedRecord] = useState<SubmissionDto | null>(null);
  const [statusRecord, setStatusRecord] = useState<CoursePaymentStatusDto | null>(null);
  const [authProofPreviewUrl, setAuthProofPreviewUrl] = useState<string | null>(null);
  const [downloadingReceipt, setDownloadingReceipt] = useState(false);

  const loadQuoteAndStatus = useCallback(
    async (couponCodeOpt?: string) => {
      if (!sessionToken) return;
      setLoadingQuote(true);
      setErrorMsg(null);
      try {
        const qParam = couponCodeOpt ? `?coupon_code=${encodeURIComponent(couponCodeOpt)}` : '';
        const res = await fetch(`${apiUrl}/student/payments/quote/${course.id}${qParam}`, {
          headers: { Authorization: `Bearer ${sessionToken}` },
        });
        const data = await res.json().catch(() => null);
        if (!res.ok) {
          setErrorMsg(data?.detail || t('Failed to load payment details.', 'கட்டண விவரங்களை ஏற்ற முடியவில்லை.'));
          return;
        }
        setQuote(data as QuoteDto);
        setStatusRecord((data as QuoteDto).existing_status || null);
        setPaidAmountInput(String((data as QuoteDto).final_payable_inr ?? course.fee_amount));
        if (!(data as QuoteDto).config.qr_configured) {
          setQrViewMode('dynamic');
        }
      } catch {
        setErrorMsg(t('Network error while loading payment details.', 'கட்டண விவரங்களைப் பெற இணையத் தவறு.'));
      } finally {
        setLoadingQuote(false);
      }
    },
    [apiUrl, course.fee_amount, course.id, sessionToken, t]
  );

  useEffect(() => {
    void loadQuoteAndStatus();
  }, [loadQuoteAndStatus]);

  // Load authenticated proof preview image when viewing status
  useEffect(() => {
    let active = true;
    let objUrl: string | null = null;
    const pUrl = statusRecord?.latest_submission?.proof_url;
    if (step !== 'status' || !pUrl || !sessionToken || Platform.OS !== 'web') {
      setAuthProofPreviewUrl(null);
      return;
    }
    const full = resolveApiMediaUrl(apiUrl, pUrl);
    if (!full) return;
    fetch(full, { headers: { Authorization: `Bearer ${sessionToken}` } })
      .then((r) => (r.ok ? r.blob() : null))
      .then((b) => {
        if (!active || !b) return;
        objUrl = URL.createObjectURL(b);
        setAuthProofPreviewUrl(objUrl);
      })
      .catch(() => {});
    return () => {
      active = false;
      if (objUrl) URL.revokeObjectURL(objUrl);
    };
  }, [apiUrl, sessionToken, statusRecord?.latest_submission?.proof_url, step]);

  const originalFee = quote?.original_fee_inr ?? course.fee_amount ?? 0;
  const discountAmt = appliedCoupon?.valid ? appliedCoupon.discount_amount_inr : 0;
  const finalPayable = appliedCoupon?.valid ? appliedCoupon.final_payable_inr : originalFee;
  const isZeroFee = finalPayable === 0;

  const handleApplyCoupon = async () => {
    if (!sessionToken || !couponInput.trim()) return;
    setCouponBusy(true);
    setCouponFeedback(null);
    try {
      const res = await fetch(`${apiUrl}/student/payments/validate-coupon`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${sessionToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ course_id: course.id, coupon_code: couponInput.trim().toUpperCase() }),
      });
      const data: CouponValidateDto = await res.json();
      if (res.ok && data.valid) {
        setAppliedCoupon(data);
        setPaidAmountInput(String(data.final_payable_inr));
        setCouponFeedback({ ok: true, text: data.message });
        await loadQuoteAndStatus(data.coupon_code);
      } else {
        setAppliedCoupon(null);
        setPaidAmountInput(String(originalFee));
        setCouponFeedback({ ok: false, text: data?.message || t('Invalid coupon.', 'தவறான கூப்பன்.') });
      }
    } catch {
      setCouponFeedback({ ok: false, text: t('Could not verify coupon right now.', 'கூப்பனைச் சரிபார்க்க முடியவில்லை.') });
    } finally {
      setCouponBusy(false);
    }
  };

  const handleRemoveCoupon = async () => {
    setCouponInput('');
    setAppliedCoupon(null);
    setCouponFeedback(null);
    setPaidAmountInput(String(originalFee));
    await loadQuoteAndStatus();
  };

  const handleCopyUpi = async () => {
    const upi = quote?.config.upi_id || '';
    if (!upi) return;
    try {
      if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(upi);
        setCopiedUpi(true);
        setTimeout(() => setCopiedUpi(false), 2200);
      }
    } catch {
      // ignore clipboard error cleanly
    }
  };

  const handleOpenUpiApp = async () => {
    const uri = quote?.dynamic_upi_uri;
    if (!uri) return;
    setOnlineMethod('upi_app');
    try {
      await Linking.openURL(uri);
    } catch {
      // user can still scan QR or paste UTR manually
    }
  };

  const handlePickProofWeb = () => {
    if (Platform.OS !== 'web' || typeof document === 'undefined' || !sessionToken) return;
    const inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = 'image/png,image/jpeg,image/webp';
    inp.onchange = async () => {
      const f = inp.files?.[0];
      if (!f) return;
      setErrorMsg(null);
      setUploadingProof(true);
      try {
        const fd = new FormData();
        fd.append('file', f);
        const res = await fetch(`${apiUrl}/student/payments/upload-proof`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${sessionToken}` },
          body: fd,
        });
        const data = await res.json().catch(() => null);
        if (!res.ok) {
          setErrorMsg(data?.detail || t('Could not upload image. Please upload PNG/JPG under 5 MB.', 'படத்தைப் பதிவேற்ற முடியவில்லை.'));
          return;
        }
        setProofBlobId(data.blob_id);
        setProofFilename(data.filename || f.name);
        if (proofLocalPreview) URL.revokeObjectURL(proofLocalPreview);
        setProofLocalPreview(URL.createObjectURL(f));
      } catch {
        setErrorMsg(t('Upload failed. Please try again.', 'பதிவேற்றம் தோல்வியடைந்தது.'));
      } finally {
        setUploadingProof(false);
      }
    };
    inp.click();
  };

  const handleRemoveProof = () => {
    if (proofLocalPreview && Platform.OS === 'web') {
      URL.revokeObjectURL(proofLocalPreview);
    }
    setProofBlobId(null);
    setProofFilename('');
    setProofLocalPreview(null);
  };

  const handleSubmitZeroFee = async () => {
    if (!sessionToken || !appliedCoupon?.valid) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`${apiUrl}/student/payments/submit-zero-fee`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${sessionToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          course_id: course.id,
          coupon_code: appliedCoupon.coupon_code,
          student_remarks: remarks.trim(),
          idempotency_key: idemKey,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setErrorMsg(data?.detail || t('Submission failed.', 'சமர்ப்பிப்பு தோல்வியடைந்தது.'));
        return;
      }
      setSubmittedRecord(data);
      setIdemKey(makeIdemKey(course.id));
      await loadQuoteAndStatus();
      setStep('submitted');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitOnline = async () => {
    if (!sessionToken) return;
    setErrorMsg(null);
    if (!utrInput.trim() || utrInput.trim().length < 4) {
      setErrorMsg(t('Please enter a valid UPI Transaction ID / UTR reference.', 'சரியான UPI பரிவர்த்தனை / UTR எண்ணை உள்ளிடவும்.'));
      return;
    }
    if (!proofBlobId) {
      setErrorMsg(t('Please upload your UPI payment screenshot first.', 'UPI கட்டண ஸ்கிரீன்ஷாட்டைப் பதிவேற்றவும்.'));
      return;
    }
    const amtNum = Number(paidAmountInput);
    if (!Number.isFinite(amtNum) || amtNum <= 0) {
      setErrorMsg(t('Please enter a valid paid amount.', 'சரியான கட்டணத் தொகையை உள்ளிடவும்.'));
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch(`${apiUrl}/student/payments/submit-online`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${sessionToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          course_id: course.id,
          payment_method: onlineMethod,
          upi_transaction_id: utrInput.trim(),
          payment_date: payDate.trim() || todayIsoDate(),
          reported_paid_inr: Math.round(amtNum),
          proof_blob_id: proofBlobId,
          coupon_code: appliedCoupon?.valid ? appliedCoupon.coupon_code : null,
          student_remarks: remarks.trim(),
          idempotency_key: idemKey,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setErrorMsg(data?.detail || t('Could not submit payment.', 'கட்டணத்தைச் சமர்ப்பிக்க முடியவில்லை.'));
        return;
      }
      setSubmittedRecord(data);
      setIdemKey(makeIdemKey(course.id));
      await loadQuoteAndStatus();
      setStep('submitted');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitOffline = async () => {
    if (!sessionToken) return;
    setErrorMsg(null);
    if (!paidToStaff.trim() || paidToStaff.trim().length < 2) {
      setErrorMsg(t('Please enter the name of the staff / person you paid.', 'கட்டணம் செலுத்திய நபர் / ஊழியர் பெயரை உள்ளிடவும்.'));
      return;
    }
    if (offlineMethod !== 'cash' && !utrInput.trim() && !offlineReceiptNo.trim()) {
      setErrorMsg(
        t(
          'Please enter Reference / UTR number or Offline Receipt number for UPI/Bank transfer.',
          'நேரடி UPI அல்லது வங்கிப் பரிமாற்றத்திற்கு குறிப்பு எண் அல்லது ரசீது எண்ணை உள்ளிடவும்.'
        )
      );
      return;
    }
    const amtNum = Number(paidAmountInput);
    if (!Number.isFinite(amtNum) || amtNum <= 0) {
      setErrorMsg(t('Please enter the paid amount.', 'செலுத்திய தொகையை உள்ளிடவும்.'));
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch(`${apiUrl}/student/payments/submit-offline`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${sessionToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          course_id: course.id,
          payment_method: offlineMethod,
          payment_date: payDate.trim() || todayIsoDate(),
          paid_to_staff: paidToStaff.trim(),
          offline_receipt_number: offlineReceiptNo.trim(),
          upi_transaction_id: utrInput.trim(),
          reported_paid_inr: Math.round(amtNum),
          proof_blob_id: proofBlobId,
          coupon_code: appliedCoupon?.valid ? appliedCoupon.coupon_code : null,
          student_remarks: remarks.trim(),
          idempotency_key: idemKey,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setErrorMsg(data?.detail || t('Could not submit offline payment.', 'நேரடி கட்டண விவரத்தைச் சமர்ப்பிக்க முடியவில்லை.'));
        return;
      }
      setSubmittedRecord(data);
      setIdemKey(makeIdemKey(course.id));
      await loadQuoteAndStatus();
      setStep('submitted');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownloadReceipt = async (receiptNumber: string) => {
    if (!sessionToken || !receiptNumber) return;
    setDownloadingReceipt(true);
    try {
      const ok = await downloadAuthenticatedBinary(
        apiUrl,
        `/payments/receipt/${encodeURIComponent(receiptNumber)}/pdf`,
        sessionToken,
        `${receiptNumber}.pdf`
      );
      if (!ok) {
        setErrorMsg(t('Could not download receipt PDF.', 'ரசீதைப் பதிவிறக்க முடியவில்லை.'));
      }
    } finally {
      setDownloadingReceipt(false);
    }
  };

  const courseTitle = isTamil ? course.tamil_name || course.name : course.name;
  const courseDesc = isTamil ? course.tamil_description || course.description : course.description;
  const courseBenefits = isTamil && course.tamil_benefits?.length ? course.tamil_benefits : course.benefits || [];

  const stage = statusRecord?.enrollment_stage || 'not_enrolled';

  return (
    <View style={styles.root}>
      {/* Top Breadcrumb Bar */}
      <View style={styles.topNavRow}>
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            if (step === 'details' || step === 'status' || step === 'submitted') {
              onExitToExplore();
            } else if (step === 'fee_coupon') {
              setStep('details');
            } else if (step === 'method') {
              setStep('fee_coupon');
            } else {
              setStep('method');
            }
          }}
          style={styles.backBtn}
        >
          <Text style={styles.backBtnTxt}>← {t('Back', 'பின்செல்')}</Text>
        </Pressable>

        <View style={styles.stepPill}>
          <Text style={styles.stepPillTxt}>
            {step === 'details'
              ? `1. ${t('Course Details', 'பாட விவரங்கள்')}`
              : step === 'fee_coupon'
              ? `2. ${t('Fee & Coupon', 'கட்டணம் & கூப்பன்')}`
              : step === 'method'
              ? `3. ${t('Payment Method', 'கட்டண முறை')}`
              : step === 'online_upi'
              ? `4. ${t('Online UPI QR', 'ஆன்லைன் UPI QR')}`
              : step === 'offline_form'
              ? `4. ${t('Offline Payment Form', 'நேரடிக் கட்டணப் படிவம்')}`
              : step === 'submitted'
              ? `5. ${t('Submitted', 'சமர்ப்பிக்கப்பட்டது')}`
              : t('Payment Status', 'கட்டண நிலை')}
          </Text>
        </View>
      </View>

      {errorMsg ? (
        <View style={styles.errBox}>
          <Text style={styles.errTxt}>⚠️ {errorMsg}</Text>
        </View>
      ) : null}

      {loadingQuote && !quote ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color="#16A34A" />
          <Text style={styles.mutedTxt}>{t('Loading course payment details...', 'கட்டண விவரங்கள் ஏற்றப்படுகிறது...')}</Text>
        </View>
      ) : null}

      {/* PAGE 2: COURSE DETAILS */}
      {step === 'details' ? (
        <View style={styles.card}>
          <View style={[styles.headerRow, isCompact && { alignItems: 'flex-start' }]}>
            <Image source={dinoBuddy} style={styles.mascotImg} resizeMode="contain" />
            <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
              <Text style={styles.title}>{courseTitle}</Text>
              <View style={styles.pillsWrap}>
                <View style={styles.durationPill}>
                  <Text style={styles.durationTxt}>⏳ {course.duration_label}</Text>
                </View>
                <View style={styles.priceBadge}>
                  <Text style={styles.priceBadgeTxt}>
                    💳 {t('Course Fee', 'கட்டணம்')}: ₹{originalFee.toLocaleString('en-IN')}
                  </Text>
                </View>
              </View>
            </View>
          </View>

          <Text style={styles.bodyTxt}>{courseDesc}</Text>

          {courseBenefits.length > 0 ? (
            <View style={styles.infoBox}>
              <Text style={styles.sectionHeading}>✨ {t('What You Will Learn', 'நீங்கள் கற்பவை')}</Text>
              {courseBenefits.map((b, i) => (
                <Text key={i} style={styles.bulletTxt}>
                  ✅ {b}
                </Text>
              ))}
            </View>
          ) : null}

          <View style={styles.infoBox}>
            <Text style={styles.sectionHeading}>🛡️ {t('Verified Enrollment Process', 'சரிபார்க்கப்பட்ட சேர்க்கை முறை')}</Text>
            <Text style={styles.metaTxt}>
              • {t('Apply optional Admin discount coupons before choosing payment.', 'விருப்பமான தள்ளுபடி கூப்பன்களைப் பயன்படுத்தலாம்.')}
            </Text>
            <Text style={styles.metaTxt}>
              • {t('Pay via Official UPI QR / UPI App OR submit Already Paid Offline details.', 'அதிகாரப்பூர்வ UPI QR அல்லது நேரடிக் கட்டண விவரத்தைச் சமர்ப்பிக்கவும்.')}
            </Text>
            <Text style={styles.metaTxt}>
              • {t('Once Admin verifies, download your Official PDF Receipt and receive your batch!', 'நிர்வாகி சரிபார்த்ததும் அதிகாரப்பூர்வ PDF ரசீது & வகுப்புக் குழு வழங்கப்படும்.')}
            </Text>
          </View>

          {stage === 'pending_verification' || stage === 'verified_waiting_batch' || stage === 'enrolled' ? (
            <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}>
              <Pressable onPress={() => setStep('status')} style={styles.primaryBtn}>
                <Text style={styles.primaryBtnTxt}>📄 {t('View Payment Status & Receipt', 'கட்டண நிலை & ரசீது பார்')}</Text>
              </Pressable>
            </View>
          ) : (
            <Pressable
              onPress={() => {
                setIdemKey(makeIdemKey(course.id));
                setStep('fee_coupon');
              }}
              style={styles.primaryBtn}
            >
              <Text style={styles.primaryBtnTxt}>🚀 {t('Enroll & Proceed to Fee →', 'சேரவும் — கட்டணப் பக்கத்திற்குச் செல் →')}</Text>
            </Pressable>
          )}
        </View>
      ) : null}

      {/* PAGE 3: FEE & DISCOUNT COUPON */}
      {step === 'fee_coupon' ? (
        <View style={styles.card}>
          <Text style={styles.title}>🎟️ {t('Course Fee & Discount Coupon', 'கட்டணம் & தள்ளுபடி கூப்பன்')}</Text>

          {/* Auto-filled Student Box */}
          <View style={styles.subCard}>
            <Text style={styles.subTitle}>👩‍🎓 {t('Student Details', 'மாணவர் விவரங்கள்')}</Text>
            <Text style={styles.metaTxt}>
              {t('Name', 'பெயர்')}: <Text style={styles.bold}>{student?.fullName || 'Student'}</Text> • {t('Class', 'வகுப்பு')}{' '}
              <Text style={styles.bold}>{student?.classLevel || '-'}</Text>
            </Text>
            <Text style={styles.metaTxt}>
              {t('Course', 'பாடம்')}: <Text style={styles.bold}>{courseTitle}</Text>
            </Text>
          </View>

          {/* Coupon Input */}
          <View style={styles.subCard}>
            <Text style={styles.subTitle}>🏷️ {t('Have a Discount Coupon? (Optional)', 'தள்ளுபடி கூப்பன் உள்ளதா? (விருப்பம்)')}</Text>
            <View style={styles.couponRow}>
              <TextInput
                value={couponInput}
                onChangeText={setCouponInput}
                placeholder={t('Enter coupon code (e.g., DINO50)', 'கூப்பன் குறியீட்டை உள்ளிடவும்')}
                autoCapitalize="characters"
                editable={!appliedCoupon?.valid && !couponBusy}
                style={styles.inputFlex}
              />
              {appliedCoupon?.valid ? (
                <Pressable onPress={() => void handleRemoveCoupon()} style={styles.removeBtn}>
                  <Text style={styles.removeBtnTxt}>✕ {t('Remove', 'நீக்கு')}</Text>
                </Pressable>
              ) : (
                <Pressable
                  disabled={couponBusy || !couponInput.trim()}
                  onPress={() => void handleApplyCoupon()}
                  style={[styles.applyBtn, (!couponInput.trim() || couponBusy) && { opacity: 0.5 }]}
                >
                  <Text style={styles.applyBtnTxt}>
                    {couponBusy ? '...' : t('Apply', 'பயன்படுத்து')}
                  </Text>
                </Pressable>
              )}
            </View>
            {couponFeedback ? (
              <Text style={[styles.feedbackTxt, { color: couponFeedback.ok ? '#15803D' : '#B91C1C' }]}>
                {couponFeedback.ok ? '✅' : '⚠️'} {couponFeedback.text}
              </Text>
            ) : null}
          </View>

          {/* Fee Summary Table */}
          <View style={styles.breakdownBox}>
            <View style={styles.breakRow}>
              <Text style={styles.breakLbl}>{t('Original Course Fee', 'அசல் கட்டணம்')}</Text>
              <Text style={styles.breakVal}>₹{originalFee.toLocaleString('en-IN')}</Text>
            </View>
            {appliedCoupon?.valid ? (
              <View style={styles.breakRow}>
                <Text style={[styles.breakLbl, { color: '#15803D' }]}>
                  {t('Coupon Discount', 'கூப்பன் தள்ளுபடி')} ({appliedCoupon.coupon_code})
                </Text>
                <Text style={[styles.breakVal, { color: '#15803D' }]}>- ₹{discountAmt.toLocaleString('en-IN')}</Text>
              </View>
            ) : null}
            <View style={[styles.breakRow, styles.breakTotalRow]}>
              <Text style={styles.breakTotalLbl}>{t('Final Payable Amount', 'செலுத்த வேண்டிய தொகை')}</Text>
              <Text style={styles.breakTotalVal}>₹{finalPayable.toLocaleString('en-IN')}</Text>
            </View>
          </View>

          {isZeroFee && appliedCoupon?.valid ? (
            <View style={styles.zeroFeeCard}>
              <Text style={styles.zeroFeeTitle}>🎉 {t('100% Discount Applied — ₹0 Payable!', '100% தள்ளுபடி — ₹0 கட்டணம்!')}</Text>
              <Text style={styles.metaTxt}>
                {t(
                  'No payment screenshot or UTR is needed. Submit directly for Admin verification to unlock your batch!',
                  'கட்டண ஸ்கிரீன்ஷாட் தேவையில்லை. நிர்வாகி சரிபார்ப்பிற்கு நேரடியாகச் சமர்ப்பிக்கவும்!'
                )}
              </Text>
              <TextInput
                value={remarks}
                onChangeText={setRemarks}
                placeholder={t('Optional note for Admin...', 'குறிப்பு (விருப்பம்)...')}
                style={styles.input}
              />
              <Pressable
                disabled={submitting}
                onPress={() => void handleSubmitZeroFee()}
                style={[styles.primaryBtn, submitting && { opacity: 0.6 }]}
              >
                <Text style={styles.primaryBtnTxt}>
                  {submitting
                    ? t('Submitting...', 'சமர்ப்பிக்கப்படுகிறது...')
                    : `✅ ${t('Submit ₹0 Enrollment for Verification →', '₹0 சேர்க்கையைச் சமர்ப்பி →')}`}
                </Text>
              </Pressable>
            </View>
          ) : (
            <Pressable onPress={() => setStep('method')} style={styles.primaryBtn}>
              <Text style={styles.primaryBtnTxt}>
                💳 {t(`Continue to Payment Method (₹${finalPayable}) →`, `கட்டண முறையைத் தேர்ந்தெடு (₹${finalPayable}) →`)}
              </Text>
            </Pressable>
          )}
        </View>
      ) : null}

      {/* PAGE 4: SELECT PAYMENT METHOD */}
      {step === 'method' && quote ? (
        <View style={styles.card}>
          <Text style={styles.title}>💳 {t('Select Payment Method', 'கட்டண முறையைத் தேர்ந்தெடுக்கவும்')}</Text>
          <View style={styles.amountPill}>
            <Text style={styles.amountPillTxt}>
              {courseTitle} • {t('Final Payable', 'செலுத்த வேண்டியது')}: ₹{finalPayable.toLocaleString('en-IN')}
              {appliedCoupon?.valid ? ` (${appliedCoupon.coupon_code})` : ''}
            </Text>
          </View>

          {/* Method 1: Online UPI */}
          <Pressable
            disabled={!quote.config.online_upi_ready}
            onPress={() => {
              setErrorMsg(null);
              setPaidAmountInput(String(finalPayable));
              setStep('online_upi');
            }}
            style={[
              styles.methodCard,
              { borderColor: '#22C55E', backgroundColor: '#F0FDF4' },
              !quote.config.online_upi_ready && { opacity: 0.65, borderColor: '#CBD5E1', backgroundColor: '#F8FAFC' },
            ]}
          >
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={styles.methodTitle}>📱 {t('Pay Online — UPI QR Code / UPI App', 'ஆன்லைன் கட்டணம் — UPI QR / UPI ஆப்')}</Text>
              <Text style={styles.metaTxt}>
                {quote.config.online_upi_ready
                  ? t(
                      'Scan official UPI QR or open GPay / PhonePe / Paytm, then upload payment screenshot & UTR.',
                      'அதிகாரப்பூர்வ UPI QR ஸ்கேன் செய்து, ஸ்கிரீன்ஷாட் மற்றும் UTR எண்ணைப் பதிவேற்றவும்.'
                    )
                  : `⚠️ ${quote.config.online_unavailable_reason || t('Online payment is temporarily unavailable. Please pay offline or contact Admin.', 'ஆன்லைன் கட்டணம் தற்காலிகமாக இல்லை. நேரடியாகச் செலுத்தவும் அல்லது நிர்வாகியைத் தொடர்பு கொள்ளவும்.')}`}
              </Text>
            </View>
            {quote.config.online_upi_ready ? (
              <View style={styles.chooseBadge}>
                <Text style={styles.chooseBadgeTxt}>{t('Choose →', 'தேர்ந்தெடு →')}</Text>
              </View>
            ) : null}
          </Pressable>

          {/* Method 2: Already Paid Offline */}
          <Pressable
            disabled={!quote.config.offline_payment_enabled}
            onPress={() => {
              setErrorMsg(null);
              setPaidAmountInput(String(finalPayable));
              setStep('offline_form');
            }}
            style={[
              styles.methodCard,
              { borderColor: '#F59E0B', backgroundColor: '#FFFBEB' },
              !quote.config.offline_payment_enabled && { opacity: 0.6, borderColor: '#CBD5E1' },
            ]}
          >
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={styles.methodTitle}>🏫 {t('Already Paid Offline', 'நேரடியாகச் செலுத்திய கட்டணம் (Offline)')}</Text>
              <Text style={styles.metaTxt}>
                {quote.config.offline_payment_enabled
                  ? t(
                      'Paid via Cash, Direct UPI, or Bank Transfer at the academy? Submit details for Admin verification.',
                      'அகாடமியில் பணம், நேரடி UPI அல்லது வங்கி மூலம் செலுத்தினீர்களா? விவரங்களைச் சமர்ப்பிக்கவும்.'
                    )
                  : t('Offline submission is currently disabled by Admin.', 'நேரடிக் கட்டணச் சமர்ப்பிப்பு முடக்கப்பட்டுள்ளது.')}
              </Text>
            </View>
            {quote.config.offline_payment_enabled ? (
              <View style={[styles.chooseBadge, { backgroundColor: '#D97706' }]}>
                <Text style={styles.chooseBadgeTxt}>{t('Choose →', 'தேர்ந்தெடு →')}</Text>
              </View>
            ) : null}
          </Pressable>
        </View>
      ) : null}

      {/* PAGE 5A: ONLINE UPI PAYMENT */}
      {step === 'online_upi' && quote ? (
        <View style={styles.card}>
          <Text style={styles.title}>📱 {t('Pay Online via Official UPI', 'அதிகாரப்பூர்வ UPI மூலம் செலுத்தவும்')}</Text>

          <View style={styles.upiAccountBox}>
            <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
              <Text style={styles.metaTxt}>
                🏛️ {t('Institution', 'நிறுவனம்')}: <Text style={styles.bold}>{quote.config.institution_name}</Text>
              </Text>
              {quote.config.account_holder_name ? (
                <Text style={styles.metaTxt}>
                  👤 {t('Account Holder', 'கணக்குதாரர்')}: <Text style={styles.bold}>{quote.config.account_holder_name}</Text>
                </Text>
              ) : null}
              <Text style={styles.upiIdBig}>{quote.config.upi_id}</Text>
              <Text style={styles.payableHighlight}>
                {t('Payable Amount', 'செலுத்த வேண்டிய தொகை')}: ₹{finalPayable.toLocaleString('en-IN')}
              </Text>
            </View>
            <Pressable onPress={() => void handleCopyUpi()} style={styles.copyBtn}>
              <Text style={styles.copyBtnTxt}>
                {copiedUpi ? `✅ ${t('Copied!', 'நகலெடுக்கப்பட்டது!')}` : `📋 ${t('Copy UPI ID', 'UPI நகலெடு')}`}
              </Text>
            </Pressable>
          </View>

          {quote.config.qr_mismatch_warning ? (
            <View style={styles.warnBox}>
              <Text style={styles.warnTxt}>ℹ️ {quote.config.qr_mismatch_warning}</Text>
            </View>
          ) : null}

          {/* Scannable QR Preview + Toggle */}
          <View style={styles.qrSection}>
            {quote.config.qr_configured && quote.dynamic_qr_svg_data_uri ? (
              <View style={styles.qrTabsRow}>
                <Pressable
                  onPress={() => setQrViewMode('uploaded')}
                  style={[styles.qrTab, qrViewMode === 'uploaded' && styles.qrTabActive]}
                >
                  <Text style={[styles.qrTabTxt, qrViewMode === 'uploaded' && styles.qrTabTxtActive]}>
                    🖼️ {t('Academy QR', 'நிறுவன QR')}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => setQrViewMode('dynamic')}
                  style={[styles.qrTab, qrViewMode === 'dynamic' && styles.qrTabActive]}
                >
                  <Text style={[styles.qrTabTxt, qrViewMode === 'dynamic' && styles.qrTabTxtActive]}>
                    ⚡ ₹{finalPayable} {t('Exact QR', 'சரியான தொகை QR')}
                  </Text>
                </Pressable>
              </View>
            ) : null}

            <View style={styles.qrFrame}>
              {qrViewMode === 'uploaded' && quote.config.qr_image_url ? (
                <Image
                  source={{ uri: resolveApiMediaUrl(apiUrl, quote.config.qr_image_url) || undefined }}
                  style={styles.qrImg}
                  resizeMode="contain"
                />
              ) : quote.dynamic_qr_svg_data_uri ? (
                <Image source={{ uri: quote.dynamic_qr_svg_data_uri }} style={styles.qrImg} resizeMode="contain" />
              ) : null}
            </View>

            {quote.dynamic_upi_uri ? (
              <Pressable onPress={() => void handleOpenUpiApp()} style={styles.upiAppBtn}>
                <Text style={styles.upiAppBtnTxt}>
                  ⚡ {t(`Pay ₹${finalPayable} via UPI App`, `UPI ஆப் மூலம் ₹${finalPayable} செலுத்து`)}
                </Text>
              </Pressable>
            ) : null}

            {quote.config.payment_instructions ? (
              <Text style={styles.instructionsTxt}>ℹ️ {quote.config.payment_instructions}</Text>
            ) : null}
          </View>

          {/* Payment Submission Form */}
          <View style={styles.formBox}>
            <Text style={styles.sectionHeading}>📝 {t('Submit Payment Proof for Verification', 'சரிபார்ப்பிற்கான கட்டண ஆதாரம்')}</Text>

            <View style={styles.pillsWrap}>
              <Pressable
                onPress={() => setOnlineMethod('upi_qr')}
                style={[styles.choicePill, onlineMethod === 'upi_qr' && styles.choicePillActive]}
              >
                <Text style={[styles.choicePillTxt, onlineMethod === 'upi_qr' && styles.choicePillTxtActive]}>
                  📷 {t('Paid by Scanning QR', 'QR ஸ்கேன் செய்து செலுத்தினேன்')}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setOnlineMethod('upi_app')}
                style={[styles.choicePill, onlineMethod === 'upi_app' && styles.choicePillActive]}
              >
                <Text style={[styles.choicePillTxt, onlineMethod === 'upi_app' && styles.choicePillTxtActive]}>
                  📱 {t('Paid via UPI App', 'UPI ஆப் மூலம் செலுத்தினேன்')}
                </Text>
              </Pressable>
            </View>

            <Text style={styles.fieldLbl}>{t('UPI Transaction ID / UTR Number *', 'UPI பரிவர்த்தனை / UTR எண் *')}</Text>
            <TextInput
              value={utrInput}
              onChangeText={setUtrInput}
              placeholder={t('e.g., 436120987654 or T2612...', 'எ.கா: 436120987654')}
              style={styles.input}
            />

            <View style={styles.twoCol}>
              <View style={{ flex: 1, minWidth: 140 }}>
                <Text style={styles.fieldLbl}>{t('Payment Date *', 'கட்டணத் தேதி *')}</Text>
                <TextInput value={payDate} onChangeText={setPayDate} placeholder="YYYY-MM-DD" style={styles.input} />
              </View>
              <View style={{ flex: 1, minWidth: 140 }}>
                <Text style={styles.fieldLbl}>{t('Amount Paid (₹) *', 'செலுத்திய தொகை (₹) *')}</Text>
                <TextInput
                  value={paidAmountInput}
                  onChangeText={setPaidAmountInput}
                  keyboardType="numeric"
                  style={styles.input}
                />
              </View>
            </View>

            <Text style={styles.fieldLbl}>{t('Payment Screenshot * (PNG / JPG / WEBP)', 'கட்டண ஸ்கிரீன்ஷாட் *')}</Text>
            {proofBlobId && proofLocalPreview ? (
              <View style={styles.proofPreviewCard}>
                <Image source={{ uri: proofLocalPreview }} style={styles.proofThumb} resizeMode="cover" />
                <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
                  <Text style={styles.bold}>✅ {proofFilename}</Text>
                  <Text style={styles.metaTxt}>{t('Uploaded cleanly to server.', 'பாதுகாப்பாகப் பதிவேற்றப்பட்டது.')}</Text>
                  <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
                    <Pressable onPress={handlePickProofWeb} style={styles.miniActionBtn}>
                      <Text style={styles.miniActionTxt}>🔄 {t('Replace', 'மாற்று')}</Text>
                    </Pressable>
                    <Pressable onPress={handleRemoveProof} style={[styles.miniActionBtn, { borderColor: '#FCA5A5', backgroundColor: '#FEF2F2' }]}>
                      <Text style={[styles.miniActionTxt, { color: '#B91C1C' }]}>🗑️ {t('Remove', 'நீக்கு')}</Text>
                    </Pressable>
                  </View>
                </View>
              </View>
            ) : (
              <Pressable onPress={handlePickProofWeb} disabled={uploadingProof} style={styles.uploadBox}>
                <Text style={styles.uploadBoxTxt}>
                  {uploadingProof
                    ? `⏳ ${t('Uploading screenshot...', 'பதிவேற்றப்படுகிறது...')}`
                    : `📤 ${t('Tap to Upload Payment Screenshot', 'கட்டண ஸ்கிரீன்ஷாட்டைப் பதிவேற்றவும்')}`}
                </Text>
              </Pressable>
            )}

            <Text style={styles.fieldLbl}>{t('Remarks (Optional)', 'குறிப்பு (விருப்பம்)')}</Text>
            <TextInput
              value={remarks}
              onChangeText={setRemarks}
              placeholder={t('e.g., Paid from parent GPay', 'எ.கா: பெற்றோர் GPay மூலம்')}
              style={styles.input}
            />

            <Pressable
              disabled={submitting || uploadingProof}
              onPress={() => void handleSubmitOnline()}
              style={[styles.primaryBtn, (submitting || uploadingProof) && { opacity: 0.6 }]}
            >
              <Text style={styles.primaryBtnTxt}>
                {submitting
                  ? t('Submitting...', 'சமர்ப்பிக்கப்படுகிறது...')
                  : `🚀 ${t('Submit Payment for Verification', 'சரிபார்ப்பிற்குக் கட்டணத்தைச் சமர்ப்பி')}`}
              </Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      {/* PAGE 5B: ALREADY PAID OFFLINE */}
      {step === 'offline_form' && quote ? (
        <View style={styles.card}>
          <Text style={styles.title}>🏫 {t('Submit Already Paid Offline Details', 'நேரடிக் கட்டண விவரங்களைச் சமர்ப்பிக்கவும்')}</Text>

          <View style={styles.subCard}>
            <Text style={styles.metaTxt}>
              👩‍🎓 <Text style={styles.bold}>{student?.fullName || 'Student'}</Text> • {courseTitle}
            </Text>
            <Text style={styles.metaTxt}>
              {t('Original Fee', 'அசல் கட்டணம்')}: ₹{originalFee} • {t('Discount', 'தள்ளுபடி')}: ₹{discountAmt} •{' '}
              <Text style={styles.bold}>{t('Final Payable', 'செலுத்த வேண்டியது')}: ₹{finalPayable}</Text>
            </Text>
          </View>

          <Text style={styles.fieldLbl}>{t('Offline Payment Method *', 'நேரடிக் கட்டண முறை *')}</Text>
          <View style={styles.pillsWrap}>
            {(['cash', 'direct_upi', 'bank_transfer'] as const).map((m) => (
              <Pressable
                key={m}
                onPress={() => setOfflineMethod(m)}
                style={[styles.choicePill, offlineMethod === m && styles.choicePillActive]}
              >
                <Text style={[styles.choicePillTxt, offlineMethod === m && styles.choicePillTxtActive]}>
                  {m === 'cash'
                    ? `💵 ${t('Cash', 'பணம்')}`
                    : m === 'direct_upi'
                    ? `📱 ${t('Direct UPI', 'நேரடி UPI')}`
                    : `🏦 ${t('Bank Transfer', 'வங்கிப் பரிமாற்றம்')}`}
                </Text>
              </Pressable>
            ))}
          </View>

          <View style={styles.twoCol}>
            <View style={{ flex: 1, minWidth: 140 }}>
              <Text style={styles.fieldLbl}>{t('Payment Date *', 'கட்டணத் தேதி *')}</Text>
              <TextInput value={payDate} onChangeText={setPayDate} placeholder="YYYY-MM-DD" style={styles.input} />
            </View>
            <View style={{ flex: 1, minWidth: 140 }}>
              <Text style={styles.fieldLbl}>{t('Amount Paid (₹) *', 'செலுத்திய தொகை (₹) *')}</Text>
              <TextInput value={paidAmountInput} onChangeText={setPaidAmountInput} keyboardType="numeric" style={styles.input} />
            </View>
          </View>

          <Text style={styles.fieldLbl}>{t('Paid To (Staff / Person Name) *', 'பெற்றுக்கொண்ட ஊழியர் / நபர் பெயர் *')}</Text>
          <TextInput
            value={paidToStaff}
            onChangeText={setPaidToStaff}
            placeholder={t('e.g., Office Desk / Principal / Coordinator', 'எ.கா: அலுவலகம் / ஒருங்கிணைப்பாளர்')}
            style={styles.input}
          />

          <View style={styles.twoCol}>
            <View style={{ flex: 1, minWidth: 140 }}>
              <Text style={styles.fieldLbl}>{t('Offline Receipt No. (Optional)', 'ரசீது எண் (விருப்பம்)')}</Text>
              <TextInput value={offlineReceiptNo} onChangeText={setOfflineReceiptNo} placeholder="e.g., INV-102" style={styles.input} />
            </View>
            {offlineMethod !== 'cash' ? (
              <View style={{ flex: 1, minWidth: 140 }}>
                <Text style={styles.fieldLbl}>{t('UPI / Bank Reference *', 'UPI / வங்கி குறிப்பு எண் *')}</Text>
                <TextInput value={utrInput} onChangeText={setUtrInput} placeholder="UTR / Ref No." style={styles.input} />
              </View>
            ) : null}
          </View>

          <Text style={styles.fieldLbl}>
            {t('Receipt / Proof Photo (Optional for Cash)', 'ரசீது / ஆதாரப் படம் (பணத்திற்கு விருப்பம்)')}
          </Text>
          {proofBlobId && proofLocalPreview ? (
            <View style={styles.proofPreviewCard}>
              <Image source={{ uri: proofLocalPreview }} style={styles.proofThumb} resizeMode="cover" />
              <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
                <Text style={styles.bold}>✅ {proofFilename}</Text>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <Pressable onPress={handlePickProofWeb} style={styles.miniActionBtn}>
                    <Text style={styles.miniActionTxt}>🔄 {t('Replace', 'மாற்று')}</Text>
                  </Pressable>
                  <Pressable onPress={handleRemoveProof} style={styles.miniActionBtn}>
                    <Text style={[styles.miniActionTxt, { color: '#B91C1C' }]}>🗑️ {t('Remove', 'நீக்கு')}</Text>
                  </Pressable>
                </View>
              </View>
            </View>
          ) : (
            <Pressable onPress={handlePickProofWeb} disabled={uploadingProof} style={styles.uploadBox}>
              <Text style={styles.uploadBoxTxt}>
                {uploadingProof
                  ? `⏳ ${t('Uploading...', 'பதிவேற்றப்படுகிறது...')}`
                  : `📤 ${t('Upload Offline Receipt / Photo (Optional)', 'ரசீது புகைப்படத்தைப் பதிவேற்று (விருப்பம்)')}`}
              </Text>
            </Pressable>
          )}

          <Text style={styles.fieldLbl}>{t('Remarks (Optional)', 'குறிப்பு (விருப்பம்)')}</Text>
          <TextInput value={remarks} onChangeText={setRemarks} placeholder={t('Optional remarks...', 'விருப்பக் குறிப்பு...')} style={styles.input} />

          <Pressable
            disabled={submitting || uploadingProof}
            onPress={() => void handleSubmitOffline()}
            style={[styles.primaryBtn, (submitting || uploadingProof) && { opacity: 0.6 }]}
          >
            <Text style={styles.primaryBtnTxt}>
              {submitting
                ? t('Submitting...', 'சமர்ப்பிக்கப்படுகிறது...')
                : `🚀 ${t('Submit Offline Payment for Verification', 'நேரடிக் கட்டணத்தைச் சமர்ப்பி')}`}
            </Text>
          </Pressable>
        </View>
      ) : null}

      {/* PAGE 6: PAYMENT SUBMITTED CONFIRMATION */}
      {step === 'submitted' && submittedRecord ? (
        <View style={[styles.card, { alignItems: 'center' }]}>
          <Image source={dinoBuddy} style={{ width: 84, height: 84 }} resizeMode="contain" />
          <Text style={[styles.title, { textAlign: 'center', color: '#15803D' }]}>
            🎉 {t('Payment Submitted for Verification!', 'கட்டணம் சரிபார்ப்பிற்குச் சமர்ப்பிக்கப்பட்டது!')}
          </Text>
          <View style={styles.pendingPillLarge}>
            <Text style={styles.pendingPillLargeTxt}>⏳ {t('Pending Admin Verification', 'நிர்வாகி சரிபார்ப்பிற்காகக் காத்திருக்கிறது')}</Text>
          </View>

          <View style={[styles.breakdownBox, { width: '100%' }]}>
            <View style={styles.breakRow}>
              <Text style={styles.breakLbl}>{t('Reference No.', 'குறிப்பு எண்')}</Text>
              <Text style={styles.bold}>{submittedRecord.payment_reference}</Text>
            </View>
            <View style={styles.breakRow}>
              <Text style={styles.breakLbl}>{t('Course', 'பாடம்')}</Text>
              <Text style={styles.bold}>{isTamil ? submittedRecord.tamil_course_name : submittedRecord.course_name}</Text>
            </View>
            <View style={styles.breakRow}>
              <Text style={styles.breakLbl}>{t('Final Payable / Reported', 'செலுத்திய தொகை')}</Text>
              <Text style={styles.bold}>₹{submittedRecord.final_payable_inr}</Text>
            </View>
            {submittedRecord.coupon_code ? (
              <View style={styles.breakRow}>
                <Text style={styles.breakLbl}>{t('Coupon Applied', 'பயன்படுத்திய கூப்பன்')}</Text>
                <Text style={styles.bold}>{submittedRecord.coupon_code}</Text>
              </View>
            ) : null}
          </View>

          <Text style={[styles.metaTxt, { textAlign: 'center' }]}>
            {t(
              'Once Admin verifies your payment, you will unlock your Official PDF Receipt and Batch Allocation!',
              'நிர்வாகி சரிபார்த்ததும் உங்கள் அதிகாரப்பூர்வ PDF ரசீது மற்றும் வகுப்புக் குழு ஒதுக்கப்படும்!'
            )}
          </Text>

          <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
            <Pressable onPress={() => setStep('status')} style={styles.primaryBtn}>
              <Text style={styles.primaryBtnTxt}>📄 {t('Check Payment Status', 'கட்டண நிலையைப் பார்')}</Text>
            </Pressable>
            <Pressable onPress={onGoToMyCourses} style={styles.secondaryBtn}>
              <Text style={styles.secondaryBtnTxt}>📚 {t('Go to My Courses', 'என் பாடப்பிரிவுகள்')}</Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      {/* PAGE 7: STUDENT PAYMENT STATUS & RECEIPT PAGE */}
      {step === 'status' && statusRecord ? (
        <View style={styles.card}>
          <Text style={styles.title}>📄 {t('Payment & Enrollment Status', 'கட்டண & சேர்க்கை நிலை')}</Text>
          <Text style={styles.subTitle}>{courseTitle}</Text>

          {stage === 'pending_verification' ? (
            <View style={[styles.statusBanner, { backgroundColor: '#FEF3C7', borderColor: '#F59E0B' }]}>
              <Text style={[styles.statusBannerTitle, { color: '#92400E' }]}>
                ⏳ {t('Pending Admin Verification', 'நிர்வாகி சரிபார்ப்பிற்காகக் காத்திருக்கிறது')}
              </Text>
              <Text style={styles.metaTxt}>
                {t('Our team is reviewing your payment proof. You cannot join a live batch until verified.', 'உங்கள் கட்டண ஆதாரம் சரிபார்க்கப்படுகிறது.')}
              </Text>
            </View>
          ) : stage === 'verified_waiting_batch' ? (
            <View style={[styles.statusBanner, { backgroundColor: '#DCFCE7', borderColor: '#22C55E' }]}>
              <Text style={[styles.statusBannerTitle, { color: '#14532D' }]}>
                ✅ {t('Payment Verified — Waiting for Batch Allocation', 'கட்டணம் சரிபார்க்கப்பட்டது — குழு ஒதுக்கீட்டிற்காகக் காத்திருக்கிறது')}
              </Text>
              <Text style={styles.metaTxt}>
                {t('Receipt issued! Admin will assign your batch and teacher shortly.', 'ரசீது வழங்கப்பட்டது! விரைவில் குழு & ஆசிரியர் ஒதுக்கப்படும்.')}
              </Text>
            </View>
          ) : stage === 'enrolled' ? (
            <View style={[styles.statusBanner, { backgroundColor: '#DCFCE7', borderColor: '#16A34A' }]}>
              <Text style={[styles.statusBannerTitle, { color: '#14532D' }]}>
                🎓 {t('Payment Verified & Enrolled in Batch', 'கட்டணம் சரிபார்க்கப்பட்டு குழுவில் சேர்க்கப்பட்டது')}
              </Text>
              <Text style={styles.metaTxt}>
                🏫 {t('Batch', 'குழு')}: <Text style={styles.bold}>{statusRecord.batch_name || '-'}</Text> • 👩‍🏫{' '}
                {t('Teacher', 'ஆசிரியர்')}: <Text style={styles.bold}>{statusRecord.teacher_name || '-'}</Text>
              </Text>
            </View>
          ) : stage === 'rejected' ? (
            <View style={[styles.statusBanner, { backgroundColor: '#FEE2E2', borderColor: '#EF4444' }]}>
              <Text style={[styles.statusBannerTitle, { color: '#991B1B' }]}>
                ❌ {t('Payment Rejected — Action Required', 'கட்டணம் நிராகரிக்கப்பட்டது — மீண்டும் சமர்ப்பிக்கவும்')}
              </Text>
              <Text style={[styles.bold, { color: '#991B1B' }]}>
                {t('Reason', 'காரணம்')}: {statusRecord.latest_submission?.rejection_reason || t('Verification failed', 'சரிபார்ப்பு தோல்வி')}
              </Text>
              <Pressable
                onPress={() => {
                  setIdemKey(makeIdemKey(course.id));
                  setStep('fee_coupon');
                }}
                style={[styles.primaryBtn, { marginTop: 8, backgroundColor: '#DC2626' }]}
              >
                <Text style={styles.primaryBtnTxt}>🔄 {t('Resubmit Payment', 'கட்டணத்தை மீண்டும் சமர்ப்பி')}</Text>
              </Pressable>
            </View>
          ) : stage === 'legacy_unpaid' ? (
            <View style={[styles.statusBanner, { backgroundColor: '#EFF6FF', borderColor: '#3B82F6' }]}>
              <Text style={[styles.statusBannerTitle, { color: '#1E40AF' }]}>
                ℹ️ {t('Existing Legacy Enrollment (Unpaid)', 'பழைய பதிவு (கட்டணம் செலுத்தப்படவில்லை)')}
              </Text>
              <Pressable
                onPress={() => {
                  setIdemKey(makeIdemKey(course.id));
                  setStep('fee_coupon');
                }}
                style={[styles.primaryBtn, { marginTop: 8 }]}
              >
                <Text style={styles.primaryBtnTxt}>💳 {t('Submit Course Fee Verification', 'கட்டணச் சரிபார்ப்பைச் சமர்ப்பி')}</Text>
              </Pressable>
            </View>
          ) : (
            <View style={[styles.statusBanner, { backgroundColor: '#FFF7ED', borderColor: '#FDBA74' }]}>
              <Text style={[styles.statusBannerTitle, { color: '#9A3412' }]}>
                💳 {t('Payment Required', 'கட்டணம் தேவை')}
              </Text>
              <Pressable onPress={() => setStep('fee_coupon')} style={[styles.primaryBtn, { marginTop: 8 }]}>
                <Text style={styles.primaryBtnTxt}>🚀 {t('Pay & Enroll Now →', 'கட்டணம் செலுத்தி சேரவும் →')}</Text>
              </Pressable>
            </View>
          )}

          {statusRecord.latest_submission ? (
            <View style={styles.breakdownBox}>
              <Text style={styles.sectionHeading}>🧾 {t('Submission Summary', 'சமர்ப்பிப்பு விவரங்கள்')}</Text>
              <View style={styles.breakRow}>
                <Text style={styles.breakLbl}>{t('Reference', 'குறிப்பு எண்')}</Text>
                <Text style={styles.bold}>{statusRecord.latest_submission.payment_reference}</Text>
              </View>
              <View style={styles.breakRow}>
                <Text style={styles.breakLbl}>{t('Channel / Method', 'முறை')}</Text>
                <Text style={styles.bold}>
                  {statusRecord.latest_submission.payment_channel} ({statusRecord.latest_submission.payment_method})
                </Text>
              </View>
              <View style={styles.breakRow}>
                <Text style={styles.breakLbl}>{t('Amount Payable / Reported', 'செலுத்திய தொகை')}</Text>
                <Text style={styles.bold}>₹{statusRecord.latest_submission.final_payable_inr}</Text>
              </View>
              {statusRecord.latest_submission.upi_transaction_id ? (
                <View style={styles.breakRow}>
                  <Text style={styles.breakLbl}>UTR / Ref</Text>
                  <Text style={styles.bold}>{statusRecord.latest_submission.upi_transaction_id}</Text>
                </View>
              ) : null}
              {statusRecord.latest_submission.receipt_number ? (
                <View style={styles.breakRow}>
                  <Text style={styles.breakLbl}>{t('Receipt No.', 'ரசீது எண்')}</Text>
                  <Text style={[styles.bold, { color: '#15803D' }]}>{statusRecord.latest_submission.receipt_number}</Text>
                </View>
              ) : null}
            </View>
          ) : null}

          {authProofPreviewUrl ? (
            <View style={styles.subCard}>
              <Text style={styles.sectionHeading}>🖼️ {t('Uploaded Proof', 'பதிவேற்றிய ஆதாரம்')}</Text>
              <Image source={{ uri: authProofPreviewUrl }} style={{ width: 180, height: 180, borderRadius: 10 }} resizeMode="contain" />
            </View>
          ) : null}

          <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}>
            {statusRecord.receipt ? (
              <Pressable
                disabled={downloadingReceipt}
                onPress={() => void handleDownloadReceipt(statusRecord.receipt!.receipt_number)}
                style={styles.primaryBtn}
              >
                <Text style={styles.primaryBtnTxt}>
                  {downloadingReceipt
                    ? t('Downloading...', 'பதிவிறக்கப்படுகிறது...')
                    : `⬇️ ${t('Download Official Receipt (PDF)', 'அதிகாரப்பூர்வ ரசீது (PDF) பதிவிறக்கு')}`}
                </Text>
              </Pressable>
            ) : null}
            <Pressable onPress={onGoToMyCourses} style={styles.secondaryBtn}>
              <Text style={styles.secondaryBtnTxt}>📚 {t('Go to My Courses', 'என் பாடப்பிரிவுகள்')}</Text>
            </Pressable>
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { width: '100%', gap: 12 },
  topNavRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 },
  backBtn: {
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  backBtnTxt: { fontSize: 13, fontWeight: '800', color: '#0F172A' },
  stepPill: { backgroundColor: '#DCFCE7', borderRadius: 999, borderWidth: 1.5, borderColor: '#86EFAC', paddingHorizontal: 12, paddingVertical: 5 },
  stepPillTxt: { fontSize: 12, fontWeight: '900', color: '#14532D' },
  errBox: { backgroundColor: '#FEF2F2', borderRadius: 12, borderWidth: 1.5, borderColor: '#FCA5A5', padding: 11 },
  errTxt: { fontSize: 13, fontWeight: '800', color: '#991B1B' },
  warnBox: { backgroundColor: '#FFFBEB', borderRadius: 12, borderWidth: 1.5, borderColor: '#FDE68A', padding: 10 },
  warnTxt: { fontSize: 12, fontWeight: '700', color: '#92400E' },
  centerBox: { padding: 28, alignItems: 'center', gap: 8, backgroundColor: '#FFFFFF', borderRadius: radii.xl },
  card: {
    backgroundColor: 'rgba(255,255,255,0.97)',
    borderRadius: radii.xl,
    borderWidth: 2,
    borderColor: '#BBF7D0',
    padding: 16,
    gap: 12,
  },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  mascotImg: { width: 64, height: 64, flexShrink: 0 },
  title: { fontSize: 19, fontWeight: '900', color: '#064E3B' },
  subTitle: { fontSize: 14, fontWeight: '900', color: '#0F172A' },
  pillsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  durationPill: { backgroundColor: '#FFFFFF', borderRadius: 999, borderWidth: 1, borderColor: '#CBD5E1', paddingHorizontal: 10, paddingVertical: 4 },
  durationTxt: { fontSize: 11.5, fontWeight: '800', color: '#334155' },
  priceBadge: { backgroundColor: '#FFFBEB', borderRadius: 999, borderWidth: 1.5, borderColor: '#F59E0B', paddingHorizontal: 11, paddingVertical: 4 },
  priceBadgeTxt: { fontSize: 12, fontWeight: '900', color: '#B45309' },
  bodyTxt: { fontSize: 13.5, fontWeight: '600', color: '#334155', lineHeight: 20 },
  infoBox: { backgroundColor: '#F0FDF4', borderRadius: 14, borderWidth: 1, borderColor: '#BBF7D0', padding: 12, gap: 4 },
  sectionHeading: { fontSize: 13.5, fontWeight: '900', color: '#065F46' },
  bulletTxt: { fontSize: 12.5, fontWeight: '700', color: '#1E293B' },
  metaTxt: { fontSize: 12.5, fontWeight: '600', color: '#475569' },
  bold: { fontWeight: '900', color: '#0F172A' },
  mutedTxt: { fontSize: 13, fontWeight: '700', color: '#64748B' },
  primaryBtn: { backgroundColor: '#16A34A', borderRadius: 14, paddingHorizontal: 16, paddingVertical: 12, alignItems: 'center', justifyContent: 'center' },
  primaryBtnTxt: { fontSize: 14, fontWeight: '900', color: '#FFFFFF' },
  secondaryBtn: { backgroundColor: '#F1F5F9', borderRadius: 14, borderWidth: 1.5, borderColor: '#CBD5E1', paddingHorizontal: 16, paddingVertical: 11, alignItems: 'center' },
  secondaryBtnTxt: { fontSize: 13.5, fontWeight: '800', color: '#0F172A' },
  subCard: { backgroundColor: '#F8FAFC', borderRadius: 14, borderWidth: 1, borderColor: '#E2E8F0', padding: 12, gap: 6 },
  couponRow: { flexDirection: 'row', gap: 8, alignItems: 'center', flexWrap: 'wrap' },
  inputFlex: {
    flex: 1,
    minWidth: 160,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13.5,
    fontWeight: '700',
    color: '#0F172A',
  },
  input: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13.5,
    fontWeight: '700',
    color: '#0F172A',
  },
  applyBtn: { backgroundColor: '#2563EB', borderRadius: 12, paddingHorizontal: 16, paddingVertical: 10 },
  applyBtnTxt: { fontSize: 13, fontWeight: '900', color: '#FFFFFF' },
  removeBtn: { backgroundColor: '#FEE2E2', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10 },
  removeBtnTxt: { fontSize: 13, fontWeight: '900', color: '#B91C1C' },
  feedbackTxt: { fontSize: 12.5, fontWeight: '800' },
  breakdownBox: { backgroundColor: '#F8FAFC', borderRadius: 14, borderWidth: 1.5, borderColor: '#E2E8F0', padding: 12, gap: 8 },
  breakRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  breakLbl: { fontSize: 13, fontWeight: '700', color: '#475569' },
  breakVal: { fontSize: 13.5, fontWeight: '800', color: '#0F172A' },
  breakTotalRow: { borderTopWidth: 1, borderTopColor: '#CBD5E1', paddingTop: 8, marginTop: 2 },
  breakTotalLbl: { fontSize: 14.5, fontWeight: '900', color: '#064E3B' },
  breakTotalVal: { fontSize: 17, fontWeight: '900', color: '#15803D' },
  zeroFeeCard: { backgroundColor: '#DCFCE7', borderRadius: 14, borderWidth: 1.5, borderColor: '#22C55E', padding: 12, gap: 8 },
  zeroFeeTitle: { fontSize: 15, fontWeight: '900', color: '#14532D' },
  amountPill: { backgroundColor: '#EFF6FF', borderRadius: 12, borderWidth: 1, borderColor: '#BFDBFE', padding: 10 },
  amountPillTxt: { fontSize: 13, fontWeight: '900', color: '#1E3A8A' },
  methodCard: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 16, borderWidth: 2, padding: 14, flexWrap: 'wrap' },
  methodTitle: { fontSize: 15.5, fontWeight: '900', color: '#0F172A' },
  chooseBadge: { backgroundColor: '#16A34A', borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 },
  chooseBadgeTxt: { fontSize: 12.5, fontWeight: '900', color: '#FFFFFF' },
  upiAccountBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 10,
    backgroundColor: '#ECFDF5',
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#6EE7B7',
    padding: 12,
  },
  upiIdBig: { fontSize: 16, fontWeight: '900', color: '#065F46', marginTop: 2 },
  payableHighlight: { fontSize: 14, fontWeight: '900', color: '#D97706' },
  copyBtn: { backgroundColor: '#065F46', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 9 },
  copyBtnTxt: { fontSize: 12.5, fontWeight: '900', color: '#FFFFFF' },
  qrSection: { alignItems: 'center', gap: 10, backgroundColor: '#F8FAFC', borderRadius: 16, borderWidth: 1, borderColor: '#E2E8F0', padding: 14 },
  qrTabsRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  qrTab: { backgroundColor: '#FFFFFF', borderRadius: 999, borderWidth: 1.5, borderColor: '#CBD5E1', paddingHorizontal: 12, paddingVertical: 6 },
  qrTabActive: { backgroundColor: '#16A34A', borderColor: '#15803D' },
  qrTabTxt: { fontSize: 12, fontWeight: '800', color: '#334155' },
  qrTabTxtActive: { color: '#FFFFFF' },
  qrFrame: { backgroundColor: '#FFFFFF', borderRadius: 14, borderWidth: 2, borderColor: '#CBD5E1', padding: 10, alignItems: 'center', justifyContent: 'center' },
  qrImg: { width: 210, height: 210 },
  upiAppBtn: { backgroundColor: '#2563EB', borderRadius: 12, paddingHorizontal: 16, paddingVertical: 10 },
  upiAppBtnTxt: { fontSize: 13.5, fontWeight: '900', color: '#FFFFFF' },
  instructionsTxt: { fontSize: 12, fontWeight: '700', color: '#475569', textAlign: 'center' },
  formBox: { gap: 8, marginTop: 4 },
  twoCol: { flexDirection: 'row', gap: 10, flexWrap: 'wrap' },
  fieldLbl: { fontSize: 12.5, fontWeight: '800', color: '#1E293B', marginTop: 4 },
  choicePill: { backgroundColor: '#F1F5F9', borderRadius: 999, borderWidth: 1.5, borderColor: '#CBD5E1', paddingHorizontal: 12, paddingVertical: 7 },
  choicePillActive: { backgroundColor: '#065F46', borderColor: '#064E3B' },
  choicePillTxt: { fontSize: 12, fontWeight: '800', color: '#1E293B' },
  choicePillTxtActive: { color: '#FFFFFF' },
  uploadBox: {
    borderRadius: 14,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: '#16A34A',
    backgroundColor: '#F0FDF4',
    padding: 16,
    alignItems: 'center',
  },
  uploadBoxTxt: { fontSize: 13.5, fontWeight: '900', color: '#15803D' },
  proofPreviewCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#F0FDF4',
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#86EFAC',
    padding: 10,
  },
  proofThumb: { width: 72, height: 72, borderRadius: 10, backgroundColor: '#FFFFFF' },
  miniActionBtn: { backgroundColor: '#FFFFFF', borderRadius: 10, borderWidth: 1, borderColor: '#CBD5E1', paddingHorizontal: 10, paddingVertical: 5 },
  miniActionTxt: { fontSize: 12, fontWeight: '800', color: '#0F172A' },
  pendingPillLarge: { backgroundColor: '#FEF3C7', borderRadius: 999, borderWidth: 1.5, borderColor: '#F59E0B', paddingHorizontal: 16, paddingVertical: 7 },
  pendingPillLargeTxt: { fontSize: 13, fontWeight: '900', color: '#92400E' },
  statusBanner: { borderRadius: 14, borderWidth: 1.5, padding: 12, gap: 4 },
  statusBannerTitle: { fontSize: 15, fontWeight: '900' },
});
