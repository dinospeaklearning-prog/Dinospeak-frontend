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
import { speakText, stopSpeaking } from '../../utils/speechSupport';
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
  has_real_cartoon_video?: boolean;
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
  const [favCodes, setFavCodes] = useState<Record<string, boolean>>({});

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const videoElRef = useRef<HTMLVideoElement | null>(null);
  const stageHostRef = useRef<any>(null);
  const bounceAnim = useRef(new Animated.Value(0)).current;
  const recordedFinishRef = useRef<Set<number>>(new Set());
  const spokenLineIdxRef = useRef<number>(-1);

  const stopAudio = useCallback(() => {
    stopSpeaking();
    spokenLineIdxRef.current = -1;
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
    activeRhyme?.has_real_cartoon_video &&
      activeRhyme?.video_url &&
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

  useEffect(() => {
    if (!isPlaying || hasPlayableRhymeVideo || !singAlong || !activeRhyme || activeLineIdx < 0) {
      return;
    }
    if (spokenLineIdxRef.current === activeLineIdx) return;
    spokenLineIdxRef.current = activeLineIdx;
    const lineObj = activeRhyme.lyrics_timed_json?.[activeLineIdx];
    if (lineObj?.text?.trim()) {
      speakText(lineObj.text.trim(), {
        lang: activeRhyme.language === 'ta' ? 'ta' : 'en',
        rate: 0.88,
        speedMode: 'normal',
        ignoreMute: true,
      });
    }
  }, [isPlaying, hasPlayableRhymeVideo, singAlong, activeRhyme, activeLineIdx]);

  return (
    <View style={styles.root}>
      {/* COMPACT WOODEN HEADER MATCHING REFERENCE IMAGE 4 */}
      <View style={styles.topCompactHeader}>
        <FunZoneMascot activity="music" size={isCompact ? 48 : 62} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <WoodenTitleBoard title={`♫ ${t('Rhymes', 'பாடல்கள்')}`} compact />
        </View>
      </View>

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

      {rewardMsg ? (
        <View style={styles.rewardBanner}>
          <Text style={styles.rewardTxt}>🎵 {rewardMsg}</Text>
        </View>
      ) : null}

      {audioError ? (
        <View style={styles.errBanner}>
          <Text style={styles.errTxt}>⚠️ {audioError}</Text>
        </View>
      ) : null}

      {/* RHYME HEADER CARD: THUMBNAIL + TITLE + FAVORITE + EN/TA SWITCH (MATCHING REF 4) */}
      {activeRhyme ? (
        <View style={styles.rhymeHeaderCard}>
          <View style={styles.thumbWithBadge}>
            <Image
              source={{
                uri: activeRhyme.illustration_image_url
                  ? `${apiUrl}${activeRhyme.illustration_image_url}`
                  : getRhymeStageUri(activeRhyme.illustration_key),
              }}
              style={styles.headerThumbImg}
              resizeMode="cover"
            />
            <View style={styles.thumbPlayBadge}>
              <Text style={styles.thumbPlayTxt}>▶</Text>
            </View>
          </View>

          <View style={{ flex: 1, minWidth: 0, gap: 6 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
              <Text numberOfLines={2} style={styles.headerRhymeTitle}>
                {rhymeLang === 'ta' && activeRhyme.tamil_title ? activeRhyme.tamil_title : activeRhyme.title}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('Favorite rhyme', 'பிடித்த பாடல்')}
                onPress={() =>
                  setFavCodes((prev) => ({ ...prev, [activeRhyme.code]: !prev[activeRhyme.code] }))
                }
                style={[styles.favBtn, favCodes[activeRhyme.code] && styles.favBtnActive]}
              >
                <Text style={styles.favBtnTxt}>{favCodes[activeRhyme.code] ? '❤️' : '🤍'}</Text>
              </Pressable>
            </View>

            <View style={styles.langToggleSegRef4}>
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  setVideoFailed(false);
                  setRhymeLang('en');
                }}
                style={[styles.langBtnRef4, rhymeLang === 'en' && styles.langBtnRef4Active]}
              >
                <Text style={[styles.langTxtRef4, rhymeLang === 'en' && styles.langTxtRef4Active]}>
                  EN 🇬🇧 English
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  setVideoFailed(false);
                  setRhymeLang('ta');
                }}
                style={[styles.langBtnRef4, rhymeLang === 'ta' && styles.langBtnRef4Active]}
              >
                <Text style={[styles.langTxtRef4, rhymeLang === 'ta' && styles.langTxtRef4Active]}>
                  TA தமிழ்
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      ) : null}

      {/* HONEST MEDIA STATUS DISCLOSURE */}
      {activeRhyme ? (
        <View
          style={
            activeRhyme.has_vocal_track && activeRhyme.has_real_cartoon_video
              ? styles.vocalOkBanner
              : styles.melodyFallbackBanner
          }
        >
          <Text
            style={
              activeRhyme.has_vocal_track && activeRhyme.has_real_cartoon_video
                ? styles.vocalOkTxt
                : styles.melodyFallbackTxt
            }
          >
            {activeRhyme.has_vocal_track && activeRhyme.has_real_cartoon_video
              ? t('🎤 Playing cartoon video with sung vocals and synced lyrics.', '🎤 பாடகர் குரல் + கார்ட்டூன் வீடியோ மற்றும் வரிகள் ஒலிக்கின்றன.')
              : t(
                  '🎵 Playing cheerful melody with synchronized Read & Sing-Along lyrics.',
                  '🎵 இனிமையான இசையுடன் ஒத்திசைந்த பாடல் வரிகள் ஒலிக்கின்றன.'
                )}
          </Text>
        </View>
      ) : null}

      {/* HORIZONTAL RHYME PLAYLIST PICKER STRIP */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {loading ? <ActivityIndicator size="small" color="#16A34A" /> : null}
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
              style={[styles.rhymeRow, active && styles.rhymeRowActive]}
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
              <Text numberOfLines={1} style={[styles.rhymeTitleTxt, active && styles.rhymeTitleActive]}>
                {rh.title}
              </Text>
              <Text style={[styles.playBadge, active && { color: '#DCFCE7' }]}>
                {rh.listened_completed ? '✓' : '▶'}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {/* MAIN VIDEO STAGE + SYNCHRONIZED LYRICS (STACKED ON MOBILE / SIDE-BY-SIDE ON DESKTOP) */}
      <View style={[styles.stageRow, !isDesktop && styles.stageCol]}>
        <View style={{ flex: 1.3, minWidth: 0, gap: 8 }}>
          {/* CARTOON STAGE WITH OVERLAY SCRUBBER BAR MATCHING REF 4 */}
          <View ref={stageHostRef} style={styles.centerStageCard}>
            {activeRhyme ? (
              <>
                {hasPlayableRhymeVideo && activeRhyme.video_url ? (
                  <View style={{ width: '100%', minHeight: 220, backgroundColor: '#020617', justifyContent: 'center', borderRadius: 14, overflow: 'hidden' }}>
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
                      style={{ width: '100%', maxHeight: 320, objectFit: 'contain', display: 'block' }}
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
                      <FunZoneMascot activity="music" size={isCompact ? 82 : 108} />
                    </Animated.View>
                  </View>
                )}

                {/* DARK-GREEN TRANSLUCENT SCRUBBER INSIDE BOTTOM OF VIDEO FRAME */}
                <View style={styles.videoOverlayBar}>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => void handleTogglePlay()}
                    style={styles.overlayIconBtn}
                  >
                    <Text style={styles.overlayIconTxt}>{isPlaying ? '⏸' : '▶'}</Text>
                  </Pressable>
                  <Text style={styles.overlayTimeTxt}>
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
                      style={{ flex: 1, minWidth: 70, accentColor: '#84CC16', cursor: 'pointer' }}
                    />
                  ) : null}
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
                      style={styles.overlayIconBtn}
                    >
                      <Text style={styles.overlayIconTxt}>⛶</Text>
                    </Pressable>
                  ) : null}
                </View>
              </>
            ) : null}
          </View>

          {/* SINGLE CLEAN TRANSPORT CONTROL BAR MATCHING REF 4: ↻ | ⏮ | ⏯ | ⏭ | 🔊 */}
          {activeRhyme ? (
            <View style={styles.singlePlayerPillBar}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('Replay / Loop', 'மீண்டும்')}
                onPress={() => {
                  setLoopEnabled((v) => !v);
                  void handleReplay();
                }}
                style={[styles.pillIconBtn, loopEnabled && styles.pillIconBtnActive]}
              >
                <Text style={styles.pillIconTxt}>↻</Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Previous Rhyme"
                disabled={activeIdx <= 0}
                onPress={() => setActiveIdx((i) => Math.max(0, i - 1))}
                style={[styles.pillIconBtn, activeIdx <= 0 && { opacity: 0.4 }]}
              >
                <Text style={styles.pillIconTxt}>⏮</Text>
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
                style={[styles.pillIconBtn, activeIdx >= rhymes.length - 1 && { opacity: 0.4 }]}
              >
                <Text style={styles.pillIconTxt}>⏭</Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Toggle Volume"
                onPress={() => setVolume((v) => (v > 0.1 ? 0 : 0.85))}
                style={styles.volDotsBtn}
              >
                <Text style={styles.pillIconTxt}>{volume > 0 ? '🔊' : '🔇'}</Text>
                <View style={styles.volDotsRow}>
                  <View style={[styles.vDot, volume > 0.1 && styles.vDotOn]} />
                  <View style={[styles.vDot, volume > 0.4 && styles.vDotOn]} />
                  <View style={[styles.vDot, volume > 0.7 && styles.vDotOn]} />
                </View>
              </Pressable>
            </View>
          ) : null}
        </View>

        {/* SYNCHRONIZED LYRICS CARD (BELOW ON MOBILE / BESIDE ON DESKTOP) */}
        <View style={[styles.lyricsScrollCard, !isDesktop && styles.fullWidth]}>
          <View style={styles.lyricsHeadRow}>
            <View style={styles.lyricsTagPill}>
              <Text style={styles.lyricsTagTxt}>♫ {t('Lyrics', 'பாடல் வரிகள்')}</Text>
            </View>
            <Pressable
              accessibilityRole="button"
              onPress={() => setSingAlong((v) => !v)}
              style={[styles.singAlongMiniBtn, singAlong && styles.singAlongMiniBtnActive]}
            >
              <Text style={styles.singAlongMiniTxt}>
                {singAlong ? t('Highlight ON', 'வரி ஒளிர்வு') : t('Highlight OFF', 'நிறுத்தம்')}
              </Text>
            </Pressable>
          </View>
          <ScrollView style={isDesktop ? { maxHeight: 330 } : { maxHeight: 200 }} contentContainerStyle={{ gap: 6 }}>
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
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 8, width: '100%', maxWidth: 960, alignSelf: 'center' },
  topCompactHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  catBar: { gap: 6, paddingVertical: 2 },
  catPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: '#DCFCE7',
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  catPillActive: { backgroundColor: '#16A34A', borderColor: '#15803D' },
  catIcon: { fontSize: 13.5 },
  catTxt: { fontSize: 12, fontWeight: '800', color: '#1E293B' },
  catTxtActive: { color: '#FFFFFF' },
  rhymeHeaderCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(255,255,255,0.96)',
    borderRadius: radii.xl,
    borderWidth: 2,
    borderColor: '#BBF7D0',
    padding: 8,
  },
  thumbWithBadge: { position: 'relative', width: 78, height: 64, borderRadius: 12, overflow: 'hidden' },
  headerThumbImg: { width: '100%', height: '100%' },
  thumbPlayBadge: {
    position: 'absolute',
    right: 4,
    bottom: 4,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: 'rgba(15, 23, 42, 0.78)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbPlayTxt: { color: '#FFFFFF', fontSize: 9.5, fontWeight: '900' },
  headerRhymeTitle: { flex: 1, fontSize: 15, fontWeight: '900', color: '#0F172A' },
  favBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#FFF1F2',
    borderWidth: 1.5,
    borderColor: '#FECDD3',
    alignItems: 'center',
    justifyContent: 'center',
  },
  favBtnActive: { backgroundColor: '#FB7185', borderColor: '#E11D48' },
  favBtnTxt: { fontSize: 14 },
  langToggleSegRef4: { flexDirection: 'row', gap: 6 },
  langBtnRef4: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    paddingVertical: 5,
    alignItems: 'center',
  },
  langBtnRef4Active: { backgroundColor: '#16A34A', borderColor: '#15803D' },
  langTxtRef4: { fontSize: 11.5, fontWeight: '900', color: '#1E293B' },
  langTxtRef4Active: { color: '#FFFFFF' },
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
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  vocalOkTxt: { fontSize: 12, fontWeight: '800', color: '#14532D' },
  melodyFallbackBanner: {
    backgroundColor: '#FFFBEB',
    borderColor: '#FCD34D',
    borderWidth: 1.5,
    borderRadius: radii.md,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  melodyFallbackTxt: { fontSize: 11.5, fontWeight: '800', color: '#78350F', textAlign: 'center' },
  errBanner: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FCA5A5',
    borderWidth: 1.5,
    borderRadius: radii.md,
    padding: 8,
  },
  errTxt: { fontSize: 12.5, fontWeight: '800', color: '#B91C1C' },
  rhymeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#DCFCE7',
    paddingHorizontal: 8,
    paddingVertical: 5,
    maxWidth: 184,
  },
  rhymeRowActive: { backgroundColor: '#16A34A', borderColor: '#15803D' },
  rhymeMiniThumb: { width: 36, height: 28, borderRadius: 7 },
  rhymeTitleTxt: { flex: 1, fontSize: 11.5, fontWeight: '900', color: '#0F172A' },
  rhymeTitleActive: { color: '#FFFFFF' },
  playBadge: { fontSize: 12, fontWeight: '900', color: '#14532D' },
  stageRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  stageCol: { flexDirection: 'column' },
  fullWidth: { width: '100%' },
  centerStageCard: {
    width: '100%',
    backgroundColor: '#0F172A',
    borderRadius: radii.xl,
    borderWidth: 3,
    borderColor: '#FFFFFF',
    overflow: 'hidden',
  },
  centerStageInner: { position: 'relative', width: '100%', height: 230, overflow: 'hidden' },
  centerStageArt: { width: '100%', height: '100%' },
  floatingStageMascot: { position: 'absolute', bottom: 6, left: 10 },
  videoOverlayBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(15, 56, 30, 0.92)',
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  overlayIconBtn: { width: 26, height: 26, alignItems: 'center', justifyContent: 'center' },
  overlayIconTxt: { color: '#FFFFFF', fontSize: 14, fontWeight: '900' },
  overlayTimeTxt: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '800' },
  singlePlayerPillBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    backgroundColor: 'rgba(255,255,255,0.96)',
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: '#DCFCE7',
    paddingVertical: 6,
    paddingHorizontal: 10,
  },
  pillIconBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillIconBtnActive: { backgroundColor: '#DCFCE7', borderWidth: 1.5, borderColor: '#16A34A' },
  pillIconTxt: { fontSize: 15, fontWeight: '900', color: '#0F172A' },
  playPauseMainBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#16A34A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  playPauseMainTxt: { color: '#FFFFFF', fontSize: 18, fontWeight: '900' },
  volDotsBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 6 },
  volDotsRow: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  vDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#CBD5E1' },
  vDotOn: { backgroundColor: '#16A34A' },
  lyricsScrollCard: {
    flex: 1,
    minWidth: 220,
    backgroundColor: '#FEF9C3',
    borderRadius: radii.xl,
    borderWidth: 2,
    borderColor: '#BBF7D0',
    padding: 10,
    gap: 8,
  },
  lyricsHeadRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  lyricsTagPill: {
    backgroundColor: '#DCFCE7',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  lyricsTagTxt: { fontSize: 12.5, fontWeight: '900', color: '#14532D' },
  singAlongMiniBtn: {
    backgroundColor: '#E2E8F0',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  singAlongMiniBtnActive: { backgroundColor: '#7C3AED' },
  singAlongMiniTxt: { fontSize: 11, fontWeight: '900', color: '#FFFFFF' },
  lyricLineBox: { borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6 },
  lyricLineHighlighted: { backgroundColor: '#FEF08A', borderColor: '#16A34A', borderWidth: 1.5 },
  lyricLineTxt: { fontSize: 14, lineHeight: 21, fontWeight: '800', color: '#334155', textAlign: 'center' },
  lyricLineTxtActive: { color: '#14532D', fontWeight: '900' },
});
