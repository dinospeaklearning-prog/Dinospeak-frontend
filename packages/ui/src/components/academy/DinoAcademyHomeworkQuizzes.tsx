import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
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
import { useResponsive } from '../../hooks/useResponsive';
import { useLanguage } from '../../theme/LanguageContext';
import { useStudentAuth } from '../../theme/StudentAuthContext';
import { getAcademyLeoUri } from './AcademyArtwork';
import { AcademyWoodHeader } from './AcademyShared';
import {
  ACADEMY_SUBJECTS,
  AcademyAssignmentOut,
  AcademyLandingResponse,
  AcademySectionKey,
  formatLocalSchedule,
  resolveAcademyAssetUrl,
} from './AcademyTypes';

export interface DinoAcademyHomeworkQuizzesProps {
  apiUrl: string;
  initialTab?: 'homework' | 'quiz';
  onNavigate: (sec: AcademySectionKey, classId?: number) => void;
}

export function DinoAcademyHomeworkQuizzes({
  apiUrl,
  initialTab = 'homework',
  onNavigate,
}: DinoAcademyHomeworkQuizzesProps) {
  const { width } = useResponsive();
  const { mode: lang } = useLanguage();
  const { sessionToken, handleUnauthorized } = useStudentAuth();

  const [assignments, setAssignments] = useState<AcademyAssignmentOut[]>([]);
  const [landing, setLanding] = useState<AcademyLandingResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const [activeTab, setActiveTab] = useState<'homework' | 'quiz'>(initialTab);
  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);
  const [subjectFilter, setSubjectFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'submitted' | 'graded'>('all');

  // Homework modal
  const [activeHw, setActiveHw] = useState<AcademyAssignmentOut | null>(null);
  const [hwText, setHwText] = useState('');
  const [hwFileUrl, setHwFileUrl] = useState<string | null>(null);
  const [hwFileName, setHwFileName] = useState<string>('');
  const [hwBusy, setHwBusy] = useState(false);
  const [hwMsg, setHwMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Interactive 1-question-at-a-time Quiz runner modal
  const [activeQuiz, setActiveQuiz] = useState<AcademyAssignmentOut | null>(null);
  const [qIdx, setQIdx] = useState(0);
  const [quizAnswers, setQuizAnswers] = useState<Array<number | string | null>>([]);
  const [quizBusy, setQuizBusy] = useState(false);
  const [quizResultMsg, setQuizResultMsg] = useState<string | null>(null);

  const isDesktop = width >= 960;
  const isTablet = width >= 760;

  const loadTasks = useCallback(async () => {
    if (!sessionToken) return;
    setLoading(true);
    try {
      const [aRes, lRes] = await Promise.all([
        fetch(`${apiUrl}/student/academy/assignments`, {
          headers: { Authorization: `Bearer ${sessionToken}` },
        }),
        fetch(`${apiUrl}/student/academy/landing`, {
          headers: { Authorization: `Bearer ${sessionToken}` },
        }),
      ]);
      if (aRes.status === 401 || lRes.status === 401) {
        handleUnauthorized();
        return;
      }
      if (aRes.ok) setAssignments(await aRes.json());
      if (lRes.ok) setLanding(await lRes.json());
    } finally {
      setLoading(false);
    }
  }, [apiUrl, sessionToken, handleUnauthorized]);

  useEffect(() => {
    loadTasks();
  }, [loadTasks]);

  const homeworks = useMemo(() => assignments.filter((a) => a.kind === 'homework'), [assignments]);
  const quizzes = useMemo(() => assignments.filter((a) => a.kind === 'quiz'), [assignments]);

  const completedCount = useMemo(
    () => assignments.filter((a) => a.submission_status === 'submitted' || a.submission_status === 'graded').length,
    [assignments],
  );
  const totalXpEarned = useMemo(
    () => assignments.reduce((acc, a) => acc + (a.xp_awarded || 0), 0),
    [assignments],
  );

  const filteredItems = useMemo(() => {
    const base = activeTab === 'homework' ? homeworks : quizzes;
    return base.filter((a) => {
      if (subjectFilter !== 'all' && a.subject.toLowerCase() !== subjectFilter.toLowerCase()) return false;
      if (statusFilter !== 'all' && a.submission_status !== statusFilter) return false;
      return true;
    });
  }, [activeTab, homeworks, quizzes, subjectFilter, statusFilter]);

  const openHwModal = (item: AcademyAssignmentOut) => {
    setActiveHw(item);
    setHwText(item.text_answer || '');
    setHwFileUrl(null);
    setHwFileName('');
    setHwMsg(null);
  };

  const handleWorksheetUpload = async (ev: React.ChangeEvent<HTMLInputElement>) => {
    const file = ev.target.files?.[0];
    if (!file || !sessionToken) return;
    setHwBusy(true);
    setHwMsg(null);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch(`${apiUrl}/student/academy/upload-worksheet`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${sessionToken}` },
        body: fd,
      });
      const body = await res.json();
      if (!res.ok) {
        setHwMsg(body.detail || 'Worksheet upload failed.');
        return;
      }
      setHwFileUrl(body.url);
      setHwFileName(body.filename || file.name);
      setHwMsg(`Uploaded ${file.name} cleanly!`);
    } catch {
      setHwMsg('Upload error.');
    } finally {
      setHwBusy(false);
    }
  };

  const submitHomework = async () => {
    if (!activeHw || !sessionToken) return;
    setHwBusy(true);
    setHwMsg(null);
    try {
      const res = await fetch(`${apiUrl}/student/academy/assignments/${activeHw.id}/homework`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${sessionToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          text_answer: hwText,
          attachment_url: hwFileUrl,
          answers: [],
        }),
      });
      const body = await res.json();
      if (!res.ok) {
        setHwMsg(body.detail || 'Submit failed.');
        return;
      }
      setHwMsg(body.message);
      await loadTasks();
      setActiveHw(null);
    } catch {
      setHwMsg('Network error.');
    } finally {
      setHwBusy(false);
    }
  };

  const openQuizRunner = (item: AcademyAssignmentOut) => {
    setActiveQuiz(item);
    setQIdx(0);
    const qs = item.questions_json || [];
    const init = qs.map((_, i) => (item.answers_json && item.answers_json[i] !== undefined ? item.answers_json[i] : null));
    setQuizAnswers(init);
    setQuizResultMsg(null);
  };

  const submitQuiz = async () => {
    if (!activeQuiz || !sessionToken) return;
    setQuizBusy(true);
    try {
      const res = await fetch(`${apiUrl}/student/academy/assignments/${activeQuiz.id}/quiz`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${sessionToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ answers: quizAnswers }),
      });
      const body = await res.json();
      if (!res.ok) {
        setQuizResultMsg(body.detail || 'Could not submit quiz.');
        return;
      }
      setQuizResultMsg(body.message);
      setActiveQuiz(body.assignment);
      await loadTasks();
    } catch {
      setQuizResultMsg('Network error submitting quiz.');
    } finally {
      setQuizBusy(false);
    }
  };

  const currentQuestion = activeQuiz?.questions_json?.[qIdx];

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.scrollContent}>
      <AcademyWoodHeader
        title="Dino Academy"
        subtitle={lang === 'ta' ? 'வீட்டுப்பாடம் & வினாடி வினா' : 'Homework & Quizzes'}
        tagline={lang === 'ta' ? 'வீட்டுப்பாடங்களை முடித்து வினாடி வினாவில் XP பெறுங்கள்!' : 'Complete your homework, attempt quizzes, earn XP and grow smarter!'}
        availableXp={landing?.available_xp ?? 0}
        totalEarnedXp={landing?.total_earned_xp ?? 0}
        compact
        isWide={isTablet}
      />

      {/* 4 Summary Stat Cards matching Reference Image 6 */}
      <View style={styles.statsRow}>
        <View style={[styles.statTile, { backgroundColor: '#FFFBEB', borderColor: '#FDE047' }]}>
          <Text style={styles.statIcon}>📋</Text>
          <View>
            <Text style={styles.statLbl}>{lang === 'ta' ? 'மொத்த வீட்டுப்பாடம்' : 'Total Assignments'}</Text>
            <Text style={styles.statNum}>{homeworks.length}</Text>
          </View>
        </View>
        <View style={[styles.statTile, { backgroundColor: '#F3E8FF', borderColor: '#D8B4FE' }]}>
          <Text style={styles.statIcon}>🎮</Text>
          <View>
            <Text style={styles.statLbl}>{lang === 'ta' ? 'மொத்த வினாடி வினா' : 'Total Quizzes'}</Text>
            <Text style={styles.statNum}>{quizzes.length}</Text>
          </View>
        </View>
        <View style={[styles.statTile, { backgroundColor: '#DCFCE7', borderColor: '#86EFAC' }]}>
          <Text style={styles.statIcon}>✅</Text>
          <View>
            <Text style={styles.statLbl}>{lang === 'ta' ? 'முடிந்தது' : 'Completed'}</Text>
            <Text style={styles.statNum}>{completedCount}</Text>
          </View>
        </View>
        <View style={[styles.statTile, { backgroundColor: '#FEF9C3', borderColor: '#FACC15' }]}>
          <Text style={styles.statIcon}>⭐</Text>
          <View>
            <Text style={styles.statLbl}>{lang === 'ta' ? 'பெற்ற XP' : 'XP Earned'}</Text>
            <Text style={[styles.statNum, { color: '#B45309' }]}>+{totalXpEarned}</Text>
          </View>
        </View>
      </View>

      {/* Filter Row */}
      <View style={styles.filterBar}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
          {ACADEMY_SUBJECTS.map((s) => (
            <Pressable
              key={s.key}
              onPress={() => setSubjectFilter(s.key)}
              style={[styles.filterPill, subjectFilter === s.key && styles.filterPillActive]}
            >
              <Text style={[styles.filterPillTxt, subjectFilter === s.key && { color: '#FFFFFF' }]}>
                {s.icon} {lang === 'ta' ? s.labelTa : s.labelEn}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
        <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
          {(['all', 'pending', 'submitted', 'graded'] as const).map((st) => (
            <Pressable
              key={st}
              onPress={() => setStatusFilter(st)}
              style={[styles.filterPill, statusFilter === st && styles.filterPillPurple]}
            >
              <Text style={[styles.filterPillTxt, statusFilter === st && { color: '#FFFFFF' }]}>
                {st.toUpperCase()}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      <View style={[styles.mainRow, !isDesktop && { flexDirection: 'column' }]}>
        {/* Left Main Folder Card matching Reference Image 6 */}
        <View style={styles.centerCol}>
          <View style={styles.folderTabsRow}>
            <Pressable
              onPress={() => setActiveTab('homework')}
              style={[styles.folderTab, activeTab === 'homework' ? styles.folderTabGreen : styles.folderTabIdle]}
            >
              <Text style={[styles.folderTabTxt, activeTab === 'homework' && { color: '#FFFFFF' }]}>
                📋 Homework ({homeworks.length})
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setActiveTab('quiz')}
              style={[styles.folderTab, activeTab === 'quiz' ? styles.folderTabPurple : styles.folderTabIdle]}
            >
              <Text style={[styles.folderTabTxt, activeTab === 'quiz' && { color: '#FFFFFF' }]}>
                🎮 Quizzes ({quizzes.length})
              </Text>
            </Pressable>
          </View>

          <View style={styles.tasksSheet}>
            {loading ? (
              <ActivityIndicator size="large" color="#16A34A" />
            ) : filteredItems.length === 0 ? (
              <View style={styles.emptyBox}>
                <Text style={styles.emptyTitle}>
                  No {activeTab === 'homework' ? 'Homework Assignments' : 'Quizzes'} Found
                </Text>
                <Text style={styles.emptySub}>
                  Teachers can publish homework worksheets and interactive quizzes for your class from the Admin Portal.
                </Text>
              </View>
            ) : (
              filteredItems.map((item) => {
                const statusBadgeStyle =
                  item.submission_status === 'graded'
                    ? { backgroundColor: '#FEF08A', text: '#854D0E' }
                    : item.submission_status === 'submitted'
                    ? { backgroundColor: '#DCFCE7', text: '#166534' }
                    : { backgroundColor: '#FFE4E6', text: '#9F1239' };

                const shownMarks = item.teacher_marks ?? item.auto_score;

                return (
                  <View key={item.id} style={styles.taskCard}>
                    <View style={styles.taskTopRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.taskTitle}>{item.title}</Text>
                        <Text style={styles.taskMeta}>
                          📖 Class {item.class_level} • {item.subject}
                          {item.chapter ? ` • ${item.chapter}` : ''}
                        </Text>
                        {item.due_date ? (
                          <Text style={styles.taskDue}>📅 Due: {formatLocalSchedule(item.due_date, lang)}</Text>
                        ) : null}
                      </View>
                      <View style={[styles.stBadge, { backgroundColor: statusBadgeStyle.backgroundColor }]}>
                        <Text style={{ fontSize: 11, fontWeight: '900', color: statusBadgeStyle.text }}>
                          {item.submission_status.toUpperCase()}
                        </Text>
                      </View>
                    </View>

                    {item.instructions ? <Text style={styles.taskInst}>{item.instructions}</Text> : null}

                    {item.attachment_url ? (
                      <Pressable
                        onPress={() => {
                          const u = resolveAcademyAssetUrl(apiUrl, item.attachment_url);
                          if (u) Linking.openURL(u);
                        }}
                        style={styles.wsLink}
                      >
                        <Text style={{ color: '#2563EB', fontSize: 12, fontWeight: '800' }}>
                          📎 Open Attached Worksheet PDF
                        </Text>
                      </Pressable>
                    ) : null}

                    {/* Quiz preview snippet if quiz */}
                    {item.kind === 'quiz' && item.questions_json?.length > 0 ? (
                      <View style={styles.quizPreviewBox}>
                        <Text style={{ fontSize: 12, fontWeight: '800', color: '#0F172A' }}>
                          Q1. {item.questions_json[0].question_en}
                        </Text>
                        <Text style={{ fontSize: 11.5, color: '#64748B', fontWeight: '600' }}>
                          {item.questions_json.length} questions • Max Marks: {item.max_marks} • ⭐ +{item.xp_reward} XP
                        </Text>
                      </View>
                    ) : null}

                    <View style={styles.taskFooter}>
                      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                        {shownMarks !== null && shownMarks !== undefined ? (
                          <View style={styles.marksPill}>
                            <Text style={{ fontSize: 11.5, fontWeight: '900', color: '#854D0E' }}>
                              Marks: {shownMarks} / {item.max_marks}
                            </Text>
                          </View>
                        ) : null}
                        {item.xp_awarded > 0 ? (
                          <View style={styles.xpPill}>
                            <Text style={{ fontSize: 11.5, fontWeight: '900', color: '#15803D' }}>
                              ⭐ XP Awarded: +{item.xp_awarded} XP
                            </Text>
                          </View>
                        ) : (
                          <Text style={{ fontSize: 11.5, fontWeight: '800', color: '#D97706' }}>
                            ⭐ Reward: +{item.xp_reward} XP
                          </Text>
                        )}
                      </View>

                      <Pressable
                        onPress={() => (item.kind === 'homework' ? openHwModal(item) : openQuizRunner(item))}
                        style={[
                          styles.actionBtn,
                          { backgroundColor: item.kind === 'quiz' ? '#7C3AED' : '#16A34A' },
                        ]}
                      >
                        <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '900' }}>
                          {item.kind === 'homework'
                            ? item.submission_status === 'pending'
                              ? 'Submit Homework'
                              : 'View / Update'
                            : item.submission_status === 'pending'
                            ? 'Attempt Quiz'
                            : 'View / Retry Quiz'}
                        </Text>
                      </Pressable>
                    </View>

                    {item.teacher_feedback ? (
                      <View style={styles.feedbackBox}>
                        <Text style={{ fontSize: 12, fontWeight: '800', color: '#92400E' }}>
                          💬 Teacher Feedback: {item.teacher_feedback}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                );
              })
            )}
          </View>
        </View>

        {/* Right Column matching Reference Image 6 */}
        <View style={[styles.rightCol, !isDesktop && { width: '100%' }]}>
          <View style={styles.sidePanel}>
            <View style={styles.purpleHdr}>
              <Text style={styles.purpleHdrTxt}>🚀 Recommended for You</Text>
            </View>
            <View style={{ padding: 10, gap: 8 }}>
              {assignments.slice(0, 3).map((a) => (
                <Pressable
                  key={a.id}
                  onPress={() => (a.kind === 'homework' ? openHwModal(a) : openQuizRunner(a))}
                  style={styles.recMiniRow}
                >
                  <Text style={{ fontSize: 18 }}>{a.kind === 'quiz' ? '🎮' : '📝'}</Text>
                  <View style={{ flex: 1 }}>
                    <Text numberOfLines={1} style={{ fontSize: 12.5, fontWeight: '800', color: '#0F172A' }}>
                      {a.title}
                    </Text>
                    <Text style={{ fontSize: 11, color: '#64748B', fontWeight: '600' }}>
                      {a.subject} • +{a.xp_reward} XP
                    </Text>
                  </View>
                  <Text style={{ color: '#7C3AED', fontWeight: '900' }}>→</Text>
                </Pressable>
              ))}
              {assignments.length === 0 ? (
                <Text style={{ fontSize: 12, color: '#64748B' }}>No pending tasks yet.</Text>
              ) : null}
            </View>
          </View>

          <View style={styles.sidePanel}>
            <View style={styles.blueHdr}>
              <Text style={styles.purpleHdrTxt}>📋 Upcoming Tasks</Text>
            </View>
            <View style={{ padding: 10, gap: 6 }}>
              {assignments
                .filter((a) => a.submission_status === 'pending')
                .slice(0, 4)
                .map((a) => (
                  <Pressable
                    key={a.id}
                    onPress={() => (a.kind === 'homework' ? openHwModal(a) : openQuizRunner(a))}
                    style={styles.upTaskRow}
                  >
                    <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: '#EA580C' }} />
                    <Text numberOfLines={1} style={{ flex: 1, fontSize: 12, fontWeight: '800', color: '#1E293B' }}>
                      {a.title}
                    </Text>
                  </Pressable>
                ))}
              {assignments.filter((a) => a.submission_status === 'pending').length === 0 ? (
                <Text style={{ fontSize: 12, color: '#16A34A', fontWeight: '800' }}>🎉 All caught up!</Text>
              ) : null}
            </View>
          </View>

          <View style={styles.leoFootCard}>
            <Image source={{ uri: getAcademyLeoUri('trophy') }} style={{ width: 76, height: 78 }} resizeMode="contain" />
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 14, fontWeight: '900', color: '#FEF08A' }}>Complete Homework & Quizzes</Text>
              <Text style={{ fontSize: 12, fontWeight: '800', color: '#FFFFFF', marginTop: 2 }}>
                Earn XP & Unlock More Classes!
              </Text>
              <Pressable onPress={() => onNavigate('academy')} style={styles.backAcadBtn}>
                <Text style={{ color: '#0F172A', fontSize: 11.5, fontWeight: '900' }}>Explore Classes →</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </View>

      {/* Homework Submission Modal */}
      <Modal visible={Boolean(activeHw)} transparent animationType="none" onRequestClose={() => setActiveHw(null)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHdrGreen}>
              <Text style={{ color: '#FFFFFF', fontSize: 15.5, fontWeight: '900' }}>
                📝 {activeHw?.title}
              </Text>
              <Pressable onPress={() => setActiveHw(null)}>
                <Text style={{ color: '#FFFFFF', fontWeight: '900', fontSize: 16 }}>✕</Text>
              </Pressable>
            </View>
            <View style={styles.modalBody}>
              <Text style={{ fontSize: 13, color: '#334155', fontWeight: '600' }}>
                {activeHw?.instructions}
              </Text>
              <TextInput
                value={hwText}
                onChangeText={setHwText}
                multiline
                numberOfLines={4}
                placeholder="Write your homework answer here..."
                style={styles.hwTextArea}
              />
              {Platform.OS === 'web' ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg,.doc,.docx,.txt"
                    style={{ display: 'none' }}
                    onChange={handleWorksheetUpload}
                  />
                  <Pressable onPress={() => fileInputRef.current?.click()} style={styles.uploadWsBtn}>
                    <Text style={{ color: '#1E40AF', fontSize: 12, fontWeight: '900' }}>
                      📎 Upload Completed Worksheet
                    </Text>
                  </Pressable>
                  {hwFileName ? (
                    <Text style={{ fontSize: 12, color: '#15803D', fontWeight: '800' }}>✅ {hwFileName}</Text>
                  ) : null}
                </View>
              ) : null}
              {hwMsg ? <Text style={{ fontSize: 12.5, fontWeight: '800', color: '#15803D' }}>{hwMsg}</Text> : null}
              <View style={styles.modalActions}>
                <Pressable onPress={() => setActiveHw(null)} style={styles.cancelBtn}>
                  <Text style={{ color: '#334155', fontWeight: '800' }}>Close</Text>
                </Pressable>
                <Pressable
                  onPress={submitHomework}
                  disabled={hwBusy || (!hwText.trim() && !hwFileUrl)}
                  style={styles.submitMainBtn}
                >
                  {hwBusy ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Text style={{ color: '#FFFFFF', fontWeight: '900' }}>Submit Homework</Text>
                  )}
                </Pressable>
              </View>
            </View>
          </View>
        </View>
      </Modal>

      {/* Interactive One-Question-at-a-Time Quiz Runner Modal */}
      <Modal visible={Boolean(activeQuiz)} transparent animationType="none" onRequestClose={() => setActiveQuiz(null)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHdrPurple}>
              <Text style={{ color: '#FFFFFF', fontSize: 15.5, fontWeight: '900' }}>
                🎮 {activeQuiz?.title}
              </Text>
              <Pressable onPress={() => setActiveQuiz(null)}>
                <Text style={{ color: '#FFFFFF', fontWeight: '900', fontSize: 16 }}>✕</Text>
              </Pressable>
            </View>
            <View style={styles.modalBody}>
              {activeQuiz && currentQuestion ? (
                <>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text style={{ fontSize: 12, fontWeight: '900', color: '#7C3AED' }}>
                      Question {qIdx + 1} of {activeQuiz.questions_json.length} ({currentQuestion.marks} marks)
                    </Text>
                    <Text style={{ fontSize: 12, fontWeight: '800', color: '#D97706' }}>
                      ⭐ Reward: +{activeQuiz.xp_reward} XP
                    </Text>
                  </View>

                  <Text style={{ fontSize: 15, fontWeight: '900', color: '#0F172A' }}>
                    {lang === 'ta' && currentQuestion.question_ta
                      ? currentQuestion.question_ta
                      : currentQuestion.question_en}
                  </Text>

                  {currentQuestion.question_type === 'short_answer' ? (
                    <TextInput
                      value={String(quizAnswers[qIdx] ?? '')}
                      onChangeText={(txt) =>
                        setQuizAnswers((prev) => {
                          const nxt = [...prev];
                          nxt[qIdx] = txt;
                          return nxt;
                        })
                      }
                      placeholder="Type your answer..."
                      style={styles.hwTextArea}
                    />
                  ) : (
                    <View style={{ gap: 8 }}>
                      {(currentQuestion.options_en || ['True', 'False']).map((opt, optIdx) => {
                        const selected = quizAnswers[qIdx] === optIdx;
                        return (
                          <Pressable
                            key={optIdx}
                            onPress={() =>
                              setQuizAnswers((prev) => {
                                const nxt = [...prev];
                                nxt[qIdx] = optIdx;
                                return nxt;
                              })
                            }
                            style={[styles.optBtn, selected && styles.optBtnSelected]}
                          >
                            <Text style={[styles.optTxt, selected && { color: '#FFFFFF' }]}>
                              {String.fromCharCode(65 + optIdx)}) {opt}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  )}

                  {quizResultMsg ? (
                    <View style={styles.quizResBox}>
                      <Text style={{ fontSize: 13, fontWeight: '900', color: '#15803D' }}>
                        🏆 {quizResultMsg}
                      </Text>
                    </View>
                  ) : null}

                  <View style={styles.modalActions}>
                    <Pressable
                      onPress={() => setQIdx((i) => Math.max(0, i - 1))}
                      disabled={qIdx === 0}
                      style={[styles.cancelBtn, qIdx === 0 && { opacity: 0.4 }]}
                    >
                      <Text style={{ color: '#334155', fontWeight: '800' }}>← Previous</Text>
                    </Pressable>
                    {qIdx < activeQuiz.questions_json.length - 1 ? (
                      <Pressable onPress={() => setQIdx((i) => i + 1)} style={styles.submitMainBtn}>
                        <Text style={{ color: '#FFFFFF', fontWeight: '900' }}>Next Question →</Text>
                      </Pressable>
                    ) : (
                      <Pressable
                        onPress={submitQuiz}
                        disabled={quizBusy}
                        style={[styles.submitMainBtn, { backgroundColor: '#7C3AED' }]}
                      >
                        {quizBusy ? (
                          <ActivityIndicator size="small" color="#FFFFFF" />
                        ) : (
                          <Text style={{ color: '#FFFFFF', fontWeight: '900' }}>Submit Quiz ✓</Text>
                        )}
                      </Pressable>
                    )}
                  </View>
                </>
              ) : (
                <Text style={{ color: '#64748B' }}>No questions configured in this quiz.</Text>
              )}
            </View>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scrollContent: { paddingBottom: 24 },
  statsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 12 },
  statTile: {
    flex: 1,
    minWidth: 160,
    borderRadius: 16,
    padding: 11,
    borderWidth: 2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  statIcon: { fontSize: 24 },
  statLbl: { fontSize: 11.5, fontWeight: '800', color: '#475569' },
  statNum: { fontSize: 20, fontWeight: '900', color: '#0F172A' },
  filterBar: {
    backgroundColor: 'rgba(255,255,255,0.94)',
    borderRadius: 14,
    padding: 10,
    gap: 8,
    marginBottom: 12,
    borderWidth: 1.5,
    borderColor: '#BBF7D0',
  },
  filterPill: { backgroundColor: '#F1F5F9', borderRadius: 999, paddingHorizontal: 11, paddingVertical: 6 },
  filterPillActive: { backgroundColor: '#16A34A' },
  filterPillPurple: { backgroundColor: '#7C3AED' },
  filterPillTxt: { fontSize: 11.5, fontWeight: '800', color: '#1E293B' },
  mainRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  centerCol: { flex: 1.75, minWidth: 0 },
  rightCol: { width: 280, gap: 12 },
  folderTabsRow: { flexDirection: 'row', gap: 6, paddingLeft: 6 },
  folderTab: { paddingHorizontal: 18, paddingVertical: 9, borderTopLeftRadius: 14, borderTopRightRadius: 14 },
  folderTabGreen: { backgroundColor: '#16A34A' },
  folderTabPurple: { backgroundColor: '#7C3AED' },
  folderTabIdle: { backgroundColor: '#E2E8F0' },
  folderTabTxt: { fontSize: 13, fontWeight: '900', color: '#334155' },
  tasksSheet: {
    backgroundColor: 'rgba(255,255,255,0.97)',
    borderRadius: 18,
    borderTopLeftRadius: 6,
    padding: 12,
    gap: 10,
    borderWidth: 2,
    borderColor: '#BBF7D0',
  },
  emptyBox: { padding: 20, alignItems: 'center', gap: 4 },
  emptyTitle: { fontSize: 15, fontWeight: '900', color: '#15803D' },
  emptySub: { fontSize: 12.5, color: '#64748B', textAlign: 'center', maxWidth: 420 },
  taskCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 8,
  },
  taskTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 },
  taskTitle: { fontSize: 14.5, fontWeight: '900', color: '#0F172A' },
  taskMeta: { fontSize: 12, color: '#475569', fontWeight: '700' },
  taskDue: { fontSize: 11.5, color: '#DC2626', fontWeight: '800', marginTop: 2 },
  stBadge: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 },
  taskInst: { fontSize: 12.5, color: '#334155', fontWeight: '600' },
  wsLink: { alignSelf: 'flex-start', paddingVertical: 2 },
  quizPreviewBox: { backgroundColor: '#FFFFFF', borderRadius: 10, padding: 9, borderWidth: 1, borderColor: '#E2E8F0', gap: 3 },
  taskFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  marksPill: { backgroundColor: '#FEF9C3', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  xpPill: { backgroundColor: '#DCFCE7', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  actionBtn: { borderRadius: 999, paddingHorizontal: 14, paddingVertical: 7 },
  feedbackBox: { backgroundColor: '#FEF3C7', borderRadius: 10, padding: 9, borderWidth: 1, borderColor: '#FDE047' },
  sidePanel: {
    backgroundColor: 'rgba(255,255,255,0.96)',
    borderRadius: 18,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: '#D8B4FE',
  },
  purpleHdr: { backgroundColor: '#8B5CF6', paddingHorizontal: 12, paddingVertical: 9 },
  blueHdr: { backgroundColor: '#2563EB', paddingHorizontal: 12, paddingVertical: 9 },
  purpleHdrTxt: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '900' },
  recMiniRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  upTaskRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 5,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  leoFootCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#92400E',
    borderRadius: 18,
    padding: 12,
    borderWidth: 2,
    borderColor: '#F59E0B',
  },
  backAcadBtn: {
    alignSelf: 'flex-start',
    backgroundColor: '#FDE047',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginTop: 6,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.62)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  modalCard: {
    width: '100%',
    maxWidth: 520,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: '#16A34A',
  },
  modalHdrGreen: {
    backgroundColor: '#16A34A',
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  modalHdrPurple: {
    backgroundColor: '#7C3AED',
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  modalBody: { padding: 16, gap: 12 },
  hwTextArea: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    minHeight: 88,
    fontSize: 13.5,
    color: '#0F172A',
    textAlignVertical: 'top',
  },
  uploadWsBtn: {
    backgroundColor: '#EFF6FF',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: '#93C5FD',
  },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10 },
  cancelBtn: { backgroundColor: '#F1F5F9', borderRadius: 10, paddingHorizontal: 14, paddingVertical: 9 },
  submitMainBtn: { backgroundColor: '#16A34A', borderRadius: 10, paddingHorizontal: 16, paddingVertical: 9, minWidth: 120, alignItems: 'center' },
  optBtn: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    paddingHorizontal: 13,
    paddingVertical: 10,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
  },
  optBtnSelected: { backgroundColor: '#7C3AED', borderColor: '#4C1D95' },
  optTxt: { fontSize: 13.5, fontWeight: '800', color: '#0F172A' },
  quizResBox: { backgroundColor: '#DCFCE7', borderRadius: 12, padding: 10, borderWidth: 1, borderColor: '#86EFAC' },
});
