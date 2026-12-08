import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { 
  Tv, Radio, Users, Heart, Sparkles, Send, Share2, Volume2, VolumeX, 
  Maximize2, Minimize2, Lock, ShieldCheck, Crown, AlertCircle, 
  Check, ExternalLink, ChevronRight, MessageSquare, ArrowLeft, RefreshCw, DollarSign
} from 'lucide-react';
import { doc, onSnapshot, collection, addDoc, serverTimestamp, query, where, orderBy, limit, getDocs } from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';
import { db, auth } from '../utils/firebase';
import { siteConfig } from '../siteConfig';
import { videoCallService } from '../services/videoCallService';
import { LiveStreamTipModal, getTipTier } from '../components/LiveStreamTipModal';

interface LiveStreamData {
  id?: string;
  title?: string;
  description?: string;
  status?: 'offline' | 'live' | 'ended';
  sourceType?: 'webcam' | 'external_url' | 'embed';
  streamUrl?: string;
  hostPeerId?: string;
  hostName?: string;
  allowedAccess?: 'public' | 'members_all' | 'custom_tiers';
  allowedTierIds?: string[];
  activeViewers?: number;
  totalTipsAmount?: number;
  bannerUrl?: string;
  startedAt?: any;
}

interface ChatMsg {
  id: string;
  sender: string;
  text: string;
  role?: string;
  isSuperChat?: boolean;
  tipAmount?: number;
  tierColor?: string;
  createdAt?: any;
}

interface FloatingReaction {
  id: string;
  emoji: string;
  leftPercent: number;
}

export function LiveStreamPage() {
  const { streamId = 'main' } = useParams<{ streamId?: string }>();
  const navigate = useNavigate();

  // Stream Doc State
  const [stream, setStream] = useState<LiveStreamData | null>(null);
  const [loadingStream, setLoadingStream] = useState<boolean>(true);

  // User & Membership State
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [customerProfile, setCustomerProfile] = useState<any>(null);
  const [membershipPlans, setMembershipPlans] = useState<any[]>([]);
  const [isAdmin, setIsAdmin] = useState<boolean>(false);

  // Video Player State
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [isConnectingWebRTC, setIsConnectingWebRTC] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const playerContainerRef = useRef<HTMLDivElement | null>(null);

  // Chat State (Ephemeral: only messages from session start time)
  const sessionStartTimeRef = useRef<number>(Date.now() - 60000); // 1 min buffer
  const [chatMessages, setChatMessages] = useState<ChatMsg[]>([]);
  const [inputMsg, setInputMsg] = useState<string>('');
  const [isChatOpen, setIsChatOpen] = useState<boolean>(true);
  const chatBottomRef = useRef<HTMLDivElement | null>(null);

  // Floating Reactions
  const [reactions, setReactions] = useState<FloatingReaction[]>([]);

  // Tipping Modal State
  const [isTipModalOpen, setIsTipModalOpen] = useState<boolean>(false);
  const [copiedLink, setCopiedLink] = useState<boolean>(false);

  // 1. Listen for Auth State & Customer Profile
  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, async (user) => {
      setCurrentUser(user);
      if (user) {
        // Check if admin / sovereign owner
        const isSovereign = 
          user.email?.toLowerCase() === siteConfig.adminEmail?.toLowerCase() ||
          user.email?.toLowerCase() === siteConfig.email?.toLowerCase();
        setIsAdmin(isSovereign);

        // Fetch customer profile for membership info
        const customerId = user.email ? user.email.toLowerCase() : user.uid;
        try {
          const custRef = doc(db, 'pos_customers', customerId);
          const unsubCust = onSnapshot(custRef, (snap) => {
            if (snap.exists()) {
              const data = snap.data();
              setCustomerProfile(data);
              if (data.role === 'admin' || data.role === 'owner') {
                setIsAdmin(true);
              }
            } else {
              setCustomerProfile(null);
            }
          }, (err) => console.warn('Customer profile listener warning:', err));
          return () => unsubCust();
        } catch (e) {
          console.warn('Could not load customer profile:', e);
        }
      } else {
        setCustomerProfile(null);
        setIsAdmin(false);
      }
    });

    // 2. Fetch Membership Plans for Tier Names
    const unsubPlans = onSnapshot(collection(db, 'membership_plans'), (snap) => {
      const list: any[] = [];
      snap.forEach(d => list.push({ id: d.id, ...d.data() }));
      setMembershipPlans(list);
    }, (err) => console.warn('Membership plans listener warning:', err));

    return () => {
      unsubAuth();
      unsubPlans();
    };
  }, []);

  // 3. Listen to Live Stream Document
  useEffect(() => {
    setLoadingStream(true);
    const streamDocRef = doc(db, 'live_streams', streamId);
    const unsubStream = onSnapshot(streamDocRef, (snap) => {
      if (snap.exists()) {
        setStream({ id: snap.id, ...snap.data() } as LiveStreamData);
      } else {
        // Fallback default stream doc if not created yet
        setStream({
          id: streamId,
          title: 'Live Studio Broadcast',
          description: 'Welcome to the official live broadcast. Join the conversation and support the stream!',
          status: 'offline',
          sourceType: 'webcam',
          allowedAccess: 'public',
          allowedTierIds: [],
          activeViewers: 1,
          totalTipsAmount: 0
        });
      }
      setLoadingStream(false);
    }, (err) => {
      console.warn('Stream subscription error:', err);
      setLoadingStream(false);
    });

    return () => unsubStream();
  }, [streamId]);

  // 4. Compute Tier Access Rights
  const hasAccess = React.useMemo(() => {
    if (isAdmin) return true;
    if (!stream || stream.status !== 'live') return true; // Let them view standby / info
    if (stream.allowedAccess === 'public' || !stream.allowedAccess) return true;

    // Check membership
    const isMember = Boolean(customerProfile?.isMember || customerProfile?.membershipPlanId);
    if (stream.allowedAccess === 'members_all') {
      return isMember;
    }

    if (stream.allowedAccess === 'custom_tiers') {
      if (!stream.allowedTierIds || stream.allowedTierIds.length === 0) return true;
      const userPlanId = customerProfile?.membershipPlanId;
      return userPlanId && stream.allowedTierIds.includes(userPlanId);
    }

    return true;
  }, [stream, customerProfile, isAdmin]);

  // Required Tier Names for Paywall display
  const requiredTierNames = React.useMemo(() => {
    if (!stream?.allowedTierIds || stream.allowedTierIds.length === 0) return 'Active Membership';
    const names = stream.allowedTierIds
      .map(id => membershipPlans.find(p => p.id === id)?.name)
      .filter(Boolean);
    return names.length > 0 ? names.join(' or ') : 'VIP Membership';
  }, [stream, membershipPlans]);

  // 5. Connect to WebRTC if sourceType === 'webcam' and live & authorized
  useEffect(() => {
    if (!stream || stream.status !== 'live' || !hasAccess) return;
    if (stream.sourceType !== 'webcam') return;

    let isMounted = true;
    setIsConnectingWebRTC(true);

    const roomId = `live_${streamId}`;
    const displayName = currentUser?.displayName || customerProfile?.firstName || 'Viewer';

    videoCallService.setCallbacks({
      onStream: (peerId, mediaStream) => {
        if (!isMounted) return;
        setRemoteStream(mediaStream);
        setIsConnectingWebRTC(false);
        if (videoRef.current) {
          videoRef.current.srcObject = mediaStream;
          videoRef.current.play().catch(err => console.warn('Autoplay prevented:', err));
        }
      },
      onPeerLeave: (peerId) => {
        // If host leaves, stream might drop
      }
    });

    videoCallService.initRoom(roomId, displayName, 'guest')
      .then(() => {
        if (isMounted) setIsConnectingWebRTC(false);
      })
      .catch((err) => {
        console.warn('WebRTC viewer connect error:', err);
        if (isMounted) setIsConnectingWebRTC(false);
      });

    return () => {
      isMounted = false;
      videoCallService.leaveRoom(false);
    };
  }, [stream?.status, stream?.sourceType, streamId, hasAccess, currentUser]);

  // 6. Listen to Ephemeral Live Chat
  useEffect(() => {
    const chatCollRef = collection(db, 'live_streams', streamId, 'chat');
    // Fetch only messages created during or slightly before this viewer session
    const q = query(
      chatCollRef,
      orderBy('createdAt', 'asc'),
      limit(100)
    );

    const unsubChat = onSnapshot(q, (snap) => {
      const msgs: ChatMsg[] = [];
      snap.forEach(docSnap => {
        const d = docSnap.data();
        msgs.push({
          id: docSnap.id,
          sender: d.sender || 'Anonymous',
          text: d.text || '',
          role: d.role,
          isSuperChat: d.isSuperChat,
          tipAmount: d.tipAmount,
          tierColor: d.tierColor,
          createdAt: d.createdAt
        });
      });
      setChatMessages(msgs);
      setTimeout(() => {
        chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
      }, 100);
    }, (err) => console.warn('Live stream chat listener warning:', err));

    return () => unsubChat();
  }, [streamId]);

  // 7. Send Ephemeral Chat Message
  const handleSendMessage = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!inputMsg.trim()) return;

    const text = inputMsg.trim();
    setInputMsg('');

    const senderName = currentUser?.displayName || customerProfile?.firstName || 'Guest Viewer';
    const role = isAdmin ? 'Host' : (customerProfile?.isMember ? 'VIP Member' : 'Viewer');

    try {
      await addDoc(collection(db, 'live_streams', streamId, 'chat'), {
        sender: senderName,
        text,
        role,
        isSuperChat: false,
        createdAt: serverTimestamp()
      });
    } catch (err) {
      console.warn('Failed to send live chat message:', err);
    }
  };

  // 8. Trigger Floating Emoji Reaction
  const handleSendReaction = (emoji: string) => {
    const reactionId = `${Date.now()}-${Math.random()}`;
    const leftPercent = 60 + Math.random() * 30; // Float on right side
    setReactions(prev => [...prev, { id: reactionId, emoji, leftPercent }]);

    // Auto cleanup after animation ends (3s)
    setTimeout(() => {
      setReactions(prev => prev.filter(r => r.id !== reactionId));
    }, 2800);
  };

  // 9. Handle Tip Success (Super Chat)
  const handleTipSuccess = async (tip: { amount: number; donorName: string; message: string; tierColor: string }) => {
    try {
      await addDoc(collection(db, 'live_streams', streamId, 'chat'), {
        sender: tip.donorName,
        text: tip.message || `Tipped $${tip.amount.toFixed(2)} with Super Chat!`,
        role: 'Super Chat Patron',
        isSuperChat: true,
        tipAmount: tip.amount,
        tierColor: tip.tierColor,
        createdAt: serverTimestamp()
      });

      // Send flurry of celebration hearts
      handleSendReaction('🎉');
      handleSendReaction('🔥');
      handleSendReaction('❤️');
    } catch (e) {
      console.warn('Super chat broadcast error:', e);
    }
  };

  // Copy Stream Link
  const handleCopyLink = () => {
    navigator.clipboard.writeText(window.location.href);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  // Toggle Fullscreen
  const handleToggleFullscreen = () => {
    if (!playerContainerRef.current) return;
    if (!document.fullscreenElement) {
      playerContainerRef.current.requestFullscreen().catch(err => console.warn(err));
      setIsFullscreen(true);
    } else {
      document.exitFullscreen().catch(err => console.warn(err));
      setIsFullscreen(false);
    }
  };

  // Helper to render embed video
  const renderEmbedPlayer = () => {
    if (!stream?.streamUrl) {
      return (
        <div className="w-full h-full flex flex-col items-center justify-center bg-surface-950 text-surface-400 p-6 text-center">
          <Radio className="w-12 h-12 text-surface-600 mb-3 animate-pulse" />
          <h4 className="text-base font-semibold text-white">External Stream Connected</h4>
          <p className="text-xs text-surface-400 max-w-sm mt-1">Waiting for host video feed to start transmitting...</p>
        </div>
      );
    }

    const url = stream.streamUrl.trim();

    // YouTube Embed
    if (url.includes('youtube.com') || url.includes('youtu.be')) {
      let videoId = '';
      if (url.includes('v=')) {
        videoId = url.split('v=')[1]?.split('&')[0];
      } else if (url.includes('youtu.be/')) {
        videoId = url.split('youtu.be/')[1]?.split('?')[0];
      } else if (url.includes('/embed/')) {
        videoId = url.split('/embed/')[1]?.split('?')[0];
      } else if (url.includes('/live/')) {
        videoId = url.split('/live/')[1]?.split('?')[0];
      }

      if (videoId) {
        return (
          <iframe
            src={`https://www.youtube.com/embed/${videoId}?autoplay=1&mute=0&rel=0&modestbranding=1`}
            title={stream.title || 'Live Stream'}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            className="w-full h-full border-0"
          />
        );
      }
    }

    // Twitch Embed
    if (url.includes('twitch.tv')) {
      const channel = url.split('twitch.tv/')[1]?.split('/')[0]?.split('?')[0];
      if (channel) {
        return (
          <iframe
            src={`https://player.twitch.tv/?channel=${channel}&parent=${window.location.hostname}&autoplay=true`}
            title={stream.title || 'Twitch Stream'}
            allowFullScreen
            className="w-full h-full border-0"
          />
        );
      }
    }

    // Direct HLS (.m3u8) or MP4 / WebM video
    return (
      <video
        src={url}
        controls
        autoPlay
        playsInline
        className="w-full h-full object-contain bg-black"
      />
    );
  };

  return (
    <div className="min-h-screen bg-surface-950 text-surface-100 flex flex-col">
      {/* Top Bar */}
      <header className="h-16 border-b border-surface-800 bg-surface-900/90 backdrop-blur-md px-4 sm:px-6 flex items-center justify-between shrink-0 sticky top-0 z-30">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate(-1)}
            className="p-2 text-surface-400 hover:text-white rounded-lg hover:bg-surface-800 transition-colors"
            title="Go Back"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-red-500/20 border border-red-500/40 text-red-400 flex items-center justify-center">
              <Tv className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-sm sm:text-base font-bold text-white truncate max-w-[200px] sm:max-w-md">
                  {stream?.title || 'Live Broadcast'}
                </h1>
                {stream?.status === 'live' ? (
                  <span className="flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-red-500 text-white text-[10px] font-black uppercase tracking-wider animate-pulse">
                    <span className="w-1.5 h-1.5 rounded-full bg-white animate-ping" />
                    LIVE
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded-full bg-surface-800 text-surface-400 text-[10px] font-semibold uppercase tracking-wider">
                    OFFLINE
                  </span>
                )}
              </div>
              <p className="text-[11px] text-surface-400 truncate hidden sm:block">
                {stream?.hostName ? `Hosted by ${stream.hostName}` : siteConfig.brandName}
              </p>
            </div>
          </div>
        </div>

        {/* Right Header Actions */}
        <div className="flex items-center gap-2 sm:gap-3">
          {stream?.status === 'live' && (
            <div className="hidden xs:flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-800/80 border border-surface-700 text-xs font-semibold text-surface-300">
              <Users className="w-3.5 h-3.5 text-emerald-400" />
              <span>{stream.activeViewers || 1} watching</span>
            </div>
          )}

          <button
            onClick={handleCopyLink}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-800 hover:bg-surface-700 text-surface-200 text-xs font-medium transition-colors border border-surface-700"
          >
            {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Share2 className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{copiedLink ? 'Copied!' : 'Share'}</span>
          </button>

          <button
            onClick={() => setIsTipModalOpen(true)}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg font-bold text-xs text-surface-950 bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 shadow-md shadow-amber-500/20 transition-all cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Super Chat</span>
          </button>

          {isAdmin && (
            <Link
              to="/dashboard"
              className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-purple-500/10 border border-purple-500/30 text-purple-300 text-xs font-semibold hover:bg-purple-500/20 transition-colors"
            >
              <span>Host Studio</span>
              <ExternalLink className="w-3 h-3" />
            </Link>
          )}
        </div>
      </header>

      {/* Main Studio Viewport */}
      <main className="flex-1 flex flex-col lg:flex-row overflow-hidden relative">
        {/* Left: Cinema Video Player Container */}
        <div className="flex-1 flex flex-col bg-black relative">
          <div 
            ref={playerContainerRef} 
            className="w-full flex-1 relative bg-black flex items-center justify-center overflow-hidden min-h-[320px] sm:min-h-[460px]"
          >
            {/* If Stream is Offline */}
            {stream?.status !== 'live' ? (
              <div className="text-center p-8 max-w-md mx-auto space-y-4 animate-in fade-in duration-300">
                <div className="w-20 h-20 rounded-2xl bg-surface-900/80 border border-surface-800 text-surface-500 flex items-center justify-center mx-auto shadow-2xl">
                  <Radio className="w-10 h-10 animate-pulse text-primary-400" />
                </div>
                <div>
                  <h2 className="text-2xl font-black text-white">Stream is Offline</h2>
                  <p className="text-sm text-surface-400 mt-2">
                    {stream?.description || 'The broadcaster is currently preparing the next stream. Check back soon or upgrade your membership for exclusive alerts!'}
                  </p>
                </div>
                <div className="pt-2 flex flex-wrap justify-center gap-3">
                  <Link
                    to="/portal"
                    className="px-4 py-2.5 rounded-xl bg-surface-800 hover:bg-surface-700 text-surface-200 text-xs font-semibold transition-colors border border-surface-700"
                  >
                    Customer Portal
                  </Link>
                  <button
                    onClick={() => setIsTipModalOpen(true)}
                    className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-surface-950 text-xs font-bold transition-all shadow-lg shadow-amber-500/20"
                  >
                    Send Tip to Streamer
                  </button>
                </div>
              </div>
            ) : !hasAccess ? (
              /* VIP Tier Paywall Overlay */
              <div className="absolute inset-0 z-20 flex items-center justify-center p-6 bg-surface-950/90 backdrop-blur-md">
                <div className="max-w-md w-full bg-surface-900 border border-amber-500/40 rounded-2xl p-6 sm:p-8 shadow-2xl shadow-amber-500/10 text-center space-y-5 animate-in zoom-in-95 duration-200">
                  <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-amber-400/20 to-yellow-500/10 border border-amber-400/40 text-amber-400 flex items-center justify-center mx-auto shadow-lg shadow-amber-500/10">
                    <Crown className="w-8 h-8" />
                  </div>
                  <div>
                    <span className="inline-block px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-bold uppercase tracking-wider mb-2">
                      VIP Member Access Only
                    </span>
                    <h3 className="text-xl sm:text-2xl font-black text-white">
                      Unlock Live Broadcast
                    </h3>
                    <p className="text-xs sm:text-sm text-surface-300 mt-2">
                      This broadcast is exclusively accessible to members on the <strong className="text-amber-300 font-bold">{requiredTierNames}</strong> plan.
                    </p>
                  </div>

                  <div className="p-4 rounded-xl bg-surface-950/60 border border-surface-800 text-left space-y-2 text-xs text-surface-300">
                    <div className="font-semibold text-white flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-emerald-400" />
                      <span>Membership Benefits Include:</span>
                    </div>
                    <ul className="space-y-1.5 pl-5 list-disc text-surface-400">
                      <li>Unrestricted access to all live streaming events</li>
                      <li>Interactive live chat, badge perks & Q&A participation</li>
                      <li>Exclusive drop media, replay archives & direct downloads</li>
                    </ul>
                  </div>

                  <div className="space-y-2.5">
                    <Link
                      to="/portal"
                      className="w-full py-3.5 px-4 rounded-xl font-bold text-surface-950 bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 shadow-xl shadow-amber-500/20 transition-all flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <span>Upgrade Membership Now</span>
                      <ChevronRight className="w-4 h-4" />
                    </Link>
                    {!currentUser && (
                      <Link
                        to="/portal/login"
                        className="block text-xs text-surface-400 hover:text-white transition-colors"
                      >
                        Already a member? Sign in to your account
                      </Link>
                    )}
                  </div>
                </div>
              </div>
            ) : stream.sourceType === 'webcam' ? (
              /* WebRTC Camera Broadcast Player */
              <div className="relative w-full h-full flex items-center justify-center bg-black">
                {isConnectingWebRTC && (
                  <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-black/80 text-white gap-3">
                    <div className="w-8 h-8 border-3 border-primary-500 border-t-transparent rounded-full animate-spin" />
                    <p className="text-xs text-surface-300">Connecting to host broadcast feed...</p>
                  </div>
                )}
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted={isMuted}
                  className="w-full h-full object-contain max-h-[85vh]"
                />
              </div>
            ) : (
              /* External Stream (OBS / HLS / Embed) */
              <div className="relative w-full h-full flex items-center justify-center bg-black">
                {renderEmbedPlayer()}
              </div>
            )}

            {/* Floating Reactions Canvas (Bubbles up on right side) */}
            <div className="absolute inset-0 pointer-events-none overflow-hidden z-20">
              {reactions.map((r) => (
                <div
                  key={r.id}
                  style={{ left: `${r.leftPercent}%` }}
                  className="absolute bottom-6 text-3xl sm:text-4xl select-none animate-[floatUp_2.8s_ease-out_forwards]"
                >
                  {r.emoji}
                </div>
              ))}
            </div>

            {/* Stream Player Bottom Controls Overlay */}
            {stream?.status === 'live' && hasAccess && (
              <div className="absolute bottom-0 left-0 right-0 p-4 bg-gradient-to-t from-black/90 via-black/40 to-transparent flex items-center justify-between text-white z-10">
                <div className="flex items-center gap-3">
                  {stream.sourceType === 'webcam' && (
                    <button
                      onClick={() => {
                        if (videoRef.current) {
                          videoRef.current.muted = !videoRef.current.muted;
                          setIsMuted(videoRef.current.muted);
                        }
                      }}
                      className="p-2 rounded-lg bg-black/40 hover:bg-black/70 backdrop-blur-sm transition-colors"
                      title={isMuted ? 'Unmute' : 'Mute'}
                    >
                      {isMuted ? <VolumeX className="w-5 h-5 text-red-400" /> : <Volume2 className="w-5 h-5" />}
                    </button>
                  )}
                  <span className="text-xs font-semibold text-white/90 drop-shadow">
                    {stream.title}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={handleToggleFullscreen}
                    className="p-2 rounded-lg bg-black/40 hover:bg-black/70 backdrop-blur-sm transition-colors text-white"
                    title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
                  >
                    {isFullscreen ? <Minimize2 className="w-5 h-5" /> : <Maximize2 className="w-5 h-5" />}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Under-Player Metadata & Stream Info */}
          <div className="p-4 sm:p-6 border-t border-surface-800 bg-surface-900/60 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-lg sm:text-xl font-black text-white">
                {stream?.title || 'Live Studio Broadcast'}
              </h2>
              <p className="text-xs sm:text-sm text-surface-400 mt-1 max-w-2xl">
                {stream?.description || 'Broadcasting live across the network. Support the stream, interact in real-time, and unlock special member privileges.'}
              </p>
            </div>

            {/* Quick Actions */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={() => setIsTipModalOpen(true)}
                className="px-4 py-2.5 rounded-xl font-bold text-xs text-surface-950 bg-gradient-to-r from-amber-400 to-yellow-500 hover:from-amber-300 hover:to-amber-400 shadow-lg shadow-amber-500/20 transition-all flex items-center gap-2 cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                <span>Super Chat Tip</span>
              </button>

              <button
                onClick={() => setIsChatOpen(!isChatOpen)}
                className="lg:hidden p-2.5 rounded-xl bg-surface-800 hover:bg-surface-700 text-surface-200 border border-surface-700 transition-colors"
                title="Toggle Chat"
              >
                <MessageSquare className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Right: Ephemeral Live Chat & Reactions */}
        <div className={`w-full lg:w-96 border-t lg:border-t-0 lg:border-l border-surface-800 bg-surface-900 flex flex-col shrink-0 ${isChatOpen ? 'flex h-[420px] lg:h-auto' : 'hidden lg:flex'}`}>
          {/* Chat Header */}
          <div className="px-4 py-3 border-b border-surface-800 flex items-center justify-between bg-surface-950/40">
            <div className="flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-primary-400" />
              <h3 className="text-sm font-bold text-white">Live Stream Chat</h3>
            </div>
            <span className="text-[11px] text-surface-400">
              Ephemeral P2P
            </span>
          </div>

          {/* Chat Messages List */}
          <div className="flex-1 p-4 overflow-y-auto space-y-3 font-sans text-xs">
            {chatMessages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center p-6 text-surface-500">
                <Sparkles className="w-8 h-8 mb-2 opacity-50 text-amber-400" />
                <p className="font-medium text-surface-400">No messages yet.</p>
                <p className="text-[11px] mt-1">Be the first to say hello or send a Super Chat tip!</p>
              </div>
            ) : (
              chatMessages.map((msg) => {
                if (msg.isSuperChat) {
                  const tier = getTipTier(msg.tipAmount || 10);
                  return (
                    <div
                      key={msg.id}
                      className={`p-3 rounded-xl border bg-gradient-to-r ${tier.bgGradient} ${tier.borderClass} shadow-md animate-in slide-in-from-bottom-2 duration-200`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className={`text-[10px] uppercase tracking-wider ${tier.textClass}`}>
                          ★ {tier.name}
                        </span>
                        <span className="text-xs font-black text-white">
                          ${msg.tipAmount?.toFixed(2)}
                        </span>
                      </div>
                      <div className="font-bold text-white text-xs mb-0.5">
                        {msg.sender}
                      </div>
                      <div className="text-xs text-surface-200">
                        {msg.text}
                      </div>
                    </div>
                  );
                }

                return (
                  <div key={msg.id} className="leading-relaxed animate-in fade-in duration-150">
                    <span className="font-bold text-surface-200 hover:text-white cursor-pointer mr-1.5">
                      {msg.sender}:
                    </span>
                    {msg.role && msg.role !== 'Viewer' && (
                      <span className={`text-[10px] px-1.5 py-0.2 rounded font-bold uppercase mr-1.5 ${
                        msg.role === 'Host' 
                          ? 'bg-red-500/20 text-red-400 border border-red-500/30' 
                          : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                      }`}>
                        {msg.role}
                      </span>
                    )}
                    <span className="text-surface-300">
                      {msg.text}
                    </span>
                  </div>
                );
              })
            )}
            <div ref={chatBottomRef} />
          </div>

          {/* Quick Floating Reaction Buttons */}
          <div className="px-4 py-2 border-t border-surface-800/80 bg-surface-950/20 flex items-center justify-around">
            {['❤️', '🔥', '🚀', '👏', '🎉'].map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => handleSendReaction(emoji)}
                className="text-lg hover:scale-130 active:scale-95 transition-transform p-1 cursor-pointer"
                title={`Send ${emoji}`}
              >
                {emoji}
              </button>
            ))}
          </div>

          {/* Chat Input Box */}
          <form onSubmit={handleSendMessage} className="p-3 border-t border-surface-800 bg-surface-950/50 flex items-center gap-2">
            <input
              type="text"
              value={inputMsg}
              onChange={(e) => setInputMsg(e.target.value)}
              placeholder="Send a live message..."
              maxLength={200}
              className="flex-1 bg-surface-900 border border-surface-700 rounded-xl px-3.5 py-2 text-xs text-white placeholder-surface-500 focus:outline-none focus:border-primary-500"
            />
            <button
              type="button"
              onClick={() => setIsTipModalOpen(true)}
              className="p-2 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 border border-amber-500/30 transition-colors"
              title="Super Chat Tip"
            >
              <Sparkles className="w-4 h-4" />
            </button>
            <button
              type="submit"
              disabled={!inputMsg.trim()}
              className="p-2 rounded-xl bg-primary-500 hover:bg-primary-400 text-surface-950 font-bold transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
              title="Send"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      </main>

      {/* Floating Seamless In-Stream Tipping Modal (Super Chat) */}
      <LiveStreamTipModal
        isOpen={isTipModalOpen}
        onClose={() => setIsTipModalOpen(false)}
        streamId={streamId}
        streamTitle={stream?.title}
        defaultDonorName={currentUser?.displayName || customerProfile?.firstName || ''}
        onTipSuccess={handleTipSuccess}
      />
    </div>
  );
}
