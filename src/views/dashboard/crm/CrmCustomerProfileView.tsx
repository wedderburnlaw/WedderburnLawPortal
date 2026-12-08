import React, { useState, useEffect } from 'react';
import {
  collection, query, onSnapshot, doc, setDoc, addDoc, updateDoc,
  serverTimestamp, deleteDoc, where, getDocs, orderBy, limit, arrayUnion
} from 'firebase/firestore';
import { db } from '../../../utils/firebase';
import {
  Plus, Search, Edit2, Trash2, Mail, Phone, Tag, User, X,
  Star, ShoppingBag, MessageSquare, ArrowLeft, ChevronRight,
  Calendar, TrendingUp, Shield, ExternalLink, Clock, Building2,
  FileSpreadsheet, FileText, RefreshCw, CheckCircle2, UserCheck, AlertCircle, ArrowUpRight,
  Send, Sparkles, Check, SendHorizontal, Video, Music, Palette, Layers, Copy, MapPin, Scale, ArrowRight, Globe, Terminal,
  AlertTriangle, UserX, Server, Activity, Upload, ShieldCheck, Eye
} from 'lucide-react';
import { auth } from '../../../utils/firebase';
import { useCustomers } from '../../../hooks/useCustomers';
import { crmService } from '../../../services/crmService';
import { InvoiceModal } from '../../../components/modals/InvoiceModal';
import { InvoiceViewModal } from '../../../components/modals/InvoiceViewModal';
import { siteConfig } from '../../../siteConfig';
import { AddressAutocompleteInput } from '../../../components/common/AddressAutocompleteInput';
import { useLocationContext } from '../../../contexts/LocationContext';

import { Customer, Order } from '../../../types';
import { loyaltyService } from '../../../services/loyaltyService';

export interface ColdLead {
  id: string;
  name: string;
  company?: string;
  title?: string;
  phone?: string;
  email?: string;
  source?: string;
  status: 'not_called' | 'called_no_answer' | 'left_voicemail' | 'interested' | 'meeting_booked' | 'not_interested';
  notes?: string;
  customRequest?: string;
  lastContactedAt?: any;
  createdAt?: any;
  updatedAt?: any;
}

export const availableServiceCategories = ((siteConfig as any).serviceCategories || []).map((cat: any, idx: number) => {
  const slug = (cat.title || `service-${idx}`).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
  return {
    id: slug,
    title: cat.title || 'Service Offering',
    description: cat.description || '',
    color: cat.color || 'text-primary-400',
    bgColor: cat.bgColor || 'bg-primary-500/10',
    link: cat.link || `/services#${slug}`,
    icon: cat.icon || Sparkles,
  };
});

export function formatConnectedDate(val: any): string {
  if (!val) return 'Recently';
  try {
    if (typeof val.toDate === 'function') {
      return val.toDate().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    }
    if (val instanceof Date) {
      return val.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    }
    if (typeof val._seconds === 'number') {
      return new Date(val._seconds * 1000).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    }
    const d = new Date(val);
    if (!isNaN(d.getTime())) {
      return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    }
  } catch (e) {}
  return 'Recently';
}

export const CRM_DYNAMIC_TAGS = [
  { tag: '{{firstName}}', label: 'First Name', get: (c: any) => c?.firstName || 'there' },
  { tag: '{{lastName}}', label: 'Last Name', get: (c: any) => c?.lastName || '' },
  { tag: '{{name}}', label: 'Full Name', get: (c: any) => `${c?.firstName || ''} ${c?.lastName || ''}`.trim() || 'Client' },
  { tag: '{{phone}}', label: 'Phone', get: (c: any) => c?.phone || '' },
  { tag: '{{email}}', label: 'Email', get: (c: any) => c?.email || '' },
  { tag: '{{company}}', label: 'Company', get: (c: any) => c?.company || '' },
  { tag: '{{title}}', label: 'Job Title', get: (c: any) => c?.title || '' },
  { tag: '{{loyaltyPoints}}', label: 'Loyalty Points', get: (c: any) => String(c?.loyaltyPoints || 0) },
  { tag: '{{tier}}', label: 'Tier', get: (c: any) => c?.tier || 'Member' },
  { tag: '{{totalSpent}}', label: 'Total Spent', get: (c: any) => `$${(c?.totalSpent || 0).toFixed(2)}` },
  { tag: '{{connectedDate}}', label: 'Connected Date', get: (c: any) => formatConnectedDate(c?.connectedAt || c?.createdAt) },
  { tag: '{{address}}', label: 'Address / City', get: (c: any) => [c?.address, c?.city, c?.state].filter(Boolean).join(', ') || '' },
  { tag: '{{notes}}', label: 'Notes', get: (c: any) => c?.notes || '' },
  { tag: '{{businessName}}', label: 'Our Business', get: () => siteConfig.name },
  { tag: '{{bookingLink}}', label: 'Booking URL', get: () => `${typeof window !== 'undefined' ? window.location.origin : ''}/booking` },
  { tag: '{{portalLink}}', label: 'Portal URL', get: () => `${typeof window !== 'undefined' ? window.location.origin : ''}/portal/login` },
  { tag: '{{activationLink}}', label: 'Activation Link', get: (c: any) => `${typeof window !== 'undefined' ? window.location.origin : ''}/portal/login?email=${encodeURIComponent(c?.email || '')}&register=true` },
];

export function resolveCrmTags(text: string, customer: any): string {
  if (!text) return '';
  let resolved = text;
  CRM_DYNAMIC_TAGS.forEach(v => {
    const val = v.get(customer);
    resolved = resolved.split(v.tag).join(val);
  });
  return resolved;
}

import { CrmStatsCardsView } from './CrmStatsCardsView';

export function CrmCustomerProfileView({
  customer,
  onClose,
  onEdit,
  onSendEmail,
  onCreateInvoice,
  onEditInvoice,
  onSendInvoice,
  onConvertEstimate,
  onDeleteInvoice,
  onSendFollowUp,
  isSendingFollowUp,
  onOpenFollowUpModal
}: {
  customer: Customer;
  onClose: () => void;
  onEdit: (c: Customer) => void;
  onSendEmail: (c: Customer) => void;
  onCreateInvoice: (c: Customer) => void;
  onEditInvoice?: (invoice: any) => void;
  onSendInvoice?: (invoice: any) => Promise<void>;
  onConvertEstimate?: (invoice: any) => Promise<void>;
  onDeleteInvoice?: (id: string, num: string) => Promise<void>;
  onSendFollowUp?: (customer: Customer, type: string, channel?: 'sms' | 'email') => Promise<void>;
  isSendingFollowUp?: boolean;
  onOpenFollowUpModal?: (c: Customer, preset?: string) => void;
}) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(true);
  const [invoices, setInvoices] = useState<any[]>([]);
  const [loadingInvoices, setLoadingInvoices] = useState(true);
  const [contracts, setContracts] = useState<any[]>([]);
  const [loadingContracts, setLoadingContracts] = useState(true);
  const [viewingInvoice, setViewingInvoice] = useState<any | null>(null);

  const [chats, setChats] = useState<any[]>([]);
  const [loadingChats, setLoadingChats] = useState(true);
  const [selectedChat, setSelectedChat] = useState<any | null>(null);
  const [chatMessages, setChatMessages] = useState<any[]>([]);
  const [loadingChatMessages, setLoadingChatMessages] = useState(false);

  const [smsMessages, setSmsMessages] = useState<any[]>([]);
  const [loadingSms, setLoadingSms] = useState(true);
  const [quickSmsText, setQuickSmsText] = useState('');
  const [isSendingQuickSms, setIsSendingQuickSms] = useState(false);

  const [emailMessages, setEmailMessages] = useState<any[]>([]);
  const [loadingEmails, setLoadingEmails] = useState(true);
  const [showLogEmailModal, setShowLogEmailModal] = useState(false);
  const [manualEmailSubject, setManualEmailSubject] = useState('');
  const [manualEmailBody, setManualEmailBody] = useState('');
  const [isLoggingEmail, setIsLoggingEmail] = useState(false);
  const [customerBookings, setCustomerBookings] = useState<any[]>([]);
  const [loadingBookings, setLoadingBookings] = useState(true);

  const [customerRetainers, setCustomerRetainers] = useState<any[]>([]);
  const [loadingRetainers, setLoadingRetainers] = useState(true);

  // Real-time listener for customer retainers / cloud care subscriptions
  useEffect(() => {
    if (!customer.email) {
      setCustomerRetainers([]);
      setLoadingRetainers(false);
      return;
    }

    const emailClean = customer.email.toLowerCase().trim();
    const q = query(
      collection(db, 'agency_subscriptions'),
      where('clientEmail', '==', emailClean)
    );
    const unsub = onSnapshot(q, (snapshot) => {
      const results: any[] = [];
      snapshot.forEach(d => results.push({ id: d.id, ...d.data() }));
      setCustomerRetainers(results);
      setLoadingRetainers(false);
    }, (err) => {
      console.error('Error fetching customer retainers:', err);
      setLoadingRetainers(false);
    });

    return () => unsub();
  }, [customer.email]);

  const [activeTab, setActiveTab] = useState<'overview' | 'retainers' | 'bookings' | 'emails' | 'chats' | 'sms' | 'invoices' | 'contracts' | 'orders'>('overview');

  useEffect(() => {
    // Try matching by authUid first, then by email
    const fetchOrders = async () => {
      setLoadingOrders(true);
      let results: Order[] = [];

      // Try by authUid
      if (customer.authUid) {
        const q = query(
          collection(db, 'pos_orders'),
          where('customerId', '==', customer.authUid)
        );
        const snap = await getDocs(q);
        snap.forEach(d => results.push({ id: d.id, ...d.data() } as Order));
      }

      // Also check by legacy customerId == customer.id
      if (results.length === 0) {
        const q = query(
          collection(db, 'pos_orders'),
          where('customerId', '==', customer.id)
        );
        const snap = await getDocs(q);
        snap.forEach(d => {
          if (!results.find(r => r.id === d.id)) {
            results.push({ id: d.id, ...d.data() } as Order);
          }
        });
      }

      // Also search by email if available
      if (customer.email && results.length === 0) {
        const q = query(
          collection(db, 'pos_orders'),
          where('customerEmail', '==', customer.email.toLowerCase().trim())
        );
        const snap = await getDocs(q);
        snap.forEach(d => {
          if (!results.find(r => r.id === d.id)) {
            results.push({ id: d.id, ...d.data() } as Order);
          }
        });
      }

      results.sort((a, b) => {
        const aTime = a.timestamp?.toMillis?.() || 0;
        const bTime = b.timestamp?.toMillis?.() || 0;
        return bTime - aTime;
      });

      setOrders(results);
      setLoadingOrders(false);
    };

    fetchOrders();
  }, [customer]);

  // Real-time listener for customer invoices
  useEffect(() => {
    if (!customer.email) {
      setInvoices([]);
      setLoadingInvoices(false);
      return;
    }

    const emailClean = customer.email.toLowerCase().trim();
    const q = query(
      collection(db, 'invoices'),
      where('clientEmail', '==', emailClean)
    );
    const unsub = onSnapshot(q, (snapshot) => {
      const results: any[] = [];
      snapshot.forEach(d => results.push({ id: d.id, ...d.data() }));
      results.sort((a, b) => {
        const getT = (item: any) => {
          const c = item.createdAt;
          if (!c) return 0;
          if (c.toDate) return c.toDate().getTime();
          if (c instanceof Date) return c.getTime();
          if (c._seconds) return c._seconds * 1000;
          const parsed = new Date(c).getTime();
          return isNaN(parsed) ? 0 : parsed;
        };
        return getT(b) - getT(a);
      });
      setInvoices(results);
      setLoadingInvoices(false);
    }, (err) => {
      console.error('Error fetching customer invoices:', err);
      setLoadingInvoices(false);
    });

    return () => unsub();
  }, [customer.email]);

  // Real-time listener for customer contracts & legal documents
  useEffect(() => {
    if (!customer.email) {
      setContracts([]);
      setLoadingContracts(false);
      return;
    }

    const emailClean = customer.email.toLowerCase().trim();
    const q = query(
      collection(db, 'contracts'),
      where('clientEmail', '==', emailClean)
    );
    const unsub = onSnapshot(q, (snapshot) => {
      const results: any[] = [];
      snapshot.forEach(d => results.push({ id: d.id, ...d.data() }));
      results.sort((a, b) => {
        const getT = (item: any) => {
          const c = item.createdAt;
          if (!c) return 0;
          if (c.toDate) return c.toDate().getTime();
          if (c instanceof Date) return c.getTime();
          if (c._seconds) return c._seconds * 1000;
          const parsed = new Date(c).getTime();
          return isNaN(parsed) ? 0 : parsed;
        };
        return getT(b) - getT(a);
      });
      setContracts(results);
      setLoadingContracts(false);
    }, (err) => {
      console.error('Error fetching customer contracts:', err);
      setLoadingContracts(false);
    });

    return () => unsub();
  }, [customer.email]);

  // Real-time listener for customer bookings & consultations
  useEffect(() => {
    if (!customer.email) {
      setCustomerBookings([]);
      setLoadingBookings(false);
      return;
    }

    const emailClean = customer.email.toLowerCase().trim();
    const q = query(
      collection(db, 'bookings'),
      where('email', '==', emailClean)
    );
    const unsub = onSnapshot(q, (snapshot) => {
      const results: any[] = [];
      snapshot.forEach(d => results.push({ id: d.id, ...d.data() }));
      results.sort((a, b) => {
        const dateA = `${a.date || ''} ${a.time || ''}`;
        const dateB = `${b.date || ''} ${b.time || ''}`;
        return dateB.localeCompare(dateA);
      });
      setCustomerBookings(results);
      setLoadingBookings(false);
    }, (err) => {
      console.error('Error fetching customer bookings:', err);
      setLoadingBookings(false);
    });

    return () => unsub();
  }, [customer.email]);

  // Real-time listener for customer live chat sessions
  useEffect(() => {
    setLoadingChats(true);
    const emailClean = customer.email ? customer.email.toLowerCase().trim() : '';
    const rawPhone = customer.phone ? customer.phone.replace(/\D/g, '') : '';

    const chatsRef = collection(db, 'chats');
    const q = query(chatsRef, orderBy('lastMessageAt', 'desc'), limit(50));
    const unsub = onSnapshot(q, (snapshot) => {
      const matched: any[] = [];
      snapshot.forEach(d => {
        const data = d.data();
        const dEmail = (data.email || '').toLowerCase().trim();
        const dPhone = (data.phone || '').replace(/\D/g, '');
        if (
          data.customerId === customer.id ||
          (emailClean && dEmail === emailClean) ||
          (rawPhone && dPhone && dPhone === rawPhone) ||
          d.id === (customer as any).activeChatSessionId ||
          d.id === `chat_${customer.id}`
        ) {
          matched.push({ id: d.id, ...data });
        }
      });
      setChats(matched);
      setLoadingChats(false);
    }, (err) => {
      console.warn('Chats listener warning:', err);
      setLoadingChats(false);
    });

    return () => unsub();
  }, [customer.id, customer.email, customer.phone, (customer as any).activeChatSessionId]);

  // Real-time listener for selected chat messages
  useEffect(() => {
    if (!selectedChat?.id) {
      setChatMessages([]);
      return;
    }
    setLoadingChatMessages(true);
    const msgsRef = collection(db, 'chats', selectedChat.id, 'messages');
    const q = query(msgsRef, orderBy('createdAt', 'asc'));
    const unsub = onSnapshot(q, (snapshot) => {
      const msgs: any[] = [];
      snapshot.forEach(d => msgs.push({ id: d.id, ...d.data() }));
      setChatMessages(msgs);
      setLoadingChatMessages(false);
    }, (err) => {
      console.warn('Chat messages listener warning:', err);
      setLoadingChatMessages(false);
    });

    return () => unsub();
  }, [selectedChat?.id]);

  // Real-time listener for customer sent & received SMS
  useEffect(() => {
    if (!customer.id) {
      setSmsMessages([]);
      setLoadingSms(false);
      return;
    }

    const smsRef = collection(db, 'pos_customers', customer.id, 'sms_messages');
    const q = query(smsRef, orderBy('createdAt', 'asc'));
    const unsub = onSnapshot(q, (snapshot) => {
      const msgs: any[] = [];
      snapshot.forEach(d => msgs.push({ id: d.id, ...d.data() }));
      setSmsMessages(msgs);
      setLoadingSms(false);
    }, (err) => {
      console.warn('SMS listener warning:', err);
      setLoadingSms(false);
    });

    return () => unsub();
  }, [customer.id]);

  const handleSendQuickSms = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickSmsText.trim() || !customer.phone || isSendingQuickSms) return;
    setIsSendingQuickSms(true);
    const textToSend = quickSmsText.trim();
    try {
      let currentUser = auth.currentUser;
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (currentUser) {
        const token = await currentUser.getIdToken(true);
        headers['Authorization'] = `Bearer ${token}`;
      }

      await fetch('/api/send-sms', {
        method: 'POST',
        headers,
        body: JSON.stringify({ phone: customer.phone, message: textToSend })
      });

      await addDoc(collection(db, 'pos_customers', customer.id, 'sms_messages'), {
        direction: 'outbound',
        sender: 'Staff',
        to: customer.phone,
        message: textToSend,
        createdAt: serverTimestamp()
      });

      await updateDoc(doc(db, 'pos_customers', customer.id), {
        lastSmsMessage: textToSend,
        lastSmsAt: serverTimestamp(),
        lastActivity: serverTimestamp()
      }).catch(() => {});

      setQuickSmsText('');
    } catch (err: any) {
      console.error('Failed to send SMS:', err);
      alert('Could not send SMS: ' + (err.message || 'Unknown error'));
    } finally {
      setIsSendingQuickSms(false);
    }
  };

  // Real-time listener for customer sent & received Emails
  useEffect(() => {
    if (!customer.id) {
      setEmailMessages([]);
      setLoadingEmails(false);
      return;
    }

    const emailRef = collection(db, 'pos_customers', customer.id, 'email_messages');
    const q = query(emailRef, orderBy('createdAt', 'desc'));
    const unsub = onSnapshot(q, (snapshot) => {
      const msgs: any[] = [];
      snapshot.forEach(d => msgs.push({ id: d.id, ...d.data() }));
      setEmailMessages(msgs);
      setLoadingEmails(false);
    }, (err) => {
      console.warn('Email listener warning:', err);
      setLoadingEmails(false);
    });

    return () => unsub();
  }, [customer.id]);

  const handleLogManualEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualEmailBody.trim() || isLoggingEmail) return;
    setIsLoggingEmail(true);
    try {
      let currentUser = auth.currentUser;
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (currentUser) {
        const token = await currentUser.getIdToken(true);
        headers['Authorization'] = `Bearer ${token}`;
      }
      await fetch('/api/router?path=email-sync', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          action: 'log_manual',
          customerId: customer.id,
          fromEmail: customer.email || 'lead@unknown.com',
          fromName: fullName,
          subject: manualEmailSubject.trim() || 'Email Reply from Client',
          bodyText: manualEmailBody.trim(),
        })
      });
      setManualEmailSubject('');
      setManualEmailBody('');
      setShowLogEmailModal(false);
    } catch (err: any) {
      console.error('Failed to log email:', err);
      alert('Could not log email: ' + (err.message || 'Unknown error'));
    } finally {
      setIsLoggingEmail(false);
    }
  };

  const firstName = customer.firstName || '';
  const lastName = customer.lastName || '';
  const fullName = `${firstName} ${lastName}`.trim() || customer.name || (customer as any).fullName || customer.businessName || customer.company || 'Client';
  const initials = (`${firstName[0] || ''}${lastName[0] || ''}`.trim() || fullName[0] || 'C').toUpperCase();
  const hasPortalAccount = !!customer.authUid;

  const lifecycleLabel = customer.lifecycleStatus === 'active'
    ? 'Active Client'
    : customer.lifecycleStatus === 'lead' || customer.isLead || customer.leadType
    ? 'Lead / Prospect'
    : customer.lifecycleStatus === 'past'
    ? 'Past Client'
    : customer.lifecycleStatus === 'future'
    ? 'Future Scheduled'
    : (customer.totalSpent || 0) > 0
    ? 'Active Client'
    : 'Lead / Prospect';

  const [showAllTags, setShowAllTags] = useState(false);
  const uniqueTags = Array.from(new Set(((customer.tags || []) as string[]).map(t => (t || '').trim()).filter(Boolean)));

  const [isAdjustPointsOpen, setIsAdjustPointsOpen] = useState(false);
  const [quickPointsInput, setQuickPointsInput] = useState<string>(String(customer.loyaltyPoints || 0));
  const [savingPoints, setSavingPoints] = useState(false);

  useEffect(() => {
    setQuickPointsInput(String(customer.loyaltyPoints || 0));
  }, [customer.loyaltyPoints]);

  const handleSaveQuickPoints = async () => {
    const newPts = parseInt(quickPointsInput, 10);
    if (isNaN(newPts) || newPts < 0) {
      alert("Please enter a valid positive number for loyalty points.");
      return;
    }
    setSavingPoints(true);
    try {
      await loyaltyService.adjustCustomerPoints(customer.id, newPts, customer.email);
      customer.loyaltyPoints = newPts;
      setIsAdjustPointsOpen(false);
    } catch (err) {
      console.error("Failed to update points:", err);
      alert("Failed to update loyalty points.");
    } finally {
      setSavingPoints(false);
    }
  };

  const tabs = [
    { key: 'overview', label: 'Overview', icon: User },
    { key: 'retainers', label: `Cloud Care (${customerRetainers.length})`, icon: ShieldCheck },
    { key: 'bookings', label: `Bookings (${customerBookings.length})`, icon: Calendar },
    { key: 'emails', label: `Emails (${emailMessages.length})`, icon: Mail },
    { key: 'chats', label: `Live Chats (${chats.length})`, icon: MessageSquare },
    { key: 'sms', label: `SMS Texts (${smsMessages.length})`, icon: SendHorizontal },
    { key: 'invoices', label: `Invoices & Quotes (${invoices.length})`, icon: FileSpreadsheet },
    { key: 'contracts', label: `Documents (${contracts.length})`, icon: Scale },
    { key: 'orders', label: `Orders (${orders.length})`, icon: ShoppingBag },
  ] as const;

// Dynamically calculate actual spent from live Firestore invoices and orders
  const calculatedSpentFromInvoices = React.useMemo(() => {
    return invoices
      .filter(i => i.status === 'paid' || Number(i.paidAmount || 0) > 0)
      .reduce((sum, i) => {
        const amt = i.status === 'paid'
          ? (Number(i.paidAmount) > 0 ? Number(i.paidAmount) : Number(i.totalAmount || 0))
          : Number(i.paidAmount || 0);
        return sum + amt;
      }, 0);
  }, [invoices]);

  const calculatedSpentFromOrders = React.useMemo(() => {
    return orders
      .filter(o => o.status === 'paid' || o.status === 'completed')
      .reduce((sum, o) => sum + Number(o.total || (o as any).paidAmount || 0), 0);
  }, [orders]);

  const effectiveTotalSpent = Math.max(
    Number(customer.totalSpent || 0),
    calculatedSpentFromInvoices + calculatedSpentFromOrders
  );

  // Self-healing: if live calculated spend exceeds static totalSpent, heal customer document in Firestore
  useEffect(() => {
    const liveCalculated = calculatedSpentFromInvoices + calculatedSpentFromOrders;
    if (liveCalculated > Number(customer.totalSpent || 0) && (customer.id || customer.email)) {
      const emailLower = (customer.email || '').toLowerCase().trim();
      const targetId = customer.id || emailLower;
      if (targetId) {
        updateDoc(doc(db, 'pos_customers', targetId), {
          totalSpent: liveCalculated,
          updatedAt: serverTimestamp(),
          lifecycleStatus: 'active'
        }).catch(err => console.warn('Could not auto-heal customer totalSpent:', err));
      }
    }
  }, [calculatedSpentFromInvoices, calculatedSpentFromOrders, customer.id, customer.email, customer.totalSpent]);

  return (
    <div className="fixed inset-0 z-50 bg-surface-950 overflow-y-auto overscroll-contain pb-32 md:pb-12 flex flex-col custom-scrollbar">
      {/* Header Container */}
      <div className="bg-surface-900 border-b border-surface-800 p-4 sm:p-6 space-y-4 shrink-0 shadow-xl">
        {/* Navigation Bar */}
        <div className="flex items-center justify-between gap-3">
          <button
            onClick={onClose}
            className="flex items-center gap-2 px-3 py-1.5 text-xs sm:text-sm text-surface-300 hover:text-surface-100 hover:bg-surface-800 rounded-xl transition-colors border border-surface-800"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to CRM</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                setQuickPointsInput(String(customer.loyaltyPoints || 0));
                setIsAdjustPointsOpen(true);
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs sm:text-sm bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 font-bold rounded-xl transition-colors border border-amber-500/30 shadow-sm cursor-pointer"
              title="Quick Adjust Loyalty Points"
            >
              <Star className="w-3.5 h-3.5 fill-amber-400" />
              <span>Points: <strong>{customer.loyaltyPoints || 0}</strong></span>
            </button>
            <button
              onClick={() => onEdit(customer)}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs sm:text-sm bg-primary-500 hover:bg-primary-400 text-surface-900 font-bold rounded-xl transition-colors shadow-sm cursor-pointer"
            >
              <Edit2 className="w-3.5 h-3.5" />
              <span>Edit Profile</span>
            </button>
          </div>
        </div>

        {/* Avatar + Main Info */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
          <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-gradient-to-br from-primary-500 to-primary-700 flex items-center justify-center text-surface-900 text-xl font-black shrink-0 shadow-md">
            {initials || <User className="w-8 h-8" />}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-xl sm:text-2xl font-bold text-surface-50 break-words">{fullName}</h2>
              {customer.company && (
                <span className="flex items-center gap-1 px-2.5 py-0.5 bg-surface-800 text-surface-300 text-xs font-medium rounded-full border border-surface-700">
                  <Building2 className="w-3 h-3 text-surface-400" /> {customer.company}
                </span>
              )}
              {customer.title && (
                <span className="flex items-center gap-1 px-2.5 py-0.5 bg-primary-500/10 text-primary-300 text-xs font-medium rounded-full border border-primary-500/20">
                  {customer.title}
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5 flex-wrap mt-1.5">
              {hasPortalAccount ? (
                <span className="flex items-center gap-1 px-2.5 py-0.5 bg-green-500/10 text-green-400 text-[11px] font-semibold rounded-full border border-green-500/20">
                  <Shield className="w-3 h-3" /> Portal Account
                </span>
              ) : (
                <span className="flex items-center gap-1 px-2.5 py-0.5 bg-amber-500/10 text-amber-400 text-[11px] font-semibold rounded-full border border-amber-500/20">
                  <UserCheck className="w-3 h-3" /> Guest (No Account)
                </span>
              )}
              {(customer.source?.toLowerCase().includes('chat') || customer.leadType === 'live_chat' || Boolean(customer.activeChatSessionId) || Boolean(customer.lastChatAt) || customer.tags?.some(t => t.toLowerCase().includes('chat'))) && (
                <span className="flex items-center gap-1 px-2.5 py-0.5 bg-violet-500/15 text-violet-300 text-[11px] font-semibold rounded-full border border-violet-500/30 shadow-sm">
                  <MessageSquare className="w-3 h-3 text-violet-400" /> Live Chat Lead
                </span>
              )}
              <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                lifecycleLabel.includes('Active')
                  ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                  : lifecycleLabel.includes('Lead')
                  ? 'bg-sky-500/10 text-sky-400 border-sky-500/20'
                  : 'bg-surface-800 text-surface-400 border-surface-700'
              }`}>
                {lifecycleLabel}
              </span>
            </div>

            <div className="flex items-center gap-2.5 flex-wrap text-xs text-surface-400 mt-2">
              <span className="flex items-center gap-1.5 bg-surface-900 px-2.5 py-1 rounded-lg border border-surface-800 text-xs">
                <Calendar className="w-3.5 h-3.5 text-primary-400" />
                <span>Connected: <strong className="text-surface-200">{formatConnectedDate(customer.connectedAt || customer.createdAt)}</strong></span>
              </span>
              {customer.authUid ? (
                <span className="flex items-center gap-1.5 bg-emerald-500/10 text-emerald-300 px-2.5 py-1 rounded-lg border border-emerald-500/20 text-xs">
                  <Shield className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Account: <strong className="text-emerald-200">{formatConnectedDate(customer.accountCreatedAt || customer.createdAt)}</strong></span>
                </span>
              ) : (
                <span className="flex items-center gap-1.5 bg-amber-500/10 text-amber-300 px-2.5 py-1 rounded-lg border border-amber-500/20 text-xs">
                  <UserCheck className="w-3.5 h-3.5 text-amber-400" />
                  <span>Unregistered Lead</span>
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Quick Contact & Action Buttons */}
        <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 pt-2 border-t border-surface-800/80">
          {customer.phone && (
            <>
              <a
                href={`tel:${customer.phone}`}
                className="flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold bg-surface-800 hover:bg-surface-750 text-surface-200 rounded-xl transition-colors border border-surface-700"
                title="Call"
              >
                <Phone className="w-3.5 h-3.5 text-green-400" />
                <span>Call Phone</span>
              </a>
              <a
                href={`sms:${customer.phone}`}
                className="flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold bg-surface-800 hover:bg-surface-750 text-surface-200 rounded-xl transition-colors border border-surface-700"
                title="Text"
              >
                <MessageSquare className="w-3.5 h-3.5 text-blue-400" />
                <span>Send SMS</span>
              </a>
            </>
          )}
          {customer.email && (
            <button
              onClick={() => onSendEmail(customer)}
              className="flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold bg-surface-800 hover:bg-surface-750 text-surface-200 rounded-xl transition-colors border border-surface-700"
              title="Send Email"
            >
              <Mail className="w-3.5 h-3.5 text-primary-400" />
              <span>Send Email</span>
            </button>
          )}
          <button
            onClick={() => onCreateInvoice(customer)}
            className="col-span-2 sm:col-span-1 flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-bold bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-300 rounded-xl transition-colors border border-indigo-500/30"
            title="Create Invoice"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-indigo-400" />
            <span>Create Invoice / Quote</span>
          </button>
          {!customer.authUid && (
            <button
              onClick={() => onOpenFollowUpModal?.(customer, 'account_cta')}
              className="col-span-2 sm:col-span-1 flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-bold bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 rounded-xl transition-colors border border-amber-500/40 cursor-pointer"
              title="Send Portal Account Activation CTA"
            >
              <UserCheck className="w-3.5 h-3.5 text-amber-400" />
              <span>Send Account CTA</span>
            </button>
          )}
        </div>

        {/* Tabs */}
        <div className="flex gap-2 pt-1 border-t border-surface-800/80 overflow-x-auto pb-1 custom-scrollbar">
          {tabs.map(tab => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold rounded-xl whitespace-nowrap transition-all ${
                  activeTab === tab.key
                    ? 'bg-primary-500 text-surface-950 shadow-sm'
                    : 'bg-surface-800/80 text-surface-400 hover:text-surface-200 hover:bg-surface-800'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Body Content */}
      <div className="p-4 sm:p-6 max-w-4xl w-full mx-auto space-y-6">
        {activeTab === 'overview' && (
          <div className="space-y-6">
            {/* Decoupled Sovereign Visual Component: CrmStatsCardsView (protected from upstream overwrites) */}
            <CrmStatsCardsView
              totalSpent={effectiveTotalSpent}
              bookingsCount={loadingBookings ? '...' : customerBookings.length}
              pendingBookingsCount={customerBookings.filter(b => b.status === 'pending').length}
              invoicesCount={loadingInvoices ? '...' : invoices.length}
              unpaidInvoicesCount={invoices.filter(i => i.status !== 'paid' && i.status !== 'void').length}
              ordersCount={loadingOrders ? '...' : orders.length}
              loyaltyPoints={customer.loyaltyPoints || 0}
              tier={(customer as any).tier || 'Member'}
              lastPurchaseDate={orders[0]?.timestamp?.toDate?.()?.toLocaleDateString() || '—'}
              onSelectTab={(tabKey) => setActiveTab(tabKey as any)}
            />

            {/* Contact & Info */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-surface-900 border border-surface-800 rounded-2xl p-5 space-y-4">
                <h3 className="text-sm font-semibold text-surface-300 uppercase tracking-wider">Contact Information</h3>
                <div className="space-y-3">
                  {customer.email ? (
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-surface-800 flex items-center justify-center shrink-0">
                        <Mail className="w-4 h-4 text-primary-400" />
                      </div>
                      <div>
                        <p className="text-xs text-surface-500">Email</p>
                        <p className="text-surface-100 text-sm">{customer.email}</p>
                      </div>
                    </div>
                  ) : (
                    <p className="text-surface-600 text-sm italic">No email on file</p>
                  )}
                  {customer.phone ? (
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-surface-800 flex items-center justify-center shrink-0">
                        <Phone className="w-4 h-4 text-green-400" />
                      </div>
                      <div>
                        <p className="text-xs text-surface-500">Phone</p>
                        <p className="text-surface-100 text-sm">{customer.phone}</p>
                      </div>
                    </div>
                  ) : (
                    <p className="text-surface-600 text-sm italic">No phone on file</p>
                  )}
                  {(customer.address || customer.city || customer.state || customer.zip) && (
                    <div className="flex items-start gap-3 pt-2 border-t border-surface-800/60">
                      <div className="w-8 h-8 rounded-lg bg-surface-800 flex items-center justify-center shrink-0 mt-0.5">
                        <MapPin className="w-4 h-4 text-sky-400" />
                      </div>
                      <div>
                        <p className="text-xs text-surface-500">Address</p>
                        {customer.address && <p className="text-surface-100 text-sm font-medium">{customer.address}</p>}
                        <p className="text-surface-400 text-xs">
                          {[customer.city, customer.state, customer.zip].filter(Boolean).join(', ')}
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Customer Stated Request & Intake Details */}
              {(customer.request || customer.customRequest || customer.inquiry || customer.message || customer.projectScope || (customer.services && customer.services.length > 0)) && (
                <div className="bg-amber-500/10 border border-amber-500/30 rounded-2xl p-5 space-y-2">
                  <h3 className="text-xs font-bold text-amber-300 uppercase tracking-wider flex items-center gap-2">
                    <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                    Customer Requested Information & Scope
                  </h3>
                  <p className="text-surface-100 text-sm leading-relaxed whitespace-pre-wrap font-medium">
                    {customer.request || customer.customRequest || customer.inquiry || customer.message || customer.projectScope}
                  </p>
                  {customer.services && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      <span className="text-xs text-amber-300/80 font-semibold mr-1">Services:</span>
                      {(Array.isArray(customer.services) ? customer.services : [customer.services]).map((s: string, sIdx: number) => (
                        <span key={sIdx} className="px-2 py-0.5 rounded-md text-xs bg-amber-500/20 text-amber-200 border border-amber-500/30">
                          {s}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div className="bg-surface-900 border border-surface-800 rounded-2xl p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-surface-300 uppercase tracking-wider">
                    Tags ({uniqueTags.length})
                  </h3>
                  {uniqueTags.length > 10 && (
                    <button
                      type="button"
                      onClick={() => setShowAllTags(!showAllTags)}
                      className="text-xs text-primary-400 hover:text-primary-300 font-semibold cursor-pointer"
                    >
                      {showAllTags ? 'Show Less' : `Show All (+${uniqueTags.length - 10})`}
                    </button>
                  )}
                </div>
                {uniqueTags.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5 max-h-48 overflow-y-auto custom-scrollbar">
                    {(showAllTags ? uniqueTags : uniqueTags.slice(0, 10)).map((tag, i) => (
                      <span key={i} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-surface-800 text-surface-200 text-xs font-medium border border-surface-700 truncate max-w-[200px]" title={tag}>
                        <Tag className="w-3 h-3 text-primary-400 shrink-0" /> {tag}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-surface-600 text-sm italic">No tags assigned.</p>
                )}
              </div>
            </div>

            {customer.notes && (
              <div className="bg-surface-900 border border-surface-800 rounded-2xl p-5 space-y-3">
                <h3 className="text-sm font-semibold text-surface-300 uppercase tracking-wider">Staff Notes</h3>
                <p className="text-surface-300 text-sm leading-relaxed whitespace-pre-wrap">{customer.notes}</p>
              </div>
            )}

            {/* Multi-Channel Follow-Up & Retention History Tracker */}
            <div className="bg-surface-900 border border-surface-800 rounded-2xl p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-surface-800/80">
                <div>
                  <h3 className="text-sm font-semibold text-surface-200 flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-primary-400" />
                    Multi-Channel Outreach & Retention
                  </h3>
                  <p className="text-xs text-surface-400 mt-0.5">
                    Dispatch tailored follow-ups (SMS, Email, or Both) for Web, Audio, and AI Creative services.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenFollowUpModal?.(customer)}
                  className="px-3.5 py-1.5 bg-primary-500 hover:bg-primary-400 text-black text-xs font-extrabold rounded-xl transition-all shadow-md flex items-center gap-1.5 cursor-pointer border-none shrink-0"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Send Follow-Up ▾</span>
                </button>
              </div>

              {/* Quick Presets Bar */}
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[10px] uppercase font-mono text-surface-500 mr-1">Quick Presets:</span>
                <button
                  type="button"
                  onClick={() => onOpenFollowUpModal?.(customer, 'all')}
                  className="px-2 py-1 bg-surface-950 hover:bg-surface-800 text-primary-300 border border-primary-500/30 rounded-lg text-xs font-bold transition-colors cursor-pointer"
                  title="Mix & match all 3 services: Software, Music & AI Art"
                >
                  ⚡ All 3 Services
                </button>
                <button
                  type="button"
                  onClick={() => onOpenFollowUpModal?.(customer, 'platform')}
                  className="px-2 py-1 bg-surface-950 hover:bg-surface-800 text-sky-300 border border-surface-800 rounded-lg text-xs font-semibold transition-colors cursor-pointer"
                >
                  💻 Web/BCOS
                </button>
                <button
                  type="button"
                  onClick={() => onOpenFollowUpModal?.(customer, 'music')}
                  className="px-2 py-1 bg-surface-950 hover:bg-surface-800 text-amber-300 border border-surface-800 rounded-lg text-xs font-semibold transition-colors cursor-pointer"
                >
                  🎵 Audio Vault
                </button>
                <button
                  type="button"
                  onClick={() => onOpenFollowUpModal?.(customer, 'ai')}
                  className="px-2 py-1 bg-surface-950 hover:bg-surface-800 text-purple-300 border border-surface-800 rounded-lg text-xs font-semibold transition-colors cursor-pointer"
                >
                  🎨 AI Art
                </button>
                <button
                  type="button"
                  onClick={() => onOpenFollowUpModal?.(customer, 'booking')}
                  className="px-2 py-1 bg-surface-950 hover:bg-surface-800 text-emerald-300 border border-surface-800 rounded-lg text-xs font-semibold transition-colors cursor-pointer"
                >
                  📅 Meeting
                </button>
              </div>

              {/* Outreach History Timeline */}
              <div className="pt-2">
                <div className="flex items-center justify-between mb-2.5">
                  <span className="text-xs font-bold text-surface-300 uppercase tracking-wider flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-surface-400" />
                    Outreach Log ({(customer.followUpHistory || []).length || (customer.lastFollowUp ? 1 : 0)} sent)
                  </span>
                </div>

                {customer.followUpHistory && customer.followUpHistory.length > 0 ? (
                  <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1 custom-scrollbar">
                    {[...customer.followUpHistory].reverse().map((entry, idx) => (
                      <div
                        key={entry.id || idx}
                        className="p-3 bg-surface-950/70 border border-surface-800/80 rounded-xl space-y-1.5 text-left"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-white truncate">
                            {entry.title || 'Client Follow-Up'}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase shrink-0 border ${
                              entry.sentVia === 'both'
                                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                                : entry.sentVia === 'sms'
                                ? 'bg-sky-500/15 text-sky-300 border-sky-500/30'
                                : 'bg-purple-500/15 text-purple-300 border-purple-500/30'
                            }`}
                          >
                            {entry.sentVia.toUpperCase()}
                          </span>
                        </div>

                        {entry.services && entry.services.length > 0 && (
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {entry.services.map((svc, sIdx) => (
                              <span key={sIdx} className="text-[10px] px-1.5 py-0.5 rounded bg-surface-900 text-surface-400 border border-surface-800">
                                {svc}
                              </span>
                            ))}
                          </div>
                        )}

                        <div className="flex items-center justify-between text-[10px] text-surface-500 font-mono pt-0.5">
                          <span>
                            {new Date(entry.sentAt).toLocaleDateString()} at{' '}
                            {new Date(entry.sentAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : customer.lastFollowUp ? (
                  <div className="p-3 bg-surface-950/70 border border-surface-800/80 rounded-xl space-y-1 text-left">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-white">
                        {customer.lastFollowUp.title || 'Previous Outreach'}
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                        {customer.lastFollowUp.sentVia.toUpperCase()}
                      </span>
                    </div>
                    <span className="text-[10px] text-surface-500 font-mono block">
                      {new Date(customer.lastFollowUp.sentAt).toLocaleDateString()}
                    </span>
                  </div>
                ) : (
                  <div className="p-4 bg-surface-950/40 border border-surface-800/50 rounded-xl text-center text-xs text-surface-500 italic">
                    No follow-ups recorded yet. Click "Send Follow-Up" above to dispatch your first tailored outreach.
                  </div>
                )}
              </div>
            </div>

            {/* Portal Account Status */}
            <div className={`rounded-2xl p-5 border ${hasPortalAccount ? 'bg-green-500/5 border-green-500/20' : 'bg-surface-900 border-surface-800'}`}>
              <div className="flex items-center gap-3">
                <Shield className={`w-5 h-5 ${hasPortalAccount ? 'text-green-400' : 'text-surface-500'}`} />
                <div>
                  <p className={`font-semibold ${hasPortalAccount ? 'text-green-400' : 'text-surface-400'}`}>
                    {hasPortalAccount ? 'Client Portal Account Active' : 'No Portal Account Yet'}
                  </p>
                  <p className="text-xs text-surface-500 mt-0.5">
                    {hasPortalAccount
                      ? 'This customer can log in to view their points and orders.'
                      : 'This customer can sign up at /portal/login to access their portal.'}
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'retainers' && (
          <div className="max-w-4xl space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-surface-800">
              <div>
                <h3 className="text-base font-bold text-surface-100 flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-emerald-400" />
                  Cloud Care Retainers & SLA Contracts ({customerRetainers.length})
                </h3>
                <p className="text-xs text-surface-400 mt-0.5">
                  Monthly maintenance retainers, living software updates, and sovereign SLA contracts for {fullName}
                </p>
              </div>
            </div>

            {loadingRetainers ? (
              <div className="flex items-center justify-center py-20">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-500"></div>
              </div>
            ) : customerRetainers.length === 0 ? (
              <div className="bg-surface-900 border border-surface-800 rounded-2xl p-12 text-center space-y-3">
                <ShieldCheck className="w-12 h-12 mx-auto text-surface-600" />
                <p className="text-surface-300 font-bold text-sm">No Active Retainer Subscriptions Found</p>
                <p className="text-surface-500 text-xs max-w-md mx-auto">
                  This client does not currently have a Cloud Care SLA retainer attached to their email ({customer.email || 'no email'}). Retainers can be managed in the Retainers Module.
                </p>
              </div>
            ) : (
              customerRetainers.map((ret) => {
                const isActive = ret.status === 'active';
                return (
                  <div key={ret.id} className="bg-surface-900 border border-surface-800 rounded-2xl overflow-hidden shadow-xl p-5 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-surface-800/80">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-surface-100 text-base">{ret.planName || 'Cloud Care SLA Retainer'}</span>
                          <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            isActive ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' :
                            ret.status === 'past_due' ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30' :
                            'bg-surface-800 text-surface-400'
                          }`}>
                            {ret.status || 'active'}
                          </span>
                        </div>
                        <p className="text-xs text-surface-400 mt-0.5">
                          Billing Cycle: <strong className="text-surface-200 capitalize">{ret.billingInterval || 'monthly'}</strong> • Client Tier: <strong className="text-surface-200 capitalize">{ret.tier || 'standard'}</strong>
                        </p>
                      </div>

                      <div className="text-right">
                        <div className="text-xl font-black text-emerald-400">${(ret.monthlyFee || 0).toLocaleString()}<span className="text-xs font-normal text-surface-400">/mo</span></div>
                        {ret.currentPeriodEnd && (
                          <p className="text-[11px] text-surface-400">
                            Next renewal: {new Date(ret.currentPeriodEnd).toLocaleDateString()}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* SOW & Invoice cross-reference block */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <div className="p-3 bg-surface-950/60 rounded-xl border border-surface-800 space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="text-surface-500 text-[11px] font-mono uppercase">Governing SOW / Agreement</span>
                          {ret.contractStatus && (
                            <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase ${
                              ret.contractStatus === 'signed' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'
                            }`}>
                              {ret.contractStatus}
                            </span>
                          )}
                        </div>
                        <p className="font-semibold text-surface-200 truncate">
                          {ret.contractTitle || (ret.contractId ? `Agreement #${ret.contractId}` : 'Standard Retainer Terms')}
                        </p>
                        {ret.contractId && (
                          <a
                            href={`/sign/${ret.contractId}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] text-primary-400 hover:text-primary-300 transition-colors pt-0.5"
                          >
                            <ExternalLink className="w-3 h-3" />
                            <span>View Executed Document</span>
                          </a>
                        )}
                      </div>

                      <div className="p-3 bg-surface-950/60 rounded-xl border border-surface-800 space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="text-surface-500 text-[11px] font-mono uppercase">Initial / Recurring Invoice</span>
                          {ret.invoiceStatus && (
                            <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase ${
                              ret.invoiceStatus === 'paid' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-sky-500/20 text-sky-300'
                            }`}>
                              {ret.invoiceStatus}
                            </span>
                          )}
                        </div>
                        <p className="font-semibold text-surface-200 truncate">
                          {ret.invoiceNumber ? `Invoice #${ret.invoiceNumber}` : (ret.invoiceId ? `Invoice #${ret.invoiceId}` : 'Stripe Auto-Billed')}
                          {ret.invoiceAmount ? ` — ${ret.invoiceAmount.toFixed(2)}` : ''}
                        </p>
                        {ret.invoiceNumber && (
                          <button
                            type="button"
                            onClick={() => setActiveTab('invoices')}
                            className="inline-flex items-center gap-1 text-[11px] text-sky-400 hover:text-sky-300 transition-colors pt-0.5 cursor-pointer bg-transparent border-none p-0"
                          >
                            <FileSpreadsheet className="w-3 h-3" />
                            <span>Open in Invoices Tab</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {/* SLA Sessions Tracker */}
                    <div className="bg-surface-950/40 rounded-xl p-3 border border-surface-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                      <div>
                        <span className="text-surface-400 font-medium">Monthly Dedicated Dev / Support Sessions:</span>
                        <div className="flex items-center gap-2 mt-1">
                          <div className="w-32 bg-surface-800 rounded-full h-2 overflow-hidden">
                            <div
                              className="bg-emerald-500 h-full rounded-full transition-all"
                              style={{ width: `${Math.min(100, Math.round(((ret.sessionsUsedThisMonth || 0) / Math.max(1, ret.sessionsAllottedPerMonth || 2)) * 100))}%` }}
                            />
                          </div>
                          <span className="font-bold text-surface-200">
                            {ret.sessionsUsedThisMonth || 0} of {ret.sessionsAllottedPerMonth || 2} sessions used
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 flex-wrap">
                        {ret.githubRepo && (
                          <a
                            href={`https://github.com/${ret.githubRepo}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1 bg-surface-800 hover:bg-surface-750 text-surface-300 hover:text-surface-100 rounded-lg text-[11px] font-mono border border-surface-700 transition-colors"
                          >
                            <ExternalLink className="w-3 h-3 text-surface-400" />
                            <span>{ret.githubRepo}</span>
                          </a>
                        )}
                        {ret.clientDomain && (
                          <a
                            href={`https://${ret.clientDomain}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1 bg-surface-800 hover:bg-surface-750 text-emerald-300 hover:text-emerald-200 rounded-lg text-[11px] font-mono border border-surface-700 transition-colors"
                          >
                            <Globe className="w-3 h-3 text-emerald-400" />
                            <span>{ret.clientDomain}</span>
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {activeTab === 'bookings' && (
          <div className="max-w-4xl space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-surface-800">
              <div>
                <h3 className="text-base font-bold text-surface-100 flex items-center gap-2">
                  <Calendar className="w-5 h-5 text-primary-400" />
                  Client Bookings & Consultations ({customerBookings.length})
                </h3>
                <p className="text-xs text-surface-400 mt-0.5">
                  Scheduled sessions, consultations, and booking requests for {fullName}
                </p>
              </div>
            </div>

            {loadingBookings ? (
              <div className="flex items-center justify-center py-20">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-500"></div>
              </div>
            ) : customerBookings.length === 0 ? (
              <div className="bg-surface-900 border border-surface-800 rounded-2xl p-16 text-center space-y-3">
                <Calendar className="w-12 h-12 mx-auto text-surface-600 mb-2" />
                <p className="text-surface-300 font-medium">No bookings found for {fullName}.</p>
                <p className="text-surface-500 text-xs max-w-md mx-auto leading-relaxed">
                  When this customer books a consultation or session online, their appointments and meeting details will appear here in real time.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {customerBookings.map((b) => (
                  <div
                    key={b.id}
                    className="bg-surface-900 border border-surface-800 hover:border-surface-700 rounded-2xl p-5 space-y-4 transition-colors"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <span className={`px-2.5 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${
                          b.status === 'confirmed' ? 'bg-green-500/10 text-green-400 border border-green-500/20' :
                          b.status === 'cancelled' ? 'bg-red-500/10 text-red-400 border border-red-500/20' :
                          b.status === 'reschedule_requested' ? 'bg-blue-500/10 text-blue-400 border border-blue-500/20' :
                          'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                        }`}>
                          {b.status ? b.status.replace('_', ' ') : 'Pending'}
                        </span>

                        {b.meetingType && (
                          <span className={`px-2.5 py-1 rounded-full text-xs font-semibold flex items-center gap-1.5 border ${
                            b.meetingType === 'in_person' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30' :
                            b.meetingType === 'phone' ? 'bg-sky-500/10 text-sky-400 border-sky-500/30' :
                            'bg-amber-500/10 text-amber-400 border-amber-500/30'
                          }`}>
                            {b.meetingType === 'in_person' && <><Building2 className="w-3.5 h-3.5" /> In-Person</>}
                            {b.meetingType === 'phone' && <><Phone className="w-3.5 h-3.5" /> Phone Call</>}
                            {b.meetingType === 'video' && <><Video className="w-3.5 h-3.5" /> Video Meeting</>}
                          </span>
                        )}

                        <span className="text-xs text-surface-400 font-medium">
                          ID: <span className="font-mono text-surface-300">{b.id}</span>
                        </span>
                      </div>

                      <div className="flex items-center gap-3 text-xs text-surface-300 font-semibold">
                        <span className="flex items-center gap-1.5">
                          <Calendar className="w-4 h-4 text-primary-400" />
                          {b.date}
                        </span>
                        <span className="flex items-center gap-1.5">
                          <Clock className="w-4 h-4 text-primary-400" />
                          {b.time}
                        </span>
                      </div>
                    </div>

                    <div className="bg-surface-950 p-4 rounded-xl border border-surface-800 space-y-2">
                      <div className="text-sm font-bold text-surface-100 flex items-center gap-2">
                        <span className="text-primary-400">Service:</span>
                        <span>{b.service || (Array.isArray(b.services) ? b.services.join(', ') : 'Consultation')}</span>
                      </div>

                      {b.meetingLocation && (
                        <div className="text-xs text-surface-300 flex items-center gap-2">
                          <MapPin className="w-3.5 h-3.5 text-primary-400 shrink-0" />
                          <span><strong>Location / Contact:</strong> {b.meetingLocation}</span>
                        </div>
                      )}

                      {b.instructions && (
                        <div className="text-xs text-primary-300 bg-primary-500/5 p-2.5 rounded-lg border border-primary-500/20">
                          <strong>Instructions:</strong> {b.instructions}
                        </div>
                      )}

                      {b.notes && (
                        <p className="text-xs text-surface-400 italic">
                          "Client Notes: {b.notes}"
                        </p>
                      )}
                    </div>

                    {/* Actions */}
                    <div className="flex items-center justify-end gap-2.5 pt-1 flex-wrap">
                      {b.meetingType === 'video' && (
                        <a
                          href={b.meetingUrl || `/call/${b.id}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-surface-950 font-bold text-xs transition-colors"
                        >
                          <Video className="w-3.5 h-3.5" />
                          <span>Join Video Call</span>
                        </a>
                      )}
                      {b.meetingType === 'in_person' && (
                        <a
                          href={`https://maps.google.com/?q=${encodeURIComponent(b.meetingLocation || siteConfig.address?.full || 'Business Location')}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/30 font-semibold text-xs transition-colors"
                        >
                          <MapPin className="w-3.5 h-3.5" />
                          <span>Map & Directions</span>
                        </a>
                      )}
                      {b.phone && (
                        <a
                          href={`tel:${b.phone}`}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-surface-800 hover:bg-surface-700 text-surface-200 font-semibold text-xs transition-colors border border-surface-700"
                        >
                          <Phone className="w-3.5 h-3.5 text-green-400" />
                          <span>Call Client</span>
                        </a>
                      )}
                      {b.status === 'pending' && (
                        <span className="text-xs text-amber-400 font-semibold italic">
                          Pending confirmation in Booking Manager
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'emails' && (
          <div className="max-w-4xl space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-surface-800">
              <div>
                <h3 className="text-base font-bold text-surface-100 flex items-center gap-2">
                  <Mail className="w-5 h-5 text-primary-400" />
                  Email Correspondence & Inbound Replies ({emailMessages.length})
                </h3>
                <p className="text-xs text-surface-400 mt-0.5">
                  Incoming replies from {customer.email || fullName} automatically captured via IMAP detector and webhooks
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowLogEmailModal(true)}
                className="flex items-center gap-1.5 px-3.5 py-1.5 bg-primary-500 hover:bg-primary-400 text-surface-950 font-bold rounded-xl text-xs transition-all shadow-sm cursor-pointer shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>Log Email Reply</span>
              </button>
            </div>

            {loadingEmails ? (
              <div className="flex items-center justify-center py-20">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-500"></div>
              </div>
            ) : emailMessages.length === 0 ? (
              <div className="bg-surface-900 border border-surface-800 rounded-2xl p-16 text-center space-y-3">
                <Mail className="w-12 h-12 mx-auto text-surface-600 mb-2" />
                <p className="text-surface-300 font-medium">No recorded email replies yet for {fullName}.</p>
                <p className="text-surface-500 text-xs max-w-md mx-auto leading-relaxed">
                  When this lead replies to an outreach email or sends a message to your business inbox ({customer.email || 'N/A'}), our inbound detector automatically records their reply here and sounds an alert.
                </p>
                <button
                  type="button"
                  onClick={() => setShowLogEmailModal(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-surface-800 hover:bg-surface-750 text-surface-200 border border-surface-700 font-bold rounded-xl text-xs transition-colors cursor-pointer mt-2"
                >
                  <Plus className="w-3.5 h-3.5 text-primary-400" />
                  <span>Manually Paste / Log Email</span>
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {emailMessages.map((email, eIdx) => {
                  const isInbound = email.direction === 'inbound';
                  return (
                    <div
                      key={email.id || eIdx}
                      className={`p-4 sm:p-5 rounded-2xl border transition-all space-y-3 ${
                        isInbound
                          ? 'bg-surface-900 border-primary-500/30 shadow-md'
                          : 'bg-surface-950/60 border-surface-800'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3 flex-wrap">
                        <div className="flex items-center gap-2.5">
                          <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                            isInbound ? 'bg-primary-500/20 text-primary-400' : 'bg-surface-800 text-surface-400'
                          }`}>
                            <Mail className="w-4 h-4" />
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-xs sm:text-sm font-bold text-surface-100">
                                {email.subject || '(No Subject)'}
                              </span>
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${
                                isInbound
                                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                                  : 'bg-purple-500/15 text-purple-300 border-purple-500/30'
                              }`}>
                                {isInbound ? 'Inbound Reply' : 'Outbound Sent'}
                              </span>
                            </div>
                            <p className="text-xs text-surface-400 mt-0.5">
                              From: <strong className="text-surface-200">{email.fromName || email.from || 'Lead'}</strong> &lt;{email.from || customer.email}&gt;
                            </p>
                          </div>
                        </div>

                        <span className="text-xs text-surface-500 font-mono">
                          {email.date ? new Date(email.date?.toDate?.() || email.date).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' }) : 'Recently'}
                        </span>
                      </div>

                      <div className="p-3.5 bg-surface-950/90 rounded-xl border border-surface-800/80 text-xs sm:text-sm text-surface-200 leading-relaxed whitespace-pre-wrap font-sans">
                        {email.text || email.snippet || email.body || '(Empty body)'}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Modal: Log Inbound Email */}
            {showLogEmailModal && (
              <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
                <div className="bg-surface-900 border border-surface-800 rounded-2xl w-full max-w-lg p-5 sm:p-6 space-y-4 shadow-2xl">
                  <div className="flex items-center justify-between">
                    <h3 className="text-base font-bold text-surface-100 flex items-center gap-2">
                      <Mail className="w-5 h-5 text-primary-400" />
                      Log Inbound Email Reply
                    </h3>
                    <button
                      type="button"
                      onClick={() => setShowLogEmailModal(false)}
                      className="text-surface-400 hover:text-white font-bold text-sm cursor-pointer"
                    >
                      ✕
                    </button>
                  </div>
                  <p className="text-xs text-surface-400 leading-relaxed">
                    Paste an email reply you received from <strong className="text-surface-200">{fullName}</strong> ({customer.email || 'lead'}). It will be permanently recorded in their CRM timeline and trigger all system notifications.
                  </p>

                  <form onSubmit={handleLogManualEmail} className="space-y-3.5">
                    <div>
                      <label className="block text-xs font-semibold text-surface-300 mb-1">Subject Line</label>
                      <input
                        type="text"
                        placeholder="Re: Website & Software Services"
                        value={manualEmailSubject}
                        onChange={e => setManualEmailSubject(e.target.value)}
                        className="w-full px-3 py-2 bg-surface-950 border border-surface-800 rounded-xl text-xs sm:text-sm text-surface-100 placeholder:text-surface-600 focus:outline-none focus:border-primary-500"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-surface-300 mb-1">Email Body / Message Text *</label>
                      <textarea
                        rows={6}
                        required
                        placeholder="Paste the email reply text from the client here..."
                        value={manualEmailBody}
                        onChange={e => setManualEmailBody(e.target.value)}
                        className="w-full px-3 py-2 bg-surface-950 border border-surface-800 rounded-xl text-xs sm:text-sm text-surface-100 placeholder:text-surface-600 focus:outline-none focus:border-primary-500 resize-none font-sans"
                      />
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-2 border-t border-surface-800">
                      <button
                        type="button"
                        onClick={() => setShowLogEmailModal(false)}
                        className="px-3 py-2 rounded-xl text-xs text-surface-400 hover:text-surface-200 hover:bg-surface-800 transition-colors"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={isLoggingEmail || !manualEmailBody.trim()}
                        className="px-4 py-2 bg-primary-500 hover:bg-primary-400 text-surface-950 font-bold rounded-xl text-xs transition-all shadow-sm disabled:opacity-50 cursor-pointer"
                      >
                        {isLoggingEmail ? 'Saving...' : 'Save to Timeline'}
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'chats' && (
          <div className="max-w-4xl space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-surface-800">
              <div>
                <h3 className="text-base font-bold text-surface-100 flex items-center gap-2">
                  <MessageSquare className="w-5 h-5 text-primary-400" />
                  Live Website Chats ({chats.length})
                </h3>
                <p className="text-xs text-surface-400 mt-0.5">
                  Real-time conversations started from the website chat widget for {fullName}
                </p>
              </div>
              {(customer as any).activeChatSessionId && (
                <span className="text-[11px] font-mono bg-primary-500/10 text-primary-300 border border-primary-500/20 px-2.5 py-1 rounded-lg">
                  Active Thread: {(customer as any).activeChatSessionId}
                </span>
              )}
            </div>

            {loadingChats ? (
              <div className="flex items-center justify-center py-20">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-500"></div>
              </div>
            ) : chats.length === 0 ? (
              <div className="bg-surface-900 border border-surface-800 rounded-2xl p-16 text-center">
                <MessageSquare className="w-12 h-12 mx-auto text-surface-600 mb-4" />
                <p className="text-surface-300 font-medium">No live chats on record for {fullName}.</p>
                <p className="text-surface-500 text-xs mt-1">
                  When this client starts a live chat using their phone ({customer.phone || 'N/A'}) or email ({customer.email || 'N/A'}), their conversation threads and transcripts will automatically appear here.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                {/* Left: Sessions List */}
                <div className={`${selectedChat ? 'md:col-span-5' : 'md:col-span-12'} space-y-2.5`}>
                  {chats.map(session => {
                    const isSelected = selectedChat?.id === session.id;
                    const isOpen = session.status === 'open';
                    return (
                      <div
                        key={session.id}
                        onClick={() => setSelectedChat(isSelected ? null : session)}
                        className={`p-4 rounded-2xl border transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-surface-800 border-primary-500/50 shadow-lg'
                            : 'bg-surface-900 border-surface-800 hover:border-surface-700'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1.5">
                          <div className="flex items-center gap-2">
                            <span className={`w-2 h-2 rounded-full ${isOpen ? 'bg-emerald-400 animate-pulse' : 'bg-surface-600'}`} />
                            <span className="text-xs font-bold text-surface-200 truncate">
                              {session.contactName || fullName}
                            </span>
                          </div>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${
                            isOpen
                              ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
                              : 'bg-surface-800 text-surface-400 border-surface-700'
                          }`}>
                            {session.status || 'closed'}
                          </span>
                        </div>

                        <p className="text-xs text-surface-300 line-clamp-2 my-1">
                          {session.lastMessage || 'No message preview'}
                        </p>

                        <div className="flex items-center justify-between text-[11px] text-surface-500 font-mono mt-2 pt-2 border-t border-surface-800/60">
                          <span>Session: {session.id.slice(0, 14)}</span>
                          <span>{formatConnectedDate(session.lastMessageAt || session.createdAt)}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Right: Transcript Reader */}
                {selectedChat && (
                  <div className="md:col-span-7 bg-surface-900 border border-surface-800 rounded-2xl flex flex-col h-[460px] overflow-hidden shadow-xl">
                    <div className="p-3.5 border-b border-surface-800 bg-surface-950/50 flex items-center justify-between">
                      <div>
                        <h4 className="text-xs font-bold text-surface-200">
                          Chat Transcript: <span className="font-mono text-primary-400">{selectedChat.id}</span>
                        </h4>
                        <p className="text-[10px] text-surface-500">
                          {selectedChat.contactInfo || customer.email || customer.phone || 'Visitor'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedChat(null)}
                        className="text-surface-400 hover:text-surface-200 text-xs px-2 py-1 rounded bg-surface-800"
                      >
                        Close View
                      </button>
                    </div>

                    <div className="flex-1 p-4 overflow-y-auto space-y-3 custom-scrollbar bg-surface-950/30">
                      {loadingChatMessages ? (
                        <div className="flex items-center justify-center h-full">
                          <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary-500"></div>
                        </div>
                      ) : chatMessages.length === 0 ? (
                        <div className="flex flex-col items-center justify-center h-full text-surface-500 text-xs italic">
                          No messages recorded in this chat session yet.
                        </div>
                      ) : (
                        chatMessages.map(msg => {
                          const isUser = msg.sender === 'user';
                          return (
                            <div
                              key={msg.id}
                              className={`flex flex-col ${isUser ? 'items-start' : 'items-end'}`}
                            >
                              <div className="flex items-center gap-1.5 mb-1 text-[10px] text-surface-500">
                                <span>{msg.senderName || (isUser ? 'Client' : 'Staff')}</span>
                                {msg.createdAt && (
                                  <span>• {formatConnectedDate(msg.createdAt)}</span>
                                )}
                              </div>
                              <div
                                className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-xs leading-relaxed ${
                                  isUser
                                    ? 'bg-surface-800 text-surface-100 rounded-tl-sm border border-surface-700'
                                    : 'bg-primary-500 text-surface-950 font-medium rounded-tr-sm shadow-md'
                                }`}
                              >
                                {msg.text}
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {activeTab === 'sms' && (
          <div className="max-w-4xl space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-surface-800">
              <div>
                <h3 className="text-base font-bold text-surface-100 flex items-center gap-2">
                  <SendHorizontal className="w-5 h-5 text-emerald-400" />
                  SMS Messages ({smsMessages.length})
                </h3>
                <p className="text-xs text-surface-400 mt-0.5">
                  Sent and received mobile text messages for {fullName}
                </p>
              </div>
              {customer.phone ? (
                <span className="text-xs font-mono bg-emerald-500/10 text-emerald-300 border border-emerald-500/20 px-3 py-1 rounded-lg flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-emerald-400" /> {customer.phone}
                </span>
              ) : (
                <span className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/20 px-3 py-1 rounded-lg">
                  No phone number on file
                </span>
              )}
            </div>

            {loadingSms ? (
              <div className="flex items-center justify-center py-20">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-500"></div>
              </div>
            ) : (
              <div className="bg-surface-900 border border-surface-800 rounded-2xl flex flex-col h-[520px] overflow-hidden shadow-xl">
                {/* Messages Stream */}
                <div className="flex-1 p-4 sm:p-5 overflow-y-auto space-y-3.5 custom-scrollbar bg-surface-950/40">
                  {smsMessages.length === 0 ? (
                    <div className="flex flex-col items-center justify-center h-full text-center p-6 text-surface-500">
                      <MessageSquare className="w-10 h-10 text-surface-600 mb-2.5" />
                      <p className="text-sm font-semibold text-surface-300">No SMS history recorded yet.</p>
                      <p className="text-xs text-surface-500 mt-1 max-w-sm">
                        Incoming texts from SMS Gate or outbound follow-ups sent to this phone will appear chronologically here.
                      </p>
                    </div>
                  ) : (
                    smsMessages.map((msg, i) => {
                      const isInbound = msg.direction === 'inbound';
                      return (
                        <div
                          key={msg.id || i}
                          className={`flex flex-col ${isInbound ? 'items-start' : 'items-end'}`}
                        >
                          <div className="flex items-center gap-1.5 mb-1 text-[11px] font-mono text-surface-400">
                            <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase ${
                              isInbound ? 'bg-sky-500/15 text-sky-300' : 'bg-emerald-500/15 text-emerald-300'
                            }`}>
                              {isInbound ? 'Received' : 'Sent'}
                            </span>
                            <span>•</span>
                            <span>{formatConnectedDate(msg.createdAt || msg.timestamp)}</span>
                          </div>

                          <div
                            className={`max-w-[85%] sm:max-w-[75%] rounded-2xl px-4 py-2.5 text-xs sm:text-sm leading-relaxed ${
                              isInbound
                                ? 'bg-surface-800 text-surface-100 rounded-tl-sm border border-surface-700'
                                : 'bg-emerald-600 text-white font-medium rounded-tr-sm shadow-md'
                            }`}
                          >
                            <p className="whitespace-pre-wrap break-words">{msg.message || msg.text}</p>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Quick SMS Compose Console */}
                <form onSubmit={handleSendQuickSms} className="p-3 sm:p-4 border-t border-surface-800 bg-surface-900 flex items-end gap-2.5">
                  <div className="flex-1 min-w-0">
                    <textarea
                      rows={2}
                      value={quickSmsText}
                      onChange={e => setQuickSmsText(e.target.value)}
                      disabled={!customer.phone || isSendingQuickSms}
                      placeholder={
                        customer.phone
                          ? `Text ${customer.firstName || 'customer'} at ${customer.phone}...`
                          : 'Add a phone number to this customer to send SMS'
                      }
                      className="w-full bg-surface-950 border border-surface-800 rounded-xl px-3.5 py-2 text-xs sm:text-sm text-surface-100 placeholder-surface-500 focus:outline-none focus:border-emerald-500 transition-colors disabled:opacity-50 resize-none"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={!quickSmsText.trim() || !customer.phone || isSendingQuickSms}
                    className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1.5 transition-all shadow-md disabled:opacity-40 disabled:cursor-not-allowed shrink-0 h-[42px]"
                  >
                    {isSendingQuickSms ? (
                      <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    ) : (
                      <>
                        <Send className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">Send SMS</span>
                      </>
                    )}
                  </button>
                </form>
              </div>
            )}
          </div>
        )}

        {activeTab === 'invoices' && (
          <div className="max-w-4xl space-y-4">
            <div className="flex items-center justify-between pb-2">
              <div>
                <h3 className="text-base font-bold text-surface-100 flex items-center gap-2">
                  <FileSpreadsheet className="w-5 h-5 text-sky-400" />
                  Invoices & Estimates ({invoices.length})
                </h3>
                <p className="text-xs text-surface-400 mt-0.5">
                  Billing history, quotes, and deposit records for {fullName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onCreateInvoice(customer)}
                className="flex items-center gap-2 px-3.5 py-2 text-xs font-bold rounded-xl bg-sky-600 hover:bg-sky-500 text-white shadow-sm border-none cursor-pointer"
              >
                <Plus className="w-4 h-4" /> New Invoice / Estimate
              </button>
            </div>

            {loadingInvoices ? (
              <div className="flex items-center justify-center py-20">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-500"></div>
              </div>
            ) : invoices.length === 0 ? (
              <div className="bg-surface-900 border border-surface-800 rounded-2xl p-16 text-center">
                <FileSpreadsheet className="w-12 h-12 mx-auto text-surface-600 mb-4" />
                <p className="text-surface-300 font-medium">No invoices or estimates yet for {fullName}.</p>
                <p className="text-surface-500 text-xs mt-1 mb-5">
                  Send quotes or bills directly to their email without needing an account.
                </p>
                <button
                  type="button"
                  onClick={() => onCreateInvoice(customer)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold rounded-xl bg-sky-600 hover:bg-sky-500 text-white border-none cursor-pointer"
                >
                  <Plus className="w-4 h-4" /> Create First Invoice
                </button>
              </div>
            ) : (
              invoices.map((inv) => (
                <div key={inv.id} className="bg-surface-900 border border-surface-800 rounded-2xl overflow-hidden hover:border-surface-700 transition-colors">
                  <div className="flex items-center justify-between px-5 py-4 border-b border-surface-800">
                    <div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setViewingInvoice(inv)}
                          className="font-mono text-sm font-bold text-surface-100 hover:text-primary-400 text-left transition-colors cursor-pointer"
                          title="Click to view and print official invoice / receipt"
                        >
                          {inv.invoiceNumber || inv.id}
                        </button>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                          inv.type === 'estimate' ? 'bg-purple-500/10 text-purple-300 border border-purple-500/20' : 'bg-sky-500/10 text-sky-300 border border-sky-500/20'
                        }`}>
                          {inv.type || 'invoice'}
                        </span>
                      </div>
                      <p className="text-xs text-surface-400 mt-1 flex items-center gap-2 flex-wrap">
                        <span>Due: {inv.dueDate || 'Upon receipt'}</span>
                        {inv.createdAt?.toDate && (
                          <span>• Created: {inv.createdAt.toDate().toLocaleDateString()}</span>
                        )}
                        {inv.status === 'paid' ? (
                          <span className="text-emerald-400 font-mono flex items-center gap-1 font-semibold">
                            • ✅ Paid • Receipt Sent: {(inv.sentAt || inv.paidAt || inv.createdAt || inv.updatedAt)?.toDate 
                              ? (inv.sentAt || inv.paidAt || inv.createdAt || inv.updatedAt).toDate().toLocaleString() 
                              : (inv.sentAt || inv.paidAt || inv.createdAt || inv.updatedAt) 
                                ? new Date(inv.sentAt || inv.paidAt || inv.createdAt || inv.updatedAt).toLocaleString() 
                                : 'Completed'}
                          </span>
                        ) : (inv.sentAt || inv.status === 'sent' || inv.status === 'partial') ? (
                          <span className="text-sky-400 font-mono flex items-center gap-1 font-semibold">
                            • ✉️ Sent: {(inv.sentAt || inv.createdAt || inv.updatedAt)?.toDate 
                              ? (inv.sentAt || inv.createdAt || inv.updatedAt).toDate().toLocaleString() 
                              : (inv.sentAt || inv.createdAt || inv.updatedAt) 
                                ? new Date(inv.sentAt || inv.createdAt || inv.updatedAt).toLocaleString() 
                                : 'Issued'}
                            {inv.history && inv.history.length > 1 && ` (${inv.history.filter((h: any) => h.action === 'sent').length}x)`}
                          </span>
                        ) : (
                          <span className="text-surface-500 font-mono">• 📝 Draft (Not sent)</span>
                        )}
                      </p>
                    </div>

                    <div className="flex items-center gap-4">
                      <span className={`px-2.5 py-1 rounded-full text-xs font-semibold uppercase ${
                        inv.status === 'paid' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' :
                        inv.status === 'sent' ? 'bg-sky-500/10 text-sky-400 border border-sky-500/20' :
                        inv.status === 'overdue' ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20' :
                        inv.status === 'partial' ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' :
                        'bg-surface-800 text-surface-400'
                      }`}>
                        {inv.status || 'draft'}
                      </span>
                      <div className="text-right">
                        <p className="text-lg font-bold text-emerald-400">${(inv.totalAmount || 0).toFixed(2)}</p>
                        {inv.depositAmount > 0 && (
                          <p className="text-[10px] text-surface-400">Dep: ${(inv.depositAmount).toFixed(2)}</p>
                        )}
                      </div>
                    </div>
                  </div>

                  {inv.items && inv.items.length > 0 && (
                    <div className="px-5 py-3 bg-surface-950/40 text-xs">
                      <div className="space-y-1">
                        {inv.items.map((it: any, i: number) => (
                          <div key={i} className="flex justify-between text-surface-400">
                            <span>×{it.quantity || 1} {it.description}</span>
                            <span>${(it.total || 0).toFixed(2)}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Manual Action Controls */}
                  <div className="flex items-center justify-between px-5 py-3 bg-surface-950/60 border-t border-surface-800 flex-wrap gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <button
                        type="button"
                        onClick={() => setViewingInvoice(inv)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-surface-800 hover:bg-surface-700 text-sky-400 text-xs font-bold rounded-lg border border-surface-700 transition-colors cursor-pointer"
                        title="View and print official invoice / receipt"
                      >
                        <Eye className="w-3.5 h-3.5 text-sky-400" />
                        <span>View / Print</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onEditInvoice?.(inv)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-surface-800 hover:bg-surface-700 text-surface-200 text-xs font-bold rounded-lg border border-surface-700 transition-colors cursor-pointer"
                        title="Edit Invoice details, line items, and pricing"
                      >
                        <Edit2 className="w-3.5 h-3.5 text-primary-400" />
                        <span>Edit Invoice</span>
                      </button>

                      {inv.type === 'estimate' && (
                        <button
                          type="button"
                          onClick={() => onConvertEstimate?.(inv)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-purple-500/15 hover:bg-purple-500/25 text-purple-300 text-xs font-bold rounded-lg border border-purple-500/30 transition-colors cursor-pointer"
                          title="Convert to Final Invoice"
                        >
                          <ArrowRight className="w-3.5 h-3.5 text-purple-400" />
                          <span>Convert to Invoice</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => onSendInvoice?.(inv)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-sky-500/15 hover:bg-sky-500/25 text-sky-300 text-xs font-bold rounded-lg border border-sky-500/30 transition-colors cursor-pointer"
                        title="Send official invoice/estimate to client"
                      >
                        <Send className="w-3.5 h-3.5 text-sky-400" />
                        <span>Send</span>
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          const link = `${window.location.origin}/checkout?invoice=${inv.invoiceNumber}`;
                          navigator.clipboard.writeText(link);
                          alert('Payment Link copied to clipboard:\n' + link);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-surface-800 hover:bg-surface-700 text-surface-300 text-xs font-semibold rounded-lg border border-surface-700 transition-colors cursor-pointer"
                        title="Copy Checkout Link"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">Copy Link</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onDeleteInvoice?.(inv.id, inv.invoiceNumber || inv.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 text-xs font-semibold rounded-lg border border-rose-500/20 transition-colors cursor-pointer"
                        title="Delete Invoice"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {activeTab === 'contracts' && (
          <div className="max-w-4xl space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2">
              <div>
                <h3 className="text-base font-bold text-surface-100 flex items-center gap-2">
                  <Scale className="w-5 h-5 text-amber-400" />
                  Documents & Agreements ({contracts.length})
                </h3>
                <p className="text-xs text-surface-400 mt-0.5">
                  Documents, agreements, SOWs, and electronic execution records for {fullName}
                </p>
              </div>

              {/* Quick Contract Generation Buttons */}
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={async () => {
                    if (!customer.email) {
                      alert('Customer has no email address on file.');
                      return;
                    }
                    try {
                      const todayStr = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
                      const refNum = Math.floor(1000 + Math.random() * 9000).toString();
                      const providerName = siteConfig.legalName || siteConfig.name || 'Provider';
                      const primaryService = (siteConfig as any).serviceCategories?.[0]?.title || 'Client Service Package';
                      const pkgContent = `# MASTER SERVICE AGREEMENT & STATEMENT OF WORK\n**${providerName}**\n\n**Document Reference:** #PKG-${refNum}\n**Effective Date:** ${todayStr}\n**Client:** ${fullName} (${customer.company || fullName})\n**Client Contact:** ${customer.email} | ${customer.phone || 'N/A'}\n\n---\n\n### PART I: MASTER SERVICE AGREEMENT (TERMS & CONDITIONS)\n\nThis Master Service Agreement ("MSA") is entered into by and between **${providerName}** ("Provider") and **${fullName}** / **${customer.company || fullName}** ("Client").\n\n#### 1. SCOPE OF SERVICES\n*   **1.1. Engagement.** Provider agrees to deliver professional services and custom solutions as detailed in this Agreement and associated Statements of Work.\n*   **1.2. Quality of Deliverables.** All work shall be performed in a professional, workmanlike manner conforming to standard commercial practices.\n*   **1.3. Client Ownership.** Client retains absolute, unencumbered ownership of Client's proprietary data, account information, and delivered custom deliverables upon final payment.\n\n#### 2. INTELLECTUAL PROPERTY & PERPETUAL LICENSE\n*   Provider grants Client full rights to use, adapt, and operate all custom deliverables provided under this Agreement.\n\n---\n\n### PART II: STATEMENT OF WORK (SOW)\n\n**Project / Engagement:** ${primaryService}\n**Effective Delivery Period:** Commences upon execution\n\n*   **Payment & Invoicing Terms:** Detailed per digital invoices and approved project estimates.\n\n---\n\n### PART III: MUTUAL EXECUTION & AUTHORIZATION\n\n**${providerName}**  \nBy: ___________________________  \nName: ${siteConfig.name || 'Authorized Representative'}  \nTitle: Principal / Authorized Representative  \n\n**CLIENT: ${customer.company || fullName}**  \nBy: ___________________________  \nName: ${fullName}  \nTitle: ${customer.title || 'Authorized Representative'}  \nDate: __________________________  \n`;

                      const docRef = await addDoc(collection(db, 'contracts'), {
                        contractNumber: `PKG-${refNum}`,
                        title: `Service Agreement & SOW (${siteConfig.name})`,
                        templateId: 'service_agreement_package',
                        category: 'Standard Client Agreements',
                        content: pkgContent,
                        clientName: fullName,
                        clientEmail: customer.email.toLowerCase().trim(),
                        clientPhone: customer.phone || null,
                        clientCompany: customer.company || null,
                        clientTitle: customer.title || 'Authorized Representative',
                        customerId: customer.id,
                        status: 'pending_signature',
                        createdAt: serverTimestamp(),
                        updatedAt: serverTimestamp(),
                        history: [{
                          action: 'created_from_crm',
                          timestamp: new Date().toISOString(),
                          recipient: customer.email,
                          channel: 'crm',
                          notes: 'Pre-filled and generated from CRM Customer Profile'
                        }]
                      });

                      alert(`Service Agreement Package generated! Public signing link: ${window.location.origin}/sign/${docRef.id}`);
                    } catch (e: any) {
                      console.error('Error generating agreement package:', e);
                      alert('Failed to generate contract: ' + e.message);
                    }
                  }}
                  className="px-3 py-1.5 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-surface-950 font-bold rounded-xl text-xs flex items-center gap-1.5 shadow-sm transition-all cursor-pointer"
                  title="Send combined execution package"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Send Agreement Package (MSA + SOW)</span>
                </button>

                <button
                  type="button"
                  onClick={async () => {
                    if (!customer.email) {
                      alert('Customer has no email address on file.');
                      return;
                    }
                    try {
                      const todayStr = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
                      const refNum = Math.floor(1000 + Math.random() * 9000).toString();
                      const providerName = siteConfig.legalName || siteConfig.name || 'Provider';
                      const msaContent = `# MASTER SERVICE AGREEMENT\n**FOR ${providerName}**\n\nThis Master Service Agreement ("MSA" or "Agreement") is entered into as of ${todayStr} (the "Effective Date"), by and between **${providerName}** ("Provider"), and **${fullName}** (${customer.company || fullName}) ("Client").\n\n## 1. SCOPE OF SERVICES & OWNERSHIP\nProvider provides professional services and deliverables to Client as outlined in approved work orders. Client retains 100% root ownership of Client data and custom deliverables.\n\n## 2. INTELLECTUAL PROPERTY & PERPETUAL LICENSE\nUpon full payment of applicable fees, Client is granted a perpetual, royalty-free, irrevocable license to operate, adapt, and use the Deliverables.\n\n## 3. WARRANTY & GOVERNING LAW\nIncludes standard post-delivery warranty against operational defects. Governed by applicable state and federal laws.\n\n**${providerName}**  \nBy: ___________________________  \nName: ${siteConfig.name || 'Authorized Representative'}  \nTitle: Principal / Authorized Representative  \n\n**CLIENT: ${customer.company || fullName}**  \nBy: ___________________________  \nName: ${fullName}  \nTitle: ${customer.title || 'Authorized Representative'}  \nDate: __________________________  \n`;

                      const docRef = await addDoc(collection(db, 'contracts'), {
                        contractNumber: `MSA-${refNum}`,
                        title: `Master Service Agreement (${siteConfig.name})`,
                        templateId: '2_Master_Service_Agreement',
                        category: 'Core Agreements',
                        content: msaContent,
                        clientName: fullName,
                        clientEmail: customer.email.toLowerCase().trim(),
                        clientPhone: customer.phone || null,
                        clientCompany: customer.company || null,
                        clientTitle: customer.title || 'Authorized Representative',
                        customerId: customer.id,
                        status: 'pending_signature',
                        createdAt: serverTimestamp(),
                        updatedAt: serverTimestamp(),
                        history: [{
                          action: 'created_from_crm',
                          timestamp: new Date().toISOString(),
                          recipient: customer.email,
                          channel: 'crm',
                          notes: 'Pre-filled MSA generated from CRM Customer Profile'
                        }]
                      });

                      alert(`Master Service Agreement generated! Public signing link: ${window.location.origin}/sign/${docRef.id}`);
                    } catch (e: any) {
                      console.error('Error generating MSA:', e);
                      alert('Failed to generate contract: ' + e.message);
                    }
                  }}
                  className="px-3 py-1.5 bg-surface-800 hover:bg-surface-700 text-surface-200 border border-surface-700 font-semibold rounded-xl text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                  title="Send standard Master Service Agreement pre-filled from customer details"
                >
                  <FileText className="w-3.5 h-3.5 text-primary-400" />
                  <span>Send Standalone MSA</span>
                </button>
              </div>
            </div>

            {loadingContracts ? (
              <div className="flex items-center justify-center py-20">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-amber-500"></div>
              </div>
            ) : contracts.length === 0 ? (
              <div className="bg-surface-900 border border-surface-800 rounded-2xl p-16 text-center">
                <Scale className="w-12 h-12 mx-auto text-surface-600 mb-4" />
                <p className="text-surface-300 font-medium">No legal agreements generated yet for {fullName}.</p>
                <p className="text-surface-500 text-xs mt-1 mb-5">
                  Click "Send BCOS Package" or "Send Standalone MSA" above to generate a signable agreement pre-filled from this client's profile.
                </p>
              </div>
            ) : (
              contracts.map((c) => {
                const isSigned = c.status === 'signed';
                return (
                  <div key={c.id} className="bg-surface-900 border border-surface-800 rounded-2xl overflow-hidden hover:border-surface-700 transition-colors p-5 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono text-sm font-bold text-surface-100">
                            #{c.contractNumber || c.id.slice(0, 8)}
                          </span>
                          <span className="text-[10px] font-semibold text-surface-300 bg-surface-800 px-2 py-0.5 rounded border border-surface-700">
                            {c.category || 'Agreement'}
                          </span>
                          {c.invoiceReference && (
                            <span className="text-[10px] font-mono text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20">
                              Invoice #{c.invoiceReference}
                            </span>
                          )}
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            isSigned ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' :
                            c.status === 'pending_signature' ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' :
                            'bg-surface-800 text-surface-400'
                          }`}>
                            {isSigned ? '✓ Executed' : c.status === 'pending_signature' ? 'Awaiting Signature' : 'Draft'}
                          </span>
                        </div>
                        <h4 className="font-bold text-surface-100 text-sm mt-1">{c.title}</h4>
                        <p className="text-xs text-surface-400 mt-0.5">
                          {c.signedAt ? (
                            <span className="text-emerald-400">Signed on {c.signedAt?.toDate ? c.signedAt.toDate().toLocaleDateString() : new Date().toLocaleDateString()}</span>
                          ) : (
                            <span>Created: {c.createdAt?.toDate ? c.createdAt.toDate().toLocaleDateString() : 'Recently'}</span>
                          )}
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <a
                          href={`/sign/${c.id}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3 py-1.5 bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 rounded-lg text-xs font-semibold border border-amber-500/30 flex items-center gap-1.5 transition-colors"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>{isSigned ? 'View Agreement' : 'Sign Link'}</span>
                        </a>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {activeTab === 'orders' && (
          <div className="max-w-4xl space-y-4">
            {loadingOrders ? (
              <div className="flex items-center justify-center py-20">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-500"></div>
              </div>
            ) : orders.length === 0 ? (
              <div className="bg-surface-900 border border-surface-800 rounded-2xl p-16 text-center">
                <ShoppingBag className="w-12 h-12 mx-auto text-surface-600 mb-4" />
                <p className="text-surface-400 font-medium">No orders found for this customer.</p>
                <p className="text-surface-600 text-sm mt-1">Orders will appear here once they shop in-store or online.</p>
              </div>
            ) : (
              orders.map(order => (
                <div key={order.id} className="bg-surface-900 border border-surface-800 rounded-2xl overflow-hidden">
                  <div className="flex items-center justify-between px-5 py-4 border-b border-surface-800">
                    <div>
                      <p className="text-xs text-surface-500 font-mono">#{order.id.slice(0, 12).toUpperCase()}</p>
                      <p className="text-surface-300 text-sm mt-0.5">
                        {order.timestamp?.toDate?.()?.toLocaleString() || 'Date unknown'}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                        order.status === 'paid' ? 'bg-green-500/10 text-green-400 border border-green-500/20' :
                        order.status === 'pending' ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' :
                        'bg-surface-800 text-surface-400'
                      }`}>
                        {order.status?.toUpperCase() || 'UNKNOWN'}
                      </span>
                      <p className="text-lg font-bold text-primary-400">${(order.total || 0).toFixed(2)}</p>
                    </div>
                  </div>
                  <div className="px-5 py-4">
                    {order.items && order.items.length > 0 ? (
                      <ul className="space-y-2">
                        {order.items.map((item: any, i: number) => (
                          <li key={i} className="flex items-center justify-between text-sm">
                            <span className="text-surface-300">
                              <span className="text-surface-500 mr-2">×{item.quantity || 1}</span>
                              {item.name}
                            </span>
                            <span className="text-surface-400">${((item.price || 0) * (item.quantity || 1)).toFixed(2)}</span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-surface-600 text-sm italic">No item details available.</p>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {/* Quick Adjust Loyalty Points Modal */}
      {isAdjustPointsOpen && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 z-[120]">
          <div className="bg-surface-900 border border-surface-800 rounded-3xl p-6 w-full max-w-sm shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-surface-100 flex items-center gap-2 text-base">
                <Star className="w-5 h-5 text-amber-400 fill-amber-400" />
                Adjust Loyalty Points
              </h3>
              <button onClick={() => setIsAdjustPointsOpen(false)} className="text-surface-400 hover:text-white p-1">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 bg-surface-950 rounded-2xl border border-surface-800 text-center">
              <p className="text-xs text-surface-400 font-medium">Current Balance</p>
              <p className="text-3xl font-black text-amber-400 mt-1">{customer.loyaltyPoints || 0} pts</p>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setQuickPointsInput(prev => String(Math.max(0, (parseInt(prev || '0', 10) || 0) + 50)))}
                className="py-2 bg-surface-800 hover:bg-surface-700 text-amber-300 rounded-xl text-xs font-bold transition-colors border border-surface-700 cursor-pointer"
              >
                +50 pts
              </button>
              <button
                type="button"
                onClick={() => setQuickPointsInput(prev => String(Math.max(0, (parseInt(prev || '0', 10) || 0) + 100)))}
                className="py-2 bg-surface-800 hover:bg-surface-700 text-amber-300 rounded-xl text-xs font-bold transition-colors border border-surface-700 cursor-pointer"
              >
                +100 pts
              </button>
              <button
                type="button"
                onClick={() => setQuickPointsInput(prev => String(Math.max(0, (parseInt(prev || '0', 10) || 0) - 50)))}
                className="py-2 bg-surface-800 hover:bg-surface-700 text-surface-300 rounded-xl text-xs font-bold transition-colors border border-surface-700 cursor-pointer"
              >
                -50 pts
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-surface-300 mb-1.5">New Points Balance</label>
              <input
                type="number"
                min="0"
                value={quickPointsInput}
                onChange={e => setQuickPointsInput(e.target.value)}
                className="w-full bg-surface-950 border border-surface-700 rounded-xl px-4 py-2.5 text-surface-100 text-sm font-bold focus:outline-none focus:border-amber-500"
              />
            </div>

            <div className="flex gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setIsAdjustPointsOpen(false)}
                className="flex-1 py-2.5 bg-surface-800 hover:bg-surface-700 text-surface-300 font-semibold rounded-xl text-xs transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={savingPoints}
                onClick={handleSaveQuickPoints}
                className="flex-1 py-2.5 bg-amber-500 hover:bg-amber-400 text-surface-950 font-bold rounded-xl text-xs shadow-md disabled:opacity-50 transition-colors cursor-pointer"
              >
                {savingPoints ? 'Saving...' : 'Save Points'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: View / Print Invoice */}
      <InvoiceViewModal
        isOpen={Boolean(viewingInvoice)}
        onClose={() => setViewingInvoice(null)}
        invoice={viewingInvoice}
        onEdit={(inv) => {
          setViewingInvoice(null);
          onEditInvoice?.(inv);
        }}
      />
    </div>
  );
}
