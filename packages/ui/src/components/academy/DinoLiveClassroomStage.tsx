/// <reference path="../../assets.d.ts" />
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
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
import { useLanguage } from '../../theme/LanguageContext';
import { radii } from '../../theme/tokens';
import { LiveQuizStateOut } from './AcademyTypes';
import { DinoLiveCompletionScreen, DinoLiveQuizPanel } from './DinoLiveQuizAndCompletion';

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

export interface DinoLiveClassroomStageProps {
  apiUrl: string;
  token: string;
  role: 'teacher' | 'student';
  classId: number;
  classTitle: string;
  classLevel: number;
  subject: string;
  board: string;
  chapter?: string;
  topic?: string;
  teacherName: string;
  teacherPhotoUrl?: string | null;
  scheduledDateIst?: string;
  startTimeIst?: string;
  endTimeIst?: string;
  durationMinutes?: number;
  maxParticipants?: number;
  initialStatus: string;
  onExitClassroom: (endedNormally?: boolean) => void;
  onSessionExpired?: () => void;
}

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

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
  subject,
  board,
  chapter = '',
  topic = '',
  teacherName,
  teacherPhotoUrl,
  scheduledDateIst = '',
  startTimeIst = '',
  endTimeIst = '',
  durationMinutes = 45,
  maxParticipants = 12,
  initialStatus,
  onExitClassroom,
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
  const [rightTab, setRightTab] = useState<'chat' | 'participants' | 'quiz' | 'info'>('chat');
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
      peer_id: string;
      status: string;
      hand_raised: boolean;
      mic_permitted: boolean;
      is_muted_by_teacher: boolean;
      joined_at?: string | null;
      left_at?: string | null;
      connected_seconds: number;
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

  // Device & WebRTC states
  const [camSupported, setCamSupported] = useState(Platform.OS === 'web');
  const [camStatus, setCamStatus] = useState<'idle' | 'ready' | 'denied' | 'unavailable'>('idle');
  const [micStatus, setMicStatus] = useState<'idle' | 'ready' | 'denied' | 'unavailable'>('idle');
  const [cameraOn, setCameraOn] = useState(false);
  const [micOn, setMicOn] = useState(false);
  const [screenOn, setScreenOn] = useState(false);
  const [screenSupported, setScreenSupported] = useState(false);
  const [rtcState, setRtcState] = useState<'idle' | 'connecting' | 'connected' | 'warning'>('idle');
  const [hasRemoteStream, setHasRemoteStream] = useState(false);
  const [audioBlocked, setAudioBlocked] = useState(false);

  // Student-specific states (camera & mic disabled by default)
  const [handRaised, setHandRaised] = useState(false);
  const [studentMicPermitted, setStudentMicPermitted] = useState(false);
  const [studentMicOn, setStudentMicOn] = useState(false);

  const pcsRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const localCamStreamRef = useRef<MediaStream | null>(null);
  const localMicStreamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const teacherCompositeStreamRef = useRef<MediaStream | null>(null);
  const remoteStreamRef = useRef<MediaStream | null>(null);
  const studentMicStreamRef = useRef<MediaStream | null>(null);
  const remoteAudioElsRef = useRef<HTMLAudioElement[]>([]);
  const videoElRef = useRef<HTMLVideoElement | null>(null);
  const remoteAudioStudentElRef = useRef<HTMLAudioElement | null>(null);
  const stageBoxRef = useRef<HTMLDivElement | null>(null);

  const lastSigRef = useRef(0);
  const lastChatRef = useRef(0);
  const selfPeerRef = useRef('');
  const syncInFlightRef = useRef(false);
  const joinedOnceRef = useRef(false);

  const basePath = role === 'teacher' ? 'teacher/live' : 'student/live';

  // Detect WebRTC / device support cleanly on mount
  useEffect(() => {
    if (Platform.OS !== 'web') {
      setCamSupported(false);
      setCamStatus('unavailable');
      setMicStatus('unavailable');
      return;
    }
    const nav = typeof navigator !== 'undefined' ? navigator : null;
    const hasMedia = Boolean(nav?.mediaDevices?.getUserMedia);
    setCamSupported(hasMedia);
    setScreenSupported(Boolean(nav?.mediaDevices && typeof nav.mediaDevices.getDisplayMedia === 'function'));
    if (!hasMedia) {
      setCamStatus('unavailable');
      setMicStatus('unavailable');
      return;
    }
    if (nav?.mediaDevices?.enumerateDevices) {
      nav.mediaDevices
        .enumerateDevices()
        .then((devs) => {
          const hasCam = devs.some((d) => d.kind === 'videoinput');
          const hasMic = devs.some((d) => d.kind === 'audioinput');
          setCamStatus(hasCam ? 'ready' : 'unavailable');
          setMicStatus(hasMic ? 'ready' : 'unavailable');
        })
        .catch(() => {});
    }
  }, []);

  // Increment elapsed timer locally every 1s while live
  useEffect(() => {
    if (phase !== 'live') return;
    const id = setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(id);
  }, [phase]);

  const stopAllMediaAndPeers = useCallback(() => {
    pcsRef.current.forEach((pc) => {
      try {
        pc.close();
      } catch {
        // ignore
      }
    });
    pcsRef.current.clear();

    [localCamStreamRef.current, localMicStreamRef.current, screenStreamRef.current, studentMicStreamRef.current].forEach(
      (s) => {
        if (s) {
          s.getTracks().forEach((tr) => {
            try {
              tr.stop();
            } catch {
              // ignore
            }
          });
        }
      }
    );
    localCamStreamRef.current = null;
    localMicStreamRef.current = null;
    screenStreamRef.current = null;
    teacherCompositeStreamRef.current = null;
    studentMicStreamRef.current = null;
    remoteStreamRef.current = null;

    remoteAudioElsRef.current.forEach((el) => {
      try {
        el.pause();
        el.srcObject = null;
      } catch {
        // ignore
      }
    });
    remoteAudioElsRef.current = [];

    if (videoElRef.current) {
      try {
        videoElRef.current.srcObject = null;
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
    setCameraOn(false);
    setMicOn(false);
    setScreenOn(false);
    setStudentMicOn(false);
    setHasRemoteStream(false);
  }, []);

  useEffect(() => {
    return () => {
      stopAllMediaAndPeers();
    };
  }, [stopAllMediaAndPeers]);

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

  const sendSignal = useCallback(
    async (toPeerId: string, signalType: 'webrtc_offer' | 'webrtc_answer' | 'webrtc_ice', payload: Record<string, unknown>) => {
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

  // Build composite teacher stream (video track = screen or camera; audio track = mic)
  const rebuildTeacherPreviewAndTracks = useCallback(() => {
    if (role !== 'teacher' || Platform.OS !== 'web') return;
    const activeVideoTrack =
      screenStreamRef.current?.getVideoTracks()[0] ||
      localCamStreamRef.current?.getVideoTracks()[0] ||
      null;
    const activeAudioTrack = localMicStreamRef.current?.getAudioTracks()[0] || null;

    const tracks: MediaStreamTrack[] = [];
    if (activeVideoTrack) tracks.push(activeVideoTrack);
    if (activeAudioTrack) tracks.push(activeAudioTrack);
    const comp = new MediaStream(tracks);
    teacherCompositeStreamRef.current = comp;

    if (videoElRef.current) {
      videoElRef.current.srcObject = activeVideoTrack ? new MediaStream([activeVideoTrack]) : null;
      if (activeVideoTrack) {
        videoElRef.current.play().catch(() => {});
      }
    }

    // Update active PeerConnections cleanly without renegotiating unless a brand new kind was added
    pcsRef.current.forEach((pc, peerId) => {
      const senders = pc.getSenders();
      const videoSender = senders.find((s) => s.track?.kind === 'video');
      const audioSender = senders.find((s) => s.track?.kind === 'audio');
      if (videoSender) {
        void videoSender.replaceTrack(activeVideoTrack).catch(() => {});
      } else if (activeVideoTrack) {
        pc.addTrack(activeVideoTrack, comp);
        void pc
          .createOffer()
          .then((off) => pc.setLocalDescription(off).then(() => sendSignal(peerId, 'webrtc_offer', off as unknown as Record<string, unknown>)))
          .catch(() => {});
      }
      if (audioSender) {
        void audioSender.replaceTrack(activeAudioTrack).catch(() => {});
      } else if (activeAudioTrack) {
        pc.addTrack(activeAudioTrack, comp);
        void pc
          .createOffer()
          .then((off) => pc.setLocalDescription(off).then(() => sendSignal(peerId, 'webrtc_offer', off as unknown as Record<string, unknown>)))
          .catch(() => {});
      }
    });
  }, [role, sendSignal]);

  const createOfferToStudent = useCallback(
    async (studentPeerId: string) => {
      if (role !== 'teacher' || Platform.OS !== 'web') return;
      const prevPc = pcsRef.current.get(studentPeerId);
      if (prevPc) {
        try {
          prevPc.close();
        } catch {
          // ignore
        }
      }
      const pc = new RTCPeerConnection(RTC_CONFIG);
      pcsRef.current.set(studentPeerId, pc);

      // Always add video & audio transceivers or tracks so student receives media immediately or when enabled later
      const activeVideoTrack =
        screenStreamRef.current?.getVideoTracks()[0] ||
        localCamStreamRef.current?.getVideoTracks()[0] ||
        null;
      const activeAudioTrack = localMicStreamRef.current?.getAudioTracks()[0] || null;
      const comp = teacherCompositeStreamRef.current || new MediaStream();
      if (activeVideoTrack) {
        pc.addTrack(activeVideoTrack, comp);
      } else {
        pc.addTransceiver('video', { direction: 'sendonly' });
      }
      if (activeAudioTrack) {
        pc.addTrack(activeAudioTrack, comp);
      } else {
        pc.addTransceiver('audio', { direction: 'sendrecv' });
      }

      pc.onicecandidate = (ev) => {
        if (ev.candidate) {
          void sendSignal(studentPeerId, 'webrtc_ice', ev.candidate.toJSON() as unknown as Record<string, unknown>);
        }
      };
      pc.ontrack = (ev) => {
        const stStream = ev.streams?.[0] || new MediaStream([ev.track]);
        const audio = document.createElement('audio');
        audio.srcObject = stStream;
        audio.autoplay = true;
        remoteAudioElsRef.current.push(audio);
        void audio.play().catch(() => {});
      };
      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'connected') setRtcState('connected');
        else if (pc.connectionState === 'failed' || pc.connectionState === 'disconnected') setRtcState('warning');
      };

      try {
        setRtcState('connecting');
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        await sendSignal(studentPeerId, 'webrtc_offer', { type: offer.type, sdp: offer.sdp });
      } catch {
        setRtcState('warning');
      }
    },
    [role, sendSignal]
  );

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
        setStudentMicPermitted(allowed);
        if (!allowed && studentMicStreamRef.current) {
          studentMicStreamRef.current.getTracks().forEach((tr) => tr.stop());
          studentMicStreamRef.current = null;
          setStudentMicOn(false);
        }
        return;
      }
      if (sig.signal_type === 'mute_all') {
        setStudentMicPermitted(false);
        if (studentMicStreamRef.current) {
          studentMicStreamRef.current.getTracks().forEach((tr) => tr.stop());
          studentMicStreamRef.current = null;
        }
        setStudentMicOn(false);
        return;
      }
      if (sig.signal_type === 'hand_ack') {
        setHandRaised(false);
        return;
      }
      if (Platform.OS !== 'web') return;

      if (sig.signal_type === 'webrtc_offer' && role === 'student') {
        let pc = pcsRef.current.get(sig.from_peer_id);
        if (!pc) {
          pc = new RTCPeerConnection(RTC_CONFIG);
          pcsRef.current.set(sig.from_peer_id, pc);
          pc.onicecandidate = (ev) => {
            if (ev.candidate) {
              void sendSignal(sig.from_peer_id, 'webrtc_ice', ev.candidate.toJSON() as unknown as Record<string, unknown>);
            }
          };
          pc.ontrack = (ev) => {
            const stream = ev.streams?.[0] || remoteStreamRef.current || new MediaStream();
            if (!ev.streams?.[0]) {
              stream.addTrack(ev.track);
            }
            remoteStreamRef.current = stream;
            setHasRemoteStream(true);
            setRtcState('connected');
            if (videoElRef.current) {
              videoElRef.current.srcObject = stream;
              videoElRef.current.muted = false;
              videoElRef.current.play().catch(() => {
                // Fallback: play muted video + dedicated audio prompt if browser blocks unmuted autoplay
                if (videoElRef.current) {
                  videoElRef.current.muted = true;
                  void videoElRef.current.play().catch(() => {});
                }
                setAudioBlocked(true);
              });
            }
            if (ev.track.kind === 'audio' && remoteAudioStudentElRef.current) {
              remoteAudioStudentElRef.current.srcObject = new MediaStream([ev.track]);
              remoteAudioStudentElRef.current.play().catch(() => setAudioBlocked(true));
            }
          };
          pc.onconnectionstatechange = () => {
            if (pc?.connectionState === 'connected') setRtcState('connected');
            else if (pc?.connectionState === 'failed' || pc?.connectionState === 'disconnected') setRtcState('warning');
          };
        }
        try {
          setRtcState('connecting');
          await pc.setRemoteDescription(new RTCSessionDescription(sig.payload as unknown as RTCSessionDescriptionInit));
          const ans = await pc.createAnswer();
          await pc.setLocalDescription(ans);
          await sendSignal(sig.from_peer_id, 'webrtc_answer', { type: ans.type, sdp: ans.sdp });
        } catch {
          setRtcState('warning');
        }
      } else if (sig.signal_type === 'webrtc_answer' && role === 'teacher') {
        const pc = pcsRef.current.get(sig.from_peer_id);
        if (pc) {
          try {
            await pc.setRemoteDescription(new RTCSessionDescription(sig.payload as unknown as RTCSessionDescriptionInit));
          } catch {
            // ignore stale SDP state
          }
        }
      } else if (sig.signal_type === 'webrtc_ice') {
        const pc = pcsRef.current.get(sig.from_peer_id);
        if (pc && sig.payload) {
          try {
            await pc.addIceCandidate(new RTCIceCandidate(sig.payload as unknown as RTCIceCandidateInit));
          } catch {
            // ignore out-of-order ICE
          }
        }
      }
    },
    [role, sendSignal, stopAllMediaAndPeers, t]
  );

  const applySyncPayload = useCallback(
    async (data: LiveSyncPayload) => {
      selfPeerRef.current = data.self_peer_id;
      setSelfPeerIdState(data.self_peer_id);
      if (data.live_quiz !== undefined) {
        const nextLq = data.live_quiz ?? null;
        setLiveQuiz(nextLq);
        if (role === 'student' && nextLq && nextLq.status === 'active' && nextLq.question_status === 'active') {
          const promptKey = `${nextLq.live_quiz_id}:${nextLq.current_question_index}`;
          if (lastQuizPromptRef.current !== promptKey) {
            lastQuizPromptRef.current = promptKey;
            setRightTab('quiz');
          }
        }
      }
      setSessionInfo(data.session);
      setElapsedSec(data.session.elapsed_seconds);
      setParticipants(data.participants);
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
        setStudentMicPermitted(data.self_mic_permitted);
        setHandRaised(data.self_hand_raised);
        if (data.self_removed) {
          stopAllMediaAndPeers();
          setPhase('removed');
          return;
        }
      }

      if (data.session.status !== 'live') {
        stopAllMediaAndPeers();
        setEndReason(data.session.end_reason || t('Live class session ended.', 'நேரலை வகுப்பு முடிந்தது.'));
        setPhase('ended');
        return;
      }

      // Teacher establishes WebRTC offers to any newly connected online students
      if (role === 'teacher') {
        const activeIds = new Set(data.participants.map((p) => p.peer_id));
        pcsRef.current.forEach((pc, pid) => {
          if (!activeIds.has(pid)) {
            try {
              pc.close();
            } catch {
              // ignore
            }
            pcsRef.current.delete(pid);
          }
        });
        for (const p of data.participants) {
          if (!pcsRef.current.has(p.peer_id)) {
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

  // Student joins once on mount when entering Live Classroom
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
          body: JSON.stringify({ camera_active: cameraOn, mic_active: micOn }),
        });
        if (res.ok) {
          const body = (await res.json()) as LiveSyncPayload;
          setPhase('live');
          await applySyncPayload(body);
        }
      } catch {
        // user can click Start manually
      }
    })();
  }, [apiUrl, applySyncPayload, cameraOn, classId, initialStatus, micOn, role, token]);

  useEffect(() => {
    if (role !== 'teacher' || !token) return;
    const fetchRoster = async () => {
      const r = await fetch(`${apiUrl}/teacher/live/${classId}/roster`, {
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => null);
      if (r && r.ok) setBatchRoster(await r.json());
    };
    void fetchRoster();
    const rt = setInterval(() => void fetchRoster(), 4000);
    return () => clearInterval(rt);
  }, [apiUrl, classId, role, token]);

  // 1.3s polling sync loop while live
  useEffect(() => {
    if (phase !== 'live' || !token) return;
    const poll = async () => {
      if (syncInFlightRef.current) return;
      syncInFlightRef.current = true;
      try {
        const bodyPayload =
          role === 'teacher'
            ? {
                last_signal_id: lastSigRef.current,
                last_chat_id: lastChatRef.current,
                camera_active: cameraOn,
                mic_active: micOn,
                screen_sharing_active: screenOn,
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
          onSessionExpired?.();
          return;
        }
        if (res.ok) {
          const body = (await res.json()) as LiveSyncPayload;
          await applySyncPayload(body);
        }
      } catch {
        // keep alive cleanly across momentary drops
      } finally {
        syncInFlightRef.current = false;
      }
    };
    const timer = setInterval(() => {
      void poll();
    }, 1300);
    return () => clearInterval(timer);
  }, [apiUrl, applySyncPayload, basePath, cameraOn, classId, micOn, onSessionExpired, phase, role, screenOn, token]);

  // Teacher Device Controls: Camera, Microphone, Screen Share
  async function handleToggleTeacherCamera() {
    if (role !== 'teacher' || Platform.OS !== 'web') return;
    setStatusError(null);
    if (cameraOn && localCamStreamRef.current) {
      localCamStreamRef.current.getTracks().forEach((tr) => tr.stop());
      localCamStreamRef.current = null;
      setCameraOn(false);
      rebuildTeacherPreviewAndTracks();
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      localCamStreamRef.current = stream;
      setCamStatus('ready');
      setCameraOn(true);
      rebuildTeacherPreviewAndTracks();
    } catch (err) {
      const name = (err as { name?: string })?.name || '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setCamStatus('denied');
        setStatusError(
          t(
            'Camera permission denied. Allow camera access in your browser bar to stream video.',
            'கேமரா அனுமதி மறுக்கப்பட்டது. உலாவியில் அனுமதி வழங்கவும்.'
          )
        );
      } else {
        setCamStatus('unavailable');
        setStatusError(
          t(
            'No physical camera detected. You can still teach using Microphone or Screen Share.',
            'கேமரா கண்டறியப்படவில்லை. மைக்ரோஃபோன் அல்லது திரைப் பகிர்வு மூலம் வகுப்பு நடத்தலாம்.'
          )
        );
      }
    }
  }

  async function handleToggleTeacherMic() {
    if (role !== 'teacher' || Platform.OS !== 'web') return;
    setStatusError(null);
    if (micOn && localMicStreamRef.current) {
      localMicStreamRef.current.getTracks().forEach((tr) => tr.stop());
      localMicStreamRef.current = null;
      setMicOn(false);
      rebuildTeacherPreviewAndTracks();
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      localMicStreamRef.current = stream;
      setMicStatus('ready');
      setMicOn(true);
      rebuildTeacherPreviewAndTracks();
    } catch (err) {
      const name = (err as { name?: string })?.name || '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setMicStatus('denied');
        setStatusError(t('Microphone permission denied by browser.', 'மைக்ரோஃபோன் அனுமதி மறுக்கப்பட்டது.'));
      } else {
        setMicStatus('unavailable');
        setStatusError(t('No physical microphone device detected.', 'மைக்ரோஃபோன் சாதனம் கண்டறியப்படவில்லை.'));
      }
    }
  }

  async function handleToggleScreenShare() {
    if (role !== 'teacher' || Platform.OS !== 'web') return;
    setStatusError(null);
    if (screenOn && screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach((tr) => tr.stop());
      screenStreamRef.current = null;
      setScreenOn(false);
      rebuildTeacherPreviewAndTracks();
      return;
    }
    if (!screenSupported) {
      setStatusError(
        t(
          'Screen sharing is not supported on this mobile browser. Use a laptop or desktop browser for screen sharing.',
          'இந்த மொபைல் உலாவியில் திரைப் பகிர்வு ஆதரிக்கப்படவில்லை.'
        )
      );
      return;
    }
    try {
      const sStream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
      const vTrack = sStream.getVideoTracks()[0];
      if (vTrack) {
        vTrack.onended = () => {
          screenStreamRef.current = null;
          setScreenOn(false);
          rebuildTeacherPreviewAndTracks();
        };
      }
      screenStreamRef.current = sStream;
      setScreenOn(true);
      rebuildTeacherPreviewAndTracks();
    } catch {
      setStatusError(t('Screen sharing cancelled or unavailable.', 'திரைப் பகிர்வு ரத்து செய்யப்பட்டது.'));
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
        body: JSON.stringify({ camera_active: cameraOn, mic_active: micOn }),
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
      await applySyncPayload(body as LiveSyncPayload);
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

  async function handleStudentLeave() {
    stopAllMediaAndPeers();
    if (role === 'student' && token) {
      await fetch(`${apiUrl}/student/live/${classId}/leave`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => {});
    }
    onExitClassroom(false);
  }

  async function handleStudentToggleMic() {
    if (role !== 'student' || !studentMicPermitted || Platform.OS !== 'web') return;
    if (studentMicOn && studentMicStreamRef.current) {
      studentMicStreamRef.current.getTracks().forEach((tr) => tr.stop());
      studentMicStreamRef.current = null;
      pcsRef.current.forEach((pc) => {
        const audioSender = pc.getSenders().find((s) => s.track?.kind === 'audio');
        if (audioSender) {
          void audioSender.replaceTrack(null).catch(() => {});
        }
      });
      setStudentMicOn(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      studentMicStreamRef.current = stream;
      const track = stream.getAudioTracks()[0];
      pcsRef.current.forEach((pc) => {
        const audioTransceiver = pc
          .getTransceivers()
          .find((tr) => tr.receiver?.track?.kind === 'audio' || tr.sender?.track?.kind === 'audio');
        const audioSender =
          audioTransceiver?.sender || pc.getSenders().find((s) => s.track?.kind === 'audio');
        if (audioSender && track) {
          void audioSender.replaceTrack(track).catch(() => {});
        }
      });
      setStudentMicOn(true);
    } catch {
      setStatusError(t('Microphone access denied on your device.', 'மைக்ரோஃபோன் அனுமதி மறுக்கப்பட்டது.'));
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

  function handleFullscreen() {
    if (Platform.OS === 'web' && stageBoxRef.current) {
      if (document.fullscreenElement) {
        void document.exitFullscreen().catch(() => {});
      } else {
        void stageBoxRef.current.requestFullscreen?.().catch(() => {});
      }
    }
  }

  const raisedHandPeers = participants.filter((p) => p.hand_raised);
  const teacherPhotoUri = buildPhoto(apiUrl, sessionInfo?.teacher_photo_url || teacherPhotoUrl);
  const effectiveCap = sessionInfo?.max_live_capacity ?? Math.min(maxParticipants, 12);

  // CLASS ENDED / REMOVED SCREEN
  if (phase === 'ended' && role === 'student') {
    return (
      <DinoLiveCompletionScreen
        apiUrl={apiUrl}
        token={token}
        classId={classId}
        classTitle={classTitle}
        subject={subject}
        teacherName={sessionInfo?.teacher_name || teacherName}
        endReason={endReason}
        onReturnAcademy={() => onExitClassroom(true)}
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
            : t('Live Class Ended', 'நேரலை வகுப்பு முடிந்தது')}
        </Text>
        <Text style={styles.endedSub}>
          {phase === 'removed'
            ? t('The teacher removed you from this session.', 'ஆசிரியர் உங்களை இந்த அமர்விலிருந்து நீக்கினார்.')
            : endReason || t('Your teacher has ended the live classroom session.', 'உங்கள் ஆசிரியர் நேரலை வகுப்பை முடித்துவிட்டார்.')}
        </Text>
        <Pressable onPress={() => onExitClassroom(true)} style={styles.returnBtn}>
          <Text style={styles.returnBtnText}>
            ← {role === 'teacher' ? t('Return to My Classes', 'என் வகுப்புகளுக்குத் திரும்பு') : t('Return to Dino Academy', 'டைனோ அகாடமிக்குத் திரும்பு')}
          </Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.wrapper}>
      {/* TOP BAR (Teacher Wooden Banner or Student Live Header matching Reference 1 & 2) */}
      {role === 'teacher' ? (
        <>
          <View style={styles.teacherBanner}>
            <Image source={dinoTeacherLaptop} style={styles.bannerMascot} resizeMode="contain" />
            <View style={styles.woodenSign}>
              <Text style={styles.woodenSignTxt}>
                ▶️ {t('Live Classroom', 'நேரலை வகுப்பறை')}
              </Text>
            </View>
            <Pressable
              onPress={() => (phase === 'live' ? setConfirmEndOpen(true) : onExitClassroom(false))}
              style={styles.backChipBtn}
            >
              <Text style={styles.backChipTxt}>← {t('Back', 'திரும்பு')}</Text>
            </Pressable>
          </View>

          {/* Class Summary Header Card */}
          <View style={styles.summaryStrip}>
            <View style={styles.summaryLeft}>
              <View style={styles.subjectIconBox}>
                <Text style={{ fontSize: 22 }}>📖</Text>
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <View style={styles.classBadgePill}>
                    <Text style={styles.classBadgeTxt}>Class {classLevel}</Text>
                  </View>
                  <Text style={styles.summarySubject}>{subject}</Text>
                  {phase === 'live' ? (
                    <View style={styles.liveRedPill}>
                      <Text style={styles.liveRedTxt}>● LIVE • {formatClock(elapsedSec)}</Text>
                    </View>
                  ) : null}
                </View>
                <Text style={styles.summaryMeta} numberOfLines={1}>
                  {t('Lesson', 'பாடம்')}: {chapter || classTitle}
                </Text>
                <Text style={styles.summaryMeta} numberOfLines={1}>
                  {t('Topic', 'தலைப்பு')}: {topic || classTitle}
                </Text>
              </View>
            </View>

            <View style={styles.summaryDates}>
              <Text style={styles.summaryDateRow}>📅 {t('Date', 'தேதி')}: {scheduledDateIst || 'Today'}</Text>
              <Text style={styles.summaryDateRow}>
                🕒 {t('Time', 'நேரம்')}: {startTimeIst || '—'} – {endTimeIst || '—'}
              </Text>
              <Text style={styles.summaryDateRow}>⏳ {t('Duration', 'கால அளவு')}: {durationMinutes}m</Text>
            </View>

            <View style={styles.partPillCard}>
              <Text style={styles.partPillLabel}>👥 {t('Participants', 'பங்கேற்பாளர்கள்')}</Text>
              <Text style={styles.partPillCount}>
                {participants.length} / {effectiveCap}
              </Text>
            </View>
          </View>
        </>
      ) : (
        /* Student Classroom Top Bar matching Reference Image 2 */
        <View style={styles.studentTopBar}>
          <Pressable onPress={() => void handleStudentLeave()} style={styles.backChipBtn}>
            <Text style={styles.backChipTxt}>← {t('Leave Class', 'வகுப்பிலிருந்து வெளியேறு')}</Text>
          </Pressable>
          <Text style={styles.studentBarTitle} numberOfLines={1}>
            {t(`Live Class – Class ${classLevel} ${subject}`, `நேரலை வகுப்பு – வகுப்பு ${classLevel} ${subject}`)}
          </Text>
          <View style={styles.liveRedPill}>
            <Text style={styles.liveRedTxt}>● LIVE</Text>
          </View>
          <Text style={styles.timerTxt}>{formatClock(elapsedSec)}</Text>
        </View>
      )}

      {statusError ? (
        <View style={styles.errBanner}>
          <Text style={styles.errTxt}>⚠️ {statusError}</Text>
          <Pressable onPress={() => setStatusError(null)}>
            <Text style={{ fontWeight: '900', color: '#991B1B' }}>✕</Text>
          </Pressable>
        </View>
      ) : null}

      {/* Teacher Raise-Hand Notification Strip */}
      {role === 'teacher' && phase === 'live' && raisedHandPeers.length > 0 ? (
        <View style={styles.raiseAlertBar}>
          <Text style={styles.raiseAlertTxt}>
            ✋ {raisedHandPeers.map((r) => r.display_name).join(', ')} {t('raised hand!', 'கை உயர்த்தியுள்ளார்!')}
          </Text>
          <Pressable onPress={() => setRightTab('participants')} style={styles.viewRaisedBtn}>
            <Text style={styles.viewRaisedTxt}>{t('Manage Hands', 'நிர்வகி')}</Text>
          </Pressable>
        </View>
      ) : null}

      {/* MAIN RESPONSIVE CLASSROOM STAGE (Desktop: 2-col Left Video + Right Panel; Mobile: Video top + Tabs below) */}
      <View style={[styles.stageSplit, !isDesktop && styles.stageSplitCol]}>
        {/* LEFT VIDEO / SCREEN SHARE PANEL */}
        <View style={[styles.videoCol, isDesktop && styles.videoColDesktop]}>
          <View
            ref={(node) => {
              if (Platform.OS === 'web') stageBoxRef.current = node as unknown as HTMLDivElement;
            }}
            style={[styles.videoViewport, isCompact && styles.videoViewportCompact]}
          >
            {Platform.OS === 'web' && ((role === 'teacher' && (cameraOn || screenOn)) || (role === 'student' && hasRemoteStream)) ? (
              <video
                ref={(el) => {
                  videoElRef.current = el;
                  if (el) {
                    const stream =
                      role === 'teacher'
                        ? screenStreamRef.current?.getVideoTracks()[0]
                          ? new MediaStream([screenStreamRef.current.getVideoTracks()[0]])
                          : localCamStreamRef.current
                        : remoteStreamRef.current;
                    if (stream && el.srcObject !== stream) {
                      el.srcObject = stream;
                      el.play().catch(() => {});
                    }
                  }
                }}
                autoPlay
                playsInline
                muted={role === 'teacher'}
                style={{
                  width: '100%',
                  height: '100%',
                  objectFit: screenOn || sessionInfo?.screen_sharing_active ? 'contain' : 'cover',
                  borderRadius: 16,
                  backgroundColor: '#0F172A',
                }}
              />
            ) : (
              /* Original DinoSpeak Buddy Standby / Ready View */
              <View style={styles.standbyOverlay}>
                <Image source={dinoBuddy} style={styles.standbyMascot} resizeMode="contain" />
                <Text style={styles.standbyTitle}>
                  {role === 'teacher'
                    ? phase === 'live'
                      ? t('Live Audio / Presentation Active', 'நேரலை ஆடியோ / வகுப்பு செயலில் உள்ளது')
                      : t('Ready for Live Class', 'நேரலை வகுப்பிற்குத் தயார்')
                    : sessionInfo?.teacher_online === false
                      ? t('Teacher reconnecting...', 'ஆசிரியர் மீண்டும் இணைகிறார்...')
                      : hasRemoteStream
                        ? t('Teacher Audio Active', 'ஆசிரியர் ஆடியோ செயலில் உள்ளது')
                        : t('Connected to Live Classroom — Waiting for teacher video...', 'வகுப்பில் இணைக்கப்பட்டது — ஆசிரியர் வீடியோவிற்குக் காத்திருக்கிறது...')}
                </Text>
                <Text style={styles.standbySub}>
                  {role === 'teacher' && phase === 'lobby'
                    ? t(
                        'Test your Camera & Microphone below, then click Start Live Class when ready.',
                        'கீழே உள்ள கேமரா மற்றும் மைக்ரோஃபோனைச் சரிபார்த்து வகுப்பைத் தொடங்கவும்.'
                      )
                    : `${subject} • ${chapter || topic || classTitle}`}
                </Text>
              </View>
            )}

            {/* Hidden HTML audio fallback element for student */}
            {Platform.OS === 'web' && role === 'student' ? (
              <audio
                ref={(el) => {
                  remoteAudioStudentElRef.current = el;
                }}
                autoPlay
              />
            ) : null}

            {/* Teacher Overlay Pill on Student Video */}
            {role === 'student' ? (
              <View style={styles.teacherBadgeOverlay}>
                {teacherPhotoUri ? (
                  <Image source={{ uri: teacherPhotoUri }} style={styles.overlayPhoto} />
                ) : null}
                <View>
                  <Text style={styles.overlayTName}>{sessionInfo?.teacher_name || teacherName}</Text>
                  <Text style={styles.overlayTRole}>{subject} Teacher</Text>
                </View>
              </View>
            ) : null}

            {/* WebRTC connection status pill */}
            {phase === 'live' ? (
              <View style={styles.rtcStatusBadge}>
                <Text style={styles.rtcStatusTxt}>
                  {rtcState === 'connected'
                    ? '🟢 WebRTC Live'
                    : rtcState === 'connecting'
                      ? '🟡 Connecting WebRTC...'
                      : '⚪ Room Active'}
                </Text>
              </View>
            ) : null}

            {audioBlocked && role === 'student' ? (
              <Pressable
                onPress={() => {
                  setAudioBlocked(false);
                  if (videoElRef.current) {
                    videoElRef.current.muted = false;
                    void videoElRef.current.play().catch(() => {});
                  }
                  void remoteAudioStudentElRef.current?.play().catch(() => {});
                }}
                style={styles.unmutePromptBtn}
              >
                <Text style={styles.unmutePromptTxt}>🔊 {t('Tap to Hear Teacher Audio', 'ஆசிரியர் குரலைக் கேட்க தட்டவும்')}</Text>
              </Pressable>
            ) : null}
          </View>

          {/* Pre-Start Device Readiness Bar (Section 4) */}
          {role === 'teacher' && phase === 'lobby' ? (
            <View style={styles.readinessBar}>
              <Text style={styles.readinessChip}>
                📷 {t('Camera', 'கேமரா')}: {camStatus === 'ready' ? (cameraOn ? t('Preview ON', 'முன்னோட்டம் இயக்கம்') : t('Ready', 'தயார்')) : camStatus === 'denied' ? t('Denied', 'மறுப்பு') : t('Unavailable', 'இல்லை')}
              </Text>
              <Text style={styles.readinessChip}>
                🎙️ {t('Microphone', 'மைக்')}: {micStatus === 'ready' ? (micOn ? t('ON', 'இயக்கம்') : t('Available', 'கிடைக்கும்')) : micStatus === 'denied' ? t('Denied', 'மறுப்பு') : t('Unavailable', 'இல்லை')}
              </Text>
              <Text style={styles.readinessChip}>
                🖥️ {t('Screen Share', 'திரைப் பகிர்வு')}: {screenSupported ? t('Supported', 'ஆதரிக்கப்படுகிறது') : t('Desktop Only', 'கணினி மட்டும்')}
              </Text>
            </View>
          ) : null}

          {/* BOTTOM CLASSROOM CONTROL BAR */}
          <View style={styles.controlBar}>
            {role === 'teacher' ? (
              <>
                <View style={styles.controlGroup}>
                  <Pressable
                    disabled={!camSupported}
                    onPress={() => void handleToggleTeacherCamera()}
                    style={[styles.ctrlBtn, cameraOn && styles.ctrlBtnActive, !camSupported && styles.ctrlBtnDisabled]}
                  >
                    <Text style={styles.ctrlIcon}>{cameraOn ? '📹' : '📷'}</Text>
                    <Text style={[styles.ctrlLabel, cameraOn && styles.ctrlLabelActive]}>
                      {cameraOn ? t('Cam ON', 'கேமரா ON') : t('Cam OFF', 'கேமரா OFF')}
                    </Text>
                  </Pressable>

                  <Pressable
                    disabled={!camSupported}
                    onPress={() => void handleToggleTeacherMic()}
                    style={[styles.ctrlBtn, micOn && styles.ctrlBtnActive, !camSupported && styles.ctrlBtnDisabled]}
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
                      {screenOn ? t('Stop Share', 'பகிர்வை நிறுத்து') : t('Share Screen', 'திரைப் பகிர்வு')}
                    </Text>
                  </Pressable>

                  {phase === 'live' ? (
                    <Pressable
                      onPress={() => void handleTeacherParticipantAction('all', 'mute_all')}
                      style={styles.ctrlBtn}
                    >
                      <Text style={styles.ctrlIcon}>🔕</Text>
                      <Text style={styles.ctrlLabel}>{t('Mute All', 'அனைத்தும் மௌனம்')}</Text>
                    </Pressable>
                  ) : null}

                  {phase === 'live' ? (
                    <Pressable
                      onPress={() => setRightTab('quiz')}
                      style={[styles.ctrlBtn, (rightTab === 'quiz' || liveQuiz?.status === 'active') && styles.ctrlBtnActive]}
                    >
                      <Text style={styles.ctrlIcon}>🏆</Text>
                      <Text style={[styles.ctrlLabel, rightTab === 'quiz' && styles.ctrlLabelActive]}>
                        {t('Live Quiz', 'வினாடி-வினா')}
                      </Text>
                    </Pressable>
                  ) : null}

                  <Pressable onPress={handleFullscreen} style={styles.ctrlBtn}>
                    <Text style={styles.ctrlIcon}>⛶</Text>
                    <Text style={styles.ctrlLabel}>{t('Fullscreen', 'முழுத்திரை')}</Text>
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
                        ▶ {t('Start Live Class', 'நேரலை வகுப்பைத் தொடங்கு')}
                      </Text>
                    )}
                  </Pressable>
                ) : (
                  <Pressable
                    onPress={() => setConfirmEndOpen(true)}
                    style={styles.endLiveBtn}
                  >
                    <Text style={styles.endLiveTxt}>
                      ⏹ {t('End Live Class', 'வகுப்பை முடி')}
                    </Text>
                  </Pressable>
                )}
              </>
            ) : (
              /* Student Control Bar matching Reference Image 2 */
              <>
                <View style={styles.controlGroup}>
                  <Pressable
                    onPress={() => void handleToggleRaiseHand()}
                    style={[styles.ctrlBtn, handRaised && styles.ctrlBtnWarn]}
                  >
                    <Text style={styles.ctrlIcon}>✋</Text>
                    <Text style={[styles.ctrlLabel, handRaised && { color: '#B45309' }]}>
                      {handRaised ? t('Hand Raised', 'கை உயர்த்தப்பட்டது') : t('Raise Hand', 'கை உயர்த்து')}
                    </Text>
                  </Pressable>

                  <Pressable
                    disabled={!studentMicPermitted}
                    onPress={() => void handleStudentToggleMic()}
                    style={[
                      styles.ctrlBtn,
                      studentMicOn && styles.ctrlBtnActive,
                      !studentMicPermitted && styles.ctrlBtnDisabled,
                    ]}
                  >
                    <Text style={styles.ctrlIcon}>{studentMicOn ? '🎙️' : '🔇'}</Text>
                    <Text style={[styles.ctrlLabel, studentMicOn && styles.ctrlLabelActive]}>
                      {!studentMicPermitted
                        ? t('Mic Locked', 'மைக் பூட்டு')
                        : studentMicOn
                          ? t('Mic ON', 'மைக் ON')
                          : t('Unmute Mic', 'மைக் திற')}
                    </Text>
                  </Pressable>

                  {phase === 'live' ? (
                    <Pressable
                      onPress={() => setRightTab('quiz')}
                      style={[styles.ctrlBtn, (rightTab === 'quiz' || liveQuiz?.status === 'active') && styles.ctrlBtnActive]}
                    >
                      <Text style={styles.ctrlIcon}>🏆</Text>
                      <Text style={[styles.ctrlLabel, rightTab === 'quiz' && styles.ctrlLabelActive]}>
                        {t('Live Quiz', 'வினாடி-வினா')}
                      </Text>
                    </Pressable>
                  ) : null}

                  <Pressable onPress={handleFullscreen} style={styles.ctrlBtn}>
                    <Text style={styles.ctrlIcon}>⛶</Text>
                    <Text style={styles.ctrlLabel}>{t('Fullscreen', 'முழுத்திரை')}</Text>
                  </Pressable>
                </View>

                <Pressable onPress={() => void handleStudentLeave()} style={styles.endLiveBtn}>
                  <Text style={styles.endLiveTxt}>
                    🚪 {t('Leave Class', 'வகுப்பிலிருந்து வெளியேறு')}
                  </Text>
                </Pressable>
              </>
            )}
          </View>
        </View>

        {/* RIGHT PANEL: Chat / Participants / Class Info */}
        <View style={[styles.sidePanel, isDesktop && styles.sidePanelDesktop]}>
          <View style={styles.tabSwitchRow}>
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
                👥 {t('Participants', 'பங்கேற்பாளர்')} ({participants.length})
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setRightTab('quiz')}
              style={[styles.sideTabBtn, rightTab === 'quiz' && styles.sideTabBtnActive]}
            >
              <Text style={[styles.sideTabTxt, rightTab === 'quiz' && styles.sideTabTxtActive]}>
                {liveQuiz?.status === 'active' ? '🔴 🏆 ' : '🏆 '}
                {t('Quiz', 'வினா')}
              </Text>
            </Pressable>
            {role === 'student' ? (
              <Pressable
                onPress={() => setRightTab('info')}
                style={[styles.sideTabBtn, rightTab === 'info' && styles.sideTabBtnActive]}
              >
                <Text style={[styles.sideTabTxt, rightTab === 'info' && styles.sideTabTxtActive]}>
                  ℹ️ {t('Info', 'விவரம்')}
                </Text>
              </Pressable>
            ) : null}
          </View>

          {rightTab === 'chat' ? (
            <View style={styles.chatPanelBody}>
              <ScrollView style={styles.chatListScroll} contentContainerStyle={{ gap: 8, padding: 10 }}>
                {messages.length === 0 ? (
                  <View style={styles.emptyChatBox}>
                    <Text style={{ fontSize: 32 }}>💬</Text>
                    <Text style={styles.emptyChatTitle}>
                      {t('No messages yet', 'இன்னும் செய்திகள் இல்லை')}
                    </Text>
                    <Text style={styles.emptyChatSub}>
                      {phase === 'live'
                        ? t('Messages from teacher and students will appear here.', 'ஆசிரியர் மற்றும் மாணவர் செய்திகள் இங்கே தோன்றும்.')
                        : t('Start the live class to chat with your students.', 'உரையாடலைத் தொடங்க நேரலை வகுப்பைத் தொடங்குங்கள்.')}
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
                  placeholder={t('Type a message...', 'செய்தியைத் தட்டச்சு செய்க...')}
                  placeholderTextColor="#64748B"
                  style={styles.chatInput}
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
            <ScrollView style={styles.chatListScroll} contentContainerStyle={{ gap: 8, padding: 10 }}>
              <View style={styles.partHeaderInfo}>
                <Text style={styles.partHeaderTxt}>
                  👩‍🏫 {sessionInfo?.teacher_name || teacherName} ({t('Host', 'ஆசிரியர்')})
                </Text>
                {role === 'teacher' && batchRoster ? (
                  <Text style={styles.partMeta}>
                    {t('Assigned', 'ஒதுக்கப்பட்டது')}: {batchRoster.total_assigned} •{' '}
                    {t('Connected', 'இணைந்தது')}: {batchRoster.connected_count} •{' '}
                    {t('Joined', 'சேர்ந்தது')}: {batchRoster.joined_count} •{' '}
                    {t('Left', 'வெளியேறியது')}: {batchRoster.left_count} •{' '}
                    {t('Not Joined', 'இணையாதது')}: {batchRoster.not_joined_count}
                  </Text>
                ) : null}
              </View>

              {role === 'teacher' && batchRoster && batchRoster.roster.filter((r) => r.status !== 'connected').length > 0 ? (
                <View style={{ backgroundColor: '#F8FAFC', borderRadius: 10, padding: 8, gap: 4 }}>
                  <Text style={{ fontSize: 11.5, fontWeight: '900', color: '#475569' }}>
                    📋 {t('Assigned Batch Roster Status', 'ஒதுக்கப்பட்ட குழு பட்டியல்')}
                  </Text>
                  {batchRoster.roster
                    .filter((r) => r.status !== 'connected')
                    .map((r) => (
                      <Text key={r.student_id} style={{ fontSize: 11.5, fontWeight: '700', color: '#334155' }}>
                        {r.status === 'left' ? '🟠' : '⚪'} {r.student_name} ({r.student_code}) —{' '}
                        {r.status === 'left'
                          ? `${t('Left', 'வெளியேறியது')} (${r.connected_seconds}s)`
                          : t('Not Yet Joined', 'இன்னும் இணையவில்லை')}
                      </Text>
                    ))}
                </View>
              ) : null}

              {participants.length === 0 ? (
                <View style={styles.emptyChatBox}>
                  <Text style={{ fontSize: 28 }}>👥</Text>
                  <Text style={styles.emptyChatTitle}>
                    {t('No students joined yet', 'இன்னும் மாணவர்கள் சேரவில்லை')}
                  </Text>
                </View>
              ) : (
                participants.map((p) => (
                  <View key={p.peer_id} style={[styles.partRow, p.hand_raised && styles.partRowRaised]}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.partName}>
                        {p.hand_raised ? '✋ ' : '🟢 '}
                        {p.display_name}
                      </Text>
                      <Text style={styles.partMeta}>
                        {t('Joined', 'இணைந்த நேரம்')}:{' '}
                        {new Date(p.joined_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        {p.mic_permitted ? ' • 🎙️ Mic Allowed' : ''}
                      </Text>
                    </View>

                    {role === 'teacher' && phase === 'live' ? (
                      <View style={styles.partActions}>
                        {p.hand_raised ? (
                          <Pressable
                            onPress={() => void handleTeacherParticipantAction(p.peer_id, 'acknowledge_hand')}
                            style={styles.miniAckBtn}
                          >
                            <Text style={styles.miniAckTxt}>✓ {t('Ack', 'ஏற்க')}</Text>
                          </Pressable>
                        ) : null}
                        <Pressable
                          onPress={() =>
                            void handleTeacherParticipantAction(
                              p.peer_id,
                              p.mic_permitted ? 'revoke_mic' : 'allow_mic'
                            )
                          }
                          style={[styles.miniMicBtn, p.mic_permitted && { backgroundColor: '#DCFCE7' }]}
                        >
                          <Text style={styles.miniMicTxt}>{p.mic_permitted ? '🔇' : '🎙️'}</Text>
                        </Pressable>
                        <Pressable
                          onPress={() => setConfirmRemovePeer(p)}
                          style={styles.miniKickBtn}
                        >
                          <Text style={styles.miniKickTxt}>✕</Text>
                        </Pressable>
                      </View>
                    ) : null}
                  </View>
                ))
              )}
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
              onQuizUpdated={(q) => setLiveQuiz(q)}
              onSessionExpired={onSessionExpired}
            />
          ) : (
            /* Class Info Tab for Student */
            <ScrollView style={styles.chatListScroll} contentContainerStyle={{ gap: 8, padding: 12 }}>
              <Text style={styles.infoLine}>🎓 {t('Class:', 'வகுப்பு:')} Class {classLevel}</Text>
              <Text style={styles.infoLine}>📘 {t('Subject:', 'பாடம்:')} {subject}</Text>
              <Text style={styles.infoLine}>🏛️ {t('Board:', 'வாரியம்:')} {board}</Text>
              <Text style={styles.infoLine}>📖 {t('Lesson:', 'பாடம்:')} {chapter || classTitle}</Text>
              <Text style={styles.infoLine}>🎯 {t('Topic:', 'தலைப்பு:')} {topic || '—'}</Text>
              <Text style={styles.infoLine}>👩‍🏫 {t('Teacher:', 'ஆசிரியர்:')} {sessionInfo?.teacher_name || teacherName}</Text>
              <Text style={styles.infoLine}>
                📅 {t('Schedule:', 'நேரம்:')} {scheduledDateIst || 'Today'} {startTimeIst ? `• ${startTimeIst}–${endTimeIst}` : ''}
              </Text>
              <Text style={styles.infoLine}>
                👥 {t('Active / Free P2P Cap:', 'பங்கேற்பாளர் / வரம்பு:')} {participants.length} / {effectiveCap}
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
                'Ending this live classroom will stop camera, microphone, and screen sharing, disconnect all students, and record session completion in the database.',
                'இதை முடித்தால் அனைத்து மாணவர்களும் வெளியேற்றப்பட்டு வகுப்பு நேரம் தரவுத்தளத்தில் சேமிக்கப்படும்.'
              )}
            </Text>
            <View style={styles.modalActions}>
              <Pressable onPress={() => setConfirmEndOpen(false)} style={styles.modalCancelBtn}>
                <Text style={styles.modalCancelTxt}>{t('Keep Teaching', 'தொடரவும்')}</Text>
              </Pressable>
              <Pressable disabled={endingLive} onPress={() => void handleConfirmTeacherEnd()} style={styles.modalDangerBtn}>
                <Text style={styles.modalDangerTxt}>
                  {endingLive ? t('Ending...', 'முடிகிறது...') : t('Yes, End Live Class', 'ஆம், வகுப்பை முடி')}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* CONFIRM REMOVE DISRUPTIVE PARTICIPANT MODAL */}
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
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: 12 },
  teacherBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#DCFCE7',
    borderRadius: 20,
    borderWidth: 2,
    borderColor: '#86EFAC',
    paddingHorizontal: 14,
    paddingVertical: 8,
    gap: 10,
  },
  bannerMascot: { width: 64, height: 64 },
  woodenSign: {
    flex: 1,
    alignItems: 'center',
    backgroundColor: '#FDE68A',
    borderRadius: 14,
    borderWidth: 3,
    borderColor: '#B45309',
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  woodenSignTxt: { fontSize: 18, fontWeight: '900', color: '#451A03', textAlign: 'center' },
  backChipBtn: {
    backgroundColor: '#FFFFFF',
    borderRadius: radii.pill,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  backChipTxt: { fontSize: 12.5, fontWeight: '800', color: '#0F172A' },
  summaryStrip: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: '#BBF7D0',
    padding: 12,
    gap: 12,
  },
  summaryLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1, minWidth: 230 },
  subjectIconBox: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: '#EDE9FE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  classBadgePill: { backgroundColor: '#6366F1', borderRadius: radii.pill, paddingHorizontal: 10, paddingVertical: 2 },
  classBadgeTxt: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '900' },
  summarySubject: { fontSize: 16, fontWeight: '900', color: '#0F172A' },
  summaryMeta: { fontSize: 12.5, fontWeight: '700', color: '#475569' },
  summaryDates: { gap: 2, minWidth: 180 },
  summaryDateRow: { fontSize: 12, fontWeight: '700', color: '#334155' },
  partPillCard: {
    backgroundColor: '#ECFDF5',
    borderWidth: 1.5,
    borderColor: '#86EFAC',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 8,
    alignItems: 'center',
  },
  partPillLabel: { fontSize: 11.5, fontWeight: '800', color: '#15803D' },
  partPillCount: { fontSize: 16, fontWeight: '900', color: '#064E3B' },
  studentTopBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: '#86EFAC',
    paddingHorizontal: 12,
    paddingVertical: 9,
    gap: 10,
  },
  studentBarTitle: { flex: 1, fontSize: 15, fontWeight: '900', color: '#064E3B', minWidth: 160 },
  liveRedPill: { backgroundColor: '#DC2626', borderRadius: radii.pill, paddingHorizontal: 10, paddingVertical: 3 },
  liveRedTxt: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '900' },
  timerTxt: { fontSize: 14, fontWeight: '900', color: '#0F172A' },
  errBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FEF2F2',
    borderWidth: 1.5,
    borderColor: '#FCA5A5',
    borderRadius: 12,
    padding: 10,
  },
  errTxt: { fontSize: 12.5, fontWeight: '800', color: '#991B1B', flex: 1 },
  raiseAlertBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FEF3C7',
    borderWidth: 1.5,
    borderColor: '#F59E0B',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  raiseAlertTxt: { fontSize: 13, fontWeight: '900', color: '#92400E', flex: 1 },
  viewRaisedBtn: { backgroundColor: '#D97706', borderRadius: radii.pill, paddingHorizontal: 12, paddingVertical: 5 },
  viewRaisedTxt: { color: '#FFFFFF', fontSize: 12, fontWeight: '900' },
  stageSplit: { flexDirection: 'row', gap: 14, alignItems: 'stretch' },
  stageSplitCol: { flexDirection: 'column' },
  videoCol: { flex: 1, gap: 10 },
  videoColDesktop: { flex: 2.1 },
  videoViewport: {
    height: 410,
    backgroundColor: '#0F172A',
    borderRadius: 20,
    borderWidth: 2,
    borderColor: '#22C55E',
    overflow: 'hidden',
    position: 'relative',
    justifyContent: 'center',
    alignItems: 'center',
  },
  videoViewportCompact: { height: 240 },
  standbyOverlay: { alignItems: 'center', justifyContent: 'center', padding: 20, gap: 8 },
  standbyMascot: { width: 120, height: 120 },
  standbyTitle: { fontSize: 18, fontWeight: '900', color: '#FFFFFF', textAlign: 'center' },
  standbySub: { fontSize: 13, fontWeight: '600', color: '#CBD5E1', textAlign: 'center', maxWidth: 420 },
  teacherBadgeOverlay: {
    position: 'absolute',
    left: 12,
    bottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(15, 23, 42, 0.78)',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  overlayPhoto: { width: 32, height: 32, borderRadius: 16 },
  overlayTName: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '900' },
  overlayTRole: { color: '#CBD5E1', fontSize: 11, fontWeight: '600' },
  rtcStatusBadge: {
    position: 'absolute',
    right: 12,
    top: 12,
    backgroundColor: 'rgba(15, 23, 42, 0.8)',
    borderRadius: radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  rtcStatusTxt: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '800' },
  unmutePromptBtn: {
    position: 'absolute',
    top: 12,
    left: 12,
    backgroundColor: '#F59E0B',
    borderRadius: radii.pill,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  unmutePromptTxt: { color: '#FFFFFF', fontSize: 12, fontWeight: '900' },
  readinessBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    backgroundColor: '#F0FDF4',
    borderRadius: 12,
    padding: 8,
    borderWidth: 1,
    borderColor: '#BBF7D0',
  },
  readinessChip: { fontSize: 12, fontWeight: '800', color: '#065F46', backgroundColor: '#FFFFFF', paddingHorizontal: 10, paddingVertical: 4, borderRadius: radii.pill },
  controlBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    padding: 10,
    gap: 10,
  },
  controlGroup: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  ctrlBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    paddingHorizontal: 12,
    paddingVertical: 7,
    minWidth: 74,
  },
  ctrlBtnActive: { backgroundColor: '#DCFCE7', borderColor: '#16A34A' },
  ctrlBtnWarn: { backgroundColor: '#FEF3C7', borderColor: '#F59E0B' },
  ctrlBtnDisabled: { opacity: 0.45 },
  ctrlIcon: { fontSize: 16 },
  ctrlLabel: { fontSize: 11, fontWeight: '800', color: '#334155', marginTop: 2 },
  ctrlLabelActive: { color: '#15803D' },
  startLiveBtn: {
    backgroundColor: '#16A34A',
    borderRadius: radii.pill,
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  startLiveTxt: { color: '#FFFFFF', fontSize: 14, fontWeight: '900' },
  endLiveBtn: {
    backgroundColor: '#DC2626',
    borderRadius: radii.pill,
    paddingHorizontal: 18,
    paddingVertical: 11,
  },
  endLiveTxt: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '900' },
  sidePanel: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    minHeight: 360,
    maxHeight: 500,
    overflow: 'hidden',
  },
  sidePanelDesktop: { flex: 1, maxWidth: 370 },
  tabSwitchRow: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    padding: 5,
    gap: 5,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  sideTabBtn: { flex: 1, alignItems: 'center', borderRadius: 12, paddingVertical: 8 },
  sideTabBtnActive: { backgroundColor: '#16A34A' },
  sideTabTxt: { fontSize: 12, fontWeight: '800', color: '#334155' },
  sideTabTxtActive: { color: '#FFFFFF' },
  chatPanelBody: { flex: 1 },
  chatListScroll: { flex: 1 },
  emptyChatBox: { alignItems: 'center', paddingVertical: 32, paddingHorizontal: 16, gap: 6 },
  emptyChatTitle: { fontSize: 14.5, fontWeight: '900', color: '#0F172A' },
  emptyChatSub: { fontSize: 12, fontWeight: '600', color: '#64748B', textAlign: 'center' },
  chatBubble: { borderRadius: 14, padding: 9, borderWidth: 1 },
  chatBubbleTeacher: { backgroundColor: '#ECFDF5', borderColor: '#86EFAC' },
  chatBubbleStudent: { backgroundColor: '#F8FAFC', borderColor: '#E2E8F0' },
  chatBubblePinned: { borderColor: '#F59E0B', borderWidth: 2 },
  chatHeadRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 3 },
  chatSender: { fontSize: 11.5, fontWeight: '900', color: '#064E3B' },
  chatTime: { fontSize: 10.5, fontWeight: '600', color: '#64748B' },
  chatBodyTxt: { fontSize: 13, fontWeight: '600', color: '#0F172A' },
  chatModRow: { flexDirection: 'row', gap: 12, marginTop: 4 },
  modLink: { fontSize: 11, fontWeight: '800', color: '#15803D' },
  chatComposer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 8,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
  },
  chatInput: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    borderRadius: radii.pill,
    paddingHorizontal: 12,
    paddingVertical: 7,
    fontSize: 13,
    color: '#0F172A',
  },
  sendBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#16A34A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnTxt: { color: '#FFFFFF', fontSize: 15, fontWeight: '900' },
  partHeaderInfo: { backgroundColor: '#F0FDF4', borderRadius: 12, padding: 9, borderWidth: 1, borderColor: '#BBF7D0' },
  partHeaderTxt: { fontSize: 12.5, fontWeight: '900', color: '#065F46' },
  partRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 9,
  },
  partRowRaised: { backgroundColor: '#FEF3C7', borderColor: '#F59E0B' },
  partName: { fontSize: 13, fontWeight: '900', color: '#0F172A' },
  partMeta: { fontSize: 11, fontWeight: '600', color: '#64748B' },
  partActions: { flexDirection: 'row', gap: 5 },
  miniAckBtn: { backgroundColor: '#F59E0B', borderRadius: 8, paddingHorizontal: 7, paddingVertical: 4 },
  miniAckTxt: { color: '#FFFFFF', fontSize: 11, fontWeight: '900' },
  miniMicBtn: { backgroundColor: '#E2E8F0', borderRadius: 8, paddingHorizontal: 7, paddingVertical: 4 },
  miniMicTxt: { fontSize: 12 },
  miniKickBtn: { backgroundColor: '#FEE2E2', borderRadius: 8, paddingHorizontal: 7, paddingVertical: 4 },
  miniKickTxt: { color: '#DC2626', fontSize: 12, fontWeight: '900' },
  infoLine: { fontSize: 13.5, fontWeight: '700', color: '#334155' },
  endedCard: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    borderWidth: 2,
    borderColor: '#86EFAC',
    padding: 28,
    gap: 12,
  },
  endedMascot: { width: 130, height: 130 },
  endedTitle: { fontSize: 22, fontWeight: '900', color: '#064E3B', textAlign: 'center' },
  endedSub: { fontSize: 14, fontWeight: '600', color: '#475569', textAlign: 'center', maxWidth: 420 },
  returnBtn: { backgroundColor: '#16A34A', borderRadius: radii.pill, paddingHorizontal: 22, paddingVertical: 12, marginTop: 6 },
  returnBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '900' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.55)', alignItems: 'center', justifyContent: 'center', padding: 18 },
  modalCard: { width: '100%', maxWidth: 440, backgroundColor: '#FFFFFF', borderRadius: 22, borderWidth: 2, borderColor: '#FCA5A5', padding: 20, gap: 10 },
  modalTitle: { fontSize: 18, fontWeight: '900', color: '#0F172A' },
  modalSub: { fontSize: 13.5, fontWeight: '600', color: '#475569' },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 6 },
  modalCancelBtn: { backgroundColor: '#F1F5F9', borderRadius: radii.pill, paddingHorizontal: 16, paddingVertical: 10 },
  modalCancelTxt: { fontSize: 13, fontWeight: '800', color: '#334155' },
  modalDangerBtn: { backgroundColor: '#DC2626', borderRadius: radii.pill, paddingHorizontal: 18, paddingVertical: 10 },
  modalDangerTxt: { fontSize: 13, fontWeight: '900', color: '#FFFFFF' },
});
