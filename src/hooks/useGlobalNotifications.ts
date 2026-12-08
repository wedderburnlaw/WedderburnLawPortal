import { useEffect, useRef, useState } from 'react';
import { collection, onSnapshot, doc } from 'firebase/firestore';
import { db } from '../utils/firebase';

export type ChimeSoundType = 'default' | 'chime' | 'bell' | 'pulse' | 'pop';

// Helper to safely play notification chime across the entire site
export function playChime(soundType: ChimeSoundType = 'default', volume: number = 1.0) {
  if (typeof window === 'undefined') return;
  const vol = Math.max(0, Math.min(1, volume));

  // If synthetic web audio tone requested
  if (soundType && soundType !== 'default') {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        const now = ctx.currentTime;
        const masterGain = ctx.createGain();
        masterGain.gain.setValueAtTime(vol * 0.35, now);
        masterGain.connect(ctx.destination);

        if (soundType === 'chime') {
          const osc1 = ctx.createOscillator();
          const osc2 = ctx.createOscillator();
          osc1.type = 'sine';
          osc2.type = 'sine';
          osc1.frequency.setValueAtTime(523.25, now);
          osc2.frequency.setValueAtTime(659.25, now + 0.1);
          osc1.connect(masterGain);
          osc2.connect(masterGain);
          masterGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.6);
          osc1.start(now);
          osc1.stop(now + 0.2);
          osc2.start(now + 0.1);
          osc2.stop(now + 0.6);
          return;
        } else if (soundType === 'bell') {
          const osc = ctx.createOscillator();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(880, now);
          osc.connect(masterGain);
          masterGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.8);
          osc.start(now);
          osc.stop(now + 0.8);
          return;
        } else if (soundType === 'pulse') {
          const osc = ctx.createOscillator();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(440, now);
          osc.frequency.exponentialRampToValueAtTime(880, now + 0.08);
          osc.connect(masterGain);
          masterGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.25);
          osc.start(now);
          osc.stop(now + 0.25);
          return;
        } else if (soundType === 'pop') {
          const osc = ctx.createOscillator();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(320, now);
          osc.frequency.exponentialRampToValueAtTime(140, now + 0.08);
          osc.connect(masterGain);
          masterGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
          osc.start(now);
          osc.stop(now + 0.12);
          return;
        }
      }
    } catch (e) {
      console.warn("Synthesizer tone failed, falling back to audio file chime:", e);
    }
  }

  // Default standard site-wide audio chime
  try {
    const audio = new Audio('/chat-notif.wav');
    audio.volume = vol;
    const playPromise = audio.play();
    if (playPromise !== undefined) {
      playPromise.catch((err) => {
        console.warn("Audio autoplay blocked by browser (user gesture required):", err);
      });
    }
  } catch (err) {
    console.error("Failed to play audio chime:", err);
  }
}

// Helper to purge all lingering notifications from phone / browser notification center
export async function clearAllPwaNotifications(): Promise<number> {
  if (typeof window === 'undefined') return 0;
  let clearedCount = 0;
  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.ready;
      if (reg && reg.getNotifications) {
        const notifs = await reg.getNotifications();
        clearedCount = notifs.length;
        notifs.forEach(n => {
          try { n.close(); } catch (e) {}
        });
      }
    }
  } catch (err) {
    console.warn("Failed to clear ServiceWorker notifications:", err);
  }
  return clearedCount;
}

// Helper to extract timestamp from various Firestore document formats
export function getDocTimestamp(data: any): number | null {
  if (!data) return null;
  const fields = [data.createdAt, data.timestamp, data.lastMessageAt, data.date, data.updatedAt];
  for (const f of fields) {
    if (!f) continue;
    if (typeof f.toMillis === 'function') return f.toMillis();
    if (typeof f.toDate === 'function') return f.toDate().getTime();
    if (typeof f === 'number') return f;
    if (typeof f === 'string') {
      const parsed = Date.parse(f);
      if (!isNaN(parsed)) return parsed;
    }
  }
  return null;
}

// Helper to dispatch mobile PWA push notification or desktop notification
export async function sendPwaNotification(title: string, options?: NotificationOptions & { tag?: string }) {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;

  const defaultOptions: NotificationOptions & { vibrate?: number[]; tag?: string; renotify?: boolean } = {
    icon: '/images/logo.png',
    badge: '/images/logo.png',
    // Vibration pattern for mobile devices (vibrate 200ms, pause 100ms, vibrate 200ms)
    vibrate: [200, 100, 200],
    tag: options?.tag || 'bcos-intake',
    renotify: true,
    ...options
  };

  // Try service worker showNotification first (Required for mobile PWAs on iOS & Android)
  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.ready;
      if (reg && reg.showNotification) {
        await reg.showNotification(title, defaultOptions);
        return;
      }
    }
  } catch (err) {
    console.warn("ServiceWorker showNotification failed, falling back to Notification API", err);
  }

  // Desktop browser fallback
  try {
    new Notification(title, defaultOptions);
  } catch (err) {
    console.warn("Desktop Notification constructor failed:", err);
  }
}

// Helper to request notification permission and warm up audio context on user gesture
export async function enableDeviceNotifications(): Promise<'granted' | 'denied' | 'default'> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'denied';
  }

  // Warm up audio so future intake sounds are not blocked by browser autoplay policy
  try {
    const audio = new Audio('/chat-notif.wav');
    audio.volume = 0.01;
    audio.play().then(() => {
      audio.pause();
      audio.currentTime = 0;
    }).catch(() => {});
  } catch (e) {}

  const perm = await Notification.requestPermission();
  if (perm === 'granted') {
    await sendPwaNotification("Notifications & Sound Active", {
      body: "You will receive real-time push alerts and audio chimes for all intake events."
    });
    playChime();
  }
  return perm;
}

export function useGlobalNotifications(adminEmail: string | undefined) {
  const sessionStartTime = useRef(Date.now());
  const [settings, setSettings] = useState<Record<string, any>>({
    bookingsAudio: true,
    formsAudio: true,
    ordersAudio: true,
    salesAudio: true,
    customersAudio: true,
    contactsAudio: true,
    ticketsAudio: true,
    dispatchAudio: true,
    subscriptionsAudio: true,
    chatsAudio: true,
    aiAudio: true,
    emailsAudio: true,
    notificationSound: 'default',
    notificationVolume: 1.0,
  });
  const settingsRef = useRef(settings);

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  // Purge lingering/stale notifications from phone lockscreen on initial startup
  useEffect(() => {
    clearAllPwaNotifications().catch(() => {});
  }, []);

  // Fetch notification settings
  useEffect(() => {
    const unsub = onSnapshot(doc(db, 'settings', 'notifications'), (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        setSettings(prev => ({ ...prev, ...data }));
        settingsRef.current = { ...settingsRef.current, ...data };
      }
    }, (err) => console.warn('Global notifications settings listener notice:', err.message));
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!adminEmail) return;

    const dispatchIntakeAlert = (
      title: string,
      body: string,
      isAudioEnabled: boolean = true,
      docData?: any,
      tag?: string
    ) => {
      // 1. Double protection: If document has a creation timestamp, reject anything created before this session started (-30s margin)
      if (docData) {
        const docTime = getDocTimestamp(docData);
        if (docTime && docTime < sessionStartTime.current - 30_000) {
          // Document was created in the past - ignore completely!
          return;
        }
      }

      const currentSettings = settingsRef.current;

      // 2. Play audio chime if enabled for this event
      if (isAudioEnabled !== false) {
        playChime(currentSettings.notificationSound || 'default', currentSettings.notificationVolume ?? 1.0);
      }

      // 3. Dispatch PWA mobile push notification with tag
      sendPwaNotification(title, { body, tag });
    };

    // 1. Listen to Bookings
    let isInitialBookings = true;
    const unsubBookings = onSnapshot(collection(db, 'bookings'), (snapshot) => {
      if (isInitialBookings) {
        isInitialBookings = false;
        return;
      }
      snapshot.docChanges().forEach((change) => {
        if (change.type === 'added') {
          const data = change.doc.data();
          dispatchIntakeAlert(
            "New Booking Received!",
            `Client: ${data.name || 'Visitor'} • ${data.serviceTitle || 'Session'}`,
            settingsRef.current.bookingsAudio,
            data,
            'bcos-booking'
          );
        }
      });
    }, (err) => {
      console.warn('Global notifications bookings listener notice:', err.message);
    });

    // 2. Listen to Contact Form Submissions
    let isInitialForms = true;
    const unsubForms = onSnapshot(collection(db, 'form_submissions'), (snapshot) => {
      if (isInitialForms) {
        isInitialForms = false;
        return;
      }
      snapshot.docChanges().forEach((change) => {
        if (change.type === 'added') {
          const data = change.doc.data();
          const emailField = data.data?.email || data.data?.Email || data.email || 'Visitor';
          dispatchIntakeAlert(
            "New Contact Form Submission",
            `From: ${emailField}`,
            settingsRef.current.formsAudio,
            data,
            'bcos-form'
          );
        }
      });
    }, (err) => {
      console.warn('Global notifications form submissions listener notice:', err.message);
    });

    // 3. Listen to eCommerce Orders
    let isInitialOrders = true;
    const unsubOrders = onSnapshot(collection(db, 'orders'), (snapshot) => {
      if (isInitialOrders) {
        isInitialOrders = false;
        return;
      }
      snapshot.docChanges().forEach((change) => {
        if (change.type === 'added') {
          const data = change.doc.data();
          const total = typeof data.total === 'number' ? (data.total / 100).toFixed(2) : data.total || '0.00';
          dispatchIntakeAlert(
            "New Online Store Order!",
            `Amount: $${total} • Order #${change.doc.id.slice(-6)}`,
            settingsRef.current.ordersAudio,
            data,
            'bcos-order'
          );
        }
      });
    }, (err) => {
      console.warn('Global notifications orders listener notice:', err.message);
    });

    // 4. Listen to POS Orders
    let isInitialPosOrders = true;
    const unsubPosOrders = onSnapshot(collection(db, 'pos_orders'), (snapshot) => {
      if (isInitialPosOrders) {
        isInitialPosOrders = false;
        return;
      }
      snapshot.docChanges().forEach((change) => {
        if (change.type === 'added') {
          const data = change.doc.data();
          const total = typeof data.total === 'number' ? (data.total / 100).toFixed(2) : data.total || '0.00';
          dispatchIntakeAlert(
            "New POS Order Processed",
            `Amount: $${total} • Staff: ${data.staffName || 'Register'}`,
            settingsRef.current.ordersAudio,
            data,
            'bcos-pos-order'
          );
        }
      });
    }, (err) => {
      console.warn('Global notifications pos orders listener notice:', err.message);
    });

    // 5. Listen to Customer Signups & Client Registrations
    let isInitialCustomers = true;
    const unsubCustomers = onSnapshot(collection(db, 'pos_customers'), (snapshot) => {
      if (isInitialCustomers) {
        isInitialCustomers = false;
        return;
      }
      snapshot.docChanges().forEach((change) => {
        if (change.type === 'added') {
          const data = change.doc.data();
          const name = data.name || data.fullName || data.email || 'New Client';
          dispatchIntakeAlert(
            "New Customer Signup!",
            `${name} has registered in the CRM.`,
            settingsRef.current.customersAudio,
            data,
            'bcos-customer'
          );
        }
      });
    }, (err) => {
      console.warn('Global notifications customers listener notice:', err.message);
    });

    // 6. Listen to Contact Card Exchanges / NFC Taps
    let isInitialContacts = true;
    const unsubContacts = onSnapshot(collection(db, 'contacts'), (snapshot) => {
      if (isInitialContacts) {
        isInitialContacts = false;
        return;
      }
      snapshot.docChanges().forEach((change) => {
        if (change.type === 'added') {
          const data = change.doc.data();
          const name = data.name || data.fullName || data.phone || data.email || 'Visitor';
          dispatchIntakeAlert(
            "New Contact Card Exchange!",
            `Exchanged contact with ${name}`,
            settingsRef.current.contactsAudio,
            data,
            'bcos-contact'
          );
        }
      });
    }, (err) => {
      console.warn('Global notifications contacts listener notice:', err.message);
    });

    // 7. Listen to Support Tickets & Help Inquiries
    let isInitialTickets = true;
    const unsubTickets = onSnapshot(collection(db, 'support_tickets'), (snapshot) => {
      if (isInitialTickets) {
        isInitialTickets = false;
        return;
      }
      snapshot.docChanges().forEach((change) => {
        if (change.type === 'added') {
          const data = change.doc.data();
          dispatchIntakeAlert(
            "New Support Ticket!",
            `Ticket: ${data.subject || 'Service Inquiry'} from ${data.email || 'Client'}`,
            settingsRef.current.ticketsAudio,
            data,
            'bcos-ticket'
          );
        }
      });
    }, (err) => {
      console.warn('Global notifications tickets listener notice:', err.message);
    });

    // 8. Listen to Driver & Delivery Dispatch Orders
    let isInitialDispatch = true;
    const unsubDispatch = onSnapshot(collection(db, 'dispatch_orders'), (snapshot) => {
      if (isInitialDispatch) {
        isInitialDispatch = false;
        return;
      }
      snapshot.docChanges().forEach((change) => {
        if (change.type === 'added') {
          const data = change.doc.data();
          dispatchIntakeAlert(
            "New Dispatch Delivery Assigned!",
            `Destination: ${data.destinationAddress || data.address || 'Local Route'}`,
            settingsRef.current.dispatchAudio,
            data,
            'bcos-dispatch'
          );
        }
      });
    }, (err) => {
      console.warn('Global notifications dispatch listener notice:', err.message);
    });

    // 9. Listen to Subscriptions
    let isInitialSubscriptions = true;
    const unsubSubscriptions = onSnapshot(collection(db, 'subscriptions'), (snapshot) => {
      if (isInitialSubscriptions) {
        isInitialSubscriptions = false;
        return;
      }
      snapshot.docChanges().forEach((change) => {
        if (change.type === 'added') {
          const data = change.doc.data();
          dispatchIntakeAlert(
            "New Subscription Enrolled!",
            `Plan: ${data.planName || data.name || 'Membership'} for ${data.customerEmail || data.email || 'Member'}`,
            settingsRef.current.subscriptionsAudio,
            data,
            'bcos-subscription'
          );
        }
      });
    }, (err) => {
      console.warn('Global notifications subscriptions listener notice:', err.message);
    });

    // 10. Listen to Active Live Chats
    let isInitialChats = true;
    const unsubChats = onSnapshot(collection(db, 'chats'), (snapshot) => {
      if (isInitialChats) {
        isInitialChats = false;
        return;
      }
      snapshot.docChanges().forEach((change) => {
        if (change.type === 'modified' || change.type === 'added') {
          const data = change.doc.data();
          if (data.lastMessage && !data.lastMessage.startsWith('You:') && !data.lastMessage.startsWith('Chat Closed')) {
            dispatchIntakeAlert(
              `New Chat Message from ${data.contactName || 'Visitor'}`,
              data.lastMessage,
              settingsRef.current.chatsAudio,
              data,
              'bcos-chat'
            );
          }
        }
      });
    }, (err) => {
      console.warn('Global notifications chats listener notice:', err.message);
    });

    // 11. Listen to AI Copilot Proposals Staged for Review
    let isInitialAiProposals = true;
    const unsubAiProposals = onSnapshot(collection(db, 'ai_copilot_messages'), (snapshot) => {
      if (isInitialAiProposals) {
        isInitialAiProposals = false;
        return;
      }
      snapshot.docChanges().forEach((change) => {
        if (change.type === 'added') {
          const data = change.doc.data();
          if (data.sender === 'ai' && data.proposal && data.proposalStatus === 'staged') {
            dispatchIntakeAlert(
              "New AI Copilot Proposal Ready!",
              `Action: ${data.proposal.name || data.proposal.action || 'Staged for Review'}`,
              settingsRef.current.aiAudio,
              data,
              'bcos-ai-proposal'
            );
          }
        }
      });
    }, (err) => {
      console.warn('Global notifications AI copilot listener notice:', err.message);
    });

    // 12. Listen to AI Outbox Staged Cold-Lead Drafts
    let isInitialAiDrafts = true;
    const unsubAiDrafts = onSnapshot(collection(db, 'ai_drafts'), (snapshot) => {
      if (isInitialAiDrafts) {
        isInitialAiDrafts = false;
        return;
      }
      snapshot.docChanges().forEach((change) => {
        if (change.type === 'added') {
          const data = change.doc.data();
          if (data.status === 'staged') {
            dispatchIntakeAlert(
              "New Lead Follow-Up Draft Ready!",
              `Lead: ${data.customerName || 'Contact'} (${data.channel || 'Outbox'})`,
              settingsRef.current.aiAudio,
              data,
              'bcos-ai-draft'
            );
          }
        }
      });
    }, (err) => {
      console.warn('Global notifications AI drafts listener notice:', err.message);
    });

    // 13. Listen to Inbound Lead & Customer Emails
    let isInitialInboundEmails = true;
    const unsubInboundEmails = onSnapshot(collection(db, 'inbound_emails'), (snapshot) => {
      if (isInitialInboundEmails) {
        isInitialInboundEmails = false;
        return;
      }
      snapshot.docChanges().forEach((change) => {
        if (change.type === 'added') {
          const data = change.doc.data();
          if (data.unread !== false) {
            dispatchIntakeAlert(
              `New Email from ${data.fromName || data.fromEmail || 'Lead'}!`,
              `Subject: "${data.subject || 'Incoming Message'}"`,
              settingsRef.current.emailsAudio !== false,
              data,
              'bcos-email'
            );
          }
        }
      });
    }, (err) => {
      console.warn('Global notifications inbound emails listener notice:', err.message);
    });

    // 14. Listen to Paid Invoices
    let isInitialInvoices = true;
    const unsubInvoices = onSnapshot(collection(db, 'invoices'), (snapshot) => {
      if (isInitialInvoices) {
        isInitialInvoices = false;
        return;
      }
      snapshot.docChanges().forEach((change) => {
        if (change.type === 'added' || change.type === 'modified') {
          const data = change.doc.data();
          if (data.status === 'paid') {
            const paidTime = data.paidAt ? getDocTimestamp({ date: data.paidAt }) : (getDocTimestamp(data) || Date.now());
            if (paidTime && paidTime >= sessionStartTime.current - 30_000) {
              const amount = Number(data.totalAmount || data.paidAmount || data.amount || 0).toLocaleString('en-US', { style: 'currency', currency: 'USD' });
              dispatchIntakeAlert(
                "💰 Invoice Paid!",
                `Invoice #${data.invoiceNumber || change.doc.id} paid (${amount}) by ${data.clientName || data.customerName || 'Customer'}`,
                settingsRef.current.salesAudio !== false,
                data,
                `bcos-invoice-${change.doc.id}`
              );
            }
          }
        }
      });
    }, (err) => {
      console.warn('Global notifications invoices listener notice:', err.message);
    });

    return () => {
      unsubBookings();
      unsubForms();
      unsubOrders();
      unsubPosOrders();
      unsubCustomers();
      unsubContacts();
      unsubTickets();
      unsubDispatch();
      unsubSubscriptions();
      unsubChats();
      unsubAiProposals();
      unsubAiDrafts();
      unsubInboundEmails();
      unsubInvoices();
    };
  }, [adminEmail]);
}

