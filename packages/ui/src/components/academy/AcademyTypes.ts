export type AcademySectionKey =
  | 'academy'
  | 'academy_live'
  | 'academy_recorded'
  | 'academy_schedule'
  | 'academy_my_classes'
  | 'academy_homework'
  | 'academy_trophy_room'
  | 'academy_quiz_journey';

export interface AcademyMaterialItem {
  title: string;
  file_url: string;
  file_type: string;
  size_label?: string;
}

export interface AcademyClassOut {
  id: number;
  code: string;
  class_type: 'live' | 'recorded';
  class_level: number;
  board: string;
  subject: string;
  chapter: string;
  topic: string;
  title: string;
  tamil_title: string;
  description: string;
  tamil_description: string;
  teacher_name: string;
  language: string;
  thumbnail_url?: string | null;
  materials_json: AcademyMaterialItem[];
  scheduled_at?: string | null;
  duration_minutes: number;
  required_xp: number;
  reward_xp: number;
  status: 'draft' | 'pending_review' | 'rejected' | 'published' | 'scheduled' | 'live' | 'completed' | 'ended' | 'cancelled' | 'archived';
  is_published: boolean;
  teacher_photo_url?: string | null;
  scheduled_date_ist?: string;
  start_time_ist?: string;
  end_time_ist?: string;
  max_participants?: number;
  actual_started_at?: string | null;
  actual_ended_at?: string | null;
  is_unlocked: boolean;
  xp_paid: number;
  watch_position_sec: number;
  watch_duration_sec: number;
  watch_progress_percent: number;
  watch_completed: boolean;
  attended: boolean;
  live_participants_count: number;
}

export interface AcademyLandingResponse {
  available_xp: number;
  total_earned_xp: number;
  coins_balance: number;
  level: number;
  unlocked_count: number;
  ongoing_count: number;
  completed_count: number;
  live_classes: AcademyClassOut[];
  recorded_classes: AcademyClassOut[];
  continue_watching: AcademyClassOut[];
  recommendations: AcademyClassOut[];
  upcoming_schedule: AcademyClassOut[];
  pending_homework_count: number;
  pending_quizzes_count: number;
}

export interface AcademyMyClassesResponse {
  available_xp: number;
  total_earned_xp: number;
  level: number;
  unlocked_count: number;
  completed_count: number;
  upcoming_count: number;
  homework_pending_count: number;
  homework_completed_count: number;
  overall_viewing_percent: number;
  attendance_percent: number;
  avg_quiz_score_percent: number;
  continue_watching: AcademyClassOut[];
  unlocked_recorded: AcademyClassOut[];
  unlocked_live: AcademyClassOut[];
  completed_classes: AcademyClassOut[];
  upcoming_enrolled: AcademyClassOut[];
  recommendations: AcademyClassOut[];
}

export interface AcademyLiveDoubtOut {
  id: number;
  class_id: number;
  student_id: number;
  student_name: string;
  question_text: string;
  status: 'pending' | 'approved' | 'answered' | 'rejected';
  teacher_reply: string;
  created_at: string;
}

export interface AcademyQuestionItem {
  question_order: number;
  question_type: 'mcq' | 'true_false' | 'short_answer';
  question_en: string;
  question_ta?: string;
  options_en: string[];
  options_ta?: string[];
  correct_index?: number | null;
  expected_answer?: string;
  marks: number;
  explanation_en?: string;
}

export interface AcademyAssignmentOut {
  id: number;
  academy_class_id?: number | null;
  kind: 'homework' | 'quiz';
  class_level: number;
  subject: string;
  chapter: string;
  title: string;
  tamil_title: string;
  instructions: string;
  due_date?: string | null;
  max_marks: number;
  xp_reward: number;
  attachment_url?: string | null;
  questions_json: AcademyQuestionItem[];
  is_published: boolean;
  submission_status: 'pending' | 'submitted' | 'graded';
  auto_score?: number | null;
  teacher_marks?: number | null;
  teacher_feedback: string;
  xp_awarded: number;
  submitted_at?: string | null;
  text_answer: string;
  answers_json: Array<number | string | null>;
}

export const ACADEMY_SUBJECTS = [
  { key: 'all', labelEn: 'All Subjects', labelTa: 'அனைத்து பாடங்கள்', icon: '⊞' },
  { key: 'English', labelEn: 'English', labelTa: 'ஆங்கிலம்', icon: '📖' },
  { key: 'Tamil', labelEn: 'Tamil', labelTa: 'தமிழ்', icon: 'அ' },
  { key: 'Mathematics', labelEn: 'Mathematics', labelTa: 'கணிதம்', icon: '🧮' },
  { key: 'Science', labelEn: 'Science', labelTa: 'அறிவியல்', icon: '🧪' },
  { key: 'Social Science', labelEn: 'Social Science', labelTa: 'சமூக அறிவியல்', icon: '🌍' },
  { key: 'Computer', labelEn: 'Computer', labelTa: 'கணினி', icon: '💻' },
];

export function formatDurationClock(totalSec: number): string {
  const sec = Math.max(0, Math.floor(totalSec || 0));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function formatMinutesLabel(durationMinutes: number, lang: 'en' | 'ta'): string {
  const mins = Math.max(1, Math.round(durationMinutes || 0));
  return lang === 'ta' ? `${mins} நிமிடம்` : `${mins} mins`;
}

export function formatLocalSchedule(iso?: string | null, lang: 'en' | 'ta' = 'en'): string {
  if (!iso) return lang === 'ta' ? 'எப்போது வேண்டுமானாலும்' : 'Flexible Schedule';
  try {
    const dt = new Date(iso);
    if (Number.isNaN(dt.getTime())) return String(iso);
    const now = new Date();
    const sameDay = dt.toDateString() === now.toDateString();
    const tom = new Date(now);
    tom.setDate(now.getDate() + 1);
    const isTom = dt.toDateString() === tom.toDateString();
    const timeStr = dt.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    if (sameDay) return `${lang === 'ta' ? 'இன்று' : 'Today'}, ${timeStr}`;
    if (isTom) return `${lang === 'ta' ? 'நாளை' : 'Tomorrow'}, ${timeStr}`;
    const dayStr = dt.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' });
    return `${dayStr}, ${timeStr}`;
  } catch {
    return String(iso);
  }
}

export function resolveAcademyAssetUrl(apiUrl: string, rawUrl?: string | null): string | undefined {
  if (!rawUrl) return undefined;
  if (rawUrl.startsWith('http://') || rawUrl.startsWith('https://') || rawUrl.startsWith('data:')) {
    return rawUrl;
  }
  const base = apiUrl.replace(/\/+$/, '');
  return rawUrl.startsWith('/') ? `${base}${rawUrl}` : `${base}/${rawUrl}`;
}

export interface LiveLeaderboardEntryOut {
  rank: number;
  student_id: number;
  student_name: string;
  correct_answers: number;
  total_questions: number;
  points_earned: number;
  total_response_ms?: number;
}

export interface QuizAnswerReviewItem {
  question_index: number;
  question_text: string;
  options: string[];
  selected_index?: number | null;
  correct_index: number;
  is_correct: boolean;
  status: 'correct' | 'incorrect' | 'unanswered';
  explanation: string;
}

export interface TrophyMilestoneItem {
  code: string;
  tier: string;
  title_en: string;
  title_ta: string;
  threshold_stars: number;
  unlocked: boolean;
  unlocked_at?: string | null;
  celebrated_at?: string | null;
  total_stars_at_unlock?: number | null;
  course_name: string;
  batch_name: string;
  stars_remaining: number;
}

export interface NextTrophyTarget {
  code: string;
  tier: string;
  title_en: string;
  title_ta: string;
  threshold_stars: number;
  current_stars: number;
  stars_remaining: number;
  progress_percent: number;
  all_unlocked: boolean;
}

export interface QuizMasteryResult {
  live_quiz_id: number;
  class_id?: number | null;
  quiz_title: string;
  topic: string;
  course_name: string;
  batch_name: string;
  correct_answers: number;
  total_questions: number;
  accuracy_percent: number;
  stars_earned: number;
  today_stars: number;
  total_mastery_stars: number;
  xp_earned: number;
  completed_at: string;
  encouraging_message_en: string;
  encouraging_message_ta: string;
  next_trophy: NextTrophyTarget;
  newly_unlocked_trophies: TrophyMilestoneItem[];
  answer_review: QuizAnswerReviewItem[];
}

export interface TrophyRoomData {
  student_id: number;
  student_name: string;
  student_first_name: string;
  total_mastery_stars: number;
  today_stars: number;
  unlocked_count: number;
  total_trophies: number;
  next_trophy: NextTrophyTarget;
  trophies: TrophyMilestoneItem[];
  pending_celebration_trophy?: TrophyMilestoneItem | null;
}

export interface DailyStarPoint {
  date_ist: string;
  label: string;
  stars: number;
  quizzes_count: number;
}

export interface QuizJourneyItem {
  id: number;
  live_quiz_id: number;
  class_id?: number | null;
  date_ist: string;
  date_short_label: string;
  quiz_title: string;
  topic: string;
  course_name: string;
  batch_name: string;
  correct_answers: number;
  total_questions: number;
  accuracy_percent: number;
  stars_earned: number;
  xp_earned: number;
  completed_at: string;
}

export interface QuizJourneyData {
  student_id: number;
  student_name: string;
  student_first_name: string;
  total_mastery_stars: number;
  today_stars: number;
  quizzes_completed: number;
  next_trophy: NextTrophyTarget;
  recent_quizzes: QuizJourneyItem[];
  daily_star_history: DailyStarPoint[];
  milestones: TrophyMilestoneItem[];
}

export interface LiveQuizStateOut {
  live_quiz_id: number;
  assignment_id?: number | null;
  title: string;
  topic?: string;
  course_name?: string;
  batch_name?: string;
  status: 'active' | 'completed';
  total_questions: number;
  current_question_index: number;
  question_status: 'idle' | 'active' | 'revealed' | 'ended';
  question_text: string;
  options: string[];
  points: number;
  time_limit_sec: number;
  seconds_remaining: number;
  question_deadline_at?: string | null;
  joined_count?: number;
  self_joined?: boolean;
  response_count: number;
  correct_index?: number | null;
  explanation: string;
  self_submitted: boolean;
  self_selected_index?: number | null;
  self_is_correct?: boolean | null;
  self_points_earned: number;
  self_total_score: number;
  self_correct_count: number;
  leaderboard: LiveLeaderboardEntryOut[];
  mastery_result?: QuizMasteryResult | null;
}

export interface TeacherQuizQuestionForm {
  question_en: string;
  question_ta?: string;
  options_en: [string, string, string, string];
  options_ta?: string[];
  correct_index: number;
  explanation_en: string;
  points: number;
  time_limit_sec: number;
}

export interface TeacherAssignmentOut {
  id: number;
  academy_class_id?: number | null;
  teacher_id?: number | null;
  kind: 'quiz' | 'homework';
  class_level: number;
  class_label: string;
  board: string;
  subject: string;
  chapter: string;
  topic: string;
  title: string;
  tamil_title?: string;
  instructions: string;
  points_per_question: number;
  time_limit_sec: number;
  max_marks: number;
  xp_reward: number;
  status: 'draft' | 'published';
  is_published: boolean;
  questions_count: number;
  questions_json: TeacherQuizQuestionForm[];
  course_name?: string;
  batch_name?: string;
  submissions_count: number;
  created_at: string;
}

export interface AttendancePolicyOut {
  present_min_percent: number;
  late_join_grace_minutes: number;
  min_duration_minutes: number;
  rule_summary: string;
}

export interface AttendanceRecordOut {
  student_id: number;
  student_name: string;
  class_level: number;
  class_id: number;
  class_title: string;
  subject: string;
  session_id?: number | null;
  scheduled_date_ist: string;
  join_time?: string | null;
  leave_time?: string | null;
  rejoin_count: number;
  total_duration_seconds: number;
  actual_class_duration_seconds: number;
  attendance_percent: number;
  attendance_status: 'present' | 'late' | 'partial' | 'absent';
  is_late: boolean;
}

export interface TeacherAttendanceSummaryOut {
  policy: AttendancePolicyOut;
  total_eligible_students: number;
  actual_attended_students: number;
  present_students: number;
  late_joiners: number;
  absent_students: number;
  average_attendance_percent: number;
  records: AttendanceRecordOut[];
  sessions: Array<{
    session_id: number;
    class_id: number;
    title: string;
    class_level: number;
    subject: string;
    status: string;
    date_ist: string;
    duration_seconds: number;
    peak_participants: number;
  }>;
}

export interface StudentCompletionResultOut {
  class_id: number;
  title: string;
  subject: string;
  chapter: string;
  topic: string;
  teacher_name: string;
  class_status: string;
  actual_started_at?: string | null;
  actual_ended_at?: string | null;
  attendance_duration_seconds: number;
  actual_class_duration_seconds: number;
  attendance_percent: number;
  attendance_status: 'present' | 'late' | 'partial' | 'absent';
  attendance_rule: string;
  quiz_conducted: boolean;
  quiz_title: string;
  quiz_score: number;
  quiz_correct_answers: number;
  quiz_total_questions: number;
  quiz_rank?: number | null;
  leaderboard: LiveLeaderboardEntryOut[];
}

export interface RecordingClassOut {
  id: number;
  code: string;
  title: string;
  tamil_title?: string;
  class_level: number;
  class_label: string;
  board: string;
  subject: string;
  chapter: string;
  topic: string;
  description: string;
  language: 'en' | 'ta' | 'both';
  teacher_id?: number | null;
  teacher_name: string;
  thumbnail_url?: string | null;
  video_url?: string | null;
  duration_minutes: number;
  required_xp: number;
  reward_xp: number;
  status: 'draft' | 'pending_review' | 'published' | 'rejected';
  is_published: boolean;
  rejection_reason?: string | null;
  created_at: string;
}
