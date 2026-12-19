import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { ComponentRef } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useResponsive } from '../hooks/useResponsive';
import { useLanguage } from '../theme/LanguageContext';
import { useStudentAuth } from '../theme/StudentAuthContext';
import { colors, radii, spacing, typography } from '../theme/tokens';
import { fetchAuthenticatedPdfBlobUrl, revokeBlobUrl } from '../utils/pdfDownload';
import { DinoBadge } from './DinoBadge';
import { DinoButton } from './DinoButton';
import { DinoCard } from './DinoCard';
import { DinoHeader } from './DinoHeader';
import { DinoScreenContainer } from './DinoScreenContainer';
import {
  DiagramSpec,
  DinoStickyNoteCard,
  ExamQAItem,
  FormulaItem,
  MindMapSpec,
  NoteSectionType,
  StickyColorTheme,
} from './DinoStickyNoteCard';
import { DinoStudentSignInCard } from './DinoStudentSignInCard';
import { DinoBody, DinoHeading, DinoLabel } from './DinoText';
import { DinoTextInput } from './DinoTextInput';

export interface DinoStudentNotesScreenProps {
  apiUrl: string;
  platformLabel: string;
  onNavigateHome?: () => void;
  onNavigateRegister?: () => void;
}

interface StudentChapterRef {
  id: number;
  chapter_number: number;
  title: string;
}

interface StudentSubjectRef {
  id: number;
  name: string;
  education_board?: string;
  chapters: StudentChapterRef[];
}

interface StudentMaterialRef {
  id: number;
  title: string;
  subject_id: number;
  chapter_id: number;
  education_board?: string;
  language?: string;
  material_type?: 'ai_smart_notes' | 'direct_pdf';
  description?: string | null;
  smart_notes_page_count?: number;
  published_notes_count?: number;
  published_version?: number;
  published_at?: string | null;
}

interface StudentNoteItem {
  id: number;
  material_id: number;
  class_level: number;
  subject_id: number;
  subject_name: string;
  education_board?: string;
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
  ai_provider?: string;
  published_at: string | null;
}

interface StudentNotesFeed {
  student_name: string;
  class_level: number;
  class_label: string;
  is_senior_hub: boolean;
  subjects: StudentSubjectRef[];
  materials: StudentMaterialRef[];
  notes: StudentNoteItem[];
}

const SUBJECT_ICONS: Record<string, string> = {
  english: '📘',
  mathematics: '📐',
  maths: '📐',
  physics: '⚛️',
  chemistry: '🧪',
  biology: '🧬',
  science: '🔬',
  tamil: '📖',
};

function subjectIcon(name: string): string {
  const lower = name.toLowerCase();
  for (const [k, icon] of Object.entries(SUBJECT_ICONS)) {
    if (lower.includes(k)) return icon;
  }
  return '📚';
}

interface StudentPdfViewerState {
  open: boolean;
  materialId: number;
  title: string;
  subtitle: string;
  currentPage: number;
  totalPages: number;
  zoomPercent: number;
  fullscreen: boolean;
  loadingPages: boolean;
  pageUrls: Record<number, string>;
  error: string | null;
}

function revokeAllViewerUrls(urls: Record<number, string> | undefined | null): void {
  if (!urls) return;
  for (const url of Object.values(urls)) {
    revokeBlobUrl(url);
  }
}

const SECTION_FILTER_OPTIONS: { key: 'all' | NoteSectionType; en: string; ta: string }[] = [
  { key: 'all', en: 'All Topics', ta: 'அனைத்து தலைப்புகள்' },
  { key: 'summary', en: 'Summary', ta: 'சுருக்கம்' },
  { key: 'revision', en: 'Revision', ta: 'திருப்புதல்' },
  { key: 'definition', en: 'Definitions', ta: 'வரையறைகள்' },
  { key: 'formula', en: 'Formulas', ta: 'சூத்திரங்கள்' },
  { key: 'exam_qa', en: 'Exam Q&A', ta: 'தேர்வு வினா-விடை' },
  { key: 'mind_map', en: 'Mind Maps', ta: 'மன வரைபடங்கள்' },
];

export function DinoStudentNotesScreen({
  apiUrl,
  platformLabel,
  onNavigateHome,
  onNavigateRegister,
}: DinoStudentNotesScreenProps) {
  const { t } = useLanguage();
  const { width: viewportWidth } = useResponsive();
  const { sessionToken, hydrated, handleUnauthorized, signOut } = useStudentAuth();

  const [feed, setFeed] = useState<StudentNotesFeed | null>(null);
  const [selectedSubjectId, setSelectedSubjectId] = useState<number | null>(null);
  const [selectedChapterId, setSelectedChapterId] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [sectionFilter, setSectionFilter] = useState<'all' | NoteSectionType>('all');
  const [viewMode, setViewMode] = useState<'subjects' | 'chapters' | 'chapter_hub' | 'notes'>(
    'subjects'
  );
  const [loadingNotes, setLoadingNotes] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [pdfNotice, setPdfNotice] = useState<string | null>(null);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [viewer, setViewer] = useState<StudentPdfViewerState | null>(null);
  const viewerScrollRef = useRef<ComponentRef<typeof ScrollView> | null>(null);
  const pageOffsetsRef = useRef<Record<number, number>>({});
  const viewerSessionRef = useRef(0);

  const loadPublishedNotes = useCallback(
    async (token: string, subjectId: number | null, chapterId: number | null) => {
      setLoadingNotes(true);
      setLoadError(null);
      try {
        const params = new URLSearchParams();
        if (subjectId !== null) params.set('subject_id', String(subjectId));
        if (chapterId !== null) params.set('chapter_id', String(chapterId));
        const qs = params.toString();
        const res = await fetch(`${apiUrl}/student/notes${qs ? `?${qs}` : ''}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.status === 401) {
          setFeed(null);
          handleUnauthorized('Your session expired. Please log in again.');
          return;
        }
        if (res.status === 403) {
          const body = await res.json().catch(() => null);
          setLoadError(
            body?.error?.message ||
              body?.detail ||
              t(
                'Access denied: you can only view Smart Notes for your registered class.',
                'அணுகல் மறுக்கப்பட்டது: உங்கள் வகுப்புக் குறிப்புகளை மட்டுமே பார்க்க முடியும்.'
              )
          );
          return;
        }
        const body = await res.json().catch(() => null);
        if (!res.ok) {
          setLoadError(body?.error?.message || body?.detail || 'Failed to load study notes.');
          return;
        }
        setFeed(body as StudentNotesFeed);
      } catch {
        setLoadError(`Unable to reach DinoSpeak API at ${apiUrl}.`);
      } finally {
        setLoadingNotes(false);
      }
    },
    [apiUrl, handleUnauthorized]
  );

  useEffect(() => {
    if (!hydrated) return;
    if (!sessionToken) {
      setFeed(null);
      setSelectedSubjectId(null);
      setSelectedChapterId(null);
      setViewMode('subjects');
      return;
    }
    void loadPublishedNotes(sessionToken, null, null);
  }, [hydrated, sessionToken, loadPublishedNotes]);

  const closePdfViewer = useCallback(() => {
    viewerSessionRef.current += 1;
    pageOffsetsRef.current = {};
    setViewer((prev) => {
      revokeAllViewerUrls(prev?.pageUrls);
      return null;
    });
    if (Platform.OS === 'web') {
      const g = globalThis as unknown as {
        document?: { fullscreenElement?: unknown; exitFullscreen?: () => Promise<void> };
      };
      if (g.document?.fullscreenElement && g.document.exitFullscreen) {
        void g.document.exitFullscreen().catch(() => {});
      }
    }
  }, []);

  useEffect(() => {
    return () => {
      viewerSessionRef.current += 1;
      setViewer((prev) => {
        revokeAllViewerUrls(prev?.pageUrls);
        return null;
      });
    };
  }, []);

  function jumpToPage(pageNumber: number) {
    if (!viewer) return;
    const clamped = Math.min(viewer.totalPages, Math.max(1, pageNumber));
    setViewer((prev) => (prev ? { ...prev, currentPage: clamped } : prev));
    const y = pageOffsetsRef.current[clamped] ?? 0;
    viewerScrollRef.current?.scrollTo({ y, animated: true });
  }

  function handleViewerScroll(event: NativeSyntheticEvent<NativeScrollEvent>) {
    if (!viewer || viewer.totalPages <= 1) return;
    const scrollY = event.nativeEvent.contentOffset.y + 40;
    let detected = 1;
    for (let p = 1; p <= viewer.totalPages; p += 1) {
      const offset = pageOffsetsRef.current[p];
      if (offset !== undefined && scrollY >= offset) {
        detected = p;
      }
    }
    if (detected !== viewer.currentPage) {
      setViewer((prev) => (prev ? { ...prev, currentPage: detected } : prev));
    }
  }

  function handleSignOut() {
    closePdfViewer();
    setFeed(null);
    setSelectedSubjectId(null);
    setSelectedChapterId(null);
    setSearchQuery('');
    setSectionFilter('all');
    setViewMode('subjects');
    setLoadError(null);
    void signOut(apiUrl);
  }

  async function openIntegratedPdfViewer(
    materialId: number,
    fallbackTitle?: string,
    materialType: 'ai_smart_notes' | 'direct_pdf' = 'ai_smart_notes'
  ) {
    if (!sessionToken) return;
    setPdfBusy(true);
    setPdfNotice(null);
    const activeRunId = viewerSessionRef.current + 1;
    viewerSessionRef.current = activeRunId;
    pageOffsetsRef.current = {};

    const isDirectPdf = materialType === 'direct_pdf';
    const infoUrl = isDirectPdf
      ? `${apiUrl}/student/notes/direct-pdf/${materialId}/viewer-info`
      : `${apiUrl}/student/notes/material/${materialId}/viewer-info`;

    try {
      const res = await fetch(infoUrl, {
        headers: { Authorization: `Bearer ${sessionToken}` },
      });
      if (res.status === 401 || res.status === 403) {
        const body = await res.json().catch(() => null);
        setPdfNotice(
          body?.detail ||
            t(
              'Access denied: you can only open notes for your registered class.',
              'அணுகல் மறுக்கப்பட்டது: உங்கள் வகுப்புக் குறிப்புகளை மட்டுமே பார்க்க முடியும்.'
            )
        );
        return;
      }
      const info = await res.json().catch(() => null);
      if (!res.ok || !info) {
        setPdfNotice(
          info?.detail || t('Could not open Smart Notes viewer.', 'குறிப்புகள் காட்சியை திறக்க முடியவில்லை.')
        );
        return;
      }
      const totalPages = Math.max(1, info.page_count || 1);
      setViewer((prev) => {
        revokeAllViewerUrls(prev?.pageUrls);
        return {
          open: true,
          materialId,
          title: isDirectPdf
            ? `${info.title || fallbackTitle || 'Study PDF'} (${t('Direct PDF', 'நேரடி PDF')})`
            : `${info.title || fallbackTitle || 'Smart Notes'} (${t('Handwritten Notes', 'கையெழுத்து குறிப்புகள்')})`,
          subtitle: `Class ${info.class_level} • ${info.subject_name} • Ch. ${info.chapter_number}: ${info.chapter_title}`,
          currentPage: 1,
          totalPages,
          zoomPercent: 100,
          fullscreen: false,
          loadingPages: true,
          pageUrls: {},
          error: null,
        };
      });
      setPdfBusy(false);

      // Load page 1 immediately for instant first paint, then load remaining pages in batches of 3
      const loadSinglePage = async (pageNum: number): Promise<boolean> => {
        if (viewerSessionRef.current !== activeRunId) return false;
        const pageUrl = isDirectPdf
          ? `${apiUrl}/student/notes/direct-pdf/${materialId}/viewer-page/${pageNum}`
          : `${apiUrl}/student/notes/material/${materialId}/viewer-page/${pageNum}?kind=handwritten`;
        const fetched = await fetchAuthenticatedPdfBlobUrl(pageUrl, sessionToken);
        if (viewerSessionRef.current !== activeRunId) {
          if (fetched.blobUrl) revokeBlobUrl(fetched.blobUrl);
          return false;
        }
        if (!fetched.ok || !fetched.blobUrl) {
          setViewer((prev) =>
            prev
              ? {
                  ...prev,
                  loadingPages: false,
                  error: fetched.message || `Could not load page ${pageNum}.`,
                }
              : prev
          );
          return false;
        }
        const blobUrl = fetched.blobUrl;
        setViewer((prev) => {
          if (!prev || viewerSessionRef.current !== activeRunId) {
            revokeBlobUrl(blobUrl);
            return prev;
          }
          const loadedCount = Object.keys(prev.pageUrls).length + 1;
          return {
            ...prev,
            loadingPages: loadedCount < totalPages,
            pageUrls: { ...prev.pageUrls, [pageNum]: blobUrl },
          };
        });
        return true;
      };

      const firstOk = await loadSinglePage(1);
      if (firstOk && totalPages > 1) {
        const batchSize = 3;
        for (let start = 2; start <= totalPages; start += batchSize) {
          if (viewerSessionRef.current !== activeRunId) break;
          const batch: number[] = [];
          for (let p = start; p < start + batchSize && p <= totalPages; p += 1) {
            batch.push(p);
          }
          const results = await Promise.all(batch.map((p) => loadSinglePage(p)));
          if (results.some((ok) => !ok)) break;
        }
      }
    } finally {
      setPdfBusy(false);
    }
  }

  function handleChangeZoom(delta: number) {
    setViewer((prev) => {
      if (!prev) return prev;
      const next = Math.min(200, Math.max(50, prev.zoomPercent + delta));
      return { ...prev, zoomPercent: next };
    });
  }

  function handleToggleFullscreen() {
    setViewer((prev) => {
      if (!prev) return prev;
      const nextFs = !prev.fullscreen;
      if (Platform.OS === 'web') {
        const g = globalThis as unknown as {
          document?: {
            documentElement?: { requestFullscreen?: () => Promise<void> };
            fullscreenElement?: unknown;
            exitFullscreen?: () => Promise<void>;
          };
        };
        if (nextFs) {
          void g.document?.documentElement?.requestFullscreen?.().catch(() => {});
        } else if (g.document?.fullscreenElement) {
          void g.document.exitFullscreen?.().catch(() => {});
        }
      }
      return { ...prev, fullscreen: nextFs };
    });
  }

  const activeSubject = feed?.subjects.find((s) => s.id === selectedSubjectId) ?? null;
  const activeChapter =
    activeSubject?.chapters.find((c) => c.id === selectedChapterId) ?? null;
  const chapterMaterials = (feed?.materials ?? []).filter(
    (m) =>
      (selectedSubjectId === null || m.subject_id === selectedSubjectId) &&
      (selectedChapterId === null || m.chapter_id === selectedChapterId)
  );
  const chapterAiMaterials = chapterMaterials.filter(
    (m) => m.material_type !== 'direct_pdf'
  );
  const chapterDirectPdfs = chapterMaterials.filter(
    (m) => m.material_type === 'direct_pdf'
  );
  const needle = searchQuery.trim().toLowerCase();
  const visibleNotes = (feed?.notes ?? []).filter((n) => {
    if (selectedSubjectId !== null && n.subject_id !== selectedSubjectId) return false;
    if (selectedChapterId !== null && n.chapter_id !== selectedChapterId) return false;
    if (sectionFilter !== 'all' && (n.section_type || 'summary') !== sectionFilter) return false;
    if (!needle) return true;
    const hay = [
      n.title,
      n.summary,
      n.subject_name,
      n.chapter_title,
      ...n.keywords,
      ...n.definitions,
      ...n.examples,
    ]
      .join(' ')
      .toLowerCase();
    return hay.includes(needle);
  });
  const matchingDirectPdfs = (feed?.materials ?? []).filter((m) => {
    if (m.material_type !== 'direct_pdf') return false;
    if (!needle) return true;
    const subj = feed?.subjects.find((s) => s.id === m.subject_id);
    const chap = subj?.chapters.find((c) => c.id === m.chapter_id);
    const hay = `${m.title} ${m.description || ''} ${subj?.name || ''} ${chap?.title || ''} ${m.education_board || ''}`.toLowerCase();
    return hay.includes(needle);
  });
  const filteredSubjects = (feed?.subjects ?? []).filter((s) => {
    if (!needle) return true;
    if (s.name.toLowerCase().includes(needle)) return true;
    if (s.chapters.some((c) => c.title.toLowerCase().includes(needle))) return true;
    if (matchingDirectPdfs.some((dp) => dp.subject_id === s.id)) return true;
    return visibleNotes.some((n) => n.subject_id === s.id);
  });
  const primaryMaterial = chapterAiMaterials[0] ?? null;
  const hasActiveFilter = Boolean(needle) || sectionFilter !== 'all';
  const basePageWidth = viewer?.fullscreen
    ? Math.max(250, Math.min(1040, viewportWidth - (viewportWidth < 480 ? 20 : 48)))
    : Math.max(240, Math.min(760, viewportWidth - (viewportWidth < 480 ? 44 : 72)));
  const scaledPageWidth = viewer
    ? Math.round((basePageWidth * viewer.zoomPercent) / 100)
    : basePageWidth;

  return (
    <DinoScreenContainer maxWidth={1060}>
      <DinoHeader platformLabel={platformLabel} />

      <View style={styles.topActions}>
        {onNavigateHome ? (
          <DinoButton
            label={t('← Back to Dashboard', '← முகப்புக்குத் திரும்பு')}
            variant="outline"
            onPress={onNavigateHome}
          />
        ) : null}
        {sessionToken && feed ? (
          <View style={styles.sessionBar}>
            <DinoBadge
              label={`${feed.student_name} • ${t(`Class ${feed.class_level}`, `வகுப்பு ${feed.class_level}`)}`}
              tone="green"
            />
            {feed.is_senior_hub ? (
              <DinoBadge
                label={t(
                  `Senior Exam Prep (Class ${feed.class_level})`,
                  `மேல்நிலை தேர்வு தயாரிப்பு (வகுப்பு ${feed.class_level})`
                )}
                tone="lavender"
              />
            ) : null}
            <DinoButton
              label={loadingNotes ? t('Refreshing...', 'புதுப்பிக்கிறது...') : t('Refresh', 'புதுப்பி')}
              variant="secondary"
              disabled={loadingNotes}
              onPress={() => void loadPublishedNotes(sessionToken, null, null)}
            />
            <DinoButton label={t('Log Out', 'வெளியேறு')} variant="outline" onPress={handleSignOut} />
          </View>
        ) : null}
      </View>

      {!hydrated ? (
        <DinoCard tone="green">
          <DinoBody>{t('Loading study notes...', 'படிப்பு குறிப்புகளை ஏற்றுகிறது...')}</DinoBody>
        </DinoCard>
      ) : !sessionToken ? (
        <DinoStudentSignInCard
          apiUrl={apiUrl}
          moduleTitle={t('Smart Notes', 'ஸ்மார்ட் குறிப்புகள்')}
          tone="lavender"
          onNavigateRegister={onNavigateRegister}
        />
      ) : (
        <View style={styles.feedBody}>
          {loadError ? (
            <View style={styles.errorBanner} accessibilityRole="alert">
              <DinoLabel color={colors.error}>{loadError}</DinoLabel>
            </View>
          ) : null}
          {pdfNotice ? (
            <View style={styles.noticeBanner}>
              <DinoLabel color={colors.dinoGreenDark}>{pdfNotice}</DinoLabel>
            </View>
          ) : null}

          {/* Search & Topic Filter Bar */}
          {((feed?.notes.length ?? 0) > 0 || (feed?.materials.length ?? 0) > 0) ? (
            <DinoCard tone="green" softBackground>
              <View style={styles.sectionGap}>
                <View style={styles.searchRow}>
                  <View style={styles.searchInputWrap}>
                    <DinoTextInput
                      label={t('Search Published Smart Notes', 'வெளியிடப்பட்ட குறிப்புகளில் தேடு')}
                      placeholder={t(
                        'Search by chapter, topic, keyword, or formula...',
                        'அத்தியாயம், தலைப்பு, முக்கியச் சொல் மூலம் தேடு...'
                      )}
                      value={searchQuery}
                      onChangeText={setSearchQuery}
                    />
                  </View>
                  {hasActiveFilter ? (
                    <DinoButton
                      label={t('Clear', 'அழி')}
                      variant="outline"
                      onPress={() => {
                        setSearchQuery('');
                        setSectionFilter('all');
                      }}
                    />
                  ) : null}
                </View>

                <View style={styles.filterChipsRow}>
                  {SECTION_FILTER_OPTIONS.map((opt) => {
                    const active = sectionFilter === opt.key;
                    return (
                      <Pressable
                        key={opt.key}
                        accessibilityRole="button"
                        onPress={() => setSectionFilter(opt.key)}
                        style={[
                          styles.filterChip,
                          active && styles.filterChipActive,
                        ]}
                      >
                        <Text
                          style={[
                            styles.filterChipText,
                            active && styles.filterChipTextActive,
                          ]}
                        >
                          {t(opt.en, opt.ta)}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                {hasActiveFilter && viewMode !== 'notes' ? (
                  <View style={styles.searchSummaryRow}>
                    <DinoLabel caption color={colors.dinoGreenDark}>
                      {t(
                        `${visibleNotes.length} matching published note section(s) found for Class ${feed?.class_level}`,
                        `வகுப்பு ${feed?.class_level} க்கு ${visibleNotes.length} பொருந்தும் குறிப்புகள் கண்டறியப்பட்டன`
                      )}
                    </DinoLabel>
                    {visibleNotes.length > 0 ? (
                      <DinoButton
                        label={t('View Matching Notes', 'பொருந்தும் குறிப்புகளைக் காண்க')}
                        variant="secondary"
                        onPress={() => setViewMode('notes')}
                      />
                    ) : null}
                  </View>
                ) : null}
              </View>
            </DinoCard>
          ) : null}

          {/* DIRECT STUDY PDFs QUICK SECTION (DISTINCT FROM AI SMART NOTES) */}
          {viewMode === 'subjects' && matchingDirectPdfs.length > 0 ? (
            <DinoCard tone="sky" softBackground>
              <View style={styles.sectionGap}>
                <View style={styles.headerLine}>
                  <DinoHeading variant="h2" color="#0369A1">
                    📄 {t('Direct Study PDFs', 'நேரடி படிப்பு PDF-கள்')} ({matchingDirectPdfs.length})
                  </DinoHeading>
                  <DinoBadge
                    label={t('Original Teacher PDFs', 'அசல் ஆசிரியர் PDF')}
                    tone="green"
                  />
                </View>
                <View style={styles.twoOptionRow}>
                  {matchingDirectPdfs.map((dp) => {
                    const subj = feed?.subjects.find((s) => s.id === dp.subject_id);
                    const chap = subj?.chapters.find((c) => c.id === dp.chapter_id);
                    return (
                      <DinoCard key={`feed-dp-${dp.id}`} tone="green" style={styles.optionCard}>
                        <View style={styles.optionContent}>
                          <View style={styles.directPdfBadgeRow}>
                            <DinoBadge label={t('Direct Study PDF', 'நேரடி PDF')} tone="green" />
                            <DinoBadge
                              label={
                                dp.language === 'tamil'
                                  ? 'தமிழ்'
                                  : dp.language === 'bilingual'
                                    ? 'EN + தமிழ்'
                                    : 'English'
                              }
                              tone="lavender"
                            />
                            <DinoBadge
                              label={dp.education_board || 'CBSE'}
                              tone="amber"
                            />
                          </View>
                          <DinoHeading variant="h3">{dp.title}</DinoHeading>
                          <DinoLabel caption color={colors.textSecondary}>
                            {subj?.name || 'Subject'}
                            {chap ? ` • Ch. ${chap.chapter_number}: ${chap.title}` : ''} •{' '}
                            {dp.smart_notes_page_count ?? 1}{' '}
                            {t('pages', 'பக்கங்கள்')}
                          </DinoLabel>
                          {dp.description ? (
                            <DinoBody muted>{dp.description}</DinoBody>
                          ) : null}
                          <DinoButton
                            label={
                              pdfBusy
                                ? t('Opening PDF...', 'திறக்கிறது...')
                                : t(
                                    `📖 View PDF (${dp.smart_notes_page_count ?? 1} Pages)`,
                                    `📖 PDF பார் (${dp.smart_notes_page_count ?? 1} பக்கங்கள்)`
                                  )
                            }
                            disabled={pdfBusy}
                            onPress={() =>
                              void openIntegratedPdfViewer(
                                dp.id,
                                dp.title,
                                'direct_pdf'
                              )
                            }
                          />
                        </View>
                      </DinoCard>
                    );
                  })}
                </View>
              </View>
            </DinoCard>
          ) : null}

          {/* SCREEN 5: Select Subject (Locked to Student's Registered Class) */}
          {viewMode === 'subjects' ? (
            <DinoCard tone="lavender" softBackground>
              <View style={styles.sectionGap}>
                <View style={styles.headerLine}>
                  <DinoHeading variant="h1">
                    {t('📒 Smart Notes', '📒 ஸ்மார்ட் குறிப்புகள்')}
                  </DinoHeading>
                  <DinoBadge
                    label={feed ? t(`Class ${feed.class_level}`, `வகுப்பு ${feed.class_level}`) : ''}
                    tone="lavender"
                  />
                </View>

                {filteredSubjects.length === 0 ? (
                  <DinoCard tone="amber">
                    <DinoHeading variant="h3">
                      {hasActiveFilter
                        ? t('No matching notes found', 'பொருந்தும் குறிப்புகள் எதுவும் இல்லை')
                        : t('No Published Smart Notes Yet', 'வெளியிடப்பட்ட குறிப்புகள் இன்னும் இல்லை')}
                    </DinoHeading>
                    {!hasActiveFilter ? (
                      <DinoBody muted>
                        {t(
                          `Only approved notes published by your admin for Class ${feed?.class_level ?? ''} appear here.`,
                          `உங்கள் வகுப்பிற்காக நிர்வாகி வெளியிட்ட குறிப்புகள் மட்டுமே இங்கு காட்டப்படும்.`
                        )}
                      </DinoBody>
                    ) : null}
                  </DinoCard>
                ) : (
                  <View style={styles.listStack}>
                    {filteredSubjects.map((subj) => {
                      const subjMat = (feed?.materials ?? []).find(
                        (m) => m.subject_id === subj.id && m.material_type !== 'direct_pdf'
                      );
                      const subjDirectCount = (feed?.materials ?? []).filter(
                        (m) => m.subject_id === subj.id && m.material_type === 'direct_pdf'
                      ).length;
                      return (
                        <Pressable
                          key={subj.id}
                          accessibilityRole="button"
                          onPress={() => {
                            setSelectedSubjectId(subj.id);
                            setSelectedChapterId(null);
                            setViewMode('chapters');
                          }}
                          style={({ pressed }) => [
                            styles.navListRow,
                            pressed && styles.navListRowPressed,
                          ]}
                        >
                          <View style={styles.navRowLeft}>
                            <Text style={styles.navRowEmoji}>{subjectIcon(subj.name)}</Text>
                            <View style={styles.flexShrink}>
                              <DinoHeading variant="h3">{subj.name}</DinoHeading>
                              <DinoLabel caption color={colors.textSecondary}>
                                {subj.chapters.length}{' '}
                                {t(
                                  subj.chapters.length === 1 ? 'chapter' : 'chapters',
                                  'அத்தியாயங்கள்'
                                )}
                                {subj.education_board ? ` • ${subj.education_board}` : ''}
                                {subjMat
                                  ? ` • ${t(
                                      `Smart Notes (${subjMat.smart_notes_page_count ?? 1}p)`,
                                      `ஸ்மார்ட் குறிப்புகள் (${subjMat.smart_notes_page_count ?? 1} பக்.)`
                                    )}`
                                  : ''}
                                {subjDirectCount > 0
                                  ? ` • ${t(
                                      `${subjDirectCount} Direct PDF${subjDirectCount > 1 ? 's' : ''}`,
                                      `${subjDirectCount} நேரடி PDF`
                                    )}`
                                  : ''}
                              </DinoLabel>
                            </View>
                          </View>
                          <Text style={styles.chevron}>›</Text>
                        </Pressable>
                      );
                    })}
                  </View>
                )}
              </View>
            </DinoCard>
          ) : null}

          {/* DIRECT STUDY PDFs QUICK SECTION (DISTINCT FROM AI SMART NOTES) */}
          {viewMode === 'subjects' && matchingDirectPdfs.length > 0 ? (
            <DinoCard tone="sky" softBackground>
              <View style={styles.sectionGap}>
                <View style={styles.headerLine}>
                  <DinoHeading variant="h2" color="#0369A1">
                    📄 {t('Direct Study PDFs', 'நேரடி படிப்பு PDF-கள்')} ({matchingDirectPdfs.length})
                  </DinoHeading>
                  <DinoBadge
                    label={t('Original Teacher PDFs', 'அசல் ஆசிரியர் PDF')}
                    tone="green"
                  />
                </View>
                <View style={styles.twoOptionRow}>
                  {matchingDirectPdfs.map((dp) => {
                    const subj = feed?.subjects.find((s) => s.id === dp.subject_id);
                    const chap = subj?.chapters.find((c) => c.id === dp.chapter_id);
                    return (
                      <DinoCard key={`feed-dp-${dp.id}`} tone="green" style={styles.optionCard}>
                        <View style={styles.optionContent}>
                          <View style={styles.directPdfBadgeRow}>
                            <DinoBadge label={t('Direct Study PDF', 'நேரடி PDF')} tone="green" />
                            <DinoBadge
                              label={
                                dp.language === 'tamil'
                                  ? 'தமிழ்'
                                  : dp.language === 'bilingual'
                                    ? 'EN + தமிழ்'
                                    : 'English'
                              }
                              tone="lavender"
                            />
                            <DinoBadge
                              label={dp.education_board || 'CBSE'}
                              tone="amber"
                            />
                          </View>
                          <DinoHeading variant="h3">{dp.title}</DinoHeading>
                          <DinoLabel caption color={colors.textSecondary}>
                            {subj?.name || 'Subject'}
                            {chap ? ` • Ch. ${chap.chapter_number}: ${chap.title}` : ''} •{' '}
                            {dp.smart_notes_page_count ?? 1}{' '}
                            {t('pages', 'பக்கங்கள்')}
                          </DinoLabel>
                          {dp.description ? (
                            <DinoBody muted>{dp.description}</DinoBody>
                          ) : null}
                          <DinoButton
                            label={
                              pdfBusy
                                ? t('Opening PDF...', 'திறக்கிறது...')
                                : t(
                                    `📖 View PDF (${dp.smart_notes_page_count ?? 1} Pages)`,
                                    `📖 PDF பார் (${dp.smart_notes_page_count ?? 1} பக்கங்கள்)`
                                  )
                            }
                            disabled={pdfBusy}
                            onPress={() =>
                              void openIntegratedPdfViewer(
                                dp.id,
                                dp.title,
                                'direct_pdf'
                              )
                            }
                          />
                        </View>
                      </DinoCard>
                    );
                  })}
                </View>
              </View>
            </DinoCard>
          ) : null}

          {/* SCREEN 6: Choose Chapter */}
          {viewMode === 'chapters' && activeSubject ? (
            <DinoCard tone="sky" softBackground>
              <View style={styles.sectionGap}>
                <View style={styles.headerLine}>
                  <DinoButton
                    label={t('← All Subjects', '← அனைத்துப் பாடங்கள்')}
                    variant="outline"
                    onPress={() => {
                      setSelectedSubjectId(null);
                      setSelectedChapterId(null);
                      setViewMode('subjects');
                    }}
                  />
                  <DinoBadge
                    label={feed ? t(`Class ${feed.class_level}`, `வகுப்பு ${feed.class_level}`) : ''}
                    tone="lavender"
                  />
                </View>

                <DinoHeading variant="h1">
                  {subjectIcon(activeSubject.name)} {activeSubject.name} –{' '}
                  {t('Chapters', 'அத்தியாயங்கள்')}
                </DinoHeading>

                <View style={styles.listStack}>
                  {activeSubject.chapters.map((ch) => (
                    <Pressable
                      key={ch.id}
                      accessibilityRole="button"
                      onPress={() => {
                        setSelectedChapterId(ch.id);
                        setViewMode('chapter_hub');
                      }}
                      style={({ pressed }) => [
                        styles.navListRow,
                        pressed && styles.navListRowPressed,
                      ]}
                    >
                      <View style={styles.navRowLeft}>
                        <Text style={styles.navRowEmoji}>📁</Text>
                        <DinoHeading variant="h3">
                          {t(`Chapter ${ch.chapter_number}`, `அத்தியாயம் ${ch.chapter_number}`)} –{' '}
                          {ch.title}
                        </DinoHeading>
                      </View>
                      <DinoBadge label={t('Notes ›', 'குறிப்புகள் ›')} tone="green" />
                    </Pressable>
                  ))}
                </View>
              </View>
            </DinoCard>
          ) : null}

          {/* DIRECT STUDY PDFs QUICK SECTION (DISTINCT FROM AI SMART NOTES) */}
          {viewMode === 'subjects' && matchingDirectPdfs.length > 0 ? (
            <DinoCard tone="sky" softBackground>
              <View style={styles.sectionGap}>
                <View style={styles.headerLine}>
                  <DinoHeading variant="h2" color="#0369A1">
                    📄 {t('Direct Study PDFs', 'நேரடி படிப்பு PDF-கள்')} ({matchingDirectPdfs.length})
                  </DinoHeading>
                  <DinoBadge
                    label={t('Original Teacher PDFs', 'அசல் ஆசிரியர் PDF')}
                    tone="green"
                  />
                </View>
                <View style={styles.twoOptionRow}>
                  {matchingDirectPdfs.map((dp) => {
                    const subj = feed?.subjects.find((s) => s.id === dp.subject_id);
                    const chap = subj?.chapters.find((c) => c.id === dp.chapter_id);
                    return (
                      <DinoCard key={`feed-dp-${dp.id}`} tone="green" style={styles.optionCard}>
                        <View style={styles.optionContent}>
                          <View style={styles.directPdfBadgeRow}>
                            <DinoBadge label={t('Direct Study PDF', 'நேரடி PDF')} tone="green" />
                            <DinoBadge
                              label={
                                dp.language === 'tamil'
                                  ? 'தமிழ்'
                                  : dp.language === 'bilingual'
                                    ? 'EN + தமிழ்'
                                    : 'English'
                              }
                              tone="lavender"
                            />
                            <DinoBadge
                              label={dp.education_board || 'CBSE'}
                              tone="amber"
                            />
                          </View>
                          <DinoHeading variant="h3">{dp.title}</DinoHeading>
                          <DinoLabel caption color={colors.textSecondary}>
                            {subj?.name || 'Subject'}
                            {chap ? ` • Ch. ${chap.chapter_number}: ${chap.title}` : ''} •{' '}
                            {dp.smart_notes_page_count ?? 1}{' '}
                            {t('pages', 'பக்கங்கள்')}
                          </DinoLabel>
                          {dp.description ? (
                            <DinoBody muted>{dp.description}</DinoBody>
                          ) : null}
                          <DinoButton
                            label={
                              pdfBusy
                                ? t('Opening PDF...', 'திறக்கிறது...')
                                : t(
                                    `📖 View PDF (${dp.smart_notes_page_count ?? 1} Pages)`,
                                    `📖 PDF பார் (${dp.smart_notes_page_count ?? 1} பக்கங்கள்)`
                                  )
                            }
                            disabled={pdfBusy}
                            onPress={() =>
                              void openIntegratedPdfViewer(
                                dp.id,
                                dp.title,
                                'direct_pdf'
                              )
                            }
                          />
                        </View>
                      </DinoCard>
                    );
                  })}
                </View>
              </View>
            </DinoCard>
          ) : null}

          {/* SCREEN 7: Access AI Smart Notes or Original PDF */}
          {viewMode === 'chapter_hub' && activeSubject && activeChapter ? (
            <DinoCard tone="amber" softBackground>
              <View style={styles.sectionGap}>
                <View style={styles.headerLine}>
                  <DinoButton
                    label={`← ${activeSubject.name}`}
                    variant="outline"
                    onPress={() => {
                      setSelectedChapterId(null);
                      setViewMode('chapters');
                    }}
                  />
                  <DinoBadge
                    label={feed ? t(`Class ${feed.class_level}`, `வகுப்பு ${feed.class_level}`) : ''}
                    tone="lavender"
                  />
                </View>

                <DinoHeading variant="h1">
                  {t(
                    `Chapter ${activeChapter.chapter_number}`,
                    `அத்தியாயம் ${activeChapter.chapter_number}`
                  )}{' '}
                  – {activeChapter.title}
                </DinoHeading>

                {(primaryMaterial || visibleNotes.length > 0) ? (
                  <View style={styles.twoOptionRow}>
                    <DinoCard tone="lavender" style={styles.optionCard}>
                      <View style={styles.optionContent}>
                        <Text style={styles.optionEmoji}>✨</Text>
                        <DinoHeading variant="h2">
                          {t('Handwritten Smart Notes PDF', 'கையெழுத்து ஸ்மார்ட் குறிப்புகள் PDF')}
                        </DinoHeading>
                        <DinoBody muted>
                          {primaryMaterial
                            ? t(
                                `${primaryMaterial.smart_notes_page_count ?? 1}-page colourful handwritten notebook (${visibleNotes.length} published sections • v${primaryMaterial.published_version ?? 1})`,
                                `${primaryMaterial.smart_notes_page_count ?? 1} பக்க வண்ணமயமான கையெழுத்து புத்தகம் (${visibleNotes.length} பகுதிகள்)`
                              )
                            : t(
                                `Colourful handwritten notebook (${visibleNotes.length} sections)`,
                                `வண்ணமயமான கையெழுத்து குறிப்புகள் (${visibleNotes.length} பகுதிகள்)`
                              )}
                        </DinoBody>
                        {primaryMaterial ? (
                          <DinoButton
                            label={
                              pdfBusy
                                ? t('Opening Smart Notes PDF...', 'திறக்கிறது...')
                                : t(
                                    `📖 Open All ${primaryMaterial.smart_notes_page_count ?? ''} Smart Notes Pages`,
                                    `📖 அனைத்து ${primaryMaterial.smart_notes_page_count ?? ''} பக்கங்களையும் பார்`
                                  )
                            }
                            disabled={pdfBusy}
                            onPress={() =>
                              void openIntegratedPdfViewer(
                                primaryMaterial.id,
                                primaryMaterial.title,
                                'ai_smart_notes'
                              )
                            }
                          />
                        ) : null}
                      </View>
                    </DinoCard>

                    <DinoCard tone="green" style={styles.optionCard}>
                      <View style={styles.optionContent}>
                        <Text style={styles.optionEmoji}>📝</Text>
                        <DinoHeading variant="h2">
                          {t('Interactive Sticky Cards', 'ஸ்மார்ட் குறிப்பு அட்டைகள்')}
                        </DinoHeading>
                        <DinoBody muted>
                          {t(
                            `Read highlighted keywords, definitions, formulas & mind maps (${visibleNotes.length} cards)`,
                            `முக்கியச் சொற்கள், வரையறைகள், சூத்திரங்கள் & மன வரைபடங்கள் (${visibleNotes.length} அட்டைகள்)`
                          )}
                        </DinoBody>
                        <DinoButton
                          label={t('📝 View Sticky Note Cards', '📝 குறிப்பு அட்டைகளைக் காண்க')}
                          variant="secondary"
                          onPress={() => setViewMode('notes')}
                        />
                      </View>
                    </DinoCard>
                  </View>
                ) : null}

                {chapterDirectPdfs.length > 0 ? (
                  <View style={styles.sectionGap}>
                    <DinoHeading variant="h3" color="#065F46">
                      📄 {t('Direct PDF Study Materials', 'நேரடி PDF பாடக் குறிப்புகள்')} ({chapterDirectPdfs.length})
                    </DinoHeading>
                    <View style={styles.twoOptionRow}>
                      {chapterDirectPdfs.map((dp) => (
                        <DinoCard key={`direct-${dp.id}`} tone="sky" style={styles.optionCard}>
                          <View style={styles.optionContent}>
                            <View style={styles.directPdfBadgeRow}>
                              <DinoBadge label={t('Direct PDF', 'நேரடி PDF')} tone="green" />
                              <DinoBadge
                                label={
                                  dp.language === 'tamil'
                                    ? 'தமிழ்'
                                    : dp.language === 'bilingual'
                                      ? 'EN + தமிழ்'
                                      : 'English'
                                }
                                tone="lavender"
                              />
                            </View>
                            <DinoHeading variant="h2">{dp.title}</DinoHeading>
                            <DinoBody muted>
                              {t(
                                `${dp.smart_notes_page_count ?? 1}-page study PDF • ${dp.education_board || 'CBSE'}`,
                                `${dp.smart_notes_page_count ?? 1} பக்க PDF குறிப்பு • ${dp.education_board || 'CBSE'}`
                              )}
                            </DinoBody>
                            {dp.description ? (
                              <DinoLabel caption color={colors.textSecondary}>
                                {dp.description}
                              </DinoLabel>
                            ) : null}
                            <DinoButton
                              label={
                                pdfBusy
                                  ? t('Opening PDF Viewer...', 'திறக்கிறது...')
                                  : t(
                                      `📖 View PDF (${dp.smart_notes_page_count ?? 1} Pages)`,
                                      `📖 PDF பார் (${dp.smart_notes_page_count ?? 1} பக்கங்கள்)`
                                    )
                              }
                              disabled={pdfBusy}
                              onPress={() =>
                                void openIntegratedPdfViewer(
                                  dp.id,
                                  dp.title,
                                  'direct_pdf'
                                )
                              }
                            />
                          </View>
                        </DinoCard>
                      ))}
                    </View>
                  </View>
                ) : null}
              </View>
            </DinoCard>
          ) : null}

          {/* DIRECT STUDY PDFs QUICK SECTION (DISTINCT FROM AI SMART NOTES) */}
          {viewMode === 'subjects' && matchingDirectPdfs.length > 0 ? (
            <DinoCard tone="sky" softBackground>
              <View style={styles.sectionGap}>
                <View style={styles.headerLine}>
                  <DinoHeading variant="h2" color="#0369A1">
                    📄 {t('Direct Study PDFs', 'நேரடி படிப்பு PDF-கள்')} ({matchingDirectPdfs.length})
                  </DinoHeading>
                  <DinoBadge
                    label={t('Original Teacher PDFs', 'அசல் ஆசிரியர் PDF')}
                    tone="green"
                  />
                </View>
                <View style={styles.twoOptionRow}>
                  {matchingDirectPdfs.map((dp) => {
                    const subj = feed?.subjects.find((s) => s.id === dp.subject_id);
                    const chap = subj?.chapters.find((c) => c.id === dp.chapter_id);
                    return (
                      <DinoCard key={`feed-dp-${dp.id}`} tone="green" style={styles.optionCard}>
                        <View style={styles.optionContent}>
                          <View style={styles.directPdfBadgeRow}>
                            <DinoBadge label={t('Direct Study PDF', 'நேரடி PDF')} tone="green" />
                            <DinoBadge
                              label={
                                dp.language === 'tamil'
                                  ? 'தமிழ்'
                                  : dp.language === 'bilingual'
                                    ? 'EN + தமிழ்'
                                    : 'English'
                              }
                              tone="lavender"
                            />
                            <DinoBadge
                              label={dp.education_board || 'CBSE'}
                              tone="amber"
                            />
                          </View>
                          <DinoHeading variant="h3">{dp.title}</DinoHeading>
                          <DinoLabel caption color={colors.textSecondary}>
                            {subj?.name || 'Subject'}
                            {chap ? ` • Ch. ${chap.chapter_number}: ${chap.title}` : ''} •{' '}
                            {dp.smart_notes_page_count ?? 1}{' '}
                            {t('pages', 'பக்கங்கள்')}
                          </DinoLabel>
                          {dp.description ? (
                            <DinoBody muted>{dp.description}</DinoBody>
                          ) : null}
                          <DinoButton
                            label={
                              pdfBusy
                                ? t('Opening PDF...', 'திறக்கிறது...')
                                : t(
                                    `📖 View PDF (${dp.smart_notes_page_count ?? 1} Pages)`,
                                    `📖 PDF பார் (${dp.smart_notes_page_count ?? 1} பக்கங்கள்)`
                                  )
                            }
                            disabled={pdfBusy}
                            onPress={() =>
                              void openIntegratedPdfViewer(
                                dp.id,
                                dp.title,
                                'direct_pdf'
                              )
                            }
                          />
                        </View>
                      </DinoCard>
                    );
                  })}
                </View>
              </View>
            </DinoCard>
          ) : null}

          {/* SCREEN 8: Handwritten-Style Colourful Smart Notes Reader */}
          {viewMode === 'notes' ? (
            <View style={styles.notesStack}>
              <DinoCard tone="lavender" softBackground>
                <View style={styles.headerLine}>
                  <DinoButton
                    label={
                      activeChapter
                        ? t('← Chapter Options', '← அத்தியாய விருப்பங்கள்')
                        : t('← All Subjects', '← அனைத்துப் பாடங்கள்')
                    }
                    variant="outline"
                    onPress={() => setViewMode(activeChapter ? 'chapter_hub' : 'subjects')}
                  />
                  {primaryMaterial ? (
                    <View style={styles.headerActionGroup}>
                      <DinoButton
                        label={
                          pdfBusy
                            ? t('Opening Viewer...', 'திறக்கிறது...')
                            : t(
                                `📖 Open Handwritten PDF (${primaryMaterial.smart_notes_page_count ?? 1} Pages)`,
                                `📖 கையெழுத்து PDF (${primaryMaterial.smart_notes_page_count ?? 1} பக்கங்கள்)`
                              )
                        }
                        disabled={pdfBusy}
                        onPress={() =>
                          void openIntegratedPdfViewer(
                            primaryMaterial.id,
                            primaryMaterial.title
                          )
                        }
                      />
                    </View>
                  ) : null}
                </View>
              </DinoCard>

              {visibleNotes.length === 0 ? (
                <DinoCard tone="amber">
                  <DinoBody muted>
                    {t(
                      'No published notes in this chapter yet.',
                      'இந்த அத்தியாயத்தில் வெளியிடப்பட்ட குறிப்புகள் இன்னும் இல்லை.'
                    )}
                  </DinoBody>
                </DinoCard>
              ) : (
                visibleNotes.map((note) => (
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
                  />
                ))
              )}
            </View>
          ) : null}
        </View>
      )}
      {/* Read-Only Integrated Smart Notes PDF Viewer Modal (Zoom, Fullscreen, Page Nav — No Download/Print/Share) */}
      <Modal
        visible={Boolean(viewer?.open)}
        transparent={!viewer?.fullscreen}
        animationType="fade"
        onRequestClose={closePdfViewer}
      >
        <View
          style={[
            styles.viewerBackdrop,
            viewportWidth < 480 && styles.viewerBackdropMobile,
            viewer?.fullscreen && styles.viewerBackdropFullscreen,
          ]}
        >
          <View
            style={[
              styles.viewerCard,
              viewportWidth < 480 && styles.viewerCardMobile,
              viewer?.fullscreen && styles.viewerCardFullscreen,
            ]}
          >
            <View
              style={[
                styles.viewerTopBar,
                viewportWidth < 640 && styles.viewerTopBarStacked,
              ]}
            >
              <View style={viewportWidth < 640 ? styles.viewerTitleFull : styles.flexShrink}>
                <DinoHeading variant="h3" color="#064E3B">
                  {viewer?.title}
                </DinoHeading>
                <DinoLabel caption color={colors.textSecondary}>
                  {viewer?.subtitle}
                </DinoLabel>
              </View>
              <View style={styles.headerActionGroup}>
                <DinoButton
                  label={
                    viewer?.fullscreen
                      ? t('🗗 Exit Fullscreen', '🗗 முழுத்திரை மூடு')
                      : t('⛶ Fullscreen', '⛶ முழுத்திரை')
                  }
                  variant="secondary"
                  onPress={handleToggleFullscreen}
                />
                <DinoButton
                  label={t('✕ Close', '✕ மூடு')}
                  variant="outline"
                  onPress={closePdfViewer}
                />
              </View>
            </View>

            {/* Page Navigation + Zoom Bar */}
            <View style={styles.viewerControlsBar}>
              <View style={styles.viewerControlGroup}>
                <DinoButton
                  label={t('← Prev', '← முந்தையது')}
                  variant="outline"
                  disabled={!viewer || viewer.currentPage <= 1}
                  onPress={() => (viewer ? jumpToPage(viewer.currentPage - 1) : undefined)}
                />
                <DinoBadge
                  label={t(
                    `Page ${viewer?.currentPage ?? 1} of ${viewer?.totalPages ?? 1}`,
                    `பக்கம் ${viewer?.currentPage ?? 1} / ${viewer?.totalPages ?? 1}`
                  )}
                  tone="lavender"
                />
                <DinoButton
                  label={t('Next →', 'அடுத்தது →')}
                  variant="outline"
                  disabled={!viewer || viewer.currentPage >= viewer.totalPages}
                  onPress={() => (viewer ? jumpToPage(viewer.currentPage + 1) : undefined)}
                />
              </View>

              <View style={styles.viewerControlGroup}>
                <DinoButton
                  label="−"
                  variant="outline"
                  disabled={!viewer || viewer.zoomPercent <= 50}
                  onPress={() => handleChangeZoom(-25)}
                />
                <DinoBadge label={`${viewer?.zoomPercent ?? 100}%`} tone="green" />
                <DinoButton
                  label="+"
                  variant="outline"
                  disabled={!viewer || viewer.zoomPercent >= 200}
                  onPress={() => handleChangeZoom(25)}
                />
              </View>
            </View>

            {viewer?.error ? (
              <View style={styles.errorBanner}>
                <DinoLabel color={colors.error}>{viewer.error}</DinoLabel>
              </View>
            ) : null}

            <ScrollView
              ref={viewerScrollRef}
              onScroll={handleViewerScroll}
              scrollEventThrottle={120}
              style={styles.viewerScrollV}
              contentContainerStyle={styles.viewerScrollContent}
            >
              <ScrollView
                horizontal
                contentContainerStyle={styles.viewerHorizontalContent}
              >
                <View style={styles.viewerPagesColumn}>
                  {viewer
                    ? Array.from({ length: viewer.totalPages }, (_, idx) => idx + 1).map(
                        (pageNum) => {
                          const blobUrl = viewer.pageUrls[pageNum];
                          return (
                            <View
                              key={pageNum}
                              onLayout={(e) => {
                                pageOffsetsRef.current[pageNum] = e.nativeEvent.layout.y;
                              }}
                              style={styles.viewerPageBlock}
                            >
                              <View style={styles.viewerPageLabelRow}>
                                <DinoBadge
                                  label={t(
                                    `Page ${pageNum} of ${viewer.totalPages}`,
                                    `பக்கம் ${pageNum} / ${viewer.totalPages}`
                                  )}
                                  tone="amber"
                                />
                              </View>
                              {blobUrl ? (
                                Platform.OS === 'web' ? (
                                  React.createElement('img', {
                                    src: blobUrl,
                                    alt: `${viewer.title} page ${pageNum}`,
                                    draggable: false,
                                    onContextMenu: (e: { preventDefault: () => void }) =>
                                      e.preventDefault(),
                                    style: {
                                      width: scaledPageWidth,
                                      height: 'auto',
                                      display: 'block',
                                      borderRadius: 12,
                                      border: '1.5px solid #D1FAE5',
                                      boxShadow: '0 6px 20px rgba(0, 0, 0, 0.08)',
                                      backgroundColor: '#FFFDF7',
                                      userSelect: 'none',
                                    },
                                  })
                                ) : (
                                  <Image
                                    source={{ uri: blobUrl }}
                                    resizeMode="contain"
                                    style={{
                                      width: scaledPageWidth,
                                      height: Math.round(scaledPageWidth * 1.414),
                                      borderRadius: 12,
                                      backgroundColor: '#FFFDF7',
                                    }}
                                  />
                                )
                              ) : (
                                <View
                                  style={[
                                    styles.viewerLoadingBox,
                                    { width: scaledPageWidth },
                                  ]}
                                >
                                  <ActivityIndicator size="large" color={colors.dinoGreen} />
                                  <DinoBody muted>
                                    {t(
                                      `Loading Page ${pageNum} of ${viewer.totalPages}...`,
                                      `பக்கம் ${pageNum} / ${viewer.totalPages} ஏற்றப்படுகிறது...`
                                    )}
                                  </DinoBody>
                                </View>
                              )}
                            </View>
                          );
                        }
                      )
                    : null}
                </View>
              </ScrollView>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </DinoScreenContainer>
  );
}

const styles = StyleSheet.create({
  topActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    width: '100%',
    maxWidth: '100%',
  },
  sessionBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.sm,
    flexShrink: 1,
    minWidth: 0,
    maxWidth: '100%',
  },
  sectionGap: {
    gap: spacing.md,
    paddingTop: spacing.xs,
  },
  headerLine: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    width: '100%',
  },
  headerActionGroup: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.sm,
    flexShrink: 1,
    maxWidth: '100%',
  },
  feedBody: {
    gap: spacing.lg,
  },
  errorBanner: {
    backgroundColor: colors.errorSoft,
    borderColor: colors.error,
    borderWidth: 1,
    borderRadius: radii.md,
    padding: spacing.md,
  },
  noticeBanner: {
    backgroundColor: colors.dinoGreenSoft,
    borderColor: colors.dinoGreen,
    borderWidth: 1,
    borderRadius: radii.md,
    padding: spacing.md,
  },
  listStack: {
    gap: spacing.sm,
    width: '100%',
  },
  navListRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    padding: spacing.md,
  },
  navListRowPressed: {
    opacity: 0.85,
  },
  navRowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    flex: 1,
    minWidth: 0,
  },
  navRowEmoji: {
    fontSize: 26,
  },
  flexShrink: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  chevron: {
    fontSize: 24,
    fontWeight: '800',
    color: colors.lavenderNote,
  },
  twoOptionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
    width: '100%',
    maxWidth: '100%',
  },
  optionCard: {
    flex: 1,
    minWidth: 200,
  },
  optionContent: {
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  optionEmoji: {
    fontSize: 34,
  },
  directPdfBadgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    alignItems: 'center',
  },
  notesStack: {
    gap: spacing.md,
  },
  searchRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-end',
    gap: spacing.sm,
    width: '100%',
  },
  searchInputWrap: {
    flex: 1,
    minWidth: 180,
  },
  filterChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs + 2,
  },
  filterChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 3,
    borderRadius: radii.pill,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#C4B5FD',
  },
  filterChipActive: {
    backgroundColor: colors.lavenderNote,
    borderColor: '#5B21B6',
  },
  filterChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  filterChipTextActive: {
    color: '#FFFFFF',
  },
  searchSummaryRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  viewerBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.md,
  },
  viewerBackdropMobile: {
    padding: 8,
  },
  viewerBackdropFullscreen: {
    padding: 0,
    backgroundColor: '#0F172A',
  },
  viewerCard: {
    width: '100%',
    maxWidth: 980,
    maxHeight: '92%',
    backgroundColor: '#FFFDF7',
    borderRadius: radii.xl,
    borderWidth: 2,
    borderColor: '#86EFAC',
    padding: spacing.md,
    gap: spacing.sm,
  },
  viewerCardMobile: {
    maxHeight: '96%',
    borderRadius: radii.lg,
    padding: 10,
    gap: 6,
  },
  viewerCardFullscreen: {
    maxWidth: '100%',
    width: '100%',
    height: '100%',
    maxHeight: '100%',
    borderRadius: 0,
    borderWidth: 0,
  },
  viewerTopBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  viewerTopBarStacked: {
    flexDirection: 'column',
    alignItems: 'stretch',
    gap: 6,
  },
  viewerTitleFull: {
    width: '100%',
    gap: 2,
  },
  viewerControlsBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    backgroundColor: '#ECFDF5',
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: '#A7F3D0',
    padding: spacing.sm,
  },
  viewerControlGroup: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.xs + 2,
  },
  viewerScrollV: {
    flex: 1,
    minHeight: 0,
    width: '100%',
  },
  viewerScrollContent: {
    flexGrow: 1,
    alignItems: 'center',
    paddingTop: spacing.sm,
    paddingBottom: Platform.OS === 'web' ? 48 : spacing.xl,
  },
  viewerHorizontalContent: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  viewerLoadingBox: {
    paddingVertical: spacing.xl,
    alignItems: 'center',
    gap: spacing.sm,
  },
  viewerPagesColumn: {
    alignItems: 'center',
    gap: spacing.lg,
    paddingBottom: Platform.OS === 'web' ? 56 : spacing.xl,
  },
  viewerPageBlock: {
    alignItems: 'center',
    gap: spacing.xs,
  },
  viewerPageLabelRow: {
    alignSelf: 'flex-start',
  },
});
