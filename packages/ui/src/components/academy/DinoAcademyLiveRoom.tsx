import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLanguage } from '../../theme/LanguageContext';
import { openSafeMicrophoneStream } from '../../utils/speechSupport';

export interface LiveRoomStudentEntry {
  peer_id: string;
  user_id: number;
  name: string;
  hand_raised: boolean;
  mic_permitted: boolean;
}

export interface LiveStroke {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  color: string;
  width: number;
}

export interface DinoAcademyLiveRoomProps {
  apiUrl: string;
  classId: number;
  classTitle: string;
  teacherName: string;
  token: string;
  role: 'teacher' | 'student';
  classStatus: string;
  onStatusChanged?: (newStatus: string) => void;
  onParticipantCountChanged?: (count: number) => void;
  onDoubtsRefresh?: () => void;
  onLeaveClass?: () => void;
}

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
};

export function DinoAcademyLiveRoom({
  apiUrl,
  classId,
  classTitle,
  teacherName,
  token,
  role,
  classStatus,
  onStatusChanged,
  onParticipantCountChanged,
  onDoubtsRefresh,
  onLeaveClass,
}: DinoAcademyLiveRoomProps) {
  const { mode: lang } = useLanguage();

  const [wsConnected, setWsConnected] = useState(false);
  const [liveStatus, setLiveStatus] = useState(classStatus);
  const [teacherOnline, setTeacherOnline] = useState(role === 'teacher');
  const [teacherPeerId, setTeacherPeerId] = useState<string | null>(null);
  const [participantCount, setParticipantCount] = useState(0);
  const [studentsList, setStudentsList] = useState<LiveRoomStudentEntry[]>([]);

  // Media / UI states
  const [cameraActive, setCameraActive] = useState(false);
  const [screenSharing, setScreenSharing] = useState(false);
  const [audioOnlyActive, setAudioOnlyActive] = useState(false);
  const [micMuted, setMicMuted] = useState(role === 'student');
  const [studentMicPermitted, setStudentMicPermitted] = useState(false);
  const [handRaised, setHandRaised] = useState(false);
  const [hasRemoteVideo, setHasRemoteVideo] = useState(false);
  const [viewMode, setViewMode] = useState<'video' | 'whiteboard'>('video');
  const [penColor, setPenColor] = useState('#1E40AF');
  const [mediaNotice, setMediaNotice] = useState<string | null>(null);
  const [rtcState, setRtcState] = useState<'idle' | 'connecting' | 'connected'>('idle');

  const wsRef = useRef<WebSocket | null>(null);
  const pcsRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteStreamRef = useRef<MediaStream | null>(null);
  const studentMicStreamRef = useRef<MediaStream | null>(null);
  const videoElemRef = useRef<HTMLVideoElement | null>(null);
  const remoteAudioElsRef = useRef<HTMLAudioElement[]>([]);
  const stageContainerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const strokesRef = useRef<LiveStroke[]>([]);
  const drawingRef = useRef<{ active: boolean; x: number; y: number }>({ active: false, x: 0, y: 0 });
  const teacherPeerIdRef = useRef<string | null>(null);
  const studentsListRef = useRef<LiveRoomStudentEntry[]>([]);
  const callbacksRef = useRef({
    onStatusChanged,
    onParticipantCountChanged,
    onDoubtsRefresh,
  });

  useEffect(() => {
    callbacksRef.current = { onStatusChanged, onParticipantCountChanged, onDoubtsRefresh };
  }, [onStatusChanged, onParticipantCountChanged, onDoubtsRefresh]);

  useEffect(() => {
    studentsListRef.current = studentsList;
  }, [studentsList]);

  useEffect(() => {
    setLiveStatus(classStatus);
  }, [classStatus]);

  useEffect(() => {
    teacherPeerIdRef.current = teacherPeerId;
  }, [teacherPeerId]);

  useEffect(() => {
    if (liveStatus === 'live' && videoElemRef.current) {
      const stream = role === 'teacher' ? localStreamRef.current : remoteStreamRef.current;
      if (stream && videoElemRef.current.srcObject !== stream) {
        videoElemRef.current.srcObject = stream;
        videoElemRef.current.play().catch(() => {});
      }
    }
  }, [liveStatus, hasRemoteVideo, cameraActive, screenSharing, role]);

  const drawStrokeOnCanvas = useCallback((st: LiveStroke) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.strokeStyle = st.color || '#1E40AF';
    ctx.lineWidth = st.width || 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(st.x0 * canvas.width, st.y0 * canvas.height);
    ctx.lineTo(st.x1 * canvas.width, st.y1 * canvas.height);
    ctx.stroke();
  }, []);

  const redrawAllStrokes = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    strokesRef.current.forEach(drawStrokeOnCanvas);
  }, [drawStrokeOnCanvas]);

  useEffect(() => {
    if (viewMode === 'whiteboard') {
      setTimeout(redrawAllStrokes, 40);
    }
  }, [viewMode, redrawAllStrokes]);

  const sendWs = useCallback((payload: Record<string, unknown>) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
    }
  }, []);

  const createOfferForStudent = useCallback(
    async (studentPeerId: string) => {
      if (role !== 'teacher') return;
      const existing = pcsRef.current.get(studentPeerId);
      if (existing) {
        try {
          existing.close();
        } catch {
          // ignore
        }
      }
      const pc = new RTCPeerConnection(RTC_CONFIG);
      pcsRef.current.set(studentPeerId, pc);

      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((track) => {
          pc.addTrack(track, localStreamRef.current as MediaStream);
        });
      }

      pc.onicecandidate = (ev) => {
        if (ev.candidate) {
          sendWs({ type: 'webrtc_ice', target_peer_id: studentPeerId, payload: ev.candidate });
        }
      };
      pc.ontrack = (ev) => {
        // Teacher receives optional permitted student audio
        if (Platform.OS === 'web') {
          const stream = ev.streams && ev.streams[0] ? ev.streams[0] : new MediaStream([ev.track]);
          const audio = document.createElement('audio');
          audio.srcObject = stream;
          audio.autoplay = true;
          remoteAudioElsRef.current.push(audio);
          void audio.play().catch(() => {});
        }
      };
      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'connected') setRtcState('connected');
      };

      try {
        setRtcState('connecting');
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        sendWs({ type: 'webrtc_offer', target_peer_id: studentPeerId, payload: offer });
      } catch {
        setMediaNotice('WebRTC offer setup encountered a network warning.');
      }
    },
    [role, sendWs],
  );

  // Clean up media & RTCPeerConnections
  const cleanupConnections = useCallback(() => {
    pcsRef.current.forEach((pc) => {
      try {
        pc.close();
      } catch {
        // ignore
      }
    });
    pcsRef.current.clear();
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
    if (studentMicStreamRef.current) {
      studentMicStreamRef.current.getTracks().forEach((t) => t.stop());
      studentMicStreamRef.current = null;
    }
    remoteAudioElsRef.current.forEach((el) => {
      try {
        el.pause();
        el.srcObject = null;
      } catch {
        // ignore
      }
    });
    remoteAudioElsRef.current = [];
  }, []);

  useEffect(() => {
    if (Platform.OS !== 'web' || !token || !classId) return;
    const wsUrl = `${apiUrl.replace(/^http/i, 'ws').replace(/\/+$/, '')}/academy/ws/live/${classId}?token=${encodeURIComponent(token)}`;
    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => {
      setWsConnected(true);
    };

    ws.onmessage = async (event) => {
      try {
        const msg = JSON.parse(event.data);
        if (msg.type === 'room_state' || msg.type === 'participants_updated') {
          const pCount = Number(msg.participant_count ?? 0);
          setParticipantCount(pCount);
          callbacksRef.current.onParticipantCountChanged?.(pCount);
          setTeacherOnline(Boolean(msg.teacher_online));
          if (msg.teacher_peer_id) setTeacherPeerId(msg.teacher_peer_id);
          if (Array.isArray(msg.students)) {
            studentsListRef.current = msg.students;
            setStudentsList(msg.students);
            if (msg.type === 'room_state' && role === 'teacher' && localStreamRef.current) {
              for (const st of msg.students as LiveRoomStudentEntry[]) {
                if (!pcsRef.current.has(st.peer_id)) {
                  await createOfferForStudent(st.peer_id);
                }
              }
            }
          }
          if (Array.isArray(msg.whiteboard_strokes)) {
            strokesRef.current = msg.whiteboard_strokes;
            redrawAllStrokes();
          }
        } else if (msg.type === 'class_status') {
          if (msg.status) {
            setLiveStatus(msg.status);
            callbacksRef.current.onStatusChanged?.(msg.status);
          }
        } else if (msg.type === 'peer_joined' && role === 'teacher' && msg.peer_id) {
          if (localStreamRef.current) {
            await createOfferForStudent(msg.peer_id);
          }
        } else if (msg.type === 'peer_left' && msg.peer_id) {
          const pc = pcsRef.current.get(msg.peer_id);
          if (pc) {
            try {
              pc.close();
            } catch {
              // ignore
            }
            pcsRef.current.delete(msg.peer_id);
          }
          if (role === 'student' && msg.peer_id === teacherPeerIdRef.current) {
            remoteStreamRef.current = null;
            setHasRemoteVideo(false);
            setRtcState('idle');
          }
        } else if (msg.type === 'webrtc_offer' && msg.from_peer_id && (msg.sdp || msg.payload)) {
          const offerSdp = msg.sdp || msg.payload;
          if (role === 'student') {
            setTeacherPeerId(msg.from_peer_id);
          }
          let pc = pcsRef.current.get(msg.from_peer_id);
          if (!pc) {
            pc = new RTCPeerConnection(RTC_CONFIG);
            pcsRef.current.set(msg.from_peer_id, pc);
            pc.onicecandidate = (ev) => {
              if (ev.candidate) {
                sendWs({ type: 'webrtc_ice', target_peer_id: msg.from_peer_id, payload: ev.candidate });
              }
            };
            pc.ontrack = (ev) => {
              if (role === 'teacher') {
                if (Platform.OS === 'web') {
                  const stream = ev.streams && ev.streams[0] ? ev.streams[0] : new MediaStream([ev.track]);
                  const audio = document.createElement('audio');
                  audio.srcObject = stream;
                  audio.autoplay = true;
                  remoteAudioElsRef.current.push(audio);
                  void audio.play().catch(() => {});
                }
                setRtcState('connected');
                return;
              }
              let stream = ev.streams && ev.streams[0] ? ev.streams[0] : remoteStreamRef.current;
              if (!stream) {
                stream = new MediaStream();
              }
              if (!ev.streams || !ev.streams[0]) {
                stream.addTrack(ev.track);
              }
              remoteStreamRef.current = stream;
              setHasRemoteVideo(true);
              setRtcState('connected');
              if (videoElemRef.current) {
                videoElemRef.current.srcObject = stream;
                videoElemRef.current.play().catch(() => {});
              }
            };
            pc.onconnectionstatechange = () => {
              if (pc?.connectionState === 'connected') setRtcState('connected');
            };
          }
          setRtcState('connecting');
          await pc.setRemoteDescription(new RTCSessionDescription(offerSdp));
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          sendWs({ type: 'webrtc_answer', target_peer_id: msg.from_peer_id, payload: answer });
        } else if (msg.type === 'webrtc_answer' && msg.from_peer_id && (msg.sdp || msg.payload)) {
          const answerSdp = msg.sdp || msg.payload;
          const pc = pcsRef.current.get(msg.from_peer_id);
          if (pc) {
            await pc.setRemoteDescription(new RTCSessionDescription(answerSdp));
          }
        } else if (msg.type === 'webrtc_ice' && msg.from_peer_id && (msg.candidate || msg.payload)) {
          const iceCand = msg.candidate || msg.payload;
          const pc = pcsRef.current.get(msg.from_peer_id);
          if (pc) {
            try {
              await pc.addIceCandidate(new RTCIceCandidate(iceCand));
            } catch {
              // ignore late ICE candidate
            }
          }
        } else if (msg.type === 'wb_stroke' && msg.stroke) {
          strokesRef.current.push(msg.stroke);
          drawStrokeOnCanvas(msg.stroke);
        } else if (msg.type === 'wb_clear') {
          strokesRef.current = [];
          redrawAllStrokes();
        } else if (msg.type === 'mic_permission') {
          const permitted = Boolean(msg.allowed ?? msg.permitted);
          setStudentMicPermitted(permitted);
          if (!permitted && studentMicStreamRef.current) {
            studentMicStreamRef.current.getTracks().forEach((t) => t.stop());
            studentMicStreamRef.current = null;
            setMicMuted(true);
          }
        } else if (msg.type === 'doubts_refresh') {
          callbacksRef.current.onDoubtsRefresh?.();
        }
      } catch {
        // malformed signaling message ignored
      }
    };

    ws.onclose = () => {
      setWsConnected(false);
    };

    return () => {
      try {
        ws.close();
      } catch {
        // ignore
      }
      wsRef.current = null;
      cleanupConnections();
    };
  }, [
    apiUrl,
    classId,
    token,
    role,
    createOfferForStudent,
    cleanupConnections,
    drawStrokeOnCanvas,
    redrawAllStrokes,
    sendWs,
  ]);

  const startTeacherMedia = async (mode: 'camera' | 'screen' | 'audio') => {
    if (Platform.OS !== 'web' || role !== 'teacher') return;
    setMediaNotice(null);
    try {
      let stream: MediaStream;
      if (mode === 'screen' && navigator.mediaDevices?.getDisplayMedia) {
        stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
        setScreenSharing(true);
        setCameraActive(false);
        setAudioOnlyActive(false);
      } else if (mode === 'audio') {
        const micOpen = await openSafeMicrophoneStream();
        if (!micOpen.ok) {
          setMediaNotice(micOpen.message);
          return;
        }
        stream = micOpen.stream;
        setAudioOnlyActive(true);
        setCameraActive(false);
        setScreenSharing(false);
      } else {
        try {
          stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
          setCameraActive(true);
          setScreenSharing(false);
          setAudioOnlyActive(false);
        } catch {
          // Graceful audio-only fallback when camera is unavailable or blocked
          const micOpen = await openSafeMicrophoneStream();
          if (!micOpen.ok) {
            setMediaNotice(micOpen.message);
            return;
          }
          stream = micOpen.stream;
          setAudioOnlyActive(true);
          setCameraActive(false);
          setScreenSharing(false);
          setMediaNotice('Camera unavailable — streaming Teacher Microphone audio cleanly!');
        }
      }
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((t) => t.stop());
      }
      localStreamRef.current = stream;
      setMicMuted(false);
      if (videoElemRef.current) {
        videoElemRef.current.srcObject = stream.getVideoTracks().length > 0 ? stream : null;
        if (stream.getVideoTracks().length > 0) {
          videoElemRef.current.play().catch(() => {});
        }
      }
      for (const st of studentsListRef.current) {
        await createOfferForStudent(st.peer_id);
      }
    } catch {
      setMediaNotice('Camera/Microphone permission was blocked or unavailable. You can still teach via the shared Whiteboard!');
    }
  };

  const stopTeacherMedia = () => {
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
    if (videoElemRef.current) {
      videoElemRef.current.srcObject = null;
    }
    setCameraActive(false);
    setScreenSharing(false);
    setAudioOnlyActive(false);
  };

  const toggleTeacherMic = () => {
    if (!localStreamRef.current) return;
    const nextMuted = !micMuted;
    localStreamRef.current.getAudioTracks().forEach((t) => {
      t.enabled = !nextMuted;
    });
    setMicMuted(nextMuted);
  };

  const toggleStudentMic = async () => {
    if (role !== 'student' || !studentMicPermitted || Platform.OS !== 'web') return;
    setMediaNotice(null);
    if (!micMuted && studentMicStreamRef.current) {
      studentMicStreamRef.current.getAudioTracks().forEach((t) => {
        t.enabled = false;
      });
      setMicMuted(true);
      return;
    }
    try {
      if (!studentMicStreamRef.current) {
        const micOpen = await openSafeMicrophoneStream();
        if (!micOpen.ok) {
          setMediaNotice(micOpen.message);
          return;
        }
        const micStream = micOpen.stream;
        studentMicStreamRef.current = micStream;
        const targetTeacherId = teacherPeerIdRef.current;
        if (targetTeacherId) {
          let pc = pcsRef.current.get(targetTeacherId);
          if (!pc) {
            pc = new RTCPeerConnection(RTC_CONFIG);
            pcsRef.current.set(targetTeacherId, pc);
            pc.onicecandidate = (ev) => {
              if (ev.candidate) {
                sendWs({ type: 'webrtc_ice', target_peer_id: targetTeacherId, payload: ev.candidate });
              }
            };
          }
          micStream.getAudioTracks().forEach((t) => {
            if (!pc!.getSenders().some((s) => s.track === t)) {
              pc!.addTrack(t, micStream);
            }
          });
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          sendWs({ type: 'webrtc_offer', target_peer_id: targetTeacherId, payload: offer });
        }
      } else {
        studentMicStreamRef.current.getAudioTracks().forEach((t) => {
          t.enabled = true;
        });
      }
      setMicMuted(false);
    } catch {
      setMediaNotice('Microphone access denied or unavailable. Check browser permissions and retry.');
    }
  };

  const handleToggleRaiseHand = () => {
    const next = !handRaised;
    setHandRaised(next);
    sendWs({ type: 'raise_hand', raised: next });
  };

  const handleCanvasPointer = (ev: React.PointerEvent<HTMLCanvasElement>, kind: 'down' | 'move' | 'up') => {
    if (role !== 'teacher') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const nx = Math.max(0, Math.min(1, (ev.clientX - rect.left) / Math.max(1, rect.width)));
    const ny = Math.max(0, Math.min(1, (ev.clientY - rect.top) / Math.max(1, rect.height)));
    if (kind === 'down') {
      drawingRef.current = { active: true, x: nx, y: ny };
    } else if (kind === 'move' && drawingRef.current.active) {
      const stroke: LiveStroke = {
        x0: drawingRef.current.x,
        y0: drawingRef.current.y,
        x1: nx,
        y1: ny,
        color: penColor,
        width: 3,
      };
      drawingRef.current = { active: true, x: nx, y: ny };
      strokesRef.current.push(stroke);
      drawStrokeOnCanvas(stroke);
      sendWs({ type: 'wb_stroke', stroke });
    } else if (kind === 'up') {
      drawingRef.current.active = false;
    }
  };

  const handleFullscreen = () => {
    if (Platform.OS !== 'web') return;
    const el = stageContainerRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else if (el.requestFullscreen) {
      el.requestFullscreen().catch(() => {});
    }
  };

  const waitingForTeacherStart = role === 'student' && liveStatus !== 'live';

  if (waitingForTeacherStart) {
    return (
      <View style={styles.waitingCard}>
        <View style={styles.waitingBadge}>
          <Text style={styles.waitingBadgeTxt}>
            ⏳ {lang === 'ta' ? 'வகுப்பு காத்திருப்பு அறை' : 'Live Classroom Waiting Room'}
          </Text>
        </View>
        <Text style={styles.waitingTitle}>{classTitle}</Text>
        <Text style={styles.waitingSub}>
          👨‍🏫 {teacherName} •{' '}
          {liveStatus === 'completed'
            ? (lang === 'ta' ? 'இந்த நேரலை வகுப்பு முடிந்துவிட்டது.' : 'This live session has ended.')
            : liveStatus === 'cancelled'
            ? (lang === 'ta' ? 'இந்த வகுப்பு ரத்து செய்யப்பட்டது.' : 'This session was cancelled (XP refunded).')
            : (lang === 'ta'
                ? 'ஆசிரியர் வகுப்பைத் தொடங்கும் வரை காத்திருக்கவும். தானாக இணையும்!'
                : 'Waiting for your teacher to start the live stream. You will enter automatically as soon as they go live!')}
        </Text>
        <View style={styles.waitPillRow}>
          <View style={styles.waitPill}>
            <Text style={styles.waitPillTxt}>
              {wsConnected ? '🟢 Connected to Classroom' : '🟡 Connecting...'}
            </Text>
          </View>
          <View style={styles.waitPill}>
            <Text style={styles.waitPillTxt}>👥 {participantCount} waiting</Text>
          </View>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.roomWrap}>
      {/* Main Video / Shared Whiteboard Stage */}
      <div
        ref={stageContainerRef}
        style={{
          position: 'relative',
          width: '100%',
          backgroundColor: '#0F172A',
          borderRadius: 16,
          overflow: 'hidden',
          border: '2px solid #22C55E',
        }}
      >
        {/* Top Overlay Badges */}
        <View style={styles.stageTopBar}>
          <View style={styles.liveChip}>
            <View style={styles.liveDot} />
            <Text style={styles.liveChipTxt}>LIVE</Text>
          </View>
          <View style={styles.countChip}>
            <Text style={styles.countChipTxt}>👁 {participantCount}</Text>
          </View>
          <View style={[styles.countChip, { backgroundColor: 'rgba(22,163,74,0.85)' }]}>
            <Text style={styles.countChipTxt}>
              {rtcState === 'connected'
                ? '🎥 WebRTC Live'
                : teacherOnline
                ? '🟢 Teacher Online'
                : '🟠 Waiting Teacher Video'}
            </Text>
          </View>

          <View style={{ flex: 1 }} />

          <Pressable
            onPress={() => setViewMode((v) => (v === 'video' ? 'whiteboard' : 'video'))}
            style={styles.boardSwitchBtn}
          >
            <Text style={styles.boardSwitchTxt}>
              {viewMode === 'video'
                ? (lang === 'ta' ? '🖍️ வெண்பலகை' : '🖍️ Whiteboard')
                : (lang === 'ta' ? '🎥 வீடியோ காட்சி' : '🎥 Teacher Video')}
            </Text>
          </Pressable>
        </View>

        {/* Live Video Stream Element */}
        <div
          style={{
            display: viewMode === 'video' ? 'flex' : 'none',
            width: '100%',
            aspectRatio: '16 / 9',
            minHeight: 260,
            maxHeight: 440,
            alignItems: 'center',
            justifyContent: 'center',
            background: 'linear-gradient(135deg, #1E293B 0%, #0F172A 100%)',
            position: 'relative',
          }}
        >
          <video
            ref={videoElemRef}
            autoPlay
            playsInline
            muted={role === 'teacher'}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'contain',
              display: cameraActive || screenSharing || hasRemoteVideo ? 'block' : 'none',
            }}
          />
          {!cameraActive && !screenSharing && !hasRemoteVideo ? (
            <View style={styles.noCamOverlay}>
              <Text style={{ fontSize: 34 }}>{audioOnlyActive ? '🎙️' : '🎓'}</Text>
              <Text style={styles.noCamTitle}>
                {role === 'teacher'
                  ? audioOnlyActive
                    ? (micMuted
                        ? 'Teacher Microphone is Muted — Click "Unmute Mic" below'
                        : 'Teacher Microphone is Live — Streaming Voice to Students!')
                    : 'Click "Start Mic", "Start Camera", or "Share Screen" below to stream live to students'
                  : teacherOnline
                  ? `${teacherName} is connected — waiting for camera/screen stream or check Whiteboard`
                  : 'Waiting for teacher stream...'}
              </Text>
            </View>
          ) : null}
        </div>

        {/* Shared Interactive Whiteboard */}
        <div
          style={{
            display: viewMode === 'whiteboard' ? 'block' : 'none',
            width: '100%',
            aspectRatio: '16 / 9',
            minHeight: 260,
            maxHeight: 440,
            backgroundColor: '#FFFBEB',
            position: 'relative',
          }}
        >
          <canvas
            ref={canvasRef}
            width={960}
            height={540}
            onPointerDown={(e) => handleCanvasPointer(e, 'down')}
            onPointerMove={(e) => handleCanvasPointer(e, 'move')}
            onPointerUp={(e) => handleCanvasPointer(e, 'up')}
            style={{
              width: '100%',
              height: '100%',
              cursor: role === 'teacher' ? 'crosshair' : 'default',
              touchAction: 'none',
            }}
          />
          {role === 'teacher' ? (
            <View style={styles.wbTools}>
              {['#1E40AF', '#DC2626', '#15803D', '#7C3AED', '#0F172A'].map((col) => (
                <Pressable
                  key={col}
                  onPress={() => setPenColor(col)}
                  style={[
                    styles.penDot,
                    { backgroundColor: col, borderWidth: penColor === col ? 3 : 1, borderColor: '#FFFFFF' },
                  ]}
                />
              ))}
              <Pressable
                onPress={() => {
                  strokesRef.current = [];
                  redrawAllStrokes();
                  sendWs({ type: 'wb_clear' });
                }}
                style={styles.wbClearBtn}
              >
                <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '900' }}>Clear</Text>
              </Pressable>
            </View>
          ) : null}
        </div>

        {/* Bottom Classroom Control Bar */}
        <View style={styles.controlBar}>
          {role === 'teacher' ? (
            <>
              <Pressable
                onPress={() => (audioOnlyActive ? stopTeacherMedia() : startTeacherMedia('audio'))}
                style={[styles.ctrlBtn, audioOnlyActive && styles.ctrlBtnActive]}
              >
                <Text style={styles.ctrlBtnTxt}>{audioOnlyActive ? '🎙️ Stop Mic' : '🎤 Start Mic'}</Text>
              </Pressable>
              <Pressable
                onPress={() => (cameraActive ? stopTeacherMedia() : startTeacherMedia('camera'))}
                style={[styles.ctrlBtn, cameraActive && styles.ctrlBtnActive]}
              >
                <Text style={styles.ctrlBtnTxt}>{cameraActive ? '📷 Stop Camera' : '📷 Start Camera'}</Text>
              </Pressable>
              <Pressable
                onPress={() => (screenSharing ? stopTeacherMedia() : startTeacherMedia('screen'))}
                style={[styles.ctrlBtn, screenSharing && styles.ctrlBtnActive]}
              >
                <Text style={styles.ctrlBtnTxt}>{screenSharing ? '🖥️ Stop Share' : '🖥️ Share Screen'}</Text>
              </Pressable>
              {localStreamRef.current ? (
                <Pressable onPress={toggleTeacherMic} style={styles.ctrlBtn}>
                  <Text style={styles.ctrlBtnTxt}>{micMuted ? '🔇 Unmute Mic' : '🎤 Mute Mic'}</Text>
                </Pressable>
              ) : null}
            </>
          ) : (
            <>
              <Pressable
                onPress={handleToggleRaiseHand}
                style={[styles.raiseHandBtn, handRaised && styles.raiseHandActive]}
              >
                <Text style={styles.raiseHandTxt}>
                  ✋ {handRaised ? (lang === 'ta' ? 'கை உயர்த்தப்பட்டது' : 'Hand Raised') : (lang === 'ta' ? 'கை உயர்த்து' : 'Raise Hand')}
                </Text>
              </Pressable>
              {studentMicPermitted ? (
                <Pressable onPress={toggleStudentMic} style={[styles.ctrlBtn, !micMuted && styles.ctrlBtnActive]}>
                  <Text style={styles.ctrlBtnTxt}>{micMuted ? '🎤 Turn Mic On' : '🎙️ Mic On'}</Text>
                </Pressable>
              ) : (
                <Text style={styles.micLockTxt}>🔒 Mic controlled by teacher</Text>
              )}
            </>
          )}

          <View style={{ flex: 1 }} />
          <Pressable onPress={handleFullscreen} style={styles.ctrlBtn}>
            <Text style={styles.ctrlBtnTxt}>⛶ Fullscreen</Text>
          </Pressable>
          {role === 'student' && onLeaveClass ? (
            <Pressable onPress={onLeaveClass} style={styles.leaveMiniBtn}>
              <Text style={styles.ctrlBtnTxt}>🚪 {lang === 'ta' ? 'வெளியேறு' : 'Leave'}</Text>
            </Pressable>
          ) : null}
        </View>
      </div>

      {mediaNotice ? (
        <View style={styles.noticeBanner}>
          <Text style={styles.noticeTxt}>ℹ️ {mediaNotice}</Text>
        </View>
      ) : null}

      {/* Teacher Roster & Mic Permission Panel */}
      {role === 'teacher' ? (
        <View style={styles.teacherRoster}>
          <Text style={styles.rosterTitle}>
            👥 Connected Students ({studentsList.length}) • Grant Mic or Lower Hands
          </Text>
          {studentsList.length === 0 ? (
            <Text style={{ fontSize: 12, color: '#64748B', fontWeight: '600' }}>
              Waiting for students of this class to join...
            </Text>
          ) : (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {studentsList.map((st) => (
                <View key={st.peer_id} style={[styles.studentChip, st.hand_raised && styles.studentChipHand]}>
                  <Text style={styles.studentChipName}>
                    {st.hand_raised ? '✋ ' : '👤 '}
                    {st.name}
                  </Text>
                  <Pressable
                    onPress={() =>
                      sendWs({
                        type: 'set_mic_permission',
                        target_peer_id: st.peer_id,
                        allowed: !st.mic_permitted,
                      })
                    }
                    style={[styles.micGrantBtn, st.mic_permitted && { backgroundColor: '#16A34A' }]}
                  >
                    <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '900' }}>
                      {st.mic_permitted ? '🎤 Mic Allowed (Revoke)' : 'Allow Mic'}
                    </Text>
                  </Pressable>
                </View>
              ))}
            </ScrollView>
          )}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  roomWrap: {
    gap: 8,
    width: '100%',
  },
  waitingCard: {
    backgroundColor: 'rgba(255,255,255,0.96)',
    borderRadius: 18,
    padding: 24,
    alignItems: 'center',
    gap: 10,
    borderWidth: 2,
    borderColor: '#A78BFA',
  },
  waitingBadge: {
    backgroundColor: '#EDE9FE',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
  },
  waitingBadgeTxt: {
    color: '#6D28D9',
    fontSize: 13,
    fontWeight: '900',
  },
  waitingTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: '#0F172A',
    textAlign: 'center',
  },
  waitingSub: {
    fontSize: 13,
    color: '#475569',
    fontWeight: '600',
    textAlign: 'center',
    maxWidth: 480,
  },
  waitPillRow: {
    flexDirection: 'row',
    gap: 10,
    flexWrap: 'wrap',
    marginTop: 4,
  },
  waitPill: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  waitPillTxt: {
    fontSize: 12,
    fontWeight: '800',
    color: '#1E293B',
  },
  stageTopBar: {
    position: 'absolute',
    top: 8,
    left: 8,
    right: 8,
    zIndex: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  liveChip: {
    backgroundColor: '#DC2626',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#FFFFFF',
  },
  liveChipTxt: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '900',
  },
  countChip: {
    backgroundColor: 'rgba(15,23,42,0.75)',
    borderRadius: 8,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  countChipTxt: {
    color: '#FFFFFF',
    fontSize: 11.5,
    fontWeight: '800',
  },
  boardSwitchBtn: {
    backgroundColor: '#7C3AED',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  boardSwitchTxt: {
    color: '#FFFFFF',
    fontSize: 11.5,
    fontWeight: '900',
  },
  noCamOverlay: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
    gap: 8,
  },
  noCamTitle: {
    color: '#E2E8F0',
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
    maxWidth: 400,
  },
  wbTools: {
    position: 'absolute',
    bottom: 8,
    left: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(15,23,42,0.78)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  penDot: {
    width: 18,
    height: 18,
    borderRadius: 9,
  },
  wbClearBtn: {
    backgroundColor: '#DC2626',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
    marginLeft: 4,
  },
  controlBar: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    backgroundColor: 'rgba(15,23,42,0.94)',
  },
  ctrlBtn: {
    backgroundColor: '#334155',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  ctrlBtnActive: {
    backgroundColor: '#16A34A',
  },
  ctrlBtnTxt: {
    color: '#FFFFFF',
    fontSize: 11.5,
    fontWeight: '800',
  },
  raiseHandBtn: {
    backgroundColor: '#CA8A04',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  raiseHandActive: {
    backgroundColor: '#16A34A',
  },
  raiseHandTxt: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '900',
  },
  micLockTxt: {
    color: '#94A3B8',
    fontSize: 11.5,
    fontWeight: '700',
  },
  leaveMiniBtn: {
    backgroundColor: '#DC2626',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  noticeBanner: {
    backgroundColor: '#FEF3C7',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: '#FDE047',
  },
  noticeTxt: {
    color: '#92400E',
    fontSize: 12,
    fontWeight: '700',
  },
  teacherRoster: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    gap: 6,
  },
  rosterTitle: {
    fontSize: 12.5,
    fontWeight: '900',
    color: '#0F172A',
  },
  studentChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  studentChipHand: {
    borderColor: '#EAB308',
    backgroundColor: '#FEFCE8',
  },
  studentChipName: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0F172A',
  },
  micGrantBtn: {
    backgroundColor: '#2563EB',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
});
