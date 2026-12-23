/// <reference path="../assets.d.ts" />
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  ImageBackground,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import dinoBuddy from '../assets/dino-buddy.webp';
import dinoTeacherPointing from '../assets/dino-teacher-pointing.webp';
import jungleBackdrop from '../assets/jungle-backdrop.webp';
import { useResponsive } from '../hooks/useResponsive';
import { useLanguage } from '../theme/LanguageContext';
import { radii } from '../theme/tokens';
import { DinoAdminAssignClassModal } from './DinoAdminAssignClassModal';
import type { TeacherAssignedClassItem } from './teacher/DinoTeacherPortalScreen';

export interface AdminTeacherSummary {
  id: number;
  teacher_code: string;
  username: string;
  email: string;
  full_name: string;
  subject_specialty: string;
  eligible_classes: number[];
  eligible_classes_label: string;
  board_preference: string;
  phone_number?: string | null;
  photo_url?: string | null;
  preferred_language: 'en' | 'ta';
  is_active: boolean;
  must_change_password: boolean;
  created_at: string;
  last_login_at?: string | null;
}

interface AdminTeachersListPayload {
  total_teachers: number;
  active_teachers: number;
  inactive_teachers: number;
  total_subjects: number;
  filtered_count: number;
  page: number;
  page_size: number;
  total_pages: number;
  available_subjects: string[];
  available_boards: string[];
  items: AdminTeacherSummary[];
}

interface AdminTeacherAuditItem {
  id: number;
  action: string;
  admin_username: string;
  detail: string;
  created_at: string;
}

interface AdminTeacherDetailPayload {
  teacher: AdminTeacherSummary;
  bio: string;
  stats: {
    assigned_classes_count: number;
    todays_classes_count?: number;
    upcoming_classes_count?: number;
    completed_classes_count?: number;
    cancelled_classes_count?: number;
    total_students_count: number;
    attendance_avg_percent: number | null;
    classes_conducted_count: number;
    quizzes_created_count: number;
  };
  assigned_classes: TeacherAssignedClassItem[];
  recent_activity: AdminTeacherAuditItem[];
}

export interface DinoAdminTeachersPanelProps {
  apiUrl: string;
  authToken: string;
  onSessionExpired: () => void;
  onOpenTeacherPortal?: () => void;
}

type SubView = 'list' | 'form' | 'profile';
type ProfileTab = 'assigned' | 'students' | 'attendance' | 'details' | 'activity';

const ALL_CLASSES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const DEFAULT_SUBJECTS = [
  'English',
  'Tamil',
  'Mathematics',
  'Science',
  'Social Science',
  'Environmental Studies (EVS)',
  'Computer Science',
];
const DEFAULT_BOARDS = ['Tamil Nadu State Board', 'CBSE', 'ICSE'];

function initials(name?: string): string {
  const parts = (name || 'T').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'T';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function buildMediaUri(apiUrl: string, photoUrl?: string | null): string | null {
  if (!photoUrl) return null;
  if (photoUrl.startsWith('http://') || photoUrl.startsWith('https://')) {
    return photoUrl;
  }
  const cleanBase = apiUrl.replace(/\/+$/, '');
  const cleanPath = photoUrl.startsWith('/') ? photoUrl : `/${photoUrl}`;
  return `${cleanBase}${cleanPath}`;
}

export function DinoAdminTeachersPanel({
  apiUrl,
  authToken,
  onSessionExpired,
  onOpenTeacherPortal,
}: DinoAdminTeachersPanelProps) {
  const { width } = useResponsive();
  const { t } = useLanguage();
  const isWide = width >= 900;
  const isCompact = width < 560;

  const [subView, setSubView] = useState<SubView>('list');
  const [listData, setListData] = useState<AdminTeachersListPayload | null>(null);
  const [loadingList, setLoadingList] = useState(false);
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [bannerSuccess, setBannerSuccess] = useState<string | null>(null);

  // Filters & pagination
  const [search, setSearch] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('all');
  const [classFilter, setClassFilter] = useState<number | null>(null);
  const [boardFilter, setBoardFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [page, setPage] = useState(1);

  // Add / Edit Teacher Form State
  const [editingTeacherId, setEditingTeacherId] = useState<number | null>(null);
  const [fFullName, setFFullName] = useState('');
  const [fEmail, setFEmail] = useState('');
  const [fUsername, setFUsername] = useState('');
  const [fPhone, setFPhone] = useState('');
  const [fPassword, setFPassword] = useState('');
  const [fConfirmPw, setFConfirmPw] = useState('');
  const [fShowPw, setFShowPw] = useState(false);
  const [fSubject, setFSubject] = useState('English');
  const [fClasses, setFClasses] = useState<number[]>([5]);
  const [fBoard, setFBoard] = useState('Tamil Nadu State Board');
  const [fLang, setFLang] = useState<'en' | 'ta'>('en');
  const [fActive, setFActive] = useState(true);
  const [fBio, setFBio] = useState('');
  const [fPhotoFile, setFPhotoFile] = useState<File | null>(null);
  const [fPhotoPreview, setFPhotoPreview] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [submittingForm, setSubmittingForm] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Individual Teacher Profile State
  const [profileDetail, setProfileDetail] = useState<AdminTeacherDetailPayload | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [profileTab, setProfileTab] = useState<ProfileTab>('assigned');

  // Confirmation & Reset Password Modals
  const [confirmToggleTarget, setConfirmToggleTarget] =
    useState<AdminTeacherSummary | null>(null);
  const [togglingBusy, setTogglingBusy] = useState(false);

  const [resetModalTeacher, setResetModalTeacher] =
    useState<AdminTeacherSummary | null>(null);
  const [resetPw1, setResetPw1] = useState('');
  const [resetPw2, setResetPw2] = useState('');
  const [resetShowPw, setResetShowPw] = useState(false);
  const [resetBusy, setResetBusy] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);

  // Step 4 Assign Class Modal (locked to current teacher profile)
  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [assignModalMode, setAssignModalMode] = useState<'create' | 'edit' | 'reschedule'>('create');
  const [assignModalClass, setAssignModalClass] = useState<TeacherAssignedClassItem | null>(null);

  const profilePhotoInputRef = useRef<HTMLInputElement | null>(null);

  const loadTeachers = useCallback(
    async (opts?: { pageOverride?: number }) => {
      setLoadingList(true);
      setBannerError(null);
      try {
        const params = new URLSearchParams();
        if (search.trim()) params.set('search', search.trim());
        if (subjectFilter !== 'all') params.set('subject', subjectFilter);
        if (classFilter !== null) params.set('class_level', String(classFilter));
        if (boardFilter !== 'all') params.set('board', boardFilter);
        if (statusFilter !== 'all') params.set('status', statusFilter);
        params.set('page', String(opts?.pageOverride ?? page));
        params.set('page_size', '8');

        const res = await fetch(`${apiUrl}/admin/teachers?${params.toString()}`, {
          headers: { Authorization: `Bearer ${authToken}` },
        });
        if (res.status === 401 || res.status === 403) {
          onSessionExpired();
          return;
        }
        const body = await res.json().catch(() => null);
        if (!res.ok) {
          setBannerError(
            body?.error?.message || body?.detail || 'Failed to load teachers.'
          );
          return;
        }
        setListData(body as AdminTeachersListPayload);
      } catch {
        setBannerError(
          t('Network error loading teachers list.', 'ஆசிரியர்கள் பட்டியலை ஏற்றுவதில் பிழை.')
        );
      } finally {
        setLoadingList(false);
      }
    },
    [
      apiUrl,
      authToken,
      boardFilter,
      classFilter,
      onSessionExpired,
      page,
      search,
      statusFilter,
      subjectFilter,
      t,
    ]
  );

  useEffect(() => {
    void loadTeachers();
  }, [loadTeachers]);

  async function openTeacherProfile(teacherId: number) {
    setLoadingProfile(true);
    setBannerError(null);
    setProfileTab('assigned');
    setSubView('profile');
    try {
      const res = await fetch(`${apiUrl}/admin/teachers/${teacherId}`, {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.status === 401 || res.status === 403) {
        onSessionExpired();
        return;
      }
      const body = await res.json().catch(() => null);
      if (!res.ok || !body) {
        setBannerError(
          body?.error?.message || body?.detail || 'Unable to load teacher profile.'
        );
        setSubView('list');
        return;
      }
      setProfileDetail(body as AdminTeacherDetailPayload);
    } catch {
      setBannerError(t('Network error loading teacher profile.', 'சுயவிவரத்தை ஏற்ற முடியவில்லை.'));
      setSubView('list');
    } finally {
      setLoadingProfile(false);
    }
  }

  function openCreateForm() {
    setEditingTeacherId(null);
    setFFullName('');
    setFEmail('');
    setFUsername('');
    setFPhone('');
    setFPassword('');
    setFConfirmPw('');
    setFShowPw(false);
    setFSubject('English');
    setFClasses([5]);
    setFBoard('Tamil Nadu State Board');
    setFLang('en');
    setFActive(true);
    setFBio('');
    setFPhotoFile(null);
    setFPhotoPreview(null);
    setFormError(null);
    setBannerSuccess(null);
    setSubView('form');
  }

  function openEditForm(item: AdminTeacherSummary, bioValue = '') {
    setEditingTeacherId(item.id);
    setFFullName(item.full_name);
    setFEmail(item.email);
    setFUsername(item.username);
    setFPhone(item.phone_number || '');
    setFPassword('');
    setFConfirmPw('');
    setFShowPw(false);
    setFSubject(item.subject_specialty || 'English');
    setFClasses(item.eligible_classes.length ? item.eligible_classes : [1]);
    setFBoard(item.board_preference || 'Tamil Nadu State Board');
    setFLang(item.preferred_language === 'ta' ? 'ta' : 'en');
    setFActive(item.is_active);
    setFBio(bioValue);
    setFPhotoFile(null);
    setFPhotoPreview(buildMediaUri(apiUrl, item.photo_url));
    setFormError(null);
    setBannerSuccess(null);
    setSubView('form');
  }

  function toggleEligibleClass(cls: number) {
    setFClasses((prev) =>
      prev.includes(cls)
        ? prev.filter((c) => c !== cls)
        : [...prev, cls].sort((a, b) => a - b)
    );
  }

  async function uploadPhotoForTeacher(teacherId: number, file: File) {
    const fd = new FormData();
    fd.append('file', file);
    const up = await fetch(`${apiUrl}/admin/teachers/${teacherId}/photo`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${authToken}` },
      body: fd,
    });
    if (!up.ok) {
      const errBody = await up.json().catch(() => null);
      throw new Error(
        errBody?.error?.message || errBody?.detail || 'Profile photo upload failed.'
      );
    }
    return (await up.json()) as AdminTeacherDetailPayload;
  }

  function handleWebFileSelect(file: File | undefined, directUploadTeacherId?: number) {
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      const msg = t(
        'Profile image must be 2 MB or smaller.',
        'சுயவிவரப் படம் 2 MB க்குள் இருக்க வேண்டும்.'
      );
      if (directUploadTeacherId) setBannerError(msg);
      else setFormError(msg);
      return;
    }
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      const msg = t(
        'Only JPG, PNG, or WEBP images are allowed.',
        'JPG, PNG அல்லது WEBP படங்கள் மட்டுமே அனுமதிக்கப்படுகின்றன.'
      );
      if (directUploadTeacherId) setBannerError(msg);
      else setFormError(msg);
      return;
    }
    if (directUploadTeacherId) {
      void (async () => {
        try {
          const updated = await uploadPhotoForTeacher(directUploadTeacherId, file);
          setProfileDetail(updated);
          setBannerSuccess(
            t('Teacher profile photograph updated!', 'ஆசிரியர் படம் புதுப்பிக்கப்பட்டது!')
          );
          void loadTeachers();
        } catch (err: any) {
          setBannerError(err?.message || 'Photo upload failed.');
        }
      })();
      return;
    }
    setFPhotoFile(file);
    setFormError(null);
    if (typeof URL !== 'undefined' && URL.createObjectURL) {
      setFPhotoPreview(URL.createObjectURL(file));
    }
  }

  async function handleSubmitTeacherForm() {
    if (submittingForm) return;
    setFormError(null);

    if (fFullName.trim().length < 2) {
      setFormError(t('Full Name is required (min 2 chars).', 'முழுப் பெயரை உள்ளிடவும்.'));
      return;
    }
    if (!fEmail.trim().includes('@')) {
      setFormError(t('Enter a valid Email Address.', 'சரியான மின்னஞ்சலை உள்ளிடவும்.'));
      return;
    }
    if (fUsername.trim().length < 3 || /\s/.test(fUsername.trim())) {
      setFormError(
        t(
          'Username must be at least 3 characters with no spaces.',
          'பயனர்பெயர் இடைவெளியின்றி 3+ எழுத்துக்கள் இருக்க வேண்டும்.'
        )
      );
      return;
    }
    if (fPhone.trim().length < 7) {
      setFormError(t('Enter a valid mobile number.', 'சரியான கைபேசி எண்ணை உள்ளிடவும்.'));
      return;
    }
    if (!fSubject.trim()) {
      setFormError(t('Select a subject.', 'பாடத்தைத் தேர்ந்தெடுக்கவும்.'));
      return;
    }
    if (fClasses.length === 0) {
      setFormError(
        t('Select at least one eligible class (Class 1–12).', 'குறைந்தது ஒரு வகுப்பைத் தேர்ந்தெடுக்கவும்.')
      );
      return;
    }
    if (!editingTeacherId) {
      if (fPassword.length < 8 || !/[A-Za-z]/.test(fPassword) || !/\d/.test(fPassword)) {
        setFormError(
          t(
            'Temporary Password must be 8+ characters with both letters and numbers.',
            'தற்காலிக கடவுச்சொல் 8+ எழுத்துக்கள் மற்றும் எண்களைக் கொண்டிருக்க வேண்டும்.'
          )
        );
        return;
      }
      if (fPassword !== fConfirmPw) {
        setFormError(
          t('Temporary Password and Confirm Password do not match.', 'கடவுச்சொற்கள் பொருந்தவில்லை.')
        );
        return;
      }
    }

    setSubmittingForm(true);
    try {
      const url = editingTeacherId
        ? `${apiUrl}/admin/teachers/${editingTeacherId}`
        : `${apiUrl}/admin/teachers`;
      const method = editingTeacherId ? 'PATCH' : 'POST';
      const payload = editingTeacherId
        ? {
            full_name: fFullName.trim(),
            email: fEmail.trim().toLowerCase(),
            username: fUsername.trim().toLowerCase(),
            phone_number: fPhone.trim(),
            subject_specialty: fSubject.trim(),
            eligible_classes: fClasses,
            board_preference: fBoard,
            preferred_language: fLang,
            is_active: fActive,
            bio: fBio.trim(),
          }
        : {
            full_name: fFullName.trim(),
            email: fEmail.trim().toLowerCase(),
            username: fUsername.trim().toLowerCase(),
            phone_number: fPhone.trim(),
            password: fPassword,
            confirm_password: fConfirmPw,
            subject_specialty: fSubject.trim(),
            eligible_classes: fClasses,
            board_preference: fBoard,
            preferred_language: fLang,
            is_active: fActive,
            bio: fBio.trim(),
          };

      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify(payload),
      });
      if (res.status === 401 || res.status === 403) {
        onSessionExpired();
        return;
      }
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        setFormError(
          body?.error?.message ||
            body?.detail ||
            t('Could not save teacher account.', 'ஆசிரியர் கணக்கைச் சேமிக்க முடியவில்லை.')
        );
        return;
      }

      const savedId = (body as AdminTeacherDetailPayload).teacher.id;
      if (fPhotoFile) {
        try {
          await uploadPhotoForTeacher(savedId, fPhotoFile);
        } catch (photoErr: any) {
          setBannerError(photoErr?.message || 'Teacher saved, but photo upload failed.');
        }
      }

      setBannerSuccess(
        editingTeacherId
          ? t(
              `Teacher "${fFullName.trim()}" updated successfully!`,
              `ஆசிரியர் "${fFullName.trim()}" புதுப்பிக்கப்பட்டார்!`
            )
          : t(
              `Teacher "${fFullName.trim()}" created successfully! First-login password change is required.`,
              `ஆசிரியர் "${fFullName.trim()}" வெற்றிகரமாக உருவாக்கப்பட்டார்!`
            )
      );
      setSubView('list');
      await loadTeachers({ pageOverride: 1 });
    } finally {
      setSubmittingForm(false);
    }
  }

  async function confirmToggleStatus() {
    if (!confirmToggleTarget || togglingBusy) return;
    setTogglingBusy(true);
    try {
      const nextActive = !confirmToggleTarget.is_active;
      const res = await fetch(
        `${apiUrl}/admin/teachers/${confirmToggleTarget.id}/toggle-status`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify({ is_active: nextActive }),
        }
      );
      if (res.status === 401 || res.status === 403) {
        onSessionExpired();
        return;
      }
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        setBannerError(body?.error?.message || body?.detail || 'Status update failed.');
        return;
      }
      const updated = body as AdminTeacherDetailPayload;
      if (profileDetail?.teacher.id === updated.teacher.id) {
        setProfileDetail(updated);
      }
      setBannerSuccess(
        nextActive
          ? t(`${updated.teacher.full_name} activated.`, `${updated.teacher.full_name} செயல்படுத்தப்பட்டார்.`)
          : t(
              `${updated.teacher.full_name} deactivated and active sessions revoked.`,
              `${updated.teacher.full_name} முடக்கப்பட்டார்.`
            )
      );
      setConfirmToggleTarget(null);
      await loadTeachers();
    } finally {
      setTogglingBusy(false);
    }
  }

  async function handleConfirmResetPassword() {
    if (!resetModalTeacher || resetBusy) return;
    setResetError(null);
    if (resetPw1.length < 8 || !/[A-Za-z]/.test(resetPw1) || !/\d/.test(resetPw1)) {
      setResetError(
        t(
          'Temporary password must be 8+ characters with letters and numbers.',
          'கடவுச்சொல் 8+ எழுத்துக்கள் மற்றும் எண்களைக் கொண்டிருக்க வேண்டும்.'
        )
      );
      return;
    }
    if (resetPw1 !== resetPw2) {
      setResetError(t('Passwords do not match.', 'கடவுச்சொற்கள் பொருந்தவில்லை.'));
      return;
    }
    setResetBusy(true);
    try {
      const res = await fetch(
        `${apiUrl}/admin/teachers/${resetModalTeacher.id}/reset-password`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify({
            new_password: resetPw1,
            confirm_password: resetPw2,
          }),
        }
      );
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        setResetError(body?.error?.message || body?.detail || 'Reset failed.');
        return;
      }
      setBannerSuccess(
        t(
          `Password reset for ${resetModalTeacher.full_name}. Prior sessions revoked.`,
          `${resetModalTeacher.full_name} கடவுச்சொல் மீட்டமைக்கப்பட்டது.`
        )
      );
      setResetModalTeacher(null);
      setResetPw1('');
      setResetPw2('');
      if (profileDetail?.teacher.id === resetModalTeacher.id) {
        void openTeacherProfile(resetModalTeacher.id);
      }
    } finally {
      setResetBusy(false);
    }
  }

  function handleOpenTeacherLoginPortal() {
    if (onOpenTeacherPortal) {
      onOpenTeacherPortal();
      return;
    }
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.open('/teacher/login', '_blank', 'noopener,noreferrer');
      return;
    }
    void Linking.openURL('https://dinospeak-frontend.vercel.app/teacher/login');
  }

  const subjectsOptions = listData?.available_subjects?.length
    ? listData.available_subjects
    : DEFAULT_SUBJECTS;
  const boardsOptions = listData?.available_boards?.length
    ? listData.available_boards
    : DEFAULT_BOARDS;

  return (
    <View style={styles.rootStack}>
      {bannerSuccess ? (
        <View style={styles.successBanner}>
          <Text style={styles.successText}>✅ {bannerSuccess}</Text>
          <Pressable onPress={() => setBannerSuccess(null)}>
            <Text style={styles.dismissX}>✕</Text>
          </Pressable>
        </View>
      ) : null}

      {bannerError ? (
        <View style={styles.errorBanner} accessibilityRole="alert">
          <Text style={styles.errorText}>⚠️ {bannerError}</Text>
          <Pressable onPress={() => setBannerError(null)}>
            <Text style={styles.dismissX}>✕</Text>
          </Pressable>
        </View>
      ) : null}

      {/* =================================================================== */}
      {/* VIEW 1: TEACHERS MANAGEMENT DASHBOARD (Reference Image 1)           */}
      {/* =================================================================== */}
      {subView === 'list' ? (
        <>
          {/* Jungle Banner with Original DinoSpeak Mascot */}
          <ImageBackground
            source={jungleBackdrop}
            style={styles.bannerCard}
            imageStyle={styles.bannerImg}
          >
            <View style={styles.bannerOverlay}>
              <View style={styles.bannerTextCol}>
                <Text style={styles.bannerTitle}>
                  {t('Manage Teachers', 'ஆசிரியர்களை நிர்வகிக்கவும்')}
                </Text>
                <Text style={styles.bannerSub}>
                  {t(
                    'Create, update and manage authorized teacher accounts, subjects and eligible classes.',
                    'அங்கீகரிக்கப்பட்ட ஆசிரியர் கணக்குகள், பாடங்கள் மற்றும் வகுப்புகளை நிர்வகிக்கவும்.'
                  )}
                </Text>
              </View>
              <Image
                source={dinoBuddy}
                style={styles.bannerMascot}
                resizeMode="contain"
                accessibilityLabel="Original DinoSpeak Mascot"
              />
            </View>
          </ImageBackground>

          {/* 4 Pastel KPI Cards */}
          <View style={styles.kpiRow}>
            {[
              {
                label: t('Total Teachers', 'மொத்த ஆசிரியர்கள்'),
                val: listData?.total_teachers ?? 0,
                icon: '👥',
                bg: '#ECFDF5',
                border: '#86EFAC',
                iconBg: '#16A34A',
              },
              {
                label: t('Active Teachers', 'செயலில் உள்ளோர்'),
                val: listData?.active_teachers ?? 0,
                icon: '✅',
                bg: '#F3E8FF',
                border: '#D8B4FE',
                iconBg: '#7C3AED',
              },
              {
                label: t('Inactive Teachers', 'முடக்கப்பட்டோர்'),
                val: listData?.inactive_teachers ?? 0,
                icon: '⏸️',
                bg: '#FEF3C7',
                border: '#FCD34D',
                iconBg: '#D97706',
              },
              {
                label: t('Total Subjects', 'மொத்த பாடங்கள்'),
                val: listData?.total_subjects ?? 0,
                icon: '🎓',
                bg: '#E0F2FE',
                border: '#7DD3FC',
                iconBg: '#0284C7',
              },
            ].map((k) => (
              <View
                key={k.label}
                style={[
                  styles.kpiCard,
                  {
                    backgroundColor: k.bg,
                    borderColor: k.border,
                    minWidth: isCompact ? '47%' : 170,
                  },
                ]}
              >
                <View style={[styles.kpiIconCircle, { backgroundColor: k.iconBg }]}>
                  <Text style={styles.kpiIconTxt}>{k.icon}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.kpiLabel}>{k.label}</Text>
                  <Text style={styles.kpiValue}>{k.val}</Text>
                </View>
              </View>
            ))}
          </View>

          {/* Search, Filters & Add New Teacher Toolbar */}
          <View style={styles.toolbarCard}>
            <View style={[styles.toolbarTopRow, isWide && styles.toolbarTopRowDesktop]}>
              <View style={styles.searchBox}>
                <Text style={styles.searchIcon}>🔍</Text>
                <TextInput
                  value={search}
                  onChangeText={(txt) => {
                    setSearch(txt);
                    setPage(1);
                  }}
                  placeholder={t(
                    'Search teachers by name, email or username...',
                    'பெயர், மின்னஞ்சல் அல்லது பயனர்பெயரால் தேடு...'
                  )}
                  placeholderTextColor="#64748B"
                  style={styles.searchInput}
                />
              </View>

              <Pressable
                accessibilityRole="button"
                onPress={openCreateForm}
                style={styles.addBtn}
              >
                <Text style={styles.addBtnText}>
                  ＋ {t('Add New Teacher', 'புதிய ஆசிரியர்')}
                </Text>
              </Pressable>
            </View>

            {/* Compact Filter Row */}
            <View style={styles.filtersRow}>
              <Text style={styles.filterGroupLabel}>{t('Status:', 'நிலை:')}</Text>
              {(['all', 'active', 'inactive'] as const).map((st) => (
                <Pressable
                  key={st}
                  onPress={() => {
                    setStatusFilter(st);
                    setPage(1);
                  }}
                  style={[
                    styles.filterPill,
                    statusFilter === st && styles.filterPillActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.filterPillText,
                      statusFilter === st && styles.filterPillTextActive,
                    ]}
                  >
                    {st === 'all'
                      ? t('All Status', 'அனைத்தும்')
                      : st === 'active'
                        ? t('Active', 'செயலில்')
                        : t('Inactive', 'முடக்கம்')}
                  </Text>
                </Pressable>
              ))}

              <Text style={[styles.filterGroupLabel, { marginLeft: 8 }]}>
                {t('Board:', 'வாரியம்:')}
              </Text>
              {['all', ...boardsOptions].map((b) => (
                <Pressable
                  key={b}
                  onPress={() => {
                    setBoardFilter(b);
                    setPage(1);
                  }}
                  style={[
                    styles.filterPill,
                    boardFilter === b && styles.filterPillActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.filterPillText,
                      boardFilter === b && styles.filterPillTextActive,
                    ]}
                  >
                    {b === 'all' ? t('All Boards', 'அனைத்தும்') : b.replace('Tamil Nadu ', 'TN ')}
                  </Text>
                </Pressable>
              ))}
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.scrollFiltersRow}
            >
              <Text style={styles.filterGroupLabel}>{t('Subject:', 'பாடம்:')}</Text>
              {['all', ...subjectsOptions].map((sub) => (
                <Pressable
                  key={sub}
                  onPress={() => {
                    setSubjectFilter(sub);
                    setPage(1);
                  }}
                  style={[
                    styles.filterPill,
                    subjectFilter === sub && styles.filterPillActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.filterPillText,
                      subjectFilter === sub && styles.filterPillTextActive,
                    ]}
                  >
                    {sub === 'all' ? t('All Subjects', 'அனைத்தும்') : sub}
                  </Text>
                </Pressable>
              ))}

              <Text style={[styles.filterGroupLabel, { marginLeft: 10 }]}>
                {t('Class:', 'வகுப்பு:')}
              </Text>
              <Pressable
                onPress={() => {
                  setClassFilter(null);
                  setPage(1);
                }}
                style={[
                  styles.filterPill,
                  classFilter === null && styles.filterPillActive,
                ]}
              >
                <Text
                  style={[
                    styles.filterPillText,
                    classFilter === null && styles.filterPillTextActive,
                  ]}
                >
                  {t('All', 'அனைத்தும்')}
                </Text>
              </Pressable>
              {ALL_CLASSES.map((c) => (
                <Pressable
                  key={c}
                  onPress={() => {
                    setClassFilter(c);
                    setPage(1);
                  }}
                  style={[
                    styles.filterPill,
                    classFilter === c && styles.filterPillActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.filterPillText,
                      classFilter === c && styles.filterPillTextActive,
                    ]}
                  >
                    C{c}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>

          {/* Responsive Teachers Table / Cards */}
          <View style={styles.listCard}>
            {loadingList ? (
              <View style={styles.centerBox}>
                <ActivityIndicator size="large" color="#16A34A" />
              </View>
            ) : !listData || listData.items.length === 0 ? (
              <View style={styles.emptyState}>
                <Text style={styles.emptyIcon}>👩‍🏫</Text>
                <Text style={styles.emptyHeading}>
                  {t('No teachers found', 'ஆசிரியர்கள் எவரும் இல்லை')}
                </Text>
                <Text style={styles.emptyDesc}>
                  {t(
                    'Click "+ Add New Teacher" to create an authorized teacher account.',
                    'அங்கீகரிக்கப்பட்ட ஆசிரியரை உருவாக்க "+ புதிய ஆசிரியர்" என்பதைக் கிளிக் செய்யவும்.'
                  )}
                </Text>
              </View>
            ) : (
              <>
                {isWide ? (
                  <View style={styles.tableHeader}>
                    <Text style={[styles.th, { width: 70 }]}>ID</Text>
                    <Text style={[styles.th, { flex: 1.4 }]}>{t('Teacher', 'ஆசிரியர்')}</Text>
                    <Text style={[styles.th, { flex: 1.3 }]}>{t('Email', 'மின்னஞ்சல்')}</Text>
                    <Text style={[styles.th, { flex: 0.9 }]}>{t('Subject', 'பாடம்')}</Text>
                    <Text style={[styles.th, { flex: 1.0 }]}>{t('Eligible Classes', 'வகுப்புகள்')}</Text>
                    <Text style={[styles.th, { width: 95 }]}>{t('Status', 'நிலை')}</Text>
                    <Text style={[styles.th, { width: 170, textAlign: 'right' }]}>
                      {t('Actions', 'செயல்கள்')}
                    </Text>
                  </View>
                ) : null}

                {listData.items.map((item) => {
                  const avatarUri = buildMediaUri(apiUrl, item.photo_url);
                  return (
                    <Pressable
                      key={item.id}
                      onPress={() => void openTeacherProfile(item.id)}
                      style={({ pressed }) => [
                        styles.teacherRow,
                        !isWide && styles.teacherRowMobile,
                        pressed && { backgroundColor: '#F0FDF4' },
                      ]}
                    >
                      {isWide ? (
                        <>
                          <Text style={[styles.tdCode, { width: 70 }]}>
                            {item.teacher_code}
                          </Text>
                          <View style={[styles.tdNameWrap, { flex: 1.4 }]}>
                            {avatarUri ? (
                              <Image source={{ uri: avatarUri }} style={styles.rowAvatar} />
                            ) : (
                              <View style={styles.rowAvatarFallback}>
                                <Text style={styles.rowAvatarText}>
                                  {initials(item.full_name)}
                                </Text>
                              </View>
                            )}
                            <View style={{ flex: 1 }}>
                              <Text style={styles.tdName} numberOfLines={1}>
                                {item.full_name}
                              </Text>
                              <Text style={styles.tdSub}>@{item.username}</Text>
                            </View>
                          </View>
                          <Text style={[styles.tdText, { flex: 1.3 }]} numberOfLines={1}>
                            {item.email}
                          </Text>
                          <View style={{ flex: 0.9 }}>
                            <View style={styles.subjectChip}>
                              <Text style={styles.subjectChipText} numberOfLines={1}>
                                {item.subject_specialty}
                              </Text>
                            </View>
                          </View>
                          <View style={{ flex: 1.0 }}>
                            <Text style={styles.classChipText} numberOfLines={1}>
                              {item.eligible_classes_label}
                            </Text>
                            <Text style={styles.tdSub} numberOfLines={1}>
                              {item.board_preference}
                            </Text>
                          </View>
                          <View style={{ width: 95 }}>
                            <View
                              style={[
                                styles.statusPill,
                                item.is_active ? styles.statusActive : styles.statusInactive,
                              ]}
                            >
                              <Text
                                style={[
                                  styles.statusPillText,
                                  item.is_active
                                    ? styles.statusActiveText
                                    : styles.statusInactiveText,
                                ]}
                              >
                                ● {item.is_active ? t('Active', 'செயலில்') : t('Inactive', 'முடக்கம்')}
                              </Text>
                            </View>
                          </View>
                          <View style={[styles.actionsCol, { width: 170 }]}>
                            <Pressable
                              accessibilityLabel={t('View Profile', 'சுயவிவரம்')}
                              onPress={(e) => {
                                e.stopPropagation?.();
                                void openTeacherProfile(item.id);
                              }}
                              style={styles.actionIconBtn}
                            >
                              <Text>👁️</Text>
                            </Pressable>
                            <Pressable
                              accessibilityLabel={t('Edit Teacher', 'திருத்து')}
                              onPress={(e) => {
                                e.stopPropagation?.();
                                openEditForm(item);
                              }}
                              style={styles.actionIconBtn}
                            >
                              <Text>✏️</Text>
                            </Pressable>
                            <Pressable
                              accessibilityLabel={
                                item.is_active ? t('Deactivate', 'முடக்கு') : t('Activate', 'செயல்படுத்து')
                              }
                              onPress={(e) => {
                                e.stopPropagation?.();
                                setConfirmToggleTarget(item);
                              }}
                              style={[
                                styles.actionIconBtn,
                                item.is_active ? styles.warnTint : styles.okTint,
                              ]}
                            >
                              <Text>{item.is_active ? '⏸️' : '▶️'}</Text>
                            </Pressable>
                          </View>
                        </>
                      ) : (
                        /* Mobile Responsive Teacher Card */
                        <View style={styles.mobileCardStack}>
                          <View style={styles.mobileCardTop}>
                            {avatarUri ? (
                              <Image source={{ uri: avatarUri }} style={styles.rowAvatar} />
                            ) : (
                              <View style={styles.rowAvatarFallback}>
                                <Text style={styles.rowAvatarText}>
                                  {initials(item.full_name)}
                                </Text>
                              </View>
                            )}
                            <View style={{ flex: 1 }}>
                              <Text style={styles.tdName}>
                                {item.full_name} ({item.teacher_code})
                              </Text>
                              <Text style={styles.tdSub}>{item.email}</Text>
                            </View>
                            <View
                              style={[
                                styles.statusPill,
                                item.is_active ? styles.statusActive : styles.statusInactive,
                              ]}
                            >
                              <Text
                                style={[
                                  styles.statusPillText,
                                  item.is_active
                                    ? styles.statusActiveText
                                    : styles.statusInactiveText,
                                ]}
                              >
                                {item.is_active ? t('Active', 'செயலில்') : t('Inactive', 'முடக்கம்')}
                              </Text>
                            </View>
                          </View>
                          <Text style={styles.mobileMetaLine}>
                            📘 {item.subject_specialty} • 🎓 {item.eligible_classes_label} •{' '}
                            {item.board_preference}
                          </Text>
                          <View style={styles.mobileActionRow}>
                            <Pressable
                              onPress={() => void openTeacherProfile(item.id)}
                              style={styles.mobileActionBtn}
                            >
                              <Text style={styles.mobileActionTxt}>
                                👁️ {t('View Profile', 'விவரம்')}
                              </Text>
                            </Pressable>
                            <Pressable
                              onPress={() => openEditForm(item)}
                              style={styles.mobileActionBtn}
                            >
                              <Text style={styles.mobileActionTxt}>
                                ✏️ {t('Edit', 'திருத்து')}
                              </Text>
                            </Pressable>
                            <Pressable
                              onPress={() => setConfirmToggleTarget(item)}
                              style={[styles.mobileActionBtn, styles.warnTint]}
                            >
                              <Text style={styles.mobileActionTxt}>
                                {item.is_active
                                  ? `⏸️ ${t('Deactivate', 'முடக்கு')}`
                                  : `▶️ ${t('Activate', 'செயல்படுத்து')}`}
                              </Text>
                            </Pressable>
                          </View>
                        </View>
                      )}
                    </Pressable>
                  );
                })}

                {/* Pagination */}
                <View style={styles.paginationBar}>
                  <Text style={styles.pageMetaText}>
                    {t(
                      `Page ${listData.page} of ${listData.total_pages} (${listData.filtered_count} teachers)`,
                      `பக்கம் ${listData.page} / ${listData.total_pages}`
                    )}
                  </Text>
                  <View style={styles.pageBtnsRow}>
                    <Pressable
                      disabled={listData.page <= 1}
                      onPress={() => setPage((p) => Math.max(1, p - 1))}
                      style={[
                        styles.pageBtn,
                        listData.page <= 1 && styles.pageBtnDisabled,
                      ]}
                    >
                      <Text style={styles.pageBtnText}>‹</Text>
                    </Pressable>
                    <View style={[styles.pageBtn, styles.pageBtnActive]}>
                      <Text style={styles.pageBtnActiveText}>{listData.page}</Text>
                    </View>
                    <Pressable
                      disabled={listData.page >= listData.total_pages}
                      onPress={() =>
                        setPage((p) => Math.min(listData.total_pages, p + 1))
                      }
                      style={[
                        styles.pageBtn,
                        listData.page >= listData.total_pages && styles.pageBtnDisabled,
                      ]}
                    >
                      <Text style={styles.pageBtnText}>›</Text>
                    </Pressable>
                  </View>
                </View>
              </>
            )}
          </View>
        </>
      ) : null}

      {/* =================================================================== */}
      {/* VIEW 2: ADD / EDIT TEACHER FORM (Reference Image 2)                 */}
      {/* =================================================================== */}
      {subView === 'form' ? (
        <View style={styles.formWrapperCard}>
          <View style={styles.breadcrumbBar}>
            <Pressable
              onPress={() => setSubView('list')}
              style={styles.backCircleBtn}
            >
              <Text style={styles.backArrowTxt}>←</Text>
            </Pressable>
            <View>
              <Text style={styles.formHeaderTitle}>
                {editingTeacherId
                  ? t('Edit Teacher Account', 'ஆசிரியர் கணக்கைத் திருத்து')
                  : t('Add New Teacher', 'புதிய ஆசிரியரைச் சேர்')}
              </Text>
              <Text style={styles.breadcrumbSub}>
                {t('Teachers Management', 'ஆசிரியர் மேலாண்மை')} ›{' '}
                {editingTeacherId ? t('Edit Teacher', 'திருத்து') : t('Add New Teacher', 'புதிய ஆசிரியர்')}
              </Text>
            </View>
          </View>

          <ImageBackground
            source={jungleBackdrop}
            style={styles.miniFormBanner}
            imageStyle={styles.bannerImg}
          >
            <View style={styles.miniFormBannerOverlay}>
              <Image source={dinoBuddy} style={styles.miniMascot} resizeMode="contain" />
              <View style={{ flex: 1 }}>
                <Text style={styles.miniBannerTitle}>
                  {editingTeacherId
                    ? t('Update Teacher Details', 'ஆசிரியர் விவரங்களைப் புதுப்பிக்கவும்')
                    : t('Create a New Teacher Account', 'புதிய ஆசிரியர் கணக்கை உருவாக்கவும்')}
                </Text>
                <Text style={styles.miniBannerSub}>
                  {t(
                    'Add teacher details, subject, eligible classes (1–12), and secure login credentials.',
                    'ஆசிரியர் விவரங்கள், பாடம், வகுப்புகள் மற்றும் பாதுகாப்பான உள்நுழைவைச் சேர்க்கவும்.'
                  )}
                </Text>
              </View>
            </View>
          </ImageBackground>

          {formError ? (
            <View style={styles.formErrorBox} accessibilityRole="alert">
              <Text style={styles.formErrorText}>⚠️ {formError}</Text>
            </View>
          ) : null}

          <View style={[styles.formGrid, isWide && styles.formGridRow]}>
            {/* Left Photo Upload & Teacher Dino Column */}
            <View style={[styles.formLeftCol, isWide && styles.formLeftColDesktop]}>
              <Pressable
                onPress={() => {
                  if (Platform.OS === 'web') fileInputRef.current?.click();
                }}
                style={styles.photoDropzone}
              >
                {fPhotoPreview ? (
                  <Image source={{ uri: fPhotoPreview }} style={styles.photoPreviewImg} />
                ) : (
                  <View style={styles.photoPlaceholder}>
                    <Text style={styles.photoPlaceholderIcon}>📷</Text>
                  </View>
                )}
              </Pressable>
              {Platform.OS === 'web' ? (
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  style={{ display: 'none' }}
                  onChange={(e) =>
                    handleWebFileSelect(e.target.files?.[0])
                  }
                />
              ) : null}
              <Text style={styles.photoTitle}>
                {t('Upload Profile Image', 'சுயவிவரப் படம் (விருப்பம்)')}
              </Text>
              <Text style={styles.photoHint}>JPG, PNG, WEBP (Max 2 MB)</Text>
              {fPhotoPreview ? (
                <Pressable
                  onPress={() => {
                    setFPhotoFile(null);
                    setFPhotoPreview(null);
                  }}
                >
                  <Text style={styles.removePhotoLink}>
                    {t('Remove selected image', 'படத்தை நீக்கு')}
                  </Text>
                </Pressable>
              ) : null}

              <Image
                source={dinoTeacherPointing}
                style={styles.formSideMascot}
                resizeMode="contain"
              />
            </View>

            {/* Right Fields Column */}
            <View style={styles.formRightCol}>
              <View style={[styles.twoFieldRow, isWide && styles.twoFieldRowDesktop]}>
                <View style={styles.fieldCol}>
                  <Text style={styles.inputLabel}>👤 {t('Full Name *', 'முழுப் பெயர் *')}</Text>
                  <TextInput
                    value={fFullName}
                    onChangeText={setFFullName}
                    placeholder={t("Enter teacher's full name", 'ஆசிரியரின் பெயர்')}
                    placeholderTextColor="#94A3B8"
                    style={styles.inputBox}
                  />
                </View>

                <View style={styles.fieldCol}>
                  <Text style={styles.inputLabel}>✉️ {t('Email Address *', 'மின்னஞ்சல் *')}</Text>
                  <TextInput
                    value={fEmail}
                    onChangeText={setFEmail}
                    autoCapitalize="none"
                    keyboardType="email-address"
                    placeholder="teacher@dinospeak.com"
                    placeholderTextColor="#94A3B8"
                    style={styles.inputBox}
                  />
                </View>
              </View>

              <View style={[styles.twoFieldRow, isWide && styles.twoFieldRowDesktop]}>
                <View style={styles.fieldCol}>
                  <Text style={styles.inputLabel}>🪪 {t('Unique Username *', 'பயனர்பெயர் *')}</Text>
                  <TextInput
                    value={fUsername}
                    onChangeText={setFUsername}
                    autoCapitalize="none"
                    placeholder="e.g., priya_eng"
                    placeholderTextColor="#94A3B8"
                    style={styles.inputBox}
                  />
                </View>

                <View style={styles.fieldCol}>
                  <Text style={styles.inputLabel}>📞 {t('Mobile Number *', 'கைபேசி எண் *')}</Text>
                  <TextInput
                    value={fPhone}
                    onChangeText={setFPhone}
                    keyboardType="phone-pad"
                    placeholder="Enter 10-digit mobile number"
                    placeholderTextColor="#94A3B8"
                    style={styles.inputBox}
                  />
                </View>
              </View>

              {!editingTeacherId ? (
                <>
                  <View style={[styles.twoFieldRow, isWide && styles.twoFieldRowDesktop]}>
                    <View style={styles.fieldCol}>
                      <Text style={styles.inputLabel}>
                        🔒 {t('Password *', 'கடவுச்சொல் *')}
                      </Text>
                      <View style={styles.pwInputShell}>
                        <TextInput
                          value={fPassword}
                          onChangeText={setFPassword}
                          secureTextEntry={!fShowPw}
                          placeholder={t('Min 8 chars (letters + numbers)', 'குறைந்தது 8 எழுத்துக்கள்')}
                          placeholderTextColor="#94A3B8"
                          style={styles.pwInputInner}
                        />
                        <Pressable onPress={() => setFShowPw((s) => !s)} style={{ padding: 6 }}>
                          <Text>{fShowPw ? '🙈' : '👁️'}</Text>
                        </Pressable>
                      </View>
                    </View>

                    <View style={styles.fieldCol}>
                      <Text style={styles.inputLabel}>
                        🔒 {t('Confirm Password *', 'கடவுச்சொல் உறுதிப்படுத்தல் *')}
                      </Text>
                      <TextInput
                        value={fConfirmPw}
                        onChangeText={setFConfirmPw}
                        secureTextEntry={!fShowPw}
                        placeholder={t('Re-enter password', 'கடவுச்சொல்லை மீண்டும் உள்ளிடவும்')}
                        placeholderTextColor="#94A3B8"
                        style={styles.inputBox}
                      />
                    </View>
                  </View>
                  <View style={styles.infoNoticePill}>
                    <Text style={styles.infoNoticeText}>
                      ℹ️{' '}
                      {t(
                        'Teachers log in directly using this Admin-managed password.',
                        'ஆசிரியர்கள் இந்த கடவுச்சொல்லைப் பயன்படுத்தி நேரடியாக உள்நுழைவார்கள்.'
                      )}
                    </Text>
                  </View>
                </>
              ) : null}

              {/* Subject Selection */}
              <Text style={styles.inputLabel}>📖 {t('Subject *', 'பாடம் *')}</Text>
              <View style={styles.chipsWrap}>
                {subjectsOptions.map((sub) => (
                  <Pressable
                    key={sub}
                    onPress={() => setFSubject(sub)}
                    style={[
                      styles.selectChip,
                      fSubject === sub && styles.selectChipActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.selectChipText,
                        fSubject === sub && styles.selectChipTextActive,
                      ]}
                    >
                      {sub}
                    </Text>
                  </Pressable>
                ))}
              </View>

              {/* Multiple Eligible Classes 1-12 */}
              <View style={styles.classesLabelRow}>
                <Text style={styles.inputLabel}>
                  🏫 {t('Eligible Classes (1–12, Multiple) *', 'தகுதியான வகுப்புகள் (1–12) *')}
                </Text>
                <Pressable onPress={() => setFClasses(ALL_CLASSES)}>
                  <Text style={styles.miniLink}>{t('Select All', 'அனைத்தும்')}</Text>
                </Pressable>
              </View>
              <View style={styles.chipsWrap}>
                {ALL_CLASSES.map((c) => {
                  const chosen = fClasses.includes(c);
                  return (
                    <Pressable
                      key={c}
                      onPress={() => toggleEligibleClass(c)}
                      style={[styles.classSelectChip, chosen && styles.selectChipActive]}
                    >
                      <Text
                        style={[
                          styles.selectChipText,
                          chosen && styles.selectChipTextActive,
                        ]}
                      >
                        Class {c}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              {/* Education Board & Language Preference */}
              <View style={[styles.twoFieldRow, isWide && styles.twoFieldRowDesktop]}>
                <View style={styles.fieldCol}>
                  <Text style={styles.inputLabel}>🎓 {t('Education Board *', 'கல்வி வாரியம் *')}</Text>
                  <View style={styles.chipsWrap}>
                    {boardsOptions.map((b) => (
                      <Pressable
                        key={b}
                        onPress={() => setFBoard(b)}
                        style={[styles.selectChip, fBoard === b && styles.selectChipActive]}
                      >
                        <Text
                          style={[
                            styles.selectChipText,
                            fBoard === b && styles.selectChipTextActive,
                          ]}
                        >
                          {b}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                </View>

                <View style={styles.fieldCol}>
                  <Text style={styles.inputLabel}>
                    🌐 {t('Language Preference *', 'மொழி விருப்பம் *')}
                  </Text>
                  <View style={styles.chipsWrap}>
                    {[
                      { k: 'en' as const, l: 'English' },
                      { k: 'ta' as const, l: 'தமிழ் (Tamil)' },
                    ].map((opt) => (
                      <Pressable
                        key={opt.k}
                        onPress={() => setFLang(opt.k)}
                        style={[styles.selectChip, fLang === opt.k && styles.selectChipActive]}
                      >
                        <Text
                          style={[
                            styles.selectChipText,
                            fLang === opt.k && styles.selectChipTextActive,
                          ]}
                        >
                          {opt.l}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                </View>
              </View>

              {/* Active Account Toggle */}
              <Text style={styles.inputLabel}>🛡️ {t('Account Status *', 'கணக்கு நிலை *')}</Text>
              <Pressable
                onPress={() => setFActive((v) => !v)}
                style={[
                  styles.activeTogglePill,
                  fActive ? styles.activeToggleOn : styles.activeToggleOff,
                ]}
              >
                <Text style={styles.activeToggleText}>
                  {fActive
                    ? `● ${t('Active (Teacher can log in)', 'செயலில் (உள்நுழையலாம்)')}`
                    : `○ ${t('Inactive (Login disabled)', 'முடக்கம் (உள்நுழைவு தடுக்கப்பட்டது)')}`}
                </Text>
              </Pressable>

              <View style={styles.formFooterBtns}>
                <Pressable onPress={() => setSubView('list')} style={styles.cancelBtn}>
                  <Text style={styles.cancelBtnText}>{t('Cancel', 'ரத்து செய்')}</Text>
                </Pressable>
                <Pressable
                  disabled={submittingForm}
                  onPress={() => void handleSubmitTeacherForm()}
                  style={styles.submitGreenBtn}
                >
                  {submittingForm ? (
                    <ActivityIndicator color="#FFFFFF" size="small" />
                  ) : (
                    <Text style={styles.submitGreenBtnText}>
                      {editingTeacherId
                        ? `💾 ${t('Save Changes', 'மாற்றங்களைச் சேமி')}`
                        : `👤＋ ${t('Create Teacher', 'ஆசிரியரை உருவாக்கு')}`}
                    </Text>
                  )}
                </Pressable>
              </View>
            </View>
          </View>
        </View>
      ) : null}

      {/* =================================================================== */}
      {/* VIEW 3: INDIVIDUAL TEACHER PROFILE (Reference Image 3)              */}
      {/* =================================================================== */}
      {subView === 'profile' ? (
        loadingProfile || !profileDetail ? (
          <View style={styles.centerBox}>
            <ActivityIndicator size="large" color="#16A34A" />
          </View>
        ) : (
          <View style={styles.profileRootStack}>
            <View style={styles.breadcrumbBar}>
              <Pressable onPress={() => setSubView('list')} style={styles.backCircleBtn}>
                <Text style={styles.backArrowTxt}>←</Text>
              </Pressable>
              <Text style={styles.breadcrumbSub}>
                {t('Teachers', 'ஆசிரியர்கள்')} › {profileDetail.teacher.teacher_code} ›{' '}
                {t('Teacher Profile & Management', 'ஆசிரியர் சுயவிவரம்')}
              </Text>
            </View>

            {/* Profile Header Banner Card */}
            <View style={styles.profileHeroCard}>
              <View style={[styles.profileHeroTop, isWide && styles.profileHeroTopRow]}>
                <View style={styles.profileAvatarGroup}>
                  {buildMediaUri(apiUrl, profileDetail.teacher.photo_url) ? (
                    <Image
                      source={{
                        uri: buildMediaUri(apiUrl, profileDetail.teacher.photo_url)!,
                      }}
                      style={styles.profileBigAvatar}
                    />
                  ) : (
                    <View style={styles.profileBigFallback}>
                      <Text style={styles.profileBigFallbackText}>
                        {initials(profileDetail.teacher.full_name)}
                      </Text>
                    </View>
                  )}
                  {Platform.OS === 'web' ? (
                    <>
                      <input
                        ref={profilePhotoInputRef}
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        style={{ display: 'none' }}
                        onChange={(e) =>
                          handleWebFileSelect(
                            e.target.files?.[0],
                            profileDetail.teacher.id
                          )
                        }
                      />
                      <Pressable
                        onPress={() => profilePhotoInputRef.current?.click()}
                        style={styles.cameraMiniBtn}
                      >
                        <Text style={{ fontSize: 12 }}>📷</Text>
                      </Pressable>
                    </>
                  ) : null}
                </View>

                <View style={styles.profileInfoMid}>
                  <Text style={styles.profileFullName}>
                    {profileDetail.teacher.full_name}
                  </Text>
                  <Text style={styles.profileMetaLine}>
                    ✉️ {profileDetail.teacher.email}
                  </Text>
                  <Text style={styles.profileMetaLine}>
                    📞 {profileDetail.teacher.phone_number || '—'} • 🪪 @
                    {profileDetail.teacher.username}
                  </Text>
                </View>

                <View style={styles.profileSpecsCol}>
                  <Text style={styles.profileMetaLine}>
                    🎓 {t('Subject:', 'பாடம்:')} {profileDetail.teacher.subject_specialty}
                  </Text>
                  <Text style={styles.profileMetaLine}>
                    📚 {t('Eligible Classes:', 'வகுப்புகள்:')}{' '}
                    {profileDetail.teacher.eligible_classes_label}
                  </Text>
                  <Text style={styles.profileMetaLine}>
                    📖 {t('Board:', 'வாரியம்:')} {profileDetail.teacher.board_preference}
                  </Text>
                </View>

                <View style={styles.profileActionsCol}>
                  <View
                    style={[
                      styles.statusPill,
                      profileDetail.teacher.is_active
                        ? styles.statusActive
                        : styles.statusInactive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusPillText,
                        profileDetail.teacher.is_active
                          ? styles.statusActiveText
                          : styles.statusInactiveText,
                      ]}
                    >
                      ●{' '}
                      {profileDetail.teacher.is_active
                        ? t('Active', 'செயலில்')
                        : t('Inactive', 'முடக்கம்')}
                    </Text>
                  </View>

                  <View style={styles.profileActionBtnsWrap}>
                    <Pressable
                      onPress={() => {
                        setAssignModalMode('create');
                        setAssignModalClass(null);
                        setAssignModalOpen(true);
                      }}
                      style={styles.solidGreenBtnSmall}
                    >
                      <Text style={styles.solidGreenBtnSmallTxt}>
                        📅 + {t('Assign Class', 'வகுப்பு ஒதுக்கு')}
                      </Text>
                    </Pressable>

                    <Pressable
                      onPress={() =>
                        openEditForm(profileDetail.teacher, profileDetail.bio)
                      }
                      style={styles.outlineGreenBtn}
                    >
                      <Text style={styles.outlineGreenBtnTxt}>
                        ✏️ {t('Edit Teacher', 'திருத்து')}
                      </Text>
                    </Pressable>

                    <Pressable
                      onPress={() => setConfirmToggleTarget(profileDetail.teacher)}
                      style={styles.outlineCoralBtn}
                    >
                      <Text style={styles.outlineCoralBtnTxt}>
                        {profileDetail.teacher.is_active
                          ? `⏸️ ${t('Deactivate', 'முடக்கு')}`
                          : `▶️ ${t('Activate', 'செயல்படுத்து')}`}
                      </Text>
                    </Pressable>

                    <Pressable
                      onPress={() => {
                        setResetPw1('');
                        setResetPw2('');
                        setResetError(null);
                        setResetModalTeacher(profileDetail.teacher);
                      }}
                      style={styles.outlineBlueBtn}
                    >
                      <Text style={styles.outlineBlueBtnTxt}>
                        🔑 {t('Reset Password', 'கடவுச்சொல் மீட்டமைப்பு')}
                      </Text>
                    </Pressable>

                    <Pressable
                      onPress={handleOpenTeacherLoginPortal}
                      style={styles.solidGreenBtnSmall}
                    >
                      <Text style={styles.solidGreenBtnSmallTxt}>
                        🎓 {t('Open Teacher Portal', 'ஆசிரியர் தளம்')}
                      </Text>
                    </Pressable>
                  </View>
                </View>
              </View>
            </View>

            {/* 6 Pastel Profile Statistics Cards (Real DB Stats Only) */}
            <View style={styles.kpiRow}>
              {[
                {
                  label: t('Assigned Classes', 'ஒதுக்கப்பட்ட வகுப்புகள்'),
                  val: String(profileDetail.stats.assigned_classes_count),
                  bg: '#ECFDF5',
                  border: '#86EFAC',
                },
                {
                  label: t("Today's Classes", 'இன்றைய வகுப்புகள்'),
                  val: String(profileDetail.stats.todays_classes_count ?? 0),
                  bg: '#FEF3C7',
                  border: '#FCD34D',
                },
                {
                  label: t('Upcoming Classes', 'வரவிருக்கும் வகுப்புகள்'),
                  val: String(profileDetail.stats.upcoming_classes_count ?? 0),
                  bg: '#E0F2FE',
                  border: '#7DD3FC',
                },
                {
                  label: t('Completed', 'முடிந்தவை'),
                  val: String(profileDetail.stats.completed_classes_count ?? profileDetail.stats.classes_conducted_count),
                  bg: '#D1FAE5',
                  border: '#6EE7B7',
                },
                {
                  label: t('Cancelled', 'ரத்து'),
                  val: String(profileDetail.stats.cancelled_classes_count ?? 0),
                  bg: '#FFE4E6',
                  border: '#FDA4AF',
                },
                {
                  label: t('Assigned Students', 'மாணவர்கள்'),
                  val: String(profileDetail.stats.total_students_count),
                  bg: '#F3E8FF',
                  border: '#D8B4FE',
                },
              ].map((st) => (
                <View
                  key={st.label}
                  style={[
                    styles.miniStatCard,
                    { backgroundColor: st.bg, borderColor: st.border },
                  ]}
                >
                  <Text style={styles.miniStatLabel}>{st.label}</Text>
                  <Text style={styles.miniStatValue}>{st.val}</Text>
                </View>
              ))}
            </View>

            {/* Profile Detail Tabs */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.profileTabsBar}
            >
              {(
                [
                  { id: 'assigned', label: t('Assigned Classes', 'ஒதுக்கப்பட்ட வகுப்புகள்') },
                  { id: 'students', label: t('Students', 'மாணவர்கள்') },
                  { id: 'attendance', label: t('Attendance', 'வருகைப் பதிவு') },
                  { id: 'details', label: t('Account Details', 'கணக்கு விவரம்') },
                  { id: 'activity', label: t('Recent Activity', 'சமீபத்திய செயல்பாடு') },
                ] as const
              ).map((tb) => (
                <Pressable
                  key={tb.id}
                  onPress={() => setProfileTab(tb.id)}
                  style={[
                    styles.profileTabBtn,
                    profileTab === tb.id && styles.profileTabBtnActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.profileTabText,
                      profileTab === tb.id && styles.profileTabTextActive,
                    ]}
                  >
                    {tb.label}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>

            {/* Tab Content Body */}
            <View style={styles.listCard}>
              {profileTab === 'details' ? (
                <View style={styles.detailsGrid}>
                  {[
                    [t('Teacher ID', 'ஆசிரியர் எண்'), profileDetail.teacher.teacher_code],
                    [t('Username', 'பயனர்பெயர்'), `@${profileDetail.teacher.username}`],
                    [t('Email Address', 'மின்னஞ்சல்'), profileDetail.teacher.email],
                    [
                      t('Mobile Number', 'கைபேசி எண்'),
                      profileDetail.teacher.phone_number || '—',
                    ],
                    [
                      t('Created On', 'உருவாக்கப்பட்ட தேதி'),
                      new Date(profileDetail.teacher.created_at).toLocaleDateString(),
                    ],
                    [
                      t('Account Status', 'கணக்கு நிலை'),
                      profileDetail.teacher.is_active ? 'Active' : 'Inactive',
                    ],
                    [
                      t('Password Management', 'கடவுச்சொல் நிர்வாகம்'),
                      t('Admin-Managed (Direct Login)', 'நிர்வாகியால் நிர்வகிக்கப்பட்டது'),
                    ],
                    [
                      t('Last Login', 'கடைசி உள்நுழைவு'),
                      profileDetail.teacher.last_login_at
                        ? new Date(profileDetail.teacher.last_login_at).toLocaleString()
                        : t('Never logged in yet', 'இன்னும் உள்நுழையவில்லை'),
                    ],
                  ].map(([k, v]) => (
                    <View key={k} style={styles.detailChip}>
                      <Text style={styles.detailChipKey}>{k}</Text>
                      <Text style={styles.detailChipVal}>{v}</Text>
                    </View>
                  ))}
                </View>
              ) : profileTab === 'activity' ? (
                profileDetail.recent_activity.length === 0 ? (
                  <Text style={styles.emptyDesc}>
                    {t('No audit activity logged yet.', 'செயல்பாட்டுப் பதிவுகள் இன்னும் இல்லை.')}
                  </Text>
                ) : (
                  profileDetail.recent_activity.map((ev) => (
                    <View key={ev.id} style={styles.auditRow}>
                      <Text style={styles.auditBadge}>{ev.action.toUpperCase()}</Text>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.auditDetail}>{ev.detail}</Text>
                        <Text style={styles.auditMeta}>
                          By {ev.admin_username} •{' '}
                          {new Date(ev.created_at).toLocaleString()}
                        </Text>
                      </View>
                    </View>
                  ))
                )
              ) : profileTab === 'assigned' && profileDetail.assigned_classes.length > 0 ? (
                <View style={{ gap: 10 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                    <Text style={{ fontSize: 14, fontWeight: '900', color: '#064E3B' }}>
                      📚 {t('Assigned Classes', 'ஒதுக்கப்பட்ட வகுப்புகள்')} ({profileDetail.assigned_classes.length})
                    </Text>
                    <Pressable
                      onPress={() => {
                        setAssignModalMode('create');
                        setAssignModalClass(null);
                        setAssignModalOpen(true);
                      }}
                      style={styles.solidGreenBtnSmall}
                    >
                      <Text style={styles.solidGreenBtnSmallTxt}>
                        + {t('Assign New Class', 'புதிய வகுப்பு ஒதுக்கு')}
                      </Text>
                    </Pressable>
                  </View>
                  {profileDetail.assigned_classes.map((cls) => {
                    const locked = ['completed', 'ended', 'cancelled'].includes((cls.status || '').toLowerCase());
                    return (
                      <View key={cls.id} style={styles.auditRow}>
                        <Text style={styles.auditBadge}>{cls.class_label}</Text>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.auditDetail}>
                            {cls.subject} — {cls.chapter ? `${cls.chapter}: ` : ''}{cls.topic || cls.title}
                          </Text>
                          <Text style={styles.auditMeta}>
                            {cls.display_status || cls.status} {!cls.is_published ? `(${t('Draft', 'வரைவு')})` : ''} • {cls.scheduled_date_ist || '—'} {cls.start_time_ist ? `${cls.start_time_ist}–${cls.end_time_ist || ''}` : ''} • {cls.duration_minutes || 45}m • {cls.board}
                          </Text>
                        </View>
                        {!locked ? (
                          <View style={{ flexDirection: 'row', gap: 6 }}>
                            <Pressable
                              onPress={() => {
                                setAssignModalMode('edit');
                                setAssignModalClass(cls);
                                setAssignModalOpen(true);
                              }}
                              style={styles.outlineGreenBtn}
                            >
                              <Text style={styles.outlineGreenBtnTxt}>✏️</Text>
                            </Pressable>
                            <Pressable
                              onPress={() => {
                                setAssignModalMode('reschedule');
                                setAssignModalClass(cls);
                                setAssignModalOpen(true);
                              }}
                              style={styles.outlineBlueBtn}
                            >
                              <Text style={styles.outlineBlueBtnTxt}>🔄</Text>
                            </Pressable>
                          </View>
                        ) : null}
                      </View>
                    );
                  })}
                </View>
              ) : (
                <View style={styles.emptyState}>
                  <Text style={styles.emptyIcon}>📋</Text>
                  <Text style={styles.emptyHeading}>
                    {profileTab === 'assigned'
                      ? t('No classes assigned yet', 'வகுப்புகள் இன்னும் ஒதுக்கப்படவில்லை')
                      : profileTab === 'students'
                        ? t('No assigned students yet', 'மாணவர்கள் இன்னும் ஒதுக்கப்படவில்லை')
                        : t('Attendance data not available yet', 'வருகைப் பதிவு இன்னும் இல்லை')}
                  </Text>
                  <Text style={styles.emptyDesc}>
                    {t(
                      'Class eligibility is saved; actual class allotment and attendance tracking will be linked in Step 4.',
                      'வகுப்புத் தகுதி சேமிக்கப்பட்டது; உண்மையான வகுப்பு ஒதுக்கீடு Step 4-இல் இணைக்கப்படும்.'
                    )}
                  </Text>
                </View>
              )}
            </View>
          </View>
        )
      ) : null}

      {/* =================================================================== */}
      {/* CONFIRMATION MODAL: ACTIVATE / DEACTIVATE TEACHER                   */}
      {/* =================================================================== */}
      <Modal
        visible={Boolean(confirmToggleTarget)}
        transparent
        animationType="fade"
        onRequestClose={() => setConfirmToggleTarget(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>
              {confirmToggleTarget?.is_active
                ? `⚠️ ${t('Deactivate Teacher Account?', 'ஆசிரியர் கணக்கை முடக்கவா?')}`
                : `✅ ${t('Activate Teacher Account?', 'ஆசிரியர் கணக்கைச் செயல்படுத்தவா?')}`}
            </Text>
            <Text style={styles.modalDesc}>
              {confirmToggleTarget?.is_active
                ? t(
                    `Deactivating ${confirmToggleTarget?.full_name} preserves all records while immediately revoking Teacher Portal access.`,
                    `${confirmToggleTarget?.full_name} அவர்களின் தரவு பாதுகாக்கப்படும்; ஆனால் ஆசிரியர் உள்நுழைவு நிறுத்தப்படும்.`
                  )
                : t(
                    `Activating ${confirmToggleTarget?.full_name} allows them to sign in to the Teacher Portal again.`,
                    `${confirmToggleTarget?.full_name} மீண்டும் ஆசிரியர் தளத்தில் உள்நுழையலாம்.`
                  )}
            </Text>
            <View style={styles.modalBtns}>
              <Pressable
                onPress={() => setConfirmToggleTarget(null)}
                style={styles.cancelBtn}
              >
                <Text style={styles.cancelBtnText}>{t('Cancel', 'ரத்து')}</Text>
              </Pressable>
              <Pressable
                disabled={togglingBusy}
                onPress={() => void confirmToggleStatus()}
                style={[
                  styles.submitGreenBtn,
                  confirmToggleTarget?.is_active && { backgroundColor: '#DC2626' },
                ]}
              >
                <Text style={styles.submitGreenBtnText}>
                  {togglingBusy
                    ? t('Updating...', 'செயல்படுகிறது...')
                    : confirmToggleTarget?.is_active
                      ? t('Confirm Deactivate', 'முடக்கவும்')
                      : t('Confirm Activate', 'செயல்படுத்தவும்')}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* =================================================================== */}
      {/* SECURE RESET PASSWORD MODAL                                         */}
      {/* =================================================================== */}
      <Modal
        visible={Boolean(resetModalTeacher)}
        transparent
        animationType="fade"
        onRequestClose={() => setResetModalTeacher(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>
              🔑 {t('Reset Teacher Password', 'கடவுச்சொல்லை மீட்டமைக்கவும்')}
            </Text>
            <Text style={styles.modalDesc}>
              {t(
                `Set a new password for ${resetModalTeacher?.full_name}. All active Teacher Portal sessions will be revoked immediately.`,
                `${resetModalTeacher?.full_name} அவர்களுக்குப் புதிய கடவுச்சொல்லை அமைக்கவும். பழைய அமர்வுகள் உடனே நீக்கப்படும்.`
              )}
            </Text>

            <Text style={styles.inputLabel}>🔒 {t('New Password', 'புதிய கடவுச்சொல்')}</Text>
            <View style={[styles.pwInputShell, { marginBottom: 10 }]}>
              <TextInput
                value={resetPw1}
                onChangeText={setResetPw1}
                secureTextEntry={!resetShowPw}
                placeholder={t('New password (8+ chars, letters + numbers)', 'புதிய கடவுச்சொல் (8+ எழுத்துக்கள்)')}
                placeholderTextColor="#94A3B8"
                style={styles.pwInputInner}
              />
              <Pressable onPress={() => setResetShowPw((s) => !s)} style={{ padding: 6 }}>
                <Text>{resetShowPw ? '🙈' : '👁️'}</Text>
              </Pressable>
            </View>
            <Text style={styles.inputLabel}>🔒 {t('Confirm New Password', 'கடவுச்சொல் உறுதிப்படுத்தல்')}</Text>
            <TextInput
              value={resetPw2}
              onChangeText={setResetPw2}
              secureTextEntry={!resetShowPw}
              placeholder={t('Confirm new password', 'கடவுச்சொல் உறுதிப்படுத்தல்')}
              placeholderTextColor="#94A3B8"
              style={[styles.inputBox, { marginBottom: 10 }]}
            />

            {resetError ? <Text style={styles.formErrorText}>{resetError}</Text> : null}

            <View style={[styles.modalBtns, { marginTop: 8 }]}>
              <Pressable
                onPress={() => setResetModalTeacher(null)}
                style={styles.cancelBtn}
              >
                <Text style={styles.cancelBtnText}>{t('Cancel', 'ரத்து')}</Text>
              </Pressable>
              <Pressable
                disabled={resetBusy}
                onPress={() => void handleConfirmResetPassword()}
                style={styles.submitGreenBtn}
              >
                <Text style={styles.submitGreenBtnText}>
                  {resetBusy ? t('Saving...', 'சேமிக்கிறது...') : t('Save New Password', 'புதிய கடவுச்சொல்லை சேமி')}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <DinoAdminAssignClassModal
        visible={assignModalOpen}
        mode={assignModalMode}
        apiUrl={apiUrl}
        authToken={authToken}
        teachers={profileDetail?.teacher ? [profileDetail.teacher] : []}
        lockedTeacher={profileDetail?.teacher ?? null}
        initialClass={assignModalClass}
        availableSubjects={listData?.available_subjects}
        availableBoards={listData?.available_boards}
        onClose={() => setAssignModalOpen(false)}
        onSessionExpired={onSessionExpired}
        onSuccess={(_saved, msg) => {
          setAssignModalOpen(false);
          setBannerSuccess(msg);
          if (profileDetail?.teacher?.id) {
            void openTeacherProfile(profileDetail.teacher.id);
          }
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  rootStack: {
    gap: 14,
  },
  successBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#DCFCE7',
    borderColor: '#22C55E',
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
  },
  successText: {
    color: '#166534',
    fontSize: 13.5,
    fontWeight: '800',
    flex: 1,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FEE2E2',
    borderColor: '#EF4444',
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
  },
  errorText: {
    color: '#B91C1C',
    fontSize: 13.5,
    fontWeight: '800',
    flex: 1,
  },
  dismissX: {
    fontSize: 16,
    fontWeight: '900',
    color: '#475569',
    paddingHorizontal: 6,
  },
  bannerCard: {
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: '#86EFAC',
  },
  bannerImg: {
    opacity: 0.9,
  },
  bannerOverlay: {
    backgroundColor: 'rgba(236, 253, 245, 0.84)',
    paddingHorizontal: 18,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  bannerTextCol: {
    flex: 1,
    gap: 4,
  },
  bannerTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: '#064E3B',
  },
  bannerSub: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#1E293B',
  },
  bannerMascot: {
    width: 82,
    height: 82,
  },
  kpiRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  kpiCard: {
    flex: 1,
    borderRadius: 16,
    borderWidth: 1.5,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  kpiIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiIconTxt: {
    fontSize: 18,
  },
  kpiLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },
  kpiValue: {
    fontSize: 22,
    fontWeight: '900',
    color: '#0F172A',
  },
  toolbarCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 14,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    gap: 10,
  },
  toolbarTopRow: {
    flexDirection: 'column',
    gap: 10,
  },
  toolbarTopRowDesktop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 42,
    gap: 8,
  },
  searchIcon: {
    fontSize: 15,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: '#0F172A',
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : {}),
  },
  addBtn: {
    backgroundColor: '#16A34A',
    borderRadius: 12,
    paddingHorizontal: 18,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '900',
  },
  filtersRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  scrollFiltersRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingBottom: 2,
  },
  filterGroupLabel: {
    fontSize: 12,
    fontWeight: '800',
    color: '#475569',
  },
  filterPill: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: radii.pill,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  filterPillActive: {
    backgroundColor: '#16A34A',
    borderColor: '#15803D',
  },
  filterPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },
  filterPillTextActive: {
    color: '#FFFFFF',
  },
  listCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 14,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
  },
  centerBox: {
    paddingVertical: 44,
    alignItems: 'center',
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 30,
    gap: 6,
  },
  emptyIcon: {
    fontSize: 34,
  },
  emptyHeading: {
    fontSize: 16,
    fontWeight: '900',
    color: '#0F172A',
  },
  emptyDesc: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748B',
    textAlign: 'center',
    maxWidth: 420,
  },
  tableHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 10,
    backgroundColor: '#ECFDF5',
    borderRadius: 12,
    marginBottom: 6,
  },
  th: {
    fontSize: 12.5,
    fontWeight: '900',
    color: '#065F46',
  },
  teacherRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 11,
    paddingHorizontal: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    gap: 8,
  },
  teacherRowMobile: {
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    marginBottom: 10,
    padding: 12,
    backgroundColor: '#F8FAFC',
  },
  tdCode: {
    fontSize: 12.5,
    fontWeight: '900',
    color: '#065F46',
  },
  tdNameWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  rowAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: '#22C55E',
  },
  rowAvatarFallback: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#16A34A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowAvatarText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '900',
  },
  tdName: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
  },
  tdSub: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#64748B',
  },
  tdText: {
    fontSize: 13,
    color: '#334155',
    fontWeight: '600',
  },
  subjectChip: {
    backgroundColor: '#E0F2FE',
    borderRadius: radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 3,
    alignSelf: 'flex-start',
  },
  subjectChipText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#0369A1',
  },
  classChipText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#1E293B',
  },
  statusPill: {
    borderRadius: radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
    alignSelf: 'flex-start',
  },
  statusActive: {
    backgroundColor: '#DCFCE7',
  },
  statusInactive: {
    backgroundColor: '#FEE2E2',
  },
  statusPillText: {
    fontSize: 11.5,
    fontWeight: '900',
  },
  statusActiveText: {
    color: '#15803D',
  },
  statusInactiveText: {
    color: '#DC2626',
  },
  actionsCol: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 6,
  },
  actionIconBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#E0F2FE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  warnTint: {
    backgroundColor: '#FEF3C7',
  },
  okTint: {
    backgroundColor: '#DCFCE7',
  },
  mobileCardStack: {
    flex: 1,
    gap: 8,
  },
  mobileCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  mobileMetaLine: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#475569',
  },
  mobileActionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  mobileActionBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: '#E0F2FE',
  },
  mobileActionTxt: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0F172A',
  },
  paginationBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  pageMetaText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#64748B',
  },
  pageBtnsRow: {
    flexDirection: 'row',
    gap: 6,
  },
  pageBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pageBtnDisabled: {
    opacity: 0.45,
  },
  pageBtnActive: {
    backgroundColor: '#16A34A',
  },
  pageBtnText: {
    fontSize: 15,
    fontWeight: '900',
    color: '#334155',
  },
  pageBtnActiveText: {
    fontSize: 13.5,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  formWrapperCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    gap: 14,
  },
  breadcrumbBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  backCircleBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#86EFAC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  backArrowTxt: {
    fontSize: 18,
    fontWeight: '900',
    color: '#065F46',
  },
  formHeaderTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: '#064E3B',
  },
  breadcrumbSub: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#64748B',
  },
  miniFormBanner: {
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#86EFAC',
  },
  miniFormBannerOverlay: {
    backgroundColor: 'rgba(236, 253, 245, 0.88)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
  },
  miniMascot: {
    width: 58,
    height: 58,
  },
  miniBannerTitle: {
    fontSize: 17,
    fontWeight: '900',
    color: '#064E3B',
  },
  miniBannerSub: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#334155',
  },
  formErrorBox: {
    backgroundColor: '#FEE2E2',
    borderColor: '#EF4444',
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
  },
  formErrorText: {
    color: '#B91C1C',
    fontSize: 13,
    fontWeight: '800',
  },
  formGrid: {
    flexDirection: 'column',
    gap: 16,
  },
  formGridRow: {
    flexDirection: 'row',
  },
  formLeftCol: {
    backgroundColor: '#F0FDF4',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#BBF7D0',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  formLeftColDesktop: {
    width: 245,
  },
  photoDropzone: {
    width: 112,
    height: 112,
    borderRadius: 56,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: '#16A34A',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  photoPreviewImg: {
    width: '100%',
    height: '100%',
  },
  photoPlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoPlaceholderIcon: {
    fontSize: 30,
  },
  photoTitle: {
    fontSize: 13.5,
    fontWeight: '900',
    color: '#064E3B',
  },
  photoHint: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#64748B',
  },
  removePhotoLink: {
    fontSize: 12,
    fontWeight: '800',
    color: '#DC2626',
  },
  formSideMascot: {
    width: 145,
    height: 165,
    marginTop: 8,
  },
  formRightCol: {
    flex: 1,
    gap: 10,
  },
  twoFieldRow: {
    flexDirection: 'column',
    gap: 10,
  },
  twoFieldRowDesktop: {
    flexDirection: 'row',
    gap: 12,
  },
  fieldCol: {
    flex: 1,
  },
  inputLabel: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#1E293B',
    marginBottom: 4,
  },
  inputBox: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 42,
    fontSize: 14,
    color: '#0F172A',
  },
  pwInputShell: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingLeft: 12,
    paddingRight: 6,
    height: 42,
  },
  pwInputInner: {
    flex: 1,
    fontSize: 14,
    color: '#0F172A',
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : {}),
  },
  infoNoticePill: {
    backgroundColor: '#EFF6FF',
    borderColor: '#BFDBFE',
    borderWidth: 1,
    borderRadius: 10,
    padding: 8,
  },
  infoNoticeText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1E40AF',
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 4,
  },
  selectChip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: radii.pill,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  classSelectChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  selectChipActive: {
    backgroundColor: '#16A34A',
    borderColor: '#15803D',
  },
  selectChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },
  selectChipTextActive: {
    color: '#FFFFFF',
  },
  classesLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  miniLink: {
    fontSize: 12,
    fontWeight: '800',
    color: '#15803D',
  },
  activeTogglePill: {
    alignSelf: 'flex-start',
    borderRadius: radii.pill,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderWidth: 1.5,
  },
  activeToggleOn: {
    backgroundColor: '#DCFCE7',
    borderColor: '#22C55E',
  },
  activeToggleOff: {
    backgroundColor: '#FEE2E2',
    borderColor: '#EF4444',
  },
  activeToggleText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
  },
  formFooterBtns: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 8,
  },
  cancelBtn: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  cancelBtnText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#475569',
  },
  submitGreenBtn: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: '#16A34A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitGreenBtnText: {
    fontSize: 14,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  profileRootStack: {
    gap: 12,
  },
  profileHeroCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1.5,
    borderColor: '#BBF7D0',
  },
  profileHeroTop: {
    flexDirection: 'column',
    gap: 14,
  },
  profileHeroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  profileAvatarGroup: {
    position: 'relative',
    alignSelf: 'flex-start',
  },
  profileBigAvatar: {
    width: 82,
    height: 82,
    borderRadius: 41,
    borderWidth: 2.5,
    borderColor: '#16A34A',
  },
  profileBigFallback: {
    width: 82,
    height: 82,
    borderRadius: 41,
    backgroundColor: '#16A34A',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2.5,
    borderColor: '#BBF7D0',
  },
  profileBigFallbackText: {
    fontSize: 28,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  cameraMiniBtn: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#16A34A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileInfoMid: {
    flex: 1,
    gap: 3,
  },
  profileFullName: {
    fontSize: 20,
    fontWeight: '900',
    color: '#0F172A',
  },
  profileMetaLine: {
    fontSize: 13,
    fontWeight: '600',
    color: '#475569',
  },
  profileSpecsCol: {
    flex: 1,
    gap: 4,
  },
  profileActionsCol: {
    gap: 8,
    alignItems: 'flex-start',
  },
  profileActionBtnsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  outlineGreenBtn: {
    borderWidth: 1.5,
    borderColor: '#16A34A',
    backgroundColor: '#F0FDF4',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  outlineGreenBtnTxt: {
    fontSize: 12,
    fontWeight: '800',
    color: '#15803D',
  },
  outlineCoralBtn: {
    borderWidth: 1.5,
    borderColor: '#EA580C',
    backgroundColor: '#FFF7ED',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  outlineCoralBtnTxt: {
    fontSize: 12,
    fontWeight: '800',
    color: '#C2410C',
  },
  outlineBlueBtn: {
    borderWidth: 1.5,
    borderColor: '#0284C7',
    backgroundColor: '#F0F9FF',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  outlineBlueBtnTxt: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0369A1',
  },
  solidGreenBtnSmall: {
    backgroundColor: '#16A34A',
    borderRadius: 10,
    paddingHorizontal: 11,
    paddingVertical: 7,
  },
  solidGreenBtnSmallTxt: {
    fontSize: 12,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  miniStatCard: {
    flex: 1,
    minWidth: 145,
    borderRadius: 14,
    borderWidth: 1.5,
    padding: 12,
  },
  miniStatLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },
  miniStatValue: {
    fontSize: 21,
    fontWeight: '900',
    color: '#0F172A',
    marginTop: 2,
  },
  profileTabsBar: {
    flexDirection: 'row',
    gap: 8,
    paddingVertical: 2,
  },
  profileTabBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radii.pill,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  profileTabBtnActive: {
    backgroundColor: '#16A34A',
    borderColor: '#15803D',
  },
  profileTabText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#475569',
  },
  profileTabTextActive: {
    color: '#FFFFFF',
  },
  detailsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  detailChip: {
    minWidth: 190,
    flex: 1,
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  detailChipKey: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#64748B',
  },
  detailChipVal: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#0F172A',
    marginTop: 2,
  },
  auditRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  auditBadge: {
    backgroundColor: '#DCFCE7',
    color: '#15803D',
    fontSize: 11,
    fontWeight: '900',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
  },
  auditDetail: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#0F172A',
  },
  auditMeta: {
    fontSize: 11.5,
    color: '#64748B',
    marginTop: 2,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 18,
  },
  modalCard: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 20,
    borderWidth: 2,
    borderColor: '#86EFAC',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: '#0F172A',
    marginBottom: 8,
  },
  modalDesc: {
    fontSize: 13.5,
    color: '#475569',
    lineHeight: 20,
    marginBottom: 14,
  },
  modalBtns: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
  },
});
