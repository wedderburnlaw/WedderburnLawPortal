import React, { useState, useEffect, useMemo } from 'react';
import { 
  collection, query, onSnapshot, doc, addDoc, serverTimestamp, 
  updateDoc, deleteDoc, setDoc, orderBy, getDocs 
} from 'firebase/firestore';
import { db } from '../../utils/firebase';
import { 
  ShieldCheck, Plus, Search, DollarSign, Calendar, Clock, 
  ExternalLink, Edit2, Trash2, CheckCircle2, AlertCircle, 
  PauseCircle, PlayCircle, RefreshCw, Building2, User, Mail, 
  Phone, FileText, Check, X, Sparkles, Filter, ChevronRight,
  TrendingUp, CreditCard, Copy, Layers, AlertTriangle,
  Globe, Code2, Terminal, UserCheck, Activity, Server,
  FileCheck, Eye, Receipt
} from 'lucide-react';
import { siteConfig } from '../../siteConfig';
import { AgencySubscriptionsStatsView } from '../../views/dashboard/agency-subscriptions/AgencySubscriptionsStatsView';

export const OFFICIAL_MAINTENANCE_PLAN = {
  name: 'Cloud Care & System Maintenance',
  standardFee: 150,
  adhocRatePerEdit: 50,
  interval: 'monthly' as const,
  billingDayOfMonth: 1,
  monthlySessionsIncluded: 5,
  maxEditsPerSession: 1,
  description: 'Continuous cloud monitoring, Vercel domain & SSL setup, and up to 5 website update or overhaul requests per month (or flat $50/request pay-as-you-go).',
  deliverables: [
    'Vercel Deployment & Custom Domain DNS Routing',
    'Automated TLS/SSL Certificate Renewals & HTTPS Configuration',
    'Dedicated Cloud Infrastructure Monitoring (Firebase / Firestore)',
    'Security Patching & Third-Party API Compatibility (Stripe, Shippo, SMTP)',
    'Up to 5 Dedicated Website Update or Overhaul Requests / Month',
    'Pay-As-You-Go Available: Flat $50 per update/overhaul request without retainer',
    'Priority Technical Support (24 business hour response time)'
  ]
};

export const SUGGESTED_AGREEMENT_TITLES = [
  'Cloud Care & System Maintenance',
  'Complimentary Cloud Care',
  'Website & Cloud Care',
  'Technical Maintenance SLA',
  'Custom Advisory & Growth'
];

export interface SlaSessionLog {
  id: string;
  date: string;
  editsHandled: number;
  summary: string;
  loggedBy?: string;
  timestamp: string;
}

export interface RetainerContractOption {
  id: string;
  contractNumber: string;
  title: string;
  category: string;
  status: string;
  clientName: string;
  clientEmail: string;
  customerId?: string;
  signedAt?: any;
  content?: string;
}

export interface RetainerInvoiceOption {
  id: string;
  invoiceNumber: string;
  totalAmount: number;
  paidAmount?: number;
  status: string;
  clientName: string;
  clientEmail: string;
  dueDate?: string;
  items?: Array<{ description: string; quantity: number; unitPrice: number; total: number }>;
  notes?: string;
  contractId?: string;
  contractNumber?: string;
}

export interface AgencySubscriptionRecord {
  id: string;
  clientName: string;
  clientCompany?: string;
  projectName?: string; // e.g. "Hair Salon & Booking Portal", "D2C Merch Store"
  projectSlug?: string; // e.g. "hair-salon", "merch-store"
  clientEmail: string;
  clientPhone?: string;
  customerId?: string;
  contractRef?: string;
  contractId?: string;
  contractTitle?: string;
  contractStatus?: string;
  invoiceRef?: string;
  invoiceId?: string;
  invoiceNumber?: string;
  invoiceAmount?: number;
  invoiceStatus?: string;
  repo?: string; // e.g. "msealy758/aamzniggrace758"
  domain?: string; // e.g. "amazinggrace758.com"
  planId: string;
  planName: string;
  amount: number;
  interval: 'monthly' | 'quarterly' | 'yearly';
  billingDayOfMonth: number;
  status: 'active' | 'renewing_soon' | 'past_due' | 'paused' | 'cancelled';
  startDate: string;
  renewalDate: string;
  paymentMethod: 'stripe' | 'invoice' | 'ach' | 'manual';
  stripeSubscriptionId?: string;
  stripePaymentLink?: string;
  monthlySessionsIncluded: number;
  monthlySessionsUsed: number;
  maxEditsPerSession: number;
  sessionLogs?: SlaSessionLog[];
  notes?: string;
  configuredModules?: string[]; // Licensed modules authorized for this deployment
  allowCustomModules?: boolean; // Whether the client can register custom dynamic data modules
  createdAt: any;
  updatedAt?: any;
}

export interface BcosModuleDef {
  id: string;
  label: string;
  category: 'commerce' | 'clients' | 'operations' | 'marketing' | 'staff' | 'system';
  categoryLabel: string;
}

export const BCOS_ALL_MODULES: BcosModuleDef[] = [
  // Commerce & Revenue
  { id: 'pos', label: 'Point of Sale (POS)', category: 'commerce', categoryLabel: 'Commerce & Revenue' },
  { id: 'orders', label: 'Online Store & Orders', category: 'commerce', categoryLabel: 'Commerce & Revenue' },
  { id: 'invoices', label: 'Digital Invoices & Estimates', category: 'commerce', categoryLabel: 'Commerce & Revenue' },
  { id: 'inventory', label: 'Inventory & Barcode SKU', category: 'commerce', categoryLabel: 'Commerce & Revenue' },
  { id: 'subscriptions', label: 'Memberships & VIP Tiers', category: 'commerce', categoryLabel: 'Commerce & Revenue' },
  { id: 'gift_cards', label: 'Gift Cards & Loyalty Vouchers', category: 'commerce', categoryLabel: 'Commerce & Revenue' },
  { id: 'discounts', label: 'Promo Codes & Discounts', category: 'commerce', categoryLabel: 'Commerce & Revenue' },
  { id: 'd2c_content', label: 'Direct-to-Consumer (D2C) Drops', category: 'commerce', categoryLabel: 'Commerce & Revenue' },
  { id: 'menu', label: 'Restaurant Digital Menu', category: 'commerce', categoryLabel: 'Commerce & Revenue' },

  // Clients & Communication
  { id: 'crm', label: 'Customer Database (CRM)', category: 'clients', categoryLabel: 'Clients & Communication' },
  { id: 'chats', label: 'Live Staff Chat Inbox', category: 'clients', categoryLabel: 'Clients & Communication' },
  { id: 'video_rooms', label: 'Video Conferencing Rooms', category: 'clients', categoryLabel: 'Clients & Communication' },
  { id: 'reviews', label: 'Customer Reviews & Feedback', category: 'clients', categoryLabel: 'Clients & Communication' },
  { id: 'forms', label: 'Custom Forms & Intakes', category: 'clients', categoryLabel: 'Clients & Communication' },
  { id: 'card', label: 'Smart NFC Digital Card', category: 'clients', categoryLabel: 'Clients & Communication' },

  // Operations & Logistics
  { id: 'booking', label: 'Appointments & Booking Calendar', category: 'operations', categoryLabel: 'Operations & Logistics' },
  { id: 'events', label: 'Events & Ticketing', category: 'operations', categoryLabel: 'Operations & Logistics' },
  { id: 'ticket_scanner', label: 'QR Door Scanner', category: 'operations', categoryLabel: 'Operations & Logistics' },
  { id: 'fulfillment', label: 'Order Fulfillment & Packing Slips', category: 'operations', categoryLabel: 'Operations & Logistics' },
  { id: 'deliveries', label: 'Delivery & Driver Dispatch', category: 'operations', categoryLabel: 'Operations & Logistics' },
  { id: 'location', label: 'Branch & Location Switcher', category: 'operations', categoryLabel: 'Operations & Logistics' },

  // Marketing & Growth
  { id: 'email_blasts', label: 'Email Marketing Blasts', category: 'marketing', categoryLabel: 'Marketing & Growth' },
  { id: 'sms_blasts', label: 'SMS Marketing Blasts', category: 'marketing', categoryLabel: 'Marketing & Growth' },
  { id: 'social_media', label: 'Social Media Auto-Publishing', category: 'marketing', categoryLabel: 'Marketing & Growth' },
  { id: 'blog', label: 'SEO Blog & Article CMS', category: 'marketing', categoryLabel: 'Marketing & Growth' },
  { id: 'ai_assistant', label: 'AI Operations & Auto-Followups', category: 'marketing', categoryLabel: 'Marketing & Growth' },

  // Staff & Workplace
  { id: 'timeclock', label: 'Employee Shift Time Clock', category: 'staff', categoryLabel: 'Staff & Workplace' },
  { id: 'payroll', label: 'Staff Payroll Calculation', category: 'staff', categoryLabel: 'Staff & Workplace' },

  // System & Tools
  { id: 'settings', label: 'System & Platform Settings', category: 'system', categoryLabel: 'System & Tools' },
  { id: 'contracts', label: 'Digital Contracts & Signatures', category: 'system', categoryLabel: 'System & Tools' },
  { id: 'agency_subscriptions', label: 'Agency Retainers & Cloud Care', category: 'system', categoryLabel: 'System & Tools' },
  { id: 'upstream_sync', label: 'Upstream Engine Sync Gateway', category: 'system', categoryLabel: 'System & Tools' },
];

export const BCOS_ALL_MODULE_IDS = BCOS_ALL_MODULES.map(m => m.id);

export const BCOS_MODULE_PRESETS = [
  {
    id: 'all',
    label: 'All Modules (Grandfathered / Enterprise)',
    description: 'Enables all operational modules across the entire business OS',
    modules: BCOS_ALL_MODULE_IDS
  },
  {
    id: 'core',
    label: 'Foundational Core',
    description: 'CRM, Live Chat Inbox, AI Operations, Forms & Platform Settings',
    modules: ['chats', 'crm', 'ai_assistant', 'forms', 'settings']
  },
  {
    id: 'services',
    label: 'Services & Appointments',
    description: 'Core + Booking, Invoices, Contracts, Reviews & Video Rooms',
    modules: ['chats', 'crm', 'ai_assistant', 'booking', 'invoices', 'contracts', 'reviews', 'video_rooms', 'forms', 'settings']
  },
  {
    id: 'commerce',
    label: 'Retail & E-Commerce',
    description: 'Core + POS, Inventory, Orders, Invoices, Discounts & Fulfillment',
    modules: ['chats', 'crm', 'ai_assistant', 'inventory', 'pos', 'orders', 'invoices', 'discounts', 'fulfillment', 'deliveries', 'settings']
  },
  {
    id: 'hospitality',
    label: 'Restaurant & Events',
    description: 'Core + Digital Menu, Events, Ticket Scanner, Orders & Deliveries',
    modules: ['chats', 'crm', 'ai_assistant', 'menu', 'events', 'ticket_scanner', 'deliveries', 'orders', 'pos', 'settings']
  }
];

interface CrmCustomerSummary {
  id: string;
  name: string;
  email: string;
  phone?: string;
  company?: string;
  repo?: string;
  domain?: string;
}

export function AgencySubscriptionsModule({ adminEmail }: { adminEmail?: string }) {
  const [subscriptions, setSubscriptions] = useState<AgencySubscriptionRecord[]>([]);
  const [crmCustomers, setCrmCustomers] = useState<CrmCustomerSummary[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'renewing_soon' | 'past_due' | 'paused' | 'cancelled'>('all');
  const [loading, setLoading] = useState(true);

  // Modal State - Create / Edit Retainer
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingSub, setEditingSub] = useState<AgencySubscriptionRecord | null>(null);

  // Form Fields
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [clientSearchQuery, setClientSearchQuery] = useState('');
  const [clientName, setClientName] = useState('');
  const [clientCompany, setClientCompany] = useState('');
  const [projectName, setProjectName] = useState('');
  const [projectSlug, setProjectSlug] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [repo, setRepo] = useState('');
  const [domain, setDomain] = useState('');
  const [selectedTierId, setSelectedTierId] = useState<string>('custom');
  const [planName, setPlanName] = useState('Website & Cloud Care');
  const [amount, setAmount] = useState<number>(0);
  const [interval, setInterval] = useState<'monthly' | 'quarterly' | 'yearly'>('monthly');
  const [billingDayOfMonth, setBillingDayOfMonth] = useState<number>(1);
  const [status, setStatus] = useState<'active' | 'renewing_soon' | 'past_due' | 'paused' | 'cancelled'>('active');
  const [startDate, setStartDate] = useState(new Date().toISOString().split('T')[0]);
  const [renewalDate, setRenewalDate] = useState(() => {
    const d = new Date();
    d.setMonth(d.getMonth() + 1);
    return d.toISOString().split('T')[0];
  });
  const [paymentMethod, setPaymentMethod] = useState<'stripe' | 'invoice' | 'ach' | 'manual'>('invoice');
  const [contractRef, setContractRef] = useState('');
  const [contractId, setContractId] = useState('');
  const [contractTitle, setContractTitle] = useState('');
  const [contractStatus, setContractStatus] = useState('');
  const [invoiceRef, setInvoiceRef] = useState('');
  const [invoiceId, setInvoiceId] = useState('');
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [invoiceAmount, setInvoiceAmount] = useState<number | undefined>(undefined);
  const [invoiceStatus, setInvoiceStatus] = useState('');
  const [allContracts, setAllContracts] = useState<RetainerContractOption[]>([]);
  const [allInvoices, setAllInvoices] = useState<RetainerInvoiceOption[]>([]);
  const [previewingContract, setPreviewingContract] = useState<RetainerContractOption | null>(null);
  const [previewingInvoice, setPreviewingInvoice] = useState<RetainerInvoiceOption | null>(null);
  const [customSowMode, setCustomSowMode] = useState(false);
  const [customInvoiceMode, setCustomInvoiceMode] = useState(false);
  const [stripePaymentLink, setStripePaymentLink] = useState('');
  const [stripeSubscriptionId, setStripeSubscriptionId] = useState('');
  const [monthlySessionsIncluded, setMonthlySessionsIncluded] = useState<number>(3);
  const [monthlySessionsUsed, setMonthlySessionsUsed] = useState<number>(0);
  const [maxEditsPerSession, setMaxEditsPerSession] = useState<number>(15);
  const [notes, setNotes] = useState('');
  const [configuredModules, setConfiguredModules] = useState<string[]>(BCOS_ALL_MODULE_IDS);
  const [allowCustomModules, setAllowCustomModules] = useState<boolean>(true);
  const [isSaving, setIsSaving] = useState(false);

  // Modal State - Log SLA Session
  const [sessionLogSub, setSessionLogSub] = useState<AgencySubscriptionRecord | null>(null);
  const [logSummary, setLogSummary] = useState('');
  const [logEditsCount, setLogEditsCount] = useState<number>(1);
  const [isLoggingSession, setIsLoggingSession] = useState(false);

  // Copy feedback
  const [copiedLink, setCopiedLink] = useState<string | null>(null);

  // Engine Gateway Modal State
  const [showEngineGatewayModal, setShowEngineGatewayModal] = useState(false);
  const [engineModalDomain, setEngineModalDomain] = useState('');
  const [engineModalEndpoint, setEngineModalEndpoint] = useState<'engine-update' | 'verify-license'>('engine-update');
  const [engineModalTarget, setEngineModalTarget] = useState<'live' | 'local'>('live');
  const [engineModalTesting, setEngineModalTesting] = useState(false);
  const [engineModalResult, setEngineModalResult] = useState<any>(null);

  const handleRunEngineModalTest = async (testTarget?: string, endpointOverride?: 'engine-update' | 'verify-license') => {
    setEngineModalTesting(true);
    setEngineModalResult(null);
    const targetToTest = (testTarget !== undefined ? testTarget : engineModalDomain).trim();
    const endpoint = endpointOverride || engineModalEndpoint;
    const startTime = Date.now();
    try {
      const baseUrl = engineModalTarget === 'live' ? 'https://www.seventy1.net' : window.location.origin;
      let queryParam = '';
      if (targetToTest) {
        if (targetToTest.includes('/')) {
          queryParam = `&repo=${encodeURIComponent(targetToTest)}`;
        } else {
          queryParam = `&domain=${encodeURIComponent(targetToTest)}`;
        }
      }
      const url = `${baseUrl}/api/router?path=${endpoint}${queryParam}`;

      const res = await fetch(url, { method: 'GET' });
      const latencyMs = Date.now() - startTime;
      const data = await res.json().catch(() => ({ raw: 'Non-JSON response' }));

      setEngineModalResult({
        status: res.status,
        statusText: res.statusText,
        ok: res.ok,
        latencyMs,
        data,
        targetUrl: url,
        timestamp: new Date().toLocaleTimeString()
      });
    } catch (err: any) {
      setEngineModalResult({
        status: 0,
        statusText: 'Network / Fetch Error',
        ok: false,
        latencyMs: Date.now() - startTime,
        data: { error: err.message || 'Failed to reach gateway' },
        targetUrl: engineModalTarget === 'live' ? `https://www.seventy1.net/api/router?path=${endpoint}` : `/api/router?path=${endpoint}`,
        timestamp: new Date().toLocaleTimeString()
      });
    } finally {
      setEngineModalTesting(false);
    }
  };

  // 1. Subscribe to agency_subscriptions with seamless fallback/merge to legacy subscriptions collection
  // 1. Subscribe to agency_subscriptions collection strictly
  useEffect(() => {
    const q = query(collection(db, 'agency_subscriptions'));
    const unsub = onSnapshot(q, (snapshot) => {
      const records = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as AgencySubscriptionRecord));
      records.sort((a, b) => (a.renewalDate || '').localeCompare(b.renewalDate || ''));
      setSubscriptions(records);
      setLoading(false);
    }, (err) => {
      console.error("Error fetching agency subscriptions:", err);
      setLoading(false);
    });

    return () => unsub();
  }, []);

  // 2. Subscribe to pos_customers for CRM autofill
  useEffect(() => {
    const q = query(collection(db, 'pos_customers'));
    const unsub = onSnapshot(q, (snapshot) => {
      const list = snapshot.docs.map(d => {
        const data = d.data();
        const displayName = data.name || (data.firstName ? `${data.firstName} ${data.lastName || ''}`.trim() : d.id);
        return {
          id: d.id,
          name: displayName,
          email: data.email || d.id,
          phone: data.phone || '',
          company: data.company || '',
          repo: data.repo || '',
          domain: data.domain || '',
        } as CrmCustomerSummary;
      });
      setCrmCustomers(list);
    }, (err) => console.warn("CRM customers warning:", err));

    return () => unsub();
  }, []);

  // 3. Subscribe to contracts (Statements of Work & MSAs)
  useEffect(() => {
    const q = query(collection(db, 'contracts'));
    const unsub = onSnapshot(q, (snapshot) => {
      const list = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as RetainerContractOption));
      setAllContracts(list);
    }, (err) => console.warn("Contracts listener notice:", err));
    return () => unsub();
  }, []);

  // 4. Subscribe to invoices
  useEffect(() => {
    const q = query(collection(db, 'invoices'));
    const unsub = onSnapshot(q, (snapshot) => {
      const list = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as RetainerInvoiceOption));
      setAllInvoices(list);
    }, (err) => console.warn("Invoices listener notice:", err));
    return () => unsub();
  }, []);

  // Customer-filtered contracts (SOWs & Agreements)
  const customerContracts = useMemo(() => {
    const targetEmail = clientEmail.toLowerCase().trim();
    if (!targetEmail && !selectedCustomerId) return [];
    return allContracts.filter(c => {
      const emailMatches = targetEmail && c.clientEmail?.toLowerCase().trim() === targetEmail;
      const idMatches = selectedCustomerId && c.customerId === selectedCustomerId;
      return emailMatches || idMatches;
    });
  }, [allContracts, clientEmail, selectedCustomerId]);

  // Customer-filtered invoices
  const customerInvoices = useMemo(() => {
    const targetEmail = clientEmail.toLowerCase().trim();
    if (!targetEmail) return [];
    return allInvoices.filter(inv => inv.clientEmail?.toLowerCase().trim() === targetEmail);
  }, [allInvoices, clientEmail]);

  // Open Create Modal (100% Discretionary)
  const openCreateModal = () => {
    setEditingSub(null);
    setSelectedCustomerId('');
    setClientSearchQuery('');
    setClientName('');
    setClientCompany('');
    setProjectName('');
    setProjectSlug('');
    setClientEmail('');
    setClientPhone('');
    setRepo('');
    setDomain('');
    setSelectedTierId('cloud_care');
    setPlanName(OFFICIAL_MAINTENANCE_PLAN.name);
    setAmount(0); // Free/Complimentary by default, or $150
    setInterval('monthly');
    setStatus('active');
    const today = new Date().toISOString().split('T')[0];
    setStartDate(today);
    const nextMonth = new Date();
    nextMonth.setMonth(nextMonth.getMonth() + 1);
    setRenewalDate(nextMonth.toISOString().split('T')[0]);
    setBillingDayOfMonth(1);
    setPaymentMethod('manual');
    setContractRef('');
    setContractId('');
    setContractTitle('');
    setContractStatus('');
    setCustomSowMode(false);
    setInvoiceRef('');
    setInvoiceId('');
    setInvoiceNumber('');
    setInvoiceAmount(undefined);
    setInvoiceStatus('');
    setCustomInvoiceMode(false);
    setStripePaymentLink('');
    setStripeSubscriptionId('');
    setMonthlySessionsIncluded(OFFICIAL_MAINTENANCE_PLAN.monthlySessionsIncluded);
    setMonthlySessionsUsed(0);
    setMaxEditsPerSession(OFFICIAL_MAINTENANCE_PLAN.maxEditsPerSession);
    setNotes('');
    setConfiguredModules(BCOS_ALL_MODULE_IDS);
    setAllowCustomModules(true);
    setIsModalOpen(true);
  };

  // Open Edit Modal
  const openEditModal = (sub: AgencySubscriptionRecord) => {
    setEditingSub(sub);
    setSelectedCustomerId(sub.customerId || '');
    setClientSearchQuery('');
    setClientName(sub.clientName || '');
    setClientCompany(sub.clientCompany || '');
    setProjectName(sub.projectName || '');
    setProjectSlug(sub.projectSlug || '');
    setClientEmail(sub.clientEmail || '');
    setClientPhone(sub.clientPhone || '');
    setRepo(sub.repo || '');
    setDomain(sub.domain || '');
    setSelectedTierId(sub.planId || 'custom');
    setPlanName(sub.planName || OFFICIAL_MAINTENANCE_PLAN.name);
    setAmount(sub.amount !== undefined ? sub.amount : 0);
    setInterval(sub.interval || 'monthly');
    setBillingDayOfMonth(sub.billingDayOfMonth || 1);
    setStatus(sub.status || 'active');
    setStartDate(sub.startDate || '');
    setRenewalDate(sub.renewalDate || '');
    setPaymentMethod(sub.paymentMethod || (sub.amount === 0 ? 'manual' : 'invoice'));
    setContractRef(sub.contractRef || '');
    setContractId(sub.contractId || '');
    setContractTitle(sub.contractTitle || '');
    setContractStatus(sub.contractStatus || '');
    setCustomSowMode(Boolean(sub.contractRef && !sub.contractId));
    setInvoiceRef(sub.invoiceRef || '');
    setInvoiceId(sub.invoiceId || '');
    setInvoiceNumber(sub.invoiceNumber || sub.invoiceRef || '');
    setInvoiceAmount(sub.invoiceAmount);
    setInvoiceStatus(sub.invoiceStatus || '');
    setCustomInvoiceMode(Boolean(sub.invoiceRef && !sub.invoiceId));
    setStripePaymentLink(sub.stripePaymentLink || '');
    setStripeSubscriptionId(sub.stripeSubscriptionId || '');
    setMonthlySessionsIncluded(sub.monthlySessionsIncluded ?? 5);
    setMonthlySessionsUsed(sub.monthlySessionsUsed ?? 0);
    setMaxEditsPerSession(sub.maxEditsPerSession ?? 1);
    setNotes(sub.notes || '');
    setConfiguredModules(sub.configuredModules && sub.configuredModules.length > 0 ? sub.configuredModules : BCOS_ALL_MODULE_IDS);
    setAllowCustomModules(sub.allowCustomModules !== false);
    setIsModalOpen(true);
  };

  // Handle CRM customer autocomplete selection (with SOW & Invoice auto-linking)
  const handleSelectCrmCustomer = (c: CrmCustomerSummary) => {
    setSelectedCustomerId(c.id);
    setClientName(c.name);
    setClientEmail(c.email);
    setClientPhone(c.phone || '');
    setClientCompany(c.company || '');
    if (c.repo) setRepo(c.repo);
    if (c.domain) setDomain(c.domain);
    setClientSearchQuery('');

    // Auto-discover customer's Statement of Work / Contract
    const targetEmail = c.email.toLowerCase().trim();
    const customerSows = allContracts.filter(ct => 
      (targetEmail && ct.clientEmail?.toLowerCase().trim() === targetEmail) ||
      ct.customerId === c.id
    );
    if (customerSows.length > 0) {
      // Prioritize signed Statement of Work or MSA
      const bestSow = customerSows.find(ct => ct.category === 'sow' || ct.title?.toLowerCase().includes('statement of work') || ct.status === 'signed') || customerSows[0];
      setContractRef(bestSow.contractNumber || bestSow.title);
      setContractId(bestSow.id);
      setContractTitle(bestSow.title);
      setContractStatus(bestSow.status);
      setCustomSowMode(false);
    }

    // Auto-discover customer's Implementation Invoice
    const customerInvs = allInvoices.filter(inv => inv.clientEmail?.toLowerCase().trim() === targetEmail);
    if (customerInvs.length > 0) {
      const bestInv = customerInvs[0];
      setInvoiceRef(bestInv.invoiceNumber || bestInv.id);
      setInvoiceId(bestInv.id);
      setInvoiceNumber(bestInv.invoiceNumber || bestInv.id);
      setInvoiceAmount(bestInv.totalAmount);
      setInvoiceStatus(bestInv.status);
      setCustomInvoiceMode(false);
    }
  };

  // Save Retainer
  const handleSaveRetainer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientName.trim() || !clientEmail.trim() || amount < 0 || isNaN(amount)) {
      alert("Client Name and Email are required, and Retainer Amount cannot be negative.");
      return;
    }

    setIsSaving(true);
    try {
      const cleanRepo = repo.trim().replace(/^https?:\/\/github\.com\//, '');
      const cleanDomain = domain.trim().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
      const cleanProjectSlug = (projectSlug.trim() || projectName.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '-').replace(/-+/g, '-')).replace(/^-|-$/g, '');

      const rawDocData: Record<string, any> = {
        clientName: clientName.trim(),
        clientCompany: clientCompany.trim() || null,
        projectName: projectName.trim() || null,
        projectSlug: cleanProjectSlug || null,
        clientEmail: clientEmail.toLowerCase().trim(),
        clientPhone: clientPhone.trim() || null,
        customerId: selectedCustomerId.trim() || null,
        contractRef: contractRef.trim() || null,
        contractId: contractId.trim() || null,
        contractTitle: contractTitle.trim() || null,
        contractStatus: contractStatus.trim() || null,
        invoiceRef: invoiceRef.trim() || null,
        invoiceId: invoiceId.trim() || null,
        invoiceNumber: invoiceNumber.trim() || (invoiceRef.trim() || null),
        invoiceAmount: invoiceAmount !== undefined ? Number(invoiceAmount) : null,
        invoiceStatus: invoiceStatus.trim() || null,
        repo: cleanRepo || null,
        domain: cleanDomain || null,
        planId: selectedTierId,
        planName: planName.trim(),
        amount: Number(amount),
        interval,
        billingDayOfMonth: Number(billingDayOfMonth) || 1,
        status,
        startDate,
        renewalDate,
        paymentMethod,
        stripeSubscriptionId: stripeSubscriptionId.trim() || null,
        stripePaymentLink: stripePaymentLink.trim() || null,
        monthlySessionsIncluded: Number(monthlySessionsIncluded),
        monthlySessionsUsed: Number(monthlySessionsUsed),
        maxEditsPerSession: Number(maxEditsPerSession),
        notes: notes.trim() || null,
        configuredModules: configuredModules || BCOS_ALL_MODULE_IDS,
        allowCustomModules: allowCustomModules !== false,
        updatedAt: serverTimestamp(),
      };

      // Strip any accidental undefined fields before Firestore setDoc
      const cleanDocData: Record<string, any> = {};
      Object.keys(rawDocData).forEach(key => {
        if (rawDocData[key] !== undefined) {
          cleanDocData[key] = rawDocData[key];
        }
      });

      // 1. Save in agency_subscriptions (support multiple sites per client email via cleanProjectSlug)
      const baseId = cleanRepo || cleanDomain || (cleanProjectSlug ? `${clientEmail}_${cleanProjectSlug}` : clientEmail);
      const docId = editingSub ? editingSub.id : baseId.replace(/[\/\.]/g, '_').toLowerCase();
      await setDoc(doc(db, 'agency_subscriptions', docId), {
        ...cleanDocData,
        createdAt: editingSub?.createdAt || serverTimestamp(),
        sessionLogs: editingSub?.sessionLogs || []
      }, { merge: true });

      setIsModalOpen(false);
    } catch (err: any) {
      console.error("Error saving retainer:", err);
      alert("Failed to save retainer: " + err.message);
    } finally {
      setIsSaving(false);
    }
  };

  // Delete Retainer
  const handleDeleteRetainer = async (sub: AgencySubscriptionRecord) => {
    if (!confirm(`Are you sure you want to delete the retainer for "${sub.clientName}" (${sub.clientCompany || sub.clientEmail})?`)) return;
    try {
      await deleteDoc(doc(db, 'agency_subscriptions', sub.id));
    } catch (err: any) {
      alert("Failed to delete retainer: " + err.message);
    }
  };

  // Quick Status Toggle (Pause / Resume)
  const handleToggleStatus = async (sub: AgencySubscriptionRecord) => {
    const newStatus = sub.status === 'paused' ? 'active' : 'paused';
    try {
      await updateDoc(doc(db, 'agency_subscriptions', sub.id), {
        status: newStatus,
        updatedAt: serverTimestamp()
      });
    } catch (err: any) {
      alert("Failed to update status: " + err.message);
    }
  };

  // Quick 1-Month Renewal Advance
  const handleAdvanceRenewal = async (sub: AgencySubscriptionRecord) => {
    const current = new Date(sub.renewalDate || new Date());
    if (sub.interval === 'yearly') {
      current.setFullYear(current.getFullYear() + 1);
    } else if (sub.interval === 'quarterly') {
      current.setMonth(current.getMonth() + 3);
    } else {
      current.setMonth(current.getMonth() + 1);
    }
    const nextDateStr = current.toISOString().split('T')[0];

    try {
      await updateDoc(doc(db, 'agency_subscriptions', sub.id), {
        renewalDate: nextDateStr,
        status: 'active',
        monthlySessionsUsed: 0,
        updatedAt: serverTimestamp()
      });
    } catch (err: any) {
      alert("Failed to advance renewal: " + err.message);
    }
  };

  // Log SLA Session
  const handleSaveSlaLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sessionLogSub || !logSummary.trim()) return;

    setIsLoggingSession(true);
    try {
      const newLog: SlaSessionLog = {
        id: `sla_${Date.now()}`,
        date: new Date().toISOString().split('T')[0],
        editsHandled: Number(logEditsCount) || 1,
        summary: logSummary.trim(),
        loggedBy: adminEmail || 'Admin',
        timestamp: new Date().toISOString()
      };

      const updatedLogs = [...(sessionLogSub.sessionLogs || []), newLog];
      const newSessionsUsed = (sessionLogSub.monthlySessionsUsed || 0) + 1;

      await updateDoc(doc(db, 'agency_subscriptions', sessionLogSub.id), {
        sessionLogs: updatedLogs,
        monthlySessionsUsed: newSessionsUsed,
        updatedAt: serverTimestamp()
      });

      setSessionLogSub(null);
      setLogSummary('');
      setLogEditsCount(1);
    } catch (err: any) {
      alert("Failed to log SLA session: " + err.message);
    } finally {
      setIsLoggingSession(false);
    }
  };

  // Copy Link helper
  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedLink(id);
    setTimeout(() => setCopiedLink(null), 2000);
  };

  // Filtered client list for autocomplete
  const filteredCrmOptions = useMemo(() => {
    if (!clientSearchQuery.trim()) return [];
    const q = clientSearchQuery.toLowerCase();
    return crmCustomers.filter(c => 
      c.name.toLowerCase().includes(q) || 
      c.email.toLowerCase().includes(q) || 
      (c.company && c.company.toLowerCase().includes(q))
    ).slice(0, 5);
  }, [crmCustomers, clientSearchQuery]);

  // Financial Metrics Calculation
  const metrics = useMemo(() => {
    const activeSubs = subscriptions.filter(s => s.status === 'active' || s.status === 'renewing_soon');
    const freeCount = activeSubs.filter(s => s.amount === 0).length;
    const paidCount = activeSubs.filter(s => s.amount > 0).length;
    
    const mrr = activeSubs.reduce((sum, s) => {
      if (s.interval === 'yearly') return sum + (s.amount / 12);
      if (s.interval === 'quarterly') return sum + (s.amount / 3);
      return sum + s.amount;
    }, 0);

    const arr = mrr * 12;

    const now = new Date();
    const in14Days = new Date();
    in14Days.setDate(now.getDate() + 14);

    const upcomingCount = subscriptions.filter(s => {
      if (s.status === 'cancelled' || s.status === 'paused') return false;
      if (!s.renewalDate) return false;
      const d = new Date(s.renewalDate);
      return d >= now && d <= in14Days;
    }).length;

    return {
      activeCount: activeSubs.length,
      freeCount,
      paidCount,
      totalCount: subscriptions.length,
      mrr,
      arr,
      upcomingCount
    };
  }, [subscriptions]);

  // Filtered Retainers Table
  const filteredSubscriptions = useMemo(() => {
    return subscriptions.filter(s => {
      const matchesSearch = !searchQuery.trim() || (
        s.clientName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        s.clientEmail?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        s.clientCompany?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        s.projectName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        s.projectSlug?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        s.planName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        s.repo?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        s.domain?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        s.contractRef?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        s.invoiceRef?.toLowerCase().includes(searchQuery.toLowerCase())
      );

      const matchesStatus = statusFilter === 'all' || s.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [subscriptions, searchQuery, statusFilter]);

  return (
    <div className="flex-1 w-full h-full min-h-0 overflow-y-auto overscroll-contain bg-surface-950 p-4 sm:p-6 md:p-8 pb-32 md:pb-12 custom-scrollbar space-y-6">
      
      {/* ─── Top Header ────────────────────────────────────────── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-surface-900/90 border border-surface-800 p-6 rounded-2xl shadow-xl">
        <div className="flex items-center gap-4">
          <div className="p-3 bg-emerald-500/10 text-emerald-400 rounded-xl border border-emerald-500/20 shrink-0 shadow-inner">
            <ShieldCheck className="w-8 h-8" />
          </div>
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                Agency Sovereignty Hub
              </span>
              <span className="text-xs text-surface-400 font-medium">
                {siteConfig.legalName || 'Seventy One Services LLC'}
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-surface-100 tracking-tight">
              Client Retainers & Subscriptions
            </h1>
            <p className="text-sm text-surface-400 mt-1">
              Manage B2B recurring Cloud Care retainers, client GitHub repos, engine update syncs, and SLA allocations.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={() => {
              setShowEngineGatewayModal(true);
              if (!engineModalResult) {
                handleRunEngineModalTest('');
              }
            }}
            className="flex items-center justify-center gap-2 bg-surface-800 hover:bg-surface-750 text-surface-200 border border-surface-700 font-bold px-4 py-3 rounded-xl transition-all text-sm cursor-pointer shadow-sm"
            title="Test Sovereign Engine Gateway Router (https://www.seventy1.net/api/router?path=engine-update)"
          >
            <Activity className="w-4 h-4 text-emerald-400" />
            <span>Test Engine Gateway</span>
          </button>
          <button
            onClick={openCreateModal}
            className="flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-5 py-3 rounded-xl transition-all shadow-lg shadow-emerald-950/40 shrink-0 text-sm cursor-pointer"
          >
            <Plus className="w-4 h-4" /> New Client Retainer
          </button>
        </div>
      </div>

      {/* Decoupled Sovereign Visual Component: AgencySubscriptionsStatsView (protected from upstream overwrites) */}
      <AgencySubscriptionsStatsView metrics={metrics} />

      {/* ─── Search & Status Filters ─────────────────────────────── */}
      <div className="bg-surface-900 border border-surface-800 p-4 rounded-xl flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 absolute left-3 top-3 text-surface-400" />
          <input
            type="text"
            placeholder="Search client, company, repo, domain..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-surface-950 border border-surface-800 rounded-lg text-sm text-surface-100 placeholder-surface-500 focus:outline-none focus:border-emerald-500"
          />
        </div>

        <div className="flex items-center gap-2 overflow-x-auto w-full md:w-auto pb-1 md:pb-0">
          {(['all', 'active', 'renewing_soon', 'past_due', 'paused', 'cancelled'] as const).map(st => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold uppercase tracking-wider whitespace-nowrap transition-colors ${
                statusFilter === st 
                  ? 'bg-emerald-500 text-surface-950 shadow-sm' 
                  : 'bg-surface-950 text-surface-400 hover:text-surface-200 border border-surface-800'
              }`}
            >
              {st === 'renewing_soon' ? 'Renewing Soon' : st === 'past_due' ? 'Past Due' : st}
            </button>
          ))}
        </div>
      </div>

      {/* ─── Retainers List ───────────────────────────────────────── */}
      {loading ? (
        <div className="py-16 text-center text-surface-500 flex items-center justify-center gap-2">
          <RefreshCw className="w-5 h-5 animate-spin text-emerald-500" /> Loading agency retainers...
        </div>
      ) : filteredSubscriptions.length === 0 ? (
        <div className="bg-surface-900 border border-surface-800 p-12 rounded-2xl text-center space-y-3">
          <div className="w-12 h-12 rounded-full bg-emerald-500/10 text-emerald-400 flex items-center justify-center mx-auto border border-emerald-500/20">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <h3 className="text-lg font-bold text-surface-200">No Client Retainers Found</h3>
          <p className="text-sm text-surface-400 max-w-md mx-auto">
            {searchQuery || statusFilter !== 'all' 
              ? 'No retainer contracts match your current search and filter criteria.' 
              : 'You have not enrolled any clients into recurring retainers yet. Click "New Client Retainer" above to set up your first Cloud Care agreement.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {filteredSubscriptions.map(sub => {
            const isPaused = sub.status === 'paused';
            const isPastDue = sub.status === 'past_due';
            const sessionsLeft = Math.max(0, (sub.monthlySessionsIncluded || 0) - (sub.monthlySessionsUsed || 0));

            return (
              <div 
                key={sub.id} 
                className={`bg-surface-900 border rounded-2xl p-5 sm:p-6 transition-all hover:border-surface-700 space-y-4 ${
                  isPastDue 
                    ? 'border-red-500/40 shadow-red-950/20 shadow-lg' 
                    : isPaused 
                    ? 'border-amber-500/30 opacity-80' 
                    : 'border-surface-800'
                }`}
              >
                {/* Header row: Client info & Status */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <h3 className="text-lg font-extrabold text-surface-100 flex items-center gap-2">
                        {sub.clientName}
                      </h3>
                      {sub.clientCompany && (
                        <span className="flex items-center gap-1 text-xs px-2.5 py-0.5 rounded-full bg-surface-800 text-surface-300 border border-surface-700 font-medium">
                          <Building2 className="w-3 h-3 text-primary-400" /> {sub.clientCompany}
                        </span>
                      )}
                      {sub.projectName && (
                        <span className="flex items-center gap-1 text-xs px-2.5 py-0.5 rounded-full bg-violet-500/15 text-violet-300 border border-violet-500/30 font-semibold" title={`Project Slug: ${sub.projectSlug || 'default'}`}>
                          <Layers className="w-3 h-3 text-violet-400" /> Site: {sub.projectName}
                        </span>
                      )}
                      <span className={`text-[10px] uppercase font-bold tracking-wider px-2.5 py-0.5 rounded-full border ${
                        sub.status === 'active' 
                          ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30' 
                          : sub.status === 'renewing_soon'
                          ? 'bg-amber-500/10 text-amber-400 border-amber-500/30'
                          : sub.status === 'past_due'
                          ? 'bg-red-500/10 text-red-400 border-red-500/30'
                          : sub.status === 'paused'
                          ? 'bg-zinc-500/10 text-zinc-400 border-zinc-500/30'
                          : 'bg-surface-800 text-surface-400 border-surface-700'
                      }`}>
                        {sub.status.replace('_', ' ')}
                      </span>
                    </div>

                    <div className="flex items-center gap-4 text-xs text-surface-400 flex-wrap">
                      <span className="flex items-center gap-1"><Mail className="w-3.5 h-3.5" /> {sub.clientEmail}</span>
                      {sub.clientPhone && <span className="flex items-center gap-1"><Phone className="w-3.5 h-3.5" /> {sub.clientPhone}</span>}
                      {sub.domain && (
                        <a
                          href={`https://${sub.domain}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-1 text-emerald-400 hover:underline font-mono"
                          title="Open live client domain"
                        >
                          <Globe className="w-3.5 h-3.5" /> {sub.domain}
                        </a>
                      )}
                      {sub.repo && (
                        <a
                          href={`https://github.com/${sub.repo}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-1 text-primary-400 hover:underline font-mono"
                          title="Open GitHub Sovereign Repository"
                        >
                          <Code2 className="w-3.5 h-3.5" /> {sub.repo}
                        </a>
                      )}
                      {/* Linked Statement of Work (SOW) / Agreement */}
                      {sub.contractRef && (() => {
                        const matchedContract = allContracts.find(c => 
                          (sub.contractId && c.id === sub.contractId) ||
                          c.contractNumber === sub.contractRef ||
                          c.title === sub.contractRef
                        );
                        const isSigned = (matchedContract?.status || sub.contractStatus) === 'signed';
                        const statusLabel = isSigned ? 'Signed' : (matchedContract?.status || sub.contractStatus || 'Draft');
                        return (
                          <button
                            type="button"
                            onClick={() => {
                              if (matchedContract) {
                                setPreviewingContract(matchedContract);
                              } else {
                                setPreviewingContract({
                                  id: sub.contractId || 'custom',
                                  contractNumber: sub.contractRef!,
                                  title: sub.contractTitle || `Agreement ${sub.contractRef}`,
                                  category: 'sow',
                                  status: sub.contractStatus || 'signed',
                                  clientName: sub.clientName,
                                  clientEmail: sub.clientEmail,
                                  content: `Statement of Work reference: ${sub.contractRef}`
                                });
                              }
                            }}
                            className={`flex items-center gap-1 px-2 py-0.5 rounded-lg border text-xs font-mono transition-colors cursor-pointer ${
                              isSigned 
                                ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/20' 
                                : 'bg-amber-500/10 text-amber-300 border-amber-500/30 hover:bg-amber-500/20'
                            }`}
                            title="Click to view Statement of Work / Contract"
                          >
                            <FileCheck className="w-3.5 h-3.5 text-amber-400" />
                            <span>{sub.contractRef}</span>
                            <span className={`text-[10px] px-1.5 py-0.2 rounded font-semibold ${
                              isSigned ? 'bg-emerald-500/20 text-emerald-400' : 'bg-amber-500/20 text-amber-400'
                            }`}>
                              {statusLabel}
                            </span>
                          </button>
                        );
                      })()}

                      {/* Linked Implementation Invoice */}
                      {sub.invoiceRef && (() => {
                        const matchedInvoice = allInvoices.find(inv => 
                          (sub.invoiceId && inv.id === sub.invoiceId) ||
                          inv.invoiceNumber === sub.invoiceRef ||
                          inv.id === sub.invoiceRef
                        );
                        const isPaid = (matchedInvoice?.status || sub.invoiceStatus) === 'paid';
                        const statusLabel = isPaid ? 'Paid' : (matchedInvoice?.status || sub.invoiceStatus || 'Sent');
                        const totalAmt = matchedInvoice?.totalAmount ?? sub.invoiceAmount;
                        return (
                          <button
                            type="button"
                            onClick={() => {
                              if (matchedInvoice) {
                                setPreviewingInvoice(matchedInvoice);
                              } else {
                                setPreviewingInvoice({
                                  id: sub.invoiceId || 'custom',
                                  invoiceNumber: sub.invoiceRef!,
                                  totalAmount: sub.invoiceAmount || 0,
                                  status: sub.invoiceStatus || 'paid',
                                  clientName: sub.clientName,
                                  clientEmail: sub.clientEmail
                                });
                              }
                            }}
                            className={`flex items-center gap-1 px-2 py-0.5 rounded-lg border text-xs font-mono transition-colors cursor-pointer ${
                              isPaid 
                                ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/20' 
                                : 'bg-sky-500/10 text-sky-300 border-sky-500/30 hover:bg-sky-500/20'
                            }`}
                            title="Click to view linked Invoice details"
                          >
                            <Receipt className="w-3.5 h-3.5 text-sky-400" />
                            <span>{sub.invoiceRef}</span>
                            {totalAmt !== undefined && (
                              <span className="text-[11px] text-surface-300 font-bold">${totalAmt.toFixed(2)}</span>
                            )}
                            <span className={`text-[10px] px-1.5 py-0.2 rounded font-semibold ${
                              isPaid ? 'bg-emerald-500/20 text-emerald-400' : 'bg-sky-500/20 text-sky-400'
                            }`}>
                              {statusLabel}
                            </span>
                          </button>
                        );
                      })()}
                      <span className="flex items-center gap-1 text-indigo-400 font-mono text-[11px] bg-indigo-500/10 px-2 py-0.5 rounded border border-indigo-500/20" title="Active configured modules for this client">
                        <Layers className="w-3 h-3 text-indigo-400 shrink-0" />
                        {sub.configuredModules && sub.configuredModules.length > 0 && sub.configuredModules.length < BCOS_ALL_MODULE_IDS.length
                          ? `${sub.configuredModules.length} Modules Active`
                          : 'All Modules (Grandfathered)'}
                      </span>
                    </div>
                  </div>

                  {/* Financials pill */}
                  <div className="text-right sm:self-center">
                    {sub.amount === 0 ? (
                      <div>
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-violet-500/15 text-violet-300 border border-violet-500/30 shadow-sm">
                          <Sparkles className="w-3.5 h-3.5 text-violet-400" /> Free / Complimentary
                        </span>
                        <div className="text-[11px] text-surface-400 mt-1">
                          Cycle: <strong className="text-surface-200">{sub.renewalDate || 'Ongoing'}</strong>
                        </div>
                      </div>
                    ) : (
                      <div>
                        <div className="text-xl font-extrabold text-emerald-400">
                          ${sub.amount.toFixed(2)}
                          <span className="text-xs text-surface-400 font-normal"> / {sub.interval}</span>
                        </div>
                        <div className="text-[11px] text-surface-400 mt-0.5">
                          Next Renewal: <strong className="text-surface-200">{sub.renewalDate || 'N/A'}</strong>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* SLA Tracker & Retainer Plan Summary */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 bg-surface-950 p-4 rounded-xl border border-surface-800/80">
                  <div>
                    <div className="text-[11px] font-semibold text-surface-400 uppercase tracking-wider">Agreed Agreement / Scope</div>
                    <div className="text-sm font-bold text-surface-200 mt-0.5">{sub.planName}</div>
                    <div className="text-xs text-surface-500 capitalize">
                      {sub.amount === 0 ? 'Complimentary SLA (Zero Fee)' : `Billed via ${sub.paymentMethod}`}
                    </div>
                  </div>

                  <div>
                    <div className="text-[11px] font-semibold text-surface-400 uppercase tracking-wider">SLA Update Sessions</div>
                    <div className="text-sm font-bold text-surface-200 mt-0.5 flex items-center gap-2">
                      <span>{sub.monthlySessionsUsed || 0} {sub.monthlySessionsIncluded ? `of ${sub.monthlySessionsIncluded}` : ''} used</span>
                      {sub.monthlySessionsIncluded ? (
                        <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                          sessionsLeft > 0 ? 'bg-emerald-500/20 text-emerald-400' : 'bg-red-500/20 text-red-400'
                        }`}>
                          {sessionsLeft} remaining
                        </span>
                      ) : (
                        <span className="text-[10px] px-2 py-0.5 rounded-full font-medium bg-surface-800 text-surface-400">
                          Flexible / Discretionary
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-surface-500">
                      {sub.maxEditsPerSession ? `Up to ${sub.maxEditsPerSession} edits / session` : 'Discretionary update sessions'}
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2 flex-wrap">
                    <button
                      onClick={() => setSessionLogSub(sub)}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-surface-800 hover:bg-surface-700 text-surface-200 hover:text-white rounded-lg text-xs font-semibold border border-surface-700 transition-colors cursor-pointer"
                      title="Log an SLA update session"
                    >
                      <Clock className="w-3.5 h-3.5 text-primary-400" /> Log Session
                    </button>
                    {sub.repo && (
                      <button
                        onClick={() => handleCopy(`npm run push-client ${sub.repo}`, `push_${sub.id}`)}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-surface-800 hover:bg-surface-700 text-surface-200 hover:text-white rounded-lg text-xs font-semibold border border-surface-700 transition-colors cursor-pointer"
                        title="Copy CLI update command: npm run push-client <repo>"
                      >
                        {copiedLink === `push_${sub.id}` ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Terminal className="w-3.5 h-3.5 text-primary-400" />}
                        <span>{copiedLink === `push_${sub.id}` ? 'Copied CLI!' : 'Push Command'}</span>
                      </button>
                    )}
                    {(sub.domain || sub.repo) && (
                      <button
                        onClick={() => {
                          const target = sub.repo || sub.domain || '';
                          setEngineModalDomain(target);
                          setShowEngineGatewayModal(true);
                          handleRunEngineModalTest(target);
                        }}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-surface-800 hover:bg-surface-700 text-surface-200 hover:text-white rounded-lg text-xs font-semibold border border-surface-700 transition-colors cursor-pointer"
                        title="Test this client's repo/domain against live Sovereign Engine Gateway"
                      >
                        <Activity className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Test Gateway</span>
                      </button>
                    )}
                    {sub.stripePaymentLink && (
                      <button
                        onClick={() => handleCopy(sub.stripePaymentLink!, `sub_${sub.id}`)}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-surface-800 hover:bg-surface-700 text-surface-200 hover:text-white rounded-lg text-xs font-semibold border border-surface-700 transition-colors cursor-pointer"
                        title="Copy Stripe recurring link"
                      >
                        {copiedLink === `sub_${sub.id}` ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                        {copiedLink === `sub_${sub.id}` ? 'Copied' : 'Payment Link'}
                      </button>
                    )}
                  </div>
                </div>

                {/* Session Logs List (if any) */}
                {sub.sessionLogs && sub.sessionLogs.length > 0 && (
                  <div className="pt-2 border-t border-surface-800/60">
                    <div className="text-xs font-semibold text-surface-400 mb-2 flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-surface-500" /> Recent SLA Activity:
                    </div>
                    <div className="space-y-1.5">
                      {sub.sessionLogs.slice(-3).reverse().map(log => (
                        <div key={log.id} className="text-xs bg-surface-950/60 px-3 py-1.5 rounded-lg border border-surface-800 flex items-center justify-between text-surface-300">
                          <span className="truncate mr-2"><strong className="text-surface-100">{log.date}:</strong> {log.summary}</span>
                          <span className="shrink-0 text-surface-500 text-[11px] font-mono">{log.editsHandled} edits</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Action Toolbar */}
                <div className="flex items-center justify-between pt-2 border-t border-surface-800 text-xs">
                  <div className="text-surface-500 italic truncate max-w-sm">
                    {sub.notes ? `Note: ${sub.notes}` : `Started on ${sub.startDate || 'N/A'}`}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {sub.repo && (
                      <a
                        href={`https://github.com/${sub.repo}/settings/access`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2.5 py-1 bg-surface-800 hover:bg-surface-700 text-surface-300 hover:text-white rounded border border-surface-700 transition-colors flex items-center gap-1 text-decoration-none"
                        title="Manage GitHub Collaborators / Access"
                      >
                        <UserCheck className="w-3.5 h-3.5 text-primary-400" />
                        <span>GitHub Access ↗</span>
                      </a>
                    )}
                    <button
                      onClick={() => handleAdvanceRenewal(sub)}
                      className="px-2.5 py-1 bg-surface-800 hover:bg-emerald-950/40 text-surface-300 hover:text-emerald-400 rounded border border-surface-700 hover:border-emerald-700/50 transition-colors cursor-pointer"
                      title="Advance to next billing cycle and reset monthly SLA counter"
                    >
                      Advance Renewal (+1 Mo)
                    </button>
                    <button
                      onClick={() => handleToggleStatus(sub)}
                      className="p-1.5 hover:bg-surface-800 text-surface-400 hover:text-surface-200 rounded transition-colors cursor-pointer"
                      title={isPaused ? "Resume retainer" : "Pause retainer"}
                    >
                      {isPaused ? <PlayCircle className="w-4 h-4 text-emerald-400" /> : <PauseCircle className="w-4 h-4 text-amber-400" />}
                    </button>
                    <button
                      onClick={() => openEditModal(sub)}
                      className="p-1.5 hover:bg-surface-800 text-surface-400 hover:text-surface-200 rounded transition-colors cursor-pointer"
                      title="Edit retainer details"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleDeleteRetainer(sub)}
                      className="p-1.5 hover:bg-red-500/10 text-surface-400 hover:text-red-400 rounded transition-colors cursor-pointer"
                      title="Delete retainer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ─── Modal: Create / Edit Client Retainer ─────────────────── */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm overflow-y-auto">
          <div className="bg-surface-900 border border-surface-800 rounded-2xl w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden my-auto">
            
            {/* Modal Header */}
            <div className="p-5 border-b border-surface-800 flex items-center justify-between bg-surface-950/50">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-emerald-500/10 text-emerald-400 rounded-lg">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-surface-100">
                    {editingSub ? 'Edit Client Retainer' : 'Enroll New Client Retainer'}
                  </h2>
                  <p className="text-xs text-surface-400">Set recurring terms, GitHub repo sync, and SLA update limits</p>
                </div>
              </div>
              <button 
                onClick={() => setIsModalOpen(false)}
                className="text-surface-400 hover:text-surface-200 p-1 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <form onSubmit={handleSaveRetainer} className="p-6 overflow-y-auto space-y-5 custom-scrollbar">
              
              {/* CRM Autocomplete Finder */}
              {!editingSub && (
                <div className="space-y-1.5 bg-surface-950 p-3.5 rounded-xl border border-surface-800">
                  <label className="text-xs font-semibold text-primary-400 uppercase tracking-wider flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5" /> Quick Fill From CRM Account:
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      placeholder="Type client name, email, or company to autofill..."
                      value={clientSearchQuery}
                      onChange={(e) => setClientSearchQuery(e.target.value)}
                      className="w-full px-3 py-2 bg-surface-900 border border-surface-700 rounded-lg text-sm text-surface-100 placeholder-surface-500 focus:outline-none focus:border-emerald-500"
                    />
                    {filteredCrmOptions.length > 0 && (
                      <div className="absolute top-full left-0 right-0 mt-1 bg-surface-900 border border-surface-700 rounded-lg shadow-xl z-20 overflow-hidden">
                        {filteredCrmOptions.map(c => (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => handleSelectCrmCustomer(c)}
                            className="w-full text-left px-3 py-2 hover:bg-surface-800 flex items-center justify-between text-xs text-surface-200 border-b border-surface-800/60 last:border-0 cursor-pointer"
                          >
                            <div>
                              <strong className="text-surface-100">{c.name}</strong>
                              {c.company && <span className="ml-1.5 text-surface-400 font-mono">({c.company})</span>}
                            </div>
                            <span className="text-surface-500">{c.email}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Client Profile Details */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-surface-300 mb-1">Client Full Name *</label>
                  <input
                    type="text"
                    required
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                    placeholder="e.g. M. Sealy"
                    className="w-full px-3 py-2 bg-surface-950 border border-surface-700 rounded-lg text-sm text-surface-100 placeholder-surface-500 focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-surface-300 mb-1">Company / Legal Entity</label>
                  <input
                    type="text"
                    value={clientCompany}
                    onChange={(e) => setClientCompany(e.target.value)}
                    placeholder="e.g. Amazing Grace 758"
                    className="w-full px-3 py-2 bg-surface-950 border border-surface-700 rounded-lg text-sm text-surface-100 placeholder-surface-500 focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-surface-300 mb-1">Billing Email *</label>
                  <input
                    type="email"
                    required
                    value={clientEmail}
                    onChange={(e) => setClientEmail(e.target.value)}
                    placeholder="msealy758@gmail.com"
                    className="w-full px-3 py-2 bg-surface-950 border border-surface-700 rounded-lg text-sm text-surface-100 placeholder-surface-500 focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-surface-300 mb-1">Contact Phone</label>
                  <input
                    type="tel"
                    value={clientPhone}
                    onChange={(e) => setClientPhone(e.target.value)}
                    placeholder="(555) 000-0000"
                    className="w-full px-3 py-2 bg-surface-950 border border-surface-700 rounded-lg text-sm text-surface-100 placeholder-surface-500 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              {/* Multi-Site Project Deployment */}
              <div className="p-4 bg-surface-950 rounded-xl border border-surface-800 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Layers className="w-4 h-4 text-violet-400" />
                    <h4 className="text-xs font-bold uppercase tracking-wider text-surface-200">
                      Site & Project Identification
                    </h4>
                  </div>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-violet-500/10 text-violet-400 border border-violet-500/20 font-semibold">
                    Multi-Site Support
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-surface-400 mb-1">
                      Site / Project Name
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Hair Salon & Booking Portal"
                      value={projectName}
                      onChange={e => {
                        const val = e.target.value;
                        setProjectName(val);
                        if (!projectSlug || projectSlug === projectName.toLowerCase().replace(/[^a-z0-9_-]/g, '-').replace(/-+/g, '-')) {
                          setProjectSlug(val.toLowerCase().replace(/[^a-z0-9_-]/g, '-').replace(/-+/g, '-'));
                        }
                      }}
                      className="w-full bg-surface-900 border border-surface-700 rounded-lg px-3 py-2 text-surface-100 text-xs focus:outline-none focus:border-violet-500 transition-colors"
                    />
                    <span className="text-[10px] text-surface-500">Differentiates when one client has multiple sites</span>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-surface-400 mb-1">
                      Project Slug (CLI Tag)
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. hair-salon"
                      value={projectSlug}
                      onChange={e => setProjectSlug(e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, '-'))}
                      className="w-full bg-surface-900 border border-surface-700 rounded-lg px-3 py-2 text-surface-100 text-xs focus:outline-none focus:border-violet-500 font-mono transition-colors"
                    />
                    <span className="text-[10px] text-surface-500">Used by client CLI: <code className="text-violet-300">--project {projectSlug || 'slug'}</code></span>
                  </div>
                </div>
              </div>

              {/* GitHub Repo & Domain Integration */}
              <div className="p-4 bg-surface-950 rounded-xl border border-surface-800 space-y-3">
                <div className="flex items-center gap-2">
                  <Code2 className="w-4 h-4 text-primary-400" />
                  <h4 className="text-xs font-bold uppercase tracking-wider text-surface-200">
                    Sovereign Engine & Repository Sync
                  </h4>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-surface-400 mb-1">GitHub Sovereign Repo</label>
                    <input
                      type="text"
                      placeholder="e.g. msealy758/aamzniggrace758"
                      value={repo}
                      onChange={e => setRepo(e.target.value)}
                      className="w-full bg-surface-900 border border-surface-700 rounded-lg px-3 py-2 text-surface-100 text-xs focus:outline-none focus:border-emerald-500 font-mono transition-colors"
                    />
                    <span className="text-[10px] text-surface-500">Format: owner/repository</span>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-surface-400 mb-1">Production Domain</label>
                    <input
                      type="text"
                      placeholder="e.g. amazinggrace758.com"
                      value={domain}
                      onChange={e => setDomain(e.target.value)}
                      className="w-full bg-surface-900 border border-surface-700 rounded-lg px-3 py-2 text-surface-100 text-xs focus:outline-none focus:border-emerald-500 font-mono transition-colors"
                    />
                    <span className="text-[10px] text-surface-500">Custom domain or .vercel.app</span>
                  </div>
                </div>
              </div>

              {/* Retainer Agreement & Discretionary Pricing */}
              <div className="p-4 bg-surface-950 rounded-xl border border-surface-800 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <DollarSign className="w-4 h-4 text-emerald-400" />
                    <h4 className="text-xs font-bold uppercase tracking-wider text-surface-200">
                      Discretionary Retainer Terms & Pricing
                    </h4>
                  </div>
                  <span className="text-[10px] text-surface-400 font-mono">100% Custom Agreement</span>
                </div>

                {/* Quick Plan & Pricing Presets */}
                <div className="bg-surface-900/80 p-3 rounded-xl border border-surface-800 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-surface-300 flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" /> Maintenance Plan Presets:
                    </span>
                    {amount === 0 ? (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-violet-500/20 text-violet-300 border border-violet-500/30 flex items-center gap-1">
                        <Sparkles className="w-3 h-3 text-violet-400" /> Free / Complimentary Active
                      </span>
                    ) : (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                        ${amount.toFixed(2)} / {interval}
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setPlanName(OFFICIAL_MAINTENANCE_PLAN.name);
                        setAmount(0);
                        setInterval('monthly');
                        setMonthlySessionsIncluded(OFFICIAL_MAINTENANCE_PLAN.monthlySessionsIncluded);
                        setMaxEditsPerSession(OFFICIAL_MAINTENANCE_PLAN.maxEditsPerSession);
                        setPaymentMethod('manual');
                      }}
                      className={`p-2.5 rounded-lg border text-left transition-all cursor-pointer ${
                        amount === 0 
                          ? 'bg-violet-950/40 border-violet-500/50 shadow-sm ring-1 ring-violet-500/30' 
                          : 'bg-surface-950 hover:bg-surface-850 border-surface-700/80'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-violet-300 flex items-center gap-1">
                          <Sparkles className="w-3.5 h-3.5 text-violet-400" /> Free / Complimentary Retainer
                        </span>
                        <span className="text-xs font-extrabold text-violet-400">$0.00</span>
                      </div>
                      <p className="text-[10px] text-surface-400 mt-0.5">
                        Zero monthly fee. Active client agreement & SLA at your sole discretion.
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setPlanName(OFFICIAL_MAINTENANCE_PLAN.name);
                        setAmount(OFFICIAL_MAINTENANCE_PLAN.standardFee);
                        setInterval('monthly');
                        setBillingDayOfMonth(1);
                        setMonthlySessionsIncluded(OFFICIAL_MAINTENANCE_PLAN.monthlySessionsIncluded);
                        setMaxEditsPerSession(OFFICIAL_MAINTENANCE_PLAN.maxEditsPerSession);
                        setPaymentMethod('invoice');
                      }}
                      className={`p-2.5 rounded-lg border text-left transition-all cursor-pointer ${
                        amount === 150 
                          ? 'bg-emerald-950/40 border-emerald-500/50 shadow-sm ring-1 ring-emerald-500/30' 
                          : 'bg-surface-950 hover:bg-surface-850 border-surface-700/80'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-emerald-300">
                          Standard Cloud Care ($150/mo)
                        </span>
                        <span className="text-xs font-extrabold text-emerald-400">$150.00</span>
                      </div>
                      <p className="text-[10px] text-surface-400 mt-0.5">
                        Official BCOS maintenance agreement: 5 updates/mo, Vercel & SSL setup, 24h support.
                      </p>
                    </button>
                  </div>
                  <div className="text-[11px] bg-surface-950 p-2.5 rounded-lg border border-surface-800 text-surface-300 flex items-center justify-between">
                    <span className="text-surface-400">Non-Retainer Pay-As-You-Go Rate:</span>
                    <strong className="text-emerald-400 font-mono">$50.00 flat fee per website update / overhaul request</strong>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="sm:col-span-1">
                    <label className="block text-xs font-semibold text-surface-300 mb-1">
                      Agreement / Retainer Title *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Cloud Care & System Maintenance"
                      value={planName}
                      onChange={(e) => setPlanName(e.target.value)}
                      className="w-full px-3 py-2 bg-surface-900 border border-surface-700 rounded-lg text-sm text-surface-100 placeholder-surface-500 focus:outline-none focus:border-emerald-500"
                    />
                    <div className="flex gap-1.5 mt-2 flex-wrap">
                      {SUGGESTED_AGREEMENT_TITLES.map(suggestion => (
                        <button
                          key={suggestion}
                          type="button"
                          onClick={() => setPlanName(suggestion)}
                          className="text-[10px] px-2 py-0.5 rounded bg-surface-800 hover:bg-surface-700 text-surface-400 hover:text-surface-200 border border-surface-700 transition-colors cursor-pointer"
                        >
                          {suggestion}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-semibold text-surface-300">
                        Agreed Retainer Fee ($ USD) *
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setAmount(0);
                          setPaymentMethod('manual');
                        }}
                        className="text-[10px] text-violet-400 hover:text-violet-300 font-bold underline cursor-pointer"
                      >
                        Set $0 (Free)
                      </button>
                    </div>
                    <div className="relative">
                      <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-emerald-400" />
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        placeholder="0.00"
                        value={amount}
                        onChange={(e) => setAmount(Math.max(0, Number(e.target.value) || 0))}
                        className={`w-full pl-9 pr-3 py-2 bg-surface-900 border rounded-lg text-sm font-bold placeholder-surface-500 focus:outline-none ${
                          amount === 0 
                            ? 'border-violet-500/50 text-violet-300 focus:border-violet-500' 
                            : 'border-surface-700 text-emerald-400 focus:border-emerald-500'
                        }`}
                      />
                    </div>
                    <span className="text-[10px] text-surface-500 mt-1 block">
                      {amount === 0 ? '🎉 Free / Complimentary Retainer' : 'Pricing at your sole discretion'}
                    </span>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-surface-300 mb-1">Billing Interval</label>
                    <select
                      value={interval}
                      onChange={(e: any) => setInterval(e.target.value)}
                      className="w-full px-3 py-2 bg-surface-900 border border-surface-700 rounded-lg text-sm text-surface-100 focus:outline-none focus:border-emerald-500"
                    >
                      <option value="monthly">Monthly</option>
                      <option value="quarterly">Quarterly</option>
                      <option value="yearly">Yearly</option>
                    </select>
                  </div>
                </div>

                {/* SLA / Deliverables Support Limits (Optional) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-surface-800/80">
                  <div>
                    <label className="block text-xs font-semibold text-surface-300 mb-1">Monthly Update Sessions Included</label>
                    <input
                      type="number"
                      min="0"
                      value={monthlySessionsIncluded}
                      onChange={(e) => setMonthlySessionsIncluded(Number(e.target.value))}
                      className="w-full px-3 py-2 bg-surface-900 border border-surface-700 rounded-lg text-sm text-surface-100"
                    />
                    <span className="text-[10px] text-surface-500">e.g. 3 sessions, or 0 for flexible/as needed</span>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-surface-300 mb-1">Sessions Used This Billing Cycle</label>
                    <input
                      type="number"
                      min="0"
                      value={monthlySessionsUsed}
                      onChange={(e) => setMonthlySessionsUsed(Number(e.target.value))}
                      className="w-full px-3 py-2 bg-surface-900 border border-surface-700 rounded-lg text-sm text-surface-100"
                    />
                    <span className="text-[10px] text-surface-500">Resets automatically upon monthly advance</span>
                  </div>
                </div>
              </div>

              {/* Schedule & Billing References */}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-surface-300 mb-1">Billing Method</label>
                  <select
                    value={paymentMethod}
                    onChange={(e: any) => setPaymentMethod(e.target.value)}
                    className="w-full px-3 py-2 bg-surface-950 border border-surface-700 rounded-lg text-sm text-surface-100"
                  >
                    <option value="manual">Manual / Complimentary ($0)</option>
                    <option value="invoice">Billed via Invoice</option>
                    <option value="stripe">Stripe Subscription</option>
                    <option value="ach">ACH / Direct Debit</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-surface-300 mb-1">Start Date</label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full px-3 py-2 bg-surface-950 border border-surface-700 rounded-lg text-sm text-surface-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-surface-300 mb-1">Renewal / Review Date</label>
                  <input
                    type="date"
                    value={renewalDate}
                    onChange={(e) => setRenewalDate(e.target.value)}
                    className="w-full px-3 py-2 bg-surface-950 border border-surface-700 rounded-lg text-sm text-surface-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-surface-300 mb-1">Status</label>
                  <select
                    value={status}
                    onChange={(e: any) => setStatus(e.target.value)}
                    className="w-full px-3 py-2 bg-surface-950 border border-surface-700 rounded-lg text-sm text-surface-100"
                  >
                    <option value="active">Active</option>
                    <option value="renewing_soon">Renewing Soon</option>
                    <option value="past_due">Past Due</option>
                    <option value="paused">Paused</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                </div>
              </div>

              {/* Linked Statement of Work & Implementation Invoice */}
              <div className="p-4 bg-surface-950 rounded-xl border border-surface-800 space-y-4">
                <div className="flex items-center justify-between pb-2 border-b border-surface-850">
                  <div className="flex items-center gap-2">
                    <FileCheck className="w-4 h-4 text-amber-400" />
                    <h4 className="text-xs font-bold uppercase tracking-wider text-surface-200">
                      Linked SOW & Implementation Invoice
                    </h4>
                  </div>
                  <span className="text-[10px] text-surface-400 font-mono">
                    {clientEmail ? `${customerContracts.length} SOWs • ${customerInvoices.length} Invoices Found` : 'Select customer to view'}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Statement of Work Selector */}
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-semibold text-surface-300 flex items-center gap-1.5">
                        <FileText className="w-3.5 h-3.5 text-amber-400" /> Statement of Work (SOW)
                      </label>
                      <button
                        type="button"
                        onClick={() => setCustomSowMode(!customSowMode)}
                        className="text-[10px] text-amber-400 hover:text-amber-300 font-medium underline cursor-pointer"
                      >
                        {customSowMode ? 'Pick From Customer SOWs' : 'Enter Custom Ref'}
                      </button>
                    </div>

                    {!customSowMode && customerContracts.length > 0 ? (
                      <select
                        value={contractId || contractRef}
                        onChange={(e) => {
                          const val = e.target.value;
                          const found = customerContracts.find(c => c.id === val || c.contractNumber === val);
                          if (found) {
                            setContractId(found.id);
                            setContractRef(found.contractNumber || found.title);
                            setContractTitle(found.title);
                            setContractStatus(found.status);
                          } else {
                            setContractId('');
                            setContractRef(val);
                          }
                        }}
                        className="w-full px-3 py-2 bg-surface-900 border border-surface-700 rounded-lg text-xs text-surface-100 focus:outline-none focus:border-amber-500"
                      >
                        <option value="">-- Select Client SOW / Contract --</option>
                        {customerContracts.map(c => (
                          <option key={c.id} value={c.id}>
                            #{c.contractNumber} - {c.title} ({c.status === 'signed' ? '✓ Signed' : 'Pending'})
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type="text"
                        value={contractRef}
                        onChange={(e) => {
                          setContractRef(e.target.value);
                          setContractId('');
                        }}
                        placeholder="e.g. SOW-1001 or #MSA-2026-01"
                        className="w-full px-3 py-2 bg-surface-900 border border-surface-700 rounded-lg text-sm text-surface-100 placeholder-surface-500 focus:outline-none focus:border-amber-500 font-mono"
                      />
                    )}

                    {contractTitle && (
                      <div className="mt-1 text-[11px] text-surface-400 flex items-center gap-1.5">
                        <span className="truncate">Title: <strong className="text-surface-200">{contractTitle}</strong></span>
                        {contractStatus && (
                          <span className={`text-[10px] px-1.5 py-0.2 rounded font-bold ${
                            contractStatus === 'signed' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-amber-500/20 text-amber-400'
                          }`}>
                            {contractStatus}
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Implementation Invoice Selector */}
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-semibold text-surface-300 flex items-center gap-1.5">
                        <DollarSign className="w-3.5 h-3.5 text-sky-400" /> Implementation Invoice
                      </label>
                      <button
                        type="button"
                        onClick={() => setCustomInvoiceMode(!customInvoiceMode)}
                        className="text-[10px] text-sky-400 hover:text-sky-300 font-medium underline cursor-pointer"
                      >
                        {customInvoiceMode ? 'Pick From Customer Invoices' : 'Enter Custom Ref'}
                      </button>
                    </div>

                    {!customInvoiceMode && customerInvoices.length > 0 ? (
                      <select
                        value={invoiceId || invoiceRef}
                        onChange={(e) => {
                          const val = e.target.value;
                          const found = customerInvoices.find(inv => inv.id === val || inv.invoiceNumber === val);
                          if (found) {
                            setInvoiceId(found.id);
                            setInvoiceNumber(found.invoiceNumber || found.id);
                            setInvoiceRef(found.invoiceNumber || found.id);
                            setInvoiceAmount(found.totalAmount);
                            setInvoiceStatus(found.status);
                          } else {
                            setInvoiceId('');
                            setInvoiceRef(val);
                          }
                        }}
                        className="w-full px-3 py-2 bg-surface-900 border border-surface-700 rounded-lg text-xs text-surface-100 focus:outline-none focus:border-sky-500"
                      >
                        <option value="">-- Select Implementation Invoice --</option>
                        {customerInvoices.map(inv => (
                          <option key={inv.id} value={inv.id}>
                            #{inv.invoiceNumber} - ${inv.totalAmount.toFixed(2)} ({inv.status.toUpperCase()})
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type="text"
                        value={invoiceRef}
                        onChange={(e) => {
                          setInvoiceRef(e.target.value);
                          setInvoiceId('');
                        }}
                        placeholder="e.g. #INV-BOS-1049"
                        className="w-full px-3 py-2 bg-surface-900 border border-surface-700 rounded-lg text-sm text-surface-100 placeholder-surface-500 focus:outline-none focus:border-sky-500 font-mono"
                      />
                    )}

                    {invoiceAmount !== undefined && (
                      <div className="mt-1 text-[11px] text-surface-400 flex items-center gap-1.5">
                        <span>Amount: <strong className="text-surface-200 font-mono">${invoiceAmount.toFixed(2)}</strong></span>
                        {invoiceStatus && (
                          <span className={`text-[10px] px-1.5 py-0.2 rounded font-bold ${
                            invoiceStatus === 'paid' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-sky-500/20 text-sky-400'
                          }`}>
                            {invoiceStatus}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Stripe Payment Link */}
              <div>
                <label className="block text-xs font-semibold text-surface-300 mb-1">Stripe Payment Link (Optional)</label>
                <input
                  type="url"
                  value={stripePaymentLink}
                  onChange={(e) => setStripePaymentLink(e.target.value)}
                  placeholder="https://buy.stripe.com/..."
                  className="w-full px-3 py-2 bg-surface-950 border border-surface-700 rounded-lg text-sm text-surface-100 placeholder-surface-500"
                />
              </div>

              {/* Licensed & Configured Modules Selector */}
              <div className="bg-surface-950 p-4 rounded-xl border border-surface-800 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-surface-850">
                  <div>
                    <label className="text-xs font-bold text-surface-200 uppercase tracking-wider flex items-center gap-1.5">
                      <Layers className="w-4 h-4 text-indigo-400" /> Licensed & Configured Modules:
                    </label>
                    <p className="text-[11px] text-surface-400 mt-0.5">
                      Only selected modules will be authorized, shipped, and displayed in the client's admin dashboard.
                    </p>
                  </div>
                  <span className="text-xs font-mono text-indigo-300 font-bold bg-indigo-500/10 px-2.5 py-1 rounded-lg border border-indigo-500/20 self-start sm:self-auto">
                    {configuredModules.length} of {BCOS_ALL_MODULE_IDS.length} Active
                  </span>
                </div>

                {/* Preset Fast-Select Buttons */}
                <div className="space-y-1.5">
                  <span className="text-[10px] uppercase font-bold text-surface-500 tracking-wider">Configuration Presets:</span>
                  <div className="flex flex-wrap gap-1.5">
                    {BCOS_MODULE_PRESETS.map((preset) => {
                      const isSelected = preset.modules.length === configuredModules.length && preset.modules.every(m => configuredModules.includes(m));
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => setConfiguredModules([...preset.modules])}
                          className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer border ${
                            isSelected
                              ? 'bg-indigo-600 text-white border-indigo-500 shadow-sm'
                              : 'bg-surface-900 text-surface-300 hover:text-white border-surface-750 hover:bg-surface-800'
                          }`}
                          title={preset.description}
                        >
                          {preset.label}
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      onClick={() => setConfiguredModules([])}
                      className="px-2 py-1 rounded-lg text-[11px] font-semibold text-rose-400 hover:text-rose-300 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/20 cursor-pointer ml-auto"
                    >
                      Clear All
                    </button>
                  </div>
                </div>

                {/* Categorized Checkbox List */}
                <div className="space-y-3 max-h-56 overflow-y-auto pr-1 custom-scrollbar">
                  {(['commerce', 'clients', 'operations', 'marketing', 'staff', 'system'] as const).map(catKey => {
                    const catModules = BCOS_ALL_MODULES.filter(m => m.category === catKey);
                    const catLabel = catModules[0]?.categoryLabel || catKey;
                    const catAllSelected = catModules.every(m => configuredModules.includes(m.id));

                    return (
                      <div key={catKey} className="space-y-1.5">
                        <div className="flex items-center justify-between text-[11px] font-bold text-surface-400 uppercase tracking-wider pt-1 border-t border-surface-850/60">
                          <span>{catLabel}</span>
                          <button
                            type="button"
                            onClick={() => {
                              if (catAllSelected) {
                                setConfiguredModules(prev => prev.filter(id => !catModules.some(cm => cm.id === id)));
                              } else {
                                setConfiguredModules(prev => Array.from(new Set([...prev, ...catModules.map(cm => cm.id)])));
                              }
                            }}
                            className="text-[10px] text-surface-500 hover:text-surface-300 bg-transparent border-none cursor-pointer"
                          >
                            {catAllSelected ? 'Deselect Category' : 'Select Category'}
                          </button>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                          {catModules.map(mod => {
                            const isChecked = configuredModules.includes(mod.id);
                            return (
                              <label
                                key={mod.id}
                                className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-xs cursor-pointer select-none transition-colors ${
                                  isChecked
                                    ? 'bg-indigo-500/10 border-indigo-500/30 text-surface-100'
                                    : 'bg-surface-900 border-surface-850 text-surface-400 hover:border-surface-750'
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={isChecked}
                                  onChange={(e) => {
                                    if (e.target.checked) {
                                      setConfiguredModules(prev => [...prev, mod.id]);
                                    } else {
                                      setConfiguredModules(prev => prev.filter(id => id !== mod.id));
                                    }
                                  }}
                                  className="rounded border-surface-700 bg-surface-950 text-indigo-500 focus:ring-0 w-3.5 h-3.5 shrink-0"
                                />
                                <span className="truncate">{mod.label}</span>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Custom Module Creation Permission Toggle */}
                <div className="pt-2 border-t border-surface-850 flex items-center justify-between">
                  <div>
                    <label className="text-xs font-semibold text-surface-200 cursor-pointer flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={allowCustomModules}
                        onChange={(e) => setAllowCustomModules(e.target.checked)}
                        className="rounded border-surface-700 bg-surface-950 text-emerald-500 focus:ring-0 w-3.5 h-3.5"
                      />
                      <span>Allow Client Custom Module Creation</span>
                    </label>
                    <p className="text-[11px] text-surface-400 ml-5.5">
                      If unchecked, hides the "Register New Dynamic Client Module" button in the client's Settings.
                    </p>
                  </div>
                </div>
              </div>

              {/* Notes */}
              <div>
                <label className="block text-xs font-semibold text-surface-300 mb-1">Administrative Notes</label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g. Sovereign Client repo: msealy758/aamzniggrace758"
                  className="w-full px-3 py-2 bg-surface-950 border border-surface-700 rounded-lg text-sm text-surface-100 placeholder-surface-500"
                />
              </div>

              {/* Modal Footer */}
              <div className="pt-4 border-t border-surface-800 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 bg-surface-800 hover:bg-surface-700 text-surface-300 rounded-xl text-sm font-semibold transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white rounded-xl text-sm font-bold transition-colors shadow-lg shadow-emerald-950/40 cursor-pointer"
                >
                  {isSaving ? 'Saving...' : editingSub ? 'Update Retainer' : 'Enroll Retainer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ─── Modal: Log SLA Session ──────────────────────────────── */}
      {sessionLogSub && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="bg-surface-900 border border-surface-800 rounded-2xl w-full max-w-lg p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-surface-800">
              <div className="flex items-center gap-2">
                <Clock className="w-5 h-5 text-primary-400" />
                <h3 className="text-base font-bold text-surface-100">Log SLA Support Session</h3>
              </div>
              <button onClick={() => setSessionLogSub(null)} className="text-surface-400 hover:text-surface-200 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="text-xs text-surface-400">
              Client: <strong className="text-surface-200">{sessionLogSub.clientName}</strong> ({sessionLogSub.planName})
            </div>

            <form onSubmit={handleSaveSlaLog} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-surface-300 mb-1">Edits Handled</label>
                <input
                  type="number"
                  min="1"
                  max={sessionLogSub.maxEditsPerSession || 25}
                  value={logEditsCount}
                  onChange={(e) => setLogEditsCount(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-surface-950 border border-surface-700 rounded-lg text-sm text-surface-100"
                />
                <span className="text-[10px] text-surface-500">Max {sessionLogSub.maxEditsPerSession || 15} edits per session under Cloud Care</span>
              </div>

              <div>
                <label className="block text-xs font-semibold text-surface-300 mb-1">Task Summary *</label>
                <textarea
                  required
                  rows={3}
                  value={logSummary}
                  onChange={(e) => setLogSummary(e.target.value)}
                  placeholder="e.g. Updated product pricing, pushed engine updates via CLI, and verified TLS certificate..."
                  className="w-full px-3 py-2 bg-surface-950 border border-surface-700 rounded-lg text-sm text-surface-100 placeholder-surface-500"
                />
              </div>

              <div className="pt-3 border-t border-surface-800 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setSessionLogSub(null)}
                  className="px-4 py-2 bg-surface-800 text-surface-300 rounded-xl text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isLoggingSession}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold shadow-md shadow-emerald-950/40 cursor-pointer"
                >
                  {isLoggingSession ? 'Logging...' : 'Confirm Session Log'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ─── Modal: Sovereign Engine Gateway Tester ─────────── */}
      {showEngineGatewayModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
          <div className="bg-surface-900 border border-surface-800 rounded-2xl max-w-2xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
            {/* Modal Header */}
            <div className="p-5 border-b border-surface-800 flex items-center justify-between bg-surface-900/90 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                  <Activity className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-surface-100 flex items-center gap-2">
                    Sovereign Engine Update Gateway Tester
                  </h3>
                  <p className="text-xs text-surface-400 mt-0.5">
                    Verify serverless function health, CORS, router dispatch, and client eligibility
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowEngineGatewayModal(false)}
                className="p-1.5 rounded-lg text-surface-400 hover:text-surface-100 hover:bg-surface-800 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-4 overflow-y-auto custom-scrollbar">
              {/* Target Switcher */}
              <div className="flex items-center gap-2 p-1 bg-surface-950 border border-surface-800 rounded-xl">
                <button
                  type="button"
                  onClick={() => setEngineModalTarget('live')}
                  className={`flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    engineModalTarget === 'live'
                      ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 shadow-sm'
                      : 'text-surface-400 hover:text-surface-200'
                  }`}
                >
                  <Globe className="w-3.5 h-3.5" />
                  Live Gateway (https://www.seventy1.net)
                </button>
                <button
                  type="button"
                  onClick={() => setEngineModalTarget('local')}
                  className={`flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    engineModalTarget === 'local'
                      ? 'bg-primary-500/20 text-primary-400 border border-primary-500/30 shadow-sm'
                      : 'text-surface-400 hover:text-surface-200'
                  }`}
                >
                  <Server className="w-3.5 h-3.5" />
                  Current Host ({typeof window !== 'undefined' ? window.location.host : 'local'})
                </button>
              </div>

              {/* Endpoint Switcher */}
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-surface-400 uppercase tracking-wider">
                  Test Endpoint
                </label>
                <div className="flex items-center gap-2 p-1 bg-surface-950 border border-surface-800 rounded-xl">
                  <button
                    type="button"
                    onClick={() => setEngineModalEndpoint('engine-update')}
                    className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                      engineModalEndpoint === 'engine-update'
                        ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 shadow-sm'
                        : 'text-surface-400 hover:text-surface-200'
                    }`}
                  >
                    <Code2 className="w-3.5 h-3.5" />
                    <span>Engine Update (File Sync)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setEngineModalEndpoint('verify-license')}
                    className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                      engineModalEndpoint === 'verify-license'
                        ? 'bg-blue-500/20 text-blue-400 border border-blue-500/30 shadow-sm'
                        : 'text-surface-400 hover:text-surface-200'
                    }`}
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>License Verification (Active Check)</span>
                  </button>
                </div>
              </div>

              {/* Input & Action */}
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-surface-300">
                  Client GitHub Repo or Domain <span className="text-surface-500">(e.g. msealy758/aamzniggrace758 or amazinggrace758.com)</span>
                </label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Globe className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-surface-500" />
                    <input
                      type="text"
                      placeholder="e.g. msealy758/aamzniggrace758 or amazinggrace758.com"
                      value={engineModalDomain}
                      onChange={(e) => setEngineModalDomain(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          handleRunEngineModalTest();
                        }
                      }}
                      className="w-full bg-surface-950 border border-surface-800 rounded-xl pl-9 pr-3 py-2 text-xs text-surface-100 placeholder-surface-600 focus:outline-none focus:border-emerald-500 transition-colors"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRunEngineModalTest()}
                    disabled={engineModalTesting}
                    className="flex items-center gap-1.5 bg-emerald-500 hover:bg-emerald-400 text-surface-950 font-bold px-4 py-2 rounded-xl text-xs transition-colors disabled:opacity-50 cursor-pointer shadow-md shadow-emerald-500/20 shrink-0"
                  >
                    <Activity className={`w-3.5 h-3.5 ${engineModalTesting ? 'animate-spin' : ''}`} />
                    <span>{engineModalTesting ? 'Testing...' : 'Test Gateway'}</span>
                  </button>
                </div>
              </div>

              {/* Quick Ping Shortcut */}
              <div className="flex items-center justify-between text-xs text-surface-400 pt-1">
                <span>Want a fast liveness check?</span>
                <button
                  type="button"
                  onClick={() => {
                    setEngineModalDomain('');
                    handleRunEngineModalTest('');
                  }}
                  disabled={engineModalTesting}
                  className="text-emerald-400 hover:underline cursor-pointer disabled:opacity-50"
                >
                  Run Gateway Liveness Ping (no repo/domain)
                </button>
              </div>

              {/* Results View */}
              {engineModalResult && (
                <div className="space-y-3 pt-2 border-t border-surface-800">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div className="flex items-center gap-2">
                      <span className={`px-2.5 py-1 rounded-lg text-xs font-bold border ${
                        engineModalResult.status === 200
                          ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30'
                          : engineModalResult.status === 400 || engineModalResult.status === 404
                          ? 'bg-amber-500/20 text-amber-400 border-amber-500/30'
                          : 'bg-red-500/20 text-red-400 border-red-500/30'
                      }`}>
                        HTTP {engineModalResult.status} {engineModalResult.statusText}
                      </span>
                      <span className="text-xs text-surface-500 font-mono">
                        {engineModalResult.latencyMs}ms
                      </span>
                    </div>
                    <span className="text-xs text-surface-500">
                      Tested at {engineModalResult.timestamp}
                    </span>
                  </div>

                  {/* Verdict explanation */}
                  <div className={`p-3 rounded-xl border text-xs leading-relaxed ${
                    engineModalResult.status === 200
                      ? 'bg-emerald-950/30 border-emerald-800/50 text-emerald-300'
                      : engineModalResult.status === 400
                      ? 'bg-emerald-950/20 border-emerald-800/40 text-emerald-300'
                      : engineModalResult.status === 404
                      ? 'bg-amber-950/20 border-amber-800/40 text-amber-300'
                      : 'bg-red-950/30 border-red-800/50 text-red-300'
                  }`}>
                    {engineModalResult.status === 200 && (
                      <div className="flex items-start gap-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                        <div>
                          <strong>Gateway Healthy & Verified!</strong> {engineModalEndpoint === 'engine-update' 
                            ? 'Target client has an active retainer and valid repository configuration. Engine updater can pull latest releases safely.'
                            : 'Target client license is active and verified in agency retainers! Features and sovereign updates authorized.'}
                        </div>
                      </div>
                    )}
                    {engineModalResult.status === 400 && (
                      <div className="flex items-start gap-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                        <div>
                          <strong>Gateway Healthy! (Liveness Confirmed)</strong> The router received the request and returned expected validation response ({engineModalResult.data?.error || engineModalResult.data?.message || 'Domain/repo required'}). Vercel serverless function invocation succeeded.
                        </div>
                      </div>
                    )}
                    {engineModalResult.status === 404 && (
                      <div className="flex items-start gap-2">
                        <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                        <div>
                          <strong>Gateway Functioning, Client Not Found:</strong> {engineModalResult.data?.error || engineModalResult.data?.message || 'Client repository/domain is not registered in agency_subscriptions.'}
                        </div>
                      </div>
                    )}
                    {engineModalResult.status >= 500 && (
                      <div className="flex items-start gap-2">
                        <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                        <div>
                          <strong>Gateway Error:</strong> The serverless function failed during execution. Check logs in Vercel or local diagnostics.
                        </div>
                      </div>
                    )}
                    {engineModalResult.status === 0 && (
                      <div className="flex items-start gap-2">
                        <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                        <div>
                          <strong>Connection Error:</strong> Could not connect to {engineModalResult.targetUrl}. Verify internet connectivity or CORS settings.
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Target URL */}
                  <div className="text-[11px] text-surface-500 font-mono truncate bg-surface-950 p-2 rounded-lg border border-surface-800">
                    GET {engineModalResult.targetUrl}
                  </div>

                  {/* JSON Output */}
                  <div className="space-y-1">
                    <span className="text-xs font-semibold text-surface-400">Response Payload:</span>
                    <pre className="p-3 bg-surface-950 border border-surface-800 rounded-xl text-[11px] font-mono text-emerald-400 overflow-x-auto max-h-48 whitespace-pre-wrap">
                      {JSON.stringify(engineModalResult.data, null, 2)}
                    </pre>
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-4 border-t border-surface-800 bg-surface-900/60 flex items-center justify-end shrink-0">
              <button
                type="button"
                onClick={() => setShowEngineGatewayModal(false)}
                className="px-4 py-2 rounded-xl text-xs font-medium text-surface-400 hover:text-surface-200 hover:bg-surface-800 transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ─── Modal: Quick SOW / Contract Viewer ─────────────────────── */}
      {previewingContract && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm overflow-y-auto">
          <div className="bg-surface-900 border border-surface-800 rounded-2xl w-full max-w-2xl max-h-[85vh] flex flex-col shadow-2xl overflow-hidden my-auto">
            <div className="p-5 border-b border-surface-800 flex items-center justify-between bg-surface-950/60">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-amber-500/10 text-amber-400 rounded-lg">
                  <FileCheck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-surface-100 flex items-center gap-2">
                    <span>{previewingContract.title}</span>
                    <span className="font-mono text-xs text-amber-400">#{previewingContract.contractNumber}</span>
                  </h3>
                  <p className="text-xs text-surface-400">
                    Client: <strong className="text-surface-200">{previewingContract.clientName}</strong> ({previewingContract.clientEmail})
                  </p>
                </div>
              </div>
              <button 
                onClick={() => setPreviewingContract(null)}
                className="text-surface-400 hover:text-surface-200 p-1 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4 custom-scrollbar text-xs">
              <div className="flex items-center justify-between p-3 bg-surface-950 rounded-xl border border-surface-800">
                <div className="flex items-center gap-2">
                  <span className="text-surface-400">Status:</span>
                  <span className={`px-2 py-0.5 rounded font-bold uppercase text-[10px] ${
                    previewingContract.status === 'signed'
                      ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                      : 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                  }`}>
                    {previewingContract.status}
                  </span>
                </div>
                {previewingContract.signedAt && (
                  <span className="text-surface-500">
                    Signed: <strong className="text-surface-300">{new Date(previewingContract.signedAt?.toDate ? previewingContract.signedAt.toDate() : previewingContract.signedAt).toLocaleDateString()}</strong>
                  </span>
                )}
              </div>

              <div className="space-y-1">
                <span className="text-xs font-semibold text-surface-300">Statement of Work Content / Deliverables:</span>
                <pre className="p-4 bg-surface-950 border border-surface-800 rounded-xl font-mono text-[11px] text-surface-300 overflow-x-auto max-h-80 whitespace-pre-wrap leading-relaxed">
                  {previewingContract.content || 'Statement of work agreement details registered with this retainer.'}
                </pre>
              </div>
            </div>

            <div className="p-4 border-t border-surface-800 bg-surface-950/60 flex items-center justify-between">
              <span className="text-[11px] text-surface-500">Official sovereign legal contract record</span>
              <button
                type="button"
                onClick={() => setPreviewingContract(null)}
                className="px-4 py-1.5 rounded-lg text-xs font-semibold bg-surface-800 hover:bg-surface-700 text-surface-200 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ─── Modal: Quick Implementation Invoice Viewer ──────────────── */}
      {previewingInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm overflow-y-auto">
          <div className="bg-surface-900 border border-surface-800 rounded-2xl w-full max-w-2xl max-h-[85vh] flex flex-col shadow-2xl overflow-hidden my-auto">
            <div className="p-5 border-b border-surface-800 flex items-center justify-between bg-surface-950/60">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-sky-500/10 text-sky-400 rounded-lg">
                  <Receipt className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-surface-100 flex items-center gap-2">
                    <span>Invoice #{previewingInvoice.invoiceNumber}</span>
                  </h3>
                  <p className="text-xs text-surface-400">
                    Billed to: <strong className="text-surface-200">{previewingInvoice.clientName}</strong> ({previewingInvoice.clientEmail})
                  </p>
                </div>
              </div>
              <button 
                onClick={() => setPreviewingInvoice(null)}
                className="text-surface-400 hover:text-surface-200 p-1 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4 custom-scrollbar text-xs">
              <div className="grid grid-cols-3 gap-3 p-3 bg-surface-950 rounded-xl border border-surface-800 text-center">
                <div>
                  <span className="text-surface-500 block text-[10px] uppercase font-semibold">Total Amount</span>
                  <span className="text-base font-bold text-surface-100 font-mono">${(previewingInvoice.totalAmount || 0).toFixed(2)}</span>
                </div>
                <div>
                  <span className="text-surface-500 block text-[10px] uppercase font-semibold">Paid Amount</span>
                  <span className="text-base font-bold text-emerald-400 font-mono">${(previewingInvoice.paidAmount || 0).toFixed(2)}</span>
                </div>
                <div>
                  <span className="text-surface-500 block text-[10px] uppercase font-semibold">Payment Status</span>
                  <span className={`inline-block mt-0.5 px-2 py-0.5 rounded font-bold uppercase text-[10px] ${
                    previewingInvoice.status === 'paid'
                      ? 'bg-emerald-500/20 text-emerald-400'
                      : 'bg-sky-500/20 text-sky-400'
                  }`}>
                    {previewingInvoice.status}
                  </span>
                </div>
              </div>

              {previewingInvoice.items && previewingInvoice.items.length > 0 && (
                <div className="space-y-1.5">
                  <span className="text-xs font-semibold text-surface-300">Itemized Deliverables & Scope:</span>
                  <div className="border border-surface-800 rounded-xl overflow-hidden">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-surface-950 text-surface-400 font-semibold border-b border-surface-800">
                        <tr>
                          <th className="p-2.5">Item / Service</th>
                          <th className="p-2.5 text-center">Qty</th>
                          <th className="p-2.5 text-right">Price</th>
                          <th className="p-2.5 text-right">Total</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-surface-850 bg-surface-900/60">
                        {previewingInvoice.items.map((it, idx) => (
                          <tr key={idx}>
                            <td className="p-2.5 text-surface-200">{it.description || 'Line Item'}</td>
                            <td className="p-2.5 text-center text-surface-400">{it.quantity || 1}</td>
                            <td className="p-2.5 text-right font-mono text-surface-300">${(it.unitPrice || 0).toFixed(2)}</td>
                            <td className="p-2.5 text-right font-mono font-bold text-surface-100">${(it.total || 0).toFixed(2)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {previewingInvoice.notes && (
                <div className="p-3 bg-surface-950 rounded-xl border border-surface-800 text-surface-400 italic">
                  Note: {previewingInvoice.notes}
                </div>
              )}
            </div>

            <div className="p-4 border-t border-surface-800 bg-surface-950/60 flex items-center justify-between">
              <span className="text-[11px] text-surface-500">Official implementation invoice record</span>
              <button
                type="button"
                onClick={() => setPreviewingInvoice(null)}
                className="px-4 py-1.5 rounded-lg text-xs font-semibold bg-surface-800 hover:bg-surface-700 text-surface-200 cursor-pointer"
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
