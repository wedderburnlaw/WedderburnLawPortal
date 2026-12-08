import React, { useState, useRef, useEffect } from 'react';
import { MessageCircle, X, Send, User, RotateCcw, Mail, Phone, Bot, Sparkles } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { auth, db } from '../utils/firebase';
import { openConnectModal } from './ConnectModal';
import { collection, onSnapshot, serverTimestamp, doc, setDoc, getDoc, addDoc, query, where, getDocs, arrayUnion } from 'firebase/firestore';
import { chatService } from '../services/chatService';
import { useChatMessages } from '../hooks/useChats';
import { onAuthStateChanged } from 'firebase/auth';
import { useAutofill } from '../hooks/useAutofill';
import { ChatMessageRenderer } from './chat/ChatMessageRenderer';

const notifSound = new Audio('/chat-notif.wav');
const GUEST_STORAGE_KEY = 'bcos_guest_chat';

interface StoredGuestSession {
  sessionId: string;
  name: string;
  phone?: string;
  email?: string;
  contact: string;
  contactMethod: 'email' | 'phone' | 'both';
  createdAt: number;
}

export function ChatWidget() {
  const [isOpen, setIsOpen] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const { profile, saveProfile } = useAutofill();

  // Guest intake states (2 separate fields for Phone & Email)
  const [guestName, setGuestName] = useState('');
  const [guestPhone, setGuestPhone] = useState('');
  const [guestEmail, setGuestEmail] = useState('');
  const [subscribeToNewsletter, setSubscribeToNewsletter] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [formError, setFormError] = useState('');

  // Active chat states
  const [isChatActive, setIsChatActive] = useState(false);
  const [sessionId, setSessionId] = useState<string>('');
  const { messages } = useChatMessages(isChatActive && sessionId ? sessionId : undefined);
  const [inputText, setInputText] = useState('');
  const [isClosed, setIsClosed] = useState(false);
  const [adminName, setAdminName] = useState('');
  const [isAssigned, setIsAssigned] = useState(false);
  const [hasUnread, setHasUnread] = useState(false);
  const [isStaffOnline, setIsStaffOnline] = useState(false);
  const [isAiTyping, setIsAiTyping] = useState(false);
  const [isAiActive, setIsAiActive] = useState(true);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const initialLoadRef = useRef(true);
  const typingTimeoutRef = useRef<any>(null);

  // Prefill form from sitewide autofill profile
  useEffect(() => {
    if (!isChatActive) {
      if (!guestName && profile.name) setGuestName(profile.name);
      if (!guestPhone && profile.phone) setGuestPhone(profile.phone);
      if (!guestEmail && profile.email) setGuestEmail(profile.email);
    }
  }, [profile, isChatActive]);

  // 1. Listen to staff online status
  useEffect(() => {
    const unsubscribe = onSnapshot(collection(db, 'admins'), (snapshot) => {
      let online = false;
      snapshot.forEach(docSnap => {
        if (docSnap.data().status === 'online') online = true;
      });
      setIsStaffOnline(online);
    }, (error) => {
      console.warn("Staff status read listener:", error);
    });
    return () => unsubscribe();
  }, []);

  // 2. Initialize session from Auth user or localStorage guest session
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (user) {
        const uidSession = user.uid;
        setSessionId(uidSession);
        setGuestName(user.displayName || user.email?.split('@')[0] || 'Client');
        if (user.phoneNumber) setGuestPhone(user.phoneNumber);
        if (user.email) setGuestEmail(user.email);
        setIsChatActive(true);
      } else {
        // Check localStorage for existing guest session
        try {
          const saved = localStorage.getItem(GUEST_STORAGE_KEY);
          if (saved) {
            const parsed: StoredGuestSession = JSON.parse(saved);
            if (parsed.sessionId && parsed.name) {
              setSessionId(parsed.sessionId);
              setGuestName(parsed.name);
              if (parsed.phone) setGuestPhone(parsed.phone);
              if (parsed.email) setGuestEmail(parsed.email);
              setIsChatActive(true);
            }
          }
        } catch (e) {
          console.warn("Failed to restore guest chat session:", e);
        }
      }
    });

    return () => unsubscribe();
  }, []);

  // Prevent initial load notification sound
  useEffect(() => {
    const timer = setTimeout(() => { initialLoadRef.current = false; }, 2000);
    return () => clearTimeout(timer);
  }, []);

  // Initial AI live chat availability check
  useEffect(() => {
    fetch('/api/chat-session?action=status')
      .then(r => r.json())
      .then(data => {
        if (data && typeof data.isAiActive === 'boolean') {
          setIsAiActive(data.isAiActive);
        }
      })
      .catch(() => {});
  }, []);

  // Play chime on incoming admin messages & dismiss AI typing indicator
  useEffect(() => {
    if (messages.length > 0 && !initialLoadRef.current) {
      const lastMsg = messages[messages.length - 1];
      if (lastMsg.sender === 'admin' || lastMsg.sender === 'system') {
        setIsAiTyping(false);
        if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
        notifSound.play().catch(e => console.warn("Audio blocked:", e));
      }
      setTimeout(() => scrollToBottom(), 100);
    }
  }, [messages]);

  // Keep scrolled to bottom when typing indicator shows
  useEffect(() => {
    if (isAiTyping) {
      setTimeout(() => scrollToBottom(), 50);
    }
  }, [isAiTyping]);

  // Listen to active session status (closure, assigned admin, unread status, AI status)
  useEffect(() => {
    if (!isChatActive || !sessionId) return;

    const sessionRef = doc(db, 'activeSessions', sessionId);
    const unsubscribe = onSnapshot(sessionRef, (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        setIsClosed(data.status === 'closed');
        setAdminName(data.assignedName || '');
        setIsAssigned(Boolean(data.assignedTo));
        setHasUnread(data.hasUnreadUser || false);
        if (typeof data.isAiActive === 'boolean') {
          setIsAiActive(data.isAiActive);
        }
      } else {
        setIsClosed(false);
      }
    });

    return () => unsubscribe();
  }, [isChatActive, sessionId]);

  // Clear unread mark when user opens the widget
  useEffect(() => {
    if (isOpen && hasUnread && sessionId) {
      setDoc(doc(db, 'activeSessions', sessionId), { hasUnreadUser: false }, { merge: true }).catch(console.error);
      setHasUnread(false);
    }
  }, [isOpen, hasUnread, sessionId]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  // Start Guest Live Chat without needing an account
  const handleStartGuestChat = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = guestName.trim();
    const trimmedPhone = guestPhone.trim();
    const trimmedEmail = guestEmail.trim().toLowerCase();

    if (!trimmedName || trimmedName.length < 2) {
      setFormError('Please enter your full name.');
      return;
    }

    const hasPhone = Boolean(trimmedPhone && trimmedPhone.replace(/\D/g, '').length >= 7);
    const hasEmail = Boolean(trimmedEmail && trimmedEmail.includes('@') && trimmedEmail.includes('.'));

    if (!hasPhone && !hasEmail) {
      setFormError('Please enter at least a valid phone number or email address so we can assist you.');
      return;
    }

    setIsLoading(true);
    setFormError('');

    try {
      const contactParts = [trimmedPhone, trimmedEmail].filter(Boolean);
      const combinedContactInfo = contactParts.join(' • ');
      const contactMethod: 'email' | 'phone' | 'both' = hasPhone && hasEmail ? 'both' : (hasEmail ? 'email' : 'phone');

      // Always generate a fresh, isolated guest session ID for new conversation.
      // Guarantees anonymous visitors never inherit or see a customer's past chats.
      let activeSessionId = `guest_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 7)}`;

      // 1. Call server-side Admin SDK relay (deduplicates against existing CRM customer and session thread)
      try {
        const res = await fetch('/api/chat-session', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'start',
            sessionId: activeSessionId,
            name: trimmedName,
            phone: trimmedPhone,
            email: trimmedEmail,
            subscribeToNewsletter
          })
        });
        if (res.ok) {
          const resData = await res.json();
          if (resData.sessionId) {
            activeSessionId = resData.sessionId;
          }
        }
      } catch (err) {
        console.warn("Server chat-session relay failed, falling back to local session:", err);
      }

      // 2. Client-side optimistic synchronization (canonical email ID prevents duplicate CRM rows)
      const crmDocId = hasEmail 
        ? trimmedEmail 
        : (hasPhone ? `phone_${trimmedPhone.replace(/\D/g, '')}` : `lead_${activeSessionId}`);

      const nameParts = (trimmedName && trimmedName !== 'Visitor') ? trimmedName.split(' ') : [];
      const firstName = nameParts[0] || '';
      const lastName = nameParts.slice(1).join(' ') || '';

      const customerPayload: any = {
        source: 'Live Chat',
        leadType: 'live_chat',
        lastActivity: serverTimestamp(),
        lastChatAt: serverTimestamp(),
        tags: arrayUnion('Live Chat', 'Lead')
      };

      if (firstName) customerPayload.firstName = firstName;
      if (lastName) customerPayload.lastName = lastName;
      if (trimmedName && trimmedName !== 'Visitor') customerPayload.name = trimmedName;

      if (hasEmail) {
        customerPayload.email = trimmedEmail;
        if (subscribeToNewsletter) customerPayload.emailOptIn = true;
      }
      if (hasPhone) {
        customerPayload.phone = trimmedPhone;
        if (subscribeToNewsletter) customerPayload.smsOptIn = true;
      }

      setDoc(doc(db, 'pos_customers', crmDocId), customerPayload, { merge: true }).catch(e => {
        console.warn("Client pos_customers write ignored (managed by Admin SDK):", e);
      });

      if (subscribeToNewsletter && hasEmail) {
        addDoc(collection(db, 'subscribers'), {
          email: trimmedEmail,
          name: trimmedName,
          phone: trimmedPhone || undefined,
          createdAt: serverTimestamp(),
          source: 'Live Chat'
        }).catch(e => console.warn("Client subscribers write ignored:", e));
      }

      // 3. Save to template-wide autofill profile for seamless cross-form autofill
      saveProfile({
        name: trimmedName,
        phone: trimmedPhone || undefined,
        email: trimmedEmail || undefined
      });

      // 4. Create active session and chats document for client listener
      const initialSessionData = {
        sessionId: activeSessionId,
        contactName: trimmedName,
        contactInfo: combinedContactInfo,
        contactMethod: contactMethod === 'both' ? 'email' : contactMethod,
        phone: trimmedPhone || '',
        email: trimmedEmail || '',
        lastMessage: 'Chat Started',
        lastMessageAt: serverTimestamp(),
        status: 'open',
        hasUnreadAdmin: true,
        source: 'Live Chat'
      };

      await Promise.allSettled([
        setDoc(doc(db, 'activeSessions', activeSessionId), initialSessionData, { merge: true }),
        setDoc(doc(db, 'chats', activeSessionId), initialSessionData, { merge: true })
      ]);

      // 5. Save to localStorage for instant reload persistence
      const sessionStore: StoredGuestSession = {
        sessionId: activeSessionId,
        name: trimmedName,
        phone: trimmedPhone,
        email: trimmedEmail,
        contact: combinedContactInfo,
        contactMethod,
        createdAt: Date.now()
      };
      localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(sessionStore));

      setSessionId(activeSessionId);
      setIsChatActive(true);
      setIsClosed(false);
    } catch (err: any) {
      console.error("Failed to start guest chat:", err);
      setFormError(err.message || 'Unable to connect to live chat. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  // Reset or restart conversation
  const handleResetChat = () => {
    localStorage.removeItem(GUEST_STORAGE_KEY);
    setIsChatActive(false);
    setSessionId('');
    setIsClosed(false);
    setInputText('');
  };

  // Send message
  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim() || !sessionId || isClosed) return;

    const textToSend = inputText;
    setInputText('');

    // Trigger AI typing animation when AI is active
    if (isAiActive && !isAssigned) {
      setIsAiTyping(true);
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = setTimeout(() => {
        setIsAiTyping(false);
      }, 15000);
    }

    const senderName = guestName.trim() || auth.currentUser?.displayName || 'Visitor';
    const senderContact = [guestPhone.trim(), guestEmail.trim()].filter(Boolean).join(' • ') || auth.currentUser?.email || '';

    try {
      let clientSuccess = false;
      try {
        const sessionRef = doc(db, 'activeSessions', sessionId);
        const sessionSnap = await getDoc(sessionRef).catch(() => null);

        if (!sessionSnap || !sessionSnap.exists() || sessionSnap.data()?.status === 'closed') {
          const reopenData = {
            sessionId,
            contactName: senderName,
            contactInfo: senderContact,
            contactMethod: guestEmail ? 'email' : 'sms',
            lastMessage: `${senderName}: ${textToSend}`,
            lastMessageAt: serverTimestamp(),
            status: 'open',
            hasUnreadAdmin: true
          };
          await Promise.allSettled([
            setDoc(sessionRef, reopenData, { merge: true }),
            setDoc(doc(db, 'chats', sessionId), reopenData, { merge: true })
          ]);
          setIsClosed(false);
        }

        await chatService.sendMessage(sessionId, 'user', senderName, textToSend, false);

        // Keep chats collection doc in sync for intake notifications
        await setDoc(doc(db, 'chats', sessionId), {
          contactName: senderName,
          lastMessage: `${senderName}: ${textToSend}`,
          lastMessageAt: serverTimestamp(),
          hasUnreadAdmin: true
        }, { merge: true }).catch(() => {});

        clientSuccess = true;
      } catch (clientErr: any) {
        console.warn("Client-side sendMessage threw error, relaying via /api/chat-session Admin SDK:", clientErr);
      }

      // If client write was blocked by security rules or failed, relay through server Admin SDK
      if (!clientSuccess) {
        await fetch('/api/chat-session', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'message',
            sessionId,
            text: textToSend,
            senderName,
            senderContact
          })
        }).catch(apiErr => console.error("Admin SDK relay failed:", apiErr));
      }

      // Notify admin & invoke AI auto-responder if not assigned
      if (!isAssigned) {
        fetch('/api/chat-notification', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            sessionId,
            message: textToSend,
            isFirstMessage: false,
            contactName: senderName,
            contactInfo: senderContact,
            pathname: typeof window !== 'undefined' ? window.location.pathname : '',
            currentUrl: typeof window !== 'undefined' ? window.location.href : ''
          })
        })
          .then(async (res) => {
            const data = await res.json().catch(() => null);
            if (data && !data.aiResponded) {
              setIsAiTyping(false);
              if (data.aiError) {
                console.warn('[Live Chat AI Assistant Notice]:', data.aiError);
                try {
                  await chatService.sendMessage(
                    sessionId,
                    'system',
                    'System Notice',
                    `⚠️ AI Assistant Notice: ${data.aiError}. (Check Settings in Dashboard > AI Automation)`,
                    false
                  );
                } catch (sendErr) {
                  console.warn("Could not post diagnostic error to chat:", sendErr);
                }
              }
            }
          })
          .catch(e => {
            setIsAiTyping(false);
            console.warn("Notification error:", e);
          });
      }
    } catch (error) {
      console.error('Error sending message:', error);
    }
  };

  return (
    <div className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-50 flex flex-col items-end pointer-events-none">
      <div className="pointer-events-auto">
        <AnimatePresence>
          {isOpen && (
            <motion.div
              initial={{ opacity: 0, y: 20, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 20, scale: 0.95 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 sm:inset-auto sm:bottom-[90px] sm:right-6 w-full sm:w-[370px] h-full sm:h-[550px] bg-surface-950 sm:border border-surface-800 sm:rounded-2xl shadow-2xl overflow-hidden flex flex-col z-[60]"
            >
              {/* Header */}
              <div className="bg-primary-500 p-4 flex justify-between items-center shrink-0">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-full bg-surface-900 flex items-center justify-center shadow-inner">
                    <MessageCircle className="w-5 h-5 text-primary-500" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-bold text-surface-900 leading-tight">Live Chat</h3>
                      {isStaffOnline && (
                        <span className="flex items-center gap-1 bg-green-600 text-white px-1.5 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider shadow-sm">
                          <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse"></span>
                          Online
                        </span>
                      )}
                    </div>
                    <p className="text-surface-900/80 text-xs font-medium">
                      {adminName 
                        ? `Talking with ${adminName}` 
                        : (isAiActive && !isAssigned ? 'AI Assistant • Instant Answers' : 'A team member will connect shortly')}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  {isChatActive && (
                    <button
                      onClick={handleResetChat}
                      title="Start fresh conversation"
                      className="text-surface-900/70 hover:text-surface-900 transition-colors p-1.5 rounded-lg hover:bg-black/10"
                    >
                      <RotateCcw className="w-4 h-4" />
                    </button>
                  )}
                  <button
                    onClick={() => setIsOpen(false)}
                    className="text-surface-900/70 hover:text-surface-900 transition-colors p-1.5 rounded-lg hover:bg-black/10"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {/* Chat Body */}
              <div className="flex-1 bg-surface-900/50 flex flex-col overflow-hidden">
                {!isChatActive ? (
                  // Guest Intake Form (2 separate fields for Phone & Email with Autofill)
                  <div className="flex-1 p-5 sm:p-6 flex flex-col justify-center overflow-y-auto">
                    <div className="text-center mb-5">
                      <div className="w-11 h-11 bg-primary-500/10 text-primary-400 rounded-2xl flex items-center justify-center mx-auto mb-2.5 border border-primary-500/20">
                        <MessageCircle className="w-5 h-5" />
                      </div>
                      <h4 className="text-surface-100 font-bold text-base mb-1">Start a Conversation</h4>
                      <p className="text-surface-400 text-xs leading-relaxed">
                        No password needed! Please enter your details below.
                      </p>
                    </div>

                    {formError && (
                      <div className="mb-4 bg-red-500/10 border border-red-500/20 text-red-400 p-3 rounded-xl text-xs">
                        {formError}
                      </div>
                    )}

                    <form onSubmit={handleStartGuestChat} className="space-y-3" autoComplete="on">
                      {/* Name Field */}
                      <div>
                        <label htmlFor="chat-guest-name" className="block text-xs font-medium text-surface-300 mb-1">
                          Full Name <span className="text-primary-400">*</span>
                        </label>
                        <div className="relative">
                          <User className="w-4 h-4 text-surface-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                          <input
                            id="chat-guest-name"
                            name="name"
                            type="text"
                            autoComplete="name"
                            required
                            placeholder="e.g. Alex Morgan"
                            value={guestName}
                            onChange={(e) => setGuestName(e.target.value)}
                            className="w-full bg-surface-950 border border-surface-800 rounded-xl pl-10 pr-4 py-2.5 text-surface-100 placeholder:text-surface-600 focus:outline-none focus:border-primary-500 transition-colors text-sm"
                          />
                        </div>
                      </div>

                      {/* Phone Number Field */}
                      <div>
                        <label htmlFor="chat-guest-phone" className="block text-xs font-medium text-surface-300 mb-1">
                          Phone Number <span className="text-surface-500 text-[11px]">(or Email below)</span>
                        </label>
                        <div className="relative">
                          <Phone className="w-4 h-4 text-surface-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                          <input
                            id="chat-guest-phone"
                            name="tel"
                            type="tel"
                            autoComplete="tel"
                            placeholder="e.g. (555) 000-1234"
                            value={guestPhone}
                            onChange={(e) => setGuestPhone(e.target.value)}
                            className="w-full bg-surface-950 border border-surface-800 rounded-xl pl-10 pr-4 py-2.5 text-surface-100 placeholder:text-surface-600 focus:outline-none focus:border-primary-500 transition-colors text-sm"
                          />
                        </div>
                      </div>

                      {/* Email Address Field */}
                      <div>
                        <label htmlFor="chat-guest-email" className="block text-xs font-medium text-surface-300 mb-1">
                          Email Address <span className="text-surface-500 text-[11px]">(or Phone above)</span>
                        </label>
                        <div className="relative">
                          <Mail className="w-4 h-4 text-surface-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                          <input
                            id="chat-guest-email"
                            name="email"
                            type="email"
                            autoComplete="email"
                            placeholder="e.g. alex@example.com"
                            value={guestEmail}
                            onChange={(e) => setGuestEmail(e.target.value)}
                            className="w-full bg-surface-950 border border-surface-800 rounded-xl pl-10 pr-4 py-2.5 text-surface-100 placeholder:text-surface-600 focus:outline-none focus:border-primary-500 transition-colors text-sm"
                          />
                        </div>
                      </div>

                      <div className="flex items-start gap-2 pt-1 px-0.5">
                        <input
                          type="checkbox"
                          id="chat-guest-newsletter"
                          name="newsletter"
                          checked={subscribeToNewsletter}
                          onChange={(e) => setSubscribeToNewsletter(e.target.checked)}
                          className="mt-0.5 rounded border-surface-700 text-primary-500 focus:ring-primary-500 bg-surface-950"
                        />
                        <label htmlFor="chat-guest-newsletter" className="text-xs text-surface-400 cursor-pointer hover:text-surface-200 select-none leading-tight">
                          Keep me updated with news and offers
                        </label>
                      </div>

                      <button
                        type="submit"
                        disabled={isLoading}
                        className="w-full bg-primary-500 hover:bg-primary-400 text-surface-900 font-bold py-3 rounded-xl transition-all shadow-lg shadow-primary-500/20 disabled:opacity-50 text-sm flex items-center justify-center gap-2 mt-2"
                      >
                        {isLoading ? (
                          <div className="w-4 h-4 border-2 border-surface-900 border-t-transparent rounded-full animate-spin"></div>
                        ) : (
                          <>
                            <MessageCircle className="w-4 h-4" />
                            Start Live Chat
                          </>
                        )}
                      </button>
                    </form>

                    <div className="mt-4 pt-3.5 border-t border-surface-800/80 text-center">
                      <button
                        type="button"
                        onClick={() => {
                          setIsOpen(false);
                          openConnectModal();
                        }}
                        className="text-xs text-surface-400 hover:text-primary-400 transition-colors"
                      >
                        Want to view saved records? <span className="underline font-medium">Connect Account</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  // Active Live Chat
                  <>
                    {/* AI Transparency Notice Banner */}
                    <div className="px-3.5 py-2 bg-surface-950/90 border-b border-surface-800/80 flex items-center justify-between text-[11px] shrink-0">
                      <div className="flex items-center gap-2 min-w-0">
                        {isAiActive && !isAssigned ? (
                          <>
                            <span className="relative flex h-2 w-2 shrink-0">
                              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary-400 opacity-75"></span>
                              <span className="relative inline-flex rounded-full h-2 w-2 bg-primary-500"></span>
                            </span>
                            <span className="text-surface-300 font-medium truncate">
                              Chatting with AI Assistant <span className="text-surface-500 hidden sm:inline">• Staff notified</span>
                            </span>
                          </>
                        ) : (
                          <>
                            <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0"></span>
                            <span className="text-surface-300 font-medium truncate">
                              {adminName ? `Connected with ${adminName}` : 'A team member will connect shortly'}
                            </span>
                          </>
                        )}
                      </div>
                      {isAiActive && !isAssigned ? (
                        <span className="text-[10px] font-mono uppercase tracking-wider text-primary-300 bg-primary-500/15 border border-primary-500/30 px-1.5 py-0.5 rounded shrink-0 flex items-center gap-1">
                          <Bot className="w-3 h-3 text-primary-400" />
                          <span>AI Live</span>
                        </span>
                      ) : (
                        <span className="text-[10px] font-mono uppercase tracking-wider text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-1.5 py-0.5 rounded shrink-0">
                          Human
                        </span>
                      )}
                    </div>

                    <div className="flex-1 overflow-y-auto p-4 space-y-3.5">
                      {messages.length === 0 ? (
                        <div className="h-full flex flex-col items-center justify-center text-surface-500 space-y-2.5 p-6 text-center">
                          <div className="w-12 h-12 rounded-full bg-surface-800/50 flex items-center justify-center text-primary-500/50">
                            {isAiActive && !isAssigned ? <Bot className="w-6 h-6 text-primary-400" /> : <MessageCircle className="w-6 h-6" />}
                          </div>
                          <div>
                            <p className="text-sm font-medium text-surface-300">Connected as {guestName}</p>
                            <p className="text-xs text-surface-500">
                              {isAiActive && !isAssigned
                                ? "You are chatting with our AI assistant. Feel free to ask about services, bookings, or questions!"
                                : "A team member will connect shortly. Send a message below to start."}
                            </p>
                          </div>
                        </div>
                      ) : (
                        messages.map((msg) => (
                          <div
                            key={msg.id}
                            className={`flex ${msg.sender === 'user' ? 'justify-end' : msg.sender === 'system' ? 'justify-center' : 'justify-start'}`}
                          >
                            {msg.sender === 'system' ? (
                              <div className="bg-surface-800/60 px-3 py-1 rounded-full text-[10px] text-primary-400/90 my-1.5 border border-primary-500/10 font-medium">
                                {msg.text}
                              </div>
                            ) : (
                              <div
                                className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-sm shadow-md ${
                                  msg.sender === 'user'
                                    ? 'bg-primary-500 text-surface-900 rounded-br-none font-medium'
                                    : 'bg-surface-800 text-surface-100 rounded-bl-none border border-surface-700/80'
                                }`}
                              >
                                {msg.sender !== 'user' && (
                                  <div className="text-[10px] text-surface-400 font-semibold mb-0.5 flex items-center gap-1.5">
                                    <span>{msg.senderName || 'Support'}</span>
                                    {((msg as any).isAiGenerated || msg.senderName?.toLowerCase().includes('ai')) && (
                                      <span className="text-[9px] font-mono uppercase bg-primary-500/15 text-primary-300 px-1 py-0.2 rounded border border-primary-500/30">
                                        AI
                                      </span>
                                    )}
                                  </div>
                                )}
                                <ChatMessageRenderer text={msg.text} isUser={msg.sender === 'user'} />
                              </div>
                            )}
                          </div>
                        ))
                      )}

                      {/* AI is Typing Animation */}
                      {isAiTyping && (
                        <div className="flex justify-start">
                          <div className="bg-surface-800 text-surface-200 rounded-2xl rounded-bl-none px-3.5 py-2.5 border border-surface-700/80 shadow-md flex items-center gap-2">
                            <Bot className="w-3.5 h-3.5 text-primary-400 animate-pulse" />
                            <span className="text-xs text-surface-300 font-medium">AI is typing</span>
                            <span className="flex items-center gap-1 ml-0.5">
                              <span className="w-1.5 h-1.5 rounded-full bg-primary-400 animate-bounce" style={{ animationDelay: '0ms' }} />
                              <span className="w-1.5 h-1.5 rounded-full bg-primary-400 animate-bounce" style={{ animationDelay: '150ms' }} />
                              <span className="w-1.5 h-1.5 rounded-full bg-primary-400 animate-bounce" style={{ animationDelay: '300ms' }} />
                            </span>
                          </div>
                        </div>
                      )}

                      <div ref={messagesEndRef} />
                    </div>

                    {/* Input Bar or Closed State */}
                    <div className="p-3.5 bg-surface-950 border-t border-surface-800 shrink-0">
                      {isClosed ? (
                        <div className="text-center py-2 px-3 bg-surface-900/80 rounded-xl border border-surface-800 space-y-2">
                          <p className="text-xs text-surface-400">This conversation has ended.</p>
                          <button
                            onClick={handleResetChat}
                            className="text-xs font-semibold text-primary-400 hover:text-primary-300 underline"
                          >
                            Start a new chat
                          </button>
                        </div>
                      ) : (
                        <form onSubmit={handleSendMessage} className="flex items-center gap-2">
                          <input
                            type="text"
                            value={inputText}
                            onChange={(e) => setInputText(e.target.value)}
                            placeholder="Type a message..."
                            className="flex-1 bg-surface-900 border border-surface-800 rounded-full px-4 py-2 text-surface-100 placeholder:text-surface-500 focus:outline-none focus:border-primary-500 transition-colors text-sm"
                            autoFocus
                          />
                          <button
                            type="submit"
                            disabled={!inputText.trim()}
                            className="w-9 h-9 rounded-full bg-primary-500 flex items-center justify-center text-surface-900 hover:bg-primary-400 transition-colors disabled:opacity-40 shrink-0 shadow-lg shadow-primary-500/20"
                          >
                            <Send className="w-4 h-4 ml-0.5" />
                          </button>
                        </form>
                      )}
                    </div>
                  </>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Floating Bubble Button */}
        <motion.button
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          onHoverStart={() => setIsHovered(true)}
          onHoverEnd={() => setIsHovered(false)}
          onClick={() => setIsOpen(!isOpen)}
          className="w-14 h-14 bg-primary-500 rounded-full flex items-center justify-center shadow-[0_0_20px_rgba(245,158,11,0.3)] text-surface-900 transition-all hover:shadow-[0_0_25px_rgba(245,158,11,0.5)] z-50 relative"
        >
          {(isStaffOnline || hasUnread) && !isOpen && (
            <span className={`absolute top-0 right-0 w-3.5 h-3.5 rounded-full border-2 border-surface-950 shadow-[0_0_8px_rgba(0,0,0,0.6)] ${hasUnread ? 'bg-red-500 shadow-red-500/50' : 'bg-green-500 shadow-green-500/50'}`}>
              <span className={`absolute inset-0 rounded-full animate-ping opacity-75 ${hasUnread ? 'bg-red-500' : 'bg-green-500'}`}></span>
            </span>
          )}
          <AnimatePresence mode="wait">
            {isOpen ? (
              <motion.div
                key="close"
                initial={{ rotate: -90, opacity: 0 }}
                animate={{ rotate: 0, opacity: 1 }}
                exit={{ rotate: 90, opacity: 0 }}
                transition={{ duration: 0.2 }}
              >
                <X className="w-6 h-6" />
              </motion.div>
            ) : (
              <motion.div
                key="chat"
                initial={{ rotate: 90, opacity: 0 }}
                animate={{ rotate: 0, opacity: 1 }}
                exit={{ rotate: 90, opacity: 0 }}
                transition={{ duration: 0.2 }}
              >
                <MessageCircle className="w-6 h-6" />
              </motion.div>
            )}
          </AnimatePresence>
          
          {!isOpen && isHovered && (
            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              className="absolute right-full mr-4 bg-surface-900 text-surface-100 px-4 py-2 rounded-xl text-sm font-medium whitespace-nowrap border border-surface-800 shadow-xl"
            >
              Chat with us
            </motion.div>
          )}
        </motion.button>
      </div>
    </div>
  );
}
