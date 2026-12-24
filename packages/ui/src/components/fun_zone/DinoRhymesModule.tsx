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
import forestBannerBg from '../../assets/funzone-forest-banner.webp';
import { getRhymeStageUri } from './FunZoneArtAssets';
import { FunZoneMascot, svgToDataUri } from './FunZoneShared';
import { extractYoutubeIdClient, YouTubeEmbedPlayer } from './YouTubeEmbedPlayer';

const RHYMES_WOOD_PLAQUE_URI = svgToDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" width="520" height="128" viewBox="0 0 520 128">
  <defs>
    <linearGradient id="rwWood" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#C97D38"/>
      <stop offset="50%" stop-color="#9A5924"/>
      <stop offset="100%" stop-color="#763F14"/>
    </linearGradient>
  </defs>
  <ellipse cx="44" cy="22" rx="28" ry="12" transform="rotate(-22 44 22)" fill="#22C55E" stroke="#14532D" stroke-width="2"/>
  <ellipse cx="476" cy="22" rx="28" ry="12" transform="rotate(22 476 22)" fill="#22C55E" stroke="#14532D" stroke-width="2"/>
  <rect x="20" y="18" width="480" height="96" rx="24" fill="#451A03" opacity="0.32"/>
  <rect x="18" y="12" width="484" height="94" rx="24" fill="url(#rwWood)" stroke="#582C0B" stroke-width="4.5"/>
  <rect x="28" y="20" width="464" height="78" rx="18" fill="none" stroke="#DF9F5E" stroke-width="2" opacity="0.65"/>
  <circle cx="38" cy="59" r="5" fill="#FACC15" stroke="#854D0E" stroke-width="2"/>
  <circle cx="482" cy="59" r="5" fill="#FACC15" stroke="#854D0E" stroke-width="2"/>
</svg>
`);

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
  { key: 'all', icon: '🎵', en: 'All Rhymes', ta: 'அனைத்து பாடல்கள்' },
  { key: 'alphabet', icon: '🔤', en: 'Alphabet Rhymes', ta: 'எழுத்துப் பாடல்கள்' },
  { key: 'numbers', icon: '🔢', en: 'Number Rhymes', ta: 'எண் பாடல்கள்' },
  { key: 'animals', icon: '🐾', en: 'Animal Rhymes', ta: 'விலங்குப் பாடல்கள்' },
  { key: 'action', icon: '🕺', en: 'Action Songs', ta: 'செயல்பாட்டுப் பாடல்கள்' },
  { key: 'educational', icon: '⭐', en: 'Educational', ta: 'கல்விப் பாடல்கள்' },
  { key: 'tamil', icon: '🪷', en: 'Traditional Tamil', ta: 'பாரம்பரிய தமிழ்' },
];

const CARD_PALETTES = [
  { bg: '#FEF9C3', border: '#FDE047' },
  { bg: '#FCE7F3', border: '#F9A8D4' },
  { bg: '#E0F2FE', border: '#7DD3FC' },
  { bg: '#DCFCE7', border: '#86EFAC' },
  { bg: '#F3E8FF', border: '#D8B4FE' },
];

const rhymesCache = new Map<string, RhymeItem[]>();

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

  const isWide = width >= 760;
  const isTightPhone = width < 360;
  const activeLang: 'en' | 'ta' = isTamil ? 'ta' : 'en';

  const [category, setCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const initialCacheKey = `${activeLang}:all:`;
  const [rhymes, setRhymes] = useState<RhymeItem[]>(() => rhymesCache.get(initialCacheKey) ?? []);
  const [selectedRhymeId, setSelectedRhymeId] = useState<number | null>(null);

  useRegisterBackStep(
    selectedRhymeId !== null,
    `rhyme-player-${selectedRhymeId ?? 'none'}`,
    () => setSelectedRhymeId(null),
  );
  const [loading, setLoading] = useState<boolean>(() => !rhymesCache.has(initialCacheKey));
  const [listError, setListError] = useState<string | null>(null);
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
    const trimmedQ = searchQuery.trim();
    const cacheKey = `${activeLang}:${category}:${trimmedQ.toLowerCase()}`;
    const cached = rhymesCache.get(cacheKey);
    if (cached) {
      setRhymes(cached);
      setLoading(false);
    } else {
      setLoading(true);
    }
    setListError(null);
    try {
      const params = new URLSearchParams();
      params.set('language', activeLang);
      if (category !== 'all') params.set('category', category);
      if (trimmedQ) params.set('q', trimmedQ);
      const res = await fetch(`${apiUrl}/student/fun-zone/rhymes?${params.toString()}`, {
        headers: { Authorization: `Bearer ${sessionToken}` },
      });
      if (res.status === 401) {
        handleUnauthorized();
        return;
      }
      if (!res.ok) {
        if (!cached) {
          setListError(
            t('Could not load rhymes right now. Please tap Retry.', 'பாடல்களை ஏற்ற முடியவில்லை. மீண்டும் முயற்சிக்கவும்.')
          );
        }
        return;
      }
      const body = await res.json();
      const list = (body.rhymes || []) as RhymeItem[];
      rhymesCache.set(cacheKey, list);
      setRhymes(list);
    } catch {
      if (!cached) {
        setListError(
          t('Network error while loading rhymes. Please tap Retry.', 'இணைய பிழை. மீண்டும் முயற்சிக்கவும்.')
        );
      }
    } finally {
      setLoading(false);
    }
  }, [apiUrl, activeLang, category, searchQuery, sessionToken, handleUnauthorized, t]);

  useEffect(() => {
    setSelectedRhymeId(null);
    setRewardMsg(null);
  }, [activeLang]);

  useEffect(() => {
    const delay = searchQuery.trim() ? 160 : 0;
    const timer = setTimeout(() => {
      void loadRhymes();
    }, delay);
    return () => clearTimeout(timer);
  }, [category, searchQuery, activeLang, loadRhymes]);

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

  const displayRhymeDescription = (r: RhymeItem) => {
    if (r.description && r.description.trim()) return r.description;
    return activeLang === 'ta'
      ? `${r.tamil_title || r.title} — பாடி மகிழலாம்!`
      : `Sing along and enjoy "${r.title}"!`;
  };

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
  const gridPairs = RHYME_CATEGORIES.slice(0, 6);
  const tamilCat = RHYME_CATEGORIES[6];

  return (
    <View style={styles.root}>
      {/* Lush Jungle Forest Banner + Headphone Dino + Large Wooden Rhymes Board */}
      <View style={styles.forestStage}>
        <Image source={forestBannerBg} style={styles.forestBgImg} resizeMode="cover" />
        <View style={[styles.heroTopRow, isTightPhone && styles.heroTopRowTight]}>
          <View style={styles.mascotWrap}>
            <FunZoneMascot activity="music" size={isWide ? 112 : isTightPhone ? 80 : 96} />
          </View>
          <View style={styles.heroBoardCol}>
            <View style={[styles.rhymesWoodWrap, isWide && styles.rhymesWoodWrapWide]}>
              <Image
                source={{ uri: RHYMES_WOOD_PLAQUE_URI }}
                style={styles.forestBgImg}
                resizeMode="stretch"
              />
              <View style={styles.rhymesWoodInner}>
                <Text style={[styles.rhymesWoodTitle, isWide && styles.rhymesWoodTitleWide]}>
                  🎵 {t('Rhymes', 'பாடல்கள்')}
                </Text>
              </View>
            </View>
            <View style={styles.rhymesSubCapsule}>
              <Text style={styles.rhymesSubTxt}>
                {t('Sing • Listen • Learn • Enjoy', 'பாடு • கேள் • கற்று மகிழ்')}
              </Text>
            </View>
          </View>
        </View>
      </View>

      {/* Search Bar */}
      <View style={styles.searchWrap}>
        <Text style={styles.searchIcon}>🔍</Text>
        <TextInput
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder={t('Search rhymes by title or topic...', 'பாடல் தலைப்பு அல்லது கருப்பொருளைத் தேடுங்கள்...')}
          placeholderTextColor="#64748B"
          style={styles.searchInput}
        />
        {searchQuery ? (
          <Pressable accessibilityRole="button" onPress={() => setSearchQuery('')}>
            <Text style={styles.clearSearchTxt}>✕</Text>
          </Pressable>
        ) : null}
      </View>

      {/* Strict 2-Column Category Grid (3 rows x 2) + Full-Width Row 4 Traditional Tamil */}
      <View style={styles.catGridSection}>
        <View style={styles.catTwoColGrid}>
          {gridPairs.map((c) => {
            const active = category === c.key;
            return (
              <Pressable
                key={c.key}
                accessibilityRole="button"
                onPress={() => setCategory(c.key)}
                style={({ pressed }) => [
                  styles.catGridBtn,
                  active && styles.catGridBtnActive,
                  pressed && { opacity: 0.9 },
                ]}
              >
                <Text style={styles.catGridIcon}>{c.icon}</Text>
                <Text style={[styles.catGridTxt, active && styles.catGridTxtActive]}>
                  {t(c.en, c.ta)}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Pressable
          accessibilityRole="button"
          onPress={() => setCategory(tamilCat.key)}
          style={({ pressed }) => [
            styles.catFullWidthBtn,
            category === tamilCat.key && styles.catGridBtnActive,
            pressed && { opacity: 0.9 },
          ]}
        >
          <Text style={styles.catGridIcon}>{tamilCat.icon}</Text>
          <Text style={[styles.catGridTxt, category === tamilCat.key && styles.catGridTxtActive]}>
            {t(tamilCat.en, tamilCat.ta)}
          </Text>
        </Pressable>
      </View>

      {listError ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>⚠️ {listError}</Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => void loadRhymes()}
            style={styles.retryBtn}
          >
            <Text style={styles.retryBtnTxt}>🔄 {t('Retry', 'மீண்டும் முயற்சி')}</Text>
          </Pressable>
        </View>
      ) : loading && rhymes.length === 0 ? (
        <View style={styles.loaderBox}>
          <ActivityIndicator size="large" color="#16A34A" />
        </View>
      ) : rhymes.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>🎵 {t('No rhymes found', 'பாடல்கள் எதுவும் கிடைக்கவில்லை')}</Text>
          <Text style={styles.emptySub}>
            {t(
              'Try clearing the search or choosing "All Rhymes".',
              'தேடலை மாற்றி அல்லது "அனைத்து பாடல்கள்" என்பதைத் தேர்ந்தடுக்கவும்.'
            )}
          </Text>
        </View>
      ) : (
        <View style={styles.cardsStack}>
          {rhymes.map((item, idx) => {
            const pal = CARD_PALETTES[idx % CARD_PALETTES.length];
            const thumb = getThumbUrl(item);
            const isDone = Boolean(item.listened_completed || item.sing_along_completed);
            const openThisRhyme = () => {
              setRewardMsg(null);
              resetPlaybackTracking(item.duration_seconds || 0);
              setSelectedRhymeId(item.id);
            };
            return (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                onPress={openThisRhyme}
                style={({ pressed }) => [
                  styles.rhymeCard,
                  { backgroundColor: pal.bg, borderColor: pal.border },
                  pressed && styles.cardPressed,
                ]}
              >
                <View style={[styles.thumbFrame, isWide && styles.thumbFrameWide, isTightPhone && styles.thumbFrameTight]}>
                  <Image
                    source={{ uri: thumb }}
                    style={styles.cardThumb}
                    resizeMode="cover"
                    onError={() => setBrokenThumbs((prev) => ({ ...prev, [item.id]: true }))}
                  />
                  <View style={styles.thumbPlayBadge}>
                    <Text style={styles.thumbPlayIcon}>▶</Text>
                  </View>
                </View>

                <View style={styles.cardInfo}>
                  <Text style={[styles.cardTitle, isWide && styles.cardTitleWide]}>
                    {displayTitle(item)}
                  </Text>
                  <Text style={styles.cardDesc}>
                    {displayRhymeDescription(item)}
                  </Text>
                  <View style={styles.cardMetaRow}>
                    <Text style={styles.cardMetaTxt}>
                      📖 {t(`Class ${item.class_min} – ${item.class_max}`, `வகுப்பு ${item.class_min}–${item.class_max}`)}
                    </Text>
                    <Text style={styles.cardMetaTxt}>|</Text>
                    <Text style={styles.cardMetaTxt}>🕒 {fmtTime(item.duration_seconds)}</Text>
                    {isDone ? (
                      <Text style={styles.doneTag}>✓</Text>
                    ) : null}
                  </View>
                </View>

                <Pressable
                  accessibilityRole="button"
                  onPress={openThisRhyme}
                  style={[styles.ctaPillBtn, styles.ctaStart]}
                >
                  <Text style={styles.ctaPillTxt}>
                    ▶ {t('Start', 'தொடங்கு')}
                  </Text>
                </Pressable>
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
    maxWidth: 640,
    alignSelf: 'center',
    gap: 11,
    paddingBottom: 24,
  },
  forestStage: {
    position: 'relative',
    width: '100%',
    borderRadius: 22,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: '#4ADE80',
    paddingHorizontal: 10,
    paddingTop: 10,
    paddingBottom: 14,
    minHeight: 122,
    justifyContent: 'center',
    backgroundColor: '#DCFCE7',
  },
  forestBgImg: { position: 'absolute', inset: 0, width: '100%', height: '100%' },
  heroTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, zIndex: 2 },
  heroTopRowTight: { gap: 4 },
  mascotWrap: { alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  heroBoardCol: { flex: 1, minWidth: 0, alignItems: 'center', justifyContent: 'center', gap: 4 },
  rhymesWoodWrap: {
    position: 'relative',
    width: '100%',
    minHeight: 72,
    paddingHorizontal: 18,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rhymesWoodWrapWide: {
    minHeight: 86,
  },
  rhymesWoodInner: {
    zIndex: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rhymesWoodTitle: {
    fontSize: 27,
    fontWeight: '900',
    color: '#FDE047',
    textShadowColor: '#451A03',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 3,
    textAlign: 'center',
  },
  rhymesWoodTitleWide: {
    fontSize: 32,
  },
  rhymesSubCapsule: {
    backgroundColor: '#FEF9C3',
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: '#CA8A04',
    paddingHorizontal: 14,
    paddingVertical: 4,
    marginTop: -6,
    zIndex: 3,
  },
  rhymesSubTxt: {
    fontSize: 12,
    fontWeight: '900',
    color: '#713F12',
    textAlign: 'center',
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: '#BBF7D0',
    paddingHorizontal: 14,
    paddingVertical: 7,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 5,
    elevation: 2,
  },
  searchIcon: { fontSize: 15 },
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
  catGridSection: {
    width: '100%',
    gap: 8,
  },
  catTwoColGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 8,
  },
  catGridBtn: {
    width: '48.8%',
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    borderWidth: 2,
    borderColor: '#86EFAC',
    paddingHorizontal: 10,
    paddingVertical: 6,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  catFullWidthBtn: {
    width: '100%',
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    borderWidth: 2,
    borderColor: '#86EFAC',
    paddingHorizontal: 14,
    paddingVertical: 6,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  catGridBtnActive: {
    backgroundColor: '#16A34A',
    borderColor: '#15803D',
  },
  catGridIcon: { fontSize: 18, flexShrink: 0 },
  catGridTxt: {
    fontSize: 13,
    fontWeight: '900',
    color: '#1E293B',
    textAlign: 'center',
    flexShrink: 1,
  },
  catGridTxtActive: { color: '#FFFFFF' },
  loaderBox: { paddingVertical: 36, alignItems: 'center' },
  emptyCard: {
    backgroundColor: '#FFFBEB',
    borderRadius: radii.xl,
    borderWidth: 2,
    borderColor: '#FDE68A',
    padding: 20,
    alignItems: 'center',
    gap: 8,
  },
  emptyTitle: { fontSize: 15.5, fontWeight: '900', color: '#92400E', textAlign: 'center' },
  emptySub: { fontSize: 13, fontWeight: '700', color: '#78350F', textAlign: 'center' },
  retryBtn: {
    backgroundColor: '#16A34A',
    borderRadius: 999,
    paddingHorizontal: 18,
    paddingVertical: 8,
  },
  retryBtnTxt: { color: '#FFFFFF', fontSize: 13, fontWeight: '900' },
  cardsStack: {
    width: '100%',
    gap: 11,
  },
  rhymeCard: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 20,
    borderWidth: 2.5,
    padding: 9,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 3,
  },
  cardPressed: { opacity: 0.94, transform: [{ scale: 0.992 }] },
  thumbFrame: {
    position: 'relative',
    width: 108,
    height: 82,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    padding: 3,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    overflow: 'hidden',
    flexShrink: 0,
  },
  thumbFrameWide: { width: 138, height: 96, borderRadius: 18 },
  thumbFrameTight: { width: 88, height: 68 },
  thumbPlayBadge: {
    position: 'absolute',
    left: 6,
    bottom: 6,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(15, 23, 42, 0.78)',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbPlayIcon: {
    color: '#FFFFFF',
    fontSize: 9.5,
    fontWeight: '900',
    marginLeft: 1,
  },
  cardThumb: {
    width: '100%',
    height: '100%',
    borderRadius: 11,
    backgroundColor: '#E2E8F0',
  },
  cardInfo: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  cardTitle: {
    fontSize: 14.5,
    fontWeight: '900',
    color: '#1E1B4B',
    lineHeight: 18,
  },
  cardTitleWide: { fontSize: 17, lineHeight: 21 },
  cardDesc: {
    fontSize: 12,
    fontWeight: '600',
    color: '#334155',
    lineHeight: 16,
  },
  cardMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 5,
    marginTop: 2,
  },
  ctaPillBtn: {
    borderRadius: 999,
    paddingHorizontal: 13,
    paddingVertical: 9,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    borderWidth: 1.5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.14,
    shadowRadius: 4,
    elevation: 2,
  },
  ctaStart: { backgroundColor: '#16A34A', borderColor: '#22C55E' },
  ctaReadAgain: { backgroundColor: '#9333EA', borderColor: '#A855F7' },
  ctaPillTxt: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '900' },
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
