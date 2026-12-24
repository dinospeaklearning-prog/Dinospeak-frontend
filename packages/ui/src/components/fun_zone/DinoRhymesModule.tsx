import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useResponsive } from '../../hooks/useResponsive';
import { useLanguage } from '../../theme/LanguageContext';
import { useRegisterBackStep } from '../../theme/NavigationHistoryContext';
import { useStudentAuth } from '../../theme/StudentAuthContext';
import { radii } from '../../theme/tokens';
import { getRhymeStageUri } from './FunZoneArtAssets';
import { FunZoneMascot, WoodenTitleBoard } from './FunZoneShared';
import { extractYoutubeIdClient, YouTubeEmbedPlayer } from './YouTubeEmbedPlayer';

export interface DinoRhymesModuleProps {
  apiUrl: string;
  onCoinsChanged?: () => void;
}

interface TimedLyricLine {
  line_index: number;
  text: string;
  start_sec: number;
  end_sec: number;
}

interface RhymeItem {
  id: number;
  code: string;
  category: string;
  language: 'en' | 'ta';
  title: string;
  tamil_title: string;
  description?: string;
  illustration_key: string;
  illustration_image_url?: string | null;
  thumbnail_url?: string | null;
  audio_url?: string | null;
  video_url?: string | null;
  youtube_video_id?: string | null;
  duration_seconds: number;
  lyrics_timed_json: TimedLyricLine[];
  class_min: number;
  class_max: number;
  listened_completed: boolean;
  sing_along_completed: boolean;
  play_count: number;
}

const RHYME_CATEGORIES: { key: string; icon: string; en: string; ta: string }[] = [
  { key: 'all', icon: '🎶', en: 'All', ta: 'அனைத்தும்' },
  { key: 'alphabet', icon: '🔤', en: 'Alphabet Rhymes', ta: 'எழுத்துப் பாடல்கள்' },
  { key: 'numbers', icon: '🔢', en: 'Number Rhymes', ta: 'எண் பாடல்கள்' },
  { key: 'animals', icon: '🦁', en: 'Animal Rhymes', ta: 'விலங்குப் பாடல்கள்' },
  { key: 'action', icon: '🕺', en: 'Action Songs', ta: 'செயல்பாட்டுப் பாடல்கள்' },
  { key: 'educational', icon: '⭐', en: 'Educational Songs', ta: 'கல்விப் பாடல்கள்' },
  { key: 'tamil', icon: '🪷', en: 'Traditional Tamil', ta: 'பாரம்பரிய தமிழ்' },
];

const CARD_PALETTES = [
  { bg: '#F0FDF4', border: '#86EFAC' },
  { bg: '#FEF9C3', border: '#FDE047' },
  { bg: '#EFF6FF', border: '#93C5FD' },
  { bg: '#FDF4FF', border: '#E9D5FF' },
];

function fmtTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem < 10 ? '0' : ''}${rem}`;
}

export function DinoRhymesModule({ apiUrl, onCoinsChanged }: DinoRhymesModuleProps) {
  const { width } = useResponsive();
  const { isTamil, t } = useLanguage();
  const { sessionToken, handleUnauthorized, refreshProfile } = useStudentAuth();

  const isWide = width >= 860;
  const activeLang: 'en' | 'ta' = isTamil ? 'ta' : 'en';

  const [category, setCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [rhymes, setRhymes] = useState<RhymeItem[]>([]);
  const [selectedRhymeId, setSelectedRhymeId] = useState<number | null>(null);

  useRegisterBackStep(
    selectedRhymeId !== null,
    `rhyme-player-${selectedRhymeId ?? 'none'}`,
    () => setSelectedRhymeId(null),
  );
  const [loading, setLoading] = useState(false);
  const [currentSec, setCurrentSec] = useState(0);
  const [durSec, setDurSec] = useState(0);
  const [rewardMsg, setRewardMsg] = useState<string | null>(null);
  const [watchNotice, setWatchNotice] = useState<string | null>(null);
  const [favCodes, setFavCodes] = useState<Record<string, boolean>>({});
  const [brokenThumbs, setBrokenThumbs] = useState<Record<number, boolean>>({});

  const watchedSecRef = useRef(0);
  const isPlayingRef = useRef(false);
  const lastTickMsRef = useRef(0);
  const completionSentRef = useRef(false);
  const autoReturnTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const resetPlaybackTracking = useCallback((initialDur = 0) => {
    if (autoReturnTimerRef.current) {
      clearTimeout(autoReturnTimerRef.current);
      autoReturnTimerRef.current = null;
    }
    watchedSecRef.current = 0;
    isPlayingRef.current = false;
    lastTickMsRef.current = 0;
    completionSentRef.current = false;
    setCurrentSec(0);
    setDurSec(initialDur);
    setWatchNotice(null);
  }, []);

  useEffect(() => {
    return () => {
      if (autoReturnTimerRef.current) clearTimeout(autoReturnTimerRef.current);
    };
  }, []);

  const loadRhymes = useCallback(async () => {
    if (!sessionToken) return;
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.set('language', activeLang);
      if (category !== 'all') params.set('category', category);
      if (searchQuery.trim()) params.set('q', searchQuery.trim());
      const res = await fetch(`${apiUrl}/student/fun-zone/rhymes?${params.toString()}`, {
        headers: { Authorization: `Bearer ${sessionToken}` },
      });
      if (res.status === 401) {
        handleUnauthorized();
        return;
      }
      if (res.ok) {
        const body = await res.json();
        setRhymes(body.rhymes || []);
      }
    } finally {
      setLoading(false);
    }
  }, [apiUrl, activeLang, category, searchQuery, sessionToken, handleUnauthorized]);

  useEffect(() => {
    setSelectedRhymeId(null);
    setRewardMsg(null);
    void loadRhymes();
  }, [activeLang]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadRhymes();
    }, 180);
    return () => clearTimeout(timer);
  }, [category, searchQuery, loadRhymes]);

  const selectedRhyme = useMemo(
    () => rhymes.find((r) => r.id === selectedRhymeId) || null,
    [rhymes, selectedRhymeId]
  );

  const selectedIndex = useMemo(
    () => rhymes.findIndex((r) => r.id === selectedRhymeId),
    [rhymes, selectedRhymeId]
  );

  const handleRhymeCompleted = useCallback(
    async (rhyme: RhymeItem, triggerAutoReturn = true) => {
      if (!sessionToken || completionSentRef.current) return;
      completionSentRef.current = true;
      setWatchNotice(null);
      try {
        const res = await fetch(`${apiUrl}/student/fun-zone/rhymes/${rhyme.id}/progress`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${sessionToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            listened_completed: true,
            sing_along_completed: true,
          }),
        });
        if (res.status === 401) {
          handleUnauthorized();
          return;
        }
        if (res.ok) {
          const data = await res.json();
          setRewardMsg(
            data?.message ||
              t('Awesome Singing! Rhyme Completed!', 'அருமையாகப் பாடினீர்கள்! பாடல் முடிந்தது!')
          );
          setRhymes((prev) =>
            prev.map((item) =>
              item.id === rhyme.id
                ? { ...item, listened_completed: true, sing_along_completed: true }
                : item
            )
          );
          void refreshProfile(apiUrl);
          onCoinsChanged?.();
          if (triggerAutoReturn) {
            if (autoReturnTimerRef.current) clearTimeout(autoReturnTimerRef.current);
            autoReturnTimerRef.current = setTimeout(() => {
              setSelectedRhymeId(null);
              setRewardMsg(null);
              resetPlaybackTracking(0);
            }, 2500);
          }
        } else {
          completionSentRef.current = false;
        }
      } catch {
        completionSentRef.current = false;
      }
    },
    [apiUrl, sessionToken, handleUnauthorized, refreshProfile, onCoinsChanged, resetPlaybackTracking, t]
  );

  const getThumbUrl = (r: RhymeItem): string => {
    if (brokenThumbs[r.id]) return getRhymeStageUri(r.illustration_key);
    if (r.thumbnail_url) return r.thumbnail_url;
    if (r.illustration_image_url) return r.illustration_image_url;
    const ytId = r.youtube_video_id || extractYoutubeIdClient(r.video_url);
    if (ytId) return `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg`;
    return getRhymeStageUri(r.illustration_key);
  };

  const displayTitle = (r: RhymeItem) =>
    activeLang === 'ta' ? r.tamil_title || r.title : r.title;

  // ── DEDICATED RHYME VIDEO PLAYBACK PAGE ───────────────────────────────────
  if (selectedRhyme) {
    const ytId = selectedRhyme.youtube_video_id || extractYoutubeIdClient(selectedRhyme.video_url);
    const hasLyrics = (selectedRhyme.lyrics_timed_json || []).length > 0;
    const prevRhyme = selectedIndex > 0 ? rhymes[selectedIndex - 1] : null;
    const nextRhyme =
      selectedIndex >= 0 && selectedIndex < rhymes.length - 1 ? rhymes[selectedIndex + 1] : null;

    return (
      <View style={styles.root}>
        <View style={styles.playerTopRow}>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              setSelectedRhymeId(null);
              setRewardMsg(null);
              resetPlaybackTracking(0);
            }}
            style={styles.backPill}
          >
            <Text style={styles.backPillTxt}>← {t('Back to Rhymes', 'பாடல்களுக்குத் திரும்பு')}</Text>
          </Pressable>
          <View style={styles.durationTopPill}>
            <Text style={styles.durationTopTxt}>
              ⏱ {fmtTime(selectedRhyme.duration_seconds)} • {t(`Class ${selectedRhyme.class_min}–${selectedRhyme.class_max}`, `வகுப்பு ${selectedRhyme.class_min}–${selectedRhyme.class_max}`)}
            </Text>
          </View>
        </View>

        <View style={styles.greenTitlePill}>
          <Text style={styles.greenTitleTxt} numberOfLines={2}>
            🎵 {displayTitle(selectedRhyme)}
          </Text>
        </View>

        {rewardMsg ? (
          <View style={styles.rewardBanner}>
            <Text style={styles.rewardBannerTxt}>🎉 {rewardMsg}</Text>
          </View>
        ) : null}

        {ytId ? (
          <YouTubeEmbedPlayer
            key={`rhyme-yt-${selectedRhyme.id}-${ytId}`}
            videoId={ytId}
            title={displayTitle(selectedRhyme)}
            thumbnailUrl={getThumbUrl(selectedRhyme)}
            autoplay
            showFullscreenButton={false}
            onStateChange={(st) => {
              const now = Date.now();
              if (st === 'playing') {
                isPlayingRef.current = true;
                lastTickMsRef.current = now;
              } else {
                if (isPlayingRef.current && lastTickMsRef.current > 0) {
                  watchedSecRef.current += Math.min(2, (now - lastTickMsRef.current) / 1000);
                }
                isPlayingRef.current = false;
              }
            }}
            onTimeUpdate={(sec, dur) => {
              const now = Date.now();
              if (isPlayingRef.current && lastTickMsRef.current > 0) {
                watchedSecRef.current += Math.min(1.5, (now - lastTickMsRef.current) / 1000);
                lastTickMsRef.current = now;
              }
              setCurrentSec(sec);
              const totalDur = dur > 0 ? dur : selectedRhyme.duration_seconds || 0;
              if (dur > 0) setDurSec(dur);
              if (
                totalDur > 0 &&
                !selectedRhyme.listened_completed &&
                !completionSentRef.current &&
                watchedSecRef.current >= Math.max(5, totalDur * 0.72) &&
                sec >= totalDur * 0.72
              ) {
                void handleRhymeCompleted(selectedRhyme, true);
              }
            }}
            onEnded={() => {
              const effectiveDur = durSec || selectedRhyme.duration_seconds || 20;
              const minNeeded = Math.min(15, Math.max(4, effectiveDur * 0.45));
              if (selectedRhyme.listened_completed || watchedSecRef.current >= minNeeded) {
                void handleRhymeCompleted(selectedRhyme, true);
              } else {
                setWatchNotice(
                  t(
                    'Listen along without skipping to unlock completion!',
                    'முழுப் பாடலையும் கேட்டு முடித்ததும் நிறைவு மதிப்பெண் கிடைக்கும்!'
                  )
                );
              }
            }}
            unavailableText={t(
              'This rhyme video is temporarily unavailable or embedding is disabled. You can watch on YouTube or return to Rhymes.',
              'இந்தப் பாடல் வீடியோ தற்போது உட்பொதிக்க முடியவில்லை. YouTube-இல் பார்க்கலாம் அல்லது வேறு பாடலைத் தேர்ந்தெடுக்கலாம்.'
            )}
            openExternalLabel={t('Watch on YouTube', 'YouTube-இல் பார்க்க')}
            replayLabel={t('Replay', 'மீண்டும்')}
          />
        ) : (
          <View style={styles.missingVideoBox}>
            <Text style={styles.missingVideoTxt}>
              {t(
                'YouTube video link not attached yet for this rhyme. Please select another rhyme or update it in Admin Portal.',
                'இந்தப் பாடலுக்கு YouTube இணைப்பு இன்னும் சேர்க்கப்படவில்லை.'
              )}
            </Text>
          </View>
        )}

        {watchNotice ? (
          <View style={styles.watchNoticeBanner}>
            <Text style={styles.watchNoticeTxt}>🎶 {watchNotice}</Text>
          </View>
        ) : null}

        <View style={styles.actionChipsRow}>
          <Pressable
            accessibilityRole="button"
            onPress={() =>
              setFavCodes((prev) => ({
                ...prev,
                [selectedRhyme.code]: !prev[selectedRhyme.code],
              }))
            }
            style={[
              styles.secondaryActionBtn,
              favCodes[selectedRhyme.code] && styles.favBtnActive,
            ]}
          >
            <Text style={styles.secondaryActionTxt}>
              {favCodes[selectedRhyme.code]
                ? `❤️ ${t('Favorited', 'விருப்பமானது')}`
                : `🤍 ${t('Add to Favorites', 'விருப்பத்தில் சேர்')}`}
            </Text>
          </Pressable>

          <View
            style={[
              styles.completeStatusPill,
              selectedRhyme.listened_completed && styles.completedDoneBtn,
            ]}
          >
            <Text style={styles.completeStatusTxt}>
              {selectedRhyme.listened_completed
                ? `✅ ${t('Completed!', 'முடிந்தது!')}`
                : `🎧 ${t('Listening Progress', 'கேட்கும் நிலை')}: ${Math.min(
                    100,
                    Math.round(
                      (watchedSecRef.current /
                        Math.max(8, durSec || selectedRhyme.duration_seconds || 20)) *
                        100
                    )
                  )}%`}
            </Text>
          </View>
        </View>

        {hasLyrics ? (
          <View style={styles.lyricsCard}>
            <Text style={styles.lyricsHeading}>🎤 {t('Sing Along Lyrics', 'பாடல் வரிகள்')}</Text>
            {(selectedRhyme.lyrics_timed_json || []).map((ln) => {
              const active = currentSec >= ln.start_sec && currentSec <= ln.end_sec;
              return (
                <Text
                  key={ln.line_index}
                  style={[styles.lyricLine, active && styles.lyricLineActive]}
                >
                  {ln.text}
                </Text>
              );
            })}
          </View>
        ) : selectedRhyme.description ? (
          <View style={styles.aboutCard}>
            <Text style={styles.aboutTitle}>🎶 {t('About This Rhyme', 'பாடல் பற்றி')}</Text>
            <Text style={styles.aboutBody}>{selectedRhyme.description}</Text>
          </View>
        ) : null}

        <View style={styles.navNextRow}>
          {prevRhyme ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setSelectedRhymeId(prevRhyme.id);
                setRewardMsg(null);
                resetPlaybackTracking(prevRhyme.duration_seconds || 0);
              }}
              style={styles.prevNextBtn}
            >
              <Text style={styles.prevNextTxt} numberOfLines={1}>
                ← {displayTitle(prevRhyme)}
              </Text>
            </Pressable>
          ) : (
            <View />
          )}
          {nextRhyme ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setSelectedRhymeId(nextRhyme.id);
                setRewardMsg(null);
                resetPlaybackTracking(nextRhyme.duration_seconds || 0);
              }}
              style={styles.prevNextBtn}
            >
              <Text style={styles.prevNextTxt} numberOfLines={1}>
                {displayTitle(nextRhyme)} →
              </Text>
            </Pressable>
          ) : null}
        </View>
      </View>
    );
  }

  // ── RHYMES DASHBOARD VIEW ──────────────────────────────────────────────────
  const completedTotal = rhymes.filter((r) => r.listened_completed).length;

  return (
    <View style={styles.root}>
      {/* Compact Header Strip matching Reference */}
      <View style={styles.heroHeader}>
        <FunZoneMascot activity="music" size={68} />
        <View style={{ flex: 1, minWidth: 160, gap: 4 }}>
          <WoodenTitleBoard compact title={t('Rhymes', 'பாடல்கள்')} />
          <Text style={styles.heroSub}>
            {t('Sing • Listen • Learn • Enjoy', 'பாடு • கேள் • கற்று மகிழ்')}
          </Text>
        </View>
        <View style={styles.progressBadge}>
          <Text style={styles.progressBadgeTxt}>
            {completedTotal}/{rhymes.length} ✓
          </Text>
        </View>
      </View>

      {/* Search Bar */}
      <View style={styles.searchWrap}>
        <Text style={styles.searchIcon}>🔍</Text>
        <TextInput
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder={t('Search rhymes by title or topic...', 'பாடல் பெயரைத் தேடுங்கள்...')}
          placeholderTextColor="#64748B"
          style={styles.searchInput}
        />
        {searchQuery ? (
          <Pressable accessibilityRole="button" onPress={() => setSearchQuery('')}>
            <Text style={styles.clearSearchTxt}>✕</Text>
          </Pressable>
        ) : null}
      </View>

      {/* Category Filter Pills */}
      <View style={styles.catWrapRow}>
        {RHYME_CATEGORIES.map((c) => {
          const active = category === c.key;
          return (
            <Pressable
              key={c.key}
              accessibilityRole="button"
              onPress={() => setCategory(c.key)}
              style={[styles.catPill, active && styles.catPillActive]}
            >
              <Text style={[styles.catPillTxt, active && styles.catPillTxtActive]}>
                {c.icon} {t(c.en, c.ta)}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {loading ? (
        <View style={styles.loaderBox}>
          <ActivityIndicator size="large" color="#16A34A" />
        </View>
      ) : rhymes.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>🎵 {t('No rhymes found', 'பாடல்கள் எதுவும் கிடைக்கவில்லை')}</Text>
          <Text style={styles.emptySub}>
            {t(
              'Try clearing the search or choosing "All" categories.',
              'தேடலை மாற்றி அல்லது "அனைத்தும்" வகையைத் தேர்ந்தெடுக்கவும்.'
            )}
          </Text>
        </View>
      ) : (
        <View style={[styles.cardsGrid, isWide && styles.cardsGridWide]}>
          {rhymes.map((item, idx) => {
            const pal = CARD_PALETTES[idx % CARD_PALETTES.length];
            const thumb = getThumbUrl(item);
            return (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                onPress={() => {
                  setRewardMsg(null);
                  resetPlaybackTracking(item.duration_seconds || 0);
                  setSelectedRhymeId(item.id);
                }}
                style={[
                  styles.rhymeCard,
                  isWide && styles.rhymeCardWide,
                  { backgroundColor: pal.bg, borderColor: pal.border },
                ]}
              >
                <Image
                  source={{ uri: thumb }}
                  style={styles.cardThumb}
                  resizeMode="cover"
                  onError={() => setBrokenThumbs((prev) => ({ ...prev, [item.id]: true }))}
                />
                <View style={styles.cardInfo}>
                  <Text style={styles.cardTitle} numberOfLines={2}>
                    {displayTitle(item)}
                  </Text>
                  <View style={styles.cardMetaRow}>
                    <Text style={styles.cardMetaTxt}>
                      {t(`Class ${item.class_min}–${item.class_max}`, `வகுப்பு ${item.class_min}–${item.class_max}`)}
                    </Text>
                    <Text style={styles.cardMetaTxt}>⏱ {fmtTime(item.duration_seconds)}</Text>
                    {item.listened_completed ? (
                      <Text style={styles.doneTag}>✓</Text>
                    ) : null}
                  </View>
                </View>
                <View style={styles.playCircleBtn}>
                  <Text style={styles.playCircleIcon}>▶</Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    width: '100%',
    gap: 10,
  },
  heroHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(255,255,255,0.92)',
    borderRadius: radii.xl,
    borderWidth: 2,
    borderColor: '#BBF7D0',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  heroTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: '#14532D',
  },
  heroSub: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#15803D',
  },
  progressBadge: {
    backgroundColor: '#DCFCE7',
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: '#16A34A',
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  progressBadgeTxt: {
    fontSize: 12.5,
    fontWeight: '900',
    color: '#14532D',
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  searchIcon: { fontSize: 14 },
  searchInput: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '700',
    color: '#0F172A',
    paddingVertical: 3,
  },
  clearSearchTxt: {
    fontSize: 14,
    fontWeight: '900',
    color: '#64748B',
    paddingHorizontal: 4,
  },
  catRow: {
    gap: 8,
    paddingVertical: 2,
  },
  catPill: {
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  catPillActive: {
    backgroundColor: '#15803D',
    borderColor: '#14532D',
  },
  catPillTxt: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#1E293B',
  },
  catPillTxtActive: {
    color: '#FFFFFF',
  },
  loaderBox: { paddingVertical: 36, alignItems: 'center' },
  emptyCard: {
    backgroundColor: '#FFFBEB',
    borderRadius: radii.xl,
    borderWidth: 2,
    borderColor: '#FDE68A',
    padding: 20,
    alignItems: 'center',
    gap: 4,
  },
  emptyTitle: { fontSize: 16, fontWeight: '900', color: '#92400E' },
  emptySub: { fontSize: 13, fontWeight: '700', color: '#78350F', textAlign: 'center' },
  cardsGrid: {
    width: '100%',
    gap: 10,
  },
  cardsGridWide: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  rhymeCard: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 18,
    borderWidth: 2,
    padding: 8,
  },
  rhymeCardWide: {
    width: '49%',
  },
  cardThumb: {
    width: 104,
    height: 62,
    borderRadius: 12,
    backgroundColor: '#E2E8F0',
  },
  cardInfo: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  cardTitle: {
    fontSize: 14,
    fontWeight: '900',
    color: '#0F172A',
    lineHeight: 18,
  },
  cardMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  cardMetaTxt: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#475569',
  },
  doneTag: {
    backgroundColor: '#16A34A',
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '900',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 999,
    overflow: 'hidden',
  },
  playCircleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#16A34A',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  playCircleIcon: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '900',
    marginLeft: 2,
  },
  playerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    flexWrap: 'wrap',
  },
  backPill: {
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: '#16A34A',
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  backPillTxt: { fontSize: 13, fontWeight: '900', color: '#14532D' },
  durationTopPill: {
    backgroundColor: '#DCFCE7',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  durationTopTxt: { fontSize: 12, fontWeight: '800', color: '#14532D' },
  greenTitlePill: {
    alignSelf: 'center',
    backgroundColor: '#15803D',
    borderRadius: 999,
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  greenTitleTxt: {
    color: '#FFFFFF',
    fontSize: 15.5,
    fontWeight: '900',
    textAlign: 'center',
  },
  rewardBanner: {
    backgroundColor: '#FEF08A',
    borderRadius: 14,
    borderWidth: 2,
    borderColor: '#EAB308',
    padding: 10,
    alignItems: 'center',
  },
  rewardBannerTxt: { fontSize: 13.5, fontWeight: '900', color: '#713F12', textAlign: 'center' },
  missingVideoBox: {
    backgroundColor: '#FFFBEB',
    borderRadius: 16,
    borderWidth: 2,
    borderColor: '#FDE68A',
    padding: 20,
    alignItems: 'center',
  },
  missingVideoTxt: { fontSize: 13.5, fontWeight: '800', color: '#92400E', textAlign: 'center' },
  actionChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    justifyContent: 'center',
  },
  secondaryActionBtn: {
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  favBtnActive: {
    backgroundColor: '#FFF1F2',
    borderColor: '#FB7185',
  },
  secondaryActionTxt: { fontSize: 13, fontWeight: '800', color: '#1E293B' },
  completeStatusPill: {
    backgroundColor: '#E2E8F0',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  completedDoneBtn: {
    backgroundColor: '#16A34A',
  },
  completeStatusTxt: { fontSize: 13, fontWeight: '900', color: '#0F172A' },
  watchNoticeBanner: {
    backgroundColor: '#FEF3C7',
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#F59E0B',
    padding: 10,
  },
  watchNoticeTxt: { fontSize: 12.5, fontWeight: '800', color: '#92400E', textAlign: 'center' },
  catWrapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingVertical: 2 },
  lyricsCard: {
    backgroundColor: '#FEF9C3',
    borderRadius: 16,
    borderWidth: 2,
    borderColor: '#FDE047',
    padding: 14,
    gap: 6,
  },
  lyricsHeading: { fontSize: 14, fontWeight: '900', color: '#713F12', textAlign: 'center' },
  lyricLine: { fontSize: 14, fontWeight: '700', color: '#334155', textAlign: 'center', paddingVertical: 2 },
  lyricLineActive: {
    color: '#14532D',
    fontWeight: '900',
    backgroundColor: '#FEF08A',
    borderRadius: 8,
  },
  aboutCard: {
    backgroundColor: 'rgba(255,255,255,0.92)',
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: '#BBF7D0',
    padding: 12,
    gap: 4,
  },
  aboutTitle: { fontSize: 13.5, fontWeight: '900', color: '#14532D' },
  aboutBody: { fontSize: 13, fontWeight: '700', color: '#334155', lineHeight: 19 },
  navNextRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
  },
  prevNextBtn: {
    flex: 1,
    maxWidth: '49%',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  prevNextTxt: { fontSize: 12.5, fontWeight: '800', color: '#14532D' },
});
