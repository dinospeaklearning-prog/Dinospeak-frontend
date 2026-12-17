import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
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
import {
  AcademyClassThumbnail,
  AcademyRightRecommendations,
  AcademySubjectFilterBar,
  AcademyWoodHeader,
  AcademyXpUnlockModal,
} from './AcademyShared';
import {
  AcademyClassOut,
  AcademyLandingResponse,
  AcademySectionKey,
  formatLocalSchedule,
} from './AcademyTypes';

export interface DinoAcademyLandingProps {
  apiUrl: string;
  onNavigate: (sec: AcademySectionKey, classId?: number) => void;
  onNavigateTab?: (tabKey: string) => void;
}

export function DinoAcademyLanding({
  apiUrl,
  onNavigate,
  onNavigateTab,
}: DinoAcademyLandingProps) {
  const { width } = useResponsive();
  const { mode: lang } = useLanguage();
  const { sessionToken, handleUnauthorized } = useStudentAuth();

  const [subject, setSubject] = useState('all');
  const [boardFilter, setBoardFilter] = useState<string>('all');
  const [searchText, setSearchText] = useState('');
  const [languageFilter, setLanguageFilter] = useState<'all' | 'en' | 'ta'>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | 'live' | 'recorded'>('all');

  const [data, setData] = useState<AcademyLandingResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [unlockTarget, setUnlockTarget] = useState<AcademyClassOut | null>(null);
  const [unlockBusy, setUnlockBusy] = useState(false);
  const [unlockErr, setUnlockErr] = useState<string | null>(null);

  const isWide3 = width >= 1140;
  const isTablet = width >= 760;

  const loadLanding = useCallback(async () => {
    if (!sessionToken) return;
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (subject !== 'all') qs.set('subject', subject);
      if (boardFilter !== 'all') qs.set('board', boardFilter);
      if (languageFilter !== 'all') qs.set('language', languageFilter);
      if (typeFilter !== 'all') qs.set('class_type', typeFilter);
      if (searchText.trim()) qs.set('search', searchText.trim());
      const res = await fetch(`${apiUrl}/student/academy/landing?${qs.toString()}`, {
        headers: { Authorization: `Bearer ${sessionToken}` },
      });
      if (res.status === 401) {
        handleUnauthorized();
        return;
      }
      if (res.ok) {
        setData(await res.json());
      }
    } catch {
      // keep existing view on transient offline error
    } finally {
      setLoading(false);
    }
  }, [apiUrl, sessionToken, subject, boardFilter, languageFilter, typeFilter, searchText, handleUnauthorized]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadLanding();
    }, searchText ? 260 : 0);
    return () => clearTimeout(timer);
  }, [loadLanding, searchText]);

  const handleOpenOrUnlock = (cls: AcademyClassOut) => {
    if (cls.is_unlocked || cls.required_xp === 0) {
      onNavigate(cls.class_type === 'live' ? 'academy_live' : 'academy_recorded', cls.id);
      return;
    }
    setUnlockErr(null);
    setUnlockTarget(cls);
  };

  const handleConfirmUnlock = async () => {
    if (!unlockTarget || !sessionToken) return;
    setUnlockBusy(true);
    setUnlockErr(null);
    try {
      const res = await fetch(`${apiUrl}/student/academy/classes/${unlockTarget.id}/unlock`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${sessionToken}` },
      });
      if (res.status === 401) {
        handleUnauthorized();
        return;
      }
      const body = await res.json();
      if (!res.ok || !body.unlocked) {
        setUnlockErr(body.message || body.detail || 'Could not unlock class.');
        return;
      }
      const target = unlockTarget;
      setUnlockTarget(null);
      await loadLanding();
      onNavigate(target.class_type === 'live' ? 'academy_live' : 'academy_recorded', target.id);
    } catch {
      setUnlockErr(lang === 'ta' ? 'பிணையப் பிழை ஏற்பட்டது.' : 'Network error. Please retry.');
    } finally {
      setUnlockBusy(false);
    }
  };

  const upcomingLive = data?.live_classes || [];
  const continueList = data?.continue_watching || [];
  const recordedList = data?.recorded_classes || [];

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.scrollContent}>
      <AcademyWoodHeader
        title="Dino Academy"
        tagline={lang === 'ta' ? 'ஆசிரியர்களுடன் கற்போம், டைனோவுடன் வளர்வோம்!' : 'Learn with Teachers, Grow with Dino!'}
        availableXp={data?.available_xp ?? 0}
        totalEarnedXp={data?.total_earned_xp ?? 0}
        isWide={isTablet}
      />

      <AcademySubjectFilterBar selected={subject} onSelect={setSubject} />

      {/* Search + Language + Type filter bar */}
      <View style={styles.filterToolbar}>
        <View style={styles.searchBox}>
          <Text style={{ fontSize: 14 }}>🔍</Text>
          <TextInput
            value={searchText}
            onChangeText={setSearchText}
            placeholder={lang === 'ta' ? 'வகுப்புகள், ஆசிரியர், தலைப்பு தேடு...' : 'Search classes, lessons, topics...'}
            placeholderTextColor="#64748B"
            style={styles.searchInput}
          />
          {searchText ? (
            <Pressable onPress={() => setSearchText('')}>
              <Text style={{ color: '#64748B', fontWeight: '900', paddingHorizontal: 4 }}>✕</Text>
            </Pressable>
          ) : null}
        </View>

        <View style={styles.chipRow}>
          {(['all', 'en', 'ta'] as const).map((lf) => (
            <Pressable
              key={lf}
              onPress={() => setLanguageFilter(lf)}
              style={[styles.miniChip, languageFilter === lf && styles.miniChipActive]}
            >
              <Text style={[styles.miniChipTxt, languageFilter === lf && styles.miniChipTxtActive]}>
                {lf === 'all' ? (lang === 'ta' ? 'அனைத்து மொழி' : 'All Lang') : lf === 'en' ? 'English' : 'தமிழ்'}
              </Text>
            </Pressable>
          ))}
          {(['all', 'live', 'recorded'] as const).map((tf) => (
            <Pressable
              key={tf}
              onPress={() => setTypeFilter(tf)}
              style={[styles.miniChip, typeFilter === tf && styles.miniChipPurpleActive]}
            >
              <Text style={[styles.miniChipTxt, typeFilter === tf && styles.miniChipTxtActive]}>
                {tf === 'all'
                  ? (lang === 'ta' ? 'அனைத்து வகை' : 'All Types')
                  : tf === 'live'
                  ? (lang === 'ta' ? 'நேரலை' : 'Live')
                  : (lang === 'ta' ? 'பதிவு' : 'Recorded')}
              </Text>
            </Pressable>
          ))}
          {(['all', 'TN State Board', 'CBSE', 'ICSE'] as const).map((bf) => (
            <Pressable
              key={bf}
              onPress={() => setBoardFilter(bf)}
              style={[styles.miniChip, boardFilter === bf && styles.miniChipActive]}
            >
              <Text style={[styles.miniChipTxt, boardFilter === bf && styles.miniChipTxtActive]}>
                {bf === 'all' ? (lang === 'ta' ? 'அனைத்து வாரியம்' : 'All Boards') : bf}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      {loading && !data ? (
        <View style={styles.loadingCard}>
          <ActivityIndicator size="large" color="#16A34A" />
          <Text style={styles.loadingTxt}>
            {lang === 'ta' ? 'டைனோ அகாடமி வகுப்புகள் ஏற்றப்படுகின்றன...' : 'Loading Dino Academy classes...'}
          </Text>
        </View>
      ) : null}

      {/* Main 3-Column (or responsive stacked) Dashboard Body matching Reference Image 1 */}
      <View style={[styles.mainGrid, !isTablet && styles.mainGridCol]}>
        {/* Left Main Content Column */}
        <View style={[styles.leftCol, !isTablet && { width: '100%' }]}>
          {/* Upcoming Live Classes */}
          <View style={styles.panelCard}>
            <View style={styles.panelHeader}>
              <Text style={styles.panelTitle}>
                📡 {lang === 'ta' ? 'வரவிருக்கும் நேரலை வகுப்புகள்' : 'Upcoming Live Classes'}
              </Text>
              <Pressable onPress={() => onNavigate('academy_live')}>
                <Text style={styles.viewAllTxt}>{lang === 'ta' ? 'அனைத்தும்' : 'View All'}</Text>
              </Pressable>
            </View>
            {upcomingLive.length === 0 ? (
              <View style={styles.emptyBox}>
                <Text style={styles.emptyTitle}>
                  {lang === 'ta' ? 'தற்போது நேரலை வகுப்புகள் இல்லை' : 'No Live Classes Published Yet'}
                </Text>
                <Text style={styles.emptySub}>
                  {lang === 'ta'
                    ? 'ஆசிரியர்கள் புதிய நேரலை வகுப்புகளை வெளியிடும்போது இங்கே தோன்றும்.'
                    : 'Teachers can schedule & start live interactive classes from the Admin Portal.'}
                </Text>
              </View>
            ) : (
              upcomingLive.slice(0, 2).map((cls) => (
                <View key={cls.id} style={[styles.liveFeatureRow, !isTablet && { flexDirection: 'column' }]}>
                  <View style={{ width: isTablet ? 168 : '100%' }}>
                    <AcademyClassThumbnail apiUrl={apiUrl} item={cls} height={96} />
                  </View>
                  <View style={styles.liveInfoCol}>
                    <Text numberOfLines={1} style={styles.cardMainTitle}>
                      {lang === 'ta' && cls.tamil_title ? cls.tamil_title : cls.title}
                    </Text>
                    <Text style={styles.cardSubMeta}>
                      Class {cls.class_level} | {cls.chapter || cls.subject}
                    </Text>
                    <Text style={styles.cardScheduleMeta}>
                      📅 {formatLocalSchedule(cls.scheduled_at, lang)} • 👤 {cls.teacher_name}
                    </Text>
                    <View style={styles.liveBottomBar}>
                      <View style={styles.xpCostPill}>
                        <Text style={styles.xpCostPillTxt}>
                          {cls.is_unlocked
                            ? (lang === 'ta' ? '✅ திறக்கப்பட்டது' : '✅ Unlocked')
                            : cls.required_xp > 0
                            ? `⭐ ${cls.required_xp} XP ${lang === 'ta' ? 'தேவை' : 'to Join'}`
                            : (lang === 'ta' ? '⭐ இலவசம்' : '⭐ Free Join')}
                        </Text>
                      </View>
                      <Pressable
                        onPress={() => handleOpenOrUnlock(cls)}
                        style={({ pressed }) => [styles.purpleBtn, pressed && { opacity: 0.85 }]}
                      >
                        <Text style={styles.purpleBtnTxt}>
                          {cls.is_unlocked || cls.required_xp === 0
                            ? (lang === 'ta' ? 'வகுப்பில் சேரவும்' : 'Join Live Class')
                            : (lang === 'ta' ? 'திறக்கவும்' : 'Unlock & Join')}
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                </View>
              ))
            )}
          </View>

          {/* Continue Watching */}
          <View style={styles.panelCard}>
            <View style={styles.panelHeader}>
              <Text style={styles.panelTitle}>
                ▶️ {lang === 'ta' ? 'தொடர்ந்து பார்க்கவும்' : 'Continue Watching'}
              </Text>
              <Pressable onPress={() => onNavigate('academy_recorded')}>
                <Text style={styles.viewAllTxt}>{lang === 'ta' ? 'அனைத்தும்' : 'View All'}</Text>
              </Pressable>
            </View>
            {continueList.length === 0 ? (
              <Text style={styles.emptySub}>
                {lang === 'ta'
                  ? 'பதிவு செய்யப்பட்ட வகுப்பைத் தொடங்கியவுடன் உங்கள் முன்னேற்றம் இங்கே சேமிக்கப்படும்.'
                  : 'Start watching any unlocked recorded class to track & resume seamlessly.'}
              </Text>
            ) : (
              continueList.slice(0, 2).map((cls) => (
                <View key={cls.id} style={[styles.liveFeatureRow, !isTablet && { flexDirection: 'column' }]}>
                  <View style={{ width: isTablet ? 156 : '100%' }}>
                    <AcademyClassThumbnail apiUrl={apiUrl} item={cls} height={88} />
                  </View>
                  <View style={styles.liveInfoCol}>
                    <Text numberOfLines={1} style={styles.cardMainTitle}>
                      {lang === 'ta' && cls.tamil_title ? cls.tamil_title : cls.title}
                    </Text>
                    <Text style={styles.cardSubMeta}>
                      Class {cls.class_level} | {cls.chapter || cls.subject}
                    </Text>
                    <View style={styles.progRow}>
                      <View style={styles.progTrack}>
                        <View style={[styles.progFill, { width: `${Math.max(4, cls.watch_progress_percent)}%` }]} />
                      </View>
                      <Text style={styles.progPct}>{cls.watch_progress_percent}%</Text>
                      <Pressable
                        onPress={() => onNavigate('academy_recorded', cls.id)}
                        style={({ pressed }) => [styles.greenContinueBtn, pressed && { opacity: 0.85 }]}
                      >
                        <Text style={styles.greenContinueTxt}>
                          {lang === 'ta' ? 'தொடர்ந்து பார்' : 'Continue Watching'}
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                </View>
              ))
            )}
          </View>

          {/* Recorded Classes Grid */}
          <View style={styles.panelCard}>
            <View style={styles.panelHeader}>
              <Text style={styles.panelTitle}>
                🎬 {lang === 'ta' ? 'பதிவு செய்யப்பட்ட வகுப்புகள்' : 'Recorded Classes'}
              </Text>
              <Pressable onPress={() => onNavigate('academy_recorded')}>
                <Text style={styles.viewAllTxt}>{lang === 'ta' ? 'அனைத்தும்' : 'View All'}</Text>
              </Pressable>
            </View>
            {recordedList.length === 0 ? (
              <View style={styles.emptyBox}>
                <Text style={styles.emptyTitle}>
                  {lang === 'ta' ? 'பதிவு செய்யப்பட்ட வகுப்புகள் இல்லை' : 'No Recorded Classes Published Yet'}
                </Text>
                <Text style={styles.emptySub}>
                  {lang === 'ta'
                    ? 'நிர்வாகி பதிவு வீடியோக்களைப் பதிவேற்றியதும் இங்கே தோன்றும்.'
                    : 'Teachers can upload MP4/WebM recorded lessons in Admin Portal.'}
                </Text>
              </View>
            ) : (
              <View style={styles.recGrid}>
                {recordedList.slice(0, 6).map((cls) => (
                  <View
                    key={cls.id}
                    style={[
                      styles.recGridCard,
                      { width: isTablet ? '31.8%' : width >= 520 ? '48%' : '100%' },
                    ]}
                  >
                    <AcademyClassThumbnail apiUrl={apiUrl} item={cls} height={92} />
                    <Text numberOfLines={1} style={styles.recGridTitle}>
                      {lang === 'ta' && cls.tamil_title ? cls.tamil_title : cls.title}
                    </Text>
                    <Text numberOfLines={1} style={styles.recGridMeta}>
                      Class {cls.class_level} | {cls.chapter || cls.subject}
                    </Text>
                    <View style={styles.recCardFooter}>
                      <Text style={styles.recXpBadge}>
                        {cls.is_unlocked
                          ? (lang === 'ta' ? '✅ திறந்தது' : '✅ Unlocked')
                          : cls.required_xp > 0
                          ? `⭐ ${cls.required_xp} XP`
                          : (lang === 'ta' ? '⭐ இலவசம்' : '⭐ Free')}
                      </Text>
                      <Pressable
                        onPress={() => handleOpenOrUnlock(cls)}
                        style={[
                          styles.smallActionBtn,
                          { backgroundColor: cls.is_unlocked || cls.required_xp === 0 ? '#7C3AED' : '#6D28D9' },
                        ]}
                      >
                        <Text style={styles.smallActionTxt}>
                          {cls.is_unlocked || cls.required_xp === 0
                            ? (lang === 'ta' ? 'பார்க்க' : 'Watch Now')
                            : `🔒 ${lang === 'ta' ? 'திற' : 'Unlock'}`}
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                ))}
              </View>
            )}
          </View>
        </View>

        {/* Middle Stats & Quick Access Column */}
        <View style={[styles.midCol, !isWide3 && { width: isTablet ? '38%' : '100%' }]}>
          <View style={styles.panelCard}>
            <Text style={styles.panelTitle}>📖 {lang === 'ta' ? 'என் வகுப்புகள்' : 'My Classes'}</Text>
            <Pressable onPress={() => onNavigate('academy_my_classes')} style={styles.statListRow}>
              <Text style={styles.statRowLeft}>🌟 {lang === 'ta' ? 'திறந்த வகுப்புகள்' : 'Unlocked Classes'}</Text>
              <Text style={styles.statRowVal}>{data?.unlocked_count ?? 0}</Text>
            </Pressable>
            <Pressable onPress={() => onNavigate('academy_my_classes')} style={styles.statListRow}>
              <Text style={styles.statRowLeft}>▶️ {lang === 'ta' ? 'தற்போதைய வகுப்புகள்' : 'Ongoing Classes'}</Text>
              <Text style={styles.statRowVal}>{data?.ongoing_count ?? 0}</Text>
            </Pressable>
            <Pressable onPress={() => onNavigate('academy_my_classes')} style={styles.statListRow}>
              <Text style={styles.statRowLeft}>✅ {lang === 'ta' ? 'முடிந்த வகுப்புகள்' : 'Completed Classes'}</Text>
              <Text style={styles.statRowVal}>{data?.completed_count ?? 0}</Text>
            </Pressable>
          </View>

          <View style={styles.panelCard}>
            <Text style={styles.panelTitle}>⚡ {lang === 'ta' ? 'விரைவு அணுகல்' : 'Quick Access'}</Text>
            <Pressable onPress={() => onNavigate('academy_schedule')} style={styles.quickBtn}>
              <Text style={styles.quickBtnTxt}>📅 {lang === 'ta' ? 'வகுப்பு அட்டவணை' : 'Class Schedule'}</Text>
              <Text style={styles.quickArrow}>›</Text>
            </Pressable>
            <Pressable onPress={() => onNavigate('academy_homework')} style={styles.quickBtn}>
              <Text style={styles.quickBtnTxt}>
                📝 {lang === 'ta' ? 'வீட்டுப்பாடம் & வினாடி வினா' : 'Homework & Quizzes'}
                {(data?.pending_homework_count || 0) + (data?.pending_quizzes_count || 0) > 0
                  ? ` (${(data?.pending_homework_count || 0) + (data?.pending_quizzes_count || 0)})`
                  : ''}
              </Text>
              <Text style={styles.quickArrow}>›</Text>
            </Pressable>
            <Pressable onPress={() => onNavigate('academy_my_classes')} style={styles.quickBtn}>
              <Text style={styles.quickBtnTxt}>📊 {lang === 'ta' ? 'என் முன்னேற்றம்' : 'My Class Progress'}</Text>
              <Text style={styles.quickArrow}>›</Text>
            </Pressable>
          </View>

          {!isWide3 ? (
            <AcademyRightRecommendations
              apiUrl={apiUrl}
              recommendations={data?.recommendations || []}
              upcomingSchedule={data?.upcoming_schedule || []}
              onOpenClass={handleOpenOrUnlock}
              onNavigate={(sec) => onNavigate(sec)}
            />
          ) : null}
        </View>

        {/* Right Recommendations Column (Desktop 3-col layout matching Reference Image 1) */}
        {isWide3 ? (
          <View style={styles.rightCol}>
            <AcademyRightRecommendations
              apiUrl={apiUrl}
              recommendations={data?.recommendations || []}
              upcomingSchedule={data?.upcoming_schedule || []}
              onOpenClass={handleOpenOrUnlock}
              onNavigate={(sec) => onNavigate(sec)}
            />
          </View>
        ) : null}
      </View>

      {/* Bottom 5 Feature Pills matching Reference Image 1 */}
      <View style={styles.bottomStrip}>
        {[
          {
            icon: '📚',
            tEn: 'Explore Classes',
            sEn: 'Live & Recorded Lessons',
            tTa: 'வகுப்புகள் காண்க',
            sTa: 'நேரலை & பதிவு பாடங்கள்',
            onPress: () => onNavigate('academy_recorded'),
          },
          {
            icon: '🏆',
            tEn: 'Practice & Score',
            sEn: 'Homework & Quizzes',
            tTa: 'பயிற்சி & மதிப்பெண்',
            sTa: 'வீட்டுப்பாடம் & வினாடி வினா',
            onPress: () => onNavigate('academy_homework'),
          },
          {
            icon: '🎯',
            tEn: 'Track Progress',
            sEn: 'View Your Learning Journey',
            tTa: 'முன்னேற்றத்தைக் காண்க',
            sTa: 'உங்கள் கற்றல் பயணம்',
            onPress: () => onNavigate('academy_my_classes'),
          },
          {
            icon: '🥇',
            tEn: 'Earn XP',
            sEn: 'Learn, Complete & Unlock',
            tTa: 'XP பெறுக',
            sTa: 'கற்று திறந்திடுக',
            onPress: () => onNavigate('academy_homework'),
          },
          {
            icon: '🎓',
            tEn: 'My Schedule',
            sEn: 'Never Miss a Live Class',
            tTa: 'என் அட்டவணை',
            sTa: 'நேரலை வகுப்பு நினைவூட்டல்',
            onPress: () => onNavigate('academy_schedule'),
          },
        ].map((f, idx) => (
          <Pressable key={idx} onPress={f.onPress} style={styles.featurePill}>
            <Text style={{ fontSize: 22 }}>{f.icon}</Text>
            <View style={{ flex: 1 }}>
              <Text numberOfLines={1} style={styles.featTitle}>
                {lang === 'ta' ? f.tTa : f.tEn}
              </Text>
              <Text numberOfLines={1} style={styles.featSub}>
                {lang === 'ta' ? f.sTa : f.sEn}
              </Text>
            </View>
          </Pressable>
        ))}
      </View>

      <AcademyXpUnlockModal
        visible={Boolean(unlockTarget)}
        targetClass={unlockTarget}
        availableXp={data?.available_xp ?? 0}
        totalEarnedXp={data?.total_earned_xp ?? 0}
        busy={unlockBusy}
        errorMsg={unlockErr}
        onConfirm={handleConfirmUnlock}
        onClose={() => setUnlockTarget(null)}
        onGoEarnXp={() => {
          setUnlockTarget(null);
          if (onNavigateTab) onNavigateTab('quizzes');
          else onNavigate('academy_homework');
        }}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 24,
  },
  filterToolbar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(255,255,255,0.9)',
    borderRadius: 16,
    padding: 10,
    marginBottom: 12,
    borderWidth: 1.5,
    borderColor: '#BBF7D0',
  },
  searchBox: {
    flex: 1,
    minWidth: 210,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    gap: 6,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: '#0F172A',
    fontWeight: '600',
    paddingVertical: 2,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  miniChip: {
    backgroundColor: '#F1F5F9',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  miniChipActive: {
    backgroundColor: '#16A34A',
  },
  miniChipPurpleActive: {
    backgroundColor: '#7C3AED',
  },
  miniChipTxt: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#334155',
  },
  miniChipTxtActive: {
    color: '#FFFFFF',
  },
  loadingCard: {
    backgroundColor: 'rgba(255,255,255,0.95)',
    borderRadius: 18,
    padding: 24,
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  loadingTxt: {
    color: '#15803D',
    fontWeight: '800',
  },
  mainGrid: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  mainGridCol: {
    flexDirection: 'column',
  },
  leftCol: {
    flex: 1.65,
    gap: 12,
    minWidth: 0,
  },
  midCol: {
    width: 240,
    gap: 12,
  },
  rightCol: {
    width: 268,
    gap: 12,
  },
  panelCard: {
    backgroundColor: 'rgba(255,255,255,0.95)',
    borderRadius: 18,
    padding: 12,
    borderWidth: 1.5,
    borderColor: '#BBF7D0',
    gap: 10,
  },
  panelHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  panelTitle: {
    fontSize: 15,
    fontWeight: '900',
    color: '#0F172A',
  },
  viewAllTxt: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#2563EB',
  },
  emptyBox: {
    backgroundColor: '#F0FDF4',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#DCFCE7',
    gap: 4,
  },
  emptyTitle: {
    fontSize: 13.5,
    fontWeight: '900',
    color: '#15803D',
  },
  emptySub: {
    fontSize: 12,
    color: '#475569',
    fontWeight: '600',
  },
  liveFeatureRow: {
    flexDirection: 'row',
    gap: 10,
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    padding: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  liveInfoCol: {
    flex: 1,
    justifyContent: 'space-between',
    gap: 4,
  },
  cardMainTitle: {
    fontSize: 14.5,
    fontWeight: '900',
    color: '#0F172A',
  },
  cardSubMeta: {
    fontSize: 12,
    color: '#475569',
    fontWeight: '700',
  },
  cardScheduleMeta: {
    fontSize: 11.5,
    color: '#334155',
    fontWeight: '700',
  },
  liveBottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 4,
  },
  xpCostPill: {
    backgroundColor: '#FEF9C3',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: '#FDE047',
  },
  xpCostPillTxt: {
    fontSize: 11.5,
    fontWeight: '900',
    color: '#92400E',
  },
  purpleBtn: {
    backgroundColor: '#7C3AED',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  purpleBtnTxt: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '900',
  },
  progRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
    marginTop: 4,
  },
  progTrack: {
    flex: 1,
    minWidth: 90,
    height: 9,
    backgroundColor: '#E2E8F0',
    borderRadius: 999,
    overflow: 'hidden',
  },
  progFill: {
    height: '100%',
    backgroundColor: '#22C55E',
    borderRadius: 999,
  },
  progPct: {
    fontSize: 12,
    fontWeight: '900',
    color: '#15803D',
  },
  greenContinueBtn: {
    backgroundColor: '#16A34A',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  greenContinueTxt: {
    color: '#FFFFFF',
    fontSize: 11.5,
    fontWeight: '900',
  },
  recGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  recGridCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    padding: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 5,
  },
  recGridTitle: {
    fontSize: 13,
    fontWeight: '900',
    color: '#0F172A',
  },
  recGridMeta: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B',
  },
  recCardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 4,
    marginTop: 2,
  },
  recXpBadge: {
    fontSize: 11.5,
    fontWeight: '900',
    color: '#D97706',
  },
  smallActionBtn: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  smallActionTxt: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '900',
  },
  statListRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 9,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  statRowLeft: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#1E293B',
  },
  statRowVal: {
    fontSize: 15,
    fontWeight: '900',
    color: '#15803D',
  },
  quickBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    paddingHorizontal: 11,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  quickBtnTxt: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#0F172A',
    flex: 1,
  },
  quickArrow: {
    fontSize: 17,
    fontWeight: '900',
    color: '#64748B',
  },
  bottomStrip: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 12,
  },
  featurePill: {
    flex: 1,
    minWidth: 185,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(255,255,255,0.95)',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1.5,
    borderColor: '#BBF7D0',
  },
  featTitle: {
    fontSize: 12.5,
    fontWeight: '900',
    color: '#0F172A',
  },
  featSub: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#64748B',
  },
});
