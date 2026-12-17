import React from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLanguage } from '../theme/LanguageContext';
import { colors, radii, spacing, typography } from '../theme/tokens';
import { DinoBadge } from './DinoBadge';
import { DinoButton } from './DinoButton';
import { DinoBody, DinoHeading, DinoLabel } from './DinoText';

export interface AdminStudentDetailData {
  id: number;
  full_name: string;
  email: string | null;
  phone_number: string;
  class_level: number;
  class_label: string;
  location: string;
  account_status: string;
  created_at: string;
  last_login_at: string | null;
  total_xp: number;
  coins_balance: number;
  streak_days: number;
  level: number;
  level_title: string;
  progress_percent: number;
  total_stars: number;
  completed_activities_count: number;
  quiz_attempts_count: number;
  avg_quiz_score: number;
  speaking_attempts_count: number;
  listening_attempts_count: number;
  avg_speaking_score: number;
  games_played_count: number;
  best_game_score: number;
  badges: {
    code: string;
    title: string;
    category: string;
    points_value: number;
    awarded_at: string | null;
  }[];
  recent_quizzes: {
    id: number;
    topic_id: number;
    topic_title: string;
    score_percent: number;
    correct_answers: number;
    total_questions: number;
    stars_earned: number;
    submitted_at: string;
  }[];
  recent_speaking: {
    id: number;
    activity_type: string;
    prompt_title: string;
    accuracy_score: number;
    stars_earned: number;
    created_at: string;
  }[];
  recent_games: {
    id: number;
    game_type: string;
    challenge_title: string;
    score_percent: number;
    points_earned: number;
    stars_earned: number;
    created_at: string;
  }[];
}

export interface DinoAdminStudentModalProps {
  visible: boolean;
  loading: boolean;
  error: string | null;
  detail: AdminStudentDetailData | null;
  onClose: () => void;
}

export function DinoAdminStudentModal({
  visible,
  loading,
  error,
  detail,
  onClose,
}: DinoAdminStudentModalProps) {
  const { t } = useLanguage();

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <View style={styles.headerTitleCol}>
              <DinoHeading variant="h2" color="#064E3B">
                {detail
                  ? `${detail.full_name} • ${t('Student ID', 'மாணவர் எண்')} #${detail.id}`
                  : t('Student Profile Details', 'மாணவர் முழு விவரம்')}
              </DinoHeading>
              {detail ? (
                <DinoLabel caption color="#047857">
                  {detail.class_label} • {t('Level', 'நிலை')} {detail.level} ({detail.level_title})
                </DinoLabel>
              ) : null}
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('Close modal', 'மூடு')}
              onPress={onClose}
              style={styles.closeBtn}
            >
              <Text style={styles.closeText}>✕</Text>
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.scrollBody} showsVerticalScrollIndicator={false}>
            {loading ? (
              <DinoBody muted>
                {t('Loading student records from PostgreSQL...', 'மாணவர் தரவைப் பெறுகிறது...')}
              </DinoBody>
            ) : error ? (
              <View style={styles.errorBox}>
                <DinoLabel color={colors.error}>{error}</DinoLabel>
              </View>
            ) : detail ? (
              <View style={styles.sections}>
                {/* Profile Summary Grid */}
                <View style={styles.infoGrid}>
                  <View style={styles.infoCell}>
                    <DinoLabel caption color={colors.textMuted}>
                      {t('Email Address', 'மின்னஞ்சல்')}
                    </DinoLabel>
                    <DinoLabel color={colors.textPrimary}>
                      {detail.email || t('Not provided', 'வழங்கப்படவில்லை')}
                    </DinoLabel>
                  </View>
                  <View style={styles.infoCell}>
                    <DinoLabel caption color={colors.textMuted}>
                      {t('Mobile Number', 'கைபேசி எண்')}
                    </DinoLabel>
                    <DinoLabel color={colors.textPrimary}>{detail.phone_number}</DinoLabel>
                  </View>
                  <View style={styles.infoCell}>
                    <DinoLabel caption color={colors.textMuted}>
                      {t('Location', 'இடம்')}
                    </DinoLabel>
                    <DinoLabel color={colors.textPrimary}>
                      {detail.location || t('Not specified', 'குறிப்பிடப்படவில்லை')}
                    </DinoLabel>
                  </View>
                  <View style={styles.infoCell}>
                    <DinoLabel caption color={colors.textMuted}>
                      {t('Account Status', 'கணக்கு நிலை')}
                    </DinoLabel>
                    <DinoBadge
                      label={
                        detail.account_status === 'active'
                          ? t('Active', 'செயலில்')
                          : detail.account_status
                      }
                      tone="green"
                    />
                  </View>
                  <View style={styles.infoCell}>
                    <DinoLabel caption color={colors.textMuted}>
                      {t('Registered Date', 'பதிவு தேதி')}
                    </DinoLabel>
                    <DinoLabel color={colors.textPrimary}>
                      {new Date(detail.created_at).toLocaleString()}
                    </DinoLabel>
                  </View>
                  <View style={styles.infoCell}>
                    <DinoLabel caption color={colors.textMuted}>
                      {t('Last Login', 'கடைசி உள்நுழைவு')}
                    </DinoLabel>
                    <DinoLabel color={colors.textPrimary}>
                      {detail.last_login_at
                        ? new Date(detail.last_login_at).toLocaleString()
                        : t('Never logged in yet', 'இன்னும் உள்நுழையவில்லை')}
                    </DinoLabel>
                  </View>
                </View>

                {/* Progress & Rewards KPIs */}
                <View style={styles.kpiRow}>
                  <View style={[styles.kpiTile, { backgroundColor: '#ECFDF5', borderColor: '#A7F3D0' }]}>
                    <DinoLabel caption color="#065F46">
                      {t('Learning Progress', 'கற்றல் முன்னேற்றம்')}
                    </DinoLabel>
                    <DinoHeading variant="h2" color="#047857">
                      {detail.progress_percent}%
                    </DinoHeading>
                    <View style={styles.progressTrack}>
                      <View
                        style={[styles.progressFill, { width: `${detail.progress_percent}%` }]}
                      />
                    </View>
                  </View>

                  <View style={[styles.kpiTile, { backgroundColor: '#FEF3C7', borderColor: '#FDE68A' }]}>
                    <DinoLabel caption color="#92400E">
                      {t('Dino Coins / XP', 'டைனோ நாணயங்கள் / XP')}
                    </DinoLabel>
                    <DinoHeading variant="h2" color="#B45309">
                      {detail.total_xp} XP
                    </DinoHeading>
                    <DinoLabel caption color="#92400E">
                      🪙 {detail.coins_balance} {t('Coins', 'நாணயங்கள்')} • 🔥 {detail.streak_days}{' '}
                      {t('Days', 'நாட்கள்')}
                    </DinoLabel>
                  </View>

                  <View style={[styles.kpiTile, { backgroundColor: '#E0F2FE', borderColor: '#BAE6FD' }]}>
                    <DinoLabel caption color="#075985">
                      {t('Completed Activities', 'முடித்த செயல்பாடுகள்')}
                    </DinoLabel>
                    <DinoHeading variant="h2" color="#0369A1">
                      {detail.completed_activities_count}
                    </DinoHeading>
                    <DinoLabel caption color="#075985">
                      ⭐ {detail.total_stars} {t('Stars Earned', 'நட்சத்திரங்கள்')}
                    </DinoLabel>
                  </View>
                </View>

                {/* Module Breakdown */}
                <View style={styles.moduleGrid}>
                  <View style={styles.moduleBox}>
                    <DinoLabel color="#065F46">{t('Quizzes', 'வினாடி-வினா')}</DinoLabel>
                    <DinoHeading variant="h3">{detail.quiz_attempts_count}</DinoHeading>
                    <DinoLabel caption color={colors.textSecondary}>
                      {t('Avg Score', 'சராசரி')}: {detail.avg_quiz_score}%
                    </DinoLabel>
                  </View>
                  <View style={styles.moduleBox}>
                    <DinoLabel color="#7C3AED">{t('Speaking', 'பேச்சுப் பயிற்சி')}</DinoLabel>
                    <DinoHeading variant="h3">{detail.speaking_attempts_count}</DinoHeading>
                    <DinoLabel caption color={colors.textSecondary}>
                      {t('Avg Accuracy', 'துல்லியம்')}: {detail.avg_speaking_score}%
                    </DinoLabel>
                  </View>
                  <View style={styles.moduleBox}>
                    <DinoLabel color="#0284C7">{t('Listening', 'கேட்டல் பயிற்சி')}</DinoLabel>
                    <DinoHeading variant="h3">{detail.listening_attempts_count}</DinoHeading>
                    <DinoLabel caption color={colors.textSecondary}>
                      {t('Audio Drills', 'ஒலிப் பயிற்சிகள்')}
                    </DinoLabel>
                  </View>
                  <View style={styles.moduleBox}>
                    <DinoLabel color="#D97706">{t('Games', 'விளையாட்டுகள்')}</DinoLabel>
                    <DinoHeading variant="h3">{detail.games_played_count}</DinoHeading>
                    <DinoLabel caption color={colors.textSecondary}>
                      {t('Best Score', 'சிறந்த மதிப்பெண்')}: {detail.best_game_score}%
                    </DinoLabel>
                  </View>
                </View>

                {/* Earned Badges */}
                <View style={styles.subSection}>
                  <DinoHeading variant="h3">
                    🏆 {t('Earned Rewards & Badges', 'பெற்ற பதக்கங்கள்')} ({detail.badges.length})
                  </DinoHeading>
                  {detail.badges.length === 0 ? (
                    <DinoBody muted>
                      {t('No badges unlocked yet.', 'இன்னும் பதக்கங்கள் பெறவில்லை.')}
                    </DinoBody>
                  ) : (
                    <View style={styles.badgeWrap}>
                      {detail.badges.map((b) => (
                        <DinoBadge
                          key={b.code}
                          label={`🏅 ${b.title} (+${b.points_value} XP)`}
                          tone="amber"
                        />
                      ))}
                    </View>
                  )}
                </View>

                {/* Recent Speaking, Quizzes & Games */}
                <View style={styles.subSection}>
                  <DinoHeading variant="h3">
                    🎙️ {t('Recent Speaking & Listening', 'சமீபத்திய பேச்சு & கேட்டல்')}
                  </DinoHeading>
                  {detail.recent_speaking.length === 0 ? (
                    <DinoBody muted>
                      {t('No speaking or listening attempts recorded.', 'பேச்சு/கேட்டல் பதிவுகள் இல்லை.')}
                    </DinoBody>
                  ) : (
                    detail.recent_speaking.slice(0, 5).map((sp) => (
                      <View key={sp.id} style={styles.activityRow}>
                        <DinoLabel color={colors.textPrimary}>
                          {sp.prompt_title} ({sp.activity_type})
                        </DinoLabel>
                        <DinoBadge label={`${sp.accuracy_score}% • ⭐${sp.stars_earned}`} tone="sky" />
                      </View>
                    ))
                  )}
                </View>

                <View style={styles.subSection}>
                  <DinoHeading variant="h3">
                    🎮 {t('Recent Games & Quizzes', 'சமீபத்திய விளையாட்டு & வினாடி-வினா')}
                  </DinoHeading>
                  {detail.recent_games.length === 0 && detail.recent_quizzes.length === 0 ? (
                    <DinoBody muted>
                      {t('No games or quizzes completed yet.', 'விளையாட்டு/வினாடி-வினா பதிவுகள் இல்லை.')}
                    </DinoBody>
                  ) : (
                    <>
                      {detail.recent_games.slice(0, 4).map((g) => (
                        <View key={`g-${g.id}`} style={styles.activityRow}>
                          <DinoLabel color={colors.textPrimary}>
                            🎮 {g.challenge_title}
                          </DinoLabel>
                          <DinoBadge
                            label={`${g.score_percent}% • +${g.points_earned} XP`}
                            tone="green"
                          />
                        </View>
                      ))}
                      {detail.recent_quizzes.slice(0, 4).map((q) => (
                        <View key={`q-${q.id}`} style={styles.activityRow}>
                          <DinoLabel color={colors.textPrimary}>
                            📘 {q.topic_title} ({q.correct_answers}/{q.total_questions})
                          </DinoLabel>
                          <DinoBadge label={`${q.score_percent}%`} tone="lavender" />
                        </View>
                      ))}
                    </>
                  )}
                </View>
              </View>
            ) : null}
          </ScrollView>

          <View style={styles.footer}>
            <DinoButton label={t('Close Details', 'விவரத்தை மூடு')} onPress={onClose} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(6, 78, 59, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.md,
  },
  sheet: {
    width: '100%',
    maxWidth: 740,
    maxHeight: '90%',
    backgroundColor: '#FFFFFF',
    borderRadius: radii.xl,
    borderWidth: 2,
    borderColor: '#A7F3D0',
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    padding: spacing.md,
    backgroundColor: '#ECFDF5',
    borderBottomWidth: 1,
    borderBottomColor: '#D1FAE5',
  },
  headerTitleCol: {
    flex: 1,
    gap: 2,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeText: {
    fontSize: 16,
    fontWeight: '800',
    color: '#065F46',
  },
  scrollBody: {
    padding: spacing.md,
  },
  sections: {
    gap: spacing.md,
  },
  errorBox: {
    backgroundColor: colors.errorSoft,
    padding: spacing.md,
    borderRadius: radii.md,
  },
  infoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  infoCell: {
    flex: 1,
    minWidth: 180,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: radii.md,
    padding: spacing.sm,
    gap: 4,
  },
  kpiRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  kpiTile: {
    flex: 1,
    minWidth: 170,
    borderRadius: radii.md,
    borderWidth: 1.5,
    padding: spacing.md,
    gap: 4,
  },
  progressTrack: {
    height: 8,
    borderRadius: radii.pill,
    backgroundColor: '#D1FAE5',
    overflow: 'hidden',
    marginTop: 4,
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#059669',
    borderRadius: radii.pill,
  },
  moduleGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  moduleBox: {
    flex: 1,
    minWidth: 130,
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#D1FAE5',
    borderRadius: radii.md,
    padding: spacing.sm,
    gap: 2,
  },
  subSection: {
    gap: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    paddingTop: spacing.sm,
  },
  badgeWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  activityRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: '#F8FAFC',
    padding: spacing.sm,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  footer: {
    padding: spacing.md,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
    alignItems: 'flex-end',
  },
});
