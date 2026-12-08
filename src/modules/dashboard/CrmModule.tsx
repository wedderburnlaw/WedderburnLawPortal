import { CrmCustomerProfileView } from '../../views/dashboard/crm/CrmCustomerProfileView';
import React, { useState, useEffect } from 'react';
import {
  collection, query, onSnapshot, doc, setDoc, addDoc, updateDoc,
  serverTimestamp, deleteDoc, where, getDocs, orderBy, limit, arrayUnion
} from 'firebase/firestore';
import { db } from '../../utils/firebase';
import {
  Plus, Search, Edit2, Trash2, Mail, Phone, Tag, User, X,
  Star, ShoppingBag, MessageSquare, ArrowLeft, ChevronRight,
  Calendar, TrendingUp, Shield, ExternalLink, Clock, Building2,
  FileSpreadsheet, FileText, RefreshCw, CheckCircle2, UserCheck, AlertCircle, ArrowUpRight,
  Send, Sparkles, Check, SendHorizontal, Video, Music, Palette, Layers, Copy, MapPin, Scale, ArrowRight, Globe, Terminal,
  AlertTriangle, UserX, Server, Activity, Upload
} from 'lucide-react';
import { auth } from '../../utils/firebase';
import { useCustomers } from '../../hooks/useCustomers';
import { crmService } from '../../services/crmService';
import { executeMerge } from '../../utils/mergeCustomers';
import { InvoiceModal } from '../../components/modals/InvoiceModal';
import { siteConfig } from '../../siteConfig';
import { AddressAutocompleteInput } from '../../components/common/AddressAutocompleteInput';
import { useLocationContext } from '../../contexts/LocationContext';

import { Customer, Order } from '../../types';
import { loyaltyService } from '../../services/loyaltyService';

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

// ─── Main CRM Module ─────────────────────────────────────────────────────────
export function CrmModule() {
  const { customers } = useCustomers();
  const { activeLocationId } = useLocationContext();

  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'guests' | 'portal' | 'active' | 'leads' | 'chat_leads' | 'past'>('all');
  const [viewingCustomer, setViewingCustomer] = useState<Customer | null>(null);

  const [isCustomerModalOpen, setIsCustomerModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [isEmailModalOpen, setIsEmailModalOpen] = useState(false);
  const [emailData, setEmailData] = useState({ subject: '', body: '', isSending: false });
  const [emailCustomer, setEmailCustomer] = useState<Customer | null>(null);
  const [invoiceModalCustomer, setInvoiceModalCustomer] = useState<{ name: string; email: string; phone?: string } | null>(null);
  const [editingInvoice, setEditingInvoice] = useState<any | null>(null);
  const [isSyncingGuests, setIsSyncingGuests] = useState(false);
  const [isSyncingLeadEmails, setIsSyncingLeadEmails] = useState(false);
  const [emailSyncBanner, setEmailSyncBanner] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const extractDateInput = (val: any) => {
    if (!val) return new Date().toISOString().split('T')[0];
    try {
      if (typeof val.toDate === 'function') {
        return val.toDate().toISOString().split('T')[0];
      }
      if (val instanceof Date) {
        return val.toISOString().split('T')[0];
      }
      if (typeof val._seconds === 'number') {
        return new Date(val._seconds * 1000).toISOString().split('T')[0];
      }
      const d = new Date(val);
      if (!isNaN(d.getTime())) {
        return d.toISOString().split('T')[0];
      }
    } catch (e) {}
    return new Date().toISOString().split('T')[0];
  };

  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    company: '',
    title: '',
    address: '',
    city: '',
    state: '',
    zip: '',
    lifecycleStatus: 'active' as 'active' | 'lead' | 'past' | 'future',
    connectedDate: new Date().toISOString().split('T')[0],
    notes: '',
    customRequest: '',
    tags: '',
    loyaltyPoints: 0
  });

  const filteredCustomers = customers.filter(c => {
    if (filterType === 'guests' && c.authUid) {
      return false;
    }
    if (filterType === 'portal' && !c.authUid) {
      return false;
    }
    if (filterType === 'active') {
      const isActive = c.lifecycleStatus === 'active' || (!c.lifecycleStatus && (c.totalSpent || 0) > 0);
      if (!isActive) return false;
    }
    if (filterType === 'leads') {
      const isLead = c.lifecycleStatus === 'lead' || c.lifecycleStatus === 'future' || c.leadType === 'card_exchange' || c.isLead;
      if (!isLead) return false;
    }
    if (filterType === 'chat_leads') {
      const isChatLead =
        c.source?.toLowerCase().includes('chat') ||
        c.leadType === 'live_chat' ||
        Boolean(c.activeChatSessionId) ||
        Boolean(c.lastChatAt) ||
        c.tags?.some(t => t.toLowerCase().includes('chat'));
      if (!isChatLead) return false;
    }
    if (filterType === 'past') {
      if (c.lifecycleStatus !== 'past') return false;
    }

    const searchLower = searchQuery.toLowerCase();
    const fullName = `${c.firstName} ${c.lastName}`.toLowerCase();
    return fullName.includes(searchLower) ||
      (c.company && c.company.toLowerCase().includes(searchLower)) ||
      (c.title && c.title.toLowerCase().includes(searchLower)) ||
      c.email?.toLowerCase().includes(searchLower) ||
      c.phone?.includes(searchLower) ||
      c.tags?.some(t => t.toLowerCase().includes(searchLower)) ||
      c.leadType?.toLowerCase().includes(searchLower) ||
      c.source?.toLowerCase().includes(searchLower);
  });

  const openAddModal = () => {
    setEditingCustomer(null);
    setFormData({
      firstName: '',
      lastName: '',
      email: '',
      phone: '',
      company: '',
      title: '',
      address: '',
      city: '',
      state: '',
      zip: '',
      lifecycleStatus: 'lead',
      connectedDate: new Date().toISOString().split('T')[0],
      notes: '',
      customRequest: '',
      tags: '',
      loyaltyPoints: 0
    } as any);
    setIsCustomerModalOpen(true);
  };

  const openEditModal = (customer: Customer) => {
    setEditingCustomer(customer);
    setFormData({
      firstName: customer.firstName,
      lastName: customer.lastName,
      email: customer.email || '',
      phone: customer.phone || '',
      company: customer.company || '',
      title: customer.title || '',
      address: (customer as any).address || '',
      city: (customer as any).city || '',
      state: (customer as any).state || '',
      zip: (customer as any).zip || '',
      lifecycleStatus: customer.lifecycleStatus || (customer.isLead ? 'lead' : (customer.totalSpent || 0) > 0 ? 'active' : 'lead'),
      connectedDate: extractDateInput(customer.connectedAt || customer.createdAt),
      notes: customer.notes || '',
      customRequest: (customer as any).customRequest || (customer as any).request || '',
      tags: customer.tags ? Array.from(new Set(customer.tags)).join(', ') : '',
      loyaltyPoints: customer.loyaltyPoints || 0
    } as any);
    setIsCustomerModalOpen(true);
    setViewingCustomer(null);
  };

  const handleDelete = async (id: string, name: string) => {
    if (window.confirm(`Are you sure you want to delete ${name}? This cannot be undone.`)) {
      try {
        await crmService.deleteCustomer(id);
        if (viewingCustomer?.id === id) setViewingCustomer(null);
      } catch (error) {
        console.error('Error deleting customer: ', error);
        alert('Failed to delete customer.');
      }
    }
  };

  const handleSaveCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.firstName) { alert('First name is required.'); return; }

    const tagsArray = Array.from(new Set(formData.tags.split(',').map(t => t.trim()).filter(t => t.length > 0)));
    
    // Parse manual connection date
    let connectedTimestamp = new Date();
    if (formData.connectedDate) {
      const parts = formData.connectedDate.split('-');
      if (parts.length === 3) {
        connectedTimestamp = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10), 12, 0, 0);
      }
    }

    const customerData: any = {
      firstName: formData.firstName.trim(),
      lastName: formData.lastName.trim(),
      email: formData.email.trim().toLowerCase(),
      phone: formData.phone.trim(),
      company: formData.company.trim(),
      title: (formData.title || '').trim(),
      address: formData.address.trim(),
      city: formData.city.trim(),
      state: formData.state.trim(),
      zip: formData.zip.trim(),
      lifecycleStatus: formData.lifecycleStatus,
      notes: formData.notes.trim(),
      request: ((formData as any).customRequest || '').trim(),
      customRequest: ((formData as any).customRequest || '').trim(),
      tags: tagsArray,
      loyaltyPoints: Math.max(0, parseInt(String(formData.loyaltyPoints || 0), 10) || 0),
      connectedAt: connectedTimestamp,
      updatedAt: serverTimestamp()
    };

    try {
      if (editingCustomer) {
        await crmService.updateCustomer(editingCustomer.id, customerData);
        if (viewingCustomer && viewingCustomer.id === editingCustomer.id) {
          setViewingCustomer(prev => prev ? ({ ...prev, ...customerData }) : null);
        }
      } else {
        await crmService.createCustomer({
          ...customerData,
          totalSpent: 0,
          isGuest: true,
          authUid: null,
          createdAt: connectedTimestamp
        });
      }

      setIsCustomerModalOpen(false);
    } catch (error) {
      console.error('Error saving customer: ', error);
      alert('Failed to save customer.');
    }
  };

  const handleSyncPastGuests = async () => {
    setIsSyncingGuests(true);
    try {
      const invSnap = await getDocs(collection(db, 'invoices'));
      const ordSnap = await getDocs(collection(db, 'pos_orders'));

      const existingEmails = new Set(
        customers.map(c => (c.email || '').toLowerCase().trim()).filter(Boolean)
      );

      const newGuestsMap = new Map<string, any>();

      invSnap.forEach(d => {
        const inv = d.data();
        const email = (inv.clientEmail || '').toLowerCase().trim();
        if (email && !existingEmails.has(email) && !newGuestsMap.has(email)) {
          const parts = (inv.clientName || 'Invoiced Guest').trim().split(' ');
          newGuestsMap.set(email, {
            id: email,
            firstName: parts[0] || 'Guest',
            lastName: parts.slice(1).join(' ') || '',
            email,
            phone: inv.clientPhone || '',
            totalSpent: inv.paidAmount || 0,
            loyaltyPoints: 0,
            authUid: null,
            isGuest: true,
            lifecycleStatus: inv.type === 'estimate' ? 'lead' : 'active',
            tags: ['Invoiced Guest'],
            notes: `Auto-synced from invoice ${inv.invoiceNumber || d.id}`,
            createdAt: inv.createdAt || serverTimestamp(),
            lastPurchaseDate: inv.createdAt || serverTimestamp()
          });
        }
      });

      ordSnap.forEach(d => {
        const ord = d.data();
        const email = (ord.customerEmail || '').toLowerCase().trim();
        if (email && !existingEmails.has(email)) {
          if (!newGuestsMap.has(email)) {
            const parts = (ord.customerName || 'Store Buyer').trim().split(' ');
            newGuestsMap.set(email, {
              id: email,
              firstName: parts[0] || 'Guest',
              lastName: parts.slice(1).join(' ') || '',
              email,
              phone: ord.customerPhone || '',
              totalSpent: ord.total || 0,
              loyaltyPoints: Math.floor(ord.total || 0),
              authUid: null,
              isGuest: true,
              lifecycleStatus: 'active',
              tags: ['Sales Guest'],
              notes: `Auto-synced from sales order #${d.id.slice(0, 8)}`,
              createdAt: ord.timestamp || serverTimestamp(),
              lastPurchaseDate: ord.timestamp || serverTimestamp()
            });
          } else {
            const existing = newGuestsMap.get(email);
            existing.totalSpent = (existing.totalSpent || 0) + (ord.total || 0);
          }
        }
      });

      const toAdd = Array.from(newGuestsMap.values());
      for (const guest of toAdd) {
        await setDoc(doc(db, 'pos_customers', guest.id), guest, { merge: true });
      }

      // Automatically execute deduplication and merge to clean up any orphaned records
      const mergeStats = await executeMerge().catch(() => ({ mergedCount: 0, deletedCount: 0 }));

      if (toAdd.length === 0 && (!mergeStats || mergeStats.deletedCount === 0)) {
        alert('All client records are already synchronized and completely deduplicated!');
      } else {
        alert(`CRM Sync Complete: ${toAdd.length} guest(s) imported, ${mergeStats?.deletedCount || 0} duplicate record(s) merged.`);
      }
    } catch (err: any) {
      console.error(err);
      alert('Error syncing past customers: ' + err.message);
    } finally {
      setIsSyncingGuests(false);
    }
  };

  const handleSyncLeadEmails = async () => {
    setIsSyncingLeadEmails(true);
    setEmailSyncBanner(null);
    try {
      const res = await fetch('/api/router?path=email-sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'sync_inbox', limit: 25 })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to sync inbox emails');
      }
      const count = data.syncedCount ?? data.synced ?? 0;
      const matched = data.matchedCount ?? 0;
      setEmailSyncBanner({
        message: count > 0 
          ? `Synced ${count} lead email(s) from inbox (${matched} matched to CRM clients/leads).`
          : 'Inbox checked: No new unrecorded emails found.',
        type: 'success'
      });
      setTimeout(() => setEmailSyncBanner(null), 6000);
    } catch (err: any) {
      console.error('Email sync error:', err);
      setEmailSyncBanner({
        message: `Email sync error: ${err.message || 'Check email configuration.'}`,
        type: 'error'
      });
      setTimeout(() => setEmailSyncBanner(null), 7000);
    } finally {
      setIsSyncingLeadEmails(false);
    }
  };

  const handleOpenEmail = (c: Customer) => {
    setEmailCustomer(c);
    setEmailData({ subject: '', body: '', isSending: false });
    setIsEmailModalOpen(true);
  };

  const handleSendEmailAPI = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailCustomer?.email) return;

    setEmailData(prev => ({ ...prev, isSending: true }));
    try {
      const res = await fetch('/api/crm-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clientEmail: emailCustomer.email,
          subject: emailData.subject,
          html: emailData.body.replace(/\n/g, '<br/>')
        })
      });
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      alert('Email sent successfully!');
      setIsEmailModalOpen(false);
    } catch (err: any) {
      console.error(err);
      alert('Failed to send email: ' + err.message);
    } finally {
      setEmailData(prev => ({ ...prev, isSending: false }));
    }
  };

  const handleCreateInvoice = (c: Customer) => {
    setEditingInvoice(null);
    setInvoiceModalCustomer({
      name: `${c.firstName || ''} ${c.lastName || ''}`.trim(),
      email: c.email || '',
      phone: c.phone || ''
    });
  };

  const handleEditInvoice = (inv: any) => {
    setInvoiceModalCustomer(null);
    setEditingInvoice(inv);
  };

  const handleSendInvoice = async (inv: any) => {
    try {
      const link = `${window.location.origin}/checkout?invoice=${inv.invoiceNumber}`;
      const response = await fetch('/api/invoice-send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          invoiceId: inv.invoiceNumber,
          clientName: inv.clientName,
          clientEmail: inv.clientEmail,
          clientPhone: inv.clientPhone,
          amount: (inv.totalAmount || (inv.subtotal + (inv.tax || 0))).toFixed(2),
          dueDate: inv.dueDate,
          notes: inv.notes,
          type: inv.type,
          items: inv.items,
          checkoutUrl: link
        })
      });

      if (!response.ok) {
        throw new Error('Failed to send invoice via API');
      }

      await updateDoc(doc(db, 'invoices', inv.id), {
        status: 'sent',
        sentAt: serverTimestamp(),
        lastSentAt: serverTimestamp(),
        history: arrayUnion({
          action: 'sent',
          timestamp: new Date().toISOString(),
          recipient: inv.clientEmail,
          channel: 'email',
          notes: `Sent official invoice/estimate to ${inv.clientEmail}`
        })
      });

      alert(`Official ${inv.type || 'invoice'} sent successfully to ${inv.clientEmail}!`);
    } catch (err: any) {
      console.error(err);
      alert(`Failed to send invoice: ${err.message || 'Unknown error'}`);
    }
  };

  const handleConvertEstimate = async (inv: any) => {
    try {
      await updateDoc(doc(db, 'invoices', inv.id), {
        type: 'invoice',
        status: 'draft',
        invoiceNumber: inv.invoiceNumber.replace('EST-', 'INV-')
      });
    } catch (err: any) {
      console.error(err);
      alert(`Failed to convert estimate: ${err.message || 'Unknown error'}`);
    }
  };

  const handleDeleteInvoice = async (id: string, num: string) => {
    if (window.confirm(`Are you sure you want to delete invoice ${num}? This cannot be undone.`)) {
      try {
        await deleteDoc(doc(db, 'invoices', id));
      } catch (err: any) {
        console.error(err);
        alert(`Failed to delete invoice: ${err.message || 'Unknown error'}`);
      }
    }
  };

  // Follow-Up State & Modal Controls
  const [followUpSendingId, setFollowUpSendingId] = useState<string | null>(null);
  const [followUpFeedback, setFollowUpFeedback] = useState<{ text: string; type: 'success' | 'error' } | null>(null);
  const [followUpModalCustomer, setFollowUpModalCustomer] = useState<Customer | null>(null);
  const [followUpChannel, setFollowUpChannel] = useState<'sms' | 'email' | 'both'>('email');
  const [followUpPreset, setFollowUpPreset] = useState<string>('welcome');
  const [selectedFollowUpServices, setSelectedFollowUpServices] = useState<string[]>(availableServiceCategories.map(c => c.id));
  const [includeFollowUpMeeting, setIncludeFollowUpMeeting] = useState<boolean>(false);
  const [includeFollowUpVideo, setIncludeFollowUpVideo] = useState<boolean>(false);
  const [customFollowUpNote, setCustomFollowUpNote] = useState<string>('');
  const [followUpPreviewMode, setFollowUpPreviewMode] = useState<'edit' | 'preview'>('edit');
  const [customPresets, setCustomPresets] = useState<Array<{ id: string, name: string, note: string }>>(() => {
    try {
      const saved = localStorage.getItem('bcos_crm_custom_presets');
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      return [];
    }
  });
  const [isSavingPreset, setIsSavingPreset] = useState(false);
  const [newPresetName, setNewPresetName] = useState('');

  // Section Navigation: CRM Clients vs Outbound Leads & Cold Calling
  const [crmSection, setCrmSection] = useState<'crm' | 'cold_calling'>('crm');

  // Cold Calling / Outbound Leads State
  const [coldLeads, setColdLeads] = useState<ColdLead[]>([]);
  const [loadingColdLeads, setLoadingColdLeads] = useState(true);
  const [coldCallingFilter, setColdCallingFilter] = useState<string>('all');
  const [coldCallingSearch, setColdCallingSearch] = useState('');
  const [isAddLeadModalOpen, setIsAddLeadModalOpen] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [editingLead, setEditingLead] = useState<ColdLead | null>(null);
  const [leadFormData, setLeadFormData] = useState({
    name: '',
    company: '',
    title: '',
    phone: '',
    email: '',
    source: 'Outbound Cold Call',
    status: 'not_called' as ColdLead['status'],
    notes: '',
    customRequest: ''
  });
  const [importText, setImportText] = useState('');
  const [isImporting, setIsImporting] = useState(false);

  useEffect(() => {
    let unsubscribe: () => void = () => {};
    try {
      const q = query(collection(db, 'pos_leads'), orderBy('createdAt', 'desc'));
      unsubscribe = onSnapshot(q, (snapshot) => {
        const leads: ColdLead[] = [];
        snapshot.forEach((doc) => {
          leads.push({ id: doc.id, ...doc.data() } as ColdLead);
        });
        setColdLeads(leads);
        setLoadingColdLeads(false);
      }, (err) => {
        console.warn('pos_leads ordered query fallback to unordered:', err);
        const fallbackQ = query(collection(db, 'pos_leads'));
        unsubscribe = onSnapshot(fallbackQ, (snapshot) => {
          const leads: ColdLead[] = [];
          snapshot.forEach((doc) => {
            leads.push({ id: doc.id, ...doc.data() } as ColdLead);
          });
          setColdLeads(leads);
          setLoadingColdLeads(false);
        });
      });
    } catch (e) {
      console.error('Error setting up pos_leads listener:', e);
      setLoadingColdLeads(false);
    }
    return () => unsubscribe();
  }, []);

  const openAddLeadModal = () => {
    setEditingLead(null);
    setLeadFormData({
      name: '',
      company: '',
      title: '',
      phone: '',
      email: '',
      source: 'Outbound Cold Call',
      status: 'not_called',
      notes: '',
      customRequest: ''
    });
    setIsAddLeadModalOpen(true);
  };

  const openEditLeadModal = (lead: ColdLead) => {
    setEditingLead(lead);
    setLeadFormData({
      name: lead.name || '',
      company: lead.company || '',
      title: lead.title || '',
      phone: lead.phone || '',
      email: lead.email || '',
      source: lead.source || 'Outbound Cold Call',
      status: lead.status || 'not_called',
      notes: lead.notes || '',
      customRequest: lead.customRequest || ''
    });
    setIsAddLeadModalOpen(true);
  };

  const handleSaveLead = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!leadFormData.name.trim() && !leadFormData.phone.trim() && !leadFormData.company.trim()) {
      alert('Please provide at least a Name, Phone, or Company.');
      return;
    }

    try {
      if (editingLead) {
        await updateDoc(doc(db, 'pos_leads', editingLead.id), {
          name: leadFormData.name.trim(),
          company: leadFormData.company.trim(),
          title: leadFormData.title.trim(),
          phone: leadFormData.phone.trim(),
          email: leadFormData.email.trim(),
          source: leadFormData.source.trim(),
          status: leadFormData.status,
          notes: leadFormData.notes.trim(),
          customRequest: leadFormData.customRequest.trim(),
          updatedAt: serverTimestamp()
        });
        setFollowUpFeedback({ text: `Lead "${leadFormData.name || 'Lead'}" updated successfully.`, type: 'success' });
      } else {
        await addDoc(collection(db, 'pos_leads'), {
          name: leadFormData.name.trim(),
          company: leadFormData.company.trim(),
          title: leadFormData.title.trim(),
          phone: leadFormData.phone.trim(),
          email: leadFormData.email.trim(),
          source: leadFormData.source.trim() || 'Outbound Cold Call',
          status: leadFormData.status || 'not_called',
          notes: leadFormData.notes.trim(),
          customRequest: leadFormData.customRequest.trim(),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
        setFollowUpFeedback({ text: `Lead "${leadFormData.name || 'New Lead'}" added to calling list.`, type: 'success' });
      }
      setIsAddLeadModalOpen(false);
      setEditingLead(null);
    } catch (err: any) {
      console.error('Error saving lead:', err);
      alert('Failed to save lead: ' + err.message);
    }
  };

  const handleUpdateLeadStatus = async (leadId: string, status: ColdLead['status']) => {
    try {
      await updateDoc(doc(db, 'pos_leads', leadId), {
        status,
        lastContactedAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
    } catch (err: any) {
      console.error('Error updating status:', err);
      alert('Failed to update status: ' + err.message);
    }
  };

  const handleDeleteColdLead = async (id: string, name: string) => {
    if (window.confirm(`Delete lead "${name || 'Unnamed'}" from cold calling list?`)) {
      try {
        await deleteDoc(doc(db, 'pos_leads', id));
        setFollowUpFeedback({ text: `Lead deleted successfully.`, type: 'success' });
      } catch (err: any) {
        console.error('Error deleting lead:', err);
        alert('Failed to delete lead: ' + err.message);
      }
    }
  };

  const handleConvertLeadToCustomer = async (lead: ColdLead) => {
    if (!window.confirm(`Promote "${lead.name || lead.company || 'this lead'}" to your official CRM Clients database?`)) return;

    try {
      const nameParts = (lead.name || 'Outbound Lead').trim().split(/\s+/);
      const firstName = nameParts[0] || 'Outbound';
      const lastName = nameParts.slice(1).join(' ') || '';

      const newCustomerData = {
        firstName,
        lastName,
        email: lead.email || '',
        phone: lead.phone || '',
        company: lead.company || '',
        title: lead.title || '',
        notes: lead.notes ? `[Promoted from Cold Calling]: ${lead.notes}` : '[Promoted from Cold Calling list]',
        customRequest: lead.customRequest || '',
        tags: ['Outbound Lead', 'Cold Calling Promoted'],
        lifecycleStatus: 'lead',
        isLead: true,
        source: lead.source || 'Cold Calling',
        connectedAt: serverTimestamp(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      };

      await addDoc(collection(db, 'pos_customers'), newCustomerData);
      await deleteDoc(doc(db, 'pos_leads', lead.id));

      setFollowUpFeedback({
        text: `✓ Successfully promoted "${lead.name || firstName}" to an official CRM Client!`,
        type: 'success'
      });
    } catch (err: any) {
      console.error('Error promoting lead:', err);
      alert('Failed to convert lead to customer: ' + err.message);
    }
  };

  const handleBatchImportLeads = async () => {
    if (!importText.trim()) return;
    setIsImporting(true);

    try {
      const lines = importText.split('\n').map(l => l.trim()).filter(l => l.length > 0);
      let count = 0;
      const startIndex = lines[0]?.toLowerCase().includes('name') && (lines[0]?.includes(',') || lines[0]?.includes('\t')) ? 1 : 0;

      for (let i = startIndex; i < lines.length; i++) {
        const line = lines[i];
        const delimiter = line.includes('\t') ? '\t' : (line.includes(',') ? ',' : ';');
        const parts = line.split(delimiter).map(p => p.trim().replace(/^["']|["']$/g, ''));
        if (parts.length === 0 || !parts.some(p => p.length > 0)) continue;

        let name = parts[0] || '';
        let phone = '';
        let email = '';
        let company = '';
        let notes = '';

        for (let j = 1; j < parts.length; j++) {
          const val = parts[j];
          if (val.includes('@') && !email) {
            email = val;
          } else if (/[\d\-()+]{7,}/.test(val) && !phone) {
            phone = val;
          } else if (!company) {
            company = val;
          } else {
            notes = notes ? `${notes} | ${val}` : val;
          }
        }

        if (!name && !phone && !company) continue;

        await addDoc(collection(db, 'pos_leads'), {
          name: name || 'Prospective Lead',
          phone,
          email,
          company,
          source: 'CSV Batch Import',
          status: 'not_called',
          notes,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
        count++;
      }

      setFollowUpFeedback({
        text: `✓ Successfully imported ${count} outbound leads into your cold calling pipeline!`,
        type: 'success'
      });
      setImportText('');
      setIsImportModalOpen(false);
    } catch (err: any) {
      console.error('Import error:', err);
      alert('Failed to import leads: ' + err.message);
    } finally {
      setIsImporting(false);
    }
  };


  const applyPresetText = (presetKey: string) => {
    setFollowUpPreset(presetKey);
    if (presetKey === 'welcome') {
      setCustomFollowUpNote("Hi {{firstName}}, thanks for connecting with {{businessName}}! We'd love to help you with your upcoming projects. You can explore our solutions or schedule a meeting here: {{bookingLink}}");
      setSelectedFollowUpServices(availableServiceCategories.map(cat => cat.id));
      setIncludeFollowUpMeeting(true);
      setIncludeFollowUpVideo(false);
    } else if (presetKey === 'account_cta') {
      setSelectedFollowUpServices([]);
      setIncludeFollowUpMeeting(false);
      setIncludeFollowUpVideo(false);
      setCustomFollowUpNote("Hi {{firstName}},\n\nThank you for connecting with us on {{connectedDate}}! To view invoices, track project milestones, and unlock exclusive VIP pricing and member perks (Points: {{loyaltyPoints}}), having an active client portal account is required for future patronage.\n\nPlease activate your free client account in just seconds here:\n{{activationLink}}\n\nWarm regards,\n{{businessName}}");
    } else if (presetKey === 'booking') {
      setSelectedFollowUpServices([]);
      setIncludeFollowUpMeeting(true);
      setIncludeFollowUpVideo(false);
      setCustomFollowUpNote("Hi {{firstName}}, this is {{businessName}} following up on your consultation. When you have a moment, reserve your preferred time on our calendar here: {{bookingLink}}");
    } else if (presetKey === 'review') {
      setSelectedFollowUpServices([]);
      setIncludeFollowUpMeeting(false);
      setIncludeFollowUpVideo(false);
      setCustomFollowUpNote("Hi {{firstName}}, thank you for partnering with {{businessName}}! We hope you had a fantastic experience. If you have a minute, we'd love to hear your feedback and review.");
    } else if (presetKey === 'quote') {
      setSelectedFollowUpServices(availableServiceCategories.map(cat => cat.id));
      setIncludeFollowUpMeeting(false);
      setIncludeFollowUpVideo(false);
      setCustomFollowUpNote("Hi {{firstName}}, here are the custom details and services we prepared for {{company}}. Let us know if you have any questions or need revisions!");
    } else if (presetKey === 'video') {
      setSelectedFollowUpServices([]);
      setIncludeFollowUpMeeting(false);
      setIncludeFollowUpVideo(true);
      setCustomFollowUpNote("Hi {{firstName}}, you're invited to join our secure live video room consultation with {{businessName}}.");
    } else if (presetKey === 'holiday') {
      setSelectedFollowUpServices([]);
      setIncludeFollowUpMeeting(false);
      setIncludeFollowUpVideo(false);
      setCustomFollowUpNote("Hi {{firstName}},\n\nWishing you and your loved ones a wonderful holiday season from everyone at {{businessName}}! We are deeply grateful for your collaboration and partnership, and we look forward to achieving great things together in the coming year.\n\nWarmest wishes,\n{{businessName}}");
    } else {
      const foundCustom = customPresets.find(p => p.id === presetKey);
      if (foundCustom) {
        setCustomFollowUpNote(foundCustom.note);
      }
    }
  };

  const openFollowUpModal = (c: Customer, preset?: string) => {
    setFollowUpModalCustomer(c);
    setFollowUpFeedback(null);
    setFollowUpPreviewMode('edit');
    setIsSavingPreset(false);
    setNewPresetName('');

    // Channel selection logic:
    // Do NOT default to SMS. If customer only has 1 method, select it; if both, allow user choice with email as default.
    if (c.phone && !c.email) {
      setFollowUpChannel('sms');
    } else if (!c.phone && c.email) {
      setFollowUpChannel('email');
    } else {
      setFollowUpChannel('email');
    }

    applyPresetText(preset || 'welcome');
  };

  const handleSaveCurrentAsPreset = () => {
    const trimmed = newPresetName.trim();
    if (!trimmed || !customFollowUpNote.trim()) {
      alert('Please enter a preset name and custom message content.');
      return;
    }
    const newPreset = {
      id: `preset_${Date.now()}`,
      name: trimmed,
      note: customFollowUpNote
    };
    const updated = [...customPresets, newPreset];
    setCustomPresets(updated);
    try {
      localStorage.setItem('bcos_crm_custom_presets', JSON.stringify(updated));
    } catch (e) {}
    setFollowUpPreset(newPreset.id);
    setIsSavingPreset(false);
    setNewPresetName('');
    alert(`Preset "${trimmed}" saved with dynamic variables!`);
  };

  const handleDeleteCustomPreset = (presetId: string) => {
    const updated = customPresets.filter(p => p.id !== presetId);
    setCustomPresets(updated);
    try {
      localStorage.setItem('bcos_crm_custom_presets', JSON.stringify(updated));
    } catch (e) {}
    applyPresetText('welcome');
  };

  const handleExecuteFollowUp = async () => {
    if (!followUpModalCustomer) return;
    const customer = followUpModalCustomer;
    const custId = customer.id;
    const recipientName = customer.firstName ? `${customer.firstName}` : 'there';
    const siteUrl = window.location.origin;

    const bookingLink = `${siteUrl}/booking`;

    let videoRoomSlug = '';
    let videoRoomTitle = 'Direct Video Consultation';

    if (includeFollowUpVideo) {
      try {
        const roomsSnap = await getDocs(query(collection(db, 'video_rooms'), orderBy('createdAt', 'desc'), limit(10)));
        const openRoom = roomsSnap.docs.map(d => ({ id: d.id, ...d.data() })).find((r: any) => r.status === 'open');
        if (openRoom) {
          videoRoomSlug = openRoom.id;
          videoRoomTitle = (openRoom as any).title || 'Live Video Consultation';
        }
      } catch (e) {
        console.warn('Could not query video_rooms:', e);
      }

      if (!videoRoomSlug) {
        alert('No open Video Room is currently active. Please create or open a consultation room in the Video Rooms module first.');
        return;
      }
    }

    const videoCallLink = `${siteUrl}/call/${videoRoomSlug}?title=${encodeURIComponent(videoRoomTitle)}`;
    const isAccountCta = followUpPreset === 'account_cta';
    const activationLink = `${siteUrl}/portal/login?email=${encodeURIComponent(customer.email || '')}&register=true`;

    const selectedCats = availableServiceCategories.filter(c => selectedFollowUpServices.includes(c.id));
    const servicesCount = selectedCats.length;

    let emailSubject = '';
    if (isAccountCta) {
      emailSubject = `Activate Your Client Account — ${siteConfig.name}`;
    } else if (servicesCount === 1) {
      emailSubject = `${selectedCats[0].title} — ${siteConfig.name}`;
    } else if (servicesCount > 1) {
      emailSubject = `Services & Solutions Showcase — ${siteConfig.name}`;
    } else if (includeFollowUpMeeting) {
      emailSubject = `Schedule a Consultation with ${siteConfig.name}`;
    } else if (includeFollowUpVideo) {
      emailSubject = `Live Video Consultation Invitation — ${videoRoomTitle}`;
    } else {
      emailSubject = `Follow-Up from ${siteConfig.name}`;
    }

    // Build SMS body with dynamic tag resolution
    let smsLinksParts: string[] = [];
    selectedCats.forEach(c => {
      const fullLink = c.link.startsWith('http') ? c.link : `${siteUrl}${c.link}`;
      smsLinksParts.push(`📌 ${c.title}: ${fullLink}`);
    });
    if (includeFollowUpMeeting) smsLinksParts.push(`📅 Book Meeting: ${bookingLink}`);
    if (includeFollowUpVideo) smsLinksParts.push(`📹 Video Room: ${videoCallLink}`);

    const resolvedNote = resolveCrmTags(customFollowUpNote, customer).trim();

    let messageBody = '';
    if (isAccountCta) {
      messageBody = resolvedNote || `Hi ${recipientName}, thanks for connecting with ${siteConfig.name}! To view invoices, track project milestones, and unlock VIP perks, having an active account is required for future patronage. Activate here:\n${activationLink}`;
    } else {
      messageBody = resolvedNote ? resolvedNote : `Hi ${recipientName}, thanks for connecting with ${siteConfig.name}!`;
      if (smsLinksParts.length > 0) {
        messageBody += `\n${smsLinksParts.join('\n')}`;
      }
    }

    // Build Email HTML with rich blocks
    let serviceBlocksHtml = '';
    selectedCats.forEach(c => {
      const fullLink = c.link.startsWith('http') ? c.link : `${siteUrl}${c.link}`;
      serviceBlocksHtml += `
        <div style="background-color: #18181b; border: 1px solid #27272a; border-radius: 12px; padding: 18px; margin-bottom: 16px;">
          <h3 style="color: #f59e0b; margin: 0 0 6px 0; font-size: 16px;">${c.title}</h3>
          ${c.description ? `<p style="color: #d4d4d8; font-size: 13px; margin: 0 0 12px 0; line-height: 1.5;">${c.description}</p>` : ''}
          <a href="${fullLink}" style="display: inline-block; background-color: #f59e0b; color: #09090b; text-decoration: none; font-weight: bold; font-size: 13px; padding: 10px 18px; border-radius: 8px;">
            Explore ${c.title} →
          </a>
        </div>
      `;
    });

    if (includeFollowUpMeeting) {
      serviceBlocksHtml += `
        <div style="background-color: #18181b; border: 1px solid #10b981/40; border-radius: 12px; padding: 18px; margin-bottom: 16px;">
          <h3 style="color: #34d399; margin: 0 0 6px 0; font-size: 16px;">📅 Schedule a 1-on-1 Consultation</h3>
          <p style="color: #d4d4d8; font-size: 13px; margin: 0 0 12px 0; line-height: 1.5;">
            Pick a dedicated time on our calendar that fits your schedule to discuss your project or review customized solutions.
          </p>
          <a href="${bookingLink}" style="display: inline-block; background-color: #10b981; color: #09090b; text-decoration: none; font-weight: bold; font-size: 13px; padding: 10px 18px; border-radius: 8px;">
            Open Live Calendar & Book Meeting →
          </a>
        </div>
      `;
    }

    if (includeFollowUpVideo) {
      serviceBlocksHtml += `
        <div style="background-color: #18181b; border: 1px solid #f59e0b/40; border-radius: 12px; padding: 18px; margin-bottom: 16px;">
          <h3 style="color: #fbbf24; margin: 0 0 6px 0; font-size: 16px;">📹 Live Video Consultation Room: ${videoRoomTitle}</h3>
          <p style="color: #d4d4d8; font-size: 13px; margin: 0 0 12px 0; line-height: 1.5;">
            Enter an encrypted live conference room directly from your browser. No apps or sign-ups required.
          </p>
          <a href="${videoCallLink}" style="display: inline-block; background-color: #f59e0b; color: #09090b; text-decoration: none; font-weight: bold; font-size: 13px; padding: 10px 18px; border-radius: 8px;">
            Enter Video Consultation Room →
          </a>
        </div>
      `;
    }

    const emailHtml = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; background-color: #09090b; color: #f4f4f5; border-radius: 16px; border: 1px solid #27272a;">
        <div style="text-align: center; margin-bottom: 24px;">
          <span style="display: inline-block; padding: 6px 14px; background-color: rgba(245, 158, 11, 0.1); border: 1px solid rgba(245, 158, 11, 0.3); border-radius: 9999px; color: #f59e0b; font-size: 12px; font-weight: bold;">
            ${siteConfig.name}
          </span>
          <h2 style="color: #f4f4f5; font-size: 22px; margin: 12px 0 4px 0;">
            ${isAccountCta ? 'Client Portal Account Activation' : 'Solutions & Services Portfolio'}
          </h2>
          <p style="color: #a1a1aa; font-size: 13px; margin: 0;">${siteConfig.address?.full || 'Direct Client Portal'}</p>
        </div>

        <p style="font-size: 15px; color: #e4e4e7; line-height: 1.6;">
          Hi <strong>${recipientName}</strong>,
        </p>

        ${resolvedNote ? `
          <div style="background-color: rgba(245, 158, 11, 0.08); border-left: 3px solid #f59e0b; padding: 12px 16px; margin: 16px 0; border-radius: 6px; font-size: 14px; color: #fef3c7; line-height: 1.6;">
            ${resolvedNote.replace(/\n/g, '<br/>')}
          </div>
        ` : `
          <p style="font-size: 15px; color: #e4e4e7; line-height: 1.6;">
            Thanks for connecting with ${siteConfig.name}. Below you will find direct interactive links to the services and capabilities we provide:
          </p>
        `}

        ${isAccountCta ? `
          <div style="background-color: #18181b; border: 1px solid rgba(245, 158, 11, 0.4); border-radius: 14px; padding: 24px; margin: 20px 0; text-align: center;">
            <span style="display: inline-block; padding: 4px 12px; background-color: rgba(245, 158, 11, 0.15); border: 1px solid rgba(245, 158, 11, 0.35); border-radius: 9999px; color: #f59e0b; font-size: 11px; font-weight: bold; text-transform: uppercase; letter-spacing: 0.5px;">
              Client Account Activation Required
            </span>
            <h3 style="color: #ffffff; font-size: 18px; margin: 14px 0 8px 0;">Why an Account is Needed for Future Patronage</h3>
            <p style="color: #d4d4d8; font-size: 13px; margin: 0 0 16px 0; line-height: 1.5; text-align: left;">
              To ensure seamless collaboration on your upcoming projects, having an active account enables you to:
            </p>
            <ul style="color: #a1a1aa; font-size: 13px; text-align: left; margin: 0 0 22px 0; padding-left: 20px; line-height: 1.8;">
              <li><strong style="color: #f4f4f5;">Digital Estimates & Invoices:</strong> View, review, and pay project invoices with 1 click.</li>
              <li><strong style="color: #f4f4f5;">Order & Delivery Tracking:</strong> Real-time status for physical goods and on-site visits.</li>
              <li><strong style="color: #f4f4f5;">VIP Perks & Member Pricing:</strong> Access exclusive masterclasses, digital media drops, and discounted rates.</li>
            </ul>
            <a href="${activationLink}" style="display: inline-block; background-color: #f59e0b; color: #09090b; text-decoration: none; font-weight: bold; font-size: 14px; padding: 13px 28px; border-radius: 10px; box-shadow: 0 4px 12px rgba(245, 158, 11, 0.25);">
              Activate Your Free Client Account Now →
            </a>
          </div>
        ` : `
          <div style="margin: 24px 0;">
            ${serviceBlocksHtml}
          </div>
        `}

        <div style="margin-top: 28px; padding-top: 16px; border-top: 1px solid #27272a; font-size: 12px; color: #71717a; text-align: center; line-height: 1.5;">
          ${siteConfig.legalName || siteConfig.name} • ${siteConfig.address?.city || ''}, ${siteConfig.address?.state || ''}<br />
          Contact: ${siteConfig.phone} • ${siteConfig.email}
        </div>
      </div>
    `;

    setFollowUpSendingId(custId);
    setFollowUpFeedback(null);

    try {
      const channel = followUpChannel;

      // 1. Dispatch SMS if channel includes SMS
      if (channel === 'sms' || channel === 'both') {
        if (!customer.phone) {
          throw new Error('Customer has no mobile phone number on file.');
        }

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
          body: JSON.stringify({ phone: customer.phone, message: messageBody })
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok && !data.success && !data.message) {
          throw new Error(data.error || 'Failed to dispatch SMS');
        }

        // Log outbound message to customer's SMS timeline
        await addDoc(collection(db, 'pos_customers', custId, 'sms_messages'), {
          direction: 'outbound',
          sender: 'Staff (Follow-Up)',
          to: customer.phone,
          message: messageBody,
          createdAt: serverTimestamp()
        }).catch(() => {});
      }

      // 2. Dispatch Email if channel includes Email
      if (channel === 'email' || channel === 'both') {
        if (!customer.email) {
          throw new Error('Customer has no email address on file.');
        }
        const res = await fetch('/api/crm-email', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            clientEmail: customer.email,
            subject: emailSubject,
            html: emailHtml
          })
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok && !data.success) {
          throw new Error(data.error || 'Failed to dispatch Email');
        }
      }

      // 3. Track Follow-Up Record in Firestore
      const nowTs = Date.now();
      const servicesLabels = selectedCats.map(c => c.title);
      if (includeFollowUpMeeting) servicesLabels.push('Meeting');
      if (includeFollowUpVideo) servicesLabels.push('Video');

      const followUpRecord = {
        id: `fu_${nowTs}_${Math.random().toString(36).substring(2, 7)}`,
        type: selectedFollowUpServices.length > 1 ? 'combined' : (selectedFollowUpServices[0] || (includeFollowUpMeeting ? 'booking' : 'video')),
        services: servicesLabels,
        sentVia: channel,
        sentAt: nowTs,
        title: emailSubject,
        customNote: customFollowUpNote.trim() || '',
        recipient: {
          phone: (channel === 'sms' || channel === 'both') ? (customer.phone || '') : '',
          email: (channel === 'email' || channel === 'both') ? (customer.email || '') : ''
        }
      };

      await setDoc(doc(db, 'pos_customers', custId), {
        lastFollowUp: followUpRecord,
        followUpHistory: arrayUnion(followUpRecord),
        notes: customer.notes
          ? `${customer.notes}\n[Follow-up sent on ${new Date(nowTs).toLocaleDateString()}]: ${emailSubject} via ${channel.toUpperCase()}`
          : `[Follow-up sent on ${new Date(nowTs).toLocaleDateString()}]: ${emailSubject} via ${channel.toUpperCase()}`,
        updatedAt: serverTimestamp()
      }, { merge: true });

      setViewingCustomer(prev => {
        if (prev && prev.id === custId) {
          return {
            ...prev,
            lastFollowUp: followUpRecord,
            followUpHistory: [...(prev.followUpHistory || []), followUpRecord],
            notes: customer.notes
              ? `${customer.notes}\n[Follow-up sent on ${new Date(nowTs).toLocaleDateString()}]: ${emailSubject} via ${channel.toUpperCase()}`
              : `[Follow-up sent on ${new Date(nowTs).toLocaleDateString()}]: ${emailSubject} via ${channel.toUpperCase()}`
          };
        }
        return prev;
      });

      setFollowUpFeedback({
        text: `✓ Follow-Up successfully logged and sent to ${customer.firstName || 'Client'} (${emailSubject} via ${channel.toUpperCase()})!`,
        type: 'success'
      });
      setFollowUpModalCustomer(null);
    } catch (err: any) {
      console.error('Follow-up error:', err);
      setFollowUpFeedback({
        text: `Failed to send follow-up: ${err.message}`,
        type: 'error'
      });
    } finally {
      setFollowUpSendingId(null);
    }
  };

  const handleSendOneClickFollowUp = async (
    customer: Customer,
    type: string
  ) => {
    openFollowUpModal(customer, type);
  };

  // Summary stats
  const totalRevenue = customers.reduce((sum, c) => sum + (c.totalSpent || 0), 0);
  const portalCustomersCount = customers.filter(c => !!c.authUid).length;
  const guestClientsCount = customers.filter(c => !c.authUid).length;
  const activeCustomersCount = customers.filter(c => c.lifecycleStatus === 'active' || (!c.lifecycleStatus && (c.totalSpent || 0) > 0)).length;
  const leadsCount = customers.filter(c => c.lifecycleStatus === 'lead' || c.lifecycleStatus === 'future' || c.leadType === 'card_exchange' || c.isLead).length;
  const pastCount = customers.filter(c => c.lifecycleStatus === 'past').length;
  const chatLeadsCount = customers.filter(c =>
    c.source?.toLowerCase().includes('chat') ||
    c.leadType === 'live_chat' ||
    Boolean(c.activeChatSessionId) ||
    Boolean(c.lastChatAt) ||
    c.tags?.some(t => t.toLowerCase().includes('chat'))
  ).length;

  return (
    <div className="flex-1 w-full h-full min-h-0 overflow-y-auto overscroll-contain bg-surface-950 p-4 sm:p-6 pb-28 md:pb-8 custom-scrollbar space-y-6">

      {/* ── Feedback Banner ── */}
      {followUpFeedback && (
        <div
          className={`p-3.5 rounded-xl border flex items-center justify-between text-xs sm:text-sm font-medium transition-all ${
            followUpFeedback.type === 'success'
              ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
              : 'bg-red-500/15 border-red-500/30 text-red-300'
          }`}
        >
          <div className="flex items-center gap-2">
            {followUpFeedback.type === 'success' ? (
              <Check className="w-4 h-4 text-emerald-400 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
            )}
            <span>{followUpFeedback.text}</span>
          </div>
          <button
            onClick={() => setFollowUpFeedback(null)}
            className="text-surface-400 hover:text-surface-200 ml-4 font-bold text-xs"
          >
            ✕
          </button>
        </div>
      )}

      {/* ── Customer Profile View ── */}
      {viewingCustomer && (() => {
        const activeCustomer = customers.find(c => c.id === viewingCustomer.id) || viewingCustomer;
        return (
          <CrmCustomerProfileView
            customer={activeCustomer}
            onClose={() => setViewingCustomer(null)}
            onEdit={openEditModal}
            onSendEmail={handleOpenEmail}
            onCreateInvoice={handleCreateInvoice}
            onEditInvoice={handleEditInvoice}
            onSendInvoice={handleSendInvoice}
            onConvertEstimate={handleConvertEstimate}
            onDeleteInvoice={handleDeleteInvoice}
            onSendFollowUp={handleSendOneClickFollowUp}
            isSendingFollowUp={followUpSendingId === activeCustomer.id}
            onOpenFollowUpModal={openFollowUpModal}
          />
        );
      })()}

      {/* ── Section Switcher: CRM Clients vs Outbound Leads & Cold Calling ── */}
      <div className="flex items-center gap-2 p-1.5 bg-surface-900 border border-surface-800 rounded-2xl w-fit shadow-md">
        <button
          type="button"
          onClick={() => setCrmSection('crm')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all ${
            crmSection === 'crm'
              ? 'bg-primary-500 text-surface-950 shadow-sm'
              : 'text-surface-400 hover:text-surface-200 hover:bg-surface-800/60'
          }`}
        >
          <User className="w-4 h-4" />
          <span>Clients & CRM Database</span>
          <span className={`text-[10px] px-2 py-0.5 rounded-full font-mono font-bold ${
            crmSection === 'crm' ? 'bg-surface-950/20 text-surface-950' : 'bg-surface-800 text-surface-400'
          }`}>
            {customers.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setCrmSection('cold_calling')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all ${
            crmSection === 'cold_calling'
              ? 'bg-amber-500 text-surface-950 shadow-sm'
              : 'text-surface-400 hover:text-surface-200 hover:bg-surface-800/60'
          }`}
        >
          <Phone className="w-4 h-4" />
          <span>Outbound Leads & Cold Calling</span>
          <span className={`text-[10px] px-2 py-0.5 rounded-full font-mono font-bold ${
            crmSection === 'cold_calling' ? 'bg-surface-950/20 text-surface-950' : 'bg-surface-800 text-surface-400'
          }`}>
            {coldLeads.length}
          </span>
        </button>
      </div>

      {crmSection === 'crm' && (
        <>
          {/* ── Header ── */}
          <div className="bg-surface-900 border border-surface-800 rounded-2xl p-4 sm:p-6 shadow-xl space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-surface-100 flex items-center gap-2">
              <User className="w-6 h-6 text-primary-500" />
              CRM Database
            </h2>
            <p className="text-surface-400 text-xs sm:text-sm mt-0.5">
              {customers.length} clients in database • {guestClientsCount} guests without account
            </p>
          </div>
          {/* Toolbar */}
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={handleSyncPastGuests}
              disabled={isSyncingGuests}
              className="flex items-center gap-1.5 bg-surface-800 hover:bg-surface-750 text-surface-200 px-3 py-2 rounded-xl font-medium text-xs transition-colors border border-surface-700 disabled:opacity-50 cursor-pointer"
              title="Scan past orders and invoices to import unregistered guest emails"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-sky-400 ${isSyncingGuests ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Sync Guests</span>
            </button>
            <button
              type="button"
              onClick={handleSyncLeadEmails}
              disabled={isSyncingLeadEmails}
              className="flex items-center gap-1.5 bg-surface-800 hover:bg-surface-750 text-surface-200 px-3 py-2 rounded-xl font-medium text-xs transition-colors border border-surface-700 disabled:opacity-50 cursor-pointer"
              title="Poll inbox via IMAP to detect incoming lead email replies and alert site"
            >
              <Mail className={`w-3.5 h-3.5 text-primary-400 ${isSyncingLeadEmails ? 'animate-bounce' : ''}`} />
              <span className="hidden sm:inline">{isSyncingLeadEmails ? 'Checking Inbox...' : 'Sync Lead Emails'}</span>
              <span className="sm:hidden">{isSyncingLeadEmails ? '...' : 'Emails'}</span>
            </button>
            <button
              onClick={openAddModal}
              className="flex items-center gap-1.5 bg-primary-500 hover:bg-primary-400 text-surface-900 px-4 py-2 rounded-xl font-semibold text-xs transition-colors whitespace-nowrap cursor-pointer border-none shadow-sm ml-auto sm:ml-0"
            >
              <Plus className="w-4 h-4" />
              <span>Add Client</span>
            </button>
          </div>
        </div>

        {/* Sync Feedback Banner */}
        {emailSyncBanner && (
          <div className={`p-3 rounded-xl border text-xs flex items-center justify-between transition-all ${
            emailSyncBanner.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
          }`}>
            <span>{emailSyncBanner.message}</span>
            <button
              type="button"
              onClick={() => setEmailSyncBanner(null)}
              className="text-surface-400 hover:text-surface-200 ml-2 font-bold cursor-pointer"
            >
              ✕
            </button>
          </div>
        )}

        {/* Search Bar */}
        <div className="relative w-full">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-surface-500" />
          <input
            type="text"
            placeholder="Search name, company, email, tag..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-surface-950 border border-surface-800 rounded-xl pl-9 pr-4 py-2 text-xs text-surface-100 focus:outline-none focus:border-primary-500 transition-colors"
          />
        </div>

        {/* Summary Stats (Compact on mobile, 6-col on desktop) */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 sm:gap-3 pt-1">
          <div className="bg-surface-950/70 border border-surface-800/80 rounded-xl p-2.5 text-center">
            <p className="text-base sm:text-xl font-bold text-surface-50">{customers.length}</p>
            <p className="text-surface-500 text-[11px] sm:text-xs">Total Clients</p>
          </div>
          <div className="bg-surface-950/70 border border-surface-800/80 rounded-xl p-2.5 text-center">
            <p className="text-base sm:text-xl font-bold text-violet-400">{chatLeadsCount}</p>
            <p className="text-surface-500 text-[11px] sm:text-xs">Live Chat Leads</p>
          </div>
          <div className="bg-surface-950/70 border border-surface-800/80 rounded-xl p-2.5 text-center">
            <p className="text-base sm:text-xl font-bold text-amber-400">{guestClientsCount}</p>
            <p className="text-surface-500 text-[11px] sm:text-xs">Guests (No Acc)</p>
          </div>
          <div className="bg-surface-950/70 border border-surface-800/80 rounded-xl p-2.5 text-center">
            <p className="text-base sm:text-xl font-bold text-green-400">{portalCustomersCount}</p>
            <p className="text-surface-500 text-[11px] sm:text-xs">Portal Users</p>
          </div>
          <div className="bg-surface-950/70 border border-surface-800/80 rounded-xl p-2.5 text-center">
            <p className="text-base sm:text-xl font-bold text-sky-400">{leadsCount}</p>
            <p className="text-surface-500 text-[11px] sm:text-xs">Leads / Quotes</p>
          </div>
          <div className="bg-surface-950/70 border border-surface-800/80 rounded-xl p-2.5 text-center">
            <p className="text-base sm:text-xl font-bold text-primary-400">${totalRevenue.toFixed(0)}</p>
            <p className="text-surface-500 text-[11px] sm:text-xs">Total Revenue</p>
          </div>
        </div>

        {/* Category Filters */}
        <div className="flex items-center gap-1.5 pt-2 border-t border-surface-800/80 overflow-x-auto pb-1 custom-scrollbar">
          <button
            onClick={() => setFilterType('all')}
            className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 border-none ${
              filterType === 'all'
                ? 'bg-primary-500 text-surface-950 shadow-sm'
                : 'bg-surface-800 hover:bg-surface-700 text-surface-300'
            }`}
          >
            All ({customers.length})
          </button>
          <button
            onClick={() => setFilterType('chat_leads')}
            className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 border-none flex items-center gap-1.5 ${
              filterType === 'chat_leads'
                ? 'bg-violet-500 text-white shadow-sm'
                : 'bg-violet-500/10 hover:bg-violet-500/20 text-violet-300 border border-violet-500/20'
            }`}
          >
            <MessageSquare className="w-3 h-3 text-violet-400" />
            <span>Live Chat Leads ({chatLeadsCount})</span>
          </button>
          <button
            onClick={() => setFilterType('guests')}
            className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 border-none flex items-center gap-1 ${
              filterType === 'guests'
                ? 'bg-amber-500 text-surface-950 shadow-sm'
                : 'bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/20'
            }`}
          >
            <UserCheck className="w-3 h-3" /> Guests ({guestClientsCount})
          </button>
          <button
            onClick={() => setFilterType('portal')}
            className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 border-none flex items-center gap-1 ${
              filterType === 'portal'
                ? 'bg-green-500 text-surface-950 shadow-sm'
                : 'bg-green-500/10 hover:bg-green-500/20 text-green-400 border border-green-500/20'
            }`}
          >
            <Shield className="w-3 h-3" /> Portal ({portalCustomersCount})
          </button>
          <button
            onClick={() => setFilterType('active')}
            className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 border-none flex items-center gap-1 ${
              filterType === 'active'
                ? 'bg-emerald-500 text-surface-950 shadow-sm'
                : 'bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 border border-emerald-500/20'
            }`}
          >
            🌟 Active ({activeCustomersCount})
          </button>
          <button
            onClick={() => setFilterType('leads')}
            className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 border-none flex items-center gap-1 ${
              filterType === 'leads'
                ? 'bg-sky-500 text-surface-950 shadow-sm'
                : 'bg-sky-500/10 hover:bg-sky-500/20 text-sky-300 border border-sky-500/20'
            }`}
          >
            ⏳ Leads ({leadsCount})
          </button>
          <button
            onClick={() => setFilterType('past')}
            className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 border-none flex items-center gap-1 ${
              filterType === 'past'
                ? 'bg-surface-300 text-surface-950 shadow-sm'
                : 'bg-surface-800 hover:bg-surface-700 text-surface-400 border border-surface-700'
            }`}
          >
            📦 Past ({pastCount})
          </button>
        </div>
      </div>

      {/* ── Customer List: Desktop Table + Mobile Cards ── */}
      <div>
        {/* Mobile Cards (Visible below md) */}
        <div className="block md:hidden space-y-3">
          {filteredCustomers.length === 0 ? (
            <div className="p-8 text-center bg-surface-900 border border-surface-800 rounded-2xl">
              <User className="w-10 h-10 mx-auto text-surface-700 mb-3" />
              <p className="text-surface-400 text-sm">{searchQuery ? 'No clients match your search.' : 'No clients yet. Add your first!'}</p>
            </div>
          ) : (
            filteredCustomers.map(customer => {
              const initials = `${customer.firstName?.[0] || ''}${customer.lastName?.[0] || ''}`.toUpperCase();
              return (
                <div
                  key={`m-${customer.id}`}
                  onClick={() => setViewingCustomer(customer)}
                  className="bg-surface-900 border border-surface-800 rounded-2xl p-4 shadow-lg hover:border-primary-500/50 transition-colors cursor-pointer space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-primary-500/30 to-primary-700/30 flex items-center justify-center text-primary-300 text-sm font-bold shrink-0">
                        {initials || <User className="w-5 h-5" />}
                      </div>
                      <div className="min-w-0">
                        <h4 className="font-bold text-surface-100 text-base leading-tight break-words">
                          {customer.firstName} {customer.lastName}
                        </h4>
                        {customer.company && (
                          <p className="text-xs text-surface-400 truncate flex items-center gap-1 mt-0.5">
                            <Building2 className="w-3 h-3 shrink-0" /> {customer.company}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-xs text-surface-400 font-medium">Spent</p>
                      <p className="text-sm font-black text-primary-400">${(customer.totalSpent || 0).toFixed(2)}</p>
                    </div>
                  </div>

                  {/* Status Pills */}
                  <div className="flex items-center gap-2 flex-wrap">
                    {(customer.source?.toLowerCase().includes('chat') || customer.leadType === 'live_chat' || Boolean(customer.activeChatSessionId) || Boolean(customer.lastChatAt) || customer.tags?.some(t => t.toLowerCase().includes('chat'))) && (
                      <span className="px-2 py-0.5 bg-violet-500/15 text-violet-300 text-[10px] font-semibold rounded-full border border-violet-500/30 flex items-center gap-1 shadow-sm">
                        <MessageSquare className="w-3 h-3 text-violet-400" /> Live Chat Lead
                      </span>
                    )}
                    {customer.authUid ? (
                      <span className="px-2 py-0.5 bg-green-500/10 text-green-400 text-[10px] font-semibold rounded-full border border-green-500/20 flex items-center gap-1">
                        <Shield className="w-3 h-3" /> Portal Account
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 bg-amber-500/10 text-amber-400 text-[10px] font-semibold rounded-full border border-amber-500/20 flex items-center gap-1">
                        <UserCheck className="w-3 h-3" /> Guest (No Account)
                      </span>
                    )}
                    <span className="px-2 py-0.5 bg-surface-800 text-surface-300 text-[10px] font-medium rounded-full border border-surface-700 flex items-center gap-1">
                      <Calendar className="w-3 h-3 text-primary-400" /> Connected: {formatConnectedDate(customer.connectedAt || customer.createdAt)}
                    </span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                      (customer.lifecycleStatus === 'active' || (!customer.lifecycleStatus && (customer.totalSpent || 0) > 0))
                        ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                        : (customer.lifecycleStatus === 'lead' || customer.isLead || customer.leadType)
                        ? 'bg-sky-500/10 text-sky-400 border-sky-500/20'
                        : 'bg-surface-800 text-surface-400 border-surface-700'
                    }`}>
                      {customer.lifecycleStatus === 'active'
                        ? 'Active'
                        : customer.lifecycleStatus === 'lead' || customer.isLead || customer.leadType
                        ? 'Lead'
                        : customer.lifecycleStatus === 'past'
                        ? 'Past'
                        : (customer.totalSpent || 0) > 0
                        ? 'Active'
                        : 'Lead'}
                    </span>
                    {(customer.loyaltyPoints || 0) > 0 && (
                      <span className="text-[10px] font-bold text-amber-400 bg-amber-400/10 px-2 py-0.5 rounded-full border border-amber-400/20">
                        ★ {customer.loyaltyPoints} pts
                      </span>
                    )}
                  </div>

                  {/* 1-Click Follow-Up Status & Action Tracker */}
                  <div className="pt-1.5 pb-1 border-t border-surface-800/60 flex flex-col gap-1.5" onClick={e => e.stopPropagation()}>
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-surface-400 font-medium text-[11px] flex items-center gap-1">
                        <Sparkles className="w-3 h-3 text-primary-400" /> Follow-Up:
                      </span>
                      {customer.lastFollowUp ? (
                        <span className="px-2 py-0.5 bg-emerald-500/10 text-emerald-400 text-[10px] font-semibold rounded-full border border-emerald-500/20 flex items-center gap-1">
                          <Check className="w-3 h-3" />
                          {customer.lastFollowUp.title || 'Sent'} ({customer.lastFollowUp.sentVia.toUpperCase()}) • {new Date(customer.lastFollowUp.sentAt).toLocaleDateString()}
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 bg-surface-800 text-surface-400 text-[10px] rounded-full border border-surface-700">
                          Not sent yet
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={followUpSendingId === customer.id || (!customer.phone && !customer.email)}
                        onClick={() => openFollowUpModal(customer)}
                        className="flex-1 py-1 px-2 bg-primary-500/15 hover:bg-primary-500/25 text-primary-300 text-[11px] font-semibold rounded-lg border border-primary-500/30 flex items-center justify-center gap-1 disabled:opacity-50"
                        title="Open Multi-Channel Follow-Up Dispatcher"
                      >
                        <Send className="w-3 h-3 text-primary-400" />
                        <span>Follow-Up</span>
                      </button>
                      <button
                        type="button"
                        disabled={followUpSendingId === customer.id || (!customer.phone && !customer.email)}
                        onClick={() => handleSendOneClickFollowUp(customer, 'booking')}
                        className="flex-1 py-1 px-2 bg-surface-800 hover:bg-surface-750 text-surface-200 text-[11px] font-semibold rounded-lg border border-surface-700 flex items-center justify-center gap-1 disabled:opacity-50"
                        title={customer.phone ? "Send Meeting Link via SMS" : "Send Meeting Link via Email"}
                      >
                        <Calendar className="w-3 h-3 text-emerald-400" />
                        <span>Meeting</span>
                      </button>
                      {!customer.authUid && (
                        <button
                          type="button"
                          disabled={followUpSendingId === customer.id}
                          onClick={() => openFollowUpModal(customer, 'account_cta')}
                          className="flex-1 py-1 px-2 bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 text-[11px] font-semibold rounded-lg border border-amber-500/30 flex items-center justify-center gap-1 disabled:opacity-50"
                          title="Send Portal Account Activation CTA"
                        >
                          <UserCheck className="w-3 h-3 text-amber-400" />
                          <span>Invite CTA</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Quick Card Action Buttons */}
                  <div className="flex items-center justify-between pt-2 border-t border-surface-800 gap-1.5" onClick={e => e.stopPropagation()}>
                    <div className="flex items-center gap-1.5">
                      {customer.phone && (
                        <a
                          href={`tel:${customer.phone}`}
                          className="p-2 bg-surface-800 hover:bg-surface-700 text-emerald-400 rounded-lg text-xs font-semibold flex items-center justify-center border border-surface-700"
                          title="Call"
                        >
                          <Phone className="w-3.5 h-3.5" />
                        </a>
                      )}
                      {customer.phone && (
                        <a
                          href={`sms:${customer.phone}`}
                          className="p-2 bg-surface-800 hover:bg-surface-700 text-sky-400 rounded-lg text-xs font-semibold flex items-center justify-center border border-surface-700"
                          title="Text"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                        </a>
                      )}
                      {customer.email && (
                        <button
                          type="button"
                          onClick={() => handleOpenEmail(customer)}
                          className="p-2 bg-surface-800 hover:bg-surface-700 text-primary-400 rounded-lg text-xs font-semibold flex items-center justify-center border border-surface-700"
                          title="Email"
                        >
                          <Mail className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleCreateInvoice(customer)}
                        className="p-2 bg-surface-800 hover:bg-surface-700 text-sky-400 rounded-lg text-xs font-semibold flex items-center justify-center border border-surface-700"
                        title="Invoice"
                      >
                        <FileSpreadsheet className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEditModal(customer)}
                        className="p-2 bg-surface-800 hover:bg-surface-700 text-surface-300 rounded-lg text-xs font-semibold flex items-center justify-center border border-surface-700"
                        title="Edit"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(customer.id, `${customer.firstName} ${customer.lastName}`)}
                        className="p-2 bg-surface-800 hover:bg-red-500/20 text-red-400 rounded-lg text-xs font-semibold flex items-center justify-center border border-surface-700"
                        title="Delete"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setViewingCustomer(customer)}
                        className="px-2.5 py-1.5 bg-primary-500 text-surface-950 font-bold rounded-lg text-xs flex items-center gap-1 shadow-sm"
                      >
                        Profile <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Desktop Table (Hidden below md) */}
        <div className="hidden md:block bg-surface-900 border border-surface-800 rounded-2xl overflow-hidden shadow-xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[700px]">
                <thead>
                  <tr className="border-b border-surface-800 bg-surface-950/50">
                    <th className="p-4 text-xs font-semibold text-surface-400 uppercase tracking-wider">Client</th>
                    <th className="p-4 text-xs font-semibold text-surface-400 uppercase tracking-wider">Contact</th>
                    <th className="p-4 text-xs font-semibold text-surface-400 uppercase tracking-wider">Follow-Up Tracker</th>
                    <th className="p-4 text-xs font-semibold text-surface-400 uppercase tracking-wider">Tags</th>
                  <th className="p-4 text-xs font-semibold text-surface-400 uppercase tracking-wider text-right">Points</th>
                  <th className="p-4 text-xs font-semibold text-surface-400 uppercase tracking-wider text-right">Spent</th>
                  <th className="p-4 text-xs font-semibold text-surface-400 uppercase tracking-wider text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredCustomers.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-12 text-center">
                      <User className="w-10 h-10 mx-auto text-surface-700 mb-3" />
                      <p className="text-surface-400">{searchQuery ? 'No clients match your search.' : 'No clients yet. Add your first!'}</p>
                    </td>
                  </tr>
                ) : (
                  filteredCustomers.map(customer => {
                    const initials = `${customer.firstName?.[0] || ''}${customer.lastName?.[0] || ''}`.toUpperCase();
                    return (
                      <tr
                        key={customer.id}
                        className="border-b border-surface-800/50 hover:bg-surface-800/30 transition-colors group cursor-pointer"
                        onClick={() => setViewingCustomer(customer)}
                      >
                        <td className="p-4">
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-primary-500/30 to-primary-700/30 flex items-center justify-center text-primary-300 text-sm font-bold shrink-0">
                              {initials || <User className="w-4 h-4" />}
                            </div>
                            <div>
                              <div className="font-medium text-surface-100 flex items-center gap-2 flex-wrap">
                                <span>{customer.firstName} {customer.lastName}</span>
                                {customer.company && (
                                  <span className="text-xs text-surface-400 font-normal">
                                    • {customer.company}
                                  </span>
                                )}
                                {(customer.source?.toLowerCase().includes('chat') || customer.leadType === 'live_chat' || Boolean(customer.activeChatSessionId) || Boolean(customer.lastChatAt) || customer.tags?.some(t => t.toLowerCase().includes('chat'))) && (
                                  <span className="px-2 py-0.5 bg-violet-500/15 text-violet-300 text-[10px] font-semibold rounded-full border border-violet-500/30 flex items-center gap-1 shadow-sm">
                                    <MessageSquare className="w-3 h-3 text-violet-400" /> Live Chat
                                  </span>
                                )}
                                {customer.authUid ? (
                                  <span className="px-2 py-0.5 bg-green-500/10 text-green-400 text-[10px] font-semibold rounded-full border border-green-500/20 flex items-center gap-1">
                                    <Shield className="w-3 h-3" /> Account
                                  </span>
                                ) : (
                                  <span className="px-2 py-0.5 bg-amber-500/10 text-amber-400 text-[10px] font-semibold rounded-full border border-amber-500/20 flex items-center gap-1">
                                    <UserCheck className="w-3 h-3" /> Guest (No Account)
                                  </span>
                                )}
                                <span className="px-2 py-0.5 bg-surface-800 text-surface-400 text-[10px] font-medium rounded-full border border-surface-700 flex items-center gap-1" title="Lead Connection Date">
                                  <Calendar className="w-3 h-3 text-primary-400" /> {formatConnectedDate(customer.connectedAt || customer.createdAt)}
                                </span>
                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-medium border ${
                                  (customer.lifecycleStatus === 'active' || (!customer.lifecycleStatus && (customer.totalSpent || 0) > 0))
                                    ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                                    : (customer.lifecycleStatus === 'lead' || customer.isLead || customer.leadType)
                                    ? 'bg-sky-500/10 text-sky-400 border-sky-500/20'
                                    : 'bg-surface-800 text-surface-400 border-surface-700'
                                }`}>
                                  {customer.lifecycleStatus === 'active'
                                    ? 'Active'
                                    : customer.lifecycleStatus === 'lead' || customer.isLead || customer.leadType
                                    ? 'Lead'
                                    : customer.lifecycleStatus === 'past'
                                    ? 'Past'
                                    : (customer.totalSpent || 0) > 0
                                    ? 'Active'
                                    : 'Lead'}
                                </span>
                              </div>
                              {customer.notes && (
                                <div className="text-xs text-surface-500 max-w-[280px] line-clamp-1 mt-0.5">{customer.notes}</div>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="p-4">
                          <div className="flex flex-col gap-1 text-sm text-surface-300">
                            {customer.email && (
                              <div className="flex items-center gap-1.5 max-w-[260px] truncate" title={customer.email}>
                                <Mail className="w-3 h-3 text-surface-500 shrink-0" /> {customer.email}
                              </div>
                            )}
                            {customer.phone && (
                              <div className="flex items-center gap-1.5">
                                <Phone className="w-3 h-3 text-surface-500 shrink-0" /> {customer.phone}
                              </div>
                            )}
                            {!customer.email && !customer.phone && (
                              <span className="text-surface-600 italic text-xs">No contact info</span>
                            )}
                          </div>
                        </td>
                        <td className="p-4" onClick={(e) => e.stopPropagation()}>
                          <div className="flex flex-col gap-1.5 min-w-[210px]">
                            {/* Follow-up status pill */}
                            {customer.lastFollowUp ? (
                              <div className="flex items-center gap-1.5">
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                                  <Check className="w-3 h-3" />
                                  {customer.lastFollowUp.title || 'Sent'} ({customer.lastFollowUp.sentVia.toUpperCase()})
                                </span>
                                <span className="text-[10px] text-surface-500 font-mono">
                                  {new Date(customer.lastFollowUp.sentAt).toLocaleDateString()}
                                </span>
                              </div>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-surface-800 text-surface-400 border border-surface-700 w-max">
                                No follow-up sent
                              </span>
                            )}

                            {/* Follow-Up Action Hub */}
                            <div className="flex items-center flex-wrap gap-1.5" onClick={(e) => e.stopPropagation()}>
                              <button
                                type="button"
                                disabled={followUpSendingId === customer.id || (!customer.phone && !customer.email)}
                                onClick={() => openFollowUpModal(customer)}
                                className="px-2.5 py-1 bg-primary-500/15 hover:bg-primary-500/25 text-primary-300 hover:text-primary-200 text-xs font-semibold rounded-lg border border-primary-500/30 flex items-center gap-1 transition-all disabled:opacity-40"
                                title="Open Multi-Channel Follow-Up Dispatcher"
                              >
                                <Send className="w-3 h-3 text-primary-400" />
                                <span>Follow-Up ▾</span>
                              </button>

                              {/* Quick Presets */}
                              {/* Dynamic Quick Presets for first 2 categories */}
                              {availableServiceCategories.slice(0, 2).map(cat => (
                                <button
                                  key={cat.id}
                                  type="button"
                                  disabled={followUpSendingId === customer.id || (!customer.phone && !customer.email)}
                                  onClick={() => openFollowUpModal(customer, cat.id)}
                                  className="px-2.5 py-1 bg-surface-800 hover:bg-surface-700 text-surface-200 text-xs font-medium rounded-lg border border-surface-700 flex items-center gap-1.5 transition-colors disabled:opacity-40 whitespace-nowrap"
                                  title={`Follow-Up: ${cat.title}`}
                                >
                                  <Sparkles className="w-3 h-3 text-primary-400 shrink-0" />
                                  <span>{cat.title}</span>
                                </button>
                              ))}
                              {!customer.authUid && (
                                <button
                                  type="button"
                                  disabled={followUpSendingId === customer.id || (!customer.phone && !customer.email)}
                                  onClick={() => openFollowUpModal(customer, 'account_cta')}
                                  className="px-2 py-1 bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 text-xs font-semibold rounded-lg border border-amber-500/30 flex items-center gap-1 transition-colors disabled:opacity-40"
                                  title="Send Account Activation CTA"
                                >
                                  <UserCheck className="w-3 h-3 text-amber-400" />
                                  <span>Invite CTA</span>
                                </button>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="p-4">
                          {(() => {
                            const uTags = Array.from(new Set(((customer.tags || []) as string[]).map(t => (t || '').trim()).filter(Boolean)));
                            return (
                              <div className="flex flex-wrap gap-1 max-w-[190px]">
                                {uTags.slice(0, 3).map((tag, i) => (
                                  <span key={i} className="px-2 py-0.5 rounded bg-surface-800 text-surface-300 text-[11px] border border-surface-700 truncate max-w-[110px]" title={tag}>
                                    {tag}
                                  </span>
                                ))}
                                {uTags.length > 3 && (
                                  <span className="text-surface-500 text-[11px] font-semibold" title={uTags.slice(3).join(', ')}>
                                    +{uTags.length - 3}
                                  </span>
                                )}
                              </div>
                            );
                          })()}
                        </td>
                        <td className="p-4 text-right">
                          <span className="font-bold text-amber-400">{customer.loyaltyPoints || 0}</span>
                        </td>
                        <td className="p-4 text-right">
                          <span className="font-bold text-primary-400">${(customer.totalSpent || 0).toFixed(2)}</span>
                        </td>
                        <td className="p-4 text-right">
                          <div className="flex items-center justify-end gap-1 opacity-100 transition-opacity" onClick={(e) => e.stopPropagation()}>
                            <button
                              onClick={() => handleCreateInvoice(customer)}
                              className="p-2 text-surface-400 hover:text-sky-400 hover:bg-sky-500/10 rounded-lg transition-colors"
                              title="Create Invoice / Estimate"
                            >
                              <FileSpreadsheet className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => setViewingCustomer(customer)}
                              className="p-2 text-surface-400 hover:text-primary-400 hover:bg-primary-500/10 rounded-lg transition-colors"
                              title="View Profile"
                            >
                              <ChevronRight className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => openEditModal(customer)}
                              className="p-2 text-surface-400 hover:text-primary-400 hover:bg-primary-500/10 rounded-lg transition-colors"
                              title="Edit"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleDelete(customer.id, `${customer.firstName} ${customer.lastName}`)}
                              className="p-2 text-surface-400 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors"
                              title="Delete"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
        </>
      )}

      {/* ── Cold Calling & Outbound Leads Section ── */}
      {crmSection === 'cold_calling' && (
        <div className="space-y-6">
          {/* Header */}
          <div className="bg-surface-900 border border-surface-800 rounded-2xl p-4 sm:p-6 shadow-xl space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-xl sm:text-2xl font-bold text-surface-100 flex items-center gap-2">
                  <Phone className="w-6 h-6 text-amber-500" />
                  Outbound Leads & Cold Calling
                </h2>
                <p className="text-surface-400 text-xs sm:text-sm mt-0.5">
                  Dedicated outreach & cold call pipeline. Track calling status, capture requests, and promote prospects to CRM clients.
                </p>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => setIsImportModalOpen(true)}
                  className="flex items-center gap-1.5 bg-surface-800 hover:bg-surface-750 text-surface-200 px-3.5 py-2 rounded-xl font-medium text-xs transition-colors border border-surface-700 cursor-pointer shadow-sm"
                >
                  <Upload className="w-3.5 h-3.5 text-amber-400" />
                  <span>Import Leads (CSV / Paste)</span>
                </button>
                <button
                  type="button"
                  onClick={openAddLeadModal}
                  className="flex items-center gap-1.5 bg-amber-500 hover:bg-amber-400 text-surface-950 px-4 py-2 rounded-xl font-bold text-xs transition-colors whitespace-nowrap cursor-pointer shadow-sm"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Lead Manually</span>
                </button>
              </div>
            </div>

            {/* Search Bar */}
            <div className="relative w-full">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-surface-500" />
              <input
                type="text"
                placeholder="Search lead by name, phone, email, company, notes..."
                value={coldCallingSearch}
                onChange={(e) => setColdCallingSearch(e.target.value)}
                className="w-full bg-surface-950 border border-surface-800 rounded-xl pl-9 pr-4 py-2 text-xs text-surface-100 focus:outline-none focus:border-amber-500 transition-colors"
              />
            </div>

            {/* Metrics Bar */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 sm:gap-3 pt-1">
              <div className="bg-surface-950/70 border border-surface-800/80 rounded-xl p-2.5 text-center">
                <p className="text-base sm:text-xl font-bold text-surface-50">{coldLeads.length}</p>
                <p className="text-surface-500 text-[11px] sm:text-xs">Total Leads</p>
              </div>
              <div className="bg-surface-950/70 border border-surface-800/80 rounded-xl p-2.5 text-center">
                <p className="text-base sm:text-xl font-bold text-sky-400">
                  {coldLeads.filter(l => l.status === 'not_called').length}
                </p>
                <p className="text-surface-500 text-[11px] sm:text-xs">Not Called</p>
              </div>
              <div className="bg-surface-950/70 border border-surface-800/80 rounded-xl p-2.5 text-center">
                <p className="text-base sm:text-xl font-bold text-amber-400">
                  {coldLeads.filter(l => l.status === 'called_no_answer' || l.status === 'left_voicemail').length}
                </p>
                <p className="text-surface-500 text-[11px] sm:text-xs">In Progress</p>
              </div>
              <div className="bg-surface-950/70 border border-surface-800/80 rounded-xl p-2.5 text-center">
                <p className="text-base sm:text-xl font-bold text-emerald-400">
                  {coldLeads.filter(l => l.status === 'interested').length}
                </p>
                <p className="text-surface-500 text-[11px] sm:text-xs">Interested</p>
              </div>
              <div className="bg-surface-950/70 border border-surface-800/80 rounded-xl p-2.5 text-center">
                <p className="text-base sm:text-xl font-bold text-primary-400">
                  {coldLeads.filter(l => l.status === 'meeting_booked').length}
                </p>
                <p className="text-surface-500 text-[11px] sm:text-xs">Meeting Booked</p>
              </div>
            </div>

            {/* Filter Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 custom-scrollbar text-xs">
              {[
                { id: 'all', label: 'All Leads', count: coldLeads.length },
                { id: 'not_called', label: 'Not Called', count: coldLeads.filter(l => l.status === 'not_called').length },
                { id: 'called_no_answer', label: 'No Answer', count: coldLeads.filter(l => l.status === 'called_no_answer').length },
                { id: 'left_voicemail', label: 'Left Voicemail', count: coldLeads.filter(l => l.status === 'left_voicemail').length },
                { id: 'interested', label: 'Interested', count: coldLeads.filter(l => l.status === 'interested').length },
                { id: 'meeting_booked', label: 'Meeting Booked', count: coldLeads.filter(l => l.status === 'meeting_booked').length },
                { id: 'not_interested', label: 'Not Interested', count: coldLeads.filter(l => l.status === 'not_interested').length },
              ].map(tab => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setColdCallingFilter(tab.id)}
                  className={`px-3 py-1.5 rounded-xl font-medium whitespace-nowrap transition-colors flex items-center gap-1.5 ${
                    coldCallingFilter === tab.id
                      ? 'bg-amber-500 text-surface-950 font-bold'
                      : 'bg-surface-950 text-surface-400 hover:text-surface-200 border border-surface-800'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                    coldCallingFilter === tab.id ? 'bg-surface-950/20 text-surface-950' : 'bg-surface-800 text-surface-400'
                  }`}>
                    {tab.count}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Leads Table (Desktop) & Cards (Mobile) */}
          {(() => {
            const filteredColdLeads = coldLeads.filter(l => {
              if (coldCallingFilter !== 'all' && l.status !== coldCallingFilter) return false;
              if (!coldCallingSearch) return true;
              const q = coldCallingSearch.toLowerCase();
              return (
                (l.name && l.name.toLowerCase().includes(q)) ||
                (l.company && l.company.toLowerCase().includes(q)) ||
                (l.phone && l.phone.includes(q)) ||
                (l.email && l.email.toLowerCase().includes(q)) ||
                (l.notes && l.notes.toLowerCase().includes(q)) ||
                (l.customRequest && l.customRequest.toLowerCase().includes(q))
              );
            });

            const getStatusColor = (status: ColdLead['status']) => {
              switch (status) {
                case 'not_called': return 'bg-sky-500/10 text-sky-400 border-sky-500/30';
                case 'called_no_answer': return 'bg-surface-800 text-surface-300 border-surface-700';
                case 'left_voicemail': return 'bg-purple-500/10 text-purple-400 border-purple-500/30';
                case 'interested': return 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30';
                case 'meeting_booked': return 'bg-amber-500/10 text-amber-400 border-amber-500/30';
                case 'not_interested': return 'bg-rose-500/10 text-rose-400 border-rose-500/30';
                default: return 'bg-surface-800 text-surface-400 border-surface-700';
              }
            };

            return (
              <>
                {/* Mobile Cards */}
                <div className="md:hidden space-y-3">
                  {filteredColdLeads.length === 0 ? (
                    <div className="bg-surface-900 border border-surface-800 rounded-2xl p-8 text-center">
                      <Phone className="w-8 h-8 mx-auto text-surface-600 mb-2" />
                      <p className="text-surface-400 text-sm">No cold leads found.</p>
                    </div>
                  ) : (
                    filteredColdLeads.map(lead => (
                      <div key={lead.id} className="bg-surface-900 border border-surface-800 rounded-2xl p-4 space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="font-semibold text-surface-100">{lead.name || 'Unnamed Prospect'}</div>
                            {lead.company && <div className="text-xs text-surface-400">{lead.company} {lead.title ? `• ${lead.title}` : ''}</div>}
                          </div>
                          <select
                            value={lead.status}
                            onChange={(e) => handleUpdateLeadStatus(lead.id, e.target.value as any)}
                            className={`text-[11px] font-semibold px-2 py-1 rounded-lg border bg-surface-950 ${getStatusColor(lead.status)}`}
                          >
                            <option value="not_called">Not Called</option>
                            <option value="called_no_answer">No Answer</option>
                            <option value="left_voicemail">Left Voicemail</option>
                            <option value="interested">Interested</option>
                            <option value="meeting_booked">Meeting Booked</option>
                            <option value="not_interested">Not Interested</option>
                          </select>
                        </div>

                        {/* Contacts */}
                        <div className="flex flex-col gap-1 text-xs text-surface-300">
                          {lead.phone && (
                            <a href={`tel:${lead.phone}`} className="flex items-center gap-1.5 text-amber-400 font-mono hover:underline">
                              <Phone className="w-3.5 h-3.5" /> {lead.phone}
                            </a>
                          )}
                          {lead.email && (
                            <a href={`mailto:${lead.email}`} className="flex items-center gap-1.5 text-surface-400 truncate hover:underline">
                              <Mail className="w-3.5 h-3.5" /> {lead.email}
                            </a>
                          )}
                        </div>

                        {/* Scope / Notes */}
                        {(lead.customRequest || lead.notes) && (
                          <div className="p-2 rounded-xl bg-surface-950/70 border border-surface-800/60 text-xs text-surface-300 space-y-1">
                            {lead.customRequest && (
                              <p><strong className="text-amber-400">Request:</strong> {lead.customRequest}</p>
                            )}
                            {lead.notes && (
                              <p className="text-surface-400"><strong className="text-surface-300">Notes:</strong> {lead.notes}</p>
                            )}
                          </div>
                        )}

                        {/* Actions */}
                        <div className="flex items-center justify-between pt-1 border-t border-surface-800/60">
                          <button
                            type="button"
                            onClick={() => handleConvertLeadToCustomer(lead)}
                            className="flex items-center gap-1 px-3 py-1.5 bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 rounded-xl text-xs font-semibold"
                          >
                            <UserCheck className="w-3.5 h-3.5" /> Convert to CRM
                          </button>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditLeadModal(lead)}
                              className="p-1.5 rounded-lg text-surface-400 hover:text-surface-200 hover:bg-surface-800"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteColdLead(lead.id, lead.name)}
                              className="p-1.5 rounded-lg text-rose-400 hover:text-rose-300 hover:bg-rose-500/10"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {/* Desktop Table */}
                <div className="hidden md:block bg-surface-900 border border-surface-800 rounded-2xl overflow-hidden shadow-xl">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse min-w-[760px]">
                      <thead>
                        <tr className="border-b border-surface-800 bg-surface-950/50">
                          <th className="p-4 text-xs font-semibold text-surface-400 uppercase tracking-wider">Prospect</th>
                          <th className="p-4 text-xs font-semibold text-surface-400 uppercase tracking-wider">Company & Title</th>
                          <th className="p-4 text-xs font-semibold text-surface-400 uppercase tracking-wider">Contact</th>
                          <th className="p-4 text-xs font-semibold text-surface-400 uppercase tracking-wider">Calling Status</th>
                          <th className="p-4 text-xs font-semibold text-surface-400 uppercase tracking-wider">Scope / Notes</th>
                          <th className="p-4 text-xs font-semibold text-surface-400 uppercase tracking-wider text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredColdLeads.length === 0 ? (
                          <tr>
                            <td colSpan={6} className="p-12 text-center">
                              <Phone className="w-10 h-10 mx-auto text-surface-700 mb-3" />
                              <p className="text-surface-400">
                                {coldCallingSearch ? 'No leads match your search.' : 'No outbound leads in this category.'}
                              </p>
                            </td>
                          </tr>
                        ) : (
                          filteredColdLeads.map(lead => (
                            <tr key={lead.id} className="border-b border-surface-800/50 hover:bg-surface-800/30 transition-colors">
                              <td className="p-4">
                                <div className="font-medium text-surface-100">{lead.name || 'Unnamed Prospect'}</div>
                                <span className="text-[10px] text-surface-500 font-mono">
                                  {lead.source || 'Outbound'}
                                </span>
                              </td>
                              <td className="p-4">
                                <div className="text-sm text-surface-200">{lead.company || '—'}</div>
                                {lead.title && <div className="text-xs text-surface-400">{lead.title}</div>}
                              </td>
                              <td className="p-4">
                                <div className="space-y-1">
                                  {lead.phone ? (
                                    <a
                                      href={`tel:${lead.phone}`}
                                      className="flex items-center gap-1.5 text-xs text-amber-400 hover:text-amber-300 font-mono"
                                      title="Click to dial"
                                    >
                                      <Phone className="w-3.5 h-3.5 shrink-0" />
                                      <span>{lead.phone}</span>
                                    </a>
                                  ) : (
                                    <span className="text-surface-600 text-xs italic">No phone</span>
                                  )}
                                  {lead.email && (
                                    <a
                                      href={`mailto:${lead.email}`}
                                      className="flex items-center gap-1.5 text-xs text-surface-400 hover:text-surface-200 truncate max-w-[180px]"
                                      title={lead.email}
                                    >
                                      <Mail className="w-3 h-3 shrink-0" />
                                      <span className="truncate">{lead.email}</span>
                                    </a>
                                  )}
                                </div>
                              </td>
                              <td className="p-4">
                                <select
                                  value={lead.status}
                                  onChange={(e) => handleUpdateLeadStatus(lead.id, e.target.value as any)}
                                  className={`text-xs font-semibold px-2.5 py-1.5 rounded-xl border bg-surface-950 focus:outline-none transition-colors cursor-pointer ${getStatusColor(lead.status)}`}
                                >
                                  <option value="not_called">Not Called</option>
                                  <option value="called_no_answer">No Answer</option>
                                  <option value="left_voicemail">Left Voicemail</option>
                                  <option value="interested">Interested</option>
                                  <option value="meeting_booked">Meeting Booked</option>
                                  <option value="not_interested">Not Interested</option>
                                </select>
                              </td>
                              <td className="p-4">
                                <div className="max-w-[240px] text-xs space-y-0.5">
                                  {lead.customRequest && (
                                    <p className="line-clamp-2 text-surface-200">
                                      <strong className="text-amber-400">Req:</strong> {lead.customRequest}
                                    </p>
                                  )}
                                  {lead.notes && (
                                    <p className="line-clamp-2 text-surface-400">
                                      {lead.notes}
                                    </p>
                                  )}
                                  {!lead.customRequest && !lead.notes && (
                                    <span className="text-surface-600 italic">No notes</span>
                                  )}
                                </div>
                              </td>
                              <td className="p-4 text-right">
                                <div className="flex items-center justify-end gap-1.5">
                                  {lead.phone && (
                                    <a
                                      href={`tel:${lead.phone}`}
                                      className="p-2 rounded-xl bg-surface-800 text-amber-400 hover:text-surface-950 hover:bg-amber-400 transition-colors"
                                      title="Call lead now"
                                    >
                                      <Phone className="w-3.5 h-3.5" />
                                    </a>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => handleConvertLeadToCustomer(lead)}
                                    className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500 text-emerald-300 hover:text-surface-950 border border-emerald-500/30 transition-colors text-xs font-semibold cursor-pointer"
                                    title="Convert to Active CRM Client"
                                  >
                                    <UserCheck className="w-3.5 h-3.5" />
                                    <span className="hidden lg:inline">Convert to CRM</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => openEditLeadModal(lead)}
                                    className="p-2 rounded-xl bg-surface-800 text-surface-400 hover:text-surface-100 hover:bg-surface-700 transition-colors cursor-pointer"
                                    title="Edit Lead"
                                  >
                                    <Edit2 className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteColdLead(lead.id, lead.name)}
                                    className="p-2 rounded-xl bg-surface-800 text-surface-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                                    title="Delete Lead"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            );
          })()}
        </div>
      )}

      {/* ── Add/Edit Modal ── */}
      {isCustomerModalOpen && (
        <div className="absolute inset-0 z-40 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="bg-surface-900 border border-surface-800 rounded-2xl w-full max-w-lg shadow-2xl flex flex-col max-h-[90vh]">
            <div className="flex justify-between items-center p-6 border-b border-surface-800 shrink-0">
              <h3 className="text-xl font-bold text-surface-100">{editingCustomer ? 'Edit Client' : 'Add New Client'}</h3>
              <button onClick={() => setIsCustomerModalOpen(false)} className="text-surface-400 hover:text-surface-200 transition-colors">
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto custom-scrollbar">
              <form id="customer-form" onSubmit={handleSaveCustomer} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-surface-400 mb-1">First Name *</label>
                    <input type="text" required value={formData.firstName} onChange={e => setFormData({ ...formData, firstName: e.target.value })}
                      className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-surface-100 focus:outline-none focus:border-primary-500 transition-colors" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-surface-400 mb-1">Last Name</label>
                    <input type="text" value={formData.lastName} onChange={e => setFormData({ ...formData, lastName: e.target.value })}
                      className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-surface-100 focus:outline-none focus:border-primary-500 transition-colors" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-surface-400 mb-1">Email</label>
                    <input type="email" value={formData.email} onChange={e => setFormData({ ...formData, email: e.target.value })}
                      className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-surface-100 focus:outline-none focus:border-primary-500 transition-colors" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-surface-400 mb-1">Phone</label>
                    <input type="tel" value={formData.phone} onChange={e => setFormData({ ...formData, phone: e.target.value })}
                      className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-surface-100 focus:outline-none focus:border-primary-500 transition-colors" />
                  </div>
                </div>
                {/* Editable Connection / Signup Date & Status */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-3 bg-surface-950/60 rounded-xl border border-surface-800">
                  <div>
                    <label className="block text-xs font-semibold text-primary-400 mb-1 flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5" />
                      <span>Connected / Lead Date *</span>
                    </label>
                    <input
                      type="date"
                      required
                      value={formData.connectedDate}
                      onChange={e => setFormData({ ...formData, connectedDate: e.target.value })}
                      className="w-full bg-surface-900 border border-surface-700 rounded-lg px-3 py-2 text-surface-100 text-xs font-mono focus:outline-none focus:border-primary-500 transition-colors"
                    />
                    <span className="text-[10px] text-surface-400 mt-1 block">Editable connection date for manual lead tracking.</span>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-surface-400 mb-1">Lifecycle Status</label>
                    <select
                      value={formData.lifecycleStatus}
                      onChange={e => setFormData({ ...formData, lifecycleStatus: e.target.value as any })}
                      className="w-full bg-surface-900 border border-surface-700 rounded-lg px-3 py-2 text-surface-100 text-xs focus:outline-none focus:border-primary-500 transition-colors"
                    >
                      <option value="lead">Lead / Prospect (Future)</option>
                      <option value="active">Active Client (Present)</option>
                      <option value="future">Future Scheduled (Future)</option>
                      <option value="past">Past Client (Past)</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-surface-400 mb-1">Company / Organization</label>
                    <input
                      type="text"
                      placeholder="Acme Corp / Brand Name"
                      value={formData.company}
                      onChange={e => setFormData({ ...formData, company: e.target.value })}
                      className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-surface-100 focus:outline-none focus:border-primary-500 transition-colors text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-surface-400 mb-1">Job Title / Role</label>
                    <input
                      type="text"
                      placeholder="e.g. CEO, Founder, Director"
                      value={formData.title}
                      onChange={e => setFormData({ ...formData, title: e.target.value })}
                      className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-surface-100 focus:outline-none focus:border-primary-500 transition-colors text-sm"
                    />
                  </div>
                </div>

                {/* Address Section */}
                <div className="space-y-3 pt-1">
                  <div>
                    <label className="block text-xs font-medium text-surface-400 mb-1">Street Address</label>
                    <AddressAutocompleteInput
                      placeholder="123 Main St, Suite 400"
                      value={formData.address}
                      onChange={e => setFormData({ ...formData, address: e.target.value })}
                      onAddressSelect={(parsed) => {
                        setFormData(prev => ({
                          ...prev,
                          address: parsed.street || parsed.fullAddress,
                          city: parsed.city || prev.city,
                          state: parsed.state || prev.state,
                          zip: parsed.zip || prev.zip,
                        }));
                      }}
                      className="w-full bg-surface-950 border border-surface-800 rounded-xl py-2 text-surface-100 focus:outline-none focus:border-primary-500 transition-colors text-sm"
                    />
                  </div>

                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-surface-400 mb-1">City</label>
                      <input
                        type="text"
                        placeholder="Newark"
                        value={formData.city}
                        onChange={e => setFormData({ ...formData, city: e.target.value })}
                        className="w-full bg-surface-950 border border-surface-800 rounded-xl px-3 py-2 text-surface-100 focus:outline-none focus:border-primary-500 transition-colors text-xs sm:text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-surface-400 mb-1">State</label>
                      <input
                        type="text"
                        placeholder="NJ"
                        value={formData.state}
                        onChange={e => setFormData({ ...formData, state: e.target.value })}
                        className="w-full bg-surface-950 border border-surface-800 rounded-xl px-3 py-2 text-surface-100 focus:outline-none focus:border-primary-500 transition-colors text-xs sm:text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-surface-400 mb-1">ZIP Code</label>
                      <input
                        type="text"
                        placeholder="07102"
                        value={formData.zip}
                        onChange={e => setFormData({ ...formData, zip: e.target.value })}
                        className="w-full bg-surface-950 border border-surface-800 rounded-xl px-3 py-2 text-surface-100 focus:outline-none focus:border-primary-500 transition-colors text-xs sm:text-sm"
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-surface-400 mb-1">Tags (comma separated)</label>
                    <input type="text" placeholder="VIP, Lead, In-Store" value={formData.tags} onChange={e => setFormData({ ...formData, tags: e.target.value })}
                      className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-surface-100 focus:outline-none focus:border-primary-500 transition-colors" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-surface-400 mb-1">Loyalty Points</label>
                    <input type="number" min="0" value={formData.loyaltyPoints ?? 0} onChange={e => setFormData({ ...formData, loyaltyPoints: Math.max(0, parseInt(e.target.value, 10) || 0) })}
                      className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-surface-100 focus:outline-none focus:border-primary-500 transition-colors" />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-surface-400 mb-1">Customer Requested Information / Project Scope</label>
                  <textarea rows={2} placeholder="Customer specific requests, inquiry notes, or custom project scope..." value={formData.customRequest} onChange={e => setFormData({ ...formData, customRequest: e.target.value })}
                    className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-surface-100 focus:outline-none focus:border-primary-500 resize-none transition-colors" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-surface-400 mb-1">Staff Notes</label>
                  <textarea rows={3} value={formData.notes} onChange={e => setFormData({ ...formData, notes: e.target.value })}
                    className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-surface-100 focus:outline-none focus:border-primary-500 resize-none transition-colors" />
                </div>
              </form>
            </div>

            <div className="p-6 border-t border-surface-800 flex justify-end gap-3 shrink-0">
              <button type="button" onClick={() => setIsCustomerModalOpen(false)}
                className="px-6 py-2.5 rounded-xl font-medium text-surface-300 hover:text-surface-100 hover:bg-surface-800 transition-colors">
                Cancel
              </button>
              <button type="submit" form="customer-form"
                className="bg-primary-500 hover:bg-primary-400 text-surface-900 px-6 py-2.5 rounded-xl font-bold transition-colors">
                {editingCustomer ? 'Save Changes' : 'Add Client'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Email Modal ── */}
      {isEmailModalOpen && emailCustomer && (
        <div className="absolute inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="bg-surface-900 border border-surface-800 rounded-2xl w-full max-w-lg shadow-2xl flex flex-col max-h-[90vh]">
            <div className="flex justify-between items-center p-6 border-b border-surface-800 shrink-0">
              <h3 className="text-xl font-bold text-surface-100 flex items-center gap-2">
                <Mail className="w-5 h-5 text-primary-400" /> Send Email
              </h3>
              <button onClick={() => setIsEmailModalOpen(false)} className="text-surface-400 hover:text-surface-200 transition-colors">
                <X className="w-6 h-6" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto custom-scrollbar">
              <form id="email-form" onSubmit={handleSendEmailAPI} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-surface-400 mb-1">To</label>
                  <input type="text" readOnly value={emailCustomer.email || ''}
                    className="w-full bg-surface-950/50 border border-surface-800 rounded-xl px-4 py-2.5 text-surface-400 focus:outline-none cursor-not-allowed" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-surface-400 mb-1">Subject</label>
                  <input type="text" required value={emailData.subject} onChange={e => setEmailData({ ...emailData, subject: e.target.value })}
                    className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-surface-100 focus:outline-none focus:border-primary-500 transition-colors" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-surface-400 mb-1">Message</label>
                  <textarea required rows={6} value={emailData.body} onChange={e => setEmailData({ ...emailData, body: e.target.value })}
                    className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-surface-100 focus:outline-none focus:border-primary-500 resize-none transition-colors" />
                </div>
              </form>
            </div>
            <div className="p-6 border-t border-surface-800 flex justify-end gap-3 shrink-0">
              <button type="button" onClick={() => setIsEmailModalOpen(false)} disabled={emailData.isSending}
                className="px-6 py-2.5 rounded-xl font-medium text-surface-300 hover:text-surface-100 hover:bg-surface-800 transition-colors disabled:opacity-50">
                Cancel
              </button>
              <button type="submit" form="email-form" disabled={emailData.isSending}
                className="bg-primary-500 hover:bg-primary-400 text-surface-900 px-6 py-2.5 rounded-xl font-bold transition-colors disabled:opacity-50 flex items-center gap-2">
                {emailData.isSending ? (
                  <><div className="w-4 h-4 border-2 border-surface-900/30 border-t-surface-900 rounded-full animate-spin" /> Sending...</>
                ) : (
                  <><Mail className="w-4 h-4" /> Send Email</>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Multi-Channel Follow-Up Dispatch Modal */}
      {followUpModalCustomer && (
        <div className="fixed inset-0 bg-surface-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-surface-900 border border-surface-800 rounded-3xl max-w-2xl w-full max-h-[92vh] flex flex-col shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="p-6 border-b border-surface-800 flex items-center justify-between shrink-0 bg-surface-900/50">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary-500/20 to-sky-500/20 border border-primary-500/30 flex items-center justify-center">
                  <Send className="w-5 h-5 text-primary-400" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-surface-100 flex items-center gap-2">
                    {followUpPreset === 'account_cta' ? 'Send Account Activation CTA' : 'Dispatch Follow-Up'}
                    <span className={`text-xs font-semibold px-2 py-0.5 rounded-full border ${
                      followUpPreset === 'account_cta'
                        ? 'bg-amber-500/10 text-amber-300 border-amber-500/30'
                        : 'bg-surface-800 text-surface-300 border-surface-700'
                    }`}>
                      {followUpPreset === 'account_cta' ? 'Future Patronage Invitation' : 'Multi-Channel & Tracked'}
                    </span>
                  </h3>
                  <p className="text-xs text-surface-400">
                    Recipient: <strong className="text-surface-200">{followUpModalCustomer.firstName || 'Client'} {followUpModalCustomer.lastName || ''}</strong>
                    {followUpModalCustomer.phone && <span className="ml-2 font-mono text-emerald-400">📞 {followUpModalCustomer.phone}</span>}
                    {followUpModalCustomer.email && <span className="ml-2 text-sky-400">✉️ {followUpModalCustomer.email}</span>}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setFollowUpModalCustomer(null)}
                className="p-2 text-surface-400 hover:text-surface-100 hover:bg-surface-800 rounded-xl transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Scrollable Body */}
            <div className="p-6 overflow-y-auto space-y-6 custom-scrollbar text-sm">
              {/* Feedback alert inside modal if error */}
              {followUpFeedback?.type === 'error' && (
                <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-xl text-red-400 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{followUpFeedback.text}</span>
                </div>
              )}

              {/* 1. Channel Selection (Does NOT default to SMS) */}
              <div>
                <label className="block text-xs font-semibold text-surface-400 uppercase tracking-wider mb-2">
                  1. Delivery Channel <span className="text-[11px] text-surface-500 font-normal lowercase">(never defaulted to SMS)</span>
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {/* Email Option */}
                  <button
                    type="button"
                    disabled={!followUpModalCustomer.email}
                    onClick={() => setFollowUpChannel('email')}
                    className={`p-3 rounded-xl border text-left transition-all flex flex-col justify-between ${
                      followUpChannel === 'email'
                        ? 'bg-sky-500/10 border-sky-500/50 ring-1 ring-sky-500/50'
                        : followUpModalCustomer.email
                        ? 'bg-surface-950 border-surface-800 hover:border-surface-700 text-surface-300'
                        : 'bg-surface-950/40 border-surface-800/40 text-surface-600 cursor-not-allowed'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <div className="flex items-center gap-1.5 font-bold text-surface-200">
                        <Mail className="w-4 h-4 text-sky-400" />
                        <span>Email</span>
                      </div>
                      {followUpChannel === 'email' && <Check className="w-4 h-4 text-sky-400" />}
                    </div>
                    <span className="text-[11px] text-surface-400 truncate">
                      {followUpModalCustomer.email || 'No email on file'}
                    </span>
                  </button>

                  {/* SMS Option */}
                  <button
                    type="button"
                    disabled={!followUpModalCustomer.phone}
                    onClick={() => setFollowUpChannel('sms')}
                    className={`p-3 rounded-xl border text-left transition-all flex flex-col justify-between ${
                      followUpChannel === 'sms'
                        ? 'bg-emerald-500/10 border-emerald-500/50 ring-1 ring-emerald-500/50'
                        : followUpModalCustomer.phone
                        ? 'bg-surface-950 border-surface-800 hover:border-surface-700 text-surface-300'
                        : 'bg-surface-950/40 border-surface-800/40 text-surface-600 cursor-not-allowed'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <div className="flex items-center gap-1.5 font-bold text-surface-200">
                        <Phone className="w-4 h-4 text-emerald-400" />
                        <span>SMS Text</span>
                      </div>
                      {followUpChannel === 'sms' && <Check className="w-4 h-4 text-emerald-400" />}
                    </div>
                    <span className="text-[11px] text-surface-400 truncate font-mono">
                      {followUpModalCustomer.phone || 'No phone on file'}
                    </span>
                  </button>

                  {/* Both Option */}
                  <button
                    type="button"
                    disabled={!followUpModalCustomer.phone || !followUpModalCustomer.email}
                    onClick={() => setFollowUpChannel('both')}
                    className={`p-3 rounded-xl border text-left transition-all flex flex-col justify-between ${
                      followUpChannel === 'both'
                        ? 'bg-primary-500/10 border-primary-500/50 ring-1 ring-primary-500/50'
                        : followUpModalCustomer.phone && followUpModalCustomer.email
                        ? 'bg-surface-950 border-surface-800 hover:border-surface-700 text-surface-300'
                        : 'bg-surface-950/40 border-surface-800/40 text-surface-600 cursor-not-allowed'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <div className="flex items-center gap-1.5 font-bold text-surface-200">
                        <Layers className="w-4 h-4 text-primary-400" />
                        <span>Both (SMS + Email)</span>
                      </div>
                      {followUpChannel === 'both' && <Check className="w-4 h-4 text-primary-400" />}
                    </div>
                    <span className="text-[11px] text-surface-400">
                      {followUpModalCustomer.phone && followUpModalCustomer.email ? 'Simultaneous multi-touch' : 'Requires both contacts'}
                    </span>
                  </button>
                </div>
              </div>

              {followUpPreset === 'account_cta' ? (
                <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2 font-bold text-xs uppercase tracking-wider text-amber-300">
                      <UserCheck className="w-4 h-4 text-amber-400" />
                      <span>Account Activation Portal CTA</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const actUrl = `${window.location.origin}/portal/login?email=${encodeURIComponent(followUpModalCustomer.email || '')}&register=true`;
                        navigator.clipboard.writeText(`${customFollowUpNote}\n\nActivate Account: ${actUrl}`);
                        alert('Activation message & link copied to clipboard!');
                      }}
                      className="px-2.5 py-1 rounded bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 text-[11px] font-medium flex items-center gap-1 transition-colors"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      Copy Message & Link
                    </button>
                  </div>
                  <p className="text-xs text-amber-200/90 leading-relaxed mb-2.5">
                    This client does not have an active Portal Account. This dispatch will acknowledge their initial connection date and deliver a secure 1-click account activation link so they can access their portal, invoices, booking tracking, and VIP member drops.
                  </p>
                  <div className="p-2.5 rounded-lg bg-surface-950/80 border border-amber-500/20 text-[11px] font-mono text-surface-300 flex items-center justify-between">
                    <span className="truncate">
                      {window.location.origin}/portal/login?email={encodeURIComponent(followUpModalCustomer.email || '')}&register=true
                    </span>
                    <a
                      href={`${window.location.origin}/portal/login?email=${encodeURIComponent(followUpModalCustomer.email || '')}&register=true`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-amber-400 hover:text-amber-300 ml-2 inline-flex items-center shrink-0"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>
              ) : (
                <>
                  {/* 2. Mix & Match Services */}
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <label className="block text-xs font-semibold text-surface-400 uppercase tracking-wider">
                        2. Select Offerings (Mix & Match)
                      </label>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedFollowUpServices(availableServiceCategories.map(cat => cat.id))}
                          className="text-[11px] text-primary-400 hover:text-primary-300 font-medium underline cursor-pointer"
                        >
                          Select All ({availableServiceCategories.length})
                        </button>
                        <span className="text-surface-600">|</span>
                        <button
                          type="button"
                          onClick={() => setSelectedFollowUpServices([])}
                          className="text-[11px] text-surface-500 hover:text-surface-400 underline cursor-pointer"
                        >
                          Clear
                        </button>
                      </div>
                    </div>

                    <div className="space-y-2">
                      {availableServiceCategories.map((cat) => {
                        const isSelected = selectedFollowUpServices.includes(cat.id);
                        return (
                          <label
                            key={cat.id}
                            className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-all ${
                              isSelected
                                ? 'bg-primary-500/10 border-primary-500/40 text-surface-100'
                                : 'bg-surface-950 border-surface-800 hover:border-surface-700 text-surface-400'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={e => {
                                if (e.target.checked) {
                                  setSelectedFollowUpServices(prev => [...prev, cat.id]);
                                } else {
                                  setSelectedFollowUpServices(prev => prev.filter(s => s !== cat.id));
                                }
                              }}
                              className="mt-1 rounded border-surface-700 text-primary-500 focus:ring-primary-500"
                            />
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 font-semibold text-surface-200">
                                <Sparkles className="w-4 h-4 text-primary-400 shrink-0" />
                                <span>{cat.title}</span>
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-surface-800 text-surface-400 font-mono">
                                  {cat.link}
                                </span>
                              </div>
                              {cat.description && (
                                <p className="text-xs text-surface-400 mt-0.5 line-clamp-2">
                                  {cat.description}
                                </p>
                              )}
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  </div>

                  {/* 3. Action Links & Portals */}
                  <div>
                    <label className="block text-xs font-semibold text-surface-400 uppercase tracking-wider mb-2">
                      3. Direct Action Links (Optional)
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <label className={`flex items-center gap-2.5 p-3 rounded-xl border cursor-pointer transition-all ${
                        includeFollowUpMeeting
                          ? 'bg-primary-500/10 border-primary-500/40 text-surface-100'
                          : 'bg-surface-950 border-surface-800 hover:border-surface-700 text-surface-400'
                      }`}>
                        <input
                          type="checkbox"
                          checked={includeFollowUpMeeting}
                          onChange={e => setIncludeFollowUpMeeting(e.target.checked)}
                          className="rounded border-surface-700 text-primary-500 focus:ring-primary-500"
                        />
                        <Calendar className="w-4 h-4 text-primary-400" />
                        <div>
                          <span className="font-semibold text-xs text-surface-200 block">Attach Meeting Booking</span>
                          <span className="text-[11px] text-surface-500 font-mono">/booking</span>
                        </div>
                      </label>

                      <label className={`flex items-center gap-2.5 p-3 rounded-xl border cursor-pointer transition-all ${
                        includeFollowUpVideo
                          ? 'bg-amber-500/10 border-amber-500/40 text-surface-100'
                          : 'bg-surface-950 border-surface-800 hover:border-surface-700 text-surface-400'
                      }`}>
                        <input
                          type="checkbox"
                          checked={includeFollowUpVideo}
                          onChange={e => setIncludeFollowUpVideo(e.target.checked)}
                          className="rounded border-surface-700 text-amber-500 focus:ring-amber-500"
                        />
                        <Video className="w-4 h-4 text-amber-400" />
                        <div>
                          <span className="font-semibold text-xs text-surface-200 block">Attach Live Video Room</span>
                          <span className="text-[11px] text-surface-500 font-mono">/call</span>
                        </div>
                      </label>
                    </div>
                  </div>
                </>
              )}

              {/* 4. Configurable Follow-Up Message & Dynamic Presets */}
              <div className="space-y-3 pt-1">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <label className="block text-xs font-semibold text-surface-300 uppercase tracking-wider">
                    Message Content & Dynamic Presets
                  </label>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setFollowUpPreviewMode('edit')}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all ${
                        followUpPreviewMode === 'edit'
                          ? 'bg-primary-500 text-surface-950 shadow-sm'
                          : 'bg-surface-800 text-surface-400 hover:text-surface-200'
                      }`}
                    >
                      ✏️ Template Editor
                    </button>
                    <button
                      type="button"
                      onClick={() => setFollowUpPreviewMode('preview')}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all ${
                        followUpPreviewMode === 'preview'
                          ? 'bg-emerald-500 text-surface-950 shadow-sm'
                          : 'bg-surface-800 text-surface-400 hover:text-surface-200'
                      }`}
                    >
                      👁️ Live Preview
                    </button>
                  </div>
                </div>

                {/* Preset Selector Bar */}
                <div className="flex items-center gap-1.5 flex-wrap pb-1">
                  <span className="text-[10px] uppercase font-mono text-surface-500 mr-1">Presets:</span>
                  <button
                    type="button"
                    onClick={() => applyPresetText('welcome')}
                    className={`px-2 py-1 rounded-lg text-xs font-semibold transition-colors ${
                      followUpPreset === 'welcome'
                        ? 'bg-primary-500/20 text-primary-300 border border-primary-500/40'
                        : 'bg-surface-950 text-surface-400 border border-surface-800 hover:border-surface-700'
                    }`}
                  >
                    🚀 Welcome / Lead
                  </button>
                  <button
                    type="button"
                    onClick={() => applyPresetText('account_cta')}
                    className={`px-2 py-1 rounded-lg text-xs font-semibold transition-colors ${
                      followUpPreset === 'account_cta'
                        ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                        : 'bg-surface-950 text-surface-400 border border-surface-800 hover:border-surface-700'
                    }`}
                  >
                    🛡️ Portal Activation
                  </button>
                  <button
                    type="button"
                    onClick={() => applyPresetText('booking')}
                    className={`px-2 py-1 rounded-lg text-xs font-semibold transition-colors ${
                      followUpPreset === 'booking'
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                        : 'bg-surface-950 text-surface-400 border border-surface-800 hover:border-surface-700'
                    }`}
                  >
                    📅 Booking
                  </button>
                  <button
                    type="button"
                    onClick={() => applyPresetText('quote')}
                    className={`px-2 py-1 rounded-lg text-xs font-semibold transition-colors ${
                      followUpPreset === 'quote'
                        ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                        : 'bg-surface-950 text-surface-400 border border-surface-800 hover:border-surface-700'
                    }`}
                  >
                    💼 Service Quote
                  </button>
                  <button
                    type="button"
                    onClick={() => applyPresetText('review')}
                    className={`px-2 py-1 rounded-lg text-xs font-semibold transition-colors ${
                      followUpPreset === 'review'
                        ? 'bg-purple-500/20 text-purple-300 border border-purple-500/40'
                        : 'bg-surface-950 text-surface-400 border border-surface-800 hover:border-surface-700'
                    }`}
                  >
                    ⭐ Review Request
                  </button>
                  <button
                    type="button"
                    onClick={() => applyPresetText('holiday')}
                    className={`px-2 py-1 rounded-lg text-xs font-semibold transition-colors ${
                      followUpPreset === 'holiday'
                        ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                        : 'bg-surface-950 text-surface-400 border border-surface-800 hover:border-surface-700'
                    }`}
                  >
                    🎁 Holiday Greeting
                  </button>

                  {/* Custom Saved Presets */}
                  {customPresets.map(cp => (
                    <div key={cp.id} className="inline-flex items-center rounded-lg bg-surface-950 border border-surface-800 overflow-hidden">
                      <button
                        type="button"
                        onClick={() => applyPresetText(cp.id)}
                        className={`px-2 py-1 text-xs font-semibold transition-colors ${
                          followUpPreset === cp.id
                            ? 'bg-primary-500/20 text-primary-300'
                            : 'text-surface-300 hover:text-surface-100'
                        }`}
                      >
                        📌 {cp.name}
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteCustomPreset(cp.id);
                        }}
                        className="px-1.5 py-1 text-surface-500 hover:text-rose-400 text-xs"
                        title="Delete custom preset"
                      >
                        ✕
                      </button>
                    </div>
                  ))}

                  <button
                    type="button"
                    onClick={() => setIsSavingPreset(!isSavingPreset)}
                    className="px-2 py-1 rounded-lg text-xs font-semibold text-primary-400 hover:text-primary-300 border border-dashed border-primary-500/40 hover:bg-primary-500/10 transition-colors"
                  >
                    + Save Current as Preset
                  </button>
                </div>

                {/* Save Preset Input Bar */}
                {isSavingPreset && (
                  <div className="p-3 bg-surface-950/80 border border-primary-500/30 rounded-xl flex items-center gap-2 animate-in fade-in">
                    <input
                      type="text"
                      placeholder="Preset name (e.g. VIP Follow-Up)..."
                      value={newPresetName}
                      onChange={e => setNewPresetName(e.target.value)}
                      className="flex-1 bg-surface-900 border border-surface-700 rounded-lg px-3 py-1.5 text-xs text-surface-100 focus:outline-none focus:border-primary-500"
                    />
                    <button
                      type="button"
                      onClick={handleSaveCurrentAsPreset}
                      className="px-3 py-1.5 bg-primary-500 hover:bg-primary-400 text-surface-950 font-bold text-xs rounded-lg transition-colors"
                    >
                      Save Preset
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsSavingPreset(false)}
                      className="px-2 py-1.5 text-surface-400 hover:text-surface-200 text-xs"
                    >
                      Cancel
                    </button>
                  </div>
                )}

                {/* Dynamic CRM Tags Clickable Chips */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-mono text-surface-400">
                      Click tags to insert customer variables:
                    </span>
                    <span className="text-[10px] text-surface-500">
                      Auto-populated from CRM
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1 custom-scrollbar">
                    {CRM_DYNAMIC_TAGS.map(t => (
                      <button
                        key={t.tag}
                        type="button"
                        onClick={() => {
                          setCustomFollowUpNote(prev => prev ? `${prev} ${t.tag}` : t.tag);
                        }}
                        className="px-2 py-0.5 rounded-md bg-surface-950 hover:bg-surface-800 text-primary-300 border border-surface-800 hover:border-primary-500/40 text-[11px] font-mono font-medium whitespace-nowrap transition-colors cursor-pointer"
                        title={`Inserts ${t.label}`}
                      >
                        + {t.tag}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Note Editor or Live Preview */}
                {followUpPreviewMode === 'edit' ? (
                  <div>
                    <textarea
                      rows={followUpPreset === 'account_cta' ? 5 : 4}
                      value={customFollowUpNote}
                      onChange={e => setCustomFollowUpNote(e.target.value)}
                      placeholder="Type your message with dynamic variables (e.g. Hi {{firstName}}, thank you for connecting on {{connectedDate}}!)..."
                      className="w-full bg-surface-950 border border-surface-800 rounded-xl px-3.5 py-2.5 text-surface-100 placeholder-surface-600 focus:outline-none focus:border-primary-500 text-sm sm:text-xs min-h-[95px] leading-relaxed transition-colors"
                    />
                  </div>
                ) : (
                  <div className="p-4 bg-surface-950 border border-emerald-500/30 rounded-xl space-y-2">
                    <div className="flex items-center justify-between border-b border-surface-800/80 pb-2">
                      <span className="text-xs font-bold text-emerald-400 flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Live Resolved Preview for {followUpModalCustomer.firstName || 'Client'}:
                      </span>
                      <span className="text-[10px] text-surface-500 font-mono">
                        {followUpChannel.toUpperCase()} Output
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-surface-100 whitespace-pre-wrap leading-relaxed font-sans">
                      {resolveCrmTags(customFollowUpNote, followUpModalCustomer) || (
                        <span className="italic text-surface-600">No message text entered yet.</span>
                      )}
                    </p>
                  </div>
                )}
              </div>

              {/* 5. Summary Info */}
              <div className="p-3 bg-surface-950/70 border border-surface-800/80 rounded-xl text-xs text-surface-400 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-primary-400" />
                  <span>
                    Will be permanently logged into <strong>{followUpModalCustomer.firstName || 'Client'}'s CRM follow-up history</strong> with timestamp & service tags.
                  </span>
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="p-5 border-t border-surface-800 bg-surface-900/60 flex items-center justify-between shrink-0">
              <button
                type="button"
                onClick={() => setFollowUpModalCustomer(null)}
                disabled={followUpSendingId === followUpModalCustomer.id}
                className="px-4 py-2 rounded-xl text-xs font-medium text-surface-400 hover:text-surface-200 hover:bg-surface-800 transition-colors disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="button"
                disabled={
                  followUpSendingId === followUpModalCustomer.id ||
                  (followUpPreset !== 'account_cta' && selectedFollowUpServices.length === 0 && !includeFollowUpMeeting && !includeFollowUpVideo) ||
                  (followUpChannel === 'sms' && !followUpModalCustomer.phone) ||
                  (followUpChannel === 'email' && !followUpModalCustomer.email) ||
                  (followUpChannel === 'both' && (!followUpModalCustomer.phone || !followUpModalCustomer.email))
                }
                onClick={handleExecuteFollowUp}
                className="px-5 py-2.5 rounded-xl text-xs font-bold bg-primary-500 hover:bg-primary-400 text-surface-900 transition-all flex items-center gap-2 shadow-lg shadow-primary-500/20 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {followUpSendingId === followUpModalCustomer.id ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-surface-900/30 border-t-surface-900 rounded-full animate-spin" />
                    <span>Dispatching & Logging...</span>
                  </>
                ) : (
                  <>
                    <Send className="w-3.5 h-3.5" />
                    <span>
                      {followUpPreset === 'account_cta'
                        ? `Send Account Activation CTA via ${followUpChannel === 'both' ? 'SMS & EMAIL' : followUpChannel.toUpperCase()}`
                        : `Dispatch Follow-Up via ${followUpChannel === 'both' ? 'SMS & EMAIL' : followUpChannel.toUpperCase()}`}
                    </span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Add/Edit Outbound Lead Modal ── */}
      {isAddLeadModalOpen && (
        <div className="absolute inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="bg-surface-900 border border-surface-800 rounded-2xl w-full max-w-lg shadow-2xl flex flex-col max-h-[90vh]">
            <div className="flex justify-between items-center p-6 border-b border-surface-800 shrink-0">
              <h3 className="text-xl font-bold text-surface-100 flex items-center gap-2">
                <Phone className="w-5 h-5 text-amber-400" />
                {editingLead ? 'Edit Outbound Lead' : 'Add Outbound Lead'}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setIsAddLeadModalOpen(false);
                  setEditingLead(null);
                }}
                className="text-surface-400 hover:text-surface-200 transition-colors"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto custom-scrollbar">
              <form id="lead-form" onSubmit={handleSaveLead} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-surface-400 mb-1">Contact Name *</label>
                    <input
                      type="text"
                      placeholder="e.g. John Doe"
                      value={leadFormData.name}
                      onChange={e => setLeadFormData({ ...leadFormData, name: e.target.value })}
                      className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-surface-100 focus:outline-none focus:border-amber-500 transition-colors"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-surface-400 mb-1">Company / Organization</label>
                    <input
                      type="text"
                      placeholder="e.g. Acme Corp"
                      value={leadFormData.company}
                      onChange={e => setLeadFormData({ ...leadFormData, company: e.target.value })}
                      className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-surface-100 focus:outline-none focus:border-amber-500 transition-colors"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-surface-400 mb-1">Job Title</label>
                    <input
                      type="text"
                      placeholder="e.g. Managing Director"
                      value={leadFormData.title}
                      onChange={e => setLeadFormData({ ...leadFormData, title: e.target.value })}
                      className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-surface-100 focus:outline-none focus:border-amber-500 transition-colors"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-surface-400 mb-1">Lead Source</label>
                    <input
                      type="text"
                      placeholder="e.g. Cold Calling, LinkedIn, Referral"
                      value={leadFormData.source}
                      onChange={e => setLeadFormData({ ...leadFormData, source: e.target.value })}
                      className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-surface-100 focus:outline-none focus:border-amber-500 transition-colors"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-surface-400 mb-1">Phone Number</label>
                    <input
                      type="tel"
                      placeholder="e.g. (555) 234-5678"
                      value={leadFormData.phone}
                      onChange={e => setLeadFormData({ ...leadFormData, phone: e.target.value })}
                      className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-surface-100 focus:outline-none focus:border-amber-500 transition-colors"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-surface-400 mb-1">Email</label>
                    <input
                      type="email"
                      placeholder="e.g. john@acme.com"
                      value={leadFormData.email}
                      onChange={e => setLeadFormData({ ...leadFormData, email: e.target.value })}
                      className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-surface-100 focus:outline-none focus:border-amber-500 transition-colors"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-surface-400 mb-1">Outbound Calling Status</label>
                  <select
                    value={leadFormData.status}
                    onChange={e => setLeadFormData({ ...leadFormData, status: e.target.value as any })}
                    className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-surface-100 focus:outline-none focus:border-amber-500 transition-colors"
                  >
                    <option value="not_called">Not Called</option>
                    <option value="called_no_answer">Called - No Answer</option>
                    <option value="left_voicemail">Left Voicemail</option>
                    <option value="interested">Interested</option>
                    <option value="meeting_booked">Meeting Booked</option>
                    <option value="not_interested">Not Interested</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-surface-400 mb-1">Customer Requested Information / Scope</label>
                  <textarea
                    rows={2}
                    placeholder="Specific requests, pain points, or inquiries discussed during outreach..."
                    value={leadFormData.customRequest}
                    onChange={e => setLeadFormData({ ...leadFormData, customRequest: e.target.value })}
                    className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-surface-100 focus:outline-none focus:border-amber-500 resize-none transition-colors"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-surface-400 mb-1">Outreach Notes</label>
                  <textarea
                    rows={3}
                    placeholder="Call notes, conversation details, gatekeeper names..."
                    value={leadFormData.notes}
                    onChange={e => setLeadFormData({ ...leadFormData, notes: e.target.value })}
                    className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-surface-100 focus:outline-none focus:border-amber-500 resize-none transition-colors"
                  />
                </div>
              </form>
            </div>

            <div className="p-6 border-t border-surface-800 flex justify-end gap-3 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setIsAddLeadModalOpen(false);
                  setEditingLead(null);
                }}
                className="px-6 py-2.5 rounded-xl font-medium text-surface-300 hover:text-surface-100 hover:bg-surface-800 transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                form="lead-form"
                className="bg-amber-500 hover:bg-amber-400 text-surface-950 px-6 py-2.5 rounded-xl font-bold transition-colors cursor-pointer"
              >
                {editingLead ? 'Update Lead' : 'Save Lead'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Import Leads Modal (CSV / Text Paste) ── */}
      {isImportModalOpen && (
        <div className="absolute inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="bg-surface-900 border border-surface-800 rounded-2xl w-full max-w-2xl shadow-2xl flex flex-col max-h-[90vh]">
            <div className="flex justify-between items-center p-6 border-b border-surface-800 shrink-0">
              <h3 className="text-xl font-bold text-surface-100 flex items-center gap-2">
                <Upload className="w-5 h-5 text-amber-400" />
                Import Leads for Cold Calling
              </h3>
              <button
                type="button"
                onClick={() => setIsImportModalOpen(false)}
                className="text-surface-400 hover:text-surface-200 transition-colors"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto custom-scrollbar space-y-4">
              <div className="p-4 rounded-xl bg-surface-950 border border-surface-800 text-xs text-surface-300 space-y-1">
                <p className="font-semibold text-amber-400">Supported Formats:</p>
                <p>Paste lines from a spreadsheet or CSV. Fields can be comma or tab separated:</p>
                <code className="block bg-surface-900 p-2 rounded text-[11px] font-mono text-emerald-400">
                  Name, Phone, Email, Company, Notes
                </code>
                <p className="text-surface-500">Example: John Smith, 555-123-4567, john@acme.com, Acme Corp, Interested in AI setup</p>
              </div>

              <div>
                <label className="block text-sm font-medium text-surface-300 mb-1">
                  Paste Raw Data (one lead per line)
                </label>
                <textarea
                  rows={8}
                  placeholder={`Alice Johnson, 555-0100, alice@startup.io, Startup Co, Follow up on Monday\nBob Davis, 555-0101, bob@enterprise.net, Enterprise LLC, High priority`}
                  value={importText}
                  onChange={e => setImportText(e.target.value)}
                  className="w-full bg-surface-950 border border-surface-800 rounded-xl p-4 text-xs font-mono text-surface-100 focus:outline-none focus:border-amber-500 custom-scrollbar"
                />
              </div>

              {/* Live Count Preview */}
              {(() => {
                const count = importText.split('\n').filter(l => l.trim().length > 0).length;
                return (
                  <div className="flex items-center justify-between text-xs text-surface-400 px-1">
                    <span>Detected {count} {count === 1 ? 'row' : 'rows'} to parse</span>
                    {count > 0 && <span className="text-emerald-400 font-medium">Ready to import</span>}
                  </div>
                );
              })()}
            </div>

            <div className="p-6 border-t border-surface-800 flex justify-end gap-3 shrink-0">
              <button
                type="button"
                onClick={() => setIsImportModalOpen(false)}
                className="px-6 py-2.5 rounded-xl font-medium text-surface-300 hover:text-surface-100 hover:bg-surface-800 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isImporting || !importText.trim()}
                onClick={handleBatchImportLeads}
                className="flex items-center gap-2 bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-surface-950 px-6 py-2.5 rounded-xl font-bold transition-colors cursor-pointer"
              >
                <Upload className="w-4 h-4" />
                <span>{isImporting ? 'Importing...' : 'Import to Calling Pipeline'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Invoice Builder / Edit Modal */}
      <InvoiceModal
        isOpen={!!invoiceModalCustomer || !!editingInvoice}
        onClose={() => {
          setInvoiceModalCustomer(null);
          setEditingInvoice(null);
        }}
        editingInvoice={editingInvoice}
        initialCustomer={invoiceModalCustomer || undefined}
        activeLocationId={activeLocationId}
      />
    </div>
  );
}
