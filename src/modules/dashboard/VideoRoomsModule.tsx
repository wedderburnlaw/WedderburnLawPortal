import React, { useState, useEffect, useRef } from 'react';
import {
  Video, Users, Plus, PhoneCall, Copy, Check, Mail, MessageSquare,
  Sparkles, ExternalLink, Calendar, Search, ShieldCheck, Clock, Send,
  Trash2, PlusCircle, CheckCircle, Lock, Unlock, ShieldAlert, Power,
  X, Download, Radio, Tv, Camera, Mic, MicOff, VideoOff, Globe,
  Crown, DollarSign, Layers, Heart, Play, StopCircle, RefreshCw
} from 'lucide-react';
import { collection, getDocs, setDoc, deleteDoc, updateDoc, doc, query, orderBy, limit, onSnapshot } from 'firebase/firestore';
import { db, auth } from '../../utils/firebase';
import { siteConfig } from '../../siteConfig';
import { useDynamicBranding } from '../../hooks/useDynamicBranding';
import { videoCallService } from '../../services/videoCallService';
import { VideoRoomsHeaderView } from '../../views/dashboard/video-rooms/VideoRoomsHeaderView';

interface CustomerOption {
  id: string;
  name: string;
  email: string;
  phone?: string;
}

export interface VideoRoomRecord {
  id: string;
  title: string;
  status: 'open' | 'closed';
  createdAt: number;
  createdBy: string;
  latestSummary?: string;
  summaryModelUsed?: string;
  summaryUpdatedAt?: number;
}

export function VideoRoomsModule() {
  const brand = useDynamicBranding();
  const [copiedLink, setCopiedLink] = useState<string | null>(null);

  // Section Switcher: 'broadcast' vs 'rooms'
  const [activeSection, setActiveSection] = useState<'broadcast' | 'rooms'>('broadcast');

  // Live Stream Studio State
  const [liveStream, setLiveStream] = useState<any>({
    title: 'Live Studio Broadcast',
    description: 'Welcome to the official live stream. Chat, send Super Chat tips, and interact live!',
    status: 'offline',
    sourceType: 'webcam',
    streamUrl: '',
    allowedAccess: 'public',
    allowedTierIds: [],
    activeViewers: 1,
    totalTipsAmount: 0
  });
  const [membershipPlans, setMembershipPlans] = useState<any[]>([]);
  const [recentTips, setRecentTips] = useState<any[]>([]);
  const [isSavingStreamConfig, setIsSavingStreamConfig] = useState(false);
  const [isPublishingBroadcast, setIsPublishingBroadcast] = useState(false);
  const [hostLocalStream, setHostLocalStream] = useState<MediaStream | null>(null);
  const [isHostMicMuted, setIsHostMicMuted] = useState(false);
  const [isHostCamOff, setIsHostCamOff] = useState(false);
  const hostVideoPreviewRef = useRef<HTMLVideoElement | null>(null);

  // Camera Selection State
  const [videoDevices, setVideoDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedCameraId, setSelectedCameraId] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('preferred_live_camera_id') || '';
    }
    return '';
  });

  // Named Rooms State
  const [savedRooms, setSavedRooms] = useState<VideoRoomRecord[]>([]);
  const [newRoomTitle, setNewRoomTitle] = useState('');
  const [newRoomSlug, setNewRoomSlug] = useState('');
  const [isCreatingRoom, setIsCreatingRoom] = useState(false);

  // Summary Viewer State
  const [selectedRoomForSummary, setSelectedRoomForSummary] = useState<VideoRoomRecord | null>(null);
  const [copiedSummaryText, setCopiedSummaryText] = useState(false);

  // CRM Contacts
  const [customers, setCustomers] = useState<CustomerOption[]>([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [customPhone, setCustomPhone] = useState('');
  const [customEmail, setCustomEmail] = useState('');
  const [inviteRoomId, setInviteRoomId] = useState('');
  const [inviteRoomTitle, setInviteRoomTitle] = useState('');

  // Dispatch statuses
  const [isSendingSms, setIsSendingSms] = useState(false);
  const [isSendingEmail, setIsSendingEmail] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  // Recent bookings with rooms
  const [recentBookings, setRecentBookings] = useState<any[]>([]);

  useEffect(() => {
    loadCrmCustomers();
    loadRecentBookings();

    // Subscribe to live_streams/main
    const unsubLiveStream = onSnapshot(doc(db, 'live_streams', 'main'), (snap) => {
      if (snap.exists()) {
        const d = snap.data();
        setLiveStream((prev: any) => ({ ...prev, ...d }));
      }
    }, (err) => console.warn('Live stream main listener warning:', err));

    // Subscribe to membership_plans
    const unsubPlans = onSnapshot(collection(db, 'membership_plans'), (snap) => {
      const plansList: any[] = [];
      snap.forEach(d => plansList.push({ id: d.id, ...d.data() }));
      setMembershipPlans(plansList);
    }, (err) => console.warn('Membership plans listener warning:', err));

    // Subscribe to recent live tips
    const unsubTips = onSnapshot(
      query(collection(db, 'live_stream_tips'), orderBy('createdAt', 'desc'), limit(20)),
      (snap) => {
        const tipsList: any[] = [];
        snap.forEach(d => tipsList.push({ id: d.id, ...d.data() }));
        setRecentTips(tipsList);
      },
      (err) => console.warn('Tips listener warning:', err)
    );

    // Subscribe to video_rooms in real-time
    const unsubscribe = onSnapshot(collection(db, 'video_rooms'), (snap) => {
      const list: VideoRoomRecord[] = [];
      snap.forEach(docSnap => {
        const d = docSnap.data();
        list.push({
          id: docSnap.id,
          title: d.title || docSnap.id,
          status: d.status === 'closed' ? 'closed' : 'open',
          createdAt: d.createdAt || Date.now(),
          createdBy: d.createdBy || 'Admin',
          latestSummary: d.latestSummary,
          summaryModelUsed: d.summaryModelUsed,
          summaryUpdatedAt: d.summaryUpdatedAt
        });
      });
      const sorted = list.sort((a, b) => b.createdAt - a.createdAt);
      setSavedRooms(sorted);
      if (sorted.length > 0) {
        setInviteRoomId(prev => {
          if (!prev || !sorted.some(r => r.id === prev)) {
            return sorted[0].id;
          }
          return prev;
        });
        setInviteRoomTitle(prev => {
          const match = sorted.find(r => r.id === inviteRoomId);
          return match ? match.title : sorted[0].title;
        });
      }
    }, (err) => {
      console.warn('Error in video_rooms snapshot:', err);
    });

    return () => {
      unsubscribe();
      unsubLiveStream();
      unsubPlans();
      unsubTips();
    };
  }, [inviteRoomId]);

  // Enumerate Available Cameras
  const refreshVideoDevices = async () => {
    try {
      const devices = await videoCallService.getAvailableVideoDevices();
      setVideoDevices(devices);
      if (devices.length > 0) {
        setSelectedCameraId(prev => {
          const exists = devices.some(d => d.deviceId === prev);
          const activeId = exists && prev ? prev : devices[0].deviceId;
          if (activeId && typeof window !== 'undefined') {
            localStorage.setItem('preferred_live_camera_id', activeId);
          }
          return activeId;
        });
      }
      return devices;
    } catch (err) {
      console.warn('Could not enumerate video devices:', err);
      return [];
    }
  };

  useEffect(() => {
    refreshVideoDevices();
    const handleDeviceChange = () => {
      refreshVideoDevices();
    };
    if (typeof navigator !== 'undefined' && navigator.mediaDevices) {
      navigator.mediaDevices.addEventListener('devicechange', handleDeviceChange);
      return () => {
        navigator.mediaDevices.removeEventListener('devicechange', handleDeviceChange);
      };
    }
  }, []);

  const handleCameraChange = async (deviceId: string) => {
    setSelectedCameraId(deviceId);
    if (typeof window !== 'undefined') {
      localStorage.setItem('preferred_live_camera_id', deviceId);
    }
    if (hostLocalStream) {
      try {
        const updatedStream = await videoCallService.switchCamera(deviceId);
        if (updatedStream) {
          setHostLocalStream(updatedStream);
          if (hostVideoPreviewRef.current) {
            hostVideoPreviewRef.current.srcObject = updatedStream;
            hostVideoPreviewRef.current.play().catch(e => console.warn(e));
          }
        }
      } catch (err: any) {
        console.warn('Failed to switch camera device:', err);
        setFeedbackMsg({ text: `Could not switch camera: ${err.message}`, type: 'error' });
      }
    }
  };

  const handleStartPreviewCam = async () => {
    try {
      const stream = await videoCallService.getLocalMedia(!isHostCamOff, !isHostMicMuted, selectedCameraId || undefined);
      setHostLocalStream(stream);
      if (hostVideoPreviewRef.current) {
        hostVideoPreviewRef.current.srcObject = stream;
        hostVideoPreviewRef.current.play().catch(e => console.warn(e));
      }
      // Populate device names now that permission has been granted
      const devices = await refreshVideoDevices();
      if (devices.length > 0 && !selectedCameraId) {
        const track = stream.getVideoTracks()[0];
        const currentDeviceId = track?.getSettings()?.deviceId || devices[0].deviceId;
        setSelectedCameraId(currentDeviceId);
        if (typeof window !== 'undefined') {
          localStorage.setItem('preferred_live_camera_id', currentDeviceId);
        }
      }
    } catch (e: any) {
      setFeedbackMsg({ text: `Could not access camera/mic: ${e.message}`, type: 'error' });
    }
  };

  const handleToggleHostMic = () => {
    const nextState = !isHostMicMuted;
    setIsHostMicMuted(nextState);
    if (hostLocalStream) {
      hostLocalStream.getAudioTracks().forEach(t => { t.enabled = !nextState; });
    }
  };

  const handleToggleHostCam = () => {
    const nextState = !isHostCamOff;
    setIsHostCamOff(nextState);
    if (hostLocalStream) {
      hostLocalStream.getVideoTracks().forEach(t => { t.enabled = !nextState; });
    }
  };

  const handleStartBroadcast = async () => {
    setIsPublishingBroadcast(true);
    setFeedbackMsg(null);
    try {
      if (liveStream.sourceType === 'webcam') {
        const stream = await videoCallService.getLocalMedia(!isHostCamOff, !isHostMicMuted, selectedCameraId || undefined);
        setHostLocalStream(stream);
        if (hostVideoPreviewRef.current) {
          hostVideoPreviewRef.current.srcObject = stream;
          hostVideoPreviewRef.current.play().catch(e => console.warn(e));
        }
        const hostPeerId = await videoCallService.initRoom('live_main', auth.currentUser?.displayName || 'Host', 'host');
        await setDoc(doc(db, 'live_streams', 'main'), {
          ...liveStream,
          status: 'live',
          sourceType: 'webcam',
          hostPeerId,
          hostName: auth.currentUser?.displayName || siteConfig.brandName,
          startedAt: Date.now()
        }, { merge: true });
      } else {
        if (!liveStream.streamUrl?.trim()) {
          setFeedbackMsg({ text: 'Please enter a valid Stream URL (HLS / YouTube / Twitch / Embed) before going live.', type: 'error' });
          setIsPublishingBroadcast(false);
          return;
        }
        await setDoc(doc(db, 'live_streams', 'main'), {
          ...liveStream,
          status: 'live',
          sourceType: liveStream.sourceType || 'external_url',
          hostName: auth.currentUser?.displayName || siteConfig.brandName,
          startedAt: Date.now()
        }, { merge: true });
      }
      setFeedbackMsg({ text: '🔴 You are now LIVE! Viewers can tune in at /live', type: 'success' });
    } catch (err: any) {
      setFeedbackMsg({ text: `Broadcast start failed: ${err.message}`, type: 'error' });
    } finally {
      setIsPublishingBroadcast(false);
    }
  };

  const handleEndBroadcast = async () => {
    try {
      await updateDoc(doc(db, 'live_streams', 'main'), {
        status: 'offline'
      });
      if (hostLocalStream) {
        hostLocalStream.getTracks().forEach(t => t.stop());
        setHostLocalStream(null);
      }
      videoCallService.leaveRoom(true);
      setFeedbackMsg({ text: 'Broadcast ended. Stream is now offline.', type: 'success' });
    } catch (err: any) {
      setFeedbackMsg({ text: `Failed to end broadcast: ${err.message}`, type: 'error' });
    }
  };

  const handleSaveStreamSettings = async (overrides?: any) => {
    setIsSavingStreamConfig(true);
    try {
      const dataToSave = {
        title: liveStream.title || 'Live Studio Broadcast',
        description: liveStream.description || '',
        sourceType: liveStream.sourceType || 'webcam',
        streamUrl: liveStream.streamUrl || '',
        allowedAccess: liveStream.allowedAccess || 'public',
        allowedTierIds: liveStream.allowedTierIds || [],
        ...overrides
      };
      await setDoc(doc(db, 'live_streams', 'main'), dataToSave, { merge: true });
      setFeedbackMsg({ text: '✓ Live stream settings and tier permissions updated!', type: 'success' });
    } catch (err: any) {
      setFeedbackMsg({ text: `Failed to save stream settings: ${err.message}`, type: 'error' });
    } finally {
      setIsSavingStreamConfig(false);
    }
  };

  const handleToggleTier = async (tierId: string) => {
    const current = liveStream.allowedTierIds || [];
    const next = current.includes(tierId) ? current.filter((id: string) => id !== tierId) : [...current, tierId];
    setLiveStream((prev: any) => ({ ...prev, allowedTierIds: next }));
    try {
      await setDoc(doc(db, 'live_streams', 'main'), {
        allowedTierIds: next
      }, { merge: true });
    } catch (e) {
      console.warn('Tier toggle error:', e);
    }
  };

  const handleToggleRoomStatus = async (room: VideoRoomRecord) => {
    const nextStatus = room.status === 'open' ? 'closed' : 'open';
    try {
      await updateDoc(doc(db, 'video_rooms', room.id), {
        status: nextStatus
      });
      setFeedbackMsg({
        text: `Room "${room.title}" is now ${nextStatus === 'open' ? 'OPEN (Clients can join)' : 'CLOSED (Clients locked out)'}.`,
        type: 'success'
      });
    } catch (err: any) {
      setFeedbackMsg({ text: `Failed to update room status: ${err.message}`, type: 'error' });
    }
  };

  const loadCrmCustomers = async () => {
    try {
      const snap = await getDocs(collection(db, 'pos_customers'));
      const list: CustomerOption[] = [];
      snap.forEach(docSnap => {
        const d = docSnap.data();
        const fullName = `${d.firstName || ''} ${d.lastName || ''}`.trim() || d.name || docSnap.id;
        list.push({
          id: docSnap.id,
          name: fullName,
          email: d.email || docSnap.id,
          phone: d.phone || ''
        });
      });
      setCustomers(list.sort((a, b) => a.name.localeCompare(b.name)));
    } catch (err) {
      console.warn('Error loading CRM customers:', err);
    }
  };

  const loadRecentBookings = async () => {
    try {
      const q = query(collection(db, 'bookings'), orderBy('createdAt', 'desc'), limit(6));
      const snap = await getDocs(q);
      const list: any[] = [];
      snap.forEach(docSnap => {
        list.push({ id: docSnap.id, ...docSnap.data() });
      });
      setRecentBookings(list);
    } catch (err) {
      console.warn('Error loading recent bookings:', err);
    }
  };

  const handleCreateRoom = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const title = newRoomTitle.trim();
    if (!title) {
      setFeedbackMsg({ text: 'Please enter a Friendly Room Title (e.g. "VIP Client Strategy - John Doe").', type: 'error' });
      return;
    }

    const baseSlug = (newRoomSlug.trim() || title.toLowerCase().replace(/[^a-z0-9]/g, '-').replace(/-+/g, '-').slice(0, 30))
      .replace(/^-+|-+$/g, '');
    const finalSlug = `${baseSlug || 'room'}-${Math.floor(1000 + Math.random() * 9000)}`;

    setIsCreatingRoom(true);
    setFeedbackMsg(null);

    try {
      await setDoc(doc(db, 'video_rooms', finalSlug), {
        id: finalSlug,
        title,
        status: 'open', // opened upon creation
        createdAt: Date.now(),
        createdBy: auth.currentUser?.email || 'admin'
      });

      setFeedbackMsg({ text: `✓ Video Room "${title}" created and OPENED!`, type: 'success' });
      setNewRoomTitle('');
      setNewRoomSlug('');
      setInviteRoomId(finalSlug);
      setInviteRoomTitle(title);
    } catch (err: any) {
      setFeedbackMsg({ text: `Failed to create room: ${err.message}`, type: 'error' });
    } finally {
      setIsCreatingRoom(false);
    }
  };

  const handleDeleteRoom = async (roomId: string) => {
    if (!confirm('Are you sure you want to delete this video room?')) return;
    try {
      await deleteDoc(doc(db, 'video_rooms', roomId));
      setFeedbackMsg({ text: 'Room deleted successfully.', type: 'success' });
    } catch (err: any) {
      setFeedbackMsg({ text: `Error deleting room: ${err.message}`, type: 'error' });
    }
  };

  const handleDeleteAppointmentRoom = async (bookingId: string) => {
    if (!window.confirm('Are you sure you want to remove this appointment meeting room? This will cancel or archive the scheduled room.')) return;
    try {
      await deleteDoc(doc(db, 'bookings', bookingId));
      setRecentBookings(prev => prev.filter(b => b.id !== bookingId));
      setFeedbackMsg({ text: 'Appointment room deleted successfully.', type: 'success' });
    } catch (err: any) {
      console.error('Error deleting appointment room:', err);
      setFeedbackMsg({ text: `Error deleting appointment room: ${err.message}`, type: 'error' });
    }
  };

  const handleSelectCustomer = (customerId: string) => {
    setSelectedCustomerId(customerId);
    const found = customers.find(c => c.id === customerId);
    if (found) {
      setCustomEmail(found.email);
      setCustomPhone(found.phone || '');
    }
  };

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedLink(text);
    setTimeout(() => setCopiedLink(null), 2500);
  };

  const getFullRoomUrl = (rid: string) => `${window.location.origin}/call/${rid}`;

  const handleSendSmsInvite = async () => {
    if (!customPhone.trim()) {
      setFeedbackMsg({ text: 'Please select a customer with a phone number or enter one below.', type: 'error' });
      return;
    }

    setIsSendingSms(true);
    setFeedbackMsg(null);

    const roomUrl = getFullRoomUrl(inviteRoomId);
    const brandName = brand.legalName || brand.name || 'Video Meeting';
    const body = `${brandName}: You are invited to join "${inviteRoomTitle}". Click here to enter: ${roomUrl}`;

    try {
      let currentUser = auth.currentUser;
      if (!currentUser) {
        await new Promise<void>((resolve) => {
          const unsub = auth.onAuthStateChanged((u) => {
            unsub();
            currentUser = u;
            resolve();
          });
          setTimeout(() => resolve(), 2000);
        });
      }

      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (currentUser) {
        const token = await currentUser.getIdToken(true);
        headers['Authorization'] = `Bearer ${token}`;
      }

      const res = await fetch('/api/send-sms', {
        method: 'POST',
        headers,
        body: JSON.stringify({ phone: customPhone, message: body })
      });

      const data = await res.json().catch(() => ({}));

      if (res.ok && (data.success || data.message)) {
        setFeedbackMsg({ text: `✓ SMS meeting invite successfully sent to ${customPhone}!`, type: 'success' });
      } else {
        setFeedbackMsg({ text: `Failed to send SMS: ${data.error || 'Check SMS gateway configuration.'}`, type: 'error' });
      }
    } catch (err: any) {
      setFeedbackMsg({ text: `Error sending SMS: ${err.message}`, type: 'error' });
    } finally {
      setIsSendingSms(false);
    }
  };

  const handleSendEmailInvite = async () => {
    if (!customEmail.trim()) {
      setFeedbackMsg({ text: 'Please provide a valid client email address.', type: 'error' });
      return;
    }

    setIsSendingEmail(true);
    setFeedbackMsg(null);

    const roomUrl = getFullRoomUrl(inviteRoomId);

    try {
      const now = new Date();
      const dateStr = now.toISOString().split('T')[0];
      const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

      const res = await fetch('/api/booking-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'video_invite',
          roomTitle: inviteRoomTitle,
          meetingUrl: roomUrl,
          booking: {
            name: customers.find(c => c.id === selectedCustomerId)?.name || 'Valued Client',
            email: customEmail,
            service: inviteRoomTitle,
            date: dateStr,
            time: timeStr,
            meetingUrl: roomUrl,
            notes: `Video Conference Invitation: ${inviteRoomTitle}`
          }
        })
      });

      if (res.ok) {
        setFeedbackMsg({ text: `✓ Video invite email successfully dispatched to ${customEmail}!`, type: 'success' });
      } else {
        setFeedbackMsg({ text: 'Email delivery notice: Check SMTP configuration or copy invite link directly.', type: 'error' });
      }
    } catch (err: any) {
      setFeedbackMsg({ text: `Email dispatch error: ${err.message}`, type: 'error' });
    } finally {
      setIsSendingEmail(false);
    }
  };

  return (
    <div className="flex-1 w-full h-full min-h-0 overflow-y-auto overscroll-contain bg-surface-950 p-6 md:p-12 pb-28 md:pb-12 custom-scrollbar">
      <div className="max-w-6xl mx-auto space-y-8">
        
        {/* Decoupled Sovereign Visual Component: VideoRoomsHeaderView (protected from upstream overwrites) */}
        <VideoRoomsHeaderView
          activeSection={activeSection}
          onSelectSection={setActiveSection}
          isLive={liveStream?.status === 'live'}
          onCreateRoomClick={() => {
            const el = document.getElementById('create-room-input');
            el?.focus();
          }}
        />

        {/* Feedback Alert Banner */}
        {feedbackMsg && (
          <div className={`p-4 rounded-2xl border text-sm flex items-center justify-between ${
            feedbackMsg.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300'
              : 'bg-red-500/10 border-red-500/20 text-red-300'
          }`}>
            <span>{feedbackMsg.text}</span>
            <button onClick={() => setFeedbackMsg(null)} className="text-xs underline ml-4">Dismiss</button>
          </div>
        )}

        {activeSection === 'broadcast' ? (
          <div className="space-y-8 animate-in fade-in duration-200">
            {/* Live Status Hero Banner */}
            {liveStream?.status === 'live' ? (
              <div className="bg-gradient-to-r from-red-950/60 via-surface-900 to-red-950/40 border-2 border-red-500/50 rounded-3xl p-6 sm:p-8 shadow-2xl shadow-red-500/10 flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <span className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-500 text-white text-xs font-black uppercase tracking-wider animate-pulse">
                      <span className="w-2 h-2 rounded-full bg-white animate-ping" />
                      STREAM IS CURRENTLY LIVE
                    </span>
                    <span className="text-xs text-surface-400 font-medium">
                      Mode: <strong className="text-white uppercase">{liveStream.sourceType}</strong>
                    </span>
                  </div>
                  <h3 className="text-2xl font-black text-white">
                    {liveStream.title || 'Live Broadcast Studio'}
                  </h3>
                  <p className="text-sm text-surface-300 max-w-xl">
                    Viewers can now tune in, send Super Chat tips, and interact in real time.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <div className="px-4 py-2.5 rounded-2xl bg-surface-950/80 border border-surface-800 text-center">
                    <div className="text-xs text-surface-400">Total Tips</div>
                    <div className="text-lg font-black text-amber-400">
                      ${(liveStream.totalTipsAmount || 0).toFixed(2)}
                    </div>
                  </div>

                  <a
                    href="/live"
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-2 px-4 py-3 rounded-xl bg-surface-800 hover:bg-surface-700 text-white font-bold text-xs transition-colors border border-surface-700"
                  >
                    <span>Open Cinema View</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>

                  <button
                    type="button"
                    onClick={handleEndBroadcast}
                    className="flex items-center gap-2 px-5 py-3 rounded-xl bg-red-600 hover:bg-red-500 text-white font-black text-xs transition-all shadow-lg shadow-red-600/30 cursor-pointer"
                  >
                    <StopCircle className="w-4 h-4" />
                    <span>End Live Stream</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="bg-surface-900 border border-surface-800 rounded-3xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div>
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-surface-800 text-surface-400 mb-2">
                    <Radio className="w-3.5 h-3.5" /> Broadcast Studio Offline
                  </div>
                  <h3 className="text-2xl font-bold text-white">
                    Studio Ready to Broadcast
                  </h3>
                  <p className="text-sm text-surface-400 mt-1 max-w-xl">
                    Select your broadcast source (Browser Webcam/Mic or OBS/HLS Feed), configure your membership tier permissions, and launch your live event.
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <a
                    href="/live"
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-2 px-4 py-3 rounded-xl bg-surface-800 hover:bg-surface-700 text-surface-300 hover:text-white font-semibold text-xs transition-colors border border-surface-700"
                  >
                    <span>Preview Cinema Player</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>
            )}

            {/* Studio Control Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              {/* Card 1: Broadcast Source & Feed */}
              <div className="bg-surface-900 border border-surface-800 rounded-3xl p-6 sm:p-8 space-y-6 flex flex-col justify-between">
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h4 className="text-lg font-bold text-white flex items-center gap-2">
                      <Tv className="w-5 h-5 text-red-500" /> Broadcast Source
                    </h4>
                    <span className="text-xs text-surface-400">Choose Transmission Mode</span>
                  </div>

                  {/* Source Switcher Buttons */}
                  <div className="grid grid-cols-2 gap-3 p-1.5 bg-surface-950 rounded-2xl border border-surface-800">
                    <button
                      type="button"
                      onClick={() => setLiveStream((prev: any) => ({ ...prev, sourceType: 'webcam' }))}
                      className={`py-3 px-4 rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer ${
                        liveStream.sourceType === 'webcam'
                          ? 'bg-primary-500 text-surface-950 shadow-md font-extrabold'
                          : 'text-surface-400 hover:text-white'
                      }`}
                    >
                      <Camera className="w-4 h-4" />
                      <span>Browser Webcam & Mic</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setLiveStream((prev: any) => ({ ...prev, sourceType: 'external_url' }))}
                      className={`py-3 px-4 rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer ${
                        liveStream.sourceType !== 'webcam'
                          ? 'bg-primary-500 text-surface-950 shadow-md font-extrabold'
                          : 'text-surface-400 hover:text-white'
                      }`}
                    >
                      <Radio className="w-4 h-4" />
                      <span>OBS / External Feed</span>
                    </button>
                  </div>

                  {/* Mode 1: Webcam & Mic */}
                  {liveStream.sourceType === 'webcam' ? (
                    <div className="space-y-4 pt-2">
                      <div className="relative aspect-video w-full rounded-2xl bg-black border border-surface-800 overflow-hidden flex items-center justify-center">
                        <video
                          ref={hostVideoPreviewRef}
                          autoPlay
                          playsInline
                          muted
                          className="w-full h-full object-contain"
                        />
                        {!hostLocalStream && (
                          <div className="absolute inset-0 flex flex-col items-center justify-center bg-surface-950/90 text-center p-6 space-y-3">
                            <Camera className="w-10 h-10 text-surface-600 animate-pulse" />
                            <p className="text-xs text-surface-400 max-w-xs">
                              Camera preview is inactive. Click below to test your webcam and microphone before broadcasting.
                            </p>
                          </div>
                        )}
                      </div>

                      {/* Camera Selector Bar */}
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-3 rounded-xl bg-surface-950 border border-surface-800">
                        <div className="flex items-center gap-2 text-surface-300">
                          <Camera className="w-4 h-4 text-primary-400 shrink-0" />
                          <span className="text-xs font-semibold">Active Camera:</span>
                        </div>
                        <div className="flex items-center gap-2 flex-1 max-w-md">
                          <select
                            value={selectedCameraId}
                            onChange={(e) => handleCameraChange(e.target.value)}
                            className="w-full bg-surface-900 border border-surface-700 rounded-lg px-3 py-1.5 text-xs text-white focus:outline-none focus:border-primary-500 font-medium truncate"
                          >
                            {videoDevices.length === 0 ? (
                              <option value="">Default System Camera</option>
                            ) : (
                              videoDevices.map((dev, idx) => (
                                <option key={dev.deviceId || idx} value={dev.deviceId}>
                                  {dev.label || `Camera ${idx + 1}`}
                                </option>
                              ))
                            )}
                          </select>
                          <button
                            type="button"
                            onClick={refreshVideoDevices}
                            title="Rescan video devices"
                            className="p-1.5 rounded-lg bg-surface-800 hover:bg-surface-700 text-surface-300 hover:text-white border border-surface-700 transition-colors shrink-0"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Camera / Mic Buttons */}
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={handleStartPreviewCam}
                          className="px-4 py-2.5 rounded-xl bg-surface-800 hover:bg-surface-700 text-white font-semibold text-xs border border-surface-700 transition-colors flex items-center gap-2"
                        >
                          <Camera className="w-4 h-4 text-primary-400" />
                          <span>{hostLocalStream ? 'Refresh Devices' : 'Start Camera Preview'}</span>
                        </button>

                        {hostLocalStream && (
                          <>
                            <button
                              type="button"
                              onClick={handleToggleHostMic}
                              className={`p-2.5 rounded-xl text-xs font-semibold border transition-colors flex items-center gap-1.5 ${
                                isHostMicMuted
                                  ? 'bg-red-500/20 text-red-300 border-red-500/30'
                                  : 'bg-surface-800 text-white border-surface-700'
                              }`}
                            >
                              {isHostMicMuted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                              <span>{isHostMicMuted ? 'Muted' : 'Mic On'}</span>
                            </button>

                            <button
                              type="button"
                              onClick={handleToggleHostCam}
                              className={`p-2.5 rounded-xl text-xs font-semibold border transition-colors flex items-center gap-1.5 ${
                                isHostCamOff
                                  ? 'bg-red-500/20 text-red-300 border-red-500/30'
                                  : 'bg-surface-800 text-white border-surface-700'
                              }`}
                            >
                              {isHostCamOff ? <VideoOff className="w-4 h-4" /> : <Camera className="w-4 h-4" />}
                              <span>{isHostCamOff ? 'Cam Off' : 'Cam On'}</span>
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  ) : (
                    /* Mode 2: External OBS / Stream URL */
                    <div className="space-y-4 pt-2">
                      <div>
                        <label className="block text-xs font-semibold text-surface-300 uppercase tracking-wider mb-1.5">
                          Stream Playback or Embed URL
                        </label>
                        <input
                          type="url"
                          value={liveStream.streamUrl || ''}
                          onChange={(e) => setLiveStream((prev: any) => ({ ...prev, streamUrl: e.target.value }))}
                          placeholder="e.g. https://www.youtube.com/embed/YOUR_ID or https://.../stream.m3u8"
                          className="w-full bg-surface-950 border border-surface-700 rounded-xl px-4 py-3 text-white text-xs focus:outline-none focus:border-primary-500 font-mono"
                        />
                        <p className="text-[11px] text-surface-500 mt-1.5">
                          Supports YouTube Live unlisted embeds, Twitch streams, Cloudflare Stream, Mux, or direct HLS (.m3u8) feeds.
                        </p>
                      </div>

                      {/* OBS Setup Guide Box */}
                      <div className="p-4 rounded-2xl bg-surface-950 border border-surface-800 space-y-2 text-xs text-surface-300">
                        <div className="font-bold text-white flex items-center gap-1.5">
                          <Radio className="w-4 h-4 text-amber-400" />
                          <span>OBS Studio Instructions</span>
                        </div>
                        <ol className="list-decimal pl-4 space-y-1 text-surface-400 text-[11px]">
                          <li>In OBS Studio, set up your video/audio scenes.</li>
                          <li>Stream to YouTube Live (Unlisted), Twitch, or your custom RTMP ingest server.</li>
                          <li>Copy the public/embed stream link and paste it into the field above.</li>
                          <li>Click &quot;Go Live with External Feed&quot; to open the stream room for your members.</li>
                        </ol>
                      </div>
                    </div>
                  )}
                </div>

                {/* Launch Action */}
                <div className="pt-4 border-t border-surface-800">
                  {liveStream?.status === 'live' ? (
                    <button
                      type="button"
                      onClick={handleEndBroadcast}
                      className="w-full py-3.5 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold text-sm shadow-xl shadow-red-600/20 transition-all flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <StopCircle className="w-4 h-4" />
                      <span>End Live Broadcast</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleStartBroadcast}
                      disabled={isPublishingBroadcast}
                      className="w-full py-3.5 rounded-xl bg-gradient-to-r from-red-500 via-rose-500 to-red-600 hover:from-red-400 hover:to-rose-400 text-white font-extrabold text-sm shadow-xl shadow-red-500/25 transition-all flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
                    >
                      {isPublishingBroadcast ? (
                        <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      ) : (
                        <>
                          <Radio className="w-4 h-4" />
                          <span>Go Live Now</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>

              {/* Card 2: Stream Metadata & Membership Tier Permissions */}
              <div className="bg-surface-900 border border-surface-800 rounded-3xl p-6 sm:p-8 space-y-6 flex flex-col justify-between">
                <div className="space-y-5">
                  <div className="flex items-center justify-between">
                    <h4 className="text-lg font-bold text-white flex items-center gap-2">
                      <Crown className="w-5 h-5 text-amber-500" /> Access & Tier Permissions
                    </h4>
                    <span className="text-xs text-amber-400/90 font-semibold">Configurable Anytime</span>
                  </div>

                  {/* Title & Description */}
                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-semibold text-surface-300 uppercase tracking-wider mb-1">
                        Stream Title
                      </label>
                      <input
                        type="text"
                        value={liveStream.title || ''}
                        onChange={(e) => setLiveStream((prev: any) => ({ ...prev, title: e.target.value }))}
                        placeholder="e.g. VIP Masterclass & Live Q&A"
                        className="w-full bg-surface-950 border border-surface-700 rounded-xl px-4 py-2.5 text-white text-xs focus:outline-none focus:border-amber-400"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-surface-300 uppercase tracking-wider mb-1">
                        Description / Viewer Notes
                      </label>
                      <textarea
                        rows={2}
                        value={liveStream.description || ''}
                        onChange={(e) => setLiveStream((prev: any) => ({ ...prev, description: e.target.value }))}
                        placeholder="Tell viewers what to expect in today's broadcast..."
                        className="w-full bg-surface-950 border border-surface-700 rounded-xl px-4 py-2 text-white text-xs focus:outline-none focus:border-amber-400 resize-none"
                      />
                    </div>
                  </div>

                  {/* Tier Gating Selector */}
                  <div className="space-y-3 pt-2">
                    <label className="block text-xs font-semibold text-surface-300 uppercase tracking-wider">
                      Who Can Access this Stream?
                    </label>

                    <div className="space-y-2">
                      <label 
                        onClick={() => {
                          setLiveStream((prev: any) => ({ ...prev, allowedAccess: 'public' }));
                          handleSaveStreamSettings({ allowedAccess: 'public' });
                        }}
                        className={`p-3.5 rounded-xl border flex items-center justify-between cursor-pointer transition-all ${
                          liveStream.allowedAccess === 'public'
                            ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-300'
                            : 'bg-surface-950 border-surface-800 text-surface-400 hover:border-surface-700'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <Globe className="w-4 h-4 text-emerald-400" />
                          <div>
                            <div className="font-bold text-white text-xs">Public / Everyone (Free)</div>
                            <div className="text-[11px] text-surface-400">Anyone with the link can view without a paid subscription.</div>
                          </div>
                        </div>
                        <input
                          type="radio"
                          name="allowedAccess"
                          checked={liveStream.allowedAccess === 'public'}
                          onChange={() => {}}
                          className="accent-emerald-500"
                        />
                      </label>

                      <label 
                        onClick={() => {
                          setLiveStream((prev: any) => ({ ...prev, allowedAccess: 'members_all' }));
                          handleSaveStreamSettings({ allowedAccess: 'members_all' });
                        }}
                        className={`p-3.5 rounded-xl border flex items-center justify-between cursor-pointer transition-all ${
                          liveStream.allowedAccess === 'members_all'
                            ? 'bg-amber-500/10 border-amber-500/40 text-amber-300'
                            : 'bg-surface-950 border-surface-800 text-surface-400 hover:border-surface-700'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <Crown className="w-4 h-4 text-amber-400" />
                          <div>
                            <div className="font-bold text-white text-xs">All Active Members (Any Tier)</div>
                            <div className="text-[11px] text-surface-400">Locked to any customer holding an active membership plan.</div>
                          </div>
                        </div>
                        <input
                          type="radio"
                          name="allowedAccess"
                          checked={liveStream.allowedAccess === 'members_all'}
                          onChange={() => {}}
                          className="accent-amber-500"
                        />
                      </label>

                      <label 
                        onClick={() => {
                          setLiveStream((prev: any) => ({ ...prev, allowedAccess: 'custom_tiers' }));
                          handleSaveStreamSettings({ allowedAccess: 'custom_tiers' });
                        }}
                        className={`p-3.5 rounded-xl border flex items-center justify-between cursor-pointer transition-all ${
                          liveStream.allowedAccess === 'custom_tiers'
                            ? 'bg-purple-500/10 border-purple-500/40 text-purple-300'
                            : 'bg-surface-950 border-surface-800 text-surface-400 hover:border-surface-700'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <Layers className="w-4 h-4 text-purple-400" />
                          <div>
                            <div className="font-bold text-white text-xs">Specific Membership Tiers Only</div>
                            <div className="text-[11px] text-surface-400">Select which individual subscription tiers have access.</div>
                          </div>
                        </div>
                        <input
                          type="radio"
                          name="allowedAccess"
                          checked={liveStream.allowedAccess === 'custom_tiers'}
                          onChange={() => {}}
                          className="accent-purple-500"
                        />
                      </label>
                    </div>

                    {/* Specific Tiers Checklist */}
                    {liveStream.allowedAccess === 'custom_tiers' && (
                      <div className="p-4 rounded-2xl bg-surface-950 border border-surface-800 space-y-2.5 animate-in fade-in duration-150">
                        <div className="text-xs font-bold text-surface-300 mb-1">
                          Select Allowed Tiers (Live updates immediately):
                        </div>
                        {membershipPlans.length === 0 ? (
                          <p className="text-xs text-surface-500 italic">
                            No membership plans found in database. Create plans in Subscriptions & Memberships first.
                          </p>
                        ) : (
                          <div className="space-y-2">
                            {membershipPlans.map((plan) => {
                              const isChecked = (liveStream.allowedTierIds || []).includes(plan.id);
                              return (
                                <label
                                  key={plan.id}
                                  onClick={(e) => {
                                    e.preventDefault();
                                    handleToggleTier(plan.id);
                                  }}
                                  className={`p-2.5 rounded-xl border flex items-center justify-between cursor-pointer transition-colors ${
                                    isChecked
                                      ? 'bg-purple-500/15 border-purple-500/30 text-white font-semibold'
                                      : 'bg-surface-900 border-surface-800 text-surface-400'
                                  }`}
                                >
                                  <div className="flex items-center gap-2 text-xs">
                                    <Crown className={`w-3.5 h-3.5 ${isChecked ? 'text-purple-400' : 'text-surface-500'}`} />
                                    <span>{plan.name}</span>
                                    <span className="text-surface-500 text-[11px]">
                                      (${plan.price}/{plan.interval || 'mo'})
                                    </span>
                                  </div>
                                  <input
                                    type="checkbox"
                                    checked={isChecked}
                                    onChange={() => {}}
                                    className="accent-purple-500"
                                  />
                                </label>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Save Stream Details Button */}
                <div className="pt-4 border-t border-surface-800">
                  <button
                    type="button"
                    onClick={() => handleSaveStreamSettings()}
                    disabled={isSavingStreamConfig}
                    className="w-full py-3 rounded-xl bg-surface-800 hover:bg-surface-700 text-white font-bold text-xs transition-colors border border-surface-700 flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {isSavingStreamConfig ? (
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <>
                        <Check className="w-4 h-4 text-emerald-400" />
                        <span>Save Stream Details & Permissions</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>

            {/* Bottom Card: Super Chat Tips & In-Stream Monetization Activity */}
            <div className="bg-surface-900 border border-surface-800 rounded-3xl p-6 sm:p-8 space-y-5">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-lg font-bold text-white flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-amber-500" /> Live Super Chat & Tipping Log
                  </h4>
                  <p className="text-xs text-surface-400 mt-0.5">
                    Real-time tips sent by viewers during live streams via Stripe
                  </p>
                </div>
                <div className="text-right">
                  <div className="text-xs text-surface-400">Total Studio Tips</div>
                  <div className="text-xl font-black text-amber-400">
                    ${(liveStream.totalTipsAmount || 0).toFixed(2)}
                  </div>
                </div>
              </div>

              {recentTips.length === 0 ? (
                <div className="p-8 text-center bg-surface-950/40 rounded-2xl border border-surface-800/80 text-surface-500 text-xs">
                  <Heart className="w-8 h-8 text-surface-600 mx-auto mb-2 opacity-40" />
                  No tips received yet. When viewers tip via Super Chat, their contributions will appear here in real time!
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {recentTips.map((tip) => (
                    <div
                      key={tip.id}
                      className="p-4 rounded-2xl bg-surface-950 border border-surface-800/80 space-y-1.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-white text-xs truncate max-w-[150px]">
                          {tip.donorName || 'Anonymous Patron'}
                        </span>
                        <span className="font-black text-amber-400 text-sm">
                          ${(tip.amount || 0).toFixed(2)}
                        </span>
                      </div>
                      {tip.message && (
                        <p className="text-xs text-surface-300 italic">
                          &quot;{tip.message}&quot;
                        </p>
                      )}
                      <div className="text-[10px] text-surface-500 pt-1 flex items-center justify-between">
                        <span>{tip.tierName || 'Super Chat'}</span>
                        <span>{tip.createdAt ? new Date(tip.createdAt.seconds ? tip.createdAt.seconds * 1000 : tip.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Recent'}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : (
          /* Meeting & Consultation Rooms View */
          <div className="space-y-8 animate-in fade-in duration-200">
            {/* Top 2 Action Cards */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Card 1: Create & Name Video Room */}
              <div className="bg-surface-900 border border-surface-800 rounded-3xl p-6 md:p-8 space-y-6 flex flex-col justify-between">
            <div className="space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-500">
                <Sparkles className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-bold text-surface-100">Create & Open Video Room</h3>
              <p className="text-sm text-surface-400">
                Create named consultation rooms for your business. Rooms can be opened and closed anytime from the table below.
              </p>
            </div>

            <form onSubmit={handleCreateRoom} className="space-y-4 pt-4 border-t border-surface-800">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-surface-400 mb-2">
                  Friendly Room Title *
                </label>
                <input
                  id="create-room-input"
                  type="text"
                  required
                  value={newRoomTitle}
                  onChange={(e) => {
                    setNewRoomTitle(e.target.value);
                    if (!newRoomSlug || newRoomSlug === newRoomTitle.toLowerCase().replace(/[^a-z0-9]/g, '-').slice(0, 24)) {
                      setNewRoomSlug(e.target.value.toLowerCase().replace(/[^a-z0-9]/g, '-').replace(/-+/g, '-').slice(0, 24));
                    }
                  }}
                  placeholder="e.g. VIP Consultation with Michael"
                  className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-surface-100 text-sm focus:outline-none focus:border-amber-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-surface-400 mb-1">
                  Custom URL Slug (Optional)
                </label>
                <input
                  type="text"
                  value={newRoomSlug}
                  onChange={(e) => setNewRoomSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))}
                  placeholder="e.g. vip-michael"
                  className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-2 text-xs text-surface-300 font-mono focus:outline-none focus:border-amber-500"
                />
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={isCreatingRoom || !newRoomTitle.trim()}
                  className="w-full bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-surface-950 font-bold py-3 px-4 rounded-xl transition-colors flex items-center justify-center gap-2 text-sm shadow-md cursor-pointer"
                >
                  <PlusCircle className="w-4 h-4" />
                  <span>{isCreatingRoom ? 'Creating & Opening...' : 'Create & Open Room'}</span>
                </button>
              </div>
            </form>
          </div>

          {/* Card 2: Invite CRM Contact */}
          <div id="invite-client-card" className="bg-surface-900 border border-surface-800 rounded-3xl p-6 md:p-8 space-y-6 flex flex-col justify-between">
            <div className="space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400">
                <Users className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-bold text-surface-100">Invite Client via SMS or Email</h3>
              <p className="text-sm text-surface-400">
                Select a room and CRM client to send a direct link via SMS or Email without showing room numbers.
              </p>
            </div>

            <div className="space-y-4 pt-4 border-t border-surface-800">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-surface-400 mb-2">
                  Select Video Room
                </label>
                <select
                  value={inviteRoomId}
                  onChange={(e) => {
                    setInviteRoomId(e.target.value);
                    const selected = savedRooms.find(r => r.id === e.target.value);
                    if (selected) {
                      setInviteRoomTitle(selected.title);
                    } else {
                      setInviteRoomTitle('Direct Video Consultation');
                    }
                  }}
                  className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-surface-200 text-sm focus:outline-none focus:border-amber-500"
                >
                  {savedRooms.length === 0 && (
                    <option value="">No rooms created yet</option>
                  )}
                  {savedRooms.map(r => (
                    <option key={r.id} value={r.id}>
                      {r.title} ({r.status.toUpperCase()})
                    </option>
                  ))}
                </select>
                {inviteRoomId && (
                  <div className="mt-2 px-3 py-1.5 rounded-lg bg-surface-950/80 border border-surface-800 flex items-center justify-between text-xs">
                    <span className="text-surface-400 font-medium">Inviting to Room:</span>
                    <span className="text-amber-400 font-mono font-semibold truncate max-w-[220px]">
                      /call/{inviteRoomId}
                    </span>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-surface-400 mb-2">
                  Select CRM Customer
                </label>
                <select
                  value={selectedCustomerId}
                  onChange={(e) => handleSelectCustomer(e.target.value)}
                  className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-surface-200 text-sm focus:outline-none focus:border-amber-500"
                >
                  <option value="">-- Choose Existing Client or Enter Details --</option>
                  {customers.map(c => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.email || c.phone || 'No contact info'})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-surface-400 mb-1">Client Email</label>
                  <input
                    type="email"
                    value={customEmail}
                    onChange={(e) => setCustomEmail(e.target.value)}
                    placeholder="client@example.com"
                    className="w-full bg-surface-950 border border-surface-800 rounded-xl px-3 py-2 text-xs text-surface-200 focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-surface-400 mb-1">Client Phone (SMS)</label>
                  <input
                    type="tel"
                    value={customPhone}
                    onChange={(e) => setCustomPhone(e.target.value)}
                    placeholder="+1 555-0199"
                    className="w-full bg-surface-950 border border-surface-800 rounded-xl px-3 py-2 text-xs text-surface-200 focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => inviteRoomId && handleCopy(getFullRoomUrl(inviteRoomId))}
                  disabled={!inviteRoomId}
                  className="flex-1 min-w-[130px] bg-surface-800 hover:bg-surface-700 disabled:opacity-40 text-surface-200 font-bold py-2.5 px-3 rounded-xl border border-surface-700 text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5 text-amber-400" />
                  <span>{copiedLink === getFullRoomUrl(inviteRoomId) ? 'Copied' : 'Copy Link'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleSendEmailInvite}
                  disabled={isSendingEmail || !customEmail || !inviteRoomId}
                  className="flex-1 min-w-[130px] bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-white font-bold py-2.5 px-3 rounded-xl text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Mail className="w-3.5 h-3.5" />
                  <span>{isSendingEmail ? 'Sending...' : 'Send Email'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleSendSmsInvite}
                  disabled={isSendingSms || !customPhone || !inviteRoomId}
                  className="flex-1 min-w-[130px] bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white font-bold py-2.5 px-3 rounded-xl text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>{isSendingSms ? 'Sending...' : 'Send SMS'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Section 2: Saved & Active Video Rooms List */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xl font-bold text-surface-100 flex items-center gap-2">
              <Video className="w-5 h-5 text-amber-500" /> Admin Controlled Video Rooms ({savedRooms.length})
            </h3>
            <span className="text-xs text-surface-500">Rooms can be opened or closed only from this panel</span>
          </div>

          {savedRooms.length === 0 ? (
            <div className="bg-surface-900 border border-surface-800 rounded-3xl p-8 text-center space-y-3">
              <Video className="w-10 h-10 text-surface-600 mx-auto" />
              <p className="text-surface-300 font-semibold">No video rooms created yet.</p>
              <p className="text-xs text-surface-500 max-w-md mx-auto">
                Create your first consultation room above. Once created, you can open it for client meetings, invite clients by SMS/Email, or close it when done.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {savedRooms.map((room) => {
                const roomLink = `/call/${room.id}`;
                const fullUrl = getFullRoomUrl(room.id);
                const isOpen = room.status === 'open';

                return (
                  <div
                    key={room.id}
                    className={`bg-surface-900 border rounded-2xl p-5 space-y-4 flex flex-col justify-between transition-colors ${
                      isOpen ? 'border-surface-800 hover:border-emerald-500/40' : 'border-red-950/40 bg-surface-950/40'
                    }`}
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className={`text-xs font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full border flex items-center gap-1.5 ${
                          isOpen
                            ? 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20'
                            : 'text-red-400 bg-red-500/10 border-red-500/20'
                        }`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${isOpen ? 'bg-emerald-400 animate-pulse' : 'bg-red-400'}`}></span>
                          {isOpen ? 'OPEN • Live' : 'CLOSED • Locked'}
                        </span>
                        <span className="text-[11px] text-surface-500 font-mono">
                          {new Date(room.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                      <h4 className="font-bold text-surface-100 text-base">{room.title}</h4>
                      <p className="text-xs text-surface-500 font-mono truncate">{fullUrl}</p>

                      {room.latestSummary && (
                        <div className="flex items-center justify-between p-2 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-300">
                          <div className="flex items-center gap-1.5 font-semibold">
                            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                            <span>AI Meeting Notes</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setSelectedRoomForSummary(room)}
                            className="px-2 py-0.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 text-[11px] font-bold transition-colors cursor-pointer"
                          >
                            View Notes
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="pt-3 border-t border-surface-800 space-y-2">
                      {/* Primary Actions: Launch & Toggle Status */}
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => window.open(roomLink, '_blank')}
                          className="flex-1 bg-amber-500 hover:bg-amber-400 text-surface-950 font-bold py-2 px-3 rounded-xl text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <Video className="w-3.5 h-3.5" /> Launch Room
                        </button>
                        
                        <button
                          onClick={() => handleToggleRoomStatus(room)}
                          className={`px-3 py-2 rounded-xl text-xs font-bold border transition-colors flex items-center gap-1.5 cursor-pointer ${
                            isOpen
                              ? 'bg-red-500/10 hover:bg-red-500/20 text-red-400 border-red-500/30'
                              : 'bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border-emerald-500/30'
                          }`}
                          title={isOpen ? 'Close room to lock out clients' : 'Open room to allow clients in'}
                        >
                          {isOpen ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                          <span>{isOpen ? 'Close Room' : 'Open Room'}</span>
                        </button>
                      </div>

                      {/* Secondary Actions: Quick Invite, Copy, Delete */}
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => {
                            setInviteRoomId(room.id);
                            setInviteRoomTitle(room.title);
                            document.getElementById('invite-client-card')?.scrollIntoView({ behavior: 'smooth' });
                          }}
                          className="flex-1 py-1.5 px-2.5 bg-surface-800 hover:bg-surface-700 text-surface-300 text-[11px] font-semibold rounded-xl border border-surface-700 transition-colors flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <Users className="w-3 h-3 text-blue-400" /> Invite Client
                        </button>

                        <button
                          onClick={() => handleCopy(fullUrl)}
                          className="p-1.5 bg-surface-800 hover:bg-surface-700 text-surface-300 rounded-xl border border-surface-700 text-xs transition-colors cursor-pointer"
                          title="Copy Meeting URL"
                        >
                          {copiedLink === fullUrl ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                        </button>

                        <button
                          onClick={() => handleDeleteRoom(room.id)}
                          className="p-1.5 bg-red-500/10 hover:bg-red-500/20 text-red-400 rounded-xl border border-red-500/30 text-xs transition-colors cursor-pointer"
                          title="Delete Room"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Section 2: Recent Bookings with Video Rooms */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xl font-bold text-surface-100 flex items-center gap-2">
              <Calendar className="w-5 h-5 text-amber-500" /> Scheduled Appointment Rooms
            </h3>
            <span className="text-xs text-surface-500">Every appointment automatically gets its own video room</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {recentBookings.length === 0 ? (
              <div className="col-span-full bg-surface-900 border border-surface-800 rounded-2xl p-8 text-center text-surface-500 text-sm">
                No recent bookings found.
              </div>
            ) : (
              recentBookings.map((b) => {
                const roomLink = `/call/${b.id}`;
                return (
                  <div key={b.id} className="bg-surface-900 border border-surface-800 rounded-2xl p-5 space-y-4 flex flex-col justify-between hover:border-surface-700 transition-colors">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold uppercase tracking-wider text-amber-400 bg-amber-500/10 px-2.5 py-0.5 rounded-full border border-amber-500/20">
                          {b.status || 'Scheduled'}
                        </span>
                        <span className="text-xs text-surface-500 font-mono">
                          {b.date} {b.time}
                        </span>
                      </div>
                      <h4 className="font-bold text-surface-100 text-base">{b.name}</h4>
                      <p className="text-xs text-surface-400 line-clamp-1">{b.service || 'Consultation'}</p>
                      {b.email && (
                        <p className="text-xs text-surface-500 font-mono truncate">{b.email}</p>
                      )}
                    </div>

                    <div className="pt-3 border-t border-surface-800 flex items-center gap-2">
                      <button
                        onClick={() => window.open(roomLink, '_blank')}
                        className="flex-1 bg-amber-500/10 hover:bg-amber-500 text-amber-400 hover:text-surface-950 font-bold py-2 px-3 rounded-xl border border-amber-500/30 text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                      >
                        <Video className="w-3.5 h-3.5" /> Join Room
                      </button>
                      <button
                        onClick={() => handleCopy(`${window.location.origin}${roomLink}`)}
                        className="p-2 bg-surface-800 hover:bg-surface-700 text-surface-300 rounded-xl border border-surface-700 text-xs transition-colors cursor-pointer"
                        title="Copy Meeting URL"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDeleteAppointmentRoom(b.id)}
                        className="p-2 bg-red-500/10 hover:bg-red-500/20 text-red-400 rounded-xl border border-red-500/30 text-xs transition-colors cursor-pointer"
                        title="Delete Scheduled Room"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    )}

        {/* Meeting Summary Viewer Modal */}
        {selectedRoomForSummary && (
          <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
            <div className="bg-surface-950 border border-surface-800 rounded-3xl max-w-2xl w-full max-h-[85vh] flex flex-col shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
              <div className="p-5 border-b border-surface-800 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
                    <Sparkles className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-surface-100 flex items-center gap-2">
                      Meeting Minutes & Action Items
                      {selectedRoomForSummary.summaryModelUsed && (
                        <span className="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full bg-surface-900 border border-surface-800 text-amber-400 font-semibold">
                          {selectedRoomForSummary.summaryModelUsed}
                        </span>
                      )}
                    </h3>
                    <p className="text-xs text-surface-400">
                      {selectedRoomForSummary.title}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedRoomForSummary(null)}
                  className="p-2 text-surface-400 hover:text-surface-100 rounded-xl hover:bg-surface-900 transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-6 space-y-4 custom-scrollbar">
                <div className="flex items-center justify-between p-3 bg-surface-900/60 border border-surface-800 rounded-2xl">
                  <span className="text-xs text-surface-400">
                    Generated on {selectedRoomForSummary.summaryUpdatedAt ? new Date(selectedRoomForSummary.summaryUpdatedAt).toLocaleString() : 'Recent call'}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (selectedRoomForSummary.latestSummary) {
                          navigator.clipboard.writeText(selectedRoomForSummary.latestSummary);
                          setCopiedSummaryText(true);
                          setTimeout(() => setCopiedSummaryText(false), 2000);
                        }
                      }}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-surface-800 hover:bg-surface-700 text-surface-200 rounded-xl text-xs font-semibold border border-surface-700 transition-colors"
                    >
                      <Copy className="w-3.5 h-3.5 text-amber-400" />
                      <span>{copiedSummaryText ? 'Copied!' : 'Copy Notes'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (selectedRoomForSummary.latestSummary) {
                          const blob = new Blob([selectedRoomForSummary.latestSummary], { type: 'text/markdown;charset=utf-8' });
                          const url = URL.createObjectURL(blob);
                          const a = document.createElement('a');
                          a.href = url;
                          a.download = `meeting-summary-${selectedRoomForSummary.id}.md`;
                          a.click();
                          URL.revokeObjectURL(url);
                        }
                      }}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-surface-800 hover:bg-surface-700 text-surface-200 rounded-xl text-xs font-semibold border border-surface-700 transition-colors"
                    >
                      <Download className="w-3.5 h-3.5 text-amber-400" />
                      <span>Download .md</span>
                    </button>
                  </div>
                </div>

                <div className="bg-surface-900/40 border border-surface-800 rounded-2xl p-5 text-sm text-surface-200 leading-relaxed whitespace-pre-wrap font-sans selection:bg-amber-500/20">
                  {selectedRoomForSummary.latestSummary}
                </div>
              </div>

              <div className="p-4 border-t border-surface-800 bg-surface-950/80 flex justify-end">
                <button
                  type="button"
                  onClick={() => setSelectedRoomForSummary(null)}
                  className="px-4 py-2 bg-surface-800 hover:bg-surface-700 text-surface-200 rounded-xl text-xs font-semibold border border-surface-700 transition-colors"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
