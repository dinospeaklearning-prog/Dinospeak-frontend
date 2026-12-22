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

export interface AdaptiveSpeechFinishResult {
  transcript: string;
  audioUrl: string | null;
  durationSec: number;
  isSilent: boolean;
  sttStatus: 'ok' | 'silent' | 'unavailable';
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
  const noiseFloorRef = useRef(0.012);

  const committedTextRef = useRef('');
  const currentSegmentTextRef = useRef('');
  const combinedTranscriptRef = useRef('');

  const mediaStreamRef = useRef<MediaStream | null>(null);
  const mediaRecorderRef = useRef<any>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const speechRecRef = useRef<SpeechRecognitionInstance | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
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

  const finishCapturePipeline = useCallback(
    async (recordedBlob: Blob | null, runId: number) => {
      if (runId !== sessionTokenIdRef.current) return;

      const liveTxt = combinedTranscriptRef.current.trim();
      const durSec = speechStartedRef.current
        ? Math.max(1, Math.round((Date.now() - speechStartWallMsRef.current) / 1000))
        : 0;
      const hadVoiceEnergy = peakRmsRef.current >= 0.018 && speechFramesRef.current >= 2;
      const hasAnySpeech = Boolean(liveTxt) || hadVoiceEnergy;

      // Silent recording guard: never save bogus audio or allow passing with empty silence
      if (!hasAnySpeech) {
        releaseAudioUrl();
        setPhase('ready');
        const msg =
          'No clear voice detected (silent recording). Speak slightly louder closer to your microphone and try again!';
        setNotice(msg);
        onSilentAttemptRef.current?.(msg);
        return;
      }

      let nextBlobUrl: string | null = null;
      if (recordedBlob && recordedBlob.size > 400 && Platform.OS === 'web' && typeof URL !== 'undefined') {
        releaseAudioUrl();
        nextBlobUrl = URL.createObjectURL(recordedBlob);
        recordedUrlRef.current = nextBlobUrl;
        setRecordedUrl(nextBlobUrl);
      }

      let resolvedTranscript = liveTxt;
      let sttStatus: 'ok' | 'silent' | 'unavailable' = liveTxt ? 'ok' : 'unavailable';
      let sttMessage = '';

      // If browser SpeechRecognition missed/unavailable, try free backend speech fallback from in-memory audio blob
      if (!resolvedTranscript && recordedBlob && recordedBlob.size > 900 && authToken) {
        setPhase('processing');
        try {
          const formData = new FormData();
          const mime = recordedBlob.type || 'audio/webm';
          const ext = mime.includes('mp4') ? 'm4a' : mime.includes('ogg') ? 'ogg' : 'webm';
          formData.append('file', recordedBlob, `voice.${ext}`);
          const res = await fetch(`${apiUrl}/student/modules/transcribe-audio`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${authToken}` },
            body: formData,
          });
          if (runId !== sessionTokenIdRef.current) return;
          if (res.ok) {
            const payload = await res.json().catch(() => null);
            if (payload) {
              resolvedTranscript = String(payload.transcript || '').trim();
              sttStatus = payload.status || (resolvedTranscript ? 'ok' : 'unavailable');
              sttMessage = String(payload.message || '');
            }
          }
        } catch {
          // Keep graceful unavailable notice below
        }
      }

      if (runId !== sessionTokenIdRef.current) return;

      if (sttStatus === 'silent' && !resolvedTranscript) {
        releaseAudioUrl();
        setPhase('ready');
        const msg =
          sttMessage ||
          'Only silence or background noise was heard. Please speak clearly near your microphone and try again!';
        setNotice(msg);
        onSilentAttemptRef.current?.(msg);
        return;
      }

      if (resolvedTranscript) {
        combinedTranscriptRef.current = resolvedTranscript;
        setLiveTranscript(resolvedTranscript);
      } else if (sttMessage) {
        setNotice(sttMessage);
      }

      setPhase('processing');
      await onAutoResultRef.current({
        transcript: resolvedTranscript,
        audioUrl: nextBlobUrl,
        durationSec: Math.max(1, durSec),
        isSilent: false,
        sttStatus,
        sttMessage,
      });
      if (runId === sessionTokenIdRef.current) {
        setPhase('feedback');
      }
    },
    [apiUrl, authToken, releaseAudioUrl]
  );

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
        recorder.stop();
        // recorder.onstop releases resources and triggers finishCapturePipeline(blob, runId)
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
    noiseFloorRef.current = 0.012;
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
      setNotice('Voice recording works best in the web browser or native mic update. Type your response below anytime!');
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
    void detectAvailableMicrophones().then((list) => {
      if (list.length > 0) setAvailableMics(list);
    });

    // 1. Setup MediaRecorder
    if (typeof window !== 'undefined' && typeof (window as any).MediaRecorder === 'function') {
      try {
        const RecorderCtor = (window as any).MediaRecorder;
        const mime = getPreferredAudioRecorderMimeType();
        const recorder = mime ? new RecorderCtor(stream, { mimeType: mime }) : new RecorderCtor(stream);
        audioChunksRef.current = [];
        recorder.ondataavailable = (ev: any) => {
          if (ev?.data && ev.data.size > 0) {
            audioChunksRef.current.push(ev.data);
          }
        };
        recorder.onstop = () => {
          const blob =
            audioChunksRef.current.length > 0
              ? new Blob(audioChunksRef.current, { type: recorder.mimeType || 'audio/webm' })
              : null;
          releaseMicResources();
          void finishCapturePipeline(blob, runId);
        };
        mediaRecorderRef.current = recorder;
        recorder.start(200);
      } catch {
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
          const now = Date.now();

          // Calibrate ambient room floor during initial 300ms while waiting
          if (!speechStartedRef.current && now - listenStartWallMsRef.current < 320) {
            ambientSamplesRef.current.push(rms);
            const avg =
              ambientSamplesRef.current.reduce((a, b) => a + b, 0) /
              Math.max(1, ambientSamplesRef.current.length);
            noiseFloorRef.current = Math.min(0.035, Math.max(0.008, avg));
          } else {
            const speechThreshold = Math.max(noiseFloorRef.current * 2.3, 0.02);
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
      } catch {
        // Ignore AudioContext setup failures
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
      } else if (now - listenStartWallMsRef.current >= maxPreSpeechWaitMs) {
        // Child didn't speak after 15 seconds — stop cleanly without forcing wrong answer
        stopRecording();
      }
    }, 200);

    // 4. Start Browser Web Speech API with multi-segment pause accumulation
    const launchRecognition = () => {
      if (!activeSessionRef.current || runId !== sessionTokenIdRef.current || !isSpeechRecognitionSupported()) {
        return;
      }
      void requestMicAndStartRecognition({
        skipMicPrecheck: true,
        continuous: silenceMode === 'sentence',
        lang: 'en-IN',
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
        onError: (status, msg) => {
          if (status === 'denied') {
            setNotice(msg);
            stopRecording();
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
          // If still within active recording window (e.g. pausing between sentences), restart seamlessly
          if (activeSessionRef.current && runId === sessionTokenIdRef.current) {
            setTimeout(() => {
              if (activeSessionRef.current && runId === sessionTokenIdRef.current) {
                launchRecognition();
              }
            }, 120);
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
    toggleReplay,
    resetForRetry,
  };
}
