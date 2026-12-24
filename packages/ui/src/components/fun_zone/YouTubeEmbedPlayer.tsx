import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Linking,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

declare global {
  interface Window {
    YT?: any;
    onYouTubeIframeAPIReady?: () => void;
    __dinospeakYtCallbacks?: (() => void)[];
  }
}

declare global {
  interface Window {
    YT?: any;
    onYouTubeIframeAPIReady?: () => void;
    __dinospeakYtCallbacks?: (() => void)[];
    __dinospeakActiveYtPlayer?: any;
  }
}

export interface YouTubeEmbedPlayerProps {
  videoId: string;
  title: string;
  thumbnailUrl?: string | null;
  autoplay?: boolean;
  showFullscreenButton?: boolean;
  onEnded?: () => void;
  onTimeUpdate?: (currentSec: number, durationSec: number) => void;
  onStateChange?: (state: 'unstarted' | 'ended' | 'playing' | 'paused' | 'buffering') => void;
  onError?: (code: number) => void;
  unavailableText?: string;
  openExternalLabel?: string;
  replayLabel?: string;
}

export function extractYoutubeIdClient(raw?: string | null): string | null {
  if (!raw) return null;
  const s = raw.trim();
  if (/^[A-Za-z0-9_-]{11}$/.test(s)) return s;
  try {
    const u = new URL(s);
    const host = u.hostname.toLowerCase();
    if (!host.includes('youtube.com') && !host.includes('youtu.be') && !host.includes('youtube-nocookie.com')) {
      return null;
    }
    if (host.includes('youtu.be')) {
      const seg = u.pathname.replace(/^\/+/, '').split('/')[0];
      return /^[A-Za-z0-9_-]{11}$/.test(seg) ? seg : null;
    }
    if (u.pathname === '/watch') {
      const v = u.searchParams.get('v') || '';
      return /^[A-Za-z0-9_-]{11}$/.test(v) ? v : null;
    }
    const parts = u.pathname.split('/').filter(Boolean);
    if (parts.length >= 2 && ['embed', 'shorts', 'live', 'v'].includes(parts[0])) {
      return /^[A-Za-z0-9_-]{11}$/.test(parts[1]) ? parts[1] : null;
    }
  } catch {
    return null;
  }
  return null;
}

function loadYouTubeIframeApi(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  if (window.YT && typeof window.YT.Player === 'function') {
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    window.__dinospeakYtCallbacks = window.__dinospeakYtCallbacks || [];
    window.__dinospeakYtCallbacks.push(resolve);

    const existing = document.getElementById('dinospeak-yt-iframe-api');
    if (!existing) {
      const prevReady = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        if (typeof prevReady === 'function') {
          try {
            prevReady();
          } catch {
            // ignore upstream listener error
          }
        }
        const cbs = window.__dinospeakYtCallbacks || [];
        window.__dinospeakYtCallbacks = [];
        cbs.forEach((fn) => fn());
      };
      const tag = document.createElement('script');
      tag.id = 'dinospeak-yt-iframe-api';
      tag.src = 'https://www.youtube.com/iframe_api';
      tag.async = true;
      document.head.appendChild(tag);
    } else if (window.YT && typeof window.YT.Player === 'function') {
      const cbs = window.__dinospeakYtCallbacks || [];
      window.__dinospeakYtCallbacks = [];
      cbs.forEach((fn) => fn());
    }
  });
}

function fmtSec(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r < 10 ? '0' : ''}${r}`;
}

export function YouTubeEmbedPlayer({
  videoId,
  title,
  thumbnailUrl,
  autoplay = false,
  showFullscreenButton = true,
  onEnded,
  onTimeUpdate,
  onStateChange,
  onError,
  unavailableText = 'Video playback is unavailable or embedding was disabled by the creator.',
  openExternalLabel = 'Watch on YouTube',
  replayLabel = 'Replay',
}: YouTubeEmbedPlayerProps) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const containerId = `yt-player-${uid}-${videoId}`;
  const hostRef = useRef<any>(null);
  const playerRef = useRef<any>(null);
  const onEndedRef = useRef(onEnded);
  const onTimeRef = useRef(onTimeUpdate);
  const onStateRef = useRef(onStateChange);
  const onErrRef = useRef(onError);
  onEndedRef.current = onEnded;
  onTimeRef.current = onTimeUpdate;
  onStateRef.current = onStateChange;
  onErrRef.current = onError;

  const [ready, setReady] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [volumePct, setVolumePct] = useState(90);
  const [curSec, setCurSec] = useState(0);
  const [durSec, setDurSec] = useState(0);
  const [errCode, setErrCode] = useState<number | null>(null);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined' || !videoId) return;
    let cancelled = false;
    let pollTimer: ReturnType<typeof setInterval> | null = null;
    setReady(false);
    setErrCode(null);
    setPlaying(false);
    setCurSec(0);

    void loadYouTubeIframeApi().then(() => {
      if (cancelled) return;
      const mountEl = document.getElementById(containerId);
      if (!mountEl || !window.YT?.Player) return;
      mountEl.innerHTML = '';
      const inner = document.createElement('div');
      mountEl.appendChild(inner);

      const p = new window.YT.Player(inner, {
        width: '100%',
        height: '100%',
        host: 'https://www.youtube-nocookie.com',
        videoId,
        playerVars: {
          autoplay: autoplay ? 1 : 0,
          controls: 1,
          rel: 0,
          modestbranding: 1,
          playsinline: 1,
          fs: 1,
          enablejsapi: 1,
          iv_load_policy: 3,
          origin: window.location.origin,
        },
        events: {
          onReady: (ev: any) => {
            if (cancelled) return;
            setReady(true);
            try {
              ev.target.setVolume(volumePct);
              const d = Number(ev.target.getDuration() || 0);
              if (d > 0) setDurSec(d);
            } catch {
              // ignore transient YT getter
            }
          },
          onStateChange: (ev: any) => {
            if (cancelled) return;
            const st = ev.data;
            if (st === 1) {
              if (
                window.__dinospeakActiveYtPlayer &&
                window.__dinospeakActiveYtPlayer !== ev.target
              ) {
                try {
                  window.__dinospeakActiveYtPlayer.pauseVideo?.();
                } catch {
                  // ignore previous player pause error
                }
              }
              window.__dinospeakActiveYtPlayer = ev.target;
              setPlaying(true);
              onStateRef.current?.('playing');
            } else if (st === 2) {
              setPlaying(false);
              onStateRef.current?.('paused');
            } else if (st === 3) {
              onStateRef.current?.('buffering');
            } else if (st === 0) {
              setPlaying(false);
              onStateRef.current?.('ended');
              onEndedRef.current?.();
            } else {
              onStateRef.current?.('unstarted');
            }
          },
          onError: (ev: any) => {
            if (cancelled) return;
            const code = Number(ev?.data || 150);
            setErrCode(code);
            setPlaying(false);
            onErrRef.current?.(code);
          },
        },
      });
      playerRef.current = p;

      pollTimer = setInterval(() => {
        try {
          const cur = Number(p.getCurrentTime?.() || 0);
          const dur = Number(p.getDuration?.() || 0);
          if (dur > 0) setDurSec(dur);
          setCurSec(cur);
          onTimeRef.current?.(cur, dur);
        } catch {
          // player not ready
        }
      }, 500);
    });

    return () => {
      cancelled = true;
      if (pollTimer) clearInterval(pollTimer);
      try {
        if (window.__dinospeakActiveYtPlayer === playerRef.current) {
          window.__dinospeakActiveYtPlayer = null;
        }
        playerRef.current?.stopVideo?.();
        playerRef.current?.destroy?.();
      } catch {
        // ignore cleanup failure
      }
      playerRef.current = null;
    };
  }, [containerId, videoId, autoplay]);

  const togglePlay = useCallback(() => {
    const p = playerRef.current;
    if (!p) return;
    try {
      if (playing) p.pauseVideo();
      else p.playVideo();
    } catch {
      // ignore
    }
  }, [playing]);

  const handleReplay = useCallback(() => {
    const p = playerRef.current;
    if (!p) return;
    try {
      p.seekTo(0, true);
      p.playVideo();
    } catch {
      // ignore
    }
  }, []);

  const toggleMute = useCallback(() => {
    const p = playerRef.current;
    if (!p) return;
    try {
      if (muted) {
        p.unMute();
        setMuted(false);
      } else {
        p.mute();
        setMuted(true);
      }
    } catch {
      // ignore
    }
  }, [muted]);

  const cycleVolume = useCallback(() => {
    const p = playerRef.current;
    const next = volumePct >= 90 ? 40 : volumePct >= 40 ? 70 : 100;
    setVolumePct(next);
    if (!p) return;
    try {
      if (muted) {
        p.unMute();
        setMuted(false);
      }
      p.setVolume(next);
    } catch {
      // ignore
    }
  }, [muted, volumePct]);

  const handleFullscreen = useCallback(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const target = document.getElementById(`${containerId}-wrap`) || hostRef.current;
    try {
      if (document.fullscreenElement) {
        void document.exitFullscreen?.();
      } else if (target?.requestFullscreen) {
        void target.requestFullscreen();
        const orient = (window.screen as any)?.orientation;
        if (orient?.lock) {
          void orient.lock('landscape').catch(() => undefined);
        }
      }
    } catch {
      // ignore browser fullscreen denial
    }
  }, [containerId]);

  const watchUrl = `https://www.youtube.com/watch?v=${videoId}`;

  if (Platform.OS !== 'web') {
    return (
      <View style={styles.nativeCard}>
        {thumbnailUrl ? (
          <Image source={{ uri: thumbnailUrl }} style={styles.nativeThumb} resizeMode="cover" />
        ) : null}
        <Pressable
          accessibilityRole="button"
          onPress={() => void Linking.openURL(watchUrl)}
          style={styles.externalBtn}
        >
          <Text style={styles.externalBtnTxt}>▶ {openExternalLabel}</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.wrap} nativeID={`${containerId}-wrap`} ref={hostRef}>
      <View style={styles.playerBox}>
        {!ready && errCode === null ? (
          <View style={styles.loadingOverlay}>
            {thumbnailUrl ? (
              <Image source={{ uri: thumbnailUrl }} style={styles.bgThumb} resizeMode="cover" />
            ) : null}
            <View style={styles.loadingBadge}>
              <ActivityIndicator size="small" color="#FFFFFF" />
              <Text style={styles.loadingTxt}>Loading YouTube Video...</Text>
            </View>
          </View>
        ) : null}

        {errCode !== null ? (
          <View style={styles.errorBox}>
            {thumbnailUrl ? (
              <Image source={{ uri: thumbnailUrl }} style={styles.errThumb} resizeMode="cover" />
            ) : null}
            <Text style={styles.errTitle}>⚠️ {title}</Text>
            <Text style={styles.errMsg}>{unavailableText}</Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => void Linking.openURL(watchUrl)}
              style={styles.externalBtn}
            >
              <Text style={styles.externalBtnTxt}>▶ {openExternalLabel}</Text>
            </Pressable>
          </View>
        ) : (
          <div
            id={containerId}
            aria-label={title}
            style={{ width: '100%', height: '100%', display: 'block', borderRadius: 12, overflow: 'hidden' }}
          />
        )}
      </View>

      {errCode === null ? (
        <View style={styles.controlsBar}>
          <Pressable accessibilityRole="button" onPress={togglePlay} style={styles.ctrlMainBtn}>
            <Text style={styles.ctrlMainTxt}>{playing ? '⏸ Pause' : '▶ Play'}</Text>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={handleReplay} style={styles.ctrlBtn}>
            <Text style={styles.ctrlTxt}>↺ {replayLabel}</Text>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={toggleMute} style={styles.ctrlBtn}>
            <Text style={styles.ctrlTxt}>{muted ? '🔇 Muted' : '🔊 Sound'}</Text>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={cycleVolume} style={styles.ctrlBtn}>
            <Text style={styles.ctrlTxt}>🎚 {volumePct}%</Text>
          </Pressable>
          <Text style={styles.timeTxt}>
            {fmtSec(curSec)} / {fmtSec(durSec)}
          </Text>
          {showFullscreenButton ? (
            <Pressable accessibilityRole="button" onPress={handleFullscreen} style={styles.ctrlBtn}>
              <Text style={styles.ctrlTxt}>⛶ Full</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: '100%',
    gap: 8,
  },
  playerBox: {
    width: '100%',
    aspectRatio: 16 / 9,
    maxHeight: 460,
    backgroundColor: '#0F172A',
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    position: 'relative',
    justifyContent: 'center',
    alignItems: 'center',
  },
  bgThumb: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    opacity: 0.45,
  },
  loadingOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 2,
    pointerEvents: 'none' as any,
  },
  loadingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(15, 23, 42, 0.85)',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
  },
  loadingTxt: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '800',
  },
  errorBox: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: '#FFFBEB',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 18,
    gap: 8,
  },
  errThumb: {
    width: 160,
    height: 90,
    borderRadius: 10,
    marginBottom: 4,
  },
  errTitle: {
    fontSize: 15,
    fontWeight: '900',
    color: '#92400E',
    textAlign: 'center',
  },
  errMsg: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#78350F',
    textAlign: 'center',
    maxWidth: 420,
  },
  externalBtn: {
    backgroundColor: '#DC2626',
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 999,
    marginTop: 4,
  },
  externalBtnTxt: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '900',
  },
  controlsBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
    backgroundColor: '#14532D',
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  ctrlMainBtn: {
    backgroundColor: '#22C55E',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  ctrlMainTxt: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '900',
  },
  ctrlBtn: {
    backgroundColor: 'rgba(255,255,255,0.16)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  ctrlTxt: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  timeTxt: {
    color: '#DCFCE7',
    fontSize: 12,
    fontWeight: '900',
    marginLeft: 'auto',
  },
  nativeCard: {
    width: '100%',
    borderRadius: 16,
    backgroundColor: '#0F172A',
    padding: 12,
    alignItems: 'center',
    gap: 10,
  },
  nativeThumb: {
    width: '100%',
    aspectRatio: 16 / 9,
    borderRadius: 12,
  },
});
