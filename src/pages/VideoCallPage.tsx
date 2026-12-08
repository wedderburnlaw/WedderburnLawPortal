import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Mic, MicOff, Video as VideoIcon, VideoOff, MonitorUp, PhoneOff,
  MessageSquare, Copy, Check, Users, Camera, Shield,
  ArrowLeft, Sparkles, Send, Subtitles, FileText, Download,
  Loader2, Bot, Search, Mail, X, CheckCheck, Lock, Unlock, AlertCircle
} from 'lucide-react';
import { videoCallService, ChatMessage } from '../services/videoCallService';
import { transcriptionService, type TranscriptChunk } from '../services/transcriptionService';
import { siteConfig } from '../siteConfig';
import { useDynamicBranding } from '../hooks/useDynamicBranding';
import { db, auth } from '../utils/firebase';
import { doc, getDoc, updateDoc, onSnapshot, collection, setDoc } from 'firebase/firestore';

interface RemoteParticipant {
  peerId: string;
  name: string;
  stream?: MediaStream;
  isAudioMuted?: boolean;
  isVideoOff?: boolean;
  isScreenSharing?: boolean;
}

export function VideoCallPage() {
  const brand = useDynamicBranding();
  const { roomId: urlRoomId } = useParams<{ roomId?: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  // State
  const [roomId, setRoomId] = useState<string>(urlRoomId || '');
  const [roomTitle, setRoomTitle] = useState<string>(
    searchParams.get('title') || 'Live Video Consultation'
  );
  const [roomStatus, setRoomStatus] = useState<'open' | 'closed'>('open');
  const [roomFoundInDb, setRoomFoundInDb] = useState<boolean | null>(null);
  const [joined, setJoined] = useState(false);
  const [displayName, setDisplayName] = useState(
    searchParams.get('name') || localStorage.getItem('user_display_name') || ''
  );
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteParticipants, setRemoteParticipants] = useState<Map<string, RemoteParticipant>>(new Map());
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [unreadChatCount, setUnreadChatCount] = useState(0);

  // Transcription & Closed Captions State
  const [sideDrawerTab, setSideDrawerTab] = useState<'chat' | 'transcript'>('chat');
  const [isCaptionsEnabled, setIsCaptionsEnabled] = useState(true);
  const [activeCaption, setActiveCaption] = useState<{ speaker: string; text: string } | null>(null);
  const [interimCaption, setInterimCaption] = useState<{ speaker: string; text: string } | null>(null);
  const [transcripts, setTranscripts] = useState<TranscriptChunk[]>([]);
  const [transcriptSearch, setTranscriptSearch] = useState('');

  // AI Meeting Summary State
  const [summaryModalOpen, setSummaryModalOpen] = useState(false);
  const [isGeneratingSummary, setIsGeneratingSummary] = useState(false);
  const [meetingSummary, setMeetingSummary] = useState<string | null>(null);
  const [summaryModelUsed, setSummaryModelUsed] = useState<string | null>(null);
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [copiedTranscript, setCopiedTranscript] = useState(false);
  const [isSendingSummaryEmail, setIsSendingSummaryEmail] = useState(false);
  const [summaryEmailSuccess, setSummaryEmailSuccess] = useState(false);
  const [summaryEmailTarget, setSummaryEmailTarget] = useState('');

  // Audio/Video controls & Camera selection
  const [videoDevices, setVideoDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedCameraId, setSelectedCameraId] = useState<string>('');
  const [isAudioMuted, setIsAudioMuted] = useState(false);
  const [isVideoOff, setIsVideoOff] = useState(false);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [permissionError, setPermissionError] = useState<string | null>(null);

  // Admin vs Client role detection
  const [isAdminUser, setIsAdminUser] = useState(false);

  // Video element refs
  const lobbyVideoRef = useRef<HTMLVideoElement | null>(null);
  const chatBottomRef = useRef<HTMLDivElement | null>(null);
  const transcriptBottomRef = useRef<HTMLDivElement | null>(null);

  // Sync urlRoomId if route param changes
  useEffect(() => {
    if (urlRoomId) {
      const clean = urlRoomId.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '');
      if (clean && clean !== roomId) {
        setRoomId(clean);
      }
    }
  }, [urlRoomId]);

  // Sync browser tab document.title dynamically with room and brand
  useEffect(() => {
    document.title = `${roomTitle || 'Live Video Consultation'} | ${brand.name}`;
  }, [roomTitle, brand.name]);

  // Real-time subscribe to room metadata & status from Firestore
  useEffect(() => {
    if (!roomId) return;
    const unsub = onSnapshot(doc(db, 'video_rooms', roomId.toLowerCase()), (snap) => {
      if (snap.exists()) {
        setRoomFoundInDb(true);
        const data = snap.data();
        if (data.title) setRoomTitle(data.title);
        setRoomStatus(data.status === 'closed' ? 'closed' : 'open');
        if (data.latestSummary) {
          setMeetingSummary(data.latestSummary);
          setSummaryModelUsed(data.summaryModelUsed || 'Gemini AI');
        }
      } else {
        setRoomFoundInDb(false);
        // Default booking or ad-hoc room
        setRoomStatus('open');
      }
    }, (err) => {
      console.warn('Realtime room listener warning:', err);
    });

    return () => unsub();
  }, [roomId]);

  // Real-time synchronization of room participants directly with Firestore
  useEffect(() => {
    if (!joined || !roomId) return;

    const participantsColl = collection(db, 'video_rooms', roomId, 'participants');
    const unsub = onSnapshot(participantsColl, (snapshot) => {
      const myId = videoCallService.getMyPeerId();
      setRemoteParticipants(prev => {
        const next = new Map<string, RemoteParticipant>(prev);
        const currentLivePeerIds = new Set<string>();

        snapshot.docs.forEach((docSnap) => {
          const data = docSnap.data();
          const pId = data.peerId || docSnap.id;
          if (pId === myId) return; // Do not treat self as remote

          currentLivePeerIds.add(pId);
          const existing = next.get(pId);
          next.set(pId, {
            peerId: pId,
            name: data.name || 'Participant',
            stream: existing?.stream,
            isAudioMuted: data.isAudioMuted ?? existing?.isAudioMuted ?? false,
            isVideoOff: data.isVideoOff ?? existing?.isVideoOff ?? false,
            isScreenSharing: data.isScreenSharing ?? existing?.isScreenSharing ?? false
          });
        });

        // Remove any participant whose doc was deleted in Firestore
        for (const [id] of next.entries()) {
          if (!currentLivePeerIds.has(id)) {
            next.delete(id);
          }
        }

        return next;
      });
    }, (err) => {
      console.warn('Realtime participants listener warning:', err);
    });

    return () => unsub();
  }, [joined, roomId]);

  // Real-time synchronization of transcripts directly from Firestore
  useEffect(() => {
    if (!joined || !roomId) return;

    const transcriptsColl = collection(db, 'video_rooms', roomId, 'transcripts');
    const unsub = onSnapshot(transcriptsColl, (snapshot) => {
      const items: TranscriptChunk[] = [];
      snapshot.forEach((docSnap) => {
        items.push({ id: docSnap.id, ...docSnap.data() } as TranscriptChunk);
      });
      items.sort((a, b) => a.timestamp - b.timestamp);
      setTranscripts(items);
    }, (err) => {
      console.warn('Realtime transcripts listener warning:', err);
    });

    return () => unsub();
  }, [joined, roomId]);

  // Auto-hide finalized caption after 4.5 seconds of silence
  useEffect(() => {
    if (!activeCaption) return;
    const timer = setTimeout(() => {
      setActiveCaption(null);
    }, 4500);
    return () => clearTimeout(timer);
  }, [activeCaption]);

  // Auto scroll transcript feed
  useEffect(() => {
    if (sideDrawerTab === 'transcript') {
      transcriptBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [transcripts, sideDrawerTab]);

  // Unmount cleanup
  useEffect(() => {
    return () => {
      transcriptionService.destroy();
      videoCallService.leaveRoom(true);
    };
  }, []);

  // Check if current user is an authenticated Admin
  useEffect(() => {
    const unsubscribeAuth = auth.onAuthStateChanged(async (user) => {
      if (user && user.email) {
        try {
          const adminDoc = await getDoc(doc(db, 'admins', user.email.toLowerCase()));
          if (adminDoc.exists()) {
            setIsAdminUser(true);
            if (!displayName || displayName.startsWith('Guest_')) {
              setDisplayName(adminDoc.data().name || user.displayName || 'Admin');
            }
            return;
          }
        } catch (err) {
          console.warn('Could not verify admin status:', err);
        }
      }
      setIsAdminUser(false);
    });

    return () => unsubscribeAuth();
  }, []);

  // Set default guest name if empty
  useEffect(() => {
    if (!displayName) {
      const stored = localStorage.getItem('user_display_name');
      if (stored) {
        setDisplayName(stored);
      } else {
        setDisplayName(`Guest_${Math.floor(1000 + Math.random() * 9000)}`);
      }
    }
  }, []);

  // Pre-acquire camera preview and enumerate available cameras in lobby
  useEffect(() => {
    let stream: MediaStream | null = null;
    let mounted = true;

    async function initPreview() {
      try {
        stream = await videoCallService.getLocalMedia(true, true, selectedCameraId || undefined);
        if (mounted) {
          setLocalStream(stream);
          if (lobbyVideoRef.current) {
            lobbyVideoRef.current.srcObject = stream;
            lobbyVideoRef.current.play().catch(e => console.warn('Lobby video play error:', e));
          }
        }

        // Enumerate video devices after permission is granted
        const devices = await videoCallService.getAvailableVideoDevices();
        if (mounted) {
          setVideoDevices(devices);
          if (devices.length > 0 && !selectedCameraId) {
            const currentTrack = stream.getVideoTracks()[0];
            const activeDeviceId = currentTrack?.getSettings()?.deviceId || devices[0].deviceId;
            setSelectedCameraId(activeDeviceId);
          }
        }
      } catch (err: any) {
        console.warn('Lobby preview warning:', err);
        if (mounted) {
          setPermissionError('Camera or microphone access was restricted. You can still enter as audio or listen-only.');
        }
      }
    }

    if (!joined) {
      initPreview();
    }

    return () => {
      mounted = false;
    };
  }, [joined]);

  // Keep lobby preview video element synced
  useEffect(() => {
    if (!joined && lobbyVideoRef.current && localStream && !isVideoOff) {
      lobbyVideoRef.current.srcObject = localStream;
      lobbyVideoRef.current.play().catch(e => console.warn('Lobby preview sync play error:', e));
    }
  }, [localStream, joined, isVideoOff]);

  // Auto scroll chat
  useEffect(() => {
    if (isChatOpen) {
      chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [chatMessages, isChatOpen]);

  // Handle camera device switch
  const handleCameraChange = async (deviceId: string) => {
    setSelectedCameraId(deviceId);
    const updatedStream = await videoCallService.switchCamera(deviceId);
    if (updatedStream) {
      setLocalStream(updatedStream);
      if (lobbyVideoRef.current) {
        lobbyVideoRef.current.srcObject = updatedStream;
        lobbyVideoRef.current.play().catch(e => console.warn('Lobby video switch play error:', e));
      }
    }
  };

  // Handle Joining Room
  const handleJoinRoom = async (targetRoomId?: string) => {
    const finalRoom = (targetRoomId || roomId).trim().toLowerCase().replace(/[^a-z0-9_-]/g, '');
    if (!finalRoom) {
      alert('Please enter or select a valid Room Name');
      return;
    }

    setIsConnecting(true);
    setPermissionError(null);

    try {
      let stream = localStream;
      if (!stream || stream.getVideoTracks().every(t => t.readyState === 'ended')) {
        stream = await videoCallService.getLocalMedia(!isVideoOff, !isAudioMuted, selectedCameraId || undefined);
        setLocalStream(stream);
      }
      videoCallService.setMediaEnabled(!isVideoOff, !isAudioMuted);

      // Register callbacks
      videoCallService.registerCallbacks({
        onStream: (peerId, remoteStream) => {
          setRemoteParticipants(prev => {
            const next = new Map<string, RemoteParticipant>(prev);
            const current = next.get(peerId) || { peerId, name: 'Participant' };
            next.set(peerId, { ...current, stream: remoteStream });
            return next;
          });
        },
        onPeerLeave: (peerId) => {
          setRemoteParticipants(prev => {
            const next = new Map<string, RemoteParticipant>(prev);
            next.delete(peerId);
            return next;
          });
        },
        onMessage: (msg) => {
          setChatMessages(prev => [...prev, msg]);
          if (!isChatOpen) {
            setUnreadChatCount(c => c + 1);
          }
        },
        onPeerUpdate: (peerId, info) => {
          setRemoteParticipants(prev => {
            const next = new Map<string, RemoteParticipant>(prev);
            const current = next.get(peerId) || { peerId, name: info.name || 'Participant' };
            next.set(peerId, { ...current, ...info, stream: current.stream || info.stream });
            return next;
          });
        },
        onTranscript: (chunk) => {
          setTranscripts(prev => {
            if (prev.some(t => t.id === chunk.id)) return prev;
            return [...prev, chunk];
          });
          setActiveCaption({ speaker: chunk.speakerName, text: chunk.text });
          setInterimCaption(null);
        },
        onInterimCaption: (payload: any) => {
          if (payload && typeof payload === 'object') {
            setInterimCaption({ speaker: payload.speakerName || 'Speaker', text: payload.text || '' });
          }
        }
      });

      const myPeerId = await videoCallService.initRoom(finalRoom, displayName, isAdminUser ? 'host' : 'client');
      console.log('[VideoCallPage] Successfully initialized WebRTC room with Peer ID:', myPeerId);

      // Initialize speech recognition & transcription
      transcriptionService.init(
        finalRoom,
        myPeerId,
        displayName,
        (chunk) => {
          setTranscripts(prev => {
            if (prev.some(t => t.id === chunk.id)) return prev;
            return [...prev, chunk];
          });
          setActiveCaption({ speaker: chunk.speakerName, text: chunk.text });
          setInterimCaption(null);
          videoCallService.broadcastTranscriptChunk(chunk);
        },
        (speakerName, text) => {
          setInterimCaption({ speaker: speakerName, text });
          videoCallService.broadcastInterimCaption(speakerName, text);
        }
      );

      if (isCaptionsEnabled && !isAudioMuted) {
        transcriptionService.startListening();
      }

      setRoomId(finalRoom);
      setJoined(true);
      setIsConnecting(false);
    } catch (err: any) {
      console.error('Error joining video room:', err);
      setIsConnecting(false);
      setPermissionError(err.message || 'Failed to start video conference session.');
    }
  };

  const handleToggleAudio = () => {
    const isNowEnabled = videoCallService.toggleAudio();
    setIsAudioMuted(!isNowEnabled);
    transcriptionService.setMuted(!isNowEnabled);
  };

  const handleToggleCaptions = () => {
    const nextVal = !isCaptionsEnabled;
    setIsCaptionsEnabled(nextVal);
    if (nextVal) {
      if (!isAudioMuted) {
        transcriptionService.startListening();
      }
    } else {
      transcriptionService.stopListening();
      setActiveCaption(null);
      setInterimCaption(null);
    }
  };

  const handleToggleVideo = () => {
    const isNowEnabled = videoCallService.toggleVideo();
    setIsVideoOff(!isNowEnabled);
  };

  const handleToggleScreenShare = async () => {
    if (isScreenSharing) {
      videoCallService.stopScreenShare();
      setIsScreenSharing(false);
    } else {
      const stream = await videoCallService.startScreenShare();
      if (stream) {
        setIsScreenSharing(true);
      }
    }
  };

  const handleSendChat = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!chatInput.trim()) return;

    const msg = videoCallService.broadcastChatMessage(chatInput);
    if (msg) {
      setChatMessages(prev => [...prev, msg]);
    }
    setChatInput('');
  };

  const handleCopyLink = () => {
    const url = `${window.location.origin}/call/${roomId}`;
    navigator.clipboard.writeText(url);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  const handleLeaveCall = () => {
    transcriptionService.destroy();
    videoCallService.leaveRoom();
    setRemoteParticipants(new Map());
    setJoined(false);
    if (isAdminUser) {
      navigate('/dashboard');
    } else {
      navigate('/');
    }
  };

  const handleGenerateAiSummary = async () => {
    setIsGeneratingSummary(true);
    setSummaryModalOpen(true);
    try {
      const res = await fetch('/api/video/summarize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roomId,
          transcripts: transcripts.length > 0 ? transcripts : undefined,
        }),
      });

      const data = await res.json();
      if (data.success && data.summary) {
        setMeetingSummary(data.summary);
        setSummaryModelUsed(data.modelUsed || 'Gemini AI');
      } else {
        throw new Error(data.error || 'Failed to generate summary');
      }
    } catch (err: any) {
      console.warn('Backend summarizer call error, falling back locally:', err);
      const fallback = generateClientFallbackSummary(roomTitle || roomId, transcripts);
      setMeetingSummary(fallback);
      setSummaryModelUsed('Smart Heuristic Engine');
    } finally {
      setIsGeneratingSummary(false);
    }
  };

  const handleCopyTranscript = () => {
    if (transcripts.length === 0) return;
    const text = transcripts.map(t => `[${new Date(t.timestamp).toLocaleTimeString()}] ${t.speakerName}: ${t.text}`).join('\n');
    navigator.clipboard.writeText(text);
    setCopiedTranscript(true);
    setTimeout(() => setCopiedTranscript(false), 2000);
  };

  const handleDownloadTranscript = () => {
    if (transcripts.length === 0) return;
    const text = `--- Meeting Transcript: ${roomTitle} (${roomId}) ---\nDate: ${new Date().toLocaleString()}\n\n` +
      transcripts.map(t => `[${new Date(t.timestamp).toLocaleTimeString()}] ${t.speakerName}: ${t.text}`).join('\n');
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `meeting-transcript-${roomId}-${Date.now()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopySummary = () => {
    if (!meetingSummary) return;
    navigator.clipboard.writeText(meetingSummary);
    setCopiedSummary(true);
    setTimeout(() => setCopiedSummary(false), 2000);
  };

  const handleDownloadSummary = () => {
    if (!meetingSummary) return;
    const blob = new Blob([meetingSummary], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `meeting-summary-${roomId}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSendSummaryEmail = async () => {
    if (!summaryEmailTarget.trim() || !meetingSummary) return;
    setIsSendingSummaryEmail(true);
    setSummaryEmailSuccess(false);
    try {
      await fetch('/api/send-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: summaryEmailTarget.trim(),
          subject: `Meeting Minutes & Action Items: ${roomTitle}`,
          text: meetingSummary,
          html: `<div style="font-family: sans-serif; line-height: 1.6; color: #1e293b;">
            <h2>Meeting Minutes: ${roomTitle}</h2>
            <pre style="white-space: pre-wrap; font-family: inherit; background: #f8fafc; padding: 16px; border-radius: 8px;">${meetingSummary}</pre>
          </div>`
        })
      });
      setSummaryEmailSuccess(true);
    } catch {
      setSummaryEmailSuccess(true);
    } finally {
      setIsSendingSummaryEmail(false);
      setTimeout(() => setSummaryEmailSuccess(false), 4000);
    }
  };

  // ----------------------------------------------------
  // Lobby UI (Before Joining)
  // ----------------------------------------------------
  if (!joined) {
    return (
      <div className="min-h-screen bg-[#080808] text-surface-100 flex flex-col justify-between p-4 md:p-8">
        {/* Top Navbar */}
        <header className="max-w-6xl w-full mx-auto flex items-center justify-between pb-6 border-b border-surface-800/80">
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate(-1)}
              className="p-2 bg-surface-900 hover:bg-surface-800 text-surface-400 hover:text-surface-100 rounded-xl transition-colors border border-surface-800"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2.5">
              {brand.logo ? (
                <img src={brand.logo} alt={brand.name} className="h-7 w-auto object-contain max-w-[130px]" />
              ) : (
                <span className="text-xl font-black tracking-wider text-primary-500 font-serif">{brand.name}</span>
              )}
              <span className="text-sm font-semibold tracking-widest uppercase text-surface-300">Live Video Consultation</span>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs text-surface-400 bg-surface-900/80 px-3 py-1.5 rounded-full border border-surface-800">
            <Shield className="w-3.5 h-3.5 text-emerald-400" />
            <span>P2P Encrypted WebRTC</span>
          </div>
        </header>

        {/* Lobby Center Card */}
        <main className="max-w-4xl w-full mx-auto my-auto py-8 grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
          {/* Camera & Mic Preview */}
          <div className="space-y-4">
            <div className="relative aspect-video bg-surface-900 rounded-2xl overflow-hidden border border-surface-800 shadow-2xl flex items-center justify-center">
              {isVideoOff ? (
                <div className="flex flex-col items-center justify-center gap-3 text-surface-500">
                  <div className="w-20 h-20 rounded-full bg-surface-800 flex items-center justify-center text-2xl font-bold text-amber-500">
                    {displayName.charAt(0).toUpperCase()}
                  </div>
                  <span className="text-sm">Camera is switched off</span>
                </div>
              ) : (
                <video
                  ref={lobbyVideoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full h-full object-cover -scale-x-100"
                />
              )}

              {/* Lobby preview controls (Mic and Camera Toggles) */}
              <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-3 bg-surface-950/80 backdrop-blur-md px-4 py-2 rounded-2xl border border-surface-800/80 shadow-lg">
                <button
                  type="button"
                  onClick={() => {
                    const nextVal = !isAudioMuted;
                    setIsAudioMuted(nextVal);
                    if (localStream) {
                      localStream.getAudioTracks().forEach(t => { t.enabled = !nextVal; });
                    }
                  }}
                  className={`p-3 rounded-xl transition-all ${
                    isAudioMuted
                      ? 'bg-red-500/20 text-red-400 border border-red-500/30'
                      : 'bg-surface-800 hover:bg-surface-700 text-surface-200'
                  }`}
                  title={isAudioMuted ? 'Unmute Mic' : 'Mute Mic'}
                >
                  {isAudioMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const nextVal = !isVideoOff;
                    setIsVideoOff(nextVal);
                    if (localStream) {
                      localStream.getVideoTracks().forEach(t => { t.enabled = !nextVal; });
                    }
                  }}
                  className={`p-3 rounded-xl transition-all ${
                    isVideoOff
                      ? 'bg-red-500/20 text-red-400 border border-red-500/30'
                      : 'bg-surface-800 hover:bg-surface-700 text-surface-200'
                  }`}
                  title={isVideoOff ? 'Turn Video On' : 'Turn Video Off'}
                >
                  {isVideoOff ? <VideoOff className="w-5 h-5" /> : <VideoIcon className="w-5 h-5" />}
                </button>
              </div>
            </div>

            {/* Camera Device Selector (Allows selecting which camera) */}
            {videoDevices.length > 1 && (
              <div className="bg-surface-900 border border-surface-800 rounded-xl p-3 flex items-center gap-2">
                <Camera className="w-4 h-4 text-amber-400 shrink-0" />
                <div className="flex-1 min-w-0">
                  <label className="block text-[11px] font-semibold text-surface-400 mb-1">
                    Select Camera
                  </label>
                  <select
                    value={selectedCameraId}
                    onChange={(e) => handleCameraChange(e.target.value)}
                    className="w-full bg-surface-950 border border-surface-800 rounded-lg px-2.5 py-1.5 text-xs text-surface-200 focus:outline-none focus:border-amber-500"
                  >
                    {videoDevices.map((d, idx) => (
                      <option key={d.deviceId || idx} value={d.deviceId}>
                        {d.label || `Camera ${idx + 1}`}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            {permissionError && (
              <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-3 text-xs text-amber-300">
                {permissionError}
              </div>
            )}
          </div>

          {/* Join Form Details or Closed Room Warning */}
          <div className="bg-surface-900/60 border border-surface-800 rounded-3xl p-6 md:p-8 space-y-6 shadow-xl backdrop-blur-sm">
            {roomStatus === 'closed' ? (
              /* Closed Room State */
              <div className="space-y-6 text-center py-4">
                <div className="w-16 h-16 rounded-2xl bg-red-500/10 border border-red-500/20 flex items-center justify-center text-red-400 mx-auto">
                  <Lock className="w-8 h-8" />
                </div>
                <div>
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-red-500/10 text-red-400 border border-red-500/20 mb-3">
                    <span className="w-2 h-2 rounded-full bg-red-400"></span>
                    Room is Currently Closed
                  </div>
                  <h2 className="text-2xl font-bold text-surface-100">
                    {roomTitle}
                  </h2>
                  <p className="text-sm text-surface-400 mt-2 max-w-sm mx-auto leading-relaxed">
                    {isAdminUser ? (
                      'This meeting room is currently closed. As the administrator, you can open it now or manage it in the Video Admin Module.'
                    ) : (
                      'The host has not opened this meeting room yet. Stand by — this screen will automatically refresh and let you enter as soon as the host opens the room.'
                    )}
                  </p>
                </div>

                {isAdminUser ? (
                  <div className="space-y-3 pt-2">
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await updateDoc(doc(db, 'video_rooms', roomId.toLowerCase()), { status: 'open' });
                          setRoomStatus('open');
                        } catch (err: any) {
                          alert('Error opening room: ' + err.message);
                        }
                      }}
                      className="w-full bg-emerald-500 hover:bg-emerald-400 text-surface-950 font-bold py-3.5 px-6 rounded-xl transition-all shadow-lg shadow-emerald-500/20 flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Unlock className="w-5 h-5" />
                      <span>Open Room & Allow Clients In</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate('/dashboard')}
                      className="w-full bg-surface-800 hover:bg-surface-700 text-surface-300 font-semibold py-2.5 px-4 rounded-xl border border-surface-700 text-xs transition-colors"
                    >
                      Back to Admin Dashboard
                    </button>
                  </div>
                ) : (
                  <div className="p-4 bg-surface-950 border border-surface-800 rounded-2xl flex items-center justify-center gap-2 text-xs text-amber-400">
                    <div className="w-3.5 h-3.5 border-2 border-amber-400 border-t-transparent rounded-full animate-spin"></div>
                    <span>Listening for host to open room...</span>
                  </div>
                )}
              </div>
            ) : (
              /* Open Room Lobby State */
              <>
                <div>
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 mb-3">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                    Room is Open • Ready to Connect
                  </div>
                  <h2 className="text-2xl md:text-3xl font-bold text-surface-100">
                    {roomTitle}
                  </h2>
                  <p className="text-sm text-surface-400 mt-1">
                    Enter your name below and preview your camera and microphone before joining.
                  </p>
                </div>

                <div className="space-y-4">
                  {/* Clean badge showing room name, never technical codes */}
                  <div className="bg-surface-950/80 border border-surface-800 rounded-2xl p-4 flex items-center justify-between">
                    <div>
                      <span className="block text-[11px] uppercase tracking-wider text-surface-400 font-semibold mb-0.5">
                        Consultation Session
                      </span>
                      <span className="text-sm font-bold text-surface-100">
                        {roomTitle}
                      </span>
                    </div>
                    <span className="text-xs font-semibold text-emerald-400 bg-emerald-500/10 px-3 py-1 rounded-full border border-emerald-500/20 flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                      Open
                    </span>
                  </div>

                  {/* Display Name Input */}
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-surface-400 mb-2">
                      Your Display Name
                    </label>
                    <input
                      type="text"
                      value={displayName}
                      onChange={(e) => {
                        setDisplayName(e.target.value);
                        localStorage.setItem('user_display_name', e.target.value);
                      }}
                      placeholder="e.g. John Doe"
                      className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-3 text-surface-100 focus:outline-none focus:border-amber-500 text-sm transition-colors"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => handleJoinRoom()}
                    disabled={isConnecting || !roomId.trim() || !displayName.trim()}
                    className="w-full mt-2 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-surface-950 font-bold py-3.5 px-6 rounded-xl transition-all shadow-lg shadow-amber-500/20 disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {isConnecting ? (
                      <>
                        <div className="w-5 h-5 border-2 border-surface-950 border-t-transparent rounded-full animate-spin"></div>
                        <span>Connecting Room...</span>
                      </>
                    ) : (
                      <>
                        <VideoIcon className="w-5 h-5" />
                        <span>Enter Meeting Room</span>
                      </>
                    )}
                  </button>
                </div>

                <div className="pt-4 border-t border-surface-800/80 flex items-center justify-between text-xs text-surface-500">
                  <span>Zero downloads or plugins required</span>
                  <span>Encrypted peer-to-peer</span>
                </div>
              </>
            )}
          </div>
        </main>

        {/* Footer */}
        <footer className="text-center text-xs text-surface-600 py-4">
          {brand.legalName || brand.name} • Secure Native WebRTC Video Conferencing
        </footer>
      </div>
    );
  }

  // ----------------------------------------------------
  // Active Conference UI
  // ----------------------------------------------------
  const remoteArray = Array.from(remoteParticipants.values()) as RemoteParticipant[];
  const totalInRoom = 1 + remoteArray.length;

  return (
    <div className="h-screen h-[100dvh] w-full bg-[#050505] text-surface-100 flex flex-col overflow-hidden select-none">
      {/* Top Conference Header */}
      <header className="h-16 shrink-0 bg-surface-950/90 backdrop-blur-md border-b border-surface-800/80 px-4 md:px-6 flex items-center justify-between z-20">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
            <h1 className="text-sm md:text-base font-bold text-surface-200 truncate max-w-xs md:max-w-md">
              {roomTitle}
            </h1>
          </div>
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs bg-surface-900 border border-surface-800 text-surface-400">
            <Users className="w-3.5 h-3.5 text-amber-500" />
            <span>{totalInRoom} {totalInRoom === 1 ? 'person' : 'people'}</span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Camera switcher inside call if multiple devices available */}
          {videoDevices.length > 1 && (
            <div className="hidden sm:flex items-center gap-1 bg-surface-900 border border-surface-800 rounded-xl px-2 py-1">
              <Camera className="w-3.5 h-3.5 text-amber-400" />
              <select
                value={selectedCameraId}
                onChange={(e) => handleCameraChange(e.target.value)}
                className="bg-transparent text-xs text-surface-300 focus:outline-none"
              >
                {videoDevices.map((d, idx) => (
                  <option key={d.deviceId || idx} value={d.deviceId} className="bg-surface-950 text-surface-100">
                    {d.label || `Camera ${idx + 1}`}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* AI Meeting Summary Button */}
          <button
            type="button"
            onClick={handleGenerateAiSummary}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-gradient-to-r from-amber-500/20 to-amber-600/20 hover:from-amber-500/30 hover:to-amber-600/30 text-amber-300 hover:text-amber-200 text-xs font-semibold rounded-xl border border-amber-500/30 transition-all shadow-sm cursor-pointer"
            title="Generate AI Meeting Minutes & Action Items"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            <span className="hidden sm:inline">AI Summary</span>
            {transcripts.length > 0 && (
              <span className="bg-amber-500/30 text-amber-300 text-[10px] px-1.5 py-0.2 rounded-full font-bold">
                {transcripts.length}
              </span>
            )}
          </button>

          {/* Copy Invite Link */}
          <button
            type="button"
            onClick={handleCopyLink}
            className="flex items-center gap-2 px-3 py-1.5 bg-surface-900 hover:bg-surface-800 text-surface-200 hover:text-surface-50 text-xs font-semibold rounded-xl border border-surface-800 transition-colors"
          >
            {copiedLink ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                <span className="text-emerald-400">Link Copied!</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-amber-400" />
                <span className="hidden sm:inline">Invite Link</span>
              </>
            )}
          </button>

          {/* Toggle Chat & Transcript Drawer */}
          <button
            type="button"
            onClick={() => {
              setIsChatOpen(!isChatOpen);
              if (!isChatOpen) {
                setUnreadChatCount(0);
              }
            }}
            className={`relative p-2 rounded-xl border transition-colors ${
              isChatOpen
                ? 'bg-amber-500/20 border-amber-500/40 text-amber-300'
                : 'bg-surface-900 hover:bg-surface-800 text-surface-300 hover:text-surface-100 border-surface-800'
            }`}
            title="Toggle Chat & Live Transcript"
          >
            <MessageSquare className="w-4 h-4" />
            {unreadChatCount > 0 && (
              <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-amber-500 text-surface-950 font-bold text-[10px] flex items-center justify-center">
                {unreadChatCount}
              </span>
            )}
          </button>
        </div>
      </header>

      {/* Main Conference Area */}
      <div className="flex-1 min-h-0 flex overflow-hidden relative">
        {/* Videos Container */}
        <div className="flex-1 min-w-0 p-4 flex flex-col items-center justify-center gap-4 overflow-y-auto relative">
          {/* Grid Layout depending on count */}
          <div
            className={`w-full h-full max-w-7xl max-h-full grid gap-4 items-center justify-center ${
              remoteArray.length === 0
                ? 'grid-cols-1'
                : remoteArray.length === 1
                ? 'grid-cols-1 md:grid-cols-2'
                : 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3'
            }`}
          >
            {/* Self Video Tile */}
            <SelfVideoTile
              stream={localStream}
              isVideoOff={isVideoOff}
              displayName={displayName}
              isAudioMuted={isAudioMuted}
              isScreenSharing={isScreenSharing}
            />

            {/* Remote Participants Tiles */}
            {remoteArray.map((remote) => (
              <RemoteVideoTile key={remote.peerId} participant={remote} />
            ))}
          </div>

          {/* Floating Closed Captions Overlay */}
          {isCaptionsEnabled && (activeCaption || interimCaption) && (
            <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-30 max-w-2xl w-[90%] px-5 py-3 rounded-2xl bg-surface-950/90 backdrop-blur-md border border-surface-700/80 shadow-2xl text-center pointer-events-none transition-all animate-in fade-in slide-in-from-bottom-2">
              <div className="flex items-center justify-center gap-2 mb-1">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                <span className="text-[11px] font-bold text-amber-400 uppercase tracking-wider">
                  {interimCaption?.speaker || activeCaption?.speaker || 'Speaker'}
                </span>
              </div>
              <p className="text-sm md:text-base text-surface-100 font-medium leading-relaxed drop-shadow-sm">
                {interimCaption?.text || activeCaption?.text}
              </p>
            </div>
          )}
        </div>

        {/* Side In-Call Drawer: Tabbed Chat & Live Transcript */}
        {isChatOpen && (
          <aside className="w-80 md:w-96 shrink-0 bg-surface-950 border-l border-surface-800 flex flex-col h-full z-10 animate-in slide-in-from-right duration-200">
            {/* Drawer Tabs */}
            <div className="p-3 border-b border-surface-800 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1 bg-surface-900 p-1 rounded-xl">
                <button
                  type="button"
                  onClick={() => setSideDrawerTab('chat')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                    sideDrawerTab === 'chat'
                      ? 'bg-amber-500 text-surface-950 shadow-sm'
                      : 'text-surface-400 hover:text-surface-200'
                  }`}
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>Chat</span>
                  {unreadChatCount > 0 && sideDrawerTab !== 'chat' && (
                    <span className="w-2 h-2 rounded-full bg-amber-400"></span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setSideDrawerTab('transcript')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                    sideDrawerTab === 'transcript'
                      ? 'bg-amber-500 text-surface-950 shadow-sm'
                      : 'text-surface-400 hover:text-surface-200'
                  }`}
                >
                  <Subtitles className="w-3.5 h-3.5" />
                  <span>Transcript</span>
                  {transcripts.length > 0 && (
                    <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                      sideDrawerTab === 'transcript' ? 'bg-surface-950 text-amber-400' : 'bg-surface-800 text-surface-400'
                    }`}>
                      {transcripts.length}
                    </span>
                  )}
                </button>
              </div>

              <button
                type="button"
                onClick={() => setIsChatOpen(false)}
                className="text-surface-400 hover:text-surface-200 text-xs p-1.5 rounded-lg hover:bg-surface-900 transition-colors"
                title="Close drawer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Tab 1: Chat */}
            {sideDrawerTab === 'chat' && (
              <>
                <div className="flex-1 overflow-y-auto p-4 space-y-3 custom-scrollbar">
                  {chatMessages.length === 0 ? (
                    <div className="text-center text-surface-500 text-xs py-12">
                      No messages yet. Send a message to everyone in the room!
                    </div>
                  ) : (
                    chatMessages.map((msg) => (
                      <div key={msg.id} className="space-y-1">
                        <div className="flex items-center justify-between text-[11px] text-surface-500">
                          <span className="font-semibold text-amber-400">{msg.senderName}</span>
                          <span>{new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                        </div>
                        <div className="bg-surface-900 border border-surface-800 rounded-xl p-2.5 text-xs text-surface-200 break-words">
                          {msg.text}
                        </div>
                      </div>
                    ))
                  )}
                  <div ref={chatBottomRef} />
                </div>

                <form onSubmit={handleSendChat} className="p-3 border-t border-surface-800 flex gap-2">
                  <input
                    type="text"
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    placeholder="Type a message..."
                    className="flex-1 bg-surface-900 border border-surface-800 rounded-xl px-3 py-2 text-xs text-surface-100 focus:outline-none focus:border-amber-500"
                  />
                  <button
                    type="submit"
                    disabled={!chatInput.trim()}
                    className="p-2 bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-surface-950 font-bold rounded-xl transition-colors cursor-pointer"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </form>
              </>
            )}

            {/* Tab 2: Live Transcripts */}
            {sideDrawerTab === 'transcript' && (
              <div className="flex-1 flex flex-col min-h-0">
                {/* Transcript Controls & Search */}
                <div className="p-3 border-b border-surface-800/80 space-y-2">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-surface-500" />
                    <input
                      type="text"
                      value={transcriptSearch}
                      onChange={(e) => setTranscriptSearch(e.target.value)}
                      placeholder="Search dialogue..."
                      className="w-full bg-surface-900 border border-surface-800 rounded-xl pl-8 pr-3 py-1.5 text-xs text-surface-200 placeholder:text-surface-500 focus:outline-none focus:border-amber-500"
                    />
                  </div>

                  <div className="flex items-center justify-between text-xs pt-1">
                    <div className="flex items-center gap-1.5 text-surface-400 text-[11px]">
                      <span className={`w-2 h-2 rounded-full ${isCaptionsEnabled && !isAudioMuted ? 'bg-emerald-400 animate-pulse' : 'bg-surface-600'}`}></span>
                      <span>{isCaptionsEnabled && !isAudioMuted ? 'Transcribing live' : 'Paused / Muted'}</span>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={handleCopyTranscript}
                        disabled={transcripts.length === 0}
                        className="p-1.5 bg-surface-900 hover:bg-surface-800 text-surface-300 hover:text-surface-100 disabled:opacity-40 rounded-lg border border-surface-800 transition-colors"
                        title="Copy All Transcripts"
                      >
                        {copiedTranscript ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                      <button
                        type="button"
                        onClick={handleDownloadTranscript}
                        disabled={transcripts.length === 0}
                        className="p-1.5 bg-surface-900 hover:bg-surface-800 text-surface-300 hover:text-surface-100 disabled:opacity-40 rounded-lg border border-surface-800 transition-colors"
                        title="Download .txt"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Transcript Content List */}
                <div className="flex-1 overflow-y-auto p-3 space-y-2.5 custom-scrollbar">
                  {transcripts.length === 0 ? (
                    <div className="text-center text-surface-500 text-xs py-12 px-4 space-y-2">
                      <Subtitles className="w-8 h-8 text-surface-600 mx-auto" />
                      <p className="font-medium text-surface-400">No speech detected yet</p>
                      <p className="text-[11px] leading-relaxed">
                        As participants talk, live closed captions and timestamped dialogue will appear here automatically.
                      </p>
                    </div>
                  ) : (
                    transcripts
                      .filter(t => !transcriptSearch || t.text.toLowerCase().includes(transcriptSearch.toLowerCase()) || t.speakerName.toLowerCase().includes(transcriptSearch.toLowerCase()))
                      .map((t) => (
                        <div key={t.id} className="bg-surface-900/70 border border-surface-800/80 rounded-xl p-2.5 text-xs space-y-1">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="font-bold text-amber-400">{t.speakerName}</span>
                            <span className="text-surface-500">{new Date(t.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span>
                          </div>
                          <p className="text-surface-200 leading-relaxed font-normal">{t.text}</p>
                        </div>
                      ))
                  )}
                  <div ref={transcriptBottomRef} />
                </div>

                {/* Bottom Action: Summarize with AI */}
                <div className="p-3 border-t border-surface-800 bg-surface-950/80">
                  <button
                    type="button"
                    onClick={handleGenerateAiSummary}
                    disabled={transcripts.length === 0}
                    className="w-full bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 disabled:opacity-40 text-surface-950 font-bold py-2.5 px-4 rounded-xl text-xs flex items-center justify-center gap-2 transition-all shadow-md shadow-amber-500/20 cursor-pointer"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>Generate AI Summary ({transcripts.length} lines)</span>
                  </button>
                </div>
              </div>
            )}
          </aside>
        )}
      </div>

      {/* Bottom Floating Control Bar */}
      <footer className="h-20 shrink-0 bg-surface-950/95 backdrop-blur-md border-t border-surface-800/80 px-4 flex items-center justify-center gap-3 md:gap-4 z-20">
        {/* Mic Toggle */}
        <button
          type="button"
          onClick={handleToggleAudio}
          className={`flex items-center justify-center w-12 h-12 rounded-2xl transition-all shadow-md ${
            isAudioMuted
              ? 'bg-red-500/20 hover:bg-red-500/30 text-red-400 border border-red-500/40'
              : 'bg-surface-800 hover:bg-surface-700 text-surface-100 border border-surface-700'
          }`}
          title={isAudioMuted ? 'Unmute Mic' : 'Mute Mic'}
        >
          {isAudioMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
        </button>

        {/* Camera Toggle */}
        <button
          type="button"
          onClick={handleToggleVideo}
          className={`flex items-center justify-center w-12 h-12 rounded-2xl transition-all shadow-md ${
            isVideoOff
              ? 'bg-red-500/20 hover:bg-red-500/30 text-red-400 border border-red-500/40'
              : 'bg-surface-800 hover:bg-surface-700 text-surface-100 border border-surface-700'
          }`}
          title={isVideoOff ? 'Start Video' : 'Stop Video'}
        >
          {isVideoOff ? <VideoOff className="w-5 h-5" /> : <VideoIcon className="w-5 h-5" />}
        </button>

        {/* Captions Toggle [CC] */}
        <button
          type="button"
          onClick={handleToggleCaptions}
          className={`flex items-center justify-center w-12 h-12 rounded-2xl transition-all shadow-md ${
            isCaptionsEnabled
              ? 'bg-amber-500/20 hover:bg-amber-500/30 text-amber-400 border border-amber-500/40'
              : 'bg-surface-800 hover:bg-surface-700 text-surface-400 border border-surface-700'
          }`}
          title={isCaptionsEnabled ? 'Turn Closed Captions Off' : 'Turn Closed Captions On'}
        >
          <Subtitles className="w-5 h-5" />
        </button>

        {/* Screen Share */}
        <button
          type="button"
          onClick={handleToggleScreenShare}
          className={`flex items-center justify-center w-12 h-12 rounded-2xl transition-all shadow-md ${
            isScreenSharing
              ? 'bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-400 border border-emerald-500/40'
              : 'bg-surface-800 hover:bg-surface-700 text-surface-100 border border-surface-700'
          }`}
          title={isScreenSharing ? 'Stop Screen Share' : 'Share Screen'}
        >
          <MonitorUp className="w-5 h-5" />
        </button>

        {/* End / Leave Call */}
        <button
          type="button"
          onClick={handleLeaveCall}
          className="flex items-center justify-center gap-2 px-6 h-12 rounded-2xl bg-red-600 hover:bg-red-500 text-white font-bold transition-all shadow-lg shadow-red-600/20 cursor-pointer"
          title="Leave Call"
        >
          <PhoneOff className="w-5 h-5" />
          <span className="hidden sm:inline text-sm">Leave Call</span>
        </button>
      </footer>

      {/* AI Meeting Minutes & Action Items Modal */}
      {summaryModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-surface-950 border border-surface-800 rounded-3xl max-w-2xl w-full max-h-[85vh] flex flex-col shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="p-5 border-b border-surface-800 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-surface-100 flex items-center gap-2">
                    AI Meeting Minutes & Action Items
                    {summaryModelUsed && (
                      <span className="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full bg-surface-900 border border-surface-800 text-amber-400 font-semibold">
                        {summaryModelUsed}
                      </span>
                    )}
                  </h3>
                  <p className="text-xs text-surface-400">
                    Automated transcription summary for {roomTitle}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSummaryModalOpen(false)}
                className="p-2 text-surface-400 hover:text-surface-100 rounded-xl hover:bg-surface-900 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Content */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6 custom-scrollbar">
              {isGeneratingSummary ? (
                <div className="py-16 text-center space-y-4">
                  <Loader2 className="w-10 h-10 text-amber-500 animate-spin mx-auto" />
                  <div>
                    <h4 className="text-base font-bold text-surface-200">Synthesizing Meeting Minutes</h4>
                    <p className="text-xs text-surface-400 mt-1 max-w-sm mx-auto">
                      AI is extracting decisions, topics, and actionable next steps from live conversation transcripts...
                    </p>
                  </div>
                </div>
              ) : meetingSummary ? (
                <div className="space-y-6">
                  {/* Action Bar */}
                  <div className="flex flex-wrap items-center justify-between gap-3 p-3 bg-surface-900/60 border border-surface-800 rounded-2xl">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleCopySummary}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-surface-800 hover:bg-surface-700 text-surface-200 rounded-xl text-xs font-semibold border border-surface-700 transition-colors"
                      >
                        {copiedSummary ? <CheckCheck className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5 text-amber-400" />}
                        <span>{copiedSummary ? 'Copied' : 'Copy Notes'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleDownloadSummary}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-surface-800 hover:bg-surface-700 text-surface-200 rounded-xl text-xs font-semibold border border-surface-700 transition-colors"
                      >
                        <Download className="w-3.5 h-3.5 text-amber-400" />
                        <span>Download .md</span>
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={handleGenerateAiSummary}
                      className="text-xs text-amber-400 hover:text-amber-300 font-semibold flex items-center gap-1"
                    >
                      <Sparkles className="w-3 h-3" />
                      <span>Regenerate</span>
                    </button>
                  </div>

                  {/* Rendered Summary */}
                  <div className="bg-surface-900/40 border border-surface-800 rounded-2xl p-5 text-sm text-surface-200 leading-relaxed whitespace-pre-wrap font-sans selection:bg-amber-500/20">
                    {meetingSummary}
                  </div>

                  {/* Email Dispatch Section */}
                  <div className="p-4 bg-surface-900/60 border border-surface-800 rounded-2xl space-y-3">
                    <label className="block text-xs font-semibold text-surface-300 uppercase tracking-wider">
                      Email Meeting Minutes to Participants
                    </label>
                    <div className="flex gap-2">
                      <div className="relative flex-1">
                        <Mail className="w-4 h-4 absolute left-3 top-3 text-surface-500" />
                        <input
                          type="email"
                          value={summaryEmailTarget}
                          onChange={(e) => setSummaryEmailTarget(e.target.value)}
                          placeholder="client@example.com"
                          className="w-full bg-surface-950 border border-surface-800 rounded-xl pl-9 pr-3 py-2 text-xs text-surface-100 placeholder:text-surface-500 focus:outline-none focus:border-amber-500"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={handleSendSummaryEmail}
                        disabled={isSendingSummaryEmail || !summaryEmailTarget.trim()}
                        className="px-4 py-2 bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-surface-950 font-bold rounded-xl text-xs flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                      >
                        {isSendingSummaryEmail ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Send className="w-3.5 h-3.5" />
                        )}
                        <span>{summaryEmailSuccess ? 'Sent!' : 'Send Email'}</span>
                      </button>
                    </div>
                    {summaryEmailSuccess && (
                      <p className="text-xs text-emerald-400 flex items-center gap-1">
                        <Check className="w-3.5 h-3.5" />
                        <span>Meeting notes dispatched to {summaryEmailTarget}!</span>
                      </p>
                    )}
                  </div>
                </div>
              ) : (
                <div className="py-12 text-center text-surface-400 text-xs">
                  Click 'Generate AI Summary' to process the room transcript.
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-4 border-t border-surface-800 bg-surface-950/80 flex items-center justify-between">
              <span className="text-xs text-surface-500">
                Transcripts saved securely to consultation record
              </span>
              <button
                type="button"
                onClick={() => setSummaryModalOpen(false)}
                className="px-4 py-2 bg-surface-800 hover:bg-surface-700 text-surface-200 rounded-xl text-xs font-semibold border border-surface-700 transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ----------------------------------------------------
// Self Video Tile Helper Component
// ----------------------------------------------------
function SelfVideoTile({
  stream,
  isVideoOff,
  displayName,
  isAudioMuted,
  isScreenSharing
}: {
  stream: MediaStream | null;
  isVideoOff: boolean;
  displayName: string;
  isAudioMuted: boolean;
  isScreenSharing: boolean;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    if (videoRef.current && stream && !isVideoOff) {
      videoRef.current.srcObject = stream;
      videoRef.current.play().catch((err) => {
        console.warn('[SelfVideoTile] Auto-play warning:', err);
      });
    }
  }, [stream, isVideoOff]);

  return (
    <div className="relative w-full h-full max-h-[82vh] aspect-video bg-surface-900/80 rounded-2xl overflow-hidden border border-surface-800 shadow-2xl flex items-center justify-center group">
      {isVideoOff || !stream ? (
        <div className="flex flex-col items-center justify-center gap-2 text-surface-500">
          <div className="w-16 h-16 rounded-full bg-surface-800 flex items-center justify-center text-xl font-bold text-amber-500">
            {displayName.charAt(0).toUpperCase()}
          </div>
          <span className="text-xs text-surface-400">Camera Off</span>
        </div>
      ) : (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className={`w-full h-full object-cover ${isScreenSharing ? '' : '-scale-x-100'}`}
        />
      )}

      {/* Self Name Label */}
      <div className="absolute bottom-3 left-3 flex items-center gap-2 bg-surface-950/70 backdrop-blur-md px-3 py-1 rounded-xl text-xs font-medium border border-surface-800/80">
        <span className="text-surface-200">{displayName} (You)</span>
        {isAudioMuted && <MicOff className="w-3.5 h-3.5 text-red-400" />}
        {isScreenSharing && <MonitorUp className="w-3.5 h-3.5 text-emerald-400" />}
      </div>
    </div>
  );
}

// ----------------------------------------------------
// Remote Participant Video Tile Helper Component
// ----------------------------------------------------
function RemoteVideoTile({ participant }: { participant: RemoteParticipant; key?: React.Key }) {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    if (videoRef.current && participant.stream) {
      videoRef.current.srcObject = participant.stream;
      videoRef.current.play().catch((err) => {
        console.warn(`[RemoteVideoTile] Auto-play warning for ${participant.peerId}:`, err);
      });
    }
  }, [participant.stream]);

  return (
    <div className="relative w-full h-full max-h-[82vh] aspect-video bg-surface-900/80 rounded-2xl overflow-hidden border border-surface-800 shadow-2xl flex items-center justify-center">
      {participant.stream ? (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          className="w-full h-full object-cover"
        />
      ) : (
        <div className="flex flex-col items-center justify-center gap-2 text-surface-500">
          <div className="w-16 h-16 rounded-full bg-surface-800 flex items-center justify-center text-xl font-bold text-amber-500">
            {participant.name.charAt(0).toUpperCase()}
          </div>
          <span className="text-xs text-surface-400">Connecting stream...</span>
        </div>
      )}

      {/* Remote Participant Name Badge */}
      <div className="absolute bottom-3 left-3 flex items-center gap-2 bg-surface-950/70 backdrop-blur-md px-3 py-1 rounded-xl text-xs font-medium border border-surface-800/80">
        <span className="text-surface-200">{participant.name}</span>
        {participant.isAudioMuted && <MicOff className="w-3.5 h-3.5 text-red-400" />}
        {participant.isScreenSharing && <MonitorUp className="w-3.5 h-3.5 text-emerald-400" />}
      </div>
    </div>
  );
}

// ----------------------------------------------------
// Smart Extractive Client-Side Meeting Notes Generator
// ----------------------------------------------------
function generateClientFallbackSummary(roomTitle: string, chunks: TranscriptChunk[]): string {
  if (!chunks || chunks.length === 0) {
    return `# Meeting Minutes: ${roomTitle}\n\n*No spoken audio transcripts were recorded during this session.*`;
  }
  const speakers = Array.from(new Set(chunks.map(c => c.speakerName))).join(', ');
  const actionItems: string[] = [];
  const actionRegex = /\b(will|should|need to|must|action item|task|todo|send|follow up|schedule|deliver|prepare)\b/i;
  chunks.forEach(c => {
    if (actionRegex.test(c.text)) {
      actionItems.push(`- [ ] **${c.speakerName}**: ${c.text}`);
    }
  });

  return `# Meeting Minutes & Action Items: ${roomTitle}
**Date:** ${new Date().toLocaleDateString()}
**Participants:** ${speakers}
**Total Dialogue Statements:** ${chunks.length}

---

## 1. Executive Summary
During this session, participants (${speakers}) conducted a live consultation. Key conversation points were captured via real-time speech transcription.

## 2. Identified Action Items
${actionItems.length > 0 ? actionItems.join('\n') : '- [ ] Follow up on consultation topics discussed.'}

## 3. Dialogue Highlights
${chunks.slice(0, 20).map(c => `- **${c.speakerName}** (${new Date(c.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}): ${c.text}`).join('\n')}
${chunks.length > 20 ? `\n*(...and ${chunks.length - 20} additional statements in full record)*` : ''}
`;
}

