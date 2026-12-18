import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useResponsive } from '../../hooks/useResponsive';
import { useLanguage } from '../../theme/LanguageContext';
import { useStudentAuth } from '../../theme/StudentAuthContext';
import { radii } from '../../theme/tokens';
import { getRhymeStageUri } from './FunZoneArtAssets';
import { FunZoneMascot, WoodenTitleBoard } from './FunZoneShared';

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
  illustration_key: string;
  illustration_image_url?: string | null;
  audio_url?: string | null;
  video_url?: string | null;
  has_vocal_track: boolean;
  duration_seconds: number;
  lyrics_timed_json: TimedLyricLine[];
  listened_completed: boolean;
  sing_along_completed: boolean;
  play_count: number;
}

const RHYME_CATEGORIES: { key: string; icon: string; en: string; ta: string }[] = [
  { key: 'all', icon: '🎶', en: 'All', ta: 'அனைத்தும்' },
  { key: 'alphabet', icon: '🔤', en: 'Alphabet', ta: 'எழுத்துக்கள்' },
  { key: 'numbers', icon: '🔢', en: 'Numbers', ta: 'எண்கள்' },
  { key: 'colours', icon: '🎨', en: 'Colours', ta: 'வண்ணங்கள்' },
  { key: 'animals', icon: '🦁', en: 'Animals', ta: 'விலங்குகள்' },
  { key: 'nature', icon: '🌿', en: 'Nature', ta: 'இயற்கை' },
  { key: 'habits', icon: '💖', en: 'Good Habits', ta: 'நல்ல பழக்கங்கள்' },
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

  const isDesktop = width >= 980;
  const isCompact = width < 680;

  const [rhymeLang, setRhymeLang] = useState<'en' | 'ta'>(isTamil ? 'ta' : 'en');
  const [category, setCategory] = useState<string>('all');
  const [rhymes, setRhymes] = useState<RhymeItem[]>([]);
  const [activeIdx, setActiveIdx] = useState<number>(0);
  const [loading, setLoading] = useState(false);

  const [singAlong, setSingAlong] = useState(true);
  const [loopEnabled, setLoopEnabled] = useState(false);
  const [volume, setVolume] = useState(0.85);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentSec, setCurrentSec] = useState(0);
  const [durationSec, setDurationSec] = useState(28);
  const [rewardMsg, setRewardMsg] = useState<string | null>(null);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [videoFailed, setVideoFailed] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const videoElRef = useRef<HTMLVideoElement | null>(null);
  const stageHostRef = useRef<any>(null);
  const bounceAnim = useRef(new Animated.Value(0)).current;
  const recordedFinishRef = useRef<Set<number>>(new Set());

  const stopAudio = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    if (videoElRef.current) {
      videoElRef.current.pause();
      videoElRef.current.currentTime = 0;
    }
    setIsPlaying(false);
    setCurrentSec(0);
  }, []);

  // Stop audio strictly when user leaves Dino Rhymes
  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.src = '';
        audioRef.current = null;
      }
      if (videoElRef.current) {
        videoElRef.current.pause();
      }
    };
  }, []);

  useEffect(() => {
    setRhymeLang(isTamil ? 'ta' : 'en');
  }, [isTamil]);

  const loadRhymes = useCallback(async () => {
    if (!sessionToken) return;
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (category !== 'all') params.set('category', category);
      params.set('language', rhymeLang);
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
        setActiveIdx(0);
      }
    } finally {
      setLoading(false);
    }
  }, [apiUrl, category, rhymeLang, sessionToken, handleUnauthorized]);

  useEffect(() => {
    stopAudio();
    void loadRhymes();
  }, [loadRhymes, stopAudio]);

  const activeRhyme = rhymes[activeIdx] || null;
  const hasPlayableRhymeVideo = Boolean(
    activeRhyme?.video_url &&
      !String(activeRhyme.video_url).includes('/media/rhyme_cartoon/') &&
      !String(activeRhyme.video_url).includes('/media/cartoon/') &&
      !videoFailed &&
      Platform.OS === 'web'
  );
  const useSeparateVocalTrack = Boolean(
    activeRhyme?.has_vocal_track &&
      activeRhyme.audio_url &&
      hasPlayableRhymeVideo
  );

  useEffect(() => {
    if (activeRhyme) {
      setDurationSec(activeRhyme.duration_seconds || 26);
      setCurrentSec(0);
      setAudioError(null);
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      if (videoElRef.current) {
        videoElRef.current.pause();
        videoElRef.current.currentTime = 0;
      }
      setIsPlaying(false);
    }
  }, [activeRhyme?.id]);

  useEffect(() => {
    if (!isPlaying) {
      bounceAnim.setValue(0);
      return;
    }
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(bounceAnim, { toValue: 1, duration: 480, useNativeDriver: false }),
        Animated.timing(bounceAnim, { toValue: 0, duration: 480, useNativeDriver: false }),
      ])
    );
    anim.start();
    return () => anim.stop();
  }, [isPlaying, bounceAnim]);

  const markCompleted = useCallback(
    async (rhymeObj: RhymeItem) => {
      if (!sessionToken || recordedFinishRef.current.has(rhymeObj.id)) return;
      recordedFinishRef.current.add(rhymeObj.id);
      const res = await fetch(`${apiUrl}/student/fun-zone/rhymes/${rhymeObj.id}/progress`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${sessionToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          listened_completed: true,
          sing_along_completed: singAlong,
        }),
      });
      if (res.ok) {
        const body = await res.json();
        setRewardMsg(body.message);
        setRhymes((prev) =>
          prev.map((r) =>
            r.id === rhymeObj.id
              ? { ...r, listened_completed: true, sing_along_completed: r.sing_along_completed || singAlong }
              : r
          )
        );
        if (body.xp_earned > 0) {
          await refreshProfile(apiUrl);
          onCoinsChanged?.();
        }
      }
    },
    [apiUrl, sessionToken, singAlong, refreshProfile, onCoinsChanged]
  );

  const ensureAudioElement = useCallback((): HTMLAudioElement | null => {
    if (Platform.OS !== 'web' || !activeRhyme?.audio_url) return null;
    if (audioRef.current) return audioRef.current;

    const fullSrc = activeRhyme.audio_url.startsWith('http')
      ? activeRhyme.audio_url
      : `${apiUrl}${activeRhyme.audio_url}`;
    const audio = new window.Audio(fullSrc);
    audio.volume = volume;
    audio.loop = loopEnabled;
    audio.ontimeupdate = () => {
      setCurrentSec(audio.currentTime);
      if (audio.duration && !Number.isNaN(audio.duration)) {
        setDurationSec(audio.duration);
      }
    };
    audio.onended = () => {
      setIsPlaying(false);
      void markCompleted(activeRhyme);
    };
    audio.onerror = () => {
      setIsPlaying(false);
      setAudioError(
        t(
          'Audio stream failed to load cleanly. Enjoy Read Along lyrics or ask Admin to re-upload audio.',
          'இசைக் கோப்பு இயக்க முடியவில்லை. பாடல் வரிகளை வாசித்து மகிழுங்கள்.'
        )
      );
    };
    audioRef.current = audio;
    return audio;
  }, [activeRhyme, apiUrl, loopEnabled, volume, markCompleted, t]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = volume;
      audioRef.current.loop = loopEnabled;
    }
    if (videoElRef.current) {
      videoElRef.current.volume = volume;
      videoElRef.current.loop = loopEnabled;
    }
  }, [volume, loopEnabled]);

  const handleTogglePlay = async () => {
    if (!activeRhyme) return;
    if (useSeparateVocalTrack) {
      const audio = ensureAudioElement();
      const v = videoElRef.current;
      if (v) {
        v.muted = true;
        v.loop = loopEnabled;
      }
      if (isPlaying) {
        audio?.pause();
        v?.pause();
        setIsPlaying(false);
      } else {
        if (v) void v.play().catch(() => {});
        if (audio) await audio.play().catch(() => {});
        setIsPlaying(true);
      }
      return;
    }
    if (hasPlayableRhymeVideo && videoElRef.current) {
      const v = videoElRef.current;
      v.muted = false;
      v.volume = volume;
      v.loop = loopEnabled;
      if (isPlaying) {
        v.pause();
        setIsPlaying(false);
      } else {
        await v.play().catch(() => {});
        setIsPlaying(true);
      }
      return;
    }
    const audio = ensureAudioElement();
    if (!audio) return;
    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
    } else {
      try {
        await audio.play();
        setIsPlaying(true);
      } catch {
        setAudioError(t('Tap Play again to start audio playback.', 'இசையைத் தொடங்க மீண்டும் அழுத்தவும்.'));
      }
    }
  };

  const handleReplay = async () => {
    if (useSeparateVocalTrack) {
      const audio = ensureAudioElement();
      const v = videoElRef.current;
      setCurrentSec(0);
      if (v) {
        v.muted = true;
        v.currentTime = 0;
        void v.play().catch(() => {});
      }
      if (audio) {
        audio.currentTime = 0;
        await audio.play().catch(() => {});
      }
      setIsPlaying(true);
      return;
    }
    if (activeRhyme?.video_url && videoElRef.current) {
      const v = videoElRef.current;
      v.muted = false;
      v.currentTime = 0;
      setCurrentSec(0);
      await v.play().catch(() => {});
      setIsPlaying(true);
      return;
    }
    const audio = ensureAudioElement();
    if (!audio) return;
    audio.currentTime = 0;
    setCurrentSec(0);
    await audio.play().catch(() => {});
    setIsPlaying(true);
  };

  const handleSeek = (nextTime: number) => {
    setCurrentSec(nextTime);
    if (useSeparateVocalTrack) {
      if (audioRef.current) audioRef.current.currentTime = nextTime;
      if (videoElRef.current) videoElRef.current.currentTime = nextTime;
      return;
    }
    if (activeRhyme?.video_url && videoElRef.current) {
      videoElRef.current.currentTime = nextTime;
      return;
    }
    if (audioRef.current) {
      audioRef.current.currentTime = nextTime;
    }
  };

  const activeLineIdx = useMemo(() => {
    if (!activeRhyme?.lyrics_timed_json?.length) return -1;
    const lines = activeRhyme.lyrics_timed_json;
    const found = lines.findIndex((ln) => currentSec >= ln.start_sec && currentSec < ln.end_sec);
    if (found >= 0) return found;
    return currentSec > 0 ? lines.length - 1 : 0;
  }, [activeRhyme, currentSec]);

  return (
    <View style={styles.root}>
      {/* WOODEN HEADER BOARD + MUSICAL LEO */}
      <View style={[styles.heroRow, !isDesktop && styles.heroCol]}>
        <FunZoneMascot activity="music" size={isCompact ? 76 : 98} />
        <View style={styles.heroCenter}>
          <WoodenTitleBoard title={t('Dino Rhymes ♪', 'டைனோ பாடல்கள் ♪')} compact={isCompact} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.catBar}>
            {RHYME_CATEGORIES.map((c) => {
              const active = category === c.key;
              return (
                <Pressable
                  key={c.key}
                  accessibilityRole="button"
                  onPress={() => setCategory(c.key)}
                  style={[styles.catPill, active && styles.catPillActive]}
                >
                  <Text style={styles.catIcon}>{c.icon}</Text>
                  <Text style={[styles.catTxt, active && styles.catTxtActive]}>{t(c.en, c.ta)}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      </View>

      {rewardMsg ? (
        <View style={styles.rewardBanner}>
          <Text style={styles.rewardTxt}>🎵 {rewardMsg}</Text>
        </View>
      ) : null}

      {/* HONEST VOCAL STATUS BANNER (PER SECTION 4 & HONEST MEDIA DISCLOSURE) */}
      {activeRhyme ? (
        <View style={activeRhyme.has_vocal_track ? styles.vocalOkBanner : styles.melodyFallbackBanner}>
          <Text style={activeRhyme.has_vocal_track ? styles.vocalOkTxt : styles.melodyFallbackTxt}>
            {activeRhyme.has_vocal_track
              ? t('🎤 Playing Admin-uploaded singing vocal track + cartoon video with synchronized lyrics.', '🎤 பாடகர் குரல் + கார்ட்டூன் வீடியோ மற்றும் வரிகள் ஒலிக்கின்றன.')
              : t(
                  '🎬 Animated Cartoon Video + Instrumental Melody + Synced Lyrics (Pre-bundled human singing vocals not included; Admin can upload licensed sung vocal MP3/MP4 in Admin Fun Zone).',
                  '🎬 அனிமேஷன் கார்ட்டூன் வீடியோ + இசை மெட்டு + வரிகள் (மனிதப் பாடகர் குரல் இணைக்கப்படவில்லை; நிர்வாகி பதிவேற்றலாம்).'
                )}
          </Text>
        </View>
      ) : null}

      {audioError ? (
        <View style={styles.errBanner}>
          <Text style={styles.errTxt}>⚠️ {audioError}</Text>
        </View>
      ) : null}

      {/* 3-COLUMN PLAYER STAGE MATCHING REFERENCE 4 */}
      <View style={[styles.stageRow, !isDesktop && styles.stageCol]}>
        {/* LEFT RHYME COLLECTION + ENGLISH/TAMIL SWITCH */}
        <View style={[styles.leftListCard, !isDesktop && styles.fullWidth]}>
          <View style={styles.langToggleSeg}>
            <Pressable
              accessibilityRole="button"
              onPress={() => setRhymeLang('en')}
              style={[styles.langBtn, rhymeLang === 'en' && styles.langBtnActive]}
            >
              <Text style={[styles.langTxt, rhymeLang === 'en' && styles.langTxtActive]}>
                ▶ {t('English Rhymes', 'ஆங்கில பாடல்கள்')}
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setVideoFailed(false);
                setRhymeLang('ta');
              }}
              style={[styles.langBtn, rhymeLang === 'ta' && styles.langBtnActive]}
            >
              <Text style={[styles.langTxt, rhymeLang === 'ta' && styles.langTxtActive]}>
                {t('Tamil', 'தமிழ்')}
              </Text>
            </Pressable>
          </View>

          {loading ? <ActivityIndicator size="small" color="#16A34A" /> : null}
          <ScrollView
            horizontal={!isDesktop}
            showsHorizontalScrollIndicator={false}
            style={isDesktop ? { maxHeight: 330 } : undefined}
            contentContainerStyle={{ gap: 8 }}
          >
            {rhymes.map((rh, idx) => {
              const active = idx === activeIdx;
              return (
                <Pressable
                  key={rh.id}
                  accessibilityRole="button"
                  onPress={() => {
                    setVideoFailed(false);
                    setActiveIdx(idx);
                  }}
                  style={[
                    styles.rhymeRow,
                    !isDesktop && { width: 176, flexShrink: 0 },
                    active && styles.rhymeRowActive,
                  ]}
                >
                  <Image
                    source={{
                      uri: rh.illustration_image_url
                        ? `${apiUrl}${rh.illustration_image_url}`
                        : getRhymeStageUri(rh.illustration_key),
                    }}
                    style={styles.rhymeMiniThumb}
                    resizeMode="cover"
                  />
                  <Text numberOfLines={2} style={[styles.rhymeTitleTxt, active && styles.rhymeTitleActive]}>
                    {rh.title}
                  </Text>
                  <Text style={styles.playBadge}>{rh.listened_completed ? '✓' : '▶'}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {/* CENTER LARGE EDUCATIONAL MUSICAL VIDEO OR ILLUSTRATION STAGE */}
        <View ref={stageHostRef} style={[styles.centerStageCard, !isDesktop && styles.fullWidth]}>
          {activeRhyme ? (
            hasPlayableRhymeVideo && activeRhyme.video_url ? (
              <View style={{ width: '100%', height: '100%', minHeight: 260, backgroundColor: '#020617', justifyContent: 'center' }}>
                <video
                  ref={videoElRef}
                  src={activeRhyme.video_url.startsWith('http') ? activeRhyme.video_url : `${apiUrl}${activeRhyme.video_url}`}
                  muted={useSeparateVocalTrack}
                  preload="auto"
                  playsInline
                  onError={() => setVideoFailed(true)}
                  onLoadedMetadata={() => {
                    const v = videoElRef.current;
                    if (v) {
                      v.muted = useSeparateVocalTrack;
                      v.volume = volume;
                      v.loop = loopEnabled;
                      if (!useSeparateVocalTrack && v.duration && !Number.isNaN(v.duration)) {
                        setDurationSec(v.duration);
                      }
                    }
                  }}
                  onPlay={() => {
                    if (!useSeparateVocalTrack) setIsPlaying(true);
                  }}
                  onPause={() => {
                    if (!useSeparateVocalTrack) setIsPlaying(false);
                  }}
                  onTimeUpdate={() => {
                    if (useSeparateVocalTrack) return;
                    const v = videoElRef.current;
                    if (!v) return;
                    setCurrentSec(v.currentTime);
                    if (v.duration && !Number.isNaN(v.duration)) setDurationSec(v.duration);
                  }}
                  onEnded={() => {
                    if (useSeparateVocalTrack) return;
                    setIsPlaying(false);
                    void markCompleted(activeRhyme);
                  }}
                  style={{ width: '100%', height: '100%', maxHeight: 330, objectFit: 'contain' }}
                />
              </View>
            ) : (
            <View style={styles.centerStageInner}>
              <Image
                source={{
                  uri: activeRhyme.illustration_image_url
                    ? `${apiUrl}${activeRhyme.illustration_image_url}`
                    : getRhymeStageUri(activeRhyme.illustration_key),
                }}
                style={styles.centerStageArt}
                resizeMode="cover"
              />
              <Animated.View
                style={[
                  styles.floatingStageMascot,
                  {
                    transform: [
                      {
                        translateY: bounceAnim.interpolate({
                          inputRange: [0, 1],
                          outputRange: [0, -8],
                        }),
                      },
                    ],
                  },
                ]}
              >
                <FunZoneMascot activity="music" size={isCompact ? 92 : 124} />
              </Animated.View>
            </View>
            )
          ) : null}
        </View>

        {/* RIGHT PARCHMENT LYRICS SCROLL WITH SYNCHRONIZED HIGHLIGHT */}
        <View style={[styles.lyricsScrollCard, !isDesktop && styles.fullWidth]}>
          <Text style={styles.lyricsHeading}>
            🎵 {activeRhyme ? (isTamil && activeRhyme.tamil_title ? activeRhyme.tamil_title : activeRhyme.title) : ''}
          </Text>
          <ScrollView style={isDesktop ? { maxHeight: 300 } : { maxHeight: 220 }} contentContainerStyle={{ gap: 6 }}>
            {(activeRhyme?.lyrics_timed_json || []).map((line, li) => {
              const highlighted = singAlong && li === activeLineIdx;
              return (
                <Pressable
                  key={line.line_index}
                  accessibilityRole="button"
                  onPress={() => handleSeek(line.start_sec)}
                  style={[styles.lyricLineBox, highlighted && styles.lyricLineHighlighted]}
                >
                  <Text style={[styles.lyricLineTxt, highlighted && styles.lyricLineTxtActive]}>
                    {line.text}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      </View>

      {/* BOTTOM AUDIO PLAYER CONTROLS MATCHING REFERENCE 4 */}
      {activeRhyme ? (
        <View style={styles.playerBar}>
          <Pressable
            accessibilityRole="button"
            onPress={() => setSingAlong((v) => !v)}
            style={[styles.singAlongBtn, singAlong && styles.singAlongBtnActive]}
          >
            <Text style={styles.singAlongTxt}>
              🎤 {t('Sing Along', 'சேர்ந்து பாடு')}: {singAlong ? t('ON', 'இயக்கம்') : t('OFF', 'நிறுத்தம்')}
            </Text>
          </Pressable>

          <View style={styles.transportBtns}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Previous Rhyme"
              disabled={activeIdx <= 0}
              onPress={() => setActiveIdx((i) => Math.max(0, i - 1))}
              style={[styles.circleTransportBtn, activeIdx <= 0 && { opacity: 0.45 }]}
            >
              <Text style={styles.circleTransportTxt}>⏮</Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={isPlaying ? 'Pause Rhyme' : 'Play Rhyme'}
              onPress={() => void handleTogglePlay()}
              style={styles.playPauseMainBtn}
            >
              <Text style={styles.playPauseMainTxt}>{isPlaying ? '⏸' : '▶'}</Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Next Rhyme"
              disabled={activeIdx >= rhymes.length - 1}
              onPress={() => setActiveIdx((i) => Math.min(rhymes.length - 1, i + 1))}
              style={[styles.circleTransportBtn, activeIdx >= rhymes.length - 1 && { opacity: 0.45 }]}
            >
              <Text style={styles.circleTransportTxt}>⏭</Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Replay Rhyme"
              onPress={() => void handleReplay()}
              style={styles.miniIconBtn}
            >
              <Text style={styles.miniIconTxt}>↻</Text>
            </Pressable>
          </View>

          <View style={styles.seekSection}>
            <Text style={styles.timeTxt}>
              {fmtTime(currentSec)} / {fmtTime(durationSec)}
            </Text>
            {Platform.OS === 'web' ? (
              <input
                type="range"
                aria-label="Seek rhyme playback"
                min={0}
                max={Math.max(1, Math.round(durationSec))}
                value={Math.min(Math.round(durationSec), Math.round(currentSec))}
                onChange={(e: any) => handleSeek(Number(e.target.value))}
                style={{ flex: 1, accentColor: '#16A34A', cursor: 'pointer' }}
              />
            ) : null}
          </View>

          <View style={styles.volAndLoopRow}>
            <Pressable
              accessibilityRole="button"
              onPress={() => setVolume((v) => (v > 0.1 ? 0 : 0.85))}
              style={styles.miniIconBtn}
            >
              <Text style={styles.miniIconTxt}>{volume > 0 ? '🔊' : '🔇'}</Text>
            </Pressable>
            {Platform.OS === 'web' ? (
              <input
                type="range"
                aria-label="Volume"
                min={0}
                max={100}
                value={Math.round(volume * 100)}
                onChange={(e: any) => setVolume(Number(e.target.value) / 100)}
                style={{ width: 68, accentColor: '#16A34A', cursor: 'pointer' }}
              />
            ) : null}
            <Pressable
              accessibilityRole="button"
              onPress={() => setLoopEnabled((v) => !v)}
              style={[styles.miniIconBtn, loopEnabled && styles.loopBtnActive]}
            >
              <Text style={styles.miniIconTxt}>🔁</Text>
            </Pressable>
            {Platform.OS === 'web' ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('Fullscreen Stage', 'முழுத்திரை')}
                onPress={() => {
                  if (typeof document === 'undefined') return;
                  const el = stageHostRef.current as HTMLElement | null;
                  if (!el) return;
                  if (document.fullscreenElement) {
                    void document.exitFullscreen?.();
                  } else if (typeof el.requestFullscreen === 'function') {
                    void el.requestFullscreen().catch(() => {});
                  }
                }}
                style={styles.miniIconBtn}
              >
                <Text style={styles.miniIconTxt}>⛶</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 12, width: '100%' },
  heroRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  heroCol: { flexDirection: 'column' },
  heroCenter: { flex: 1, minWidth: 0, gap: 8 },
  catBar: { gap: 8, paddingVertical: 2 },
  catPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: '#DDD6FE',
    paddingHorizontal: 13,
    paddingVertical: 6,
  },
  catPillActive: { backgroundColor: '#7C3AED', borderColor: '#6D28D9' },
  catIcon: { fontSize: 14 },
  catTxt: { fontSize: 12.5, fontWeight: '800', color: '#1E293B' },
  catTxtActive: { color: '#FFFFFF' },
  rewardBanner: {
    backgroundColor: '#DCFCE7',
    borderColor: '#22C55E',
    borderWidth: 1.5,
    borderRadius: radii.md,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  rewardTxt: { fontSize: 13, fontWeight: '800', color: '#14532D' },
  vocalOkBanner: {
    backgroundColor: '#DCFCE7',
    borderRadius: radii.md,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  vocalOkTxt: { fontSize: 12.5, fontWeight: '800', color: '#14532D' },
  melodyFallbackBanner: {
    backgroundColor: '#FFFBEB',
    borderColor: '#FCD34D',
    borderWidth: 1.5,
    borderRadius: radii.md,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  melodyFallbackTxt: { fontSize: 12, fontWeight: '800', color: '#78350F' },
  errBanner: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FCA5A5',
    borderWidth: 1.5,
    borderRadius: radii.md,
    padding: 8,
  },
  errTxt: { fontSize: 12.5, fontWeight: '800', color: '#B91C1C' },
  stageRow: { flexDirection: 'row', alignItems: 'stretch', gap: 12 },
  stageCol: { flexDirection: 'column' },
  fullWidth: { width: '100%' },
  leftListCard: {
    width: 248,
    backgroundColor: '#FEFCE8',
    borderRadius: radii.xl,
    borderWidth: 2,
    borderColor: '#FDE047',
    padding: 10,
    gap: 8,
  },
  langToggleSeg: { flexDirection: 'row', gap: 4, backgroundColor: '#FFFFFF', borderRadius: 999, padding: 3 },
  langBtn: { flex: 1, borderRadius: 999, paddingVertical: 6, alignItems: 'center' },
  langBtnActive: { backgroundColor: '#16A34A' },
  langTxt: { fontSize: 11.5, fontWeight: '900', color: '#1E293B' },
  langTxtActive: { color: '#FFFFFF' },
  rhymeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    padding: 6,
  },
  rhymeRowActive: { backgroundColor: '#16A34A', borderColor: '#15803D' },
  rhymeMiniThumb: { width: 48, height: 38, borderRadius: 8 },
  rhymeTitleTxt: { flex: 1, fontSize: 12.5, fontWeight: '900', color: '#0F172A' },
  rhymeTitleActive: { color: '#FFFFFF' },
  playBadge: { fontSize: 13, fontWeight: '900', color: '#14532D' },
  centerStageCard: {
    flex: 1.35,
    minWidth: 0,
    backgroundColor: '#FFFFFF',
    borderRadius: radii.xl,
    borderWidth: 4,
    borderColor: '#FFFFFF',
    padding: 6,
    justifyContent: 'center',
  },
  centerStageInner: { position: 'relative', width: '100%', height: 295, borderRadius: 18, overflow: 'hidden' },
  centerStageArt: { width: '100%', height: '100%' },
  floatingStageMascot: { position: 'absolute', bottom: 4, left: 10 },
  lyricsScrollCard: {
    flex: 1,
    minWidth: 220,
    backgroundColor: '#FEF9C3',
    borderRadius: radii.xl,
    borderWidth: 3,
    borderColor: '#FDE047',
    padding: 12,
    gap: 10,
  },
  lyricsHeading: {
    fontSize: 16,
    fontWeight: '900',
    color: '#581C87',
    textAlign: 'center',
    backgroundColor: '#FFFBEB',
    borderRadius: 999,
    paddingVertical: 5,
    paddingHorizontal: 10,
  },
  lyricLineBox: { borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6 },
  lyricLineHighlighted: { backgroundColor: '#BBF7D0', borderColor: '#16A34A', borderWidth: 1.5 },
  lyricLineTxt: { fontSize: 14.5, lineHeight: 22, fontWeight: '800', color: '#334155' },
  lyricLineTxtActive: { color: '#14532D', fontWeight: '900' },
  playerBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: 'rgba(255,255,255,0.95)',
    borderRadius: radii.xl,
    borderWidth: 2,
    borderColor: '#BBF7D0',
    padding: 10,
  },
  singAlongBtn: {
    backgroundColor: '#E2E8F0',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  singAlongBtnActive: { backgroundColor: '#7C3AED' },
  singAlongTxt: { fontSize: 13, fontWeight: '900', color: '#FFFFFF' },
  transportBtns: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  circleTransportBtn: {
    width: 36,
    height: 36,
    borderRadius: 999,
    backgroundColor: '#16A34A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  circleTransportTxt: { color: '#FFFFFF', fontSize: 14, fontWeight: '900' },
  playPauseMainBtn: {
    width: 46,
    height: 46,
    borderRadius: 999,
    backgroundColor: '#15803D',
    alignItems: 'center',
    justifyContent: 'center',
  },
  playPauseMainTxt: { color: '#FFFFFF', fontSize: 18, fontWeight: '900' },
  seekSection: { flex: 1, minWidth: 160, flexDirection: 'row', alignItems: 'center', gap: 8 },
  timeTxt: { fontSize: 12.5, fontWeight: '900', color: '#0F172A' },
  volAndLoopRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  miniIconBtn: {
    width: 32,
    height: 32,
    borderRadius: 999,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  loopBtnActive: { backgroundColor: '#DCFCE7', borderWidth: 1.5, borderColor: '#16A34A' },
  miniIconTxt: { fontSize: 14 },
});
