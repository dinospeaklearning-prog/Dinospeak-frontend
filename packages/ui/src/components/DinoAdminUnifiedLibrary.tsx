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
import { useResponsive } from '../hooks/useResponsive';
import { useLanguage } from '../theme/LanguageContext';
import { cardShadow, colors, radii, spacing } from '../theme/tokens';
import {
  fetchAuthenticatedPdfBlobUrl,
  openAuthenticatedPdf,
  revokeBlobUrl,
} from '../utils/pdfDownload';
import { DinoBadge } from './DinoBadge';
import { DinoButton } from './DinoButton';
import { DinoBody, DinoHeading, DinoLabel } from './DinoText';
import { DinoTextInput } from './DinoTextInput';

export interface DinoAdminUnifiedLibraryProps {
  apiUrl: string;
  authToken: string;
  onSessionExpired: () => void;
  onOpenAiNoteEditor?: (materialId: number) => void;
}

interface UnifiedLibraryItem {
  uid: string;
  kind: 'ai' | 'direct';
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
  status: 'published' | 'draft' | 'unpublished';
  is_published: boolean;
  notes_count: number;
  created_at: string;
  published_at: string | null;
}

interface SubjectItem {
  id: number;
  class_level: number;
  name: string;
  education_board?: string;
}

interface ChapterItem {
  id: number;
  subject_id: number;
  chapter_number: number;
  title: string;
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
  if (!Number.isFinite(bytes) || bytes <= 0) return '—';
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function formatDateShort(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' });
}

function languageLabel(
  lang: string | undefined,
  t: (en: string, ta: string) => string
): string {
  if (lang === 'tamil') return t('Tamil', 'தமிழ்');
  if (lang === 'bilingual') return t('English + Tamil', 'ஆங்கிலம் + தமிழ்');
  return t('English', 'ஆங்கிலம்');
}

function LibraryDropdownField({
  label,
  icon,
  valueLabel,
  placeholder,
  options,
  selectedValue,
  onSelect,
}: {
  label: string;
  icon?: string;
  valueLabel: string;
  placeholder: string;
  options: DropdownOption[];
  selectedValue: string;
  onSelect: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <View style={styles.fieldGroup}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <Pressable
        accessibilityRole="button"
        onPress={() => setOpen(true)}
        style={({ pressed }) => [styles.dropdownTrigger, pressed && styles.dropdownTriggerPressed]}
      >
        <View style={styles.dropdownTriggerLeft}>
          {icon ? <Text style={styles.dropdownIcon}>{icon}</Text> : null}
          <Text
            style={[styles.dropdownValueText, !valueLabel && styles.dropdownPlaceholderText]}
            numberOfLines={1}
          >
            {valueLabel || placeholder}
          </Text>
        </View>
        <Text style={styles.dropdownChevron}>▾</Text>
      </Pressable>

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.pickerBackdrop} onPress={() => setOpen(false)}>
          <Pressable style={styles.pickerSheet} onPress={() => {}}>
            <View style={styles.pickerHeader}>
              <Text style={styles.pickerHeaderTitle}>
                {icon ? `${icon} ` : ''}
                {label}
              </Text>
              <Pressable accessibilityRole="button" onPress={() => setOpen(false)} style={styles.pickerCloseBtn}>
                <Text style={styles.pickerCloseText}>✕</Text>
              </Pressable>
            </View>
            <ScrollView style={styles.pickerOptionsList}>
              {options.map((opt) => {
                const active = opt.value === selectedValue;
                return (
                  <Pressable
                    key={opt.value}
                    accessibilityRole="button"
                    onPress={() => {
                      onSelect(opt.value);
                      setOpen(false);
                    }}
                    style={[styles.pickerOptionRow, active && styles.pickerOptionRowActive]}
                  >
                    <View style={styles.flexShrink}>
                      <Text style={[styles.pickerOptionText, active && styles.pickerOptionTextActive]}>
                        {opt.label}
                      </Text>
                      {opt.sublabel ? (
                        <Text style={styles.pickerOptionSub}>{opt.sublabel}</Text>
                      ) : null}
                    </View>
                    {active ? <Text style={styles.pickerCheck}>✓</Text> : null}
                  </Pressable>
                );
              })}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

export function DinoAdminUnifiedLibrary({
  apiUrl,
  authToken,
  onSessionExpired,
  onOpenAiNoteEditor,
}: DinoAdminUnifiedLibraryProps) {
  const { width } = useResponsive();
  const { t } = useLanguage();
  const isTwoCol = width >= 720;
  const isDesktopTable = width >= 980;

  const [items, setItems] = useState<UnifiedLibraryItem[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [busyUid, setBusyUid] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Unified filters: Search, Class, Board, Subject, Status
  const [searchQuery, setSearchQuery] = useState('');
  const [filterClass, setFilterClass] = useState<string>('all');
  const [filterBoard, setFilterBoard] = useState<string>('all');
  const [filterSubject, setFilterSubject] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<'all' | 'published' | 'draft' | 'unpublished'>('all');

  // Replace PDF input (for direct PDFs)
  const replaceInputRef = useRef<HTMLInputElement | null>(null);
  const [replaceTargetId, setReplaceTargetId] = useState<number | null>(null);

  // Unified Multi-Page Preview Modal
  const viewerRunRef = useRef(0);
  const [viewer, setViewer] = useState<{
    open: boolean;
    item: UnifiedLibraryItem | null;
    title: string;
    subtitle: string;
    totalPages: number;
    zoomPercent: number;
    fullscreen: boolean;
    loadingPages: boolean;
    pageUrls: Record<number, string>;
    pdfBlobUrl: string | null;
    error: string | null;
  } | null>(null);

  // Unified Edit Details Modal
  const [editItem, setEditItem] = useState<UnifiedLibraryItem | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editClass, setEditClass] = useState<number>(10);
  const [editBoard, setEditBoard] = useState<string>('Tamil Nadu State Board');
  const [editSubjects, setEditSubjects] = useState<SubjectItem[]>([]);
  const [editSubjectId, setEditSubjectId] = useState<number | null>(null);
  const [editChapters, setEditChapters] = useState<ChapterItem[]>([]);
  const [editChapterId, setEditChapterId] = useState<number | null>(null);
  const [editLanguage, setEditLanguage] = useState<'english' | 'tamil' | 'bilingual'>('english');
  const [editDescription, setEditDescription] = useState('');

  // Delete Confirmation Modal
  const [deleteTarget, setDeleteTarget] = useState<UnifiedLibraryItem | null>(null);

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

  const loadUnifiedLibrary = useCallback(async () => {
    if (!authToken) return;
    setLoadingList(true);
    setErrorMessage(null);
    try {
      const [matRes, directRes] = await Promise.all([
        fetch(`${apiUrl}/admin/materials`, { headers: authHeaders() }),
        fetch(`${apiUrl}/admin/direct-pdfs`, { headers: authHeaders() }),
      ]);
      if (matRes.status === 401 || directRes.status === 401) {
        onSessionExpired();
        return;
      }
      const matList: any[] = matRes.ok ? await matRes.json() : [];
      const directList: any[] = directRes.ok ? await directRes.json() : [];

      const mappedAi: UnifiedLibraryItem[] = (Array.isArray(matList) ? matList : []).map((m) => {
        const pub = Boolean(m.is_published || (m.published_notes_count ?? 0) > 0);
        const statusVal: 'published' | 'draft' | 'unpublished' = pub ? 'published' : 'draft';
        return {
          uid: `ai-${m.id}`,
          kind: 'ai',
          id: Number(m.id),
          class_level: Number(m.class_level),
          education_board: String(m.education_board || 'CBSE'),
          subject_id: Number(m.subject_id),
          subject_name: String(m.subject_name || 'Subject'),
          chapter_id: Number(m.chapter_id),
          chapter_number: Number(m.chapter_number || 1),
          chapter_title: String(m.chapter_title || 'Chapter'),
          title: String(m.title || 'Untitled Notes'),
          language: (m.language || 'english') as 'english' | 'tamil' | 'bilingual',
          description: null,
          original_filename: String(m.original_filename || ''),
          file_size_bytes: Number(m.file_size_bytes || 0),
          page_count: Math.max(
            1,
            Number(
              (pub ? m.published_page_count : 0) ||
                m.generated_page_count ||
                m.page_count ||
                1
            )
          ),
          status: statusVal,
          is_published: pub,
          notes_count: Number(m.notes_count || 0),
          created_at: String(m.created_at || ''),
          published_at: m.published_at || null,
        };
      });

      const mappedDirect: UnifiedLibraryItem[] = (Array.isArray(directList) ? directList : []).map((d) => {
        const pub = Boolean(d.is_published);
        const st: 'published' | 'draft' | 'unpublished' = pub
          ? 'published'
          : d.status === 'unpublished'
            ? 'unpublished'
            : 'draft';
        return {
          uid: `direct-${d.id}`,
          kind: 'direct',
          id: Number(d.id),
          class_level: Number(d.class_level),
          education_board: String(d.education_board || 'CBSE'),
          subject_id: Number(d.subject_id),
          subject_name: String(d.subject_name || 'Subject'),
          chapter_id: Number(d.chapter_id),
          chapter_number: Number(d.chapter_number || 1),
          chapter_title: String(d.chapter_title || 'Chapter'),
          title: String(d.title || 'Untitled Study PDF'),
          language: (d.language || 'english') as 'english' | 'tamil' | 'bilingual',
          description: d.description || null,
          original_filename: String(d.original_filename || ''),
          file_size_bytes: Number(d.file_size_bytes || 0),
          page_count: Math.max(1, Number(d.page_count || 1)),
          status: st,
          is_published: pub,
          notes_count: 0,
          created_at: String(d.created_at || ''),
          published_at: d.published_at || null,
        };
      });

      // Deduplicate stably by uid & sort newest first
      const dedup = new Map<string, UnifiedLibraryItem>();
      for (const row of [...mappedDirect, ...mappedAi]) {
        dedup.set(row.uid, row);
      }
      const merged = Array.from(dedup.values()).sort(
        (a, b) => (Date.parse(b.created_at) || 0) - (Date.parse(a.created_at) || 0)
      );
      setItems(merged);
    } catch {
      setErrorMessage(t('Unable to load Smart Notes library.', 'குறிப்புகள் நூலகத்தை ஏற்ற முடியவில்லை.'));
    } finally {
      setLoadingList(false);
    }
  }, [authToken, apiUrl, authHeaders, onSessionExpired, t]);

  useEffect(() => {
    void loadUnifiedLibrary();
  }, [loadUnifiedLibrary]);

  // Edit modal dynamic subjects & chapters
  useEffect(() => {
    if (!editItem) return;
    let cancelled = false;
    async function loadSubjs() {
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
      setEditSubjectId((prev) => (list.some((s) => s.id === prev) ? prev : list[0]?.id ?? null));
    }
    void loadSubjs();
    return () => {
      cancelled = true;
    };
  }, [editItem, editClass, editBoard, apiUrl, authHeaders]);

  useEffect(() => {
    if (!editItem || editSubjectId === null) {
      setEditChapters([]);
      return;
    }
    let cancelled = false;
    async function loadChaps() {
      const res = await fetch(`${apiUrl}/admin/chapters?subject_id=${editSubjectId}`, {
        headers: authHeaders(),
      });
      if (!res.ok || cancelled) return;
      const list = (await res.json()) as ChapterItem[];
      if (cancelled) return;
      setEditChapters(list);
      setEditChapterId((prev) => (list.some((c) => c.id === prev) ? prev : list[0]?.id ?? null));
    }
    void loadChaps();
    return () => {
      cancelled = true;
    };
  }, [editItem, editSubjectId, apiUrl, authHeaders]);

  const closeViewer = useCallback(() => {
    viewerRunRef.current += 1;
    setViewer((prev) => {
      if (prev) {
        Object.values(prev.pageUrls).forEach((u) => revokeBlobUrl(u));
        if (prev.pdfBlobUrl) revokeBlobUrl(prev.pdfBlobUrl);
      }
      return null;
    });
  }, []);

  async function handlePreviewItem(item: UnifiedLibraryItem) {
    setErrorMessage(null);
    const activeRun = viewerRunRef.current + 1;
    viewerRunRef.current = activeRun;
    setBusyUid(`prev-${item.uid}`);

    try {
      if (item.kind === 'ai') {
        const fetched = await fetchAuthenticatedPdfBlobUrl(
          `${apiUrl}/admin/materials/${item.id}/export-pdf?inline=true`,
          authToken
        );
        if (!fetched.ok || !fetched.blobUrl) {
          setErrorMessage(fetched.message || t('Unable to preview PDF.', 'PDF முன்னோட்டம் திறக்க முடியவில்லை.'));
          return;
        }
        setViewer({
          open: true,
          item,
          title: item.title,
          subtitle: `Class ${item.class_level} • ${item.education_board} • ${item.subject_name} • Ch. ${item.chapter_number}: ${item.chapter_title}`,
          totalPages: item.page_count,
          zoomPercent: 100,
          fullscreen: false,
          loadingPages: false,
          pageUrls: {},
          pdfBlobUrl: fetched.blobUrl,
          error: null,
        });
        return;
      }

      const infoRes = await fetch(`${apiUrl}/admin/direct-pdfs/${item.id}/viewer-info`, {
        headers: authHeaders(),
      });
      if (infoRes.status === 401) {
        onSessionExpired();
        return;
      }
      const info = await infoRes.json().catch(() => null);
      if (!infoRes.ok || !info) {
        setErrorMessage(info?.detail || t('Could not load PDF preview.', 'PDF முன்னோட்டத்தை ஏற்ற முடியவில்லை.'));
        return;
      }
      const totalPages = Math.max(1, info.page_count || 1);
      setViewer({
        open: true,
        item,
        title: item.title,
        subtitle: `Class ${item.class_level} • ${item.education_board} • ${item.subject_name} • Ch. ${item.chapter_number}: ${item.chapter_title}`,
        totalPages,
        zoomPercent: 100,
        fullscreen: false,
        loadingPages: true,
        pageUrls: {},
        pdfBlobUrl: null,
        error: null,
      });

      const loadPage = async (pageNum: number) => {
        if (viewerRunRef.current !== activeRun) return;
        const fetched = await fetchAuthenticatedPdfBlobUrl(
          `${apiUrl}/admin/direct-pdfs/${item.id}/viewer-page/${pageNum}`,
          authToken
        );
        if (viewerRunRef.current !== activeRun) {
          if (fetched.blobUrl) revokeBlobUrl(fetched.blobUrl);
          return;
        }
        if (fetched.ok && fetched.blobUrl) {
          setViewer((prev) =>
            prev ? { ...prev, pageUrls: { ...prev.pageUrls, [pageNum]: fetched.blobUrl! } } : prev
          );
        }
      };

      await loadPage(1);
      for (let start = 2; start <= totalPages; start += 3) {
        if (viewerRunRef.current !== activeRun) break;
        const batch: Promise<void>[] = [];
        for (let p = start; p < start + 3 && p <= totalPages; p += 1) {
          batch.push(loadPage(p));
        }
        await Promise.all(batch);
      }
      if (viewerRunRef.current === activeRun) {
        setViewer((prev) => (prev ? { ...prev, loadingPages: false } : prev));
      }
    } finally {
      setBusyUid(null);
    }
  }

  async function handleDownloadItem(item: UnifiedLibraryItem) {
    setErrorMessage(null);
    setBusyUid(`dl-${item.uid}`);
    const url =
      item.kind === 'direct'
        ? `${apiUrl}/admin/direct-pdfs/${item.id}/pdf`
        : `${apiUrl}/admin/materials/${item.id}/export-pdf`;
    const fname =
      item.original_filename ||
      `DinoSpeak_Class${item.class_level}_Ch${item.chapter_number}.pdf`;
    const res = await openAuthenticatedPdf(url, authToken, fname, 'download');
    setBusyUid(null);
    if (!res.ok) {
      setErrorMessage(res.message || t('Could not download PDF.', 'PDF பதிவிறக்க முடியவில்லை.'));
    } else {
      setStatusMessage(t(`Downloaded "${item.title}".`, `"${item.title}" பதிவிறக்கப்பட்டது.`));
    }
  }

  async function handleTogglePublish(item: UnifiedLibraryItem, publish: boolean) {
    if (busyUid !== null) return;
    setErrorMessage(null);
    setStatusMessage(null);
    setBusyUid(`pub-${item.uid}`);
    try {
      const endpoint =
        item.kind === 'direct'
          ? `${apiUrl}/admin/direct-pdfs/${item.id}/publish`
          : publish
            ? `${apiUrl}/admin/materials/${item.id}/publish-all`
            : `${apiUrl}/admin/materials/${item.id}/save-draft`;

      const res = await fetch(endpoint, {
        method: 'POST',
        headers:
          item.kind === 'direct'
            ? { ...authHeaders(), 'Content-Type': 'application/json' }
            : authHeaders(),
        body: item.kind === 'direct' ? JSON.stringify({ publish }) : undefined,
      });
      if (!res.ok) {
        await handleApiError(res, 'Could not update publish status.');
        return;
      }
      setStatusMessage(
        publish
          ? t(
              `Published "${item.title}" for Class ${item.class_level} students.`,
              `"${item.title}" வகுப்பு ${item.class_level} மாணவர்களுக்கு வெளியிடப்பட்டது.`
            )
          : t(
              `Unpublished "${item.title}" (hidden from students).`,
              `"${item.title}" வெளியீடு நிறுத்தப்பட்டது.`
            )
      );
      await loadUnifiedLibrary();
    } finally {
      setBusyUid(null);
    }
  }

  function openEditModal(item: UnifiedLibraryItem) {
    setErrorMessage(null);
    setEditItem(item);
    setEditTitle(item.title);
    setEditClass(item.class_level);
    setEditBoard(item.education_board);
    setEditSubjectId(item.subject_id);
    setEditChapterId(item.chapter_id);
    setEditLanguage(item.language);
    setEditDescription(item.description || '');
  }

  async function handleSaveEdit() {
    if (!editItem || busyUid !== null) return;
    if (editTitle.trim().length < 2 || !editSubjectId || !editChapterId) {
      setErrorMessage(t('Enter valid Title, Subject, and Chapter.', 'சரியான தலைப்பு, பாடம் மற்றும் அத்தியாயத்தை உள்ளிடவும்.'));
      return;
    }
    setBusyUid(`edit-${editItem.uid}`);
    setErrorMessage(null);
    try {
      const endpoint =
        editItem.kind === 'direct'
          ? `${apiUrl}/admin/direct-pdfs/${editItem.id}`
          : `${apiUrl}/admin/materials/${editItem.id}`;
      const res = await fetch(endpoint, {
        method: 'PATCH',
        headers: { ...authHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: editTitle.trim(),
          class_level: editClass,
          education_board: editBoard,
          subject_id: editSubjectId,
          chapter_id: editChapterId,
          language: editLanguage,
          description: editItem.kind === 'direct' ? editDescription.trim() : undefined,
        }),
      });
      if (!res.ok) {
        await handleApiError(res, 'Could not update study material details.');
        return;
      }
      setStatusMessage(t(`Updated details for "${editTitle.trim()}".`, `"${editTitle.trim()}" விவரங்கள் புதுப்பிக்கப்பட்டன.`));
      setEditItem(null);
      await loadUnifiedLibrary();
    } finally {
      setBusyUid(null);
    }
  }

  async function handleReplaceDirectPdf(targetId: number, file: File | null) {
    if (!file || busyUid !== null) return;
    if (!file.name.toLowerCase().endsWith('.pdf') || file.size <= 0 || file.size > 25 * 1024 * 1024) {
      setErrorMessage(t('Select a valid .pdf file up to 25 MB.', '25 MB வரை உள்ள சரியான .pdf கோப்பைத் தேர்ந்தெடுக்கவும்.'));
      return;
    }
    setBusyUid(`rep-${targetId}`);
    setErrorMessage(null);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch(`${apiUrl}/admin/direct-pdfs/${targetId}/replace-file`, {
        method: 'POST',
        headers: authHeaders(),
        body: fd,
      });
      if (!res.ok) {
        await handleApiError(res, 'Could not replace PDF file.');
        return;
      }
      setStatusMessage(t('Replaced PDF file cleanly.', 'PDF கோப்பு மாற்றப்பட்டது.'));
      await loadUnifiedLibrary();
    } finally {
      setBusyUid(null);
      setReplaceTargetId(null);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget || busyUid !== null) return;
    setBusyUid(`del-${deleteTarget.uid}`);
    setErrorMessage(null);
    try {
      const url =
        deleteTarget.kind === 'direct'
          ? `${apiUrl}/admin/direct-pdfs/${deleteTarget.id}`
          : `${apiUrl}/admin/materials/${deleteTarget.id}`;
      const res = await fetch(url, { method: 'DELETE', headers: authHeaders() });
      if (!res.ok && res.status !== 204) {
        await handleApiError(res, 'Could not delete study material.');
        return;
      }
      const deletedTitle = deleteTarget.title;
      setDeleteTarget(null);
      setStatusMessage(t(`Deleted "${deletedTitle}".`, `"${deletedTitle}" நீக்கப்பட்டது.`));
      await loadUnifiedLibrary();
    } finally {
      setBusyUid(null);
    }
  }

  const subjectOptions = useMemo(() => {
    const names = Array.from(new Set(items.map((it) => it.subject_name))).sort();
    return [
      { value: 'all', label: t('All Subjects', 'அனைத்து பாடங்கள்') },
      ...names.map((n) => ({ value: n, label: n })),
    ];
  }, [items, t]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (filterClass !== 'all' && String(item.class_level) !== filterClass) return false;
      if (filterBoard !== 'all' && item.education_board !== filterBoard) return false;
      if (filterSubject !== 'all' && item.subject_name !== filterSubject) return false;
      if (filterStatus !== 'all' && item.status !== filterStatus) return false;
      if (q) {
        const hay = `${item.title} ${item.subject_name} ${item.chapter_title} ${item.original_filename} ${item.education_board}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [items, searchQuery, filterClass, filterBoard, filterSubject, filterStatus]);

  const publishedCount = items.filter((it) => it.is_published).length;
  const draftCount = items.filter((it) => it.status === 'draft').length;
  const unpublishedCount = items.filter((it) => it.status === 'unpublished').length;
  const editActiveSubj = editSubjects.find((s) => s.id === editSubjectId);
  const editActiveChap = editChapters.find((c) => c.id === editChapterId);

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

      {Platform.OS === 'web' ? (
        <input
          ref={(el) => {
            replaceInputRef.current = el;
          }}
          type="file"
          accept="application/pdf,.pdf"
          aria-label="Replace PDF file"
          style={{ display: 'none' }}
          onChange={(e) => {
            const f = e.target.files?.[0] ?? null;
            const targetId = replaceTargetId;
            e.target.value = '';
            if (targetId !== null && f) void handleReplaceDirectPdf(targetId, f);
          }}
        />
      ) : null}

      <View style={styles.shellCard}>
        <View style={styles.headerRow}>
          <View style={styles.flexShrink}>
            <DinoHeading variant="h1" color="#064E3B">
              📚 {t('My Smart Notes', 'என் ஸ்மார்ட் குறிப்புகள்')} ({items.length})
            </DinoHeading>
            <DinoBody muted>
              {t(
                `All published, draft & unpublished study PDFs in one unified library • Published: ${publishedCount} • Drafts: ${draftCount} • Unpublished: ${unpublishedCount}`,
                `வெளியிட்டவை: ${publishedCount} • வரைவுகள்: ${draftCount} • நிறுத்தப்பட்டவை: ${unpublishedCount}`
              )}
            </DinoBody>
          </View>
          <DinoButton
            label={loadingList ? t('Refreshing...', 'புதுப்பிக்கிறது...') : t('🔄 Refresh', '🔄 புதுப்பி')}
            variant="outline"
            disabled={loadingList}
            onPress={() => void loadUnifiedLibrary()}
          />
        </View>

        {/* Search + Class / Board / Subject Filters */}
        <View style={[styles.filterGrid, isTwoCol && styles.filterGridRow]}>
          <View style={isTwoCol ? styles.filterSearchCol : styles.fullCol}>
            <DinoTextInput
              label={t('Search Study Materials', 'பாடக் குறிப்புகளைத் தேடு')}
              placeholder={t('Title, subject, chapter, filename...', 'தலைப்பு, பாடம், அத்தியாயம்...')}
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
          </View>
          <View style={isTwoCol ? styles.filterDropCol : styles.fullCol}>
            <LibraryDropdownField
              label={t('Class', 'வகுப்பு')}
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
          <View style={isTwoCol ? styles.filterDropCol : styles.fullCol}>
            <LibraryDropdownField
              label={t('Board', 'வாரியம்')}
              icon="🏛️"
              valueLabel={filterBoard === 'all' ? t('All Boards', 'அனைத்து வாரியங்கள்') : filterBoard}
              placeholder="All Boards"
              selectedValue={filterBoard}
              options={[
                { value: 'all', label: t('All Boards', 'அனைத்து வாரியங்கள்') },
                ...BOARDS.map((b) => ({ value: b, label: b })),
              ]}
              onSelect={setFilterBoard}
            />
          </View>
          <View style={isTwoCol ? styles.filterDropCol : styles.fullCol}>
            <LibraryDropdownField
              label={t('Subject', 'பாடம்')}
              icon="📖"
              valueLabel={filterSubject === 'all' ? t('All Subjects', 'அனைத்து பாடங்கள்') : filterSubject}
              placeholder="All Subjects"
              selectedValue={filterSubject}
              options={subjectOptions}
              onSelect={setFilterSubject}
            />
          </View>
        </View>

        {/* Status Chips */}
        <View style={styles.statusChipsRow}>
          {(
            [
              { key: 'all', label: t(`All (${items.length})`, `அனைத்தும் (${items.length})`) },
              { key: 'published', label: t(`Published (${publishedCount})`, `வெளியிட்டவை (${publishedCount})`) },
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
                <Text style={[styles.statusChipText, active && styles.statusChipTextActive]}>
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {filteredItems.length === 0 ? (
          <View style={styles.emptyBox}>
            <DinoBody muted>
              {items.length === 0
                ? t('No study materials uploaded yet.', 'இன்னும் பாடக் குறிப்புகள் எதுவும் பதிவேற்றப்படவில்லை.')
                : t('No study materials match your current filters.', 'வடிகட்டிக்குப் பொருந்தும் குறிப்புகள் இல்லை.')}
            </DinoBody>
          </View>
        ) : isDesktopTable ? (
          <View style={styles.tableWrapper}>
            <View style={styles.tableHeader}>
              <Text style={[styles.thCell, { flex: 2.2 }]}>{t('Title & PDF Details', 'தலைப்பு & PDF')}</Text>
              <Text style={[styles.thCell, { flex: 1.5 }]}>{t('Class & Board', 'வகுப்பு & வாரியம்')}</Text>
              <Text style={[styles.thCell, { flex: 1.8 }]}>{t('Subject & Chapter', 'பாடம் & அத்தியாயம்')}</Text>
              <Text style={[styles.thCell, { flex: 1.0 }]}>{t('Status', 'நிலை')}</Text>
              <Text style={[styles.thCell, { flex: 2.8 }]}>{t('Actions', 'செயல்கள்')}</Text>
            </View>
            {filteredItems.map((item) => (
              <View key={item.uid} style={styles.tableRow}>
                <View style={[styles.tdCell, { flex: 2.2 }]}>
                  <Text style={styles.rowTitle}>{item.title}</Text>
                  <Text style={styles.rowSub}>
                    📄 {item.page_count} {t('pages', 'பக்கங்கள்')}
                    {item.file_size_bytes > 0 ? ` • ${formatBytes(item.file_size_bytes)}` : ''}
                  </Text>
                  <Text style={styles.rowSub}>
                    {t('Uploaded', 'பதிவேற்றம்')}: {formatDateShort(item.created_at)}
                  </Text>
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
                <View style={[styles.tdCell, { flex: 1.0 }]}>
                  <DinoBadge
                    label={
                      item.is_published
                        ? t('Published', 'வெளியிடப்பட்டது')
                        : item.status === 'unpublished'
                          ? t('Unpublished', 'நிறுத்தப்பட்டது')
                          : t('Draft', 'வரைவு')
                    }
                    tone={item.is_published ? 'green' : item.status === 'unpublished' ? 'lavender' : 'amber'}
                  />
                </View>
                <View style={[styles.tdActions, { flex: 2.8 }]}>
                  <DinoButton
                    label={busyUid === `prev-${item.uid}` ? '...' : t('👁️ Preview', '👁️ பார்')}
                    variant="secondary"
                    disabled={busyUid !== null}
                    onPress={() => void handlePreviewItem(item)}
                  />
                  <DinoButton
                    label={t('✏️ Edit', '✏️ திருத்து')}
                    variant="outline"
                    disabled={busyUid !== null}
                    onPress={() => openEditModal(item)}
                  />
                  <DinoButton
                    label={item.is_published ? t('📥 Unpublish', '📥 நிறுத்து') : t('🚀 Publish', '🚀 வெளியிடு')}
                    variant={item.is_published ? 'outline' : 'primary'}
                    disabled={busyUid !== null}
                    onPress={() => void handleTogglePublish(item, !item.is_published)}
                  />
                  <DinoButton
                    label={busyUid === `dl-${item.uid}` ? '...' : t('⬇️ Download', '⬇️ பதிவிறக்கு')}
                    variant="outline"
                    disabled={busyUid !== null}
                    onPress={() => void handleDownloadItem(item)}
                  />
                  {item.kind === 'direct' && Platform.OS === 'web' ? (
                    <DinoButton
                      label={t('🔁 Replace', '🔁 மாற்று')}
                      variant="outline"
                      disabled={busyUid !== null}
                      onPress={() => {
                        setReplaceTargetId(item.id);
                        replaceInputRef.current?.click();
                      }}
                    />
                  ) : null}
                  {item.kind === 'ai' && onOpenAiNoteEditor ? (
                    <DinoButton
                      label={t('📝 Notes', '📝 குறிப்பு')}
                      variant="outline"
                      disabled={busyUid !== null}
                      onPress={() => onOpenAiNoteEditor(item.id)}
                    />
                  ) : null}
                  <DinoButton
                    label="🗑️"
                    variant="outline"
                    disabled={busyUid !== null}
                    onPress={() => setDeleteTarget(item)}
                  />
                </View>
              </View>
            ))}
          </View>
        ) : (
          <View style={styles.mobileCardsStack}>
            {filteredItems.map((item) => (
              <View key={item.uid} style={styles.mobileItemCard}>
                <View style={styles.mobileCardTopRow}>
                  <View style={styles.flexShrink}>
                    <Text style={styles.rowTitle}>{item.title}</Text>
                    <Text style={styles.rowSub}>
                      Class {item.class_level} • {item.education_board} • {languageLabel(item.language, t)}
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
                    tone={item.is_published ? 'green' : item.status === 'unpublished' ? 'lavender' : 'amber'}
                  />
                </View>
                <Text style={styles.rowMain}>
                  {item.subject_name} — Ch. {item.chapter_number}: {item.chapter_title}
                </Text>
                <Text style={styles.rowSub}>
                  📄 {item.page_count} {t('pages', 'பக்கங்கள்')}
                  {item.file_size_bytes > 0 ? ` • ${formatBytes(item.file_size_bytes)}` : ''} • {formatDateShort(item.created_at)}
                </Text>
                <View style={styles.mobileActionsWrap}>
                  <DinoButton
                    label={t('👁️ Preview', '👁️ பார்')}
                    variant="secondary"
                    disabled={busyUid !== null}
                    onPress={() => void handlePreviewItem(item)}
                  />
                  <DinoButton
                    label={t('✏️ Edit', '✏️ திருத்து')}
                    variant="outline"
                    disabled={busyUid !== null}
                    onPress={() => openEditModal(item)}
                  />
                  <DinoButton
                    label={item.is_published ? t('📥 Unpublish', '📥 நிறுத்து') : t('🚀 Publish', '🚀 வெளியிடு')}
                    variant={item.is_published ? 'outline' : 'primary'}
                    disabled={busyUid !== null}
                    onPress={() => void handleTogglePublish(item, !item.is_published)}
                  />
                  <DinoButton
                    label={t('⬇️ Download', '⬇️ பதிவிறக்கு')}
                    variant="outline"
                    disabled={busyUid !== null}
                    onPress={() => void handleDownloadItem(item)}
                  />
                  <DinoButton
                    label={t('🗑️ Delete', '🗑️ நீக்கு')}
                    variant="outline"
                    disabled={busyUid !== null}
                    onPress={() => setDeleteTarget(item)}
                  />
                </View>
              </View>
            ))}
          </View>
        )}
      </View>

      {/* UNIFIED PDF PREVIEW MODAL */}
      <Modal visible={Boolean(viewer?.open)} transparent={!viewer?.fullscreen} animationType="fade" onRequestClose={closeViewer}>
        <View style={[styles.viewerBackdrop, viewer?.fullscreen && styles.viewerBackdropFullscreen]}>
          <View style={[styles.viewerCard, viewer?.fullscreen && styles.viewerCardFullscreen]}>
            <View style={styles.viewerTopBar}>
              <View style={styles.flexShrink}>
                <DinoHeading variant="h3" color="#064E3B">📄 {viewer?.title}</DinoHeading>
                <DinoLabel caption color={colors.textSecondary}>{viewer?.subtitle}</DinoLabel>
              </View>
              <View style={styles.viewerActionGroup}>
                {viewer?.item ? (
                  <DinoButton
                    label={t('⬇️ Download', '⬇️ பதிவிறக்கு')}
                    variant="secondary"
                    onPress={() => void handleDownloadItem(viewer.item!)}
                  />
                ) : null}
                <DinoButton
                  label={viewer?.fullscreen ? t('🗗 Exit Fullscreen', '🗗 சிறியதிரை') : t('⛶ Fullscreen', '⛶ முழுத்திரை')}
                  variant="outline"
                  onPress={() => setViewer((prev) => (prev ? { ...prev, fullscreen: !prev.fullscreen } : prev))}
                />
                <DinoButton label={t('✕ Close', '✕ மூடு')} variant="outline" onPress={closeViewer} />
              </View>
            </View>

            {viewer?.pdfBlobUrl ? (
              Platform.OS === 'web' ? (
                <View style={styles.localIframeWrap}>
                  <iframe
                    src={viewer.pdfBlobUrl}
                    title={viewer.title}
                    style={{ width: '100%', height: '100%', border: 'none', borderRadius: 12 }}
                  />
                </View>
              ) : null
            ) : (
              <>
                <View style={styles.viewerControlsBar}>
                  <View style={styles.viewerCtrlGroup}>
                    <DinoBadge label={`${viewer?.totalPages ?? 1} ${t('Pages', 'பக்கங்கள்')}`} tone="green" />
                    {viewer?.loadingPages ? <ActivityIndicator size="small" color={colors.dinoGreenDark} /> : null}
                  </View>
                  <View style={styles.viewerCtrlGroup}>
                    <DinoButton
                      label="−"
                      variant="outline"
                      disabled={!viewer || viewer.zoomPercent <= 50}
                      onPress={() => setViewer((p) => (p ? { ...p, zoomPercent: Math.max(50, p.zoomPercent - 25) } : p))}
                    />
                    <DinoBadge label={`${viewer?.zoomPercent ?? 100}%`} tone="lavender" />
                    <DinoButton
                      label="+"
                      variant="outline"
                      disabled={!viewer || viewer.zoomPercent >= 200}
                      onPress={() => setViewer((p) => (p ? { ...p, zoomPercent: Math.min(200, p.zoomPercent + 25) } : p))}
                    />
                  </View>
                </View>
                <ScrollView style={styles.viewerPagesScroll} contentContainerStyle={styles.viewerPagesContent}>
                  {Array.from({ length: viewer?.totalPages ?? 1 }, (_, i) => i + 1).map((pageNum) => {
                    const url = viewer?.pageUrls[pageNum];
                    const pageWidth = Math.round(
                      Math.min(920, Math.max(260, width - 56)) * ((viewer?.zoomPercent ?? 100) / 100)
                    );
                    const pageHeight = Math.round(pageWidth * 1.414);
                    return (
                      <View key={pageNum} style={[styles.pageSheet, { width: pageWidth }]}>
                        <Text style={styles.pageTag}>{t(`Page ${pageNum}`, `பக்கம் ${pageNum}`)}</Text>
                        {url ? (
                          <Image source={{ uri: url }} style={{ width: pageWidth - 16, height: pageHeight, borderRadius: 8 }} resizeMode="contain" />
                        ) : (
                          <View style={[styles.pagePlaceholder, { height: 220 }]}>
                            <ActivityIndicator size="large" color={colors.dinoGreenDark} />
                            <DinoBody muted>Loading page {pageNum}...</DinoBody>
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

      {/* UNIFIED EDIT DETAILS MODAL */}
      <Modal visible={Boolean(editItem)} transparent animationType="fade" onRequestClose={() => setEditItem(null)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <DinoHeading variant="h3" color="#064E3B">✏️ {t('Edit Study Material', 'பாடக் குறிப்பு திருத்து')}</DinoHeading>
              <Pressable accessibilityRole="button" onPress={() => setEditItem(null)} style={styles.pickerCloseBtn}>
                <Text style={styles.pickerCloseText}>✕</Text>
              </Pressable>
            </View>
            <ScrollView style={styles.modalBodyScroll}>
              <View style={styles.modalFieldsGap}>
                <DinoTextInput label={t('Title *', 'தலைப்பு *')} value={editTitle} onChangeText={setEditTitle} />
                <LibraryDropdownField
                  label={t('Class', 'வகுப்பு')}
                  icon="🎓"
                  valueLabel={`Class ${editClass}`}
                  placeholder="Class"
                  selectedValue={String(editClass)}
                  options={ALL_CLASS_LEVELS.map((c) => ({ value: String(c), label: `Class ${c}` }))}
                  onSelect={(v) => setEditClass(Number(v))}
                />
                <LibraryDropdownField
                  label={t('Board', 'வாரியம்')}
                  icon="🏛️"
                  valueLabel={editBoard}
                  placeholder="Board"
                  selectedValue={editBoard}
                  options={BOARDS.map((b) => ({ value: b, label: b }))}
                  onSelect={setEditBoard}
                />
                <LibraryDropdownField
                  label={t('Subject', 'பாடம்')}
                  icon="📚"
                  valueLabel={editActiveSubj?.name ?? ''}
                  placeholder="Select Subject"
                  selectedValue={editSubjectId !== null ? String(editSubjectId) : ''}
                  options={editSubjects.map((s) => ({ value: String(s.id), label: s.name }))}
                  onSelect={(v) => setEditSubjectId(Number(v))}
                />
                <LibraryDropdownField
                  label={t('Chapter', 'அத்தியாயம்')}
                  icon="📖"
                  valueLabel={editActiveChap ? `Ch. ${editActiveChap.chapter_number} – ${editActiveChap.title}` : ''}
                  placeholder="Select Chapter"
                  selectedValue={editChapterId !== null ? String(editChapterId) : ''}
                  options={editChapters.map((c) => ({ value: String(c.id), label: c.title, sublabel: `Chapter ${c.chapter_number}` }))}
                  onSelect={(v) => setEditChapterId(Number(v))}
                />
                <LibraryDropdownField
                  label={t('Language', 'மொழி')}
                  icon="🌐"
                  valueLabel={languageLabel(editLanguage, t)}
                  placeholder="Language"
                  selectedValue={editLanguage}
                  options={LANGUAGES.map((l) => ({ value: l.key, label: t(l.en, l.ta) }))}
                  onSelect={(v) => setEditLanguage(v as 'english' | 'tamil' | 'bilingual')}
                />
                {editItem?.kind === 'direct' ? (
                  <DinoTextInput
                    label={t('Description', 'விளக்கம்')}
                    value={editDescription}
                    onChangeText={setEditDescription}
                    multiline
                    numberOfLines={3}
                  />
                ) : null}
              </View>
            </ScrollView>
            <View style={styles.modalFooterActions}>
              <DinoButton label={t('Cancel', 'ரத்து')} variant="outline" onPress={() => setEditItem(null)} />
              <DinoButton
                label={busyUid?.startsWith('edit-') ? t('Saving...', 'சேமிக்கிறது...') : t('💾 Save Changes', '💾 சேமி')}
                disabled={busyUid !== null}
                onPress={() => void handleSaveEdit()}
              />
            </View>
          </View>
        </View>
      </Modal>

      {/* DELETE CONFIRMATION MODAL */}
      <Modal visible={Boolean(deleteTarget)} transparent animationType="fade" onRequestClose={() => setDeleteTarget(null)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.confirmCard}>
            <DinoHeading variant="h3" color="#991B1B">🗑️ {t('Delete Study Material?', 'குறிப்பை நீக்கவா?')}</DinoHeading>
            <DinoBody>
              {t(
                `Permanently remove "${deleteTarget?.title ?? ''}" from storage and student access?`,
                `"${deleteTarget?.title ?? ''}" நிரந்தரமாக நீக்கப்படும்.`
              )}
            </DinoBody>
            <View style={styles.modalFooterActions}>
              <DinoButton label={t('Cancel', 'ரத்து')} variant="outline" onPress={() => setDeleteTarget(null)} />
              <DinoButton
                label={busyUid?.startsWith('del-') ? t('Deleting...', 'நீக்குகிறது...') : t('Confirm Delete', 'நீக்கு')}
                disabled={busyUid !== null}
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
  container: { gap: spacing.md },
  flexShrink: { flex: 1, minWidth: 0 },
  errorBanner: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
    borderWidth: 1.5,
    borderRadius: radii.md,
    padding: spacing.md,
  },
  successBanner: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
    borderWidth: 1.5,
    borderRadius: radii.md,
    padding: spacing.md,
  },
  shellCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: radii.lg,
    borderWidth: 1.5,
    borderColor: '#D1FAE5',
    padding: spacing.lg,
    gap: spacing.md,
    ...cardShadow,
  },
  headerRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.md,
  },
  filterGrid: { flexDirection: 'column', gap: spacing.sm },
  filterGridRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', gap: spacing.sm },
  filterSearchCol: { flex: 2, minWidth: 220 },
  filterDropCol: { flex: 1, minWidth: 165 },
  fullCol: { width: '100%' },
  fieldGroup: { gap: 4 },
  fieldLabel: { fontSize: 13, fontWeight: '700', color: '#064E3B' },
  dropdownTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F8FAFC',
    borderColor: '#CBD5E1',
    borderWidth: 1.5,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 11,
    gap: spacing.sm,
  },
  dropdownTriggerPressed: { backgroundColor: '#ECFDF5', borderColor: '#10B981' },
  dropdownTriggerLeft: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 },
  dropdownIcon: { fontSize: 15 },
  dropdownValueText: { fontSize: 14, fontWeight: '600', color: '#0F172A', flexShrink: 1 },
  dropdownPlaceholderText: { color: '#64748B', fontWeight: '500' },
  dropdownChevron: { fontSize: 14, color: '#475569', fontWeight: '700' },
  pickerBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
  },
  pickerSheet: {
    width: '100%',
    maxWidth: 440,
    maxHeight: '80%',
    backgroundColor: '#FFFFFF',
    borderRadius: radii.lg,
    borderWidth: 1.5,
    borderColor: '#A7F3D0',
    overflow: 'hidden',
  },
  pickerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: '#ECFDF5',
    borderBottomWidth: 1,
    borderBottomColor: '#D1FAE5',
  },
  pickerHeaderTitle: { fontSize: 16, fontWeight: '800', color: '#064E3B' },
  pickerCloseBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickerCloseText: { fontSize: 14, fontWeight: '800', color: '#334155' },
  pickerOptionsList: { maxHeight: 360 },
  pickerOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  pickerOptionRowActive: { backgroundColor: '#ECFDF5' },
  pickerOptionText: { fontSize: 14, fontWeight: '600', color: '#0F172A' },
  pickerOptionTextActive: { color: '#065F46', fontWeight: '800' },
  pickerOptionSub: { fontSize: 12, color: '#64748B', marginTop: 2 },
  pickerCheck: { fontSize: 16, fontWeight: '800', color: '#059669' },
  statusChipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  statusChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: radii.pill,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  statusChipActive: { backgroundColor: '#065F46', borderColor: '#065F46' },
  statusChipText: { fontSize: 12.5, fontWeight: '700', color: '#475569' },
  statusChipTextActive: { color: '#FFFFFF' },
  emptyBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: spacing.lg,
    alignItems: 'center',
  },
  tableWrapper: {
    borderWidth: 1,
    borderColor: '#D1FAE5',
    borderRadius: radii.md,
    overflow: 'hidden',
  },
  tableHeader: {
    flexDirection: 'row',
    backgroundColor: '#ECFDF5',
    borderBottomWidth: 1,
    borderBottomColor: '#A7F3D0',
    paddingVertical: 10,
    paddingHorizontal: spacing.md,
    gap: spacing.sm,
  },
  thCell: { fontSize: 12, fontWeight: '800', color: '#064E3B', textTransform: 'uppercase' },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    gap: spacing.sm,
  },
  tdCell: { gap: 2, minWidth: 0 },
  tdActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' },
  rowTitle: { fontSize: 14, fontWeight: '800', color: '#0F172A' },
  rowMain: { fontSize: 13, fontWeight: '700', color: '#1E293B' },
  rowSub: { fontSize: 12, color: '#64748B' },
  mobileCardsStack: { gap: spacing.md },
  mobileItemCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    padding: spacing.md,
    gap: 8,
  },
  mobileCardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
  },
  mobileActionsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  viewerBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.md,
  },
  viewerBackdropFullscreen: { padding: 0 },
  viewerCard: {
    width: '100%',
    maxWidth: 980,
    height: '90%',
    backgroundColor: '#FFFFFF',
    borderRadius: radii.lg,
    overflow: 'hidden',
  },
  viewerCardFullscreen: { maxWidth: '100%', height: '100%', borderRadius: 0 },
  viewerTopBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: '#ECFDF5',
    borderBottomWidth: 1,
    borderBottomColor: '#A7F3D0',
  },
  viewerActionGroup: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  viewerControlsBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    backgroundColor: '#F8FAFC',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  viewerCtrlGroup: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  localIframeWrap: { flex: 1, padding: spacing.md, backgroundColor: '#F8FAFC' },
  viewerPagesScroll: { flex: 1, backgroundColor: '#F1F5F9' },
  viewerPagesContent: { alignItems: 'center', padding: spacing.md, gap: spacing.md },
  pageSheet: {
    backgroundColor: '#FFFFFF',
    borderRadius: radii.md,
    padding: 8,
    alignItems: 'center',
    gap: 6,
    ...cardShadow,
  },
  pageTag: { fontSize: 12, fontWeight: '700', color: '#475569' },
  pagePlaceholder: { width: '100%', alignItems: 'center', justifyContent: 'center', gap: 8 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.58)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
  },
  modalCard: {
    width: '100%',
    maxWidth: 540,
    maxHeight: '88%',
    backgroundColor: '#FFFFFF',
    borderRadius: radii.lg,
    borderWidth: 1.5,
    borderColor: '#A7F3D0',
    overflow: 'hidden',
  },
  confirmCard: {
    width: '100%',
    maxWidth: 440,
    backgroundColor: '#FFFFFF',
    borderRadius: radii.lg,
    borderWidth: 1.5,
    borderColor: '#FECACA',
    padding: spacing.lg,
    gap: spacing.md,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: '#ECFDF5',
    borderBottomWidth: 1,
    borderBottomColor: '#D1FAE5',
  },
  modalBodyScroll: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  modalFieldsGap: { gap: spacing.md, paddingBottom: spacing.md },
  modalFooterActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
});
