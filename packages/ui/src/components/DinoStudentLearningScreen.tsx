/// <reference path="../assets.d.ts" />
import React, { useCallback, useEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import dinoReading from '../assets/dino-reading.jpg';
import { useResponsive } from '../hooks/useResponsive';
import { useLanguage } from '../theme/LanguageContext';
import { useStudentAuth } from '../theme/StudentAuthContext';
import { colors, radii, spacing, typography } from '../theme/tokens';
import { DinoBadge } from './DinoBadge';
import { DinoButton } from './DinoButton';
import { DinoCard } from './DinoCard';
import { DinoHeader } from './DinoHeader';
import { DinoModuleRoundsRunner } from './DinoModuleRoundsRunner';
import { DinoScreenContainer } from './DinoScreenContainer';
import { STICKY_THEME_PALETTE, StickyColorTheme } from './DinoStickyNoteCard';
import { DinoStudentSignInCard } from './DinoStudentSignInCard';
import { DinoBody, DinoHeading, DinoLabel } from './DinoText';

export interface DinoStudentLearningScreenProps {
  apiUrl: string;
  platformLabel: string;
  onNavigateHome?: () => void;
  onNavigateRegister?: () => void;
  onNavigateNotes?: () => void;
}

interface PracticeQuestionItem {
  question: string;
  hint: string;
  answer: string;
}

interface TopicSummaryItem {
  id: number;
  topic_order: number;
  title: string;
  source_type: string;
  color_theme: StickyColorTheme;
  quiz_count: number;
  best_score_percent: number | null;
  best_stars: number;
}

interface ChapterTopicsItem {
  id: number;
  chapter_number: number;
  title: string;
  topics: TopicSummaryItem[];
}

interface SubjectCardItem {
  id: number;
  name: string;
  description: string | null;
  color_theme: StickyColorTheme;
  chapters_count: number;
  topics_count: number;
  chapters: ChapterTopicsItem[];
}

interface LearningDashboardData {
  student_name: string;
  class_level: number;
  class_label: string;
  total_stars: number;
  completed_quizzes: number;
  subjects: SubjectCardItem[];
}

interface QuizQuestionItem {
  id: number;
  question_order: number;
  question_text: string;
  options: string[];
}

interface TopicDetailData {
  id: number;
  class_level: number;
  subject_id: number;
  subject_name: string;
  chapter_id: number;
  chapter_number: number;
  chapter_title: string;
  topic_order: number;
  title: string;
  explanation: string;
  examples: string[];
  practice_questions: PracticeQuestionItem[];
  source_type: string;
  color_theme: StickyColorTheme;
  quiz_questions: QuizQuestionItem[];
  best_score_percent: number | null;
  best_stars: number;
}

interface QuizFeedbackItem {
  question_id: number;
  question_text: string;
  selected_option_index: number;
  correct_option_index: number;
  is_correct: boolean;
  explanation: string | null;
}

interface QuizSubmitResult {
  topic_id: number;
  total_questions: number;
  correct_answers: number;
  score_percent: number;
  stars_earned: number;
  encouragement: string;
  results: QuizFeedbackItem[];
}

function renderStars(count: number): string {
  return count > 0 ? '★'.repeat(count) + '☆'.repeat(Math.max(0, 3 - count)) : '☆☆☆';
}

export function DinoStudentLearningScreen({
  apiUrl,
  platformLabel,
  onNavigateHome,
  onNavigateRegister,
  onNavigateNotes,
}: DinoStudentLearningScreenProps) {
  const { columns } = useResponsive();
  const { t } = useLanguage();
  const { sessionToken, student, hydrated, handleUnauthorized, signOut } = useStudentAuth();

  const [dashboard, setDashboard] = useState<LearningDashboardData | null>(null);
  const [selectedSubjectId, setSelectedSubjectId] = useState<number | null>(null);
  const [activeTopic, setActiveTopic] = useState<TopicDetailData | null>(null);

  const [revealedHints, setRevealedHints] = useState<Record<number, boolean>>({});
  const [revealedAnswers, setRevealedAnswers] = useState<Record<number, boolean>>({});
  const [selectedOptions, setSelectedOptions] = useState<Record<number, number>>({});
  const [quizResult, setQuizResult] = useState<QuizSubmitResult | null>(null);

  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [learnTrack, setLearnTrack] = useState<'topics' | 'grammar' | 'vocabulary' | 'reading'>('topics');

  const loadDashboard = useCallback(
    async (token: string) => {
      setLoading(true);
      setLoadError(null);
      try {
        const res = await fetch(`${apiUrl}/student/learning/dashboard`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const body = await res.json().catch(() => null);
        if (res.status === 401) {
          setDashboard(null);
          handleUnauthorized('Your session expired. Please sign in with your mobile number.');
          return;
        }
        if (!res.ok) {
          setLoadError(
            body?.error?.message || body?.detail || 'Unable to load learning dashboard.'
          );
          return;
        }
        setDashboard(body as LearningDashboardData);
      } catch {
        setLoadError(`Unable to reach DinoSpeak API at ${apiUrl}.`);
      } finally {
        setLoading(false);
      }
    },
    [apiUrl, handleUnauthorized]
  );

  useEffect(() => {
    if (!hydrated) return;
    if (!sessionToken || !student) {
      setDashboard(null);
      setSelectedSubjectId(null);
      setActiveTopic(null);
      return;
    }
    if (student.classLevel >= 1 && student.classLevel <= 9) {
      void loadDashboard(sessionToken);
    }
  }, [hydrated, sessionToken, student, loadDashboard]);

  async function openTopicLesson(topicId: number) {
    if (!sessionToken) return;
    setLoading(true);
    setLoadError(null);
    setQuizResult(null);
    setSelectedOptions({});
    setRevealedHints({});
    setRevealedAnswers({});
    try {
      const res = await fetch(`${apiUrl}/student/learning/topics/${topicId}`, {
        headers: { Authorization: `Bearer ${sessionToken}` },
      });
      const body = await res.json().catch(() => null);
      if (res.status === 401) {
        handleUnauthorized();
        return;
      }
      if (!res.ok) {
        setLoadError(body?.error?.message || body?.detail || 'Could not load lesson.');
        return;
      }
      setActiveTopic(body as TopicDetailData);
    } catch {
      setLoadError(`Unable to reach DinoSpeak API at ${apiUrl}.`);
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmitQuiz() {
    if (!sessionToken || !activeTopic) return;
    setLoadError(null);
    const missing = activeTopic.quiz_questions.find(
      (q) => selectedOptions[q.id] === undefined
    );
    if (missing) {
      setLoadError(
        `Please pick an answer for Question #${missing.question_order} before checking!`
      );
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(
        `${apiUrl}/student/learning/topics/${activeTopic.id}/quiz/submit`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${sessionToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            answers: activeTopic.quiz_questions.map((q) => ({
              question_id: q.id,
              selected_option_index: selectedOptions[q.id],
            })),
          }),
        }
      );
      const body = await res.json().catch(() => null);
      if (res.status === 401) {
        handleUnauthorized();
        return;
      }
      if (!res.ok) {
        setLoadError(body?.error?.message || body?.detail || 'Could not grade quiz.');
        return;
      }
      setQuizResult(body as QuizSubmitResult);
      await loadDashboard(sessionToken);
    } catch {
      setLoadError(`Unable to reach DinoSpeak API at ${apiUrl}.`);
    } finally {
      setLoading(false);
    }
  }

  function handleSignOut() {
    setDashboard(null);
    setSelectedSubjectId(null);
    setActiveTopic(null);
    setQuizResult(null);
    setLoadError(null);
    void signOut(apiUrl);
  }

  const activeSubject =
    dashboard?.subjects.find((s) => s.id === selectedSubjectId) ?? null;

  return (
    <DinoScreenContainer>
      <DinoHeader
        platformLabel={platformLabel}
        phaseLabel={t('Grades 1–9 Learning', 'வகுப்புகள் 1–9 கற்றல்')}
      />

      <View style={styles.topActions}>
        {onNavigateHome ? (
          <DinoButton
            label={t('← Back to Home', '← முகப்புக்குத் திரும்பு')}
            variant="outline"
            onPress={onNavigateHome}
          />
        ) : null}
        {sessionToken && student ? (
          <View style={styles.sessionBar}>
            <DinoBadge
              label={`${student.fullName} • ${t(`Class ${student.classLevel}`, `வகுப்பு ${student.classLevel}`)}`}
              tone="green"
            />
            {dashboard ? (
              <DinoBadge
                label={`★ ${dashboard.total_stars} ${t('Dino Stars', 'டைனோ நட்சத்திரங்கள்')}`}
                tone="amber"
              />
            ) : null}
            {student.classLevel <= 9 ? (
              <DinoButton
                label={loading ? t('Loading...', 'ஏற்றுகிறது...') : t('Refresh', 'புதுப்பி')}
                variant="secondary"
                disabled={loading}
                onPress={() => void loadDashboard(sessionToken)}
              />
            ) : null}
            <DinoButton label={t('Log Out', 'வெளியேறு')} variant="outline" onPress={handleSignOut} />
          </View>
        ) : null}
      </View>

      {!hydrated ? (
        <DinoCard tone="green">
          <DinoBody>{t('Checking student session...', 'அமர்வு சரிபார்க்கப்படுகிறது...')}</DinoBody>
        </DinoCard>
      ) : !sessionToken || !student ? (
        <DinoStudentSignInCard
          apiUrl={apiUrl}
          moduleTitle={t('DinoSpeak Learning', 'டைனோஸ்பீக் கற்றல்')}
          tone="green"
          onNavigateRegister={onNavigateRegister}
        />
      ) : (
        <View style={styles.bodyStack}>
          {/* Track Switcher: Class Lessons + Mandatory 20-Round Grammar, Vocabulary & Reading */}
          <View style={styles.navBarRow}>
            {(
              [
                { key: 'topics', label: student.classLevel <= 9 ? t('📖 Class Lessons', '📖 வகுப்புப் பாடங்கள்') : t('📓 Senior Track', '📓 மேல்நிலை') },
                { key: 'grammar', label: t('📝 Grammar (20 Rounds)', '📝 இலக்கணம் (20)') },
                { key: 'vocabulary', label: t('📚 Vocabulary (20 Rounds)', '📚 சொல்லகராதி (20)') },
                { key: 'reading', label: t('📖 Reading (20 Rounds)', '📖 வாசிப்பு (20)') },
              ] as const
            ).map((tab) => (
              <DinoButton
                key={tab.key}
                label={tab.label}
                variant={learnTrack === tab.key ? 'primary' : 'outline'}
                onPress={() => setLearnTrack(tab.key)}
              />
            ))}
          </View>

          {learnTrack === 'grammar' ? (
            <DinoModuleRoundsRunner
              apiUrl={apiUrl}
              moduleKey="grammar"
              moduleTitle="Grammar Practice"
              moduleTamilTitle="இலக்கணப் பயிற்சி"
              moduleEmoji="📝"
              equippedAccessories={student.equippedAccessories ?? []}
            />
          ) : learnTrack === 'vocabulary' ? (
            <DinoModuleRoundsRunner
              apiUrl={apiUrl}
              moduleKey="vocabulary"
              moduleTitle="Vocabulary Practice"
              moduleTamilTitle="சொல்லகராதி பயிற்சி"
              moduleEmoji="📚"
              equippedAccessories={student.equippedAccessories ?? []}
            />
          ) : learnTrack === 'reading' ? (
            <DinoModuleRoundsRunner
              apiUrl={apiUrl}
              moduleKey="reading"
              moduleTitle="Reading Practice"
              moduleTamilTitle="வாசிப்புப் பயிற்சி"
              moduleEmoji="📖"
              equippedAccessories={student.equippedAccessories ?? []}
            />
          ) : student.classLevel >= 10 ? (
            <DinoCard tone="sky" softBackground>
              <View style={styles.welcomeHero}>
                <Image
                  source={dinoReading}
                  style={styles.dinoIllustration}
                  resizeMode="contain"
                  accessibilityLabel={t('Cute dinosaur reading a colourful picture book', 'புத்தகம் படிக்கும் டைனோசர்')}
                />
                <View style={styles.heroText}>
                  <DinoBadge
                    label={t(
                      `Class ${student.classLevel} Senior Track`,
                      `வகுப்பு ${student.classLevel} மேல்நிலைப் பிரிவு`
                    )}
                    tone="sky"
                  />
                  <DinoHeading variant="h1">
                    {t(
                      `${student.fullName}, Class ${student.classLevel} Smart Notes Are Ready!`,
                      `${student.fullName}, வகுப்பு ${student.classLevel} ஸ்மார்ட் குறிப்புகள் தயார்!`
                    )}
                  </DinoHeading>
                  <View style={styles.sessionBar}>
                    {onNavigateNotes ? (
                      <DinoButton
                        label={t(
                          `Open Class ${student.classLevel} Smart Notes →`,
                          `வகுப்பு ${student.classLevel} ஸ்மார்ட் குறிப்புகளைத் திற →`
                        )}
                        onPress={onNavigateNotes}
                      />
                    ) : null}
                    {onNavigateHome ? (
                      <DinoButton
                        label={t('← Back to Home', '← முகப்புக்குத் திரும்பு')}
                        variant="outline"
                        onPress={onNavigateHome}
                      />
                    ) : null}
                  </View>
                </View>
              </View>
            </DinoCard>
          ) : (
            <View style={styles.bodyStack}>
          {loadError ? (
            <View style={styles.errorBanner} accessibilityRole="alert">
              <DinoLabel color={colors.error}>{loadError}</DinoLabel>
            </View>
          ) : null}

          {activeTopic ? (
            /* LEVEL 3: Interactive Topic Lesson + Practice + Auto-Scored Quiz */
            <View style={styles.bodyStack}>
              <View style={styles.navBarRow}>
                <DinoButton
                  label={t('← Back to Chapters', '← அத்தியாயங்களுக்குத் திரும்பு')}
                  variant="outline"
                  onPress={() => {
                    setActiveTopic(null);
                    setQuizResult(null);
                  }}
                />
                <DinoBadge
                  label={`${activeTopic.subject_name} • Ch. ${activeTopic.chapter_number}`}
                  tone="sky"
                />
              </View>

              <DinoCard tone="green" softBackground>
                <View style={styles.sectionGap}>
                  <DinoBadge
                    label={
                      activeTopic.source_type === 'pdf'
                        ? 'Interactive PDF Lesson'
                        : 'Topic Lesson'
                    }
                    tone="green"
                  />
                  <DinoHeading variant="h1">{activeTopic.title}</DinoHeading>
                  <DinoBody large>{activeTopic.explanation}</DinoBody>
                </View>
              </DinoCard>

              {activeTopic.examples.length > 0 ? (
                <DinoCard tone="amber">
                  <View style={styles.sectionGap}>
                    <DinoBadge label="Fun Examples" tone="amber" />
                    {activeTopic.examples.map((ex, i) => (
                      <View key={`ex-${i}`} style={styles.exampleItem}>
                        <DinoBody>★ {ex}</DinoBody>
                      </View>
                    ))}
                  </View>
                </DinoCard>
              ) : null}

              {activeTopic.practice_questions.length > 0 ? (
                <DinoCard tone="lavender">
                  <View style={styles.sectionGap}>
                    <DinoBadge label="Practice Time" tone="lavender" />
                    <DinoHeading variant="h2">Try These Practice Questions</DinoHeading>
                    {activeTopic.practice_questions.map((pq, idx) => (
                      <View key={`pq-${idx}`} style={styles.practiceCard}>
                        <DinoHeading variant="h3">
                          {idx + 1}. {pq.question}
                        </DinoHeading>
                        <View style={styles.actionsRow}>
                          <DinoButton
                            label={revealedHints[idx] ? 'Hide Hint' : 'Show Hint'}
                            variant="outline"
                            onPress={() =>
                              setRevealedHints((p) => ({ ...p, [idx]: !p[idx] }))
                            }
                          />
                          <DinoButton
                            label={revealedAnswers[idx] ? 'Hide Answer' : 'Show Answer'}
                            variant="secondary"
                            onPress={() =>
                              setRevealedAnswers((p) => ({ ...p, [idx]: !p[idx] }))
                            }
                          />
                        </View>
                        {revealedHints[idx] ? (
                          <DinoLabel color={colors.lavenderNote}>
                            Hint: {pq.hint}
                          </DinoLabel>
                        ) : null}
                        {revealedAnswers[idx] ? (
                          <DinoBody color={colors.dinoGreenDark}>
                            Answer: {pq.answer}
                          </DinoBody>
                        ) : null}
                      </View>
                    ))}
                  </View>
                </DinoCard>
              ) : null}

              {activeTopic.quiz_questions.length > 0 ? (
                <DinoCard tone="sky">
                  <View style={styles.sectionGap}>
                    <DinoBadge label="Interactive Quiz" tone="sky" />
                    <DinoHeading variant="h2">
                      Dino Quiz ({activeTopic.quiz_questions.length} Questions)
                    </DinoHeading>

                    {quizResult ? (
                      <View style={styles.quizResultBanner}>
                        <DinoHeading variant="h2" color={colors.dinoGreenDark}>
                          {quizResult.encouragement}
                        </DinoHeading>
                        <DinoBody large>
                          Score: {quizResult.correct_answers} /{' '}
                          {quizResult.total_questions} ({quizResult.score_percent}%) •{' '}
                          {renderStars(quizResult.stars_earned)}
                        </DinoBody>
                      </View>
                    ) : null}

                    {activeTopic.quiz_questions.map((q) => {
                      const feedback = quizResult?.results.find(
                        (r) => r.question_id === q.id
                      );
                      return (
                        <View key={q.id} style={styles.quizQuestionBox}>
                          <DinoHeading variant="h3">
                            Q{q.question_order}. {q.question_text}
                          </DinoHeading>

                          <View style={styles.optionsStack}>
                            {q.options.map((opt, optIdx) => {
                              const picked = selectedOptions[q.id] === optIdx;
                              const isCorrectOpt =
                                feedback && feedback.correct_option_index === optIdx;
                              const isWrongPicked =
                                feedback && picked && !feedback.is_correct;

                              return (
                                <Pressable
                                  key={`${q.id}-${optIdx}`}
                                  accessibilityRole="button"
                                  disabled={Boolean(quizResult)}
                                  onPress={() =>
                                    setSelectedOptions((prev) => ({
                                      ...prev,
                                      [q.id]: optIdx,
                                    }))
                                  }
                                  style={[
                                    styles.optionBtn,
                                    picked && styles.optionBtnPicked,
                                    isCorrectOpt && styles.optionBtnCorrect,
                                    isWrongPicked && styles.optionBtnWrong,
                                  ]}
                                >
                                  <Text
                                    style={[
                                      styles.optionText,
                                      picked && styles.optionTextPicked,
                                    ]}
                                  >
                                    {String.fromCharCode(65 + optIdx)}. {opt}
                                  </Text>
                                </Pressable>
                              );
                            })}
                          </View>

                          {feedback ? (
                            <DinoLabel
                              color={
                                feedback.is_correct ? colors.dinoGreenDark : colors.error
                              }
                            >
                              {feedback.is_correct ? '✓ Correct! ' : '✗ Not quite. '}
                              {feedback.explanation ?? ''}
                            </DinoLabel>
                          ) : null}
                        </View>
                      );
                    })}

                    <View style={styles.actionsRow}>
                      {!quizResult ? (
                        <DinoButton
                          label={loading ? 'Grading...' : 'Check My Answers!'}
                          disabled={loading}
                          onPress={() => void handleSubmitQuiz()}
                        />
                      ) : (
                        <DinoButton
                          label="Try Quiz Again"
                          variant="secondary"
                          onPress={() => {
                            setQuizResult(null);
                            setSelectedOptions({});
                          }}
                        />
                      )}
                    </View>
                  </View>
                </DinoCard>
              ) : null}
            </View>
          ) : activeSubject ? (
            /* LEVEL 2: Chapters & Topics for selected Subject */
            <View style={styles.bodyStack}>
              <View style={styles.navBarRow}>
                <DinoButton
                  label="← All Subjects"
                  variant="outline"
                  onPress={() => setSelectedSubjectId(null)}
                />
                <DinoBadge
                  label={`${dashboard?.class_label} • ${activeSubject.name}`}
                  tone="green"
                />
              </View>

              {activeSubject.chapters.map((chapter) => (
                <DinoCard key={chapter.id} tone="sky">
                  <View style={styles.sectionGap}>
                    <DinoHeading variant="h2">
                      Chapter {chapter.chapter_number}: {chapter.title}
                    </DinoHeading>

                    <View style={styles.topicsList}>
                      {chapter.topics.map((topic) => {
                        const pal =
                          STICKY_THEME_PALETTE[topic.color_theme] ??
                          STICKY_THEME_PALETTE.dino_green;
                        return (
                          <View
                            key={topic.id}
                            style={[
                              styles.topicRow,
                              { backgroundColor: pal.paper, borderColor: pal.border },
                            ]}
                          >
                            <View style={styles.topicInfo}>
                              <DinoHeading variant="h3">{topic.title}</DinoHeading>
                              <DinoLabel caption color={pal.tagText}>
                                {topic.quiz_count} quiz questions • Stars:{' '}
                                {renderStars(topic.best_stars)}
                                {topic.best_score_percent !== null
                                  ? ` (Best: ${topic.best_score_percent}%)`
                                  : ''}
                              </DinoLabel>
                            </View>
                            <DinoButton
                              label="Start Lesson →"
                              onPress={() => void openTopicLesson(topic.id)}
                            />
                          </View>
                        );
                      })}
                    </View>
                  </View>
                </DinoCard>
              ))}
            </View>
          ) : (
            /* LEVEL 1: Class-Wise Subject Cards Dashboard */
            <View style={styles.bodyStack}>
              <DinoCard tone="amber" softBackground>
                <View style={styles.welcomeHero}>
                  <Image
                    source={dinoReading}
                    style={styles.dinoSmallIllustration}
                    resizeMode="contain"
                    accessibilityLabel="DinoSpeak learning mascot"
                  />
                  <View style={styles.heroText}>
                    <DinoBadge
                      label={`${dashboard?.class_label} Learning Hub`}
                      tone="amber"
                    />
                    <DinoHeading variant="h1">
                      Hi {dashboard?.student_name}! Pick a Subject
                    </DinoHeading>
                    <DinoBody muted>
                      {dashboard?.completed_quizzes ?? 0} quizzes completed •{' '}
                      {dashboard?.total_stars ?? 0} Dino Stars collected
                    </DinoBody>
                  </View>
                </View>
              </DinoCard>

              {(dashboard?.subjects.length ?? 0) === 0 ? (
                <DinoCard tone="sky">
                  <View style={styles.sectionGap}>
                    <DinoHeading variant="h3">No Lessons Published Yet</DinoHeading>
                    <DinoBody muted>
                      Your teacher hasn&apos;t published lessons for{' '}
                      {dashboard?.class_label} yet. Check back soon!
                    </DinoBody>
                  </View>
                </DinoCard>
              ) : (
                <View style={[styles.subjectGrid, columns === 2 && styles.subjectGridTwo]}>
                  {dashboard?.subjects.map((subj) => {
                    const pal =
                      STICKY_THEME_PALETTE[subj.color_theme] ??
                      STICKY_THEME_PALETTE.dino_green;
                    return (
                      <View
                        key={subj.id}
                        style={[
                          styles.subjectCard,
                          columns === 2 && styles.subjectCardHalf,
                          { backgroundColor: pal.paper, borderColor: pal.border },
                        ]}
                      >
                        <View
                          style={[styles.subjectStrip, { backgroundColor: pal.strip }]}
                        />
                        <DinoBadge
                          label={`${subj.chapters_count} Chapters • ${subj.topics_count} Topics`}
                          tone="green"
                        />
                        <DinoHeading variant="h2">{subj.name}</DinoHeading>
                        <DinoBody muted>
                          {subj.description ||
                            `Explore fun lessons and quizzes for ${subj.name}.`}
                        </DinoBody>
                        <DinoButton
                          label="Explore Subject →"
                          onPress={() => setSelectedSubjectId(subj.id)}
                        />
                      </View>
                    );
                  })}
                </View>
              )}
            </View>
          )}
        </View>
          )}
        </View>
      )}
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
  welcomeHero: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.md,
  },
  dinoIllustration: {
    width: 112,
    height: 112,
    borderRadius: radii.lg,
  },
  dinoSmallIllustration: {
    width: 88,
    height: 88,
    borderRadius: radii.md,
  },
  heroText: { flex: 1, minWidth: 210, gap: spacing.xs },
  loginForm: { marginTop: spacing.md, gap: spacing.md },
  bodyStack: { gap: spacing.lg },
  sectionGap: { gap: spacing.md, paddingTop: spacing.xs },
  errorBanner: {
    backgroundColor: colors.errorSoft,
    borderColor: colors.error,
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
  chipSelected: { backgroundColor: colors.dinoGreen, borderColor: colors.dinoGreenDark },
  chipText: { ...typography.caption, fontWeight: '700', color: colors.textPrimary },
  chipTextSelected: { color: colors.textOnPrimary },
  navBarRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.sm,
  },
  subjectGrid: { gap: spacing.md },
  subjectGridTwo: { flexDirection: 'row', flexWrap: 'wrap' },
  subjectCard: {
    borderRadius: radii.lg,
    borderWidth: 2,
    padding: spacing.lg,
    paddingTop: spacing.lg + 6,
    gap: spacing.sm,
    overflow: 'hidden',
  },
  subjectCardHalf: { flexBasis: '48%', flexGrow: 1 },
  subjectStrip: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 8,
  },
  topicsList: { gap: spacing.sm },
  topicRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    borderRadius: radii.md,
    borderWidth: 1.5,
    padding: spacing.md,
  },
  topicInfo: { gap: 4, flexShrink: 1 },
  exampleItem: {
    backgroundColor: 'rgba(255,255,255,0.75)',
    borderRadius: radii.md,
    padding: spacing.sm + 4,
  },
  practiceCard: {
    backgroundColor: colors.background,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: spacing.sm,
  },
  actionsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  quizResultBanner: {
    backgroundColor: colors.successSoft,
    borderColor: colors.success,
    borderWidth: 1.5,
    borderRadius: radii.md,
    padding: spacing.md,
    gap: spacing.xs,
  },
  quizQuestionBox: {
    backgroundColor: colors.background,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: spacing.sm,
  },
  optionsStack: { gap: spacing.xs + 2 },
  optionBtn: {
    minHeight: 44,
    borderRadius: radii.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    justifyContent: 'center',
  },
  optionBtnPicked: {
    borderColor: colors.skyBlue,
    backgroundColor: colors.skyBlueSoft,
  },
  optionBtnCorrect: {
    borderColor: colors.dinoGreenDark,
    backgroundColor: colors.successSoft,
  },
  optionBtnWrong: {
    borderColor: colors.error,
    backgroundColor: colors.errorSoft,
  },
  optionText: { ...typography.body, color: colors.textPrimary, fontWeight: '500' },
  optionTextPicked: { fontWeight: '700' },
});
