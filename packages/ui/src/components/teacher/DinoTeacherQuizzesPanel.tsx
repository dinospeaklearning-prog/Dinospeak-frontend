import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useLanguage } from '../../theme/LanguageContext';
import { radii } from '../../theme/tokens';
import { TeacherAssignmentOut, TeacherQuizQuestionForm } from '../academy/AcademyTypes';

export interface DinoTeacherQuizzesPanelProps {
  apiUrl: string;
  teacherToken: string;
  eligibleClasses: number[];
  defaultSubject: string;
  defaultBoard: string;
  assignedClasses: Array<{
    id: number;
    title: string;
    class_level: number;
    subject: string;
    board?: string;
    chapter?: string;
    topic?: string;
    class_label?: string;
    is_course_batch_class?: boolean;
  }>;
  initialClassId?: number | null;
  onSessionExpired?: () => void;
  onQuizSaved?: () => void;
}

const makeBlankQ = (pts = 10, sec = 30): TeacherQuizQuestionForm => ({
  question_en: '',
  options_en: ['', '', '', ''],
  correct_index: 0,
  explanation_en: '',
  points: pts,
  time_limit_sec: sec,
});

export function DinoTeacherQuizzesPanel({
  apiUrl,
  teacherToken,
  eligibleClasses,
  defaultSubject,
  defaultBoard,
  assignedClasses,
  initialClassId,
  onSessionExpired,
  onQuizSaved,
}: DinoTeacherQuizzesPanelProps) {
  const { t } = useLanguage();
  const [kindTab, setKindTab] = useState<'quiz' | 'homework'>('quiz');
  const [items, setItems] = useState<TeacherAssignmentOut[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);

  const initialClsObj =
    assignedClasses.find((ac) => ac.id === initialClassId) || assignedClasses[0] || null;

  // Form states
  const [title, setTitle] = useState('');
  const [classLevel, setClassLevel] = useState<number>(
    initialClsObj?.class_level || eligibleClasses[0] || 10
  );
  const [linkedClassId, setLinkedClassId] = useState<number | null>(initialClsObj?.id ?? null);
  const [subject, setSubject] = useState(initialClsObj?.subject || defaultSubject || 'English');
  const [board, setBoard] = useState(initialClsObj?.board || defaultBoard || 'Tamil Nadu State Board');
  const [chapter, setChapter] = useState(initialClsObj?.chapter || '');
  const [topic, setTopic] = useState(initialClsObj?.topic || '');
  const [instructions, setInstructions] = useState('');
  const [ptsPerQ, setPtsPerQ] = useState('10');
  const [timeLimitSec, setTimeLimitSec] = useState('30');
  const [maxMarks, setMaxMarks] = useState('20');
  const [questions, setQuestions] = useState<TeacherQuizQuestionForm[]>([makeBlankQ(10, 30)]);

  useEffect(() => {
    if (!initialClassId) return;
    const match = assignedClasses.find((ac) => ac.id === initialClassId);
    if (match) {
      setKindTab('quiz');
      setLinkedClassId(match.id);
      setClassLevel(match.class_level);
      setSubject(match.subject || 'English');
      if (match.board) setBoard(match.board);
      if (match.chapter) setChapter(match.chapter);
      if (match.topic) setTopic(match.topic);
    }
  }, [initialClassId, assignedClasses]);

  // Submissions & Grading Modal
  const [subModalItem, setSubModalItem] = useState<TeacherAssignmentOut | null>(null);
  const [submissions, setSubmissions] = useState<Array<Record<string, any>>>([]);
  const [loadingSubs, setLoadingSubs] = useState(false);
  const [gradeTarget, setGradeTarget] = useState<Record<string, any> | null>(null);
  const [gradeMarks, setGradeMarks] = useState('');
  const [gradeFeedback, setGradeFeedback] = useState('');

  const classChoices = eligibleClasses.length > 0 ? eligibleClasses : [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

  const loadAssignments = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`${apiUrl}/teacher/academy/assignments?kind=${kindTab}`, {
        headers: { Authorization: `Bearer ${teacherToken}` },
      });
      if (res.status === 401) {
        onSessionExpired?.();
        return;
      }
      if (res.ok) {
        setItems((await res.json()) as TeacherAssignmentOut[]);
      } else {
        const err = await res.json().catch(() => null);
        setErrMsg(
          err?.detail ||
            err?.error?.message ||
            t('Unable to load saved quizzes.', 'சேமித்த வினாடி-வினா பட்டியலை ஏற்ற முடியவில்லை.')
        );
      }
    } catch {
      setErrMsg(t('Network error while loading quizzes.', 'வலையமைப்பு பிழை காரணமாக ஏற்ற முடியவில்லை.'));
    } finally {
      setLoading(false);
    }
  }, [apiUrl, kindTab, onSessionExpired, teacherToken]);

  useEffect(() => {
    void loadAssignments();
  }, [loadAssignments]);

  function resetForm() {
    setEditingId(null);
    setTitle('');
    setChapter('');
    setTopic('');
    setInstructions('');
    setPtsPerQ('10');
    setTimeLimitSec('30');
    setMaxMarks('20');
    setQuestions([makeBlankQ(10, 30)]);
    setPreviewOpen(false);
    setErrMsg(null);
  }

  function startEdit(it: TeacherAssignmentOut) {
    setEditingId(it.id);
    setKindTab(it.kind);
    setTitle(it.title);
    setClassLevel(it.class_level);
    setLinkedClassId(it.academy_class_id ?? null);
    setSubject(it.subject);
    setBoard(it.board || 'Tamil Nadu State Board');
    setChapter(it.chapter || '');
    setTopic(it.topic || '');
    setInstructions(it.instructions || '');
    setPtsPerQ(String(it.points_per_question || 10));
    setTimeLimitSec(String(it.time_limit_sec || 30));
    setMaxMarks(String(it.max_marks || 20));
    setQuestions(
      it.questions_json?.length
        ? it.questions_json.map((q) => ({
            question_en: q.question_en || '',
            options_en: [
              q.options_en?.[0] || '',
              q.options_en?.[1] || '',
              q.options_en?.[2] || '',
              q.options_en?.[3] || '',
            ],
            correct_index: Number(q.correct_index ?? 0),
            explanation_en: q.explanation_en || '',
            points: Number(q.points || it.points_per_question || 10),
            time_limit_sec: Number(q.time_limit_sec || it.time_limit_sec || 30),
          }))
        : [makeBlankQ(10, 30)]
    );
    setErrMsg(null);
    setBanner(null);
  }

  async function handleSave(publish: boolean) {
    if (saving) return;
    setErrMsg(null);
    setBanner(null);
    if (title.trim().length < 2) {
      setErrMsg(t('Enter a valid title.', 'சரியான தலைப்பை உள்ளிடவும்.'));
      return;
    }
    const pts = Math.max(1, Number(ptsPerQ) || 10);
    const tsec = Math.max(10, Math.min(300, Number(timeLimitSec) || 30));
    if (kindTab === 'quiz') {
      for (let i = 0; i < questions.length; i += 1) {
        const q = questions[i];
        if (!q.question_en.trim() || q.options_en.some((o) => !o.trim())) {
          setErrMsg(
            t(
              `Question ${i + 1}: enter the question and all 4 answer options.`,
              `கேள்வி ${i + 1}: கேள்வி மற்றும் 4 விருப்பங்களையும் உள்ளிடவும்.`
            )
          );
          return;
        }
      }
    }

    setSaving(true);
    try {
      const payload = {
        academy_class_id: linkedClassId,
        kind: kindTab,
        class_level: classLevel,
        board,
        subject: subject.trim() || 'English',
        chapter: chapter.trim(),
        topic: topic.trim(),
        title: title.trim(),
        instructions: instructions.trim(),
        points_per_question: pts,
        time_limit_sec: tsec,
        max_marks: Math.max(1, Number(maxMarks) || 20),
        xp_reward: 30,
        publish,
        questions:
          kindTab === 'quiz'
            ? questions.map((q) => ({
                ...q,
                question_en: q.question_en.trim(),
                options_en: q.options_en.map((o) => o.trim()),
                explanation_en: q.explanation_en.trim(),
                points: q.points || pts,
                time_limit_sec: q.time_limit_sec || tsec,
              }))
            : [],
      };
      const url = editingId
        ? `${apiUrl}/teacher/academy/assignments/${editingId}`
        : `${apiUrl}/teacher/academy/assignments`;
      const res = await fetch(url, {
        method: editingId ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${teacherToken}` },
        body: JSON.stringify(payload),
      });
      if (res.status === 401) {
        onSessionExpired?.();
        return;
      }
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setErrMsg(err?.detail || err?.error?.message || 'Save failed.');
        return;
      }
      const savedRow = (await res.json().catch(() => null)) as TeacherAssignmentOut | null;
      resetForm();
      if (savedRow && publish && savedRow.is_published === false) {
        setErrMsg(t('Quiz saved as draft only. Please check questions and click Save & Ready again.', 'வினாடி-வினா வரைவாக மட்டுமே சேமிக்கப்பட்டது.'));
      }
      setBanner(
        publish
          ? t('Saved & published! Ready for Live Classroom or Student Portal.', 'சேமிக்கப்பட்டு வெளியிடப்பட்டது!')
          : t('Saved as draft.', 'வரைவாக சேமிக்கப்பட்டது.')
      );
      await loadAssignments();
      onQuizSaved?.();
    } catch {
      setErrMsg(
        t(
          'Network error while saving quiz. Please try again.',
          'சேமிக்கும்போது பிழை ஏற்பட்டது. மீண்டும் முயலவும்.'
        )
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: number) {
    const res = await fetch(`${apiUrl}/teacher/academy/assignments/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${teacherToken}` },
    });
    if (res.ok) {
      await loadAssignments();
    }
  }

  async function openSubmissions(it: TeacherAssignmentOut) {
    setSubModalItem(it);
    setLoadingSubs(true);
    try {
      const res = await fetch(`${apiUrl}/teacher/academy/assignments/${it.id}/submissions`, {
        headers: { Authorization: `Bearer ${teacherToken}` },
      });
      if (res.ok) setSubmissions((await res.json()) as Array<Record<string, any>>);
    } finally {
      setLoadingSubs(false);
    }
  }

  async function submitTeacherGrade() {
    if (!gradeTarget || !subModalItem) return;
    const res = await fetch(`${apiUrl}/teacher/academy/submissions/${gradeTarget.id}/grade`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${teacherToken}` },
      body: JSON.stringify({
        teacher_marks: Math.max(0, Number(gradeMarks) || 0),
        teacher_feedback: gradeFeedback.trim(),
        award_xp: false,
      }),
    });
    if (res.ok) {
      setGradeTarget(null);
      await openSubmissions(subModalItem);
    }
  }

  return (
    <View style={styles.wrap}>
      {/* SWITCHER: QUIZ VS HOMEWORK */}
      <View style={styles.modeRow}>
        <Pressable
          onPress={() => {
            setKindTab('quiz');
            resetForm();
          }}
          style={[styles.modeBtn, kindTab === 'quiz' && styles.modeBtnActive]}
        >
          <Text style={[styles.modeTxt, kindTab === 'quiz' && styles.modeTxtActive]}>
            🏆 {t('Create & Manage Quizzes', 'வினாடி-வினா உருவாக்கு')}
          </Text>
        </Pressable>
        <Pressable
          onPress={() => {
            setKindTab('homework');
            resetForm();
          }}
          style={[styles.modeBtn, kindTab === 'homework' && styles.modeBtnActive]}
        >
          <Text style={[styles.modeTxt, kindTab === 'homework' && styles.modeTxtActive]}>
            📝 {t('Homework & Grading', 'வீட்டுப்பாடம் & மதிப்பீடு')}
          </Text>
        </Pressable>
      </View>

      {banner ? (
        <View style={styles.okBox}>
          <Text style={styles.okTxt}>✅ {banner}</Text>
        </View>
      ) : null}
      {errMsg ? (
        <View style={styles.errBox}>
          <Text style={styles.errTxt}>⚠️ {errMsg}</Text>
        </View>
      ) : null}

      {/* BUILDER FORM */}
      <View style={styles.card}>
        <Text style={styles.sectionHeading}>
          {editingId
            ? kindTab === 'quiz'
              ? t('Edit Quiz', 'வினாடி-வினாவைத் திருத்து')
              : t('Edit Homework', 'வீட்டுப்பாடத்தைத் திருத்து')
            : kindTab === 'quiz'
              ? t('Create New Interactive Quiz', 'புதிய வினாடி-வினா உருவாக்கு')
              : t('Create New Homework Task', 'புதிய வீட்டுப்பாடம் உருவாக்கு')}
        </Text>

        <Text style={styles.lbl}>{t('Title *', 'தலைப்பு *')}</Text>
        <TextInput
          value={title}
          onChangeText={setTitle}
          placeholder={kindTab === 'quiz' ? 'e.g. Newton Laws Quick Quiz' : 'e.g. Chapter 1 Essay'}
          style={styles.input}
        />

        <Text style={styles.lbl}>{t('Assigned Class *', 'ஒதுக்கப்பட்ட வகுப்பு *')}</Text>
        <View style={styles.chipRow}>
          {classChoices.map((lvl) => (
            <Pressable
              key={lvl}
              onPress={() => setClassLevel(lvl)}
              style={[styles.chip, classLevel === lvl && styles.chipActive]}
            >
              <Text style={[styles.chipTxt, classLevel === lvl && styles.chipTxtActive]}>Class {lvl}</Text>
            </Pressable>
          ))}
        </View>

        {assignedClasses.length > 0 ? (
          <>
            <Text style={styles.lbl}>{t('Link to Course / Batch / Scheduled Class *', 'பாடம் / குழு / வகுப்புடன் இணைக்க *')}</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
              <Pressable
                onPress={() => setLinkedClassId(null)}
                style={[styles.chip, linkedClassId === null && styles.chipActive]}
              >
                <Text style={[styles.chipTxt, linkedClassId === null && styles.chipTxtActive]}>General</Text>
              </Pressable>
              {assignedClasses.map((ac) => (
                <Pressable
                  key={ac.id}
                  onPress={() => {
                    setLinkedClassId(ac.id);
                    setClassLevel(ac.class_level);
                    setSubject(ac.subject);
                    if (ac.board) setBoard(ac.board);
                    if (ac.topic && !topic) setTopic(ac.topic);
                    if (ac.chapter && !chapter) setChapter(ac.chapter);
                  }}
                  style={[styles.chip, linkedClassId === ac.id && styles.chipActive]}
                >
                  <Text style={[styles.chipTxt, linkedClassId === ac.id && styles.chipTxtActive]}>
                    {ac.is_course_batch_class && ac.board ? `${ac.board} — ${ac.title}` : `${ac.class_label || `Class ${ac.class_level}`} • ${ac.title}`}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          </>
        ) : null}

        <View style={styles.grid2}>
          <View style={{ flex: 1, minWidth: 160 }}>
            <Text style={styles.lbl}>{t('Subject *', 'பாடம் *')}</Text>
            <TextInput value={subject} onChangeText={setSubject} placeholder="English / Science" style={styles.input} />
          </View>
          <View style={{ flex: 1, minWidth: 160 }}>
            <Text style={styles.lbl}>{t('Chapter / Lesson', 'அத்தியாயம்')}</Text>
            <TextInput value={chapter} onChangeText={setChapter} placeholder="Chapter 1" style={styles.input} />
          </View>
          <View style={{ flex: 1, minWidth: 160 }}>
            <Text style={styles.lbl}>{t('Topic', 'தலைப்பு')}</Text>
            <TextInput value={topic} onChangeText={setTopic} placeholder="Topic name" style={styles.input} />
          </View>
          <View style={{ flex: 1, minWidth: 160 }}>
            <Text style={styles.lbl}>{t('Board', 'வாரியம்')}</Text>
            <TextInput value={board} onChangeText={setBoard} style={styles.input} />
          </View>
        </View>

        <Text style={styles.lbl}>{t('Description / Instructions', 'விளக்கம் / வழிமுறைகள்')}</Text>
        <TextInput
          value={instructions}
          onChangeText={setInstructions}
          multiline
          placeholder={t('Write helpful notes for students...', 'மாணவர்களுக்கான குறிப்புகளை எழுதவும்...')}
          style={[styles.input, { minHeight: 56 }]}
        />

        {kindTab === 'quiz' ? (
          <>
            <View style={styles.grid2}>
              <View style={{ flex: 1, minWidth: 115 }}>
                <Text style={styles.lbl}>{t('Default Points / Q', 'கேள்விக்கு மதிப்பெண்')}</Text>
                <TextInput value={ptsPerQ} onChangeText={setPtsPerQ} keyboardType="numeric" style={styles.input} />
              </View>
              <View style={{ flex: 1, minWidth: 115 }}>
                <Text style={styles.lbl}>{t('Time / Question (sec)', 'நேரம் / கேள்வி (வினாடி)')}</Text>
                <TextInput value={timeLimitSec} onChangeText={setTimeLimitSec} keyboardType="numeric" style={styles.input} />
              </View>
              <View style={{ flex: 1, minWidth: 150 }}>
                <Text style={styles.lbl}>{t('Quick No. of Questions', 'கேள்விகளின் எண்ணிக்கை')}</Text>
                <View style={styles.chipRow}>
                  {[3, 5, 10].map((targetCnt) => (
                    <Pressable
                      key={targetCnt}
                      onPress={() =>
                        setQuestions((prev) => {
                          if (prev.length >= targetCnt) return prev.slice(0, targetCnt);
                          const extras = Array.from({ length: targetCnt - prev.length }, () =>
                            makeBlankQ(Number(ptsPerQ) || 10, Number(timeLimitSec) || 30)
                          );
                          return [...prev, ...extras];
                        })
                      }
                      style={[styles.chip, questions.length === targetCnt && styles.chipActive]}
                    >
                      <Text style={[styles.chipTxt, questions.length === targetCnt && styles.chipTxtActive]}>
                        {targetCnt} Qs
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            </View>

            <View style={styles.rowBetween}>
              <Text style={styles.sectionHeading}>
                ❓ {t(`Questions (${questions.length})`, `கேள்விகள் (${questions.length})`)}
              </Text>
              <Pressable
                onPress={() =>
                  setQuestions((prev) => [...prev, makeBlankQ(Number(ptsPerQ) || 10, Number(timeLimitSec) || 30)])
                }
                style={styles.addQBtn}
              >
                <Text style={styles.addQBtnTxt}>+ {t('Add Question', 'கேள்வி சேர்')}</Text>
              </Pressable>
            </View>

            {questions.map((q, qIdx) => (
              <View key={qIdx} style={styles.qBox}>
                <View style={styles.rowBetween}>
                  <Text style={styles.qBadge}>Question {qIdx + 1}</Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Pressable
                      disabled={qIdx === 0}
                      onPress={() =>
                        setQuestions((prev) => {
                          if (qIdx === 0) return prev;
                          const copy = [...prev];
                          [copy[qIdx - 1], copy[qIdx]] = [copy[qIdx], copy[qIdx - 1]];
                          return copy;
                        })
                      }
                      style={[styles.reorderBtn, qIdx === 0 && { opacity: 0.35 }]}
                    >
                      <Text style={styles.reorderTxt}>↑</Text>
                    </Pressable>
                    <Pressable
                      disabled={qIdx === questions.length - 1}
                      onPress={() =>
                        setQuestions((prev) => {
                          if (qIdx >= prev.length - 1) return prev;
                          const copy = [...prev];
                          [copy[qIdx], copy[qIdx + 1]] = [copy[qIdx + 1], copy[qIdx]];
                          return copy;
                        })
                      }
                      style={[styles.reorderBtn, qIdx === questions.length - 1 && { opacity: 0.35 }]}
                    >
                      <Text style={styles.reorderTxt}>↓</Text>
                    </Pressable>
                    {questions.length > 1 ? (
                      <Pressable onPress={() => setQuestions((prev) => prev.filter((_, i) => i !== qIdx))}>
                        <Text style={styles.removeTxt}>🗑️ {t('Remove', 'நீக்கு')}</Text>
                      </Pressable>
                    ) : null}
                  </View>
                </View>

                <TextInput
                  value={q.question_en}
                  onChangeText={(val) =>
                    setQuestions((prev) => prev.map((it, i) => (i === qIdx ? { ...it, question_en: val } : it)))
                  }
                  placeholder={t('Enter quiz question...', 'கேள்வியை உள்ளிடவும்...')}
                  style={styles.input}
                />

                <View style={styles.grid2}>
                  {q.options_en.map((opt, oIdx) => {
                    const isRight = q.correct_index === oIdx;
                    return (
                      <View key={oIdx} style={styles.optRow}>
                        <Pressable
                          onPress={() =>
                            setQuestions((prev) =>
                              prev.map((it, i) => (i === qIdx ? { ...it, correct_index: oIdx } : it))
                            )
                          }
                          style={[styles.corrCircle, isRight && styles.corrCircleActive]}
                        >
                          <Text style={[styles.corrTxt, isRight && { color: '#FFFFFF' }]}>
                            {String.fromCharCode(65 + oIdx)}
                          </Text>
                        </Pressable>
                        <TextInput
                          value={opt}
                          onChangeText={(val) =>
                            setQuestions((prev) =>
                              prev.map((it, i) => {
                                if (i !== qIdx) return it;
                                const nextOpts = [...it.options_en] as [string, string, string, string];
                                nextOpts[oIdx] = val;
                                return { ...it, options_en: nextOpts };
                              })
                            )
                          }
                          placeholder={`Option ${String.fromCharCode(65 + oIdx)} ${isRight ? '(Correct)' : ''}`}
                          style={[styles.input, { flex: 1 }]}
                        />
                      </View>
                    );
                  })}
                </View>

                <TextInput
                  value={q.explanation_en}
                  onChangeText={(val) =>
                    setQuestions((prev) => prev.map((it, i) => (i === qIdx ? { ...it, explanation_en: val } : it)))
                  }
                  placeholder={t('Answer explanation shown after reveal...', 'விடை விளக்கம் (விருப்பம்)...')}
                  style={styles.input}
                />
              </View>
            ))}
          </>
        ) : (
          <View style={styles.grid2}>
            <View style={{ flex: 1, minWidth: 140 }}>
              <Text style={styles.lbl}>{t('Max Marks', 'அதிகபட்ச மதிப்பெண்')}</Text>
              <TextInput value={maxMarks} onChangeText={setMaxMarks} keyboardType="numeric" style={styles.input} />
            </View>
          </View>
        )}

        <View style={styles.formActions}>
          {kindTab === 'quiz' ? (
            <Pressable onPress={() => setPreviewOpen((v) => !v)} style={styles.btnPreview}>
              <Text style={styles.btnPreviewTxt}>👁 {previewOpen ? t('Hide Preview', 'மறை') : t('Preview Quiz', 'முன்னோட்டம்')}</Text>
            </Pressable>
          ) : null}
          {editingId ? (
            <Pressable onPress={resetForm} style={styles.btnDraft}>
              <Text style={styles.btnDraftTxt}>{t('Cancel Edit', 'ரத்து செய்')}</Text>
            </Pressable>
          ) : null}
          <Pressable disabled={saving} onPress={() => void handleSave(false)} style={styles.btnDraft}>
            <Text style={styles.btnDraftTxt}>{t('Save as Draft', 'வரைவாக சேமி')}</Text>
          </Pressable>
          <Pressable disabled={saving} onPress={() => void handleSave(true)} style={styles.btnSave}>
            <Text style={styles.btnSaveTxt}>
              {saving ? '...' : kindTab === 'quiz' ? `✅ ${t('Save & Ready', 'சேமி & தயார்')}` : `🚀 ${t('Publish Homework', 'வெளியிடு')}`}
            </Text>
          </Pressable>
        </View>

        {previewOpen && kindTab === 'quiz' ? (
          <View style={styles.previewCard}>
            <Text style={styles.sectionHeading}>👁 {t('Quiz Preview:', 'முன்னோட்டம்:')} {title || 'Untitled'}</Text>
            {questions.map((q, idx) => (
              <View key={idx} style={{ gap: 2 }}>
                <Text style={{ fontWeight: '900', color: '#0F172A' }}>
                  Q{idx + 1}. {q.question_en}
                </Text>
                <Text style={{ fontSize: 12, color: '#334155' }}>
                  {q.options_en.map((o, i) => `${String.fromCharCode(65 + i)}) ${o}${i === q.correct_index ? ' ✓' : ''}`).join('  |  ')}
                </Text>
              </View>
            ))}
          </View>
        ) : null}
      </View>

      {/* EXISTING QUIZZES / HOMEWORK LIST */}
      <View style={styles.card}>
        <Text style={styles.sectionHeading}>
          📚 {kindTab === 'quiz' ? t('My Saved Quizzes', 'என் வினாடி-வினாக்கள்') : t('My Homework Tasks', 'என் வீட்டுப்பாடங்கள்')} ({items.length})
        </Text>
        {loading ? (
          <ActivityIndicator color="#16A34A" />
        ) : items.length === 0 ? (
          <Text style={styles.emptyTxt}>{t('Nothing created yet.', 'இன்னும் எதுவும் உருவாக்கப்படவில்லை.')}</Text>
        ) : (
          items.map((it) => (
            <View key={it.id} style={styles.itemRow}>
              <View style={{ flex: 1, gap: 2 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  <Text style={styles.itemTitle}>{it.title}</Text>
                  <View style={[styles.badge, it.is_published ? styles.badgePub : styles.badgeDraft]}>
                    <Text style={styles.badgeTxt}>{it.is_published ? t('READY', 'தயார்') : t('DRAFT', 'வரைவு')}</Text>
                  </View>
                </View>
                <Text style={styles.itemMeta}>
                  {it.class_label} • {it.subject} {it.chapter ? `• ${it.chapter}` : ''} •{' '}
                  {it.kind === 'quiz' ? `${it.questions_count} Qs • ${it.time_limit_sec}s/Q` : `${it.max_marks} Marks`} •{' '}
                  {it.submissions_count} {t('Submissions', 'சமர்ப்பிப்புகள்')}
                </Text>
              </View>
              <View style={styles.itemBtns}>
                <Pressable onPress={() => void openSubmissions(it)} style={styles.miniBlue}>
                  <Text style={styles.miniBlueTxt}>📋 {t('Results', 'முடிவுகள்')}</Text>
                </Pressable>
                <Pressable onPress={() => startEdit(it)} style={styles.miniEdit}>
                  <Text style={styles.miniEditTxt}>✏️</Text>
                </Pressable>
                <Pressable onPress={() => void handleDelete(it.id)} style={styles.miniDel}>
                  <Text style={styles.miniDelTxt}>🗑️</Text>
                </Pressable>
              </View>
            </View>
          ))
        )}
      </View>

      {/* SUBMISSIONS & GRADING MODAL */}
      <Modal visible={Boolean(subModalItem)} transparent animationType="fade" onRequestClose={() => setSubModalItem(null)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.rowBetween}>
              <Text style={styles.sectionHeading}>📋 {subModalItem?.title} — {t('Submissions', 'சமர்ப்பிப்புகள்')}</Text>
              <Pressable onPress={() => setSubModalItem(null)}>
                <Text style={{ fontSize: 18, fontWeight: '900' }}>✕</Text>
              </Pressable>
            </View>
            <ScrollView style={{ maxHeight: 340 }} contentContainerStyle={{ gap: 8 }}>
              {loadingSubs ? (
                <ActivityIndicator color="#16A34A" />
              ) : submissions.length === 0 ? (
                <Text style={styles.emptyTxt}>{t('No student submissions yet.', 'இன்னும் மாணவர் சமர்ப்பிப்புகள் இல்லை.')}</Text>
              ) : (
                submissions.map((s) => (
                  <View key={s.id} style={styles.subCard}>
                    <View style={styles.rowBetween}>
                      <Text style={{ fontWeight: '900', color: '#0F172A' }}>
                        {s.student_name} (Class {s.class_level})
                      </Text>
                      <Text style={{ fontWeight: '800', color: s.status === 'graded' ? '#15803D' : '#D97706' }}>
                        {s.teacher_marks ?? s.auto_score ?? 'Pending'} / {s.max_marks}
                      </Text>
                    </View>
                    {s.text_answer ? <Text style={{ fontSize: 12.5, color: '#334155' }}>{s.text_answer}</Text> : null}
                    {s.teacher_feedback ? (
                      <Text style={{ fontSize: 12, color: '#15803D', fontWeight: '700' }}>💬 {s.teacher_feedback}</Text>
                    ) : null}
                    <Pressable
                      onPress={() => {
                        setGradeTarget(s);
                        setGradeMarks(String(s.teacher_marks ?? s.auto_score ?? s.max_marks));
                        setGradeFeedback(s.teacher_feedback || '');
                      }}
                      style={styles.miniBlue}
                    >
                      <Text style={styles.miniBlueTxt}>✏️ {t('Grade / Feedback', 'மதிப்பெண் வழங்க')}</Text>
                    </Pressable>
                  </View>
                ))
              )}
            </ScrollView>

            {gradeTarget ? (
              <View style={styles.gradeBox}>
                <Text style={{ fontWeight: '900', color: '#064E3B' }}>
                  Grade {gradeTarget.student_name} (Max {gradeTarget.max_marks})
                </Text>
                <TextInput value={gradeMarks} onChangeText={setGradeMarks} keyboardType="numeric" placeholder="Marks" style={styles.input} />
                <TextInput value={gradeFeedback} onChangeText={setGradeFeedback} placeholder="Feedback..." style={styles.input} />
                <View style={styles.formActions}>
                  <Pressable onPress={() => setGradeTarget(null)} style={styles.btnDraft}>
                    <Text style={styles.btnDraftTxt}>{t('Cancel', 'ரத்து')}</Text>
                  </Pressable>
                  <Pressable onPress={() => void submitTeacherGrade()} style={styles.btnSave}>
                    <Text style={styles.btnSaveTxt}>{t('Save Grade', 'சேமி')}</Text>
                  </Pressable>
                </View>
              </View>
            ) : null}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 14 },
  modeRow: { flexDirection: 'row', gap: 10, flexWrap: 'wrap' },
  modeBtn: {
    flex: 1,
    minWidth: 180,
    backgroundColor: '#F1F5F9',
    borderRadius: radii.pill,
    paddingVertical: 10,
    paddingHorizontal: 14,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
  },
  modeBtnActive: { backgroundColor: '#16A34A', borderColor: '#15803D' },
  modeTxt: { fontSize: 13.5, fontWeight: '900', color: '#334155' },
  modeTxtActive: { color: '#FFFFFF' },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: '#BBF7D0',
    padding: 16,
    gap: 10,
  },
  sectionHeading: { fontSize: 16, fontWeight: '900', color: '#064E3B' },
  lbl: { fontSize: 12, fontWeight: '800', color: '#334155', marginTop: 2 },
  input: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    borderRadius: 11,
    paddingHorizontal: 11,
    paddingVertical: 8,
    fontSize: 13.5,
    color: '#0F172A',
  },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { backgroundColor: '#F1F5F9', borderRadius: radii.pill, paddingHorizontal: 11, paddingVertical: 5, borderWidth: 1, borderColor: '#CBD5E1' },
  chipActive: { backgroundColor: '#15803D', borderColor: '#14532D' },
  chipTxt: { fontSize: 12, fontWeight: '800', color: '#334155' },
  chipTxtActive: { color: '#FFFFFF' },
  grid2: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  addQBtn: { backgroundColor: '#0284C7', borderRadius: radii.pill, paddingHorizontal: 12, paddingVertical: 6 },
  addQBtnTxt: { color: '#FFFFFF', fontSize: 12, fontWeight: '900' },
  qBox: { backgroundColor: '#F0FDF4', borderRadius: 14, borderWidth: 1.5, borderColor: '#86EFAC', padding: 12, gap: 8 },
  qBadge: { fontSize: 13, fontWeight: '900', color: '#065F46' },
  reorderBtn: {
    backgroundColor: '#E2E8F0',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  reorderTxt: { fontSize: 12, fontWeight: '900', color: '#1E293B' },
  removeTxt: { fontSize: 12, fontWeight: '800', color: '#DC2626' },
  optRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1, minWidth: 200 },
  corrCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  corrCircleActive: { backgroundColor: '#16A34A' },
  corrTxt: { fontSize: 12, fontWeight: '900', color: '#0F172A' },
  formActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8, flexWrap: 'wrap', marginTop: 6 },
  btnPreview: { backgroundColor: '#E0F2FE', borderRadius: radii.pill, paddingHorizontal: 14, paddingVertical: 9 },
  btnPreviewTxt: { color: '#0369A1', fontSize: 13, fontWeight: '900' },
  btnDraft: { backgroundColor: '#F1F5F9', borderRadius: radii.pill, paddingHorizontal: 14, paddingVertical: 9, borderWidth: 1, borderColor: '#CBD5E1' },
  btnDraftTxt: { color: '#334155', fontSize: 13, fontWeight: '800' },
  btnSave: { backgroundColor: '#16A34A', borderRadius: radii.pill, paddingHorizontal: 18, paddingVertical: 9 },
  btnSaveTxt: { color: '#FFFFFF', fontSize: 13, fontWeight: '900' },
  previewCard: { backgroundColor: '#FFFBEB', borderRadius: 12, padding: 12, gap: 8, borderWidth: 1, borderColor: '#FCD34D' },
  okBox: { backgroundColor: '#DCFCE7', borderRadius: 12, padding: 10, borderWidth: 1, borderColor: '#86EFAC' },
  okTxt: { color: '#166534', fontSize: 13, fontWeight: '800' },
  errBox: { backgroundColor: '#FEE2E2', borderRadius: 12, padding: 10, borderWidth: 1, borderColor: '#FCA5A5' },
  errTxt: { color: '#991B1B', fontSize: 13, fontWeight: '800' },
  emptyTxt: { color: '#64748B', fontSize: 13, fontWeight: '600', textAlign: 'center', paddingVertical: 12 },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    flexWrap: 'wrap',
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  itemTitle: { fontSize: 14, fontWeight: '900', color: '#0F172A' },
  itemMeta: { fontSize: 12, fontWeight: '600', color: '#64748B' },
  badge: { borderRadius: radii.pill, paddingHorizontal: 8, paddingVertical: 2 },
  badgePub: { backgroundColor: '#DCFCE7' },
  badgeDraft: { backgroundColor: '#FEF3C7' },
  badgeTxt: { fontSize: 10, fontWeight: '900', color: '#064E3B' },
  itemBtns: { flexDirection: 'row', gap: 6 },
  miniBlue: { backgroundColor: '#E0F2FE', borderRadius: 9, paddingHorizontal: 10, paddingVertical: 6 },
  miniBlueTxt: { color: '#0369A1', fontSize: 12, fontWeight: '900' },
  miniEdit: { backgroundColor: '#FEF3C7', borderRadius: 9, paddingHorizontal: 9, paddingVertical: 6 },
  miniEditTxt: { fontSize: 13 },
  miniDel: { backgroundColor: '#FEE2E2', borderRadius: 9, paddingHorizontal: 9, paddingVertical: 6 },
  miniDelTxt: { fontSize: 13 },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.55)', justifyContent: 'center', alignItems: 'center', padding: 16 },
  modalCard: { width: '100%', maxWidth: 640, backgroundColor: '#FFFFFF', borderRadius: 20, padding: 18, gap: 10 },
  subCard: { backgroundColor: '#F8FAFC', borderRadius: 12, padding: 10, borderWidth: 1, borderColor: '#E2E8F0', gap: 5 },
  gradeBox: { backgroundColor: '#F0FDF4', borderRadius: 12, padding: 10, borderWidth: 1, borderColor: '#86EFAC', gap: 6 },
});
