import { Platform } from 'react-native';

export interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

export interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

export interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

export interface SpeechRecognitionErrorEventLike {
  error: string;
  message?: string;
}

export interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstance;

export type MicStartStatus = 'started' | 'denied' | 'unsupported' | 'error';

export interface MicStartResult {
  status: MicStartStatus;
  message?: string;
  recognition?: SpeechRecognitionInstance;
}

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (Platform.OS !== 'web' || typeof window === 'undefined') {
    return null;
  }
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

export function isSpeechSynthesisSupported(): boolean {
  return (
    Platform.OS === 'web' &&
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof window.SpeechSynthesisUtterance === 'function'
  );
}

export function isSpeechRecognitionSupported(): boolean {
  return getSpeechRecognitionCtor() !== null;
}

const MUTE_STORAGE_KEY = 'dinospeak_voice_muted_v1';
let voiceMutedState = false;
if (typeof window !== 'undefined' && typeof window.localStorage !== 'undefined') {
  try {
    voiceMutedState = window.localStorage.getItem(MUTE_STORAGE_KEY) === 'true';
  } catch {
    voiceMutedState = false;
  }
}

const muteListeners = new Set<(muted: boolean) => void>();
const speechListeners = new Set<(speaking: boolean, text: string) => void>();

export function isVoiceMuted(): boolean {
  return voiceMutedState;
}

export function setVoiceMuted(muted: boolean): void {
  voiceMutedState = muted;
  if (typeof window !== 'undefined' && typeof window.localStorage !== 'undefined') {
    try {
      window.localStorage.setItem(MUTE_STORAGE_KEY, muted ? 'true' : 'false');
    } catch {
      // Ignore storage errors
    }
  }
  if (muted) {
    stopSpeaking();
  }
  muteListeners.forEach((cb) => cb(voiceMutedState));
}

export function subscribeMuteState(cb: (muted: boolean) => void): () => void {
  muteListeners.add(cb);
  return () => muteListeners.delete(cb);
}

export function subscribeSpeechState(cb: (speaking: boolean, text: string) => void): () => void {
  speechListeners.add(cb);
  return () => speechListeners.delete(cb);
}

function notifySpeechState(speaking: boolean, text = ''): void {
  speechListeners.forEach((cb) => cb(speaking, text));
}

let speechApiUrl = '';
let speechTokenGetter: (() => string | null) | null = null;
let activeHtmlAudio: HTMLAudioElement | null = null;
let activeSpeechEpoch = 0;
let microphoneActiveLock = false;
const ttsBlobCache = new Map<string, string>();

export function setMicrophoneActiveGuard(active: boolean): void {
  microphoneActiveLock = active;
  if (active) {
    stopSpeaking();
  }
}

export function configureSpeechApi(apiUrl: string, getToken: () => string | null): void {
  speechApiUrl = (apiUrl || '').replace(/\/+$/, '');
  speechTokenGetter = getToken;
}

function hasTamilScript(text: string): boolean {
  return /[\u0B80-\u0BFF]/.test(text);
}

function resolveSpeedParam(options?: { rate?: number; speedMode?: 'normal' | 'slow' | 'fast' }): 'normal' | 'slow' | 'fast' {
  if (options?.speedMode) return options.speedMode;
  if (typeof options?.rate === 'number') {
    if (options.rate <= 0.84) return 'slow';
    if (options.rate >= 1.12) return 'fast';
  }
  return 'normal';
}

export function stopSpeaking(): void {
  activeSpeechEpoch += 1;
  notifySpeechState(false, '');
  if (activeHtmlAudio) {
    try {
      activeHtmlAudio.pause();
      activeHtmlAudio.src = '';
    } catch {
      // Ignore audio cleanup quirks
    }
    activeHtmlAudio = null;
  }
  if (!isSpeechSynthesisSupported()) {
    return;
  }
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore browser speech synthesis cancellation quirks
  }
}

function speakViaBrowserSynthesis(
  text: string,
  options?: {
    lang?: 'en' | 'ta' | 'auto';
    rate?: number;
    pitch?: number;
    onStart?: () => void;
    onEnd?: () => void;
    onError?: () => void;
  },
  epoch = activeSpeechEpoch
): boolean {
  if (!isSpeechSynthesisSupported()) {
    options?.onError?.();
    return false;
  }
  try {
    window.speechSynthesis.cancel();
    const isTamil = options?.lang === 'ta' || (options?.lang !== 'en' && hasTamilScript(text)) || hasTamilScript(text);
    const utterance = new window.SpeechSynthesisUtterance(text);
    utterance.lang = isTamil ? 'ta-IN' : 'en-IN';
    utterance.rate = options?.rate ?? 0.85;
    utterance.pitch = options?.pitch ?? 1.04;

    const voices = window.speechSynthesis.getVoices?.() ?? [];
    const chosenVoice = isTamil
      ? voices.find((v) => v.lang.toLowerCase().startsWith('ta') && /natural|pallavi|valluvar|google/i.test(v.name)) ||
        voices.find((v) => v.lang.toLowerCase().startsWith('ta'))
      : voices.find((v) => /neerja|aria|ana|jenny|samantha|natural|google us english/i.test(v.name) && v.lang.toLowerCase().startsWith('en')) ||
        voices.find((v) => v.lang.toLowerCase().startsWith('en-in')) ||
        voices.find((v) => v.lang.toLowerCase().startsWith('en-us')) ||
        voices.find((v) => v.lang.toLowerCase().startsWith('en'));
    if (chosenVoice) {
      utterance.voice = chosenVoice;
    }

    utterance.onstart = () => {
      if (epoch !== activeSpeechEpoch) return;
      notifySpeechState(true, text);
      options?.onStart?.();
    };
    utterance.onend = () => {
      if (epoch !== activeSpeechEpoch) return;
      notifySpeechState(false, '');
      options?.onEnd?.();
    };
    utterance.onerror = () => {
      if (epoch !== activeSpeechEpoch) return;
      notifySpeechState(false, '');
      options?.onError?.();
    };

    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    notifySpeechState(false, '');
    options?.onError?.();
    return false;
  }
}

export async function fetchNaturalTtsUrl(
  text: string,
  lang: 'en' | 'ta' | 'auto' = 'auto',
  speedMode: 'normal' | 'slow' | 'fast' = 'normal'
): Promise<string | null> {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return null;
  const token = speechTokenGetter?.();
  if (!speechApiUrl || !token) return null;
  const clean = text.trim().slice(0, 1500);
  if (!clean) return null;
  const resolvedLang = lang === 'ta' || hasTamilScript(clean) ? 'ta' : 'en';
  const cacheKey = `${resolvedLang}|${speedMode}|${clean}`;
  const cached = ttsBlobCache.get(cacheKey);
  if (cached) return cached;

  const qs = `text=${encodeURIComponent(clean)}&lang=${encodeURIComponent(resolvedLang)}&speed=${encodeURIComponent(speedMode)}`;
  const res = await fetch(`${speechApiUrl}/student/tts?${qs}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) return null;
  const blob = await res.blob();
  if (!blob || blob.size < 128) return null;
  const url = URL.createObjectURL(blob);
  if (ttsBlobCache.size >= 64) {
    const firstKey = ttsBlobCache.keys().next().value;
    if (firstKey) {
      const oldUrl = ttsBlobCache.get(firstKey);
      if (oldUrl) URL.revokeObjectURL(oldUrl);
      ttsBlobCache.delete(firstKey);
    }
  }
  ttsBlobCache.set(cacheKey, url);
  return url;
}

export function speakText(
  text: string,
  options?: {
    lang?: 'en' | 'ta' | 'auto';
    rate?: number;
    pitch?: number;
    speedMode?: 'normal' | 'slow' | 'fast';
    ignoreMute?: boolean;
    onStart?: () => void;
    onEnd?: () => void;
    onError?: () => void;
  }
): boolean {
  const trimmed = text.trim();
  if (!trimmed) return false;
  if (voiceMutedState && !options?.ignoreMute) {
    return false;
  }
  if (microphoneActiveLock) {
    return false;
  }

  stopSpeaking();
  const epoch = activeSpeechEpoch;
  const speedMode = resolveSpeedParam(options);
  const langChoice = options?.lang ?? 'auto';
  const token = speechTokenGetter?.();

  if (Platform.OS === 'web' && typeof Audio !== 'undefined' && speechApiUrl && token) {
    notifySpeechState(true, trimmed);
    options?.onStart?.();
    void (async () => {
      try {
        const blobUrl = await fetchNaturalTtsUrl(trimmed, langChoice, speedMode);
        if (epoch !== activeSpeechEpoch) return;
        if (!blobUrl) {
          speakViaBrowserSynthesis(trimmed, options, epoch);
          return;
        }
        const audio = new Audio(blobUrl);
        activeHtmlAudio = audio;
        audio.onended = () => {
          if (epoch !== activeSpeechEpoch) return;
          activeHtmlAudio = null;
          notifySpeechState(false, '');
          options?.onEnd?.();
        };
        audio.onerror = () => {
          if (epoch !== activeSpeechEpoch) return;
          activeHtmlAudio = null;
          speakViaBrowserSynthesis(trimmed, options, epoch);
        };
        await audio.play();
      } catch {
        if (epoch !== activeSpeechEpoch) return;
        activeHtmlAudio = null;
        speakViaBrowserSynthesis(trimmed, options, epoch);
      }
    })();
    return true;
  }

  return speakViaBrowserSynthesis(trimmed, options, epoch);
}

export interface ControlledTtsPlayer {
  pause: () => void;
  resume: () => Promise<void>;
  stop: () => void;
}

export function playControlledTtsAudio(
  text: string,
  options: {
    lang?: 'en' | 'ta' | 'auto';
    speedMode?: 'slow' | 'normal' | 'fast';
    rate?: number;
    onReady?: (durationSec: number) => void;
    onProgress?: (currentSec: number, durationSec: number) => void;
    onStateChange?: (playing: boolean) => void;
    onEnded?: () => void;
    onError?: () => void;
  }
): ControlledTtsPlayer {
  const trimmed = text.trim();
  const epoch = activeSpeechEpoch + 1;
  stopSpeaking();
  activeSpeechEpoch = epoch;

  if (!trimmed || microphoneActiveLock) {
    options.onStateChange?.(false);
    return {
      pause: () => {},
      resume: async () => {},
      stop: () => stopSpeaking(),
    };
  }

  let audioRef: HTMLAudioElement | null = null;
  let synthActive = false;
  let fallbackTimer: ReturnType<typeof setInterval> | null = null;
  let fallbackElapsed = 0;

  const rateVal =
    options.rate ?? (options.speedMode === 'slow' ? 0.72 : options.speedMode === 'fast' ? 1.05 : 0.86);
  const words = trimmed.split(/\s+/).filter(Boolean).length;
  const estTotal = Math.max(4, Math.round((words * 0.52) / Math.max(0.55, rateVal)));

  const clearFallbackTimer = () => {
    if (fallbackTimer !== null) {
      clearInterval(fallbackTimer);
      fallbackTimer = null;
    }
  };

  const startFallbackSynth = () => {
    if (epoch !== activeSpeechEpoch || microphoneActiveLock) return;
    synthActive = true;
    options.onReady?.(estTotal);
    fallbackElapsed = 0;
    options.onProgress?.(0, estTotal);
    speakViaBrowserSynthesis(
      trimmed,
      {
        lang: options.lang ?? 'en',
        rate: rateVal,
        pitch: 1.04,
        onStart: () => {
          if (epoch !== activeSpeechEpoch) return;
          options.onStateChange?.(true);
          clearFallbackTimer();
          fallbackTimer = setInterval(() => {
            if (epoch !== activeSpeechEpoch) {
              clearFallbackTimer();
              return;
            }
            fallbackElapsed = Math.min(estTotal, fallbackElapsed + 0.25);
            options.onProgress?.(fallbackElapsed, estTotal);
          }, 250);
        },
        onEnd: () => {
          clearFallbackTimer();
          if (epoch !== activeSpeechEpoch) return;
          synthActive = false;
          options.onProgress?.(estTotal, estTotal);
          options.onStateChange?.(false);
          options.onEnded?.();
        },
        onError: () => {
          clearFallbackTimer();
          if (epoch !== activeSpeechEpoch) return;
          synthActive = false;
          options.onStateChange?.(false);
          options.onError?.();
        },
      },
      epoch
    );
  };

  const speedMode = options.speedMode ?? resolveSpeedParam({ rate: rateVal });
  const token = speechTokenGetter?.();
  if (Platform.OS === 'web' && typeof Audio !== 'undefined' && speechApiUrl && token) {
    options.onStateChange?.(true);
    void (async () => {
      try {
        const blobUrl = await fetchNaturalTtsUrl(trimmed, options.lang ?? 'en', speedMode);
        if (epoch !== activeSpeechEpoch || microphoneActiveLock) return;
        if (!blobUrl) {
          startFallbackSynth();
          return;
        }
        const audio = new Audio(blobUrl);
        audioRef = audio;
        activeHtmlAudio = audio;

        const reportMeta = () => {
          const dur = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : estTotal;
          options.onReady?.(dur);
          options.onProgress?.(audio.currentTime || 0, dur);
        };
        audio.onloadedmetadata = reportMeta;
        audio.ontimeupdate = reportMeta;
        audio.onplay = () => {
          if (epoch !== activeSpeechEpoch) return;
          options.onStateChange?.(true);
        };
        audio.onpause = () => {
          if (epoch !== activeSpeechEpoch) return;
          if (!audio.ended) {
            options.onStateChange?.(false);
          }
        };
        audio.onended = () => {
          if (epoch !== activeSpeechEpoch) return;
          const dur = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : estTotal;
          activeHtmlAudio = null;
          options.onProgress?.(dur, dur);
          options.onStateChange?.(false);
          options.onEnded?.();
        };
        audio.onerror = () => {
          if (epoch !== activeSpeechEpoch) return;
          activeHtmlAudio = null;
          audioRef = null;
          startFallbackSynth();
        };
        await audio.play();
      } catch {
        if (epoch !== activeSpeechEpoch) return;
        activeHtmlAudio = null;
        audioRef = null;
        startFallbackSynth();
      }
    })();
  } else {
    startFallbackSynth();
  }

  return {
    pause: () => {
      clearFallbackTimer();
      if (audioRef) {
        try {
          audioRef.pause();
        } catch {
          // Ignore pause error
        }
      }
      if (synthActive && isSpeechSynthesisSupported()) {
        try {
          window.speechSynthesis.pause();
          options.onStateChange?.(false);
        } catch {
          // Ignore synth pause error
        }
      }
    },
    resume: async () => {
      if (microphoneActiveLock || epoch !== activeSpeechEpoch) return;
      if (audioRef) {
        try {
          await audioRef.play();
        } catch {
          // Ignore resume error
        }
      } else if (synthActive && isSpeechSynthesisSupported()) {
        try {
          window.speechSynthesis.resume();
          options.onStateChange?.(true);
        } catch {
          // Ignore synth resume error
        }
      }
    },
    stop: () => {
      clearFallbackTimer();
      audioRef = null;
      synthActive = false;
      stopSpeaking();
      options.onStateChange?.(false);
    },
  };
}

export interface AudioInputDeviceInfo {
  deviceId: string;
  label: string;
}

export async function detectAvailableMicrophones(): Promise<AudioInputDeviceInfo[]> {
  if (
    Platform.OS !== 'web' ||
    typeof navigator === 'undefined' ||
    !navigator.mediaDevices ||
    typeof navigator.mediaDevices.enumerateDevices !== 'function'
  ) {
    return [];
  }
  try {
    const devs = await navigator.mediaDevices.enumerateDevices();
    return devs
      .filter((d) => d.kind === 'audioinput')
      .map((d, idx) => ({
        deviceId: d.deviceId,
        label: d.label?.trim() || `Microphone ${idx + 1}`,
      }));
  } catch {
    return [];
  }
}

export async function openSafeMicrophoneStream(deviceId?: string): Promise<
  | { ok: true; stream: MediaStream }
  | {
      ok: false;
      reason: 'insecure' | 'denied' | 'not_found' | 'busy' | 'unsupported';
      message: string;
    }
> {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || typeof navigator === 'undefined') {
    return {
      ok: false,
      reason: 'unsupported',
      message: 'Microphone recording is supported on modern web browsers. Use the text box below anytime!',
    };
  }
  if (!window.isSecureContext) {
    return {
      ok: false,
      reason: 'insecure',
      message:
        'Microphone access requires HTTPS or http://localhost. Open DinoSpeak on localhost or HTTPS, or type your response below.',
    };
  }
  if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
    return {
      ok: false,
      reason: 'unsupported',
      message:
        'Browser media capture (MediaDevices) is unavailable. Update your browser or use the text input below.',
    };
  }

  const preferredConstraints: MediaStreamConstraints = deviceId
    ? { audio: { deviceId: { exact: deviceId }, echoCancellation: true, noiseSuppression: true } }
    : { audio: { echoCancellation: true, noiseSuppression: true } };

  try {
    const stream = await navigator.mediaDevices.getUserMedia(preferredConstraints);
    return { ok: true, stream };
  } catch (err) {
    // Retry with simplest { audio: true } in case specific constraints/deviceId failed
    if (deviceId || err instanceof OverconstrainedError) {
      try {
        const fallbackStream = await navigator.mediaDevices.getUserMedia({ audio: true });
        return { ok: true, stream: fallbackStream };
      } catch (fallbackErr) {
        err = fallbackErr;
      }
    }

    const errName = err instanceof Error ? err.name : '';
    if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError' || errName === 'SecurityError') {
      return {
        ok: false,
        reason: 'denied',
        message:
          'Microphone permission was denied. Click the lock/camera icon in your browser address bar, set Microphone to Allow, and retry — or type below!',
      };
    }
    if (errName === 'NotReadableError' || errName === 'TrackStartError' || errName === 'AbortError') {
      return {
        ok: false,
        reason: 'busy',
        message:
          'Your microphone appears busy in another tab/app or blocked by OS privacy settings. Close other mic apps and retry, or type your response below.',
      };
    }
    return {
      ok: false,
      reason: 'not_found',
      message:
        'No microphone input device detected ("No input devices found" in OS sound settings). Troubleshooting: (1) Plug in a headset/USB microphone, (2) Enable it under Windows Settings → System → Sound → Input & Privacy → Microphone, (3) Click Refresh Mics — or type your response in the text fallback below!',
    };
  }
}

export async function requestMicAndStartRecognition(callbacks: {
  onTranscript: (text: string, isFinal: boolean) => void;
  onError: (status: MicStartStatus, message: string) => void;
  onEnd: () => void;
  skipMicPrecheck?: boolean;
  continuous?: boolean;
  lang?: string;
}): Promise<MicStartResult> {
  // Ensure AI speech never interrupts or overlaps user microphone input
  stopSpeaking();

  const Ctor = getSpeechRecognitionCtor();
  if (!Ctor) {
    return {
      status: 'unsupported',
      message:
        'Voice recognition is not supported in this browser. Your audio still records cleanly, or type in the box below!',
    };
  }

  if (
    !callbacks.skipMicPrecheck &&
    typeof navigator !== 'undefined' &&
    navigator.mediaDevices &&
    typeof navigator.mediaDevices.getUserMedia === 'function'
  ) {
    const probe = await openSafeMicrophoneStream();
    if (!probe.ok) {
      return {
        status: probe.reason === 'denied' ? 'denied' : 'error',
        message: probe.message,
      };
    }
    probe.stream.getTracks().forEach((track) => track.stop());
  }

  try {
    const recognition = new Ctor();
    recognition.lang = callbacks.lang || 'en-IN';
    recognition.interimResults = true;
    recognition.continuous = callbacks.continuous ?? true;
    recognition.maxAlternatives = 1;

    recognition.onresult = (event) => {
      let combined = '';
      let hasFinal = false;
      for (let i = 0; i < event.results.length; i += 1) {
        const res = event.results[i];
        combined += res[0]?.transcript ?? '';
        if (res.isFinal) {
          hasFinal = true;
        }
      }
      callbacks.onTranscript(combined.trim(), hasFinal);
    };

    recognition.onerror = (event) => {
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        callbacks.onError(
          'denied',
          'Microphone permission was denied. Use the text box below anytime!'
        );
      } else if (event.error === 'no-speech') {
        callbacks.onError(
          'error',
          'I did not hear anything. Tap the microphone again or type your sentence below.'
        );
      } else {
        callbacks.onError(
          'error',
          'Voice capture stopped. You can retry the mic or type your answer below.'
        );
      }
    };

    recognition.onend = () => callbacks.onEnd();
    recognition.start();
    return { status: 'started', recognition };
  } catch {
    return {
      status: 'error',
      message:
        'Could not start voice recognition. Use the text fallback input below to continue!',
    };
  }
}

export function getPreferredAudioRecorderMimeType(): string | undefined {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return undefined;
  const RecorderCtor = (window as any).MediaRecorder;
  if (typeof RecorderCtor !== 'function' || typeof RecorderCtor.isTypeSupported !== 'function') {
    return undefined;
  }
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
  ];
  for (const mime of candidates) {
    try {
      if (RecorderCtor.isTypeSupported(mime)) {
        return mime;
      }
    } catch {
      // Ignore MIME check errors
    }
  }
  return undefined;
}
