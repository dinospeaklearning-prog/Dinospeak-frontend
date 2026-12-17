import React, { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useLanguage } from '../../theme/LanguageContext';
import { WoodenTitleBoard } from '../fun_zone/FunZoneShared';
import { getAcademyLeoUri, getSubjectThumbnailUri } from './AcademyArtwork';
import {
  ACADEMY_SUBJECTS,
  AcademyClassOut,
  AcademySectionKey,
  formatDurationClock,
  formatLocalSchedule,
  formatMinutesLabel,
  resolveAcademyAssetUrl,
} from './AcademyTypes';

export function AcademyWoodHeader({
  title,
  subtitle,
  tagline,
  availableXp,
  totalEarnedXp,
  compact = false,
  isWide = true,
  rightCustom,
}: {
  title: string;
  subtitle?: string;
  tagline: string;
  availableXp?: number;
  totalEarnedXp?: number;
  compact?: boolean;
  isWide?: boolean;
  rightCustom?: React.ReactNode;
}) {
  const { mode: lang } = useLanguage();
  const leoUri = getAcademyLeoUri('study');

  return (
    <View style={[styles.headerRow, !isWide && styles.headerRowStack]}>
      <View style={styles.headerLeftGroup}>
        <Image source={{ uri: leoUri }} style={[styles.leoAvatar, !isWide && styles.leoAvatarSm]} resizeMode="contain" />
        <View style={{ flex: 1, minWidth: 220, maxWidth: 480 }}>
          <WoodenTitleBoard title={title} subtitle={subtitle} compact={compact} />
          <Text style={styles.bannerTagline}>{tagline}</Text>
        </View>
      </View>

      {rightCustom ? (
        <View style={[styles.headerRightWrap, !isWide && { width: '100%' }]}>{rightCustom}</View>
      ) : availableXp !== undefined ? (
        <View style={[styles.xpBannerCard, !isWide && { width: '100%', justifyContent: 'space-between' }]}>
          <View style={styles.xpStatBox}>
            <Text style={styles.xpLabel}>⭐ {lang === 'ta' ? 'கிடைக்கும் XP (Available)' : 'My XP (Available)'}</Text>
            <View style={styles.xpPurplePill}>
              <Text style={styles.xpPurpleTxt}>{availableXp.toLocaleString()} XP</Text>
            </View>
          </View>
          <View style={styles.xpDivider} />
          <View style={styles.xpStatBox}>
            <Text style={styles.xpLabel}>🏆 {lang === 'ta' ? 'மொத்த XP' : 'Total Earned XP'}</Text>
            <Text style={styles.xpTotalTxt}>{(totalEarnedXp ?? availableXp).toLocaleString()} XP</Text>
          </View>
        </View>
      ) : null}
    </View>
  );
}

export function AcademySubjectFilterBar({
  selected,
  onSelect,
}: {
  selected: string;
  onSelect: (subjectKey: string) => void;
}) {
  const { mode: lang } = useLanguage();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.subjScroll}
      contentContainerStyle={styles.subjContainer}
    >
      {ACADEMY_SUBJECTS.map((s) => {
        const active = selected.toLowerCase() === s.key.toLowerCase();
        return (
          <Pressable
            key={s.key}
            onPress={() => onSelect(s.key)}
            style={({ pressed }) => [
              styles.subjPill,
              active && styles.subjPillActive,
              pressed && { opacity: 0.85 },
            ]}
          >
            <Text style={[styles.subjIcon, active && { color: '#FFFFFF' }]}>{s.icon}</Text>
            <Text style={[styles.subjTxt, active && styles.subjTxtActive]}>
              {lang === 'ta' ? s.labelTa : s.labelEn}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

export function AcademyClassThumbnail({
  apiUrl,
  item,
  height = 104,
}: {
  apiUrl: string;
  item: AcademyClassOut;
  height?: number;
}) {
  const uri = resolveAcademyAssetUrl(apiUrl, item.thumbnail_url) || getSubjectThumbnailUri(item.subject, item.title);
  return (
    <View style={[styles.thumbWrap, { height }]}>
      <Image source={{ uri }} style={styles.thumbImg} resizeMode="cover" />
      {item.status === 'live' ? (
        <View style={styles.liveBadge}>
          <View style={styles.liveDot} />
          <Text style={styles.liveBadgeTxt}>LIVE</Text>
        </View>
      ) : null}
      {item.duration_minutes > 0 && item.status !== 'live' ? (
        <View style={styles.durationBadge}>
          <Text style={styles.durationTxt}>{formatDurationClock(item.duration_minutes * 60)}</Text>
        </View>
      ) : null}
      {item.class_type === 'recorded' && item.is_unlocked ? (
        <View style={styles.playOverlayIcon}>
          <Text style={{ color: '#FFFFFF', fontSize: 13, fontWeight: '900', marginLeft: 2 }}>▶</Text>
        </View>
      ) : null}
    </View>
  );
}

export function AcademyRightRecommendations({
  apiUrl,
  recommendations,
  upcomingSchedule,
  onOpenClass,
  onNavigate,
  extraBottomCard,
}: {
  apiUrl: string;
  recommendations: AcademyClassOut[];
  upcomingSchedule?: AcademyClassOut[];
  onOpenClass: (cls: AcademyClassOut) => void;
  onNavigate: (sec: AcademySectionKey) => void;
  extraBottomCard?: React.ReactNode;
}) {
  const { mode: lang } = useLanguage();
  return (
    <View style={{ gap: 12 }}>
      <View style={styles.sideCard}>
        <View style={styles.purpleCardHdr}>
          <Text style={styles.purpleCardHdrTxt}>
            ⭐ {lang === 'ta' ? 'உங்களுக்கான பரிந்துரைகள்' : 'Recommendations for You'}
          </Text>
        </View>
        <View style={styles.sideCardBody}>
          {recommendations.length === 0 ? (
            <Text style={styles.emptySideTxt}>
              {lang === 'ta'
                ? 'உங்கள் வகுப்பிற்கான புதிய வகுப்புகள் விரைவில் வரும்.'
                : 'Published classes for your grade will appear here.'}
            </Text>
          ) : (
            recommendations.slice(0, 3).map((cls) => (
              <Pressable
                key={cls.id}
                onPress={() => onOpenClass(cls)}
                style={({ pressed }) => [styles.recRow, pressed && { opacity: 0.85 }]}
              >
                <Image
                  source={{
                    uri: resolveAcademyAssetUrl(apiUrl, cls.thumbnail_url) || getSubjectThumbnailUri(cls.subject, cls.title),
                  }}
                  style={styles.recThumb}
                  resizeMode="cover"
                />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text numberOfLines={1} style={styles.recTitle}>
                    {lang === 'ta' && cls.tamil_title ? cls.tamil_title : cls.title}
                  </Text>
                  <Text numberOfLines={1} style={styles.recMeta}>
                    {lang === 'ta' ? `வகுப்பு ${cls.class_level}` : `Class ${cls.class_level}`} |{' '}
                    {formatMinutesLabel(cls.duration_minutes, lang)}
                  </Text>
                  <Text style={styles.recXpTxt}>
                    ⭐ {cls.is_unlocked ? (lang === 'ta' ? 'திறக்கப்பட்டது' : 'Unlocked') : cls.required_xp > 0 ? `${cls.required_xp} XP` : (lang === 'ta' ? 'இலவசம்' : 'Free')}
                  </Text>
                </View>
                <View style={styles.greenGoCircle}>
                  <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '900' }}>▶</Text>
                </View>
              </Pressable>
            ))
          )}
        </View>
      </View>

      {upcomingSchedule ? (
        <View style={styles.sideCard}>
          <View style={styles.blueCardHdr}>
            <Text style={styles.purpleCardHdrTxt}>
              📅 {lang === 'ta' ? 'அடுத்த வகுப்பு அட்டவணை' : 'Upcoming in Your Schedule'}
            </Text>
          </View>
          <View style={styles.sideCardBody}>
            {upcomingSchedule.length === 0 ? (
              <Text style={styles.emptySideTxt}>
                {lang === 'ta' ? 'திட்டமிடப்பட்ட வகுப்புகள் இல்லை.' : 'No upcoming live classes scheduled yet.'}
              </Text>
            ) : (
              upcomingSchedule.slice(0, 3).map((cls, idx) => (
                <Pressable
                  key={cls.id}
                  onPress={() => onOpenClass(cls)}
                  style={({ pressed }) => [styles.schedMiniRow, pressed && { opacity: 0.85 }]}
                >
                  <View style={[styles.schedDot, { backgroundColor: idx % 2 === 0 ? '#2563EB' : '#9333EA' }]} />
                  <View style={{ flex: 1 }}>
                    <Text numberOfLines={1} style={styles.recTitle}>
                      {lang === 'ta' && cls.tamil_title ? cls.tamil_title : cls.title}
                    </Text>
                    <Text numberOfLines={1} style={styles.recMeta}>
                      {formatLocalSchedule(cls.scheduled_at, lang)}
                    </Text>
                  </View>
                  <Text style={{ color: '#2563EB', fontSize: 16, fontWeight: '900' }}>›</Text>
                </Pressable>
              ))
            )}
            <Pressable onPress={() => onNavigate('academy_schedule')} style={styles.viewAllLinkBtn}>
              <Text style={styles.viewAllLinkTxt}>
                {lang === 'ta' ? 'அட்டவணை அனைத்தும் காண்க →' : 'Open Full Schedule →'}
              </Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      {extraBottomCard}
    </View>
  );
}

export function AcademyXpUnlockModal({
  visible,
  targetClass,
  availableXp,
  totalEarnedXp,
  busy,
  errorMsg,
  onConfirm,
  onClose,
  onGoEarnXp,
}: {
  visible: boolean;
  targetClass: AcademyClassOut | null;
  availableXp: number;
  totalEarnedXp: number;
  busy: boolean;
  errorMsg: string | null;
  onConfirm: () => void;
  onClose: () => void;
  onGoEarnXp: () => void;
}) {
  const { mode: lang } = useLanguage();
  if (!visible || !targetClass) return null;

  const canAfford = availableXp >= targetClass.required_xp;
  const remaining = availableXp - targetClass.required_xp;

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose}>
      <View style={styles.modalBackdrop}>
        <View style={styles.modalCard}>
          <View style={styles.modalHdr}>
            <Text style={styles.modalHdrTxt}>
              {canAfford
                ? (lang === 'ta' ? 'வகுப்பைத் திறக்க உறுதிசெய்' : 'Unlock Dino Academy Class')
                : (lang === 'ta' ? 'போதுமான XP இல்லை!' : 'Need More Available XP')}
            </Text>
          </View>
          <View style={styles.modalBody}>
            <Text style={styles.modalClassTitle}>
              {lang === 'ta' && targetClass.tamil_title ? targetClass.tamil_title : targetClass.title}
            </Text>
            <Text style={styles.modalMeta}>
              {targetClass.subject} • Class {targetClass.class_level} • {targetClass.teacher_name}
            </Text>

            <View style={styles.xpSummaryBox}>
              <View style={styles.xpLine}>
                <Text style={styles.xpLineLbl}>{lang === 'ta' ? 'தேவையான XP:' : 'Unlock Cost:'}</Text>
                <Text style={styles.xpCostVal}>⭐ {targetClass.required_xp} XP</Text>
              </View>
              <View style={styles.xpLine}>
                <Text style={styles.xpLineLbl}>{lang === 'ta' ? 'தற்போதைய கிடைக்கும் XP:' : 'Your Available XP:'}</Text>
                <Text style={[styles.xpAvailVal, !canAfford && { color: '#DC2626' }]}>{availableXp} XP</Text>
              </View>
              {canAfford ? (
                <View style={styles.xpLine}>
                  <Text style={styles.xpLineLbl}>{lang === 'ta' ? 'திறந்த பிறகு மீதம்:' : 'Balance After Unlock:'}</Text>
                  <Text style={{ fontWeight: '900', color: '#15803D', fontSize: 13 }}>{remaining} XP</Text>
                </View>
              ) : null}
              <Text style={styles.xpPreserveNote}>
                {lang === 'ta'
                  ? `குறிப்பு: உங்கள் மொத்த ஈட்டிய XP (${totalEarnedXp} XP) மற்றும் நிலை பாதுகாப்பாக இருக்கும்!`
                  : `Note: Your Total Earned XP (${totalEarnedXp} XP) and Dino Level never decrease!`}
              </Text>
            </View>

            {errorMsg ? <Text style={styles.errTxt}>{errorMsg}</Text> : null}

            <View style={styles.modalActions}>
              <Pressable onPress={onClose} disabled={busy} style={styles.cancelBtn}>
                <Text style={styles.cancelBtnTxt}>{lang === 'ta' ? 'ரத்து' : 'Cancel'}</Text>
              </Pressable>
              {canAfford ? (
                <Pressable onPress={onConfirm} disabled={busy} style={styles.confirmBtn}>
                  {busy ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Text style={styles.confirmBtnTxt}>
                      {lang === 'ta' ? `${targetClass.required_xp} XP-ஆல் திறக்கவும்` : `Unlock for ${targetClass.required_xp} XP`}
                    </Text>
                  )}
                </Pressable>
              ) : (
                <Pressable onPress={onGoEarnXp} style={[styles.confirmBtn, { backgroundColor: '#7C3AED' }]}>
                  <Text style={styles.confirmBtnTxt}>
                    {lang === 'ta' ? 'வினாடி வினா மூலம் XP பெறுக' : 'Earn XP in Quizzes →'}
                  </Text>
                </Pressable>
              )}
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    flexWrap: 'wrap',
    marginBottom: 10,
  },
  headerRowStack: {
    flexDirection: 'column',
    alignItems: 'stretch',
  },
  headerLeftGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    minWidth: 260,
  },
  leoAvatar: {
    width: 82,
    height: 82,
  },
  leoAvatarSm: {
    width: 62,
    height: 62,
  },
  bannerTagline: {
    textAlign: 'center',
    color: '#FEF9C3',
    fontSize: 12,
    fontWeight: '800',
    marginTop: -6,
    textShadowColor: 'rgba(0,0,0,0.4)',
    textShadowRadius: 4,
  },
  headerRightWrap: {
    minWidth: 240,
  },
  xpBannerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.94)',
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 2,
    borderColor: '#BBF7D0',
    gap: 14,
  },
  xpStatBox: {
    alignItems: 'center',
  },
  xpLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#334155',
    marginBottom: 4,
  },
  xpPurplePill: {
    backgroundColor: '#7C3AED',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 999,
  },
  xpPurpleTxt: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '900',
  },
  xpDivider: {
    width: 1,
    height: 36,
    backgroundColor: '#CBD5E1',
  },
  xpTotalTxt: {
    fontSize: 17,
    fontWeight: '900',
    color: '#0F172A',
  },
  subjScroll: {
    marginBottom: 12,
    maxHeight: 46,
  },
  subjContainer: {
    gap: 8,
    paddingVertical: 2,
  },
  subjPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.92)',
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: '#BBF7D0',
  },
  subjPillActive: {
    backgroundColor: '#16A34A',
    borderColor: '#14532D',
  },
  subjIcon: {
    fontSize: 14,
    color: '#15803D',
  },
  subjTxt: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#1E293B',
  },
  subjTxtActive: {
    color: '#FFFFFF',
  },
  thumbWrap: {
    width: '100%',
    borderRadius: 12,
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: '#0F172A',
  },
  thumbImg: {
    width: '100%',
    height: '100%',
  },
  liveBadge: {
    position: 'absolute',
    top: 7,
    left: 7,
    backgroundColor: '#DC2626',
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#FFFFFF',
  },
  liveBadgeTxt: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '900',
  },
  durationBadge: {
    position: 'absolute',
    bottom: 6,
    right: 6,
    backgroundColor: 'rgba(15,23,42,0.82)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 5,
  },
  durationTxt: {
    color: '#FFFFFF',
    fontSize: 10.5,
    fontWeight: '800',
  },
  playOverlayIcon: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    marginLeft: -16,
    marginTop: -16,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(22,163,74,0.88)',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sideCard: {
    backgroundColor: 'rgba(255,255,255,0.95)',
    borderRadius: 18,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: '#D8B4FE',
  },
  purpleCardHdr: {
    backgroundColor: '#8B5CF6',
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  blueCardHdr: {
    backgroundColor: '#2563EB',
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  purpleCardHdrTxt: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '900',
  },
  sideCardBody: {
    padding: 10,
    gap: 8,
  },
  emptySideTxt: {
    color: '#64748B',
    fontSize: 12,
    fontWeight: '600',
    paddingVertical: 8,
    textAlign: 'center',
  },
  recRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 7,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  recThumb: {
    width: 62,
    height: 44,
    borderRadius: 8,
    backgroundColor: '#E2E8F0',
  },
  recTitle: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#0F172A',
  },
  recMeta: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '600',
  },
  recXpTxt: {
    fontSize: 11.5,
    fontWeight: '900',
    color: '#D97706',
    marginTop: 1,
  },
  greenGoCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#16A34A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  schedMiniRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#EFF6FF',
    borderRadius: 10,
    padding: 8,
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  schedDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  viewAllLinkBtn: {
    alignItems: 'center',
    paddingTop: 4,
  },
  viewAllLinkTxt: {
    fontSize: 12,
    fontWeight: '800',
    color: '#2563EB',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.58)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  modalCard: {
    width: '100%',
    maxWidth: 440,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: '#16A34A',
  },
  modalHdr: {
    backgroundColor: '#16A34A',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  modalHdrTxt: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '900',
  },
  modalBody: {
    padding: 16,
    gap: 10,
  },
  modalClassTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: '#0F172A',
  },
  modalMeta: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#64748B',
  },
  xpSummaryBox: {
    backgroundColor: '#F0FDF4',
    borderRadius: 12,
    padding: 12,
    gap: 6,
    borderWidth: 1,
    borderColor: '#BBF7D0',
  },
  xpLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  xpLineLbl: {
    fontSize: 13,
    fontWeight: '700',
    color: '#334155',
  },
  xpCostVal: {
    fontSize: 14,
    fontWeight: '900',
    color: '#7C3AED',
  },
  xpAvailVal: {
    fontSize: 14,
    fontWeight: '900',
    color: '#0F172A',
  },
  xpPreserveNote: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#15803D',
    marginTop: 4,
  },
  errTxt: {
    color: '#DC2626',
    fontSize: 12.5,
    fontWeight: '800',
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 4,
  },
  cancelBtn: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
  },
  cancelBtnTxt: {
    color: '#334155',
    fontWeight: '800',
    fontSize: 13,
  },
  confirmBtn: {
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: '#16A34A',
    minWidth: 130,
    alignItems: 'center',
  },
  confirmBtnTxt: {
    color: '#FFFFFF',
    fontWeight: '900',
    fontSize: 13,
  },
});
