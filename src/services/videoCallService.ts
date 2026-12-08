import Peer, { MediaConnection, DataConnection } from 'peerjs';
import { db } from '../utils/firebase';
import {
  collection,
  doc,
  setDoc,
  deleteDoc,
  updateDoc,
  onSnapshot,
  Unsubscribe
} from 'firebase/firestore';

export interface ParticipantInfo {
  peerId: string;
  name: string;
  role: 'host' | 'client' | 'guest';
  isAudioMuted: boolean;
  isVideoOff: boolean;
  isScreenSharing: boolean;
  stream?: MediaStream;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  timestamp: number;
}

export type StreamCallback = (peerId: string, stream: MediaStream, info?: Partial<ParticipantInfo>) => void;
export type PeerLeaveCallback = (peerId: string) => void;
export type MessageCallback = (msg: ChatMessage) => void;
export type PeerUpdateCallback = (peerId: string, info: Partial<ParticipantInfo>) => void;
export type TranscriptChunkCallback = (chunk: any) => void;
export type InterimCaptionCallback = (payload: { speakerName: string; text: string }) => void;

class VideoCallService {
  private peer: Peer | null = null;
  private localStream: MediaStream | null = null;
  private screenStream: MediaStream | null = null;
  private activeMediaCalls = new Map<string, MediaConnection>();
  private activeDataConns = new Map<string, DataConnection>();
  private callRetryTimeouts = new Map<string, any>();
  private retryCounts = new Map<string, number>();
  private fallbackDialTimers = new Map<string, any>();
  private heartbeatInterval: any = null;
  private hasReceivedStreamFrom = new Set<string>();
  private currentRoomId: string | null = null;
  private myPeerId: string | null = null;
  private myName: string = 'Participant';
  private myRole: 'host' | 'client' | 'guest' = 'guest';
  private isAudioMuted: boolean = false;
  private isVideoOff: boolean = false;
  private isScreenSharing: boolean = false;
  private currentVideoDeviceId: string | null = null;
  private knownPeersInRoom = new Set<string>();
  private unsubscribeRoster: Unsubscribe | null = null;

  private onStreamCallback: StreamCallback | null = null;
  private onPeerLeaveCallback: PeerLeaveCallback | null = null;
  private onMessageCallback: MessageCallback | null = null;
  private onPeerUpdateCallback: PeerUpdateCallback | null = null;
  private onTranscriptCallback: TranscriptChunkCallback | null = null;
  private onInterimCaptionCallback: InterimCaptionCallback | null = null;

  public async getAvailableVideoDevices(): Promise<MediaDeviceInfo[]> {
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      return devices.filter(d => d.kind === 'videoinput');
    } catch (err) {
      console.warn('Could not enumerate video devices:', err);
      return [];
    }
  }

  public getLocalStream(): MediaStream | null {
    return this.localStream;
  }

  public getMyPeerId(): string | null {
    return this.myPeerId;
  }

  public setMediaEnabled(video: boolean, audio: boolean) {
    this.isVideoOff = !video;
    this.isAudioMuted = !audio;
    if (this.localStream) {
      this.localStream.getVideoTracks().forEach(t => { t.enabled = video; });
      this.localStream.getAudioTracks().forEach(t => { t.enabled = audio; });
    }
    this.broadcastSelfState();
  }

  public async getLocalMedia(video = true, audio = true, videoDeviceId?: string): Promise<MediaStream> {
    if (this.localStream) {
      const hasLiveVideo = this.localStream.getVideoTracks().some(t => t.readyState === 'live');
      const hasLiveAudio = this.localStream.getAudioTracks().some(t => t.readyState === 'live');
      const currentTrackDeviceId = this.localStream.getVideoTracks()[0]?.getSettings()?.deviceId;
      
      if (
        (hasLiveVideo || hasLiveAudio) &&
        (!videoDeviceId || videoDeviceId === this.currentVideoDeviceId || videoDeviceId === currentTrackDeviceId)
      ) {
        return this.localStream;
      }

      // If requested a different video device, release previous video tracks cleanly
      if (videoDeviceId && videoDeviceId !== this.currentVideoDeviceId) {
        this.localStream.getVideoTracks().forEach(t => t.stop());
      }
    }

    if (videoDeviceId) {
      this.currentVideoDeviceId = videoDeviceId;
    }

    const videoConstraints: MediaTrackConstraints | boolean = video
      ? (this.currentVideoDeviceId
          ? { deviceId: { exact: this.currentVideoDeviceId }, width: { ideal: 1280 }, height: { ideal: 720 } }
          : { width: { ideal: 1280 }, height: { ideal: 720 } })
      : false;

    try {
      this.localStream = await navigator.mediaDevices.getUserMedia({
        video: videoConstraints,
        audio: audio ? { echoCancellation: true, noiseSuppression: true, autoGainControl: true } : false
      });
      return this.localStream;
    } catch (err: any) {
      console.warn('Failed to get video+audio with ideal constraints, trying basic constraints:', err);
      try {
        const fallbackVideoConstraints = video
          ? (this.currentVideoDeviceId ? { deviceId: this.currentVideoDeviceId } : true)
          : false;

        this.localStream = await navigator.mediaDevices.getUserMedia({
          video: fallbackVideoConstraints,
          audio: audio ? true : false
        });
        return this.localStream;
      } catch (err2: any) {
        console.warn('Failed to get video, falling back to audio-only:', err2);
        try {
          this.localStream = await navigator.mediaDevices.getUserMedia({
            video: false,
            audio: audio ? true : false
          });
          this.isVideoOff = true;
          return this.localStream;
        } catch (err3: any) {
          console.warn('Failed to get audio-only, falling back to dummy stream:', err3);
          this.localStream = this.createFallbackStream();
          this.isVideoOff = true;
          this.isAudioMuted = true;
          return this.localStream;
        }
      }
    }
  }

  public async switchCamera(deviceId: string): Promise<MediaStream | null> {
    try {
      this.currentVideoDeviceId = deviceId;

      if (this.localStream) {
        const oldVideoTracks = this.localStream.getVideoTracks();
        oldVideoTracks.forEach(t => t.stop());
      }

      let newStream: MediaStream;
      try {
        newStream = await navigator.mediaDevices.getUserMedia({
          video: { deviceId: { exact: deviceId }, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false
        });
      } catch (e) {
        newStream = await navigator.mediaDevices.getUserMedia({
          video: { deviceId },
          audio: false
        });
      }

      const newVideoTrack = newStream.getVideoTracks()[0];
      if (!newVideoTrack) return null;

      if (this.localStream) {
        this.localStream.getVideoTracks().forEach(t => this.localStream?.removeTrack(t));
        this.localStream.addTrack(newVideoTrack);
      } else {
        this.localStream = newStream;
      }

      this.activeMediaCalls.forEach((call) => {
        const senders = (call as any).peerConnection?.getSenders?.();
        if (senders) {
          const videoSender = senders.find((s: any) => s.track && s.track.kind === 'video');
          if (videoSender) {
            videoSender.replaceTrack(newVideoTrack);
          }
        }
      });

      this.isVideoOff = false;
      this.broadcastSelfState();

      return this.localStream;
    } catch (err) {
      console.error('Failed to switch camera device:', err);
      return null;
    }
  }

  public registerCallbacks({
    onStream,
    onPeerLeave,
    onMessage,
    onPeerUpdate,
    onTranscript,
    onInterimCaption
  }: {
    onStream?: StreamCallback;
    onPeerLeave?: PeerLeaveCallback;
    onMessage?: MessageCallback;
    onPeerUpdate?: PeerUpdateCallback;
    onTranscript?: TranscriptChunkCallback;
    onInterimCaption?: InterimCaptionCallback;
  }) {
    if (onStream) this.onStreamCallback = onStream;
    if (onPeerLeave) this.onPeerLeaveCallback = onPeerLeave;
    if (onMessage) this.onMessageCallback = onMessage;
    if (onPeerUpdate) this.onPeerUpdateCallback = onPeerUpdate;
    if (onTranscript) this.onTranscriptCallback = onTranscript;
    if (onInterimCaption) this.onInterimCaptionCallback = onInterimCaption;
  }

  public setCallbacks(callbacks: Parameters<VideoCallService['registerCallbacks']>[0]) {
    this.registerCallbacks(callbacks);
  }

  public initRoom(roomId: string, displayName: string, role: 'host' | 'client' | 'guest' = 'guest'): Promise<string> {
    return new Promise((resolve, reject) => {
      // Clean up previous peer network connections without terminating local media tracks
      this.leaveRoom(false);

      const sanitizedRoom = roomId.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '');
      this.currentRoomId = sanitizedRoom;
      this.myName = displayName || 'Guest';
      this.myRole = role;

      // Unique peer ID for this participant session avoids broker collision
      const randomId = Math.random().toString(36).substring(2, 9);
      const myGeneratedPeerId = `p_${sanitizedRoom}_${randomId}`;

      const peerConfig = {
        debug: 0,
        config: {
          iceServers: [
            { urls: 'stun:stun.l.google.com:19302' },
            { urls: 'stun:stun1.l.google.com:19302' },
            { urls: 'stun:stun2.l.google.com:19302' },
            { urls: 'stun:stun.cloudflare.com:3478' },
            { urls: 'stun:global.stun.twilio.com:3478' },
            // Public Open Relay TURN servers to traverse mobile cellular symmetric NAT
            {
              urls: 'turn:openrelay.metered.ca:80',
              username: 'openrelayproject',
              credential: 'openrelayproject'
            },
            {
              urls: 'turn:openrelay.metered.ca:443',
              username: 'openrelayproject',
              credential: 'openrelayproject'
            },
            {
              urls: 'turn:openrelay.metered.ca:443?transport=tcp',
              username: 'openrelayproject',
              credential: 'openrelayproject'
            }
          ]
        }
      };

      this.myPeerId = myGeneratedPeerId;

      // Register presence in Firestore room roster immediately (<20ms)
      this.registerPresenceInFirestore(sanitizedRoom, myGeneratedPeerId);

      // Start heartbeat every 10s to keep roster fresh
      if (this.heartbeatInterval) clearInterval(this.heartbeatInterval);
      this.heartbeatInterval = setInterval(async () => {
        if (this.currentRoomId && this.myPeerId) {
          try {
            const pRef = doc(db, 'video_rooms', this.currentRoomId, 'participants', this.myPeerId);
            await updateDoc(pRef, { lastSeen: Date.now() });
          } catch (e) {
            // ignore
          }
        }
      }, 10000);

      // Subscribe to room participants roster in real time
      this.subscribeToRoster(sanitizedRoom);

      // Register page unload listeners to cleanly exit roster
      const handleWindowUnload = () => {
        this.leaveRoom(true);
      };
      window.addEventListener('beforeunload', handleWindowUnload, { once: true });
      window.addEventListener('pagehide', handleWindowUnload, { once: true });

      // Connect to PeerJS broker asynchronously
      try {
        const peer = new Peer(myGeneratedPeerId, peerConfig);

        peer.on('open', (id) => {
          this.peer = peer;
          this.myPeerId = id;
          this.setupPeerListeners(peer);
          console.log(`[VideoCallService] Connected to PeerJS broker as: ${id}`);
          // Dial any already known peers
          this.knownPeersInRoom.forEach((remotePeerId) => {
            if (!this.activeMediaCalls.has(remotePeerId)) {
              if (this.myPeerId && this.myPeerId > remotePeerId) {
                this.callPeer(remotePeerId);
              } else if (!this.fallbackDialTimers.has(remotePeerId)) {
                const fallbackTimer = setTimeout(() => {
                  this.fallbackDialTimers.delete(remotePeerId);
                  if (!this.hasReceivedStreamFrom.has(remotePeerId) && this.knownPeersInRoom.has(remotePeerId)) {
                    this.callPeer(remotePeerId);
                  }
                }, 3000);
                this.fallbackDialTimers.set(remotePeerId, fallbackTimer);
              }
            }
          });
        });

        peer.on('error', (err: any) => {
          console.warn('[VideoCallService] PeerJS non-fatal warning/error:', err);
          if (err.type === 'peer-unavailable' && err.message) {
            const match = err.message.match(/peer\s+([a-zA-Z0-9_-]+)/i);
            if (match && match[1]) {
              const failedPeer = match[1];
              this.activeMediaCalls.delete(failedPeer);
              this.scheduleRetry(failedPeer);
            }
          }
        });
      } catch (peerErr) {
        console.warn('[VideoCallService] Peer creation warning:', peerErr);
      }

      // Resolve room immediately so UI enters conference without waiting for broker handshake
      resolve(myGeneratedPeerId);
    });
  }

  private async registerPresenceInFirestore(roomId: string, peerId: string) {
    try {
      const participantRef = doc(db, 'video_rooms', roomId, 'participants', peerId);
      await setDoc(participantRef, {
        peerId,
        name: this.myName,
        role: this.myRole,
        isAudioMuted: this.isAudioMuted,
        isVideoOff: this.isVideoOff,
        isScreenSharing: this.isScreenSharing,
        joinedAt: Date.now(),
        lastSeen: Date.now()
      });
    } catch (err) {
      console.warn('[VideoCallService] Failed to set participant in Firestore:', err);
    }
  }

  private scheduleRetry(remotePeerId: string) {
    if (!this.knownPeersInRoom.has(remotePeerId)) return;
    if (this.hasReceivedStreamFrom.has(remotePeerId)) return;

    const currentRetries = this.retryCounts.get(remotePeerId) || 0;
    if (currentRetries >= 6) {
      console.warn(`[VideoCallService] Max retry attempts reached for ${remotePeerId}`);
      return;
    }

    if (this.callRetryTimeouts.has(remotePeerId)) {
      clearTimeout(this.callRetryTimeouts.get(remotePeerId));
    }

    this.retryCounts.set(remotePeerId, currentRetries + 1);
    const delay = Math.min(1200 * Math.pow(1.4, currentRetries), 5000) + Math.random() * 400;
    console.log(`[VideoCallService] Scheduling dial retry #${currentRetries + 1} for ${remotePeerId} in ${Math.round(delay)}ms`);

    const timeout = setTimeout(() => {
      this.callRetryTimeouts.delete(remotePeerId);
      if (this.knownPeersInRoom.has(remotePeerId) && !this.hasReceivedStreamFrom.has(remotePeerId)) {
        this.activeMediaCalls.delete(remotePeerId);
        this.callPeer(remotePeerId);
      }
    }, delay);

    this.callRetryTimeouts.set(remotePeerId, timeout);
  }

  private subscribeToRoster(roomId: string) {
    if (this.unsubscribeRoster) {
      this.unsubscribeRoster();
      this.unsubscribeRoster = null;
    }

    const participantsColl = collection(db, 'video_rooms', roomId, 'participants');
    this.unsubscribeRoster = onSnapshot(participantsColl, (snapshot) => {
      const activePeers = new Set<string>();
      const now = Date.now();

      snapshot.docs.forEach((d) => {
        const data = d.data() as ParticipantInfo & { lastSeen?: number; joinedAt?: number };
        const remotePeerId = data.peerId || d.id;

        if (remotePeerId === this.myPeerId) {
          // self
          return;
        }

        // Only prune if participant is older than 2 hours without activity
        const lastActivity = data.lastSeen || data.joinedAt || 0;
        if (lastActivity && (now - lastActivity > 7200000)) {
          return;
        }

        activePeers.add(remotePeerId);
        this.knownPeersInRoom.add(remotePeerId);

        // Notify UI immediately so participant tile & name render instantly (<50ms)!
        if (this.onPeerUpdateCallback) {
          this.onPeerUpdateCallback(remotePeerId, {
            peerId: remotePeerId,
            name: data.name || 'Participant',
            role: data.role || 'guest',
            isAudioMuted: data.isAudioMuted ?? false,
            isVideoOff: data.isVideoOff ?? false,
            isScreenSharing: data.isScreenSharing ?? false
          });
        }

        // WebRTC Dialing:
        // Use deterministic ordering: higher peer ID dials lower peer ID
        if (!this.activeMediaCalls.has(remotePeerId) && this.myPeerId && this.myPeerId > remotePeerId) {
          console.log(`[VideoCallService] Initiating P2P media call to peer: ${remotePeerId}`);
          this.callPeer(remotePeerId);
        } else if (!this.activeMediaCalls.has(remotePeerId) && !this.fallbackDialTimers.has(remotePeerId)) {
          // Bidirectional safety: if higher peer has a delay or connection blip, fallback dial after 4s
          const fallbackTimer = setTimeout(() => {
            this.fallbackDialTimers.delete(remotePeerId);
            if (!this.hasReceivedStreamFrom.has(remotePeerId) && this.knownPeersInRoom.has(remotePeerId)) {
              console.log(`[VideoCallService] Fallback timer triggered for ${remotePeerId}, initiating call...`);
              this.activeMediaCalls.delete(remotePeerId);
              this.callPeer(remotePeerId);
            }
          }, 4000);
          this.fallbackDialTimers.set(remotePeerId, fallbackTimer);
        }
      });

      // Cleanup peers who left the room
      this.knownPeersInRoom.forEach((knownPeerId) => {
        if (!activePeers.has(knownPeerId)) {
          console.log(`[VideoCallService] Peer left according to roster: ${knownPeerId}`);
          const call = this.activeMediaCalls.get(knownPeerId);
          if (call) {
            call.close();
            this.activeMediaCalls.delete(knownPeerId);
          }
          const conn = this.activeDataConns.get(knownPeerId);
          if (conn) {
            conn.close();
            this.activeDataConns.delete(knownPeerId);
          }
          if (this.callRetryTimeouts.has(knownPeerId)) {
            clearTimeout(this.callRetryTimeouts.get(knownPeerId));
            this.callRetryTimeouts.delete(knownPeerId);
          }
          if (this.fallbackDialTimers.has(knownPeerId)) {
            clearTimeout(this.fallbackDialTimers.get(knownPeerId));
            this.fallbackDialTimers.delete(knownPeerId);
          }
          this.retryCounts.delete(knownPeerId);
          this.hasReceivedStreamFrom.delete(knownPeerId);
          this.knownPeersInRoom.delete(knownPeerId);
          if (this.onPeerLeaveCallback) {
            this.onPeerLeaveCallback(knownPeerId);
          }
        }
      });
    }, (error) => {
      console.warn('[VideoCallService] Roster snapshot error:', error);
    });
  }

  private setupPeerListeners(peerInstance: Peer) {
    peerInstance.on('call', (mediaCall) => {
      console.log(`[VideoCallService] Incoming call from: ${mediaCall.peer}`);
      let streamToSend = this.screenStream || this.localStream;
      if (!streamToSend) {
        streamToSend = this.createFallbackStream();
      }
      mediaCall.answer(streamToSend);
      this.setupMediaCallListeners(mediaCall);
    });

    peerInstance.on('connection', (dataConn) => {
      console.log(`[VideoCallService] Incoming data connection from: ${dataConn.peer}`);
      this.setupDataConnectionListeners(dataConn);
    });
  }

  private setupMediaCallListeners(mediaCall: MediaConnection) {
    this.activeMediaCalls.set(mediaCall.peer, mediaCall);
    this.knownPeersInRoom.add(mediaCall.peer);

    mediaCall.on('stream', (remoteStream) => {
      console.log(`[VideoCallService] Received remote stream from: ${mediaCall.peer}`);
      this.hasReceivedStreamFrom.add(mediaCall.peer);
      this.retryCounts.delete(mediaCall.peer);
      if (this.callRetryTimeouts.has(mediaCall.peer)) {
        clearTimeout(this.callRetryTimeouts.get(mediaCall.peer));
        this.callRetryTimeouts.delete(mediaCall.peer);
      }
      if (this.fallbackDialTimers.has(mediaCall.peer)) {
        clearTimeout(this.fallbackDialTimers.get(mediaCall.peer));
        this.fallbackDialTimers.delete(mediaCall.peer);
      }
      if (this.onStreamCallback) {
        this.onStreamCallback(mediaCall.peer, remoteStream);
      }
    });

    mediaCall.on('close', () => {
      console.log(`[VideoCallService] Call closed with peer: ${mediaCall.peer}`);
      this.activeMediaCalls.delete(mediaCall.peer);
      this.hasReceivedStreamFrom.delete(mediaCall.peer);
      if (this.knownPeersInRoom.has(mediaCall.peer)) {
        this.scheduleRetry(mediaCall.peer);
      } else if (this.onPeerLeaveCallback) {
        this.onPeerLeaveCallback(mediaCall.peer);
      }
    });

    mediaCall.on('error', (err) => {
      console.warn(`[VideoCallService] MediaCall error with peer ${mediaCall.peer}:`, err);
      this.activeMediaCalls.delete(mediaCall.peer);
      this.hasReceivedStreamFrom.delete(mediaCall.peer);
      this.scheduleRetry(mediaCall.peer);
    });
  }

  private setupDataConnectionListeners(dataConn: DataConnection) {
    this.activeDataConns.set(dataConn.peer, dataConn);
    this.knownPeersInRoom.add(dataConn.peer);

    dataConn.on('open', () => {
      console.log(`[VideoCallService] Data connection opened with: ${dataConn.peer}`);
      this.broadcastSelfState(dataConn);
    });

    dataConn.on('data', (data: any) => {
      if (!data || typeof data !== 'object') return;

      if (data.type === 'chat_message' && this.onMessageCallback) {
        this.onMessageCallback(data.payload);
      } else if (data.type === 'peer_state' && this.onPeerUpdateCallback) {
        this.onPeerUpdateCallback(dataConn.peer, data.payload);
      } else if (data.type === 'transcript_chunk' && this.onTranscriptCallback) {
        this.onTranscriptCallback(data.payload);
      } else if (data.type === 'interim_caption' && this.onInterimCaptionCallback) {
        this.onInterimCaptionCallback(data.payload);
      }
    });

    dataConn.on('close', () => {
      this.activeDataConns.delete(dataConn.peer);
    });
  }

  private createFallbackStream(): MediaStream {
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 320;
      canvas.height = 240;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#111111';
        ctx.fillRect(0, 0, 320, 240);
      }
      return (canvas as any).captureStream ? (canvas as any).captureStream(1) : new MediaStream();
    } catch (e) {
      return new MediaStream();
    }
  }

  public callPeer(remotePeerId: string) {
    if (!this.peer || !this.peer.open || !this.myPeerId || remotePeerId === this.myPeerId) return;
    if (this.activeMediaCalls.has(remotePeerId)) return;

    let streamToSend = this.screenStream || this.localStream;
    if (!streamToSend) {
      streamToSend = this.createFallbackStream();
    }

    console.log(`[VideoCallService] Dialing remote peer: ${remotePeerId}`);
    try {
      const mediaCall = this.peer.call(remotePeerId, streamToSend);
      if (mediaCall) {
        this.setupMediaCallListeners(mediaCall);
      }
    } catch (err) {
      console.warn('Call peer error:', err);
    }

    try {
      const dataConn = this.peer.connect(remotePeerId);
      if (dataConn) {
        this.setupDataConnectionListeners(dataConn);
      }
    } catch (err) {
      console.warn('Data connect peer error:', err);
    }
  }

  public broadcastChatMessage(text: string) {
    if (!text.trim()) return null;

    const msg: ChatMessage = {
      id: `msg_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      senderId: this.myPeerId || 'self',
      senderName: this.myName,
      text: text.trim(),
      timestamp: Date.now()
    };

    const payload = {
      type: 'chat_message',
      payload: msg
    };

    this.activeDataConns.forEach((conn) => {
      if (conn.open) {
        conn.send(payload);
      }
    });

    return msg;
  }

  public broadcastTranscriptChunk(chunk: any) {
    const payload = {
      type: 'transcript_chunk',
      payload: chunk
    };
    this.activeDataConns.forEach((conn) => {
      if (conn.open) {
        conn.send(payload);
      }
    });
  }

  public broadcastInterimCaption(speakerName: string, text: string) {
    const payload = {
      type: 'interim_caption',
      payload: { speakerName, text }
    };
    this.activeDataConns.forEach((conn) => {
      if (conn.open) {
        conn.send(payload);
      }
    });
  }

  public async broadcastSelfState(targetConn?: DataConnection) {
    const payload = {
      type: 'peer_state',
      payload: {
        peerId: this.myPeerId,
        name: this.myName,
        isAudioMuted: this.isAudioMuted,
        isVideoOff: this.isVideoOff,
        isScreenSharing: this.isScreenSharing
      }
    };

    if (targetConn && targetConn.open) {
      targetConn.send(payload);
    } else {
      this.activeDataConns.forEach((conn) => {
        if (conn.open) {
          conn.send(payload);
        }
      });
    }

    if (this.currentRoomId && this.myPeerId) {
      try {
        const participantRef = doc(db, 'video_rooms', this.currentRoomId, 'participants', this.myPeerId);
        await updateDoc(participantRef, {
          isAudioMuted: this.isAudioMuted,
          isVideoOff: this.isVideoOff,
          isScreenSharing: this.isScreenSharing
        });
      } catch (err) {
        // Document might not exist yet if joining
      }
    }
  }

  public toggleAudio(): boolean {
    if (!this.localStream) return false;
    const audioTrack = this.localStream.getAudioTracks()[0];
    if (audioTrack) {
      audioTrack.enabled = !audioTrack.enabled;
      this.isAudioMuted = !audioTrack.enabled;
      this.broadcastSelfState();
      return audioTrack.enabled;
    }
    return false;
  }

  public toggleVideo(): boolean {
    if (!this.localStream) return false;
    const videoTrack = this.localStream.getVideoTracks()[0];
    if (videoTrack) {
      videoTrack.enabled = !videoTrack.enabled;
      this.isVideoOff = !videoTrack.enabled;
      this.broadcastSelfState();
      return videoTrack.enabled;
    }
    return false;
  }

  public async startScreenShare(): Promise<MediaStream | null> {
    try {
      this.screenStream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: true
      });

      const screenTrack = this.screenStream.getVideoTracks()[0];

      this.activeMediaCalls.forEach((call) => {
        const senders = (call as any).peerConnection?.getSenders?.();
        if (senders) {
          const videoSender = senders.find((s: any) => s.track && s.track.kind === 'video');
          if (videoSender) {
            videoSender.replaceTrack(screenTrack);
          }
        }
      });

      this.isScreenSharing = true;
      this.broadcastSelfState();

      screenTrack.onended = () => {
        this.stopScreenShare();
      };

      return this.screenStream;
    } catch (err) {
      console.warn('Screen share canceled or denied:', err);
      return null;
    }
  }

  public stopScreenShare() {
    if (this.screenStream) {
      this.screenStream.getTracks().forEach((track) => track.stop());
      this.screenStream = null;
    }

    if (this.localStream) {
      const cameraTrack = this.localStream.getVideoTracks()[0];
      this.activeMediaCalls.forEach((call) => {
        const senders = (call as any).peerConnection?.getSenders?.();
        if (senders && cameraTrack) {
          const videoSender = senders.find((s: any) => s.track && s.track.kind === 'video');
          if (videoSender) {
            videoSender.replaceTrack(cameraTrack);
          }
        }
      });
    }

    this.isScreenSharing = false;
    this.broadcastSelfState();
  }

  public async leaveRoom(stopMedia: boolean = true) {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
      this.heartbeatInterval = null;
    }
    this.callRetryTimeouts.forEach(t => clearTimeout(t));
    this.callRetryTimeouts.clear();
    this.fallbackDialTimers.forEach(t => clearTimeout(t));
    this.fallbackDialTimers.clear();
    this.retryCounts.clear();
    this.hasReceivedStreamFrom.clear();

    if (this.unsubscribeRoster) {
      this.unsubscribeRoster();
      this.unsubscribeRoster = null;
    }

    if (this.currentRoomId && this.myPeerId) {
      try {
        await deleteDoc(doc(db, 'video_rooms', this.currentRoomId, 'participants', this.myPeerId));
      } catch (err) {
        // ignore
      }
    }

    if (this.screenStream) {
      this.screenStream.getTracks().forEach((track) => track.stop());
      this.screenStream = null;
    }

    if (stopMedia && this.localStream) {
      this.localStream.getTracks().forEach((track) => track.stop());
      this.localStream = null;
    }

    this.activeMediaCalls.forEach((call) => {
      try {
        call.close();
      } catch (e) {
        // ignore
      }
    });
    this.activeMediaCalls.clear();

    this.activeDataConns.forEach((conn) => {
      try {
        conn.close();
      } catch (e) {
        // ignore
      }
    });
    this.activeDataConns.clear();
    this.knownPeersInRoom.clear();

    if (this.peer) {
      try {
        this.peer.destroy();
      } catch (e) {
        // ignore
      }
      this.peer = null;
    }

    this.currentRoomId = null;
    this.myPeerId = null;
    if (stopMedia) {
      this.isAudioMuted = false;
      this.isVideoOff = false;
    }
    this.isScreenSharing = false;
  }
}

export const videoCallService = new VideoCallService();
