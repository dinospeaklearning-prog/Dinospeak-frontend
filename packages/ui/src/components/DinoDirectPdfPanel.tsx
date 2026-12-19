/// <reference path="../assets.d.ts" />
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import dinoBuddy from '../assets/dino-buddy.webp';
import { useResponsive } from '../hooks/useResponsive';
import { useLanguage } from '../theme/LanguageContext';
import { cardShadow, colors, radii, spacing, typography } from '../theme/tokens';
import {
  fetchAuthenticatedPdfBlobUrl,
  openAuthenticatedPdf,
  revokeBlobUrl,
} from '../utils/pdfDownload';
import { DinoBadge } from './DinoBadge';
import { DinoButton } from './DinoButton';
import { DinoBody, DinoHeading, DinoLabel } from './DinoText';
import { DinoTextInput } from './DinoTextInput';

export interface DinoDirectPdfPanelProps {
  apiUrl: string;
  authToken: string;
  onSessionExpired: () => void;
  focusSection?: 'all' | 'upload' | 'manage';
}

interface SubjectItem {
  id: number;
  class_level: number;
  name: string;
  education_board?: string;
  description: string | null;
}

interface ChapterItem {
  id: number;
  subject_id: number;
  chapter_number: number;
  title: string;
}

export interface DirectPdfItem {
  id: number;
  class_level: number;
  education_board: string;
  subject_id: number;
  subject_name: string;
  chapter_id: number;
  chapter_number: number;
  chapter_title: string;
  title: string;
  language: 'english' | 'tamil' | 'bilingual';
  description: string | null;
  original_filename: string;
  file_size_bytes: number;
  page_count: number;
  status: 'draft' | 'published' | 'unpublished';
  is_published: boolean;
  uploaded_by: string;
  created_at: string;
  updated_at: string;
  published_at: string | null;
}

interface DropdownOption {
  value: string;
  label: string;
  sublabel?: string;
}

const ALL_CLASS_LEVELS = Array.from({ length: 12 }, (_, idx) => idx + 1);
const BOARDS = ['Tamil Nadu State Board', 'CBSE', 'ICSE'] as const;
const LANGUAGES = [
  { key: 'english', en: 'English', ta: 'ஆங்கிலம்' },
  { key: 'tamil', en: 'Tamil', ta: 'தமிழ்' },
  { key: 'bilingual', en: 'Both – English and Tamil', ta: 'இரண்டும் – ஆங்கிலம் & தமிழ்' },
] as const;

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function formatDateShort(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString(undefined, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function languageLabel(
  lang: string | undefined,
  t: (en: string, ta: string) => string
): string {
  if (lang === 'tamil') return t('Tamil', 'தமிழ்');
  if (lang === 'bilingual') return t('English + Tamil', 'ஆங்கிலம் + தமிழ்');
  return t('English', 'ஆங்கிலம்');
}

function DirectDropdownField({
  label,
  required = true,
  icon,
  valueLabel,
  placeholder,
  options,
  selectedValue,
  onSelect,
  actionFooter,
  disabled = false,
}: {
  label: string;
  required?: boolean;
  icon: string;
  valueLabel: string;
  placeholder: string;
  options: DropdownOption[];
  selectedValue: string;
  onSelect: (value: string) => void;
  actionFooter?: React.ReactNode;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);

  return (
    <View style={styles.fieldGroup}>
      <Text style={styles.fieldLabel}>
        {label}
        {required ? <Text style={styles.requiredStar}> *</Text> : null}
      </Text>
      <Pressable
        accessibilityRole="button"
        disabled={disabled}
        onPress={() => setOpen(true)}
        style={({ pressed }) => [
          styles.dropdownTrigger,
          open && styles.dropdownTriggerActive,
          disabled && styles.dropdownDisabled,
          pressed && { opacity: 0.9 },
        ]}
      >
        <View style={styles.dropdownLeft}>
          <Text style={styles.dropdownIcon}>{icon}</Text>
          <Text
            numberOfLines={1}
            style={[
              styles.dropdownValueText,
              !valueLabel && styles.dropdownPlaceholderText,
            ]}
          >
            {valueLabel || placeholder}
          </Text>
        </View>
        <Text style={styles.dropdownChevron}>▾</Text>
      </Pressable>

      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}
      >
        <Pressable
          style={styles.pickerBackdrop}
          onPress={() => setOpen(false)}
        >
          <Pressable
            style={styles.pickerCard}
            onPress={(e) => e.stopPropagation()}
          >
            <View style={styles.pickerHeader}>
              <DinoHeading variant="h3" color="#065F46">
                {icon} {label}
              </DinoHeading>
              <Pressable
                accessibilityRole="button"
                onPress={() => setOpen(false)}
                style={styles.pickerCloseBtn}
              >
                <Text style={styles.pickerCloseText}>✕</Text>
              </Pressable>
            </View>
            <ScrollView style={styles.pickerScroll}>
              <View style={styles.pickerOptionsList}>
                {options.length === 0 ? (
                  <View style={styles.pickerEmpty}>
                    <DinoBody muted>No options available yet.</DinoBody>
                  </View>
                ) : (
                  options.map((opt) => {
                    const active = opt.value === selectedValue;
                    return (
                      <Pressable
                        key={opt.value}
                        accessibilityRole="button"
                        onPress={() => {
                          onSelect(opt.value);
                          setOpen(false);
                        }}
                        style={({ pressed }) => [
                          styles.pickerOptionRow,
                          active && styles.pickerOptionRowActive,
                          pressed && { opacity: 0.85 },
                        ]}
                      >
                        <View style={styles.flexShrink}>
                          <Text
                            style={[
                              styles.pickerOptionText,
                              active && styles.pickerOptionTextActive,
                            ]}
                          >
                            {opt.label}
                          </Text>
                          {opt.sublabel ? (
                            <Text style={styles.pickerOptionSub}>
                              {opt.sublabel}
                            </Text>
                          ) : null}
                        </View>
                        {active ? <Text style={styles.pickerCheck}>✓</Text> : null}
                      </Pressable>
                    );
                  })
                )}
              </View>
            </ScrollView>
            {actionFooter ? (
              <View style={styles.pickerFooter}>{actionFooter}</View>
            ) : null}
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

export function DinoDirectPdfPanel({
  apiUrl,
  authToken,
  onSessionExpired,
  focusSection = 'all',
}: DinoDirectPdfPanelProps) {
  const { width } = useResponsive();
  const { t } = useLanguage();
  const isTwoColumn = width >= 720;
  const isDesktopTable = width >= 960;

  // Upload Form Fields
  const [selectedClass, setSelectedClass] = useState<number>(10);
  const [educationBoard, setEducationBoard] = useState<string>(
    'Tamil Nadu State Board'
  );
  const [subjects, setSubjects] = useState<SubjectItem[]>([]);
  const [selectedSubjectId, setSelectedSubjectId] = useState<number | null>(
    null
  );
  const [chapters, setChapters] = useState<ChapterItem[]>([]);
  const [selectedChapterId, setSelectedChapterId] = useState<number | null>(
    null
  );
  const [materialTitle, setMaterialTitle] = useState('');
  const [language, setLanguage] = useState<'english' | 'tamil' | 'bilingual'>(
    'english'
  );
  const [description, setDescription] = useState('');

  // Add Subject / Add Chapter helpers
  const [showAddSubjectForm, setShowAddSubjectForm] = useState(false);
  const [newSubjectName, setNewSubjectName] = useState('');
  const [showAddChapterForm, setShowAddChapterForm] = useState(false);
  const [newChapterNum, setNewChapterNum] = useState('1');
  const [newChapterTitle, setNewChapterTitle] = useState('');

  // File Selection, Inspection & Staged Upload Progress
  const [selectedWebFile, setSelectedWebFile] = useState<File | null>(null);
  const [localPdfPageCount, setLocalPdfPageCount] = useState<number | null>(null);
  const [localPdfValid, setLocalPdfValid] = useState(false);
  const [uploadStageStatus, setUploadStageStatus] = useState<
    'idle' | 'validating' | 'ready' | 'uploading' | 'uploaded' | 'error'
  >('idle');
  const [uploadedDraftPdf, setUploadedDraftPdf] = useState<DirectPdfItem | null>(
    null
  );
  const [dragOver, setDragOver] = useState(false);
  const [fileInputKey, setFileInputKey] = useState(0);
  const hiddenFileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);

  // Saved Direct PDFs Library & Filters
  const [directPdfs, setDirectPdfs] = useState<DirectPdfItem[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [filterClass, setFilterClass] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<
    'all' | 'draft' | 'published' | 'unpublished'
  >('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Replace PDF File State
  const replaceFileInputRef = useRef<HTMLInputElement | null>(null);
  const [replaceTargetId, setReplaceTargetId] = useState<number | null>(null);

  // Action & Feedback Banners
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Multi-Page Viewer Modal (Server PNG pages or local Blob pre-upload preview)
  const viewerSessionRef = useRef(0);
  const [viewer, setViewer] = useState<{
    open: boolean;
    directPdfId: number | null;
    title: string;
    subtitle: string;
    currentPage: number;
    totalPages: number;
    zoomPercent: number;
    fullscreen: boolean;
    loadingPages: boolean;
    pageUrls: Record<number, string>;
    localPdfBlobUrl: string | null;
    error: string | null;
  } | null>(null);

  // Edit Details Modal State
  const [editModalItem, setEditModalItem] = useState<DirectPdfItem | null>(
    null
  );
  const [editClass, setEditClass] = useState<number>(10);
  const [editBoard, setEditBoard] = useState<string>('Tamil Nadu State Board');
  const [editSubjects, setEditSubjects] = useState<SubjectItem[]>([]);
  const [editSubjectId, setEditSubjectId] = useState<number | null>(null);
  const [editChapters, setEditChapters] = useState<ChapterItem[]>([]);
  const [editChapterId, setEditChapterId] = useState<number | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editLanguage, setEditLanguage] = useState<
    'english' | 'tamil' | 'bilingual'
  >('english');
  const [editDescription, setEditDescription] = useState('');

  // Delete Confirmation Modal
  const [deleteTarget, setDeleteTarget] = useState<DirectPdfItem | null>(null);

  const authHeaders = useCallback(
    () => ({ Authorization: `Bearer ${authToken}` }),
    [authToken]
  );

  const handleApiError = useCallback(
    async (res: Response, fallback: string) => {
      if (res.status === 401) {
        onSessionExpired();
        return;
      }
      const body = await res.json().catch(() => null);
      setErrorMessage(body?.error?.message || body?.detail || fallback);
    },
    [onSessionExpired]
  );

  const loadSubjects = useCallback(
    async (classLevel: number, board: string) => {
      const qs = new URLSearchParams({
        class_level: String(classLevel),
        education_board: board,
        seed_defaults: 'true',
      });
      const res = await fetch(`${apiUrl}/admin/subjects?${qs.toString()}`, {
        headers: authHeaders(),
      });
      if (!res.ok) {
        await handleApiError(res, 'Failed to load subjects.');
        return;
      }
      const list = (await res.json()) as SubjectItem[];
      setSubjects(list);
      setSelectedSubjectId((prev) =>
        list.some((s) => s.id === prev) ? prev : list[0]?.id ?? null
      );
    },
    [apiUrl, authHeaders, handleApiError]
  );

  const loadChapters = useCallback(
    async (subjectId: number | null) => {
      if (subjectId === null) {
        setChapters([]);
        setSelectedChapterId(null);
        return;
      }
      const res = await fetch(
        `${apiUrl}/admin/chapters?subject_id=${subjectId}`,
        { headers: authHeaders() }
      );
      if (!res.ok) {
        await handleApiError(res, 'Failed to load chapters.');
        return;
      }
      const list = (await res.json()) as ChapterItem[];
      setChapters(list);
      setSelectedChapterId((prev) =>
        list.some((c) => c.id === prev) ? prev : list[0]?.id ?? null
      );
      const nextNum =
        list.length > 0
          ? Math.max(...list.map((c) => c.chapter_number)) + 1
          : 1;
      setNewChapterNum(String(nextNum));
    },
    [apiUrl, authHeaders, handleApiError]
  );

  const loadDirectPdfs = useCallback(async () => {
    setLoadingList(true);
    try {
      const res = await fetch(`${apiUrl}/admin/direct-pdfs`, {
        headers: authHeaders(),
      });
      if (!res.ok) {
        await handleApiError(res, 'Failed to load Direct PDF library.');
        return;
      }
      const items = (await res.json()) as DirectPdfItem[];
      setDirectPdfs(items);
    } finally {
      setLoadingList(false);
    }
  }, [apiUrl, authHeaders, handleApiError]);

  useEffect(() => {
    void loadSubjects(selectedClass, educationBoard);
  }, [selectedClass, educationBoard, loadSubjects]);

  useEffect(() => {
    void loadChapters(selectedSubjectId);
  }, [selectedSubjectId, loadChapters]);

  useEffect(() => {
    void loadDirectPdfs();
  }, [loadDirectPdfs]);

  // Edit Modal dependent subject/chapter loading
  useEffect(() => {
    if (!editModalItem) return;
    let cancelled = false;
    async function fetchEditSubjects() {
      const qs = new URLSearchParams({
        class_level: String(editClass),
        education_board: editBoard,
        seed_defaults: 'true',
      });
      const res = await fetch(`${apiUrl}/admin/subjects?${qs.toString()}`, {
        headers: authHeaders(),
      });
      if (!res.ok || cancelled) return;
      const list = (await res.json()) as SubjectItem[];
      if (cancelled) return;
      setEditSubjects(list);
      setEditSubjectId((prev) =>
        list.some((s) => s.id === prev) ? prev : list[0]?.id ?? null
      );
    }
    void fetchEditSubjects();
    return () => {
      cancelled = true;
    };
  }, [editModalItem, editClass, editBoard, apiUrl, authHeaders]);

  useEffect(() => {
    if (!editModalItem || editSubjectId === null) {
      setEditChapters([]);
      return;
    }
    let cancelled = false;
    async function fetchEditChapters() {
      const res = await fetch(
        `${apiUrl}/admin/chapters?subject_id=${editSubjectId}`,
        { headers: authHeaders() }
      );
      if (!res.ok || cancelled) return;
      const list = (await res.json()) as ChapterItem[];
      if (cancelled) return;
      setEditChapters(list);
      setEditChapterId((prev) =>
        list.some((c) => c.id === prev) ? prev : list[0]?.id ?? null
      );
    }
    void fetchEditChapters();
    return () => {
      cancelled = true;
    };
  }, [editModalItem, editSubjectId, apiUrl, authHeaders]);

  const revokeViewerResources = useCallback(
    (
      pageUrls: Record<number, string> | undefined,
      localPdfBlobUrl: string | null | undefined
    ) => {
      if (pageUrls) {
        Object.values(pageUrls).forEach((u) => revokeBlobUrl(u));
      }
      if (localPdfBlobUrl) {
        revokeBlobUrl(localPdfBlobUrl);
      }
    },
    []
  );

  const closeViewer = useCallback(() => {
    viewerSessionRef.current += 1;
    setViewer((prev) => {
      if (prev) {
        revokeViewerResources(prev.pageUrls, prev.localPdfBlobUrl);
      }
      return null;
    });
  }, [revokeViewerResources]);

  useEffect(() => {
    return () => {
      viewerSessionRef.current += 1;
    };
  }, []);

  function validatePickedPdf(file: File | null): boolean {
    if (!file) return false;
    if (!file.name.toLowerCase().endsWith('.pdf')) {
      setErrorMessage(
        t(
          'Please select a valid PDF (.pdf) file.',
          'சரியான PDF (.pdf) கோப்பைத் தேர்ந்தெடுக்கவும்.'
        )
      );
      return false;
    }
    if (file.size <= 0) {
      setErrorMessage(
        t('Selected PDF file is empty.', 'தேர்ந்தெடுத்த PDF கோப்பு காலியாக உள்ளது.')
      );
      return false;
    }
    if (file.size > 25 * 1024 * 1024) {
      setErrorMessage(
        t(
          'Selected PDF exceeds the 25 MB limit.',
          'தேர்ந்தெடுத்த PDF 25 MB வரம்பை மீறுகிறது.'
        )
      );
      return false;
    }
    return true;
  }

  async function handleSelectedPdfFile(file: File | null) {
    setErrorMessage(null);
    setStatusMessage(null);
    setUploadedDraftPdf(null);
    setUploadProgress(null);
    setLocalPdfPageCount(null);
    setLocalPdfValid(false);
    if (!validatePickedPdf(file)) {
      setSelectedWebFile(null);
      setUploadStageStatus('error');
      return;
    }
    if (!file) return;
    setSelectedWebFile(file);
    if (!materialTitle.trim()) {
      setMaterialTitle(
        file.name.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' ').trim()
      );
    }

    setUploadStageStatus('validating');
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch(`${apiUrl}/admin/direct-pdfs/inspect-pdf`, {
        method: 'POST',
        headers: authHeaders(),
        body: fd,
      });
      if (res.status === 401) {
        onSessionExpired();
        return;
      }
      const info = await res.json().catch(() => null);
      if (!res.ok || !info?.valid) {
        setLocalPdfValid(false);
        setUploadStageStatus('error');
        setErrorMessage(
          info?.detail ||
            t(
              'Selected file could not be validated as a PDF.',
              'தேர்ந்தெடுத்த கோப்பு சரியான PDF அல்ல.'
            )
        );
        return;
      }
      setLocalPdfPageCount(Number(info.page_count || 1));
      setLocalPdfValid(true);
      setUploadStageStatus('ready');
    } catch {
      setLocalPdfValid(false);
      setUploadStageStatus('error');
      setErrorMessage(
        t(
          'Could not validate the selected PDF. Check backend connection.',
          'PDF சரிபார்க்க முடியவில்லை.'
        )
      );
    }
  }

  async function handleCreateSubject() {
    setErrorMessage(null);
    setStatusMessage(null);
    if (newSubjectName.trim().length < 2) {
      setErrorMessage(
        t('Enter a valid subject name.', 'சரியான பாடப் பெயரை உள்ளிடவும்.')
      );
      return;
    }
    setBusyAction('create-subject');
    try {
      const res = await fetch(`${apiUrl}/admin/subjects`, {
        method: 'POST',
        headers: { ...authHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify({
          class_level: selectedClass,
          education_board: educationBoard,
          name: newSubjectName.trim(),
        }),
      });
      if (!res.ok) {
        await handleApiError(res, 'Could not add subject.');
        return;
      }
      const created = (await res.json()) as SubjectItem;
      setNewSubjectName('');
      setShowAddSubjectForm(false);
      setStatusMessage(`Added Subject "${created.name}".`);
      await loadSubjects(selectedClass, educationBoard);
      setSelectedSubjectId(created.id);
    } finally {
      setBusyAction(null);
    }
  }

  async function handleCreateChapter() {
    setErrorMessage(null);
    setStatusMessage(null);
    if (selectedSubjectId === null) {
      setErrorMessage(
        t('Select a Subject first.', 'முதலில் பாடத்தைத் தேர்ந்தெடுக்கவும்.')
      );
      return;
    }
    const chNum = Number.parseInt(newChapterNum, 10);
    if (!Number.isFinite(chNum) || chNum < 1) {
      setErrorMessage(
        t('Enter a valid chapter number.', 'சரியான அத்தியாய எண்ணை உள்ளிடவும்.')
      );
      return;
    }
    if (newChapterTitle.trim().length < 2) {
      setErrorMessage(
        t('Enter a valid chapter title.', 'அத்தியாயப் பெயரை உள்ளிடவும்.')
      );
      return;
    }
    setBusyAction('create-chapter');
    try {
      const res = await fetch(`${apiUrl}/admin/chapters`, {
        method: 'POST',
        headers: { ...authHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject_id: selectedSubjectId,
          chapter_number: chNum,
          title: newChapterTitle.trim(),
        }),
      });
      if (!res.ok) {
        await handleApiError(res, 'Could not add chapter.');
        return;
      }
      const created = (await res.json()) as ChapterItem;
      setNewChapterTitle('');
      setShowAddChapterForm(false);
      setStatusMessage(
        `Added Chapter ${created.chapter_number}: "${created.title}".`
      );
      await loadChapters(selectedSubjectId);
      setSelectedChapterId(created.id);
    } finally {
      setBusyAction(null);
    }
  }

  async function handleUploadDirectPdf(publishImmediately: boolean) {
    if (busyAction !== null) return;
    setErrorMessage(null);
    setStatusMessage(null);

    if (selectedSubjectId === null || selectedChapterId === null) {
      setErrorMessage(
        t(
          'Select Class, Education Board, Subject, and Chapter first.',
          'வகுப்பு, வாரியம், பாடம் மற்றும் அத்தியாயத்தைத் தேர்ந்தெடுக்கவும்.'
        )
      );
      return;
    }
    if (materialTitle.trim().length < 2) {
      setErrorMessage(
        t(
          'Enter a Material Title (at least 2 characters).',
          'குறைந்தது 2 எழுத்துகள் கொண்ட தலைப்பை உள்ளிடவும்.'
        )
      );
      return;
    }
    if (!selectedWebFile || !localPdfValid) {
      setErrorMessage(
        t(
          'Please select and validate a valid PDF file first.',
          'முதலில் சரியான PDF கோப்பைத் தேர்ந்தெடுத்துச் சரிபார்க்கவும்.'
        )
      );
      return;
    }

    setBusyAction(publishImmediately ? 'publish-upload' : 'draft-upload');
    setUploadStageStatus('uploading');
    setUploadProgress(10);

    try {
      const formData = new FormData();
      formData.append('class_level', String(selectedClass));
      formData.append('education_board', educationBoard);
      formData.append('subject_id', String(selectedSubjectId));
      formData.append('chapter_id', String(selectedChapterId));
      formData.append('title', materialTitle.trim());
      formData.append('language', language);
      if (description.trim()) {
        formData.append('description', description.trim());
      }
      formData.append('publish_immediately', publishImmediately ? 'true' : 'false');
      formData.append('file', selectedWebFile);

      const uploadRes = await new Promise<{ status: number; body: any }>(
        (resolve, reject) => {
          if (Platform.OS === 'web' && typeof XMLHttpRequest !== 'undefined') {
            const xhr = new XMLHttpRequest();
            xhr.open('POST', `${apiUrl}/admin/direct-pdfs/upload`, true);
            xhr.setRequestHeader('Authorization', `Bearer ${authToken}`);
            xhr.upload.onprogress = (evt) => {
              if (evt.lengthComputable && evt.total > 0) {
                setUploadProgress(
                  Math.min(95, Math.max(12, Math.round((evt.loaded / evt.total) * 95)))
                );
              }
            };
            xhr.onload = () => {
              let parsed: any = null;
              try {
                parsed = JSON.parse(xhr.responseText);
              } catch {
                parsed = null;
              }
              resolve({ status: xhr.status, body: parsed });
            };
            xhr.onerror = () =>
              reject(new Error('Network error while uploading Direct PDF.'));
            xhr.send(formData);
          } else {
            fetch(`${apiUrl}/admin/direct-pdfs/upload`, {
              method: 'POST',
              headers: authHeaders(),
              body: formData,
            })
              .then(async (res) => ({
                status: res.status,
                body: await res.json().catch(() => null),
              }))
              .then(resolve)
              .catch(reject);
          }
        }
      );

      if (uploadRes.status === 401) {
        onSessionExpired();
        return;
      }
      if (uploadRes.status < 200 || uploadRes.status >= 300) {
        setErrorMessage(
          uploadRes.body?.error?.message ||
            uploadRes.body?.detail ||
            t('Direct PDF upload failed.', 'PDF பதிவேற்றம் தோல்வியடைந்தது.')
        );
        return;
      }

      const created = uploadRes.body as DirectPdfItem;
      setUploadProgress(100);
      setUploadStageStatus('uploaded');
      setLocalPdfPageCount(created.page_count);
      setLocalPdfValid(true);

      if (publishImmediately) {
        setSelectedWebFile(null);
        setUploadedDraftPdf(null);
        setLocalPdfPageCount(null);
        setLocalPdfValid(false);
        setUploadStageStatus('idle');
        setMaterialTitle('');
        setDescription('');
        setFileInputKey((k) => k + 1);
        setStatusMessage(
          t(
            `Published "${created.title}" (${created.page_count} pages) for Class ${created.class_level} (${created.education_board}) students.`,
            `"${created.title}" (${created.page_count} பக்கங்கள்) வகுப்பு ${created.class_level} மாணவர்களுக்கு வெளியிடப்பட்டது.`
          )
        );
      } else {
        setUploadedDraftPdf(created);
        setStatusMessage(
          t(
            `Uploaded & saved "${created.title}" (${created.page_count} pages) as Draft. Preview PDF or click Publish now.`,
            `"${created.title}" (${created.page_count} பக்கங்கள்) வரைவாகச் சேமிக்கப்பட்டது. முன்னோட்டம் பார்த்து வெளியிடலாம்.`
          )
        );
      }
      await loadDirectPdfs();
    } catch (err) {
      setUploadStageStatus('error');
      setErrorMessage(
        err instanceof Error ? err.message : 'Direct PDF upload failed.'
      );
    } finally {
      setBusyAction(null);
    }
  }

  async function handlePublishStagedDraft() {
    if (!uploadedDraftPdf || busyAction !== null) return;
    setErrorMessage(null);
    setStatusMessage(null);
    setBusyAction('publish-staged');
    try {
      const res = await fetch(
        `${apiUrl}/admin/direct-pdfs/${uploadedDraftPdf.id}/publish`,
        {
          method: 'POST',
          headers: { ...authHeaders(), 'Content-Type': 'application/json' },
          body: JSON.stringify({ publish: true }),
        }
      );
      if (!res.ok) {
        await handleApiError(res, 'Could not publish uploaded PDF.');
        return;
      }
      const updated = (await res.json()) as DirectPdfItem;
      setDirectPdfs((prev) =>
        prev.map((row) => (row.id === updated.id ? updated : row))
      );
      setSelectedWebFile(null);
      setUploadedDraftPdf(null);
      setLocalPdfPageCount(null);
      setLocalPdfValid(false);
      setUploadProgress(null);
      setUploadStageStatus('idle');
      setMaterialTitle('');
      setDescription('');
      setFileInputKey((k) => k + 1);
      setStatusMessage(
        t(
          `Published "${updated.title}" (${updated.page_count} pages) for Class ${updated.class_level} (${updated.education_board}) students!`,
          `"${updated.title}" (${updated.page_count} பக்கங்கள்) வகுப்பு ${updated.class_level} மாணவர்களுக்கு வெளியிடப்பட்டது!`
        )
      );
    } finally {
      setBusyAction(null);
    }
  }

  function handleResetForm() {
    setSelectedWebFile(null);
    setUploadedDraftPdf(null);
    setLocalPdfPageCount(null);
    setLocalPdfValid(false);
    setUploadProgress(null);
    setUploadStageStatus('idle');
    setMaterialTitle('');
    setDescription('');
    setFileInputKey((k) => k + 1);
    setErrorMessage(null);
    setStatusMessage(null);
  }

  function handlePreviewFormPdf() {
    if (uploadedDraftPdf) {
      void openServerDirectPdfPreview(uploadedDraftPdf);
      return;
    }
    handlePreviewSelectedLocalPdf();
  }

  function handlePreviewSelectedLocalPdf() {
    if (!selectedWebFile) return;
    if (Platform.OS === 'web' && typeof URL !== 'undefined') {
      const localUrl = URL.createObjectURL(selectedWebFile);
      viewerSessionRef.current += 1;
      setViewer((prev) => {
        if (prev) revokeViewerResources(prev.pageUrls, prev.localPdfBlobUrl);
        return {
          open: true,
          directPdfId: null,
          title: materialTitle.trim() || selectedWebFile.name,
          subtitle: `${formatBytes(selectedWebFile.size)} • ${localPdfPageCount ?? '?'} ${t('Pages', 'பக்கங்கள்')} • ${t(
            'Pre-Upload PDF Preview',
            'பதிவேற்றத்திற்கு முன் முன்னோட்டம்'
          )}`,
          currentPage: 1,
          totalPages: localPdfPageCount ?? 1,
          zoomPercent: 100,
          fullscreen: false,
          loadingPages: false,
          pageUrls: {},
          localPdfBlobUrl: localUrl,
          error: null,
        };
      });
    }
  }

  async function openServerDirectPdfPreview(item: DirectPdfItem) {
    setErrorMessage(null);
    const activeRun = viewerSessionRef.current + 1;
    viewerSessionRef.current = activeRun;

    try {
      const res = await fetch(
        `${apiUrl}/admin/direct-pdfs/${item.id}/viewer-info`,
        { headers: authHeaders() }
      );
      if (res.status === 401) {
        onSessionExpired();
        return;
      }
      const info = await res.json().catch(() => null);
      if (!res.ok || !info) {
        setErrorMessage(
          info?.detail ||
            t('Could not preview Direct PDF.', 'PDF முன்னோட்டத்தைத் திறக்க முடியவில்லை.')
        );
        return;
      }
      const totalPages = Math.max(1, info.page_count || 1);
      setViewer((prev) => {
        if (prev) revokeViewerResources(prev.pageUrls, prev.localPdfBlobUrl);
        return {
          open: true,
          directPdfId: item.id,
          title: item.title,
          subtitle: `Class ${item.class_level} • ${item.education_board} • ${item.subject_name} • Ch. ${item.chapter_number}: ${item.chapter_title}`,
          currentPage: 1,
          totalPages,
          zoomPercent: 100,
          fullscreen: false,
          loadingPages: true,
          pageUrls: {},
          localPdfBlobUrl: null,
          error: null,
        };
      });

      const loadPage = async (pageNum: number) => {
        if (viewerSessionRef.current !== activeRun) return;
        const pageUrl = `${apiUrl}/admin/direct-pdfs/${item.id}/viewer-page/${pageNum}`;
        const fetched = await fetchAuthenticatedPdfBlobUrl(pageUrl, authToken);
        if (viewerSessionRef.current !== activeRun) {
          if (fetched.blobUrl) revokeBlobUrl(fetched.blobUrl);
          return;
        }
        if (fetched.ok && fetched.blobUrl) {
          const safeBlobUrl = fetched.blobUrl;
          setViewer((prev) =>
            prev
              ? { ...prev, pageUrls: { ...prev.pageUrls, [pageNum]: safeBlobUrl } }
              : prev
          );
        } else if (!fetched.ok && pageNum === 1) {
          setViewer((prev) =>
            prev
              ? {
                  ...prev,
                  loadingPages: false,
                  error: fetched.message || 'Could not load PDF page.',
                }
              : prev
          );
        }
      };

      await loadPage(1);
      for (let start = 2; start <= totalPages; start += 3) {
        if (viewerSessionRef.current !== activeRun) return;
        const batch: Promise<void>[] = [];
        for (let p = start; p < start + 3 && p <= totalPages; p += 1) {
          batch.push(loadPage(p));
        }
        await Promise.all(batch);
      }
      if (viewerSessionRef.current === activeRun) {
        setViewer((prev) => (prev ? { ...prev, loadingPages: false } : prev));
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Could not load PDF preview.'
      );
    }
  }

  async function handleTogglePublish(item: DirectPdfItem, publish: boolean) {
    if (busyAction !== null) return;
    setErrorMessage(null);
    setStatusMessage(null);
    setBusyAction(`pub-${item.id}`);
    try {
      const res = await fetch(`${apiUrl}/admin/direct-pdfs/${item.id}/publish`, {
        method: 'POST',
        headers: { ...authHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ publish }),
      });
      if (!res.ok) {
        await handleApiError(res, 'Could not update publish status.');
        return;
      }
      const updated = (await res.json()) as DirectPdfItem;
      setDirectPdfs((prev) =>
        prev.map((row) => (row.id === updated.id ? updated : row))
      );
      setStatusMessage(
        publish
          ? t(
              `"${updated.title}" is now Published for Class ${updated.class_level} students.`,
              `"${updated.title}" வகுப்பு ${updated.class_level} மாணவர்களுக்கு வெளியிடப்பட்டது.`
            )
          : t(
              `"${updated.title}" has been Unpublished and hidden from students.`,
              `"${updated.title}" வெளியீடு நிறுத்தப்பட்டது.`
            )
      );
    } finally {
      setBusyAction(null);
    }
  }

  function openEditModal(item: DirectPdfItem) {
    setErrorMessage(null);
    setEditModalItem(item);
    setEditClass(item.class_level);
    setEditBoard(item.education_board);
    setEditSubjectId(item.subject_id);
    setEditChapterId(item.chapter_id);
    setEditTitle(item.title);
    setEditLanguage(item.language);
    setEditDescription(item.description || '');
  }

  async function handleSaveEdit() {
    if (!editModalItem || busyAction !== null) return;
    if (editTitle.trim().length < 2) {
      setErrorMessage(
        t('Material title must be at least 2 characters.', 'தலைப்பு குறைந்தது 2 எழுத்துகள் இருக்க வேண்டும்.')
      );
      return;
    }
    if (!editSubjectId || !editChapterId) {
      setErrorMessage(
        t('Select a valid Subject and Chapter.', 'சரியான பாடம் மற்றும் அத்தியாயத்தைத் தேர்ந்தெடுக்கவும்.')
      );
      return;
    }
    setBusyAction(`edit-${editModalItem.id}`);
    setErrorMessage(null);
    try {
      const res = await fetch(
        `${apiUrl}/admin/direct-pdfs/${editModalItem.id}`,
        {
          method: 'PATCH',
          headers: { ...authHeaders(), 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: editTitle.trim(),
            class_level: editClass,
            education_board: editBoard,
            subject_id: editSubjectId,
            chapter_id: editChapterId,
            language: editLanguage,
            description: editDescription.trim() || '',
          }),
        }
      );
      if (!res.ok) {
        await handleApiError(res, 'Could not save metadata changes.');
        return;
      }
      const updated = (await res.json()) as DirectPdfItem;
      setDirectPdfs((prev) =>
        prev.map((row) => (row.id === updated.id ? updated : row))
      );
      setEditModalItem(null);
      setStatusMessage(
        t(`Updated details for "${updated.title}".`, `"${updated.title}" விவரங்கள் புதுப்பிக்கப்பட்டன.`)
      );
    } finally {
      setBusyAction(null);
    }
  }

  async function handleReplaceExistingPdf(targetId: number, file: File | null) {
    if (!file || busyAction !== null) return;
    setErrorMessage(null);
    setStatusMessage(null);
    if (!validatePickedPdf(file)) return;

    setBusyAction(`replace-${targetId}`);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch(
        `${apiUrl}/admin/direct-pdfs/${targetId}/replace-file`,
        {
          method: 'POST',
          headers: authHeaders(),
          body: formData,
        }
      );
      if (!res.ok) {
        await handleApiError(res, 'Could not replace PDF file.');
        return;
      }
      const updated = (await res.json()) as DirectPdfItem;
      setDirectPdfs((prev) =>
        prev.map((row) => (row.id === updated.id ? updated : row))
      );
      setStatusMessage(
        t(
          `Replaced PDF for "${updated.title}" (${updated.original_filename}, ${updated.page_count} pages).`,
          `"${updated.title}" க்கான PDF கோப்பு மாற்றப்பட்டது (${updated.page_count} பக்கங்கள்).`
        )
      );
    } finally {
      setBusyAction(null);
      setReplaceTargetId(null);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget || busyAction !== null) return;
    setErrorMessage(null);
    setStatusMessage(null);
    setBusyAction(`delete-${deleteTarget.id}`);
    try {
      const res = await fetch(
        `${apiUrl}/admin/direct-pdfs/${deleteTarget.id}`,
        {
          method: 'DELETE',
          headers: authHeaders(),
        }
      );
      if (!res.ok) {
        await handleApiError(res, 'Could not delete Direct PDF.');
        return;
      }
      const removedTitle = deleteTarget.title;
      setDirectPdfs((prev) => prev.filter((row) => row.id !== deleteTarget.id));
      setDeleteTarget(null);
      setStatusMessage(
        t(
          `Deleted Direct PDF "${removedTitle}". Existing AI Smart Notes were not affected.`,
          `"${removedTitle}" Direct PDF நீக்கப்பட்டது.`
        )
      );
    } finally {
      setBusyAction(null);
    }
  }

  const activeSubject = subjects.find((s) => s.id === selectedSubjectId);
  const activeChapter = chapters.find((c) => c.id === selectedChapterId);

  const editActiveSubject = editSubjects.find((s) => s.id === editSubjectId);
  const editActiveChapter = editChapters.find((c) => c.id === editChapterId);

  const filteredDirectPdfs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return directPdfs.filter((item) => {
      if (filterClass !== 'all' && String(item.class_level) !== filterClass) {
        return false;
      }
      if (filterStatus !== 'all' && item.status !== filterStatus) {
        return false;
      }
      if (q) {
        const hay = `${item.title} ${item.subject_name} ${item.chapter_title} ${item.original_filename} ${item.education_board}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [directPdfs, filterClass, filterStatus, searchQuery]);

  const draftCount = directPdfs.filter((d) => d.status === 'draft').length;
  const publishedCount = directPdfs.filter((d) => d.is_published).length;
  const unpublishedCount = directPdfs.filter(
    (d) => d.status === 'unpublished'
  ).length;

  return (
    <View style={styles.container}>
      {errorMessage ? (
        <View style={styles.errorBanner} accessibilityRole="alert">
          <DinoLabel color={colors.error}>⚠️ {errorMessage}</DinoLabel>
        </View>
      ) : null}
      {statusMessage ? (
        <View style={styles.successBanner}>
          <DinoLabel color={colors.dinoGreenDark}>✅ {statusMessage}</DinoLabel>
        </View>
      ) : null}

      {/* Hidden input for Replace PDF action on existing Direct PDF rows */}
      {Platform.OS === 'web' ? (
        <input
          ref={(el) => {
            replaceFileInputRef.current = el;
          }}
          type="file"
          accept="application/pdf,.pdf"
          aria-label="Replace Direct PDF file"
          style={{ display: 'none' }}
          onChange={(event) => {
            const file = event.target.files?.[0] ?? null;
            const targetId = replaceTargetId;
            event.target.value = '';
            if (targetId !== null && file) {
              void handleReplaceExistingPdf(targetId, file);
            }
          }}
        />
      ) : null}

      {/* =====================================================================
          DIRECT PDF UPLOAD FORM (ALWAYS VISIBLE ABOVE DIRECT PDFS LIBRARY)
         ===================================================================== */}
      {(() => {
        const requiredFieldsComplete =
          selectedSubjectId !== null &&
          selectedChapterId !== null &&
          materialTitle.trim().length >= 2;
        const canSaveDraft =
          busyAction === null &&
          Boolean(selectedWebFile) &&
          localPdfValid &&
          requiredFieldsComplete &&
          uploadedDraftPdf === null;
        const canPublish =
          busyAction === null &&
          requiredFieldsComplete &&
          uploadedDraftPdf !== null;
        const canPreview =
          busyAction === null &&
          (Boolean(uploadedDraftPdf) || (Boolean(selectedWebFile) && localPdfValid));
        const activeFileName =
          uploadedDraftPdf?.original_filename || selectedWebFile?.name || '';
        const activeFileBytes =
          uploadedDraftPdf?.file_size_bytes ?? selectedWebFile?.size ?? 0;
        const activePageCount =
          uploadedDraftPdf?.page_count ?? localPdfPageCount;

        return (
        <View style={styles.shellCard}>
          <View style={styles.headerRow}>
            <View style={styles.titleWrap}>
              <View style={styles.iconBadge}>
                <Text style={styles.iconText}>📄</Text>
              </View>
              <View style={styles.flexShrink}>
                <DinoHeading variant="h1" color="#064E3B">
                  {t('Direct PDF Upload & Publishing', 'நேரடி PDF பதிவேற்றம் & வெளியீடு')}
                </DinoHeading>
                <DinoBody muted>
                  {t(
                    'Publish your own PDF study materials directly to students — exact original pages preserved with zero AI usage.',
                    'உங்கள் சொந்த PDF பாடக்குறிப்புகளை நேரடியாக வெளியிடுங்கள் — AI இல்லாமல் அசல் பக்கங்கள் அப்படியே பாதுகாக்கப்படும்.'
                  )}
                </DinoBody>
              </View>
            </View>
            <View style={styles.rightBadgeGroup}>
              <View style={styles.zeroAiPill}>
                <Text style={styles.zeroAiPillText}>
                  ⚡ {t('Zero AI • Lossless PDF', 'AI இல்லை • அசல் PDF')}
                </Text>
              </View>
              <Image
                source={dinoBuddy}
                style={styles.dinoImg}
                resizeMode="contain"
              />
            </View>
          </View>

          <View style={[styles.formGrid, isTwoColumn && styles.formGridTwoCol]}>
            <View style={isTwoColumn ? styles.gridColHalf : styles.gridColFull}>
              <DirectDropdownField
                label={t('Class', 'வகுப்பு')}
                icon="🎓"
                valueLabel={t(`Class ${selectedClass}`, `வகுப்பு ${selectedClass}`)}
                placeholder={t('Select Class', 'வகுப்பைத் தேர்ந்தெடு')}
                selectedValue={String(selectedClass)}
                options={ALL_CLASS_LEVELS.map((cls) => ({
                  value: String(cls),
                  label: t(`Class ${cls}`, `வகுப்பு ${cls}`),
                }))}
                onSelect={(val) => setSelectedClass(Number(val))}
              />
            </View>

            <View style={isTwoColumn ? styles.gridColHalf : styles.gridColFull}>
              <DirectDropdownField
                label={t('Education Board', 'கல்வி வாரியம்')}
                icon="🏛️"
                valueLabel={educationBoard}
                placeholder={t('Select Board', 'வாரியத்தைத் தேர்ந்தெடு')}
                selectedValue={educationBoard}
                options={BOARDS.map((b) => ({ value: b, label: b }))}
                onSelect={(val) => setEducationBoard(val)}
              />
            </View>

            <View style={isTwoColumn ? styles.gridColHalf : styles.gridColFull}>
              <DirectDropdownField
                label={t('Subject', 'பாடம்')}
                icon="📚"
                valueLabel={activeSubject?.name ?? ''}
                placeholder={t('Select Subject', 'பாடத்தைத் தேர்ந்தெடு')}
                selectedValue={
                  selectedSubjectId !== null ? String(selectedSubjectId) : ''
                }
                options={subjects.map((s) => ({
                  value: String(s.id),
                  label: s.name,
                  sublabel: s.education_board || educationBoard,
                }))}
                onSelect={(val) => setSelectedSubjectId(Number(val))}
                actionFooter={
                  <DinoButton
                    label={t('+ Add New Subject', '+ புதிய பாடம் சேர்')}
                    variant="secondary"
                    onPress={() => setShowAddSubjectForm((v) => !v)}
                  />
                }
              />
              <Pressable
                accessibilityRole="button"
                onPress={() => setShowAddSubjectForm((v) => !v)}
                style={styles.inlineLinkRow}
              >
                <Text style={styles.inlineActionText}>
                  {showAddSubjectForm
                    ? t('✕ Close Add Subject', '✕ மூடு')
                    : t('+ Add New Subject', '+ புதிய பாடம் சேர்')}
                </Text>
              </Pressable>
            </View>

            <View style={isTwoColumn ? styles.gridColHalf : styles.gridColFull}>
              <DirectDropdownField
                label={t('Chapter', 'அத்தியாயம்')}
                icon="📖"
                valueLabel={
                  activeChapter
                    ? `Ch. ${activeChapter.chapter_number} – ${activeChapter.title}`
                    : ''
                }
                placeholder={t('Select Chapter', 'அத்தியாயத்தைத் தேர்ந்தெடு')}
                selectedValue={
                  selectedChapterId !== null ? String(selectedChapterId) : ''
                }
                options={chapters.map((c) => ({
                  value: String(c.id),
                  label: c.title,
                  sublabel: `Chapter ${c.chapter_number}`,
                }))}
                onSelect={(val) => setSelectedChapterId(Number(val))}
                actionFooter={
                  <DinoButton
                    label={t('+ Add New Chapter', '+ புதிய அத்தியாயம் சேர்')}
                    variant="secondary"
                    onPress={() => setShowAddChapterForm((v) => !v)}
                  />
                }
              />
              <Pressable
                accessibilityRole="button"
                onPress={() => setShowAddChapterForm((v) => !v)}
                style={styles.inlineLinkRow}
              >
                <Text style={styles.inlineActionText}>
                  {showAddChapterForm
                    ? t('✕ Close Add Chapter', '✕ மூடு')
                    : t('+ Add New Chapter', '+ புதிய அத்தியாயம் சேர்')}
                </Text>
              </Pressable>
            </View>

            {showAddSubjectForm ? (
              <View style={styles.gridColFull}>
                <View style={styles.inlineCreatePanel}>
                  <DinoLabel color="#065F46">
                    {t(
                      `Add Subject to Class ${selectedClass} (${educationBoard})`,
                      `வகுப்பு ${selectedClass} (${educationBoard}) க்கு புதிய பாடம்`
                    )}
                  </DinoLabel>
                  <View style={styles.inlineCreateRow}>
                    <View style={styles.flexInput}>
                      <DinoTextInput
                        label={t('Subject Name', 'பாடத்தின் பெயர்')}
                        placeholder="e.g., Physics, Accountancy"
                        value={newSubjectName}
                        onChangeText={setNewSubjectName}
                      />
                    </View>
                    <DinoButton
                      label={
                        busyAction === 'create-subject'
                          ? t('Adding...', 'சேர்க்கிறது...')
                          : t('Save Subject', 'பாடம் சேமி')
                      }
                      disabled={busyAction !== null}
                      onPress={() => void handleCreateSubject()}
                    />
                  </View>
                </View>
              </View>
            ) : null}

            {showAddChapterForm ? (
              <View style={styles.gridColFull}>
                <View style={styles.inlineCreatePanel}>
                  <DinoLabel color="#065F46">
                    {t(
                      `Add Chapter under ${activeSubject?.name ?? 'Subject'}`,
                      `${activeSubject?.name ?? 'பாடம்'} க்கு புதிய அத்தியாயம்`
                    )}
                  </DinoLabel>
                  <View style={styles.inlineCreateRow}>
                    <View style={styles.smallNumInput}>
                      <DinoTextInput
                        label={t('Ch. #', 'எண்')}
                        placeholder="1"
                        value={newChapterNum}
                        onChangeText={setNewChapterNum}
                        keyboardType="numeric"
                      />
                    </View>
                    <View style={styles.flexInput}>
                      <DinoTextInput
                        label={t('Chapter Name', 'அத்தியாயப் பெயர்')}
                        placeholder="e.g., Laws of Motion"
                        value={newChapterTitle}
                        onChangeText={setNewChapterTitle}
                      />
                    </View>
                    <DinoButton
                      label={
                        busyAction === 'create-chapter'
                          ? t('Adding...', 'சேர்க்கிறது...')
                          : t('Save Chapter', 'அத்தியாயம் சேமி')
                      }
                      disabled={busyAction !== null || selectedSubjectId === null}
                      onPress={() => void handleCreateChapter()}
                    />
                  </View>
                </View>
              </View>
            ) : null}

            <View style={isTwoColumn ? styles.gridColHalf : styles.gridColFull}>
              <DinoTextInput
                label={t('Material Title *', 'குறிப்பு தலைப்பு *')}
                placeholder={t(
                  'e.g., Unit 1 Full Revision Notes',
                  'எ.கா., அலகு 1 முழு திருப்புதல் குறிப்புகள்'
                )}
                value={materialTitle}
                onChangeText={setMaterialTitle}
              />
            </View>

            <View style={isTwoColumn ? styles.gridColHalf : styles.gridColFull}>
              <DirectDropdownField
                label={t('Language', 'மொழி')}
                icon="🌐"
                valueLabel={languageLabel(language, t)}
                placeholder="Select Language"
                selectedValue={language}
                options={LANGUAGES.map((l) => ({
                  value: l.key,
                  label: t(l.en, l.ta),
                }))}
                onSelect={(val) =>
                  setLanguage(val as 'english' | 'tamil' | 'bilingual')
                }
              />
            </View>

            <View style={styles.gridColFull}>
              <DinoTextInput
                label={t('Description / Notes (Optional)', 'விளக்கம் / குறிப்புகள் (விருப்பம்)')}
                placeholder={t(
                  'Optional teacher instructions or exam focus summary...',
                  'மாணவர்களுக்கான விருப்பக் குறிப்புகள்...'
                )}
                value={description}
                onChangeText={setDescription}
                multiline
                numberOfLines={2}
              />
            </View>
          </View>

          {/* Direct PDF Drag & Drop Zone */}
          {Platform.OS === 'web' ? (
            <View>
              <input
                ref={(el) => {
                  hiddenFileInputRef.current = el;
                }}
                key={fileInputKey}
                type="file"
                accept="application/pdf,.pdf"
                aria-label="Choose Direct PDF file"
                style={{ display: 'none' }}
                  onChange={(event) => {
                    const file = event.target.files?.[0] ?? null;
                    void handleSelectedPdfFile(file);
                  }}
                />
                <View
                  // @ts-ignore web drag-and-drop handlers
                  onDragOver={(e: any) => {
                    e.preventDefault();
                    setDragOver(true);
                  }}
                  // @ts-ignore web drag leave
                  onDragLeave={() => setDragOver(false)}
                  // @ts-ignore web drop
                  onDrop={(e: any) => {
                    e.preventDefault();
                    setDragOver(false);
                    const file = e.dataTransfer?.files?.[0] ?? null;
                    void handleSelectedPdfFile(file);
                  }}
                  style={[styles.dropzone, dragOver && styles.dropzoneActive]}
                >
                  {selectedWebFile || uploadedDraftPdf ? (
                    <View style={styles.selectedFileBox}>
                      <View style={styles.dropIconCircle}>
                        <Text style={styles.dropIconText}>📄</Text>
                      </View>
                      <View style={styles.selectedFileMeta}>
                        <Text style={styles.dropzoneTitle}>
                          {activeFileName}
                        </Text>
                        <Text style={styles.dropzoneSub}>
                          {formatBytes(activeFileBytes)} •{' '}
                          {activePageCount !== null
                            ? t(
                                `${activePageCount} ${activePageCount === 1 ? 'page' : 'pages'}`,
                                `${activePageCount} பக்கங்கள்`
                              )
                            : t('Checking pages...', 'பக்கங்கள் சரிபார்க்கிறது...')}
                        </Text>
                        <View
                          style={[
                            styles.readyBadge,
                            uploadStageStatus === 'error' && { backgroundColor: '#FEE2E2' },
                            uploadStageStatus === 'uploaded' && { backgroundColor: '#DBEAFE' },
                          ]}
                        >
                          <Text
                            style={[
                              styles.readyBadgeText,
                              uploadStageStatus === 'error' && { color: '#991B1B' },
                              uploadStageStatus === 'uploaded' && { color: '#1E40AF' },
                            ]}
                          >
                            {uploadStageStatus === 'validating'
                              ? t('⏳ Validating PDF & counting pages...', '⏳ PDF சரிபார்க்கிறது...')
                              : uploadStageStatus === 'uploading'
                                ? t(`⬆️ Uploading PDF (${uploadProgress ?? 0}%)...`, `⬆️ பதிவேற்றம் (${uploadProgress ?? 0}%)...`)
                                : uploadStageStatus === 'uploaded'
                                  ? t('✅ Uploaded to Cloud Storage (Draft Ready to Publish)', '✅ சேமிப்பில் ஏற்றப்பட்டது (வெளியிடத் தயார்)')
                                  : uploadStageStatus === 'error'
                                    ? t('⚠️ Invalid PDF file', '⚠️ தவறான PDF கோப்பு')
                                    : t('✓ Validated PDF • Ready to Save Draft / Upload', '✓ சரிபார்க்கப்பட்ட PDF • பதிவேற்றத் தயார்')}
                          </Text>
                        </View>
                      </View>
                      <View style={styles.selectedFileActions}>
                        <DinoButton
                          label={t('👁️ Preview PDF', '👁️ முன்னோட்டம்')}
                          variant="secondary"
                          disabled={!canPreview}
                          onPress={handlePreviewFormPdf}
                        />
                        <DinoButton
                          label={t('Replace File', 'கோப்பு மாற்று')}
                          variant="outline"
                          disabled={busyAction !== null}
                          onPress={() => hiddenFileInputRef.current?.click()}
                        />
                        <DinoButton
                          label={t('Remove File', 'நீக்கு')}
                          variant="outline"
                          disabled={busyAction !== null}
                          onPress={() => {
                            setSelectedWebFile(null);
                            setUploadedDraftPdf(null);
                            setLocalPdfPageCount(null);
                            setLocalPdfValid(false);
                            setUploadProgress(null);
                            setUploadStageStatus('idle');
                            setFileInputKey((k) => k + 1);
                          }}
                        />
                      </View>
                    </View>
                  ) : (
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => hiddenFileInputRef.current?.click()}
                      style={styles.dropzonePressArea}
                    >
                      <View style={styles.dropIconCircle}>
                        <Text style={styles.dropIconText}>☁️↑</Text>
                      </View>
                      <Text style={styles.dropzoneTitle}>
                        {t('Choose Study PDF to Publish Directly', 'நேரடி வெளியீட்டிற்கு PDF-ஐத் தேர்ந்தெடு')}
                      </Text>
                      <Text style={styles.dropzoneSub}>
                        {t(
                          'Drag & drop your PDF here, or tap to browse (.pdf up to 25 MB)',
                          'PDF கோப்பை இங்கே இழுத்து விடவும் அல்லது தேர்ந்தெடுக்கவும் (.pdf, 25 MB வரை)'
                        )}
                      </Text>
                    </Pressable>
                  )}
                </View>
              </View>
            ) : (
              <DinoBody muted>
                {t(
                  'Use the DinoSpeak Admin Web Portal to upload Direct PDFs.',
                  'நேரடி PDF பதிவேற்ற இணைய தளத்தைப் பயன்படுத்தவும்.'
                )}
              </DinoBody>
            )}

            {uploadProgress !== null ? (
              <View style={styles.progressPanel}>
                <View style={styles.progressTopRow}>
                  <View style={styles.progressTitleRow}>
                    {uploadProgress < 100 ? (
                      <ActivityIndicator size="small" color={colors.dinoGreenDark} />
                    ) : null}
                    <DinoLabel caption color={colors.dinoGreenDark}>
                      {uploadProgress >= 100
                        ? t(
                            'PDF uploaded to Supabase cloud storage.',
                            'PDF Supabase சேமிப்பில் வெற்றிகரமாக ஏற்றப்பட்டது.'
                          )
                        : t(
                            'Uploading PDF to secure Supabase storage...',
                            'PDF பாதுகாப்பான சேமிப்பில் ஏற்றப்படுகிறது...'
                          )}
                    </DinoLabel>
                  </View>
                  <DinoLabel caption color={colors.dinoGreenDark}>
                    {uploadProgress}%
                  </DinoLabel>
                </View>
                <View style={styles.progressTrack}>
                  <View
                    style={[styles.progressFill, { width: `${uploadProgress}%` }]}
                  />
                </View>
              </View>
            ) : null}

            {/* Explicit Direct PDF Action Buttons — Preview, Save as Draft, Publish, Cancel (Zero AI) */}
            <View style={styles.primaryActionsRow}>
              <DinoButton
                label={t('👁️ Preview PDF', '👁️ முன்னோட்டம்')}
                variant="outline"
                disabled={!canPreview}
                onPress={handlePreviewFormPdf}
              />
              <DinoButton
                label={
                  busyAction === 'draft-upload'
                    ? t('⏳ Uploading Draft...', '⏳ ஏற்றப்படுகிறது...')
                    : uploadedDraftPdf
                      ? t('✓ Uploaded (Draft)', '✓ வரைவு ஏற்றப்பட்டது')
                      : t('💾 Save as Draft', '💾 வரைவாகச் சேமி')
                }
                variant="secondary"
                disabled={!canSaveDraft}
                onPress={() => void handleUploadDirectPdf(false)}
              />
              <DinoButton
                label={
                  busyAction === 'publish-staged'
                    ? t('⏳ Publishing...', '⏳ வெளியிடுகிறது...')
                    : t('🚀 Publish', '🚀 வெளியிடு')
                }
                disabled={!canPublish}
                onPress={() => void handlePublishStagedDraft()}
              />
              <DinoButton
                label={t('Cancel', 'ரத்து செய்')}
                variant="outline"
                disabled={busyAction !== null}
                onPress={handleResetForm}
              />
            </View>
            <DinoLabel caption color={colors.textSecondary}>
              {uploadedDraftPdf
                ? t(
                    'Step complete: PDF is uploaded and validated. Click "Preview PDF" or "Publish" to make it live for eligible students.',
                    'PDF பதிவேற்றப்பட்டது. மாணவர்களுக்கு வெளியிட "வெளியிடு" என்பதை அழுத்தவும்.'
                  )
                : t(
                    'Workflow: Fill required fields & select PDF → click "Save as Draft" to upload & validate → "Preview PDF" → click "Publish".',
                    'வழிமுறை: விவரங்களை நிரப்பி PDF தேர்ந்தெடுக்கவும் → "வரைவாகச் சேமி" அழுத்தி பதிவேற்றவும் → "முன்னோட்டம்" → "வெளியிடு".'
                  )}
            </DinoLabel>
          </View>
        );
      })()}

      {/* =====================================================================
          DIRECT PDF MANAGEMENT TABLE / CARDS
         ===================================================================== */}
      <View style={styles.shellCard}>
        <View style={styles.manageHeaderRow}>
          <View style={styles.flexShrink}>
            <DinoHeading variant="h2" color="#064E3B">
              📚 {t('Direct PDFs Library', 'நேரடி PDF நூலகம்')} ({directPdfs.length})
            </DinoHeading>
            <DinoBody muted>
              {t(
                `Published: ${publishedCount} • Drafts: ${draftCount} • Unpublished: ${unpublishedCount}`,
                `வெளியிட்டவை: ${publishedCount} • வரைவு: ${draftCount} • நிறுத்தப்பட்டவை: ${unpublishedCount}`
              )}
            </DinoBody>
          </View>
          <DinoButton
            label={loadingList ? t('Refreshing...', 'புதுப்பிக்கிறது...') : t('🔄 Refresh', '🔄 புதுப்பி')}
            variant="outline"
            disabled={loadingList}
            onPress={() => void loadDirectPdfs()}
          />
        </View>

        {/* Filters */}
        <View style={[styles.filterRow, isTwoColumn && styles.filterRowWide]}>
          <View style={isTwoColumn ? styles.filterSearchCol : styles.gridColFull}>
            <DinoTextInput
              label={t('Search Direct PDFs', 'நேரடி PDF தேடு')}
              placeholder={t('Search title, subject, chapter, filename...', 'தலைப்பு, பாடம், கோப்புப் பெயர்...')}
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
          </View>
          <View style={isTwoColumn ? styles.filterDropCol : styles.gridColFull}>
            <DirectDropdownField
              label={t('Filter Class', 'வகுப்பு வடிகட்டி')}
              required={false}
              icon="🎓"
              valueLabel={
                filterClass === 'all'
                  ? t('All Classes (1–12)', 'அனைத்து வகுப்புகள்')
                  : t(`Class ${filterClass}`, `வகுப்பு ${filterClass}`)
              }
              placeholder="All Classes"
              selectedValue={filterClass}
              options={[
                { value: 'all', label: t('All Classes (1–12)', 'அனைத்து வகுப்புகள்') },
                ...ALL_CLASS_LEVELS.map((c) => ({
                  value: String(c),
                  label: t(`Class ${c}`, `வகுப்பு ${c}`),
                })),
              ]}
              onSelect={setFilterClass}
            />
          </View>
        </View>

        <View style={styles.statusChipsRow}>
          {(
            [
              { key: 'all', label: t(`All (${directPdfs.length})`, `அனைத்தும் (${directPdfs.length})`) },
              { key: 'published', label: t(`Published (${publishedCount})`, `வெளியிடப்பட்டது (${publishedCount})`) },
              { key: 'draft', label: t(`Draft (${draftCount})`, `வரைவு (${draftCount})`) },
              { key: 'unpublished', label: t(`Unpublished (${unpublishedCount})`, `நிறுத்தப்பட்டது (${unpublishedCount})`) },
            ] as const
          ).map((tab) => {
            const active = filterStatus === tab.key;
            return (
              <Pressable
                key={tab.key}
                accessibilityRole="button"
                onPress={() => setFilterStatus(tab.key)}
                style={[styles.statusChip, active && styles.statusChipActive]}
              >
                <Text
                  style={[
                    styles.statusChipText,
                    active && styles.statusChipTextActive,
                  ]}
                >
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {filteredDirectPdfs.length === 0 ? (
          <View style={styles.emptyBox}>
            <DinoBody muted>
              {directPdfs.length === 0
                ? t(
                    'No Direct PDFs uploaded yet. Upload your first study PDF above.',
                    'இன்னும் நேரடி PDF பதிவேற்றப்படவில்லை.'
                  )
                : t(
                    'No Direct PDFs match your current filter.',
                    'வடிகட்டிக்குப் பொருந்தும் நேரடி PDF இல்லை.'
                  )}
            </DinoBody>
          </View>
        ) : isDesktopTable ? (
          <View style={styles.tableWrapper}>
            <View style={styles.tableHeader}>
              <Text style={[styles.thCell, { flex: 2.2 }]}>{t('Title & File', 'தலைப்பு & கோப்பு')}</Text>
              <Text style={[styles.thCell, { flex: 1.5 }]}>{t('Class & Board', 'வகுப்பு & வாரியம்')}</Text>
              <Text style={[styles.thCell, { flex: 1.8 }]}>{t('Subject & Chapter', 'பாடம் & அத்தியாயம்')}</Text>
              <Text style={[styles.thCell, { flex: 1.1 }]}>{t('Dates', 'தேதிகள்')}</Text>
              <Text style={[styles.thCell, { flex: 1.0 }]}>{t('Status', 'நிலை')}</Text>
              <Text style={[styles.thCell, { flex: 2.6 }]}>{t('Actions', 'செயல்கள்')}</Text>
            </View>
            {filteredDirectPdfs.map((item) => (
              <View key={item.id} style={styles.tableRow}>
                <View style={[styles.tdCell, { flex: 2.2 }]}>
                  <Text style={styles.rowTitle}>{item.title}</Text>
                  <Text style={styles.rowSub}>
                    📄 {item.original_filename} • {item.page_count}p •{' '}
                    {formatBytes(item.file_size_bytes)}
                  </Text>
                  {item.description ? (
                    <Text style={styles.rowDesc} numberOfLines={2}>
                      {item.description}
                    </Text>
                  ) : null}
                </View>

                <View style={[styles.tdCell, { flex: 1.5 }]}>
                  <Text style={styles.rowMain}>Class {item.class_level}</Text>
                  <Text style={styles.rowSub}>{item.education_board}</Text>
                  <Text style={styles.rowSub}>{languageLabel(item.language, t)}</Text>
                </View>

                <View style={[styles.tdCell, { flex: 1.8 }]}>
                  <Text style={styles.rowMain}>{item.subject_name}</Text>
                  <Text style={styles.rowSub}>
                    Ch. {item.chapter_number}: {item.chapter_title}
                  </Text>
                </View>

                <View style={[styles.tdCell, { flex: 1.1 }]}>
                  <Text style={styles.rowSub}>
                    {t('Up:', 'பதி:')} {formatDateShort(item.created_at)}
                  </Text>
                  <Text style={styles.rowSub}>
                    {t('Pub:', 'வெளி:')} {formatDateShort(item.published_at)}
                  </Text>
                </View>

                <View style={[styles.tdCell, { flex: 1.0 }]}>
                  <DinoBadge
                    label={
                      item.is_published
                        ? t('Published', 'வெளியிடப்பட்டது')
                        : item.status === 'unpublished'
                          ? t('Unpublished', 'நிறுத்தப்பட்டது')
                          : t('Draft', 'வரைவு')
                    }
                    tone={
                      item.is_published
                        ? 'green'
                        : item.status === 'unpublished'
                          ? 'lavender'
                          : 'amber'
                    }
                  />
                </View>

                <View style={[styles.tdActionsCell, { flex: 2.6 }]}>
                  <DinoButton
                    label={t('👁️ Preview', '👁️ பார்')}
                    variant="secondary"
                    disabled={busyAction !== null}
                    onPress={() => void openServerDirectPdfPreview(item)}
                  />
                  <DinoButton
                    label={t('✏️ Edit', '✏️ திருத்து')}
                    variant="outline"
                    disabled={busyAction !== null}
                    onPress={() => openEditModal(item)}
                  />
                  <DinoButton
                    label={
                      busyAction === `replace-${item.id}`
                        ? '...'
                        : t('🔁 Replace', '🔁 மாற்று')
                    }
                    variant="outline"
                    disabled={busyAction !== null}
                    onPress={() => {
                      setReplaceTargetId(item.id);
                      replaceFileInputRef.current?.click();
                    }}
                  />
                  <DinoButton
                    label={
                      item.is_published
                        ? t('Unpublish', 'நிறுத்து')
                        : t('Publish', 'வெளியிடு')
                    }
                    variant={item.is_published ? 'outline' : 'primary'}
                    disabled={busyAction !== null}
                    onPress={() =>
                      void handleTogglePublish(item, !item.is_published)
                    }
                  />
                  <DinoButton
                    label="🗑️"
                    variant="outline"
                    disabled={busyAction !== null}
                    onPress={() => setDeleteTarget(item)}
                  />
                </View>
              </View>
            ))}
          </View>
        ) : (
          <View style={styles.cardsStack}>
            {filteredDirectPdfs.map((item) => (
              <View key={item.id} style={styles.mobileRowCard}>
                <View style={styles.mobileCardTop}>
                  <View style={styles.flexShrink}>
                    <Text style={styles.rowTitle}>{item.title}</Text>
                    <Text style={styles.rowSub}>
                      Class {item.class_level} • {item.education_board} •{' '}
                      {languageLabel(item.language, t)}
                    </Text>
                  </View>
                  <DinoBadge
                    label={
                      item.is_published
                        ? t('Published', 'வெளியிடப்பட்டது')
                        : item.status === 'unpublished'
                          ? t('Unpublished', 'நிறுத்தப்பட்டது')
                          : t('Draft', 'வரைவு')
                    }
                    tone={
                      item.is_published
                        ? 'green'
                        : item.status === 'unpublished'
                          ? 'lavender'
                          : 'amber'
                    }
                  />
                </View>
                <Text style={styles.rowMain}>
                  {item.subject_name} — Ch. {item.chapter_number}: {item.chapter_title}
                </Text>
                <Text style={styles.rowSub}>
                  📄 {item.original_filename} ({item.page_count} pages •{' '}
                  {formatBytes(item.file_size_bytes)})
                </Text>
                <Text style={styles.rowSub}>
                  {t('Uploaded', 'பதிவேற்றம்')}: {formatDateShort(item.created_at)} •{' '}
                  {t('Published', 'வெளியீடு')}: {formatDateShort(item.published_at)}
                </Text>
                {item.description ? (
                  <Text style={styles.rowDesc}>{item.description}</Text>
                ) : null}
                <View style={styles.mobileActionsWrap}>
                  <DinoButton
                    label={t('👁️ Preview PDF', '👁️ முன்னோட்டம்')}
                    variant="secondary"
                    disabled={busyAction !== null}
                    onPress={() => void openServerDirectPdfPreview(item)}
                  />
                  <DinoButton
                    label={t('✏️ Edit Details', '✏️ திருத்து')}
                    variant="outline"
                    disabled={busyAction !== null}
                    onPress={() => openEditModal(item)}
                  />
                  {Platform.OS === 'web' ? (
                    <DinoButton
                      label={t('🔁 Replace PDF', '🔁 PDF மாற்று')}
                      variant="outline"
                      disabled={busyAction !== null}
                      onPress={() => {
                        setReplaceTargetId(item.id);
                        replaceFileInputRef.current?.click();
                      }}
                    />
                  ) : null}
                  <DinoButton
                    label={
                      item.is_published
                        ? t('📥 Unpublish', '📥 நிறுத்து')
                        : t('🚀 Publish PDF', '🚀 வெளியிடு')
                    }
                    variant={item.is_published ? 'outline' : 'primary'}
                    disabled={busyAction !== null}
                    onPress={() =>
                      void handleTogglePublish(item, !item.is_published)
                    }
                  />
                  <DinoButton
                    label={t('🗑️ Delete', '🗑️ நீக்கு')}
                    variant="outline"
                    disabled={busyAction !== null}
                    onPress={() => setDeleteTarget(item)}
                  />
                </View>
              </View>
            ))}
          </View>
        )}
      </View>

      {/* =====================================================================
          MULTI-PAGE ADMIN PDF PREVIEW MODAL
         ===================================================================== */}
      <Modal
        visible={Boolean(viewer?.open)}
        transparent={!viewer?.fullscreen}
        animationType="fade"
        onRequestClose={closeViewer}
      >
        <View
          style={[
            styles.viewerBackdrop,
            viewer?.fullscreen && styles.viewerBackdropFullscreen,
          ]}
        >
          <View
            style={[
              styles.viewerCard,
              viewer?.fullscreen && styles.viewerCardFullscreen,
            ]}
          >
            <View style={styles.viewerTopBar}>
              <View style={styles.flexShrink}>
                <DinoHeading variant="h3" color="#064E3B">
                  📄 {viewer?.title}
                </DinoHeading>
                <DinoLabel caption color={colors.textSecondary}>
                  {viewer?.subtitle}
                </DinoLabel>
              </View>
              <View style={styles.viewerActionGroup}>
                {viewer?.directPdfId ? (
                  <DinoButton
                    label={t('↗ Open Raw PDF', '↗ PDF திற')}
                    variant="secondary"
                    onPress={() =>
                      void openAuthenticatedPdf(
                        `${apiUrl}/admin/direct-pdfs/${viewer.directPdfId}/pdf`,
                        authToken,
                        `${(viewer.title || 'study_material').replace(/[^A-Za-z0-9_-]+/g, '_')}.pdf`,
                        'view'
                      )
                    }
                  />
                ) : null}
                <DinoButton
                  label={
                    viewer?.fullscreen
                      ? t('🗗 Exit Fullscreen', '🗗 சிறியதிரை')
                      : t('⛶ Fullscreen', '⛶ முழுத்திரை')
                  }
                  variant="outline"
                  onPress={() =>
                    setViewer((prev) =>
                      prev ? { ...prev, fullscreen: !prev.fullscreen } : prev
                    )
                  }
                />
                <DinoButton
                  label={t('✕ Close', '✕ மூடு')}
                  variant="outline"
                  onPress={closeViewer}
                />
              </View>
            </View>

            {viewer?.localPdfBlobUrl ? (
              Platform.OS === 'web' ? (
                <View style={styles.localIframeWrap}>
                  <iframe
                    src={viewer.localPdfBlobUrl}
                    title={viewer.title}
                    style={{
                      width: '100%',
                      height: '100%',
                      border: 'none',
                      borderRadius: 12,
                    }}
                  />
                </View>
              ) : null
            ) : (
              <>
                <View style={styles.viewerControlsBar}>
                  <View style={styles.viewerCtrlGroup}>
                    <DinoBadge
                      label={t(
                        `${viewer?.totalPages ?? 1} Pages`,
                        `${viewer?.totalPages ?? 1} பக்கங்கள்`
                      )}
                      tone="green"
                    />
                    {viewer?.loadingPages ? (
                      <ActivityIndicator size="small" color={colors.dinoGreenDark} />
                    ) : null}
                  </View>
                  <View style={styles.viewerCtrlGroup}>
                    <DinoButton
                      label="−"
                      variant="outline"
                      disabled={!viewer || viewer.zoomPercent <= 50}
                      onPress={() =>
                        setViewer((prev) =>
                          prev
                            ? {
                                ...prev,
                                zoomPercent: Math.max(50, prev.zoomPercent - 25),
                              }
                            : prev
                        )
                      }
                    />
                    <DinoBadge
                      label={`${viewer?.zoomPercent ?? 100}%`}
                      tone="lavender"
                    />
                    <DinoButton
                      label="+"
                      variant="outline"
                      disabled={!viewer || viewer.zoomPercent >= 200}
                      onPress={() =>
                        setViewer((prev) =>
                          prev
                            ? {
                                ...prev,
                                zoomPercent: Math.min(200, prev.zoomPercent + 25),
                              }
                            : prev
                        )
                      }
                    />
                  </View>
                </View>
                <ScrollView
                  style={styles.viewerPagesScroll}
                  contentContainerStyle={styles.viewerPagesContent}
                >
                  {Array.from(
                    { length: viewer?.totalPages ?? 1 },
                    (_, i) => i + 1
                  ).map((pageNum) => {
                    const url = viewer?.pageUrls[pageNum];
                    const pageWidth = Math.round(
                      Math.min(920, Math.max(260, width - 56)) *
                        ((viewer?.zoomPercent ?? 100) / 100)
                    );
                    const pageHeight = Math.round(pageWidth * 1.414);
                    return (
                      <View
                        key={pageNum}
                        style={[styles.pageSheet, { width: pageWidth }]}
                      >
                        <Text style={styles.pageTag}>
                          {t(`Page ${pageNum}`, `பக்கம் ${pageNum}`)}
                        </Text>
                        {url ? (
                          <Image
                            source={{ uri: url }}
                            style={{
                              width: pageWidth - 16,
                              height: pageHeight,
                              borderRadius: 8,
                            }}
                            resizeMode="contain"
                          />
                        ) : (
                          <View
                            style={[styles.pagePlaceholder, { height: 220 }]}
                          >
                            <ActivityIndicator
                              size="large"
                              color={colors.dinoGreenDark}
                            />
                            <DinoBody muted>
                              Loading page {pageNum}...
                            </DinoBody>
                          </View>
                        )}
                      </View>
                    );
                  })}
                </ScrollView>
              </>
            )}
          </View>
        </View>
      </Modal>

      {/* =====================================================================
          EDIT METADATA MODAL
         ===================================================================== */}
      <Modal
        visible={Boolean(editModalItem)}
        transparent
        animationType="fade"
        onRequestClose={() => setEditModalItem(null)}
      >
        <View style={styles.pickerBackdrop}>
          <View style={styles.modalFormCard}>
            <View style={styles.pickerHeader}>
              <DinoHeading variant="h3" color="#064E3B">
                ✏️ {t('Edit Direct PDF Details', 'நேரடி PDF விவரங்களைத் திருத்து')}
              </DinoHeading>
              <Pressable
                accessibilityRole="button"
                onPress={() => setEditModalItem(null)}
                style={styles.pickerCloseBtn}
              >
                <Text style={styles.pickerCloseText}>✕</Text>
              </Pressable>
            </View>
            <ScrollView style={styles.modalBodyScroll}>
              <View style={styles.modalFieldsGap}>
                <DinoTextInput
                  label={t('Material Title *', 'குறிப்பு தலைப்பு *')}
                  value={editTitle}
                  onChangeText={setEditTitle}
                />
                <DirectDropdownField
                  label={t('Class', 'வகுப்பு')}
                  icon="🎓"
                  valueLabel={`Class ${editClass}`}
                  placeholder="Class"
                  selectedValue={String(editClass)}
                  options={ALL_CLASS_LEVELS.map((c) => ({
                    value: String(c),
                    label: `Class ${c}`,
                  }))}
                  onSelect={(v) => setEditClass(Number(v))}
                />
                <DirectDropdownField
                  label={t('Education Board', 'கல்வி வாரியம்')}
                  icon="🏛️"
                  valueLabel={editBoard}
                  placeholder="Board"
                  selectedValue={editBoard}
                  options={BOARDS.map((b) => ({ value: b, label: b }))}
                  onSelect={setEditBoard}
                />
                <DirectDropdownField
                  label={t('Subject', 'பாடம்')}
                  icon="📚"
                  valueLabel={editActiveSubject?.name ?? ''}
                  placeholder="Select Subject"
                  selectedValue={editSubjectId !== null ? String(editSubjectId) : ''}
                  options={editSubjects.map((s) => ({
                    value: String(s.id),
                    label: s.name,
                  }))}
                  onSelect={(v) => setEditSubjectId(Number(v))}
                />
                <DirectDropdownField
                  label={t('Chapter', 'அத்தியாயம்')}
                  icon="📖"
                  valueLabel={
                    editActiveChapter
                      ? `Ch. ${editActiveChapter.chapter_number} – ${editActiveChapter.title}`
                      : ''
                  }
                  placeholder="Select Chapter"
                  selectedValue={editChapterId !== null ? String(editChapterId) : ''}
                  options={editChapters.map((c) => ({
                    value: String(c.id),
                    label: c.title,
                    sublabel: `Chapter ${c.chapter_number}`,
                  }))}
                  onSelect={(v) => setEditChapterId(Number(v))}
                />
                <DirectDropdownField
                  label={t('Language', 'மொழி')}
                  icon="🌐"
                  valueLabel={languageLabel(editLanguage, t)}
                  placeholder="Language"
                  selectedValue={editLanguage}
                  options={LANGUAGES.map((l) => ({
                    value: l.key,
                    label: t(l.en, l.ta),
                  }))}
                  onSelect={(v) =>
                    setEditLanguage(v as 'english' | 'tamil' | 'bilingual')
                  }
                />
                <DinoTextInput
                  label={t('Description / Notes', 'விளக்கம் / குறிப்புகள்')}
                  value={editDescription}
                  onChangeText={setEditDescription}
                  multiline
                  numberOfLines={3}
                />
              </View>
            </ScrollView>
            <View style={styles.modalFooterActions}>
              <DinoButton
                label={t('Cancel', 'ரத்து செய்')}
                variant="outline"
                onPress={() => setEditModalItem(null)}
              />
              <DinoButton
                label={
                  busyAction?.startsWith('edit-')
                    ? t('Saving...', 'சேமிக்கிறது...')
                    : t('💾 Save Changes', '💾 மாற்றங்களைச் சேமி')
                }
                disabled={busyAction !== null}
                onPress={() => void handleSaveEdit()}
              />
            </View>
          </View>
        </View>
      </Modal>

      {/* =====================================================================
          DELETE CONFIRMATION MODAL
         ===================================================================== */}
      <Modal
        visible={Boolean(deleteTarget)}
        transparent
        animationType="fade"
        onRequestClose={() => setDeleteTarget(null)}
      >
        <View style={styles.pickerBackdrop}>
          <View style={styles.confirmCard}>
            <DinoHeading variant="h3" color="#991B1B">
              🗑️ {t('Delete Direct PDF?', 'நேரடி PDF-ஐ நீக்கவா?')}
            </DinoHeading>
            <DinoBody>
              {t(
                `Are you sure you want to delete "${deleteTarget?.title ?? ''}" (${deleteTarget?.original_filename ?? ''})? Only this Direct PDF will be removed; AI Smart Notes remain untouched.`,
                `"${deleteTarget?.title ?? ''}" கோப்பை நிச்சயமாக நீக்க விரும்புகிறீர்களா? AI ஸ்மார்ட் குறிப்புகள் பாதிக்கப்படாது.`
              )}
            </DinoBody>
            <View style={styles.modalFooterActions}>
              <DinoButton
                label={t('Cancel', 'ரத்து செய்')}
                variant="outline"
                disabled={busyAction !== null}
                onPress={() => setDeleteTarget(null)}
              />
              <DinoButton
                label={
                  busyAction?.startsWith('delete-')
                    ? t('Deleting...', 'நீக்குகிறது...')
                    : t('🗑️ Confirm Delete', '🗑️ நீக்கு')
                }
                variant="secondary"
                disabled={busyAction !== null}
                onPress={() => void handleConfirmDelete()}
              />
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.lg,
  },
  flexShrink: {
    flex: 1,
    minWidth: 0,
  },
  errorBanner: {
    backgroundColor: '#FEE2E2',
    borderColor: '#FCA5A5',
    borderWidth: 1,
    borderRadius: radii.md,
    padding: spacing.md,
  },
  successBanner: {
    backgroundColor: '#ECFDF5',
    borderColor: '#6EE7B7',
    borderWidth: 1,
    borderRadius: radii.md,
    padding: spacing.md,
  },
  shellCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: radii.xl,
    borderWidth: 1,
    borderColor: '#D1FAE5',
    padding: spacing.lg,
    gap: spacing.lg,
    ...cardShadow,
  },
  headerRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: '#ECFDF5',
    paddingBottom: spacing.md,
  },
  titleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    flex: 1,
    minWidth: 230,
  },
  iconBadge: {
    width: 52,
    height: 52,
    borderRadius: 16,
    backgroundColor: '#ECFDF5',
    borderWidth: 1.5,
    borderColor: '#6EE7B7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconText: {
    fontSize: 24,
  },
  rightBadgeGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  zeroAiPill: {
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#6EE7B7',
    borderRadius: radii.pill,
    paddingHorizontal: spacing.sm + 4,
    paddingVertical: 6,
  },
  zeroAiPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#065F46',
  },
  dinoImg: {
    width: 56,
    height: 56,
  },
  formGrid: {
    flexDirection: 'column',
    gap: spacing.md,
  },
  formGridTwoCol: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: spacing.md,
    columnGap: spacing.md,
  },
  gridColHalf: {
    flexBasis: '47.5%',
    flexGrow: 1,
    minWidth: 220,
  },
  gridColFull: {
    width: '100%',
  },
  fieldGroup: {
    gap: 6,
  },
  fieldLabel: {
    ...typography.caption,
    fontWeight: '700',
    color: '#1E293B',
    fontSize: 13,
  },
  requiredStar: {
    color: '#EF4444',
    fontWeight: '800',
  },
  dropdownTrigger: {
    minHeight: 48,
    backgroundColor: '#FFFFFF',
    borderRadius: radii.md,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    paddingHorizontal: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  dropdownTriggerActive: {
    borderColor: colors.dinoGreenDark,
    backgroundColor: '#F0FDF4',
  },
  dropdownDisabled: {
    opacity: 0.55,
  },
  dropdownLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flex: 1,
    minWidth: 0,
  },
  dropdownIcon: {
    fontSize: 18,
  },
  dropdownValueText: {
    ...typography.body,
    color: '#0F172A',
    fontWeight: '600',
    flex: 1,
  },
  dropdownPlaceholderText: {
    color: '#94A3B8',
    fontWeight: '400',
  },
  dropdownChevron: {
    fontSize: 14,
    color: '#64748B',
  },
  inlineLinkRow: {
    marginTop: 6,
    alignSelf: 'flex-start',
  },
  inlineActionText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.dinoGreenDark,
  },
  inlineCreatePanel: {
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#BBF7D0',
    borderRadius: radii.md,
    padding: spacing.md,
    gap: spacing.sm,
  },
  inlineCreateRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-end',
    gap: spacing.sm,
  },
  smallNumInput: {
    width: 84,
  },
  flexInput: {
    flex: 1,
    minWidth: 180,
  },
  dropzone: {
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: '#6EE7B7',
    backgroundColor: '#F0FDF4',
    borderRadius: radii.xl,
    padding: spacing.lg,
  },
  dropzoneActive: {
    borderColor: '#059669',
    backgroundColor: '#DCFCE7',
  },
  dropzonePressArea: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: spacing.sm,
  },
  selectedFileBox: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  selectedFileMeta: {
    flex: 1,
    minWidth: 200,
    gap: 4,
  },
  selectedFileActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  dropIconCircle: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#D1FAE5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dropIconText: {
    fontSize: 22,
    fontWeight: '800',
    color: '#065F46',
  },
  dropzoneTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#064E3B',
    textAlign: 'center',
  },
  dropzoneSub: {
    fontSize: 13,
    color: '#475569',
    textAlign: 'center',
  },
  readyBadge: {
    alignSelf: 'flex-start',
    backgroundColor: '#DCFCE7',
    borderRadius: radii.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    marginTop: 2,
  },
  readyBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#065F46',
  },
  progressPanel: {
    backgroundColor: '#F0FDF4',
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: '#BBF7D0',
    padding: spacing.md,
    gap: 8,
  },
  progressTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  progressTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  progressTrack: {
    height: 10,
    backgroundColor: '#DCFCE7',
    borderRadius: 99,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#10B981',
    borderRadius: 99,
  },
  primaryActionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    alignItems: 'center',
  },
  manageHeaderRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.md,
  },
  filterRow: {
    flexDirection: 'column',
    gap: spacing.sm,
  },
  filterRowWide: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.md,
  },
  filterSearchCol: {
    flex: 2,
  },
  filterDropCol: {
    flex: 1,
    minWidth: 200,
  },
  statusChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  statusChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderRadius: radii.pill,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  statusChipActive: {
    backgroundColor: '#059669',
    borderColor: '#065F46',
  },
  statusChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },
  statusChipTextActive: {
    color: '#FFFFFF',
  },
  emptyBox: {
    padding: spacing.lg,
    borderRadius: radii.md,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
  },
  tableWrapper: {
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: radii.lg,
    overflow: 'hidden',
  },
  tableHeader: {
    flexDirection: 'row',
    backgroundColor: '#ECFDF5',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#D1FAE5',
    gap: 8,
  },
  thCell: {
    fontSize: 12,
    fontWeight: '800',
    color: '#065F46',
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    gap: 8,
  },
  tdCell: {
    gap: 2,
    minWidth: 0,
  },
  tdActionsCell: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    alignItems: 'center',
  },
  rowTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
  },
  rowMain: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1E293B',
  },
  rowSub: {
    fontSize: 12,
    color: '#64748B',
  },
  rowDesc: {
    fontSize: 12,
    color: '#475569',
    fontStyle: 'italic',
  },
  cardsStack: {
    gap: spacing.md,
  },
  mobileRowCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: spacing.md,
    gap: 8,
  },
  mobileCardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  mobileActionsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    marginTop: 4,
  },
  pickerBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.md,
  },
  pickerCard: {
    width: '100%',
    maxWidth: 460,
    backgroundColor: '#FFFFFF',
    borderRadius: radii.xl,
    overflow: 'hidden',
    maxHeight: '80%',
    ...cardShadow,
  },
  pickerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    backgroundColor: '#ECFDF5',
  },
  pickerCloseBtn: {
    padding: 6,
  },
  pickerCloseText: {
    fontSize: 16,
    fontWeight: '800',
    color: '#475569',
  },
  pickerScroll: {
    maxHeight: 340,
  },
  pickerOptionsList: {
    padding: spacing.sm,
    gap: 4,
  },
  pickerEmpty: {
    padding: spacing.lg,
    alignItems: 'center',
  },
  pickerOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 4,
    borderRadius: radii.md,
  },
  pickerOptionRowActive: {
    backgroundColor: '#DCFCE7',
  },
  pickerOptionText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1E293B',
  },
  pickerOptionTextActive: {
    color: '#065F46',
    fontWeight: '800',
  },
  pickerOptionSub: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  pickerCheck: {
    fontSize: 16,
    fontWeight: '800',
    color: '#059669',
  },
  pickerFooter: {
    padding: spacing.md,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    backgroundColor: '#F8FAFC',
  },
  viewerBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.sm,
  },
  viewerBackdropFullscreen: {
    padding: 0,
  },
  viewerCard: {
    width: '100%',
    maxWidth: 1020,
    height: '92%',
    backgroundColor: '#F8FAFC',
    borderRadius: radii.xl,
    overflow: 'hidden',
    ...cardShadow,
  },
  viewerCardFullscreen: {
    maxWidth: '100%',
    height: '100%',
    borderRadius: 0,
  },
  viewerTopBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  viewerActionGroup: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  viewerControlsBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 4,
    backgroundColor: '#ECFDF5',
    borderBottomWidth: 1,
    borderBottomColor: '#D1FAE5',
    gap: spacing.sm,
  },
  viewerCtrlGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  viewerPagesScroll: {
    flex: 1,
  },
  viewerPagesContent: {
    alignItems: 'center',
    padding: spacing.md,
    gap: spacing.md,
  },
  pageSheet: {
    backgroundColor: '#FFFFFF',
    borderRadius: radii.lg,
    padding: 8,
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    ...cardShadow,
  },
  pageTag: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B',
    alignSelf: 'flex-end',
  },
  pagePlaceholder: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  localIframeWrap: {
    flex: 1,
    padding: spacing.sm,
  },
  modalFormCard: {
    width: '100%',
    maxWidth: 540,
    maxHeight: '90%',
    backgroundColor: '#FFFFFF',
    borderRadius: radii.xl,
    overflow: 'hidden',
    ...cardShadow,
  },
  modalBodyScroll: {
    padding: spacing.md,
  },
  modalFieldsGap: {
    gap: spacing.md,
  },
  modalFooterActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    gap: spacing.sm,
    padding: spacing.md,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
  },
  confirmCard: {
    width: '100%',
    maxWidth: 440,
    backgroundColor: '#FFFFFF',
    borderRadius: radii.xl,
    padding: spacing.lg,
    gap: spacing.md,
    ...cardShadow,
  },
});
