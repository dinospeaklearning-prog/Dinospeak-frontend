/// <reference path="../../assets.d.ts" />
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import dinoBuddy from '../../assets/dino-buddy.webp';
import dinoTeacherLaptop from '../../assets/dino-teacher-laptop.webp';
import { useResponsive } from '../../hooks/useResponsive';
import { useAdBusyGuard } from '../ads/DinoAdvertisementContext';
import {
  useAchievementEngine,
  useCelebrationPauseGuard,
} from '../achievements/DinoAchievementContext';
import { useLanguage } from '../../theme/LanguageContext';
import { useRegisterBackStep } from '../../theme/NavigationHistoryContext';
import { radii } from '../../theme/tokens';
import { LiveQuizStateOut } from './AcademyTypes';
import { DinoLiveCompletionScreen, DinoLiveQuizPanel } from './DinoLiveQuizAndCompletion';
import {
  CLASS_HEADER_BOOKS_URI,
  STAGE_BOOKS_BL_URI,
  STAGE_LEAVES_BR_URI,
  STAGE_LEAVES_TL_URI,
  STAGE_PENCIL_CUP_BR_URI,
} from './LiveClassroomArtwork';

export interface LiveParticipantEntry {
  peer_id: string;
  role: string;
  user_id: number;
  display_name: string;
  is_online: boolean;
  hand_raised: boolean;
  mic_permitted: boolean;
  is_muted_by_teacher: boolean;
  joined_at: string;
  total_xp?: number;
  rank?: number;
}

export interface LiveChatEntry {
  id: number;
  sender_role: string;
  sender_user_id: number;
  sender_name: string;
  message_text: string;
  is_pinned: boolean;
  is_deleted: boolean;
  created_at: string;
}

export interface LiveSessionSummary {
  id: number;
  class_id: number;
  class_title: string;
  subject: string;
  class_level: number;
  class_label: string;
  is_course_batch_class?: boolean;
  course_name?: string;
  batch_name?: string;
  batch_code?: string;
  assigned_count?: number;
  board: string;
  chapter: string;
  topic: string;
  teacher_id?: number | null;
  teacher_name: string;
  teacher_photo_url?: string | null;
  teacher_peer_id: string;
  status: string;
  actual_started_at: string;
  actual_ended_at?: string | null;
  ended_by_role?: string | null;
  end_reason?: string;
  elapsed_seconds: number;
  camera_active: boolean;
  mic_active: boolean;
  screen_sharing_active: boolean;
  max_live_capacity: number;
  participant_count: number;
  teacher_online: boolean;
}

export interface LiveSyncPayload {
  session: LiveSessionSummary;
  self_peer_id: string;
  self_mic_permitted: boolean;
  self_muted_by_teacher: boolean;
  self_hand_raised: boolean;
  self_removed: boolean;
  participants: LiveParticipantEntry[];
  messages: LiveChatEntry[];
  signals: Array<{
    id: number;
    from_peer_id: string;
    to_peer_id: string;
    signal_type: string;
    payload: Record<string, unknown>;
    created_at: string;
  }>;
  last_signal_id: number;
  last_chat_id: number;
  live_quiz?: LiveQuizStateOut | null;
}

export interface LiveClassMaterialItem {
  title: string;
  file_url: string;
  file_type?: string;
  size_label?: string;
}

export interface DinoLiveClassroomStageProps {
  apiUrl: string;
  token: string;
  role: 'teacher' | 'student';
  classId: number;
  classTitle: string;
  classLevel: number;
  classLabel?: string;
  isCourseBatchClass?: boolean;
  courseName?: string;
  batchName?: string;
  subject: string;
  board: string;
  chapter?: string;
  topic?: string;
  descriptionText?: string;
  materialsJson?: LiveClassMaterialItem[];
  teacherName: string;
  teacherPhotoUrl?: string | null;
  scheduledDateIst?: string;
  startTimeIst?: string;
  endTimeIst?: string;
  durationMinutes?: number;
  maxParticipants?: number;
  initialStatus: string;
  onExitClassroom: (endedNormally?: boolean) => void;
  onGoBackWithoutEnding?: () => void;
  onSessionExpired?: () => void;
}

interface RemoteMediaMeta {
  camMid?: string | null;
  screenMid?: string | null;
  camStreamId?: string;
  screenStreamId?: string;
  cameraActive?: boolean;
  screenActive?: boolean;
  micActive?: boolean;
}

interface PeerMediaEntry {
  pc: RTCPeerConnection;
  camVideoSender: RTCRtpSender | null;
  screenVideoSender: RTCRtpSender | null;
  audioSender: RTCRtpSender | null;
  camMid: string | null;
  screenMid: string | null;
  camStreamId: string;
  screenStreamId: string;
  pendingIce: RTCIceCandidateInit[];
  pendingReneg: boolean;
  makingOffer: boolean;
  iceRestartAttempted: boolean;
}

function getDefaultRtcConfiguration(): RTCConfiguration {
  const servers: RTCIceServer[] = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
    { urls: 'stun:stun.cloudflare.com:3478' },
  ];
  try {
    const raw = (typeof process !== 'undefined' && process.env?.EXPO_PUBLIC_WEBRTC_ICE_SERVERS_JSON) || '';
    if (raw.trim()) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          if (item && item.urls) servers.push(item as RTCIceServer);
        }
      }
    }
  } catch {
    // ignore malformed optional ICE override
  }
  return { iceServers: servers, iceCandidatePoolSize: 4 };
}

const RTC_CONFIG: RTCConfiguration = getDefaultRtcConfiguration();

async function applySenderMediaQuality(sender: RTCRtpSender | null, mode: 'cam' | 'screen'): Promise<void> {
  if (!sender || typeof sender.getParameters !== 'function' || typeof sender.setParameters !== 'function') return;
  try {
    const params = sender.getParameters();
    if (!params.encodings || params.encodings.length === 0) {
      params.encodings = [{}];
    }
    params.encodings[0].maxBitrate = mode === 'screen' ? 2_200_000 : 1_200_000;
    params.encodings[0].maxFramerate = 30;
    try {
      (params as unknown as { degradationPreference?: string }).degradationPreference =
        mode === 'screen' ? 'maintain-resolution' : 'balanced';
    } catch {
      // some browsers omit degradationPreference
    }
    await sender.setParameters(params).catch(() => {});
  } catch {
    // non-fatal on older browsers
  }
}

function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function buildPhoto(apiUrl: string, photoUrl?: string | null): string | null {
  if (!photoUrl) return null;
  if (photoUrl.startsWith('http://') || photoUrl.startsWith('https://')) return photoUrl;
  return `${apiUrl.replace(/\/+$/, '')}${photoUrl.startsWith('/') ? photoUrl : `/${photoUrl}`}`;
}

export function DinoLiveClassroomStage({
  apiUrl,
  token,
  role,
  classId,
  classTitle,
  classLevel,
  classLabel,
  isCourseBatchClass = false,
  courseName = '',
  batchName = '',
  subject,
  board,
  chapter = '',
  topic = '',
  descriptionText = '',
  materialsJson = [],
  teacherName,
  teacherPhotoUrl,
  scheduledDateIst = '',
  startTimeIst = '',
  endTimeIst = '',
  durationMinutes = 45,
  maxParticipants = 12,
  initialStatus,
  onExitClassroom,
  onGoBackWithoutEnding,
  onSessionExpired,
}: DinoLiveClassroomStageProps) {
  const { width } = useResponsive();
  const { t } = useLanguage();
  const isDesktop = width >= 940;
  const isCompact = width < 640;

  // Classroom session & sync state
  const [phase, setPhase] = useState<'lobby' | 'live' | 'ended' | 'removed'>(
    role === 'student' ? 'live' : initialStatus === 'live' ? 'live' : 'lobby'
  );
  const [sessionInfo, setSessionInfo] = useState<LiveSessionSummary | null>(null);
  const [participants, setParticipants] = useState<LiveParticipantEntry[]>([]);
  const [messages, setMessages] = useState<LiveChatEntry[]>([]);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [rightTab, setRightTab] = useState<'chat' | 'participants' | 'quiz' | 'notes' | 'info'>('chat');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isFallbackFullscreen, setIsFallbackFullscreen] = useState(false);
  const [pipCorner, setPipCorner] = useState<'br' | 'bl' | 'tr'>('br');
  const [pipMinimized, setPipMinimized] = useState(false);
  const [pipSwapped, setPipSwapped] = useState(false);
  const [screenZoom, setScreenZoom] = useState<1 | 1.5 | 2>(1);
  const [iceReady, setIceReady] = useState(false);
  const [hasTurnRelay, setHasTurnRelay] = useState(false);
  const [iceLatencyMs, setIceLatencyMs] = useState<number | null>(null);
  const [videoConnectTimedOut, setVideoConnectTimedOut] = useState(false);
  const [micLevel, setMicLevel] = useState(0);
  const [waveformBars, setWaveformBars] = useState<number[]>([0.22, 0.22, 0.22, 0.22, 0.22, 0.22, 0.22, 0.22, 0.22]);
  const [liveQuiz, setLiveQuiz] = useState<LiveQuizStateOut | null>(null);
  const [batchRoster, setBatchRoster] = useState<{
    course_name?: string;
    batch_name?: string;
    total_assigned: number;
    connected_count: number;
    joined_count: number;
    not_joined_count: number;
    left_count: number;
    roster: Array<{
      student_id: number;
      student_code: string;
      student_name: string;
      class_level?: number;
      peer_id: string;
      status: string;
      hand_raised: boolean;
      mic_permitted: boolean;
      is_muted_by_teacher: boolean;
      joined_at?: string | null;
      left_at?: string | null;
      connected_seconds: number;
      total_xp?: number;
      rank?: number;
    }>;
  } | null>(null);
  const [selfPeerIdState, setSelfPeerIdState] = useState('');
  const lastQuizPromptRef = useRef<string>('');
  const [chatInput, setChatInput] = useState('');
  const [sendingChat, setSendingChat] = useState(false);
  const [startingLive, setStartingLive] = useState(false);
  const [endingLive, setEndingLive] = useState(false);
  const [confirmEndOpen, setConfirmEndOpen] = useState(false);
  const [confirmRemovePeer, setConfirmRemovePeer] = useState<LiveParticipantEntry | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [endReason, setEndReason] = useState('');
  const achEngine = useAchievementEngine();
  useAdBusyGuard('live_classroom_stage', role === 'student' && (phase === 'live' || phase === 'lobby'));
  useCelebrationPauseGuard('live_classroom_stage', role === 'student' && (phase === 'live' || phase === 'lobby'));

  // Device, Camera Selection & Real Media Verification states
  const [camSupported, setCamSupported] = useState(Platform.OS === 'web');
  const [camStatus, setCamStatus] = useState<'idle' | 'ready' | 'denied' | 'busy' | 'unavailable' | 'unsupported'>('idle');
  const [micStatus, setMicStatus] = useState<'idle' | 'ready' | 'denied' | 'busy' | 'unavailable' | 'unsupported'>('idle');
  const [videoDevices, setVideoDevices] = useState<Array<{ deviceId: string; label: string }>>([]);
  const [audioDevices, setAudioDevices] = useState<Array<{ deviceId: string; label: string }>>([]);
  const [selectedCameraId, setSelectedCameraId] = useState<string>('');
  const [selectedMicId, setSelectedMicId] = useState<string>('');
  const [cameraOn, setCameraOn] = useState(false);
  const [micOn, setMicOn] = useState(false);
  const [screenOn, setScreenOn] = useState(false);
  const [screenInfoLabel, setScreenInfoLabel] = useState('');
  const [screenSupported, setScreenSupported] = useState(false);
  const [rtcState, setRtcState] = useState<'idle' | 'connecting' | 'connected' | 'reconnecting' | 'failed' | 'unavailable'>('idle');
  const [hasRemoteCamTrack, setHasRemoteCamTrack] = useState(false);
  const [hasRemoteScreenTrack, setHasRemoteScreenTrack] = useState(false);
  const [hasDecodedVideoFrames, setHasDecodedVideoFrames] = useState(false);
  const [hasRemoteAudioTrack, setHasRemoteAudioTrack] = useState(false);
  const [rtcNetworkNote, setRtcNetworkNote] = useState<string | null>(null);
  const [audioBlocked, setAudioBlocked] = useState(false);
  const [teacherAudioBlocked, setTeacherAudioBlocked] = useState(false);

  // Student-specific states (never camera/screen share)
  const [handRaised, setHandRaised] = useState(false);
  const [studentMicPermitted, setStudentMicPermitted] = useState(false);
  const [studentMicOn, setStudentMicOn] = useState(false);
  const [studentTxStatus, setStudentTxStatus] = useState<'idle' | 'connecting' | 'transmitting' | 'failed'>('idle');
  const [studentAudioStatsByPeer, setStudentAudioStatsByPeer] = useState<
    Record<string, { bytesReceived: number; receiving: boolean }>
  >({});

  const peersRef = useRef<Map<string, PeerMediaEntry>>(new Map());
  const rtcConfigRef = useRef<RTCConfiguration>(RTC_CONFIG);
  const selectedMicIdRef = useRef<string>('');
  selectedMicIdRef.current = selectedMicId;
  const videoRecoveryCountRef = useRef<number>(0);
  const orphanIceByPeerRef = useRef<Map<string, RTCIceCandidateInit[]>>(new Map());
  const remoteMediaMetaRef = useRef<RemoteMediaMeta>({});
  const localCamStreamRef = useRef<MediaStream | null>(null);
  const localMicStreamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const teacherOutCamStreamRef = useRef<MediaStream | null>(null);
  const teacherOutScreenStreamRef = useRef<MediaStream | null>(null);
  const teacherOutAudioStreamRef = useRef<MediaStream | null>(null);
  const remoteCamStreamRef = useRef<MediaStream | null>(null);
  const remoteScreenStreamRef = useRef<MediaStream | null>(null);
  const remoteAudioStreamRef = useRef<MediaStream | null>(null);
  const studentMicStreamRef = useRef<MediaStream | null>(null);
  const cameraOnRef = useRef(false);
  const micOnRef = useRef(false);
  const screenOnRef = useRef(false);
  const studentMicOnRef = useRef(false);
  const studentMicPermittedRef = useRef(false);
  const teacherPeerIdRef = useRef('');
  const micTogglingRef = useRef(false);
  const lastAudioBytesSentRef = useRef(0);
  const zeroBytesTicksRef = useRef(0);
  const autoRenegSentRef = useRef(false);
  const prevTeacherRxBytesRef = useRef<Record<string, number>>({});
  const teacherRemoteAudioMapRef = useRef<
    Map<string, { el: HTMLAudioElement; stream: MediaStream }>
  >(new Map());
  const teacherAudioHostRef = useRef<HTMLDivElement | null>(null);
  const remoteAudioElsRef = useRef<HTMLAudioElement[]>([]);
  const videoElRef = useRef<HTMLVideoElement | null>(null);
  const pipVideoElRef = useRef<HTMLVideoElement | null>(null);
  const remoteAudioStudentElRef = useRef<HTMLAudioElement | null>(null);
  const stageBoxRef = useRef<HTMLDivElement | null>(null);
  const rtcStateRef = useRef<'idle' | 'connecting' | 'connected' | 'reconnecting' | 'failed' | 'unavailable'>('idle');
  const applySyncPayloadRef = useRef<(data: LiveSyncPayload) => Promise<void>>(async () => {});
  const onSessionExpiredRef = useRef<(() => void) | undefined>(onSessionExpired);
  onSessionExpiredRef.current = onSessionExpired;
  rtcStateRef.current = rtcState;

  const lastSigRef = useRef(0);
  const lastChatRef = useRef(0);
  const selfPeerRef = useRef('');
  const syncInFlightRef = useRef(false);
  const pendingImmediateSyncRef = useRef(false);
  const triggerImmediateSyncRef = useRef<(() => void) | null>(null);
  const triggerRosterSyncRef = useRef<(() => void) | null>(null);
  const joinedOnceRef = useRef(false);
  const autoReturnTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const basePath = role === 'teacher' ? 'teacher/live' : 'student/live';

  const refreshMediaDevices = useCallback(async () => {
    if (Platform.OS !== 'web' || typeof navigator === 'undefined') return;
    const isSecure =
      typeof window !== 'undefined' &&
      (window.isSecureContext ||
        window.location.hostname === 'localhost' ||
        window.location.hostname === '127.0.0.1');
    const hasApi = Boolean(navigator.mediaDevices && typeof navigator.mediaDevices.getUserMedia === 'function');
    setCamSupported(hasApi && isSecure);
    setScreenSupported(
      Boolean(navigator.mediaDevices && typeof navigator.mediaDevices.getDisplayMedia === 'function' && isSecure)
    );
    if (!hasApi || !isSecure) {
      setCamStatus('unsupported');
      setMicStatus('unsupported');
      return;
    }
    if (!navigator.mediaDevices.enumerateDevices) return;
    try {
      const devs = await navigator.mediaDevices.enumerateDevices();
      const cams = devs
        .filter((d) => d.kind === 'videoinput')
        .map((d, idx) => ({
          deviceId: d.deviceId,
          label: d.label || `Camera ${idx + 1}`,
        }));
      const mics = devs
        .filter((d) => d.kind === 'audioinput')
        .map((d, idx) => ({
          deviceId: d.deviceId,
          label: d.label || `Microphone ${idx + 1}`,
        }));
      setVideoDevices(cams);
      setAudioDevices(mics);
      if (cams.length > 0) {
        setSelectedCameraId((prev) => (prev && cams.some((c) => c.deviceId === prev) ? prev : cams[0].deviceId));
        setCamStatus((prev) => (prev === 'denied' || prev === 'busy' ? prev : 'ready'));
      } else {
        setCamStatus((prev) => (prev === 'denied' ? 'denied' : 'unavailable'));
      }
      if (mics.length > 0) {
        setSelectedMicId((prev) => (prev && mics.some((m) => m.deviceId === prev) ? prev : mics[0].deviceId));
        setMicStatus((prev) => (prev === 'denied' || prev === 'busy' ? prev : 'ready'));
      } else {
        setMicStatus((prev) => (prev === 'denied' ? 'denied' : 'unavailable'));
      }
    } catch {
      // ignore enumeration errors
    }
  }, []);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof navigator === 'undefined') return;
    void refreshMediaDevices();
    const md = navigator.mediaDevices;
    const onDevChange = () => {
      void refreshMediaDevices();
    };
    md?.addEventListener?.('devicechange', onDevChange);
    return () => {
      md?.removeEventListener?.('devicechange', onDevChange);
    };
  }, [refreshMediaDevices]);

  // Elapsed timer while live
  useEffect(() => {
    if (phase !== 'live') return;
    const id = setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(id);
  }, [phase]);

  const stopAllMediaAndPeers = useCallback(() => {
    peersRef.current.forEach(({ pc }) => {
      try {
        pc.close();
      } catch {
        // ignore
      }
    });
    peersRef.current.clear();
    orphanIceByPeerRef.current.clear();
    remoteMediaMetaRef.current = {};

    [
      localCamStreamRef.current,
      localMicStreamRef.current,
      screenStreamRef.current,
      studentMicStreamRef.current,
      remoteCamStreamRef.current,
      remoteScreenStreamRef.current,
      remoteAudioStreamRef.current,
    ].forEach((s) => {
      if (s) {
        s.getTracks().forEach((tr) => {
          try {
            tr.stop();
          } catch {
            // ignore
          }
        });
      }
    });
    localCamStreamRef.current = null;
    localMicStreamRef.current = null;
    screenStreamRef.current = null;
    studentMicStreamRef.current = null;
    remoteCamStreamRef.current = null;
    remoteScreenStreamRef.current = null;
    remoteAudioStreamRef.current = null;
    teacherOutCamStreamRef.current = null;
    teacherOutScreenStreamRef.current = null;
    teacherOutAudioStreamRef.current = null;

    remoteAudioElsRef.current.forEach((el) => {
      try {
        el.pause();
        el.srcObject = null;
        el.remove?.();
      } catch {
        // ignore
      }
    });
    remoteAudioElsRef.current = [];
    teacherRemoteAudioMapRef.current.forEach(({ el }) => {
      try {
        el.pause();
        el.srcObject = null;
        el.remove?.();
      } catch {
        // ignore
      }
    });
    teacherRemoteAudioMapRef.current.clear();

    if (videoElRef.current) {
      try {
        videoElRef.current.srcObject = null;
      } catch {
        // ignore
      }
    }
    if (pipVideoElRef.current) {
      try {
        pipVideoElRef.current.srcObject = null;
      } catch {
        // ignore
      }
    }
    if (remoteAudioStudentElRef.current) {
      try {
        remoteAudioStudentElRef.current.pause();
        remoteAudioStudentElRef.current.srcObject = null;
      } catch {
        // ignore
      }
    }
    cameraOnRef.current = false;
    micOnRef.current = false;
    screenOnRef.current = false;
    studentMicOnRef.current = false;
    studentMicPermittedRef.current = false;
    setCameraOn(false);
    setMicOn(false);
    setScreenOn(false);
    setScreenInfoLabel('');
    setStudentMicOn(false);
    setStudentTxStatus('idle');
    setTeacherAudioBlocked(false);
    setHasRemoteCamTrack(false);
    setHasRemoteScreenTrack(false);
    setHasDecodedVideoFrames(false);
    setHasRemoteAudioTrack(false);
    setVideoConnectTimedOut(false);
    videoRecoveryCountRef.current = 0;
    setScreenZoom(1);
    setPipSwapped(false);
    setPipMinimized(false);
    setRtcNetworkNote(null);
  }, []);

  useEffect(() => {
    return () => {
      if (autoReturnTimerRef.current) clearTimeout(autoReturnTimerRef.current);
      stopAllMediaAndPeers();
    };
  }, [stopAllMediaAndPeers]);

  // Fetch backend-configured STUN/TURN ICE configuration cleanly without exposing permanent secrets
  useEffect(() => {
    if (Platform.OS !== 'web' || !token) return;
    let active = true;
    const t0 = Date.now();
    (async () => {
      try {
        const res = await fetch(`${apiUrl}/live/ice-servers`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok && active) {
          const data = (await res.json()) as {
            iceServers?: RTCIceServer[];
            iceCandidatePoolSize?: number;
            has_turn?: boolean;
          };
          if (Array.isArray(data.iceServers) && data.iceServers.length > 0) {
            rtcConfigRef.current = {
              iceServers: data.iceServers,
              iceCandidatePoolSize: data.iceCandidatePoolSize ?? 4,
            };
            setHasTurnRelay(Boolean(data.has_turn));
          }
          setIceLatencyMs(Math.max(1, Date.now() - t0));
        }
      } catch {
        // Fallback smoothly to default STUN list
      } finally {
        if (active) setIceReady(true);
      }
    })();
    return () => {
      active = false;
    };
  }, [apiUrl, token]);

  // Track Fullscreen API state + fallback state accurately
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return undefined;
    const onFsChange = () => {
      const nativeFs = Boolean(document.fullscreenElement);
      setIsFullscreen(nativeFs || isFallbackFullscreen);
      if (!nativeFs) {
        try {
          (window.screen?.orientation as unknown as { unlock?: () => void })?.unlock?.();
        } catch {
          // ignore
        }
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, [isFallbackFullscreen]);

  // Real-time teacher mic input level meter for Pre-Class Device Check & Live feedback
  useEffect(() => {
    if (Platform.OS !== 'web' || role !== 'teacher' || !micOn || !localMicStreamRef.current) {
      setMicLevel(0);
      return undefined;
    }
    const AudioCtx = (window as any).AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return undefined;
    let ctx: AudioContext | null = null;
    let src: MediaStreamAudioSourceNode | null = null;
    let timer: ReturnType<typeof setInterval> | null = null;
    try {
      const activeCtx: AudioContext = new AudioCtx();
      ctx = activeCtx;
      const analyser = activeCtx.createAnalyser();
      analyser.fftSize = 64;
      analyser.smoothingTimeConstant = 0.65;
      src = activeCtx.createMediaStreamSource(localMicStreamRef.current);
      src.connect(analyser);
      const bins = new Uint8Array(analyser.frequencyBinCount);
      timer = setInterval(() => {
        if (activeCtx.state === 'suspended') void activeCtx.resume().catch(() => {});
        analyser.getByteFrequencyData(bins);
        let peak = 0;
        for (let i = 0; i < Math.min(bins.length, 20); i += 1) {
          if (bins[i] > peak) peak = bins[i];
        }
        setMicLevel(Math.round((peak / 255) * 100));
      }, 120);
    } catch {
      // ignore AudioContext restriction
    }
    return () => {
      if (timer) clearInterval(timer);
      try {
        src?.disconnect();
      } catch {
        // ignore
      }
      if (ctx) void ctx.close().catch(() => {});
    };
  }, [micOn, role]);

  // Real-time incoming teacher audio waveform analyser (driven solely by WebRTC audio energy)
  useEffect(() => {
    if (
      Platform.OS !== 'web' ||
      role !== 'student' ||
      phase !== 'live' ||
      !hasRemoteAudioTrack ||
      !remoteAudioStreamRef.current
    ) {
      setWaveformBars([0.2, 0.2, 0.2, 0.2, 0.2, 0.2, 0.2, 0.2, 0.2]);
      return undefined;
    }

    const AudioCtx = (window as any).AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return undefined;

    let ctx: AudioContext | null = null;
    let source: MediaStreamAudioSourceNode | null = null;
    let timer: ReturnType<typeof setInterval> | null = null;
    try {
      const activeCtx: AudioContext = new AudioCtx();
      ctx = activeCtx;
      const analyser = activeCtx.createAnalyser();
      analyser.fftSize = 64;
      analyser.smoothingTimeConstant = 0.72;
      source = activeCtx.createMediaStreamSource(remoteAudioStreamRef.current);
      source.connect(analyser);
      const bins = new Uint8Array(analyser.frequencyBinCount);
      timer = setInterval(() => {
        if (ctx?.state === 'suspended') {
          void ctx.resume().catch(() => {});
        }
        analyser.getByteFrequencyData(bins);
        // Pick 9 speech-range frequency bands (1..18) normalized 0.18..1.0
        const indices = [1, 2, 3, 4, 6, 8, 10, 12, 15];
        setWaveformBars(
          indices.map((idx) => {
            const val = (bins[idx] || 0) / 255;
            return Number(Math.max(0.18, Math.min(1, val * 1.45)).toFixed(2));
          })
        );
      }, 95);
    } catch {
      setWaveformBars([0.2, 0.2, 0.2, 0.2, 0.2, 0.2, 0.2, 0.2, 0.2]);
    }

    return () => {
      if (timer) clearInterval(timer);
      try {
        source?.disconnect();
      } catch {
        // ignore
      }
      try {
        void ctx?.close();
      } catch {
        // ignore
      }
    };
  }, [hasRemoteAudioTrack, phase, role]);

  // Warn teacher on accidental page close while live
  useEffect(() => {
    if (Platform.OS !== 'web' || role !== 'teacher' || phase !== 'live') return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [phase, role]);

  // Auto-return student smoothly after "Class Has Ended" screen
  useEffect(() => {
    if (phase === 'ended' && role === 'student') {
      void achEngine?.syncAndCelebrateNewAchievements();
      autoReturnTimerRef.current = setTimeout(() => {
        onExitClassroom(true);
      }, 4500);
      return () => {
        if (autoReturnTimerRef.current) clearTimeout(autoReturnTimerRef.current);
      };
    }
    return undefined;
  }, [phase, role, onExitClassroom]);

  // Helper to attach/play a remote student audio track reliably inside a real mounted DOM host
  const attachTeacherRemoteStudentAudio = useCallback((studentPeerId: string, track: MediaStreamTrack) => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const prev = teacherRemoteAudioMapRef.current.get(studentPeerId);
    if (prev) {
      try {
        prev.el.pause();
        prev.el.srcObject = null;
        prev.el.remove?.();
      } catch {
        // ignore
      }
      teacherRemoteAudioMapRef.current.delete(studentPeerId);
    }

    const stStream = new MediaStream([track]);
    const audio = document.createElement('audio');
    audio.srcObject = stStream;
    audio.autoplay = true;
    audio.muted = false;
    audio.volume = 1.0;
    audio.setAttribute('playsinline', 'true');
    audio.setAttribute('data-student-peer', studentPeerId);
    if (teacherAudioHostRef.current) {
      teacherAudioHostRef.current.appendChild(audio);
    }
    teacherRemoteAudioMapRef.current.set(studentPeerId, { el: audio, stream: stStream });
    remoteAudioElsRef.current.push(audio);

    const tryPlay = () => {
      audio.muted = false;
      audio.volume = 1.0;
      void audio.play().catch(() => {
        setTeacherAudioBlocked(true);
      });
    };
    tryPlay();
    track.onunmute = tryPlay;
  }, []);

  const unlockAllTeacherRemoteAudio = useCallback(() => {
    setTeacherAudioBlocked(false);
    teacherRemoteAudioMapRef.current.forEach(({ el }) => {
      try {
        el.muted = false;
        el.volume = 1.0;
        void el.play().catch(() => setTeacherAudioBlocked(true));
      } catch {
        // ignore
      }
    });
  }, []);

  const sendSignal = useCallback(
    async (
      toPeerId: string,
      signalType: 'webrtc_offer' | 'webrtc_answer' | 'webrtc_ice' | 'webrtc_need_offer',
      payload: Record<string, unknown>
    ) => {
      try {
        await fetch(`${apiUrl}/${basePath}/${classId}/signal`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            to_peer_id: toPeerId,
            signal_type: signalType,
            payload,
          }),
        });
      } catch {
        // transient network warning handled by sync loop
      }
    },
    [apiUrl, basePath, classId, token]
  );

  // Sync teacher preview + safely update/renegotiate tracks across ALL active peer connections
  const ensureTeacherOutStreams = useCallback(() => {
    if (Platform.OS !== 'web' || typeof MediaStream === 'undefined') return;
    if (!teacherOutCamStreamRef.current) teacherOutCamStreamRef.current = new MediaStream();
    if (!teacherOutScreenStreamRef.current) teacherOutScreenStreamRef.current = new MediaStream();
    if (!teacherOutAudioStreamRef.current) teacherOutAudioStreamRef.current = new MediaStream();
  }, []);

  const createOfferToStudent = useCallback(
    async (studentPeerId: string, options?: { iceRestart?: boolean }) => {
      if (role !== 'teacher' || Platform.OS !== 'web') return;
      ensureTeacherOutStreams();
      const prev = peersRef.current.get(studentPeerId);
      if (prev) {
        try {
          prev.pc.close();
        } catch {
          // ignore
        }
      }
      const pc = new RTCPeerConnection(rtcConfigRef.current);

      const camTrack = localCamStreamRef.current?.getVideoTracks().find((tr) => tr.readyState === 'live') || null;
      const screenTrack = screenStreamRef.current?.getVideoTracks().find((tr) => tr.readyState === 'live') || null;
      const micTrack = localMicStreamRef.current?.getAudioTracks().find((tr) => tr.readyState === 'live') || null;

      const camStream = teacherOutCamStreamRef.current!;
      const screenStream = teacherOutScreenStreamRef.current!;
      const audioStream = teacherOutAudioStreamRef.current!;

      // Dedicated transceivers: [0] Camera video, [1] Screen-share video, [2] Two-way audio
      const camTr = camTrack
        ? pc.addTransceiver(camTrack, { direction: 'sendonly', streams: [camStream] })
        : pc.addTransceiver('video', { direction: 'sendonly', streams: [camStream] });
      const screenTr = screenTrack
        ? pc.addTransceiver(screenTrack, { direction: 'sendonly', streams: [screenStream] })
        : pc.addTransceiver('video', { direction: 'sendonly', streams: [screenStream] });
      const audioTr = micTrack
        ? pc.addTransceiver(micTrack, { direction: 'sendrecv', streams: [audioStream] })
        : pc.addTransceiver('audio', { direction: 'sendrecv', streams: [audioStream] });

      void applySenderMediaQuality(camTr.sender, 'cam');
      void applySenderMediaQuality(screenTr.sender, 'screen');

      const entry: PeerMediaEntry = {
        pc,
        camVideoSender: camTr.sender,
        screenVideoSender: screenTr.sender,
        audioSender: audioTr.sender,
        camMid: camTr.mid || null,
        screenMid: screenTr.mid || null,
        camStreamId: camStream.id,
        screenStreamId: screenStream.id,
        pendingIce: [],
        pendingReneg: false,
        makingOffer: false,
        iceRestartAttempted: false,
      };
      // Preserve any ICE candidates queued before this peer entry existed
      const orphans = orphanIceByPeerRef.current.get(studentPeerId);
      if (orphans && orphans.length > 0) {
        entry.pendingIce.push(...orphans);
        orphanIceByPeerRef.current.delete(studentPeerId);
      }
      peersRef.current.set(studentPeerId, entry);

      pc.onicecandidate = (ev) => {
        if (ev.candidate) {
          void sendSignal(studentPeerId, 'webrtc_ice', ev.candidate.toJSON() as unknown as Record<string, unknown>);
        }
      };
      pc.ontrack = (ev) => {
        if (ev.track.kind !== 'audio') return;
        attachTeacherRemoteStudentAudio(studentPeerId, ev.track);
      };
      const updateConn = () => {
        const st = pc.connectionState;
        const iceSt = pc.iceConnectionState;
        if (st === 'connected' || iceSt === 'connected' || iceSt === 'completed') {
          entry.iceRestartAttempted = false;
          setRtcState('connected');
          setRtcNetworkNote(null);
        } else if (st === 'failed' || iceSt === 'failed') {
          setRtcState('failed');
          setRtcNetworkNote(
            t(
              'Peer-to-peer connection could not traverse this network (STUN only). Tap Retry or check Wi-Fi/Firewall.',
              'பிணையத் தடையால் P2P இணைப்பு தோல்வியடைந்தது. மீண்டும் முயற்சிக்கவும்.'
            )
          );
        } else if (st === 'disconnected' || iceSt === 'disconnected') {
          setRtcState('reconnecting');
        }
      };
      pc.onconnectionstatechange = updateConn;
      pc.oniceconnectionstatechange = updateConn;

      try {
        entry.makingOffer = true;
        setRtcState('connecting');
        const offer = await pc.createOffer(options?.iceRestart ? { iceRestart: true } : undefined);
        await pc.setLocalDescription(offer);
        entry.camMid = camTr.mid || entry.camMid;
        entry.screenMid = screenTr.mid || entry.screenMid;
        await sendSignal(studentPeerId, 'webrtc_offer', {
          type: offer.type,
          sdp: offer.sdp,
          media_meta: {
            camMid: entry.camMid,
            screenMid: entry.screenMid,
            camStreamId: entry.camStreamId,
            screenStreamId: entry.screenStreamId,
            cameraActive: cameraOnRef.current,
            screenActive: screenOnRef.current,
            micActive: micOnRef.current,
          },
        });
        triggerImmediateSyncRef.current?.();
      } catch {
        setRtcState('reconnecting');
      } finally {
        entry.makingOffer = false;
      }
    },
    [attachTeacherRemoteStudentAudio, ensureTeacherOutStreams, role, sendSignal, t]
  );

  // Seamless in-place SDP renegotiation on an existing connected peer
  const renegotiateWithStudent = useCallback(
    async (studentPeerId: string, options?: { iceRestart?: boolean }) => {
      if (role !== 'teacher' || Platform.OS !== 'web') return;
      const entry = peersRef.current.get(studentPeerId);
      if (
        !entry ||
        entry.pc.connectionState === 'failed' ||
        entry.pc.connectionState === 'closed'
      ) {
        await createOfferToStudent(studentPeerId, options);
        return;
      }
      if (entry.pc.signalingState !== 'stable' || entry.makingOffer) {
        entry.pendingReneg = true;
        return;
      }
      try {
        entry.makingOffer = true;
        entry.pendingReneg = false;
        const camTrack = localCamStreamRef.current?.getVideoTracks().find((tr) => tr.readyState === 'live') || null;
        const screenTrack = screenStreamRef.current?.getVideoTracks().find((tr) => tr.readyState === 'live') || null;
        const micTrack = localMicStreamRef.current?.getAudioTracks().find((tr) => tr.readyState === 'live') || null;

        if (entry.camVideoSender && entry.camVideoSender.track !== camTrack) {
          await entry.camVideoSender.replaceTrack(camTrack).catch(() => {});
        }
        if (camTrack && entry.camVideoSender) {
          await applySenderMediaQuality(entry.camVideoSender, 'cam');
        }
        if (entry.screenVideoSender && entry.screenVideoSender.track !== screenTrack) {
          await entry.screenVideoSender.replaceTrack(screenTrack).catch(() => {});
        }
        if (screenTrack && entry.screenVideoSender) {
          await applySenderMediaQuality(entry.screenVideoSender, 'screen');
        }
        if (entry.audioSender && entry.audioSender.track !== micTrack) {
          await entry.audioSender.replaceTrack(micTrack).catch(() => {});
        }
        const audioTr = entry.pc
          .getTransceivers()
          .find((tr) => tr.receiver?.track?.kind === 'audio' || tr.sender === entry.audioSender);
        if (audioTr) {
          try {
            audioTr.direction = 'sendrecv';
          } catch {
            // ignore
          }
          entry.audioSender = audioTr.sender;
        }
        const offer = await entry.pc.createOffer(options?.iceRestart ? { iceRestart: true } : undefined);
        await entry.pc.setLocalDescription(offer);
        const camTr = entry.pc.getTransceivers().find((tr) => tr.sender === entry.camVideoSender);
        const scrTr = entry.pc.getTransceivers().find((tr) => tr.sender === entry.screenVideoSender);
        entry.camMid = camTr?.mid || entry.camMid;
        entry.screenMid = scrTr?.mid || entry.screenMid;

        await sendSignal(studentPeerId, 'webrtc_offer', {
          type: offer.type,
          sdp: offer.sdp,
          media_meta: {
            camMid: entry.camMid,
            screenMid: entry.screenMid,
            camStreamId: entry.camStreamId,
            screenStreamId: entry.screenStreamId,
            cameraActive: cameraOnRef.current,
            screenActive: screenOnRef.current,
            micActive: micOnRef.current,
          },
        });
        triggerImmediateSyncRef.current?.();
      } catch {
        await createOfferToStudent(studentPeerId, options);
      } finally {
        entry.makingOffer = false;
      }
    },
    [createOfferToStudent, role, sendSignal]
  );

  const rebuildTeacherPreviewAndTracks = useCallback(
    async (renegotiate = true) => {
      if (role !== 'teacher' || Platform.OS !== 'web') return;
      const camTrack = localCamStreamRef.current?.getVideoTracks().find((tr) => tr.readyState === 'live') || null;
      const screenTrack = screenStreamRef.current?.getVideoTracks().find((tr) => tr.readyState === 'live') || null;
      const micTrack = localMicStreamRef.current?.getAudioTracks().find((tr) => tr.readyState === 'live') || null;

      if (videoElRef.current) {
        if (camTrack && !screenTrack) {
          const previewStream = new MediaStream([camTrack]);
          videoElRef.current.srcObject = previewStream;
          videoElRef.current.muted = true;
          void videoElRef.current.play().catch(() => {});
        } else {
          videoElRef.current.srcObject = null;
        }
      }

      const peerEntries = Array.from(peersRef.current.entries());
      for (const [studentPeerId, entry] of peerEntries) {
        if (entry.camVideoSender && entry.camVideoSender.track !== camTrack) {
          await entry.camVideoSender.replaceTrack(camTrack).catch(() => {});
        }
        if (camTrack && entry.camVideoSender) {
          await applySenderMediaQuality(entry.camVideoSender, 'cam');
        }
        if (entry.screenVideoSender && entry.screenVideoSender.track !== screenTrack) {
          await entry.screenVideoSender.replaceTrack(screenTrack).catch(() => {});
        }
        if (screenTrack && entry.screenVideoSender) {
          await applySenderMediaQuality(entry.screenVideoSender, 'screen');
        }
        if (entry.audioSender && entry.audioSender.track !== micTrack) {
          await entry.audioSender.replaceTrack(micTrack).catch(() => {});
        }
        if (renegotiate) {
          await renegotiateWithStudent(studentPeerId);
        }
      }
      // Always push immediate state update so DB reflects camera_active / screen_sharing_active / mic_active without delay
      triggerImmediateSyncRef.current?.();
    },
    [renegotiateWithStudent, role]
  );

  const attachStudentVideoToElements = useCallback(() => {
    if (role !== 'student' || Platform.OS !== 'web') return;
    const screenActive = Boolean(sessionInfo?.screen_sharing_active);
    const camActive = Boolean(sessionInfo?.camera_active);
    const bothActive = screenActive && camActive;
    const wantScreenPrimary = bothActive ? !pipSwapped : screenActive;
    const primaryStream = wantScreenPrimary
      ? remoteScreenStreamRef.current
      : camActive
        ? remoteCamStreamRef.current
        : null;
    const secondaryStream = bothActive
      ? pipSwapped
        ? remoteScreenStreamRef.current
        : remoteCamStreamRef.current
      : null;

    if (videoElRef.current) {
      if (primaryStream && primaryStream.getVideoTracks().some((tr) => tr.readyState === 'live')) {
        if (videoElRef.current.srcObject !== primaryStream) {
          videoElRef.current.srcObject = primaryStream;
        }
        videoElRef.current.muted = true;
        void videoElRef.current.play().catch(() => {});
      } else if (!screenActive && !camActive) {
        videoElRef.current.srcObject = null;
      }
    }

    if (pipVideoElRef.current) {
      if (bothActive && !pipMinimized && secondaryStream && secondaryStream.getVideoTracks().some((tr) => tr.readyState === 'live')) {
        if (pipVideoElRef.current.srcObject !== secondaryStream) {
          pipVideoElRef.current.srcObject = secondaryStream;
        }
        pipVideoElRef.current.muted = true;
        void pipVideoElRef.current.play().catch(() => {});
      } else {
        pipVideoElRef.current.srcObject = null;
      }
    }
  }, [pipMinimized, pipSwapped, role, sessionInfo?.camera_active, sessionInfo?.screen_sharing_active]);

  useEffect(() => {
    attachStudentVideoToElements();
  }, [attachStudentVideoToElements, isFallbackFullscreen, isFullscreen]);

  // Continuous decoded-frame check + bounded recovery timeout (prevents indefinite Connecting spinner!)
  useEffect(() => {
    if (role !== 'student' || phase !== 'live' || Platform.OS !== 'web') return;
    const screenOrCam = Boolean(sessionInfo?.camera_active || sessionInfo?.screen_sharing_active);
    if (!screenOrCam) {
      setHasDecodedVideoFrames(false);
      setVideoConnectTimedOut(false);
      videoRecoveryCountRef.current = 0;
      return;
    }
    const checkFrames = () => {
      const el = videoElRef.current;
      if (el && el.videoWidth > 0 && el.videoHeight > 0 && el.readyState >= 2) {
        setHasDecodedVideoFrames(true);
        setVideoConnectTimedOut(false);
        videoRecoveryCountRef.current = 0;
      } else if (!el || el.videoWidth === 0) {
        attachStudentVideoToElements();
      }
    };
    checkFrames();
    const id = setInterval(checkFrames, 250);
    return () => clearInterval(id);
  }, [
    attachStudentVideoToElements,
    phase,
    role,
    sessionInfo?.camera_active,
    sessionInfo?.screen_sharing_active,
  ]);

  useEffect(() => {
    if (role !== 'student' || phase !== 'live' || Platform.OS !== 'web') return;
    const screenOrCam = Boolean(sessionInfo?.camera_active || sessionInfo?.screen_sharing_active);
    if (!screenOrCam || hasDecodedVideoFrames) {
      setVideoConnectTimedOut(false);
      videoRecoveryCountRef.current = 0;
      return undefined;
    }
    const tryBoundedRecovery = (attemptIdx: number, finalTimeout = false) => {
      const el = videoElRef.current;
      if (el && el.videoWidth > 0 && el.readyState >= 2) {
        setHasDecodedVideoFrames(true);
        setVideoConnectTimedOut(false);
        return;
      }
      if (finalTimeout) {
        setVideoConnectTimedOut(true);
        setRtcNetworkNote(
          t(
            'Shared video took too long to arrive. Audio remains active — tap Retry Video to reconnect.',
            'வீடியோ இணைப்பு நேரம் முடிந்தது. ஆடியோ தொடர்கிறது — மீண்டும் முயற்சிக்கவும்.'
          )
        );
        return;
      }
      videoRecoveryCountRef.current = attemptIdx;
      const tPeer = teacherPeerIdRef.current || sessionInfo?.teacher_peer_id;
      if (tPeer) {
        setRtcState('reconnecting');
        void sendSignal(tPeer, 'webrtc_need_offer', {
          reason: attemptIdx >= 2 ? 'ice_restart' : 'video_resync',
        });
      }
      attachStudentVideoToElements();
    };
    const t1 = setTimeout(() => tryBoundedRecovery(1, false), 3800);
    const t2 = setTimeout(() => tryBoundedRecovery(2, false), 7600);
    const t3 = setTimeout(() => tryBoundedRecovery(3, true), 11200);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, [
    attachStudentVideoToElements,
    hasDecodedVideoFrames,
    phase,
    role,
    sendSignal,
    sessionInfo?.camera_active,
    sessionInfo?.screen_sharing_active,
    sessionInfo?.teacher_peer_id,
    t,
  ]);

  const handleIncomingSignal = useCallback(
    async (sig: LiveSyncPayload['signals'][number]) => {
      if (sig.signal_type === 'class_ended') {
        stopAllMediaAndPeers();
        setEndReason(String(sig.payload?.reason || t('Class ended by teacher.', 'ஆசிரியரால் வகுப்பு முடிக்கப்பட்டது.')));
        setPhase('ended');
        return;
      }
      if (sig.signal_type === 'kicked') {
        stopAllMediaAndPeers();
        setPhase('removed');
        return;
      }
      if (sig.signal_type === 'mic_permission') {
        const allowed = Boolean(sig.payload?.allowed);
        studentMicPermittedRef.current = allowed;
        setStudentMicPermitted(allowed);
        if (!allowed) {
          if (studentMicStreamRef.current) {
            studentMicStreamRef.current.getTracks().forEach((tr) => tr.stop());
            studentMicStreamRef.current = null;
          }
          peersRef.current.forEach((entry) => {
            if (entry.audioSender) void entry.audioSender.replaceTrack(null).catch(() => {});
          });
          studentMicOnRef.current = false;
          setStudentMicOn(false);
          setStudentTxStatus('idle');
        }
        return;
      }
      if (sig.signal_type === 'mute_all') {
        studentMicPermittedRef.current = false;
        setStudentMicPermitted(false);
        if (studentMicStreamRef.current) {
          studentMicStreamRef.current.getTracks().forEach((tr) => tr.stop());
          studentMicStreamRef.current = null;
        }
        peersRef.current.forEach((entry) => {
          if (entry.audioSender) void entry.audioSender.replaceTrack(null).catch(() => {});
        });
        studentMicOnRef.current = false;
        setStudentMicOn(false);
        setStudentTxStatus('idle');
        return;
      }
      if (sig.signal_type === 'hand_ack') {
        setHandRaised(false);
        return;
      }
      if (Platform.OS !== 'web') return;

      if (sig.signal_type === 'webrtc_need_offer' && role === 'teacher') {
        if (sig.payload?.reason === 'ice_restart') {
          await renegotiateWithStudent(sig.from_peer_id, { iceRestart: true });
        } else if (sig.payload?.reason === 'student_mic_renegotiate') {
          await renegotiateWithStudent(sig.from_peer_id);
        } else {
          await createOfferToStudent(sig.from_peer_id);
        }
        return;
      }

      if (sig.signal_type === 'webrtc_offer' && role === 'student') {
        teacherPeerIdRef.current = sig.from_peer_id;
        const incomingMeta = (sig.payload?.media_meta || {}) as RemoteMediaMeta;
        if (sig.payload?.media_meta) {
          remoteMediaMetaRef.current = incomingMeta;
          if (incomingMeta.screenActive === false) setHasRemoteScreenTrack(false);
          if (incomingMeta.cameraActive === false) setHasRemoteCamTrack(false);
          if (incomingMeta.screenActive === false && incomingMeta.cameraActive === false) {
            setHasDecodedVideoFrames(false);
            setVideoConnectTimedOut(false);
          }
          setSessionInfo((prev) =>
            prev
              ? {
                  ...prev,
                  camera_active:
                    typeof incomingMeta.cameraActive === 'boolean'
                      ? incomingMeta.cameraActive
                      : prev.camera_active,
                  screen_sharing_active:
                    typeof incomingMeta.screenActive === 'boolean'
                      ? incomingMeta.screenActive
                      : prev.screen_sharing_active,
                  mic_active:
                    typeof incomingMeta.micActive === 'boolean'
                      ? incomingMeta.micActive
                      : prev.mic_active,
                }
              : prev
          );
        }

        let entry = peersRef.current.get(sig.from_peer_id);
        if (!entry) {
          const pc = new RTCPeerConnection(rtcConfigRef.current);
          entry = {
            pc,
            camVideoSender: null,
            screenVideoSender: null,
            audioSender: null,
            camMid: incomingMeta.camMid || null,
            screenMid: incomingMeta.screenMid || null,
            camStreamId: incomingMeta.camStreamId || '',
            screenStreamId: incomingMeta.screenStreamId || '',
            pendingIce: [],
            pendingReneg: false,
            makingOffer: false,
            iceRestartAttempted: false,
          };
          const orphans = orphanIceByPeerRef.current.get(sig.from_peer_id);
          if (orphans && orphans.length > 0) {
            entry.pendingIce.push(...orphans);
            orphanIceByPeerRef.current.delete(sig.from_peer_id);
          }
          peersRef.current.set(sig.from_peer_id, entry);

          pc.onicecandidate = (ev) => {
            if (ev.candidate) {
              void sendSignal(sig.from_peer_id, 'webrtc_ice', ev.candidate.toJSON() as unknown as Record<string, unknown>);
            }
          };

          pc.ontrack = (ev) => {
            const tr = ev.track;
            if (tr.kind === 'video') {
              const meta = remoteMediaMetaRef.current;
              const trMid = ev.transceiver?.mid || null;
              const evStreamId = ev.streams?.[0]?.id || '';
              const videoTransceivers = pc.getTransceivers().filter((tx) => tx.receiver?.track?.kind === 'video');
              const isScreenTrack =
                Boolean(meta.screenMid && trMid && trMid === meta.screenMid) ||
                Boolean(meta.screenStreamId && evStreamId && evStreamId === meta.screenStreamId) ||
                (videoTransceivers.length >= 2 && ev.transceiver === videoTransceivers[1]);

              const targetStream = new MediaStream([tr]);
              const serverSaysActive = isScreenTrack
                ? meta.screenActive === true
                : meta.cameraActive === true;
              const liveNow = !tr.muted || serverSaysActive;
              if (isScreenTrack) {
                remoteScreenStreamRef.current = targetStream;
                if (liveNow) setHasRemoteScreenTrack(true);
              } else {
                remoteCamStreamRef.current = targetStream;
                if (liveNow) setHasRemoteCamTrack(true);
              }
              attachStudentVideoToElements();

              tr.onunmute = () => {
                if (isScreenTrack) {
                  setHasRemoteScreenTrack(true);
                } else {
                  setHasRemoteCamTrack(true);
                }
                setVideoConnectTimedOut(false);
                attachStudentVideoToElements();
              };
              tr.onmute = () => {
                const curMeta = remoteMediaMetaRef.current;
                if (isScreenTrack && curMeta.screenActive === false) {
                  setHasRemoteScreenTrack(false);
                } else if (!isScreenTrack && curMeta.cameraActive === false) {
                  setHasRemoteCamTrack(false);
                }
                attachStudentVideoToElements();
              };
              tr.onended = () => {
                if (isScreenTrack) {
                  remoteScreenStreamRef.current = null;
                  setHasRemoteScreenTrack(false);
                } else {
                  remoteCamStreamRef.current = null;
                  setHasRemoteCamTrack(false);
                }
                setHasDecodedVideoFrames(false);
                attachStudentVideoToElements();
              };
            } else if (tr.kind === 'audio') {
              const aStream = new MediaStream([tr]);
              remoteAudioStreamRef.current = aStream;
              setHasRemoteAudioTrack(true);
              const audioEl = remoteAudioStudentElRef.current;
              if (audioEl) {
                audioEl.srcObject = aStream;
                audioEl.muted = false;
                audioEl.play().catch(() => setAudioBlocked(true));
              }
              tr.onunmute = () => {
                setHasRemoteAudioTrack(true);
                const el = remoteAudioStudentElRef.current;
                if (el && el.paused) {
                  el.muted = false;
                  el.play().catch(() => setAudioBlocked(true));
                }
              };
              tr.onended = () => setHasRemoteAudioTrack(false);
            }
          };

          const updateStudentConn = () => {
            const st = pc.connectionState;
            const iceSt = pc.iceConnectionState;
            if (st === 'connected' || iceSt === 'connected' || iceSt === 'completed') {
              entry!.iceRestartAttempted = false;
              setRtcState('connected');
              setRtcNetworkNote(null);
            } else if (st === 'connecting' || iceSt === 'checking') {
              setRtcState('connecting');
            } else if (st === 'disconnected' || iceSt === 'disconnected') {
              setRtcState('reconnecting');
            } else if (st === 'failed' || iceSt === 'failed') {
              if (!entry!.iceRestartAttempted) {
                entry!.iceRestartAttempted = true;
                setRtcState('reconnecting');
                void sendSignal(sig.from_peer_id, 'webrtc_need_offer', { reason: 'ice_restart' });
              } else {
                setRtcState('failed');
                setRtcNetworkNote(
                  t(
                    'Video connection blocked by mobile/firewall NAT (STUN only). Tap Retry or try another network.',
                    'பிணையத் தடையால் வீடியோ இணைப்பு தோல்வியடைந்தது. மீண்டும் முயற்சிக்கவும்.'
                  )
                );
              }
            }
          };
          pc.onconnectionstatechange = updateStudentConn;
          pc.oniceconnectionstatechange = updateStudentConn;
        } else {
          if (incomingMeta.camMid) entry.camMid = incomingMeta.camMid;
          if (incomingMeta.screenMid) entry.screenMid = incomingMeta.screenMid;
          if (incomingMeta.camStreamId) entry.camStreamId = incomingMeta.camStreamId;
          if (incomingMeta.screenStreamId) entry.screenStreamId = incomingMeta.screenStreamId;
        }

        const pc = entry.pc;
        try {
          setRtcState('connecting');
          await pc.setRemoteDescription(
            new RTCSessionDescription({ type: sig.payload.type as RTCSdpType, sdp: String(sig.payload.sdp || '') })
          );
          // Force audio transceiver to sendrecv BEFORE creating answer so browser does NOT lock to recvonly
          const audioTr = pc
            .getTransceivers()
            .find((tr) => tr.receiver?.track?.kind === 'audio' || tr.sender?.track?.kind === 'audio');
          if (audioTr) {
            try {
              audioTr.direction = 'sendrecv';
            } catch {
              // ignore unsupported direction change
            }
            entry.audioSender = audioTr.sender;
          }

          if (studentMicOnRef.current && studentMicPermittedRef.current && studentMicStreamRef.current) {
            const mTrack = studentMicStreamRef.current.getAudioTracks().find((tr) => tr.readyState === 'live');
            if (mTrack && entry.audioSender && entry.audioSender.track !== mTrack) {
              await entry.audioSender.replaceTrack(mTrack).catch(() => {});
            }
          }

          while (entry.pendingIce.length > 0) {
            const cand = entry.pendingIce.shift();
            if (cand) {
              await pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
            }
          }

          const ans = await pc.createAnswer();
          await pc.setLocalDescription(ans);
          await sendSignal(sig.from_peer_id, 'webrtc_answer', { type: ans.type, sdp: ans.sdp });
          triggerImmediateSyncRef.current?.();
          attachStudentVideoToElements();
        } catch {
          setRtcState('reconnecting');
        }
      } else if (sig.signal_type === 'webrtc_answer' && role === 'teacher') {
        const entry = peersRef.current.get(sig.from_peer_id);
        if (entry) {
          try {
            await entry.pc.setRemoteDescription(
              new RTCSessionDescription({ type: sig.payload.type as RTCSdpType, sdp: String(sig.payload.sdp || '') })
            );
            while (entry.pendingIce.length > 0) {
              const cand = entry.pendingIce.shift();
              if (cand) {
                await entry.pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
              }
            }
            if (entry.pendingReneg && entry.pc.signalingState === 'stable') {
              entry.pendingReneg = false;
              void renegotiateWithStudent(sig.from_peer_id);
            }
          } catch {
            // ignore stale SDP state
          }
        }
      } else if (sig.signal_type === 'webrtc_ice') {
        if (sig.payload) {
          const cand = sig.payload as unknown as RTCIceCandidateInit;
          const entry = peersRef.current.get(sig.from_peer_id);
          if (!entry) {
            const q = orphanIceByPeerRef.current.get(sig.from_peer_id) || [];
            q.push(cand);
            orphanIceByPeerRef.current.set(sig.from_peer_id, q);
          } else if (!entry.pc.remoteDescription) {
            entry.pendingIce.push(cand);
          } else {
            await entry.pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
          }
        }
      }
    },
    [attachStudentVideoToElements, createOfferToStudent, renegotiateWithStudent, role, sendSignal, stopAllMediaAndPeers, t]
  );

  // Real WebRTC audio transmission & reception verification via RTCPeerConnection.getStats()
  useEffect(() => {
    if (phase !== 'live' || Platform.OS !== 'web') return;
    const statsTimer = setInterval(async () => {
      if (role === 'student') {
        if (!studentMicOnRef.current || !studentMicStreamRef.current) {
          lastAudioBytesSentRef.current = 0;
          zeroBytesTicksRef.current = 0;
          autoRenegSentRef.current = false;
          setStudentTxStatus('idle');
          return;
        }
        const liveTrack = studentMicStreamRef.current.getAudioTracks().find((tr) => tr.readyState === 'live');
        if (!liveTrack) {
          studentMicOnRef.current = false;
          setStudentMicOn(false);
          setStudentTxStatus('failed');
          setStatusError(t('Microphone track stopped unexpectedly. Tap Speak to reconnect.', 'மைக்ரோஃபோன் துண்டிக்கப்பட்டது. மீண்டும் முயற்சிக்கவும்.'));
          return;
        }
        let maxBytesSent = 0;
        let hasActiveSender = false;
        for (const [, entry] of peersRef.current) {
          if (entry.pc.connectionState === 'connected' || entry.pc.connectionState === 'connecting') {
            hasActiveSender = true;
          }
          try {
            const report = await entry.pc.getStats();
            report.forEach((stat: any) => {
              if (stat.type === 'outbound-rtp' && (stat.kind === 'audio' || stat.mediaType === 'audio')) {
                maxBytesSent = Math.max(maxBytesSent, Number(stat.bytesSent || 0));
              }
            });
          } catch {
            // ignore transient stats error
          }
        }
        if (maxBytesSent > lastAudioBytesSentRef.current || maxBytesSent > 0) {
          lastAudioBytesSentRef.current = maxBytesSent;
          zeroBytesTicksRef.current = 0;
          setStudentTxStatus('transmitting');
        } else {
          zeroBytesTicksRef.current += 1;
          if (zeroBytesTicksRef.current >= 2 && hasActiveSender && !autoRenegSentRef.current) {
            autoRenegSentRef.current = true;
            const tPeer = teacherPeerIdRef.current || sessionInfo?.teacher_peer_id;
            if (tPeer) {
              void sendSignal(tPeer, 'webrtc_need_offer', { reason: 'student_mic_renegotiate' });
            }
          }
          setStudentTxStatus(zeroBytesTicksRef.current >= 4 ? 'failed' : 'connecting');
        }
      } else if (role === 'teacher') {
        const nextMap: Record<string, { bytesReceived: number; receiving: boolean }> = {};
        for (const [peerId, entry] of peersRef.current) {
          try {
            const report = await entry.pc.getStats();
            let rxBytes = 0;
            report.forEach((stat: any) => {
              if (stat.type === 'inbound-rtp' && (stat.kind === 'audio' || stat.mediaType === 'audio')) {
                rxBytes = Math.max(rxBytes, Number(stat.bytesReceived || 0));
              }
            });
            const prevBytes = prevTeacherRxBytesRef.current[peerId] || 0;
            prevTeacherRxBytesRef.current[peerId] = rxBytes;
            nextMap[peerId] = {
              bytesReceived: rxBytes,
              receiving: rxBytes > prevBytes && rxBytes > 0,
            };
          } catch {
            // ignore
          }
        }
        setStudentAudioStatsByPeer(nextMap);
      }
    }, 2000);
    return () => clearInterval(statsTimer);
  }, [phase, role, sendSignal, sessionInfo?.teacher_peer_id, t]);

  const applySyncPayload = useCallback(
    async (data: LiveSyncPayload) => {
      selfPeerRef.current = data.self_peer_id;
      setSelfPeerIdState(data.self_peer_id);
      if (data.live_quiz !== undefined) {
        const nextLq = data.live_quiz ?? null;
        setLiveQuiz(nextLq);
        if (role === 'student' && nextLq && nextLq.status === 'active') {
          const promptKey = `${nextLq.live_quiz_id}:${nextLq.question_status}:${nextLq.current_question_index}`;
          if (lastQuizPromptRef.current !== promptKey) {
            lastQuizPromptRef.current = promptKey;
            setRightTab('quiz');
          }
        }
      }
      setSessionInfo(data.session);
      setElapsedSec(data.session.elapsed_seconds);
      setParticipants(data.participants);
      if (!data.session.screen_sharing_active) {
        setHasRemoteScreenTrack(false);
        setScreenZoom(1);
        setPipSwapped(false);
      }
      if (!data.session.camera_active) {
        setHasRemoteCamTrack(false);
      }
      if (!data.session.camera_active && !data.session.screen_sharing_active) {
        setHasDecodedVideoFrames(false);
        setVideoConnectTimedOut(false);
        videoRecoveryCountRef.current = 0;
      }
      if (data.last_signal_id > lastSigRef.current) lastSigRef.current = data.last_signal_id;
      if (data.last_chat_id > lastChatRef.current) lastChatRef.current = data.last_chat_id;

      if (data.messages.length > 0) {
        setMessages((prev) => {
          const seen = new Set(prev.map((m) => m.id));
          const merged = [...prev];
          for (const m of data.messages) {
            if (!seen.has(m.id)) {
              merged.push(m);
              seen.add(m.id);
            } else {
              const idx = merged.findIndex((x) => x.id === m.id);
              if (idx >= 0) merged[idx] = m;
            }
          }
          return merged.slice(-100);
        });
      }

      if (role === 'student') {
        if (data.session?.teacher_peer_id) {
          teacherPeerIdRef.current = data.session.teacher_peer_id;
        }
        studentMicPermittedRef.current = data.self_mic_permitted;
        setStudentMicPermitted(data.self_mic_permitted);
        setHandRaised(data.self_hand_raised);
        if (!data.self_mic_permitted && (studentMicStreamRef.current || studentMicOnRef.current)) {
          if (studentMicStreamRef.current) {
            studentMicStreamRef.current.getTracks().forEach((tr) => tr.stop());
            studentMicStreamRef.current = null;
          }
          peersRef.current.forEach((entry) => {
            if (entry.audioSender) void entry.audioSender.replaceTrack(null).catch(() => {});
          });
          studentMicOnRef.current = false;
          setStudentMicOn(false);
          setStudentTxStatus('idle');
        }
        if (data.self_removed) {
          stopAllMediaAndPeers();
          setPhase('removed');
          return;
        }
      }

      if (data.session.status !== 'live') {
        stopAllMediaAndPeers();
        setEndReason(data.session.end_reason || t('Live class session has ended.', 'நேரலை வகுப்பு முடிந்தது.'));
        setPhase('ended');
        return;
      }

      // Teacher establishes WebRTC offers to newly joined online students
      if (role === 'teacher') {
        const activeIds = new Set(data.participants.map((p) => p.peer_id));
        peersRef.current.forEach((entry, pid) => {
          if (!activeIds.has(pid)) {
            try {
              entry.pc.close();
            } catch {
              // ignore
            }
            peersRef.current.delete(pid);
            const aRec = teacherRemoteAudioMapRef.current.get(pid);
            if (aRec) {
              try {
                aRec.el.pause();
                aRec.el.srcObject = null;
                aRec.el.remove?.();
              } catch {
                // ignore
              }
              teacherRemoteAudioMapRef.current.delete(pid);
            }
          }
        });
        for (const p of data.participants) {
          if (!peersRef.current.has(p.peer_id)) {
            void createOfferToStudent(p.peer_id);
          }
        }
      }

      for (const sig of data.signals) {
        await handleIncomingSignal(sig);
      }
    },
    [createOfferToStudent, handleIncomingSignal, role, stopAllMediaAndPeers, t]
  );
  applySyncPayloadRef.current = applySyncPayload;

  // Student joins once on mount
  useEffect(() => {
    if (role !== 'student' || joinedOnceRef.current || !token) return;
    joinedOnceRef.current = true;
    (async () => {
      try {
        const res = await fetch(`${apiUrl}/student/live/${classId}/join`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.status === 401) {
          onSessionExpired?.();
          return;
        }
        const body = await res.json().catch(() => null);
        if (!res.ok || !body) {
          setStatusError(body?.detail || t('Could not join live classroom.', 'வகுப்பில் இணைய முடியவில்லை.'));
          return;
        }
        await applySyncPayload(body as LiveSyncPayload);
      } catch {
        setStatusError(t('Network error joining classroom.', 'வகுப்பில் இணைவதில் பிணையப் பிழை.'));
      }
    })();
  }, [apiUrl, applySyncPayload, classId, onSessionExpired, role, t, token]);

  // If teacher opens an already-LIVE class (reconnect), automatically call /start to rehydrate
  useEffect(() => {
    if (role !== 'teacher' || initialStatus !== 'live' || joinedOnceRef.current || !token) return;
    joinedOnceRef.current = true;
    (async () => {
      try {
        const res = await fetch(`${apiUrl}/teacher/live/${classId}/start`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ camera_active: cameraOnRef.current, mic_active: micOnRef.current }),
        });
        if (res.ok) {
          const body = (await res.json()) as LiveSyncPayload;
          setPhase('live');
          await applySyncPayloadRef.current(body);
        }
      } catch {
        // user can click Start manually
      }
    })();
  }, [apiUrl, classId, initialStatus, role, token]);

  // Adaptive polling sync loop while live (stable deps — never resets timer when toggling cam/mic/screen!)
  useEffect(() => {
    if (phase !== 'live' || !token) return;
    let cancelled = false;
    let timerId: ReturnType<typeof setTimeout> | null = null;

    const poll = async () => {
      if (cancelled) return;
      if (syncInFlightRef.current) {
        pendingImmediateSyncRef.current = true;
        return;
      }
      syncInFlightRef.current = true;
      try {
        const bodyPayload =
          role === 'teacher'
            ? {
                last_signal_id: lastSigRef.current,
                last_chat_id: lastChatRef.current,
                camera_active: cameraOnRef.current,
                mic_active: micOnRef.current,
                screen_sharing_active: screenOnRef.current,
              }
            : {
                last_signal_id: lastSigRef.current,
                last_chat_id: lastChatRef.current,
              };
        const res = await fetch(`${apiUrl}/${basePath}/${classId}/sync`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(bodyPayload),
        });
        if (res.status === 401) {
          onSessionExpiredRef.current?.();
          return;
        }
        if (res.ok) {
          const body = (await res.json()) as LiveSyncPayload;
          await applySyncPayloadRef.current(body);
        }
      } catch {
        // transient drop
      } finally {
        syncInFlightRef.current = false;
        if (!cancelled) {
          if (pendingImmediateSyncRef.current) {
            pendingImmediateSyncRef.current = false;
            void poll();
          } else {
            const fast = rtcStateRef.current === 'connecting' || rtcStateRef.current === 'reconnecting';
            timerId = setTimeout(() => void poll(), fast ? 650 : 1200);
          }
        }
      }
    };

    triggerImmediateSyncRef.current = () => {
      if (timerId) {
        clearTimeout(timerId);
        timerId = null;
      }
      void poll();
    };
    timerId = setTimeout(() => void poll(), 350);

    // Recover playback & sync immediately when returning from background tab/mobile app switch
    const onVisChange = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        void poll();
        if (videoElRef.current && videoElRef.current.srcObject && videoElRef.current.paused) {
          void videoElRef.current.play().catch(() => {});
        }
        if (remoteAudioStudentElRef.current && remoteAudioStudentElRef.current.srcObject && remoteAudioStudentElRef.current.paused) {
          remoteAudioStudentElRef.current.muted = false;
          void remoteAudioStudentElRef.current.play().catch(() => setAudioBlocked(true));
        }
      }
    };
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onVisChange);
    }

    return () => {
      cancelled = true;
      triggerImmediateSyncRef.current = null;
      if (timerId) clearTimeout(timerId);
      if (Platform.OS === 'web' && typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVisChange);
      }
    };
  }, [apiUrl, basePath, classId, phase, role, token]);

  // Teacher roster sync (assigned students + join/leave status + XP rank)
  useEffect(() => {
    if (role !== 'teacher' || !token) return;
    const fetchRoster = async () => {
      const r = await fetch(`${apiUrl}/teacher/live/${classId}/roster`, {
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => null);
      if (r && r.ok) setBatchRoster(await r.json());
    };
    triggerRosterSyncRef.current = () => {
      void fetchRoster();
    };
    void fetchRoster();
    const rt = setInterval(() => void fetchRoster(), 4000);
    return () => {
      triggerRosterSyncRef.current = null;
      clearInterval(rt);
    };
  }, [apiUrl, classId, role, token]);

  // Teacher Device Controls: Camera with accurate error diagnosis + selector + constraint fallback
  async function acquireCameraStream(deviceIdOverride?: string): Promise<MediaStream | null> {
    if (Platform.OS !== 'web' || typeof navigator === 'undefined') return null;
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
      setCamStatus('unsupported');
      setStatusError(
        t(
          'Camera API is unavailable in this browser or non-HTTPS origin. Use HTTPS or localhost in Chrome/Edge.',
          'இந்த உலாவியில் கேமரா வசதி கிடைக்கவில்லை (HTTPS தேவை).'
        )
      );
      return null;
    }
    const targetId = deviceIdOverride ?? selectedCameraId;
    const primaryConstraint: MediaStreamConstraints = {
      video: targetId
        ? {
            deviceId: { exact: targetId },
            width: { ideal: 1280, min: 640 },
            height: { ideal: 720, min: 480 },
            frameRate: { ideal: 30, max: 30 },
          }
        : {
            facingMode: 'user',
            width: { ideal: 1280, min: 640 },
            height: { ideal: 720, min: 480 },
            frameRate: { ideal: 30, max: 30 },
          },
      audio: false,
    };

    try {
      return await navigator.mediaDevices.getUserMedia(primaryConstraint);
    } catch (err) {
      const name = (err as { name?: string })?.name || '';
      if (name === 'OverconstrainedError' || name === 'ConstraintNotSatisfiedError') {
        try {
          return await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        } catch (fallbackErr) {
          const fname = (fallbackErr as { name?: string })?.name || '';
          return handleCameraError(fname);
        }
      }
      return handleCameraError(name);
    }
  }

  function handleCameraError(errName: string): null {
    if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError' || errName === 'SecurityError') {
      setCamStatus('denied');
      setStatusError(
        t(
          'Camera permission denied. Allow Camera access in your browser address bar, then press Retry Camera.',
          'கேமரா அனுமதி மறுக்கப்பட்டது. உலாவி முகவரிப் பட்டியில் அனுமதி வழங்கி மீண்டும் முயற்சிக்கவும்.'
        )
      );
    } else if (errName === 'NotReadableError' || errName === 'TrackStartError') {
      setCamStatus('busy');
      setStatusError(
        t(
          'Camera is busy (used by another app or blocked by OS privacy settings). Close Zoom/Teams/other tabs and tap Retry Camera.',
          'கேமரா வேறு செயலியில் பயன்பாட்டில் உள்ளது அல்லது Windows தனியுரிமை அமைப்பில் முடக்கப்பட்டுள்ளது.'
        )
      );
    } else if (errName === 'NotFoundError' || errName === 'DevicesNotFoundError') {
      setCamStatus('unavailable');
      setStatusError(
        t(
          'No physical camera device found by browser. Check USB/Windows Camera privacy settings or teach using Microphone / Screen Share.',
          'கேமரா சாதனம் கண்டறியப்படவில்லை. மைக்ரோஃபோன் அல்லது திரைப் பகிர்வு மூலம் கற்பிக்கலாம்.'
        )
      );
    } else {
      setCamStatus('unavailable');
      setStatusError(
        t(
          `Could not start camera (${errName || 'device error'}). Check Windows Camera privacy settings or retry.`,
          `கேமராவை இயக்க முடியவில்லை (${errName || 'பிழை'}). மீண்டும் முயற்சிக்கவும்.`
        )
      );
    }
    return null;
  }

  async function handleToggleTeacherCamera(deviceIdOverride?: string) {
    if (role !== 'teacher' || Platform.OS !== 'web') return;
    setStatusError(null);
    if (!deviceIdOverride && cameraOnRef.current && localCamStreamRef.current) {
      localCamStreamRef.current.getTracks().forEach((tr) => tr.stop());
      localCamStreamRef.current = null;
      cameraOnRef.current = false;
      setCameraOn(false);
      await rebuildTeacherPreviewAndTracks(true);
      return;
    }

    const stream = await acquireCameraStream(deviceIdOverride);
    if (!stream) return;

    if (localCamStreamRef.current) {
      localCamStreamRef.current.getTracks().forEach((tr) => tr.stop());
    }
    const vTrack = stream.getVideoTracks()[0];
    if (vTrack) {
      vTrack.enabled = true;
      if ('contentHint' in vTrack) {
        try {
          vTrack.contentHint = 'motion';
        } catch {
          // ignore
        }
      }
      vTrack.onended = () => {
        localCamStreamRef.current = null;
        cameraOnRef.current = false;
        setCameraOn(false);
        void rebuildTeacherPreviewAndTracks(true);
      };
    }
    localCamStreamRef.current = stream;
    cameraOnRef.current = true;
    setCamStatus('ready');
    setCameraOn(true);
    void refreshMediaDevices();
    await rebuildTeacherPreviewAndTracks(true);
  }

  async function handleSwitchCameraDevice(nextDeviceId: string) {
    setSelectedCameraId(nextDeviceId);
    if (cameraOnRef.current) {
      await handleToggleTeacherCamera(nextDeviceId);
    }
  }

  async function handleToggleTeacherMic(deviceIdOverride?: string) {
    if (role !== 'teacher' || Platform.OS !== 'web') return;
    setStatusError(null);
    if (!deviceIdOverride && micOnRef.current && localMicStreamRef.current) {
      localMicStreamRef.current.getTracks().forEach((tr) => tr.stop());
      localMicStreamRef.current = null;
      micOnRef.current = false;
      setMicOn(false);
      await rebuildTeacherPreviewAndTracks(true);
      return;
    }
    try {
      const targetMic = deviceIdOverride ?? selectedMicIdRef.current;
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: targetMic
            ? {
                deviceId: { exact: targetMic },
                echoCancellation: true,
                noiseSuppression: true,
                autoGainControl: true,
              }
            : { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
          video: false,
        });
      } catch (cErr) {
        const cName = (cErr as { name?: string })?.name || '';
        if (cName === 'OverconstrainedError' || cName === 'ConstraintNotSatisfiedError') {
          stream = await navigator.mediaDevices.getUserMedia({
            audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
            video: false,
          });
        } else {
          throw cErr;
        }
      }
      if (localMicStreamRef.current) {
        localMicStreamRef.current.getTracks().forEach((tr) => tr.stop());
      }
      const aTrack = stream.getAudioTracks()[0];
      if (aTrack) aTrack.enabled = true;
      localMicStreamRef.current = stream;
      micOnRef.current = true;
      setMicStatus('ready');
      setMicOn(true);
      void refreshMediaDevices();
      await rebuildTeacherPreviewAndTracks(true);
    } catch (err) {
      const name = (err as { name?: string })?.name || '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setMicStatus('denied');
        setStatusError(t('Microphone permission denied by browser.', 'மைக்ரோஃபோன் அனுமதி மறுக்கப்பட்டது.'));
      } else if (name === 'NotReadableError' || name === 'TrackStartError') {
        setMicStatus('busy');
        setStatusError(t('Microphone is busy in another app.', 'மைக்ரோஃபோன் வேறு செயலியில் பயன்பாட்டில் உள்ளது.'));
      } else {
        setMicStatus('unavailable');
        setStatusError(t('No physical microphone detected.', 'மைக்ரோஃபோன் சாதனம் கண்டறியப்படவில்லை.'));
      }
    }
  }

  async function handleSwitchMicDevice(nextMicId: string) {
    setSelectedMicId(nextMicId);
    if (micOnRef.current) {
      await handleToggleTeacherMic(nextMicId);
    }
  }

  async function handleToggleScreenShare() {
    if (role !== 'teacher' || Platform.OS !== 'web') return;
    setStatusError(null);
    if (screenOnRef.current && screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach((tr) => tr.stop());
      screenStreamRef.current = null;
      screenOnRef.current = false;
      setScreenOn(false);
      setScreenInfoLabel('');
      await rebuildTeacherPreviewAndTracks(true);
      return;
    }
    if (!screenSupported) {
      setStatusError(
        t(
          'Screen sharing requires a supported desktop/laptop browser (Chrome or Edge) over HTTPS.',
          'திரைப் பகிர்வு கணினி Chrome/Edge உலாவியில் மட்டுமே ஆதரிக்கப்படுகிறது.'
        )
      );
      return;
    }
    try {
      let sStream: MediaStream;
      try {
        sStream = await navigator.mediaDevices.getDisplayMedia({
          video: {
            cursor: 'always',
            width: { ideal: 1920, max: 2560 },
            height: { ideal: 1080, max: 1440 },
            frameRate: { ideal: 24, max: 30 },
          } as any,
          audio: false,
        });
      } catch (scErr) {
        const scName = (scErr as { name?: string })?.name || '';
        if (scName === 'OverconstrainedError' || scName === 'TypeError') {
          sStream = await navigator.mediaDevices.getDisplayMedia({
            video: { cursor: 'always' } as any,
            audio: false,
          });
        } else {
          throw scErr;
        }
      }
      const vTrack = sStream.getVideoTracks()[0];
      if (vTrack) {
        vTrack.enabled = true;
        if ('contentHint' in vTrack) {
          try {
            vTrack.contentHint = 'detail';
          } catch {
            // ignore
          }
        }
        const settings = vTrack.getSettings?.() || {};
        const resLabel =
          settings.width && settings.height ? `${settings.width}×${settings.height}` : '';
        setScreenInfoLabel(vTrack.label ? `${vTrack.label}${resLabel ? ` (${resLabel})` : ''}` : resLabel);
        vTrack.onended = () => {
          screenStreamRef.current = null;
          screenOnRef.current = false;
          setScreenOn(false);
          setScreenInfoLabel('');
          void rebuildTeacherPreviewAndTracks(true);
        };
      }
      screenStreamRef.current = sStream;
      screenOnRef.current = true;
      setScreenOn(true);
      await rebuildTeacherPreviewAndTracks(true);
    } catch (err) {
      const name = (err as { name?: string })?.name || '';
      if (name === 'NotAllowedError') {
        setStatusError(t('Screen sharing cancelled or permission dismissed.', 'திரைப் பகிர்வு ரத்து செய்யப்பட்டது.'));
      } else {
        setStatusError(t('Screen sharing unavailable in this browser window.', 'திரைப் பகிர்வு கிடைக்கவில்லை.'));
      }
    }
  }

  async function handleTeacherStartLive() {
    if (role !== 'teacher' || startingLive) return;
    setStartingLive(true);
    setStatusError(null);
    try {
      const res = await fetch(`${apiUrl}/teacher/live/${classId}/start`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ camera_active: cameraOnRef.current, mic_active: micOnRef.current }),
      });
      if (res.status === 401) {
        onSessionExpired?.();
        return;
      }
      const body = await res.json().catch(() => null);
      if (!res.ok || !body) {
        setStatusError(body?.detail || t('Could not start live class.', 'நேரலை வகுப்பைத் தொடங்க முடியவில்லை.'));
        return;
      }
      setPhase('live');
      await applySyncPayloadRef.current(body as LiveSyncPayload);
      setTimeout(() => triggerImmediateSyncRef.current?.(), 150);
    } finally {
      setStartingLive(false);
    }
  }

  async function handleConfirmTeacherEnd() {
    if (role !== 'teacher' || endingLive) return;
    setEndingLive(true);
    try {
      const res = await fetch(`${apiUrl}/teacher/live/${classId}/end`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ reason: 'Ended cleanly by teacher' }),
      });
      stopAllMediaAndPeers();
      setConfirmEndOpen(false);
      if (res.ok) {
        onExitClassroom(true);
      } else {
        setPhase('ended');
      }
    } finally {
      setEndingLive(false);
    }
  }

  const handleStudentLeave = useCallback(async () => {
    stopAllMediaAndPeers();
    if (role === 'student' && token) {
      await fetch(`${apiUrl}/student/live/${classId}/leave`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => {});
    }
    onExitClassroom(false);
  }, [apiUrl, classId, onExitClassroom, role, stopAllMediaAndPeers, token]);

  // Register Android/Browser Back step inside Active Live Classroom with safe confirmation!
  useRegisterBackStep(
    phase === 'live' || (role === 'teacher' && phase === 'lobby'),
    `live-room-${role}-${classId}`,
    () => {
      if (role === 'teacher') {
        stopAllMediaAndPeers();
        if (onGoBackWithoutEnding) onGoBackWithoutEnding();
        else onExitClassroom(false);
      } else {
        void handleStudentLeave();
      }
    },
    phase === 'live'
      ? () =>
          role === 'teacher'
            ? {
                title: t('Leave Live Classroom View?', 'நேரலை வகுப்புத் திரையை விட்டுச் செல்லவா?'),
                message: t(
                  'Going back pauses your local camera & mic preview without ending class for students. Click "End Class" inside the room to end the session for everyone.',
                  'பின்செல்லும்போது மாணவர்களுக்கான வகுப்பு முடிவடையாது. அனைவருக்கும் முடிக்க "வகுப்பை முடி" அழுத்தவும்.'
                ),
                stayLabel: t('Stay in Class', 'வகுப்பில் இரு'),
                leaveLabel: t('Go Back', 'திரும்பு'),
              }
            : {
                title: t('Leave Live Class?', 'நேரலை வகுப்பிலிருந்து வெளியேறவா?'),
                message: t(
                  'Your attendance so far is saved. Do you want to leave the live classroom?',
                  'இதுவரை உங்கள் வருகை சேமிக்கப்பட்டுள்ளது. வெளியேற விரும்புகிறீர்களா?'
                ),
                stayLabel: t('Stay in Class', 'தொடரவும்'),
                leaveLabel: t('Leave Class', 'வெளியேறு'),
              }
      : undefined
  );

  async function handleStudentToggleMic() {
    if (role !== 'student' || !studentMicPermittedRef.current || Platform.OS !== 'web' || micTogglingRef.current) return;
    if (audioBlocked && remoteAudioStudentElRef.current) {
      remoteAudioStudentElRef.current.muted = false;
      void remoteAudioStudentElRef.current.play().then(() => setAudioBlocked(false)).catch(() => {});
    }
    micTogglingRef.current = true;
    setStatusError(null);
    try {
      if (studentMicOnRef.current) {
        if (studentMicStreamRef.current) {
          studentMicStreamRef.current.getTracks().forEach((tr) => tr.stop());
          studentMicStreamRef.current = null;
        }
        for (const [, entry] of peersRef.current) {
          if (entry.audioSender) {
            await entry.audioSender.replaceTrack(null).catch(() => {});
          }
        }
        studentMicOnRef.current = false;
        setStudentMicOn(false);
        setStudentTxStatus('idle');
        lastAudioBytesSentRef.current = 0;
        zeroBytesTicksRef.current = 0;
        autoRenegSentRef.current = false;
        return;
      }

      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        setStatusError(t('Microphone capture requires HTTPS and browser permission.', 'மைக்ரோஃபோன் வசதிக்கு HTTPS மற்றும் உலாவி அனுமதி தேவை.'));
        return;
      }

      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
          video: false,
        });
      } catch (constraintErr) {
        const errName = (constraintErr as { name?: string })?.name || '';
        if (errName === 'OverconstrainedError' || errName === 'ConstraintNotSatisfiedError') {
          stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
        } else {
          throw constraintErr;
        }
      }

      const track = stream.getAudioTracks()[0] || null;
      if (!track || track.readyState !== 'live') {
        stream.getTracks().forEach((tr) => tr.stop());
        setStatusError(t('Microphone failed to start capturing audio. Please check your mic and try again.', 'மைக்ரோஃபோன் ஒலிப் பதிவு தொடங்கவில்லை. மீண்டும் முயலவும்.'));
        return;
      }

      track.enabled = true;
      track.onended = () => {
        if (studentMicStreamRef.current === stream) {
          studentMicStreamRef.current = null;
          studentMicOnRef.current = false;
          setStudentMicOn(false);
          setStudentTxStatus('idle');
          peersRef.current.forEach((entry) => {
            if (entry.audioSender) void entry.audioSender.replaceTrack(null).catch(() => {});
          });
        }
      };

      studentMicStreamRef.current = stream;
      studentMicOnRef.current = true;
      lastAudioBytesSentRef.current = 0;
      zeroBytesTicksRef.current = 0;
      autoRenegSentRef.current = false;

      let attachedCount = 0;
      let needsRenegotiate = false;
      for (const [, entry] of peersRef.current) {
        const audioTr = entry.pc
          .getTransceivers()
          .find((tr) => tr.receiver?.track?.kind === 'audio' || tr.sender?.track?.kind === 'audio');
        const sender = entry.audioSender || audioTr?.sender || null;
        if (audioTr) {
          try {
            audioTr.direction = 'sendrecv';
          } catch {
            // ignore
          }
        }
        if (sender) {
          entry.audioSender = sender;
          await sender.replaceTrack(track);
          attachedCount += 1;
          if (!audioTr || (audioTr.currentDirection !== 'sendrecv' && audioTr.currentDirection !== 'sendonly')) {
            needsRenegotiate = true;
          }
        }
      }

      if (attachedCount === 0) {
        // Teacher peer not connected yet — request an immediate offer so student mic binds when connected
        const tPeer = teacherPeerIdRef.current || sessionInfo?.teacher_peer_id;
        if (tPeer) {
          void sendSignal(tPeer, 'webrtc_need_offer', { reason: 'student_mic_renegotiate' });
        }
        setStudentTxStatus('connecting');
        setStudentMicOn(true);
      } else {
        setStudentMicOn(true);
        setStudentTxStatus('connecting');
        if (needsRenegotiate) {
          const tPeer = teacherPeerIdRef.current || sessionInfo?.teacher_peer_id;
          if (tPeer) {
            void sendSignal(tPeer, 'webrtc_need_offer', { reason: 'student_mic_renegotiate' });
          }
        }
      }
    } catch (err) {
      studentMicOnRef.current = false;
      setStudentMicOn(false);
      setStudentTxStatus('failed');
      const errName = (err as { name?: string })?.name || '';
      if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
        setStatusError(t('Microphone access denied on your device. Allow mic permission in browser settings.', 'மைக்ரோஃபோன் அனுமதி மறுக்கப்பட்டது. உலாவியில் அனுமதி அளிக்கவும்.'));
      } else if (errName === 'NotReadableError' || errName === 'TrackStartError') {
        setStatusError(t('Microphone is busy in another app. Close other apps and try again.', 'மைக்ரோஃபோன் வேறு செயலியில் பயன்பாட்டில் உள்ளது.'));
      } else {
        setStatusError(t('No working microphone found on this device.', 'இந்தச் சாதனத்தில் மைக்ரோஃபோன் கிடைக்கவில்லை.'));
      }
    } finally {
      micTogglingRef.current = false;
    }
  }

  async function handleToggleRaiseHand() {
    if (role !== 'student' || phase !== 'live') return;
    const next = !handRaised;
    setHandRaised(next);
    const res = await fetch(`${apiUrl}/student/live/${classId}/raise-hand`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ raised: next }),
    }).catch(() => null);
    if (res && !res.ok) setHandRaised(!next);
  }

  async function handleSendChat() {
    const clean = chatInput.trim();
    if (!clean || sendingChat || phase !== 'live') return;
    setSendingChat(true);
    try {
      const res = await fetch(`${apiUrl}/${basePath}/${classId}/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ message_text: clean }),
      });
      if (res.ok) {
        const msg = (await res.json()) as LiveChatEntry;
        setChatInput('');
        setMessages((prev) => (prev.some((x) => x.id === msg.id) ? prev : [...prev, msg]));
        if (msg.id > lastChatRef.current) lastChatRef.current = msg.id;
      } else {
        const b = await res.json().catch(() => null);
        setStatusError(b?.detail || t('Could not send message.', 'செய்தியை அனுப்ப முடியவில்லை.'));
      }
    } finally {
      setSendingChat(false);
    }
  }

  async function handleTeacherParticipantAction(
    peerId: string,
    action: 'acknowledge_hand' | 'dismiss_hand' | 'allow_mic' | 'revoke_mic' | 'mute_all' | 'remove'
  ) {
    if (role !== 'teacher') return;
    await fetch(`${apiUrl}/teacher/live/${classId}/participants/${encodeURIComponent(peerId)}/action`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ action }),
    });
    if (action === 'remove') {
      setConfirmRemovePeer(null);
    }
  }

  async function handleModerateChat(messageId: number, action: 'delete' | 'pin' | 'unpin') {
    if (role !== 'teacher') return;
    await fetch(`${apiUrl}/teacher/live/${classId}/chat/${messageId}/moderate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ action }),
    });
  }

  async function handleFullscreen() {
    if (Platform.OS !== 'web') {
      setIsFallbackFullscreen((prev) => {
        const next = !prev;
        setIsFullscreen(next);
        return next;
      });
      return;
    }
    if (isFallbackFullscreen) {
      setIsFallbackFullscreen(false);
      setIsFullscreen(false);
      try {
        (window.screen?.orientation as unknown as { unlock?: () => void })?.unlock?.();
      } catch {
        // ignore
      }
      return;
    }
    if (typeof document !== 'undefined' && document.fullscreenElement) {
      await document.exitFullscreen().catch(() => {});
      setIsFullscreen(false);
      return;
    }
    try {
      (window.screen?.orientation as unknown as { lock?: (o: string) => Promise<void> })?.lock?.('landscape')?.catch?.(() => {});
    } catch {
      // ignore unsupported orientation lock
    }
    if (stageBoxRef.current && typeof stageBoxRef.current.requestFullscreen === 'function') {
      try {
        await stageBoxRef.current.requestFullscreen();
        setIsFullscreen(true);
        return;
      } catch {
        // iOS Safari / Android WebView fallback modal
      }
    }
    setIsFallbackFullscreen(true);
    setIsFullscreen(true);
  }

  function handleRetryStudentVideo() {
    setVideoConnectTimedOut(false);
    setRtcNetworkNote(null);
    videoRecoveryCountRef.current = 0;
    const tPeer = teacherPeerIdRef.current || sessionInfo?.teacher_peer_id;
    if (tPeer) {
      setRtcState('connecting');
      void sendSignal(tPeer, 'webrtc_need_offer', { reason: 'ice_restart' });
    }
    attachStudentVideoToElements();
    triggerImmediateSyncRef.current?.();
  }

  const raisedHandPeers = participants.filter((p) => p.hand_raised);
  const teacherPhotoUri = buildPhoto(apiUrl, sessionInfo?.teacher_photo_url || teacherPhotoUrl);
  const resolvedCourseName = sessionInfo?.course_name || courseName || subject;
  const resolvedBatchName = sessionInfo?.batch_name || batchName;
  const isCourseBatch = Boolean(sessionInfo?.is_course_batch_class || isCourseBatchClass || resolvedBatchName);
  const displayBatchOrClass =
    isCourseBatch && resolvedBatchName
      ? `${resolvedCourseName} — ${resolvedBatchName}`
      : sessionInfo?.class_label || classLabel || `Class ${classLevel} • ${subject}`;
  const displayTopic = sessionInfo?.topic || topic || sessionInfo?.chapter || chapter || classTitle;
  const totalAssignedCount =
    batchRoster?.total_assigned ?? sessionInfo?.assigned_count ?? participants.length;
  const connectedCount = batchRoster?.connected_count ?? participants.length;
  const effectiveCap = sessionInfo?.max_live_capacity ?? maxParticipants;

  const teacherSendingScreen = Boolean(sessionInfo?.screen_sharing_active);
  const teacherSendingCam = Boolean(sessionInfo?.camera_active);
  const teacherSendingVideo = Boolean(teacherSendingScreen || teacherSendingCam);
  const bothMediaActive = Boolean(teacherSendingScreen && teacherSendingCam);
  const showingScreenInPrimary = bothMediaActive ? !pipSwapped : teacherSendingScreen;
  const showStudentLiveVideo = role === 'student' && teacherSendingVideo && hasDecodedVideoFrames;

  const studentStatusBadgeText = (() => {
    if (rtcState === 'failed' || videoConnectTimedOut) {
      return t('🔴 Video Failed (Tap Retry)', '🔴 வீடியோ தோல்வி (மீண்டும்)');
    }
    if (rtcState === 'reconnecting') return t('🟠 Reconnecting...', '🟠 மீண்டும் இணைகிறது...');
    if (rtcState === 'unavailable') return t('⚪ Media Unavailable', '⚪ ஊடகம் இல்லை');
    if (teacherSendingVideo) {
      if (hasDecodedVideoFrames) {
        return bothMediaActive
          ? t('🟢 Screen + Cam Live', '🟢 திரை + கேமரா')
          : teacherSendingScreen
            ? t('🟢 Screen Share Live', '🟢 திரைப் பகிர்வு')
            : t('🟢 Camera Live', '🟢 நேரலை கேமரா');
      }
      return teacherSendingScreen
        ? t('🟡 Connecting Screen...', '🟡 திரை இணைகிறது...')
        : t('🟡 Connecting Video...', '🟡 வீடியோ இணைகிறது...');
    }
    if (hasRemoteAudioTrack || sessionInfo?.mic_active) {
      return rtcState === 'connected'
        ? t('🟢 Audio Live • Camera Off', '🟢 ஆடியோ நேரலை • கேமரா OFF')
        : t('🟡 Connecting Audio...', '🟡 ஆடியோ இணைகிறது...');
    }
    return rtcState === 'connected'
      ? t('⚪ Connected • Camera Off', '⚪ இணைந்தது • கேமரா OFF')
      : t('🟡 Connecting...', '🟡 இணைகிறது...');
  })();

  // CLASS ENDED / REMOVED SCREEN
  if (phase === 'ended' && role === 'student') {
    return (
      <DinoLiveCompletionScreen
        apiUrl={apiUrl}
        token={token}
        classId={classId}
        classTitle={displayBatchOrClass}
        subject={subject}
        teacherName={sessionInfo?.teacher_name || teacherName}
        endReason={endReason || t('Class Has Ended. Attendance and quiz scores saved.', 'வகுப்பு முடிந்தது.')}
        returnToCourses={isCourseBatch}
        onReturnAcademy={() => {
          if (autoReturnTimerRef.current) clearTimeout(autoReturnTimerRef.current);
          onExitClassroom(true);
        }}
      />
    );
  }
  if (phase === 'ended' || phase === 'removed') {
    return (
      <View style={styles.endedCard}>
        <Image source={dinoTeacherLaptop} style={styles.endedMascot} resizeMode="contain" />
        <Text style={styles.endedTitle}>
          {phase === 'removed'
            ? t('Removed from Live Classroom', 'வகுப்பிலிருந்து நீக்கப்பட்டீர்கள்')
            : t('Class Has Ended', 'நேரலை வகுப்பு முடிந்தது')}
        </Text>
        <Text style={styles.endedSub}>
          {phase === 'removed'
            ? t('The teacher removed you from this session.', 'ஆசிரியர் உங்களை இந்த அமர்விலிருந்து நீக்கினார்.')
            : endReason || t('Your live classroom session has ended and attendance was saved.', 'நேரலை வகுப்பு முடிந்து வருகை சேமிக்கப்பட்டது.')}
        </Text>
        <Pressable accessibilityRole="button" onPress={() => onExitClassroom(true)} style={styles.returnBtn}>
          <Text style={styles.returnBtnText}>
            ← {role === 'teacher' ? t('Return to My Classes', 'என் வகுப்புகளுக்குத் திரும்பு') : t('Return to My Classes', 'வகுப்புகளுக்குத் திரும்பு')}
          </Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={[styles.wrapper, role === 'student' && styles.studentJungleShell]}>
      {/* COMPACT DEDICATED HEADER */}
      {role === 'teacher' ? (
        <View style={styles.teacherCompactHeader}>
          <View style={{ flex: 1, minWidth: 160, gap: 2 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <View style={styles.classBadgePill}>
                <Text style={styles.classBadgeTxt}>{displayBatchOrClass}</Text>
              </View>
              {phase === 'live' ? (
                <View style={styles.liveRedPill}>
                  <Text style={styles.liveRedTxt}>● LIVE • {formatClock(elapsedSec)}</Text>
                </View>
              ) : (
                <View style={styles.lobbyPill}>
                  <Text style={styles.lobbyPillTxt}>🟡 {t('Ready Lobby', 'தயார் நிலை')}</Text>
                </View>
              )}
            </View>
            <Text style={styles.topicMetaTxt}>
              {t('Topic', 'தலைப்பு')}: {displayTopic}
            </Text>
          </View>

          <View style={styles.rosterCountGroup}>
            <View style={styles.partPillCard}>
              <Text style={styles.partPillLabel}>{t('Assigned', 'ஒதுக்கப்பட்டது')}</Text>
              <Text style={styles.partPillCount}>{totalAssignedCount}</Text>
            </View>
            <View style={[styles.partPillCard, { backgroundColor: '#EFF6FF', borderColor: '#93C5FD' }]}>
              <Text style={[styles.partPillLabel, { color: '#1D4ED8' }]}>{t('Connected', 'இணைந்தது')}</Text>
              <Text style={[styles.partPillCount, { color: '#1E3A8A' }]}>{connectedCount}</Text>
            </View>
          </View>
        </View>
      ) : (
        <View style={styles.studentCompactHeader}>
          <Image
            source={{ uri: CLASS_HEADER_BOOKS_URI }}
            style={[styles.headerBooksImg, isCompact && { width: 38, height: 32 }]}
            resizeMode="contain"
          />
          <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
            <Text style={[styles.studentBarTitle, isCompact && { fontSize: 14.5 }]}>
              {displayBatchOrClass}
            </Text>
            <View style={styles.studentMetaBadgeRow}>
              <Text style={styles.studentTeacherTxt}>
                👩‍🏫 {sessionInfo?.teacher_name || teacherName}
              </Text>
              <View style={styles.topicCreamPill}>
                <Text style={styles.topicCreamTxt}>
                  🎯 {t('Topic', 'தலைப்பு')}: {displayTopic}
                </Text>
              </View>
            </View>
          </View>
          <View style={styles.headerRightCol}>
            <View style={styles.liveTimerBadge}>
              <Text style={styles.liveRedTxt}>● LIVE {formatClock(elapsedSec)}</Text>
            </View>
            <View style={styles.headerCountPill}>
              <Text style={styles.headerCountTxt}>👥 {participants.length}</Text>
            </View>
          </View>
        </View>
      )}

      {statusError ? (
        <View style={styles.errBanner}>
          <Text style={styles.errTxt}>⚠️ {statusError}</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            {role === 'teacher' && (camStatus === 'denied' || camStatus === 'busy' || camStatus === 'unavailable') ? (
              <Pressable onPress={() => void handleToggleTeacherCamera()} style={styles.retryInlineBtn}>
                <Text style={styles.retryInlineTxt}>{t('Retry Cam', 'மீண்டும்')}</Text>
              </Pressable>
            ) : null}
            <Pressable onPress={() => setStatusError(null)}>
              <Text style={{ fontWeight: '900', color: '#991B1B', paddingHorizontal: 4 }}>✕</Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      {/* Teacher Raise-Hand Notification Strip */}
      {role === 'teacher' && phase === 'live' && raisedHandPeers.length > 0 ? (
        <View style={styles.raiseAlertBar}>
          <Text style={styles.raiseAlertTxt} numberOfLines={1}>
            ✋ {raisedHandPeers.map((r) => r.display_name).join(', ')} {t('raised hand!', 'கை உயர்த்தியுள்ளார்!')}
          </Text>
          <Pressable onPress={() => setRightTab('participants')} style={styles.viewRaisedBtn}>
            <Text style={styles.viewRaisedTxt}>{t('Manage', 'நிர்வகி')}</Text>
          </Pressable>
        </View>
      ) : null}

      {/* MAIN RESPONSIVE CLASSROOM STAGE (Desktop Teacher: ~70% Video / ~30% Sidebar; Mobile: Compact Video + Toolbar + Tabs) */}
      <View style={[styles.stageSplit, !isDesktop && styles.stageSplitCol]}>
        {/* LEFT VIDEO / PRESENTATION PANEL */}
        <View style={[styles.videoCol, isDesktop && styles.videoColDesktop70]}>
          <View
            ref={(node) => {
              if (Platform.OS === 'web') stageBoxRef.current = node as unknown as HTMLDivElement;
            }}
            style={[styles.videoViewport, isCompact && styles.videoViewportCompact]}
          >
            {/* Teacher active Screen Share: Non-recursive card + Local Camera PiP when Camera is also ON */}
            {role === 'teacher' && screenOn ? (
              <View style={styles.screenSharingStageCard}>
                <Text style={{ fontSize: 38 }}>🖥️</Text>
                <Text style={styles.standbyTitle}>
                  {t('You are sharing your screen', 'உங்கள் திரையைப் பகிர்கிறீர்கள்')}
                </Text>
                {screenInfoLabel ? (
                  <Text style={styles.screenMetaPill}>{screenInfoLabel}</Text>
                ) : null}
                <Text style={styles.standbySub}>
                  {t(
                    'Share your slides, PDF, or another tab so students see crisp content. Your microphone stays active.',
                    'மற்ற மாணவர்கள் தெளிவாகப் பார்க்க உங்கள் பாடக் கோப்பு அல்லது வேறு தாவலைப் பகிரவும்.'
                  )}
                </Text>
                <Pressable onPress={() => void handleToggleScreenShare()} style={styles.stopShareStageBtn}>
                  <Text style={styles.stopShareStageTxt}>🛑 {t('Stop Screen Share', 'பகிர்வை நிறுத்து')}</Text>
                </Pressable>
                {Platform.OS === 'web' && cameraOn && localCamStreamRef.current ? (
                  <View style={[styles.studentPipBox, isCompact && styles.studentPipBoxCompact]}>
                    <video
                      ref={(el) => {
                        if (el && localCamStreamRef.current && el.srcObject !== localCamStreamRef.current) {
                          el.srcObject = localCamStreamRef.current;
                          el.muted = true;
                          void el.play().catch(() => {});
                        }
                      }}
                      autoPlay
                      playsInline
                      muted
                      style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                    />
                  </View>
                ) : null}
              </View>
            ) : Platform.OS === 'web' && ((role === 'teacher' && cameraOn) || (role === 'student' && teacherSendingVideo)) ? (
              <View style={{ width: '100%', height: '100%', position: 'relative', backgroundColor: '#0A1E42' }}>
                <div
                  style={{
                    width: '100%',
                    height: '100%',
                    overflow: screenZoom > 1 ? 'auto' : 'hidden',
                    display: 'flex',
                    alignItems: screenZoom > 1 ? 'flex-start' : 'center',
                    justifyContent: screenZoom > 1 ? 'flex-start' : 'center',
                    WebkitOverflowScrolling: 'touch',
                  }}
                >
                  <video
                    ref={(el) => {
                      videoElRef.current = el;
                      if (el) {
                        if (role === 'teacher') {
                          const camStream = localCamStreamRef.current;
                          if (camStream && el.srcObject !== camStream) {
                            el.srcObject = camStream;
                            el.muted = true;
                            void el.play().catch(() => {});
                          }
                        } else {
                          attachStudentVideoToElements();
                        }
                      }
                    }}
                    autoPlay
                    playsInline
                    muted
                    onLoadedMetadata={() => {
                      if (videoElRef.current && videoElRef.current.videoWidth > 0) {
                        setHasDecodedVideoFrames(true);
                        setVideoConnectTimedOut(false);
                      }
                    }}
                    onLoadedData={() => {
                      if (videoElRef.current && videoElRef.current.videoWidth > 0) {
                        setHasDecodedVideoFrames(true);
                        setVideoConnectTimedOut(false);
                      }
                    }}
                    onCanPlay={() => {
                      if (videoElRef.current && videoElRef.current.videoWidth > 0) {
                        setHasDecodedVideoFrames(true);
                        setVideoConnectTimedOut(false);
                      }
                    }}
                    onPlaying={() => {
                      if (videoElRef.current && videoElRef.current.videoWidth > 0) {
                        setHasDecodedVideoFrames(true);
                        setVideoConnectTimedOut(false);
                      }
                    }}
                    onResize={() => {
                      if (videoElRef.current && videoElRef.current.videoWidth > 0) {
                        setHasDecodedVideoFrames(true);
                        setVideoConnectTimedOut(false);
                      }
                    }}
                    style={{
                      width: showingScreenInPrimary ? `${screenZoom * 100}%` : '100%',
                      height: showingScreenInPrimary ? `${screenZoom * 100}%` : '100%',
                      objectFit: 'contain',
                      borderRadius: 16,
                      backgroundColor: '#0A1E42',
                      display: 'block',
                    }}
                  />
                </div>

                {/* Screen Share Zoom Toolbar (State B / C Primary Screen) */}
                {role === 'student' && showStudentLiveVideo && showingScreenInPrimary ? (
                  <View style={styles.zoomBar}>
                    {([1, 1.5, 2] as const).map((z) => (
                      <Pressable
                        key={z}
                        onPress={() => setScreenZoom(z)}
                        style={[styles.zoomChip, screenZoom === z && styles.zoomChipActive]}
                      >
                        <Text style={[styles.zoomChipTxt, screenZoom === z && styles.zoomChipTxtActive]}>
                          {z}×
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                ) : null}

                {/* Student Picture-in-Picture (State C: movable corner, swappable, collapsible) */}
                {role === 'student' && bothMediaActive ? (
                  pipMinimized ? (
                    <Pressable
                      onPress={() => setPipMinimized(false)}
                      style={[
                        styles.pipRestorePill,
                        pipCorner === 'bl' ? { left: 10, bottom: 10 } : pipCorner === 'tr' ? { right: 10, top: 10 } : { right: 10, bottom: 10 },
                      ]}
                    >
                      <Text style={styles.pipRestoreTxt}>
                        {pipSwapped ? '🖥️' : '📹'} {t('Show', 'காட்டு')}
                      </Text>
                    </Pressable>
                  ) : (
                    <View
                      style={[
                        styles.studentPipBox,
                        isCompact && styles.studentPipBoxCompact,
                        pipCorner === 'bl'
                          ? { left: 10, right: undefined, bottom: 10 }
                          : pipCorner === 'tr'
                            ? { right: 10, top: 10, bottom: undefined }
                            : { right: 10, bottom: 10 },
                      ]}
                    >
                      <View style={styles.pipToolbar}>
                        <Pressable
                          onPress={() =>
                            setPipCorner((c) => (c === 'br' ? 'bl' : c === 'bl' ? 'tr' : 'br'))
                          }
                          style={styles.pipToolBtn}
                        >
                          <Text style={styles.pipToolTxt}>⌖</Text>
                        </Pressable>
                        <Pressable onPress={() => setPipSwapped((s) => !s)} style={styles.pipToolBtn}>
                          <Text style={styles.pipToolTxt}>⇄</Text>
                        </Pressable>
                        <Pressable onPress={() => setPipMinimized(true)} style={styles.pipToolBtn}>
                          <Text style={styles.pipToolTxt}>—</Text>
                        </Pressable>
                      </View>
                      <video
                        ref={(el) => {
                          pipVideoElRef.current = el;
                          attachStudentVideoToElements();
                        }}
                        autoPlay
                        playsInline
                        muted
                        style={{
                          width: '100%',
                          height: '100%',
                          objectFit: pipSwapped ? 'contain' : 'cover',
                          display: 'block',
                        }}
                      />
                    </View>
                  )
                ) : null}

                {/* Bounded Connecting / Explicit Failure + Audio-Safe Retry Overlay */}
                {role === 'student' && !showStudentLiveVideo ? (
                  <View style={styles.videoConnectingOverlay}>
                    {videoConnectTimedOut || rtcState === 'failed' ? (
                      <Text style={{ fontSize: 30 }}>⚠️</Text>
                    ) : (
                      <ActivityIndicator size="large" color="#4ADE80" />
                    )}
                    <Text style={styles.standbyTitle}>
                      {videoConnectTimedOut || rtcState === 'failed'
                        ? t('Video Connection Failed', 'வீடியோ இணைப்பு தோல்வி')
                        : teacherSendingScreen
                          ? t('Connecting to shared screen...', 'திரைப் பகிர்வு இணைக்கப்படுகிறது...')
                          : t('Connecting to teacher camera...', 'ஆசிரியர் கேமரா இணைக்கப்படுகிறது...')}
                    </Text>
                    <Text style={styles.standbySub}>
                      {rtcNetworkNote ||
                        (hasRemoteAudioTrack || sessionInfo?.mic_active
                          ? t('Teacher audio remains active while video connects.', 'வீடியோ இணையும்போது ஆடியோ தொடர்கிறது.')
                          : t('Establishing peer media stream...', 'நேரலை ஊடகம் இணைகிறது...'))}
                    </Text>
                    <Pressable onPress={handleRetryStudentVideo} style={styles.retryStreamBtn}>
                      <Text style={styles.retryStreamTxt}>↻ {t('Retry Video', 'மீண்டும் இணை')}</Text>
                    </Pressable>
                  </View>
                ) : null}
              </View>
            ) : role === 'student' ? (
              /* Student Camera-Off Dark Navy Stage Matching Reference Image (Zero duplicate title/topic inside!) */
              <View style={styles.studentNavyStage}>
                {/* Corner Jungle & Stationery Decor (Shown ONLY when Camera/Screen Off so video is never obstructed) */}
                <Image
                  source={{ uri: STAGE_LEAVES_TL_URI }}
                  style={styles.stageDecorTL}
                  resizeMode="contain"
                />
                <Image
                  source={{ uri: STAGE_BOOKS_BL_URI }}
                  style={styles.stageDecorBL}
                  resizeMode="contain"
                />
                <Image
                  source={{ uri: STAGE_LEAVES_BR_URI }}
                  style={styles.stageDecorLeavesBR}
                  resizeMode="contain"
                />
                <Image
                  source={{ uri: STAGE_PENCIL_CUP_BR_URI }}
                  style={styles.stageDecorCupBR}
                  resizeMode="contain"
                />

                <View style={styles.standbyOverlay}>
                  <Image
                    source={dinoBuddy}
                    style={[styles.standbyMascot, isCompact && { width: 88, height: 88 }]}
                    resizeMode="contain"
                  />
                  <Text style={[styles.standbyTitle, isCompact && { fontSize: 17 }]}>
                    {sessionInfo?.teacher_online === false
                      ? t('Teacher Reconnecting...', 'ஆசிரியர் மீண்டும் இணைகிறார்...')
                      : t('Teacher Camera Off', 'ஆசிரியர் கேமரா OFF')}
                  </Text>

                  {(hasRemoteAudioTrack || sessionInfo?.mic_active) ? (
                    <View style={{ alignItems: 'center', gap: 6, marginTop: 2 }}>
                      <View style={styles.audioActiveGreenPill}>
                        <Text style={styles.audioActiveGreenTxt}>
                          🎙️ {t('Audio Active', 'ஆடியோ இயக்கம்')}
                        </Text>
                      </View>
                      <View style={styles.waveformRow}>
                        {waveformBars.map((lvl, bIdx) => (
                          <View
                            key={bIdx}
                            style={[
                              styles.waveformBar,
                              { height: Math.round(6 + lvl * 18) },
                            ]}
                          />
                        ))}
                      </View>
                    </View>
                  ) : (
                    <View style={styles.audioMutedSlatePill}>
                      <Text style={styles.audioMutedSlateTxt}>
                        🔇 {t('Audio Off', 'ஆடியோ OFF')}
                      </Text>
                    </View>
                  )}
                </View>
              </View>
            ) : (
              /* Teacher Standby Avatar View */
              <View style={styles.standbyOverlay}>
                <Image source={dinoBuddy} style={[styles.standbyMascot, isCompact && { width: 84, height: 84 }]} resizeMode="contain" />
                <Text style={styles.standbyTitle}>
                  {phase === 'live'
                    ? micOn
                      ? t('Teacher Audio Active • Camera Off', 'ஆடியோ இயக்கம் • கேமரா OFF')
                      : t('Live Classroom Active • Enable Cam or Share Screen', 'நேரலை இயக்கம் • கேமரா அல்லது திரைப் பகிர்வு')
                    : t('Ready for Live Class', 'நேரலை வகுப்பிற்குத் தயார்')}
                </Text>
                <Text style={styles.standbySub}>
                  {phase === 'lobby'
                    ? t('Test Camera & Microphone below, then tap Start Live Class.', 'கீழே கேமரா & மைக் சரிபார்த்து வகுப்பைத் தொடங்கவும்.')
                    : `${displayBatchOrClass} • ${displayTopic}`}
                </Text>
              </View>
            )}

            {/* Dedicated Audio Element for Student (ensures audio plays cleanly even when camera OFF or muted video) */}
            {Platform.OS === 'web' && role === 'student' ? (
              <audio
                ref={(el) => {
                  remoteAudioStudentElRef.current = el;
                  if (el && remoteAudioStreamRef.current && el.srcObject !== remoteAudioStreamRef.current) {
                    el.srcObject = remoteAudioStreamRef.current;
                    el.muted = false;
                    void el.play().catch(() => setAudioBlocked(true));
                  }
                }}
                autoPlay
                playsInline
              />
            ) : null}

            {/* Mounted Remote Student Audio Host for Teacher (prevents detached <audio> GC & autoplay loss) */}
            {Platform.OS === 'web' && role === 'teacher' ? (
              <div
                ref={(node) => {
                  teacherAudioHostRef.current = node;
                }}
                style={{ display: 'none' }}
              />
            ) : null}

            {/* Single Fullscreen control lives cleanly in the control bar; Exit button appears inside fullscreen mode */}

            {/* Honest Connection / Media Pill (Teacher always; Student when streaming video or reconnecting/failed) */}
            {phase === 'live' && (role === 'teacher' || teacherSendingVideo || rtcState === 'reconnecting' || rtcState === 'failed') ? (
              <View style={styles.rtcStatusBadge}>
                <Text style={styles.rtcStatusTxt}>
                  {role === 'student'
                    ? studentStatusBadgeText
                    : rtcState === 'connected'
                      ? screenOn && cameraOn
                        ? t('🟢 Streaming Screen + Cam', '🟢 திரை + கேமரா')
                        : screenOn
                          ? t('🟢 Streaming Screen', '🟢 திரைப் பகிர்வு')
                          : cameraOn
                            ? t('🟢 Streaming Camera', '🟢 கேமரா நேரலை')
                            : t('🟢 Audio Live', '🟢 ஆடியோ இயக்கம்')
                      : rtcState === 'failed'
                        ? t('🔴 NAT/Firewall Issue', '🔴 பிணையத் தடை')
                        : rtcState === 'connecting'
                          ? t('🟡 Connecting...', '🟡 இணைகிறது...')
                          : participants.length > 0
                            ? t('🟡 Negotiating...', '🟡 இணைக்கிறது...')
                            : t('⚪ Waiting for Students', '⚪ மாணவர்களுக்காகக் காத்திருக்கிறது')}
                </Text>
              </View>
            ) : null}

            {audioBlocked && role === 'student' ? (
              <Pressable
                onPress={() => {
                  setAudioBlocked(false);
                  if (remoteAudioStudentElRef.current) {
                    remoteAudioStudentElRef.current.muted = false;
                    void remoteAudioStudentElRef.current.play().catch(() => {});
                  }
                }}
                style={styles.unmutePromptBtn}
              >
                <Text style={styles.unmutePromptTxt}>🔊 {t('Tap to Enable Audio', 'ஆடியோ கேட்க தட்டவும்')}</Text>
              </Pressable>
            ) : null}

            {teacherAudioBlocked && role === 'teacher' ? (
              <Pressable onPress={unlockAllTeacherRemoteAudio} style={styles.unmutePromptBtn}>
                <Text style={styles.unmutePromptTxt}>
                  🔊 {t('Tap to Enable Student Audio', 'மாணவர் குரல் கேட்க தட்டவும்')}
                </Text>
              </Pressable>
            ) : null}
          </View>

          {/* Teacher Pre-Class Device & Network Readiness Check in Lobby */}
          {role === 'teacher' && phase === 'lobby' ? (
            <View style={styles.deviceCheckCard}>
              <View style={styles.deviceCheckTop}>
                <Text style={styles.deviceCheckTitle}>
                  🛠️ {t('Pre-Class Device Check', 'வகுப்பிற்கு முன் சாதன சரிபார்ப்பு')}
                </Text>
                <Text style={styles.deviceCheckBadge}>
                  {iceReady
                    ? hasTurnRelay
                      ? `🟢 ${t('STUN + TURN Relay', 'STUN + TURN தயார்')}${iceLatencyMs ? ` (${iceLatencyMs}ms)` : ''}`
                      : `🟡 ${t('STUN Ready', 'STUN தயார்')}${iceLatencyMs ? ` (${iceLatencyMs}ms)` : ''}`
                    : `⏳ ${t('Checking Network...', 'சரிபார்க்கிறது...')}`}
                </Text>
              </View>
              <View style={styles.deviceCheckRow}>
                <Text style={styles.deviceCheckStat}>
                  📷 {camStatus === 'ready' ? t('Camera Ready', 'கேமரா தயார்') : camStatus === 'denied' ? t('Cam Denied', 'கேமரா அனுமதி இல்லை') : camStatus === 'busy' ? t('Cam Busy', 'கேமரா பயன்பாட்டில்') : t('Optional / Audio-Only OK', 'விருப்பம் / ஆடியோ மட்டும்')}
                </Text>
                <Text style={styles.deviceCheckStat}>
                  🎙️ {micStatus === 'ready' ? (micOn ? t('Mic Active', 'மைக் இயக்கம்') : t('Mic Ready', 'மைக் தயார்')) : t('Check Mic Permission', 'மைக் அனுமதி பார்க்கவும்')}
                </Text>
                <Text style={styles.deviceCheckStat}>
                  🖥️ {screenSupported ? t('Screen Share Ready', 'திரைப் பகிர்வு தயார்') : t('Desktop Chrome/Edge for Screen', 'கணினி உலாவியில் திரை')}
                </Text>
              </View>
              {micOn ? (
                <View style={styles.micMeterRow}>
                  <Text style={styles.deviceCheckLbl}>{t('Mic Level', 'மைக் ஒலி')}:</Text>
                  <View style={styles.micMeterTrack}>
                    <View style={[styles.micMeterFill, { width: `${Math.min(100, Math.max(8, micLevel))}%` as any }]} />
                  </View>
                  <Text style={styles.deviceCheckStat}>{micLevel > 5 ? '🟢' : '⚪'}</Text>
                </View>
              ) : null}
            </View>
          ) : null}

          {/* Teacher Camera & Microphone Selector Strip */}
          {role === 'teacher' && (videoDevices.length > 0 || audioDevices.length > 0) ? (
            <View style={styles.camDeviceRow}>
              {videoDevices.length > 0 ? (
                <>
                  <Text style={styles.camDeviceLbl}>📷 {t('Camera', 'கேமரா')}:</Text>
                  {videoDevices.map((dev) => {
                    const active = selectedCameraId === dev.deviceId;
                    return (
                      <Pressable
                        key={dev.deviceId}
                        onPress={() => void handleSwitchCameraDevice(dev.deviceId)}
                        style={[styles.camChoiceChip, active && styles.camChoiceChipActive]}
                      >
                        <Text style={[styles.camChoiceTxt, active && styles.camChoiceTxtActive]} numberOfLines={1}>
                          {dev.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </>
              ) : null}
              {audioDevices.length > 0 ? (
                <>
                  <Text style={styles.camDeviceLbl}>🎙️ {t('Mic', 'மைக்')}:</Text>
                  {audioDevices.map((dev) => {
                    const active = selectedMicId === dev.deviceId;
                    return (
                      <Pressable
                        key={dev.deviceId}
                        onPress={() => void handleSwitchMicDevice(dev.deviceId)}
                        style={[styles.camChoiceChip, active && styles.camChoiceChipActive]}
                      >
                        <Text style={[styles.camChoiceTxt, active && styles.camChoiceTxtActive]} numberOfLines={1}>
                          {dev.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </>
              ) : null}
            </View>
          ) : null}

          {/* COMPACT CLASSROOM CONTROL BAR DIRECTLY BELOW VIDEO */}
          <View style={[styles.controlBar, role === 'student' && styles.controlBarCompact]}>
            {role === 'teacher' ? (
              <>
                <View style={styles.controlGroup}>
                  <Pressable
                    onPress={() => void handleToggleTeacherCamera()}
                    style={[styles.ctrlBtn, cameraOn && styles.ctrlBtnActive]}
                  >
                    <Text style={styles.ctrlIcon}>{cameraOn ? '📹' : '📷'}</Text>
                    <Text style={[styles.ctrlLabel, cameraOn && styles.ctrlLabelActive]}>
                      {cameraOn ? t('Cam ON', 'கேமரா ON') : camStatus === 'idle' ? t('Cam OFF', 'கேமரா OFF') : camStatus === 'denied' || camStatus === 'busy' ? t('Retry Cam', 'மீண்டும்') : t('Cam OFF', 'கேமரா OFF')}
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={() => void handleToggleTeacherMic()}
                    style={[styles.ctrlBtn, micOn && styles.ctrlBtnActive]}
                  >
                    <Text style={styles.ctrlIcon}>{micOn ? '🎙️' : '🔇'}</Text>
                    <Text style={[styles.ctrlLabel, micOn && styles.ctrlLabelActive]}>
                      {micOn ? t('Mic ON', 'மைக் ON') : t('Mic OFF', 'மைக் OFF')}
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={() => void handleToggleScreenShare()}
                    style={[styles.ctrlBtn, screenOn && styles.ctrlBtnActive]}
                  >
                    <Text style={styles.ctrlIcon}>{screenOn ? '🛑' : '🖥️'}</Text>
                    <Text style={[styles.ctrlLabel, screenOn && styles.ctrlLabelActive]}>
                      {screenOn ? t('Stop Share', 'நிறுத்து') : t('Share Screen', 'திரை பகிர்')}
                    </Text>
                  </Pressable>

                  {phase === 'live' ? (
                    <Pressable
                      onPress={() => void handleTeacherParticipantAction('all', 'mute_all')}
                      style={styles.ctrlBtn}
                    >
                      <Text style={styles.ctrlIcon}>🔕</Text>
                      <Text style={styles.ctrlLabel}>{t('Mute All', 'மௌனம்')}</Text>
                    </Pressable>
                  ) : null}

                  <Pressable onPress={handleFullscreen} style={styles.ctrlBtn}>
                    <Text style={styles.ctrlIcon}>⛶</Text>
                    <Text style={styles.ctrlLabel}>{t('Full', 'முழுத்திரை')}</Text>
                  </Pressable>
                </View>

                {phase === 'lobby' ? (
                  <Pressable
                    disabled={startingLive}
                    onPress={() => void handleTeacherStartLive()}
                    style={styles.startLiveBtn}
                  >
                    {startingLive ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <Text style={styles.startLiveTxt}>
                        ▶ {t('Start Live Class', 'வகுப்பைத் தொடங்கு')}
                      </Text>
                    )}
                  </Pressable>
                ) : (
                  <Pressable onPress={() => setConfirmEndOpen(true)} style={styles.endLiveBtn}>
                    <Text style={styles.endLiveTxt}>⏹ {t('End Class', 'வகுப்பை முடி')}</Text>
                  </Pressable>
                )}
              </>
            ) : (
              /* Strict Reference-Image 4 Equal-Width Horizontal Classroom Buttons */
              <View style={styles.studentControlsRow}>
                <Pressable
                  onPress={() => void handleToggleRaiseHand()}
                  style={[
                    styles.stuCtrlBtn,
                    styles.stuBtnYellow,
                    handRaised && styles.stuBtnYellowRaised,
                  ]}
                >
                  <Text style={styles.stuBtnIcon}>✋</Text>
                  <Text style={[styles.stuCtrlLbl, { color: '#78350F' }]}>
                    {handRaised ? t('Lower Hand', 'தாழ்த்து') : t('Raise Hand', 'கை உயர்த்து')}
                  </Text>
                </Pressable>

                <Pressable
                  disabled={!studentMicPermitted}
                  onPress={() => void handleStudentToggleMic()}
                  style={[
                    styles.stuCtrlBtn,
                    !studentMicPermitted
                      ? styles.stuBtnMicLocked
                      : studentMicOn
                        ? studentTxStatus === 'failed'
                          ? styles.stuBtnYellowRaised
                          : styles.stuBtnMicOn
                        : styles.stuBtnMicPermittedOff,
                  ]}
                >
                  <Text style={styles.stuBtnIcon}>
                    {!studentMicPermitted ? '🔇' : studentTxStatus === 'failed' ? '⚠️' : '🎙️'}
                  </Text>
                  <Text
                    style={[
                      styles.stuCtrlLbl,
                      !studentMicPermitted
                        ? { color: '#475569' }
                        : studentTxStatus === 'failed'
                          ? { color: '#B45309' }
                          : { color: '#14532D' },
                    ]}
                  >
                    {!studentMicPermitted
                      ? t('Mic Locked', 'மைக் பூட்டு')
                      : !studentMicOn
                        ? t('Mic OFF', 'மைக் OFF')
                        : studentTxStatus === 'transmitting'
                          ? t('Mic ON', 'மைக் ON')
                          : studentTxStatus === 'failed'
                            ? t('Mic Retry', 'மீண்டும்')
                            : t('Starting', 'இணைகிறது')}
                  </Text>
                </Pressable>

                <Pressable
                  onPress={handleFullscreen}
                  style={[styles.stuCtrlBtn, styles.stuBtnFullscreen]}
                >
                  <Text style={styles.stuBtnIcon}>⛶</Text>
                  <Text style={[styles.stuCtrlLbl, { color: '#1E293B' }]}>
                    {isFullscreen ? t('Exit Full', 'மூடு') : t('Fullscreen', 'முழுத்திரை')}
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() => void handleStudentLeave()}
                  style={[styles.stuCtrlBtn, styles.stuLeaveBtn]}
                >
                  <Text style={[styles.stuBtnIcon, { color: '#FFFFFF' }]}>🚪</Text>
                  <Text style={styles.stuLeaveTxt}>
                    {t('Leave Class', 'வெளியேறு')}
                  </Text>
                </Pressable>
              </View>
            )}
          </View>
        </View>

        {/* RIGHT / BOTTOM PANEL: Chat | Participants | Quiz | Notes | Info */}
        <View style={[styles.sidePanel, role === 'student' && styles.studentSidePanel, isDesktop && styles.sidePanelDesktop30]}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.tabSwitchScrollInner}
            style={styles.tabSwitchRow}
          >
            <Pressable
              onPress={() => setRightTab('chat')}
              style={[styles.sideTabBtn, rightTab === 'chat' && styles.sideTabBtnActive]}
            >
              <Text style={[styles.sideTabTxt, rightTab === 'chat' && styles.sideTabTxtActive]}>
                💬 {t('Chat', 'உரையாடல்')}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setRightTab('participants')}
              style={[styles.sideTabBtn, rightTab === 'participants' && styles.sideTabBtnActive]}
            >
              <Text style={[styles.sideTabTxt, rightTab === 'participants' && styles.sideTabTxtActive]}>
                👥 {role === 'teacher' ? `${t('People', 'மாணவர்')} (${connectedCount}/${totalAssignedCount})` : `${t('Participants', 'பங்கேற்பாளர்')} (${participants.length})`}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setRightTab('quiz')}
              style={[styles.sideTabBtn, rightTab === 'quiz' && styles.sideTabBtnActive]}
            >
              <Text style={[styles.sideTabTxt, rightTab === 'quiz' && styles.sideTabTxtActive]}>
                {liveQuiz?.status === 'active' ? '🔴 ' : ''}🏆 {t('Quiz', 'வினா')}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setRightTab('notes')}
              style={[styles.sideTabBtn, rightTab === 'notes' && styles.sideTabBtnActive]}
            >
              <Text style={[styles.sideTabTxt, rightTab === 'notes' && styles.sideTabTxtActive]}>
                📝 {t('Notes', 'குறிப்புகள்')}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setRightTab('info')}
              style={[styles.sideTabBtn, rightTab === 'info' && styles.sideTabBtnActive]}
            >
              <Text style={[styles.sideTabTxt, rightTab === 'info' && styles.sideTabTxtActive]}>
                ℹ️ {t('Info', 'விவரம்')}
              </Text>
            </Pressable>
          </ScrollView>

          {rightTab === 'chat' ? (
            <View style={styles.chatPanelBody}>
              <ScrollView
                style={styles.chatListScroll}
                contentContainerStyle={{ gap: 6, padding: 10 }}
                nestedScrollEnabled
              >
                {messages.length === 0 ? (
                  <View style={styles.emptyChatBox}>
                    <Text style={{ fontSize: 26 }}>💬</Text>
                    <Text style={styles.emptyChatTitle}>
                      {t('No messages yet', 'இன்னும் செய்திகள் இல்லை')}
                    </Text>
                    <Text style={styles.emptyChatSub}>
                      {phase === 'live'
                        ? t('Ask your teacher questions or discuss lessons right here.', 'உங்கள் சந்தேகங்களை இங்கே கேட்கலாம்.')
                        : t('Start live class to chat.', 'வகுப்பு தொடங்கியதும் உரையாடலாம்.')}
                    </Text>
                  </View>
                ) : (
                  messages.map((m) => {
                    const isTeacherMsg = m.sender_role === 'teacher';
                    return (
                      <View
                        key={m.id}
                        style={[
                          styles.chatBubble,
                          isTeacherMsg ? styles.chatBubbleTeacher : styles.chatBubbleStudent,
                          m.is_pinned && styles.chatBubblePinned,
                        ]}
                      >
                        <View style={styles.chatHeadRow}>
                          <Text style={styles.chatSender}>
                            {isTeacherMsg ? '👩‍🏫 ' : '🎓 '}
                            {m.sender_name}
                            {m.is_pinned ? ' 📌' : ''}
                          </Text>
                          <Text style={styles.chatTime}>
                            {new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </Text>
                        </View>
                        <Text style={[styles.chatBodyTxt, m.is_deleted && { fontStyle: 'italic', color: '#94A3B8' }]}>
                          {m.message_text}
                        </Text>
                        {role === 'teacher' && !m.is_deleted ? (
                          <View style={styles.chatModRow}>
                            <Pressable onPress={() => void handleModerateChat(m.id, m.is_pinned ? 'unpin' : 'pin')}>
                              <Text style={styles.modLink}>{m.is_pinned ? t('Unpin', 'நீக்கு') : t('Pin', 'பின்')}</Text>
                            </Pressable>
                            <Pressable onPress={() => void handleModerateChat(m.id, 'delete')}>
                              <Text style={[styles.modLink, { color: '#DC2626' }]}>{t('Delete', 'அழி')}</Text>
                            </Pressable>
                          </View>
                        ) : null}
                      </View>
                    );
                  })
                )}
              </ScrollView>

              <View style={styles.chatComposer}>
                <TextInput
                  value={chatInput}
                  onChangeText={setChatInput}
                  editable={phase === 'live'}
                  placeholder={t('Ask a question or type message...', 'செய்தி அல்லது கேள்வி தட்டச்சு செய்க...')}
                  placeholderTextColor="#64748B"
                  style={styles.chatInput}
                  onSubmitEditing={() => void handleSendChat()}
                />
                <Pressable
                  disabled={sendingChat || phase !== 'live' || !chatInput.trim()}
                  onPress={() => void handleSendChat()}
                  style={[styles.sendBtn, (phase !== 'live' || !chatInput.trim()) && { opacity: 0.5 }]}
                >
                  <Text style={styles.sendBtnTxt}>➤</Text>
                </Pressable>
              </View>
            </View>
          ) : rightTab === 'participants' ? (
            <ScrollView style={styles.chatListScroll} contentContainerStyle={{ gap: 8, padding: 10 }} nestedScrollEnabled>
              <View style={styles.partHeaderInfo}>
                <View style={styles.partHeaderTopRow}>
                  <Text style={styles.partHeaderTxt}>
                    👩‍🏫 {sessionInfo?.teacher_name || teacherName} ({t('Teacher Host', 'ஆசிரியர்')})
                  </Text>
                  <View style={styles.partLeaderboardPill}>
                    <Text style={styles.partLeaderboardTxt}>
                      🏆 {t('XP Ranking', 'XP தரவரிசை')}
                    </Text>
                  </View>
                </View>
                <Text style={styles.partMeta}>
                  {t('Connected Students', 'இணைந்த மாணவர்கள்')}: {participants.length}
                  {totalAssignedCount > 0 ? ` • ${t('Assigned', 'ஒதுக்கப்பட்டது')}: ${totalAssignedCount}` : ''}
                </Text>
              </View>

              {(() => {
                const rankBadgeFor = (rank: number) =>
                  rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : `${rank}.`;
                const initialsFor = (name: string) => {
                  const parts = (name || 'D').trim().split(/\s+/).filter(Boolean);
                  if (parts.length >= 2) return `${parts[0][0] || ''}${parts[1][0] || ''}`.toUpperCase();
                  return (parts[0] || 'D').slice(0, 2).toUpperCase();
                };

                if (role === 'teacher' && batchRoster) {
                  const connectedRows = [...batchRoster.roster]
                    .filter((r) => {
                      const livePeer = participants.find(
                        (p) => p.peer_id === r.peer_id || p.user_id === r.student_id
                      );
                      return r.status === 'connected' || Boolean(livePeer);
                    })
                    .sort((a, b) => {
                      const liveA = participants.find((p) => p.peer_id === a.peer_id || p.user_id === a.student_id);
                      const liveB = participants.find((p) => p.peer_id === b.peer_id || p.user_id === b.student_id);
                      const xpA = liveA?.total_xp ?? a.total_xp ?? 0;
                      const xpB = liveB?.total_xp ?? b.total_xp ?? 0;
                      if (xpB !== xpA) return xpB - xpA;
                      return (a.student_name || '').localeCompare(b.student_name || '');
                    });
                  const offlineRows = [...batchRoster.roster]
                    .filter((r) => {
                      const livePeer = participants.find(
                        (p) => p.peer_id === r.peer_id || p.user_id === r.student_id
                      );
                      return r.status !== 'connected' && !livePeer;
                    })
                    .sort((a, b) => (b.total_xp ?? 0) - (a.total_xp ?? 0) || (a.student_name || '').localeCompare(b.student_name || ''));

                  const extraLivePeers = participants.filter(
                    (p) => !batchRoster.roster.some((r) => r.peer_id === p.peer_id || r.student_id === p.user_id)
                  );

                  return (
                    <>
                      {connectedRows.length === 0 && extraLivePeers.length === 0 ? (
                        <View style={styles.emptyChatBox}>
                          <Text style={styles.emptyChatTitle}>
                            {t('No students connected yet', 'மாணவர்கள் இன்னும் இணையவில்லை')}
                          </Text>
                        </View>
                      ) : (
                        <>
                          {connectedRows.map((r, idx) => {
                            const livePeer = participants.find(
                              (p) => p.peer_id === r.peer_id || p.user_id === r.student_id
                            );
                            const peerKey = livePeer?.peer_id || r.peer_id;
                            const xpVal = livePeer?.total_xp ?? r.total_xp ?? 0;
                            const rankVal = idx + 1;
                            const isTop3 = rankVal <= 3;
                            return (
                              <View
                                key={`conn-${r.student_id}`}
                                style={[
                                  styles.partRow,
                                  isTop3 && styles.partRowTopRank,
                                  livePeer?.hand_raised && styles.partRowRaised,
                                ]}
                              >
                                <View style={[styles.partRankBox, isTop3 && styles.partRankBoxTop]}>
                                  <Text style={styles.partRankTxt}>{rankBadgeFor(rankVal)}</Text>
                                </View>
                                <View style={styles.partAvatarCircle}>
                                  <Text style={styles.partAvatarTxt}>{initialsFor(r.student_name)}</Text>
                                </View>
                                <View style={{ flex: 1, minWidth: 0 }}>
                                  <Text style={styles.partName} numberOfLines={1}>
                                    {livePeer?.hand_raised ? '✋ ' : ''}
                                    {r.student_name}
                                  </Text>
                                  <Text style={styles.partMeta} numberOfLines={1}>
                                    🟢 {t('Online', 'இணைந்துள்ளது')}
                                    {livePeer?.mic_permitted
                                      ? studentAudioStatsByPeer[peerKey]?.receiving
                                        ? ' • 🎙️ Audio Live'
                                        : ' • 🎙️ Mic Allowed'
                                      : ''}
                                  </Text>
                                </View>
                                <View style={[styles.partXpPill, isTop3 && styles.partXpPillTop]}>
                                  <Text style={[styles.partXpTxt, isTop3 && styles.partXpTxtTop]}>
                                    ⭐ {xpVal.toLocaleString()} XP
                                  </Text>
                                </View>
                                {phase === 'live' ? (
                                  <View style={styles.partActions}>
                                    {livePeer?.hand_raised ? (
                                      <Pressable
                                        onPress={() => void handleTeacherParticipantAction(peerKey, 'acknowledge_hand')}
                                        style={styles.miniAckBtn}
                                      >
                                        <Text style={styles.miniAckTxt}>✓</Text>
                                      </Pressable>
                                    ) : null}
                                    <Pressable
                                      onPress={() => {
                                        unlockAllTeacherRemoteAudio();
                                        void handleTeacherParticipantAction(
                                          peerKey,
                                          livePeer?.mic_permitted ? 'revoke_mic' : 'allow_mic'
                                        );
                                      }}
                                      style={[
                                        styles.miniMicBtn,
                                        livePeer?.mic_permitted && {
                                          backgroundColor: '#DCFCE7',
                                          borderColor: '#16A34A',
                                          borderWidth: 1,
                                        },
                                      ]}
                                    >
                                      <Text style={styles.miniMicTxt}>{livePeer?.mic_permitted ? '🔇' : '🎙️'}</Text>
                                    </Pressable>
                                    {livePeer ? (
                                      <Pressable onPress={() => setConfirmRemovePeer(livePeer)} style={styles.miniKickBtn}>
                                        <Text style={styles.miniKickTxt}>✕</Text>
                                      </Pressable>
                                    ) : null}
                                  </View>
                                ) : null}
                              </View>
                            );
                          })}
                          {extraLivePeers.map((p, eIdx) => {
                            const xpVal = p.total_xp ?? 0;
                            const rankVal = p.rank ?? connectedRows.length + eIdx + 1;
                            const isTop3 = rankVal <= 3;
                            return (
                              <View
                                key={`extra-${p.peer_id}`}
                                style={[
                                  styles.partRow,
                                  isTop3 && styles.partRowTopRank,
                                  p.hand_raised && styles.partRowRaised,
                                ]}
                              >
                                <View style={[styles.partRankBox, isTop3 && styles.partRankBoxTop]}>
                                  <Text style={styles.partRankTxt}>{rankBadgeFor(rankVal)}</Text>
                                </View>
                                <View style={styles.partAvatarCircle}>
                                  <Text style={styles.partAvatarTxt}>{initialsFor(p.display_name)}</Text>
                                </View>
                                <View style={{ flex: 1, minWidth: 0 }}>
                                  <Text style={styles.partName} numberOfLines={1}>
                                    {p.hand_raised ? '✋ ' : ''}
                                    {p.display_name}
                                  </Text>
                                  <Text style={styles.partMeta} numberOfLines={1}>
                                    🟢 {t('Online', 'இணைந்துள்ளது')}
                                  </Text>
                                </View>
                                <View style={[styles.partXpPill, isTop3 && styles.partXpPillTop]}>
                                  <Text style={[styles.partXpTxt, isTop3 && styles.partXpTxtTop]}>
                                    ⭐ {xpVal.toLocaleString()} XP
                                  </Text>
                                </View>
                                {phase === 'live' ? (
                                  <View style={styles.partActions}>
                                    <Pressable
                                      onPress={() => {
                                        unlockAllTeacherRemoteAudio();
                                        void handleTeacherParticipantAction(
                                          p.peer_id,
                                          p.mic_permitted ? 'revoke_mic' : 'allow_mic'
                                        );
                                      }}
                                      style={[
                                        styles.miniMicBtn,
                                        p.mic_permitted && {
                                          backgroundColor: '#DCFCE7',
                                          borderColor: '#16A34A',
                                          borderWidth: 1,
                                        },
                                      ]}
                                    >
                                      <Text style={styles.miniMicTxt}>{p.mic_permitted ? '🔇' : '🎙️'}</Text>
                                    </Pressable>
                                    <Pressable onPress={() => setConfirmRemovePeer(p)} style={styles.miniKickBtn}>
                                      <Text style={styles.miniKickTxt}>✕</Text>
                                    </Pressable>
                                  </View>
                                ) : null}
                              </View>
                            );
                          })}
                        </>
                      )}

                      {offlineRows.length > 0 ? (
                        <View style={{ marginTop: 6, gap: 6 }}>
                          <Text style={styles.partSectionDividerTxt}>
                            {t('Batch Roster (Offline)', 'தொகுதி மாணவர்கள் (இணையாதவர்கள்)')} ({offlineRows.length})
                          </Text>
                          {offlineRows.map((r) => (
                            <View key={`off-${r.student_id}`} style={[styles.partRow, { opacity: 0.78 }]}>
                              <View style={styles.partAvatarCircleMuted}>
                                <Text style={styles.partAvatarTxtMuted}>{initialsFor(r.student_name)}</Text>
                              </View>
                              <View style={{ flex: 1, minWidth: 0 }}>
                                <Text style={styles.partName} numberOfLines={1}>
                                  {r.status === 'left' ? '🟠 ' : '⚪ '}
                                  {r.student_name}
                                </Text>
                                <Text style={styles.partMeta} numberOfLines={1}>
                                  {r.status === 'left'
                                    ? `${t('Left', 'வெளியேறியது')} (${Math.floor(r.connected_seconds / 60)}m ${r.connected_seconds % 60}s)`
                                    : t('Not Yet Joined', 'இன்னும் இணையவில்லை')}
                                </Text>
                              </View>
                              <View style={styles.partXpPill}>
                                <Text style={styles.partXpTxt}>⭐ {(r.total_xp ?? 0).toLocaleString()} XP</Text>
                              </View>
                            </View>
                          ))}
                        </View>
                      ) : null}
                    </>
                  );
                }

                const sortedStudents = [...participants].sort((a, b) => {
                  const xpDiff = (b.total_xp ?? 0) - (a.total_xp ?? 0);
                  if (xpDiff !== 0) return xpDiff;
                  return (a.display_name || '').localeCompare(b.display_name || '');
                });

                if (sortedStudents.length === 0) {
                  return (
                    <View style={styles.emptyChatBox}>
                      <Text style={styles.emptyChatTitle}>
                        {t('No other students connected yet', 'வேறு மாணவர்கள் இன்னும் இணையவில்லை')}
                      </Text>
                    </View>
                  );
                }

                return sortedStudents.map((p, idx) => {
                  const rankVal = p.rank ?? idx + 1;
                  const xpVal = p.total_xp ?? 0;
                  const isTop3 = rankVal <= 3;
                  const isSelf = p.peer_id === selfPeerIdState;
                  return (
                    <View
                      key={p.peer_id}
                      style={[
                        styles.partRow,
                        isTop3 && styles.partRowTopRank,
                        isSelf && styles.partRowSelf,
                        p.hand_raised && styles.partRowRaised,
                      ]}
                    >
                      <View style={[styles.partRankBox, isTop3 && styles.partRankBoxTop]}>
                        <Text style={styles.partRankTxt}>{rankBadgeFor(rankVal)}</Text>
                      </View>
                      <View style={styles.partAvatarCircle}>
                        <Text style={styles.partAvatarTxt}>{initialsFor(p.display_name)}</Text>
                      </View>
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Text style={styles.partName} numberOfLines={1}>
                          {p.hand_raised ? '✋ ' : ''}
                          {p.display_name}
                          {isSelf ? ` (${t('You', 'நீங்கள்')})` : ''}
                        </Text>
                        <Text style={styles.partMeta} numberOfLines={1}>
                          🟢 {t('Online', 'இணைந்துள்ளது')}
                          {p.mic_permitted ? ' • 🎙️ Mic Permitted' : ''}
                        </Text>
                      </View>
                      <View style={[styles.partXpPill, isTop3 && styles.partXpPillTop]}>
                        <Text style={[styles.partXpTxt, isTop3 && styles.partXpTxtTop]}>
                          ⭐ {xpVal.toLocaleString()} XP
                        </Text>
                      </View>
                    </View>
                  );
                });
              })()}
            </ScrollView>
          ) : rightTab === 'quiz' ? (
            <DinoLiveQuizPanel
              apiUrl={apiUrl}
              token={token}
              role={role}
              classId={classId}
              sessionLive={phase === 'live'}
              participantCount={participants.length}
              liveQuiz={liveQuiz}
              selfPeerId={selfPeerIdState}
              courseName={sessionInfo?.course_name || ''}
              batchName={sessionInfo?.batch_name || ''}
              selfDisplayName={
                participants.find((p) => p.peer_id === selfPeerIdState)?.display_name || ''
              }
              onQuizUpdated={(q) => {
                setLiveQuiz(q);
                triggerImmediateSyncRef.current?.();
                triggerRosterSyncRef.current?.();
              }}
              onSessionExpired={onSessionExpired}
            />
          ) : rightTab === 'notes' ? (
            <ScrollView style={styles.chatListScroll} contentContainerStyle={{ gap: 8, padding: 12 }} nestedScrollEnabled>
              <Text style={styles.infoHeading}>📝 {t('Lesson Notes & Materials', 'பாடக் குறிப்புகள்')}</Text>
              {materialsJson.length > 0 ? (
                <View style={{ gap: 7 }}>
                  {materialsJson.map((m, idx) => (
                    <Pressable
                      key={idx}
                      onPress={() => {
                        const url = m.file_url.startsWith('http')
                          ? m.file_url
                          : `${apiUrl.replace(/\/api\/v1$/, '')}${m.file_url.startsWith('/') ? '' : '/'}${m.file_url}`;
                        void Linking.openURL(url);
                      }}
                      style={styles.matCompactRow}
                    >
                      <Text style={styles.matCompactTxt} numberOfLines={2}>
                        📄 {m.title}
                        {m.size_label ? ` (${m.size_label})` : ''}
                      </Text>
                      <Text style={{ color: '#16A34A', fontWeight: '900', fontSize: 13 }}>
                        ⬇ {t('Open', 'திற')}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              ) : (
                <View style={styles.emptyChatBox}>
                  <Text style={{ fontSize: 28 }}>📝</Text>
                  <Text style={styles.emptyChatTitle}>
                    {t('No lesson notes attached yet', 'பாடக் குறிப்புகள் இன்னும் இணைக்கப்படவில்லை')}
                  </Text>
                  <Text style={styles.emptyChatSub}>
                    {t(
                      'When your teacher or admin attaches study PDFs or materials to this session, they will appear right here.',
                      'இந்த வகுப்பிற்கான பாடக் கோப்புகள் இணைக்கப்படும்போது இங்கே காணலாம்.'
                    )}
                  </Text>
                </View>
              )}
            </ScrollView>
          ) : (
            /* Compact Info + Class Overview + Materials Tab */
            <ScrollView style={styles.chatListScroll} contentContainerStyle={{ gap: 8, padding: 12 }} nestedScrollEnabled>
              <Text style={styles.infoHeading}>📋 {t('Class Overview', 'வகுப்பு விவரம்')}</Text>
              <Text style={styles.infoLine}>🎓 {displayBatchOrClass}</Text>
              <Text style={styles.infoLine}>📖 {t('Topic', 'தலைப்பு')}: {displayTopic}</Text>
              <Text style={styles.infoLine}>👩‍🏫 {t('Teacher', 'ஆசிரியர்')}: {sessionInfo?.teacher_name || teacherName}</Text>
              <Text style={styles.infoLine}>
                📅 {scheduledDateIst || 'Today'} {startTimeIst ? `• ${startTimeIst}–${endTimeIst}` : ''} ({durationMinutes}m)
              </Text>
              <Text style={styles.infoLine}>
                👥 {t('Connected / Assigned', 'இணைந்தது / ஒதுக்கப்பட்டது')}: {participants.length} / {totalAssignedCount || participants.length} ({t('Batch cap', 'குழு வரம்பு')}: {effectiveCap})
              </Text>
              {descriptionText ? <Text style={styles.infoSubNote}>{descriptionText}</Text> : null}

              {materialsJson.length > 0 ? (
                <View style={{ gap: 6, marginTop: 6 }}>
                  <Text style={styles.infoHeading}>📚 {t('Class Materials', 'பாடக் கோப்புகள்')}</Text>
                  {materialsJson.map((m, idx) => (
                    <Pressable
                      key={idx}
                      onPress={() => {
                        const url = m.file_url.startsWith('http')
                          ? m.file_url
                          : `${apiUrl.replace(/\/api\/v1$/, '')}${m.file_url.startsWith('/') ? '' : '/'}${m.file_url}`;
                        void Linking.openURL(url);
                      }}
                      style={styles.matCompactRow}
                    >
                      <Text style={styles.matCompactTxt} numberOfLines={1}>
                        📄 {m.title}
                      </Text>
                      <Text style={{ color: '#2563EB', fontWeight: '900' }}>⬇</Text>
                    </Pressable>
                  ))}
                </View>
              ) : null}

              <Text style={styles.p2pNote}>
                ℹ️ {t('Free P2P WebRTC stream via STUN; if strict firewalls block video, tap Retry Video or use Audio/Chat.', 'இலவச P2P WebRTC; வீடியோ வரவில்லை என்றால் Retry Video அழுத்தவும்.')}
              </Text>
            </ScrollView>
          )}
        </View>
      </View>

      {/* CONFIRM END LIVE CLASS MODAL (Teacher) */}
      <Modal visible={confirmEndOpen} transparent animationType="fade" onRequestClose={() => setConfirmEndOpen(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>⚠️ {t('End Live Class for Everyone?', 'அனைவருக்கும் நேரலை வகுப்பை முடிக்கவா?')}</Text>
            <Text style={styles.modalSub}>
              {t(
                'Ending this live classroom will stop camera, microphone, and screen sharing, notify all connected students, save attendance, and mark the class Completed.',
                'இதை முடித்தால் அனைத்து மாணவர்களுக்கும் வகுப்பு நிறைவடைந்து வருகை சேமிக்கப்படும்.'
              )}
            </Text>
            <View style={styles.modalActions}>
              <Pressable onPress={() => setConfirmEndOpen(false)} style={styles.modalCancelBtn}>
                <Text style={styles.modalCancelTxt}>{t('Keep Teaching', 'தொடரவும்')}</Text>
              </Pressable>
              <Pressable disabled={endingLive} onPress={() => void handleConfirmTeacherEnd()} style={styles.modalDangerBtn}>
                <Text style={styles.modalDangerTxt}>
                  {endingLive ? t('Ending...', 'முடிகிறது...') : t('Yes, End Class', 'ஆம், முடி')}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* CONFIRM REMOVE PARTICIPANT MODAL */}
      <Modal visible={Boolean(confirmRemovePeer)} transparent animationType="fade" onRequestClose={() => setConfirmRemovePeer(null)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>⚠️ {t('Remove Participant?', 'பங்கேற்பாளரை நீக்கவா?')}</Text>
            <Text style={styles.modalSub}>
              {t(
                `Remove ${confirmRemovePeer?.display_name} from this live classroom session?`,
                `${confirmRemovePeer?.display_name} அவர்களை இந்த வகுப்பிலிருந்து நீக்கவா?`
              )}
            </Text>
            <View style={styles.modalActions}>
              <Pressable onPress={() => setConfirmRemovePeer(null)} style={styles.modalCancelBtn}>
                <Text style={styles.modalCancelTxt}>{t('Cancel', 'ரத்து')}</Text>
              </Pressable>
              <Pressable
                onPress={() => confirmRemovePeer && void handleTeacherParticipantAction(confirmRemovePeer.peer_id, 'remove')}
                style={styles.modalDangerBtn}
              >
                <Text style={styles.modalDangerTxt}>{t('Remove', 'நீக்கு')}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* CROSS-BROWSER FULLSCREEN FALLBACK MODAL (iOS Safari / Mobile WebView / Non-Native Fullscreen) */}
      <Modal
        visible={isFallbackFullscreen}
        animationType="fade"
        onRequestClose={() => void handleFullscreen()}
      >
        <View style={styles.fallbackFsRoot}>
          <View style={styles.fallbackFsTopBar}>
            <Text style={styles.fallbackFsTitle} numberOfLines={1}>
              {displayBatchOrClass} • {displayTopic}
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              {role === 'student' && showStudentLiveVideo && showingScreenInPrimary ? (
                <View style={styles.zoomBarInline}>
                  {([1, 1.5, 2] as const).map((z) => (
                    <Pressable
                      key={`fs-z-${z}`}
                      onPress={() => setScreenZoom(z)}
                      style={[styles.zoomChip, screenZoom === z && styles.zoomChipActive]}
                    >
                      <Text style={[styles.zoomChipTxt, screenZoom === z && styles.zoomChipTxtActive]}>
                        {z}×
                      </Text>
                    </Pressable>
                  ))}
                </View>
              ) : null}
              <Pressable onPress={() => void handleFullscreen()} style={styles.fallbackFsExitBtn}>
                <Text style={styles.fallbackFsExitTxt}>✕ {t('Exit Full', 'வெளியேறு')}</Text>
              </Pressable>
            </View>
          </View>

          <View style={styles.fallbackFsStage}>
            {Platform.OS === 'web' && ((role === 'teacher' && cameraOn) || (role === 'student' && showStudentLiveVideo)) ? (
              <div
                style={{
                  width: '100%',
                  height: '100%',
                  overflow: showingScreenInPrimary && screenZoom > 1 ? 'auto' : 'hidden',
                  display: 'flex',
                  alignItems: showingScreenInPrimary && screenZoom > 1 ? 'flex-start' : 'center',
                  justifyContent: showingScreenInPrimary && screenZoom > 1 ? 'flex-start' : 'center',
                  WebkitOverflowScrolling: 'touch',
                }}
              >
                <video
                  ref={(el) => {
                    if (!el) return;
                    const s =
                      role === 'teacher'
                        ? localCamStreamRef.current
                        : showingScreenInPrimary
                          ? remoteScreenStreamRef.current
                          : remoteCamStreamRef.current;
                    if (s && el.srcObject !== s) {
                      el.srcObject = s;
                      el.muted = true;
                      void el.play().catch(() => {});
                    }
                  }}
                  autoPlay
                  playsInline
                  muted
                  style={{
                    width: showingScreenInPrimary ? `${screenZoom * 100}%` : '100%',
                    height: showingScreenInPrimary ? `${screenZoom * 100}%` : '100%',
                    objectFit: 'contain',
                    display: 'block',
                  }}
                />
              </div>
            ) : (
              <View style={styles.standbyOverlay}>
                <Image source={dinoBuddy} style={styles.standbyMascot} resizeMode="contain" />
                <Text style={styles.standbyTitle}>
                  {role === 'student' ? studentStatusBadgeText : displayTopic}
                </Text>
                {(hasRemoteAudioTrack || sessionInfo?.mic_active) ? (
                  <View style={styles.audioActiveGreenPill}>
                    <Text style={styles.audioActiveGreenTxt}>🎙️ {t('Audio Active', 'ஆடியோ இயக்கம்')}</Text>
                  </View>
                ) : null}
                {role === 'student' && teacherSendingVideo && (videoConnectTimedOut || rtcState === 'failed') ? (
                  <Pressable onPress={handleRetryStudentVideo} style={styles.retryStreamBtn}>
                    <Text style={styles.retryStreamTxt}>↻ {t('Retry Video', 'மீண்டும் இணை')}</Text>
                  </Pressable>
                ) : null}
              </View>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: 8,
    width: '100%',
    paddingTop: 2,
    paddingBottom: Platform.OS === 'web' ? ('max(28px, env(safe-area-inset-bottom, 28px))' as any) : 28,
  },
  studentJungleShell: {
    backgroundColor: '#D9F99D',
    borderRadius: 22,
    borderWidth: 2,
    borderColor: '#4ADE80',
    padding: 8,
    gap: 8,
  },
  teacherCompactHeader: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: '#86EFAC',
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 10,
  },
  topicMetaTxt: { fontSize: 12.5, fontWeight: '700', color: '#475569' },
  rosterCountGroup: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  classBadgePill: { backgroundColor: '#15803D', borderRadius: radii.pill, paddingHorizontal: 10, paddingVertical: 3 },
  classBadgeTxt: { color: '#FFFFFF', fontSize: 12, fontWeight: '900' },
  lobbyPill: { backgroundColor: '#FEF3C7', borderRadius: radii.pill, paddingHorizontal: 10, paddingVertical: 3 },
  lobbyPillTxt: { color: '#92400E', fontSize: 11.5, fontWeight: '900' },
  partPillCard: {
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#86EFAC',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
    alignItems: 'center',
  },
  partPillLabel: { fontSize: 10.5, fontWeight: '800', color: '#15803D' },
  partPillCount: { fontSize: 14, fontWeight: '900', color: '#064E3B' },
  studentCompactHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F0F9FF',
    borderRadius: 18,
    borderWidth: 2,
    borderColor: '#60A5FA',
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 8,
    shadowColor: '#0F172A',
    shadowOpacity: 0.08,
    shadowRadius: 5,
    elevation: 2,
  },
  headerBooksImg: { width: 44, height: 38, flexShrink: 0 },
  studentBarTitle: { fontSize: 15.5, fontWeight: '900', color: '#0F172A' },
  studentMetaBadgeRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
  studentTeacherTxt: { fontSize: 12, fontWeight: '800', color: '#334155' },
  topicCreamPill: {
    backgroundColor: '#FEF9C3',
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#FDE047',
    paddingHorizontal: 8,
    paddingVertical: 2,
    maxWidth: '100%',
  },
  topicCreamTxt: { fontSize: 11.5, fontWeight: '800', color: '#713F12' },
  headerRightCol: { flexDirection: 'row', alignItems: 'center', gap: 5, flexShrink: 0 },
  liveTimerBadge: { backgroundColor: '#EF4444', borderRadius: radii.pill, paddingHorizontal: 10, paddingVertical: 5, flexShrink: 0 },
  headerCountPill: {
    backgroundColor: '#DBEAFE',
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: '#93C5FD',
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  headerCountTxt: { fontSize: 12, fontWeight: '900', color: '#1E3A8A' },
  liveRedPill: { backgroundColor: '#DC2626', borderRadius: radii.pill, paddingHorizontal: 10, paddingVertical: 3 },
  liveRedTxt: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '900' },
  errBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FEF2F2',
    borderWidth: 1.5,
    borderColor: '#FCA5A5',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 7,
    gap: 8,
  },
  errTxt: { fontSize: 12, fontWeight: '800', color: '#991B1B', flex: 1 },
  retryInlineBtn: { backgroundColor: '#DC2626', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  retryInlineTxt: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '900' },
  raiseAlertBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FEF3C7',
    borderWidth: 1.5,
    borderColor: '#F59E0B',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  raiseAlertTxt: { fontSize: 12.5, fontWeight: '900', color: '#92400E', flex: 1 },
  viewRaisedBtn: { backgroundColor: '#D97706', borderRadius: radii.pill, paddingHorizontal: 10, paddingVertical: 4 },
  viewRaisedTxt: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '900' },
  stageSplit: { flexDirection: 'row', gap: 12, alignItems: 'stretch', width: '100%' },
  stageSplitCol: { flexDirection: 'column', gap: 8 },
  videoCol: { flex: 1, gap: 8, minWidth: 0 },
  videoColDesktop70: { flex: 7, minWidth: 0 },
  videoViewport: {
    height: 430,
    backgroundColor: '#0A1E42',
    borderRadius: 20,
    borderWidth: 2.5,
    borderColor: '#22C55E',
    overflow: 'hidden',
    position: 'relative',
    justifyContent: 'center',
    alignItems: 'center',
  },
  videoViewportCompact: { height: 220 },
  studentNavyStage: {
    flex: 1,
    width: '100%',
    height: '100%',
    position: 'relative',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#0A1E42',
  },
  stageDecorTL: { position: 'absolute', top: 0, left: 0, width: 78, height: 72, opacity: 0.92 },
  stageDecorBL: { position: 'absolute', bottom: 4, left: 6, width: 76, height: 58, opacity: 0.95 },
  stageDecorLeavesBR: { position: 'absolute', bottom: 0, right: 0, width: 82, height: 82, opacity: 0.9 },
  stageDecorCupBR: { position: 'absolute', bottom: 6, right: 12, width: 52, height: 58, opacity: 0.96 },
  stageCornerFsBtn: {
    position: 'absolute',
    top: 10,
    right: 10,
    zIndex: 6,
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.36)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stageCornerFsTxt: { color: '#FFFFFF', fontSize: 16, fontWeight: '900' },
  audioActiveGreenPill: {
    backgroundColor: '#16A34A',
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: '#4ADE80',
    paddingHorizontal: 14,
    paddingVertical: 4,
  },
  audioActiveGreenTxt: { color: '#FFFFFF', fontSize: 12, fontWeight: '900' },
  audioMutedSlatePill: {
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  audioMutedSlateTxt: { color: '#CBD5E1', fontSize: 11.5, fontWeight: '800' },
  waveformRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    height: 26,
  },
  waveformBar: {
    width: 5,
    borderRadius: 3,
    backgroundColor: '#4ADE80',
  },
  standbyOverlay: { alignItems: 'center', justifyContent: 'center', padding: 12, gap: 6, zIndex: 3 },
  standbyMascot: { width: 108, height: 108 },
  teacherAvatarBig: { width: 84, height: 84, borderRadius: 42, borderWidth: 3, borderColor: '#4ADE80' },
  standbyTitle: { fontSize: 18, fontWeight: '900', color: '#FFFFFF', textAlign: 'center' },
  standbySub: { fontSize: 12, fontWeight: '600', color: '#CBD5E1', textAlign: 'center', maxWidth: 420 },
  screenSharingStageCard: {
    flex: 1,
    width: '100%',
    backgroundColor: '#064E3B',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 18,
    gap: 8,
  },
  screenMetaPill: {
    backgroundColor: 'rgba(255,255,255,0.16)',
    color: '#ECFDF5',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 4,
    fontSize: 12,
    fontWeight: '800',
  },
  stopShareStageBtn: {
    backgroundColor: '#DC2626',
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 8,
    marginTop: 4,
  },
  stopShareStageTxt: { color: '#FFFFFF', fontWeight: '900', fontSize: 13 },
  retryStreamBtn: {
    backgroundColor: '#16A34A',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 7,
    marginTop: 4,
  },
  retryStreamTxt: { color: '#FFFFFF', fontSize: 12, fontWeight: '900' },
  rtcStatusBadge: {
    position: 'absolute',
    left: 10,
    top: 10,
    zIndex: 6,
    backgroundColor: 'rgba(15, 23, 42, 0.84)',
    borderRadius: radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  rtcStatusTxt: { color: '#FFFFFF', fontSize: 11, fontWeight: '800' },
  videoConnectingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(10, 30, 66, 0.82)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 14,
    gap: 8,
    zIndex: 4,
  },
  studentPipBox: {
    position: 'absolute',
    right: 12,
    bottom: 12,
    width: 136,
    height: 86,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#4ADE80',
    backgroundColor: '#0F172A',
    overflow: 'hidden',
    zIndex: 5,
  },
  studentPipBoxCompact: {
    width: 88,
    height: 58,
    right: 8,
    bottom: 8,
    borderRadius: 8,
  },
  unmutePromptBtn: {
    position: 'absolute',
    bottom: 10,
    alignSelf: 'center',
    backgroundColor: '#EA580C',
    borderRadius: radii.pill,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  unmutePromptTxt: { color: '#FFFFFF', fontSize: 12, fontWeight: '900' },
  camDeviceRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  camDeviceLbl: { fontSize: 11.5, fontWeight: '800', color: '#334155' },
  camChoiceChip: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
    maxWidth: 200,
  },
  camChoiceChipActive: { backgroundColor: '#DCFCE7', borderColor: '#16A34A' },
  camChoiceTxt: { fontSize: 11, fontWeight: '700', color: '#334155' },
  camChoiceTxtActive: { color: '#14532D', fontWeight: '900' },
  controlBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    padding: 8,
    gap: 8,
  },
  controlBarCompact: { backgroundColor: 'transparent', borderWidth: 0, padding: 0, gap: 0 },
  controlGroup: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, flex: 1 },
  ctrlBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    paddingHorizontal: 10,
    paddingVertical: 6,
    minWidth: 64,
  },
  ctrlBtnActive: { backgroundColor: '#DCFCE7', borderColor: '#16A34A' },
  ctrlBtnWarn: { backgroundColor: '#FEF3C7', borderColor: '#F59E0B' },
  ctrlBtnDisabled: { opacity: 0.45 },
  ctrlIcon: { fontSize: 15 },
  ctrlLabel: { fontSize: 10.5, fontWeight: '800', color: '#334155', marginTop: 1 },
  ctrlLabelActive: { color: '#15803D' },
  studentControlsRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    justifyContent: 'space-between',
    gap: 6,
    width: '100%',
  },
  stuCtrlBtn: {
    flex: 1,
    minWidth: 0,
    height: 60,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 15,
    borderWidth: 2,
    paddingHorizontal: 3,
    paddingVertical: 6,
    gap: 2,
    shadowColor: '#0F172A',
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  stuBtnYellow: { backgroundColor: '#FEF9C3', borderColor: '#FACC15' },
  stuBtnYellowRaised: { backgroundColor: '#FDE68A', borderColor: '#F59E0B' },
  stuBtnMicOn: { backgroundColor: '#DCFCE7', borderColor: '#22C55E' },
  stuBtnMicPermittedOff: { backgroundColor: '#ECFDF5', borderColor: '#86EFAC' },
  stuBtnMicLocked: { backgroundColor: '#F1F5F9', borderColor: '#CBD5E1', opacity: 0.72 },
  stuBtnFullscreen: { backgroundColor: '#EFF6FF', borderColor: '#93C5FD' },
  stuBtnIcon: { fontSize: 19, lineHeight: 21 },
  stuCtrlLbl: { fontSize: 11, fontWeight: '900', color: '#1E293B', textAlign: 'center' },
  stuLeaveBtn: {
    backgroundColor: '#EF4444',
    borderColor: '#DC2626',
  },
  stuLeaveTxt: { color: '#FFFFFF', fontSize: 11, fontWeight: '900', textAlign: 'center' },
  startLiveBtn: {
    backgroundColor: '#16A34A',
    borderRadius: radii.pill,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  startLiveTxt: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '900' },
  endLiveBtn: {
    backgroundColor: '#DC2626',
    borderRadius: radii.pill,
    paddingHorizontal: 16,
    paddingVertical: 9,
  },
  endLiveTxt: { color: '#FFFFFF', fontSize: 13, fontWeight: '900' },
  sidePanel: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 2,
    borderColor: '#E2E8F0',
    height: 310,
    maxHeight: 370,
    overflow: 'hidden',
    width: '100%',
  },
  studentSidePanel: {
    borderColor: '#86EFAC',
    borderRadius: 20,
    height: 295,
    maxHeight: 340,
  },
  sidePanelDesktop30: { flex: 3, height: undefined, minWidth: 300, maxWidth: 420, maxHeight: 540, minHeight: 460 },
  tabSwitchRow: {
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1.5,
    borderBottomColor: '#E2E8F0',
    flexGrow: 0,
    flexShrink: 0,
  },
  tabSwitchScrollInner: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 6,
    gap: 6,
  },
  sideTabBtn: {
    alignItems: 'center',
    borderRadius: 999,
    paddingVertical: 6,
    paddingHorizontal: 12,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  sideTabBtnActive: { backgroundColor: '#16A34A', borderColor: '#15803D' },
  sideTabTxt: { fontSize: 12, fontWeight: '800', color: '#334155' },
  sideTabTxtActive: { color: '#FFFFFF' },
  chatPanelBody: { flex: 1, minHeight: 0 },
  chatListScroll: { flex: 1, minHeight: 0 },
  emptyChatBox: { paddingVertical: 18, alignItems: 'center', gap: 5 },
  emptyChatTitle: { fontSize: 14, fontWeight: '800', color: '#0F172A' },
  emptyChatSub: { fontSize: 12, fontWeight: '600', color: '#64748B', textAlign: 'center', paddingHorizontal: 12 },
  chatBubble: { borderRadius: 14, paddingHorizontal: 11, paddingVertical: 8, gap: 2, borderWidth: 1.5 },
  chatBubbleTeacher: { backgroundColor: '#ECFDF5', borderColor: '#86EFAC' },
  chatBubbleStudent: { backgroundColor: '#F0F9FF', borderColor: '#BAE6FD' },
  chatBubblePinned: { borderColor: '#F59E0B', borderWidth: 1.5, backgroundColor: '#FFFBEB' },
  chatHeadRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 6 },
  chatSender: { fontSize: 12.5, fontWeight: '900', color: '#0F172A' },
  chatTime: { fontSize: 11, fontWeight: '700', color: '#64748B' },
  chatBodyTxt: { fontSize: 13, fontWeight: '600', color: '#1E293B' },
  chatModRow: { flexDirection: 'row', gap: 10, marginTop: 2 },
  modLink: { fontSize: 11, fontWeight: '800', color: '#2563EB' },
  chatComposer: {
    flexDirection: 'row',
    gap: 6,
    padding: 8,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
  },
  chatInput: {
    flex: 1,
    backgroundColor: '#F1F5F9',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
    fontSize: 12.5,
    color: '#0F172A',
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  sendBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#16A34A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnTxt: { color: '#FFFFFF', fontWeight: '900', fontSize: 14 },
  partHeaderInfo: { backgroundColor: '#ECFDF5', borderRadius: 10, padding: 8, gap: 3 },
  partHeaderTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
    flexWrap: 'wrap',
  },
  partHeaderTxt: { fontSize: 12.5, fontWeight: '900', color: '#064E3B' },
  partLeaderboardPill: {
    backgroundColor: '#FEF3C7',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderWidth: 1,
    borderColor: '#F59E0B',
  },
  partLeaderboardTxt: { fontSize: 10.5, fontWeight: '900', color: '#92400E' },
  partSectionDividerTxt: {
    fontSize: 11,
    fontWeight: '800',
    color: '#475569',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    paddingHorizontal: 2,
  },
  partRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    padding: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  partRowTopRank: { backgroundColor: '#FFFBEB', borderColor: '#FCD34D' },
  partRowSelf: { borderColor: '#16A34A', borderWidth: 1.5 },
  partRowRaised: { backgroundColor: '#FFFBEB', borderColor: '#F59E0B' },
  partRankBox: {
    minWidth: 26,
    height: 26,
    borderRadius: 8,
    backgroundColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  partRankBoxTop: { backgroundColor: '#FEF3C7' },
  partRankTxt: { fontSize: 12, fontWeight: '900', color: '#0F172A' },
  partAvatarCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#15803D',
    alignItems: 'center',
    justifyContent: 'center',
  },
  partAvatarTxt: { fontSize: 11, fontWeight: '900', color: '#FFFFFF' },
  partAvatarCircleMuted: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  partAvatarTxtMuted: { fontSize: 10.5, fontWeight: '800', color: '#334155' },
  partName: { fontSize: 12.5, fontWeight: '900', color: '#0F172A' },
  partMeta: { fontSize: 11, fontWeight: '600', color: '#64748B' },
  partXpPill: {
    backgroundColor: '#EFF6FF',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  partXpPillTop: { backgroundColor: '#FEF3C7', borderColor: '#F59E0B' },
  partXpTxt: { fontSize: 11, fontWeight: '900', color: '#1D4ED8' },
  partXpTxtTop: { color: '#92400E' },
  partActions: { flexDirection: 'row', gap: 5, alignItems: 'center' },
  miniAckBtn: { backgroundColor: '#FEF3C7', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4 },
  miniAckTxt: { fontSize: 11.5, fontWeight: '900', color: '#92400E' },
  miniMicBtn: { backgroundColor: '#F1F5F9', borderRadius: 8, paddingHorizontal: 7, paddingVertical: 4 },
  miniMicTxt: { fontSize: 12.5 },
  miniKickBtn: { backgroundColor: '#FEE2E2', borderRadius: 8, paddingHorizontal: 7, paddingVertical: 4 },
  miniKickTxt: { color: '#DC2626', fontWeight: '900', fontSize: 11.5 },
  infoHeading: { fontSize: 13.5, fontWeight: '900', color: '#064E3B' },
  infoLine: { fontSize: 12.5, fontWeight: '700', color: '#1E293B' },
  infoSubNote: { fontSize: 12, fontWeight: '600', color: '#475569', lineHeight: 17 },
  matCompactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  matCompactTxt: { flex: 1, fontSize: 12, fontWeight: '800', color: '#0F172A' },
  p2pNote: { fontSize: 11, fontWeight: '600', color: '#64748B', marginTop: 6, lineHeight: 15 },
  endedCard: {
    backgroundColor: 'rgba(255,255,255,0.96)',
    borderRadius: 22,
    borderWidth: 2,
    borderColor: '#86EFAC',
    padding: 24,
    alignItems: 'center',
    gap: 10,
    marginVertical: 12,
  },
  endedMascot: { width: 110, height: 110 },
  endedTitle: { fontSize: 19, fontWeight: '900', color: '#064E3B', textAlign: 'center' },
  endedSub: { fontSize: 13, fontWeight: '600', color: '#475569', textAlign: 'center', maxWidth: 420 },
  returnBtn: { backgroundColor: '#16A34A', borderRadius: radii.pill, paddingHorizontal: 20, paddingVertical: 10, marginTop: 6 },
  returnBtnText: { color: '#FFFFFF', fontWeight: '900', fontSize: 13.5 },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.5)', justifyContent: 'center', alignItems: 'center', padding: 16 },
  modalCard: { backgroundColor: '#FFFFFF', borderRadius: 20, padding: 18, width: '100%', maxWidth: 400, gap: 10 },
  modalTitle: { fontSize: 17, fontWeight: '900', color: '#0F172A' },
  modalSub: { fontSize: 13, fontWeight: '600', color: '#475569', lineHeight: 19 },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 6 },
  modalCancelBtn: { backgroundColor: '#F1F5F9', borderRadius: radii.pill, paddingHorizontal: 14, paddingVertical: 8 },
  modalCancelTxt: { fontSize: 13, fontWeight: '800', color: '#334155' },
  modalDangerBtn: { backgroundColor: '#DC2626', borderRadius: radii.pill, paddingHorizontal: 14, paddingVertical: 8 },
  modalDangerTxt: { fontSize: 13, fontWeight: '900', color: '#FFFFFF' },
  zoomBar: {
    position: 'absolute',
    left: 10,
    bottom: 10,
    zIndex: 6,
    flexDirection: 'row',
    gap: 4,
    backgroundColor: 'rgba(15, 23, 42, 0.78)',
    borderRadius: 999,
    padding: 3,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
  },
  zoomBarInline: {
    flexDirection: 'row',
    gap: 4,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: 999,
    padding: 3,
  },
  zoomChip: {
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  zoomChipActive: { backgroundColor: '#16A34A' },
  zoomChipTxt: { color: '#E2E8F0', fontSize: 11, fontWeight: '800' },
  zoomChipTxtActive: { color: '#FFFFFF', fontWeight: '900' },
  pipToolbar: {
    position: 'absolute',
    top: 3,
    right: 3,
    zIndex: 7,
    flexDirection: 'row',
    gap: 3,
  },
  pipToolBtn: {
    backgroundColor: 'rgba(15, 23, 42, 0.78)',
    borderRadius: 6,
    paddingHorizontal: 5,
    paddingVertical: 2,
  },
  pipToolTxt: { color: '#FFFFFF', fontSize: 10, fontWeight: '900' },
  pipRestorePill: {
    position: 'absolute',
    zIndex: 6,
    backgroundColor: '#16A34A',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  pipRestoreTxt: { color: '#FFFFFF', fontSize: 11, fontWeight: '900' },
  deviceCheckCard: {
    backgroundColor: '#F0FDF4',
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#86EFAC',
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 6,
  },
  deviceCheckTop: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 6,
  },
  deviceCheckTitle: { fontSize: 12.5, fontWeight: '900', color: '#064E3B' },
  deviceCheckBadge: {
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#BBF7D0',
    paddingHorizontal: 8,
    paddingVertical: 2,
    fontSize: 11,
    fontWeight: '800',
    color: '#14532D',
  },
  deviceCheckRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, alignItems: 'center' },
  deviceCheckStat: { fontSize: 11.5, fontWeight: '700', color: '#1E293B' },
  deviceCheckLbl: { fontSize: 11, fontWeight: '800', color: '#15803D' },
  micMeterRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  micMeterTrack: {
    flex: 1,
    height: 8,
    backgroundColor: '#DCFCE7',
    borderRadius: 999,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#86EFAC',
  },
  micMeterFill: { height: '100%', backgroundColor: '#16A34A', borderRadius: 999 },
  fallbackFsRoot: {
    flex: 1,
    backgroundColor: '#0A1E42',
    width: '100%',
    height: '100%',
  },
  fallbackFsTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(15, 23, 42, 0.92)',
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 10,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.16)',
  },
  fallbackFsTitle: { flex: 1, color: '#FFFFFF', fontSize: 13.5, fontWeight: '900' },
  fallbackFsExitBtn: {
    backgroundColor: '#DC2626',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  fallbackFsExitTxt: { color: '#FFFFFF', fontSize: 12, fontWeight: '900' },
  fallbackFsStage: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#0A1E42',
  },
});
