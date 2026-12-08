import React, { useState, useEffect, useRef } from 'react';
import {
  Sparkles, Clock, CheckCircle2, AlertCircle, Send, Trash2, Edit3,
  Bot, RefreshCw, Sliders, MessageSquare, Mail, Smartphone,
  ExternalLink, User, Package, Tag, FileText, ArrowRight, Check,
  Zap, ChevronRight, ShieldCheck, HelpCircle, BookOpen, Calendar,
  FileCheck, Newspaper, Megaphone, Search, Play, Copy, CheckCheck,
  Server, Cpu, Key, Eye, EyeOff, Radio, AlertTriangle,
  Volume2, VolumeX, Bell, BellRing, UserCheck, BrainCircuit, Database,
  Globe, Plus, FileCode, Gift, Heart
} from 'lucide-react';
import { collection, query, where, onSnapshot, orderBy, doc, getDoc, setDoc } from 'firebase/firestore';
import { db, auth } from '../../utils/firebase';
import { siteConfig } from '../../siteConfig';
import { playChime, sendPwaNotification, ChimeSoundType } from '../../hooks/useGlobalNotifications';
import { AIAutomationHeaderView } from '../../views/dashboard/ai-automation/AIAutomationHeaderView';
import { getUpcomingHolidays, getSuggestedHoliday, UpcomingHoliday } from '../../utils/holidayHelper';

export type NotificationSoundType = 'default' | 'chime' | 'bell' | 'pulse' | 'pop' | 'none';

export interface ToolPlaybookEntry {
  id: string;
  module: string;
  category: 'crm' | 'store' | 'invoicing' | 'bookings' | 'contracts' | 'content' | 'events' | 'messaging' | 'settings';
  name: string;
  badge: string;
  description: string;
  firestoreCollection: string;
  parameters: { name: string; type: string; required: boolean; description: string }[];
  examplePrompt: string;
}

export const PLAYBOOK_TOOLS: ToolPlaybookEntry[] = [
  {
    id: 'create_customer',
    module: 'CRM & Contacts',
    category: 'crm',
    name: 'Create Customer / Lead',
    badge: 'Direct DB Write',
    description: 'Registers a new contact or lead in the CRM collection with contact details, tags, and initial stage.',
    firestoreCollection: 'customers',
    parameters: [
      { name: 'name', type: 'string', required: true, description: 'Full customer or business name' },
      { name: 'email', type: 'string', required: true, description: 'Primary contact email' },
      { name: 'phone', type: 'string', required: false, description: 'Phone number in E.164 or local format' },
      { name: 'notes', type: 'string', required: false, description: 'Initial notes or lead source context' },
      { name: 'status', type: 'string', required: false, description: "'lead' | 'contacted' | 'active' | 'inactive'" },
      { name: 'leadScore', type: 'number', required: false, description: 'Priority rating from 0 to 100' }
    ],
    examplePrompt: 'Create a customer named Sarah Vance with email sarah@example.com, phone +15551234567, interested in enterprise consulting with a lead score of 85.'
  },
  {
    id: 'update_customer_status',
    module: 'CRM & Pipeline',
    category: 'crm',
    name: 'Update Customer Status',
    badge: 'Pipeline Transition',
    description: 'Advances or updates an existing customer record stage, status, and appends timestamped notes.',
    firestoreCollection: 'customers',
    parameters: [
      { name: 'customerId', type: 'string', required: true, description: 'Firestore customer document ID or email' },
      { name: 'status', type: 'string', required: true, description: "'lead' | 'contacted' | 'negotiation' | 'active' | 'churned'" },
      { name: 'notes', type: 'string', required: false, description: 'New progress update or stage transition reason' }
    ],
    examplePrompt: 'Update customer sarah@example.com to status active with notes: Signed agreement, initial onboarding scheduled.'
  },
  {
    id: 'create_inventory_item',
    module: 'Store & Catalog',
    category: 'store',
    name: 'Create Product / Service',
    badge: 'Catalog Item',
    description: 'Adds a brand new physical product, digital download, or service package to the store catalog.',
    firestoreCollection: 'inventory',
    parameters: [
      { name: 'name', type: 'string', required: true, description: 'Title of the product or service' },
      { name: 'price', type: 'number', required: true, description: 'Price in USD (e.g. 199.99)' },
      { name: 'type', type: 'string', required: false, description: "'service' | 'physical' | 'digital'" },
      { name: 'description', type: 'string', required: false, description: 'Detailed marketing overview & deliverables' },
      { name: 'category', type: 'string', required: false, description: 'Category grouping (e.g. Consulting, Design, Software)' },
      { name: 'stockQuantity', type: 'number', required: false, description: 'Inventory count for physical goods' }
    ],
    examplePrompt: 'Add a new service called 1-on-1 Growth Strategy Sprint for $350 in category Consulting with description: 90-minute intensive brand and revenue audit.'
  },
  {
    id: 'update_inventory_stock',
    module: 'Store & Inventory',
    category: 'store',
    name: 'Update Stock Level',
    badge: 'Stock Sync',
    description: 'Adjusts available inventory stock count and updates in-stock status flags.',
    firestoreCollection: 'inventory',
    parameters: [
      { name: 'itemId', type: 'string', required: true, description: 'Product document ID or exact product name' },
      { name: 'stockQuantity', type: 'number', required: true, description: 'New quantity in stock' }
    ],
    examplePrompt: 'Update inventory stock for item ID prod_123 to 50 units.'
  },
  {
    id: 'create_discount_code',
    module: 'Store & Marketing',
    category: 'store',
    name: 'Create Discount Code',
    badge: 'Promo Code',
    description: 'Generates an active coupon discount percentage code that customers can enter at checkout.',
    firestoreCollection: 'discounts',
    parameters: [
      { name: 'code', type: 'string', required: true, description: 'Uppercase coupon code (e.g. VIP20, LAUNCH50)' },
      { name: 'discountPercent', type: 'number', required: true, description: 'Percentage off (1 to 100)' },
      { name: 'maxUses', type: 'number', required: false, description: 'Maximum total redemptions permitted' },
      { name: 'expiresAt', type: 'string', required: false, description: 'ISO date string or expiry date' }
    ],
    examplePrompt: 'Create a 25% discount code called FLASH25 with max 100 uses valid until next month.'
  },
  {
    id: 'create_invoice_draft',
    module: 'Billing & Invoices',
    category: 'invoicing',
    name: 'Draft Client Invoice',
    badge: 'Staged Invoice',
    description: 'Generates a draft invoice with payment link capability, line items, and due date.',
    firestoreCollection: 'invoices',
    parameters: [
      { name: 'customerName', type: 'string', required: true, description: 'Client billing name' },
      { name: 'customerEmail', type: 'string', required: true, description: 'Client billing email address' },
      { name: 'amount', type: 'number', required: true, description: 'Invoice total in USD' },
      { name: 'description', type: 'string', required: false, description: 'Itemized description of services/goods' },
      { name: 'dueDate', type: 'string', required: false, description: 'Due date in YYYY-MM-DD format' }
    ],
    examplePrompt: 'Draft an invoice for client Sarah Vance with email sarah@example.com for $750 for Q4 Strategic Advisory, due in 14 days.'
  },
  {
    id: 'create_booking',
    module: 'Bookings & Calendar',
    category: 'bookings',
    name: 'Schedule Appointment',
    badge: 'Calendar Slot',
    description: 'Schedules a confirmed or pending client consultation appointment slot.',
    firestoreCollection: 'bookings',
    parameters: [
      { name: 'customerName', type: 'string', required: true, description: 'Client full name' },
      { name: 'customerEmail', type: 'string', required: true, description: 'Client email' },
      { name: 'date', type: 'string', required: true, description: 'Appointment date in YYYY-MM-DD' },
      { name: 'time', type: 'string', required: true, description: 'Appointment time in HH:mm format (e.g. 14:00)' },
      { name: 'serviceName', type: 'string', required: false, description: 'Session type or service selected' },
      { name: 'notes', type: 'string', required: false, description: 'Consultation notes or virtual link preference' }
    ],
    examplePrompt: 'Book an appointment for Alex Rivera with email alex@example.com on 2026-11-20 at 15:30 for Executive Strategy Session.'
  },
  {
    id: 'cancel_booking',
    module: 'Bookings & Calendar',
    category: 'bookings',
    name: 'Cancel Booking',
    badge: 'Slot Release',
    description: 'Cancels an existing appointment, releases the calendar slot, and records the cancellation reason.',
    firestoreCollection: 'bookings',
    parameters: [
      { name: 'bookingId', type: 'string', required: true, description: 'Firestore booking document ID' },
      { name: 'reason', type: 'string', required: false, description: 'Reason for cancellation' }
    ],
    examplePrompt: 'Cancel booking with ID book_987 due to client rescheduling.'
  },
  {
    id: 'create_contract_draft',
    module: 'Legal & Contracts',
    category: 'contracts',
    name: 'Draft Agreement / SOW',
    badge: 'E-Sign Draft',
    description: 'Generates a draft scope-of-work legal contract ready for e-signature review and dispatch.',
    firestoreCollection: 'contracts',
    parameters: [
      { name: 'clientName', type: 'string', required: true, description: 'Client legal name or business' },
      { name: 'clientEmail', type: 'string', required: true, description: 'Client primary signatory email' },
      { name: 'contractTitle', type: 'string', required: true, description: 'Title (e.g. Master Services Agreement)' },
      { name: 'contractValue', type: 'number', required: false, description: 'Total agreed value in USD' },
      { name: 'termsSummary', type: 'string', required: false, description: 'Key deliverables, milestones, and payment schedule' }
    ],
    examplePrompt: 'Create a draft contract for Michael Brown with email michael@brandworks.io for Enterprise Platform Deployment worth $4500 with milestone delivery terms.'
  },
  {
    id: 'create_blog_post',
    module: 'Blog & Content',
    category: 'content',
    name: 'Publish / Draft Blog Article',
    badge: 'SEO Article',
    description: 'Writes and saves a full blog article or draft with SEO-friendly excerpt, author, and tags.',
    firestoreCollection: 'blog_posts',
    parameters: [
      { name: 'title', type: 'string', required: true, description: 'Catchy, SEO-optimized post title' },
      { name: 'excerpt', type: 'string', required: true, description: '1-2 sentence preview for social/meta tags' },
      { name: 'content', type: 'string', required: true, description: 'Full markdown or HTML article content' },
      { name: 'tags', type: 'string[]', required: false, description: 'List of taxonomy tags (e.g. ["AI", "Growth", "Productivity"])' },
      { name: 'author', type: 'string', required: false, description: 'Author attribution name' }
    ],
    examplePrompt: 'Create a blog post titled "How Autonomous AI Copilots Transform Small Business Efficiency in 2026" with an engaging excerpt and actionable markdown guide.'
  },
  {
    id: 'create_event',
    module: 'Events & Tickets',
    category: 'events',
    name: 'Host Public / Private Event',
    badge: 'Event Schedule',
    description: 'Publishes an upcoming webinar, live workshop, or conference ticket event.',
    firestoreCollection: 'events',
    parameters: [
      { name: 'title', type: 'string', required: true, description: 'Event title' },
      { name: 'date', type: 'string', required: true, description: 'Date in YYYY-MM-DD' },
      { name: 'time', type: 'string', required: false, description: 'Start time (e.g. 18:00 EST)' },
      { name: 'location', type: 'string', required: false, description: 'Physical venue address or webinar URL' },
      { name: 'price', type: 'number', required: false, description: 'Ticket price (0 for free)' },
      { name: 'maxAttendees', type: 'number', required: false, description: 'Seat capacity limit' }
    ],
    examplePrompt: 'Create a free virtual masterclass event titled "Mastering Operations Automation with Gemini" on 2026-12-05 at 13:00 EST on Google Meet with 100 max attendees.'
  },
  {
    id: 'send_sms_message',
    module: 'SMS & Messaging',
    category: 'messaging',
    name: 'Send Instant SMS',
    badge: 'Direct SMS Gateway',
    description: 'Transmits an immediate SMS notification or direct client alert via Twilio / Telnyx.',
    firestoreCollection: 'sms_logs',
    parameters: [
      { name: 'to', type: 'string', required: true, description: 'Recipient phone number in E.164 format (+1...)' },
      { name: 'message', type: 'string', required: true, description: 'Text message body (160 chars recommended)' }
    ],
    examplePrompt: 'Send an SMS to +15551234567 saying: Hi Sarah, your strategy session documents are ready for your review in the portal.'
  },
  {
    id: 'create_email_campaign',
    module: 'Email Marketing',
    category: 'messaging',
    name: 'Create Email Campaign Blast',
    badge: 'Email Campaign',
    description: 'Drafts a broadcast email marketing campaign targeted at all leads or active customers.',
    firestoreCollection: 'campaigns',
    parameters: [
      { name: 'campaignName', type: 'string', required: true, description: 'Internal name for campaign tracking' },
      { name: 'subject', type: 'string', required: true, description: 'Email subject line' },
      { name: 'body', type: 'string', required: true, description: 'Full marketing email copy' },
      { name: 'audience', type: 'string', required: false, description: "'all' | 'leads' | 'customers' | 'vip'" }
    ],
    examplePrompt: 'Create an email campaign titled "Holiday Early Bird 2026" with subject "Exclusive 25% Off All Services This Week" targeting all leads.'
  },
  {
    id: 'update_announcement_banner',
    module: 'Site Settings',
    category: 'settings',
    name: 'Update Global Banner',
    badge: 'Live Site Header',
    description: 'Updates or activates the sitewide announcement banner at the top of every public page.',
    firestoreCollection: 'site_settings',
    parameters: [
      { name: 'text', type: 'string', required: true, description: 'Banner message text' },
      { name: 'enabled', type: 'boolean', required: true, description: 'true to show banner, false to hide' },
      { name: 'link', type: 'string', required: false, description: 'Optional click-through URL or path' }
    ],
    examplePrompt: 'Update announcement banner to enabled: true, text: "🎉 Special Announcement: Our Spring 2026 Booking Calendar is Now Open!", link: "/book"'
  },
  {
    id: 'trigger_cold_lead_scan',
    module: 'CRM & Automation',
    category: 'crm',
    name: 'Run Inactivity Lead Scan',
    badge: 'Automated Lead Agent',
    description: 'Scans the CRM for leads inactive past the configured threshold hours and stages drafts in the Outbox.',
    firestoreCollection: 'ai_review_queue',
    parameters: [
      { name: 'thresholdHours', type: 'number', required: false, description: 'Inactivity cutoff in hours (default: 48)' }
    ],
    examplePrompt: 'Scan CRM leads for anyone inactive for more than 48 hours and stage personalized re-engagement drafts.'
  },
  {
    id: 'trigger_holiday_outreach',
    module: 'Seasonal Greetings',
    category: 'crm',
    name: "Stage Season's Greetings",
    badge: 'Greetings Agent',
    description: 'Scans contacts for upcoming holiday and stages simple, friendly holiday greetings without business or sales talk.',
    firestoreCollection: 'ai_review_queue',
    parameters: [
      { name: 'holiday', type: 'string', required: true, description: 'Holiday name (e.g. Thanksgiving, Christmas, New Year)' },
      { name: 'audience', type: 'string', required: false, description: "'all' | 'clients' | 'leads' | 'vip'" }
    ],
    examplePrompt: 'Stage Thanksgiving greetings wishing everyone a happy holiday and great times with family.'
  }
];


interface DraftItem {
  id: string;
  customerId: string;
  customerName: string;
  customerEmail: string;
  customerPhone?: string;
  channel: 'email' | 'sms' | 'both';
  subject: string;
  emailBody: string;
  smsBody?: string;
  status: 'pending_review' | 'sent' | 'dismissed';
  thresholdHours?: number;
  type?: 'cold_lead' | 'holiday' | string;
  holidayName?: string;
  audienceCategory?: string;
  goal?: string;
  specialOffer?: string | null;
  leadNotes?: string;
  createdAt: any;
}

export interface StagedProposal {
  proposalId: string;
  actionType: string;
  label: string;
  isEdit: boolean;
  targetCollection: string;
  targetId?: string;
  before?: Record<string, any> | null;
  after?: Record<string, any> | null;
  diff?: Array<{ field: string; before: any; after: any }> | null;
  proposedData: Record<string, any>;
  summary: string;
  link: string;
}

interface CopilotMessage {
  id: string;
  sender: 'user' | 'ai';
  text: string;
  stagedProposal?: StagedProposal | null;
  proposalStatus?: 'pending' | 'confirmed' | 'rejected';
  actionExecuted?: {
    type: string;
    label: string;
    id: string;
    details: any;
    link: string;
  } | null;
  reasoningTrace?: Array<{ step: number; tool: string; args: any; resultSummary: string }> | null;
  timestamp: string;
}

export function AIAutomationModule({ adminEmail }: { adminEmail?: string }) {
  const [activeTab, setActiveTab] = useState<'queue' | 'holiday' | 'settings' | 'copilot' | 'playbook'>('queue');
  const [playbookCategory, setPlaybookCategory] = useState<string>('all');
  const [playbookSearch, setPlaybookSearch] = useState<string>('');
  const [copiedPrompt, setCopiedPrompt] = useState<string | null>(null);

  // Review Queue State
  const [drafts, setDrafts] = useState<DraftItem[]>([]);
  const [loadingDrafts, setLoadingDrafts] = useState(true);
  const [scanningLeads, setScanningLeads] = useState(false);
  const [scanMessage, setScanMessage] = useState<string | null>(null);
  const [dispatchingId, setDispatchingId] = useState<string | null>(null);
  const [dismissingId, setDismissingId] = useState<string | null>(null);

  // Holiday Outreach State
  const [showHolidayModal, setShowHolidayModal] = useState<boolean>(false);
  const [upcomingHolidays] = useState<UpcomingHoliday[]>(() => getUpcomingHolidays());
  const [selectedHolidayId, setSelectedHolidayId] = useState<string>(() => getSuggestedHoliday().id);
  const [customHolidayName, setCustomHolidayName] = useState<string>('');
  const [holidayAudience, setHolidayAudience] = useState<'all' | 'clients' | 'leads' | 'vip'>('all');
  const [holidayGoal, setHolidayGoal] = useState<'gratitude' | 'promotion' | 'check_in'>('gratitude');
  const [holidaySpecialOffer, setHolidaySpecialOffer] = useState<string>(() => getSuggestedHoliday().defaultNote || '');
  const [scanningHoliday, setScanningHoliday] = useState<boolean>(false);
  const [outboxFilter, setOutboxFilter] = useState<'all' | 'cold_lead' | 'holiday'>('all');

  // Editable drafts local state (draftId -> { subject, body, smsBody, channel })
  const [editedDrafts, setEditedDrafts] = useState<Record<string, { subject: string; body: string; smsBody: string; channel: 'email' | 'sms' | 'both' }>>({});

  // AI Provider & Sovereign Architecture State
  const [aiProvider, setAiProvider] = useState<'gemini' | 'ollama' | 'custom'>('gemini');
  const [aiEndpoint, setAiEndpoint] = useState<string>('');
  const [aiApiKey, setAiApiKey] = useState<string>('');
  const [selectedModel, setSelectedModel] = useState<string>('');
  const [detectedModels, setDetectedModels] = useState<string[]>([]);
  const [detectingModels, setDetectingModels] = useState<boolean>(false);
  const [detectStatus, setDetectStatus] = useState<{ success?: string; error?: string } | null>(null);
  const [showApiKey, setShowApiKey] = useState(false);
  const [dismissingAll, setDismissingAll] = useState(false);
  const [confirmDismissAll, setConfirmDismissAll] = useState(false);
  const [sendingAllType, setSendingAllType] = useState<'cold_lead' | 'holiday' | null>(null);
  const [confirmSendAllType, setConfirmSendAllType] = useState<'cold_lead' | 'holiday' | null>(null);
  const [dismissAllType, setDismissAllType] = useState<'cold_lead' | 'holiday' | null>(null);

  // Settings State - Default to 'both'
  const [thresholdHours, setThresholdHours] = useState<number>(48);
  const [preferredChannel, setPreferredChannel] = useState<'both' | 'email' | 'sms'>('both');
  const [autoScanEnabled, setAutoScanEnabled] = useState<boolean>(true);
  const [tone, setTone] = useState<'friendly' | 'executive' | 'direct'>('friendly');
  const [customPromptRules, setCustomPromptRules] = useState<string>('');
  const [savingSettings, setSavingSettings] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [lastScanAt, setLastScanAt] = useState<string | null>(null);

  // Notification & Sound State
  const [notificationSound, setNotificationSound] = useState<NotificationSoundType>('chime');
  const [notificationVolume, setNotificationVolume] = useState<number>(0.6);
  const [enableDesktopAlerts, setEnableDesktopAlerts] = useState<boolean>(true);
  const [adminNotifyPhone, setAdminNotifyPhone] = useState<string>('');
  const [adminNotifyEmail, setAdminNotifyEmail] = useState<string>('');

  // Auto-resolution status from Environment & Global Settings
  const [googleChatConfigured, setGoogleChatConfigured] = useState<boolean>(false);
  const [googleChatFromEnv, setGoogleChatFromEnv] = useState<boolean>(false);
  const [effectiveGoogleChatUrl, setEffectiveGoogleChatUrl] = useState<string>('');
  const [adminPhoneConfigured, setAdminPhoneConfigured] = useState<boolean>(false);
  const [adminPhoneFromEnvOrGlobal, setAdminPhoneFromEnvOrGlobal] = useState<boolean>(false);
  const [effectiveAdminPhone, setEffectiveAdminPhone] = useState<string>('');
  const [adminEmailConfigured, setAdminEmailConfigured] = useState<boolean>(false);
  const [adminEmailFromEnv, setAdminEmailFromEnv] = useState<boolean>(false);
  const [effectiveAdminEmail, setEffectiveAdminEmail] = useState<string>('');

  // Google Chat Webhook & Live Chat AI Assistant
  const [googleChatWebhookUrl, setGoogleChatWebhookUrl] = useState<string>('');
  const [testingGoogleChat, setTestingGoogleChat] = useState<boolean>(false);
  const [testGoogleChatStatus, setTestGoogleChatStatus] = useState<{ success?: string; error?: string } | null>(null);
  const [enableAiLiveChat, setEnableAiLiveChat] = useState<boolean>(false);
  const [liveChatPromptRules, setLiveChatPromptRules] = useState<string>('');

  // Prerendered & Custom Knowledge Pages State
  const [customKnowledgePages, setCustomKnowledgePages] = useState<Array<{ path: string; title: string; description: string }>>([]);
  const [newPageTitle, setNewPageTitle] = useState('');
  const [newPagePath, setNewPagePath] = useState('');
  const [newPageDesc, setNewPageDesc] = useState('');
  const [showAddPageModal, setShowAddPageModal] = useState(false);
  const [savingPage, setSavingPage] = useState(false);

  // Copilot State & Real-time Thread History Persistence (No fake greeting message)
  const [copilotMessages, setCopilotMessages] = useState<CopilotMessage[]>([]);
  const [copilotInput, setCopilotInput] = useState('');
  const [copilotLoading, setCopilotLoading] = useState(false);
  const [clearingChat, setClearingChat] = useState<boolean>(false);
  const [showClearConfirm, setShowClearConfirm] = useState<boolean>(false);
  const chatBottomRef = useRef<HTMLDivElement>(null);
  const chatInputRef = useRef<HTMLInputElement>(null);

  // AI Context & Knowledge Inspector Modal State
  const [showContextModal, setShowContextModal] = useState<boolean>(false);
  const [contextLoading, setContextLoading] = useState<boolean>(false);
  const [aiContextData, setAiContextData] = useState<any>(null);

  // Manual Follow-up State
  const [manualFollowupId, setManualFollowupId] = useState<string | null>(null);
  const [manualCustomerSearch, setManualCustomerSearch] = useState<string>('');
  const [manualLogNote, setManualLogNote] = useState<string>('');
  const [loggingManual, setLoggingManual] = useState<boolean>(false);
  const [manualLogStatus, setManualLogStatus] = useState<{ success?: string; error?: string } | null>(null);

  const handleFetchContext = async () => {
    setContextLoading(true);
    setShowContextModal(true);
    try {
      const token = await auth.currentUser?.getIdToken();
      const res = await fetch('/api/router?path=ai-automation', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': token ? `Bearer ${token}` : ''
        },
        body: JSON.stringify({ action: 'get_ai_context' })
      });
      const data = await res.json();
      if (data.success) {
        setAiContextData(data.context);
      }
    } catch (err) {
      console.warn('Failed to fetch AI context:', err);
    } finally {
      setContextLoading(false);
    }
  };

  const handleMarkManualFollowUp = async (draft: DraftItem, customNote?: string) => {
    setManualFollowupId(draft.id);
    try {
      const token = await auth.currentUser?.getIdToken();
      const res = await fetch('/api/router?path=ai-automation', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': token ? `Bearer ${token}` : ''
        },
        body: JSON.stringify({
          action: 'manual_followup',
          customerId: draft.customerId,
          customerEmail: draft.customerEmail,
          customerName: draft.customerName,
          draftId: draft.id,
          note: customNote || 'Direct outreach completed outside automated channels.'
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Failed to mark manual follow-up');

      setDrafts(prev => prev.filter(d => d.id !== draft.id));
      playChime(notificationSound as any, notificationVolume);
    } catch (err: any) {
      alert(`Error marking manual follow-up: ${err.message}`);
    } finally {
      setManualFollowupId(null);
    }
  };

  const handleManualQuickLog = async () => {
    if (!manualCustomerSearch.trim()) return;
    setLoggingManual(true);
    setManualLogStatus(null);
    try {
      const token = await auth.currentUser?.getIdToken();
      const res = await fetch('/api/router?path=ai-automation', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': token ? `Bearer ${token}` : ''
        },
        body: JSON.stringify({
          action: 'manual_followup',
          customerEmail: manualCustomerSearch.includes('@') ? manualCustomerSearch.trim() : undefined,
          customerName: !manualCustomerSearch.includes('@') ? manualCustomerSearch.trim() : undefined,
          note: manualLogNote.trim() || 'Manual outreach logged in AI Settings.'
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Failed to record manual outreach');

      setManualLogStatus({ success: `Recorded manual follow-up for "${manualCustomerSearch}". Inactivity timer reset!` });
      setManualCustomerSearch('');
      setManualLogNote('');
      playChime(notificationSound as any, notificationVolume);
      setTimeout(() => setManualLogStatus(null), 4000);
    } catch (err: any) {
      setManualLogStatus({ error: err.message || 'Failed to record manual outreach' });
    } finally {
      setLoggingManual(false);
    }
  };

  const handleLoadPromptToChat = (promptText: string) => {
    setCopilotInput(promptText);
    setActiveTab('copilot');
    setTimeout(() => {
      chatInputRef.current?.focus();
    }, 100);
  };

  // Real-time synchronization of Copilot thread history from Firestore
  useEffect(() => {
    const q = query(
      collection(db, 'ai_copilot_messages'),
      orderBy('createdAt', 'asc')
    );
    const unsub = onSnapshot(q, (snapshot) => {
      if (snapshot.empty) {
        setCopilotMessages([]);
      } else {
        const msgs: CopilotMessage[] = [];
        snapshot.forEach((docSnap) => {
          const d = docSnap.data();
          msgs.push({
            id: docSnap.id,
            sender: d.sender || 'ai',
            text: d.text || '',
            stagedProposal: d.stagedProposal || null,
            proposalStatus: d.proposalStatus || (d.stagedProposal ? 'pending' : undefined),
            actionExecuted: d.actionExecuted || null,
            reasoningTrace: d.reasoningTrace || null,
            timestamp: d.timestamp || ''
          });
        });
        setCopilotMessages(msgs);
      }
    }, (err) => {
      console.warn('[Copilot History] Listener warning (using local thread):', err);
    });

    return () => unsub();
  }, []);

  const handleClearCopilotHistory = async () => {
    setClearingChat(true);
    try {
      const token = await auth.currentUser?.getIdToken();
      await fetch('/api/router?path=ai-automation', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': token ? `Bearer ${token}` : ''
        },
        body: JSON.stringify({ action: 'clear_copilot_history' })
      });
      setCopilotMessages([]);
      setShowClearConfirm(false);
    } catch (err: any) {
      console.warn('Failed to clear chat history:', err);
    } finally {
      setClearingChat(false);
    }
  };

  const isFirstQueueSnapshot = useRef(true);
  useEffect(() => {
    const q = query(
      collection(db, 'ai_review_queue'),
      where('status', '==', 'pending_review')
    );

    const unsub = onSnapshot(q, (snapshot) => {
      const items: DraftItem[] = [];
      snapshot.forEach((doc) => {
        items.push({ id: doc.id, ...(doc.data() as any) });
      });
      // Sort newest first
      items.sort((a, b) => {
        const tA = a.createdAt?.toDate ? a.createdAt.toDate().getTime() : new Date(a.createdAt || 0).getTime();
        const tB = b.createdAt?.toDate ? b.createdAt.toDate().getTime() : new Date(b.createdAt || 0).getTime();
        return tB - tA;
      });

      // Ping with audio chime and desktop notification when new proposals arrive
      if (!isFirstQueueSnapshot.current && snapshot.docChanges().some(c => c.type === 'added')) {
        playChime(notificationSound as any, notificationVolume);
        if (enableDesktopAlerts) {
          sendPwaNotification('📬 Cold-Lead Proposals Ready', { body: 'New customer follow-up drafts are staged in your Review Outbox.' });
        }
      }
      isFirstQueueSnapshot.current = false;

      setDrafts(items);
      setLoadingDrafts(false);

      // Pre-fill editable state for new drafts
      setEditedDrafts(prev => {
        const next = { ...prev };
        items.forEach(d => {
          if (!next[d.id]) {
            next[d.id] = {
              subject: d.subject || '',
              body: d.emailBody || d.smsBody || '',
              smsBody: d.smsBody || d.emailBody || '',
              channel: d.channel || 'both'
            };
          }
        });
        return next;
      });
    }, (err) => {
      console.warn('[AI Queue] Listener warning:', err);
      setLoadingDrafts(false);
    });

    return () => unsub();
  }, []);

  // ─────────────────────────────────────────────────────────────────────────────
  // 2. LOAD SETTINGS
  // ─────────────────────────────────────────────────────────────────────────────
  useEffect(() => {
    const loadSettings = async () => {
      try {
        const snap = await getDoc(doc(db, 'settings', 'ai_automation'));
        if (snap.exists()) {
          const data = snap.data();
          if (data.provider) setAiProvider(data.provider);
          if (data.endpoint) setAiEndpoint(data.endpoint);
          if (data.apiKey) setAiApiKey(data.apiKey);
          if (data.model) setSelectedModel(data.model);
          if (data.inactivityThresholdHours) setThresholdHours(data.inactivityThresholdHours);
          if (data.preferredChannel) setPreferredChannel(data.preferredChannel);
          if (typeof data.autoScanEnabled === 'boolean') setAutoScanEnabled(data.autoScanEnabled);
          if (data.tone) setTone(data.tone);
          if (data.customPromptRules) setCustomPromptRules(data.customPromptRules);
          if (data.notificationSound) setNotificationSound(data.notificationSound);
          if (typeof data.notificationVolume === 'number') setNotificationVolume(data.notificationVolume);
          if (typeof data.enableDesktopAlerts === 'boolean') setEnableDesktopAlerts(data.enableDesktopAlerts);
          if (data.adminNotifyPhone) setAdminNotifyPhone(data.adminNotifyPhone);
          if (data.adminNotifyEmail) setAdminNotifyEmail(data.adminNotifyEmail);
          if (data.googleChatWebhookUrl) setGoogleChatWebhookUrl(data.googleChatWebhookUrl);
          if (typeof data.enableAiLiveChat === 'boolean') setEnableAiLiveChat(data.enableAiLiveChat);
          if (data.liveChatPromptRules) setLiveChatPromptRules(data.liveChatPromptRules);
          if (data.lastScanAt) {
            const d = data.lastScanAt?.toDate ? data.lastScanAt.toDate() : new Date(data.lastScanAt);
            setLastScanAt(d.toLocaleString());
          }
        }

        // Load custom knowledge & prerendered pages
        try {
          const pagesSnap = await getDoc(doc(db, 'settings', 'custom_pages')).catch(() => null);
          if (pagesSnap?.exists()) {
            const pData = pagesSnap.data();
            if (Array.isArray(pData.pages)) {
              setCustomKnowledgePages(pData.pages);
            }
          }
        } catch (e) {}

        // Also query API for environment variable resolution
        try {
          let token = await auth.currentUser?.getIdToken();
          if (!token && auth.currentUser) {
            token = await auth.currentUser.getIdToken(true);
          }
          const apiRes = await fetch('/api/router?path=ai-automation&action=get_settings', {
            headers: token ? { 'Authorization': `Bearer ${token}` } : {}
          });
          if (apiRes.ok) {
            const apiJson = await apiRes.json();
            if (apiJson?.settings) {
              const s = apiJson.settings;
              setGoogleChatConfigured(!!s.googleChatConfigured);
              setGoogleChatFromEnv(!!s.googleChatFromEnv);
              setEffectiveGoogleChatUrl(s.effectiveGoogleChatWebhookUrl || '');
              setAdminPhoneConfigured(!!s.adminPhoneConfigured);
              setAdminPhoneFromEnvOrGlobal(!!s.adminPhoneFromEnvOrGlobal);
              setEffectiveAdminPhone(s.effectiveAdminPhone || '');
              setAdminEmailConfigured(!!s.adminEmailConfigured);
              setAdminEmailFromEnv(!!s.adminEmailFromEnv);
              setEffectiveAdminEmail(s.effectiveAdminEmail || '');
            }
          }
        } catch (apiErr) {
          console.warn('Could not query AI settings endpoint for environment metadata', apiErr);
        }
      } catch (err) {
        console.warn('Could not load AI settings from Firestore, using defaults', err);
      }
    };
    loadSettings();
  }, []);

  // Scroll copilot to bottom
  useEffect(() => {
    if (activeTab === 'copilot') {
      chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [copilotMessages, activeTab]);

  // ─────────────────────────────────────────────────────────────────────────────
  // 3. SCAN LEADS NOW
  // ─────────────────────────────────────────────────────────────────────────────
  const handleScanColdLeads = async () => {
    setScanningLeads(true);
    setScanMessage(null);
    try {
      const token = await auth.currentUser?.getIdToken();
      const res = await fetch('/api/router?path=ai-automation', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': token ? `Bearer ${token}` : ''
        },
        body: JSON.stringify({
          action: 'scan_leads',
          thresholdHours,
          preferredChannel,
          tone
        })
      });

      const resText = await res.text();
      let data: any = {};
      try {
        data = JSON.parse(resText);
      } catch (parseErr) {
        throw new Error(resText || `Server returned error (${res.status})`);
      }
      if (!res.ok) throw new Error(data.error || data.details || 'Failed scanning leads');

      setScanMessage(data.message || `Scan completed. Found ${data.count} cold leads.`);
      setLastScanAt(new Date().toLocaleString());
      setTimeout(() => setScanMessage(null), 5000);
    } catch (err: any) {
      console.error(err);
      setScanMessage(`Scan error: ${err.message}`);
    } finally {
      setScanningLeads(false);
    }
  };

  const handleScanHoliday = async () => {
    setScanningHoliday(true);
    setScanMessage(null);
    try {
      const activeHolidayDef = upcomingHolidays.find(h => h.id === selectedHolidayId);
      const holidayName = selectedHolidayId === 'custom'
        ? (customHolidayName.trim() || 'Holiday Season')
        : (activeHolidayDef?.name || 'Holiday Season');

      const token = await auth.currentUser?.getIdToken();
      const res = await fetch('/api/router?path=ai-automation', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': token ? `Bearer ${token}` : ''
        },
        body: JSON.stringify({
          action: 'scan_holiday',
          holiday: holidayName,
          audience: holidayAudience,
          goal: 'gratitude',
          specialOffer: holidaySpecialOffer,
          preferredChannel,
          tone
        })
      });

      const resText = await res.text();
      let data: any = {};
      try {
        data = JSON.parse(resText);
      } catch (parseErr) {
        throw new Error(resText || `Server returned error (${res.status})`);
      }
      if (!res.ok) throw new Error(data.error || data.details || 'Failed generating season\'s greetings');

      setScanMessage(data.message || `Season's greetings staged ${data.count} drafts for ${holidayName}.`);
      setLastScanAt(new Date().toLocaleString());
      setShowHolidayModal(false);
      setActiveTab('holiday');
      playChime(notificationSound as any, notificationVolume);
      setTimeout(() => setScanMessage(null), 6000);
    } catch (err: any) {
      console.error(err);
      setScanMessage(`Holiday scan error: ${err.message}`);
    } finally {
      setScanningHoliday(false);
    }
  };

  // ─────────────────────────────────────────────────────────────────────────────
  // 4. APPROVE & SEND DRAFT
  // ─────────────────────────────────────────────────────────────────────────────
  const handleApproveDraft = async (draft: DraftItem) => {
    setDispatchingId(draft.id);
    try {
      const token = await auth.currentUser?.getIdToken();
      const edited = editedDrafts[draft.id] || {
        subject: draft.subject || '',
        body: draft.emailBody || '',
        smsBody: draft.smsBody || '',
        channel: draft.channel || 'both'
      };

      const res = await fetch('/api/router?path=ai-automation', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': token ? `Bearer ${token}` : ''
        },
        body: JSON.stringify({
          action: 'approve_draft',
          draftId: draft.id,
          subject: edited.subject,
          body: edited.body,
          smsBody: edited.smsBody,
          channel: edited.channel,
          recipient: edited.channel === 'email' ? draft.customerEmail : (edited.channel === 'sms' ? draft.customerPhone : undefined),
          customerEmail: draft.customerEmail,
          customerPhone: draft.customerPhone
        })
      });

      const resText = await res.text();
      let data: any = {};
      try {
        data = JSON.parse(resText);
      } catch (parseErr) {
        throw new Error(resText || `Server returned error (${res.status})`);
      }
      if (!res.ok) throw new Error(data.error || data.details || 'Failed to dispatch follow-up');

      // Draft will disappear automatically from queue via Firestore listener
    } catch (err: any) {
      alert(`Dispatch Error: ${err.message}`);
    } finally {
      setDispatchingId(null);
    }
  };

  // ─────────────────────────────────────────────────────────────────────────────
  // 5. DISMISS DRAFT
  // ─────────────────────────────────────────────────────────────────────────────
  const handleDismissDraft = async (draftId: string) => {
    setDismissingId(draftId);
    try {
      const token = await auth.currentUser?.getIdToken();
      await fetch('/api/router?path=ai-automation', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': token ? `Bearer ${token}` : ''
        },
        body: JSON.stringify({
          action: 'dismiss_draft',
          draftId
        })
      });
    } catch (err: any) {
      console.error(err);
    } finally {
      setDismissingId(null);
    }
  };

  // ─────────────────────────────────────────────────────────────────────────────
  // 5B. APPROVE & SEND ALL DRAFTS (BATCH DISPATCH)
  // ─────────────────────────────────────────────────────────────────────────────
  const handleSendAll = async (type: 'cold_lead' | 'holiday') => {
    setSendingAllType(type);
    try {
      const token = await auth.currentUser?.getIdToken();
      const res = await fetch('/api/router?path=ai-automation', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': token ? `Bearer ${token}` : ''
        },
        body: JSON.stringify({
          action: 'approve_all_drafts',
          type,
          edits: editedDrafts
        })
      });

      const resText = await res.text();
      let data: any = {};
      try {
        data = JSON.parse(resText);
      } catch (parseErr) {
        throw new Error(resText || `Server error (${res.status})`);
      }
      if (!res.ok) throw new Error(data.error || data.details || 'Failed to dispatch drafts');

      setScanMessage(data.message || `Dispatched ${data.count} drafts successfully.`);
      setConfirmSendAllType(null);
      playChime(notificationSound as any, notificationVolume);
      if (enableDesktopAlerts) {
        sendPwaNotification('🚀 Batch Dispatch Complete', {
          body: data.message || `Dispatched ${data.count} drafts successfully.`
        });
      }
      setTimeout(() => setScanMessage(null), 6000);
    } catch (err: any) {
      alert(`Send All Error: ${err.message}`);
    } finally {
      setSendingAllType(null);
    }
  };

  // ─────────────────────────────────────────────────────────────────────────────
  // 5C. DISMISS ALL DRAFTS
  // ─────────────────────────────────────────────────────────────────────────────
  const handleDismissAll = async (type?: 'cold_lead' | 'holiday') => {
    setDismissingAll(true);
    try {
      const token = await auth.currentUser?.getIdToken();
      const res = await fetch('/api/router?path=ai-automation', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': token ? `Bearer ${token}` : ''
        },
        body: JSON.stringify({
          action: 'dismiss_all_drafts',
          type
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to dismiss drafts');
      setConfirmDismissAll(false);
      setDismissAllType(null);
    } catch (err: any) {
      alert(`Dismiss All Error: ${err.message}`);
    } finally {
      setDismissingAll(false);
    }
  };

  // ─────────────────────────────────────────────────────────────────────────────
  // 5C. DETECT INSTALLED MODELS IN REAL TIME
  // ─────────────────────────────────────────────────────────────────────────────
  const handleDetectModels = async () => {
    setDetectingModels(true);
    setDetectStatus(null);
    try {
      // 1. Attempt direct browser check (works when dashboard is accessed locally or over local/Tailscale network)
      if (aiProvider === 'ollama') {
        try {
          let directUrl = (aiEndpoint || 'http://localhost:11434').trim().replace(/\/+$/, '');
          if (!directUrl.startsWith('http://') && !directUrl.startsWith('https://')) {
            directUrl = `http://${directUrl}`;
          }
          directUrl = directUrl
            .replace(/\/api\/tags\/?$/i, '')
            .replace(/\/api\/?$/i, '')
            .replace(/\/v1\/models\/?$/i, '')
            .replace(/\/v1\/?$/i, '')
            .replace(/\/+$/, '');

          const directResp = await fetch(`${directUrl}/api/tags`, {
            signal: AbortSignal.timeout(5000)
          });
          if (directResp.ok) {
            const data = await directResp.json();
            const models = Array.isArray(data.models)
              ? data.models.map((m: any) => m.name || m.model).filter(Boolean)
              : (Array.isArray(data.data) ? data.data.map((m: any) => m.id || m.name).filter(Boolean) : []);
            if (models.length > 0) {
              setDetectedModels(models);
              let chosen = selectedModel;
              if (!chosen || !models.includes(chosen)) {
                chosen = models[0];
                setSelectedModel(chosen);
              }
              try {
                await setDoc(doc(db, 'settings', 'ai_automation'), {
                  provider: 'ollama',
                  endpoint: directUrl,
                  apiKey: aiApiKey,
                  model: chosen
                }, { merge: true });
              } catch (saveErr) {
                console.warn('Auto-save settings failed:', saveErr);
              }
              setDetectStatus({ success: `Detected ${models.length} model(s) directly from Ollama endpoint and auto-saved settings!` });
              setDetectingModels(false);
              return;
            }
          }
        } catch (directErr) {
          // Mixed content or CORS blocked direct browser call, continue to serverless router
        }
      }

      // 2. Validate Gemini key before calling backend
      if (aiProvider === 'gemini' && !aiApiKey.trim()) {
        setDetectStatus({
          error: 'Please enter your Google AI Studio API key (starts with AIzaSy...) into the API Key field before detecting models.'
        });
        setDetectingModels(false);
        return;
      }

      // 3. Route via backend serverless action
      let token = await auth.currentUser?.getIdToken().catch(() => '');
      if (!token && auth.currentUser) {
        token = await auth.currentUser.getIdToken(true).catch(() => '');
      }

      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const res = await fetch('/api/router?path=ai-automation', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          action: 'detect_models',
          provider: aiProvider,
          endpoint: aiEndpoint || (aiProvider === 'ollama' ? 'http://localhost:11434' : ''),
          apiKey: aiApiKey
        })
      });

      const resText = await res.text();
      let data: any = {};
      try { data = JSON.parse(resText); } catch { throw new Error(resText || 'Failed to detect models'); }
      if (!res.ok) {
        throw new Error(data.details || data.error || 'Failed to detect models');
      }

      const models: string[] = data.models || [];
      setDetectedModels(models);
      if (models.length > 0) {
        let bestModel = selectedModel;
        if (data.verifiedModel && models.includes(data.verifiedModel)) {
          bestModel = data.verifiedModel;
        } else if (!bestModel || !models.includes(bestModel)) {
          bestModel = models[0];
        }
        setSelectedModel(bestModel);

        // Auto-save verified key and model to Firestore immediately so live chat and copilot work instantly
        try {
          await setDoc(doc(db, 'settings', 'ai_automation'), {
            provider: aiProvider,
            endpoint: aiEndpoint || (aiProvider === 'ollama' ? 'http://localhost:11434' : ''),
            apiKey: aiApiKey,
            model: bestModel
          }, { merge: true });
        } catch (autoSaveErr) {
          console.warn('Auto-save of verified AI settings failed:', autoSaveErr);
        }

        setDetectStatus({ success: `Detected ${models.length} installed model(s) from ${aiProvider.toUpperCase()} and auto-saved active configuration!` });
      } else {
        setDetectStatus({
          error: `Connected to ${aiProvider.toUpperCase()} endpoint, but 0 models were listed. You can select a Quick Select model tag below or type your model tag manually and click Save Settings.`
        });
      }
    } catch (err: any) {
      setDetectStatus({ error: err.message || 'Model detection failed' });
    } finally {
      setDetectingModels(false);
    }
  };

  // ─────────────────────────────────────────────────────────────────────────────
  // 6. SAVE SETTINGS
  // ─────────────────────────────────────────────────────────────────────────────
  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    setSaveSuccess(false);
    try {
      if (aiProvider === 'gemini' && !aiApiKey.trim() && enableAiLiveChat) {
        if (!confirm('Warning: No Gemini API Key is entered. Live AI Chat will not be able to respond to website visitors without a valid key. Do you want to save anyway?')) {
          setSavingSettings(false);
          return;
        }
      }

      const token = await auth.currentUser?.getIdToken();
      const settingsPayload = {
        provider: aiProvider,
        endpoint: aiEndpoint,
        apiKey: aiApiKey,
        model: selectedModel,
        inactivityThresholdHours: thresholdHours,
        preferredChannel,
        autoScanEnabled,
        tone,
        customPromptRules,
        notificationSound,
        notificationVolume,
        enableDesktopAlerts,
        adminNotifyPhone,
        adminNotifyEmail,
        googleChatWebhookUrl,
        enableAiLiveChat,
        liveChatPromptRules
      };

      // Persist directly to client Firestore for immediate reactive reflection
      await setDoc(doc(db, 'settings', 'ai_automation'), settingsPayload, { merge: true });

      try {
        await fetch('/api/router?path=ai-automation', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': token ? `Bearer ${token}` : ''
          },
          body: JSON.stringify({
            action: 'save_settings',
            settings: settingsPayload
          })
        });
      } catch (routerErr) {
        // Direct client Firestore write succeeded; server sync is supplementary
      }

      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err: any) {
      alert(`Save error: ${err.message}`);
    } finally {
      setSavingSettings(false);
    }
  };

  const handleAddCustomPage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPageTitle.trim() || !newPagePath.trim()) {
      alert('Please provide both a Page Title and Page Route / Path.');
      return;
    }
    const cleanPath = newPagePath.trim().startsWith('/') ? newPagePath.trim() : `/${newPagePath.trim()}`;
    const newPage = {
      title: newPageTitle.trim(),
      path: cleanPath,
      description: newPageDesc.trim() || 'Custom website page'
    };
    const updated = [...customKnowledgePages.filter(p => p.path !== cleanPath), newPage];
    setCustomKnowledgePages(updated);
    setNewPageTitle('');
    setNewPagePath('');
    setNewPageDesc('');
    setShowAddPageModal(false);

    try {
      setSavingPage(true);
      await setDoc(doc(db, 'settings', 'custom_pages'), { pages: updated, updatedAt: new Date() }, { merge: true });
    } catch (err: any) {
      console.error('Failed to save custom page:', err);
      alert('Failed to save custom page: ' + err.message);
    } finally {
      setSavingPage(false);
    }
  };

  const handleDeleteCustomPage = async (pathToDelete: string) => {
    if (window.confirm(`Remove "${pathToDelete}" from custom AI knowledge pages?`)) {
      const updated = customKnowledgePages.filter(p => p.path !== pathToDelete);
      setCustomKnowledgePages(updated);
      try {
        await setDoc(doc(db, 'settings', 'custom_pages'), { pages: updated, updatedAt: new Date() }, { merge: true });
      } catch (err: any) {
        console.error('Failed to remove custom page:', err);
      }
    }
  };

  const handleTestGoogleChat = async () => {
    const targetUrl = googleChatWebhookUrl.trim() || effectiveGoogleChatUrl;
    if (!targetUrl && !googleChatConfigured) {
      setTestGoogleChatStatus({ error: 'Please enter a Google Chat Webhook URL first or configure GOOGLE_CHAT_WEBHOOK_URL in environment.' });
      return;
    }
    setTestingGoogleChat(true);
    setTestGoogleChatStatus(null);
    try {
      const token = await auth.currentUser?.getIdToken();
      const res = await fetch('/api/router?path=ai-automation', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': token ? `Bearer ${token}` : ''
        },
        body: JSON.stringify({
          action: 'test_google_chat',
          webhookUrl: targetUrl
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to ping Google Chat');
      }
      setTestGoogleChatStatus({ success: 'Test notification sent to Google Chat space!' });
      setTimeout(() => setTestGoogleChatStatus(null), 5000);
    } catch (err: any) {
      setTestGoogleChatStatus({ error: err.message || 'Error pinging Google Chat' });
    } finally {
      setTestingGoogleChat(false);
    }
  };

  // ─────────────────────────────────────────────────────────────────────────────
  // 7. COPILOT CHAT & TOOL EXECUTION
  // ─────────────────────────────────────────────────────────────────────────────
  const handleSendCopilotMessage = async (overridePrompt?: string) => {
    const textToSend = overridePrompt || copilotInput;
    if (!textToSend.trim() || copilotLoading) return;

    const userMsg: CopilotMessage = {
      id: `usr_${Date.now()}`,
      sender: 'user',
      text: textToSend,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setCopilotMessages(prev => [...prev, userMsg]);
    if (!overridePrompt) setCopilotInput('');
    setCopilotLoading(true);

    try {
      const token = await auth.currentUser?.getIdToken();
      const res = await fetch('/api/router?path=ai-automation', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': token ? `Bearer ${token}` : ''
        },
        body: JSON.stringify({
          action: 'copilot_chat',
          message: textToSend,
          provider: aiProvider,
          endpoint: aiEndpoint,
          apiKey: aiApiKey,
          model: selectedModel,
          history: copilotMessages.slice(-6).map(m => ({ sender: m.sender, text: m.text }))
        })
      });

      const resText = await res.text();
      let data: any = {};
      try {
        data = JSON.parse(resText);
      } catch (parseErr) {
        throw new Error(resText || `Server returned error (${res.status})`);
      }
      if (!res.ok) throw new Error(data.error || data.details || 'Copilot communication error');

      const aiMsg: CopilotMessage = {
        id: data.aiMessageId || `ai_${Date.now()}`,
        sender: 'ai',
        text: data.reply || 'Action executed successfully.',
        stagedProposal: data.stagedProposal || null,
        proposalStatus: data.stagedProposal ? 'pending' : undefined,
        actionExecuted: data.executedAction || null,
        reasoningTrace: data.reasoningTrace || null,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };

      setCopilotMessages(prev => {
        // If message with same id already exists from onSnapshot, avoid duplicate
        if (prev.some(m => m.id === aiMsg.id)) return prev;
        return [...prev, aiMsg];
      });

      // Trigger notification sound & desktop ping when proposal is ready
      if (data.stagedProposal) {
        playChime(notificationSound as any, notificationVolume);
        if (enableDesktopAlerts) {
          sendPwaNotification('🛡️ AI Proposal Ready for Review', { body: `A proposal for "${data.stagedProposal.label}" requires your confirmation.` });
        }
      } else {
        playChime(notificationSound as any, notificationVolume * 0.7);
      }
    } catch (err: any) {
      const errorMsg: CopilotMessage = {
        id: `ai_err_${Date.now()}`,
        sender: 'ai',
        text: `⚠️ Error executing request: ${err.message}`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };
      setCopilotMessages(prev => [...prev, errorMsg]);
    } finally {
      setCopilotLoading(false);
    }
  };

  const [confirmingProposalId, setConfirmingProposalId] = useState<string | null>(null);

  const handleConfirmProposal = async (msgId: string, proposal: StagedProposal) => {
    setConfirmingProposalId(proposal.proposalId);
    try {
      const token = await auth.currentUser?.getIdToken();
      const res = await fetch('/api/router?path=ai-automation', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': token ? `Bearer ${token}` : ''
        },
        body: JSON.stringify({
          action: 'confirm_staged_proposal',
          proposal,
          messageId: msgId
        })
      });

      const resText = await res.text();
      let data: any = {};
      try { data = JSON.parse(resText); } catch(e) { throw new Error(resText); }
      if (!res.ok) throw new Error(data.error || 'Failed to confirm action');

      setCopilotMessages(prev => prev.map(m => {
        if (m.id === msgId) {
          return {
            ...m,
            proposalStatus: 'confirmed',
            actionExecuted: data.executedAction || null,
            text: `${m.text}\n\n✅ **Action Confirmed & Executed to Firebase!**`
          };
        }
        return m;
      }));
    } catch (err: any) {
      alert(`Error confirming action: ${err.message}`);
    } finally {
      setConfirmingProposalId(null);
    }
  };

  const handleRejectProposal = (msgId: string) => {
    setCopilotMessages(prev => prev.map(m => {
      if (m.id === msgId) {
        return {
          ...m,
          proposalStatus: 'rejected',
          text: `${m.text}\n\n🚫 **Proposal Canceled by Administrator.** No changes were made to Firebase.`
        };
      }
      return m;
    }));
  };

  return (
    <div className="flex-1 min-h-0 min-w-0 w-full h-full flex flex-col bg-surface-950 overflow-hidden relative">
      {/* Decoupled Sovereign Visual Component: AIAutomationHeaderView (protected from upstream overwrites) */}
      <AIAutomationHeaderView
        aiProvider={aiProvider}
        selectedModel={selectedModel}
        lastScanAt={lastScanAt}
        scanningLeads={scanningLeads}
        scanningHoliday={scanningHoliday}
        scanMessage={scanMessage}
        onDismissScanMessage={() => setScanMessage(null)}
        onFetchContext={handleFetchContext}
        onScanColdLeads={handleScanColdLeads}
        onOpenHolidayModal={() => setActiveTab('holiday')}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        pendingDraftsCount={drafts.filter(d => d.type !== 'holiday').length}
        holidayDraftsCount={drafts.filter(d => d.type === 'holiday').length}
      />

      {/* ── Dynamic Tab Viewport ── */}
      <div className="flex-1 min-h-0 w-full overflow-hidden flex flex-col">
        {/* ── TAB 1: REVIEW QUEUE (COLD LEADS OUTBOX) ── */}
        {activeTab === 'queue' && (() => {
          const coldDrafts = drafts.filter(d => d.type !== 'holiday');

          return (
            <div className="flex-1 min-h-0 w-full overflow-y-auto custom-scrollbar p-3 sm:p-6 lg:p-8 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-bold text-surface-200">
                    Staged Cold-Lead Follow-Ups ({coldDrafts.length})
                  </h2>
                  <p className="text-xs text-surface-400">
                    Personalized re-engagement follow-ups generated by your active AI engine. Review, edit, and send with one click.
                  </p>
                </div>
                {coldDrafts.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2">
                    {/* Send All Button & Confirmation */}
                    {confirmSendAllType === 'cold_lead' ? (
                      <div className="flex items-center gap-2 bg-violet-950/80 border border-violet-500/40 p-1.5 rounded-xl shadow-lg">
                        <span className="text-[11px] text-violet-200 font-semibold px-2">
                          Send all {coldDrafts.length} follow-up(s)?
                        </span>
                        <button
                          type="button"
                          disabled={sendingAllType === 'cold_lead'}
                          onClick={() => handleSendAll('cold_lead')}
                          className="px-3 py-1 bg-violet-600 hover:bg-violet-500 text-white text-[11px] font-bold rounded-lg transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                          <Send className={`w-3 h-3 ${sendingAllType === 'cold_lead' ? 'animate-spin' : ''}`} />
                          {sendingAllType === 'cold_lead' ? 'Sending...' : `Yes, Send All (${coldDrafts.length})`}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmSendAllType(null)}
                          className="px-2 py-1 bg-surface-800 hover:bg-surface-700 text-surface-300 text-[11px] rounded-lg transition-all cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmSendAllType('cold_lead');
                          setConfirmDismissAll(false);
                        }}
                        className="px-3.5 py-1.5 bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-md transition-all cursor-pointer"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>Send All ({coldDrafts.length})</span>
                      </button>
                    )}

                    {/* Dismiss All */}
                    {confirmDismissAll ? (
                      <div className="flex items-center gap-2 bg-red-950/60 border border-red-500/40 p-1.5 rounded-xl shadow-lg">
                        <span className="text-[11px] text-red-300 font-semibold px-2">Dismiss all {coldDrafts.length} drafts?</span>
                        <button
                          type="button"
                          disabled={dismissingAll}
                          onClick={() => handleDismissAll('cold_lead')}
                          className="px-2.5 py-1 bg-red-600 hover:bg-red-500 text-white text-[11px] font-bold rounded-lg transition-all cursor-pointer"
                        >
                          {dismissingAll ? 'Dismissing...' : 'Yes, Dismiss All'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDismissAll(false)}
                          className="px-2 py-1 bg-surface-800 hover:bg-surface-700 text-surface-300 text-[11px] rounded-lg transition-all cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmDismissAll(true);
                          setConfirmSendAllType(null);
                        }}
                        className="px-3.5 py-1.5 bg-red-500/10 hover:bg-red-500/20 text-red-400 hover:text-red-300 border border-red-500/30 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Dismiss All</span>
                      </button>
                    )}
                  </div>
                )}
              </div>

              {loadingDrafts ? (
                <div className="p-8 text-center text-xs text-surface-500">
                  <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-violet-400" />
                  Loading drafts...
                </div>
              ) : coldDrafts.length === 0 ? (
                <div className="bg-surface-900 border border-surface-800 rounded-2xl p-8 sm:p-12 text-center">
                  <div className="w-12 h-12 rounded-full bg-surface-800 text-surface-400 flex items-center justify-center mx-auto mb-3">
                    <CheckCircle2 className="w-6 h-6 text-emerald-400" />
                  </div>
                  <h3 className="text-base font-bold text-surface-200">Your Cold Lead Outbox Is Clear</h3>
                  <p className="text-xs text-surface-400 max-w-md mx-auto mt-1">
                    There are no cold leads currently pending review. Click below to analyze your CRM for customers who haven't responded within your {thresholdHours}h threshold.
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-2 mt-4">
                    <button
                      type="button"
                      onClick={handleScanColdLeads}
                      disabled={scanningLeads}
                      className="px-4 py-2 bg-surface-800 hover:bg-surface-700 text-surface-200 text-xs font-semibold rounded-xl border border-surface-700 transition-colors inline-flex items-center gap-2"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${scanningLeads ? 'animate-spin' : ''}`} />
                      Scan Cold Leads ({thresholdHours}h threshold)
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('holiday')}
                      className="px-4 py-2 bg-surface-800 hover:bg-surface-700 text-rose-300 text-xs font-semibold rounded-xl border border-surface-700 transition-colors inline-flex items-center gap-2"
                    >
                      <Gift className="w-3.5 h-3.5 text-rose-400" />
                      Go To Season's Greetings Tab →
                    </button>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4">
                  {coldDrafts.map((draft) => {
                    const currentEdit = editedDrafts[draft.id] || {
                      subject: draft.subject,
                      body: draft.emailBody || '',
                      smsBody: draft.smsBody || '',
                      channel: draft.channel || 'both'
                    };

                    const isDispatching = dispatchingId === draft.id;
                    const isDismissing = dismissingId === draft.id;

                    return (
                      <div
                        key={draft.id}
                        className="bg-surface-900 border border-surface-800 hover:border-surface-700 rounded-2xl p-3.5 sm:p-5 shadow-lg transition-all space-y-3 sm:space-y-4"
                      >
                        {/* Top Row: Lead Info & Channel Switcher */}
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-surface-800">
                          <div className="flex items-center gap-3">
                            <div className={`w-9 h-9 rounded-xl border flex items-center justify-center font-bold text-xs shrink-0 ${
                              draft.type === 'holiday'
                                ? 'bg-rose-500/10 border-rose-500/30 text-rose-400'
                                : 'bg-violet-500/10 border-violet-500/30 text-violet-400'
                            }`}>
                              {draft.type === 'holiday' ? '🎁' : draft.customerName.charAt(0).toUpperCase()}
                            </div>
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                                <span className="font-bold text-surface-100 text-sm truncate">{draft.customerName}</span>
                                {draft.type === 'holiday' ? (
                                  <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-rose-500/15 text-rose-300 border border-rose-500/30 shrink-0 flex items-center gap-1">
                                    <Gift className="w-2.5 h-2.5" /> {draft.holidayName || 'Holiday Outreach'}
                                  </span>
                                ) : (
                                  <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-amber-500/10 text-amber-400 border border-amber-500/30 shrink-0">
                                    {draft.thresholdHours}h Inactive
                                  </span>
                                )}
                              </div>
                          <div className="text-[11px] sm:text-xs text-surface-400 flex flex-wrap items-center gap-2 sm:gap-3 mt-0.5">
                            {draft.customerEmail && (
                              <span className="flex items-center gap-1 truncate max-w-[190px] sm:max-w-none">
                                <Mail className="w-3 h-3 text-surface-500 shrink-0" /> {draft.customerEmail}
                              </span>
                            )}
                            {draft.customerPhone && (
                              <span className="flex items-center gap-1 shrink-0">
                                <Smartphone className="w-3 h-3 text-surface-500 shrink-0" /> {draft.customerPhone}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Channel Pill Toggle */}
                      <div className="flex flex-wrap items-center gap-1 bg-surface-950 p-1 rounded-xl border border-surface-800 self-stretch sm:self-auto justify-between sm:justify-start">
                        <button
                          type="button"
                          onClick={() => setEditedDrafts(prev => ({
                            ...prev,
                            [draft.id]: {
                              ...currentEdit,
                              channel: 'both'
                            }
                          }))}
                          className={`flex-1 sm:flex-none px-2.5 sm:px-3 py-1 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                            currentEdit.channel === 'both'
                              ? 'bg-amber-500 text-black font-bold shadow'
                              : 'text-surface-400 hover:text-surface-200'
                          }`}
                        >
                          <Zap className="w-3.5 h-3.5 text-amber-950 shrink-0" /> Both
                        </button>
                        <button
                          type="button"
                          disabled={!draft.customerEmail}
                          onClick={() => setEditedDrafts(prev => ({
                            ...prev,
                            [draft.id]: {
                              ...currentEdit,
                              channel: 'email'
                            }
                          }))}
                          className={`flex-1 sm:flex-none px-2.5 sm:px-3 py-1 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                            currentEdit.channel === 'email'
                              ? 'bg-violet-600 text-white'
                              : 'text-surface-400 hover:text-surface-200 disabled:opacity-30'
                          }`}
                        >
                          <Mail className="w-3.5 h-3.5 shrink-0" /> Email
                        </button>
                        <button
                          type="button"
                          disabled={!draft.customerPhone}
                          onClick={() => setEditedDrafts(prev => ({
                            ...prev,
                            [draft.id]: {
                              ...currentEdit,
                              channel: 'sms'
                            }
                          }))}
                          className={`flex-1 sm:flex-none px-2.5 sm:px-3 py-1 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                            currentEdit.channel === 'sms'
                              ? 'bg-emerald-600 text-white'
                              : 'text-surface-400 hover:text-surface-200 disabled:opacity-30'
                          }`}
                        >
                          <Smartphone className="w-3.5 h-3.5 shrink-0" /> SMS
                        </button>
                      </div>
                    </div>

                    {/* Context Badge if any */}
                    {draft.leadNotes && (
                      <div className="text-[11px] text-surface-400 bg-surface-950 p-2.5 rounded-xl border border-surface-800/80">
                        <span className="font-semibold text-surface-300">Inquiry Context:</span> {draft.leadNotes}
                      </div>
                    )}

                    {/* Email Subject Line (Shown for 'email' or 'both') */}
                    {(currentEdit.channel === 'email' || currentEdit.channel === 'both') && (
                      <div>
                        <label className="block text-[11px] font-semibold text-surface-400 uppercase tracking-wide mb-1">
                          Email Subject Line:
                        </label>
                        <input
                          type="text"
                          value={currentEdit.subject}
                          onChange={(e) => setEditedDrafts(prev => ({
                            ...prev,
                            [draft.id]: { ...currentEdit, subject: e.target.value }
                          }))}
                          className="w-full bg-surface-950 border border-surface-800 rounded-xl px-3 py-2 text-xs text-surface-100 font-medium focus:border-violet-500 focus:outline-none"
                        />
                      </div>
                    )}

                    {/* Email Message Body (Shown for 'email' or 'both') */}
                    {(currentEdit.channel === 'email' || currentEdit.channel === 'both') && (
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="block text-[11px] font-semibold text-surface-400 uppercase tracking-wide">
                            Email Body (Markdown / Plain Text):
                          </label>
                          <span className="text-[10px] text-surface-500 font-mono">
                            {currentEdit.body.length} characters
                          </span>
                        </div>
                        <textarea
                          rows={currentEdit.channel === 'both' ? 4 : 5}
                          value={currentEdit.body}
                          onChange={(e) => setEditedDrafts(prev => ({
                            ...prev,
                            [draft.id]: { ...currentEdit, body: e.target.value }
                          }))}
                          className="w-full bg-surface-950 border border-surface-800 rounded-xl p-3 text-xs text-surface-100 font-mono focus:border-violet-500 focus:outline-none leading-relaxed custom-scrollbar"
                        />
                      </div>
                    )}

                    {/* SMS Message Body (Shown for 'sms' or 'both') */}
                    {(currentEdit.channel === 'sms' || currentEdit.channel === 'both') && (
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="block text-[11px] font-semibold text-emerald-400 uppercase tracking-wide flex items-center gap-1.5">
                            <Smartphone className="w-3 h-3" /> SMS Message Body (Concise Text):
                          </label>
                          <span className="text-[10px] text-surface-500 font-mono">
                            {(currentEdit.smsBody || currentEdit.body).length} characters
                          </span>
                        </div>
                        <textarea
                          rows={2}
                          value={currentEdit.smsBody}
                          placeholder={currentEdit.body || 'Type SMS follow-up message...'}
                          onChange={(e) => setEditedDrafts(prev => ({
                            ...prev,
                            [draft.id]: { ...currentEdit, smsBody: e.target.value }
                          }))}
                          className="w-full bg-surface-950 border border-surface-800 rounded-xl p-3 text-xs text-surface-100 font-mono focus:border-emerald-500 focus:outline-none leading-relaxed custom-scrollbar"
                        />
                      </div>
                    )}

                    {/* Bottom Action Buttons */}
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 pt-2 border-t border-surface-800/60">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleDismissDraft(draft.id)}
                          disabled={isDismissing || isDispatching}
                          className="px-3 py-1.5 text-xs text-surface-400 hover:text-red-400 font-medium transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" /> Dismiss Draft
                        </button>

                        <button
                          type="button"
                          onClick={() => handleMarkManualFollowUp(draft)}
                          disabled={isDismissing || isDispatching || manualFollowupId === draft.id}
                          className="px-3 py-1.5 text-xs text-blue-300 hover:text-blue-200 bg-blue-500/10 hover:bg-blue-500/20 border border-blue-500/30 rounded-xl font-medium transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50"
                          title="Record that you contacted this customer manually (phone call, in-person, custom email) and remove from outbox"
                        >
                          {manualFollowupId === draft.id ? (
                            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <UserCheck className="w-3.5 h-3.5 text-blue-400" />
                          )}
                          <span>Mark Manually Contacted</span>
                        </button>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleApproveDraft(draft)}
                          disabled={isDispatching || isDismissing}
                          className={`w-full sm:w-auto px-4 py-2.5 sm:py-2 text-xs font-semibold rounded-xl shadow-md transition-all flex items-center justify-center gap-1.5 disabled:opacity-50 ${
                            currentEdit.channel === 'both'
                              ? 'bg-amber-500 hover:bg-amber-400 text-black font-bold'
                              : currentEdit.channel === 'sms'
                              ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                              : 'bg-violet-600 hover:bg-violet-500 text-white'
                          }`}
                        >
                          {isDispatching ? (
                            <>
                              <RefreshCw className="w-3.5 h-3.5 animate-spin" /> Dispatching...
                            </>
                          ) : (
                            <>
                              <Send className="w-3.5 h-3.5" /> {currentEdit.channel === 'both' ? 'Approve & Send Both (Email + SMS)' : `Approve & Send ${currentEdit.channel.toUpperCase()}`}
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ); })()}

      {/* ───────────────────────────────────────────────────────────────────── */}
      {/* TAB 2: SEASON'S GREETINGS (STRICTLY SALUTATIONS) */}
      {/* ───────────────────────────────────────────────────────────────────── */}
      {activeTab === 'holiday' && (() => {
        const holidayDrafts = drafts.filter(d => d.type === 'holiday');

        return (
          <div className="flex-1 min-h-0 w-full overflow-y-auto custom-scrollbar p-3 sm:p-6 lg:p-8 space-y-4">
            {/* Header & Quick Action Banner */}
            <div className="bg-gradient-to-r from-rose-950/40 via-surface-900 to-amber-950/30 border border-rose-500/20 rounded-2xl p-4 sm:p-5 shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-center text-rose-400">
                    <Gift className="w-4 h-4" />
                  </div>
                  <h2 className="text-base sm:text-lg font-bold text-surface-100 flex items-center gap-2">
                    Season's Greetings & Personal Salutations
                  </h2>
                  <span className="px-2 py-0.5 text-[10px] font-semibold rounded bg-rose-500/20 text-rose-300 border border-rose-500/30">
                    Strictly Salutations • Zero Marketing
                  </span>
                </div>
                <p className="text-xs text-surface-400 max-w-2xl">
                  Send heartfelt holiday appreciation and warm seasonal greetings to your clients and partners. The AI generates a single unified, personal greeting delivered identically via both SMS and Email.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {/* Send All Season's Greetings Button & Confirmation */}
                {holidayDrafts.length > 0 && (
                  confirmSendAllType === 'holiday' ? (
                    <div className="flex items-center gap-2 bg-rose-950/80 border border-rose-500/40 p-1.5 rounded-xl shadow-lg">
                      <span className="text-[11px] text-rose-200 font-semibold px-2">
                        Send all {holidayDrafts.length} season's greeting(s)?
                      </span>
                      <button
                        type="button"
                        disabled={sendingAllType === 'holiday'}
                        onClick={() => handleSendAll('holiday')}
                        className="px-3 py-1 bg-gradient-to-r from-amber-500 to-rose-500 hover:from-amber-400 hover:to-rose-400 text-black text-[11px] font-extrabold rounded-lg transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <Send className={`w-3 h-3 ${sendingAllType === 'holiday' ? 'animate-spin' : ''}`} />
                        {sendingAllType === 'holiday' ? 'Sending...' : `Yes, Send All (${holidayDrafts.length})`}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmSendAllType(null)}
                        className="px-2 py-1 bg-surface-800 hover:bg-surface-700 text-surface-300 text-[11px] rounded-lg transition-all cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmSendAllType('holiday');
                        setDismissAllType(null);
                      }}
                      className="px-4 py-2 bg-gradient-to-r from-amber-500 to-rose-500 hover:from-amber-400 hover:to-rose-400 text-black text-xs font-extrabold rounded-xl transition-all shadow-md flex items-center gap-1.5 cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Send All ({holidayDrafts.length})</span>
                    </button>
                  )
                )}

                <button
                  type="button"
                  onClick={() => setShowHolidayModal(true)}
                  disabled={scanningHoliday}
                  className="px-4 py-2 bg-surface-800 hover:bg-surface-700 text-surface-200 border border-surface-700 hover:border-surface-600 text-xs font-semibold rounded-xl transition-all shadow-sm flex items-center gap-2 cursor-pointer"
                >
                  <Gift className={`w-3.5 h-3.5 ${scanningHoliday ? 'animate-bounce' : ''}`} />
                  <span>{scanningHoliday ? 'Generating...' : "Generate Season's Greetings"}</span>
                </button>

                {holidayDrafts.length > 0 && (
                  dismissAllType === 'holiday' ? (
                    <div className="flex items-center gap-2 bg-red-950/60 border border-red-500/40 p-1.5 rounded-xl shadow-lg">
                      <span className="text-[11px] text-red-300 font-semibold px-2">Clear all {holidayDrafts.length} greetings?</span>
                      <button
                        type="button"
                        disabled={dismissingAll}
                        onClick={() => handleDismissAll('holiday')}
                        className="px-2.5 py-1 bg-red-600 hover:bg-red-500 text-white text-[11px] font-bold rounded-lg transition-all cursor-pointer"
                      >
                        {dismissingAll ? 'Clearing...' : 'Yes, Clear All'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setDismissAllType(null)}
                        className="px-2 py-1 bg-surface-800 hover:bg-surface-700 text-surface-300 text-[11px] rounded-lg transition-all cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setDismissAllType('holiday');
                        setConfirmSendAllType(null);
                      }}
                      className="px-3 py-2 bg-surface-800/80 hover:bg-surface-700 text-surface-400 hover:text-red-400 border border-surface-700 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Clear Tab</span>
                    </button>
                  )
                )}
              </div>
            </div>

            {loadingDrafts ? (
              <div className="p-8 text-center text-xs text-surface-500">
                <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-rose-400" />
                Loading greetings...
              </div>
            ) : holidayDrafts.length === 0 ? (
              <div className="bg-surface-900 border border-surface-800 rounded-2xl p-8 sm:p-12 text-center space-y-4">
                <div className="w-14 h-14 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-400 flex items-center justify-center mx-auto">
                  <Gift className="w-7 h-7" />
                </div>
                <div className="max-w-md mx-auto space-y-1">
                  <h3 className="text-base font-bold text-surface-200">No Season's Greetings Staged</h3>
                  <p className="text-xs text-surface-400 leading-relaxed">
                    Select an upcoming holiday and target audience below to have your active AI compose warm, personalized season's greetings. Drafts use the exact same text for both Email and SMS.
                  </p>
                </div>

                {/* Inline Quick Selector */}
                <div className="max-w-xl mx-auto pt-2 grid grid-cols-2 sm:grid-cols-4 gap-2 text-left">
                  {upcomingHolidays.slice(0, 4).map((h) => (
                    <button
                      key={h.id}
                      type="button"
                      onClick={() => {
                        setSelectedHolidayId(h.id);
                        setShowHolidayModal(true);
                      }}
                      className="p-3 rounded-xl border border-surface-800 bg-surface-950/70 hover:border-rose-500/40 hover:bg-rose-500/5 transition-all text-left group"
                    >
                      <div className="text-xl mb-1">{h.emoji}</div>
                      <div className="text-xs font-bold text-surface-200 group-hover:text-rose-300 truncate">{h.name}</div>
                      <div className="text-[10px] text-surface-500 mt-0.5">{h.formattedDate}</div>
                    </button>
                  ))}
                </div>

                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => setShowHolidayModal(true)}
                    disabled={scanningHoliday}
                    className="px-5 py-2.5 bg-gradient-to-r from-rose-600 via-amber-600 to-red-600 hover:from-rose-500 hover:via-amber-500 hover:to-red-500 text-white text-xs font-bold rounded-xl transition-all shadow-md inline-flex items-center gap-2"
                  >
                    <Gift className={`w-4 h-4 ${scanningHoliday ? 'animate-bounce' : ''}`} />
                    <span>Open Season's Greetings Generator</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4">
                {holidayDrafts.map((draft) => {
                  const currentEdit = editedDrafts[draft.id] || {
                    subject: draft.subject,
                    body: draft.emailBody || draft.smsBody || '',
                    smsBody: draft.smsBody || draft.emailBody || '',
                    channel: draft.channel || 'both'
                  };

                  // Unified greeting text: keep body and smsBody strictly synchronized
                  const unifiedText = currentEdit.body || currentEdit.smsBody || '';

                  const isDispatching = dispatchingId === draft.id;
                  const isDismissing = dismissingId === draft.id;

                  return (
                    <div
                      key={draft.id}
                      className="bg-surface-900 border border-surface-800 hover:border-surface-700 rounded-2xl p-3.5 sm:p-5 shadow-lg transition-all space-y-3 sm:space-y-4"
                    >
                      {/* Top Row: Contact Info & Channel Selector */}
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-surface-800">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-400 flex items-center justify-center font-bold text-sm shrink-0">
                            🎁
                          </div>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                              <span className="font-bold text-surface-100 text-sm truncate">{draft.customerName}</span>
                              <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-rose-500/15 text-rose-300 border border-rose-500/30 shrink-0 flex items-center gap-1">
                                <Gift className="w-2.5 h-2.5" /> {draft.holidayName || "Season's Greeting"}
                              </span>
                              <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 shrink-0">
                                Personal Salutation
                              </span>
                            </div>
                            <div className="text-[11px] sm:text-xs text-surface-400 flex flex-wrap items-center gap-2 sm:gap-3 mt-0.5">
                              {draft.customerEmail && (
                                <span className="flex items-center gap-1 truncate max-w-[190px] sm:max-w-none">
                                  <Mail className="w-3 h-3 text-surface-500 shrink-0" /> {draft.customerEmail}
                                </span>
                              )}
                              {draft.customerPhone && (
                                <span className="flex items-center gap-1 shrink-0">
                                  <Smartphone className="w-3 h-3 text-surface-500 shrink-0" /> {draft.customerPhone}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Channel Pill Toggle */}
                        <div className="flex flex-wrap items-center gap-1 bg-surface-950 p-1 rounded-xl border border-surface-800 self-stretch sm:self-auto justify-between sm:justify-start">
                          <button
                            type="button"
                            onClick={() => setEditedDrafts(prev => ({
                              ...prev,
                              [draft.id]: { ...currentEdit, channel: 'both' }
                            }))}
                            className={`flex-1 sm:flex-none px-2.5 sm:px-3 py-1 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                              currentEdit.channel === 'both'
                                ? 'bg-amber-500 text-black font-bold shadow'
                                : 'text-surface-400 hover:text-surface-200'
                            }`}
                          >
                            <Zap className="w-3.5 h-3.5 text-amber-950 shrink-0" /> Both (Email + SMS)
                          </button>
                          <button
                            type="button"
                            disabled={!draft.customerEmail}
                            onClick={() => setEditedDrafts(prev => ({
                              ...prev,
                              [draft.id]: { ...currentEdit, channel: 'email' }
                            }))}
                            className={`flex-1 sm:flex-none px-2.5 sm:px-3 py-1 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                              currentEdit.channel === 'email'
                                ? 'bg-violet-600 text-white font-bold shadow'
                                : 'text-surface-400 hover:text-surface-200 disabled:opacity-30'
                            }`}
                          >
                            <Mail className="w-3.5 h-3.5 shrink-0" /> Email Only
                          </button>
                          <button
                            type="button"
                            disabled={!draft.customerPhone}
                            onClick={() => setEditedDrafts(prev => ({
                              ...prev,
                              [draft.id]: { ...currentEdit, channel: 'sms' }
                            }))}
                            className={`flex-1 sm:flex-none px-2.5 sm:px-3 py-1 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                              currentEdit.channel === 'sms'
                                ? 'bg-emerald-600 text-white font-bold shadow'
                                : 'text-surface-400 hover:text-surface-200 disabled:opacity-30'
                            }`}
                          >
                            <Smartphone className="w-3.5 h-3.5 shrink-0" /> SMS Only
                          </button>
                        </div>
                      </div>

                      {/* Subject Line (Email) */}
                      {(currentEdit.channel === 'email' || currentEdit.channel === 'both') && (
                        <div className="space-y-1">
                          <label className="text-[11px] font-semibold text-surface-400 flex items-center gap-1">
                            <Mail className="w-3 h-3 text-rose-400" />
                            Email Subject
                          </label>
                          <input
                            type="text"
                            value={currentEdit.subject}
                            onChange={(e) => setEditedDrafts(prev => ({
                              ...prev,
                              [draft.id]: { ...currentEdit, subject: e.target.value }
                            }))}
                            className="w-full bg-surface-950 border border-surface-800 rounded-xl px-3 py-2 text-xs text-surface-200 focus:outline-none focus:border-rose-500 transition-colors"
                          />
                        </div>
                      )}

                      {/* Single Unified Greeting Message for BOTH Email and SMS */}
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <label className="text-[11px] font-semibold text-surface-300 flex items-center gap-1.5">
                            <Sparkles className="w-3.5 h-3.5 text-rose-400" />
                            Season's Greeting Message (Identical for Email & SMS)
                          </label>
                          <span className="text-[10px] text-surface-500 font-mono">
                            {unifiedText.length} chars
                          </span>
                        </div>
                        <textarea
                          rows={3}
                          value={unifiedText}
                          onChange={(e) => {
                            const val = e.target.value;
                            setEditedDrafts(prev => ({
                              ...prev,
                              [draft.id]: {
                                ...currentEdit,
                                body: val,
                                smsBody: val
                              }
                            }));
                          }}
                          className="w-full bg-surface-950 border border-surface-800 rounded-xl p-3 text-xs text-surface-200 focus:outline-none focus:border-rose-500 transition-colors custom-scrollbar leading-relaxed"
                          placeholder="Warm, heartfelt greeting without marketing copy..."
                        />
                        <div className="flex items-center gap-1.5 text-[11px] text-emerald-400/90 bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1.5 rounded-xl">
                          <Check className="w-3.5 h-3.5 shrink-0" />
                          <span>Exact same text will be sent across Email and SMS. Strictly personal salutations with zero marketing or sales pitch.</span>
                        </div>
                      </div>

                      {/* Footer Actions: Dismiss or Approve & Send */}
                      <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-surface-800">
                        <button
                          type="button"
                          disabled={isDismissing}
                          onClick={() => handleDismissDraft(draft.id)}
                          className="text-xs text-surface-500 hover:text-red-400 flex items-center gap-1.5 transition-colors self-start sm:self-auto py-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          {isDismissing ? 'Dismissing...' : 'Dismiss Greeting'}
                        </button>

                        <button
                          type="button"
                          disabled={isDispatching}
                          onClick={() => handleApproveDraft(draft)}
                          className={`w-full sm:w-auto px-4 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all shadow-md ${
                            currentEdit.channel === 'both'
                              ? 'bg-gradient-to-r from-amber-500 to-rose-500 hover:from-amber-400 hover:to-rose-400 text-black font-extrabold'
                              : currentEdit.channel === 'sms'
                              ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                              : 'bg-rose-600 hover:bg-rose-500 text-white'
                          }`}
                        >
                          {isDispatching ? (
                            <>
                              <RefreshCw className="w-3.5 h-3.5 animate-spin" /> Dispatching...
                            </>
                          ) : (
                            <>
                              <Send className="w-3.5 h-3.5" /> {currentEdit.channel === 'both' ? 'Approve & Send Both (Email + SMS)' : `Approve & Send ${currentEdit.channel.toUpperCase()}`}
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      })()}

      {/* ───────────────────────────────────────────────────────────────────── */}
      {/* TAB 3: SETTINGS & INTERVAL CONFIGURATION */}
      {/* ───────────────────────────────────────────────────────────────────── */}
      {activeTab === 'settings' && (
        <div className="flex-1 min-h-0 w-full overflow-y-auto custom-scrollbar p-3 sm:p-6 lg:p-8">
          <div className="w-full max-w-5xl mx-auto pb-12">
            <form onSubmit={handleSaveSettings} className="bg-surface-900 border border-surface-800 rounded-2xl p-4 sm:p-6 shadow-xl space-y-6 w-full">
          <div className="flex items-center gap-3 pb-4 border-b border-surface-800">
            <div className="w-10 h-10 rounded-xl bg-violet-500/10 border border-violet-500/30 flex items-center justify-center text-violet-400 shrink-0">
              <Sliders className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-surface-100 flex items-center gap-2">
                AI Operations Settings & System Rules
              </h2>
              <p className="text-xs text-surface-400 mt-0.5">
                Configure your active AI inference engine, timing intervals, automated notifications, and sovereign prompt rules.
              </p>
            </div>
          </div>

          {/* AI Provider Architecture Section */}
          <div className="p-4 bg-surface-950/80 border border-surface-800 rounded-2xl space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-xs font-bold text-surface-200 flex items-center gap-2">
                  <Server className="w-4 h-4 text-violet-400" />
                  AI Engine & Inference Provider
                </h3>
                <p className="text-[11px] text-surface-400 mt-0.5">
                  Choose your active AI engine. Supports Google Gemini, sovereign offline Ollama, or remote OpenAI-compatible servers.
                </p>
              </div>
              <span className="px-2 py-0.5 text-[10px] font-mono rounded bg-violet-500/10 text-violet-300 border border-violet-500/30">
                Active: {aiProvider.toUpperCase()}
              </span>
            </div>

            {/* Provider Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {[
                { id: 'gemini', name: 'Google Gemini', desc: 'Cloud inference via Google AI Studio', defaultUrl: 'https://generativelanguage.googleapis.com' },
                { id: 'ollama', name: 'Ollama (Local / Remote)', desc: '100% private, sovereign offline AI', defaultUrl: 'http://localhost:11434' },
                { id: 'custom', name: 'Custom OpenAI-Compatible', desc: 'Self-hosted vLLM, LM Studio, etc.', defaultUrl: 'http://localhost:1234/v1' }
              ].map((p) => (
                <button
                  type="button"
                  key={p.id}
                  onClick={() => {
                    setAiProvider(p.id as any);
                    if (!aiEndpoint || aiEndpoint.includes('localhost') || aiEndpoint.includes('11434') || aiEndpoint.includes('1234') || p.id === 'gemini') {
                      setAiEndpoint(p.defaultUrl);
                    }
                    if (p.id === 'gemini' && !selectedModel && detectedModels.length > 0) {
                      setSelectedModel(detectedModels[0]);
                    }
                    setDetectStatus(null);
                  }}
                  className={`p-3 rounded-xl border text-left transition-all ${
                    aiProvider === p.id
                      ? 'border-violet-500 bg-violet-500/10 text-violet-200 shadow-sm'
                      : 'border-surface-800 bg-surface-900/60 text-surface-400 hover:border-surface-700'
                  }`}
                >
                  <div className="flex items-center gap-2 font-bold text-xs text-surface-200">
                    <Radio className={`w-3.5 h-3.5 ${aiProvider === p.id ? 'text-violet-400' : 'text-surface-600'}`} />
                    {p.name}
                  </div>
                  <div className="text-[10px] text-surface-400 mt-1 leading-relaxed">{p.desc}</div>
                </button>
              ))}
            </div>

            {/* Endpoint URL Input */}
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-surface-300">
                Endpoint URL
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={aiEndpoint}
                  onChange={(e) => setAiEndpoint(e.target.value)}
                  placeholder={aiProvider === 'ollama' ? 'http://localhost:11434' : (aiProvider === 'gemini' ? 'https://generativelanguage.googleapis.com' : 'http://localhost:1234/v1')}
                  className="flex-1 bg-surface-900 border border-surface-800 rounded-xl px-3 py-2 text-xs text-surface-100 font-mono focus:border-violet-500 focus:outline-none"
                />
                {aiProvider === 'ollama' && (
                  <button
                    type="button"
                    onClick={() => setAiEndpoint('http://localhost:11434')}
                    className="px-3 py-1.5 bg-surface-900 hover:bg-surface-800 text-surface-300 text-[11px] font-mono rounded-xl border border-surface-800"
                  >
                    Set Localhost (11434)
                  </button>
                )}
              </div>

              {aiEndpoint.includes('5173') && (
                <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs flex items-center justify-between gap-2 mt-1">
                  <div className="flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span><b>Port 5173 is the website</b>, not Ollama! Ollama uses port <b>11434</b>.</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAiEndpoint('http://localhost:11434')}
                    className="px-2.5 py-1 bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 rounded-lg text-[10px] font-bold underline shrink-0"
                  >
                    Change to 11434
                  </button>
                </div>
              )}

              {aiProvider === 'ollama' && (
                <div className="p-3 rounded-xl bg-violet-950/20 border border-violet-800/40 text-[11px] text-surface-300 space-y-1 mt-2">
                  <p className="font-semibold text-violet-300 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-violet-400" /> Connecting Local Ollama to Seventy1:
                  </p>
                  <p className="text-surface-400 leading-relaxed">
                    • <b>Local Dev Dashboard:</b> When running locally (<code className="text-violet-300">http://localhost:5173</code>), direct access to <code className="text-violet-300">http://localhost:11434</code> works instantly without any proxy.<br />
                    • <b>Live Cloud Site (seventy1.net):</b> Cloud servers cannot reach your computer's private localhost. Use an HTTPS tunnel (e.g. run <code className="text-violet-300">cloudflared tunnel --url http://localhost:11434</code> or <code className="text-violet-300">ngrok http 11434</code>) and paste the public HTTPS URL in the Endpoint box. Ensure <code className="text-violet-300">OLLAMA_ORIGINS="*"</code> is set in your Ollama environment.
                  </p>
                </div>
              )}
            </div>

            {/* API Key (Optional for Ollama) */}
            {aiProvider !== 'ollama' && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-semibold text-surface-300">
                    {aiProvider === 'gemini' ? 'Google AI Studio API Key' : 'API Key / Bearer Token'}
                  </label>
                  <span className={`text-[10px] font-medium flex items-center gap-1 ${aiApiKey ? 'text-emerald-400' : 'text-amber-400'}`}>
                    {aiApiKey ? <CheckCircle2 className="w-3 h-3" /> : <AlertTriangle className="w-3 h-3" />}
                    {aiApiKey ? 'API Key Configured' : (aiProvider === 'gemini' ? 'API Key Required' : 'Required if authentication enabled')}
                  </span>
                </div>
                <div className="relative">
                  <input
                    type={showApiKey ? 'text' : 'password'}
                    value={aiApiKey}
                    onChange={(e) => setAiApiKey(e.target.value)}
                    placeholder={aiProvider === 'gemini' ? 'AIzaSy...' : 'sk-...'}
                    className={`w-full bg-surface-900 border rounded-xl px-3 py-2 pr-10 text-xs text-surface-100 font-mono focus:outline-none ${
                      !aiApiKey && aiProvider === 'gemini' ? 'border-amber-500/50 focus:border-amber-400' : 'border-surface-800 focus:border-violet-500'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowApiKey(!showApiKey)}
                    className="absolute right-3 top-2.5 text-surface-500 hover:text-surface-300"
                  >
                    {showApiKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
                {aiProvider === 'gemini' && !aiApiKey && (
                  <div className="p-2.5 bg-amber-500/10 border border-amber-500/20 rounded-xl text-[11px] text-amber-300 flex items-start gap-2 mt-1">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
                    <div>
                      <span className="font-semibold">Gemini API Key Required:</span> Paste your Google AI Studio API key (starts with <code className="font-mono bg-black/40 px-1 py-0.5 rounded text-amber-200">AIzaSy...</code>) and click <strong>Detect Installed Models</strong> or <strong>Save AI Automation Rules</strong> to activate live AI chat.
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Dynamic Model Detection & Selection */}
            <div className="space-y-2 pt-2 border-t border-surface-800/80">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <label className="block text-xs font-semibold text-surface-300">
                    Installed / Available Model
                  </label>
                  <p className="text-[10px] text-surface-500">
                    Query the endpoint in real time to populate installed models dynamically.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleDetectModels}
                  disabled={detectingModels}
                  className="px-3.5 py-1.5 bg-violet-600/20 hover:bg-violet-600/30 text-violet-300 border border-violet-500/30 rounded-xl text-xs font-semibold flex items-center gap-1.5 self-start sm:self-auto transition-all disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${detectingModels ? 'animate-spin' : ''}`} />
                  {detectingModels ? 'Detecting Models...' : 'Detect Installed Models'}
                </button>
              </div>

              {detectStatus && (
                <div className={`p-2.5 rounded-xl text-xs flex items-center gap-2 ${
                  detectStatus.success
                    ? 'bg-emerald-500/10 border border-emerald-500/30 text-emerald-300'
                    : 'bg-red-500/10 border border-red-500/30 text-red-300'
                }`}>
                  {detectStatus.success ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}
                  <span>{detectStatus.success || detectStatus.error}</span>
                </div>
              )}

              {detectedModels.length > 0 && (
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px] text-surface-400">
                    <span>Detected Live from {aiProvider.toUpperCase()}:</span>
                    <span className="text-emerald-400 font-medium">✓ {detectedModels.length} models found</span>
                  </div>
                  <select
                    value={detectedModels.includes(selectedModel) ? selectedModel : '__custom__'}
                    onChange={(e) => {
                      if (e.target.value !== '__custom__') {
                        setSelectedModel(e.target.value);
                      }
                    }}
                    className="w-full bg-surface-900 border border-surface-800 rounded-xl px-3 py-2 text-xs text-surface-100 font-mono focus:border-violet-500 focus:outline-none"
                  >
                    {detectedModels.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                    <option value="__custom__">Custom / Type model tag manually...</option>
                  </select>
                </div>
              )}

              <div className="space-y-1">
                <label className="block text-[11px] text-surface-400">
                  {detectedModels.length > 0 ? 'Or specify custom model name / tag:' : 'Model Name / Tag:'}
                </label>
                <input
                  type="text"
                  value={selectedModel}
                  onChange={(e) => setSelectedModel(e.target.value)}
                  placeholder="Enter model name or click Detect Available Models"
                  className="w-full bg-surface-900 border border-surface-800 rounded-xl px-3 py-2 text-xs text-surface-100 font-mono focus:border-violet-500 focus:outline-none"
                />

                {aiProvider === 'gemini' && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    <span className="text-[10px] text-surface-400">Quick Select:</span>
                    {detectedModels.length > 0 ? (
                      detectedModels.slice(0, 5).map(m => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setSelectedModel(m)}
                          className={`px-2 py-0.5 rounded-lg text-[10px] font-mono border transition-all ${
                            selectedModel === m
                              ? 'bg-violet-600/30 border-violet-500 text-violet-200 font-bold'
                              : 'bg-surface-800/80 hover:bg-surface-700 border-surface-700 text-surface-300'
                          }`}
                        >
                          {m} {selectedModel === m ? '✓' : ''}
                        </button>
                      ))
                    ) : (
                      <button
                        type="button"
                        onClick={handleDetectModels}
                        className="px-2 py-0.5 rounded-lg text-[10px] bg-violet-500/10 hover:bg-violet-500/20 text-violet-300 border border-violet-500/30 font-medium transition-all"
                      >
                        ⚡ Detect Available Models
                      </button>
                    )}
                  </div>
                )}

                {aiProvider === 'ollama' && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    <span className="text-[10px] text-surface-400">Quick Select:</span>
                    {[
                      { tag: 'qwen2.5-coder:7b', label: 'Qwen 2.5 Coder 7B' },
                      { tag: 'qwen2.5:7b', label: 'Qwen 2.5 7B' },
                      { tag: 'qwen2.5:3b', label: 'Qwen 2.5 3B' },
                      { tag: 'llama3.1:8b', label: 'Llama 3.1 8B' },
                      { tag: 'mistral:7b', label: 'Mistral 7B' },
                    ].map(preset => (
                      <button
                        key={preset.tag}
                        type="button"
                        onClick={() => setSelectedModel(preset.tag)}
                        className={`px-2 py-0.5 rounded-lg text-[10px] font-mono border transition-all ${
                          selectedModel === preset.tag
                            ? 'bg-violet-600/30 border-violet-500 text-violet-200 font-bold'
                            : 'bg-surface-800/80 hover:bg-surface-700 border-surface-700 text-surface-300'
                        }`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                )}

                <p className="text-[10px] text-surface-500">
                  Click <b>"Detect Installed Models"</b> above to populate automatically, or click a Quick Select pill or type any model name manually.
                </p>
              </div>
            </div>
          </div>

          {/* Timing Interval Selector */}
          <div className="space-y-2">
            <label className="block text-xs font-bold text-surface-300">
              Inactivity Interval (When to trigger cold-lead follow-up)
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              {[
                { label: '12 Hours', val: 12 },
                { label: '24 Hours', val: 24 },
                { label: '48 Hours (Standard)', val: 48 },
                { label: '72 Hours (3 Days)', val: 72 },
                { label: '7 Days (1 Week)', val: 168 }
              ].map((opt) => (
                <button
                  type="button"
                  key={opt.val}
                  onClick={() => setThresholdHours(opt.val)}
                  className={`p-3 rounded-xl border text-xs font-semibold text-center transition-all ${
                    thresholdHours === opt.val
                      ? 'border-violet-500 bg-violet-500/10 text-violet-300'
                      : 'border-surface-800 bg-surface-950 text-surface-400 hover:border-surface-700'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Preferred Channel */}
          <div className="space-y-2">
            <label className="block text-xs font-bold text-surface-300">
              Default Delivery Channel
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-xl">
              <button
                type="button"
                onClick={() => setPreferredChannel('both')}
                className={`p-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 transition-all ${
                  preferredChannel === 'both'
                    ? 'border-amber-500 bg-amber-500/10 text-amber-300 shadow-sm'
                    : 'border-surface-800 bg-surface-950 text-surface-400 hover:border-surface-700'
                }`}
              >
                <Zap className="w-4 h-4 text-amber-400" /> Both Email & SMS (Default)
              </button>
              <button
                type="button"
                onClick={() => setPreferredChannel('email')}
                className={`p-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 transition-all ${
                  preferredChannel === 'email'
                    ? 'border-violet-500 bg-violet-500/10 text-violet-300'
                    : 'border-surface-800 bg-surface-950 text-surface-400 hover:border-surface-700'
                }`}
              >
                <Mail className="w-4 h-4" /> Email Only
              </button>
              <button
                type="button"
                onClick={() => setPreferredChannel('sms')}
                className={`p-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 transition-all ${
                  preferredChannel === 'sms'
                    ? 'border-emerald-500 bg-emerald-500/10 text-emerald-300'
                    : 'border-surface-800 bg-surface-950 text-surface-400 hover:border-surface-700'
                }`}
              >
                <Smartphone className="w-4 h-4" /> SMS Only
              </button>
            </div>
          </div>

          {/* Manual Follow-up Protocol & Quick Outreach Logger */}
          <div className="p-4 bg-surface-950 rounded-xl border border-surface-800/80 space-y-3">
            <div>
              <h3 className="text-xs font-bold text-surface-200 flex items-center gap-1.5">
                <UserCheck className="w-4 h-4 text-blue-400" />
                Manual Follow-Up Protocol & Quick Outreach Logger
              </h3>
              <p className="text-[11px] text-surface-400 mt-0.5 leading-relaxed">
                Did you contact a client directly outside the platform (via phone call, custom email, or meeting)? Log it here or in the Review Outbox to immediately record the touchpoint in CRM and reset their cold-lead inactivity timer.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input
                type="text"
                placeholder="Customer Name or Email..."
                value={manualCustomerSearch}
                onChange={(e) => setManualCustomerSearch(e.target.value)}
                className="sm:col-span-1 bg-surface-900 border border-surface-800 rounded-xl px-3 py-2 text-xs text-surface-100 font-medium focus:border-violet-500 focus:outline-none"
              />
              <input
                type="text"
                placeholder="Outreach note (e.g. Discussed proposal via phone)..."
                value={manualLogNote}
                onChange={(e) => setManualLogNote(e.target.value)}
                className="sm:col-span-1 bg-surface-900 border border-surface-800 rounded-xl px-3 py-2 text-xs text-surface-100 font-medium focus:border-violet-500 focus:outline-none"
              />
              <button
                type="button"
                disabled={loggingManual || !manualCustomerSearch.trim()}
                onClick={handleManualQuickLog}
                className="sm:col-span-1 px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-colors disabled:opacity-50 shadow-sm"
              >
                {loggingManual ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                <span>Record Manual Outreach</span>
              </button>
            </div>
            {manualLogStatus?.success && (
              <p className="text-[11px] text-emerald-400 font-medium flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" /> {manualLogStatus.success}
              </p>
            )}
            {manualLogStatus?.error && (
              <p className="text-[11px] text-rose-400 font-medium flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5" /> {manualLogStatus.error}
              </p>
            )}
          </div>

          {/* AI Tone */}
          <div className="space-y-2">
            <label className="block text-xs font-bold text-surface-300">
              AI Copywriting Tone
            </label>
            <div className="grid grid-cols-3 gap-2.5 max-w-lg">
              {[
                { id: 'friendly', label: 'Warm & Friendly' },
                { id: 'executive', label: 'Executive & Formal' },
                { id: 'direct', label: 'Short & Direct' }
              ].map((t) => (
                <button
                  type="button"
                  key={t.id}
                  onClick={() => setTone(t.id as any)}
                  className={`p-2.5 rounded-xl border text-xs font-semibold text-center transition-all ${
                    tone === t.id
                      ? 'border-violet-500 bg-violet-500/10 text-violet-300'
                      : 'border-surface-800 bg-surface-950 text-surface-400 hover:border-surface-700'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {/* Custom Rules */}
          <div className="space-y-2">
            <label className="block text-xs font-bold text-surface-300">
              Custom Business Rules / Prompts (Optional)
            </label>
            <p className="text-[11px] text-surface-400">
              Add any special guidelines for the AI (e.g. <i>"Always mention our free 15-minute consultation; never quote prices in first follow-up."</i>)
            </p>
            <textarea
              rows={3}
              value={customPromptRules}
              onChange={(e) => setCustomPromptRules(e.target.value)}
              placeholder="e.g. Mention that we offer tailored packages and flexible payment milestones."
              className="w-full bg-surface-950 border border-surface-800 rounded-xl p-3 text-xs text-surface-100 focus:border-violet-500 focus:outline-none custom-scrollbar"
            />
          </div>

          {/* Notification & Sound Configuration */}
          <div className="space-y-4 pt-4 border-t border-surface-800/80">
            <div>
              <h3 className="text-xs font-bold text-surface-200 flex items-center gap-1.5">
                <Bell className="w-4 h-4 text-violet-400" />
                Site-Wide Human-in-the-Loop Notification Alerts
              </h3>
              <p className="text-[11px] text-surface-400 mt-0.5">
                Configure audio chimes and alerts when the AI finishes staging proposals or when cold-leads are detected.
              </p>
            </div>

            {/* Site-wide Banner */}
            <div className="p-3 bg-violet-950/20 border border-violet-800/30 rounded-xl text-[11px] text-surface-300 space-y-1">
              <p className="font-semibold text-violet-300 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-violet-400" /> Integrated With Site-Wide Notification Engine:
              </p>
              <p className="text-surface-400 leading-relaxed">
                Staged AI proposals and cold-lead outbox items trigger your dashboard's global notification system in real time, respecting your audio chime and device push settings.
              </p>
            </div>

            {/* Sound Profile Selector & Test Button */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-surface-300">
                  Notification Chime Sound
                </label>
                <div className="flex items-center gap-2">
                  <select
                    value={notificationSound}
                    onChange={(e) => {
                      const sound = e.target.value as NotificationSoundType;
                      setNotificationSound(sound);
                      playChime(sound as any, notificationVolume);
                    }}
                    className="flex-1 bg-surface-900 border border-surface-800 rounded-xl px-3 py-2 text-xs text-surface-100 font-medium focus:border-violet-500 focus:outline-none"
                  >
                    <option value="default">Standard Site Chime (/chat-notif.wav)</option>
                    <option value="chime">Ascending Crystal Chime</option>
                    <option value="bell">Warm Bell Strike</option>
                    <option value="pulse">Digital Cyber Pulse</option>
                    <option value="pop">Soft Bubble Pop</option>
                    <option value="none">Mute / Silent (No Sound)</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => playChime(notificationSound as any, notificationVolume)}
                    className="px-3 py-2 bg-surface-800 hover:bg-surface-700 text-surface-200 rounded-xl text-xs font-semibold flex items-center gap-1.5 shrink-0 transition-colors"
                  >
                    <Volume2 className="w-3.5 h-3.5 text-violet-400" />
                    Test Chime
                  </button>
                </div>
              </div>

              {/* Volume Slider */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-semibold text-surface-300">
                    Chime Volume
                  </label>
                  <span className="text-[10px] text-surface-400 font-mono">
                    {Math.round(notificationVolume * 100)}%
                  </span>
                </div>
                <div className="flex items-center gap-3 pt-1">
                  <VolumeX className="w-3.5 h-3.5 text-surface-500 shrink-0" />
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.05"
                    value={notificationVolume}
                    onChange={(e) => {
                      const val = parseFloat(e.target.value);
                      setNotificationVolume(val);
                    }}
                    onMouseUp={() => playChime(notificationSound as any, notificationVolume)}
                    className="w-full accent-violet-500 cursor-pointer"
                  />
                  <Volume2 className="w-3.5 h-3.5 text-violet-400 shrink-0" />
                </div>
              </div>
            </div>

            {/* Desktop / PWA Push Notifications Toggle */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 bg-surface-950 rounded-xl border border-surface-800/80">
              <div className="space-y-0.5">
                <span className="text-xs font-semibold text-surface-200 flex items-center gap-1.5">
                  <BellRing className="w-3.5 h-3.5 text-emerald-400" />
                  Browser & Desktop Push Notifications
                </span>
                <p className="text-[10px] text-surface-400">
                  Sends an OS alert when a proposal is ready, even if you are viewing another tab or app.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (!enableDesktopAlerts) {
                    if (typeof window !== 'undefined' && 'Notification' in window) {
                      Notification.requestPermission().then((perm) => {
                        if (perm === 'granted') {
                          setEnableDesktopAlerts(true);
                          sendPwaNotification('AI Operations Alerts Enabled', {
                            body: 'You will receive notifications whenever proposals are staged.'
                          });
                        } else {
                          alert('Please allow desktop notifications in your browser permissions to enable this feature.');
                        }
                      });
                    } else {
                      setEnableDesktopAlerts(true);
                    }
                  } else {
                    setEnableDesktopAlerts(false);
                  }
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all shrink-0 ${
                  enableDesktopAlerts
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                    : 'bg-surface-800 text-surface-400 border border-surface-700'
                }`}
              >
                {enableDesktopAlerts ? '✓ Push Alerts Active' : 'Enable Push Alerts'}
              </button>
            </div>

            {/* Admin SMS & Email Global Channels (Managed via Site Settings / Environment) */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
              <div className="p-3.5 bg-surface-950 rounded-xl border border-surface-800/80 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-surface-200 flex items-center gap-1.5">
                    <Smartphone className="w-3.5 h-3.5 text-amber-400" />
                    Admin SMS Alerts
                  </span>
                  <span className="text-[10px] text-emerald-400 font-mono bg-emerald-500/10 border border-emerald-500/30 px-2 py-0.5 rounded-full flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" /> Auto-Configured
                  </span>
                </div>
                <div className="text-xs font-mono text-surface-100 bg-surface-900 px-3 py-2 rounded-lg border border-surface-800 truncate">
                  {effectiveAdminPhone || 'Managed via Environment / Global Settings'}
                </div>
                <p className="text-[10px] text-surface-400 leading-relaxed">
                  SMS alerts are dispatched automatically via your platform's Twilio gateway when proposals are staged in the Review Outbox.
                </p>
              </div>

              <div className="p-3.5 bg-surface-950 rounded-xl border border-surface-800/80 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-surface-200 flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5 text-blue-400" />
                    Admin Alert Email
                  </span>
                  <span className="text-[10px] text-emerald-400 font-mono bg-emerald-500/10 border border-emerald-500/30 px-2 py-0.5 rounded-full flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" /> Auto-Configured
                  </span>
                </div>
                <div className="text-xs font-mono text-surface-100 bg-surface-900 px-3 py-2 rounded-lg border border-surface-800 truncate">
                  {effectiveAdminEmail || adminEmail || 'Configured via Global Admin Profile'}
                </div>
                <p className="text-[10px] text-surface-400 leading-relaxed">
                  Email summaries and action alerts are routed automatically to your administrative mailbox.
                </p>
              </div>
            </div>

            {/* Google Chat Webhook Integration (Global Channel) */}
            <div className="space-y-3 p-4 bg-surface-950 rounded-xl border border-surface-800/80">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <span className="text-xs font-semibold text-surface-200 flex items-center gap-1.5">
                  <Megaphone className="w-4 h-4 text-emerald-400" />
                  Google Chat Incoming Webhook Integration
                </span>
                <span className="text-[10px] text-emerald-400 font-medium flex items-center gap-1 bg-emerald-500/10 border border-emerald-500/30 px-2 py-0.5 rounded-full font-mono">
                  <CheckCircle2 className="w-3 h-3" /> Connected via Environment
                </span>
              </div>
              <p className="text-[11px] text-surface-400 leading-relaxed">
                Pings your team's Google Chat space when Copilot proposals are staged, when cold leads are detected, and when the Live Chat AI Assistant responds to website visitors. Managed automatically via <code className="text-violet-300 font-mono">GOOGLE_CHAT_WEBHOOK_URL</code> in your site environment.
              </p>
              <div className="flex items-center justify-between gap-3 pt-1">
                <span className="text-xs font-mono text-surface-300 bg-surface-900 px-3 py-2 rounded-lg border border-surface-800 flex-1 truncate">
                  {googleChatWebhookUrl ? 'spaces/*****/messages [Active]' : 'spaces/default/messages [Environment Active]'}
                </span>
                <button
                  type="button"
                  disabled={testingGoogleChat}
                  onClick={handleTestGoogleChat}
                  className="px-4 py-2 bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/40 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 shrink-0 transition-colors disabled:opacity-50"
                >
                  {testingGoogleChat ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                  {testingGoogleChat ? 'Pinging...' : 'Send Test Ping'}
                </button>
              </div>
              {testGoogleChatStatus?.success && (
                <p className="text-[11px] text-emerald-400 font-medium flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" /> {testGoogleChatStatus.success}
                </p>
              )}
              {testGoogleChatStatus?.error && (
                <p className="text-[11px] text-rose-400 font-medium flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5" /> {testGoogleChatStatus.error}
                </p>
              )}
            </div>

            {/* Live Chat AI Assistant Auto-Responder */}
            <div className="space-y-4 p-4 bg-surface-950 rounded-xl border border-surface-800/80">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <span className="text-xs font-semibold text-surface-200 flex items-center gap-1.5">
                    <MessageSquare className="w-4 h-4 text-violet-400" />
                    AI Live Chat Assistant (Website Visitors)
                  </span>
                  <p className="text-[11px] text-surface-400">
                    When enabled, website visitors messaging your Live Chat widget receive conversational AI replies from {selectedModel || 'your active AI model'} when no human staff has claimed the session.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setEnableAiLiveChat(!enableAiLiveChat)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all shrink-0 ${
                    enableAiLiveChat
                      ? 'bg-violet-600 text-white shadow-lg shadow-violet-500/20'
                      : 'bg-surface-800 text-surface-400 border border-surface-700'
                  }`}
                >
                  {enableAiLiveChat ? '✓ AI Live Chat Enabled' : 'Disabled (Human Only)'}
                </button>
              </div>

              {enableAiLiveChat && (
                <div className="space-y-2 pt-2 border-t border-surface-900">
                  <label className="block text-xs font-semibold text-surface-300">
                    Live Chat AI Custom Persona & Rules (Optional)
                  </label>
                  <textarea
                    rows={3}
                    value={liveChatPromptRules}
                    onChange={(e) => setLiveChatPromptRules(e.target.value)}
                    placeholder="e.g. Always emphasize our 1-on-1 strategy sessions. Direct visitors to https://www.seventy1.net/booking for consultations. Keep answers brief (under 3 sentences)."
                    className="w-full bg-surface-900 border border-surface-800 rounded-xl p-3 text-xs text-surface-100 placeholder:text-surface-600 focus:border-violet-500 focus:outline-none resize-none"
                  />
                  <p className="text-[10px] text-surface-500">
                    Custom instructions fed directly to the AI model whenever a website visitor asks questions in live chat.
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Prerendered Pages & AI Knowledge Links */}
          <div className="bg-surface-950/60 border border-surface-800 rounded-2xl p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center text-cyan-400 shrink-0">
                  <Globe className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-xs font-semibold text-surface-200">Prerendered Pages & AI Knowledge Directory</h3>
                  <p className="text-[11px] text-surface-400">
                    Prerendered HTML pages and custom routes that the AI understands and automatically routes visitors to.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAddPageModal(true)}
                className="px-3 py-1.5 bg-cyan-600/20 hover:bg-cyan-600/30 text-cyan-300 border border-cyan-500/30 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all self-start sm:self-auto"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Custom Page
              </button>
            </div>

            {/* Built-in Prerendered System Pages */}
            <div className="space-y-1.5">
              <div className="text-[10px] font-semibold text-surface-400 uppercase tracking-wider">
                Built-In Prerendered Routes (Auto-Discovered)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                {[
                  { path: '/services', label: 'Services', desc: 'Full-stack software & audio engineering' },
                  { path: '/platform', label: 'Business Core OS', desc: 'Sovereign OS, POS, CRM & portals' },
                  { path: '/audio', label: 'Audio & Music', desc: 'Tracking, vocal tuning, stem mixing' },
                  { path: '/ai-art', label: 'AI Visuals', desc: 'Generative media, character likeness' },
                  { path: '/nfc', label: 'Smart NFC', desc: 'Bamboo/metal cards with instant tap' },
                  { path: '/business-plan', label: 'Business Plan', desc: 'Architecture & cost elimination' },
                  { path: '/store', label: 'Store & Catalog', desc: 'Online products and merchandise' },
                  { path: '/booking', label: 'Live Booking', desc: 'Appointments & free consultations' },
                  { path: '/blog', label: 'Articles & Blog', desc: 'Engineering perspectives & updates' },
                  { path: '/faq', label: 'FAQs', desc: 'Answers to top customer questions' },
                  { path: '/contact', label: 'Contact', desc: 'Direct phone, email, and location' },
                ].map((p) => (
                  <div key={p.path} className="p-2.5 rounded-xl bg-surface-900/60 border border-surface-800 flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-medium text-surface-200 truncate">{p.label}</span>
                        <span className="text-[9px] px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400 font-mono">
                          {p.path}
                        </span>
                      </div>
                      <p className="text-[10px] text-surface-500 truncate mt-0.5">{p.desc}</p>
                    </div>
                    <span className="text-[9px] px-1.5 py-0.5 rounded bg-cyan-500/10 text-cyan-400 font-semibold shrink-0">
                      Prerendered
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Custom User-Added Pages */}
            {customKnowledgePages.length > 0 && (
              <div className="space-y-1.5 pt-2 border-t border-surface-900">
                <div className="text-[10px] font-semibold text-surface-400 uppercase tracking-wider">
                  Custom Prerendered & Knowledge Pages ({customKnowledgePages.length})
                </div>
                <div className="space-y-1.5">
                  {customKnowledgePages.map((cp) => (
                    <div key={cp.path} className="p-2.5 rounded-xl bg-surface-900/80 border border-surface-700/60 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold text-surface-100">{cp.title}</span>
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-violet-500/10 text-violet-300 font-mono">
                            {cp.path}
                          </span>
                        </div>
                        <p className="text-[11px] text-surface-400 truncate mt-0.5">{cp.description}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteCustomPage(cp.path)}
                        className="p-1.5 text-surface-500 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-all"
                        title="Remove custom page"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Add Custom Page Modal */}
          {showAddPageModal && (
            <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
              <div className="bg-surface-900 border border-surface-800 rounded-2xl p-5 max-w-md w-full shadow-2xl space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-surface-100 flex items-center gap-2">
                    <FileCode className="w-4 h-4 text-cyan-400" />
                    Add Custom Prerendered Page
                  </h3>
                  <button
                    type="button"
                    onClick={() => setShowAddPageModal(false)}
                    className="text-surface-400 hover:text-surface-200 text-sm font-bold"
                  >
                    ✕
                  </button>
                </div>
                <form onSubmit={handleAddCustomPage} className="space-y-3">
                  <div>
                    <label className="block text-xs font-medium text-surface-300 mb-1">Page Title / Name</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. VIP Client Onboarding Guide"
                      value={newPageTitle}
                      onChange={(e) => setNewPageTitle(e.target.value)}
                      className="w-full bg-surface-950 border border-surface-800 rounded-xl px-3 py-2 text-xs text-surface-100 placeholder:text-surface-600 focus:border-cyan-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-surface-300 mb-1">Route / Path or HTML URL</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. /vip-guide or /docs/client/playbook.html"
                      value={newPagePath}
                      onChange={(e) => setNewPagePath(e.target.value)}
                      className="w-full bg-surface-950 border border-surface-800 rounded-xl px-3 py-2 text-xs font-mono text-surface-100 placeholder:text-surface-600 focus:border-cyan-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-surface-300 mb-1">Description (What AI should know)</label>
                    <textarea
                      rows={3}
                      placeholder="e.g. In-depth guide detailing onboarding steps for corporate clients, timeline expectations, and dedicated Slack access."
                      value={newPageDesc}
                      onChange={(e) => setNewPageDesc(e.target.value)}
                      className="w-full bg-surface-950 border border-surface-800 rounded-xl px-3 py-2 text-xs text-surface-100 placeholder:text-surface-600 focus:border-cyan-500 focus:outline-none resize-none"
                    />
                  </div>
                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-surface-800">
                    <button
                      type="button"
                      onClick={() => setShowAddPageModal(false)}
                      className="px-3 py-1.5 rounded-xl text-xs font-medium text-surface-400 hover:bg-surface-800 transition-all"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={savingPage}
                      className="px-4 py-1.5 rounded-xl text-xs font-semibold bg-cyan-600 hover:bg-cyan-500 text-white shadow-md transition-all flex items-center gap-1.5 disabled:opacity-50"
                    >
                      {savingPage ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                      {savingPage ? 'Saving...' : 'Add to AI Directory'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-3 border-t border-surface-800">
            <button
              type="submit"
              disabled={savingSettings}
              className="w-full sm:w-auto px-5 py-2.5 bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold rounded-xl shadow-md transition-all flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {savingSettings ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
              {savingSettings ? 'Saving Settings...' : 'Save AI Automation Rules'}
            </button>
            {saveSuccess && (
              <span className="text-xs text-emerald-400 font-semibold flex items-center justify-center sm:justify-start gap-1">
                <CheckCircle2 className="w-4 h-4" /> Settings saved successfully!
              </span>
            )}
          </div>
        </form>
          </div>
        </div>
      )}

      {/* ───────────────────────────────────────────────────────────────────── */}
      {/* TAB 3: AGENTIC AI ADMIN COPILOT (CHAT & ACTIONS) */}
      {/* ───────────────────────────────────────────────────────────────────── */}
      {activeTab === 'copilot' && (
        <div className="flex-1 min-h-0 h-full w-full flex flex-col p-2 sm:p-4 md:p-6 overflow-hidden">
          <div className="flex-1 min-h-0 h-full w-full bg-surface-900 border border-surface-800 rounded-2xl shadow-xl flex flex-col overflow-hidden">
            {/* Chat Header */}
            <div className="p-3 sm:p-4 border-b border-surface-800 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 bg-surface-900/80 shrink-0">
              <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-violet-500/10 border border-violet-500/30 flex items-center justify-center text-violet-400 shrink-0">
                  <Bot className="w-4 h-4 sm:w-5 sm:h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-bold text-surface-100 text-xs sm:text-sm truncate">Sovereign Admin Copilot</h3>
                  <p className="text-[10px] sm:text-[11px] text-surface-400 truncate">Autonomous multi-step tool execution with persistent chat memory.</p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleFetchContext}
                  disabled={contextLoading}
                  title="Inspect what live database metrics and prompt rules the AI knows"
                  className="px-2.5 py-1 bg-surface-950 hover:bg-surface-800 text-violet-300 hover:text-violet-200 border border-violet-500/30 rounded-lg text-[10px] sm:text-xs font-semibold flex items-center gap-1.5 transition-colors"
                >
                  <BrainCircuit className={`w-3.5 h-3.5 text-violet-400 ${contextLoading ? 'animate-spin' : ''}`} />
                  <span className="hidden sm:inline">AI Knowledge & Context</span>
                  <span className="sm:hidden">Context</span>
                </button>

                <span className="px-2 py-0.5 rounded bg-surface-950 border border-surface-800 text-[9px] sm:text-[10px] text-surface-300 font-mono flex items-center gap-1.5 shrink-0">
                  <Cpu className="w-3 h-3 text-violet-400 shrink-0" />
                  <span className="truncate max-w-[110px] sm:max-w-none">{selectedModel || 'Configured Model'}</span>
                  <span className="text-surface-500 hidden xs:inline">({aiProvider.toUpperCase()})</span>
                </span>

                {/* Clear Chat History Button */}
                {showClearConfirm ? (
                  <div className="flex items-center gap-1 bg-red-950/70 border border-red-500/40 p-1 rounded-lg">
                    <span className="text-[10px] text-red-300 font-semibold px-1 hidden sm:inline">Clear?</span>
                    <button
                      type="button"
                      disabled={clearingChat}
                      onClick={handleClearCopilotHistory}
                      className="px-2 py-0.5 bg-red-600 hover:bg-red-500 text-white text-[10px] font-bold rounded transition-all"
                    >
                      {clearingChat ? '...' : 'Yes'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowClearConfirm(false)}
                      className="px-1.5 py-0.5 bg-surface-800 text-surface-300 text-[10px] rounded transition-all"
                    >
                      ✕
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowClearConfirm(true)}
                    title="Clear conversation history"
                    className="px-2 sm:px-2.5 py-1 bg-surface-950 hover:bg-surface-800 text-surface-400 hover:text-red-400 border border-surface-800 hover:border-red-500/30 rounded-lg text-[10px] sm:text-xs font-semibold flex items-center gap-1 transition-colors"
                  >
                    <Trash2 className="w-3 h-3 text-surface-400 hover:text-red-400" />
                    <span className="hidden sm:inline">Clear</span>
                  </button>
                )}
              </div>
            </div>

            {/* Chat Messages */}
            <div className="flex-1 overflow-y-auto custom-scrollbar p-3 sm:p-4 space-y-3 sm:space-y-4">
              {copilotMessages.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center p-6 text-center max-w-lg mx-auto space-y-4">
                  <div className="w-14 h-14 rounded-2xl bg-violet-500/10 border border-violet-500/30 flex items-center justify-center text-violet-400 shadow-inner">
                    <Bot className="w-7 h-7" />
                  </div>
                  <div className="space-y-1.5">
                    <h3 className="text-base font-bold text-surface-100">
                      Sovereign Admin Copilot Ready
                    </h3>
                    <p className="text-xs text-surface-400 leading-relaxed">
                      Powered by <span className="text-violet-300 font-mono">{selectedModel || 'Configured Model'}</span> with autonomous multi-step tool execution. Type instructions in natural language to inspect records or dispatch business actions.
                    </p>
                  </div>
                  <div className="w-full grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 text-left">
                    {[
                      { label: 'Check Business Overview', prompt: 'Give me a live overview of our customers, catalog, and bookings.' },
                      { label: 'Find Inactive Leads', prompt: 'Lookup inactive customers and check if any need a follow-up.' },
                      { label: 'Create New Customer', prompt: 'Create customer Jane Doe with email jane@example.com' },
                      { label: 'Draft New Invoice', prompt: 'Draft an invoice for Jane Doe for $250 for Consulting' }
                    ].map((s, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => handleLoadPromptToChat(s.prompt)}
                        className="p-2.5 bg-surface-950 hover:bg-surface-800/80 border border-surface-800 hover:border-violet-500/40 rounded-xl text-left transition-all group"
                      >
                        <div className="text-[11px] font-semibold text-surface-200 group-hover:text-violet-300 flex items-center gap-1.5">
                          <Zap className="w-3 h-3 text-violet-400" />
                          {s.label}
                        </div>
                        <p className="text-[10px] text-surface-500 truncate mt-0.5">{s.prompt}</p>
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                copilotMessages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex gap-2 sm:gap-3 ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    {msg.sender === 'ai' && (
                      <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-violet-500/10 border border-violet-500/30 flex items-center justify-center text-violet-400 shrink-0">
                        <Sparkles className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                      </div>
                    )}

                    <div
                      className={`max-w-[90%] sm:max-w-xl rounded-2xl p-3 sm:p-4 text-xs leading-relaxed space-y-2 ${
                        msg.sender === 'user'
                          ? 'bg-violet-600 text-white rounded-tr-none'
                          : 'bg-surface-950 border border-surface-800 text-surface-200 rounded-tl-none shadow-sm'
                      }`}
                    >
                      <p className="whitespace-pre-wrap">{msg.text}</p>

                      {/* Autonomous Reasoning & Tool Trace */}
                      {msg.reasoningTrace && msg.reasoningTrace.length > 0 && (
                        <details className="mt-2 text-[11px] bg-surface-900/90 border border-surface-800 rounded-xl p-2 group">
                          <summary className="cursor-pointer font-mono text-[10px] text-violet-300 flex items-center justify-between select-none">
                            <span className="flex items-center gap-1.5">
                              <BrainCircuit className="w-3 h-3 text-violet-400" />
                              Multi-Step Reasoning Trace ({msg.reasoningTrace.length} tools executed)
                            </span>
                            <span className="text-[9px] text-surface-500 group-open:rotate-180 transition-transform">▼</span>
                          </summary>
                          <div className="mt-2 space-y-1.5 border-t border-surface-800/60 pt-2 font-mono text-[10px]">
                            {msg.reasoningTrace.map((trace: any, tIdx: number) => (
                              <div key={tIdx} className="p-1.5 rounded bg-surface-950 border border-surface-800/80">
                                <div className="text-emerald-400 font-semibold flex items-center justify-between">
                                  <span>Step {trace.step}: {trace.tool}</span>
                                  <span className="text-[9px] text-surface-500">{trace.status}</span>
                                </div>
                                <div className="text-surface-400 mt-0.5 truncate">
                                  Args: {JSON.stringify(trace.args)}
                                </div>
                              </div>
                            ))}
                          </div>
                        </details>
                      )}

                  {/* Render Action Receipt Card if tool was executed */}
                  {msg.actionExecuted && (
                    <div className="mt-3 p-3 bg-surface-900 border border-emerald-500/40 rounded-xl space-y-2">
                      <div className="flex items-center gap-2 text-emerald-400 font-bold text-xs">
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        <span className="truncate">Action Executed: {msg.actionExecuted.label}</span>
                      </div>
                      <div className="text-[11px] font-mono text-surface-300 bg-surface-950 p-2 rounded border border-surface-800 overflow-x-auto custom-scrollbar">
                        {Object.entries(msg.actionExecuted.details).map(([k, v]) => (
                          <div key={k} className="flex gap-2">
                            <span className="text-sky-400 shrink-0">{k}:</span>
                            <span className="break-all">{String(v)}</span>
                          </div>
                        ))}
                      </div>
                      <a
                        href={msg.actionExecuted.link}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400 hover:text-emerald-300"
                      >
                        View in Dashboard <ArrowRight className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  )}

                  {/* Render Staged Proposal (Human Intervention Required) */}
                  {msg.stagedProposal && (
                    <div className="mt-3 p-3 sm:p-3.5 bg-surface-900 border border-violet-500/40 rounded-xl space-y-3 shadow-md">
                      {/* Proposal Header */}
                      <div className="flex flex-wrap items-center justify-between gap-1.5 border-b border-surface-800 pb-2">
                        <div className="flex items-center gap-1.5">
                          <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse shrink-0" />
                          <span className="font-bold text-[11px] sm:text-xs text-amber-300 uppercase tracking-wide">
                            Human Intervention Required
                          </span>
                        </div>
                        <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-violet-500/15 text-violet-300 border border-violet-500/30 shrink-0">
                          {msg.stagedProposal.isEdit ? 'Proposed Edit / Update' : 'New Record Draft'}
                        </span>
                      </div>

                      {/* Summary */}
                      <p className="text-xs font-semibold text-surface-200">
                        {msg.stagedProposal.summary}
                      </p>

                      {/* If isEdit: Render Side-by-Side Before vs. After Diff Table */}
                      {msg.stagedProposal.isEdit && msg.stagedProposal.diff && msg.stagedProposal.diff.length > 0 ? (
                        <div className="space-y-1.5">
                          <span className="text-[10px] uppercase font-bold text-surface-500 tracking-wider">
                            Before vs. After Comparison:
                          </span>
                          <div className="border border-surface-800 rounded-lg overflow-x-auto custom-scrollbar -mx-0.5">
                            <table className="min-w-[320px] w-full text-left text-[11px] border-collapse">
                              <thead>
                                <tr className="bg-surface-950 border-b border-surface-800 text-surface-400 text-[10px]">
                                  <th className="p-2 font-medium">Field</th>
                                  <th className="p-2 font-medium text-rose-400">Current in Firebase</th>
                                  <th className="p-2 font-medium text-emerald-400">Proposed by AI</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-surface-800/60 font-mono">
                                {msg.stagedProposal.diff.map((d: any, dIdx: number) => (
                                  <tr key={dIdx} className="hover:bg-surface-800/30">
                                    <td className="p-2 font-sans font-medium text-surface-300">{d.field}</td>
                                    <td className="p-2 text-rose-300/80 bg-rose-500/5 line-through">{String(d.before)}</td>
                                    <td className="p-2 text-emerald-300 bg-emerald-500/5 font-bold">{String(d.after)}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      ) : (
                        /* If create: Render Proposed Attributes Table */
                        <div className="space-y-1.5">
                          <span className="text-[10px] uppercase font-bold text-surface-500 tracking-wider">
                            Staged Attributes (Will be written to: {msg.stagedProposal.targetCollection}):
                          </span>
                          <div className="text-[11px] font-mono text-surface-300 bg-surface-950 p-2.5 rounded-lg border border-surface-800 space-y-1 max-h-48 overflow-y-auto custom-scrollbar">
                            {Object.entries(msg.stagedProposal.proposedData).map(([k, v]) => (
                              <div key={k} className="flex gap-2 text-xs">
                                <span className="text-violet-400 shrink-0 font-medium">{k}:</span>
                                <span className="text-surface-200 break-all">{typeof v === 'object' ? JSON.stringify(v) : String(v)}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Proposal Decision Buttons */}
                      {msg.proposalStatus === 'pending' || !msg.proposalStatus ? (
                        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-2 border-t border-surface-800">
                          <button
                            type="button"
                            disabled={confirmingProposalId === msg.stagedProposal.proposalId}
                            onClick={() => handleConfirmProposal(msg.id, msg.stagedProposal!)}
                            className="flex-1 py-2.5 sm:py-2 px-3 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-xl text-xs font-bold shadow-md transition-all flex items-center justify-center gap-1.5 disabled:opacity-50"
                          >
                            <Check className="w-4 h-4" />
                            {confirmingProposalId === msg.stagedProposal.proposalId ? 'Writing to Firebase...' : 'Confirm & Execute to Firebase'}
                          </button>
                          <button
                            type="button"
                            disabled={confirmingProposalId === msg.stagedProposal.proposalId}
                            onClick={() => handleRejectProposal(msg.id)}
                            className="py-2.5 sm:py-2 px-3 bg-surface-800 hover:bg-surface-700 text-surface-300 hover:text-white rounded-xl text-xs font-semibold transition-colors disabled:opacity-50 text-center"
                          >
                            Cancel / Discard
                          </button>
                        </div>
                      ) : msg.proposalStatus === 'confirmed' ? (
                        <div className="p-2 bg-emerald-500/10 border border-emerald-500/30 rounded-lg text-emerald-300 text-xs flex items-center justify-between">
                          <span className="flex items-center gap-1.5 font-semibold">
                            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                            Approved & Saved to Firebase
                          </span>
                          <a
                            href={msg.stagedProposal.link}
                            className="text-[11px] font-bold underline hover:text-emerald-200 ml-2"
                          >
                            Open →
                          </a>
                        </div>
                      ) : (
                        <div className="p-2 bg-surface-950 border border-surface-800 rounded-lg text-surface-500 text-xs italic">
                          Proposal was discarded by administrator. No changes were made to Firebase.
                        </div>
                      )}
                    </div>
                  )}

                  <span className="block text-[10px] opacity-60 text-right mt-1 font-mono">
                    {msg.timestamp}
                  </span>
                </div>
              </div>
            )))}

            {copilotLoading && (
              <div className="flex gap-2 sm:gap-3 justify-start">
                <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-violet-500/10 border border-violet-500/30 flex items-center justify-center text-violet-400 shrink-0">
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                </div>
                <div className="bg-surface-950 border border-surface-800 rounded-2xl rounded-tl-none p-3 text-xs text-surface-400 flex items-center gap-2">
                  <span className="inline-block w-2 h-2 rounded-full bg-violet-400 animate-pulse shrink-0" />
                  <span className="font-medium text-surface-300">{selectedModel || (aiProvider === 'ollama' ? 'Ollama' : 'Gemini')}</span> is thinking and executing action...
                </div>
              </div>
            )}
            <div ref={chatBottomRef} />
          </div>

          {/* Quick Prompt Suggestions */}
          <div className="px-3 sm:px-4 py-2 border-t border-surface-800/60 bg-surface-900/60 flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar">
            <span className="text-[10px] uppercase font-bold text-surface-500 shrink-0">Quick Prompts:</span>
            {[
              { label: 'Create Customer', prompt: 'Create a customer named Sarah Vance with email sarah@example.com' },
              { label: 'Recent Orders', prompt: 'Look up our recent orders and check if any are pending fulfillment' },
              { label: 'Delivery Status', prompt: 'Check active delivery orders and see if any couriers need to be assigned' },
              { label: 'Staff Timeclock', prompt: 'Check timeclock to see who is currently clocked in' },
              { label: 'Issue Gift Card', prompt: 'Issue a $50 gift card code for customer' },
              { label: 'Customer Note', prompt: 'Add a note to customer: Priority VIP account requested' },
              { label: 'Add Service', prompt: 'Add a service called VIP Strategy Session for $250 in category Consulting' },
              { label: 'Discount Code', prompt: 'Create a 20% discount code called VIP20 with max 100 uses' },
              { label: 'Draft Invoice', prompt: 'Draft an invoice for client Sarah Vance with email sarah@example.com for $500 for Consulting' },
              { label: 'Book Appointment', prompt: 'Book an appointment for Alex Rivera with email alex@example.com on 2026-11-20 at 14:00' },
              { label: 'Draft Contract', prompt: 'Create a draft contract for Michael Brown with email michael@brandworks.io for Enterprise Platform Deployment worth $4500' },
              { label: 'Write Blog Post', prompt: 'Create a blog post titled "Top 5 Strategies for Growth in 2026" with an engaging excerpt' },
              { label: 'Update Banner', prompt: 'Update announcement banner to enabled: true, text: "🎉 Welcome! Use code LAUNCH20 for 20% off"' },
              { label: 'Scan Cold Leads', prompt: 'Scan CRM leads for anyone inactive for more than 48 hours and stage re-engagement drafts' }
            ].map((item, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => handleLoadPromptToChat(item.prompt)}
                disabled={copilotLoading}
                title="Load into chat to edit before sending"
                className="px-2.5 py-1 bg-surface-950 hover:bg-surface-800 border border-surface-800 rounded-lg text-[11px] text-surface-300 hover:text-white shrink-0 transition-colors disabled:opacity-50 flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <Zap className="w-3 h-3 text-violet-400 shrink-0" />
                {item.label}
              </button>
            ))}
          </div>

          {/* Input Box */}
          <div className="p-2.5 sm:p-4 border-t border-surface-800 bg-surface-950">
            <div className="flex gap-2">
              <input
                ref={chatInputRef}
                type="text"
                value={copilotInput}
                onChange={(e) => setCopilotInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSendCopilotMessage();
                  }
                }}
                placeholder="Ask Copilot: 'Create customer...', 'Draft invoice...', or ask a question..."
                className="flex-1 bg-surface-900 border border-surface-800 rounded-xl px-3 sm:px-4 py-2 sm:py-2.5 text-xs sm:text-sm text-surface-100 placeholder:text-surface-500 focus:border-violet-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => handleSendCopilotMessage()}
                disabled={!copilotInput.trim() || copilotLoading}
                className="px-3.5 sm:px-4 py-2 sm:py-2.5 bg-violet-600 hover:bg-violet-500 text-white rounded-xl text-xs font-semibold shadow-md transition-all flex items-center gap-1.5 disabled:opacity-50 shrink-0"
              >
                <Send className="w-3.5 h-3.5" /> <span className="hidden xs:inline">Send</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    )}

      {/* ───────────────────────────────────────────────────────────────────── */}
      {/* TAB 4: PLAYBOOK & TOOL GUIDE */}
      {/* ───────────────────────────────────────────────────────────────────── */}
      {activeTab === 'playbook' && (
        <div className="flex-1 min-h-0 w-full overflow-y-auto custom-scrollbar p-3 sm:p-6 lg:p-8 space-y-4 sm:space-y-6">
          {/* Header & Quick Intro */}
          <div className="bg-gradient-to-r from-violet-950/40 via-surface-900 to-surface-900 border border-violet-500/30 rounded-2xl p-4 sm:p-6 shadow-xl relative overflow-hidden">
            <div className="absolute right-0 top-0 bottom-0 w-1/3 bg-radial from-violet-500/10 to-transparent pointer-events-none" />
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 relative z-10">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-violet-500/20 text-violet-300 border border-violet-500/30 uppercase tracking-wider">
                    Administrative Function Calling Catalog
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                    15 Live Autonomous Tools
                  </span>
                </div>
                <h2 className="text-base sm:text-lg font-bold text-surface-100 flex items-center gap-2">
                  <BookOpen className="w-5 h-5 text-violet-400 shrink-0" />
                  AI Copilot Command Playbook & Developer Schema
                </h2>
                <p className="text-xs text-surface-400 max-w-2xl leading-relaxed">
                  Your AI Copilot connects directly to every sovereign module of your platform using autonomous AI function calling.
                  Click <strong className="text-violet-300">Run in Copilot</strong> on any card below to immediately dispatch instructions in natural language.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('copilot')}
                className="w-full sm:w-auto justify-center px-4 py-2.5 bg-violet-600 hover:bg-violet-500 text-white rounded-xl text-xs font-semibold shadow-lg shadow-violet-600/20 transition-all flex items-center gap-2 shrink-0 self-start md:self-auto"
              >
                <Bot className="w-4 h-4" />
                Open Copilot Chat
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Filters & Search Bar */}
          <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
            {/* Category Filter Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar scroll-smooth pb-1 -mx-3 px-3 sm:mx-0 sm:px-0">
              {[
                { id: 'all', label: 'All Modules' },
                { id: 'crm', label: 'CRM & Leads' },
                { id: 'store', label: 'Store & Catalog' },
                { id: 'invoicing', label: 'Billing & Invoices' },
                { id: 'bookings', label: 'Bookings' },
                { id: 'contracts', label: 'Contracts & Legal' },
                { id: 'content', label: 'Blog & Content' },
                { id: 'events', label: 'Events' },
                { id: 'messaging', label: 'SMS & Email' },
                { id: 'settings', label: 'Site Settings' },
              ].map(cat => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setPlaybookCategory(cat.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap transition-all border ${
                    playbookCategory === cat.id
                      ? 'bg-violet-600 border-violet-500 text-white shadow-md shadow-violet-600/20'
                      : 'bg-surface-900 border-surface-800 text-surface-400 hover:text-surface-200 hover:border-surface-700'
                  }`}
                >
                  {cat.label}
                  {cat.id === 'all' && (
                    <span className="ml-1.5 opacity-70 text-[10px]">({PLAYBOOK_TOOLS.length})</span>
                  )}
                </button>
              ))}
            </div>

            {/* Keyword Search */}
            <div className="relative shrink-0 sm:w-64 w-full">
              <Search className="w-3.5 h-3.5 text-surface-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search tools or parameters..."
                value={playbookSearch}
                onChange={(e) => setPlaybookSearch(e.target.value)}
                className="w-full bg-surface-900 border border-surface-800 rounded-xl pl-8 pr-3 py-1.5 text-xs text-surface-200 placeholder-surface-500 focus:outline-none focus:border-violet-500"
              />
            </div>
          </div>

          {/* Tools Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {PLAYBOOK_TOOLS
              .filter(t => playbookCategory === 'all' || t.category === playbookCategory)
              .filter(t => {
                if (!playbookSearch.trim()) return true;
                const q = playbookSearch.toLowerCase();
                return (
                  t.id.toLowerCase().includes(q) ||
                  t.name.toLowerCase().includes(q) ||
                  t.description.toLowerCase().includes(q) ||
                  t.module.toLowerCase().includes(q) ||
                  t.examplePrompt.toLowerCase().includes(q)
                );
              })
              .map(tool => (
                <div
                  key={tool.id}
                  className="bg-surface-900/80 border border-surface-800 hover:border-violet-500/40 rounded-2xl p-5 shadow-md hover:shadow-xl transition-all flex flex-col justify-between group"
                >
                  <div className="space-y-3">
                    {/* Card Header */}
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-surface-800 text-surface-300 border border-surface-700">
                            {tool.module}
                          </span>
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-bold bg-violet-500/10 text-violet-400 border border-violet-500/20">
                            {tool.id}
                          </span>
                          <span className="px-2 py-0.5 rounded-md text-[9px] font-mono text-surface-500">
                            db: {tool.firestoreCollection}
                          </span>
                        </div>
                        <h3 className="text-sm font-bold text-surface-100 mt-1.5">
                          {tool.name}
                        </h3>
                      </div>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 shrink-0">
                        {tool.badge}
                      </span>
                    </div>

                    {/* Description */}
                    <p className="text-xs text-surface-300 leading-relaxed">
                      {tool.description}
                    </p>

                    {/* Parameters Schema */}
                    <div className="space-y-1.5 pt-1">
                      <span className="text-[10px] uppercase font-bold text-surface-500 tracking-wider">
                        Parameters Schema:
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {tool.parameters.map((p, pIdx) => (
                          <div
                            key={pIdx}
                            title={`${p.name} (${p.type}): ${p.description}`}
                            className={`px-2 py-0.5 rounded-md text-[10px] font-mono border flex items-center gap-1 ${
                              p.required
                                ? 'bg-violet-950/40 text-violet-300 border-violet-500/40'
                                : 'bg-surface-950 text-surface-400 border-surface-800'
                            }`}
                          >
                            <span>{p.name}</span>
                            <span className="text-[9px] opacity-60">:{p.type}</span>
                            {p.required && (
                              <span className="text-rose-400 text-xs leading-none" title="Required">*</span>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Example Prompt Box */}
                    <div className="bg-surface-950 border border-surface-800/80 rounded-xl p-3 space-y-1.5">
                      <div className="flex items-center justify-between text-[10px] text-surface-400">
                        <span className="font-semibold text-surface-400 flex items-center gap-1">
                          <Sparkles className="w-3 h-3 text-violet-400" />
                          Example Prompt:
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard.writeText(tool.examplePrompt);
                            setCopiedPrompt(tool.id);
                            setTimeout(() => setCopiedPrompt(null), 2000);
                          }}
                          className="text-surface-400 hover:text-surface-200 flex items-center gap-1 transition-colors"
                        >
                          {copiedPrompt === tool.id ? (
                            <>
                              <CheckCheck className="w-3 h-3 text-emerald-400" />
                              <span className="text-emerald-400">Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" />
                              <span>Copy</span>
                            </>
                          )}
                        </button>
                      </div>
                      <p className="text-xs text-surface-200 italic font-sans leading-relaxed">
                        "{tool.examplePrompt}"
                      </p>
                    </div>
                  </div>

                  {/* Action CTA */}
                  <div className="pt-3 mt-3 border-t border-surface-800 flex items-center justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        handleLoadPromptToChat(tool.examplePrompt);
                      }}
                      className="px-3 py-1.5 bg-violet-600/90 hover:bg-violet-600 text-white rounded-xl text-xs font-semibold shadow-md transition-all flex items-center gap-1.5 group-hover:scale-105 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5 text-violet-200" />
                      Use Prompt in Chat
                    </button>
                  </div>
                </div>
              ))}
          </div>

          {/* Architecture & Safeguards Reference */}
          <div className="bg-surface-900 border border-surface-800 rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-400" />
              <h3 className="text-sm font-bold text-surface-100">
                AI Operations Security & Sovereignty Architecture
              </h3>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs text-surface-400">
              <div className="bg-surface-950 p-4 rounded-xl border border-surface-800/80 space-y-2">
                <span className="font-semibold text-surface-200 flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-400" />
                  Privilege & Auth Enforcement
                </span>
                <p className="leading-relaxed">
                  Every Copilot request passes an authenticated Bearer token. The serverless route enforces admin credentials via Firebase Admin SDK before accepting any tool invocation.
                </p>
              </div>
              <div className="bg-surface-950 p-4 rounded-xl border border-surface-800/80 space-y-2">
                <span className="font-semibold text-surface-200 flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-violet-400" />
                  Structured Tool Execution
                </span>
                <p className="leading-relaxed">
                  The configured AI model operates strictly within typed tool parameter schemas. Function calls produce structured payloads validated against Firestore collection schemas.
                </p>
              </div>
              <div className="bg-surface-950 p-4 rounded-xl border border-surface-800/80 space-y-2">
                <span className="font-semibold text-surface-200 flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-indigo-400" />
                  Deep-Link Receipts
                </span>
                <p className="leading-relaxed">
                  Every executed action returns an interactive receipt card with direct navigation links to inspect, edit, or reverse mutations in the corresponding dashboard module.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ───────────────────────────────────────────────────────────────────── */}
      {/* AI KNOWLEDGE & CONTEXT INSPECTOR MODAL */}
      {/* ───────────────────────────────────────────────────────────────────── */}
      {showContextModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 animate-fade-in">
          <div className="bg-surface-900 border border-surface-800 rounded-2xl w-full max-w-2xl max-h-[85vh] flex flex-col shadow-2xl overflow-hidden">
            {/* Modal Header */}
            <div className="p-4 border-b border-surface-800 flex items-center justify-between bg-surface-950">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-violet-500/10 border border-violet-500/30 flex items-center justify-center text-violet-400">
                  <BrainCircuit className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-surface-100 text-sm">AI Knowledge & Context Inspector</h3>
                  <p className="text-[11px] text-surface-400">Live operational snapshot passed to the AI model</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowContextModal(false)}
                className="w-7 h-7 rounded-lg bg-surface-800 hover:bg-surface-700 text-surface-400 hover:text-white flex items-center justify-center text-xs transition-colors"
              >
                ✕
              </button>
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto custom-scrollbar p-4 space-y-4">
              {contextLoading && !aiContextData ? (
                <div className="py-12 text-center text-xs text-surface-400 space-y-2">
                  <RefreshCw className="w-6 h-6 animate-spin mx-auto text-violet-400" />
                  <p>Querying real-time context and database metrics...</p>
                </div>
              ) : aiContextData ? (
                <>
                  {/* Provider & Model Summary */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <div className="p-3 bg-surface-950 rounded-xl border border-surface-800 text-center">
                      <span className="text-[10px] text-surface-500 uppercase font-semibold block">Engine</span>
                      <span className="text-xs font-mono font-bold text-violet-300 capitalize">{aiContextData.provider}</span>
                    </div>
                    <div className="p-3 bg-surface-950 rounded-xl border border-surface-800 text-center">
                      <span className="text-[10px] text-surface-500 uppercase font-semibold block">Model</span>
                      <span className="text-xs font-mono font-bold text-surface-100 truncate block" title={aiContextData.model}>{aiContextData.model}</span>
                    </div>
                    <div className="p-3 bg-surface-950 rounded-xl border border-surface-800 text-center">
                      <span className="text-[10px] text-surface-500 uppercase font-semibold block">Reasoning Loop</span>
                      <span className="text-xs font-mono font-bold text-emerald-400">Autonomous (5x)</span>
                    </div>
                    <div className="p-3 bg-surface-950 rounded-xl border border-surface-800 text-center">
                      <span className="text-[10px] text-surface-500 uppercase font-semibold block">Available Tools</span>
                      <span className="text-xs font-mono font-bold text-violet-400">{aiContextData.toolsAvailable?.length || 15}</span>
                    </div>
                  </div>

                  {/* Real-Time Database Counts (What the AI knows) */}
                  <div className="space-y-2">
                    <h4 className="text-xs font-bold text-surface-200 flex items-center gap-1.5">
                      <Database className="w-3.5 h-3.5 text-emerald-400" />
                      Live Platform Metrics Fed Directly into AI Context
                    </h4>
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-center">
                      <div className="p-2.5 bg-surface-950 rounded-xl border border-surface-800/80">
                        <span className="text-lg font-bold text-surface-100 font-mono">{aiContextData.liveMetrics?.customers ?? '0'}</span>
                        <span className="text-[10px] text-surface-400 block">Customers</span>
                      </div>
                      <div className="p-2.5 bg-surface-950 rounded-xl border border-surface-800/80">
                        <span className="text-lg font-bold text-surface-100 font-mono">{aiContextData.liveMetrics?.storeItems ?? '0'}</span>
                        <span className="text-[10px] text-surface-400 block">Store Items</span>
                      </div>
                      <div className="p-2.5 bg-surface-950 rounded-xl border border-surface-800/80">
                        <span className="text-lg font-bold text-surface-100 font-mono">{aiContextData.liveMetrics?.bookings ?? '0'}</span>
                        <span className="text-[10px] text-surface-400 block">Bookings</span>
                      </div>
                      <div className="p-2.5 bg-surface-950 rounded-xl border border-surface-800/80">
                        <span className="text-lg font-bold text-surface-100 font-mono">{aiContextData.liveMetrics?.invoices ?? '0'}</span>
                        <span className="text-[10px] text-surface-400 block">Invoices</span>
                      </div>
                      <div className="p-2.5 bg-surface-950 rounded-xl border border-surface-800/80">
                        <span className="text-lg font-bold text-surface-100 font-mono">{aiContextData.liveMetrics?.pendingDrafts ?? '0'}</span>
                        <span className="text-[10px] text-surface-400 block">Outbox Drafts</span>
                      </div>
                    </div>
                  </div>

                  {/* Environment Channels */}
                  <div className="space-y-2">
                    <h4 className="text-xs font-bold text-surface-200">Integrated Alert Channels</h4>
                    <div className="p-3 bg-surface-950 rounded-xl border border-surface-800 space-y-1.5 text-xs font-mono">
                      <div className="flex items-center justify-between text-surface-300">
                        <span>SMS Gateway:</span>
                        <span className={aiContextData.channels?.smsActive ? 'text-emerald-400' : 'text-surface-500'}>
                          {aiContextData.channels?.smsActive ? '✓ Connected' : 'Not Configured'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-surface-300">
                        <span>Google Chat Webhook:</span>
                        <span className={aiContextData.channels?.googleChatActive ? 'text-emerald-400' : 'text-surface-500'}>
                          {aiContextData.channels?.googleChatActive ? '✓ Connected' : 'Not Configured'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-surface-300">
                        <span>Admin Email Channel:</span>
                        <span className={aiContextData.channels?.adminEmailActive ? 'text-emerald-400' : 'text-surface-500'}>
                          {aiContextData.channels?.adminEmailActive ? '✓ Connected' : 'Not Configured'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* System Prompt Custom Rules */}
                  {aiContextData.customPromptRules && (
                    <div className="space-y-1.5">
                      <h4 className="text-xs font-bold text-surface-200">Active Custom Persona & System Rules</h4>
                      <pre className="p-3 bg-surface-950 rounded-xl border border-surface-800 text-[11px] text-surface-300 font-mono whitespace-pre-wrap max-h-36 overflow-y-auto custom-scrollbar">
                        {aiContextData.customPromptRules}
                      </pre>
                    </div>
                  )}

                  {/* Tools Schema List */}
                  <div className="space-y-2">
                    <h4 className="text-xs font-bold text-surface-200">Active Tool Definitions ({aiContextData.toolsAvailable?.length || 0})</h4>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 text-[10px] font-mono">
                      {aiContextData.toolsAvailable?.map((t: string) => (
                        <div key={t} className="p-2 bg-surface-950 rounded-lg border border-surface-800 text-violet-300 truncate">
                          ⚡ {t}
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              ) : (
                <div className="py-8 text-center text-xs text-rose-400">
                  Failed to load AI context. Please check your network connection.
                </div>
              )}
            </div>

            <div className="p-3 border-t border-surface-800 bg-surface-950 flex justify-end">
              <button
                type="button"
                onClick={() => setShowContextModal(false)}
                className="px-4 py-1.5 bg-surface-800 hover:bg-surface-700 text-surface-200 text-xs font-semibold rounded-xl transition-colors"
              >
                Close Inspector
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ───────────────────────────────────────────────────────────────────── */}
      {/* AI HOLIDAY OUTREACH SCAN MODAL */}
      {/* ───────────────────────────────────────────────────────────────────── */}
      {showHolidayModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 animate-fade-in">
          <div className="bg-surface-900 border border-surface-800 rounded-2xl w-full max-w-xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
            {/* Modal Header */}
            <div className="p-4 border-b border-surface-800 flex items-center justify-between bg-surface-950">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-rose-500/10 border border-rose-500/30 flex items-center justify-center text-rose-400">
                  <Gift className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-surface-100 text-sm">AI Holiday Follow-Up & Outreach</h3>
                  <p className="text-[11px] text-surface-400">Generate personalized holiday greetings, gratitude, and seasonal check-ins</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowHolidayModal(false)}
                className="w-7 h-7 rounded-lg bg-surface-800 hover:bg-surface-700 text-surface-400 hover:text-white flex items-center justify-center text-xs transition-colors"
              >
                ✕
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-4 sm:p-6 overflow-y-auto space-y-4 custom-scrollbar text-xs">
              {/* Select Holiday */}
              <div className="space-y-1.5">
                <label className="font-bold text-surface-200 flex items-center justify-between">
                  <span>Select Holiday / Seasonal Event</span>
                  <span className="text-[11px] text-surface-500 font-normal">Auto-detected upcoming dates</span>
                </label>
                <select
                  value={selectedHolidayId}
                  onChange={(e) => {
                    const val = e.target.value;
                    setSelectedHolidayId(val);
                    const found = upcomingHolidays.find(h => h.id === val);
                    if (found) {
                      setHolidayGoal(found.defaultGoal);
                      if (found.defaultNote) setHolidaySpecialOffer(found.defaultNote);
                    }
                  }}
                  className="w-full bg-surface-950 border border-surface-700 rounded-xl px-3 py-2 text-surface-200 focus:outline-none focus:border-rose-500 transition-colors"
                >
                  {upcomingHolidays.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.emoji} {h.name} — {h.daysRemaining === 0 ? 'Today!' : (h.daysRemaining === 1 ? 'Tomorrow!' : (h.daysRemaining < 0 ? 'Active Now' : `in ${h.daysRemaining} days`))} ({h.dateFormatted})
                    </option>
                  ))}
                  <option value="custom">✏️ Custom Holiday or Event...</option>
                </select>
              </div>

              {selectedHolidayId === 'custom' && (
                <div className="space-y-1.5">
                  <label className="font-bold text-surface-200">Custom Holiday Name</label>
                  <input
                    type="text"
                    value={customHolidayName}
                    onChange={(e) => setCustomHolidayName(e.target.value)}
                    placeholder="e.g. Founder Appreciation Week, Spring Equinox, Summer Solstice"
                    className="w-full bg-surface-950 border border-surface-700 rounded-xl px-3 py-2 text-surface-200 focus:outline-none focus:border-rose-500 transition-colors"
                  />
                </div>
              )}

              {/* Target Audience */}
              <div className="space-y-1.5">
                <label className="font-bold text-surface-200">Target Audience</label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    { id: 'all', label: 'All Contacts', desc: 'Clients & Leads' },
                    { id: 'clients', label: 'Active Clients', desc: 'Ongoing partners' },
                    { id: 'vip', label: 'VIP Clients', desc: 'Top tier clients' },
                    { id: 'leads', label: 'Leads & Prospects', desc: 'Re-engagement' },
                  ].map((aud) => (
                    <button
                      key={aud.id}
                      type="button"
                      onClick={() => setHolidayAudience(aud.id as any)}
                      className={`p-2.5 rounded-xl border text-left transition-all ${
                        holidayAudience === aud.id
                          ? 'bg-rose-500/15 border-rose-500/50 text-rose-200 shadow-sm'
                          : 'bg-surface-950 border-surface-800 text-surface-400 hover:text-surface-200 hover:border-surface-700'
                      }`}
                    >
                      <div className="font-bold text-xs">{aud.label}</div>
                      <div className="text-[10px] text-surface-500">{aud.desc}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Strictly Salutations & Personal Warmth */}
              <div className="p-3 bg-rose-500/10 border border-rose-500/20 rounded-xl space-y-1">
                <div className="font-bold text-xs text-rose-300 flex items-center gap-1.5">
                  <Heart className="w-3.5 h-3.5 text-rose-400" />
                  Strictly Season's Greetings & Personal Salutations
                </div>
                <p className="text-[11px] text-surface-400">
                  Per system rules, holiday greetings contain ZERO business or relationship talk (no mentions of clients, leads, work, or 'valuing our relationship'). Messages are strictly casual, friendly holiday wishes so contacts simply remember you.
                </p>
              </div>

              {/* Personal Touch / Custom Note */}
              <div className="space-y-1.5">
                <label className="font-bold text-surface-200 flex items-center justify-between text-xs">
                  <span>Custom Personal Touch / Note (Optional)</span>
                  <span className="text-[10px] text-surface-500">Passed directly to AI prompt</span>
                </label>
                <textarea
                  rows={2}
                  value={holidaySpecialOffer}
                  onChange={(e) => setHolidaySpecialOffer(e.target.value)}
                  placeholder="e.g. Hope you and your family have a wonderful holiday weekend with great food!"
                  className="w-full bg-surface-950 border border-surface-700 rounded-xl p-3 text-xs text-surface-200 focus:outline-none focus:border-rose-500 transition-colors custom-scrollbar"
                />
              </div>

              {/* Notice */}
              <div className="p-3 bg-surface-950 border border-surface-800 rounded-xl text-surface-400 text-[11px] flex items-start gap-2">
                <Sparkles className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <span>
                  The AI engine will generate a single unified, warm greeting that is transmitted identically via Email and SMS. Nothing is sent automatically—drafts stage directly into your Season's Greetings tab for your review.
                </span>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="p-4 border-t border-surface-800 bg-surface-950 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowHolidayModal(false)}
                className="px-4 py-2 bg-surface-800 hover:bg-surface-700 text-surface-300 text-xs font-semibold rounded-xl transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleScanHoliday}
                disabled={scanningHoliday}
                className="px-5 py-2 bg-gradient-to-r from-rose-600 via-amber-600 to-red-600 hover:from-rose-500 hover:via-amber-500 hover:to-red-500 text-white text-xs font-bold rounded-xl transition-all shadow-md flex items-center gap-2 disabled:opacity-50"
              >
                <Gift className={`w-3.5 h-3.5 ${scanningHoliday ? 'animate-bounce' : ''}`} />
                <span>{scanningHoliday ? 'Generating Greetings...' : "Generate Season's Greetings"}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  </div>
  );
}

