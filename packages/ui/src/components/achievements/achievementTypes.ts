export type AchievementCategory =
  | 'live_quiz_full_marks'
  | 'live_quiz_top_three'
  | 'daily_quiz_mastery'
  | 'trophy_milestone'
  | 'special_badge'
  | 'streak_milestone'
  | 'world_complete'
  | 'ultimate_adventure'
  | 'module_master'
  | 'course_complete'
  | 'level_milestone';

export type PrivacyNameMode = 'first_name' | 'nickname' | 'full_name' | 'hidden';

export interface StudentAchievementItem {
  id: number;
  achievement_key: string;
  category: AchievementCategory | string;
  template_key: string;
  title_en: string;
  title_ta: string;
  subtitle_en: string;
  subtitle_ta: string;
  description_en: string;
  description_ta: string;
  congrats_en: string;
  congrats_ta: string;
  source_type: string;
  source_id: string;
  course_name?: string | null;
  module_key?: string | null;
  world_number?: number | null;
  world_name?: string | null;
  badge_code?: string | null;
  rank_position?: number | null;
  score_correct?: number | null;
  score_total?: number | null;
  score_percent?: number | null;
  streak_days?: number | null;
  rounds_completed?: number | null;
  rounds_total?: number | null;
  level_number?: number | null;
  level_title?: string | null;
  xp_earned: number;
  coins_earned: number;
  metadata_json: Record<string, any>;
  achieved_at: string;
  celebrated_at: string | null;
  shared_count: number;
  last_shared_at: string | null;
}

export interface StudentAchievementsPayload {
  privacy_default_name: string;
  privacy_first_name: string;
  total_count: number;
  uncelebrated_count: number;
  achievements: StudentAchievementItem[];
  uncelebrated_queue: StudentAchievementItem[];
}

export interface AchievementSyncPayload {
  newly_unlocked_count: number;
  newly_unlocked: StudentAchievementItem[];
  uncelebrated_queue: StudentAchievementItem[];
  total_count: number;
}
