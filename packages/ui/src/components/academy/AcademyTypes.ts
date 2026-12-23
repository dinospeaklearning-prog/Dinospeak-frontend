export type AcademySectionKey =
  | 'academy'
  | 'academy_live'
  | 'academy_recorded'
  | 'academy_schedule'
  | 'academy_my_classes'
  | 'academy_homework';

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
  status: 'draft' | 'published' | 'scheduled' | 'live' | 'completed' | 'ended' | 'cancelled' | 'archived';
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
