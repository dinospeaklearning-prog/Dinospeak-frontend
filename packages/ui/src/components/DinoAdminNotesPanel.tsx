/// <reference path="../assets.d.ts" />
import React, { useCallback, useEffect, useRef, useState } from 'react';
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
import { DinoCard } from './DinoCard';
import { DinoAdminUnifiedLibrary } from './DinoAdminUnifiedLibrary';
import { DinoDirectPdfPanel } from './DinoDirectPdfPanel';
import {
  DiagramSpec,
  DinoStickyNoteCard,
  ExamQAItem,
  FormulaItem,
  MindMapSpec,
  NoteSectionType,
  STICKY_THEME_PALETTE,
  StickyColorTheme,
} from './DinoStickyNoteCard';
import { DinoBody, DinoHeading, DinoLabel } from './DinoText';
import { DinoTextInput } from './DinoTextInput';

export interface DinoAdminNotesPanelProps {
  apiUrl: string;
  authToken: string;
  onSessionExpired: () => void;
  geminiConfigured?: boolean;
  geminiModel?: string;
  aiStatus?: string;
  aiStatusLabel?: string;
  aiStatusDetail?: string;
  focusSection?: 'all' | 'upload' | 'manage';
  initialStudyMode?: 'ai' | 'direct';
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

interface HeadingInventoryItem {
  id?: string;
  heading: string;
  level: number;
  page: number;
  covered: boolean;
}

interface QualityIssueItem {
  id: string;
  category: string;
  severity: 'pass' | 'warning' | 'fail' | string;
  original_page?: number | null;
  generated_page?: number | null;
  message: string;
  suggestion: string;
  auto_fixable?: boolean;
}

interface QualityCheckRow {
  key: string;
  label: string;
  status: 'pass' | 'warning' | 'fail' | 'pending' | string;
  detail: string;
}

interface QualityReportOut {
  overall_status: 'pass' | 'warning' | 'fail' | 'pending' | string;
  can_publish: boolean;
  is_fallback_only: boolean;
  source_pages_total: number;
  source_pages_covered: number;
  source_page_coverage_percent: number;
  generated_pdf_pages: number;
  formula_count: number;
  qa_count: number;
  textbook_qa_count: number;
  ai_practice_qa_count: number;
  issue_count: number;
  fail_count: number;
  warning_count: number;
  checks: QualityCheckRow[];
  issues: QualityIssueItem[];
  checked_at?: string | null;
}

interface MaterialItem {
  id: number;
  class_level: number;
  subject_id: number;
  subject_name: string;
  chapter_id: number;
  chapter_number: number;
  chapter_title: string;
  title: string;
  original_filename: string;
  file_size_bytes: number;
  page_count: number;
  extracted_text_preview: string;
  extracted_text?: string;
  education_board?: string;
  language?: string;
  processing_stage?: string;
  processing_error?: string | null;
  ai_engine_used?: string;
  is_scanned_pdf?: boolean;
  rendered_page_count?: number;
  processed_page_count?: number;
  generated_page_count?: number;
  published_page_count?: number;
  published_version?: number;
  heading_inventory?: HeadingInventoryItem[];
  total_headings_count?: number;
  covered_headings_count?: number;
  heading_coverage_percent?: number;
  missing_topics?: string[];
  progress_percent?: number;
  generation_status?: string;
  generation_stage_label?: string;
  generation_method_label?: string;
  is_published?: boolean;
  published_at?: string | null;
  verification_status?: 'pass' | 'warning' | 'fail' | 'pending';
  verification_summary?: string;
  verified_at?: string | null;
  is_fallback_only?: boolean;
  quality_report?: QualityReportOut;
  notes_count: number;
  published_notes_count: number;
  uploaded_by: string;
  created_at: string;
}

interface MaterialStatusPoll {
  material_id: number;
  processing_stage: string;
  processing_error?: string | null;
  ai_engine_used: string;
  page_count: number;
  processed_page_count: number;
  generated_page_count: number;
  published_page_count: number;
  published_version: number;
  total_headings_count: number;
  covered_headings_count: number;
  heading_coverage_percent: number;
  missing_topics: string[];
  progress_percent: number;
  generation_status: string;
  generation_stage_label: string;
  generation_method_label: string;
  is_published: boolean;
  verification_status?: 'pass' | 'warning' | 'fail' | 'pending';
  verification_summary?: string;
  verified_at?: string | null;
  is_fallback_only?: boolean;
  quality_report?: QualityReportOut;
  notes_count: number;
  published_notes_count: number;
}

interface AdminNoteItem {
  id: number;
  material_id: number;
  class_level: number;
  subject_id: number;
  subject_name: string;
  chapter_id: number;
  chapter_number: number;
  chapter_title: string;
  note_order: number;
  title: string;
  summary: string;
  keywords: string[];
  definitions: string[];
  examples: string[];
  color_theme: StickyColorTheme;
  section_type?: NoteSectionType;
  language?: string;
  source_pages?: number[];
  formulas?: FormulaItem[];
  exam_qas?: ExamQAItem[];
  mind_map?: MindMapSpec | null;
  diagram_spec?: DiagramSpec | null;
  approval_status?: 'pending_review' | 'approved' | 'rejected';
  review_feedback?: string | null;
  ai_provider?: string;
  is_published: boolean;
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
const COLOR_THEMES = Object.keys(STICKY_THEME_PALETTE) as StickyColorTheme[];

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function languageDisplayLabel(lang: string | undefined, t: (en: string, ta: string) => string): string {
  if (lang === 'tamil') return t('Tamil', 'தமிழ்');
  if (lang === 'bilingual') return t('Both – English and Tamil', 'இரண்டும் – ஆங்கிலம் & தமிழ்');
  return t('English', 'ஆங்கிலம்');
}

interface SmartDropdownFieldProps {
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
}

function SmartDropdownField({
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
}: SmartDropdownFieldProps) {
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
          disabled && styles.dropdownTriggerDisabled,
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
              <Text style={styles.pickerTitle}>
                {icon} {label}
              </Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => setOpen(false)}
                style={styles.pickerCloseBtn}
              >
                <Text style={styles.pickerCloseText}>✕</Text>
              </Pressable>
            </View>

            <ScrollView style={styles.pickerScroll} showsVerticalScrollIndicator>
              <View style={styles.pickerOptionsList}>
                {options.length === 0 ? (
                  <View style={styles.pickerEmpty}>
                    <DinoBody muted>No options saved yet. Add one below.</DinoBody>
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
                            <Text style={styles.pickerOptionSub}>{opt.sublabel}</Text>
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

export function DinoAdminNotesPanel({
  apiUrl,
  authToken,
  onSessionExpired,
  geminiConfigured = false,
  geminiModel = 'auto',
  aiStatus,
  aiStatusLabel,
  focusSection = 'all',
  initialStudyMode = 'ai',
}: DinoAdminNotesPanelProps) {
  const { width } = useResponsive();
  const { t } = useLanguage();
  const isTwoColumn = width >= 720;
  const isWideActions = width >= 480;

  const [studyMode, setStudyMode] = useState<'ai' | 'direct'>(initialStudyMode);

  useEffect(() => {
    setStudyMode(initialStudyMode);
  }, [initialStudyMode]);

  const [selectedClass, setSelectedClass] = useState<number>(12);
  const [educationBoard, setEducationBoard] = useState<string>('Tamil Nadu State Board');
  const [language, setLanguage] = useState<'english' | 'tamil' | 'bilingual'>('english');
  const [subjects, setSubjects] = useState<SubjectItem[]>([]);
  const [selectedSubjectId, setSelectedSubjectId] = useState<number | null>(null);
  const [chapters, setChapters] = useState<ChapterItem[]>([]);
  const [selectedChapterId, setSelectedChapterId] = useState<number | null>(null);

  // Add New Subject / Add New Chapter inline toggles
  const [showAddSubjectForm, setShowAddSubjectForm] = useState(false);
  const [newSubjectName, setNewSubjectName] = useState('');
  const [showAddChapterForm, setShowAddChapterForm] = useState(false);
  const [newChapterNum, setNewChapterNum] = useState('1');
  const [newChapterTitle, setNewChapterTitle] = useState('');

  // Upload form & Dropzone state
  const [materialTitle, setMaterialTitle] = useState('');
  const [selectedWebFile, setSelectedWebFile] = useState<File | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [fileInputKey, setFileInputKey] = useState(0);
  const hiddenFileInputRef = useRef<HTMLInputElement | null>(null);

  // Loaded materials & notes
  const [materials, setMaterials] = useState<MaterialItem[]>([]);
  const [notes, setNotes] = useState<AdminNoteItem[]>([]);
  const [activeMaterialId, setActiveMaterialId] = useState<number | null>(null);

  // Job progress / busy status
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [activePollMaterialId, setActivePollMaterialId] = useState<number | null>(null);
  const [liveStatus, setLiveStatus] = useState<MaterialStatusPoll | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [uploadStageLabel, setUploadStageLabel] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Editor & preview states
  const [showNotesEditor, setShowNotesEditor] = useState(focusSection === 'manage');
  const [editingNoteId, setEditingNoteId] = useState<number | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editSummary, setEditSummary] = useState('');
  const [editKeywords, setEditKeywords] = useState('');
  const [editDefinitions, setEditDefinitions] = useState('');
  const [editExamples, setEditExamples] = useState('');
  const [editColor, setEditColor] = useState<StickyColorTheme>('sunny_amber');
  const [rejectReason, setRejectReason] = useState('Needs review before publishing.');

  const [editingExtractedId, setEditingExtractedId] = useState<number | null>(null);
  const [editedExtractedText, setEditedExtractedText] = useState('');
  const [showMissingTopics, setShowMissingTopics] = useState(false);

  const [noteStatusFilter, setNoteStatusFilter] = useState<
    'all' | 'draft' | 'published' | 'rejected'
  >('all');

  const [previewPdfState, setPreviewPdfState] = useState<{
    open: boolean;
    title: string;
    blobUrl: string | null;
    material: MaterialItem | null;
  }>({ open: false, title: '', blobUrl: null, material: null });

  const [confirmPublishTarget, setConfirmPublishTarget] = useState<
    | { kind: 'note'; note: AdminNoteItem }
    | { kind: 'all'; material: MaterialItem }
    | null
  >(null);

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
      const res = await fetch(`${apiUrl}/admin/chapters?subject_id=${subjectId}`, {
        headers: authHeaders(),
      });
      if (!res.ok) {
        await handleApiError(res, 'Failed to load chapters.');
        return;
      }
      const list = (await res.json()) as ChapterItem[];
      setChapters(list);
      setSelectedChapterId((prev) =>
        list.some((c) => c.id === prev) ? prev : list[0]?.id ?? null
      );
    },
    [apiUrl, authHeaders, handleApiError]
  );

  const loadMaterialsAndNotes = useCallback(
    async (
      classLevel: number,
      subjectId: number | null,
      chapterId: number | null,
      loadAllInLibrary = false
    ) => {
      const matParams = new URLSearchParams();
      if (!loadAllInLibrary) {
        matParams.set('class_level', String(classLevel));
        if (subjectId !== null) matParams.set('subject_id', String(subjectId));
        if (chapterId !== null) matParams.set('chapter_id', String(chapterId));
      }

      const [matRes, notesRes] = await Promise.all([
        fetch(`${apiUrl}/admin/materials?${matParams.toString()}`, {
          headers: authHeaders(),
        }),
        fetch(`${apiUrl}/admin/notes?${matParams.toString()}`, {
          headers: authHeaders(),
        }),
      ]);

      if (!matRes.ok) {
        await handleApiError(matRes, 'Failed to load study materials.');
        return;
      }
      if (!notesRes.ok) {
        await handleApiError(notesRes, 'Failed to load generated notes.');
        return;
      }

      const matList = (await matRes.json()) as MaterialItem[];
      const noteList = (await notesRes.json()) as AdminNoteItem[];
      setMaterials(matList);
      setNotes(noteList);
      setActiveMaterialId((prev) =>
        matList.some((m) => m.id === prev) ? prev : matList[0]?.id ?? null
      );

      // Resume background status polling automatically if page reloaded mid-job
      const runningMat = matList.find(
        (m) => m.generation_status === 'running' || m.generation_status === 'queued'
      );
      if (runningMat) {
        setActivePollMaterialId(runningMat.id);
      }
    },
    [apiUrl, authHeaders, handleApiError]
  );

  useEffect(() => {
    setErrorMessage(null);
    void loadSubjects(selectedClass, educationBoard);
  }, [selectedClass, educationBoard, loadSubjects]);

  useEffect(() => {
    void loadChapters(selectedSubjectId);
  }, [selectedSubjectId, loadChapters]);

  useEffect(() => {
    void loadMaterialsAndNotes(
      selectedClass,
      selectedSubjectId,
      selectedChapterId,
      focusSection === 'manage'
    );
  }, [
    selectedClass,
    selectedSubjectId,
    selectedChapterId,
    focusSection,
    loadMaterialsAndNotes,
  ]);

  useEffect(() => {
    if (focusSection === 'manage') {
      setShowNotesEditor(true);
    }
  }, [focusSection]);

  // Persistent polling for async background Smart Notes generation (survives reload!)
  useEffect(() => {
    if (activePollMaterialId === null) {
      setLiveStatus(null);
      return;
    }

    let cancelled = false;
    const poll = async () => {
      try {
        const res = await fetch(
          `${apiUrl}/admin/materials/${activePollMaterialId}/status`,
          { headers: authHeaders() }
        );
        if (res.status === 401) {
          onSessionExpired();
          return;
        }
        if (!res.ok) return;
        const st = (await res.json()) as MaterialStatusPoll;
        if (cancelled) return;
        setLiveStatus(st);
        setUploadProgress(st.progress_percent);
        setUploadStageLabel(st.generation_stage_label);

        if (
          st.generation_status === 'ready' ||
          st.generation_status === 'paused_quota' ||
          st.generation_status === 'failed' ||
          (st.generation_status === 'idle' && st.notes_count > 0)
        ) {
          setActivePollMaterialId(null);
          setBusyAction(null);
          setUploadProgress(null);
          setUploadStageLabel(null);
          await loadMaterialsAndNotes(
            selectedClass,
            selectedSubjectId,
            selectedChapterId,
            focusSection === 'manage'
          );
          setActiveMaterialId(st.material_id);
          if (st.generation_status === 'ready') {
            setStatusMessage(
              t(
                `Smart Notes ready! ${st.generated_page_count} handwritten pages generated (${st.covered_headings_count}/${st.total_headings_count} headings, ${st.heading_coverage_percent}% coverage).`,
                `ஸ்மார்ட் குறிப்புகள் தயார்! ${st.generated_page_count} பக்கங்கள் உருவாக்கப்பட்டன.`
              )
            );
          } else if (st.generation_status === 'paused_quota') {
            setErrorMessage(
              st.processing_error ||
                t(
                  'Gemini Free-Tier quota paused processing. Resume when quota resets or finish with Local Extractive Fallback.',
                  'Gemini இலவச வரம்பு முடிந்ததால் நிறுத்தப்பட்டது. மீண்டும் தொடரவும் அல்லது உள்ளூர் இயந்திரத்தைப் பயன்படுத்தவும்.'
                )
            );
          } else if (st.processing_error) {
            setErrorMessage(st.processing_error);
          }
        }
      } catch {
        // retry on next interval
      }
    };

    void poll();
    const timer = setInterval(() => void poll(), 1300);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [
    activePollMaterialId,
    apiUrl,
    authHeaders,
    focusSection,
    loadMaterialsAndNotes,
    onSessionExpired,
    selectedChapterId,
    selectedClass,
    selectedSubjectId,
    t,
  ]);

  function handleSelectedPdfFile(file: File | null) {
    setErrorMessage(null);
    if (!file) {
      setSelectedWebFile(null);
      return;
    }
    if (!file.name.toLowerCase().endsWith('.pdf')) {
      setErrorMessage(
        t('Only valid .pdf files are allowed.', 'செல்லுபடியாகும் .pdf கோப்புகள் மட்டுமே அனுமதிக்கப்படும்.')
      );
      return;
    }
    if (file.size === 0) {
      setErrorMessage(t('The selected PDF file is empty.', 'தேர்ந்தெடுக்கப்பட்ட PDF கோப்பு காலியாக உள்ளது.'));
      return;
    }
    if (file.size > 25 * 1024 * 1024) {
      setErrorMessage(
        t(
          'PDF exceeds the 25 MB limit. Please upload a smaller chapter PDF.',
          'PDF கோப்பு 25 MB வரம்பை மீறுகிறது.'
        )
      );
      return;
    }
    setSelectedWebFile(file);
    if (!materialTitle.trim()) {
      const ch = chapters.find((c) => c.id === selectedChapterId);
      setMaterialTitle(ch ? ch.title : file.name.replace(/\.pdf$/i, ''));
    }
  }

  async function handleCreateSubject() {
    setErrorMessage(null);
    setStatusMessage(null);
    if (newSubjectName.trim().length < 2) {
      setErrorMessage(t('Enter a subject name (at least 2 characters).', 'பாடத்தின் பெயரை உள்ளிடவும்.'));
      return;
    }

    setBusyAction('create-subject');
    try {
      const res = await fetch(`${apiUrl}/admin/subjects`, {
        method: 'POST',
        headers: { ...authHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify({
          class_level: selectedClass,
          name: newSubjectName.trim(),
          education_board: educationBoard,
        }),
      });
      if (!res.ok) {
        await handleApiError(res, 'Could not create subject.');
        return;
      }
      const created = (await res.json()) as SubjectItem;
      setNewSubjectName('');
      setShowAddSubjectForm(false);
      setStatusMessage(`Added subject "${created.name}" to Class ${selectedClass} (${educationBoard}).`);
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
      setErrorMessage(t('Select or add a Subject first.', 'முதலில் பாடத்தைத் தேர்ந்தெடுக்கவும்.'));
      return;
    }
    const chNum = Number.parseInt(newChapterNum, 10);
    if (!Number.isFinite(chNum) || chNum < 1) {
      setErrorMessage(t('Enter a valid chapter number (1 or higher).', 'சரியான அத்தியாய எண்ணை உள்ளிடவும்.'));
      return;
    }
    if (newChapterTitle.trim().length < 2) {
      setErrorMessage(t('Enter a chapter name (at least 2 characters).', 'அத்தியாயப் பெயரை உள்ளிடவும்.'));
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
        await handleApiError(res, 'Could not create chapter.');
        return;
      }
      const created = (await res.json()) as ChapterItem;
      setNewChapterTitle('');
      setNewChapterNum(String(chNum + 1));
      setShowAddChapterForm(false);
      setStatusMessage(`Added Chapter ${created.chapter_number}: "${created.title}".`);
      await loadChapters(selectedSubjectId);
      setSelectedChapterId(created.id);
    } finally {
      setBusyAction(null);
    }
  }

  async function triggerBackgroundGeneration(
    materialId: number,
    options: { resume?: boolean; allowFallback?: boolean; regenerate?: boolean; missingOnly?: boolean } = {}
  ) {
    const endpoint = options.regenerate
      ? `${apiUrl}/admin/materials/${materialId}/regenerate`
      : `${apiUrl}/admin/materials/${materialId}/generate-notes`;

    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { ...authHeaders(), 'Content-Type': 'application/json' },
      body: JSON.stringify({
        language,
        education_board: educationBoard,
        background: true,
        resume: options.resume ?? true,
        allow_fallback: options.allowFallback ?? true,
        regenerate_missing_only: options.missingOnly ?? false,
      }),
    });
    if (!res.ok) {
      await handleApiError(res, 'Failed to start Smart Notes generation.');
      setBusyAction(null);
      return;
    }
    setActiveMaterialId(materialId);
    setActivePollMaterialId(materialId);
  }

  async function handleGenerateSmartNotesCta() {
    setErrorMessage(null);
    setStatusMessage(null);

    if (selectedSubjectId === null || selectedChapterId === null) {
      setErrorMessage(
        t(
          'Select Class, Education Board, Subject, and Chapter (or click + Add New Chapter) first.',
          'வகுப்பு, வாரியம், பாடம் மற்றும் அத்தியாயத்தைத் தேர்ந்தெடுக்கவும்.'
        )
      );
      return;
    }

    // Case 1: Admin selected a new PDF file -> Upload original PDF (private) then queue background generation
    if (selectedWebFile) {
      const selectedChap = chapters.find((c) => c.id === selectedChapterId);
      const effectiveTitle =
        materialTitle.trim().length >= 2
          ? materialTitle.trim()
          : selectedChap
            ? selectedChap.title
            : selectedWebFile.name.replace(/\.pdf$/i, '');

      setBusyAction('upload-pdf');
      setUploadProgress(5);
      setUploadStageLabel(
        t('Stage 1/10: Uploading private Original PDF...', 'நிலை 1/10: மூல PDF பதிவேற்றுகிறது...')
      );

      try {
        const formData = new FormData();
        formData.append('class_level', String(selectedClass));
        formData.append('subject_id', String(selectedSubjectId));
        formData.append('chapter_id', String(selectedChapterId));
        formData.append('title', effectiveTitle);
        formData.append('education_board', educationBoard);
        formData.append('language', language);
        formData.append('auto_generate', 'false');
        formData.append('file', selectedWebFile);

        const uploadResponse = await new Promise<{ status: number; body: any }>((resolve, reject) => {
          if (Platform.OS === 'web' && typeof XMLHttpRequest !== 'undefined') {
            const xhr = new XMLHttpRequest();
            xhr.open('POST', `${apiUrl}/admin/materials/upload`, true);
            xhr.setRequestHeader('Authorization', `Bearer ${authToken}`);

            xhr.upload.onprogress = (evt) => {
              if (evt.lengthComputable && evt.total > 0) {
                const pct = Math.min(18, Math.max(6, Math.round((evt.loaded / evt.total) * 18)));
                setUploadProgress(pct);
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

            xhr.onerror = () => reject(new Error('Network error during PDF upload.'));
            xhr.send(formData);
          } else {
            fetch(`${apiUrl}/admin/materials/upload`, {
              method: 'POST',
              headers: authHeaders(),
              body: formData,
            })
              .then(async (res) => resolve({ status: res.status, body: await res.json().catch(() => null) }))
              .catch(reject);
          }
        });

        if (uploadResponse.status === 401) {
          onSessionExpired();
          return;
        }
        if (uploadResponse.status < 200 || uploadResponse.status >= 300) {
          setErrorMessage(
            uploadResponse.body?.error?.message ||
              uploadResponse.body?.detail ||
              t('PDF upload failed.', 'PDF பதிவேற்றம் தோல்வியடைந்தது.')
          );
          setBusyAction(null);
          setUploadProgress(null);
          setUploadStageLabel(null);
          return;
        }

        const uploaded = uploadResponse.body as MaterialItem;
        setSelectedWebFile(null);
        setMaterialTitle('');
        setFileInputKey((k) => k + 1);
        setActiveMaterialId(uploaded.id);
        await loadMaterialsAndNotes(
          selectedClass,
          selectedSubjectId,
          selectedChapterId,
          focusSection === 'manage'
        );

        await triggerBackgroundGeneration(uploaded.id, {
          resume: false,
          allowFallback: true,
        });
      } catch {
        setErrorMessage(
          t(
            'Unable to upload PDF. Please check connection and retry.',
            'PDF பதிவேற்ற முடியவில்லை. மீண்டும் முயற்சிக்கவும்.'
          )
        );
        setBusyAction(null);
        setUploadProgress(null);
        setUploadStageLabel(null);
      }
      return;
    }

    // Case 2: Generate / Regenerate for active existing uploaded material
    if (activeMaterial) {
      setBusyAction(`gen-${activeMaterial.id}`);
      await triggerBackgroundGeneration(activeMaterial.id, {
        resume: activeMaterial.generation_status === 'paused_quota',
        allowFallback: true,
      });
      return;
    }

    setErrorMessage(
      t(
        'Drag & drop or browse a .pdf file before clicking Generate Smart Notes.',
        'தயவுசெய்து ஒரு .pdf கோப்பைத் தேர்ந்தெடுக்கவும்.'
      )
    );
  }

  async function handleExportAdminPdf(mat: MaterialItem) {
    setErrorMessage(null);
    setBusyAction(`exp-${mat.id}`);
    const out = await openAuthenticatedPdf(
      `${apiUrl}/admin/materials/${mat.id}/export-pdf`,
      authToken,
      `DinoSpeak_Class${mat.class_level}_Ch${mat.chapter_number}_SmartNotes.pdf`,
      'download'
    );
    setBusyAction(null);
    if (!out.ok) {
      setErrorMessage(out.message || 'Could not export Smart Notes PDF.');
    } else {
      setStatusMessage(
        t(
          `Downloaded Smart Notes PDF for "${mat.title}".`,
          `"${mat.title}" ஸ்மார்ட் குறிப்புகள் PDF பதிவிறக்கப்பட்டது.`
        )
      );
    }
  }

  async function handlePreviewPdf(mat: MaterialItem) {
    setErrorMessage(null);
    setBusyAction(`prev-${mat.id}`);
    const fetched = await fetchAuthenticatedPdfBlobUrl(
      `${apiUrl}/admin/materials/${mat.id}/export-pdf?inline=true`,
      authToken
    );
    setBusyAction(null);
    if (!fetched.ok || !fetched.blobUrl) {
      setErrorMessage(fetched.message || 'Unable to preview Smart Notes PDF.');
      return;
    }
    if (previewPdfState.blobUrl) {
      revokeBlobUrl(previewPdfState.blobUrl);
    }
    setPreviewPdfState({
      open: true,
      title: mat.title,
      blobUrl: fetched.blobUrl,
      material: mat,
    });
  }

  function closePreviewPdf() {
    if (previewPdfState.blobUrl) {
      revokeBlobUrl(previewPdfState.blobUrl);
    }
    setPreviewPdfState({ open: false, title: '', blobUrl: null, material: null });
  }

  async function handleSaveDraftAll(materialId: number) {
    setErrorMessage(null);
    setStatusMessage(null);
    setBusyAction(`draftall-${materialId}`);
    try {
      const res = await fetch(`${apiUrl}/admin/materials/${materialId}/save-draft`, {
        method: 'POST',
        headers: authHeaders(),
      });
      if (!res.ok) {
        await handleApiError(res, 'Could not save notes as draft.');
        return;
      }
      setStatusMessage(
        t(
          'Saved Smart Notes as Draft (hidden from students until published).',
          'ஸ்மார்ட் குறிப்புகள் வரைவாக (Draft) சேமிக்கப்பட்டன.'
        )
      );
      await loadMaterialsAndNotes(
        selectedClass,
        selectedSubjectId,
        selectedChapterId,
        focusSection === 'manage'
      );
    } finally {
      setBusyAction(null);
    }
  }

  async function handleVerifyMaterial(materialId: number) {
    setErrorMessage(null);
    setStatusMessage(null);
    setBusyAction(`verify-${materialId}`);
    try {
      const res = await fetch(`${apiUrl}/admin/materials/${materialId}/verify`, {
        method: 'POST',
        headers: authHeaders(),
      });
      if (!res.ok) {
        await handleApiError(res, 'Could not run automatic quality verification.');
        return;
      }
      const st = (await res.json()) as MaterialStatusPoll;
      await loadMaterialsAndNotes(
        selectedClass,
        selectedSubjectId,
        selectedChapterId,
        focusSection === 'manage'
      );
      setStatusMessage(
        st.verification_summary ||
          t(
            `Verification finished (${(st.verification_status || 'pending').toUpperCase()}).`,
            `தரச் சரிபார்ப்பு முடிந்தது (${(st.verification_status || 'pending').toUpperCase()}).`
          )
      );
    } finally {
      setBusyAction(null);
    }
  }

  async function handleFixDetectedIssues(materialId: number) {
    setErrorMessage(null);
    setStatusMessage(null);
    setBusyAction(`fix-${materialId}`);
    try {
      const res = await fetch(`${apiUrl}/admin/materials/${materialId}/fix-issues`, {
        method: 'POST',
        headers: authHeaders(),
      });
      if (!res.ok) {
        await handleApiError(res, 'Could not repair detected Smart Notes issues.');
        return;
      }
      const data = await res.json();
      await loadMaterialsAndNotes(
        selectedClass,
        selectedSubjectId,
        selectedChapterId,
        focusSection === 'manage'
      );
      setStatusMessage(
        data.verification_summary ||
          t(
            'Repaired detected Smart Notes issues and re-verified draft PDF.',
            'கண்டறியப்பட்ட சிக்கல்கள் சரிசெய்யப்பட்டு மீண்டும் சரிபார்க்கப்பட்டது.'
          )
      );
    } finally {
      setBusyAction(null);
    }
  }

  async function handleConfirmPublish() {
    if (!confirmPublishTarget) return;
    setErrorMessage(null);
    setStatusMessage(null);
    const target = confirmPublishTarget;
    setConfirmPublishTarget(null);

    if (target.kind === 'all') {
      setBusyAction(`puball-${target.material.id}`);
      try {
        const res = await fetch(
          `${apiUrl}/admin/materials/${target.material.id}/publish-all`,
          {
            method: 'POST',
            headers: authHeaders(),
          }
        );
        if (!res.ok) {
          await handleApiError(res, 'Could not publish Smart Notes.');
          return;
        }
        const published = (await res.json()) as AdminNoteItem[];
        setStatusMessage(
          t(
            `Published "${target.material.title}" (${published.length} sections) to Class ${target.material.class_level} students!`,
            `"${target.material.title}" வகுப்பு ${target.material.class_level} மாணவர்களுக்கு வெளியிடப்பட்டது!`
          )
        );
        await loadMaterialsAndNotes(
          selectedClass,
          selectedSubjectId,
          selectedChapterId,
          focusSection === 'manage'
        );
      } finally {
        setBusyAction(null);
      }
    } else {
      await handleTogglePublish(target.note);
    }
  }

  async function handleTogglePublish(note: AdminNoteItem) {
    setErrorMessage(null);
    setBusyAction(`pub-${note.id}`);
    try {
      const res = await fetch(`${apiUrl}/admin/notes/${note.id}/publish`, {
        method: 'POST',
        headers: { ...authHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ publish: !note.is_published }),
      });
      if (!res.ok) {
        await handleApiError(res, 'Could not update publish status.');
        return;
      }
      setStatusMessage(
        !note.is_published
          ? `Published "${note.title}" for Class ${note.class_level}.`
          : `Unpublished "${note.title}" (moved to Draft).`
      );
      await loadMaterialsAndNotes(
        selectedClass,
        selectedSubjectId,
        selectedChapterId,
        focusSection === 'manage'
      );
    } finally {
      setBusyAction(null);
    }
  }

  async function handleRejectNote(noteId: number) {
    setErrorMessage(null);
    setBusyAction(`rej-${noteId}`);
    try {
      const res = await fetch(`${apiUrl}/admin/notes/${noteId}/reject`, {
        method: 'POST',
        headers: { ...authHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: rejectReason.trim() || 'Needs revision.' }),
      });
      if (!res.ok) {
        await handleApiError(res, 'Could not reject note.');
        return;
      }
      setStatusMessage(`Marked note #${noteId} as rejected (hidden from students).`);
      await loadMaterialsAndNotes(
        selectedClass,
        selectedSubjectId,
        selectedChapterId,
        focusSection === 'manage'
      );
    } finally {
      setBusyAction(null);
    }
  }

  async function handleSaveExtractedText(materialId: number) {
    setErrorMessage(null);
    setStatusMessage(null);
    if (editedExtractedText.trim().length < 10) {
      setErrorMessage(t('Extracted text must be at least 10 characters.', 'குறைந்தது 10 எழுத்துக்கள் தேவை.'));
      return;
    }
    setBusyAction(`saveext-${materialId}`);
    try {
      const res = await fetch(`${apiUrl}/admin/materials/${materialId}/extracted-text`, {
        method: 'PATCH',
        headers: { ...authHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ extracted_text: editedExtractedText.trim() }),
      });
      if (!res.ok) {
        await handleApiError(res, 'Could not save extracted content.');
        return;
      }
      setEditingExtractedId(null);
      setStatusMessage(
        t(
          'Saved updated source text. Click Regenerate to rebuild Smart Notes PDF.',
          'திருத்தப்பட்ட உரை சேமிக்கப்பட்டது. இப்போது மீண்டும் உருவாக்கலாம்.'
        )
      );
      await loadMaterialsAndNotes(
        selectedClass,
        selectedSubjectId,
        selectedChapterId,
        focusSection === 'manage'
      );
    } finally {
      setBusyAction(null);
    }
  }

  function startEditingNote(note: AdminNoteItem) {
    setEditingNoteId(note.id);
    setEditTitle(note.title);
    setEditSummary(note.summary);
    setEditKeywords(note.keywords.join(', '));
    setEditDefinitions(note.definitions.join('\n'));
    setEditExamples(note.examples.join('\n'));
    setEditColor(note.color_theme);
  }

  async function handleSaveNoteEdit(noteId: number) {
    setErrorMessage(null);
    setBusyAction(`save-${noteId}`);
    try {
      const res = await fetch(`${apiUrl}/admin/notes/${noteId}`, {
        method: 'PATCH',
        headers: { ...authHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: editTitle.trim(),
          summary: editSummary.trim(),
          keywords: editKeywords
            .split(',')
            .map((k) => k.trim())
            .filter(Boolean),
          definitions: editDefinitions
            .split('\n')
            .map((d) => d.trim())
            .filter(Boolean),
          examples: editExamples
            .split('\n')
            .map((e) => e.trim())
            .filter(Boolean),
          color_theme: editColor,
        }),
      });
      if (!res.ok) {
        await handleApiError(res, 'Could not save note changes.');
        return;
      }
      setEditingNoteId(null);
      setStatusMessage(
        t(
          'Saved note changes & re-rendered Smart Notes PDF!',
          'குறிப்பு மாற்றங்கள் சேமிக்கப்பட்டு PDF புதுப்பிக்கப்பட்டது!'
        )
      );
      await loadMaterialsAndNotes(
        selectedClass,
        selectedSubjectId,
        selectedChapterId,
        focusSection === 'manage'
      );
    } finally {
      setBusyAction(null);
    }
  }

  async function handleDeleteNote(noteId: number) {
    setErrorMessage(null);
    setBusyAction(`delnote-${noteId}`);
    try {
      const res = await fetch(`${apiUrl}/admin/notes/${noteId}`, {
        method: 'DELETE',
        headers: authHeaders(),
      });
      if (!res.ok) {
        await handleApiError(res, 'Could not delete note.');
        return;
      }
      setStatusMessage(`Deleted note #${noteId} and refreshed PDF.`);
      await loadMaterialsAndNotes(
        selectedClass,
        selectedSubjectId,
        selectedChapterId,
        focusSection === 'manage'
      );
    } finally {
      setBusyAction(null);
    }
  }

  async function handleDeleteMaterial(materialId: number) {
    setErrorMessage(null);
    setBusyAction(`delmat-${materialId}`);
    try {
      const res = await fetch(`${apiUrl}/admin/materials/${materialId}`, {
        method: 'DELETE',
        headers: authHeaders(),
      });
      if (!res.ok) {
        await handleApiError(res, 'Could not delete PDF material.');
        return;
      }
      setStatusMessage('Deleted uploaded PDF and its generated Smart Notes.');
      await loadMaterialsAndNotes(
        selectedClass,
        selectedSubjectId,
        selectedChapterId,
        focusSection === 'manage'
      );
    } finally {
      setBusyAction(null);
    }
  }

  const activeSubject = subjects.find((s) => s.id === selectedSubjectId) ?? null;
  const activeChapter = chapters.find((c) => c.id === selectedChapterId) ?? null;
  const activeMaterial =
    materials.find((m) => m.id === activeMaterialId) ?? materials[0] ?? null;

  const baseDisplayedNotes = activeMaterial
    ? notes.filter((n) => n.material_id === activeMaterial.id)
    : notes;

  const draftCount = baseDisplayedNotes.filter(
    (n) => !n.is_published && n.approval_status !== 'rejected'
  ).length;
  const publishedCount = baseDisplayedNotes.filter((n) => n.is_published).length;
  const rejectedCount = baseDisplayedNotes.filter(
    (n) => n.approval_status === 'rejected'
  ).length;

  const displayedNotes = baseDisplayedNotes.filter((n) => {
    if (noteStatusFilter === 'draft') {
      return !n.is_published && n.approval_status !== 'rejected';
    }
    if (noteStatusFilter === 'published') return n.is_published;
    if (noteStatusFilter === 'rejected') return n.approval_status === 'rejected';
    return true;
  });

  const isRunningJob =
    activePollMaterialId !== null ||
    busyAction === 'upload-pdf' ||
    (busyAction !== null && busyAction.startsWith('gen-'));

  const effectiveProgressPct =
    liveStatus?.progress_percent ??
    uploadProgress ??
    (activeMaterial?.generation_status === 'running' ? activeMaterial.progress_percent ?? 25 : null);

  const effectiveProgressLabel =
    liveStatus?.generation_stage_label ||
    uploadStageLabel ||
    (activeMaterial?.generation_status === 'running'
      ? activeMaterial.generation_stage_label
      : null);

  const isActiveGemini =
    (activeMaterial?.ai_engine_used ?? '').toLowerCase().startsWith('gemini');
  const activeStatusIsReady =
    Boolean(activeMaterial) &&
    activeMaterial!.notes_count > 0 &&
    (activeMaterial!.generation_status === 'ready' ||
      (!activeMaterial!.generation_status && activeMaterial!.processing_stage === 'completed'));

  return (
    <View style={styles.container}>
      {/* =====================================================================
          UNIFIED MY SMART NOTES LIBRARY (FOCUS = MANAGE)
          Shows BOTH AI Smart Notes & directly uploaded PDFs in ONE library!
         ===================================================================== */}
      {focusSection === 'manage' ? (
        <>
          <DinoAdminUnifiedLibrary
            apiUrl={apiUrl}
            authToken={authToken}
            onSessionExpired={onSessionExpired}
            onOpenAiNoteEditor={(matId) => {
              setActiveMaterialId(matId);
              setShowNotesEditor(true);
            }}
          />
          {showNotesEditor && activeMaterial ? (
            <DinoCard tone="green" softBackground>
              <View style={styles.notesSectionHeader}>
                <DinoHeading variant="h3">
                  📝 {t('Editing Sticky Cards:', 'குறிப்பு அட்டைகள்:')} {activeMaterial.title}
                </DinoHeading>
                <DinoButton
                  label={t('✕ Close Card Editor', '✕ மூடு')}
                  variant="outline"
                  onPress={() => setShowNotesEditor(false)}
                />
              </View>
            </DinoCard>
          ) : null}
        </>
      ) : (
        <>
          {/* Two Clear Admin Upload Methods: Option 1 (AI Smart Notes) & Option 2 (Direct PDF Upload) */}
          <View style={styles.modeSwitcherBar}>
            <Pressable
              accessibilityRole="button"
              onPress={() => setStudyMode('ai')}
              style={({ pressed }) => [
                styles.modeTab,
                studyMode === 'ai' && styles.modeTabAiActive,
                pressed && { opacity: 0.92 },
              ]}
            >
              <Text
                style={[
                  styles.modeTabTitle,
                  studyMode === 'ai' && styles.modeTabAiTitleActive,
                ]}
              >
                ✨ {t('AI Smart Notes', 'AI ஸ்மார்ட் குறிப்புகள்')}
              </Text>
              <Text
                style={[
                  styles.modeTabSub,
                  studyMode === 'ai' && styles.modeTabSubActive,
                ]}
              >
                {t(
                  'Upload PDF → Generate Smart Notes → Preview → Publish',
                  'AI மூலம் கையெழுத்து வடிவ குறிப்புகள் உருவாக்கு'
                )}
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              onPress={() => setStudyMode('direct')}
              style={({ pressed }) => [
                styles.modeTab,
                studyMode === 'direct' && styles.modeTabDirectActive,
                pressed && { opacity: 0.92 },
              ]}
            >
              <Text
                style={[
                  styles.modeTabTitle,
                  studyMode === 'direct' && styles.modeTabDirectTitleActive,
                ]}
              >
                📄 {t('Direct PDF Upload', 'நேரடி PDF பதிவேற்றம்')}
              </Text>
              <Text
                style={[
                  styles.modeTabSub,
                  studyMode === 'direct' && styles.modeTabSubActive,
                ]}
              >
                {t(
                  'Upload original study PDF directly (appears in My Smart Notes)',
                  'அசல் PDF-ஐ நேரடியாகப் பதிவேற்று (என் ஸ்மார்ட் குறிப்புகளில் தோன்றும்)'
                )}
              </Text>
            </Pressable>
          </View>
        </>
      )}

      {focusSection !== 'manage' && studyMode === 'direct' ? (
        <DinoDirectPdfPanel
          apiUrl={apiUrl}
          authToken={authToken}
          onSessionExpired={onSessionExpired}
          focusSection="upload"
        />
      ) : (
        <>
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

      {/* =====================================================================
          REFERENCE IMAGE 1 — GENERATE SMART NOTES FORM
         ===================================================================== */}
      {focusSection !== 'manage' ? (
        <View style={styles.ref1ShellCard}>
          {/* Form Header */}
          <View style={styles.ref1HeaderRow}>
            <View style={styles.ref1TitleWrap}>
              <View style={styles.ref1IconBadge}>
                <Text style={styles.ref1IconText}>✨📄</Text>
              </View>
              <View style={styles.flexShrink}>
                <DinoHeading variant="h1" color="#1E293B">
                  {t('Generate Smart Notes', 'ஸ்மார்ட் குறிப்புகள் உருவாக்கு')}
                </DinoHeading>
                <DinoBody muted>
                  {t(
                    'Upload a textbook PDF and create colourful, exam-ready Smart Notes with Gemini AI.',
                    'பாடநூல் PDF-ஐ பதிவேற்றி வண்ணமயமான கையெழுத்து வடிவ ஸ்மார்ட் குறிப்புகளை உருவாக்கவும்.'
                  )}
                </DinoBody>
              </View>
            </View>
            <View style={styles.ref1RightBadgeGroup}>
              <View style={styles.aiStatusPill}>
                <Text style={styles.aiStatusPillText}>
                  {aiStatus === 'gemini_connected' || geminiConfigured
                    ? `🟢 Gemini Free Tier (${geminiModel})`
                    : aiStatusLabel || '🟡 Local Extractive Engine'}
                </Text>
              </View>
              <Image source={dinoBuddy} style={styles.ref1DinoImg} resizeMode="contain" />
            </View>
          </View>

          {/* 2-Column Desktop / 1-Column Mobile Dropdown Form Grid */}
          <View style={[styles.formGrid, isTwoColumn && styles.formGridTwoCol]}>
            <View style={isTwoColumn ? styles.gridColHalf : styles.gridColFull}>
              <SmartDropdownField
                label={t('Class', 'வகுப்பு')}
                icon="🎓"
                valueLabel={t(`Class ${selectedClass}`, `வகுப்பு ${selectedClass}`)}
                placeholder={t('Select Class', 'வகுப்பைத் தேர்ந்தெடு')}
                selectedValue={String(selectedClass)}
                options={ALL_CLASS_LEVELS.map((cls) => ({
                  value: String(cls),
                  label: t(`Class ${cls}`, `வகுப்பு ${cls}`),
                  sublabel: cls >= 10 ? t('Public Exam Board Priority', 'பொதுத்தேர்வு முன்னுரிமை') : undefined,
                }))}
                onSelect={(val) => setSelectedClass(Number(val))}
              />
            </View>

            <View style={isTwoColumn ? styles.gridColHalf : styles.gridColFull}>
              <SmartDropdownField
                label={t('Education Board', 'கல்வி வாரியம்')}
                icon="🏛️"
                valueLabel={educationBoard}
                placeholder={t('Select Education Board', 'கல்வி வாரியத்தைத் தேர்ந்தெடு')}
                selectedValue={educationBoard}
                options={BOARDS.map((b) => ({
                  value: b,
                  label: b,
                }))}
                onSelect={(val) => setEducationBoard(val)}
              />
            </View>

            <View style={isTwoColumn ? styles.gridColHalf : styles.gridColFull}>
              <SmartDropdownField
                label={t('Subject', 'பாடம்')}
                icon="⚗️"
                valueLabel={activeSubject?.name ?? ''}
                placeholder={t('Select Subject', 'பாடத்தைத் தேர்ந்தெடு')}
                selectedValue={selectedSubjectId !== null ? String(selectedSubjectId) : ''}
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
              <SmartDropdownField
                label={t('Chapter', 'அத்தியாயம்')}
                icon="📖"
                valueLabel={
                  activeChapter
                    ? `Ch. ${activeChapter.chapter_number} – ${activeChapter.title}`
                    : ''
                }
                placeholder={t('Select or add a chapter', 'அத்தியாயத்தைத் தேர்ந்தெடு')}
                selectedValue={selectedChapterId !== null ? String(selectedChapterId) : ''}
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

            {/* Optional Add New Subject Inline Panel */}
            {showAddSubjectForm ? (
              <View style={styles.gridColFull}>
                <View style={styles.inlineCreatePanel}>
                  <DinoLabel color="#5B21B6">
                    {t(
                      `Add New Subject to Class ${selectedClass} (${educationBoard})`,
                      `வகுப்பு ${selectedClass} (${educationBoard}) க்கு புதிய பாடம் சேர்`
                    )}
                  </DinoLabel>
                  <View style={styles.inlineCreateRow}>
                    <View style={styles.flexInput}>
                      <DinoTextInput
                        label={t('Subject Name', 'பாடத்தின் பெயர்')}
                        placeholder="e.g., Physics, Botany, Economics"
                        value={newSubjectName}
                        onChangeText={setNewSubjectName}
                      />
                    </View>
                    <DinoButton
                      label={busyAction === 'create-subject' ? t('Adding...', 'சேர்க்கிறது...') : t('Save Subject', 'பாடம் சேமி')}
                      disabled={busyAction !== null}
                      onPress={() => void handleCreateSubject()}
                    />
                  </View>
                </View>
              </View>
            ) : null}

            {/* Optional Add New Chapter Inline Panel */}
            {showAddChapterForm ? (
              <View style={styles.gridColFull}>
                <View style={styles.inlineCreatePanel}>
                  <DinoLabel color="#5B21B6">
                    {t(
                      `Add New Chapter under ${activeSubject?.name ?? 'Selected Subject'}`,
                      `${activeSubject?.name ?? 'பாடம்'} க்கு புதிய அத்தியாயம் சேர்`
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
                        placeholder="e.g., Electrostatics"
                        value={newChapterTitle}
                        onChangeText={setNewChapterTitle}
                      />
                    </View>
                    <DinoButton
                      label={busyAction === 'create-chapter' ? t('Adding...', 'சேர்க்கிறது...') : t('Save Chapter', 'அத்தியாயம் சேமி')}
                      disabled={busyAction !== null || selectedSubjectId === null}
                      onPress={() => void handleCreateChapter()}
                    />
                  </View>
                </View>
              </View>
            ) : null}

            <View style={isTwoColumn ? styles.gridColHalf : styles.gridColFull}>
              <SmartDropdownField
                label={t('Notes Language', 'குறிப்புகள் மொழி')}
                icon="🌐"
                valueLabel={languageDisplayLabel(language, t)}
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

            <View style={isTwoColumn ? styles.gridColHalf : styles.gridColFull}>
              <DinoTextInput
                label={t('Smart Notes Title (Optional)', 'தலைப்பு (விருப்பம்)')}
                placeholder={
                  activeChapter
                    ? `${activeChapter.title} – Smart Notes`
                    : t('e.g., Electrostatics', 'எ.கா., நிலைமின்னியல்')
                }
                value={materialTitle}
                onChangeText={setMaterialTitle}
              />
            </View>
          </View>

          {/* Drag-and-Drop PDF Upload Area (Reference Image 1) */}
          {Platform.OS === 'web' ? (
            <View>
              <input
                ref={(el) => {
                  hiddenFileInputRef.current = el;
                }}
                key={fileInputKey}
                type="file"
                accept="application/pdf,.pdf"
                aria-label="Upload Original PDF file"
                style={{ display: 'none' }}
                onChange={(event) => {
                  const file = event.target.files?.[0] ?? null;
                  handleSelectedPdfFile(file);
                }}
              />
              <View
                // @ts-ignore web drag-and-drop events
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
                  handleSelectedPdfFile(file);
                }}
                style={[styles.dropzone, dragOver && styles.dropzoneActive]}
              >
                {selectedWebFile ? (
                  <View style={styles.selectedFileBox}>
                    <View style={styles.dropIconCircle}>
                      <Text style={styles.dropIconText}>📄</Text>
                    </View>
                    <View style={styles.selectedFileMeta}>
                      <Text style={styles.dropzoneTitle}>{selectedWebFile.name}</Text>
                      <Text style={styles.dropzoneSub}>
                        {formatBytes(selectedWebFile.size)} •{' '}
                        {t(
                          'Ready to upload & extract all pages',
                          'பதிவேற்றி அனைத்துப் பக்கங்களையும் பிரிக்கத் தயார்'
                        )}
                      </Text>
                      <View style={styles.dropPrivacyPill}>
                        <Text style={styles.dropPrivacyText}>
                          🔒 {t('Private – Admin Only', 'தனிப்பட்டது – நிர்வாகி மட்டும்')}
                        </Text>
                      </View>
                    </View>
                    <View style={styles.selectedFileActions}>
                      <DinoButton
                        label={t('Replace PDF', 'PDF மாற்று')}
                        variant="secondary"
                        disabled={isRunningJob}
                        onPress={() => hiddenFileInputRef.current?.click()}
                      />
                      <DinoButton
                        label={t('Remove', 'நீக்கு')}
                        variant="outline"
                        disabled={isRunningJob}
                        onPress={() => {
                          setSelectedWebFile(null);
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
                      {t('Upload Original PDF', 'மூல PDF-ஐப் பதிவேற்று')}
                    </Text>
                    <Text style={styles.dropzoneSub}>
                      {t(
                        'Drag and drop your PDF here, or click to browse',
                        'உங்கள் PDF கோப்பை இங்கே இழுத்து விடவும் அல்லது தேர்ந்தெடுக்க கிளிக் செய்யவும்'
                      )}
                    </Text>
                    <View style={styles.dropPrivacyPill}>
                      <Text style={styles.dropPrivacyText}>
                        🔒{' '}
                        {t(
                          'PDF only • Up to 100+ pages • Private – Admin only',
                          'PDF மட்டும் • 100+ பக்கங்கள் வரை • நிர்வாகி மட்டும்'
                        )}
                      </Text>
                    </View>
                  </Pressable>
                )}
              </View>
            </View>
          ) : (
            <DinoBody muted>
              {t('Use the DinoSpeak Admin Web Portal to upload PDFs.', 'PDF பதிவேற்ற இணைய தளத்தைப் பயன்படுத்தவும்.')}
            </DinoBody>
          )}

          {/* Live Stage Progress Bar during Upload / Multi-Chunk Gemini Pipeline */}
          {effectiveProgressPct !== null ? (
            <View style={styles.progressPanel}>
              <View style={styles.progressTopRow}>
                <View style={styles.progressTitleRow}>
                  <ActivityIndicator size="small" color="#6D28D9" />
                  <DinoLabel caption color="#4C1D95">
                    {effectiveProgressLabel || t('Processing full PDF...', 'முழு PDF செயலாக்குகிறது...')}
                  </DinoLabel>
                </View>
                <DinoLabel caption color="#5B21B6">
                  {effectiveProgressPct}%
                </DinoLabel>
              </View>
              <View style={styles.progressTrack}>
                <View style={[styles.progressFill, { width: `${effectiveProgressPct}%` }]} />
              </View>
              {liveStatus ? (
                <DinoLabel caption color="#6B21A8">
                  {t(
                    `Processed pages: ${liveStatus.processed_page_count} / ${liveStatus.page_count}`,
                    `செயலாக்கிய பக்கங்கள்: ${liveStatus.processed_page_count} / ${liveStatus.page_count}`
                  )}
                </DinoLabel>
              ) : null}
            </View>
          ) : null}

          {/* Prominent Purple Generate Smart Notes Button (Reference Image 1) */}
          <Pressable
            accessibilityRole="button"
            disabled={isRunningJob || selectedChapterId === null}
            onPress={() => void handleGenerateSmartNotesCta()}
            style={({ pressed }) => [
              styles.purpleGenerateBtn,
              (isRunningJob || selectedChapterId === null) && styles.purpleGenerateBtnDisabled,
              pressed && { opacity: 0.92, transform: [{ scale: 0.995 }] },
            ]}
          >
            <Text style={styles.purpleGenerateBtnText}>
              {isRunningJob
                ? t('⏳ Generating Complete Smart Notes...', '⏳ முழு ஸ்மார்ட் குறிப்புகள் உருவாக்குகிறது...')
                : t('✨ Generate Smart Notes', '✨ ஸ்மார்ட் குறிப்புகள் உருவாக்கு')}
            </Text>
          </Pressable>
        </View>
      ) : null}

      {/* =====================================================================
          REFERENCE IMAGE 2 — SMART NOTES RESULT, STATISTICS & PUBLISH PANEL
         ===================================================================== */}
      {focusSection !== 'manage' && activeMaterial ? (
        <View style={styles.ref2PanelCard}>
          {/* Header with Dino Mascot + Chapter Title + Metadata + Ready Badge */}
          <View style={styles.ref2HeaderRow}>
            <View style={styles.ref2MascotWrap}>
              <Image source={dinoBuddy} style={styles.ref2DinoImg} resizeMode="contain" />
            </View>
            <View style={styles.ref2TitleCol}>
              <View style={styles.ref2TitleTop}>
                <Text style={styles.ref2DocEmoji}>📄</Text>
                <Text style={styles.ref2TitleText} numberOfLines={2}>
                  {activeMaterial.title} – {t('Smart Notes', 'ஸ்மார்ட் குறிப்புகள்')}
                </Text>
              </View>
              <Text style={styles.ref2MetaLine}>
                {t(`Class ${activeMaterial.class_level}`, `வகுப்பு ${activeMaterial.class_level}`)} |{' '}
                {activeMaterial.education_board || 'CBSE'} | {activeMaterial.subject_name} |{' '}
                {t(`Chapter ${activeMaterial.chapter_number}`, `அத்தியாயம் ${activeMaterial.chapter_number}`)}
              </Text>
              <View style={styles.ref2LangRow}>
                <Text style={styles.ref2LangLabel}>
                  {t('Notes Language', 'குறிப்பு மொழி')} :
                </Text>
                <View style={styles.ref2LangPill}>
                  <Text style={styles.ref2LangPillText}>
                    {languageDisplayLabel(activeMaterial.language, t)}
                  </Text>
                </View>
              </View>
            </View>
            <View style={styles.ref2BadgeCol}>
              {activeMaterial.generation_status === 'paused_quota' ? (
                <View style={styles.pausedBadge}>
                  <Text style={styles.statusBadgeText}>
                    ⏸️ {t('Paused (Quota)', 'நிறுத்தப்பட்டது')}
                  </Text>
                </View>
              ) : activeMaterial.generation_status === 'failed' ||
                activeMaterial.processing_stage === 'failed' ? (
                <View style={styles.failedBadge}>
                  <Text style={styles.statusBadgeText}>⚠️ {t('Failed', 'தோல்வி')}</Text>
                </View>
              ) : activeStatusIsReady ? (
                <View style={styles.readyBadge}>
                  <Text style={styles.statusBadgeText}>✓ {t('Ready', 'தயார்')}</Text>
                </View>
              ) : (
                <View style={styles.runningBadge}>
                  <Text style={styles.statusBadgeText}>
                    ⏳ {t('Processing', 'செயலாக்குகிறது')}
                  </Text>
                </View>
              )}

              {activeMaterial.is_published || activeMaterial.published_notes_count > 0 ? (
                <View style={styles.publishedStatePill}>
                  <Text style={styles.publishedStateText}>
                    🚀 Published v{Math.max(1, activeMaterial.published_version ?? 1)} (
                    {activeMaterial.published_page_count || activeMaterial.generated_page_count || 1}{' '}
                    {t('pages', 'பக்கங்கள்')})
                  </Text>
                </View>
              ) : (
                <View style={styles.draftStatePill}>
                  <Text style={styles.draftStateText}>📝 {t('Draft', 'வரைவு')}</Text>
                </View>
              )}
            </View>
          </View>

          {/* Failed Generation Error + Instant Retry Banner */}
          {activeMaterial.generation_status === 'failed' ||
          activeMaterial.processing_stage === 'failed' ? (
            <View style={styles.errorBanner}>
              <DinoLabel color={colors.error}>
                ⚠️{' '}
                {activeMaterial.processing_error ||
                  activeMaterial.generation_stage_label ||
                  t(
                    'Smart Notes generation failed. Click Retry / Regenerate below.',
                    'ஸ்மார்ட் குறிப்புகள் உருவாக்கம் தோல்வியடைந்தது. மீண்டும் முயற்சிக்கவும்.'
                  )}
              </DinoLabel>
              <View style={[styles.actionsRow, { marginTop: 8 }]}>
                <DinoButton
                  label={t('🔄 Retry Generation', '🔄 மீண்டும் முயற்சி')}
                  disabled={isRunningJob}
                  onPress={() => {
                    setBusyAction(`gen-${activeMaterial.id}`);
                    void triggerBackgroundGeneration(activeMaterial.id, {
                      resume: true,
                      allowFallback: true,
                    });
                  }}
                />
              </View>
            </View>
          ) : null}

          {/* Quota Pause / Resume Action Banner */}
          {activeMaterial.generation_status === 'paused_quota' ? (
            <View style={styles.quotaBanner}>
              <DinoLabel color="#92400E">
                ⏸️{' '}
                {activeMaterial.generation_stage_label ||
                  t(
                    'Paused due to Gemini Free-Tier limit. Completed chunks are safely saved in PostgreSQL.',
                    'Gemini இலவச வரம்பு காரணமாக நிறுத்தப்பட்டது. முடிந்த பகுதிகள் சேமிக்கப்பட்டுள்ளன.'
                  )}
              </DinoLabel>
              <View style={styles.actionsRow}>
                <DinoButton
                  label={t('▶️ Resume Gemini Generation', '▶️ மீண்டும் தொடர்')}
                  disabled={isRunningJob}
                  onPress={() => {
                    setBusyAction(`gen-${activeMaterial.id}`);
                    void triggerBackgroundGeneration(activeMaterial.id, {
                      resume: true,
                      allowFallback: false,
                    });
                  }}
                />
                <DinoButton
                  label={t('Finish with Local Extractive Fallback', 'உள்ளூர் இயந்திரம் மூலம் முடி')}
                  variant="secondary"
                  disabled={isRunningJob}
                  onPress={() => {
                    setBusyAction(`gen-${activeMaterial.id}`);
                    void triggerBackgroundGeneration(activeMaterial.id, {
                      resume: true,
                      allowFallback: true,
                    });
                  }}
                />
              </View>
            </View>
          ) : null}

          {/* Real Database Statistics Panel (Reference Image 2 Table) */}
          <View style={styles.statsTableCard}>
            <View style={styles.statsRow}>
              <Text style={styles.statsLabel}>
                📄 {t('Original PDF', 'மூல PDF')}{' '}
                <Text style={styles.statsPrivateTag}>({activeMaterial.original_filename})</Text>
              </Text>
              <Text style={styles.statsValue}>
                {activeMaterial.page_count}{' '}
                {t(activeMaterial.page_count === 1 ? 'page' : 'pages', 'பக்கங்கள்')}
              </Text>
            </View>

            <View style={styles.statsRow}>
              <Text style={styles.statsLabel}>📚 {t('Processed pages', 'செயலாக்கிய பக்கங்கள்')}</Text>
              <Text style={styles.statsValue}>
                {activeMaterial.processed_page_count || activeMaterial.page_count} /{' '}
                {activeMaterial.page_count}
              </Text>
            </View>

            <View style={styles.statsRow}>
              <Text style={styles.statsLabel}>
                📕 {t('Generated Smart Notes', 'உருவாக்கிய ஸ்மார்ட் குறிப்புகள்')}
              </Text>
              <Text style={styles.statsValue}>
                {activeMaterial.generated_page_count ?? 0}{' '}
                {t(
                  (activeMaterial.generated_page_count ?? 0) === 1 ? 'page' : 'pages',
                  'பக்கங்கள்'
                )}
              </Text>
            </View>

            <View style={styles.statsRow}>
              <Text style={styles.statsLabel}>
                🎯 {t('Total Headings & Subheadings (Source)', 'மொத்த தலைப்புகள் (மூலம்)')}
              </Text>
              <Text style={styles.statsValue}>{activeMaterial.total_headings_count ?? 0}</Text>
            </View>

            <View style={styles.statsRow}>
              <Text style={styles.statsLabel}>
                ✅ {t('Covered Headings & Subheadings', 'உள்ளடக்கிய தலைப்புகள்')}
              </Text>
              <Text style={styles.statsValue}>{activeMaterial.covered_headings_count ?? 0}</Text>
            </View>

            <View style={styles.statsRow}>
              <Text style={styles.statsLabel}>📊 {t('Heading Coverage', 'தலைப்பு உள்ளடக்கம்')}</Text>
              <Text
                style={[
                  styles.statsCoverageValue,
                  (activeMaterial.heading_coverage_percent ?? 0) < 90 && styles.statsCoverageWarn,
                ]}
              >
                {activeMaterial.heading_coverage_percent ?? 0}%
              </Text>
            </View>

            <View style={[styles.statsRow, styles.statsRowLast]}>
              <Text style={styles.statsLabel}>✨ {t('Generated using', 'உருவாக்கிய முறை')}</Text>
              <View style={isActiveGemini ? styles.geminiBadgePill : styles.fallbackBadgePill}>
                <Text
                  style={isActiveGemini ? styles.geminiBadgeText : styles.fallbackBadgeText}
                >
                  {activeMaterial.generation_method_label ||
                    (isActiveGemini ? 'Gemini AI (Free Tier)' : 'Local Extractive Fallback')}
                </Text>
              </View>
            </View>
          </View>

          {/* Missing Topics Alert + Targeted Fill CTA */}
          {(activeMaterial.missing_topics?.length ?? 0) > 0 ? (
            <View style={styles.missingTopicsCard}>
              <View style={styles.notesSectionHeader}>
                <DinoLabel caption color="#B45309">
                  ⚠️ {activeMaterial.missing_topics!.length}{' '}
                  {t('source topic(s) had partial coverage', 'தலைப்புகள் பகுதி மட்டுமே உள்ளடக்கப்பட்டுள்ளன')}
                </DinoLabel>
                <View style={styles.actionsRow}>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => setShowMissingTopics((v) => !v)}
                  >
                    <Text style={styles.inlineEditLink}>
                      {showMissingTopics ? t('Hide list', 'மறை') : t('View topics', 'தலைப்புகளைக் காண்க')}
                    </Text>
                  </Pressable>
                  <DinoButton
                    label={t('🎯 Fill Missing Topics', '🎯 விடுபட்ட தலைப்புகளை நிரப்பு')}
                    variant="secondary"
                    disabled={isRunningJob}
                    onPress={() => {
                      setBusyAction(`gen-${activeMaterial.id}`);
                      void triggerBackgroundGeneration(activeMaterial.id, {
                        regenerate: true,
                        missingOnly: true,
                        resume: true,
                      });
                    }}
                  />
                </View>
              </View>
              {showMissingTopics ? (
                <Text style={styles.missingTopicsList}>
                  {activeMaterial.missing_topics!.map((m) => `• ${m}`).join('\n')}
                </Text>
              ) : null}
            </View>
          ) : null}

          {/* Automatic Quality Verification Report (Source vs Notes vs Rendered PDF) */}
          {activeMaterial.notes_count > 0 || activeMaterial.verification_status ? (() => {
            const vStatus = activeMaterial.verification_status || 'pending';
            const qReport = activeMaterial.quality_report;
            const detectedIssues = qReport?.issues || [];
            const checkRows = qReport?.checks || [];
            const pillStyle =
              vStatus === 'pass'
                ? styles.qualityPillPass
                : vStatus === 'warning'
                  ? styles.qualityPillWarn
                  : vStatus === 'fail'
                    ? styles.qualityPillFail
                    : styles.qualityPillPending;
            const pillTextStyle =
              vStatus === 'pass'
                ? styles.qualityPillPassText
                : vStatus === 'warning'
                  ? styles.qualityPillWarnText
                  : vStatus === 'fail'
                    ? styles.qualityPillFailText
                    : styles.qualityPillPendingText;
            const statusLabel =
              vStatus === 'pass'
                ? t('PASS', 'தேர்ச்சி')
                : vStatus === 'warning'
                  ? t('WARNING — Review Recommended', 'எச்சரிக்கை — சரிபார்க்கவும்')
                  : vStatus === 'fail'
                    ? t('FAIL — Publish Blocked', 'தோல்வி — வெளியீடு நிறுத்தம்')
                    : t('PENDING — Verify Before Publishing', 'நிலுவை — சரிபார்க்கவும்');

            return (
              <View style={styles.qualityCard}>
                <View style={styles.qualityHeader}>
                  <View style={{ flex: 1, gap: 4 }}>
                    <Text style={styles.qualityTitle}>
                      🛡️ {t('Automatic Quality Verification Report', 'தானியங்கி தரச் சரிபார்ப்பு அறிக்கை')}
                    </Text>
                    <Text style={styles.qualitySummaryText}>
                      {activeMaterial.verification_summary ||
                        t(
                          'Automated source, math, exercise & PDF layout check.',
                          'மூலம், கணிதம், பயிற்சிகள் மற்றும் PDF வடிவமைப்புச் சரிபார்ப்பு.'
                        )}
                    </Text>
                  </View>
                  <View style={[styles.qualityPill, pillStyle]}>
                    <Text style={[styles.qualityPillText, pillTextStyle]}>{statusLabel}</Text>
                  </View>
                </View>

                {checkRows.length > 0 ? (
                  <View style={styles.qualityChecksGrid}>
                    {checkRows.map((chk) => {
                      const ico =
                        chk.status === 'pass' ? '✅' : chk.status === 'warning' ? '⚠️' : chk.status === 'fail' ? '❌' : '⏳';
                      return (
                        <View
                          key={chk.key}
                          style={[
                            styles.qualityCheckChip,
                            chk.status === 'fail' && styles.qualityCheckFail,
                            chk.status === 'warning' && styles.qualityCheckWarn,
                          ]}
                        >
                          <Text style={styles.qualityCheckText}>
                            {ico} {chk.label}
                          </Text>
                        </View>
                      );
                    })}
                  </View>
                ) : null}

                {qReport ? (
                  <Text style={styles.qualityMetricsLine}>
                    {t(
                      `Source Pages: ${qReport.source_pages_covered}/${qReport.source_pages_total} (${qReport.source_page_coverage_percent}%)  •  PDF Pages: ${qReport.generated_pdf_pages}  •  Formulas: ${qReport.formula_count}  •  Textbook Q&As: ${qReport.textbook_qa_count}  •  AI Practice: ${qReport.ai_practice_qa_count}`,
                      `மூலப் பக்கங்கள்: ${qReport.source_pages_covered}/${qReport.source_pages_total} • PDF பக்கங்கள்: ${qReport.generated_pdf_pages} • சூத்திரங்கள்: ${qReport.formula_count} • பாடநூல் வினாக்கள்: ${qReport.textbook_qa_count}`
                    )}
                  </Text>
                ) : null}

                {detectedIssues.length > 0 ? (
                  <View style={styles.qualityIssuesList}>
                    <Text style={styles.qualityIssuesHeading}>
                      {t(
                        `Detected Issues (${detectedIssues.length})`,
                        `கண்டறியப்பட்ட சிக்கல்கள் (${detectedIssues.length})`
                      )}
                    </Text>
                    {detectedIssues.map((iss) => (
                      <View
                        key={iss.id}
                        style={[
                          styles.qualityIssueItem,
                          iss.severity === 'fail' ? styles.qualityIssueFail : styles.qualityIssueWarn,
                        ]}
                      >
                        <View style={styles.qualityIssueTopRow}>
                          <Text style={styles.qualityIssueBadge}>
                            {iss.severity === 'fail' ? '❌ FAIL' : '⚠️ WARNING'} • {iss.category.replace(/_/g, ' ')}
                          </Text>
                          <Text style={styles.qualityIssuePages}>
                            {iss.original_page ? `Orig p.${iss.original_page}` : ''}
                            {iss.original_page && iss.generated_page ? ' → ' : ''}
                            {iss.generated_page ? `Gen p.${iss.generated_page}` : ''}
                          </Text>
                        </View>
                        <Text style={styles.qualityIssueMsg}>{iss.message}</Text>
                        {iss.suggestion ? (
                          <Text style={styles.qualityIssueFix}>
                            💡 {t('Suggestion:', 'பரிந்துரை:')} {iss.suggestion}
                          </Text>
                        ) : null}
                      </View>
                    ))}
                  </View>
                ) : vStatus === 'pass' ? (
                  <Text style={styles.qualityCleanText}>
                    ✅{' '}
                    {t(
                      'All source, formula, numerical, exercise, and PDF layout checks passed cleanly.',
                      'அனைத்து பாடப்பொருள், கணிதம், பயிற்சி மற்றும் PDF சரிபார்ப்புகளும் வெற்றிகரமாக முடிந்தன.'
                    )}
                  </Text>
                ) : null}

                <View style={styles.qualityActionsRow}>
                  <DinoButton
                    label={
                      busyAction === `fix-${activeMaterial.id}`
                        ? t('Fixing Issues...', 'சரிசெய்கிறது...')
                        : t('🔧 Fix Detected Issues', '🔧 சிக்கல்களை சரிசெய்')
                    }
                    variant="secondary"
                    disabled={isRunningJob || busyAction !== null || activeMaterial.notes_count === 0}
                    onPress={() => void handleFixDetectedIssues(activeMaterial.id)}
                  />
                  <DinoButton
                    label={
                      busyAction === `verify-${activeMaterial.id}`
                        ? t('Verifying...', 'சரிபார்க்கிறது...')
                        : t('🔍 Verify Again', '🔍 மீண்டும் சரிபார்')
                    }
                    disabled={isRunningJob || busyAction !== null || activeMaterial.notes_count === 0}
                    onPress={() => void handleVerifyMaterial(activeMaterial.id)}
                  />
                </View>
              </View>
            );
          })() : null}

          {/* Exact 2-Column 6-Button Action Grid (Reference Image 2) */}
          <View style={styles.actionGrid}>
            <Pressable
              accessibilityRole="button"
              disabled={busyAction !== null || activeMaterial.notes_count === 0}
              onPress={() => void handlePreviewPdf(activeMaterial)}
              style={({ pressed }) => [
                styles.gridActionBtn,
                isWideActions && styles.gridActionHalf,
                activeMaterial.notes_count === 0 && styles.gridActionDisabled,
                pressed && { opacity: 0.88 },
              ]}
            >
              <Text style={styles.gridActionText}>
                👁️{' '}
                {busyAction === `prev-${activeMaterial.id}`
                  ? t('Loading Preview...', 'தயாராகிறது...')
                  : t('Preview PDF', 'PDF முன்னோட்டம்')}
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              disabled={busyAction !== null}
              onPress={() => setShowNotesEditor((v) => !v)}
              style={({ pressed }) => [
                styles.gridActionBtn,
                isWideActions && styles.gridActionHalf,
                showNotesEditor && styles.gridActionHighlight,
                pressed && { opacity: 0.88 },
              ]}
            >
              <Text style={styles.gridActionText}>
                ✏️ {showNotesEditor ? t('Hide Note Editor', 'திருத்தியை மறை') : t('Edit Notes', 'குறிப்புகளைத் திருத்து')}
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              disabled={busyAction !== null || activeMaterial.notes_count === 0}
              onPress={() => void handleExportAdminPdf(activeMaterial)}
              style={({ pressed }) => [
                styles.gridActionBtn,
                isWideActions && styles.gridActionHalf,
                activeMaterial.notes_count === 0 && styles.gridActionDisabled,
                pressed && { opacity: 0.88 },
              ]}
            >
              <Text style={styles.gridActionText}>
                ⬇️{' '}
                {busyAction === `exp-${activeMaterial.id}`
                  ? t('Downloading...', 'பதிவிறக்குகிறது...')
                  : t('Download PDF', 'PDF பதிவிறக்கு')}
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              disabled={isRunningJob}
              onPress={() => {
                setBusyAction(`gen-${activeMaterial.id}`);
                void triggerBackgroundGeneration(activeMaterial.id, {
                  regenerate: true,
                  resume: false,
                  allowFallback: true,
                });
              }}
              style={({ pressed }) => [
                styles.gridActionBtn,
                isWideActions && styles.gridActionHalf,
                isRunningJob && styles.gridActionDisabled,
                pressed && { opacity: 0.88 },
              ]}
            >
              <Text style={styles.gridActionText}>
                🔄 {isRunningJob ? t('Regenerating...', 'உருவாக்குகிறது...') : t('Regenerate', 'மீண்டும் உருவாக்கு')}
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              disabled={busyAction !== null || activeMaterial.notes_count === 0}
              onPress={() => void handleSaveDraftAll(activeMaterial.id)}
              style={({ pressed }) => [
                styles.gridActionBtn,
                isWideActions && styles.gridActionHalf,
                activeMaterial.notes_count === 0 && styles.gridActionDisabled,
                pressed && { opacity: 0.88 },
              ]}
            >
              <Text style={styles.gridActionText}>
                📄{' '}
                {busyAction === `draftall-${activeMaterial.id}`
                  ? t('Saving Draft...', 'சேமிக்கிறது...')
                  : t('Save as Draft', 'வரைவாக சேமி')}
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              disabled={
                busyAction !== null ||
                activeMaterial.notes_count === 0 ||
                activeMaterial.generation_status === 'paused_quota' ||
                activeMaterial.generation_status === 'failed' ||
                activeMaterial.verification_status === 'fail' ||
                activeMaterial.verification_status === 'pending'
              }
              onPress={() => setConfirmPublishTarget({ kind: 'all', material: activeMaterial })}
              style={({ pressed }) => [
                styles.gridActionPublishBtn,
                isWideActions && styles.gridActionHalf,
                (activeMaterial.notes_count === 0 ||
                  activeMaterial.generation_status === 'paused_quota' ||
                  activeMaterial.generation_status === 'failed' ||
                  activeMaterial.verification_status === 'fail' ||
                  activeMaterial.verification_status === 'pending') &&
                  styles.gridActionDisabled,
                pressed && { opacity: 0.9 },
              ]}
            >
              <Text style={styles.gridActionPublishText}>
                🚀{' '}
                {busyAction === `puball-${activeMaterial.id}`
                  ? t('Publishing...', 'வெளியிடுகிறது...')
                  : activeMaterial.is_published || activeMaterial.published_notes_count > 0
                    ? t('Republish', 'மீண்டும் வெளியிடு')
                    : t('Publish', 'வெளியிடு')}
              </Text>
            </Pressable>
          </View>

          <View style={styles.ref2FooterRow}>
            <DinoLabel caption color={colors.textMuted}>
              {t('Private PDF:', 'தனிப்பட்ட PDF:')} {activeMaterial.original_filename} (
              {formatBytes(activeMaterial.file_size_bytes)})
            </DinoLabel>
            <View style={styles.actionsRow}>
              {activeMaterial.is_published ? (
                <DinoButton
                  label={t('Unpublish (Hide from Students)', 'வெளியீட்டை நிறுத்து')}
                  variant="outline"
                  disabled={busyAction !== null}
                  onPress={() => void handleSaveDraftAll(activeMaterial.id)}
                />
              ) : null}
              <DinoButton
                label={t('Delete Material', 'கோப்பை நீக்கு')}
                variant="outline"
                disabled={busyAction !== null}
                onPress={() => void handleDeleteMaterial(activeMaterial.id)}
              />
            </View>
          </View>
        </View>
      ) : null}

      {/* Saved Smart Notes Switcher (when generating AI Smart Notes) */}
      {focusSection !== 'manage' && materials.length > 0 ? (
        <DinoCard tone="lavender" softBackground>
          <View style={styles.sectionGap}>
            <View style={styles.notesSectionHeader}>
              <DinoHeading variant="h3">
                📚 {t('Saved Smart Notes Library', 'சேமிக்கப்பட்ட ஸ்மார்ட் குறிப்புகள்')} ({materials.length})
              </DinoHeading>
              <DinoLabel caption color={colors.textSecondary}>
                {t('Click any chapter to inspect, edit or publish', 'பார்க்க அல்லது வெளியிட கிளிக் செய்யவும்')}
              </DinoLabel>
            </View>
            <View style={styles.chipsWrap}>
              {materials.map((m) => {
                const selected = activeMaterial?.id === m.id;
                return (
                  <Pressable
                    key={m.id}
                    accessibilityRole="button"
                    onPress={() => setActiveMaterialId(m.id)}
                    style={[styles.libraryChip, selected && styles.libraryChipActive]}
                  >
                    <Text style={[styles.chipText, selected && styles.chipTextActive]}>
                      C{m.class_level} • {m.subject_name} • Ch.{m.chapter_number}: {m.title} (
                      {m.generated_page_count ?? 1}p{' '}
                      {m.is_published || m.published_notes_count > 0 ? '🚀' : '📝'})
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </DinoCard>
      ) : null}

      {/* =====================================================================
          EDIT NOTES & SECTION MANAGER (Expanded by "Edit Notes" or My Notes)
         ===================================================================== */}
      {showNotesEditor && activeMaterial ? (
        <View>
          <DinoCard tone="amber">
            <View style={styles.sectionGap}>
              <View style={styles.notesSectionHeader}>
                <View style={styles.notesHeaderTitle}>
                  <DinoBadge
                    label={t('Edit Notes & Sections', 'குறிப்புகள் & பகுதி திருத்தி')}
                    tone="amber"
                  />
                  <DinoHeading variant="h2">
                    {activeMaterial.title} ({displayedNotes.length})
                  </DinoHeading>
                </View>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    if (editingExtractedId === activeMaterial.id) {
                      setEditingExtractedId(null);
                    } else {
                      setEditingExtractedId(activeMaterial.id);
                      setEditedExtractedText(
                        activeMaterial.extracted_text || activeMaterial.extracted_text_preview
                      );
                    }
                  }}
                >
                  <Text style={styles.inlineEditLink}>
                    {editingExtractedId === activeMaterial.id
                      ? t('Cancel Source Text Edit', 'ரத்து செய்')
                      : t('✏️ Edit Extracted PDF Text Before Regenerating', '✏️ மூல PDF உரையைத் திருத்து')}
                  </Text>
                </Pressable>
              </View>

              {editingExtractedId === activeMaterial.id ? (
                <View style={styles.editForm}>
                  <DinoTextInput
                    label={t('Editable Extracted Study Text', 'திருத்தக்கூடிய பாட உரை')}
                    value={editedExtractedText}
                    onChangeText={setEditedExtractedText}
                    multiline
                    numberOfLines={6}
                  />
                  <View style={styles.actionsRow}>
                    <DinoButton
                      label={
                        busyAction === `saveext-${activeMaterial.id}`
                          ? t('Saving...', 'சேமிக்கிறது...')
                          : t('💾 Save Source Text', '💾 உரையைச் சேமி')
                      }
                      disabled={busyAction !== null}
                      onPress={() => void handleSaveExtractedText(activeMaterial.id)}
                    />
                  </View>
                </View>
              ) : null}

              {baseDisplayedNotes.length > 0 ? (
                <View style={styles.chipsWrap}>
                  {(
                    [
                      { key: 'all', label: t(`All (${baseDisplayedNotes.length})`, `அனைத்தும் (${baseDisplayedNotes.length})`) },
                      { key: 'draft', label: t(`Draft (${draftCount})`, `வரைவு (${draftCount})`) },
                      { key: 'published', label: t(`Published (${publishedCount})`, `வெளியிடப்பட்டது (${publishedCount})`) },
                      { key: 'rejected', label: t(`Rejected (${rejectedCount})`, `நிராகரிக்கப்பட்டது (${rejectedCount})`) },
                    ] as const
                  ).map((item) => {
                    const active = noteStatusFilter === item.key;
                    return (
                      <Pressable
                        key={item.key}
                        accessibilityRole="button"
                        onPress={() => setNoteStatusFilter(item.key)}
                        style={[
                          styles.colorChip,
                          {
                            backgroundColor: active ? '#6D28D9' : '#F5F3FF',
                            borderColor: active ? '#4C1D95' : '#DDD6FE',
                            borderWidth: 1.5,
                          },
                        ]}
                      >
                        <Text
                          style={{
                            color: active ? '#FFFFFF' : '#5B21B6',
                            fontWeight: '700',
                            fontSize: 12,
                          }}
                        >
                          {item.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              ) : null}

              {displayedNotes.length === 0 ? (
                <DinoBody muted>
                  {t(
                    'No generated note sections yet for this filter.',
                    'இந்த வடிகட்டிக்கு உருவாக்கப்பட்ட குறிப்புகள் இல்லை.'
                  )}
                </DinoBody>
              ) : (
                <View style={styles.notesStack}>
                  <DinoTextInput
                    label={t('Rejection Reason (optional note)', 'நிராகரிப்புக் காரணம்')}
                    value={rejectReason}
                    onChangeText={setRejectReason}
                  />
                  {displayedNotes.map((note) => {
                    const isEditing = editingNoteId === note.id;
                    return (
                      <DinoStickyNoteCard
                        key={note.id}
                        noteOrder={note.note_order}
                        title={note.title}
                        summary={note.summary}
                        keywords={note.keywords}
                        definitions={note.definitions}
                        examples={note.examples}
                        colorTheme={note.color_theme}
                        subjectName={note.subject_name}
                        chapterNumber={note.chapter_number}
                        chapterTitle={note.chapter_title}
                        sectionType={note.section_type}
                        language={note.language}
                        sourcePages={note.source_pages}
                        formulas={note.formulas}
                        examQas={note.exam_qas}
                        mindMap={note.mind_map}
                        diagramSpec={note.diagram_spec}
                        aiProvider={note.ai_provider}
                        approvalStatus={note.approval_status}
                        reviewFeedback={note.review_feedback}
                        isPublished={note.is_published}
                        showPublishStatus
                        footerActions={
                          isEditing ? (
                            <View style={styles.editForm}>
                              <DinoHeading variant="h3">
                                {t('Edit Smart Note Section', 'குறிப்பு பகுதியைத் திருத்து')}
                              </DinoHeading>
                              <DinoTextInput
                                label={t('Title', 'தலைப்பு')}
                                value={editTitle}
                                onChangeText={setEditTitle}
                              />
                              <DinoTextInput
                                label={t('Summary / Bullet Points', 'சுருக்கம் / குறிப்புகள்')}
                                value={editSummary}
                                onChangeText={setEditSummary}
                                multiline
                                numberOfLines={4}
                              />
                              <DinoTextInput
                                label={t('Keywords (comma-separated)', 'முக்கியச் சொற்கள்')}
                                value={editKeywords}
                                onChangeText={setEditKeywords}
                              />
                              <DinoTextInput
                                label={t('Definitions (one per line)', 'வரையறைகள்')}
                                value={editDefinitions}
                                onChangeText={setEditDefinitions}
                                multiline
                                numberOfLines={2}
                              />
                              <DinoTextInput
                                label={t('Examples (one per line)', 'உதாரணங்கள்')}
                                value={editExamples}
                                onChangeText={setEditExamples}
                                multiline
                                numberOfLines={2}
                              />
                              <DinoLabel color={colors.textPrimary}>
                                {t('Sticky Note Colour', 'குறிப்பு நிறம்')}
                              </DinoLabel>
                              <View style={styles.chipsWrap}>
                                {COLOR_THEMES.map((themeKey) => {
                                  const pal = STICKY_THEME_PALETTE[themeKey];
                                  const selected = editColor === themeKey;
                                  return (
                                    <Pressable
                                      key={themeKey}
                                      accessibilityRole="button"
                                      onPress={() => setEditColor(themeKey)}
                                      style={[
                                        styles.colorChip,
                                        {
                                          backgroundColor: pal.paper,
                                          borderColor: selected ? pal.strip : pal.border,
                                          borderWidth: selected ? 2.5 : 1,
                                        },
                                      ]}
                                    >
                                      <Text style={{ color: pal.tagText, fontWeight: '700' }}>
                                        {pal.label}
                                      </Text>
                                    </Pressable>
                                  );
                                })}
                              </View>
                              <View style={styles.actionsRow}>
                                <DinoButton
                                  label={
                                    busyAction === `save-${note.id}`
                                      ? t('Saving & Re-rendering...', 'சேமிக்கிறது...')
                                      : t('💾 Save Changes & Update PDF', '💾 சேமி & PDF புதுப்பி')
                                  }
                                  disabled={busyAction !== null}
                                  onPress={() => void handleSaveNoteEdit(note.id)}
                                />
                                <DinoButton
                                  label={t('Cancel', 'ரத்து')}
                                  variant="outline"
                                  onPress={() => setEditingNoteId(null)}
                                />
                              </View>
                            </View>
                          ) : (
                            <View style={styles.actionsRow}>
                              <DinoButton
                                label={
                                  note.is_published
                                    ? t('Unpublish', 'நிறுத்து')
                                    : t('Publish Section', 'வெளியிடு')
                                }
                                variant={note.is_published ? 'outline' : 'primary'}
                                disabled={busyAction !== null}
                                onPress={() =>
                                  note.is_published
                                    ? void handleTogglePublish(note)
                                    : setConfirmPublishTarget({ kind: 'note', note })
                                }
                              />
                              <DinoButton
                                label={t('Edit', 'திருத்து')}
                                variant="secondary"
                                onPress={() => startEditingNote(note)}
                              />
                              <DinoButton
                                label={t('Reject', 'நிராகரி')}
                                variant="outline"
                                disabled={busyAction !== null}
                                onPress={() => void handleRejectNote(note.id)}
                              />
                              <DinoButton
                                label={t('Delete', 'நீக்கு')}
                                variant="outline"
                                disabled={busyAction !== null}
                                onPress={() => void handleDeleteNote(note.id)}
                              />
                            </View>
                          )
                        }
                      />
                    );
                  })}
                </View>
              )}
            </View>
          </DinoCard>
        </View>
      ) : null}

      {/* Explicit Admin Publish Confirmation Modal */}
      <Modal
        visible={confirmPublishTarget !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setConfirmPublishTarget(null)}
      >
        <View style={styles.previewModalBackdrop}>
          <View style={[styles.previewModalCard, { maxWidth: 540 }]}>
            <DinoHeading variant="h2" color="#064E3B">
              🚀 {t('Confirm Publishing Smart Notes', 'ஸ்மார்ட் குறிப்புகளை வெளியிடுவதை உறுதிசெய்க')}
            </DinoHeading>
            <DinoBody>
              {confirmPublishTarget?.kind === 'all'
                ? t(
                    `Publish "${confirmPublishTarget.material.title}" (${confirmPublishTarget.material.generated_page_count || 1} pages, ${confirmPublishTarget.material.heading_coverage_percent ?? 100}% heading coverage) to Class ${confirmPublishTarget.material.class_level} students? Students can view all generated Smart Notes pages in read-only mode (no original PDF access).`,
                    `"${confirmPublishTarget.material.title}" (${confirmPublishTarget.material.generated_page_count || 1} பக்கங்கள்) வகுப்பு ${confirmPublishTarget.material.class_level} மாணவர்களுக்கு வெளியிடவா?`
                  )
                : confirmPublishTarget?.kind === 'note'
                  ? t(
                      `Approve and publish "${confirmPublishTarget.note.title}" to Class ${confirmPublishTarget.note.class_level} students?`,
                      `"${confirmPublishTarget.note.title}" குறிப்பை வகுப்பு ${confirmPublishTarget.note.class_level} மாணவர்களுக்கு வெளியிடவா?`
                    )
                  : ''}
            </DinoBody>
            <View style={styles.actionsRow}>
              <DinoButton
                label={t('✓ Confirm & Publish', '✓ உறுதிசெய்து வெளியிடு')}
                disabled={busyAction !== null}
                onPress={() => void handleConfirmPublish()}
              />
              <DinoButton
                label={t('Cancel', 'ரத்து')}
                variant="outline"
                onPress={() => setConfirmPublishTarget(null)}
              />
            </View>
          </View>
        </View>
      </Modal>

      {/* Multi-Page Generated Smart Notes PDF Preview Modal */}
      <Modal
        visible={previewPdfState.open}
        transparent
        animationType="fade"
        onRequestClose={closePreviewPdf}
      >
        <View style={styles.previewModalBackdrop}>
          <View style={styles.previewModalCard}>
            <View style={styles.notesSectionHeader}>
              <View style={styles.flexShrink}>
                <DinoHeading variant="h2" color="#064E3B">
                  📖 {t('Smart Notes PDF Preview', 'ஸ்மார்ட் குறிப்புகள் PDF முன்னோட்டம்')} —{' '}
                  {previewPdfState.title}
                </DinoHeading>
                {previewPdfState.material ? (
                  <DinoLabel caption color={colors.textSecondary}>
                    Class {previewPdfState.material.class_level} •{' '}
                    {previewPdfState.material.education_board} •{' '}
                    {previewPdfState.material.subject_name} •{' '}
                    {previewPdfState.material.generated_page_count ?? 1}{' '}
                    {t('generated pages', 'உருவாக்கிய பக்கங்கள்')}
                  </DinoLabel>
                ) : null}
              </View>
              <View style={styles.actionsRow}>
                {previewPdfState.material ? (
                  <>
                    <DinoButton
                      label={t('🚀 Publish', '🚀 வெளியிடு')}
                      disabled={busyAction !== null}
                      onPress={() => {
                        const mat = previewPdfState.material;
                        closePreviewPdf();
                        if (mat) {
                          setConfirmPublishTarget({ kind: 'all', material: mat });
                        }
                      }}
                    />
                    <DinoButton
                      label={t('⬇️ Download PDF', '⬇️ PDF பதிவிறக்கு')}
                      variant="secondary"
                      onPress={() =>
                        previewPdfState.material
                          ? void handleExportAdminPdf(previewPdfState.material)
                          : undefined
                      }
                    />
                  </>
                ) : null}
                <DinoButton
                  label={t('✕ Close', '✕ மூடு')}
                  variant="outline"
                  onPress={closePreviewPdf}
                />
              </View>
            </View>

            {Platform.OS === 'web' && previewPdfState.blobUrl ? (
              <View style={styles.iframeBox}>
                {React.createElement('iframe', {
                  src: previewPdfState.blobUrl,
                  title: 'DinoSpeak Handwritten Smart Notes Preview',
                  style: {
                    width: '100%',
                    height: '70vh',
                    border: '1px solid #A7F3D0',
                    borderRadius: 12,
                    backgroundColor: '#FFFDF7',
                  },
                })}
              </View>
            ) : (
              <DinoBody muted>
                {t('Use Download PDF to view the multi-page A4 document.', 'PDF-ஐப் பார்க்க பதிவிறக்கவும்.')}
              </DinoBody>
            )}
          </View>
        </View>
      </Modal>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.lg,
  },
  sectionGap: {
    gap: spacing.md,
    paddingTop: spacing.xs,
  },
  errorBanner: {
    backgroundColor: colors.errorSoft,
    borderColor: colors.error,
    borderWidth: 1.5,
    borderRadius: radii.md,
    padding: spacing.md,
  },
  successBanner: {
    backgroundColor: colors.successSoft,
    borderColor: colors.success,
    borderWidth: 1.5,
    borderRadius: radii.md,
    padding: spacing.md,
  },

  /* ---- Reference Image 1: Generate Smart Notes Form Card ---- */
  ref1ShellCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: radii.xl,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    padding: spacing.lg,
    gap: spacing.md,
    ...cardShadow,
  },
  ref1HeaderRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    paddingBottom: spacing.md,
  },
  ref1TitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    flex: 1,
    minWidth: 240,
  },
  ref1IconBadge: {
    width: 52,
    height: 52,
    borderRadius: 16,
    backgroundColor: '#F3E8FF',
    borderWidth: 1.5,
    borderColor: '#D8B4FE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ref1IconText: {
    fontSize: 22,
  },
  ref1RightBadgeGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  aiStatusPill: {
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    borderRadius: radii.pill,
    paddingHorizontal: spacing.sm + 4,
    paddingVertical: 6,
  },
  aiStatusPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#065F46',
  },
  ref1DinoImg: {
    width: 60,
    height: 60,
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
    borderColor: '#7C3AED',
    backgroundColor: '#FAF5FF',
  },
  dropdownTriggerDisabled: {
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
    fontSize: 15,
    flexShrink: 1,
  },
  dropdownPlaceholderText: {
    color: '#94A3B8',
    fontWeight: '500',
  },
  dropdownChevron: {
    fontSize: 16,
    fontWeight: '800',
    color: '#475569',
    marginLeft: spacing.xs,
  },
  inlineLinkRow: {
    alignSelf: 'flex-start',
    paddingVertical: 4,
  },
  inlineActionText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#6D28D9',
  },
  inlineCreatePanel: {
    backgroundColor: '#F5F3FF',
    borderWidth: 1.5,
    borderColor: '#DDD6FE',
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
  flexInput: {
    flex: 1,
    minWidth: 180,
  },
  smallNumInput: {
    width: 90,
  },
  flexShrink: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },

  /* Picker Modal */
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
    maxHeight: '78%',
    backgroundColor: '#FFFFFF',
    borderRadius: radii.xl,
    borderWidth: 1.5,
    borderColor: '#DDD6FE',
    overflow: 'hidden',
    ...cardShadow,
  },
  pickerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md + 4,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    backgroundColor: '#FAF5FF',
  },
  pickerTitle: {
    ...typography.h3,
    color: '#4C1D95',
    fontWeight: '800',
  },
  pickerCloseBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  pickerCloseText: {
    fontSize: 16,
    fontWeight: '800',
    color: '#64748B',
  },
  pickerScroll: {
    maxHeight: 360,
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
    backgroundColor: '#EDE9FE',
  },
  pickerOptionText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1E293B',
  },
  pickerOptionTextActive: {
    color: '#5B21B6',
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
    color: '#6D28D9',
  },
  pickerFooter: {
    padding: spacing.md,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    backgroundColor: '#F8FAFC',
  },

  /* Drag-and-Drop Upload Dropzone */
  dropzone: {
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: '#C4B5FD',
    backgroundColor: '#FAF5FF',
    borderRadius: radii.xl,
    padding: spacing.lg,
  },
  dropzoneActive: {
    borderColor: '#7C3AED',
    backgroundColor: '#F3E8FF',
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
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#EDE9FE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dropIconText: {
    fontSize: 22,
    fontWeight: '800',
    color: '#6D28D9',
  },
  dropzoneTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#1E293B',
  },
  dropzoneSub: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
  },
  dropPrivacyPill: {
    alignSelf: 'center',
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: radii.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 4,
    marginTop: 4,
  },
  dropPrivacyText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },

  /* Prominent Purple CTA Button */
  purpleGenerateBtn: {
    minHeight: 54,
    borderRadius: radii.lg,
    backgroundColor: '#7C3AED',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    shadowColor: '#6D28D9',
    shadowOpacity: 0.25,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
  purpleGenerateBtnDisabled: {
    opacity: 0.55,
  },
  purpleGenerateBtnText: {
    fontSize: 16,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.3,
  },

  /* Progress Tracker */
  progressPanel: {
    backgroundColor: '#F5F3FF',
    borderWidth: 1.5,
    borderColor: '#DDD6FE',
    borderRadius: radii.md,
    padding: spacing.md,
    gap: 8,
  },
  progressTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.xs,
  },
  progressTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    flex: 1,
  },
  progressTrack: {
    height: 10,
    borderRadius: radii.pill,
    backgroundColor: '#EDE9FE',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: radii.pill,
    backgroundColor: '#7C3AED',
  },

  /* ---- Reference Image 2: Smart Notes Result, Statistics & Publish Panel ---- */
  ref2PanelCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: radii.xl,
    borderWidth: 2,
    borderColor: '#DDD6FE',
    padding: spacing.lg,
    gap: spacing.md,
    ...cardShadow,
  },
  ref2HeaderRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.md,
  },
  ref2MascotWrap: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#ECFDF5',
    borderWidth: 2,
    borderColor: '#A7F3D0',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  ref2DinoImg: {
    width: 64,
    height: 64,
  },
  ref2TitleCol: {
    flex: 1,
    minWidth: 220,
    gap: 6,
  },
  ref2TitleTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
  },
  ref2DocEmoji: {
    fontSize: 22,
  },
  ref2TitleText: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0F172A',
    flexShrink: 1,
  },
  ref2MetaLine: {
    fontSize: 14,
    fontWeight: '600',
    color: '#475569',
  },
  ref2LangRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    marginTop: 2,
  },
  ref2LangLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748B',
  },
  ref2LangPill: {
    backgroundColor: '#EDE9FE',
    borderRadius: radii.pill,
    paddingHorizontal: spacing.sm + 4,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: '#C4B5FD',
  },
  ref2LangPillText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#5B21B6',
  },
  ref2BadgeCol: {
    alignItems: 'flex-end',
    gap: 6,
  },
  readyBadge: {
    backgroundColor: '#10B981',
    borderRadius: radii.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
  },
  pausedBadge: {
    backgroundColor: '#F59E0B',
    borderRadius: radii.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
  },
  failedBadge: {
    backgroundColor: '#EF4444',
    borderRadius: radii.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
  },
  runningBadge: {
    backgroundColor: '#7C3AED',
    borderRadius: radii.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
  },
  statusBadgeText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 13,
  },
  publishedStatePill: {
    backgroundColor: '#ECFDF5',
    borderColor: '#6EE7B7',
    borderWidth: 1,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 3,
  },
  publishedStateText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#047857',
  },
  draftStatePill: {
    backgroundColor: '#FEF3C7',
    borderColor: '#FCD34D',
    borderWidth: 1,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 3,
  },
  draftStateText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#92400E',
  },
  quotaBanner: {
    backgroundColor: '#FFFBEB',
    borderColor: '#FCD34D',
    borderWidth: 1.5,
    borderRadius: radii.md,
    padding: spacing.md,
    gap: spacing.sm,
  },

  /* Stats Table Card */
  statsTableCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: radii.lg,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  statsRowLast: {
    borderBottomWidth: 0,
  },
  statsLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#334155',
    flexShrink: 1,
  },
  statsPrivateTag: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '500',
  },
  statsValue: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
  },
  statsCoverageValue: {
    fontSize: 16,
    fontWeight: '900',
    color: '#10B981',
  },
  statsCoverageWarn: {
    color: '#D97706',
  },
  geminiBadgePill: {
    backgroundColor: '#EDE9FE',
    borderWidth: 1,
    borderColor: '#C4B5FD',
    borderRadius: radii.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 4,
  },
  geminiBadgeText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#5B21B6',
  },
  fallbackBadgePill: {
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#FCD34D',
    borderRadius: radii.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 4,
  },
  fallbackBadgeText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#92400E',
  },

  missingTopicsCard: {
    backgroundColor: '#FFFBEB',
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: '#FDE68A',
    padding: spacing.md,
    gap: spacing.sm,
  },
  missingTopicsList: {
    fontSize: 13,
    color: '#78350F',
    lineHeight: 20,
  },

  qualityCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: radii.md,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    padding: spacing.md,
    gap: spacing.sm + 2,
  },
  qualityHeader: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  qualityTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
  },
  qualitySummaryText: {
    fontSize: 12.5,
    color: '#475569',
    lineHeight: 18,
  },
  qualityPill: {
    paddingHorizontal: spacing.sm + 4,
    paddingVertical: 5,
    borderRadius: radii.pill,
    borderWidth: 1,
  },
  qualityPillText: {
    fontSize: 11.5,
    fontWeight: '800',
  },
  qualityPillPass: { backgroundColor: '#DCFCE7', borderColor: '#86EFAC' },
  qualityPillPassText: { color: '#166534' },
  qualityPillWarn: { backgroundColor: '#FEF3C7', borderColor: '#FCD34D' },
  qualityPillWarnText: { color: '#92400E' },
  qualityPillFail: { backgroundColor: '#FEE2E2', borderColor: '#FCA5A5' },
  qualityPillFailText: { color: '#991B1B' },
  qualityPillPending: { backgroundColor: '#E2E8F0', borderColor: '#CBD5E1' },
  qualityPillPendingText: { color: '#334155' },
  qualityChecksGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  qualityCheckChip: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
    borderWidth: 1,
    borderRadius: radii.sm,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  qualityCheckWarn: {
    backgroundColor: '#FFFBEB',
    borderColor: '#FDE68A',
  },
  qualityCheckFail: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
  },
  qualityCheckText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#1E293B',
  },
  qualityMetricsLine: {
    fontSize: 12,
    fontWeight: '600',
    color: '#334155',
  },
  qualityIssuesList: {
    gap: 6,
  },
  qualityIssuesHeading: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
  },
  qualityIssueItem: {
    borderRadius: radii.sm,
    borderWidth: 1,
    padding: spacing.sm,
    gap: 3,
  },
  qualityIssueWarn: {
    backgroundColor: '#FFFBEB',
    borderColor: '#FDE68A',
  },
  qualityIssueFail: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FCA5A5',
  },
  qualityIssueTopRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 6,
  },
  qualityIssueBadge: {
    fontSize: 11,
    fontWeight: '800',
    color: '#7C2D12',
    textTransform: 'capitalize',
  },
  qualityIssuePages: {
    fontSize: 11,
    fontWeight: '700',
    color: '#4C1D95',
  },
  qualityIssueMsg: {
    fontSize: 12.5,
    color: '#1E293B',
    lineHeight: 17,
  },
  qualityIssueFix: {
    fontSize: 11.5,
    color: '#0F766E',
    fontWeight: '600',
  },
  qualityCleanText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#166534',
  },
  qualityActionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: 2,
  },

  /* Exact 2-Column 6-Action Grid */
  actionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: spacing.sm + 2,
  },
  gridActionHalf: {
    flexBasis: '47.5%',
    flexGrow: 1,
    minWidth: 132,
  },
  gridActionBtn: {
    width: '100%',
    minHeight: 48,
    backgroundColor: '#F5F3FF',
    borderRadius: radii.md,
    borderWidth: 1.5,
    borderColor: '#DDD6FE',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
  },
  gridActionHighlight: {
    backgroundColor: '#EDE9FE',
    borderColor: '#7C3AED',
  },
  gridActionDisabled: {
    opacity: 0.48,
  },
  gridActionText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#4C1D95',
  },
  gridActionPublishBtn: {
    width: '100%',
    minHeight: 48,
    backgroundColor: '#10B981',
    borderRadius: radii.md,
    borderWidth: 1.5,
    borderColor: '#059669',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    shadowColor: '#059669',
    shadowOpacity: 0.22,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
  },
  gridActionPublishText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  ref2FooterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
    paddingTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },

  /* Library & Editor Styles */
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  libraryChip: {
    minHeight: 38,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radii.pill,
    borderWidth: 1.5,
    borderColor: '#DDD6FE',
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
  },
  libraryChipActive: {
    backgroundColor: '#6D28D9',
    borderColor: '#4C1D95',
  },
  chipText: {
    ...typography.caption,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  chipTextActive: {
    color: '#FFFFFF',
  },
  actionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  notesSectionHeader: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
  },
  notesHeaderTitle: {
    gap: spacing.xs,
  },
  notesStack: {
    gap: spacing.md,
  },
  editForm: {
    gap: spacing.sm,
  },
  colorChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 4,
    borderRadius: radii.pill,
  },
  inlineEditLink: {
    fontSize: 12,
    fontWeight: '800',
    color: '#6D28D9',
  },
  previewModalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.62)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.md,
  },
  previewModalCard: {
    width: '100%',
    maxWidth: 960,
    backgroundColor: '#FFFFFF',
    borderRadius: radii.xl,
    borderWidth: 2,
    borderColor: '#A7F3D0',
    padding: spacing.md + 4,
    gap: spacing.md,
  },
  iframeBox: {
    width: '100%',
    minHeight: 420,
  },
  modeSwitcherBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    backgroundColor: '#FFFFFF',
    borderRadius: radii.xl,
    padding: spacing.xs + 2,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    ...cardShadow,
  },
  modeTab: {
    flex: 1,
    minWidth: 220,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 4,
    borderRadius: radii.lg,
    borderWidth: 1.5,
    borderColor: 'transparent',
    backgroundColor: '#F8FAFC',
    gap: 2,
  },
  modeTabAiActive: {
    backgroundColor: '#F5F3FF',
    borderColor: '#8B5CF6',
  },
  modeTabDirectActive: {
    backgroundColor: '#ECFDF5',
    borderColor: '#10B981',
  },
  modeTabTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#334155',
  },
  modeTabAiTitleActive: {
    color: '#5B21B6',
  },
  modeTabDirectTitleActive: {
    color: '#065F46',
  },
  modeTabSub: {
    fontSize: 12,
    color: '#64748B',
  },
  modeTabSubActive: {
    color: '#1E293B',
  },
});
