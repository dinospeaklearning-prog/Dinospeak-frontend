import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import {
  AudioInputDeviceInfo,
  detectAvailableMicrophones,
  getPreferredAudioRecorderMimeType,
  isSpeechRecognitionSupported,
  openSafeMicrophoneStream,
  requestMicAndStartRecognition,
  setMicrophoneActiveGuard,
  SpeechRecognitionInstance,
  stopSpeaking,
} from '../utils/speechSupport';

export type AdaptiveRecorderPhase =
  | 'ready'
  | 'listening'
  | 'recording'
  | 'processing'
  | 'feedback';

export type SttResultStatus = 'ok' | 'silent' | 'quota_exceeded' | 'unavailable';

export interface AdaptiveSpeechFinishResult {
  transcript: string;
  audioUrl: string | null;
  durationSec: number;
  isSilent: boolean;
  sttStatus: SttResultStatus;
  sttMessage: string;
}

export interface UseAdaptiveSpeechRecorderOptions {
  apiUrl: string;
  authToken: string | null;
  silenceMode: 'word' | 'sentence';
  maxDurationSec?: number;
  onAutoResult: (result: AdaptiveSpeechFinishResult) => void | Promise<void>;
  onSilentAttempt?: (message: string) => void;
}

const IDLE_BARS = [6, 10, 14, 18, 14, 10, 8, 12, 16, 12, 8, 6];

function extensionForMime(mime: string): string {
  const lower = mime.toLowerCase();
  if (lower.includes('mp4') || lower.includes('m4a')) return 'm4a';
  if (lower.includes('aac')) return 'aac';
  if (lower.includes('ogg')) return 'ogg';
  if (lower.includes('wav')) return 'wav';
  if (lower.includes('mpeg') || lower.includes('mp3')) return 'mp3';
  return 'webm';
}

function writeAsciiString(view: DataView, offset: number, str: string): void {
  for (let i = 0; i < str.length; i += 1) {
    view.setUint8(offset + i, str.charCodeAt(i));
  }
}

function encodeFloat32To16kWavBlob(samples: Float32Array, sampleRate: number): Blob {
  const dataLen = samples.length * 2;
  const buf = new ArrayBuffer(44 + dataLen);
  const view = new DataView(buf);
  writeAsciiString(view, 0, 'RIFF');
  view.setUint32(4, 36 + dataLen, true);
  writeAsciiString(view, 8, 'WAVE');
  writeAsciiString(view, 12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeAsciiString(view, 36, 'data');
  view.setUint32(40, dataLen, true);

  let offset = 44;
  for (let i = 0; i < samples.length; i += 1) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
    offset += 2;
  }
  return new Blob([buf], { type: 'audio/wav' });
}

async function prepareUploadAudioBlob(
  blob: Blob,
  fallbackMime: string
): Promise<{ uploadBlob: Blob; filename: string; isSilent: boolean }> {
  const cleanMime = (blob.type || fallbackMime || 'audio/webm').split(';')[0].trim() || 'audio/webm';
  if (typeof window === 'undefined') {
    return { uploadBlob: blob, filename: `voice.${extensionForMime(cleanMime)}`, isSilent: false };
  }
  const AudioCtx = (window as any).AudioContext || (window as any).webkitAudioContext;
  const OfflineCtx = (window as any).OfflineAudioContext || (window as any).webkitOfflineAudioContext;
  if (!AudioCtx || !OfflineCtx || typeof blob.arrayBuffer !== 'function') {
    return { uploadBlob: blob, filename: `voice.${extensionForMime(cleanMime)}`, isSilent: false };
  }

  let tmpCtx: AudioContext | null = null;
  try {
    const rawBuf = await blob.arrayBuffer();
    tmpCtx = new AudioCtx() as AudioContext;
    const decoded = await tmpCtx.decodeAudioData(rawBuf.slice(0));
    const targetRate = 16000;
    const targetLen = Math.max(1, Math.ceil(decoded.duration * targetRate));
    const offline = new OfflineCtx(1, targetLen, targetRate) as OfflineAudioContext;
    const src = offline.createBufferSource();
    src.buffer = decoded;
    src.connect(offline.destination);
    src.start(0);
    const rendered = await offline.startRendering();
    const channelData = rendered.getChannelData(0);

    let peak = 0;
    for (let i = 0; i < channelData.length; i += 1) {
      const v = Math.abs(channelData[i]);
      if (v > peak) peak = v;
    }
    if (peak < 0.002) {
      return { uploadBlob: blob, filename: 'voice.wav', isSilent: true };
    }
    return {
      uploadBlob: encodeFloat32To16kWavBlob(channelData, targetRate),
      filename: 'voice.wav',
      isSilent: false,
    };
  } catch (decodeErr) {
    console.warn('[DinoSpeak Audio] Client WAV transcode skipped, uploading native blob:', decodeErr);
    return { uploadBlob: blob, filename: `voice.${extensionForMime(cleanMime)}`, isSilent: false };
  } finally {
    if (tmpCtx) {
      try {
        await tmpCtx.close();
      } catch {
        // Ignore close errors
      }
    }
  }
}

export function useAdaptiveSpeechRecorder({
  apiUrl,
  authToken,
  silenceMode,
  maxDurationSec = silenceMode === 'word' ? 15 : 60,
  onAutoResult,
  onSilentAttempt,
}: UseAdaptiveSpeechRecorderOptions) {
  const silenceStopMs = silenceMode === 'word' ? 1750 : 3000;
  const maxPreSpeechWaitMs = 15000;

  const [phase, setPhase] = useState<AdaptiveRecorderPhase>('ready');
  const [elapsedSec, setElapsedSec] = useState(0);
  const [liveTranscript, setLiveTranscript] = useState('');
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [waveLevels, setWaveLevels] = useState<number[]>(IDLE_BARS);
  const [availableMics, setAvailableMics] = useState<AudioInputDeviceInfo[]>([]);
  const [selectedMicId, setSelectedMicId] = useState<string>('');
  const [isReplaying, setIsReplaying] = useState(false);

  const activeSessionRef = useRef(false);
  const sessionTokenIdRef = useRef(0);
  const speechStartedRef = useRef(false);
  const speechStartWallMsRef = useRef(0);
  const lastVoiceWallMsRef = useRef(0);
  const listenStartWallMsRef = useRef(0);
  const peakRmsRef = useRef(0);
  const speechFramesRef = useRef(0);
  const ambientSamplesRef = useRef<number[]>([]);
  const noiseFloorRef = useRef(0.011);
  const speechRecDisabledForSessionRef = useRef(false);
  const speechRecRestartsRef = useRef(0);
  const speechRecLangRef = useRef<'en-IN' | 'en-US'>('en-IN');

  const committedTextRef = useRef('');
  const currentSegmentTextRef = useRef('');
  const combinedTranscriptRef = useRef('');

  const mediaStreamRef = useRef<MediaStream | null>(null);
  const mediaRecorderRef = useRef<any>(null);
  const preferredMimeRef = useRef<string>('audio/webm');
  const audioChunksRef = useRef<Blob[]>([]);
  const lastRecordedBlobRef = useRef<Blob | null>(null);
  const lastDurationSecRef = useRef<number>(1);
  const speechRecRef = useRef<SpeechRecognitionInstance | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const audioCtxWorkingRef = useRef(false);
  const rafIdRef = useRef<number | null>(null);
  const durationTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const playbackAudioRef = useRef<HTMLAudioElement | null>(null);
  const recordedUrlRef = useRef<string | null>(null);

  const onAutoResultRef = useRef(onAutoResult);
  const onSilentAttemptRef = useRef(onSilentAttempt);
  useEffect(() => {
    onAutoResultRef.current = onAutoResult;
    onSilentAttemptRef.current = onSilentAttempt;
  }, [onAutoResult, onSilentAttempt]);

  const stopReplay = useCallback(() => {
    if (playbackAudioRef.current) {
      try {
        playbackAudioRef.current.pause();
        playbackAudioRef.current.currentTime = 0;
      } catch {
        // Ignore reset error
      }
      playbackAudioRef.current = null;
    }
    setIsReplaying(false);
  }, []);

  const releaseAudioUrl = useCallback((urlToRevoke?: string | null) => {
    const target = urlToRevoke ?? recordedUrlRef.current;
    if (target && Platform.OS === 'web' && typeof URL !== 'undefined' && target.startsWith('blob:')) {
      try {
        URL.revokeObjectURL(target);
      } catch {
        // Ignore URL cleanup errors
      }
    }
    if (!urlToRevoke) {
      recordedUrlRef.current = null;
      lastRecordedBlobRef.current = null;
      setRecordedUrl(null);
    }
  }, []);

  const releaseMicResources = useCallback(() => {
    setMicrophoneActiveGuard(false);
    if (durationTimerRef.current !== null) {
      clearInterval(durationTimerRef.current);
      durationTimerRef.current = null;
    }
    if (rafIdRef.current !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }
    if (audioCtxRef.current) {
      try {
        void audioCtxRef.current.close();
      } catch {
        // Ignore AudioContext close error
      }
      audioCtxRef.current = null;
    }
    audioCtxWorkingRef.current = false;
    if (speechRecRef.current) {
      try {
        speechRecRef.current.onend = null;
        speechRecRef.current.onresult = null;
        speechRecRef.current.onerror = null;
        speechRecRef.current.stop();
      } catch {
        // Ignore recognition stop errors
      }
      speechRecRef.current = null;
    }
    if (mediaStreamRef.current) {
      try {
        mediaStreamRef.current.getTracks().forEach((tr) => tr.stop());
      } catch {
        // Ignore stream stop error
      }
      mediaStreamRef.current = null;
    }
    setWaveLevels(IDLE_BARS);
  }, []);

  useEffect(() => {
    void detectAvailableMicrophones().then((mics) => {
      setAvailableMics(mics);
      if (mics.length > 0 && !selectedMicId) {
        setSelectedMicId(mics[0].deviceId);
      }
    });
  }, [selectedMicId]);

  const requestBackendTranscription = useCallback(
    async (
      blob: Blob,
      runId: number
    ): Promise<{
      transcript: string;
      status: SttResultStatus;
      message: string;
    }> => {
      if (!authToken) {
        console.warn('[DinoSpeak STT] Skipping backend STT: missing student auth token.');
        return {
          transcript: '',
          status: 'unavailable',
          message: "Couldn't check your voice. Let's try again!",
        };
      }
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        console.warn('[DinoSpeak STT] Device browser reports navigator.onLine === false.');
        return {
          transcript: '',
          status: 'unavailable',
          message: 'No internet connection. Connect to the internet and try again!',
        };
      }

      const prepared = await prepareUploadAudioBlob(blob, preferredMimeRef.current || 'audio/webm');
      if (runId !== sessionTokenIdRef.current) {
        return { transcript: '', status: 'unavailable', message: '' };
      }
      if (prepared.isSilent) {
        return {
          transcript: '',
          status: 'silent',
          message: "We couldn't hear you clearly. Let's try again!",
        };
      }

      const maxAttempts = 2;
      for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
        try {
          const formData = new FormData();
          formData.append('file', prepared.uploadBlob, prepared.filename);

          const res = await fetch(`${apiUrl}/student/modules/transcribe-audio`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${authToken}` },
            body: formData,
          });
          if (runId !== sessionTokenIdRef.current) {
            return { transcript: '', status: 'unavailable', message: '' };
          }
          if ((res.status === 502 || res.status === 503 || res.status === 504) && attempt < maxAttempts) {
            console.warn(`[DinoSpeak STT] Transient HTTP ${res.status}; retrying automatically...`);
            await new Promise((r) => setTimeout(r, 900));
            continue;
          }
          if (!res.ok) {
            console.warn(
              `[DinoSpeak STT] Endpoint HTTP ${res.status} (${prepared.uploadBlob.type}, ${prepared.uploadBlob.size} bytes)`
            );
            return {
              transcript: '',
              status: res.status === 429 ? 'quota_exceeded' : 'unavailable',
              message:
                res.status === 429
                  ? 'Voice helper is resting right now. Wait a moment and tap Retry!'
                  : "Couldn't check your voice right now. Let's try again!",
            };
          }
          const payload = await res.json().catch(() => null);
          if (!payload) {
            console.warn('[DinoSpeak STT] Invalid JSON response from /transcribe-audio');
            return {
              transcript: '',
              status: 'unavailable',
              message: "Couldn't check your voice right now. Let's try again!",
            };
          }
          if (payload.status && payload.status !== 'ok') {
            console.warn('[DinoSpeak STT] Backend status:', payload.status, payload.error_code || '', payload.engine_source || '');
          }
          const parsedTxt = String(payload.transcript || '').trim();
          const st: SttResultStatus =
            payload.status === 'ok' || payload.status === 'silent' || payload.status === 'quota_exceeded' || payload.status === 'unavailable'
              ? payload.status
              : parsedTxt
                ? 'ok'
                : 'unavailable';
          if (st === 'unavailable' && !parsedTxt && attempt < maxAttempts && payload.error_code !== 'missing_api_key') {
            await new Promise((r) => setTimeout(r, 900));
            continue;
          }
          return {
            transcript: parsedTxt,
            status: st,
            message: String(payload.message || ''),
          };
        } catch (err) {
          console.warn(`[DinoSpeak STT] Network fetch exception (attempt ${attempt}/${maxAttempts}):`, err);
          if (attempt < maxAttempts) {
            await new Promise((r) => setTimeout(r, 900));
            continue;
          }
          return {
            transcript: '',
            status: 'unavailable',
            message: "Couldn't check your voice right now. Let's try again!",
          };
        }
      }
      return {
        transcript: '',
        status: 'unavailable',
        message: "Couldn't check your voice right now. Let's try again!",
      };
    },
    [apiUrl, authToken]
  );

  const finishCapturePipeline = useCallback(
    async (recordedBlob: Blob | null, runId: number) => {
      if (runId !== sessionTokenIdRef.current) return;

      const liveTxt = combinedTranscriptRef.current.trim();
      const rawDur = speechStartedRef.current
        ? Math.max(1, Math.round((Date.now() - speechStartWallMsRef.current) / 1000))
        : Math.max(1, Math.round((Date.now() - listenStartWallMsRef.current) / 1000));
      const hadVoiceEnergy = peakRmsRef.current >= 0.012 && speechFramesRef.current >= 2;
      const hasRecordedAudio = Boolean(recordedBlob && recordedBlob.size >= 1600);
      // Allow server STT to verify whenever we captured substantial audio (even if mobile AudioContext was quiet/suspended)
      const hasAnySpeech = Boolean(liveTxt) || hadVoiceEnergy || (!audioCtxWorkingRef.current && hasRecordedAudio) || Boolean(recordedBlob && recordedBlob.size >= 3600);

      if (!hasAnySpeech) {
        releaseAudioUrl();
        setPhase('ready');
        const msg = "We couldn't hear you clearly. Let's try again!";
        setNotice(msg);
        onSilentAttemptRef.current?.(msg);
        return;
      }

      let nextBlobUrl: string | null = null;
      if (recordedBlob && recordedBlob.size > 400 && Platform.OS === 'web' && typeof URL !== 'undefined') {
        releaseAudioUrl();
        nextBlobUrl = URL.createObjectURL(recordedBlob);
        recordedUrlRef.current = nextBlobUrl;
        lastRecordedBlobRef.current = recordedBlob;
        lastDurationSecRef.current = rawDur;
        setRecordedUrl(nextBlobUrl);
      }

      let resolvedTranscript = liveTxt;
      let sttStatus: SttResultStatus = liveTxt ? 'ok' : 'unavailable';
      let sttMessage = '';

      if (!resolvedTranscript && recordedBlob && recordedBlob.size >= 700) {
        setPhase('processing');
        const sttRes = await requestBackendTranscription(recordedBlob, runId);
        if (runId !== sessionTokenIdRef.current) return;
        resolvedTranscript = sttRes.transcript;
        sttStatus = sttRes.status;
        sttMessage = sttRes.message;
      }

      if (runId !== sessionTokenIdRef.current) return;

      if (sttStatus === 'silent' && !resolvedTranscript) {
        releaseAudioUrl();
        setPhase('ready');
        const msg = sttMessage || "We couldn't hear you clearly. Let's try again!";
        setNotice(msg);
        onSilentAttemptRef.current?.(msg);
        return;
      }

      if (resolvedTranscript) {
        combinedTranscriptRef.current = resolvedTranscript;
        setLiveTranscript(resolvedTranscript);
        setNotice(null);
      } else {
        setNotice(sttMessage || "Couldn't check your voice. Let's try again!");
      }

      setPhase('processing');
      await onAutoResultRef.current({
        transcript: resolvedTranscript,
        audioUrl: nextBlobUrl,
        durationSec: Math.max(1, rawDur),
        isSilent: false,
        sttStatus,
        sttMessage: sttMessage || "Couldn't check your voice. Let's try again!",
      });
      if (runId === sessionTokenIdRef.current) {
        setPhase('feedback');
      }
    },
    [releaseAudioUrl, requestBackendTranscription]
  );

  const retryTranscription = useCallback(async () => {
    const blob = lastRecordedBlobRef.current;
    const url = recordedUrlRef.current;
    if (!blob || !url || activeSessionRef.current) return;

    const runId = sessionTokenIdRef.current;
    setNotice(null);
    setPhase('processing');
    const sttRes = await requestBackendTranscription(blob, runId);
    if (runId !== sessionTokenIdRef.current) return;

    if (sttRes.status === 'silent' && !sttRes.transcript) {
      const msg = sttRes.message || "We couldn't hear you clearly. Let's try again!";
      setNotice(msg);
      setPhase('ready');
      onSilentAttemptRef.current?.(msg);
      return;
    }

    if (sttRes.transcript) {
      combinedTranscriptRef.current = sttRes.transcript;
      setLiveTranscript(sttRes.transcript);
      setNotice(null);
    } else {
      setNotice(sttRes.message || "Couldn't check your voice. Let's try again!");
    }

    await onAutoResultRef.current({
      transcript: sttRes.transcript,
      audioUrl: url,
      durationSec: lastDurationSecRef.current,
      isSilent: false,
      sttStatus: sttRes.status,
      sttMessage: sttRes.message || "Couldn't check your voice. Let's try again!",
    });
    if (runId === sessionTokenIdRef.current) {
      setPhase('feedback');
    }
  }, [requestBackendTranscription]);

  const stopRecording = useCallback(() => {
    if (!activeSessionRef.current) return;
    activeSessionRef.current = false;
    const runId = sessionTokenIdRef.current;

    if (durationTimerRef.current !== null) {
      clearInterval(durationTimerRef.current);
      durationTimerRef.current = null;
    }

    const recorder = mediaRecorderRef.current;
    mediaRecorderRef.current = null;
    if (recorder && recorder.state !== 'inactive') {
      setPhase('processing');
      try {
        if (typeof recorder.requestData === 'function') {
          try {
            recorder.requestData();
          } catch {
            // Ignore optional flush
          }
        }
        recorder.stop();
        return;
      } catch {
        // Fallback below if stop threw
      }
    }

    releaseMicResources();
    void finishCapturePipeline(null, runId);
  }, [finishCapturePipeline, releaseMicResources]);

  const startRecording = useCallback(async () => {
    if (activeSessionRef.current) {
      stopRecording();
      return;
    }

    stopSpeaking();
    stopReplay();
    setNotice(null);

    const runId = sessionTokenIdRef.current + 1;
    sessionTokenIdRef.current = runId;
    activeSessionRef.current = true;
    speechStartedRef.current = false;
    speechStartWallMsRef.current = 0;
    lastVoiceWallMsRef.current = Date.now();
    listenStartWallMsRef.current = Date.now();
    peakRmsRef.current = 0;
    speechFramesRef.current = 0;
    ambientSamplesRef.current = [];
    noiseFloorRef.current = 0.011;
    speechRecDisabledForSessionRef.current = false;
    speechRecRestartsRef.current = 0;
    speechRecLangRef.current = 'en-IN';
    audioCtxWorkingRef.current = false;

    committedTextRef.current = '';
    currentSegmentTextRef.current = '';
    combinedTranscriptRef.current = '';
    setLiveTranscript('');
    setElapsedSec(0);

    setMicrophoneActiveGuard(true);

    if (Platform.OS !== 'web') {
      activeSessionRef.current = false;
      setMicrophoneActiveGuard(false);
      setPhase('ready');
      setNotice('Voice recording works in the web browser. Type your response below anytime!');
      return;
    }

    const micOpen = await openSafeMicrophoneStream(selectedMicId || undefined);
    if (runId !== sessionTokenIdRef.current) {
      if (micOpen.ok) micOpen.stream.getTracks().forEach((tr) => tr.stop());
      return;
    }
    if (!micOpen.ok) {
      activeSessionRef.current = false;
      setMicrophoneActiveGuard(false);
      setPhase('ready');
      setNotice(micOpen.message);
      return;
    }

    const stream = micOpen.stream;
    mediaStreamRef.current = stream;
    setPhase('listening');
    if (authToken && (typeof navigator === 'undefined' || navigator.onLine !== false)) {
      void fetch(`${apiUrl}/student/modules/stt-warmup`, {
        method: 'GET',
        headers: { Authorization: `Bearer ${authToken}` },
      }).catch(() => {});
    }
    void detectAvailableMicrophones().then((list) => {
      if (list.length > 0) setAvailableMics(list);
    });

    // 1. Setup MediaRecorder for reliable audio capture & server transcription fallback
    if (typeof window !== 'undefined' && typeof (window as any).MediaRecorder === 'function') {
      try {
        const RecorderCtor = (window as any).MediaRecorder;
        const mime = getPreferredAudioRecorderMimeType();
        preferredMimeRef.current = (mime || 'audio/webm').split(';')[0].trim() || 'audio/webm';
        const recorder = mime ? new RecorderCtor(stream, { mimeType: mime }) : new RecorderCtor(stream);
        audioChunksRef.current = [];
        recorder.ondataavailable = (ev: any) => {
          if (ev?.data && ev.data.size > 0) {
            audioChunksRef.current.push(ev.data);
          }
        };
        recorder.onstop = () => {
          const recMime = (recorder.mimeType || preferredMimeRef.current || 'audio/webm').split(';')[0].trim();
          const chunks = audioChunksRef.current.slice();
          audioChunksRef.current = [];
          const blob = chunks.length > 0 ? new Blob(chunks, { type: recMime || 'audio/webm' }) : null;
          releaseMicResources();
          void finishCapturePipeline(blob, runId);
        };
        mediaRecorderRef.current = recorder;
        recorder.start(250);
      } catch (recErr) {
        console.warn('[DinoSpeak MediaRecorder] failed to start:', recErr);
        mediaRecorderRef.current = null;
      }
    }

    // 2. Setup Real RMS Waveform + Adaptive VAD Loop
    const AudioCtxCtor =
      typeof window !== 'undefined'
        ? (window as any).AudioContext || (window as any).webkitAudioContext
        : null;
    if (AudioCtxCtor) {
      try {
        const ctx = new AudioCtxCtor() as AudioContext;
        audioCtxRef.current = ctx;
        if (ctx.state === 'suspended') {
          void ctx.resume().catch(() => {});
        }
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        source.connect(analyser);
        const timeData = new Uint8Array(analyser.fftSize);
        const freqData = new Uint8Array(analyser.frequencyBinCount);

        const tick = () => {
          if (!activeSessionRef.current || runId !== sessionTokenIdRef.current) return;
          analyser.getByteTimeDomainData(timeData);
          analyser.getByteFrequencyData(freqData);

          let sumSq = 0;
          for (let i = 0; i < timeData.length; i += 1) {
            const norm = (timeData[i] - 128) / 128;
            sumSq += norm * norm;
          }
          const rms = Math.sqrt(sumSq / timeData.length);
          if (rms > 0.0005) {
            audioCtxWorkingRef.current = true;
          }
          const now = Date.now();

          if (!speechStartedRef.current && now - listenStartWallMsRef.current < 320) {
            ambientSamplesRef.current.push(rms);
            const avg =
              ambientSamplesRef.current.reduce((a, b) => a + b, 0) /
              Math.max(1, ambientSamplesRef.current.length);
            noiseFloorRef.current = Math.min(0.032, Math.max(0.006, avg));
          } else {
            const speechThreshold = Math.max(noiseFloorRef.current * 1.9, 0.012);
            if (rms > speechThreshold) {
              lastVoiceWallMsRef.current = now;
              peakRmsRef.current = Math.max(peakRmsRef.current, rms);
              speechFramesRef.current += 1;
              if (!speechStartedRef.current && speechFramesRef.current >= 2) {
                speechStartedRef.current = true;
                speechStartWallMsRef.current = now;
                setPhase('recording');
              }
            }
          }

          setWaveLevels(
            Array.from({ length: 12 }, (_, idx) => {
              const bin = freqData[(idx * 2) % Math.max(1, freqData.length)] || 0;
              const energy = Math.max(bin / 255, Math.min(1, rms * 5.2));
              return Math.max(6, Math.min(34, Math.round(6 + energy * 28)));
            })
          );

          rafIdRef.current = requestAnimationFrame(tick);
        };
        rafIdRef.current = requestAnimationFrame(tick);
      } catch (ctxErr) {
        console.warn('[DinoSpeak AudioContext] unavailable:', ctxErr);
      }
    }

    // 3. Adaptive Silence Detection & Real Recording Duration Timer
    durationTimerRef.current = setInterval(() => {
      if (!activeSessionRef.current || runId !== sessionTokenIdRef.current) return;
      const now = Date.now();
      if (speechStartedRef.current) {
        const elapsed = Math.max(0, Math.round((now - speechStartWallMsRef.current) / 1000));
        setElapsedSec(elapsed);
        if (elapsed >= maxDurationSec || now - lastVoiceWallMsRef.current >= silenceStopMs) {
          stopRecording();
        }
      } else {
        // Show elapsed wait timer if AudioContext is quiet/suspended while user speaks
        const waitSec = Math.floor((now - listenStartWallMsRef.current) / 1000);
        if (waitSec >= 1) {
          setElapsedSec(waitSec);
        }
        if (now - listenStartWallMsRef.current >= maxPreSpeechWaitMs) {
          stopRecording();
        }
      }
    }, 200);

    // 4. Optional Native Browser SpeechRecognition alongside MediaRecorder (guarded against Android/mobile error loops)
    const launchRecognition = () => {
      if (
        !activeSessionRef.current ||
        runId !== sessionTokenIdRef.current ||
        speechRecDisabledForSessionRef.current ||
        !isSpeechRecognitionSupported()
      ) {
        return;
      }
      void requestMicAndStartRecognition({
        skipMicPrecheck: true,
        continuous: silenceMode === 'sentence',
        lang: speechRecLangRef.current,
        onTranscript: (segText, isFinal) => {
          if (!activeSessionRef.current || runId !== sessionTokenIdRef.current) return;
          const cleanSeg = segText.trim();
          currentSegmentTextRef.current = cleanSeg;
          const merged = `${committedTextRef.current} ${cleanSeg}`.trim();
          combinedTranscriptRef.current = merged;
          setLiveTranscript(merged);
          if (cleanSeg) {
            lastVoiceWallMsRef.current = Date.now();
            if (!speechStartedRef.current) {
              speechStartedRef.current = true;
              speechStartWallMsRef.current = Date.now();
              setPhase('recording');
            }
          }
          if (isFinal && cleanSeg) {
            committedTextRef.current = merged;
            currentSegmentTextRef.current = '';
          }
        },
        onError: (status, msg, rawCode) => {
          if (status === 'denied') {
            speechRecDisabledForSessionRef.current = true;
            setNotice(msg);
            stopRecording();
            return;
          }
          if (rawCode === 'language-not-supported' && speechRecLangRef.current === 'en-IN') {
            speechRecLangRef.current = 'en-US';
            return;
          }
          if (rawCode === 'audio-capture' || rawCode === 'aborted' || rawCode === 'network' || rawCode === 'service-not-allowed') {
            // Let MediaRecorder continue recording uninterrupted and transcribe via backend on stop
            speechRecDisabledForSessionRef.current = true;
          }
        },
        onEnd: () => {
          speechRecRef.current = null;
          if (currentSegmentTextRef.current.trim()) {
            committedTextRef.current = `${committedTextRef.current} ${currentSegmentTextRef.current.trim()}`.trim();
            currentSegmentTextRef.current = '';
            combinedTranscriptRef.current = committedTextRef.current;
            setLiveTranscript(committedTextRef.current);
          }
          if (
            activeSessionRef.current &&
            runId === sessionTokenIdRef.current &&
            !speechRecDisabledForSessionRef.current &&
            speechRecRestartsRef.current < 4
          ) {
            speechRecRestartsRef.current += 1;
            setTimeout(() => {
              if (activeSessionRef.current && runId === sessionTokenIdRef.current && !speechRecDisabledForSessionRef.current) {
                launchRecognition();
              }
            }, 150);
          }
        },
      }).then((res) => {
        if (res.status === 'started' && res.recognition && activeSessionRef.current && runId === sessionTokenIdRef.current) {
          speechRecRef.current = res.recognition;
        }
      });
    };

    launchRecognition();
  }, [
    finishCapturePipeline,
    maxDurationSec,
    maxPreSpeechWaitMs,
    releaseMicResources,
    selectedMicId,
    silenceMode,
    silenceStopMs,
    stopRecording,
    stopReplay,
  ]);

  const toggleReplay = useCallback(() => {
    if (!recordedUrl || Platform.OS !== 'web') return;
    if (isReplaying) {
      stopReplay();
      return;
    }
    stopSpeaking();
    try {
      const el = new Audio(recordedUrl);
      playbackAudioRef.current = el;
      setIsReplaying(true);
      el.onended = () => {
        setIsReplaying(false);
        playbackAudioRef.current = null;
      };
      el.onerror = () => {
        setIsReplaying(false);
        playbackAudioRef.current = null;
      };
      void el.play();
    } catch {
      setIsReplaying(false);
    }
  }, [isReplaying, recordedUrl, stopReplay]);

  const resetForRetry = useCallback(() => {
    activeSessionRef.current = false;
    sessionTokenIdRef.current += 1;
    releaseMicResources();
    stopReplay();
    releaseAudioUrl();
    committedTextRef.current = '';
    currentSegmentTextRef.current = '';
    combinedTranscriptRef.current = '';
    setLiveTranscript('');
    setElapsedSec(0);
    setNotice(null);
    setPhase('ready');
  }, [releaseAudioUrl, releaseMicResources, stopReplay]);

  useEffect(() => {
    return () => {
      activeSessionRef.current = false;
      sessionTokenIdRef.current += 1;
      releaseMicResources();
      stopReplay();
      releaseAudioUrl();
    };
  }, [releaseAudioUrl, releaseMicResources, stopReplay]);

  return {
    phase,
    setPhase,
    elapsedSec,
    liveTranscript,
    setLiveTranscript,
    recordedUrl,
    hasSavedRecording: Boolean(recordedUrl && lastRecordedBlobRef.current),
    notice,
    setNotice,
    waveLevels,
    availableMics,
    selectedMicId,
    setSelectedMicId,
    isReplaying,
    isListeningOrRecording: phase === 'listening' || phase === 'recording',
    startRecording,
    stopRecording,
    retryTranscription,
    toggleReplay,
    resetForRetry,
  };
}
