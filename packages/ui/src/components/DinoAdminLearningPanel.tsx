import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radii, spacing, typography } from '../theme/tokens';
import { DinoBadge } from './DinoBadge';
import { DinoButton } from './DinoButton';
import { DinoCard } from './DinoCard';
import { STICKY_THEME_PALETTE, StickyColorTheme } from './DinoStickyNoteCard';
import { DinoBody, DinoHeading, DinoLabel } from './DinoText';
import { DinoTextInput } from './DinoTextInput';

export interface DinoAdminLearningPanelProps {
  apiUrl: string;
  authToken: string;
  onSessionExpired: () => void;
}

interface SubjectItem {
  id: number;
  class_level: number;
  name: string;
}

interface ChapterItem {
  id: number;
  subject_id: number;
  chapter_number: number;
  title: string;
}

interface MaterialItem {
  id: number;
  title: string;
  original_filename: string;
  page_count: number;
}

interface PracticeQuestionItem {
  question: string;
  hint: string;
  answer: string;
}

interface AdminQuizQuestionItem {
  id: number;
  question_order: number;
  question_text: string;
  options: string[];
  correct_option_index: number;
  explanation: string | null;
}

interface AdminLearningTopicItem {
  id: number;
  class_level: number;
  subject_id: number;
  subject_name: string;
  chapter_id: number;
  chapter_number: number;
  chapter_title: string;
  material_id: number | null;
  topic_order: number;
  title: string;
  explanation: string;
  examples: string[];
  practice_questions: PracticeQuestionItem[];
  source_type: string;
  color_theme: StickyColorTheme;
  is_published: boolean;
  quiz_questions: AdminQuizQuestionItem[];
}

const GRADES_1_TO_9 = Array.from({ length: 9 }, (_, idx) => idx + 1);

export function DinoAdminLearningPanel({
  apiUrl,
  authToken,
  onSessionExpired,
}: DinoAdminLearningPanelProps) {
  const [selectedClass, setSelectedClass] = useState<number>(3);
  const [subjects, setSubjects] = useState<SubjectItem[]>([]);
  const [selectedSubjectId, setSelectedSubjectId] = useState<number | null>(null);
  const [chapters, setChapters] = useState<ChapterItem[]>([]);
  const [selectedChapterId, setSelectedChapterId] = useState<number | null>(null);
  const [materials, setMaterials] = useState<MaterialItem[]>([]);
  const [selectedMaterialId, setSelectedMaterialId] = useState<number | null>(null);

  const [newSubjectName, setNewSubjectName] = useState('');
  const [newChapterNum, setNewChapterNum] = useState('1');
  const [newChapterTitle, setNewChapterTitle] = useState('');

  const [sourceMode, setSourceMode] = useState<'text' | 'pdf'>('text');
  const [topicTitle, setTopicTitle] = useState('');
  const [sourceText, setSourceText] = useState('');

  const [topics, setTopics] = useState<AdminLearningTopicItem[]>([]);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [editingTopicId, setEditingTopicId] = useState<number | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editExplanation, setEditExplanation] = useState('');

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
    async (classLevel: number) => {
      const res = await fetch(`${apiUrl}/admin/subjects?class_level=${classLevel}`, {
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

  const loadMaterialsAndTopics = useCallback(
    async (classLevel: number, subjectId: number | null, chapterId: number | null) => {
      const params = new URLSearchParams({ class_level: String(classLevel) });
      if (subjectId !== null) params.set('subject_id', String(subjectId));
      if (chapterId !== null) params.set('chapter_id', String(chapterId));

      const [matRes, topRes] = await Promise.all([
        fetch(`${apiUrl}/admin/materials?${params.toString()}`, {
          headers: authHeaders(),
        }),
        fetch(`${apiUrl}/admin/learning/topics?${params.toString()}`, {
          headers: authHeaders(),
        }),
      ]);
      if (!matRes.ok) {
        await handleApiError(matRes, 'Failed to load PDFs.');
        return;
      }
      if (!topRes.ok) {
        await handleApiError(topRes, 'Failed to load Grades 1-9 topics.');
        return;
      }
      const matList = (await matRes.json()) as MaterialItem[];
      const topList = (await topRes.json()) as AdminLearningTopicItem[];
      setMaterials(matList);
      setSelectedMaterialId((prev) =>
        matList.some((m) => m.id === prev) ? prev : matList[0]?.id ?? null
      );
      setTopics(topList);
    },
    [apiUrl, authHeaders, handleApiError]
  );

  useEffect(() => {
    setErrorMessage(null);
    void loadSubjects(selectedClass);
  }, [selectedClass, loadSubjects]);

  useEffect(() => {
    void loadChapters(selectedSubjectId);
  }, [selectedSubjectId, loadChapters]);

  useEffect(() => {
    void loadMaterialsAndTopics(selectedClass, selectedSubjectId, selectedChapterId);
  }, [selectedClass, selectedSubjectId, selectedChapterId, loadMaterialsAndTopics]);

  async function handleCreateSubject() {
    setErrorMessage(null);
    setStatusMessage(null);
    if (newSubjectName.trim().length < 2) {
      setErrorMessage('Enter a subject name (at least 2 characters).');
      return;
    }
    setBusyAction('subj');
    try {
      const res = await fetch(`${apiUrl}/admin/subjects`, {
        method: 'POST',
        headers: { ...authHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ class_level: selectedClass, name: newSubjectName.trim() }),
      });
      if (!res.ok) {
        await handleApiError(res, 'Could not create subject.');
        return;
      }
      const created = (await res.json()) as SubjectItem;
      setNewSubjectName('');
      setStatusMessage(`Added subject "${created.name}" to Class ${selectedClass}.`);
      await loadSubjects(selectedClass);
      setSelectedSubjectId(created.id);
    } finally {
      setBusyAction(null);
    }
  }

  async function handleCreateChapter() {
    setErrorMessage(null);
    setStatusMessage(null);
    if (selectedSubjectId === null) {
      setErrorMessage('Select or add a subject first.');
      return;
    }
    const chNum = Number.parseInt(newChapterNum, 10);
    if (!Number.isFinite(chNum) || chNum < 1 || newChapterTitle.trim().length < 2) {
      setErrorMessage('Enter a valid chapter number and title.');
      return;
    }
    setBusyAction('chap');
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
      setStatusMessage(`Added Chapter ${created.chapter_number}: "${created.title}".`);
      await loadChapters(selectedSubjectId);
      setSelectedChapterId(created.id);
    } finally {
      setBusyAction(null);
    }
  }

  async function handleCreateTopicFromText() {
    setErrorMessage(null);
    setStatusMessage(null);
    if (selectedSubjectId === null || selectedChapterId === null) {
      setErrorMessage('Select a Subject and Chapter first.');
      return;
    }
    if (topicTitle.trim().length < 2 || sourceText.trim().length < 20) {
      setErrorMessage('Enter a topic title and at least 20 characters of lesson content.');
      return;
    }
    setBusyAction('gen-text');
    try {
      const res = await fetch(`${apiUrl}/admin/learning/topics/from-text`, {
        method: 'POST',
        headers: { ...authHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify({
          class_level: selectedClass,
          subject_id: selectedSubjectId,
          chapter_id: selectedChapterId,
          title: topicTitle.trim(),
          source_text: sourceText.trim(),
        }),
      });
      if (!res.ok) {
        await handleApiError(res, 'Failed to generate learning topic.');
        return;
      }
      const result = await res.json();
      setTopicTitle('');
      setSourceText('');
      setStatusMessage(
        `Created topic "${result.topic.title}" with ${result.topic.quiz_questions.length} quiz questions (${result.engine}). Publish it below when ready!`
      );
      await loadMaterialsAndTopics(selectedClass, selectedSubjectId, selectedChapterId);
    } finally {
      setBusyAction(null);
    }
  }

  async function handleCreateTopicFromPdf() {
    setErrorMessage(null);
    setStatusMessage(null);
    if (selectedMaterialId === null) {
      setErrorMessage('Upload a PDF for this Class/Subject/Chapter in the PDFs tab first.');
      return;
    }
    setBusyAction('gen-pdf');
    try {
      const res = await fetch(`${apiUrl}/admin/learning/topics/from-material`, {
        method: 'POST',
        headers: { ...authHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify({
          material_id: selectedMaterialId,
          title: topicTitle.trim() || undefined,
        }),
      });
      if (!res.ok) {
        await handleApiError(res, 'Failed to create topic from PDF.');
        return;
      }
      const result = await res.json();
      setTopicTitle('');
      setStatusMessage(
        `Created PDF lesson "${result.topic.title}" with ${result.topic.quiz_questions.length} quiz questions (${result.engine}).`
      );
      await loadMaterialsAndTopics(selectedClass, selectedSubjectId, selectedChapterId);
    } finally {
      setBusyAction(null);
    }
  }

  async function handleTogglePublish(topic: AdminLearningTopicItem) {
    setErrorMessage(null);
    setStatusMessage(null);
    setBusyAction(`pub-${topic.id}`);
    try {
      const res = await fetch(`${apiUrl}/admin/learning/topics/${topic.id}/publish`, {
        method: 'POST',
        headers: { ...authHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ publish: !topic.is_published }),
      });
      if (!res.ok) {
        await handleApiError(res, 'Failed to update publish status.');
        return;
      }
      setStatusMessage(
        !topic.is_published
          ? `Published "${topic.title}" for Class ${topic.class_level} students.`
          : `Unpublished "${topic.title}" (hidden from students).`
      );
      await loadMaterialsAndTopics(selectedClass, selectedSubjectId, selectedChapterId);
    } finally {
      setBusyAction(null);
    }
  }

  async function handleSaveEdit(topicId: number) {
    setErrorMessage(null);
    setStatusMessage(null);
    setBusyAction(`save-${topicId}`);
    try {
      const res = await fetch(`${apiUrl}/admin/learning/topics/${topicId}`, {
        method: 'PATCH',
        headers: { ...authHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: editTitle.trim(),
          explanation: editExplanation.trim(),
        }),
      });
      if (!res.ok) {
        await handleApiError(res, 'Failed to update topic.');
        return;
      }
      setEditingTopicId(null);
      setStatusMessage('Saved topic updates.');
      await loadMaterialsAndTopics(selectedClass, selectedSubjectId, selectedChapterId);
    } finally {
      setBusyAction(null);
    }
  }

  async function handleDeleteTopic(topicId: number) {
    setErrorMessage(null);
    setStatusMessage(null);
    setBusyAction(`del-${topicId}`);
    try {
      const res = await fetch(`${apiUrl}/admin/learning/topics/${topicId}`, {
        method: 'DELETE',
        headers: authHeaders(),
      });
      if (!res.ok) {
        await handleApiError(res, 'Failed to delete topic.');
        return;
      }
      setStatusMessage('Deleted learning topic.');
      await loadMaterialsAndTopics(selectedClass, selectedSubjectId, selectedChapterId);
    } finally {
      setBusyAction(null);
    }
  }

  return (
    <View style={styles.container}>
      {errorMessage ? (
        <View style={styles.errorBanner} accessibilityRole="alert">
          <DinoLabel color={colors.error}>{errorMessage}</DinoLabel>
        </View>
      ) : null}

      {statusMessage ? (
        <View style={styles.successBanner}>
          <DinoLabel color={colors.dinoGreenDark}>{statusMessage}</DinoLabel>
        </View>
      ) : null}

      <DinoCard tone="green">
        <View style={styles.sectionGap}>
          <DinoBadge label="Grades 1–9 Learning Studio" tone="green" />
          <DinoHeading variant="h2">Select Class (1–9), Subject &amp; Chapter</DinoHeading>

          <View style={styles.chipsWrap}>
            {GRADES_1_TO_9.map((lvl) => {
              const active = selectedClass === lvl;
              return (
                <Pressable
                  key={lvl}
                  accessibilityRole="button"
                  onPress={() => setSelectedClass(lvl)}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>
                    Class {lvl}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <DinoLabel color={colors.textPrimary}>
            Subject (Class {selectedClass})
          </DinoLabel>
          <View style={styles.chipsWrap}>
            {subjects.length === 0 ? (
              <DinoBody muted>No subjects yet for Class {selectedClass}.</DinoBody>
            ) : (
              subjects.map((s) => {
                const active = selectedSubjectId === s.id;
                return (
                  <Pressable
                    key={s.id}
                    accessibilityRole="button"
                    onPress={() => setSelectedSubjectId(s.id)}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {s.name}
                    </Text>
                  </Pressable>
                );
              })
            )}
          </View>

          <View style={styles.inlineRow}>
            <View style={styles.flexInput}>
              <DinoTextInput
                label="Add Subject"
                placeholder="e.g., English Grammar, Science, Math"
                value={newSubjectName}
                onChangeText={setNewSubjectName}
              />
            </View>
            <DinoButton
              label={busyAction === 'subj' ? 'Adding...' : '+ Add Subject'}
              variant="secondary"
              disabled={busyAction !== null}
              onPress={() => void handleCreateSubject()}
            />
          </View>

          <DinoLabel color={colors.textPrimary}>Chapter</DinoLabel>
          <View style={styles.chipsWrap}>
            {chapters.length === 0 ? (
              <DinoBody muted>No chapters yet for this subject.</DinoBody>
            ) : (
              chapters.map((c) => {
                const active = selectedChapterId === c.id;
                return (
                  <Pressable
                    key={c.id}
                    accessibilityRole="button"
                    onPress={() => setSelectedChapterId(c.id)}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      Ch. {c.chapter_number}: {c.title}
                    </Text>
                  </Pressable>
                );
              })
            )}
          </View>

          <View style={styles.inlineRow}>
            <View style={styles.smallNum}>
              <DinoTextInput
                label="Ch. #"
                value={newChapterNum}
                onChangeText={setNewChapterNum}
                keyboardType="numeric"
              />
            </View>
            <View style={styles.flexInput}>
              <DinoTextInput
                label="Add Chapter"
                placeholder="e.g., Action Verbs & Sentences"
                value={newChapterTitle}
                onChangeText={setNewChapterTitle}
              />
            </View>
            <DinoButton
              label={busyAction === 'chap' ? 'Adding...' : '+ Add Chapter'}
              variant="secondary"
              disabled={busyAction !== null || selectedSubjectId === null}
              onPress={() => void handleCreateChapter()}
            />
          </View>
        </View>
      </DinoCard>

      <DinoCard tone="sky">
        <View style={styles.sectionGap}>
          <DinoBadge label="AI Lesson & Quiz Generator" tone="sky" />
          <DinoHeading variant="h2">Create Grades 1–9 Topic</DinoHeading>

          <View style={styles.actionsRow}>
            <DinoButton
              label="From Text Lesson"
              variant={sourceMode === 'text' ? 'primary' : 'outline'}
              onPress={() => setSourceMode('text')}
            />
            <DinoButton
              label="From Uploaded PDF"
              variant={sourceMode === 'pdf' ? 'primary' : 'outline'}
              onPress={() => setSourceMode('pdf')}
            />
          </View>

          <DinoTextInput
            label="Topic Title"
            placeholder="e.g., Action Verbs in Daily Life"
            value={topicTitle}
            onChangeText={setTopicTitle}
          />

          {sourceMode === 'text' ? (
            <>
              <DinoTextInput
                label="Lesson Source Text"
                placeholder="Paste or write study material here. DinoSpeak will simplify it, create examples, practice questions, and an interactive quiz!"
                value={sourceText}
                onChangeText={setSourceText}
                multiline
                numberOfLines={4}
              />
              <DinoButton
                label={
                  busyAction === 'gen-text'
                    ? 'Generating Lesson & Quiz...'
                    : 'Generate Child-Friendly Lesson & Quiz'
                }
                disabled={busyAction !== null || selectedChapterId === null}
                onPress={() => void handleCreateTopicFromText()}
              />
            </>
          ) : (
            <>
              <DinoLabel color={colors.textPrimary}>
                Select Uploaded PDF (Class {selectedClass})
              </DinoLabel>
              <View style={styles.chipsWrap}>
                {materials.length === 0 ? (
                  <DinoBody muted>
                    No PDFs uploaded for this selection yet (upload one in &ldquo;PDFs
                    &amp; AI Sticky Notes&rdquo;).
                  </DinoBody>
                ) : (
                  materials.map((m) => {
                    const active = selectedMaterialId === m.id;
                    return (
                      <Pressable
                        key={m.id}
                        accessibilityRole="button"
                        onPress={() => setSelectedMaterialId(m.id)}
                        style={[styles.chip, active && styles.chipActive]}
                      >
                        <Text
                          style={[styles.chipText, active && styles.chipTextActive]}
                        >
                          {m.title} ({m.original_filename})
                        </Text>
                      </Pressable>
                    );
                  })
                )}
              </View>
              <DinoButton
                label={
                  busyAction === 'gen-pdf'
                    ? 'Generating from PDF...'
                    : 'Generate Lesson & Quiz from PDF'
                }
                disabled={busyAction !== null || selectedMaterialId === null}
                onPress={() => void handleCreateTopicFromPdf()}
              />
            </>
          )}
        </View>
      </DinoCard>

      <DinoCard tone="amber">
        <View style={styles.sectionGap}>
          <DinoBadge label="Manage & Publish Topics" tone="amber" />
          <DinoHeading variant="h2">
            Class {selectedClass} Topics ({topics.length})
          </DinoHeading>

          {topics.length === 0 ? (
            <DinoBody muted>
              No learning topics created for this selection yet.
            </DinoBody>
          ) : (
            <View style={styles.topicsStack}>
              {topics.map((topic) => {
                const pal =
                  STICKY_THEME_PALETTE[topic.color_theme] ??
                  STICKY_THEME_PALETTE.dino_green;
                const isEditing = editingTopicId === topic.id;
                return (
                  <View
                    key={topic.id}
                    style={[
                      styles.topicCard,
                      { backgroundColor: pal.paper, borderColor: pal.border },
                    ]}
                  >
                    <View style={styles.topicHeader}>
                      <View style={styles.topicMeta}>
                        <DinoBadge
                          label={`${topic.subject_name} • Ch. ${topic.chapter_number}`}
                          tone="sky"
                        />
                        <DinoBadge
                          label={topic.source_type === 'pdf' ? 'PDF Lesson' : 'Text Lesson'}
                          tone="lavender"
                        />
                      </View>
                      <DinoBadge
                        label={
                          topic.is_published
                            ? 'Published'
                            : 'Draft (Hidden from Students)'
                        }
                        tone={topic.is_published ? 'green' : 'amber'}
                      />
                    </View>

                    {isEditing ? (
                      <View style={styles.editBox}>
                        <DinoTextInput
                          label="Topic Title"
                          value={editTitle}
                          onChangeText={setEditTitle}
                        />
                        <DinoTextInput
                          label="Child-Friendly Explanation"
                          value={editExplanation}
                          onChangeText={setEditExplanation}
                          multiline
                          numberOfLines={3}
                        />
                        <View style={styles.actionsRow}>
                          <DinoButton
                            label="Save Changes"
                            disabled={busyAction !== null}
                            onPress={() => void handleSaveEdit(topic.id)}
                          />
                          <DinoButton
                            label="Cancel"
                            variant="outline"
                            onPress={() => setEditingTopicId(null)}
                          />
                        </View>
                      </View>
                    ) : (
                      <>
                        <DinoHeading variant="h3">{topic.title}</DinoHeading>
                        <DinoBody>{topic.explanation}</DinoBody>
                        <DinoLabel caption color={colors.textSecondary}>
                          Examples: {topic.examples.length} | Practice Questions:{' '}
                          {topic.practice_questions.length} | Quiz Questions:{' '}
                          {topic.quiz_questions.length}
                        </DinoLabel>

                        <View style={styles.actionsRow}>
                          <DinoButton
                            label={
                              topic.is_published ? 'Unpublish' : 'Approve & Publish'
                            }
                            variant={topic.is_published ? 'outline' : 'primary'}
                            disabled={busyAction !== null}
                            onPress={() => void handleTogglePublish(topic)}
                          />
                          <DinoButton
                            label="Edit Topic"
                            variant="secondary"
                            onPress={() => {
                              setEditingTopicId(topic.id);
                              setEditTitle(topic.title);
                              setEditExplanation(topic.explanation);
                            }}
                          />
                          <DinoButton
                            label="Delete"
                            variant="outline"
                            disabled={busyAction !== null}
                            onPress={() => void handleDeleteTopic(topic.id)}
                          />
                        </View>
                      </>
                    )}
                  </View>
                );
              })}
            </View>
          )}
        </View>
      </DinoCard>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.lg },
  sectionGap: { gap: spacing.md, paddingTop: spacing.xs },
  errorBanner: {
    backgroundColor: colors.errorSoft,
    borderColor: colors.error,
    borderWidth: 1,
    borderRadius: radii.md,
    padding: spacing.md,
  },
  successBanner: {
    backgroundColor: colors.successSoft,
    borderColor: colors.success,
    borderWidth: 1,
    borderRadius: radii.md,
    padding: spacing.md,
  },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    minHeight: 40,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radii.pill,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    justifyContent: 'center',
  },
  chipActive: { backgroundColor: colors.dinoGreen, borderColor: colors.dinoGreenDark },
  chipText: { ...typography.caption, fontWeight: '700', color: colors.textPrimary },
  chipTextActive: { color: colors.textOnPrimary },
  inlineRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-end',
    gap: spacing.sm,
  },
  flexInput: { flex: 1, minWidth: 180 },
  smallNum: { width: 88 },
  actionsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  topicsStack: { gap: spacing.md },
  topicCard: {
    borderRadius: radii.lg,
    borderWidth: 2,
    padding: spacing.md,
    gap: spacing.sm,
  },
  topicHeader: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: spacing.xs,
  },
  topicMeta: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  editBox: { gap: spacing.sm },
});
