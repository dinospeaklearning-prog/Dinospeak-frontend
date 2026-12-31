import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useResponsive } from '../../hooks/useResponsive';
import { useLanguage } from '../../theme/LanguageContext';
import { useStudentAuth } from '../../theme/StudentAuthContext';
import { buildTrophyMilestoneShareAchievement } from '../../utils/achievementCardRenderer';
import { DinoAchievementShareModal } from '../achievements/DinoAchievementShareModal';
import { StudentAchievementItem } from '../achievements/achievementTypes';
import { AcademySectionKey, TrophyMilestoneItem, TrophyRoomData } from './AcademyTypes';
import { QUIZ_MASCOT_ART, getTrophyArtAsset, getTrophyVisualMeta } from './QuizMasteryArtwork';

export interface DinoTrophyRoomPanelProps {
  apiUrl: string;
  onNavigate?: (sec: AcademySectionKey) => void;
  onBack?: () => void;
}

export function DinoTrophyRoomPanel({ apiUrl, onNavigate, onBack }: DinoTrophyRoomPanelProps) {
  const { width } = useResponsive();
  const { mode: lang, t } = useLanguage();
  const { sessionToken, student, handleUnauthorized } = useStudentAuth();
  const isWide = width >= 720;

  const [data, setData] = useState<TrophyRoomData | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [shareAch, setShareAch] = useState<StudentAchievementItem | null>(null);

  const loadTrophyRoom = useCallback(async () => {
    if (!sessionToken) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`${apiUrl}/student/academy/mastery/trophy-room`, {
        headers: { Authorization: `Bearer ${sessionToken}` },
      });
      if (res.status === 401) {
        handleUnauthorized();
        return;
      }
      if (!res.ok) {
        setErrorMsg(t('Could not load My Trophy Room.', 'கோப்பை அறையை ஏற்ற முடியவில்லை.'));
        return;
      }
      const payload = (await res.json()) as TrophyRoomData;
      setData(payload);
    } catch {
      setErrorMsg(t('Network error loading trophies.', 'பிணையப் பிழை ஏற்பட்டது.'));
    } finally {
      setLoading(false);
    }
  }, [apiUrl, handleUnauthorized, sessionToken, t]);

  useEffect(() => {
    void loadTrophyRoom();
  }, [loadTrophyRoom]);

  const firstName =
    data?.student_first_name ||
    (student?.fullName || 'Champion').trim().split(' ')[0] ||
    'Champion';

  function handleOpenShareTrophy(tr: TrophyMilestoneItem) {
    if (!tr.unlocked || !data) return;
    const ach = buildTrophyMilestoneShareAchievement(tr, data.total_mastery_stars);
    setShareAch(ach);
  }

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <View style={styles.container}>
        {/* Header Bar */}
        <View style={styles.headerRow}>
          {onBack ? (
            <Pressable accessibilityRole="button" onPress={onBack} style={styles.backBtn}>
              <Text style={styles.backTxt}>←</Text>
            </Pressable>
          ) : null}
          <View style={{ flex: 1 }}>
            <Text style={styles.pageTitle}>
              🏆 {t('My Trophy Room', 'என் கோப்பை அறை')}
            </Text>
            <Text style={styles.pageSub}>
              {t('Collect Mastery Stars to unlock grand trophies!', 'பெரும் கோப்பைகளைத் திறக்க தேர்ச்சி நட்சத்திரங்களைச் சேகரியுங்கள்!')}
            </Text>
          </View>
          {onNavigate ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => onNavigate('academy_quiz_journey')}
              style={styles.journeyChip}
            >
              <Text style={styles.journeyChipTxt}>📊 {t('Quiz Journey', 'வினாடி பயணம்')}</Text>
            </Pressable>
          ) : null}
        </View>

        {loading && !data ? (
          <View style={styles.centerCard}>
            <ActivityIndicator size="large" color="#FACC15" />
            <Text style={styles.mutedTxt}>{t('Loading Trophy Room...', 'கோப்பை அறை ஏற்றப்படுகிறது...')}</Text>
          </View>
        ) : errorMsg ? (
          <View style={styles.centerCard}>
            <Text style={styles.errTxt}>⚠️ {errorMsg}</Text>
            <Pressable accessibilityRole="button" onPress={() => void loadTrophyRoom()} style={styles.retryBtn}>
              <Text style={styles.retryTxt}>{t('Retry', 'மீண்டும் முயற்சி')}</Text>
            </Pressable>
          </View>
        ) : data ? (
          <>
            {/* Top Summary Strip */}
            <View style={styles.summaryStrip}>
              <View style={styles.summaryTile}>
                <Text style={styles.summaryNum}>⭐ {data.total_mastery_stars}</Text>
                <Text style={styles.summaryLbl}>{t('Total Mastery Stars', 'மொத்த நட்சத்திரங்கள்')}</Text>
              </View>
              <View style={styles.summaryDivider} />
              <View style={styles.summaryTile}>
                <Text style={styles.summaryNum}>✨ {data.today_stars}</Text>
                <Text style={styles.summaryLbl}>{t("Today's Stars", 'இன்றைய நட்சத்திரங்கள்')}</Text>
              </View>
              <View style={styles.summaryDivider} />
              <View style={styles.summaryTile}>
                <Text style={styles.summaryNum}>
                  🏆 {data.unlocked_count}/{data.total_trophies}
                </Text>
                <Text style={styles.summaryLbl}>{t('Unlocked Trophies', 'திறந்த கோப்பைகள்')}</Text>
              </View>
            </View>

            {/* 5 Trophies Showcase Grid */}
            <View style={[styles.gridWrap, isWide && styles.gridWrapWide]}>
              {data.trophies.map((tr) => {
                const vmeta = getTrophyVisualMeta(tr.code);
                const titleTxt = lang === 'ta' ? tr.title_ta || vmeta.titleTa : tr.title_en || vmeta.titleEn;
                return (
                  <Pressable
                    key={tr.code}
                    accessibilityRole="button"
                    onPress={() => handleOpenShareTrophy(tr)}
                    style={({ pressed }) => [
                      styles.trophyCard,
                      isWide ? styles.trophyCardWide : styles.trophyCardMobile,
                      tr.unlocked
                        ? { borderColor: vmeta.borderHex, backgroundColor: 'rgba(59, 7, 100, 0.92)' }
                        : { borderColor: 'rgba(148, 163, 184, 0.28)', backgroundColor: 'rgba(30, 16, 68, 0.72)' },
                      pressed && tr.unlocked && { opacity: 0.88 },
                    ]}
                  >
                    <Image
                      source={getTrophyArtAsset(tr.code)}
                      style={[styles.trophyArt, !tr.unlocked && styles.trophyArtLocked]}
                      resizeMode="contain"
                    />
                    <Text style={styles.trophyTitle} numberOfLines={2}>
                      {titleTxt}
                    </Text>
                    <Text style={styles.trophyReqTxt}>
                      ⭐ {tr.threshold_stars} {t('Stars', 'நட்சத்திரங்கள்')}
                    </Text>

                    {tr.unlocked ? (
                      <View style={styles.unlockedPill}>
                        <Text style={styles.unlockedPillTxt}>✓ {t('Unlocked', 'திறக்கப்பட்டது')}</Text>
                      </View>
                    ) : (
                      <View style={styles.lockedPill}>
                        <Text style={styles.lockedPillTxt}>
                          🔒 {tr.stars_remaining} {t('left', 'மீதி')}
                        </Text>
                      </View>
                    )}

                    {tr.unlocked ? (
                      <Text style={styles.tapShareHint}>📤 {t('Tap to Share', 'பகிர தட்டவும்')}</Text>
                    ) : null}
                  </Pressable>
                );
              })}
            </View>

            {/* Bottom My Mastery Journey Progress Card */}
            <View style={styles.journeyBox}>
              <View style={styles.journeyRowTop}>
                <Image
                  source={
                    data.next_trophy.all_unlocked
                      ? getTrophyArtAsset('LEGENDARY_MASTER')
                      : getTrophyArtAsset(data.next_trophy.tier)
                  }
                  style={styles.nextTargetImg}
                  resizeMode="contain"
                />
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={styles.journeyTitle}>📊 {t('My Mastery Journey', 'என் தேர்ச்சி பயணம்')}</Text>
                  <Text style={styles.journeyCounter}>
                    {data.total_mastery_stars} / {data.next_trophy.threshold_stars} {t('Stars', 'நட்சத்திரங்கள்')}
                  </Text>
                  <View style={styles.progressTrack}>
                    <View
                      style={[
                        styles.progressFill,
                        { width: `${Math.max(data.next_trophy.progress_percent > 0 ? 6 : 0, data.next_trophy.progress_percent)}%` },
                      ]}
                    />
                  </View>
                  <Text style={styles.nextMsgTxt}>
                    {data.next_trophy.all_unlocked
                      ? t('Legendary Mastery Complete! You unlocked all 5 trophies!', 'அனைத்து 5 கோப்பைகளையும் திறந்துவிட்டீர்!')
                      : t(
                          `Next Target: ${data.next_trophy.title_en} — ${data.next_trophy.stars_remaining} more stars to unlock!`,
                          `அடுத்த இலக்கு: ${data.next_trophy.title_ta} — திறக்க இன்னும் ${data.next_trophy.stars_remaining} நட்சத்திரங்கள்!`
                        )}
                  </Text>
                </View>
              </View>

              <View style={styles.bottomBtnRow}>
                <Image source={QUIZ_MASCOT_ART.trophyCelebrate} style={styles.miniDino} resizeMode="contain" />
                {onNavigate ? (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => onNavigate('academy_quiz_journey')}
                    style={styles.primaryGoldBtn}
                  >
                    <Text style={styles.primaryGoldTxt}>🚀 {t('Open My Quiz Journey', 'வினாடி பயணத்தைத் திற')}</Text>
                  </Pressable>
                ) : null}
              </View>
            </View>
          </>
        ) : null}
      </View>

      <DinoAchievementShareModal
        visible={Boolean(shareAch)}
        achievement={shareAch}
        studentFullName={data?.student_name || student?.fullName || 'Student'}
        studentFirstName={firstName}
        onClose={() => setShareAch(null)}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#1E1044' },
  content: { padding: 14, paddingBottom: 40 },
  container: { width: '100%', maxWidth: 920, alignSelf: 'center', gap: 14 },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(76, 29, 149, 0.85)',
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: '#A855F7',
    padding: 14,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  backTxt: { color: '#FFFFFF', fontSize: 18, fontWeight: '900' },
  pageTitle: { color: '#FFFFFF', fontSize: 20, fontWeight: '900' },
  pageSub: { color: '#DDD6FE', fontSize: 12.5, fontWeight: '700', marginTop: 2 },
  journeyChip: {
    backgroundColor: '#FACC15',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  journeyChipTxt: { color: '#3B0764', fontWeight: '900', fontSize: 12.5 },
  centerCard: {
    backgroundColor: 'rgba(46, 16, 101, 0.88)',
    borderRadius: 20,
    padding: 28,
    alignItems: 'center',
    gap: 10,
  },
  mutedTxt: { color: '#DDD6FE', fontSize: 14, fontWeight: '700' },
  errTxt: { color: '#FCA5A5', fontSize: 14, fontWeight: '800', textAlign: 'center' },
  retryBtn: { backgroundColor: '#FACC15', borderRadius: 12, paddingHorizontal: 18, paddingVertical: 8 },
  retryTxt: { color: '#3B0764', fontWeight: '900' },
  summaryStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(59, 7, 100, 0.92)',
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: '#C084FC',
    paddingVertical: 12,
    paddingHorizontal: 10,
  },
  summaryTile: { flex: 1, alignItems: 'center', gap: 2 },
  summaryNum: { color: '#FACC15', fontSize: 18, fontWeight: '900' },
  summaryLbl: { color: '#E9D5FF', fontSize: 11, fontWeight: '800', textAlign: 'center' },
  summaryDivider: { width: 1, height: 32, backgroundColor: 'rgba(216, 180, 254, 0.3)' },
  gridWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    justifyContent: 'center',
  },
  gridWrapWide: { gap: 14 },
  trophyCard: {
    borderRadius: 20,
    borderWidth: 2,
    padding: 12,
    alignItems: 'center',
    gap: 6,
  },
  trophyCardMobile: { width: '47%', minWidth: 142 },
  trophyCardWide: { width: 168 },
  trophyArt: { width: 86, height: 86, borderRadius: 18 },
  trophyArtLocked: { opacity: 0.34 },
  trophyTitle: { color: '#FFFFFF', fontSize: 14, fontWeight: '900', textAlign: 'center' },
  trophyReqTxt: { color: '#FDE047', fontSize: 12, fontWeight: '800' },
  unlockedPill: {
    backgroundColor: '#16A34A',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  unlockedPillTxt: { color: '#FFFFFF', fontSize: 11, fontWeight: '900' },
  lockedPill: {
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  lockedPillTxt: { color: '#CBD5E1', fontSize: 11, fontWeight: '800' },
  tapShareHint: { color: '#FDE047', fontSize: 11, fontWeight: '800' },
  journeyBox: {
    backgroundColor: 'rgba(59, 7, 100, 0.94)',
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: '#C084FC',
    padding: 16,
    gap: 12,
  },
  journeyRowTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  nextTargetImg: { width: 64, height: 64, borderRadius: 16 },
  journeyTitle: { color: '#FFFFFF', fontSize: 16, fontWeight: '900' },
  journeyCounter: { color: '#FACC15', fontSize: 13.5, fontWeight: '900' },
  progressTrack: {
    height: 14,
    borderRadius: 7,
    backgroundColor: 'rgba(15, 23, 42, 0.75)',
    borderWidth: 1,
    borderColor: '#A855F7',
    overflow: 'hidden',
  },
  progressFill: { height: '100%', backgroundColor: '#FACC15', borderRadius: 7 },
  nextMsgTxt: { color: '#DDD6FE', fontSize: 12.5, fontWeight: '700' },
  bottomBtnRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  miniDino: { width: 52, height: 52, borderRadius: 26 },
  primaryGoldBtn: {
    flex: 1,
    backgroundColor: '#FACC15',
    borderRadius: 14,
    paddingVertical: 11,
    alignItems: 'center',
  },
  primaryGoldTxt: { color: '#3B0764', fontSize: 14, fontWeight: '900' },
});
