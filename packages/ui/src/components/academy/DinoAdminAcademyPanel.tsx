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
  TextInput,
  View,
} from 'react-native';
import { useResponsive } from '../../hooks/useResponsive';
import { getSubjectThumbnailUri } from './AcademyArtwork';
import {
  ACADEMY_BOARDS,
  getChaptersForSubject,
  getSubjectsForGradeAndBoard,
  getTopicsForSubjectAndChapter,
} from './AcademyCurriculumCatalog';
import { DinoAcademyLiveRoom } from './DinoAcademyLiveRoom';
import { DinoAdminClassSchedulingPanel } from './DinoAdminClassSchedulingPanel';
import {
  AcademyAssignmentOut,
  AcademyClassOut,
  AcademyLiveDoubtOut,
  AcademyMaterialItem,
  AcademyQuestionItem,
  formatLocalSchedule,
  resolveAcademyAssetUrl,
} from './AcademyTypes';

interface OverviewData {
  total_classes: number;
  live_classes: number;
  recorded_classes: number;
  published_classes: number;
  active_enrollments: number;
  live_attendance_count: number;
  assignments_count: number;
  pending_grading_count: number;
  total_xp_spent: number;
  recent_xp_transactions: Array<{
    id: number;
    student_id: number;
    student_name: string;
    tx_type: string;
    amount: number;
    description: string;
    created_at: string;
  }>;
}

interface AdminSubmissionRow {
  id: number;
  assignment_id: number;
  assignment_title: string;
  kind: string;
  subject: string;
  max_marks: number;
  xp_reward: number;
  student_id: number;
  student_name: string;
  class_level: number;
  text_answer: string;
  answers_json: Array<unknown>;
  attachment_url?: string | null;
  auto_score?: number | null;
  teacher_marks?: number | null;
  teacher_feedback: string;
  status: string;
  xp_awarded: number;
  submitted_at: string;
}

interface AdminEnrollmentRow {
  entitlement_id: number;
  student_id: number;
  student_name: string;
  class_level: number;
  class_id: number;
  class_title: string;
  class_type: string;
  xp_paid: number;
  status: string;
  watch_progress_percent: number;
  attended: boolean;
  attended_minutes: number;
  unlocked_at: string;
}

interface UploadMeta {
  url: string | null;
  filename: string;
  sizeLabel: string;
  progress: number;
  uploading: boolean;
  done: boolean;
}

const EMPTY_UPLOAD: UploadMeta = {
  url: null,
  filename: '',
  sizeLabel: '',
  progress: 0,
  uploading: false,
  done: false,
};

function WebSelect({
  value,
  options,
  onChange,
  accessibilityLabel,
}: {
  value: string;
  options: Array<{ label: string; value: string }>;
  onChange: (val: string) => void;
  accessibilityLabel?: string;
}) {
  if (Platform.OS === 'web') {
    return (
      <select
        aria-label={accessibilityLabel}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        style={{
          width: '100%',
          height: 36,
          borderRadius: 10,
          border: '1px solid #CBD5E1',
          backgroundColor: '#FFFFFF',
          paddingLeft: 10,
          paddingRight: 24,
          fontSize: 12.5,
          fontWeight: 700,
          color: '#0F172A',
          outline: 'none',
          cursor: 'pointer',
        }}
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
    );
  }
  return (
    <TextInput
      value={value}
      onChangeText={onChange}
      style={styles.input}
      accessibilityLabel={accessibilityLabel}
    />
  );
}

export function DinoAdminAcademyPanel({
  apiUrl,
  adminToken,
  lang,
  initialSubTab = 'classes',
}: {
  apiUrl: string;
  adminToken: string;
  lang: 'en' | 'ta';
  initialSubTab?: 'classes' | 'scheduling' | 'live_host' | 'tasks' | 'enrollments';
}) {
  const { width } = useResponsive();
  const isTwoColDesktop = width >= 1020;

  const [subTab, setSubTab] = useState<'classes' | 'scheduling' | 'live_host' | 'tasks' | 'enrollments'>(
    initialSubTab
  );

  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);
  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [classes, setClasses] = useState<AcademyClassOut[]>([]);
  const [assignments, setAssignments] = useState<AcademyAssignmentOut[]>([]);
  const [submissions, setSubmissions] = useState<AdminSubmissionRow[]>([]);
  const [enrollments, setEnrollments] = useState<AdminEnrollmentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  // Create / Edit Class Form state
  const [editingClassId, setEditingClassId] = useState<number | null>(null);
  const [cType, setCType] = useState<'live' | 'recorded'>('recorded');
  const [cTitle, setCTitle] = useState('');
  const [cTamilTitle, setCTamilTitle] = useState('');
  const [cTeacher, setCTeacher] = useState('Ms. Kavitha');
  const [cLevel, setCLevel] = useState<number>(5);
  const [cBoard, setCBoard] = useState<string>('TN State Board');
  const [cSubject, setCSubject] = useState<string>('English');
  const [cChapter, setCChapter] = useState<string>('Chapter 1');
  const [cTopic, setCTopic] = useState<string>('Present Tense');
  const [cLang, setCLang] = useState<'en' | 'ta' | 'both'>('en');
  const [cDuration, setCDuration] = useState('30');
  const [cReqXp, setCReqXp] = useState('50');
  const [cRewardXp, setCRewardXp] = useState('40');
  const [cSchedDate, setCSchedDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [cSchedTime, setCSchedTime] = useState('16:00');
  const [cDesc, setCDesc] = useState('');

  // Custom added catalog options
  const [customSubjects, setCustomSubjects] = useState<string[]>([]);
  const [customChapters, setCustomChapters] = useState<string[]>([]);
  const [customTopics, setCustomTopics] = useState<string[]>([]);
  const [addingKind, setAddingKind] = useState<'subject' | 'chapter' | 'topic' | null>(null);
  const [addingVal, setAddingVal] = useState('');

  // File upload states with real XHR progress
  const [thumbMeta, setThumbMeta] = useState<UploadMeta>(EMPTY_UPLOAD);
  const [videoMeta, setVideoMeta] = useState<UploadMeta>(EMPTY_UPLOAD);
  const [matMeta, setMatMeta] = useState<UploadMeta>(EMPTY_UPLOAD);
  const [cMaterials, setCMaterials] = useState<AcademyMaterialItem[]>([]);

  const thumbInputRef = useRef<HTMLInputElement | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);
  const matInputRef = useRef<HTMLInputElement | null>(null);

  const [savingClass, setSavingClass] = useState(false);
  const [confirmPublishModal, setConfirmPublishModal] = useState(false);
  const [previewClassModal, setPreviewClassModal] = useState<{
    title: string;
    tamilTitle: string;
    teacher: string;
    classLevel: number;
    board: string;
    subject: string;
    chapter: string;
    topic: string;
    classType: string;
    durationMinutes: number;
    requiredXp: number;
    rewardXp: number;
    description: string;
    thumbUri: string;
    videoStreamUrl: string | null;
  } | null>(null);

  // Right-side Table Search, Filters, and Pagination (5 rows per page matching reference)
  const [tableSearch, setTableSearch] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'live' | 'recorded'>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [filterGrade, setFilterGrade] = useState<string>('all');
  const [tablePage, setTablePage] = useState(1);
  const PAGE_SIZE = 5;

  // Active Live Classroom Host state
  const [hostClass, setHostClass] = useState<AcademyClassOut | null>(null);
  const [liveDoubts, setLiveDoubts] = useState<AcademyLiveDoubtOut[]>([]);
  const [replyById, setReplyById] = useState<Record<number, string>>({});
  const [liveAttendance, setLiveAttendance] = useState<{
    total_enrolled: number;
    present_or_joined_count: number;
    live_participant_count: number;
    participants: any[];
  } | null>(null);

  // Per-class Enrolled Students Panel + Analytics + Student History Modal state
  const [rosterClass, setRosterClass] = useState<AcademyClassOut | null>(null);
  const [rosterData, setRosterData] = useState<{
    summary: { total_enrolled: number; currently_watching: number; completed_count: number };
    total: number;
    total_pages: number;
    students: any[];
  } | null>(null);
  const [rosterSearch, setRosterSearch] = useState('');
  const [rosterStatus, setRosterStatus] = useState<'all' | 'completed' | 'watching' | 'not_started'>('all');
  const [rosterPage, setRosterPage] = useState(1);
  const [rosterLoading, setRosterLoading] = useState(false);
  const [analyticsRows, setAnalyticsRows] = useState<any[]>([]);
  const [historyModal, setHistoryModal] = useState<any | null>(null);

  // Homework / Quiz Creator state
  const [tKind, setTKind] = useState<'homework' | 'quiz'>('homework');
  const [tLevel, setTLevel] = useState('5');
  const [tSubject, setTSubject] = useState('English');
  const [tChapter, setTChapter] = useState('Chapter 1');
  const [tTitle, setTTitle] = useState('');
  const [tInst, setTInst] = useState('');
  const [tMaxMarks, setTMaxMarks] = useState('10');
  const [tXpReward, setTXpReward] = useState('50');
  const [tQuestions, setTQuestions] = useState<AcademyQuestionItem[]>([
    {
      question_order: 1,
      question_type: 'mcq',
      question_en: '',
      options_en: ['', '', '', ''],
      correct_index: 0,
      marks: 5,
    },
  ]);
  const [savingTask, setSavingTask] = useState(false);

  // Grading modal state
  const [gradeTarget, setGradeTarget] = useState<AdminSubmissionRow | null>(null);
  const [gradeMarks, setGradeMarks] = useState('');
  const [gradeFeedback, setGradeFeedback] = useState('');
  const [gradeBusy, setGradeBusy] = useState(false);

  const authHeaders = useCallback(() => ({ Authorization: `Bearer ${adminToken}` }), [adminToken]);

  // Dynamic dropdown option lists
  const subjectOptions = useMemo(() => {
    const base = getSubjectsForGradeAndBoard(cLevel, cBoard);
    return Array.from(new Set([...base, ...customSubjects, ...(cSubject ? [cSubject] : [])]));
  }, [cLevel, cBoard, customSubjects, cSubject]);

  const chapterOptions = useMemo(() => {
    const base = getChaptersForSubject(cSubject, cLevel, cBoard);
    return Array.from(new Set([...base, ...customChapters, ...(cChapter ? [cChapter] : [])]));
  }, [cSubject, cLevel, cBoard, customChapters, cChapter]);

  const topicOptions = useMemo(() => {
    const base = getTopicsForSubjectAndChapter(cSubject, cChapter, cLevel, cBoard);
    return Array.from(new Set([...base, ...customTopics, ...(cTopic ? [cTopic] : [])]));
  }, [cSubject, cChapter, cLevel, cBoard, customTopics, cTopic]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [ov, cl, asg, sub, enr, anl] = await Promise.all([
        fetch(`${apiUrl}/admin/academy/overview`, { headers: authHeaders() }),
        fetch(`${apiUrl}/admin/academy/classes`, { headers: authHeaders() }),
        fetch(`${apiUrl}/admin/academy/assignments`, { headers: authHeaders() }),
        fetch(`${apiUrl}/admin/academy/submissions`, { headers: authHeaders() }),
        fetch(`${apiUrl}/admin/academy/enrollments`, { headers: authHeaders() }),
        fetch(`${apiUrl}/admin/academy/analytics`, { headers: authHeaders() }),
      ]);
      if (ov.ok) setOverview(await ov.json());
      if (cl.ok) {
        const list: AcademyClassOut[] = await cl.json();
        setClasses(list);
        if (!hostClass) {
          const activeLive = list.find((c) => c.class_type === 'live' && (c.status === 'live' || c.status === 'scheduled'));
          if (activeLive) setHostClass(activeLive);
        }
      }
      if (asg.ok) setAssignments(await asg.json());
      if (sub.ok) setSubmissions(await sub.json());
      if (enr.ok) setEnrollments(await enr.json());
      if (anl.ok) setAnalyticsRows(await anl.json());
    } finally {
      setLoading(false);
    }
  }, [apiUrl, authHeaders, hostClass]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const loadHostDoubts = useCallback(async () => {
    if (!hostClass) return;
    const [dRes, attRes] = await Promise.all([
      fetch(`${apiUrl}/admin/academy/classes/${hostClass.id}/doubts`, { headers: authHeaders() }),
      fetch(`${apiUrl}/admin/academy/classes/${hostClass.id}/attendance`, { headers: authHeaders() }),
    ]);
    if (dRes.ok) setLiveDoubts(await dRes.json());
    if (attRes.ok) setLiveAttendance(await attRes.json());
  }, [apiUrl, hostClass, authHeaders]);

  const loadClassRoster = useCallback(
    async (clsObj: AcademyClassOut, searchQ: string, statusF: string, pg: number) => {
      setRosterLoading(true);
      try {
        const qs = new URLSearchParams({
          search: searchQ,
          status_filter: statusF,
          page: String(pg),
          page_size: '8',
        });
        const r = await fetch(`${apiUrl}/admin/academy/classes/${clsObj.id}/enrollments?${qs.toString()}`, {
          headers: authHeaders(),
        });
        if (r.ok) setRosterData(await r.json());
      } finally {
        setRosterLoading(false);
      }
    },
    [apiUrl, authHeaders]
  );

  useEffect(() => {
    if (rosterClass) void loadClassRoster(rosterClass, rosterSearch, rosterStatus, rosterPage);
  }, [rosterClass, rosterSearch, rosterStatus, rosterPage, loadClassRoster]);

  const handleOpenStudentHistory = async (studentId: number) => {
    const r = await fetch(`${apiUrl}/admin/academy/students/${studentId}/history`, { headers: authHeaders() });
    if (r.ok) setHistoryModal(await r.json());
  };

  const handleExportCsvReport = async (clsObj: AcademyClassOut) => {
    if (Platform.OS !== 'web') return;
    const r = await fetch(`${apiUrl}/admin/academy/classes/${clsObj.id}/report.csv`, { headers: authHeaders() });
    if (!r.ok) return;
    const blob = await r.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `academy_class_${clsObj.id}_report.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  useEffect(() => {
    loadHostDoubts();
  }, [loadHostDoubts]);

  const clearForm = () => {
    setEditingClassId(null);
    setCType('recorded');
    setCTitle('');
    setCTamilTitle('');
    setCTeacher('Ms. Kavitha');
    setCLevel(5);
    setCBoard('TN State Board');
    setCSubject('English');
    setCChapter('Chapter 1');
    setCTopic('Present Tense');
    setCLang('en');
    setCDuration('30');
    setCReqXp('50');
    setCRewardXp('40');
    setCDesc('');
    setThumbMeta(EMPTY_UPLOAD);
    setVideoMeta(EMPTY_UPLOAD);
    setMatMeta(EMPTY_UPLOAD);
    setCMaterials([]);
    setNotice(null);
  };

  // Real byte-level progress tracking via XMLHttpRequest
  const uploadAdminFile = (file: File, mediaType: 'video' | 'thumb' | 'material') => {
    const setter = mediaType === 'thumb' ? setThumbMeta : mediaType === 'video' ? setVideoMeta : setMatMeta;
    const sizeKb = Math.max(1, Math.round(file.size / 1024));
    const humanSize = sizeKb >= 1024 ? `${(file.size / (1024 * 1024)).toFixed(1)} MB` : `${sizeKb} KB`;

    setter({
      url: null,
      filename: file.name,
      sizeLabel: humanSize,
      progress: 5,
      uploading: true,
      done: false,
    });

    if (Platform.OS !== 'web') return;
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${apiUrl}/admin/academy/upload-media?media_type=${mediaType}`, true);
    xhr.setRequestHeader('Authorization', `Bearer ${adminToken}`);

    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable) {
        const pct = Math.min(98, Math.max(5, Math.round((ev.loaded / ev.total) * 100)));
        setter((prev) => ({ ...prev, progress: pct }));
      }
    };

    xhr.onload = () => {
      try {
        const body = JSON.parse(xhr.responseText || '{}');
        if (xhr.status >= 200 && xhr.status < 300) {
          setter({
            url: body.url,
            filename: body.filename || file.name,
            sizeLabel: body.size_label || humanSize,
            progress: 100,
            uploading: false,
            done: true,
          });
          if (mediaType === 'material') {
            setCMaterials([
              {
                title: body.filename || file.name,
                file_url: body.url,
                file_type: (file.name.split('.').pop() || 'pdf').toLowerCase(),
                size_label: body.size_label || humanSize,
              },
            ]);
          }
          setNotice({ tone: 'success', text: `Uploaded "${file.name}" (${body.size_label || humanSize}) cleanly!` });
        } else {
          setter(EMPTY_UPLOAD);
          setNotice({ tone: 'error', text: body.detail || 'File upload rejected.' });
        }
      } catch {
        setter(EMPTY_UPLOAD);
        setNotice({ tone: 'error', text: 'Invalid server response during upload.' });
      }
    };

    xhr.onerror = () => {
      setter(EMPTY_UPLOAD);
      setNotice({ tone: 'error', text: 'Network error uploading file.' });
    };

    const fd = new FormData();
    fd.append('file', file);
    xhr.send(fd);
  };

  const validateClassForm = (isPublishAttempt: boolean): string | null => {
    if (cTitle.trim().length < 2) return 'Please enter a valid Lesson Title.';
    if (cTeacher.trim().length < 2) return 'Please enter a valid Teacher Name.';
    if (!cSubject.trim()) return 'Please select or add a Subject.';
    const dur = Number(cDuration);
    if (!Number.isFinite(dur) || dur < 5 || dur > 240) return 'Duration must be between 5 and 240 minutes.';
    const xpReq = Number(cReqXp);
    if (!Number.isFinite(xpReq) || xpReq < 0) return 'Required XP must be 0 or higher.';
    if (isPublishAttempt && cType === 'recorded' && !videoMeta.url && !editingClassId) {
      return 'Please upload a Recorded Video (MP4/WebM) before publishing a Recorded Class.';
    }
    return null;
  };

  const submitClass = async (publishNow: boolean) => {
    const err = validateClassForm(publishNow);
    if (err) {
      setNotice({ tone: 'error', text: err });
      setConfirmPublishModal(false);
      return;
    }
    setSavingClass(true);
    setNotice(null);
    try {
      let schedIso: string | null = null;
      if (cType === 'live') {
        const raw = `${cSchedDate.trim() || new Date().toISOString().slice(0, 10)}T${cSchedTime.trim() || '16:00'}:00`;
        const dt = new Date(raw);
        schedIso = Number.isNaN(dt.getTime()) ? new Date(Date.now() + 30 * 60000).toISOString() : dt.toISOString();
      }
      const payload: Record<string, unknown> = {
        class_type: cType,
        class_level: Math.max(1, Math.min(12, Number(cLevel) || 5)),
        board: cBoard,
        subject: cSubject.trim(),
        chapter: cChapter.trim(),
        topic: cTopic.trim(),
        title: cTitle.trim(),
        tamil_title: cTamilTitle.trim(),
        description: cDesc.trim(),
        teacher_name: cTeacher.trim(),
        language: cLang,
        thumbnail_url: thumbMeta.url,
        materials_json: cMaterials,
        scheduled_at: schedIso,
        duration_minutes: Math.max(5, Math.min(240, Number(cDuration) || 30)),
        required_xp: Math.max(0, Number(cReqXp) || 0),
        reward_xp: Math.max(0, Number(cRewardXp) || 0),
        is_published: publishNow,
      };
      if (cType === 'recorded' && videoMeta.url) {
        payload.video_url = videoMeta.url;
      }

      const endpoint = editingClassId
        ? `${apiUrl}/admin/academy/classes/${editingClassId}`
        : `${apiUrl}/admin/academy/classes`;
      const method = editingClassId ? 'PATCH' : 'POST';

      const res = await fetch(endpoint, {
        method,
        headers: { ...authHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const body = await res.json();
      if (!res.ok) {
        setNotice({ tone: 'error', text: body.detail || body.message || 'Could not save class.' });
        return;
      }
      setConfirmPublishModal(false);
      clearForm();
      setNotice({
        tone: 'success',
        text: `${publishNow ? 'Published' : 'Saved Draft'}: "${body.title}" (Class ${body.class_level} • ${body.board})!`,
      });
      await loadAll();
    } finally {
      setSavingClass(false);
    }
  };

  const handleLoadEdit = (cls: AcademyClassOut) => {
    setEditingClassId(cls.id);
    setCType(cls.class_type);
    setCTitle(cls.title);
    setCTamilTitle(cls.tamil_title || '');
    setCTeacher(cls.teacher_name);
    setCLevel(cls.class_level);
    setCBoard(cls.board || 'TN State Board');
    setCSubject(cls.subject);
    setCChapter(cls.chapter || 'Chapter 1');
    setCTopic(cls.topic || '');
    setCLang((cls.language as 'en' | 'ta' | 'both') || 'en');
    setCDuration(String(cls.duration_minutes));
    setCReqXp(String(cls.required_xp));
    setCRewardXp(String(cls.reward_xp));
    setCDesc(cls.description || '');
    if (cls.scheduled_at) {
      const dt = new Date(cls.scheduled_at);
      if (!Number.isNaN(dt.getTime())) {
        setCSchedDate(dt.toISOString().slice(0, 10));
        setCSchedTime(`${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`);
      }
    }
    setThumbMeta(
      cls.thumbnail_url
        ? { url: cls.thumbnail_url, filename: 'Uploaded Thumbnail', sizeLabel: 'Saved', progress: 100, uploading: false, done: true }
        : EMPTY_UPLOAD,
    );
    setVideoMeta(
      cls.class_type === 'recorded'
        ? { url: null, filename: 'Existing Lesson Video', sizeLabel: `${cls.duration_minutes} mins`, progress: 100, uploading: false, done: true }
        : EMPTY_UPLOAD,
    );
    setCMaterials(cls.materials_json || []);
    setMatMeta(
      cls.materials_json?.length
        ? {
            url: cls.materials_json[0].file_url,
            filename: cls.materials_json[0].title,
            sizeLabel: cls.materials_json[0].size_label || 'PDF',
            progress: 100,
            uploading: false,
            done: true,
          }
        : EMPTY_UPLOAD,
    );
    setNotice({ tone: 'success', text: `Loaded "${cls.title}" into editor.` });
  };

  const openClassPreview = async (cls?: AcademyClassOut) => {
    if (!cls) {
      const thumbUri =
        (thumbMeta.url && resolveAcademyAssetUrl(apiUrl, thumbMeta.url)) ||
        getSubjectThumbnailUri(cSubject, cTitle || 'Class Preview');
      let vUrl: string | null = null;
      if (editingClassId && cType === 'recorded') {
        const r = await fetch(`${apiUrl}/admin/academy/classes/${editingClassId}/preview-token`, { headers: authHeaders() });
        if (r.ok) {
          vUrl = `${apiUrl.replace(/\/+$/, '')}${(await r.json()).stream_url}`;
        }
      }
      setPreviewClassModal({
        title: cTitle || 'Untitled Class',
        tamilTitle: cTamilTitle,
        teacher: cTeacher,
        classLevel: cLevel,
        board: cBoard,
        subject: cSubject,
        chapter: cChapter,
        topic: cTopic,
        classType: cType,
        durationMinutes: Number(cDuration) || 30,
        requiredXp: Number(cReqXp) || 0,
        rewardXp: Number(cRewardXp) || 40,
        description: cDesc,
        thumbUri,
        videoStreamUrl: vUrl,
      });
      return;
    }

    let vUrl: string | null = null;
    if (cls.class_type === 'recorded') {
      const r = await fetch(`${apiUrl}/admin/academy/classes/${cls.id}/preview-token`, { headers: authHeaders() });
      if (r.ok) {
        vUrl = `${apiUrl.replace(/\/+$/, '')}${(await r.json()).stream_url}`;
      }
    }
    setPreviewClassModal({
      title: cls.title,
      tamilTitle: cls.tamil_title,
      teacher: cls.teacher_name,
      classLevel: cls.class_level,
      board: cls.board,
      subject: cls.subject,
      chapter: cls.chapter,
      topic: cls.topic,
      classType: cls.class_type,
      durationMinutes: cls.duration_minutes,
      requiredXp: cls.required_xp,
      rewardXp: cls.reward_xp,
      description: cls.description,
      thumbUri: resolveAcademyAssetUrl(apiUrl, cls.thumbnail_url) || getSubjectThumbnailUri(cls.subject, cls.title),
      videoStreamUrl: vUrl,
    });
  };

  const handleClassAction = async (
    cls: AcademyClassOut,
    action: 'publish' | 'unpublish' | 'archive' | 'start-live' | 'end-live' | 'cancel' | 'delete',
  ) => {
    setNotice(null);
    if (action === 'publish' || action === 'unpublish') {
      await fetch(`${apiUrl}/admin/academy/classes/${cls.id}`, {
        method: 'PATCH',
        headers: { ...authHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_published: action === 'publish' }),
      });
      setNotice({
        tone: 'success',
        text: `${action === 'publish' ? 'Published' : 'Unpublished'} "${cls.title}" cleanly.`,
      });
      await loadAll();
      return;
    }
    if (action === 'archive') {
      await fetch(`${apiUrl}/admin/academy/classes/${cls.id}`, {
        method: 'PATCH',
        headers: { ...authHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'archived', is_published: false }),
      });
      setNotice({ tone: 'success', text: `Archived "${cls.title}".` });
      await loadAll();
      return;
    }
    if (action === 'delete') {
      const r = await fetch(`${apiUrl}/admin/academy/classes/${cls.id}`, {
        method: 'DELETE',
        headers: authHeaders(),
      });
      if (r.ok) {
        setNotice({ tone: 'success', text: `Deleted "${cls.title}" cleanly.` });
        await loadAll();
      }
      return;
    }
    const r = await fetch(`${apiUrl}/admin/academy/classes/${cls.id}/${action}`, {
      method: 'POST',
      headers: authHeaders(),
    });
    if (r.ok) {
      const b = await r.json();
      if (action === 'start-live') {
        setHostClass(b);
        setSubTab('live_host');
      } else if (action === 'cancel') {
        setNotice({
          tone: 'success',
          text: `Cancelled "${cls.title}" cleanly. Refunded XP to ${b.refunded_students_count || 0} student(s).`,
        });
      }
      await loadAll();
    }
  };

  const handleCreateAssignment = async () => {
    if (!tTitle.trim()) {
      setNotice({ tone: 'error', text: 'Please enter an Assignment / Quiz title.' });
      return;
    }
    setSavingTask(true);
    try {
      const res = await fetch(`${apiUrl}/admin/academy/assignments`, {
        method: 'POST',
        headers: { ...authHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: tKind,
          class_level: Math.max(1, Math.min(12, Number(tLevel) || 5)),
          subject: tSubject,
          chapter: tChapter,
          title: tTitle.trim(),
          instructions: tInst.trim(),
          max_marks: Math.max(1, Number(tMaxMarks) || 10),
          xp_reward: Math.max(0, Number(tXpReward) || 40),
          questions_json: tKind === 'quiz' ? tQuestions.filter((q) => q.question_en.trim()) : [],
          is_published: true,
        }),
      });
      if (res.ok) {
        setTTitle('');
        setTInst('');
        setNotice({ tone: 'success', text: `Published ${tKind} cleanly!` });
        await loadAll();
      }
    } finally {
      setSavingTask(false);
    }
  };

  const submitGrade = async () => {
    if (!gradeTarget) return;
    setGradeBusy(true);
    try {
      const res = await fetch(`${apiUrl}/admin/academy/submissions/${gradeTarget.id}/grade`, {
        method: 'POST',
        headers: { ...authHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify({
          teacher_marks: Math.max(0, Number(gradeMarks) || 0),
          teacher_feedback: gradeFeedback.trim(),
          award_xp: true,
        }),
      });
      if (res.ok) {
        setGradeTarget(null);
        setNotice({ tone: 'success', text: 'Graded submission and awarded XP cleanly!' });
        await loadAll();
      }
    } finally {
      setGradeBusy(false);
    }
  };

  const moderateDoubt = async (doubtId: number, statusVal: 'approved' | 'answered' | 'rejected') => {
    await fetch(`${apiUrl}/admin/academy/doubts/${doubtId}`, {
      method: 'PATCH',
      headers: { ...authHeaders(), 'Content-Type': 'application/json' },
      body: JSON.stringify({
        status: statusVal,
        teacher_reply: replyById[doubtId] || '',
      }),
    });
    await loadHostDoubts();
  };

  // Right-side table filtering + pagination
  const filteredClasses = useMemo(() => {
    const q = tableSearch.trim().toLowerCase();
    return classes.filter((c) => {
      if (filterType !== 'all' && c.class_type !== filterType) return false;
      if (filterStatus !== 'all' && c.status !== filterStatus) return false;
      if (filterGrade !== 'all' && String(c.class_level) !== filterGrade) return false;
      if (q) {
        const hay = `${c.title} ${c.tamil_title} ${c.subject} ${c.board} Class ${c.class_level}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [classes, tableSearch, filterType, filterStatus, filterGrade]);

  const totalPages = Math.max(1, Math.ceil(filteredClasses.length / PAGE_SIZE));
  const safePage = Math.min(tablePage, totalPages);
  const pagedClasses = filteredClasses.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const previewThumbUri =
    (thumbMeta.url && resolveAcademyAssetUrl(apiUrl, thumbMeta.url)) ||
    getSubjectThumbnailUri(cSubject, cTitle || 'Thumbnail');

  return (
    <View style={{ gap: 14 }}>
      {/* TOP 5 COLOURFUL KPI STATISTICS CARDS matching reference image */}
      <View style={styles.kpiRow}>
        {[
          {
            icon: '▶️',
            val: overview?.total_classes ?? 0,
            lbl: lang === 'ta' ? 'மொத்த வகுப்புகள்' : 'Total Classes',
            cardBg: '#FFF5F5',
            borderCol: '#FECACA',
            iconBg: '#FEE2E2',
            iconColor: '#DC2626',
          },
          {
            icon: '📡',
            val: overview?.live_classes ?? 0,
            lbl: lang === 'ta' ? 'நேரலை வகுப்புகள்' : 'Live Classes',
            cardBg: '#F0FDF4',
            borderCol: '#BBF7D0',
            iconBg: '#DCFCE7',
            iconColor: '#16A34A',
          },
          {
            icon: '🎬',
            val: overview?.recorded_classes ?? 0,
            lbl: lang === 'ta' ? 'பதிவு வகுப்புகள்' : 'Recorded Classes',
            cardBg: '#F5F3FF',
            borderCol: '#DDD6FE',
            iconBg: '#EDE9FE',
            iconColor: '#7C3AED',
          },
          {
            icon: '👥',
            val: overview?.active_enrollments ?? 0,
            lbl: lang === 'ta' ? 'மொத்த சேர்க்கைகள்' : 'Total Enrollments',
            cardBg: '#FFFBEB',
            borderCol: '#FDE68A',
            iconBg: '#FEF3C7',
            iconColor: '#D97706',
          },
          {
            icon: '🎖️',
            val: (overview?.total_xp_spent ?? 0).toLocaleString(),
            lbl: lang === 'ta' ? 'செலவிட்ட மொத்த XP' : 'Total XP Spent',
            cardBg: '#EFF6FF',
            borderCol: '#BFDBFE',
            iconBg: '#DBEAFE',
            iconColor: '#2563EB',
          },
        ].map((k, idx) => (
          <View key={idx} style={[styles.kpiCard, { backgroundColor: k.cardBg, borderColor: k.borderCol }]}>
            <View style={[styles.kpiIconCircle, { backgroundColor: k.iconBg }]}>
              <Text style={{ fontSize: 18, color: k.iconColor }}>{k.icon}</Text>
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.kpiNum}>{k.val}</Text>
              <Text numberOfLines={1} style={styles.kpiLbl}>{k.lbl}</Text>
            </View>
          </View>
        ))}
      </View>

      {/* 5 ROUNDED NAVIGATION TABS */}
      <View style={styles.tabsRow}>
        {(
          [
            { k: 'scheduling', icon: '📅', lbl: lang === 'ta' ? 'வகுப்பு அட்டவணை' : 'Class Scheduling' },
            { k: 'classes', icon: '🎬', lbl: lang === 'ta' ? 'வகுப்புகள் & வீடியோக்கள்' : 'Classes & Videos' },
            { k: 'live_host', icon: '📡', lbl: lang === 'ta' ? 'நேரலை ஆசிரியர் அறை' : 'Live Classroom Host' },
            { k: 'tasks', icon: '📝', lbl: lang === 'ta' ? 'வீட்டுப்பாடம் & வினாடி வினா' : 'Homework & Quizzes' },
            { k: 'enrollments', icon: '📊', lbl: lang === 'ta' ? 'சேர்க்கைகள் & XP' : 'Enrollments & XP' },
          ] as const
        ).map((tb) => {
          const active = subTab === tb.k;
          return (
            <Pressable
              key={tb.k}
              accessibilityRole="button"
              onPress={() => setSubTab(tb.k)}
              style={[styles.navTabPill, active && styles.navTabPillActive]}
            >
              <Text style={[styles.navTabTxt, active && styles.navTabTxtActive]}>
                {tb.icon} {tb.lbl}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {notice ? (
        <View
          style={[
            styles.noticeBanner,
            notice.tone === 'error'
              ? { backgroundColor: '#FEF2F2', borderColor: '#FCA5A5' }
              : { backgroundColor: '#DCFCE7', borderColor: '#86EFAC' },
          ]}
        >
          <Text style={{ fontWeight: '800', fontSize: 13, color: notice.tone === 'error' ? '#B91C1C' : '#15803D', flex: 1 }}>
            {notice.tone === 'error' ? '⚠️ ' : '✅ '}
            {notice.text}
          </Text>
          <Pressable onPress={() => setNotice(null)}>
            <Text style={{ fontWeight: '900', fontSize: 15, color: '#475569' }}>✕</Text>
          </Pressable>
        </View>
      ) : null}

      {loading && classes.length === 0 && subTab !== 'scheduling' ? (
        <ActivityIndicator size="small" color="#16A34A" />
      ) : null}

      {/* TAB 0: CLASS SCHEDULING & TEACHER ALLOTMENT (Step 4) */}
      {subTab === 'scheduling' ? (
        <DinoAdminClassSchedulingPanel
          apiUrl={apiUrl}
          authToken={adminToken}
          onSessionExpired={() => {}}
        />
      ) : null}

      {/* TAB 1: TWO-COLUMN CLASSES & VIDEOS WORKSPACE */}
      {subTab === 'classes' ? (
        <View style={[styles.twoColGrid, !isTwoColDesktop && { flexDirection: 'column' }]}>
          {/* LEFT SIDE: CREATE / EDIT CLASS FORM */}
          <View style={[styles.leftFormCard, !isTwoColDesktop && { width: '100%' }]}>
            <View style={styles.formHeaderRow}>
              <Text style={styles.formHeading}>
                {editingClassId ? `✏️ Edit Class (#${editingClassId})` : '+ Create Live / Recorded Dino Academy Class'}
              </Text>
              {editingClassId ? (
                <Pressable onPress={clearForm} style={styles.cancelEditPill}>
                  <Text style={{ fontSize: 11, fontWeight: '900', color: '#DC2626' }}>Exit Edit</Text>
                </Pressable>
              ) : null}
            </View>

            {/* Recorded / Live Type Toggle */}
            <View style={styles.typeToggleRow}>
              {(['recorded', 'live'] as const).map((tp) => {
                const active = cType === tp;
                return (
                  <Pressable
                    key={tp}
                    accessibilityRole="button"
                    onPress={() => setCType(tp)}
                    style={[styles.typeToggleBtn, active && styles.typeToggleBtnActive]}
                  >
                    <Text style={[styles.typeToggleTxt, active && { color: '#FFFFFF' }]}>
                      {tp === 'recorded' ? '⊙ Recorded Class' : '○ Live Class'}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {/* Row 1: Lesson Title | Tamil Title | Teacher Name */}
            <View style={styles.fieldGridRow}>
              <View style={styles.fieldCol}>
                <Text style={styles.fieldLabel}>Lesson Title <Text style={styles.reqStar}>*</Text></Text>
                <TextInput
                  value={cTitle}
                  onChangeText={setCTitle}
                  placeholder="e.g. English – Tenses"
                  placeholderTextColor="#94A3B8"
                  style={styles.input}
                />
              </View>
              <View style={styles.fieldCol}>
                <Text style={styles.fieldLabel}>Tamil Title (Optional)</Text>
                <TextInput
                  value={cTamilTitle}
                  onChangeText={setCTamilTitle}
                  placeholder="e.g. ஆங்கிலம் – காலங்கள்"
                  placeholderTextColor="#94A3B8"
                  style={styles.input}
                />
              </View>
              <View style={styles.fieldCol}>
                <Text style={styles.fieldLabel}>Teacher Name <Text style={styles.reqStar}>*</Text></Text>
                <TextInput
                  value={cTeacher}
                  onChangeText={setCTeacher}
                  placeholder="e.g. Ms. Kavitha"
                  placeholderTextColor="#94A3B8"
                  style={styles.input}
                />
              </View>
            </View>

            {/* Row 2: Class 1-12 | Board | Subject (+Add) */}
            <View style={styles.fieldGridRow}>
              <View style={styles.fieldCol}>
                <Text style={styles.fieldLabel}>Class <Text style={styles.reqStar}>*</Text></Text>
                <WebSelect
                  accessibilityLabel="Class Select"
                  value={String(cLevel)}
                  options={Array.from({ length: 12 }, (_, i) => ({
                    label: `Class ${i + 1}`,
                    value: String(i + 1),
                  }))}
                  onChange={(v) => {
                    const lvl = Number(v) || 5;
                    setCLevel(lvl);
                    const nextSubs = getSubjectsForGradeAndBoard(lvl, cBoard);
                    if (!nextSubs.includes(cSubject)) setCSubject(nextSubs[0]);
                  }}
                />
              </View>

              <View style={styles.fieldCol}>
                <Text style={styles.fieldLabel}>Board <Text style={styles.reqStar}>*</Text></Text>
                <WebSelect
                  accessibilityLabel="Board Select"
                  value={cBoard}
                  options={ACADEMY_BOARDS.map((b) => ({ label: b, value: b }))}
                  onChange={(v) => setCBoard(v)}
                />
              </View>

              <View style={styles.fieldCol}>
                <View style={styles.labelWithAdd}>
                  <Text style={styles.fieldLabel}>Subject <Text style={styles.reqStar}>*</Text></Text>
                  <Pressable onPress={() => { setAddingKind('subject'); setAddingVal(''); }}>
                    <Text style={styles.addTinyLink}>+ Add</Text>
                  </Pressable>
                </View>
                <WebSelect
                  accessibilityLabel="Subject Select"
                  value={cSubject}
                  options={subjectOptions.map((s) => ({ label: s, value: s }))}
                  onChange={(v) => {
                    setCSubject(v);
                    const nextTopics = getTopicsForSubjectAndChapter(v, cChapter, cLevel, cBoard);
                    if (nextTopics.length > 0) setCTopic(nextTopics[0]);
                  }}
                />
              </View>
            </View>

            {/* Row 3: Chapter / Lesson (+Add) | Topic (+Add) | Language */}
            <View style={styles.fieldGridRow}>
              <View style={styles.fieldCol}>
                <View style={styles.labelWithAdd}>
                  <Text style={styles.fieldLabel}>Chapter <Text style={styles.reqStar}>*</Text></Text>
                  <Pressable onPress={() => { setAddingKind('chapter'); setAddingVal(''); }}>
                    <Text style={styles.addTinyLink}>+ Add</Text>
                  </Pressable>
                </View>
                <WebSelect
                  accessibilityLabel="Chapter Select"
                  value={cChapter}
                  options={chapterOptions.map((ch) => ({ label: ch, value: ch }))}
                  onChange={(v) => {
                    setCChapter(v);
                    const nextTopics = getTopicsForSubjectAndChapter(cSubject, v, cLevel, cBoard);
                    if (nextTopics.length > 0) setCTopic(nextTopics[0]);
                  }}
                />
              </View>

              <View style={styles.fieldCol}>
                <View style={styles.labelWithAdd}>
                  <Text style={styles.fieldLabel}>Topic <Text style={styles.reqStar}>*</Text></Text>
                  <Pressable onPress={() => { setAddingKind('topic'); setAddingVal(''); }}>
                    <Text style={styles.addTinyLink}>+ Add</Text>
                  </Pressable>
                </View>
                <WebSelect
                  accessibilityLabel="Topic Select"
                  value={cTopic}
                  options={topicOptions.map((tp) => ({ label: tp, value: tp }))}
                  onChange={(v) => setCTopic(v)}
                />
              </View>

              <View style={styles.fieldCol}>
                <Text style={styles.fieldLabel}>Language <Text style={styles.reqStar}>*</Text></Text>
                <WebSelect
                  accessibilityLabel="Language Select"
                  value={cLang}
                  options={[
                    { label: 'English', value: 'en' },
                    { label: 'Tamil', value: 'ta' },
                    { label: 'Both (EN + TA)', value: 'both' },
                  ]}
                  onChange={(v) => setCLang(v as 'en' | 'ta' | 'both')}
                />
              </View>
            </View>

            {/* Inline custom Subject/Chapter/Topic adder */}
            {addingKind ? (
              <View style={styles.inlineAdderBox}>
                <Text style={{ fontSize: 12, fontWeight: '800', color: '#15803D' }}>
                  Add Custom {addingKind.toUpperCase()}:
                </Text>
                <TextInput
                  value={addingVal}
                  onChangeText={setAddingVal}
                  placeholder={`Enter new ${addingKind} name...`}
                  style={[styles.input, { flex: 1, backgroundColor: '#FFFFFF' }]}
                />
                <Pressable
                  onPress={() => {
                    const cleaned = addingVal.trim();
                    if (cleaned) {
                      if (addingKind === 'subject') {
                        setCustomSubjects((p) => [...p, cleaned]);
                        setCSubject(cleaned);
                      } else if (addingKind === 'chapter') {
                        setCustomChapters((p) => [...p, cleaned]);
                        setCChapter(cleaned);
                      } else {
                        setCustomTopics((p) => [...p, cleaned]);
                        setCTopic(cleaned);
                      }
                    }
                    setAddingKind(null);
                  }}
                  style={styles.adderSaveBtn}
                >
                  <Text style={{ color: '#FFFFFF', fontSize: 11.5, fontWeight: '900' }}>Add</Text>
                </Pressable>
                <Pressable onPress={() => setAddingKind(null)}>
                  <Text style={{ color: '#64748B', fontWeight: '900', paddingHorizontal: 4 }}>✕</Text>
                </Pressable>
              </View>
            ) : null}

            {/* Row 4: Properly Labeled Numeric & Schedule Fields */}
            <View style={styles.fieldGridRow}>
              <View style={styles.fieldCol}>
                <Text style={styles.fieldLabel}>Duration (minutes) <Text style={styles.reqStar}>*</Text></Text>
                <View style={styles.iconInputWrap}>
                  <Text style={styles.inputLeadIcon}>🕒</Text>
                  <TextInput
                    value={cDuration}
                    onChangeText={setCDuration}
                    keyboardType="numeric"
                    placeholder="30"
                    style={styles.innerInput}
                    accessibilityLabel="Duration minutes"
                  />
                </View>
              </View>
              <View style={styles.fieldCol}>
                <Text style={styles.fieldLabel}>Required XP <Text style={styles.reqStar}>*</Text></Text>
                <View style={styles.iconInputWrap}>
                  <Text style={styles.inputLeadIcon}>⭐</Text>
                  <TextInput
                    value={cReqXp}
                    onChangeText={setCReqXp}
                    keyboardType="numeric"
                    placeholder="50"
                    style={styles.innerInput}
                    accessibilityLabel="Required XP"
                  />
                </View>
              </View>
              <View style={styles.fieldCol}>
                <Text style={styles.fieldLabel}>Completion Reward XP</Text>
                <View style={styles.iconInputWrap}>
                  <Text style={styles.inputLeadIcon}>🏆</Text>
                  <TextInput
                    value={cRewardXp}
                    onChangeText={setCRewardXp}
                    keyboardType="numeric"
                    placeholder="40"
                    style={styles.innerInput}
                    accessibilityLabel="Completion Reward XP"
                  />
                </View>
              </View>
            </View>

            {cType === 'live' ? (
              <View style={styles.fieldGridRow}>
                <View style={styles.fieldCol}>
                  <Text style={styles.fieldLabel}>Live Schedule Date <Text style={styles.reqStar}>*</Text></Text>
                  <TextInput
                    value={cSchedDate}
                    onChangeText={setCSchedDate}
                    placeholder="YYYY-MM-DD"
                    style={styles.input}
                  />
                </View>
                <View style={styles.fieldCol}>
                  <Text style={styles.fieldLabel}>Start Time (24h HH:MM) <Text style={styles.reqStar}>*</Text></Text>
                  <TextInput
                    value={cSchedTime}
                    onChangeText={setCSchedTime}
                    placeholder="16:00"
                    style={styles.input}
                  />
                </View>
              </View>
            ) : null}

            {/* Description / Study Notes */}
            <View style={{ gap: 4 }}>
              <Text style={styles.fieldLabel}>Description / Study Notes</Text>
              <TextInput
                value={cDesc}
                onChangeText={setCDesc}
                placeholder="Introduction to present tense with clear textbook examples..."
                placeholderTextColor="#94A3B8"
                multiline
                numberOfLines={2}
                style={[styles.input, { minHeight: 54, textAlignVertical: 'top' }]}
              />
            </View>

            {/* 3 PROFESSIONAL UPLOAD CARDS SIDE-BY-SIDE matching Reference Image */}
            {Platform.OS === 'web' ? (
              <View style={styles.uploadCardsRow}>
                <input
                  ref={thumbInputRef}
                  data-testid="academy-upload-thumb"
                  type="file"
                  accept=".png,.jpg,.jpeg,.webp,.svg"
                  style={{ display: 'none' }}
                  onChange={(e) => e.target.files?.[0] && uploadAdminFile(e.target.files[0], 'thumb')}
                />
                <input
                  ref={videoInputRef}
                  data-testid="academy-upload-video"
                  type="file"
                  accept=".mp4,.webm"
                  style={{ display: 'none' }}
                  onChange={(e) => e.target.files?.[0] && uploadAdminFile(e.target.files[0], 'video')}
                />
                <input
                  ref={matInputRef}
                  data-testid="academy-upload-material"
                  type="file"
                  accept=".pdf,.png,.jpg,.doc,.docx,.pptx,.txt"
                  style={{ display: 'none' }}
                  onChange={(e) => e.target.files?.[0] && uploadAdminFile(e.target.files[0], 'material')}
                />

                {/* Card 1: Thumbnail Image */}
                <View style={styles.uploadBoxCard}>
                  <View style={styles.uploadCardTop}>
                    <Text style={styles.uploadCardTitle}>Thumbnail Image</Text>
                    {thumbMeta.done ? <Text style={styles.greenCheckBadge}>✓</Text> : null}
                  </View>
                  <Image source={{ uri: previewThumbUri }} style={styles.thumbPreviewImg} resizeMode="cover" />
                  {thumbMeta.uploading ? (
                    <View style={styles.progTrack}><View style={[styles.progFill, { width: `${thumbMeta.progress}%` }]} /></View>
                  ) : null}
                  <Text numberOfLines={1} style={styles.fileMetaTxt}>
                    {thumbMeta.filename || 'Default Subject Art'} {thumbMeta.sizeLabel ? `(${thumbMeta.sizeLabel})` : ''}
                  </Text>
                  <View style={styles.uploadActionsRow}>
                    <Pressable onPress={() => thumbInputRef.current?.click()} style={styles.tinyBlueBtn}>
                      <Text style={styles.tinyBtnTxt}>{thumbMeta.url ? 'Replace' : 'Upload'}</Text>
                    </Pressable>
                    {thumbMeta.url ? (
                      <Pressable onPress={() => setThumbMeta(EMPTY_UPLOAD)} style={styles.tinyRedBtn}>
                        <Text style={styles.tinyRedTxt}>✕</Text>
                      </Pressable>
                    ) : null}
                  </View>
                </View>

                {/* Card 2: Upload Video (MP4/WebM) */}
                <View style={styles.uploadBoxCard}>
                  <View style={styles.uploadCardTop}>
                    <Text style={styles.uploadCardTitle}>
                      {cType === 'recorded' ? 'Upload Video (MP4/WebM)' : 'Live Stream Setup'}
                    </Text>
                    {videoMeta.done ? <Text style={styles.greenCheckBadge}>✓</Text> : null}
                  </View>
                  {cType === 'recorded' ? (
                    <>
                      <View style={styles.iconPreviewWell}>
                        <Text style={{ fontSize: 24 }}>{videoMeta.done ? '🎬' : '☁️'}</Text>
                      </View>
                      {videoMeta.uploading ? (
                        <View style={styles.progTrack}>
                          <View style={[styles.progFill, { width: `${videoMeta.progress}%` }]} />
                        </View>
                      ) : null}
                      <Text numberOfLines={1} style={styles.fileMetaTxt}>
                        {videoMeta.filename || 'No video selected'}
                      </Text>
                      <Text style={styles.fileSizeSub}>
                        {videoMeta.uploading
                          ? `Uploading ${videoMeta.progress}%`
                          : videoMeta.sizeLabel || 'MP4 / WebM up to 150MB'}
                      </Text>
                      <View style={styles.uploadActionsRow}>
                        <Pressable onPress={() => videoInputRef.current?.click()} style={styles.tinyBlueBtn}>
                          <Text style={styles.tinyBtnTxt}>{videoMeta.done ? 'Replace' : 'Upload'}</Text>
                        </Pressable>
                        {videoMeta.done ? (
                          <Pressable onPress={() => setVideoMeta(EMPTY_UPLOAD)} style={styles.tinyRedBtn}>
                            <Text style={styles.tinyRedTxt}>✕</Text>
                          </Pressable>
                        ) : null}
                      </View>
                    </>
                  ) : (
                    <>
                      <View style={[styles.iconPreviewWell, { backgroundColor: '#DCFCE7' }]}>
                        <Text style={{ fontSize: 22 }}>📡</Text>
                      </View>
                      <Text style={styles.fileMetaTxt}>WebRTC + Whiteboard</Text>
                      <Text style={styles.fileSizeSub}>Starts from Live Host tab</Text>
                    </>
                  )}
                </View>

                {/* Card 3: Study Material PDF (Optional) */}
                <View style={styles.uploadBoxCard}>
                  <View style={styles.uploadCardTop}>
                    <Text style={styles.uploadCardTitle}>Study Material PDF (Optional)</Text>
                    {matMeta.done ? <Text style={styles.greenCheckBadge}>✓</Text> : null}
                  </View>
                  <View style={[styles.iconPreviewWell, { backgroundColor: '#EFF6FF' }]}>
                    <Text style={{ fontSize: 24 }}>{matMeta.done ? '📄' : '📎'}</Text>
                  </View>
                  {matMeta.uploading ? (
                    <View style={styles.progTrack}>
                      <View style={[styles.progFill, { width: `${matMeta.progress}%` }]} />
                    </View>
                  ) : null}
                  <Text numberOfLines={1} style={styles.fileMetaTxt}>
                    {matMeta.filename || 'No PDF attached'}
                  </Text>
                  <Text style={styles.fileSizeSub}>
                    {matMeta.uploading
                      ? `Uploading ${matMeta.progress}%`
                      : matMeta.sizeLabel || 'Notes / Worksheet PDF'}
                  </Text>
                  <View style={styles.uploadActionsRow}>
                    <Pressable onPress={() => matInputRef.current?.click()} style={styles.tinyBlueBtn}>
                      <Text style={styles.tinyBtnTxt}>{matMeta.done ? 'Replace' : 'Upload'}</Text>
                    </Pressable>
                    {matMeta.done ? (
                      <Pressable
                        onPress={() => {
                          setMatMeta(EMPTY_UPLOAD);
                          setCMaterials([]);
                        }}
                        style={styles.tinyRedBtn}
                      >
                        <Text style={styles.tinyRedTxt}>✕</Text>
                      </Pressable>
                    ) : null}
                  </View>
                </View>
              </View>
            ) : null}

            {/* 4 ACTION BUTTONS matching Reference Image */}
            <View style={styles.formFooterBtns}>
              <Pressable accessibilityRole="button" onPress={clearForm} style={styles.btnClear}>
                <Text style={styles.btnClearTxt}>🔄 Clear</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                disabled={savingClass}
                onPress={() => submitClass(false)}
                style={styles.btnDraft}
              >
                <Text style={styles.btnDraftTxt}>📁 Save as Draft</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => openClassPreview()}
                style={styles.btnPreview}
              >
                <Text style={styles.btnPreviewTxt}>👁️ Preview Class</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                disabled={savingClass}
                onPress={() => {
                  const err = validateClassForm(true);
                  if (err) {
                    setNotice({ tone: 'error', text: err });
                    return;
                  }
                  setConfirmPublishModal(true);
                }}
                style={styles.btnPublish}
              >
                <Text style={styles.btnPublishTxt}>
                  {savingClass ? 'Saving...' : editingClassId ? '🚀 Update & Publish' : '🚀 Publish Class'}
                </Text>
              </Pressable>
            </View>
          </View>

          {/* RIGHT SIDE: PUBLISHED & DRAFT CLASSES MANAGEMENT TABLE */}
          <View style={[styles.rightTableCard, !isTwoColDesktop && { width: '100%' }]}>
            <View style={styles.tableTopHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <View style={styles.tableIconBadge}>
                  <Text style={{ fontSize: 15 }}>🎬</Text>
                </View>
                <Text style={styles.tableTitle}>
                  Published & Draft Classes ({filteredClasses.length})
                </Text>
              </View>
              <View style={styles.tableSearchBox}>
                <Text style={{ fontSize: 13 }}>🔍</Text>
                <TextInput
                  value={tableSearch}
                  onChangeText={(txt) => {
                    setTableSearch(txt);
                    setTablePage(1);
                  }}
                  placeholder="Search by title, class or subject..."
                  placeholderTextColor="#94A3B8"
                  style={styles.tableSearchInput}
                />
              </View>
            </View>

            {/* Compact Table Filter Pills */}
            <View style={styles.tableFiltersBar}>
              {(['all', 'recorded', 'live'] as const).map((tp) => (
                <Pressable
                  key={tp}
                  onPress={() => {
                    setFilterType(tp);
                    setTablePage(1);
                  }}
                  style={[styles.tblFilterChip, filterType === tp && styles.tblFilterChipActive]}
                >
                  <Text style={[styles.tblFilterTxt, filterType === tp && { color: '#FFFFFF' }]}>
                    {tp === 'all' ? 'All Types' : tp === 'recorded' ? 'Recorded' : 'Live'}
                  </Text>
                </Pressable>
              ))}
              {(['all', 'published', 'scheduled', 'live', 'draft', 'archived'] as const).map((st) => (
                <Pressable
                  key={st}
                  onPress={() => {
                    setFilterStatus(st);
                    setTablePage(1);
                  }}
                  style={[styles.tblFilterChip, filterStatus === st && styles.tblFilterChipPurple]}
                >
                  <Text style={[styles.tblFilterTxt, filterStatus === st && { color: '#FFFFFF' }]}>
                    {st === 'all' ? 'All Status' : st.charAt(0).toUpperCase() + st.slice(1)}
                  </Text>
                </Pressable>
              ))}
              <View style={{ width: 136 }}>
                <WebSelect
                  accessibilityLabel="Filter by Class"
                  value={filterGrade}
                  options={[
                    { label: 'All Classes', value: 'all' },
                    ...Array.from({ length: 12 }, (_, i) => ({ label: `Class ${i + 1}`, value: String(i + 1) })),
                  ]}
                  onChange={(v) => {
                    setFilterGrade(v);
                    setTablePage(1);
                  }}
                />
              </View>
            </View>

            {/* Table Column Header */}
            <View style={styles.tblHeaderRow}>
              <Text style={[styles.tblHdrCell, { width: 20 }]}>#</Text>
              <Text style={[styles.tblHdrCell, { flex: 1, minWidth: 115 }]}>Title</Text>
              <Text style={[styles.tblHdrCell, { width: 34, textAlign: 'center' }]}>Cls</Text>
              <Text style={[styles.tblHdrCell, { width: 68 }]}>Subject</Text>
              <Text style={[styles.tblHdrCell, { width: 66 }]}>Type</Text>
              <Text style={[styles.tblHdrCell, { width: 28, textAlign: 'center' }]}>XP</Text>
              <Text style={[styles.tblHdrCell, { width: 66 }]}>Status</Text>
              <Text style={[styles.tblHdrCell, { width: 120, textAlign: 'center' }]}>Actions</Text>
            </View>

            {/* Table Rows or Empty State inside Table */}
            {pagedClasses.length === 0 ? (
              <View style={styles.tableEmptyRow}>
                <Text style={{ fontSize: 28 }}>🎓</Text>
                <Text style={styles.tableEmptyTitle}>No Classes Found</Text>
                <Text style={styles.tableEmptySub}>
                  {classes.length === 0
                    ? 'Create your first Live or Recorded class using the form on the left.'
                    : 'No classes match your current search or filters.'}
                </Text>
              </View>
            ) : (
              pagedClasses.map((cls, idx) => {
                const rowNum = (safePage - 1) * PAGE_SIZE + idx + 1;
                const thumbUri =
                  resolveAcademyAssetUrl(apiUrl, cls.thumbnail_url) ||
                  getSubjectThumbnailUri(cls.subject, cls.title);
                const statusBadge =
                  cls.status === 'live'
                    ? { bg: '#FEE2E2', col: '#B91C1C', label: 'Live' }
                    : cls.status === 'published'
                    ? { bg: '#DCFCE7', col: '#15803D', label: 'Published' }
                    : cls.status === 'scheduled'
                    ? { bg: '#FEF3C7', col: '#92400E', label: 'Scheduled' }
                    : cls.status === 'completed' || (cls.status as string) === 'ended'
                    ? { bg: '#E0F2FE', col: '#0369A1', label: 'Completed' }
                    : cls.status === 'archived'
                    ? { bg: '#E2E8F0', col: '#475569', label: 'Archived' }
                    : { bg: '#F1F5F9', col: '#334155', label: 'Draft' };

                return (
                  <View key={cls.id} style={styles.tblDataRow}>
                    <Text style={[styles.tblCellTxt, { width: 20, color: '#64748B' }]}>{rowNum}</Text>
                    <View style={{ flex: 1, minWidth: 115, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Image source={{ uri: thumbUri }} style={styles.tblThumbImg} resizeMode="cover" />
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Text numberOfLines={2} style={styles.tblMainTitle}>{cls.title}</Text>
                        <Text numberOfLines={1} style={styles.tblSubMeta}>{cls.board}</Text>
                      </View>
                    </View>
                    <Text style={[styles.tblCellTxt, { width: 34, textAlign: 'center' }]}>{cls.class_level}</Text>
                    <Text numberOfLines={1} style={[styles.tblCellTxt, { width: 68 }]}>{cls.subject}</Text>
                    <View style={{ width: 66 }}>
                      <View
                        style={[
                          styles.typePillBadge,
                          { backgroundColor: cls.class_type === 'live' ? '#FEE2E2' : '#EDE9FE' },
                        ]}
                      >
                        <Text
                          numberOfLines={1}
                          style={{
                            fontSize: 10,
                            fontWeight: '900',
                            color: cls.class_type === 'live' ? '#DC2626' : '#6D28D9',
                          }}
                        >
                          {cls.class_type === 'live' ? '🔴 Live' : '🎬 Rec'}
                        </Text>
                      </View>
                    </View>
                    <Text style={[styles.tblCellTxt, { width: 28, textAlign: 'center', fontWeight: '900' }]}>{cls.required_xp}</Text>
                    <View style={{ width: 66 }}>
                      <View style={[styles.statusPillBadge, { backgroundColor: statusBadge.bg }]}>
                        <Text numberOfLines={1} style={{ fontSize: 10, fontWeight: '900', color: statusBadge.col }}>
                          {statusBadge.label}
                        </Text>
                      </View>
                    </View>
                    <View style={{ width: 120, flexDirection: 'row', justifyContent: 'flex-end', gap: 3 }}>
                      <Pressable
                        accessibilityLabel={`Enrolled ${cls.title}`}
                        onPress={() => {
                          setRosterClass(cls);
                          setRosterPage(1);
                          setRosterSearch('');
                          setRosterStatus('all');
                        }}
                        style={[styles.iconActBtn, { backgroundColor: '#E0F2FE' }]}
                      >
                        <Text style={{ fontSize: 11 }}>👥</Text>
                      </Pressable>
                      <Pressable
                        accessibilityLabel={`Preview ${cls.title}`}
                        onPress={() => openClassPreview(cls)}
                        style={styles.iconActBtn}
                      >
                        <Text style={{ fontSize: 11 }}>👁️</Text>
                      </Pressable>
                      <Pressable
                        accessibilityLabel={`Edit ${cls.title}`}
                        onPress={() => handleLoadEdit(cls)}
                        style={styles.iconActBtn}
                      >
                        <Text style={{ fontSize: 11 }}>✏️</Text>
                      </Pressable>
                      <Pressable
                        accessibilityLabel={cls.is_published ? `Unpublish ${cls.title}` : `Publish ${cls.title}`}
                        onPress={() => handleClassAction(cls, cls.is_published ? 'unpublish' : 'publish')}
                        style={[styles.iconActBtn, { backgroundColor: cls.is_published ? '#FEF3C7' : '#DCFCE7' }]}
                      >
                        <Text style={{ fontSize: 11 }}>{cls.is_published ? '⏸' : '🚀'}</Text>
                      </Pressable>
                      {cls.class_type === 'live' && cls.status !== 'cancelled' ? (
                        <Pressable
                          accessibilityLabel={`Start Live ${cls.title}`}
                          onPress={() => handleClassAction(cls, cls.status === 'live' ? 'end-live' : 'start-live')}
                          style={[styles.iconActBtn, { backgroundColor: cls.status === 'live' ? '#0F172A' : '#FEE2E2' }]}
                        >
                          <Text style={{ fontSize: 11 }}>{cls.status === 'live' ? '⏹' : '📡'}</Text>
                        </Pressable>
                      ) : null}
                      <Pressable
                        accessibilityLabel={`Archive ${cls.title}`}
                        onPress={() => handleClassAction(cls, 'archive')}
                        style={[styles.iconActBtn, { backgroundColor: '#FEF2F2' }]}
                      >
                        <Text style={{ fontSize: 11 }}>🗄️</Text>
                      </Pressable>
                    </View>
                  </View>
                );
              })
            )}

            {/* Pagination Footer matching Reference Image */}
            <View style={styles.paginationFooter}>
              <Text style={styles.pageCountTxt}>
                {filteredClasses.length === 0
                  ? 'Showing 0 of 0 classes'
                  : `Showing ${(safePage - 1) * PAGE_SIZE + 1} - ${Math.min(
                      safePage * PAGE_SIZE,
                      filteredClasses.length,
                    )} of ${filteredClasses.length} classes`}
              </Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Pressable
                  disabled={safePage <= 1}
                  onPress={() => setTablePage((p) => Math.max(1, p - 1))}
                  style={[styles.pageNumBtn, safePage <= 1 && { opacity: 0.4 }]}
                >
                  <Text style={styles.pageNumTxt}>‹</Text>
                </Pressable>
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                  <Pressable
                    key={p}
                    onPress={() => setTablePage(p)}
                    style={[styles.pageNumBtn, safePage === p && styles.pageNumBtnActive]}
                  >
                    <Text style={[styles.pageNumTxt, safePage === p && { color: '#FFFFFF' }]}>{p}</Text>
                  </Pressable>
                ))}
                <Pressable
                  disabled={safePage >= totalPages}
                  onPress={() => setTablePage((p) => Math.min(totalPages, p + 1))}
                  style={[styles.pageNumBtn, safePage >= totalPages && { opacity: 0.4 }]}
                >
                  <Text style={styles.pageNumTxt}>›</Text>
                </Pressable>
              </View>
            </View>
          </View>
        </View>
      ) : null}

      {/* DEDICATED CLASS DETAILS + ENROLLED STUDENTS PANEL (BESIDE DETAILS ON DESKTOP / RESPONSIVE ON MOBILE) */}
      {subTab === 'classes' && rosterClass ? (
        <View style={[styles.twoColGrid, !isTwoColDesktop && { flexDirection: 'column' }]}>
          {/* Left: Selected Class Summary & CSV Report Export */}
          <View style={[styles.leftFormCard, !isTwoColDesktop && { width: '100%' }]}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={styles.formHeading}>🎬 Selected Class Overview</Text>
              <Pressable onPress={() => setRosterClass(null)}>
                <Text style={{ fontSize: 16, fontWeight: '900', color: '#64748B' }}>✕</Text>
              </Pressable>
            </View>
            <Text style={{ fontSize: 16, fontWeight: '900', color: '#0F172A' }}>{rosterClass.title}</Text>
            <Text style={{ fontSize: 13, fontWeight: '700', color: '#475569' }}>
              Class {rosterClass.class_level} • {rosterClass.board} • {rosterClass.subject} • {rosterClass.chapter} ({rosterClass.topic})
            </Text>
            <Text style={{ fontSize: 12.5, fontWeight: '700', color: '#15803D' }}>
              Teacher: {rosterClass.teacher_name} • Duration: {rosterClass.duration_minutes} mins • Required: {rosterClass.required_xp} XP • Reward: {rosterClass.reward_xp} XP
            </Text>

            {rosterData ? (
              <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
                <View style={[styles.kpiCard, { flex: 1, backgroundColor: '#EEF2FF', borderColor: '#C7D2FE' }]}>
                  <Text style={styles.kpiNum}>{rosterData.summary.total_enrolled}</Text>
                  <Text style={styles.kpiLbl}>Total Enrolled</Text>
                </View>
                <View style={[styles.kpiCard, { flex: 1, backgroundColor: '#FEF3C7', borderColor: '#FDE68A' }]}>
                  <Text style={styles.kpiNum}>{rosterData.summary.currently_watching}</Text>
                  <Text style={styles.kpiLbl}>Watching</Text>
                </View>
                <View style={[styles.kpiCard, { flex: 1, backgroundColor: '#DCFCE7', borderColor: '#BBF7D0' }]}>
                  <Text style={styles.kpiNum}>{rosterData.summary.completed_count}</Text>
                  <Text style={styles.kpiLbl}>Completed</Text>
                </View>
              </View>
            ) : null}

            <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
              <Pressable onPress={() => void handleExportCsvReport(rosterClass)} style={styles.btnPublish}>
                <Text style={styles.btnPublishTxt}>⬇ Export CSV Report</Text>
              </Pressable>
              <Pressable onPress={() => void loadClassRoster(rosterClass, rosterSearch, rosterStatus, rosterPage)} style={styles.btnClear}>
                <Text style={styles.btnClearTxt}>↻ Refresh Roster</Text>
              </Pressable>
            </View>
          </View>

          {/* Right: Enrolled Students Table with Search, Filter, Pagination & Learning History */}
          <View style={[styles.rightTableCard, !isTwoColDesktop && { width: '100%' }]}>
            <View style={styles.tableTopHeader}>
              <Text style={styles.tableTitle}>👥 Enrolled Students ({rosterData?.total ?? 0})</Text>
              <View style={styles.tableSearchBox}>
                <Text style={{ fontSize: 13 }}>🔍</Text>
                <TextInput
                  value={rosterSearch}
                  onChangeText={(txt) => {
                    setRosterSearch(txt);
                    setRosterPage(1);
                  }}
                  placeholder="Search student name or ID..."
                  placeholderTextColor="#94A3B8"
                  style={styles.tableSearchInput}
                />
              </View>
            </View>
            <View style={styles.tableFiltersBar}>
              {(['all', 'completed', 'watching', 'not_started'] as const).map((st) => (
                <Pressable
                  key={st}
                  onPress={() => {
                    setRosterStatus(st);
                    setRosterPage(1);
                  }}
                  style={[styles.tblFilterChip, rosterStatus === st && styles.tblFilterChipActive]}
                >
                  <Text style={[styles.tblFilterTxt, rosterStatus === st && { color: '#FFFFFF' }]}>
                    {st === 'all' ? 'All' : st === 'not_started' ? 'Not Started' : st.charAt(0).toUpperCase() + st.slice(1)}
                  </Text>
                </Pressable>
              ))}
            </View>

            {rosterLoading ? <ActivityIndicator size="small" color="#16A34A" /> : null}
            {(rosterData?.students || []).length === 0 ? (
              <Text style={{ color: '#64748B', fontSize: 13, paddingVertical: 14 }}>
                No enrolled students match this filter yet.
              </Text>
            ) : (
              <View style={{ gap: 8 }}>
                {(rosterData?.students || []).map((stRow) => (
                  <View key={stRow.student_id} style={[styles.subItemRow, { flexDirection: 'column', alignItems: 'stretch', gap: 4 }]}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                      <Text style={{ fontSize: 13.5, fontWeight: '900', color: '#0F172A' }}>
                        #{stRow.student_id} • {stRow.student_name} (Class {stRow.class_level} • {stRow.board})
                      </Text>
                      <Pressable onPress={() => void handleOpenStudentHistory(stRow.student_id)} style={styles.tinyBlueBtn}>
                        <Text style={styles.tinyBtnTxt}>📜 History</Text>
                      </Pressable>
                    </View>
                    <Text style={{ fontSize: 12, color: '#334155', fontWeight: '700' }}>
                      Enrolled: {new Date(stRow.enrolled_at).toLocaleString()} • Paid: {stRow.xp_paid} XP • Progress: {stRow.watch_progress_percent}% ({stRow.watch_duration_sec}s) • Status: {stRow.completion_status.toUpperCase()}
                    </Text>
                    <Text style={{ fontSize: 11.5, color: '#64748B', fontWeight: '600' }}>
                      First Access: {stRow.first_accessed_at ? new Date(stRow.first_accessed_at).toLocaleString() : '—'} • Last Access: {stRow.last_accessed_at ? new Date(stRow.last_accessed_at).toLocaleString() : '—'} • Reward XP: {stRow.reward_xp_status} ({stRow.reward_xp_awarded} XP) • HW: {stRow.homework_status} • Quiz: {stRow.quiz_status}
                    </Text>
                  </View>
                ))}
              </View>
            )}
          </View>
        </View>
      ) : null}

      {/* TAB 2: LIVE CLASSROOM HOST */}
      {subTab === 'live_host' ? (
        <View style={styles.leftFormCard}>
          <Text style={styles.formHeading}>📡 Live Classroom Teacher Host & Doubt Moderation</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {classes
              .filter((c) => c.class_type === 'live' && c.status !== 'cancelled')
              .map((c) => (
                <Pressable
                  key={c.id}
                  onPress={() => setHostClass(c)}
                  style={[styles.tblFilterChip, hostClass?.id === c.id && styles.tblFilterChipActive]}
                >
                  <Text style={[styles.tblFilterTxt, hostClass?.id === c.id && { color: '#FFFFFF' }]}>
                    {c.status === 'live' ? '🔴 ' : ''}
                    {c.title}
                  </Text>
                </Pressable>
              ))}
          </ScrollView>

          {!hostClass ? (
            <Text style={{ color: '#64748B', fontSize: 13 }}>
              Create a Live Class on the Classes & Videos tab and click its Live Host button to start broadcasting.
            </Text>
          ) : (
            <View style={{ gap: 12 }}>
              <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
                {hostClass.status !== 'live' ? (
                  <Pressable
                    onPress={() => handleClassAction(hostClass, 'start-live')}
                    style={[styles.btnPublish, { backgroundColor: '#DC2626' }]}
                  >
                    <Text style={styles.btnPublishTxt}>🔴 Go LIVE Now</Text>
                  </Pressable>
                ) : (
                  <Pressable
                    onPress={() => handleClassAction(hostClass, 'end-live')}
                    style={[styles.btnPublish, { backgroundColor: '#0F172A' }]}
                  >
                    <Text style={styles.btnPublishTxt}>⏹ End Live Class</Text>
                  </Pressable>
                )}
              </View>

              <DinoAcademyLiveRoom
                apiUrl={apiUrl}
                classId={hostClass.id}
                classTitle={hostClass.title}
                teacherName={hostClass.teacher_name}
                token={adminToken}
                role="teacher"
                classStatus={hostClass.status}
                onDoubtsRefresh={loadHostDoubts}
              />

              {/* LIVE PARTICIPANTS & ATTENDANCE PANEL */}
              {liveAttendance ? (
                <View style={{ gap: 8, marginTop: 6, backgroundColor: '#F8FAFC', borderRadius: 14, padding: 12, borderWidth: 1, borderColor: '#E2E8F0' }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                    <Text style={styles.formHeading}>
                      👥 Live Participants & Attendance ({liveAttendance.live_participant_count} online / {liveAttendance.total_enrolled} enrolled)
                    </Text>
                    <Pressable onPress={() => void loadHostDoubts()} style={styles.btnClear}>
                      <Text style={styles.btnClearTxt}>↻ Refresh Attendance</Text>
                    </Pressable>
                  </View>
                  {liveAttendance.participants.length === 0 ? (
                    <Text style={{ fontSize: 12.5, color: '#64748B' }}>No students enrolled in this live session yet.</Text>
                  ) : (
                    liveAttendance.participants.map((p) => (
                      <View key={p.student_id} style={styles.subItemRow}>
                        <View style={{ flex: 1, gap: 2 }}>
                          <Text style={{ fontSize: 13, fontWeight: '900', color: '#0F172A' }}>
                            {p.student_name} (Class {p.class_level}) • {p.joined_status ? '🟢 LIVE' : p.attendance_status.toUpperCase()}
                          </Text>
                          <Text style={{ fontSize: 11.5, color: '#475569', fontWeight: '700' }}>
                            Enrolled: {p.enrollment_status} • Joined: {p.joined_at ? new Date(p.joined_at).toLocaleTimeString() : '—'} • Left: {p.left_at ? new Date(p.left_at).toLocaleTimeString() : '—'} • Rejoins: {p.rejoin_count} • Connected: {p.connected_seconds}s ({p.attendance_percent}%)
                          </Text>
                        </View>
                      </View>
                    ))
                  )}
                </View>
              ) : null}

              <View style={{ gap: 8, marginTop: 6 }}>
                <Text style={styles.formHeading}>💬 Moderated Student Doubts ({liveDoubts.length})</Text>
                {liveDoubts.map((d) => (
                  <View key={d.id} style={styles.subItemRow}>
                    <View style={{ flex: 1, gap: 4 }}>
                      <Text style={{ fontWeight: '900', fontSize: 13 }}>
                        {d.student_name} • ({d.status})
                      </Text>
                      <Text style={{ fontSize: 13, color: '#0F172A' }}>{d.question_text}</Text>
                      <TextInput
                        value={replyById[d.id] ?? d.teacher_reply ?? ''}
                        onChangeText={(txt) => setReplyById((p) => ({ ...p, [d.id]: txt }))}
                        placeholder="Type teacher reply..."
                        style={styles.input}
                      />
                    </View>
                    <View style={{ gap: 6 }}>
                      <Pressable onPress={() => moderateDoubt(d.id, 'approved')} style={styles.tinyBlueBtn}>
                        <Text style={styles.tinyBtnTxt}>Approve</Text>
                      </Pressable>
                      <Pressable onPress={() => moderateDoubt(d.id, 'answered')} style={styles.btnPublish}>
                        <Text style={styles.btnPublishTxt}>Reply</Text>
                      </Pressable>
                    </View>
                  </View>
                ))}
              </View>
            </View>
          )}
        </View>
      ) : null}

      {/* TAB 3: HOMEWORK & QUIZZES */}
      {subTab === 'tasks' ? (
        <View style={[styles.twoColGrid, !isTwoColDesktop && { flexDirection: 'column' }]}>
          <View style={[styles.leftFormCard, !isTwoColDesktop && { width: '100%' }]}>
            <Text style={styles.formHeading}>➕ Create Homework or Interactive Quiz</Text>
            <View style={styles.typeToggleRow}>
              {(['homework', 'quiz'] as const).map((k) => (
                <Pressable
                  key={k}
                  onPress={() => setTKind(k)}
                  style={[styles.typeToggleBtn, tKind === k && styles.typeToggleBtnActive]}
                >
                  <Text style={[styles.typeToggleTxt, tKind === k && { color: '#FFFFFF' }]}>
                    {k === 'homework' ? '📝 Homework' : '🎮 Interactive Quiz'}
                  </Text>
                </Pressable>
              ))}
            </View>
            <View style={styles.fieldGridRow}>
              <View style={styles.fieldCol}>
                <Text style={styles.fieldLabel}>Title *</Text>
                <TextInput value={tTitle} onChangeText={setTTitle} placeholder="e.g. English Tenses Quiz" style={styles.input} />
              </View>
              <View style={styles.fieldCol}>
                <Text style={styles.fieldLabel}>Class</Text>
                <TextInput value={tLevel} onChangeText={setTLevel} keyboardType="numeric" style={styles.input} />
              </View>
              <View style={styles.fieldCol}>
                <Text style={styles.fieldLabel}>Subject</Text>
                <TextInput value={tSubject} onChangeText={setTSubject} style={styles.input} />
              </View>
            </View>
            <View style={styles.fieldGridRow}>
              <View style={styles.fieldCol}>
                <Text style={styles.fieldLabel}>Chapter</Text>
                <TextInput value={tChapter} onChangeText={setTChapter} style={styles.input} />
              </View>
              <View style={styles.fieldCol}>
                <Text style={styles.fieldLabel}>Max Marks</Text>
                <TextInput value={tMaxMarks} onChangeText={setTMaxMarks} keyboardType="numeric" style={styles.input} />
              </View>
              <View style={styles.fieldCol}>
                <Text style={styles.fieldLabel}>XP Reward</Text>
                <TextInput value={tXpReward} onChangeText={setTXpReward} keyboardType="numeric" style={styles.input} />
              </View>
            </View>
            <TextInput value={tInst} onChangeText={setTInst} placeholder="Instructions..." style={styles.input} />

            {tKind === 'quiz' ? (
              <View style={{ gap: 8, backgroundColor: '#F8FAFC', padding: 10, borderRadius: 12 }}>
                <Text style={{ fontWeight: '900', fontSize: 13 }}>Quiz Questions ({tQuestions.length})</Text>
                {tQuestions.map((q, idx) => (
                  <View key={idx} style={{ gap: 6, borderBottomWidth: 1, borderBottomColor: '#E2E8F0', paddingBottom: 8 }}>
                    <TextInput
                      value={q.question_en}
                      onChangeText={(txt) =>
                        setTQuestions((prev) => prev.map((it, i) => (i === idx ? { ...it, question_en: txt } : it)))
                      }
                      placeholder={`Question ${idx + 1} prompt`}
                      style={styles.input}
                    />
                    <View style={styles.fieldGridRow}>
                      {q.options_en.map((opt, oIdx) => (
                        <TextInput
                          key={oIdx}
                          value={opt}
                          onChangeText={(txt) =>
                            setTQuestions((prev) =>
                              prev.map((it, i) =>
                                i === idx
                                  ? { ...it, options_en: it.options_en.map((o, j) => (j === oIdx ? txt : o)) }
                                  : it,
                              ),
                            )
                          }
                          placeholder={`Option ${String.fromCharCode(65 + oIdx)}`}
                          style={[styles.input, { flex: 1, minWidth: 90 }]}
                        />
                      ))}
                      <TextInput
                        value={String((q.correct_index ?? 0) + 1)}
                        onChangeText={(txt) =>
                          setTQuestions((prev) =>
                            prev.map((it, i) =>
                              i === idx ? { ...it, correct_index: Math.max(0, (Number(txt) || 1) - 1) } : it,
                            ),
                          )
                        }
                        placeholder="Correct # (1-4)"
                        style={[styles.input, { width: 88 }]}
                      />
                    </View>
                  </View>
                ))}
                <Pressable
                  onPress={() =>
                    setTQuestions((prev) => [
                      ...prev,
                      {
                        question_order: prev.length + 1,
                        question_type: 'mcq',
                        question_en: '',
                        options_en: ['', '', '', ''],
                        correct_index: 0,
                        marks: 5,
                      },
                    ])
                  }
                  style={styles.tinyBlueBtn}
                >
                  <Text style={styles.tinyBtnTxt}>+ Add Question</Text>
                </Pressable>
              </View>
            ) : null}

            <Pressable onPress={handleCreateAssignment} disabled={savingTask} style={styles.btnPublish}>
              <Text style={styles.btnPublishTxt}>
                {savingTask ? 'Publishing...' : `Publish ${tKind === 'quiz' ? 'Quiz' : 'Homework'}`}
              </Text>
            </Pressable>
          </View>

          <View style={[styles.rightTableCard, !isTwoColDesktop && { width: '100%' }]}>
            <Text style={styles.tableTitle}>
              📥 Assignments ({assignments.length}) & Student Submissions ({submissions.length})
            </Text>
            {submissions.length === 0 ? (
              <Text style={{ color: '#64748B', fontSize: 13 }}>No student submissions received yet.</Text>
            ) : (
              submissions.map((s) => (
                <View key={s.id} style={styles.subItemRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontWeight: '900', fontSize: 13.5, color: '#0F172A' }}>
                      {s.student_name} (Class {s.class_level}) — {s.assignment_title}
                    </Text>
                    <Text style={{ fontSize: 12, color: '#475569' }}>
                      Status: {s.status.toUpperCase()} • Marks: {s.teacher_marks ?? s.auto_score ?? '-'} / {s.max_marks}
                    </Text>
                  </View>
                  <Pressable
                    onPress={() => {
                      setGradeTarget(s);
                      setGradeMarks(String(s.teacher_marks ?? s.auto_score ?? s.max_marks));
                      setGradeFeedback(s.teacher_feedback || '');
                    }}
                    style={[styles.btnPreview, { paddingHorizontal: 12, paddingVertical: 6 }]}
                  >
                    <Text style={styles.btnPreviewTxt}>Grade / Feedback</Text>
                  </Pressable>
                </View>
              ))
            )}
          </View>
        </View>
      ) : null}

      {/* TAB 4: ENROLLMENTS, CLASS ANALYTICS & XP */}
      {subTab === 'enrollments' ? (
        <View style={{ gap: 14 }}>
          <View style={styles.rightTableCard}>
            <Text style={styles.tableTitle}>📊 Class Analytics & Attendance Overview ({analyticsRows.length})</Text>
            {analyticsRows.length === 0 ? (
              <Text style={{ color: '#64748B', fontSize: 13 }}>Create classes to see per-class analytics.</Text>
            ) : (
              analyticsRows.map((ar) => (
                <View key={ar.class_id} style={styles.subItemRow}>
                  <Text style={{ flex: 1, fontSize: 13, fontWeight: '800', color: '#0F172A' }}>
                    {ar.title} (Class {ar.class_level} • {ar.board} • {ar.class_type}) — Enrolled: {ar.enrolled_count} • Completed: {ar.completed_count} • Avg Watch: {ar.avg_progress_percent}% • Live Attendance: {ar.attendance_count} • XP Spent: {ar.xp_spent}
                  </Text>
                </View>
              ))
            )}
          </View>

          <View style={[styles.twoColGrid, !isTwoColDesktop && { flexDirection: 'column' }]}>
            <View style={[styles.rightTableCard, { flex: 1 }]}>
              <Text style={styles.tableTitle}>🎓 Student Enrollments & Viewing Progress ({enrollments.length})</Text>
              {enrollments.length === 0 ? (
                <Text style={{ color: '#64748B', fontSize: 13 }}>No enrollments yet.</Text>
              ) : (
                enrollments.map((e) => (
                  <View key={e.entitlement_id} style={styles.subItemRow}>
                    <Text style={{ flex: 1, fontSize: 13, fontWeight: '700', color: '#0F172A' }}>
                      {e.student_name} (Class {e.class_level}) → {e.class_title} ({e.class_type}) • Paid {e.xp_paid} XP •{' '}
                      {e.watch_progress_percent}% watched
                    </Text>
                    <Pressable onPress={() => void handleOpenStudentHistory(e.student_id)} style={styles.tinyBlueBtn}>
                      <Text style={styles.tinyBtnTxt}>History</Text>
                    </Pressable>
                  </View>
                ))
              )}
            </View>
            <View style={[styles.rightTableCard, { flex: 1 }]}>
              <Text style={styles.tableTitle}>⭐ Recent XP Transactions</Text>
              {(overview?.recent_xp_transactions || []).length === 0 ? (
                <Text style={{ color: '#64748B', fontSize: 13 }}>No XP transactions recorded yet.</Text>
              ) : (
                (overview?.recent_xp_transactions || []).map((tx) => (
                  <View key={tx.id} style={styles.subItemRow}>
                    <Text style={{ fontSize: 12.5, fontWeight: '700', color: '#0F172A' }}>
                      {tx.student_name} • {tx.tx_type.toUpperCase()} ({tx.amount > 0 ? `+${tx.amount}` : tx.amount} XP) —{' '}
                      {tx.description}
                    </Text>
                  </View>
                ))
              )}
            </View>
          </View>
        </View>
      ) : null}

      {/* STUDENT-WISE ACADEMY HISTORY MODAL */}
      <Modal
        visible={Boolean(historyModal)}
        transparent
        animationType="none"
        onRequestClose={() => setHistoryModal(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { maxWidth: 640 }]}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={styles.formHeading}>
                📜 Student Academy History — {historyModal?.student?.full_name} (Class {historyModal?.student?.class_level})
              </Text>
              <Pressable onPress={() => setHistoryModal(null)}>
                <Text style={{ fontSize: 18, fontWeight: '900' }}>✕</Text>
              </Pressable>
            </View>
            <ScrollView style={{ maxHeight: 360 }} contentContainerStyle={{ gap: 8 }}>
              {(historyModal?.classes || []).map((c: any) => (
                <View key={c.class_id} style={styles.subItemRow}>
                  <Text style={{ fontSize: 12.5, fontWeight: '700', color: '#0F172A' }}>
                    {c.title} ({c.class_type}) • Paid {c.xp_paid} XP • Watch: {c.watch_progress_percent}% • {c.completed ? 'Completed' : c.status} • Live Mins: {c.attended_minutes}
                  </Text>
                </View>
              ))}
              {(historyModal?.xp_transactions || []).map((t: any) => (
                <View key={t.id} style={styles.subItemRow}>
                  <Text style={{ fontSize: 12, color: '#334155' }}>
                    [{t.tx_type.toUpperCase()}] {t.amount > 0 ? `+${t.amount}` : t.amount} XP — {t.description}
                  </Text>
                </View>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* EXPLICIT PUBLISH CONFIRMATION MODAL */}
      <Modal
        visible={confirmPublishModal}
        transparent
        animationType="none"
        onRequestClose={() => setConfirmPublishModal(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.formHeading}>🚀 Confirm Publish Class</Text>
            <Text style={{ fontSize: 13.5, color: '#334155', lineHeight: 20 }}>
              Publish <Text style={{ fontWeight: '900' }}>{cTitle}</Text> for{' '}
              <Text style={{ fontWeight: '900' }}>Class {cLevel} ({cBoard})</Text> at{' '}
              <Text style={{ fontWeight: '900' }}>{cReqXp} XP</Text>? Eligible students will immediately see this lesson.
            </Text>
            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 6 }}>
              <Pressable onPress={() => setConfirmPublishModal(false)} style={styles.btnClear}>
                <Text style={styles.btnClearTxt}>Cancel</Text>
              </Pressable>
              <Pressable onPress={() => submitClass(true)} disabled={savingClass} style={styles.btnPublish}>
                <Text style={styles.btnPublishTxt}>{savingClass ? 'Publishing...' : 'Confirm & Publish'}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* CLASS & VIDEO PREVIEW MODAL */}
      <Modal
        visible={Boolean(previewClassModal)}
        transparent
        animationType="none"
        onRequestClose={() => setPreviewClassModal(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { maxWidth: 660 }]}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={styles.formHeading}>👁️ Class Preview — {previewClassModal?.title}</Text>
              <Pressable onPress={() => setPreviewClassModal(null)}>
                <Text style={{ fontSize: 18, fontWeight: '900' }}>✕</Text>
              </Pressable>
            </View>
            {previewClassModal ? (
              <View style={{ gap: 10 }}>
                <Text style={{ fontSize: 12.5, fontWeight: '800', color: '#475569' }}>
                  Class {previewClassModal.classLevel} • {previewClassModal.board} • {previewClassModal.subject} •{' '}
                  {previewClassModal.chapter} ({previewClassModal.topic}) • 🕒 {previewClassModal.durationMinutes} mins • ⭐{' '}
                  {previewClassModal.requiredXp} XP
                </Text>
                {previewClassModal.videoStreamUrl && Platform.OS === 'web' ? (
                  <video
                    src={previewClassModal.videoStreamUrl}
                    controls
                    autoPlay
                    style={{ width: '100%', maxHeight: 320, borderRadius: 12, backgroundColor: '#000' }}
                  />
                ) : (
                  <Image
                    source={{ uri: previewClassModal.thumbUri }}
                    style={{ width: '100%', height: 220, borderRadius: 12 }}
                    resizeMode="cover"
                  />
                )}
                {previewClassModal.description ? (
                  <Text style={{ fontSize: 13, color: '#334155' }}>{previewClassModal.description}</Text>
                ) : null}
              </View>
            ) : null}
          </View>
        </View>
      </Modal>

      {/* ADMIN GRADE MODAL */}
      <Modal visible={Boolean(gradeTarget)} transparent animationType="none" onRequestClose={() => setGradeTarget(null)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.formHeading}>
              Grade: {gradeTarget?.student_name} — {gradeTarget?.assignment_title}
            </Text>
            <TextInput value={gradeMarks} onChangeText={setGradeMarks} placeholder="Marks" keyboardType="numeric" style={styles.input} />
            <TextInput
              value={gradeFeedback}
              onChangeText={setGradeFeedback}
              placeholder="Teacher Feedback..."
              multiline
              style={[styles.input, { minHeight: 70 }]}
            />
            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 8 }}>
              <Pressable onPress={() => setGradeTarget(null)} style={styles.btnClear}>
                <Text style={styles.btnClearTxt}>Cancel</Text>
              </Pressable>
              <Pressable onPress={submitGrade} disabled={gradeBusy} style={styles.btnPublish}>
                <Text style={styles.btnPublishTxt}>Save Grade & Award XP</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  kpiRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  kpiCard: {
    flex: 1,
    minWidth: 168,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1.5,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  kpiIconCircle: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiNum: { fontSize: 22, fontWeight: '900', color: '#0F172A', lineHeight: 26 },
  kpiLbl: { fontSize: 12, fontWeight: '700', color: '#475569' },
  tabsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  navTabPill: {
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
  },
  navTabPillActive: {
    backgroundColor: '#16A34A',
    borderColor: '#15803D',
  },
  navTabTxt: { fontSize: 13, fontWeight: '800', color: '#334155' },
  navTabTxtActive: { color: '#FFFFFF' },
  noticeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderWidth: 1.5,
  },
  twoColGrid: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 14,
  },
  leftFormCard: {
    flex: 0.96,
    minWidth: 0,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 13,
    gap: 9,
    borderWidth: 1.5,
    borderColor: '#BBF7D0',
  },
  rightTableCard: {
    flex: 1.24,
    minWidth: 0,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 13,
    gap: 9,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
  },
  formHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  formHeading: { fontSize: 15, fontWeight: '900', color: '#065F46' },
  cancelEditPill: { backgroundColor: '#FEE2E2', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  typeToggleRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  typeToggleBtn: {
    backgroundColor: '#F8FAFC',
    borderRadius: 999,
    paddingHorizontal: 13,
    paddingVertical: 6,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
  },
  typeToggleBtnActive: {
    backgroundColor: '#16A34A',
    borderColor: '#15803D',
  },
  typeToggleTxt: { fontSize: 12, fontWeight: '900', color: '#334155' },
  fieldGridRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  fieldCol: { flex: 1, minWidth: 102, gap: 3 },
  fieldLabel: { fontSize: 11.5, fontWeight: '800', color: '#1E293B' },
  reqStar: { color: '#DC2626' },
  labelWithAdd: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  addTinyLink: { fontSize: 11, fontWeight: '900', color: '#16A34A' },
  input: {
    height: 36,
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    fontSize: 12.5,
    fontWeight: '600',
    color: '#0F172A',
  },
  iconInputWrap: {
    height: 36,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    paddingHorizontal: 8,
    gap: 6,
  },
  inputLeadIcon: { fontSize: 13 },
  innerInput: { flex: 1, fontSize: 12.5, fontWeight: '700', color: '#0F172A', paddingVertical: 2 },
  inlineAdderBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#F0FDF4',
    borderRadius: 12,
    padding: 8,
    borderWidth: 1,
    borderColor: '#86EFAC',
  },
  adderSaveBtn: { backgroundColor: '#16A34A', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 7 },
  uploadCardsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 2 },
  uploadBoxCard: {
    flex: 1,
    minWidth: 108,
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 7,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    gap: 4,
    alignItems: 'center',
  },
  uploadCardTop: { width: '100%', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  uploadCardTitle: { fontSize: 11, fontWeight: '900', color: '#0F172A', flex: 1 },
  greenCheckBadge: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#16A34A',
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '900',
    textAlign: 'center',
    lineHeight: 18,
    overflow: 'hidden',
  },
  thumbPreviewImg: { width: '100%', height: 64, borderRadius: 10, backgroundColor: '#E2E8F0' },
  iconPreviewWell: {
    width: '100%',
    height: 64,
    borderRadius: 10,
    backgroundColor: '#E0E7FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  progTrack: { width: '100%', height: 5, backgroundColor: '#CBD5E1', borderRadius: 999, overflow: 'hidden' },
  progFill: { height: '100%', backgroundColor: '#16A34A', borderRadius: 999 },
  fileMetaTxt: { fontSize: 11, fontWeight: '800', color: '#0F172A', textAlign: 'center' },
  fileSizeSub: { fontSize: 10, fontWeight: '600', color: '#64748B', textAlign: 'center' },
  uploadActionsRow: { flexDirection: 'row', gap: 6, marginTop: 2 },
  tinyBlueBtn: { backgroundColor: '#2563EB', borderRadius: 7, paddingHorizontal: 10, paddingVertical: 4 },
  tinyBtnTxt: { color: '#FFFFFF', fontSize: 11, fontWeight: '900' },
  tinyRedBtn: { backgroundColor: '#FEE2E2', borderRadius: 7, paddingHorizontal: 7, paddingVertical: 4 },
  tinyRedTxt: { color: '#DC2626', fontSize: 11, fontWeight: '900' },
  formFooterBtns: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    justifyContent: 'space-between',
    marginTop: 2,
  },
  btnClear: {
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    paddingHorizontal: 9,
    paddingVertical: 8,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
  },
  btnClearTxt: { color: '#334155', fontSize: 11.5, fontWeight: '800' },
  btnDraft: {
    backgroundColor: '#EFF6FF',
    borderRadius: 10,
    paddingHorizontal: 9,
    paddingVertical: 8,
    borderWidth: 1.5,
    borderColor: '#93C5FD',
  },
  btnDraftTxt: { color: '#1D4ED8', fontSize: 11.5, fontWeight: '800' },
  btnPreview: {
    backgroundColor: '#EDE9FE',
    borderRadius: 10,
    paddingHorizontal: 9,
    paddingVertical: 8,
    borderWidth: 1.5,
    borderColor: '#C4B5FD',
  },
  btnPreviewTxt: { color: '#5B21B6', fontSize: 11.5, fontWeight: '800' },
  btnPublish: {
    backgroundColor: '#16A34A',
    borderRadius: 10,
    paddingHorizontal: 11,
    paddingVertical: 8,
  },
  btnPublishTxt: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '900' },
  tableTopHeader: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  tableIconBadge: {
    width: 30,
    height: 30,
    borderRadius: 9,
    backgroundColor: '#7C3AED',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tableTitle: { fontSize: 15.5, fontWeight: '900', color: '#0F172A' },
  tableSearchBox: {
    flex: 1,
    minWidth: 190,
    maxWidth: 260,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 999,
    paddingHorizontal: 12,
    height: 34,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    gap: 6,
  },
  tableSearchInput: { flex: 1, fontSize: 12, color: '#0F172A', fontWeight: '600' },
  tableFiltersBar: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' },
  tblFilterChip: { backgroundColor: '#F1F5F9', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },
  tblFilterChipActive: { backgroundColor: '#16A34A' },
  tblFilterChipPurple: { backgroundColor: '#7C3AED' },
  tblFilterTxt: { fontSize: 11, fontWeight: '800', color: '#334155' },
  tblHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    paddingHorizontal: 6,
    paddingVertical: 7,
    borderBottomWidth: 1.5,
    borderBottomColor: '#E2E8F0',
    gap: 4,
  },
  tblHdrCell: { fontSize: 11, fontWeight: '900', color: '#475569' },
  tblDataRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 6,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    gap: 4,
  },
  tblCellTxt: { fontSize: 11.5, fontWeight: '700', color: '#1E293B' },
  tblThumbImg: { width: 34, height: 24, borderRadius: 5, backgroundColor: '#E2E8F0', flexShrink: 0 },
  tblMainTitle: { fontSize: 11.5, fontWeight: '800', color: '#0F172A' },
  tblSubMeta: { fontSize: 10, fontWeight: '600', color: '#64748B' },
  typePillBadge: { borderRadius: 999, paddingHorizontal: 6, paddingVertical: 2, alignSelf: 'flex-start' },
  statusPillBadge: { borderRadius: 999, paddingHorizontal: 6, paddingVertical: 2, alignSelf: 'flex-start' },
  iconActBtn: {
    width: 21,
    height: 21,
    borderRadius: 6,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tableEmptyRow: {
    paddingVertical: 36,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
  },
  tableEmptyTitle: { fontSize: 14.5, fontWeight: '900', color: '#0F172A' },
  tableEmptySub: { fontSize: 12, color: '#64748B', textAlign: 'center', maxWidth: 320 },
  paginationFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 6,
    flexWrap: 'wrap',
    gap: 8,
  },
  pageCountTxt: { fontSize: 12, fontWeight: '700', color: '#64748B' },
  pageNumBtn: {
    minWidth: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  pageNumBtnActive: { backgroundColor: '#16A34A' },
  pageNumTxt: { fontSize: 12, fontWeight: '900', color: '#334155' },
  subItemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.58)', alignItems: 'center', justifyContent: 'center', padding: 16 },
  modalCard: { width: '100%', maxWidth: 460, backgroundColor: '#FFFFFF', borderRadius: 18, padding: 18, gap: 10 },
});
