/// <reference path="../../assets.d.ts" />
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
import forestBannerBg from '../../assets/funzone-forest-banner.webp';
import dinoAcademyGradMascot from '../../assets/dino-academy-grad.webp';
import { useResponsive } from '../../hooks/useResponsive';
import { useAdBusyGuard } from '../ads/DinoAdvertisementContext';
import { useLanguage } from '../../theme/LanguageContext';
import { useRegisterBackStep } from '../../theme/NavigationHistoryContext';
import { useStudentAuth } from '../../theme/StudentAuthContext';
import {
  ACADEMY_BOOKS_STACK_URI,
  HW_BOOK_ICON_URI,
  HW_COMPLETED_ICON_URI,
  HW_QUIZ_PENDING_ICON_URI,
  LIVE_WOOD_SIGN_URI,
  STAT_COINS_ICON_URI,
  STAT_XP_ICON_URI,
} from './AcademyArtwork';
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

const hwAssignmentsCache = new Map<string, AcademyAssignmentOut[]>();
const hwLandingCache = new Map<string, AcademyLandingResponse>();

export function DinoAcademyHomeworkQuizzes({
  apiUrl,
  initialTab = 'homework',
  onNavigate,
}: DinoAcademyHomeworkQuizzesProps) {
  const { width } = useResponsive();
  const { mode: lang, t } = useLanguage();
  const { sessionToken, student, profileLoading, handleUnauthorized } = useStudentAuth();

  const cacheKey = `${apiUrl}:${student?.id ?? 0}`;
  const [assignments, setAssignments] = useState<AcademyAssignmentOut[]>(
    () => hwAssignmentsCache.get(cacheKey) ?? []
  );
  const [landing, setLanding] = useState<AcademyLandingResponse | null>(
    () => hwLandingCache.get(cacheKey) ?? null
  );
  const [loading, setLoading] = useState<boolean>(
    () => !hwAssignmentsCache.has(cacheKey)
  );
  const [loadErr, setLoadErr] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<'homework' | 'quiz'>(initialTab);
  const [subjectFilter, setSubjectFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'completed'>('all');
  const [showAllCompleted, setShowAllCompleted] = useState(false);

  // Homework Modal
  const [activeHw, setActiveHw] = useState<AcademyAssignmentOut | null>(null);
  const [hwText, setHwText] = useState('');
  const [hwFileUrl, setHwFileUrl] = useState<string | null>(null);
  const [hwFileName, setHwFileName] = useState('');
  const [hwBusy, setHwBusy] = useState(false);
  const [hwMsg, setHwMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Quiz Runner & Result Review Modal
  const [activeQuiz, setActiveQuiz] = useState<AcademyAssignmentOut | null>(null);
  const [qIdx, setQIdx] = useState(0);
  const [quizAnswers, setQuizAnswers] = useState<Array<number | string | null>>([]);
  const [quizBusy, setQuizBusy] = useState(false);
  const [quizResultMsg, setQuizResultMsg] = useState<string | null>(null);
  useAdBusyGuard('academy_hw_or_quiz_active', Boolean(activeHw || activeQuiz));

  // Results viewer modal for completed homework/quiz
  const [resultModalItem, setResultModalItem] = useState<AcademyAssignmentOut | null>(null);

  const isWide = width >= 760;
  const isTightPhone = width < 370;

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useRegisterBackStep(
    Boolean(activeHw || activeQuiz || resultModalItem),
    'hw-modal-open',
    () => {
      setActiveHw(null);
      setActiveQuiz(null);
      setResultModalItem(null);
    }
  );

  const loadTasks = useCallback(
    async (silent = false) => {
      if (!sessionToken) return;
      if (!silent && !hwAssignmentsCache.has(cacheKey)) {
        setLoading(true);
      }
      setLoadErr(null);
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
        if (aRes.ok) {
          const rows = (await aRes.json()) as AcademyAssignmentOut[];
          hwAssignmentsCache.set(cacheKey, rows);
          setAssignments(rows);
        } else {
          setLoadErr(t('Could not load assignments.', 'பயிற்சிகளை ஏற்ற முடியவில்லை.'));
        }
        if (lRes.ok) {
          const lBody = (await lRes.json()) as AcademyLandingResponse;
          hwLandingCache.set(cacheKey, lBody);
          setLanding(lBody);
        }
      } catch {
        if (!hwAssignmentsCache.has(cacheKey)) {
          setLoadErr(t('Network error loading tasks. Please retry.', 'பிணையப் பிழை. மீண்டும் முயல்க.'));
        }
      } finally {
        setLoading(false);
      }
    },
    [apiUrl, cacheKey, sessionToken, handleUnauthorized, t]
  );

  useEffect(() => {
    void loadTasks(false);
  }, [loadTasks]);

  const homeworks = useMemo(() => assignments.filter((a) => a.kind === 'homework'), [assignments]);
  const quizzes = useMemo(() => assignments.filter((a) => a.kind === 'quiz'), [assignments]);

  const totalCompletedTasks = useMemo(
    () => assignments.filter((a) => a.submission_status === 'submitted' || a.submission_status === 'graded').length,
    [assignments]
  );

  const tabItems = useMemo(() => {
    const base = activeTab === 'homework' ? homeworks : quizzes;
    return base.filter((a) => {
      if (subjectFilter !== 'all') {
        const sub = (a.subject || '').toLowerCase();
        const key = subjectFilter.toLowerCase();
        if (key === 'mathematics') {
          if (!sub.includes('math')) return false;
        } else if (sub !== key) {
          return false;
        }
      }
      return true;
    });
  }, [activeTab, homeworks, quizzes, subjectFilter]);

  const pendingItems = useMemo(
    () => tabItems.filter((a) => a.submission_status === 'pending'),
    [tabItems]
  );
  const completedItems = useMemo(
    () => tabItems.filter((a) => a.submission_status === 'submitted' || a.submission_status === 'graded'),
    [tabItems]
  );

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
      setHwMsg(t(`Uploaded ${file.name} cleanly!`, `${file.name} வெற்றிகரமாக பதிவேற்றப்பட்டது!`));
    } catch {
      setHwMsg(t('Upload error.', 'பதிவேற்றப் பிழை.'));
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
      await loadTasks(false);
      setActiveHw(null);
    } catch {
      setHwMsg(t('Network error.', 'பிணையப் பிழை.'));
    } finally {
      setHwBusy(false);
    }
  };

  const openQuizRunner = (item: AcademyAssignmentOut) => {
    setActiveQuiz(item);
    setQIdx(0);
    const qs = item.questions_json || [];
    const init = qs.map((_, i) =>
      item.answers_json && item.answers_json[i] !== undefined ? item.answers_json[i] : null
    );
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
      await loadTasks(false);
    } catch {
      setQuizResultMsg(t('Network error submitting quiz.', 'வினாடி வினா சமர்ப்பிப்பதில் பிழை.'));
    } finally {
      setQuizBusy(false);
    }
  };

  const currentQuestion = activeQuiz?.questions_json?.[qIdx];
  const displayXp: number | null =
    landing?.total_earned_xp ?? (student && !profileLoading ? student.totalXp : student?.totalXp ?? null);
  const displayCoins: number | null =
    landing?.coins_balance ?? (student && !profileLoading ? student.coinsBalance : student?.coinsBalance ?? null);

  const visibleCompleted = showAllCompleted ? completedItems : completedItems.slice(0, 4);

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.centerShell}>
        {/* 1. JUNGLE HERO BANNER: GRAD DINO + WOOD "HOMEWORK & QUIZZES" BOARD */}
        <View style={[styles.bannerOuter, isWide && styles.bannerOuterWide]}>
          <Image source={forestBannerBg} style={styles.forestBgImg} resizeMode="cover" />
          <View style={styles.bannerGrassEdge} />

          <View style={[styles.heroRow, isTightPhone && styles.heroRowTight]}>
            <View
              style={[
                styles.mascotBox,
                {
                  width: isWide ? 122 : isTightPhone ? 70 : 86,
                  height: isWide ? 140 : isTightPhone ? 90 : 108,
                },
              ]}
            >
              <Image source={dinoAcademyGradMascot} style={styles.mascotImg} resizeMode="contain" />
            </View>

            <View style={[styles.boardCol, width >= 560 && { paddingRight: 64 }]}>
              <View style={styles.eyebrowPill}>
                <Text style={styles.eyebrowTxt}>{t('Dino Academy', 'டைனோ அகாடமி')}</Text>
              </View>

              <View style={[styles.woodBoardBox, isWide && styles.woodBoardBoxWide]}>
                <Image
                  source={{ uri: LIVE_WOOD_SIGN_URI }}
                  style={styles.woodSignImg}
                  resizeMode="stretch"
                />
                <View style={styles.woodTitleInner}>
                  <Text
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.74}
                    style={[styles.woodTitleTxt, isWide && styles.woodTitleTxtWide]}
                  >
                    {t('Homework & Quizzes', 'வீட்டுப்பாடம் & வினாடி வினா')}
                  </Text>
                </View>
              </View>

              <View style={styles.taglinePill}>
                <Text style={styles.taglineTxt}>
                  {t(
                    'Complete assignments, attempt quizzes and earn XP!',
                    'பயிற்சிகளை முடித்து வினாடி வினாவில் XP பெறுங்கள்!'
                  )}
                </Text>
              </View>
            </View>
          </View>

          {width >= 560 ? (
            <Image
              source={{ uri: ACADEMY_BOOKS_STACK_URI }}
              style={styles.cornerBooks}
              resizeMode="contain"
            />
          ) : null}
        </View>

        {/* 2. COMPACT WHITE 3-STAT SUMMARY BAR */}
        <View style={styles.summaryCard}>
          <View style={styles.summaryCol}>
            <View style={styles.summaryLabelRow}>
              <Image source={{ uri: STAT_XP_ICON_URI }} style={styles.summaryIcon} resizeMode="contain" />
              <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72} style={styles.summaryLabel}>
                {t('My XP', 'என் XP')}
              </Text>
            </View>
            <View style={styles.xpPill}>
              <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={styles.xpPillTxt}>
                {displayXp !== null ? `${displayXp.toLocaleString()} XP` : '...'}
              </Text>
            </View>
          </View>

          <View style={styles.summaryDivider} />

          <View style={styles.summaryCol}>
            <View style={styles.summaryLabelRow}>
              <Image source={{ uri: STAT_COINS_ICON_URI }} style={styles.summaryIcon} resizeMode="contain" />
              <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72} style={styles.summaryLabel}>
                {t('Dino Coins', 'நாணயங்கள்')}
              </Text>
            </View>
            <View style={styles.coinsPill}>
              <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={styles.coinsPillTxt}>
                {displayCoins !== null ? displayCoins.toLocaleString() : '...'}
              </Text>
            </View>
          </View>

          <View style={styles.summaryDivider} />

          <View style={styles.summaryCol}>
            <View style={styles.summaryLabelRow}>
              <Text style={{ fontSize: 15 }}>📋</Text>
              <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.68} style={styles.summaryLabel}>
                {t('Completed Tasks', 'முடிந்த பணிகள்')}
              </Text>
            </View>
            <View style={styles.tasksDonePill}>
              <Text style={styles.tasksDoneTxt}>
                {loading && assignments.length === 0 ? '...' : totalCompletedTasks}
              </Text>
            </View>
          </View>
        </View>

        {/* 3. SEGMENTED HOMEWORK (N) | QUIZZES (N) TABS */}
        <View style={styles.tabSwitchCard}>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              setActiveTab('homework');
              setShowAllCompleted(false);
            }}
            style={[styles.tabHalfBtn, activeTab === 'homework' && styles.tabHalfHomeworkActive]}
          >
            <Text style={styles.tabEmoji}>📋</Text>
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.75}
              style={[styles.tabHalfTxt, activeTab === 'homework' && styles.tabHalfTxtActive]}
            >
              {t('Homework', 'வீட்டுப்பாடம்')} ({homeworks.length})
            </Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            onPress={() => {
              setActiveTab('quiz');
              setShowAllCompleted(false);
            }}
            style={[styles.tabHalfBtn, activeTab === 'quiz' && styles.tabHalfQuizActive]}
          >
            <Text style={styles.tabEmoji}>🎮</Text>
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.75}
              style={[styles.tabHalfTxt, activeTab === 'quiz' && styles.tabHalfTxtActive]}
            >
              {t('Quizzes', 'வினாடி வினா')} ({quizzes.length})
            </Text>
          </Pressable>
        </View>

        {/* 4. SUBJECT CHIPS & STATUS FILTER CHIPS */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsRow}
          style={styles.chipsScroll}
        >
          {ACADEMY_SUBJECTS.slice(0, 6).map((s) => {
            const active = subjectFilter === s.key;
            const lbl =
              s.key === 'Mathematics'
                ? lang === 'ta'
                  ? 'கணிதம்'
                  : 'Maths'
                : lang === 'ta'
                  ? s.labelTa
                  : s.labelEn;
            return (
              <Pressable
                key={s.key}
                accessibilityRole="button"
                onPress={() => setSubjectFilter(s.key)}
                style={[styles.subjPill, active && styles.subjPillActive]}
              >
                <Text style={styles.subjIcon}>{s.icon}</Text>
                <Text style={[styles.subjTxt, active && styles.subjTxtActive]}>{lbl}</Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <View style={styles.statusPillsRow}>
          {(
            [
              { k: 'all', label: t('All', 'அனைத்தும்') },
              { k: 'pending', label: `${t('Pending', 'நிலுவை')} (${pendingItems.length})` },
              { k: 'completed', label: `${t('Completed', 'முடிந்தது')} (${completedItems.length})` },
            ] as const
          ).map((st) => {
            const active = statusFilter === st.k;
            return (
              <Pressable
                key={st.k}
                accessibilityRole="button"
                onPress={() => setStatusFilter(st.k)}
                style={[styles.stPill, active && styles.stPillActive]}
              >
                <Text style={[styles.stPillTxt, active && styles.stPillTxtActive]}>{st.label}</Text>
              </Pressable>
            );
          })}
        </View>

        {loadErr ? (
          <View style={styles.errCard}>
            <Text style={styles.errTxt}>{loadErr}</Text>
            <Pressable onPress={() => void loadTasks(false)} style={styles.retryBtn}>
              <Text style={styles.retryBtnTxt}>{t('Retry', 'மீண்டும் முயல்க')}</Text>
            </Pressable>
          </View>
        ) : null}

        {loading && assignments.length === 0 ? (
          <View style={styles.loadingCard}>
            <ActivityIndicator size="small" color="#16A34A" />
            <Text style={styles.loadingTxt}>
              {t('Loading homework and quizzes...', 'பயிற்சிகள் ஏற்றப்படுகின்றன...')}
            </Text>
          </View>
        ) : tabItems.length === 0 ? (
          <View style={styles.emptyCard}>
            <Image source={dinoAcademyGradMascot} style={styles.emptyDino} resizeMode="contain" />
            <Text style={styles.emptyTitle}>
              {activeTab === 'homework'
                ? t('No Homework Assignments Available', 'வீட்டுப்பாடங்கள் எதுவும் இல்லை')
                : t('No Quizzes Available Right Now', 'வினாடி வினாக்கள் எதுவும் இல்லை')}
            </Text>
            <Text style={styles.emptySub}>
              {t(
                'When your teachers publish new worksheets or interactive quizzes, they will appear right here.',
                'ஆசிரியர்கள் புதிய பயிற்சிகள் அல்லது வினாடி வினாக்களை வெளியிடும்போது இங்கே தோன்றும்.'
              )}
            </Text>
            {subjectFilter !== 'all' ? (
              <Pressable onPress={() => setSubjectFilter('all')} style={styles.emptyCtaBtn}>
                <Text style={styles.emptyCtaTxt}>{t('Show All Subjects', 'அனைத்து பாடங்களையும் காட்டு')}</Text>
              </Pressable>
            ) : null}
          </View>
        ) : (
          <View style={{ gap: 12 }}>
            {/* SECTION A: PENDING */}
            {statusFilter !== 'completed' ? (
              <View style={styles.sectionBox}>
                <View style={styles.pendingSecHdr}>
                  <Text style={styles.secHdrTxt}>
                    📋 {activeTab === 'homework'
                      ? t('Pending Assignments', 'நிலுவையில் உள்ள வீட்டுப்பாடம்')
                      : t('Pending Quizzes', 'நிலுவையில் உள்ள வினாடி வினா')}{' '}
                    ({pendingItems.length})
                  </Text>
                </View>

                <View style={[styles.sectionBody, isWide && styles.sectionBodyWide]}>
                  {pendingItems.length === 0 ? (
                    <Text style={styles.sectionEmptyTxt}>
                      🎉 {t('Great job! Zero pending tasks here.', 'அருமை! நிலுவைப் பணிகள் எதுவும் இல்லை.')}
                    </Text>
                  ) : (
                    pendingItems.map((item) => {
                      const isQuiz = item.kind === 'quiz';
                      const cardTitle = lang === 'ta' && item.tamil_title ? item.tamil_title : item.title;
                      const iconUri = isQuiz ? HW_QUIZ_PENDING_ICON_URI : HW_BOOK_ICON_URI;

                      return (
                        <View
                          key={item.id}
                          style={[styles.taskCard, isWide && styles.taskCardHalf]}
                        >
                          <View style={styles.taskIconTile}>
                            <Image source={{ uri: iconUri }} style={styles.taskIconImg} resizeMode="contain" />
                          </View>

                          <View style={styles.taskMidCol}>
                            <View style={[styles.kindPill, { backgroundColor: isQuiz ? '#7C3AED' : '#2563EB' }]}>
                              <Text style={styles.kindPillTxt}>
                                {isQuiz ? t('Quiz', 'வினாடி வினா') : t('Homework', 'வீட்டுப்பாடம்')}
                              </Text>
                            </View>
                            <Text style={styles.taskTitle}>{cardTitle}</Text>
                            <Text style={styles.taskMeta}>
                              {item.subject} {item.chapter ? `• ${item.chapter}` : `• Class ${item.class_level}`}
                            </Text>
                            <Text style={styles.taskDue}>
                              📅 {item.due_date ? `${t('Due', 'கடைசி நாள்')}: ${formatLocalSchedule(item.due_date, lang)}` : `⭐ +${item.xp_reward} XP`}
                            </Text>
                          </View>

                          <View style={styles.taskRightCol}>
                            <View style={styles.pendingStatusPill}>
                              <Text style={styles.pendingStatusTxt}>⏳ {t('Pending', 'நிலுவை')}</Text>
                            </View>
                            <Pressable
                              accessibilityRole="button"
                              onPress={() => (isQuiz ? openQuizRunner(item) : openHwModal(item))}
                              style={({ pressed }) => [
                                isQuiz ? styles.takeQuizBtn : styles.startHwBtn,
                                pressed && { opacity: 0.86 },
                              ]}
                            >
                              <Text style={styles.ctaWhiteTxt}>
                                ▶ {isQuiz ? t('Take Quiz', 'வினாடி வினா') : t('Start Homework', 'தொடங்கு')}
                              </Text>
                            </Pressable>
                          </View>
                        </View>
                      );
                    })
                  )}
                </View>
              </View>
            ) : null}

            {/* SECTION B: COMPLETED */}
            {statusFilter !== 'pending' ? (
              <View style={[styles.sectionBox, { borderColor: '#86EFAC' }]}>
                <View style={styles.completedSecHdr}>
                  <Text style={styles.secHdrTxt}>
                    ✅ {activeTab === 'homework'
                      ? t('Completed Assignments', 'முடிந்த வீட்டுப்பாடங்கள்')
                      : t('Completed Quizzes', 'முடிந்த வினாடி வினாக்கள்')}{' '}
                    ({completedItems.length})
                  </Text>
                  {completedItems.length > 4 ? (
                    <Pressable onPress={() => setShowAllCompleted((v) => !v)}>
                      <Text style={styles.viewAllWhiteTxt}>
                        {showAllCompleted ? t('Show Less', 'குறைவு') : t('View All ›', 'அனைத்தும் ›')}
                      </Text>
                    </Pressable>
                  ) : null}
                </View>

                <View style={[styles.sectionBody, isWide && styles.sectionBodyWide]}>
                  {completedItems.length === 0 ? (
                    <Text style={styles.sectionEmptyTxt}>
                      {t('Completed tasks will appear here with scores & XP rewards.', 'முடிந்த பணிகள் மதிப்பெண் & XP உடன் இங்கே தோன்றும்.')}
                    </Text>
                  ) : (
                    visibleCompleted.map((item) => {
                      const isQuiz = item.kind === 'quiz';
                      const cardTitle = lang === 'ta' && item.tamil_title ? item.tamil_title : item.title;
                      const shownMarks = item.teacher_marks ?? item.auto_score;

                      return (
                        <View
                          key={item.id}
                          style={[styles.taskCard, isWide && styles.taskCardHalf]}
                        >
                          <View style={styles.taskIconTile}>
                            <Image source={{ uri: HW_COMPLETED_ICON_URI }} style={styles.taskIconImg} resizeMode="contain" />
                          </View>

                          <View style={styles.taskMidCol}>
                            <View style={[styles.kindPill, { backgroundColor: isQuiz ? '#7C3AED' : '#2563EB' }]}>
                              <Text style={styles.kindPillTxt}>
                                {isQuiz ? t('Quiz', 'வினாடி வினா') : t('Homework', 'வீட்டுப்பாடம்')}
                              </Text>
                            </View>
                            <Text style={styles.taskTitle}>{cardTitle}</Text>
                            <Text style={styles.taskMeta}>
                              {item.subject} {item.chapter ? `• ${item.chapter}` : `• Class ${item.class_level}`}
                            </Text>
                            <Text style={styles.taskDue}>
                              {shownMarks !== null && shownMarks !== undefined
                                ? `🏆 ${shownMarks}/${item.max_marks} • ⭐ +${item.xp_awarded || item.xp_reward} XP`
                                : item.submitted_at
                                  ? `📅 ${t('Completed', 'முடிந்தது')}: ${formatLocalSchedule(item.submitted_at, lang)}`
                                  : `⭐ +${item.xp_awarded || item.xp_reward} XP`}
                            </Text>
                          </View>

                          <View style={styles.taskRightCol}>
                            <View style={styles.doneStatusPill}>
                              <Text style={styles.doneStatusTxt}>
                                ✓ {item.submission_status === 'graded' ? t('Graded', 'மதிப்பிடப்பட்டது') : t('Completed', 'முடிந்தது')}
                              </Text>
                            </View>
                            <Pressable
                              accessibilityRole="button"
                              onPress={() => setResultModalItem(item)}
                              style={({ pressed }) => [styles.viewResultsBtn, pressed && { opacity: 0.85 }]}
                            >
                              <Text style={styles.viewResultsTxt}>
                                📊 {t('View Results', 'முடிவுகள்')}
                              </Text>
                            </Pressable>
                          </View>
                        </View>
                      );
                    })
                  )}
                </View>
              </View>
            ) : null}
          </View>
        )}
      </View>

      {/* Homework Submission Modal */}
      <Modal visible={Boolean(activeHw)} transparent animationType="fade" onRequestClose={() => setActiveHw(null)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHdrGreen}>
              <Text style={styles.modalHdrTxt}>📝 {activeHw?.title}</Text>
              <Pressable onPress={() => setActiveHw(null)}>
                <Text style={styles.modalHdrClose}>✕</Text>
              </Pressable>
            </View>
            <View style={styles.modalBody}>
              {activeHw?.instructions ? (
                <Text style={styles.modalInstTxt}>{activeHw.instructions}</Text>
              ) : null}
              {activeHw?.attachment_url ? (
                <Pressable
                  onPress={() => {
                    const u = resolveAcademyAssetUrl(apiUrl, activeHw.attachment_url);
                    if (u) void Linking.openURL(u);
                  }}
                  style={styles.wsAttachBtn}
                >
                  <Text style={styles.wsAttachTxt}>📎 {t('Download Attached Worksheet', 'பயிற்சித் தாளைப் பதிவிறக்கு')}</Text>
                </Pressable>
              ) : null}
              <TextInput
                value={hwText}
                onChangeText={setHwText}
                multiline
                numberOfLines={4}
                placeholder={t('Write your homework answer here...', 'உங்கள் வீட்டுப்பாட பதிலை இங்கே எழுதுங்கள்...')}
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
                      📎 {t('Upload Worksheet', 'கோப்பைப் பதிவேற்று')}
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
                  <Text style={styles.cancelBtnTxt}>{t('Close', 'மூடு')}</Text>
                </Pressable>
                <Pressable
                  onPress={() => void submitHomework()}
                  disabled={hwBusy || (!hwText.trim() && !hwFileUrl)}
                  style={[styles.submitMainBtn, (hwBusy || (!hwText.trim() && !hwFileUrl)) && { opacity: 0.5 }]}
                >
                  {hwBusy ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Text style={styles.ctaWhiteTxt}>{t('Submit Homework', 'சமர்ப்பி')}</Text>
                  )}
                </Pressable>
              </View>
            </View>
          </View>
        </View>
      </Modal>

      {/* Interactive One-Question-at-a-Time Quiz Runner Modal */}
      <Modal visible={Boolean(activeQuiz)} transparent animationType="fade" onRequestClose={() => setActiveQuiz(null)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHdrPurple}>
              <Text style={styles.modalHdrTxt}>🎮 {activeQuiz?.title}</Text>
              <Pressable onPress={() => setActiveQuiz(null)}>
                <Text style={styles.modalHdrClose}>✕</Text>
              </Pressable>
            </View>
            <View style={styles.modalBody}>
              {activeQuiz && currentQuestion ? (
                <>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text style={{ fontSize: 12, fontWeight: '900', color: '#7C3AED' }}>
                      {t('Question', 'கேள்வி')} {qIdx + 1} / {activeQuiz.questions_json.length} ({currentQuestion.marks} {t('marks', 'மதிப்பெண்')})
                    </Text>
                    <Text style={{ fontSize: 12, fontWeight: '800', color: '#D97706' }}>
                      ⭐ +{activeQuiz.xp_reward} XP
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
                      placeholder={t('Type your answer...', 'உங்கள் பதிலை எழுதுங்கள்...')}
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
                      <Text style={styles.cancelBtnTxt}>← {t('Previous', 'முந்தைய')}</Text>
                    </Pressable>
                    {qIdx < activeQuiz.questions_json.length - 1 ? (
                      <Pressable onPress={() => setQIdx((i) => i + 1)} style={styles.submitMainBtn}>
                        <Text style={styles.ctaWhiteTxt}>{t('Next Question', 'அடுத்த கேள்வி')} →</Text>
                      </Pressable>
                    ) : (
                      <Pressable
                        onPress={() => void submitQuiz()}
                        disabled={quizBusy}
                        style={[styles.submitMainBtn, { backgroundColor: '#7C3AED' }]}
                      >
                        {quizBusy ? (
                          <ActivityIndicator size="small" color="#FFFFFF" />
                        ) : (
                          <Text style={styles.ctaWhiteTxt}>{t('Submit Quiz ✓', 'சமர்ப்பி ✓')}</Text>
                        )}
                      </Pressable>
                    )}
                  </View>
                </>
              ) : (
                <Text style={{ color: '#64748B' }}>
                  {t('No questions configured in this quiz.', 'இந்த வினாடி வினாவில் கேள்விகள் இல்லை.')}
                </Text>
              )}
            </View>
          </View>
        </View>
      </Modal>

      {/* Results & Feedback Viewer Modal */}
      <Modal
        visible={Boolean(resultModalItem)}
        transparent
        animationType="fade"
        onRequestClose={() => setResultModalItem(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHdrGreen}>
              <Text style={styles.modalHdrTxt}>📊 {t('Task Results', 'பணி முடிவுகள்')}</Text>
              <Pressable onPress={() => setResultModalItem(null)}>
                <Text style={styles.modalHdrClose}>✕</Text>
              </Pressable>
            </View>
            {resultModalItem ? (
              <View style={styles.modalBody}>
                <Text style={styles.resTitle}>
                  {lang === 'ta' && resultModalItem.tamil_title
                    ? resultModalItem.tamil_title
                    : resultModalItem.title}
                </Text>
                <Text style={styles.resMeta}>
                  {resultModalItem.subject} • Class {resultModalItem.class_level}
                </Text>
                <View style={styles.resStatsBox}>
                  <Text style={styles.resStatLine}>
                    🏆 {t('Score', 'மதிப்பெண்')}:{' '}
                    {resultModalItem.teacher_marks ?? resultModalItem.auto_score ?? '—'} / {resultModalItem.max_marks}
                  </Text>
                  <Text style={styles.resStatLine}>
                    ⭐ {t('XP Awarded', 'பெற்ற XP')}: +{resultModalItem.xp_awarded || resultModalItem.xp_reward} XP
                  </Text>
                  {resultModalItem.submitted_at ? (
                    <Text style={styles.resStatLine}>
                      📅 {t('Completed', 'முடிந்தது')}: {formatLocalSchedule(resultModalItem.submitted_at, lang)}
                    </Text>
                  ) : null}
                </View>
                {resultModalItem.teacher_feedback ? (
                  <View style={styles.feedbackBox}>
                    <Text style={styles.feedbackTxt}>
                      💬 {t('Teacher Feedback', 'ஆசிரியர் கருத்து')}: {resultModalItem.teacher_feedback}
                    </Text>
                  </View>
                ) : null}
                <View style={styles.modalActions}>
                  <Pressable onPress={() => setResultModalItem(null)} style={styles.cancelBtn}>
                    <Text style={styles.cancelBtnTxt}>{t('Close', 'மூடு')}</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => {
                      const target = resultModalItem;
                      setResultModalItem(null);
                      if (target.kind === 'quiz') openQuizRunner(target);
                      else openHwModal(target);
                    }}
                    style={styles.submitMainBtn}
                  >
                    <Text style={styles.ctaWhiteTxt}>
                      {resultModalItem.kind === 'quiz'
                        ? t('Retry Quiz', 'மீண்டும் முயற்சி')
                        : t('View Submission', 'பதிலைப் பார்')}
                    </Text>
                  </Pressable>
                </View>
              </View>
            ) : null}
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, width: '100%', backgroundColor: 'transparent' },
  scrollContent: {
    paddingHorizontal: 4,
    paddingTop: 4,
    paddingBottom: 26,
    alignItems: 'center',
  },
  centerShell: { width: '100%', maxWidth: 960, gap: 10 },

  bannerOuter: {
    position: 'relative',
    width: '100%',
    borderRadius: 20,
    overflow: 'hidden',
    backgroundColor: '#BAE6FD',
    borderWidth: 2,
    borderColor: '#86EFAC',
    paddingTop: 8,
    paddingBottom: 18,
    paddingHorizontal: 8,
  },
  bannerOuterWide: { paddingTop: 12, paddingBottom: 20, paddingHorizontal: 18 },
  forestBgImg: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    height: '100%',
  },
  bannerGrassEdge: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 16,
    backgroundColor: '#4ADE80',
    opacity: 0.45,
  },
  heroRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6, zIndex: 2 },
  heroRowTight: { gap: 4 },
  mascotBox: { alignItems: 'center', justifyContent: 'flex-end', flexShrink: 0 },
  mascotImg: { width: '100%', height: '100%' },
  boardCol: { flex: 1, minWidth: 0, alignItems: 'center', justifyContent: 'center', gap: 5 },
  eyebrowPill: {
    backgroundColor: '#FEF3C7',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 3,
    borderWidth: 2,
    borderColor: '#582C0B',
  },
  eyebrowTxt: { fontSize: 11, fontWeight: '900', color: '#582C0B' },
  woodBoardBox: {
    position: 'relative',
    width: '100%',
    maxWidth: 420,
    minHeight: 70,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingVertical: 11,
  },
  woodBoardBoxWide: { maxWidth: 460, minHeight: 84, paddingVertical: 13 },
  woodSignImg: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    height: '100%',
  },
  woodTitleInner: { alignItems: 'center', justifyContent: 'center', width: '100%', zIndex: 2 },
  woodTitleTxt: {
    fontSize: 20,
    lineHeight: 25,
    fontWeight: '900',
    color: '#FDE047',
    textAlign: 'center',
    textShadowColor: '#451A03',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 3,
  },
  woodTitleTxtWide: { fontSize: 26, lineHeight: 31 },
  taglinePill: {
    backgroundColor: '#FEF9E7',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 4.5,
    borderWidth: 1.5,
    borderColor: '#CA8A04',
    maxWidth: '100%',
  },
  taglineTxt: { fontSize: 10.5, lineHeight: 14, fontWeight: '900', color: '#451A03', textAlign: 'center' },
  cornerBooks: { position: 'absolute', right: 10, bottom: 4, width: 66, height: 44, zIndex: 3 },

  summaryCard: {
    marginTop: -12,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 2,
    borderColor: '#D1FAE5',
    paddingVertical: 9,
    paddingHorizontal: 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    shadowColor: '#14532D',
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
    zIndex: 4,
  },
  summaryCol: { flex: 1, minWidth: 0, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3, gap: 4 },
  summaryLabelRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, maxWidth: '100%' },
  summaryIcon: { width: 17, height: 17, flexShrink: 0 },
  summaryLabel: { fontSize: 11.5, fontWeight: '800', color: '#1E293B' },
  xpPill: { backgroundColor: '#7C3AED', borderRadius: 999, paddingHorizontal: 11, paddingVertical: 4, minWidth: 64, alignItems: 'center' },
  xpPillTxt: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '900' },
  coinsPill: { backgroundColor: '#FACC15', borderRadius: 999, paddingHorizontal: 13, paddingVertical: 4, minWidth: 58, alignItems: 'center', borderWidth: 1, borderColor: '#EAB308' },
  coinsPillTxt: { color: '#451A03', fontSize: 13, fontWeight: '900' },
  tasksDonePill: { backgroundColor: '#BBF7D0', borderRadius: 999, paddingHorizontal: 16, paddingVertical: 4, minWidth: 54, alignItems: 'center', borderWidth: 1, borderColor: '#86EFAC' },
  tasksDoneTxt: { color: '#14532D', fontSize: 13, fontWeight: '900' },
  summaryDivider: { width: 1, height: 36, backgroundColor: '#E2E8F0' },

  tabSwitchCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: '#BBF7D0',
    padding: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  tabHalfBtn: {
    flex: 1,
    minWidth: 0,
    borderRadius: 999,
    paddingVertical: 8,
    paddingHorizontal: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  tabHalfHomeworkActive: { backgroundColor: '#16A34A' },
  tabHalfQuizActive: { backgroundColor: '#7C3AED' },
  tabEmoji: { fontSize: 14 },
  tabHalfTxt: { fontSize: 13, fontWeight: '900', color: '#1E293B' },
  tabHalfTxtActive: { color: '#FFFFFF' },

  chipsScroll: { width: '100%', flexGrow: 0 },
  chipsRow: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingVertical: 2 },
  subjPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: '#BBF7D0',
    paddingHorizontal: 12,
    paddingVertical: 6.5,
  },
  subjPillActive: { backgroundColor: '#16A34A', borderColor: '#15803D' },
  subjIcon: { fontSize: 12.5 },
  subjTxt: { fontSize: 12.5, fontWeight: '900', color: '#1E293B' },
  subjTxtActive: { color: '#FFFFFF' },

  statusPillsRow: { flexDirection: 'row', alignItems: 'center', gap: 7, flexWrap: 'wrap' },
  stPill: {
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    paddingHorizontal: 13,
    paddingVertical: 6,
  },
  stPillActive: { backgroundColor: '#7C3AED', borderColor: '#6D28D9' },
  stPillTxt: { fontSize: 12, fontWeight: '900', color: '#334155' },
  stPillTxtActive: { color: '#FFFFFF' },

  errCard: {
    backgroundColor: '#FEF3C7',
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: '#F59E0B',
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  errTxt: { flex: 1, fontSize: 12.5, fontWeight: '800', color: '#92400E' },
  retryBtn: { backgroundColor: '#16A34A', borderRadius: 999, paddingHorizontal: 14, paddingVertical: 7 },
  retryBtnTxt: { color: '#FFFFFF', fontSize: 12, fontWeight: '900' },

  loadingCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: '#BBF7D0',
    padding: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  loadingTxt: { fontSize: 13.5, fontWeight: '800', color: '#15803D' },

  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 2,
    borderColor: '#BBF7D0',
    padding: 22,
    alignItems: 'center',
    gap: 8,
  },
  emptyDino: { width: 88, height: 100 },
  emptyTitle: { fontSize: 16, fontWeight: '900', color: '#0F172A', textAlign: 'center' },
  emptySub: { fontSize: 12.5, color: '#64748B', textAlign: 'center', maxWidth: 440 },
  emptyCtaBtn: { marginTop: 4, backgroundColor: '#16A34A', borderRadius: 999, paddingHorizontal: 18, paddingVertical: 9 },
  emptyCtaTxt: { color: '#FFFFFF', fontSize: 13, fontWeight: '900' },

  sectionBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 2,
    borderColor: '#DDD6FE',
    overflow: 'hidden',
    shadowColor: '#0F172A',
    shadowOpacity: 0.06,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  pendingSecHdr: {
    backgroundColor: '#7C3AED',
    paddingHorizontal: 14,
    paddingVertical: 9,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  completedSecHdr: {
    backgroundColor: '#16A34A',
    paddingHorizontal: 14,
    paddingVertical: 9,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  secHdrTxt: { color: '#FFFFFF', fontSize: 14.5, fontWeight: '900' },
  viewAllWhiteTxt: { color: '#F0FDF4', fontSize: 12.5, fontWeight: '900' },
  sectionBody: { padding: 10, gap: 9 },
  sectionBodyWide: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10, columnGap: 10 },
  sectionEmptyTxt: { fontSize: 13, color: '#64748B', fontWeight: '700', textAlign: 'center', paddingVertical: 10, width: '100%' },

  taskCard: {
    width: '100%',
    backgroundColor: '#F8FAFC',
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    padding: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  taskCardHalf: { width: '49%' },
  taskIconTile: {
    width: 58,
    height: 58,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    padding: 5,
  },
  taskIconImg: { width: '100%', height: '100%' },

  taskMidCol: { flex: 1, minWidth: 0, gap: 2 },
  kindPill: { alignSelf: 'flex-start', borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
  kindPillTxt: { color: '#FFFFFF', fontSize: 10, fontWeight: '900' },
  taskTitle: { fontSize: 14, fontWeight: '900', color: '#0F172A' },
  taskMeta: { fontSize: 12, fontWeight: '700', color: '#475569' },
  taskDue: { fontSize: 11.5, fontWeight: '800', color: '#334155', marginTop: 1 },

  taskRightCol: { flexShrink: 0, alignItems: 'flex-end', justifyContent: 'center', gap: 6 },
  pendingStatusPill: {
    backgroundColor: '#FFFBEB',
    borderColor: '#FBBF24',
    borderWidth: 1.5,
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 2.5,
  },
  pendingStatusTxt: { color: '#92400E', fontSize: 11, fontWeight: '900' },
  doneStatusPill: {
    backgroundColor: '#DCFCE7',
    borderColor: '#22C55E',
    borderWidth: 1.5,
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 2.5,
  },
  doneStatusTxt: { color: '#15803D', fontSize: 11, fontWeight: '900' },
  startHwBtn: { backgroundColor: '#16A34A', borderRadius: 999, paddingHorizontal: 11, paddingVertical: 8 },
  takeQuizBtn: { backgroundColor: '#7C3AED', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8 },
  ctaWhiteTxt: { color: '#FFFFFF', fontSize: 12, fontWeight: '900' },
  viewResultsBtn: {
    backgroundColor: '#FFFFFF',
    borderColor: '#CBD5E1',
    borderWidth: 1.5,
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 7,
  },
  viewResultsTxt: { color: '#0F172A', fontSize: 11.5, fontWeight: '900' },

  // Modals
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  modalCard: {
    width: '100%',
    maxWidth: 480,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: '#BBF7D0',
  },
  modalHdrGreen: {
    backgroundColor: '#16A34A',
    paddingHorizontal: 14,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalHdrPurple: {
    backgroundColor: '#7C3AED',
    paddingHorizontal: 14,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalHdrTxt: { color: '#FFFFFF', fontSize: 15, fontWeight: '900', flex: 1 },
  modalHdrClose: { color: '#FFFFFF', fontSize: 16, fontWeight: '900', paddingLeft: 10 },
  modalBody: { padding: 14, gap: 10 },
  modalInstTxt: { fontSize: 13, color: '#334155', fontWeight: '600' },
  wsAttachBtn: { backgroundColor: '#EFF6FF', borderRadius: 10, padding: 9, borderWidth: 1, borderColor: '#BFDBFE' },
  wsAttachTxt: { color: '#1D4ED8', fontSize: 12.5, fontWeight: '800' },
  hwTextArea: {
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    padding: 10,
    minHeight: 88,
    fontSize: 13.5,
    color: '#0F172A',
    backgroundColor: '#F8FAFC',
    textAlignVertical: 'top',
  },
  uploadWsBtn: {
    backgroundColor: '#DBEAFE',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 4 },
  cancelBtn: {
    backgroundColor: '#F1F5F9',
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 9,
  },
  cancelBtnTxt: { color: '#334155', fontSize: 13, fontWeight: '900' },
  submitMainBtn: {
    backgroundColor: '#16A34A',
    borderRadius: 999,
    paddingHorizontal: 18,
    paddingVertical: 9,
  },
  optBtn: {
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    padding: 10,
    backgroundColor: '#F8FAFC',
  },
  optBtnSelected: { backgroundColor: '#7C3AED', borderColor: '#5B21B6' },
  optTxt: { fontSize: 13.5, fontWeight: '800', color: '#0F172A' },
  quizResBox: { backgroundColor: '#DCFCE7', borderRadius: 12, padding: 10, borderWidth: 1, borderColor: '#4ADE80' },
  resTitle: { fontSize: 16, fontWeight: '900', color: '#0F172A' },
  resMeta: { fontSize: 12.5, fontWeight: '700', color: '#475569' },
  resStatsBox: { backgroundColor: '#F8FAFC', borderRadius: 12, padding: 10, gap: 4, borderWidth: 1, borderColor: '#E2E8F0' },
  resStatLine: { fontSize: 13, fontWeight: '800', color: '#1E293B' },
  feedbackBox: { backgroundColor: '#FFFBEB', borderRadius: 12, padding: 10, borderWidth: 1, borderColor: '#FCD34D' },
  feedbackTxt: { fontSize: 12.5, fontWeight: '800', color: '#92400E' },
});
