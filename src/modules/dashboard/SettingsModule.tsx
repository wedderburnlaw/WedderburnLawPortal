import React, { useState, useEffect } from 'react';
import { collection, doc, setDoc, deleteDoc, query, onSnapshot, getDoc } from 'firebase/firestore';
import { auth, db } from '../../utils/firebase';
import { Settings, User, Key, Save, Edit2, Shield, X, HelpCircle, Mail, Database, Trash2, UserPlus, Calendar, Eye, EyeOff, Lock, Unlock, Activity, CheckCircle2, AlertTriangle, XCircle, RefreshCw, Layers, Menu as MenuIcon, Smartphone, Server, Globe, ExternalLink, Check, AlertCircle, Plus, ChevronDown, ChevronUp, Star, ShieldAlert, Copy, MessageSquare, FileText, Building2, Download, Bell, Volume2, Play, MapPin, Sparkles, ScanLine, CreditCard, Truck, Send, Bot, Clock, Users } from 'lucide-react';
import { executeMerge } from '../../utils/mergeCustomers';
import { siteConfig } from '../../siteConfig';
import { getStaticBranding } from '../../hooks/useDynamicBranding';
import { downloadW9Pdf, type TaxSettings } from '../../services/w9Service';
import { enableDeviceNotifications, sendPwaNotification, playChime, clearAllPwaNotifications } from '../../hooks/useGlobalNotifications';
import { loyaltyService, LoyaltySettings } from '../../services/loyaltyService';
import { AddressAutocompleteInput } from '../../components/common/AddressAutocompleteInput';
import { getLicensedModules, isCustomModulesAllowed, syncLicenseToFirestore } from '../../utils/licenseHelper';
import { SettingsHeaderView } from '../../views/dashboard/settings/SettingsHeaderView';

export interface CustomRole {
  id: string;
  name: string;
  permissions: {
    canViewChats: boolean;
    canViewCRM: boolean;
    canViewBookings: boolean;
    canViewEvents: boolean;
    canViewForms: boolean;
    canViewInventory: boolean;
    canViewPOS: boolean;
    canViewOrders: boolean;
    canViewFulfillment: boolean;
    canViewDeliveries: boolean;
    canViewBlog: boolean;
    canViewEmailBlasts: boolean;
    canViewAnalytics: boolean;
    canViewPayroll: boolean;
    canViewDriverApp: boolean;
    canViewTicketScanner: boolean;
    canViewInvoices: boolean;
    canViewGiftCards: boolean;
    canViewSubscriptions: boolean;
    canViewDiscounts: boolean;
    canViewReviews: boolean;
    canViewSettings: boolean;
    canViewD2C: boolean;
    canDeleteEvents: boolean;
    canDeleteBookings: boolean;
    canDeleteOrders: boolean;
    canEditPayroll: boolean;
    // Granular Settings Sub-Permissions
    canManageDelivery: boolean;
    canManageHours: boolean;
    canManageNotifications: boolean;
    canManageCustomerMerge: boolean;
    canManageRoles: boolean;
    canManageTeam: boolean;
    canManageLoyalty: boolean;
  };
}

export const DEFAULT_PERMISSIONS = {
  canViewChats: false,
  canViewCRM: false,
  canViewBookings: false,
  canViewEvents: false,
  canViewForms: false,
  canViewInventory: false,
  canViewPOS: false,
  canViewOrders: false,
  canViewInvoices: false,
  canViewGiftCards: false,
  canViewSubscriptions: false,
  canViewDiscounts: false,
  canViewReviews: false,
  canViewFulfillment: false,
  canViewDeliveries: false,
  canViewBlog: false,
  canViewEmailBlasts: false,
  canViewAnalytics: false,
  canViewPayroll: false,
  canViewDriverApp: false,
  canViewTicketScanner: false,
  canViewSettings: false,
  canViewD2C: false,
  canDeleteEvents: false,
  canDeleteBookings: false,
  canDeleteOrders: false,
  canEditPayroll: false,
  canManageDelivery: false,
  canManageHours: false,
  canManageNotifications: false,
  canManageCustomerMerge: false,
  canManageRoles: false,
  canManageTeam: false,
  canManageLoyalty: false,
};

export const MODULE_PERMISSIONS: { key: keyof CustomRole['permissions']; label: string }[] = [
  { key: 'canViewChats', label: 'Live Chat Inbox' },
  { key: 'canViewCRM', label: 'Customer Database (CRM)' },
  { key: 'canViewBookings', label: 'Appointments & Booking' },
  { key: 'canViewEvents', label: 'Events & Ticketing' },
  { key: 'canViewForms', label: 'Custom Forms' },
  { key: 'canViewInventory', label: 'Inventory' },
  { key: 'canViewPOS', label: 'Point of Sale (POS)' },
  { key: 'canViewOrders', label: 'Orders & Sales' },
  { key: 'canViewInvoices', label: 'Invoices & Estimates' },
  { key: 'canViewGiftCards', label: 'Gift Cards & Credit' },
  { key: 'canViewSubscriptions', label: 'Memberships & Subscriptions' },
  { key: 'canViewDiscounts', label: 'Promo Codes & Discounts' },
  { key: 'canViewReviews', label: 'Reviews & Feedback' },
  { key: 'canViewFulfillment', label: 'Fulfillment & Shipping' },
  { key: 'canViewDeliveries', label: 'Dispatch & Deliveries' },
  { key: 'canViewBlog', label: 'Blog CMS' },
  { key: 'canViewD2C', label: 'Direct-to-Consumer (D2C) Content' },
  { key: 'canViewEmailBlasts', label: 'Email & SMS Marketing' },
  { key: 'canViewAnalytics', label: 'Business Analytics' },
  { key: 'canViewPayroll', label: 'Payroll' },
  { key: 'canViewDriverApp', label: 'Driver App' },
  { key: 'canViewTicketScanner', label: 'Door Ticket Scanner' },
  { key: 'canViewSettings', label: 'Settings Main Tab' },
  { key: 'canEditPayroll', label: 'Edit Hourly Wages' },
];

export const SETTINGS_SUB_PERMISSIONS: { key: keyof CustomRole['permissions']; label: string; description: string }[] = [
  { key: 'canManageDelivery', label: 'Store Delivery Rules', description: 'Configure delivery fees and maximum delivery radius' },
  { key: 'canManageHours', label: 'Business Hours & Slots', description: 'Set weekly opening hours and booking slot durations' },
  { key: 'canManageNotifications', label: 'SMS & Sound Alerts', description: 'Edit SMS welcome templates and sound chimes' },
  { key: 'canManageCustomerMerge', label: 'Customer Profile Merging', description: 'Merge duplicate customer records in CRM' },
  { key: 'canManageRoles', label: 'Role Manager', description: 'Create, edit, and delete custom staff roles' },
  { key: 'canManageTeam', label: 'Team Management', description: 'Invite staff members and assign custom roles' },
  { key: 'canManageLoyalty', label: 'Loyalty & Rewards Program', description: 'Configure customer points per dollar, redemption, and rules' },
];


// Dynamic Helper to extract system modules from siteConfig with fallback
export function getSystemModules() {
  const base = (siteConfig as any).systemModules || [];
  const list = base.map((m: any) => ({
    id: m.id,
    label: m.name || m.label,
    desc: m.desc || m.category || 'System Feature Module',
    category: m.category || 'Business Operation',
    isBuiltin: true
  }));

  // Auto-guarantee that core BCOS feature modules (like AI Operations) are present even if client has an older siteConfig
  if (!list.some((m: any) => m.id === 'ai_assistant')) {
    list.splice(2, 0, {
      id: 'ai_assistant',
      label: 'AI Operations & Workflows',
      desc: 'AI Copilot, staged proposals, and automated lead follow-ups',
      category: 'Automation',
      isBuiltin: true
    });
  }

  return list;
}


export function getBaseNavItems() {
  const base = (siteConfig as any).navigationItems || [];
  return base.map((n: any) => ({
    id: n.id,
    label: n.label,
    path: n.path || '',
    desc: n.desc || 'Navigation link',
    action: n.action,
    modalId: n.modalId,
    isBuiltin: true
  }));
}

export function validateGoogleReviewUrl(url: string): { isValid: boolean; message: string; placeId?: string; directUrl?: string } {
  if (!url || !url.trim()) {
    return { isValid: false, message: 'No Google Maps review link entered yet.' };
  }
  const clean = url.trim();

  // Raw Google Place ID check (starts with ChIJ...)
  if (/^ChIJ[a-zA-Z0-9_-]{20,}$/.test(clean)) {
    return {
      isValid: true,
      message: 'Valid Google Place ID detected. Automatically formats into direct 5-star write-review link.',
      placeId: clean,
      directUrl: `https://search.google.com/local/writereview?placeid=${clean}`
    };
  }

  // Google Maps / Business Profile URLs
  if (
    clean.includes('g.page/r/') ||
    clean.includes('maps.app.goo.gl') ||
    clean.includes('search.google.com/local/writereview') ||
    clean.includes('maps.google.com') ||
    clean.includes('google.com/maps') ||
    clean.includes('goo.gl/maps')
  ) {
    const placeIdMatch = clean.match(/placeid=([a-zA-Z0-9_-]+)/i);
    return {
      isValid: true,
      message: 'Verified Google Business Profile / Maps review URL.',
      placeId: placeIdMatch ? placeIdMatch[1] : undefined,
      directUrl: clean
    };
  }

  return {
    isValid: false,
    message: 'Link does not appear to be a recognized Google Maps Business Profile or Place review URL.'
  };
}

export const CHAT_WIDGET_PAGES = [
  { path: '/', label: 'Homepage / Landing', desc: 'Main home showcase and hero' },
  { path: '/services', label: 'Services & Offerings', desc: 'Detailed service catalog' },
  { path: '/store', label: 'Online Store', desc: 'E-commerce and physical/digital products' },
  { path: '/booking', label: 'Appointments & Booking', desc: 'Session and calendar scheduling' },
  { path: '/blog', label: 'Blog & Articles', desc: 'Public updates and insights' },
  { path: '/contact', label: 'Contact / Connect', desc: 'Lead inquiry and direct contact page' },
  { path: '/portal', label: 'Client Portal', desc: 'Customer dashboard and self-service account' },
  { path: '/terms', label: 'Terms & Policies', desc: 'Legal and privacy policy pages' },
  { path: '/faq', label: 'FAQ Page', desc: 'Frequently asked questions' },
  { path: '/events', label: 'Events & Tickets', desc: 'Public ticketing and event registrations' },
];

export const SERVICE_DEPENDENT_MODULES: Record<string, string[]> = {
  firebase: ['crm', 'orders', 'pos', 'invoices', 'inventory', 'booking', 'bookings', 'events', 'forms', 'settings'],
  stripe: ['pos', 'invoices', 'subscriptions', 'orders', 'store', 'media', 'd2c_content', 'events'],
  square: ['pos', 'invoices'],
  shippo: ['deliveries', 'fulfillment', 'inventory', 'orders'],
  google_maps: ['deliveries', 'reviews', 'location'],
  google_calendar: ['booking', 'bookings'],
  google_sheets: ['crm', 'orders', 'inventory', 'pos', 'invoices'],
  google_chat: ['crm', 'orders', 'booking', 'bookings', 'chats'],
  smtp: ['email_blasts', 'crm', 'invoices', 'orders', 'booking', 'bookings'],
  sms: ['sms_blasts', 'email_blasts', 'crm'],
  gemini: ['chats', 'ai_assistant', 'ai_art'],
  social: ['blog', 'social_media'],
  engine_gateway: ['settings', 'upstream_sync']
};

export const MODULE_LABEL_MAP: Record<string, string> = {
  crm: 'CRM Database',
  orders: 'Online Store & Orders',
  pos: 'Point of Sale (POS)',
  invoices: 'Digital Invoices',
  inventory: 'Inventory & Stock',
  booking: 'Booking & Appointments',
  bookings: 'Booking & Appointments',
  events: 'Events & Tickets',
  forms: 'Custom Forms & Intakes',
  settings: 'System Settings',
  subscriptions: 'Memberships & VIP Tiers',
  store: 'Online Store',
  media: 'Digital Media Drops',
  d2c_content: 'Direct-to-Consumer Content',
  deliveries: 'Live Delivery Dispatch',
  fulfillment: 'Order Fulfillment',
  reviews: 'Customer Reviews',
  location: 'Branch Locations',
  chats: 'Live Customer Chat',
  ai_assistant: 'AI Operations & Copilot',
  ai_art: 'AI Creative Visuals',
  blog: 'Blog & Content CMS',
  social_media: 'Social Media Publishing',
  email_blasts: 'Automated Email Blasts',
  sms_blasts: 'SMS Marketing Blasts',
  upstream_sync: 'Sovereign Engine Sync'
};

export const MODULE_SERVICE_REQUIREMENTS: Record<string, { key: string; name: string }[]> = {
  pos: [
    { key: 'stripe', name: 'Stripe Payments' },
    { key: 'square', name: 'Square POS (Optional)' }
  ],
  invoices: [
    { key: 'stripe', name: 'Stripe Payments' },
    { key: 'smtp', name: 'SMTP Mailer' }
  ],
  subscriptions: [
    { key: 'stripe', name: 'Stripe Payments' }
  ],
  store: [
    { key: 'stripe', name: 'Stripe Payments' },
    { key: 'shippo', name: 'Shippo Shipping' }
  ],
  orders: [
    { key: 'stripe', name: 'Stripe Payments' },
    { key: 'shippo', name: 'Shippo Shipping' },
    { key: 'smtp', name: 'SMTP Mailer' }
  ],
  deliveries: [
    { key: 'shippo', name: 'Shippo Shipping' },
    { key: 'google_maps', name: 'Google Maps' }
  ],
  fulfillment: [
    { key: 'shippo', name: 'Shippo Shipping' }
  ],
  booking: [
    { key: 'google_calendar', name: 'Google Calendar' },
    { key: 'smtp', name: 'SMTP Mailer' }
  ],
  bookings: [
    { key: 'google_calendar', name: 'Google Calendar' },
    { key: 'smtp', name: 'SMTP Mailer' }
  ],
  events: [
    { key: 'stripe', name: 'Stripe Payments' }
  ],
  chats: [
    { key: 'gemini', name: 'Google Gemini AI' }
  ],
  ai_assistant: [
    { key: 'gemini', name: 'Google Gemini AI' }
  ],
  crm: [
    { key: 'firebase', name: 'Firebase Firestore' },
    { key: 'smtp', name: 'SMTP Mailer' }
  ],
  email_blasts: [
    { key: 'smtp', name: 'SMTP Mailer' }
  ],
  sms_blasts: [
    { key: 'sms', name: 'SMSGate Android Gateway' }
  ],
  social_media: [
    { key: 'social', name: 'Social Media Publishing' }
  ],
  blog: [
    { key: 'social', name: 'Social Media Publishing' }
  ],
  reviews: [
    { key: 'google_maps', name: 'Google Maps Places' }
  ],
  settings: [
    { key: 'firebase', name: 'Firebase Firestore' },
    { key: 'engine_gateway', name: 'Sovereign Engine Sync' }
  ]
};

export const DIAGNOSTIC_GROUPS = [
  {
    id: 'core',
    title: 'Core Cloud Architecture & Sovereign Database',
    desc: 'Foundational private cloud database and engine update stream required by all system operations.',
    iconName: 'Database',
    services: [
      { key: 'firebase', name: 'Firebase Admin & Firestore Database', defaultDesc: 'Cloud Firestore database, Admin SDK, and security policies.' },
      { key: 'engine_gateway', name: 'Sovereign Engine Update Gateway (BCOS Upstream)', defaultDesc: 'Live upstream release engine at /api/router?path=engine-update for client update streaming and retainer validation.' }
    ]
  },
  {
    id: 'payments',
    title: 'Payment Processing & Mobile Checkout',
    desc: 'Stripe online payments and optional Square Point of Sale tap to pay.',
    iconName: 'CreditCard',
    services: [
      { key: 'stripe', name: 'Stripe Payments & Webhooks', defaultDesc: 'Stripe balance, checkout intents, and webhook secrets.' },
      { key: 'square', name: 'Square Point of Sale (In-Person POS)', defaultDesc: 'Square mobile app-to-app deep linking and in-person tap to pay (Optional).' }
    ]
  },
  {
    id: 'logistics',
    title: 'Shipping, Logistics & Location Services',
    desc: 'Postage label generation, carrier rates, address autocomplete, and distance matrix routing.',
    iconName: 'Truck',
    services: [
      { key: 'shippo', name: 'Shippo Shipping & Carrier Accounts', defaultDesc: 'Shippo API tokens, carrier connections (USPS, FedEx, UPS).' },
      { key: 'google_maps', name: 'Google Maps & Distance Matrix API', defaultDesc: 'Address autocomplete, travel distance calculation, and routing.' }
    ]
  },
  {
    id: 'scheduling',
    title: 'Calendar Scheduling & Cloud Automation',
    desc: 'Two-way calendar appointment synchronization, spreadsheet records, and staff Space alerts.',
    iconName: 'Calendar',
    services: [
      { key: 'google_calendar', name: 'Google Calendar 2-Way Sync', defaultDesc: 'Calendar freebusy scheduling sync and automatic appointment creation.' },
      { key: 'google_sheets', name: 'Google Sheets Automated Data Sync', defaultDesc: 'Live orders, leads, and customer spreadsheet data synchronization.' },
      { key: 'google_chat', name: 'Google Workspace Chat Bot & Alerts', defaultDesc: 'Real-time incident and order notification webhook bot for Space alerts.' }
    ]
  },
  {
    id: 'communications',
    title: 'Customer Communications & Marketing Gateways',
    desc: 'Direct SMTP mailer handshake and Android / Apple mobile hardware gateways.',
    iconName: 'Send',
    services: [
      { key: 'smtp', name: 'SMTP Email Delivery Gateway (Nodemailer)', defaultDesc: 'Direct SMTP server connection, authentication handshake, and mailer status.' },
      { key: 'android_sms', name: 'Android Gateway (SMSGate)', defaultDesc: 'Two-way customer SMS routing and marketing broadcasts via Android gateway.' },
      { key: 'apple_sms', name: 'Apple Gateway (Pushcut / iOS Shortcuts)', defaultDesc: 'Automated notification dispatch and customer messaging via iPhone/Mac Shortcuts & Pushcut webhook.' }
    ]
  },
  {
    id: 'ai_social',
    title: 'Artificial Intelligence & Social Distribution',
    desc: 'Gemini AI automated customer response copilot and multi-platform content publishing.',
    iconName: 'Sparkles',
    services: [
      { key: 'gemini', name: 'Google Gemini AI Assistant', defaultDesc: 'Gemini AI models for client auto-replies, blog generation, and analytics.' },
      { key: 'social', name: 'Social Media Publishing (YouTube / X / FB)', defaultDesc: 'Multi-platform content distribution across YouTube, X/Twitter, and Facebook.' }
    ]
  }
];

export function SettingsModule({
  adminEmail,
  adminName,
  adminRole,
  teamMembers,
  setAdminName,
}: any) {
  // Dynamic Business Identity & Branding State
  const initialBranding = getStaticBranding();
  const [brandingName, setBrandingName] = useState(initialBranding.name);
  const [brandingLegalName, setBrandingLegalName] = useState(initialBranding.legalName);
  const [brandingTagline, setBrandingTagline] = useState(initialBranding.tagline);
  const [brandingEmail, setBrandingEmail] = useState(initialBranding.email);
  const [brandingPhone, setBrandingPhone] = useState(initialBranding.phoneDisplay);
  const [brandingIsTextable, setBrandingIsTextable] = useState(initialBranding.isTextable);
  const [brandingSmsPhone, setBrandingSmsPhone] = useState(initialBranding.smsPhone);
  const [brandingLogo, setBrandingLogo] = useState(initialBranding.logo);
  const [brandingStreet, setBrandingStreet] = useState(initialBranding.address?.street || '');
  const [brandingCity, setBrandingCity] = useState(initialBranding.address?.city || '');
  const [brandingState, setBrandingState] = useState(initialBranding.address?.state || '');
  const [brandingZip, setBrandingZip] = useState(initialBranding.address?.zip || '');
  const [savingBranding, setSavingBranding] = useState(false);
  const [saveBrandingSuccess, setSaveBrandingSuccess] = useState(false);
  // Retractable Sections State (Clean chevron toggles across all sections)
  const [retractedSections, setRetractedSections] = useState<Record<string, boolean>>(() => {
    try {
      const stored = localStorage.getItem('bcos_settings_retracted_sections');
      if (stored) return JSON.parse(stored);
      const migrated: Record<string, boolean> = {};
      if (localStorage.getItem('settings_branding_retracted') === 'true') migrated.branding = true;
      if (localStorage.getItem('settings_chat_retracted') === 'true') migrated.chat = true;
      if (localStorage.getItem('settings_portal_retracted') === 'true') migrated.portal = true;
      if (localStorage.getItem('settings_modules_retracted') === 'true') migrated.modules = true;
      if (localStorage.getItem('settings_nav_retracted') === 'true') migrated.navigation = true;
      if (localStorage.getItem('settings_appearance_retracted') === 'true') migrated.appearance = true;
      if (localStorage.getItem('settings_pos_retracted') === 'true') migrated.square = true;
      return migrated;
    } catch {
      return {};
    }
  });

  const toggleSection = (sectionKey: string) => {
    setRetractedSections(prev => {
      const next = { ...prev, [sectionKey]: !prev[sectionKey] };
      try {
        localStorage.setItem('bcos_settings_retracted_sections', JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const isSectionRetracted = (key: string) => !!retractedSections[key];

  const setAllSectionsRetracted = (retracted: boolean) => {
    const allKeys = [
      'profile', 'tax', 'notifications', 'delivery', 'loyalty', 'hours',
      'roles', 'team', 'db_tools', 'exports', 'modules', 'navigation',
      'branding', 'appearance', 'chat', 'portal', 'reviews', 'square', 'diagnostics'
    ];
    const next: Record<string, boolean> = {};
    allKeys.forEach(k => { next[k] = retracted; });
    setRetractedSections(next);
    try {
      localStorage.setItem('bcos_settings_retracted_sections', JSON.stringify(next));
    } catch {}
  };

  // Backward-compatible aliases
  const isBrandingRetracted = isSectionRetracted('branding');
  const toggleBrandingRetracted = () => toggleSection('branding');
  const isChatRetracted = isSectionRetracted('chat');
  const toggleChatRetracted = () => toggleSection('chat');
  const isPortalRetracted = isSectionRetracted('portal');
  const togglePortalRetracted = () => toggleSection('portal');
  const isModulesRetracted = isSectionRetracted('modules');
  const toggleModulesRetracted = () => toggleSection('modules');
  const isNavRetracted = isSectionRetracted('navigation');
  const toggleNavRetracted = () => toggleSection('navigation');
  const isAppearanceRetracted = isSectionRetracted('appearance');
  const toggleAppearanceRetracted = () => toggleSection('appearance');
  const isPosRetracted = isSectionRetracted('square');
  const togglePosRetracted = () => toggleSection('square');

  // Live Chat Widget Display State
  const [chatWidgetEnabled, setChatWidgetEnabled] = useState<boolean>(true);
  const [chatDisabledPages, setChatDisabledPages] = useState<string[]>([]);
  const [customChatRoute, setCustomChatRoute] = useState('');
  const [savingChatSettings, setSavingChatSettings] = useState(false);
  const [saveChatSuccess, setSaveChatSuccess] = useState(false);

  // Customer Portal & D2C Configuration State
  const [enableD2CInPortal, setEnableD2CInPortal] = useState<boolean>(() => {
    return Boolean((siteConfig as any).features?.d2c_content);
  });
  const [savingPortalSettings, setSavingPortalSettings] = useState(false);
  const [savePortalSuccess, setSavePortalSuccess] = useState(false);

  // Dynamic Module Reader & Visibility State
  const [ownerOnlyModules, setOwnerOnlyModules] = useState<Record<string, boolean>>({});
  const [hiddenModules, setHiddenModules] = useState<Record<string, boolean>>({});
  const [allowedModules, setAllowedModules] = useState<string[] | null>(() => getLicensedModules());
  const isD2CLicensed = !allowedModules || allowedModules.includes('d2c_content');
  const [allowCustomModules, setAllowCustomModules] = useState<boolean>(() => isCustomModulesAllowed());
  const [customModules, setCustomModules] = useState<Array<{ id: string; label: string; desc: string }>>([]);
  const [newModuleId, setNewModuleId] = useState('');
  const [newModuleLabel, setNewModuleLabel] = useState('');
  const [newModuleDesc, setNewModuleDesc] = useState('');
  const [showAddModuleModal, setShowAddModuleModal] = useState(false);
  const [savingModules, setSavingModules] = useState(false);
  const [saveModulesSuccess, setSaveModulesSuccess] = useState(false);

  // Admin Appearance & Theme Personalization State (saved to settings/appearance)
  const [adminThemeAccent, setAdminThemeAccent] = useState<string>('sky');
  const [adminHeaderTagline, setAdminHeaderTagline] = useState<string>('');
  const [adminNavDensity, setAdminNavDensity] = useState<'standard' | 'compact'>('standard');
  const [savingAppearance, setSavingAppearance] = useState(false);
  const [saveAppearanceSuccess, setSaveAppearanceSuccess] = useState(false);

  // Dynamic Homepage Navigation Visibility State
  const [navVisibleItems, setNavVisibleItems] = useState<Record<string, boolean>>({
    demo: true,
    services: true,
    blog: true,
    connect: true,
    meeting: true,
    card: true,
    store: true,
    events: true,
    booking: true,
    portal: true,
    admin: true,
  });
  const [customNavItems, setCustomNavItems] = useState<Array<{ id: string; label: string; path: string; desc: string }>>([]);
  const [newNavId, setNewNavId] = useState('');
  const [newNavLabel, setNewNavLabel] = useState('');
  const [newNavPath, setNewNavPath] = useState('');
  const [newNavDesc, setNewNavDesc] = useState('');
  const [showAddNavModal, setShowAddNavModal] = useState(false);
  const [savingNav, setSavingNav] = useState(false);
  const [saveNavSuccess, setSaveNavSuccess] = useState(false);

  // System Diagnostics & Health-Gate Circuit Breaker State
  const [diagnosticsLoading, setDiagnosticsLoading] = useState(false);
  const [activeTestService, setActiveTestService] = useState<string | null>(null);
  const [diagnosticsResults, setDiagnosticsResults] = useState<Record<string, any>>({});
  const [diagnosticsSummary, setDiagnosticsSummary] = useState<{
    total: number;
    pass: number;
    warn: number;
    fail: number;
    overallStatus: 'pass' | 'warn' | 'fail';
    durationMs: number;
  } | null>(null);
  const [diagnosticsError, setDiagnosticsError] = useState<string | null>(null);
  const [lastDiagnosticsRun, setLastDiagnosticsRun] = useState<string | null>(null);
  const [lastDiagnosticsAdmin, setLastDiagnosticsAdmin] = useState<string | null>(null);
  const [enableHealthGate, setEnableHealthGate] = useState(false);
  const [healthGatedModules, setHealthGatedModules] = useState<Record<string, boolean>>({});

  // Sovereign Engine Gateway Live Tester State
  const [engineTestDomain, setEngineTestDomain] = useState('');
  const [engineTestTarget, setEngineTestTarget] = useState<'production' | 'current'>('production');
  const [engineTesting, setEngineTesting] = useState(false);
  const [engineTestResult, setEngineTestResult] = useState<any>(null);
  const [showEngineRawJson, setShowEngineRawJson] = useState(false);
  const [copiedEngineJson, setCopiedEngineJson] = useState(false);

  // Google Business Profile & Review Link State
  const [googleReviewUrl, setGoogleReviewUrl] = useState('');
  const [reviewDiscountPercent, setReviewDiscountPercent] = useState('10');
  const [savingReviewSettings, setSavingReviewSettings] = useState(false);
  const [saveReviewSuccess, setSaveReviewSuccess] = useState(false);

  // In-Person Hardware & Square POS Settings State
  const [squareAppId, setSquareAppId] = useState(siteConfig?.square?.appId || '');
  const [squareLocationId, setSquareLocationId] = useState(siteConfig?.square?.locationId || '');
  const [savingPosSettings, setSavingPosSettings] = useState(false);
  const [savePosSuccess, setSavePosSuccess] = useState(false);

  // Corporate Tax & Form W-9 Settings State
  const defaultTaxConfig: TaxSettings = {
    legalName: (siteConfig as any).tax?.legalName || siteConfig.legalName || '',
    businessName: (siteConfig as any).tax?.businessName || siteConfig.name || '',
    taxClassification: (siteConfig as any).tax?.taxClassification || 'individual',
    address: (siteConfig as any).tax?.address || (siteConfig.address?.street || ''),
    cityStateZip: (siteConfig as any).tax?.cityStateZip || `${siteConfig.address?.city || ''}, ${siteConfig.address?.state || ''} ${siteConfig.address?.zip || ''}`.trim(),
    ein: (siteConfig as any).tax?.ein || '',
    ssn: (siteConfig as any).tax?.ssn || '',
    signeeName: (siteConfig as any).tax?.signeeName || (siteConfig as any).tax?.legalName || '',
    signeeTitle: (siteConfig as any).tax?.signeeTitle || 'Owner / Principal',
  };

  const [taxForm, setTaxForm] = useState<TaxSettings>(defaultTaxConfig);
  const [savingTaxSettings, setSavingTaxSettings] = useState(false);
  const [saveTaxSuccess, setSaveTaxSuccess] = useState(false);
  const [downloadingSampleW9, setDownloadingSampleW9] = useState(false);

  // Real-time listener for settings/modules, settings/homepage_nav, settings/diagnostics, and settings/reviews
  useEffect(() => {
    const unsubModules = onSnapshot(doc(db, 'settings', 'modules'), (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        if (data?.ownerOnlyModules && typeof data.ownerOnlyModules === 'object') setOwnerOnlyModules(data.ownerOnlyModules);
        if (data?.hiddenModules && typeof data.hiddenModules === 'object') setHiddenModules(data.hiddenModules);
        if (Array.isArray(data?.customModules)) setCustomModules(data.customModules);
        if (Array.isArray(data?.allowedModules) && data.allowedModules.length > 0) {
          setAllowedModules(data.allowedModules);
        } else {
          // Self-heal from local license if Firestore document doesn't have allowedModules
          const licensed = getLicensedModules();
          if (licensed && licensed.length > 0) {
            setAllowedModules(licensed);
            syncLicenseToFirestore(db, null);
          }
        }
        if (data?.allowCustomModules !== undefined) {
          setAllowCustomModules(Boolean(data.allowCustomModules));
        } else {
          setAllowCustomModules(isCustomModulesAllowed());
        }
      } else {
        // Document does not exist yet: write from local license manifest
        const licensed = getLicensedModules();
        if (licensed && licensed.length > 0) {
          setAllowedModules(licensed);
          syncLicenseToFirestore(db, null);
        }
      }
    }, (err) => console.error("Error loading module settings", err));

    const unsubAppearance = onSnapshot(doc(db, 'settings', 'appearance'), (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        if (data?.accentTheme) setAdminThemeAccent(data.accentTheme);
        if (data?.headerTagline !== undefined) setAdminHeaderTagline(data.headerTagline);
        if (data?.navDensity) setAdminNavDensity(data.navDensity);
      }
    }, (err) => console.warn("Error loading appearance settings", err));

    const unsubHomepageNav = onSnapshot(doc(db, 'settings', 'homepage_nav'), (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        if (data?.visibleItems && typeof data.visibleItems === 'object') setNavVisibleItems(prev => ({ ...(prev || {}), ...data.visibleItems }));
        if (Array.isArray(data?.customItems)) setCustomNavItems(data.customItems);
      }
    }, (err) => console.error("Error loading homepage nav settings", err));

    const unsubDiagnostics = onSnapshot(doc(db, 'settings', 'diagnostics'), (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        if (data.results) setDiagnosticsResults(data.results);
        if (data.summary) setDiagnosticsSummary(data.summary);
        if (data.lastRunFormatted) {
          setLastDiagnosticsRun(data.lastRunFormatted);
        } else if (data.lastRunAt) {
          const d = data.lastRunAt?.toDate ? data.lastRunAt.toDate() : new Date(data.lastRunAt);
          setLastDiagnosticsRun(d.toLocaleString());
        }
        if (data.lastRunBy) setLastDiagnosticsAdmin(data.lastRunBy);
        if (typeof data.enableHealthGate === 'boolean') setEnableHealthGate(data.enableHealthGate);
        if (data.healthGatedModules && typeof data.healthGatedModules === 'object') {
          setHealthGatedModules(data.healthGatedModules);
        }
      }
    }, (err) => console.error("Error loading diagnostics settings", err));

    const unsubReviews = onSnapshot(doc(db, 'settings', 'reviews'), (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        if (data.googleReviewUrl) setGoogleReviewUrl(data.googleReviewUrl);
        if (data.discountPercent) setReviewDiscountPercent(String(data.discountPercent));
      }
    }, (err) => console.error("Error loading review settings", err));

    const unsubChat = onSnapshot(doc(db, 'settings', 'chat_widget'), (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        if (typeof data.enabled === 'boolean') setChatWidgetEnabled(data.enabled);
        if (Array.isArray(data.disabledPages)) setChatDisabledPages(data.disabledPages);
      }
    }, (err) => console.warn("Error loading chat widget settings", err));

    const unsubTax = onSnapshot(doc(db, 'settings', 'tax'), (snap) => {
      if (snap.exists()) {
        const data = snap.data() as TaxSettings;
        setTaxForm(prev => ({
          ...defaultTaxConfig,
          ...data
        }));
      }
    }, (err) => console.warn("Error loading tax settings", err));

    const unsubBranding = onSnapshot(doc(db, 'settings', 'branding'), (snap) => {
      if (snap.exists()) {
        const d = snap.data();
        if (d.name) setBrandingName(d.name);
        if (d.legalName) setBrandingLegalName(d.legalName);
        if (d.tagline !== undefined) setBrandingTagline(d.tagline);
        if (d.email) setBrandingEmail(d.email);
        if (d.phoneDisplay || d.phone) setBrandingPhone(d.phoneDisplay || d.phone);
        if (d.isTextable !== undefined) setBrandingIsTextable(Boolean(d.isTextable));
        if (d.smsPhone !== undefined) setBrandingSmsPhone(d.smsPhone);
        if (d.logo !== undefined) setBrandingLogo(d.logo);
        if (d.street !== undefined) setBrandingStreet(d.street);
        else if (d.address !== undefined) setBrandingStreet(d.address);
        if (d.city !== undefined) setBrandingCity(d.city);
        if (d.state !== undefined) setBrandingState(d.state);
        if (d.zip !== undefined) setBrandingZip(d.zip);
      }
    }, (err) => console.warn("Error loading branding settings", err));

    const unsubPortal = onSnapshot(doc(db, 'settings', 'portal'), (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        if (data.enableD2C !== undefined) {
          setEnableD2CInPortal(isD2CLicensed ? Boolean(data.enableD2C) : false);
        }
      }
    }, (err) => console.warn("Error loading portal settings", err));

    const unsubPos = onSnapshot(doc(db, 'settings', 'pos'), (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        if (data.squareAppId !== undefined) setSquareAppId(data.squareAppId);
        if (data.squareLocationId !== undefined) setSquareLocationId(data.squareLocationId);
      }
    }, (err) => console.warn("Error loading POS settings", err));

    return () => {
      unsubModules();
      unsubAppearance();
      unsubHomepageNav();
      unsubDiagnostics();
      unsubReviews();
      unsubChat();
      unsubTax();
      unsubBranding();
      unsubPortal();
      unsubPos();
    };
  }, []);

  const handleSaveAppearanceSettings = async () => {
    setSavingAppearance(true);
    setSaveAppearanceSuccess(false);
    try {
      await setDoc(doc(db, 'settings', 'appearance'), {
        accentTheme: adminThemeAccent,
        headerTagline: adminHeaderTagline.trim(),
        navDensity: adminNavDensity,
        updatedAt: new Date()
      }, { merge: true });
      setSaveAppearanceSuccess(true);
      setTimeout(() => setSaveAppearanceSuccess(false), 3000);
    } catch (err: any) {
      console.error("Failed to save appearance settings:", err);
      alert("Failed to save appearance settings: " + err.message);
    } finally {
      setSavingAppearance(false);
    }
  };

  const handleSaveBranding = async () => {
    setSavingBranding(true);
    setSaveBrandingSuccess(false);
    try {
      const cleanStreet = brandingStreet.trim();
      const cleanCity = brandingCity.trim();
      const cleanState = brandingState.trim();
      const cleanZip = brandingZip.trim();
      const fullAddress = cleanStreet 
        ? `${cleanStreet}${cleanCity ? `, ${cleanCity}` : ''}${cleanState ? `, ${cleanState}` : ''}${cleanZip ? ` ${cleanZip}` : ''}`.trim()
        : '';
      const googleMapsUrl = fullAddress ? `https://maps.google.com/?q=${encodeURIComponent(fullAddress)}` : '';
      const appleMapsUrl = fullAddress ? `http://maps.apple.com/?q=${encodeURIComponent(fullAddress)}` : '';

      await setDoc(doc(db, 'settings', 'branding'), {
        name: brandingName.trim(),
        legalName: brandingLegalName.trim(),
        tagline: brandingTagline.trim(),
        email: brandingEmail.trim(),
        phone: brandingPhone.trim(),
        phoneDisplay: brandingPhone.trim(),
        phoneFormatted: brandingPhone.trim(),
        isTextable: brandingIsTextable,
        smsPhone: brandingSmsPhone.trim(),
        smsPhoneFormatted: brandingSmsPhone.trim(),
        logo: brandingLogo.trim(),
        street: cleanStreet,
        city: cleanCity,
        state: cleanState,
        zip: cleanZip,
        fullAddress,
        googleMapsUrl,
        appleMapsUrl,
        updatedAt: Date.now()
      }, { merge: true });

      // Auto-sync into settings/tax so W-9 stays aligned
      try {
        await setDoc(doc(db, 'settings', 'tax'), {
          address: cleanStreet,
          cityStateZip: cleanCity ? `${cleanCity}, ${cleanState} ${cleanZip}`.trim() : '',
          businessName: brandingLegalName.trim() || brandingName.trim(),
          legalName: brandingLegalName.trim(),
          updatedAt: new Date()
        }, { merge: true });
      } catch (taxSyncErr) {
        // Soft fail
      }

      setSaveBrandingSuccess(true);
      setTimeout(() => setSaveBrandingSuccess(false), 3500);
    } catch (err: any) {
      alert('Error saving branding settings: ' + err.message);
    } finally {
      setSavingBranding(false);
    }
  };

  const handleSaveTaxSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingTaxSettings(true);
    setSaveTaxSuccess(false);
    try {
      await setDoc(doc(db, 'settings', 'tax'), {
        ...taxForm,
        updatedAt: new Date()
      }, { merge: true });
      setSaveTaxSuccess(true);
      setTimeout(() => setSaveTaxSuccess(false), 3000);
    } catch (err: any) {
      console.error("Failed to save tax settings:", err);
      alert("Failed to save tax settings: " + err.message);
    } finally {
      setSavingTaxSettings(false);
    }
  };

  const handleDownloadSampleW9 = async () => {
    setDownloadingSampleW9(true);
    try {
      await downloadW9Pdf(taxForm, `${(taxForm.businessName || taxForm.legalName || 'Vendor').replace(/[^a-zA-Z0-9]/g, '_')}_Form_W9.pdf`);
    } catch (err: any) {
      console.error("Failed to generate sample W-9:", err);
      alert("Failed to generate sample W-9: " + err.message);
    } finally {
      setDownloadingSampleW9(false);
    }
  };

  const handleSaveChatWidgetSettings = async () => {
    setSavingChatSettings(true);
    setSaveChatSuccess(false);
    try {
      await setDoc(doc(db, 'settings', 'chat_widget'), {
        enabled: chatWidgetEnabled,
        disabledPages: chatDisabledPages,
        updatedAt: new Date()
      }, { merge: true });
      setSaveChatSuccess(true);
      setTimeout(() => setSaveChatSuccess(false), 3000);
    } catch (err: any) {
      console.error("Failed to save chat widget settings:", err);
      alert("Failed to save chat widget settings: " + err.message);
    } finally {
      setSavingChatSettings(false);
    }
  };

  const handleSavePortalSettings = async () => {
    setSavingPortalSettings(true);
    setSavePortalSuccess(false);
    try {
      await setDoc(doc(db, 'settings', 'portal'), {
        enableD2C: isD2CLicensed ? enableD2CInPortal : false,
        updatedAt: new Date().toISOString(),
        updatedBy: adminEmail || 'admin'
      }, { merge: true });
      setSavePortalSuccess(true);
      setTimeout(() => setSavePortalSuccess(false), 3000);
    } catch (err: any) {
      console.error("Failed to save portal settings:", err);
      alert("Failed to save portal settings: " + (err.message || err));
    } finally {
      setSavingPortalSettings(false);
    }
  };

  const toggleChatPage = (path: string) => {
    setChatDisabledPages(prev =>
      prev.includes(path) ? prev.filter(p => p !== path) : [...prev, path]
    );
  };

  const handleAddCustomChatRoute = (e: React.FormEvent) => {
    e.preventDefault();
    const route = customChatRoute.trim();
    if (!route) return;
    const cleanRoute = route.startsWith('/') ? route : `/${route}`;
    if (!chatDisabledPages.includes(cleanRoute)) {
      setChatDisabledPages(prev => [...prev, cleanRoute]);
    }
    setCustomChatRoute('');
  };

  const handleSaveModuleSettings = async () => {
    setSavingModules(true);
    setSaveModulesSuccess(false);
    try {
      await setDoc(doc(db, 'settings', 'modules'), {
        ownerOnlyModules,
        hiddenModules,
        customModules,
        updatedAt: new Date()
      }, { merge: true });
      setSaveModulesSuccess(true);
      setTimeout(() => setSaveModulesSuccess(false), 3000);
    } catch (err: any) {
      console.error("Failed to save module settings:", err);
      alert("Failed to save module settings: " + err.message);
    } finally {
      setSavingModules(false);
    }
  };

  const handleAddCustomModule = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = newModuleId.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '_');
    if (!id || !newModuleLabel.trim()) {
      alert("Please provide both a Module ID and Module Name.");
      return;
    }
    if (getSystemModules().some(m => m.id === id) || customModules.some(m => m.id === id)) {
      alert("A module with this ID already exists.");
      return;
    }

    const updated = [...customModules, {
      id,
      label: newModuleLabel.trim(),
      desc: newModuleDesc.trim() || 'Custom Client Module'
    }];
    setCustomModules(updated);
    setNewModuleId('');
    setNewModuleLabel('');
    setNewModuleDesc('');
    setShowAddModuleModal(false);

    try {
      await setDoc(doc(db, 'settings', 'modules'), {
        customModules: updated,
        updatedAt: new Date()
      }, { merge: true });
    } catch (err: any) {
      console.error("Error saving custom module:", err);
    }
  };

  const handleDeleteCustomModule = async (id: string) => {
    if (window.confirm("Remove this custom module?")) {
      const updated = customModules.filter(m => m.id !== id);
      setCustomModules(updated);
      try {
        await setDoc(doc(db, 'settings', 'modules'), {
          customModules: updated,
          updatedAt: new Date()
        }, { merge: true });
      } catch (err: any) {
        console.error("Error removing custom module:", err);
      }
    }
  };

  const handleSaveHomepageNav = async () => {
    setSavingNav(true);
    setSaveNavSuccess(false);
    try {
      await setDoc(doc(db, 'settings', 'homepage_nav'), {
        visibleItems: navVisibleItems,
        customItems: customNavItems,
        updatedAt: new Date()
      }, { merge: true });
      setSaveNavSuccess(true);
      setTimeout(() => setSaveNavSuccess(false), 3000);
    } catch (err: any) {
      console.error("Failed to save homepage nav settings:", err);
      alert("Failed to save homepage nav settings: " + err.message);
    } finally {
      setSavingNav(false);
    }
  };

  const handleAddCustomNavLink = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = newNavId.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '_');
    if (!id || !newNavLabel.trim() || !newNavPath.trim()) {
      alert("Please provide an ID, Label, and Destination Path/URL.");
      return;
    }
    if (getBaseNavItems().some(n => n.id === id) || customNavItems.some(n => n.id === id)) {
      alert("A navigation link with this ID already exists.");
      return;
    }

    const updated = [...customNavItems, {
      id,
      label: newNavLabel.trim(),
      path: newNavPath.trim(),
      desc: newNavDesc.trim() || 'Custom Navigation Page'
    }];
    setCustomNavItems(updated);
    setNavVisibleItems(prev => ({ ...prev, [id]: true }));
    setNewNavId('');
    setNewNavLabel('');
    setNewNavPath('');
    setNewNavDesc('');
    setShowAddNavModal(false);

    try {
      await setDoc(doc(db, 'settings', 'homepage_nav'), {
        customItems: updated,
        visibleItems: { ...navVisibleItems, [id]: true },
        updatedAt: new Date()
      }, { merge: true });
    } catch (err: any) {
      console.error("Error saving custom nav link:", err);
    }
  };

  const handleDeleteCustomNavLink = async (id: string) => {
    if (window.confirm("Remove this custom navigation link?")) {
      const updated = customNavItems.filter(n => n.id !== id);
      setCustomNavItems(updated);
      try {
        await setDoc(doc(db, 'settings', 'homepage_nav'), {
          customItems: updated,
          updatedAt: new Date()
        }, { merge: true });
      } catch (err: any) {
        console.error("Error removing custom nav item:", err);
      }
    }
  };

  const handleTestEngineGateway = async (quickPing: boolean = false) => {
    setEngineTesting(true);
    setEngineTestResult(null);
    const t0 = performance.now();
    try {
      const baseUrl = engineTestTarget === 'production' ? 'https://www.seventy1.net' : window.location.origin;
      const cleanParam = engineTestDomain.trim();
      let queryParam = '';
      if (!quickPing && cleanParam) {
        if (cleanParam.includes('/') && !cleanParam.includes('.')) {
          queryParam = `&repo=${encodeURIComponent(cleanParam)}`;
        } else {
          queryParam = `&domain=${encodeURIComponent(cleanParam)}`;
        }
      }
      const targetUrl = `${baseUrl}/api/router?path=engine-update${queryParam}`;

      const res = await fetch(targetUrl, {
        method: 'GET',
        headers: { 'Accept': 'application/json' }
      });
      const latencyMs = Math.round(performance.now() - t0);
      const json = await res.json().catch(() => null);

      setEngineTestResult({
        url: targetUrl,
        status: res.status,
        statusText: res.statusText,
        ok: res.ok,
        latencyMs,
        data: json,
        timestamp: new Date().toLocaleTimeString()
      });
    } catch (err: any) {
      const latencyMs = Math.round(performance.now() - t0);
      setEngineTestResult({
        url: engineTestTarget === 'production' ? 'https://www.seventy1.net/api/router?path=engine-update' : '/api/router?path=engine-update',
        status: 0,
        statusText: 'Network / CORS Error',
        ok: false,
        latencyMs,
        error: err.message || 'Failed to connect to gateway',
        timestamp: new Date().toLocaleTimeString()
      });
    } finally {
      setEngineTesting(false);
    }
  };

  const runDiagnostics = async (service: string = 'all') => {
    setDiagnosticsLoading(true);
    setActiveTestService(service);
    setDiagnosticsError(null);
    try {
      const token = await auth.currentUser?.getIdToken();
      const effectiveAllowed = allowedModules || getLicensedModules();
      const allowedParam = effectiveAllowed && Array.isArray(effectiveAllowed) && effectiveAllowed.length > 0
        ? `&allowedModules=${effectiveAllowed.join(',')}`
        : '';
      const res = await fetch(`/api/system-diagnostics?service=${service}${allowedParam}`, {
        method: 'GET',
        headers: {
          'Authorization': token ? `Bearer ${token}` : ''
        }
      });
      if (!res.ok) {
        const errorText = await res.text().catch(() => '');
        let errJson: any = null;
        try { errJson = JSON.parse(errorText); } catch {}
        throw new Error(errJson?.error || errJson?.details || (errorText.length > 200 ? `Server returned HTTP ${res.status}` : errorText) || `Server error (${res.status})`);
      }
      const data = await res.json();

      const freshServices = data.services || data.results || {};
      const newResults = service === 'all'
        ? freshServices
        : {
            ...diagnosticsResults,
            [service]: {
              ...freshServices[service],
              ...(freshServices[service]?.status === 'pass' ? { fixGuidance: '', linkUrl: '', linkText: '' } : {})
            }
          };

      // Strictly recalculate overall summary
      const allList = Object.values(newResults) as any[];
      const passCount = allList.filter((r: any) => r.status === 'pass').length;
      const warnCount = allList.filter((r: any) => r.status === 'warn').length;
      const failCount = allList.filter((r: any) => r.status === 'fail').length;
      const disabledCount = allList.filter((r: any) => r.status === 'disabled').length;
      const overallStatus = failCount > 0 ? 'fail' : (warnCount > 0 ? 'warn' : 'pass');

      const updatedSummary = {
        total: allList.length,
        pass: passCount,
        warn: warnCount,
        fail: failCount,
        disabled: disabledCount,
        overallStatus,
        durationMs: data.summary?.durationMs || 0
      };

      setDiagnosticsResults(newResults);
      setDiagnosticsSummary(updatedSummary);
      const nowFormatted = new Date().toLocaleString();
      setLastDiagnosticsRun(nowFormatted);
      setLastDiagnosticsAdmin(adminEmail || 'admin');

      // Calculate health-gated modules if circuit breaker is enabled
      const newGatedModules: Record<string, boolean> = {};
      const depMap: Record<string, string[]> = data.dependentModules || SERVICE_DEPENDENT_MODULES;

      // Logical Payment Gateway Parity:
      // Stripe and Square both handle payments. If at least ONE payment provider is operational (not failed),
      // payment modules (pos, invoices, subscriptions, store, media) must NOT be gated!
      const stripeStatus = newResults.stripe?.status;
      const squareStatus = newResults.square?.status;
      const hasActivePaymentGateway = stripeStatus === 'pass' || squareStatus === 'pass';
      const paymentModules = ['pos', 'invoices', 'subscriptions', 'store', 'media'];

      if (enableHealthGate) {
        Object.entries(newResults).forEach(([svcKey, svcRes]: [string, any]) => {
          if (svcRes.status === 'fail') {
            const affected = depMap[svcKey] || [];
            affected.forEach(modId => {
              // If it's a payment module and either Stripe or Square is active, do not gate it
              if (paymentModules.includes(modId) && hasActivePaymentGateway) {
                return;
              }
              newGatedModules[modId] = true;
            });
          }
        });
        setHealthGatedModules(newGatedModules);
      }

      // Persist permanently to Firestore without merge: true to avoid retaining stale error fields from prior runs
      // Strictly sanitize object to guarantee zero undefined values are passed to Firestore setDoc
      const cleanResults = JSON.parse(JSON.stringify(newResults, (k, v) => (v === undefined ? null : v)));
      await setDoc(doc(db, 'settings', 'diagnostics'), {
        results: cleanResults,
        summary: updatedSummary,
        lastRunAt: new Date(),
        lastRunFormatted: nowFormatted,
        lastRunBy: adminEmail || 'Admin',
        overallStatus,
        enableHealthGate,
        healthGatedModules: enableHealthGate ? newGatedModules : healthGatedModules,
        updatedAt: new Date()
      });

    } catch (err: any) {
      console.error("Diagnostics error:", err);
      setDiagnosticsError(err.message || 'Error executing diagnostics');
    } finally {
      setDiagnosticsLoading(false);
      setActiveTestService(null);
    }
  };

  const handleToggleHealthGate = async () => {
    const next = !enableHealthGate;
    setEnableHealthGate(next);

    const newGated: Record<string, boolean> = {};
    if (next && diagnosticsResults) {
      const depMap: Record<string, string[]> = {
        firebase: ['crm', 'orders', 'pos', 'invoices', 'inventory', 'bookings', 'events', 'forms'],
        stripe: ['pos', 'invoices', 'subscriptions', 'store', 'media'],
        shippo: ['deliveries', 'fulfillment'],
        google_maps: ['deliveries', 'reviews'],
        google_calendar: ['bookings'],
        smtp: ['email_blasts'],
        android_sms: ['sms_blasts'],
        apple_sms: ['sms_blasts'],
        sms: ['sms_blasts'],
        gemini: ['chats', 'ai_art'],
        square: ['pos'],
        social: ['blog']
      };

      const stripeStatus = diagnosticsResults.stripe?.status;
      const squareStatus = diagnosticsResults.square?.status;
      const hasActivePaymentGateway = stripeStatus === 'pass' || squareStatus === 'pass';
      const paymentModules = ['pos', 'invoices', 'subscriptions', 'store', 'media'];

      Object.entries(diagnosticsResults).forEach(([svcKey, svcRes]: [string, any]) => {
        if (svcRes?.status === 'fail') {
          const affected = depMap[svcKey] || [];
          affected.forEach(modId => {
            if (paymentModules.includes(modId) && hasActivePaymentGateway) {
              return;
            }
            newGated[modId] = true;
          });
        }
      });
    }
    setHealthGatedModules(newGated);

    try {
      await setDoc(doc(db, 'settings', 'diagnostics'), {
        enableHealthGate: next,
        healthGatedModules: newGated,
        updatedAt: new Date()
      }, { merge: true });
    } catch (err: any) {
      console.error("Failed to update health gate setting:", err);
    }
  };

  const handleBypassHealthGate = async (modId: string) => {
    const updated = { ...healthGatedModules };
    delete updated[modId];
    setHealthGatedModules(updated);
    try {
      await setDoc(doc(db, 'settings', 'diagnostics'), {
        healthGatedModules: updated,
        updatedAt: new Date()
      }, { merge: true });
    } catch (err: any) {
      console.error("Failed to bypass health gate:", err);
    }
  };

  const handleSaveReviewSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingReviewSettings(true);
    setSaveReviewSuccess(false);
    try {
      const validation = validateGoogleReviewUrl(googleReviewUrl);
      let targetUrl = googleReviewUrl.trim();
      if (validation.placeId && !targetUrl.startsWith('http')) {
        targetUrl = `https://search.google.com/local/writereview?placeid=${validation.placeId}`;
      }

      await setDoc(doc(db, 'settings', 'reviews'), {
        googleReviewUrl: targetUrl,
        discountPercent: parseInt(reviewDiscountPercent) || 10,
        isValidated: validation.isValid,
        placeId: validation.placeId || null,
        updatedAt: new Date()
      }, { merge: true });

      setGoogleReviewUrl(targetUrl);
      setSaveReviewSuccess(true);
      setTimeout(() => setSaveReviewSuccess(false), 3000);
    } catch (err: any) {
      alert("Failed to save review settings: " + err.message);
    } finally {
      setSavingReviewSettings(false);
    }
  };

  const handleSavePosSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPosSettings(true);
    setSavePosSuccess(false);
    try {
      await setDoc(doc(db, 'settings', 'pos'), {
        squareAppId: squareAppId.trim(),
        squareLocationId: squareLocationId.trim(),
        updatedAt: new Date()
      }, { merge: true });

      setSavePosSuccess(true);
      setTimeout(() => setSavePosSuccess(false), 3000);
    } catch (err: any) {
      alert("Failed to save POS settings: " + err.message);
    } finally {
      setSavingPosSettings(false);
    }
  };

  const [profileNameInput, setProfileNameInput] = useState(adminName);
  const [roles, setRoles] = useState<CustomRole[]>([]);
  
  // New Member State
  const [newMemberEmail, setNewMemberEmail] = useState('');
  const [newMemberRole, setNewMemberRole] = useState('owner');
  
  // New Role State
  const [isCreatingRole, setIsCreatingRole] = useState(false);
  const [editingRole, setEditingRole] = useState<CustomRole | null>(null);

  // Delivery & Shipping Settings State
  const [deliverySettings, setDeliverySettings] = useState({
    enabled: false,
    maxMiles: 15,
    fee: 5.00,
    shippingFee: 5.00
  });

  // Loyalty & Rewards Program State
  const [loyaltySettings, setLoyaltySettings] = useState<LoyaltySettings>({
    enabled: true,
    pointsPerDollar: 1,
    cashEarnsPoints: true,
    onlineEarnsPoints: true,
    minimumSpend: 0,
    redemptionRate: 0.01
  });
  const [savingLoyalty, setSavingLoyalty] = useState(false);
  const [saveLoyaltySuccess, setSaveLoyaltySuccess] = useState(false);

  // Business Hours State
  const defaultHours = { isOpen: true, open: '09:00', close: '17:00' };
  const [availability, setAvailability] = useState({
    sunday: { ...defaultHours, isOpen: false },
    monday: { ...defaultHours },
    tuesday: { ...defaultHours },
    wednesday: { ...defaultHours },
    thursday: { ...defaultHours },
    friday: { ...defaultHours },
    saturday: { ...defaultHours, isOpen: false },
    bookingDuration: 60,
    googleCalendarId: '',
    googleCalendarAppointmentUrl: ''
  });

  const [testingCalendar, setTestingCalendar] = useState(false);
  const [testCalendarResult, setTestCalendarResult] = useState<{ success: boolean; message: string; busySlots?: any[] } | null>(null);
  const [copiedServiceAccount, setCopiedServiceAccount] = useState(false);

  const handleTestCalendarSync = async () => {
    setTestingCalendar(true);
    setTestCalendarResult(null);
    try {
      const todayStr = new Date().toISOString().split('T')[0];
      const res = await fetch(`/api/calendar/freebusy?date=${todayStr}`);
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to query calendar');
      }
      const count = data.busy?.length || 0;
      setTestCalendarResult({
        success: true,
        message: `Sync active! Found ${count} busy slot(s) for today (${todayStr}).`,
        busySlots: data.busy || []
      });
    } catch (err: any) {
      setTestCalendarResult({
        success: false,
        message: err.message || 'Error connecting to Google Calendar API.'
      });
    } finally {
      setTestingCalendar(false);
    }
  };

  const canManage = (permKey: keyof CustomRole['permissions']) => {
    if (adminRole === 'owner') return true;
    if (typeof adminRole === 'object' && adminRole?.permissions) {
      return adminRole.permissions[permKey] === true;
    }
    return false;
  };

  // Notification Settings State
  const [notificationSettings, setNotificationSettings] = useState({
    bookingsAudio: true,
    bookingsChat: true,
    bookingsSms: false,
    formsAudio: true,
    formsChat: true,
    formsSms: false,
    ordersAudio: true,
    ordersChat: true,
    ordersSms: false,
    salesAudio: true,
    salesChat: true,
    salesSms: false,
    customersAudio: true,
    customersChat: true,
    customersSms: false,
    contactsAudio: true,
    contactsChat: true,
    contactsSms: false,
    ticketsAudio: true,
    ticketsChat: true,
    ticketsSms: false,
    dispatchAudio: true,
    dispatchChat: true,
    dispatchSms: false,
    subscriptionsAudio: true,
    subscriptionsChat: true,
    subscriptionsSms: false,
    chatsAudio: true,
    chatsChat: true,
    chatsSms: false,
    aiAudio: true,
    aiChat: true,
    aiSms: false,
    emailsAudio: true,
    emailsChat: true,
    emailsSms: false,
    mobileGatewayProvider: 'android',
    smsGatewayUser: '',
    smsGatewayPass: '',
    smsGatewayUrl: 'https://api.sms-gate.app/3rdparty/v1/message',
    applePushcutUrl: '',
    appleShortcutName: 'BCOS Intake Dispatcher',
    appleSecret: '',
    adminPhone: '',
    smsWelcomeTemplate: 'Thank you for opting in to SMS updates! Reply with any questions, you can reach me directly here.'
  });

  const [devicePermission, setDevicePermission] = useState<string>(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      return Notification.permission;
    }
    return 'default';
  });
  const [activatingDevice, setActivatingDevice] = useState(false);
  const [testingChimeStatus, setTestingChimeStatus] = useState<string | null>(null);

  const handleEnableDevicePush = async () => {
    setActivatingDevice(true);
    try {
      const res = await enableDeviceNotifications();
      setDevicePermission(res);
      setTestingChimeStatus(res === 'granted' ? 'Device Push & Audio Enabled!' : `Permission: ${res}`);
    } catch (err: any) {
      setTestingChimeStatus(`Error: ${err?.message || 'Failed to enable'}`);
    } finally {
      setActivatingDevice(false);
    }
  };

  const handleTestDeviceChime = async () => {
    playChime();
    await sendPwaNotification("Intake Notification Test", {
      body: "Real-time audio chime and device push alerts are active!"
    });
    setTestingChimeStatus("Chime played & test push dispatched!");
    setTimeout(() => setTestingChimeStatus(null), 4000);
  };

  const handlePurgeDeviceNotifications = async () => {
    try {
      const count = await clearAllPwaNotifications();
      setTestingChimeStatus(count > 0 ? `Cleared ${count} stale notification(s) from phone tray!` : "Notification tray is completely clean.");
      setTimeout(() => setTestingChimeStatus(null), 4000);
    } catch (e: any) {
      setTestingChimeStatus("Failed to purge notifications: " + (e?.message || 'Unknown error'));
      setTimeout(() => setTestingChimeStatus(null), 4000);
    }
  };

  const [testingSms, setTestingSms] = useState(false);
  const [testSmsStatus, setTestSmsStatus] = useState<{ success?: boolean; message?: string } | null>(null);

  const handleTestSms = async () => {
    if (!notificationSettings.adminPhone?.trim()) {
      setTestSmsStatus({ success: false, message: 'Please enter an Admin Phone Number first.' });
      return;
    }
    setTestingSms(true);
    setTestSmsStatus(null);
    try {
      let currentUser = auth.currentUser;
      if (!currentUser) {
        // Wait up to 2 seconds for auth state to resolve if page was recently opened
        await new Promise<void>((resolve) => {
          const unsubscribe = auth.onAuthStateChanged((u) => {
            unsubscribe();
            currentUser = u;
            resolve();
          });
          setTimeout(() => resolve(), 2000);
        });
      }

      if (!currentUser) {
        throw new Error('Your admin session is expired or not detected. Please refresh or re-login.');
      }

      const token = await currentUser.getIdToken(true); // Force token refresh
      if (!token) {
        throw new Error('Could not obtain an admin authentication token. Please re-login.');
      }

      const res = await fetch('/api/send-sms', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          phone: notificationSettings.adminPhone.trim(),
          message: `Test alert from ${siteConfig.name} System: SMS Gateway is working and connected!`
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        const detailMsg = data.details ? `: ${data.details}` : '';
        throw new Error(`${data.error || 'Failed to send test SMS'}${detailMsg}`);
      }
      setTestSmsStatus({ success: true, message: `Test SMS sent successfully to ${data.formattedPhone || notificationSettings.adminPhone}!` });
    } catch (err: any) {
      setTestSmsStatus({ success: false, message: err.message || 'Failed to connect to SMS Gateway.' });
    } finally {
      setTestingSms(false);
    }
  };

  const [testingApple, setTestingApple] = useState(false);
  const [testAppleStatus, setTestAppleStatus] = useState<{ success?: boolean; message?: string } | null>(null);

  const handleTestAppleGateway = async () => {
    if (!notificationSettings.applePushcutUrl?.trim()) {
      setTestAppleStatus({ success: false, message: 'Please enter a Pushcut Webhook URL or iOS Shortcut URL first.' });
      return;
    }
    setTestingApple(true);
    setTestAppleStatus(null);
    try {
      const res = await fetch('/api/router?path=apple-webhook', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(notificationSettings.appleSecret ? { 'X-Apple-Secret': notificationSettings.appleSecret } : {})
        },
        body: JSON.stringify({
          action: 'dispatch',
          title: `Test Alert from ${brandingName || 'Business Core OS'}`,
          message: 'Apple Gateway connection confirmed! Your iPhone / iOS Shortcut received this test webhook.',
          phone: notificationSettings.adminPhone || ''
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to ping Apple Gateway webhook.');
      }
      setTestAppleStatus({ success: true, message: 'Test dispatched to Pushcut / iOS Shortcuts!' });
    } catch (err: any) {
      setTestAppleStatus({ success: false, message: err.message || 'Failed to connect to Apple Gateway.' });
    } finally {
      setTestingApple(false);
    }
  };

  useEffect(() => {
    setProfileNameInput(adminName);
  }, [adminName]);

  // Fetch Delivery & Availability Settings
  useEffect(() => {
    if (adminRole === 'owner') {
      const unsubDelivery = onSnapshot(doc(db, 'settings', 'delivery'), (docSnap) => {
        if (docSnap.exists()) {
          setDeliverySettings(docSnap.data() as any);
        }
      }, (err) => console.warn('Delivery settings listener notice:', err.message));
      const unsubAvailability = onSnapshot(doc(db, 'settings', 'availability'), (docSnap) => {
        if (docSnap.exists()) {
          setAvailability(docSnap.data() as any);
        }
      }, (err) => console.warn('Availability settings listener notice:', err.message));
      const unsubNotifications = onSnapshot(doc(db, 'settings', 'notifications'), (docSnap) => {
        if (docSnap.exists()) {
          setNotificationSettings(prev => ({...prev, ...docSnap.data()}));
        }
      }, (err) => console.warn('Notification settings listener notice:', err.message));
      const unsubLoyalty = onSnapshot(doc(db, 'settings', 'loyalty'), (docSnap) => {
        if (docSnap.exists()) {
          setLoyaltySettings(prev => ({ ...prev, ...docSnap.data() }));
        }
      }, (err) => console.warn('Loyalty settings listener notice:', err.message));
      return () => {
        unsubDelivery();
        unsubAvailability();
        unsubNotifications();
        unsubLoyalty();
      };
    }
  }, [adminRole]);

  // Fetch Roles
  useEffect(() => {
    if (adminRole === 'owner') {
      const q = query(collection(db, 'roles'));
      const unsub = onSnapshot(q, (snapshot) => {
        const rolesData: CustomRole[] = [];
        snapshot.forEach(doc => rolesData.push({ id: doc.id, ...doc.data() } as CustomRole));
        setRoles(rolesData);
      });
      return () => unsub();
    }
  }, [adminRole]);

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profileNameInput.trim()) return;
    try {
      await setDoc(doc(db, 'admins', adminEmail), {
        displayName: profileNameInput.trim()
      }, { merge: true });
      setAdminName(profileNameInput.trim());
      alert("Profile updated successfully!");
    } catch (err) {
      console.error("Error updating profile", err);
    }
  };

  const handleAddTeamMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMemberEmail.trim()) return;
    
    const email = newMemberEmail.trim().toLowerCase();
    const tempPassword = Math.random().toString(36).slice(-8) + "1@X";
    let isExistingUser = false;
    
    try {
      const { initializeApp } = await import('firebase/app');
      const { getAuth, createUserWithEmailAndPassword } = await import('firebase/auth');
      const { siteConfig } = await import('../../siteConfig');
      const firebaseConfig = siteConfig.firebase;
      
      const secondaryApp = initializeApp(firebaseConfig, "Secondary" + Date.now());
      const secondaryAuth = getAuth(secondaryApp);
      
      try {
        await createUserWithEmailAndPassword(secondaryAuth, email, tempPassword);
        // Resolve role name for the email
        const roleName = newMemberRole === 'owner' ? 'Owner' : roles.find(r => r.id === newMemberRole)?.name || 'Staff Member';

        // Only send invite email if they are a completely new user
        const token = await auth.currentUser?.getIdToken();
        await fetch('/api/invite-staff', {
          method: 'POST',
          headers: { 
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}` 
          },
          body: JSON.stringify({ email, password: tempPassword, role: roleName })
        });
      } catch (authErr: any) {
        if (authErr.code === 'auth/email-already-in-use') {
          // User already exists (e.g. they are a customer). We can still promote them to admin!
          isExistingUser = true;
        } else {
          throw authErr;
        }
      }
      
      await secondaryAuth.signOut();

      // Check if they exist in pos_customers to grab their name
      const customerDoc = await getDoc(doc(db, 'pos_customers', email));
      let displayName = 'New Member';
      if (customerDoc.exists()) {
        const data = customerDoc.data();
        displayName = `${data.firstName || ''} ${data.lastName || ''}`.trim() || 'Team Member';
      }

      await setDoc(doc(db, 'admins', email), {
        email: email,
        role: newMemberRole,
        displayName: displayName,
        status: 'offline',
        requiresPasswordChange: !isExistingUser, // Only require password change if we generated one
        lastActive: new Date()
      });
      
      setNewMemberEmail('');
      if (isExistingUser) {
        alert("Success! This person already had an account, so they have been promoted to a team member and can log in with their existing password.");
      } else {
        alert("Team member invited successfully! They have been sent an email with their temporary password.");
      }
    } catch (err: any) {
      alert("Failed to add member: " + err.message);
    }
  };

  const handleRemoveTeamMember = async (email: string) => {
    if (email === adminEmail) {
      alert("You cannot remove yourself!");
      return;
    }

    // Security Check: Only an owner can remove an owner account
    const targetMemberDoc = await getDoc(doc(db, 'admins', email));
    if (targetMemberDoc.exists() && targetMemberDoc.data()?.role === 'owner' && adminRole !== 'owner') {
      alert("Only an Owner can remove another Owner account!");
      return;
    }

    if (window.confirm(`Are you sure you want to remove ${email} from the team?`)) {
      try {
        await deleteDoc(doc(db, 'admins', email));
        alert("Member removed from team!");
      } catch (err) {
        console.error("Error removing member", err);
      }
    }
  };

  const handleUpdateWage = async (email: string, wage: number) => {
    try {
      await setDoc(doc(db, 'admins', email), { hourlyWage: wage }, { merge: true });
      alert("Wage updated successfully!");
    } catch (err) {
      console.error(err);
      alert("Failed to update wage.");
    }
  };

  const handleSaveRole = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRole) return;
    
    if (editingRole.name.toLowerCase().trim() === 'owner') {
      alert("You cannot create a role named 'Owner'. The Owner role is built into the system.");
      return;
    }
    
    try {
      const roleRef = doc(collection(db, 'roles'));
      const id = editingRole.id || roleRef.id;
      await setDoc(doc(db, 'roles', id), {
        name: editingRole.name,
        permissions: editingRole.permissions
      });
      setIsCreatingRole(false);
      setEditingRole(null);
      alert("Role saved successfully!");
    } catch (err) {
      console.error(err);
      alert("Failed to save role.");
    }
  };

  const handleUpdateDeliverySettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await setDoc(doc(db, 'settings', 'delivery'), deliverySettings, { merge: true });
      alert("Delivery settings updated successfully!");
    } catch (err: any) {
      alert("Failed to update delivery settings: " + err.message);
    }
  };

  const handleUpdateLoyaltySettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingLoyalty(true);
    try {
      await loyaltyService.saveSettings(loyaltySettings);
      setSaveLoyaltySuccess(true);
      setTimeout(() => setSaveLoyaltySuccess(false), 3000);
    } catch (err: any) {
      console.error("Failed to save loyalty settings:", err);
      alert("Failed to save loyalty settings: " + (err.message || 'Unknown error'));
    } finally {
      setSavingLoyalty(false);
    }
  };

  const handleUpdateAvailability = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      let calId = (availability.googleCalendarId || '').trim();
      let apptUrl = (availability.googleCalendarAppointmentUrl || '').trim();
      if (calId.startsWith('http://') || calId.startsWith('https://')) {
        if (!apptUrl) apptUrl = calId;
        calId = 'admin@seventy1.net';
      }
      const dataToSave = {
        ...availability,
        googleCalendarId: calId,
        googleCalendarAppointmentUrl: apptUrl
      };
      await setDoc(doc(db, 'settings', 'availability'), dataToSave, { merge: true });
      setAvailability(dataToSave as any);
      alert("Business hours and calendar settings updated successfully!");
    } catch (err: any) {
      console.error("Failed to update business hours:", err);
      alert("Failed to update business hours: " + err.message);
    }
  };

  const handleSaveNotifications = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await setDoc(doc(db, 'settings', 'notifications'), notificationSettings, { merge: true });
      alert("Notification settings updated successfully!");
    } catch (err: any) {
      console.error("Failed to update notification settings:", err);
      alert("Failed to update notification settings: " + err.message);
    }
  };

  const handleDeleteRole = async (id: string) => {
    if (id === 'owner' || id.toLowerCase() === 'owner') {
      alert("The Owner role is a built-in system role and cannot be deleted!");
      return;
    }
    if (window.confirm("Are you sure you want to delete this custom role? Any staff with this role will lose access!")) {
      await deleteDoc(doc(db, 'roles', id));
    }
  };

  return (
    <div className="flex-1 w-full h-full min-h-0 overflow-y-auto overscroll-contain bg-surface-950 p-6 md:p-12 pb-28 md:pb-12 custom-scrollbar">
      <div className="max-w-4xl mx-auto space-y-12">
        {/* Decoupled Sovereign Visual Component: SettingsHeaderView (protected from upstream overwrites) */}
        <SettingsHeaderView
          onExpandAll={() => setAllSectionsRetracted(false)}
          onCollapseAll={() => setAllSectionsRetracted(true)}
        />

        <section>
          <div className="flex items-center justify-between gap-4 mb-6">
            <div className="flex items-center gap-3 cursor-pointer select-none flex-1 min-w-0" onClick={() => toggleSection('profile')}>
              <div className="w-12 h-12 rounded-xl bg-primary-500/10 flex items-center justify-center border border-primary-500/20 shrink-0">
                <User className="w-6 h-6 text-primary-500" />
              </div>
              <div>
                <h2 className="text-2xl font-bold text-surface-100">Profile Settings</h2>
                <p className="text-surface-400 text-xs sm:text-sm">Manage your personal account details.</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => toggleSection('profile')}
              className="p-2 text-surface-400 hover:text-surface-200 hover:bg-surface-800 rounded-xl transition-colors border border-surface-800 cursor-pointer"
              title={isSectionRetracted('profile') ? "Expand section" : "Collapse section"}
            >
              <ChevronDown className={`w-5 h-5 transition-transform duration-200 ${isSectionRetracted('profile') ? '' : 'rotate-180'}`} />
            </button>
          </div>

          {!isSectionRetracted('profile') && (
            <div className="bg-surface-900 border border-surface-800 rounded-2xl p-6 shadow-xl">
              <form onSubmit={handleUpdateProfile} className="space-y-4 max-w-md">
                <div>
                  <label className="block text-sm font-medium text-surface-400 mb-1">Display Name</label>
                  <input 
                    type="text" 
                    value={profileNameInput}
                    onChange={(e) => setProfileNameInput(e.target.value)}
                    className="w-full bg-surface-950 border border-surface-800 rounded-lg px-4 py-2 text-surface-100 focus:outline-none focus:border-primary-500 transition-colors"
                  />
                </div>
                <button type="submit" className="bg-primary-500 hover:bg-primary-400 text-surface-900 font-medium px-6 py-2 rounded-lg transition-colors shadow-lg shadow-primary-500/20 cursor-pointer">
                  Update Profile
                </button>
              </form>
            </div>
          )}
        </section>



        {/* Corporate Tax & Form W-9 Settings */}
        {canManage('canManageRoles') && (
          <section>
            <div className="flex items-center justify-between gap-4 mb-6">
              <div className="flex items-center gap-3 cursor-pointer select-none flex-1 min-w-0" onClick={() => toggleSection('tax')}>
                <div className="w-12 h-12 rounded-xl bg-sky-500/10 flex items-center justify-center border border-sky-500/20 text-sky-400 shrink-0">
                  <FileText className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="text-2xl font-bold text-surface-100">Tax & Form W-9 Settings</h2>
                  <p className="text-surface-400 text-xs sm:text-sm">
                    Configure legal business and taxpayer details used to generate certified PDF Form W-9s.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => toggleSection('tax')}
                className="p-2 text-surface-400 hover:text-surface-200 hover:bg-surface-800 rounded-xl transition-colors border border-surface-800 cursor-pointer"
                title={isSectionRetracted('tax') ? "Expand section" : "Collapse section"}
              >
                <ChevronDown className={`w-5 h-5 transition-transform duration-200 ${isSectionRetracted('tax') ? '' : 'rotate-180'}`} />
              </button>
            </div>

            {!isSectionRetracted('tax') && (

            <div className="bg-surface-900 border border-surface-800 rounded-2xl p-6 shadow-xl space-y-6">
              <form onSubmit={handleSaveTaxSettings} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-mono uppercase tracking-wider text-surface-400 font-semibold mb-1">
                      Legal Name (Line 1) *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Individual Name or Full Legal Entity"
                      value={taxForm.legalName || ''}
                      onChange={(e) => setTaxForm({ ...taxForm, legalName: e.target.value })}
                      className="w-full bg-surface-950 border border-surface-800 rounded-lg px-4 py-2 text-surface-100 text-sm focus:outline-none focus:border-sky-500 transition-colors"
                    />
                    <p className="text-[11px] text-surface-500 mt-1">As shown on your federal income tax return.</p>
                  </div>

                  <div>
                    <label className="block text-xs font-mono uppercase tracking-wider text-surface-400 font-semibold mb-1">
                      Business Name / DBA (Line 2)
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Seventy One Services LLC"
                      value={taxForm.businessName || ''}
                      onChange={(e) => setTaxForm({ ...taxForm, businessName: e.target.value })}
                      className="w-full bg-surface-950 border border-surface-800 rounded-lg px-4 py-2 text-surface-100 text-sm focus:outline-none focus:border-sky-500 transition-colors"
                    />
                    <p className="text-[11px] text-surface-500 mt-1">Disregarded entity name if different from Line 1.</p>
                  </div>

                  <div>
                    <label className="block text-xs font-mono uppercase tracking-wider text-surface-400 font-semibold mb-1">
                      Federal Tax Classification *
                    </label>
                    <select
                      value={taxForm.taxClassification || 'individual'}
                      onChange={(e) => setTaxForm({ ...taxForm, taxClassification: e.target.value as any })}
                      className="w-full bg-surface-950 border border-surface-800 rounded-lg px-4 py-2 text-surface-100 text-sm focus:outline-none focus:border-sky-500 transition-colors"
                    >
                      <option value="individual">Individual / Sole Proprietor / Single-member LLC</option>
                      <option value="llc">Limited Liability Company (LLC)</option>
                      <option value="c_corp">C Corporation</option>
                      <option value="s_corp">S Corporation</option>
                      <option value="partnership">Partnership</option>
                      <option value="other">Other</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-mono uppercase tracking-wider text-surface-400 font-semibold mb-1">
                      Employer Identification Number (EIN)
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. 12-3456789"
                      value={taxForm.ein || ''}
                      onChange={(e) => setTaxForm({ ...taxForm, ein: e.target.value })}
                      className="w-full bg-surface-950 border border-surface-800 rounded-lg px-4 py-2 text-surface-100 text-sm font-mono focus:outline-none focus:border-sky-500 transition-colors"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-mono uppercase tracking-wider text-surface-400 font-semibold mb-1">
                      Street Address (Line 5)
                    </label>
                    <input
                      type="text"
                      placeholder={siteConfig.address?.street ? `e.g. ${siteConfig.address.street}` : "e.g. 123 Business Way"}
                      value={taxForm.address || ''}
                      onChange={(e) => setTaxForm({ ...taxForm, address: e.target.value })}
                      className="w-full bg-surface-950 border border-surface-800 rounded-lg px-4 py-2 text-surface-100 text-sm focus:outline-none focus:border-sky-500 transition-colors"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-mono uppercase tracking-wider text-surface-400 font-semibold mb-1">
                      City, State, and ZIP Code (Line 6)
                    </label>
                    <input
                      type="text"
                      placeholder={siteConfig.address?.city ? `e.g. ${siteConfig.address.city}, ${siteConfig.address.state} ${siteConfig.address.zip}` : "e.g. Newark, NJ 07102"}
                      value={taxForm.cityStateZip || ''}
                      onChange={(e) => setTaxForm({ ...taxForm, cityStateZip: e.target.value })}
                      className="w-full bg-surface-950 border border-surface-800 rounded-lg px-4 py-2 text-surface-100 text-sm focus:outline-none focus:border-sky-500 transition-colors"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-mono uppercase tracking-wider text-surface-400 font-semibold mb-1">
                      Authorized Signee Name
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Jane Doe or Authorized Signer"
                      value={taxForm.signeeName || ''}
                      onChange={(e) => setTaxForm({ ...taxForm, signeeName: e.target.value })}
                      className="w-full bg-surface-950 border border-surface-800 rounded-lg px-4 py-2 text-surface-100 text-sm focus:outline-none focus:border-sky-500 transition-colors"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-mono uppercase tracking-wider text-surface-400 font-semibold mb-1">
                      Authorized Signee Title
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Founder / Principal Engineer"
                      value={taxForm.signeeTitle || ''}
                      onChange={(e) => setTaxForm({ ...taxForm, signeeTitle: e.target.value })}
                      className="w-full bg-surface-950 border border-surface-800 rounded-lg px-4 py-2 text-surface-100 text-sm focus:outline-none focus:border-sky-500 transition-colors"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-4 border-t border-surface-800">
                  <button
                    type="submit"
                    disabled={savingTaxSettings}
                    className="inline-flex items-center gap-2 bg-sky-500 hover:bg-sky-400 text-surface-950 font-bold px-5 py-2.5 rounded-xl transition-colors shadow-lg shadow-sky-500/20 disabled:opacity-50 text-sm cursor-pointer"
                  >
                    <Save className="w-4 h-4" />
                    <span>{savingTaxSettings ? 'Saving...' : 'Save Tax Settings'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleDownloadSampleW9}
                    disabled={downloadingSampleW9}
                    className="inline-flex items-center gap-2 bg-surface-800 hover:bg-surface-700 text-surface-200 border border-surface-700 font-semibold px-4 py-2.5 rounded-xl transition-colors text-sm cursor-pointer"
                  >
                    <Download className="w-4 h-4 text-sky-400" />
                    <span>{downloadingSampleW9 ? 'Generating PDF...' : 'Download Sample W-9 (PDF)'}</span>
                  </button>

                  {saveTaxSuccess && (
                    <span className="inline-flex items-center gap-1.5 text-xs text-emerald-400 font-medium bg-emerald-500/10 px-3 py-1.5 rounded-lg border border-emerald-500/20">
                      <Check className="w-3.5 h-3.5" />
                      Tax settings saved and synced!
                    </span>
                  )}
                </div>
              </form>
            </div>
            )}
          </section>


        )}

        {/* Notification Settings */}
        {canManage('canManageNotifications') && (
          <section>
            <div className="flex items-center justify-between gap-4 mb-6">
              <div className="flex items-center gap-3 cursor-pointer select-none flex-1 min-w-0" onClick={() => toggleSection('notifications')}>
                <div className="p-3 rounded-lg bg-pink-500/20 text-pink-500 shrink-0">
                  <Mail size={24} />
                </div>
                <div>
                  <h2 className="text-2xl font-bold text-surface-100">Notification Routing & Intake Alerts</h2>
                  <p className="text-surface-400 text-xs sm:text-sm">Configure real-time audio chimes, PWA mobile push notifications, webhooks, and SMS alerts for every incoming customer event.</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => toggleSection('notifications')}
                className="p-2 text-surface-400 hover:text-surface-200 hover:bg-surface-800 rounded-xl transition-colors border border-surface-800 cursor-pointer"
                title={isSectionRetracted('notifications') ? "Expand section" : "Collapse section"}
              >
                <ChevronDown className={`w-5 h-5 transition-transform duration-200 ${isSectionRetracted('notifications') ? '' : 'rotate-180'}`} />
              </button>
            </div>

            {!isSectionRetracted('notifications') && (
              <>

              {/* PWA Mobile Push & Audio Activator Card */}
              <div className="mb-6 p-5 rounded-2xl bg-gradient-to-r from-surface-800 via-surface-800 to-pink-950/20 border border-surface-700/60 max-w-4xl space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-start sm:items-center gap-3">
                    <div className="p-2.5 rounded-xl bg-pink-500/20 text-pink-400 shrink-0">
                      <Smartphone className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-bold text-surface-100">Mobile Device & PWA Push Notifications</h3>
                        <span className={`text-[10px] uppercase font-mono px-2 py-0.5 rounded-full border ${
                          devicePermission === 'granted'
                            ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30'
                            : devicePermission === 'denied'
                            ? 'bg-rose-500/20 text-rose-400 border-rose-500/30'
                            : 'bg-amber-500/20 text-amber-400 border-amber-500/30'
                        }`}>
                          {devicePermission === 'granted' ? 'Active' : devicePermission === 'denied' ? 'Blocked' : 'Action Needed'}
                        </span>
                      </div>
                      <p className="text-xs text-surface-400 mt-0.5">
                        Enable native lockscreen push alerts and wake sound on your iPhone, Android, or laptop when new orders, chats, and clients arrive.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={handleEnableDevicePush}
                      disabled={activatingDevice}
                      className="px-3.5 py-2 bg-pink-600 hover:bg-pink-500 text-white rounded-xl text-xs font-semibold shadow-lg shadow-pink-600/20 transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <Bell className="w-3.5 h-3.5" />
                      <span>{devicePermission === 'granted' ? 'Re-verify Device' : 'Enable on this Phone / Browser'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleTestDeviceChime}
                      className="px-3 py-2 bg-surface-700 hover:bg-surface-600 text-surface-200 rounded-xl text-xs font-medium border border-surface-600 transition-all flex items-center gap-1.5 cursor-pointer"
                    >
                      <Volume2 className="w-3.5 h-3.5 text-pink-400" />
                      <span>Test Sound & Push</span>
                    </button>
                    <button
                      type="button"
                      onClick={handlePurgeDeviceNotifications}
                      className="px-3 py-2 bg-surface-700 hover:bg-surface-600 text-rose-300 hover:text-rose-200 rounded-xl text-xs font-medium border border-surface-600 transition-all flex items-center gap-1.5 cursor-pointer"
                      title="Clear all old notifications from phone tray"
                    >
                      <Trash2 className="w-3.5 h-3.5 text-rose-400" />
                      <span>Purge Old Notifications</span>
                    </button>
                  </div>
                </div>

                {testingChimeStatus && (
                  <div className="text-xs font-mono text-pink-300 bg-pink-500/10 border border-pink-500/20 rounded-lg px-3 py-2 animate-fade-in">
                    {testingChimeStatus}
                  </div>
                )}
              </div>

              <form onSubmit={handleSaveNotifications} className="space-y-6 max-w-4xl">
                <div className="bg-surface-800 rounded-xl p-4 md:p-6 border border-surface-700/50 overflow-x-auto">
                  <div className="min-w-[500px]">
                    <div className="grid grid-cols-4 gap-4 font-medium text-surface-200 mb-4 pb-4 border-b border-surface-700 text-xs sm:text-sm">
                      <div>Event Source</div>
                      <div className="text-center">Audio Chime / Push</div>
                      <div className="text-center">Chat Webhook</div>
                      <div className="text-center">SMS Alert</div>
                    </div>
                  
                  {/* Bookings */}
                  <div className="grid grid-cols-4 gap-4 items-center py-4 border-b border-surface-700/50 text-xs sm:text-sm">
                    <div className="font-medium text-surface-100">Bookings & Appointments</div>
                    <div className="flex justify-center">
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input type="checkbox" className="sr-only peer" checked={notificationSettings.bookingsAudio} onChange={(e) => setNotificationSettings({...notificationSettings, bookingsAudio: e.target.checked})} />
                        <div className="w-11 h-6 bg-surface-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-500"></div>
                      </label>
                    </div>
                    <div className="flex justify-center">
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input type="checkbox" className="sr-only peer" checked={notificationSettings.bookingsChat} onChange={(e) => setNotificationSettings({...notificationSettings, bookingsChat: e.target.checked})} />
                        <div className="w-11 h-6 bg-surface-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-pink-500"></div>
                      </label>
                    </div>
                    <div className="flex justify-center">
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input type="checkbox" className="sr-only peer" checked={notificationSettings.bookingsSms} onChange={(e) => setNotificationSettings({...notificationSettings, bookingsSms: e.target.checked})} />
                        <div className="w-11 h-6 bg-surface-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-500"></div>
                      </label>
                    </div>
                  </div>
                  
                  {/* Forms */}
                  <div className="grid grid-cols-4 gap-4 items-center py-4 border-b border-surface-700/50 text-xs sm:text-sm">
                    <div className="font-medium text-surface-100">Contact Forms</div>
                    <div className="flex justify-center">
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input type="checkbox" className="sr-only peer" checked={notificationSettings.formsAudio} onChange={(e) => setNotificationSettings({...notificationSettings, formsAudio: e.target.checked})} />
                        <div className="w-11 h-6 bg-surface-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-500"></div>
                      </label>
                    </div>
                    <div className="flex justify-center">
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input type="checkbox" className="sr-only peer" checked={notificationSettings.formsChat} onChange={(e) => setNotificationSettings({...notificationSettings, formsChat: e.target.checked})} />
                        <div className="w-11 h-6 bg-surface-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-pink-500"></div>
                      </label>
                    </div>
                    <div className="flex justify-center">
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input type="checkbox" className="sr-only peer" checked={notificationSettings.formsSms} onChange={(e) => setNotificationSettings({...notificationSettings, formsSms: e.target.checked})} />
                        <div className="w-11 h-6 bg-surface-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-500"></div>
                      </label>
                    </div>
                  </div>
                  
                  {/* Orders */}
                  <div className="grid grid-cols-4 gap-4 items-center py-4 border-b border-surface-700/50 text-xs sm:text-sm">
                    <div className="font-medium text-surface-100">Online & POS Orders</div>
                    <div className="flex justify-center">
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input type="checkbox" className="sr-only peer" checked={notificationSettings.ordersAudio} onChange={(e) => setNotificationSettings({...notificationSettings, ordersAudio: e.target.checked})} />
                        <div className="w-11 h-6 bg-surface-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-500"></div>
                      </label>
                    </div>
                    <div className="flex justify-center">
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input type="checkbox" className="sr-only peer" checked={notificationSettings.ordersChat} onChange={(e) => setNotificationSettings({...notificationSettings, ordersChat: e.target.checked})} />
                        <div className="w-11 h-6 bg-surface-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-pink-500"></div>
                      </label>
                    </div>
                    <div className="flex justify-center">
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input type="checkbox" className="sr-only peer" checked={notificationSettings.ordersSms} onChange={(e) => setNotificationSettings({...notificationSettings, ordersSms: e.target.checked})} />
                        <div className="w-11 h-6 bg-surface-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-500"></div>
                      </label>
                    </div>
                  </div>

                  {/* Sales & Paid Invoices */}
                  <div className="grid grid-cols-4 gap-4 items-center py-4 border-b border-surface-700/50 text-xs sm:text-sm">
                    <div className="font-medium text-surface-100">Sales & Paid Invoices</div>
                    <div className="flex justify-center">
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input type="checkbox" className="sr-only peer" checked={notificationSettings.salesAudio} onChange={(e) => setNotificationSettings({...notificationSettings, salesAudio: e.target.checked})} />
                        <div className="w-11 h-6 bg-surface-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-500"></div>
                      </label>
                    </div>
                    <div className="flex justify-center">
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input type="checkbox" className="sr-only peer" checked={notificationSettings.salesChat} onChange={(e) => setNotificationSettings({...notificationSettings, salesChat: e.target.checked})} />
                        <div className="w-11 h-6 bg-surface-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-pink-500"></div>
                      </label>
                    </div>
                    <div className="flex justify-center">
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input type="checkbox" className="sr-only peer" checked={notificationSettings.salesSms} onChange={(e) => setNotificationSettings({...notificationSettings, salesSms: e.target.checked})} />
                        <div className="w-11 h-6 bg-surface-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-500"></div>
                      </label>
                    </div>
                  </div>

                  {/* Customer Signups */}
                  <div className="grid grid-cols-4 gap-4 items-center py-4 border-b border-surface-700/50 text-xs sm:text-sm">
                    <div className="font-medium text-surface-100">Customer Signups (CRM)</div>
                    <div className="flex justify-center">
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input type="checkbox" className="sr-only peer" checked={notificationSettings.customersAudio} onChange={(e) => setNotificationSettings({...notificationSettings, customersAudio: e.target.checked})} />
                        <div className="w-11 h-6 bg-surface-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-500"></div>
                      </label>
                    </div>
                    <div className="flex justify-center">
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input type="checkbox" className="sr-only peer" checked={notificationSettings.customersChat} onChange={(e) => setNotificationSettings({...notificationSettings, customersChat: e.target.checked})} />
                        <div className="w-11 h-6 bg-surface-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-pink-500"></div>
                      </label>
                    </div>
                    <div className="flex justify-center">
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input type="checkbox" className="sr-only peer" checked={notificationSettings.customersSms} onChange={(e) => setNotificationSettings({...notificationSettings, customersSms: e.target.checked})} />
                        <div className="w-11 h-6 bg-surface-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-500"></div>
                      </label>
                    </div>
                  </div>

                  {/* Contact Exchanges */}
                  <div className="grid grid-cols-4 gap-4 items-center py-4 border-b border-surface-700/50 text-xs sm:text-sm">
                    <div className="font-medium text-surface-100">Contact Exchanges & Card Taps</div>
                    <div className="flex justify-center">
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input type="checkbox" className="sr-only peer" checked={notificationSettings.contactsAudio} onChange={(e) => setNotificationSettings({...notificationSettings, contactsAudio: e.target.checked})} />
                        <div className="w-11 h-6 bg-surface-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-500"></div>
                      </label>
                    </div>
                    <div className="flex justify-center">
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input type="checkbox" className="sr-only peer" checked={notificationSettings.contactsChat} onChange={(e) => setNotificationSettings({...notificationSettings, contactsChat: e.target.checked})} />
                        <div className="w-11 h-6 bg-surface-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-pink-500"></div>
                      </label>
                    </div>
                    <div className="flex justify-center">
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input type="checkbox" className="sr-only peer" checked={notificationSettings.contactsSms} onChange={(e) => setNotificationSettings({...notificationSettings, contactsSms: e.target.checked})} />
                        <div className="w-11 h-6 bg-surface-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-500"></div>
                      </label>
                    </div>
                  </div>

                  {/* Support Tickets */}
                  <div className="grid grid-cols-4 gap-4 items-center py-4 border-b border-surface-700/50 text-xs sm:text-sm">
                    <div className="font-medium text-surface-100">Support Tickets & Inquiries</div>
                    <div className="flex justify-center">
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input type="checkbox" className="sr-only peer" checked={notificationSettings.ticketsAudio} onChange={(e) => setNotificationSettings({...notificationSettings, ticketsAudio: e.target.checked})} />
                        <div className="w-11 h-6 bg-surface-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-500"></div>
                      </label>
                    </div>
                    <div className="flex justify-center">
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input type="checkbox" className="sr-only peer" checked={notificationSettings.ticketsChat} onChange={(e) => setNotificationSettings({...notificationSettings, ticketsChat: e.target.checked})} />
                        <div className="w-11 h-6 bg-surface-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-pink-500"></div>
                      </label>
                    </div>
                    <div className="flex justify-center">
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input type="checkbox" className="sr-only peer" checked={notificationSettings.ticketsSms} onChange={(e) => setNotificationSettings({...notificationSettings, ticketsSms: e.target.checked})} />
                        <div className="w-11 h-6 bg-surface-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-500"></div>
                      </label>
                    </div>
                  </div>

                  {/* Dispatch Orders */}
                  <div className="grid grid-cols-4 gap-4 items-center py-4 border-b border-surface-700/50 text-xs sm:text-sm">
                    <div className="font-medium text-surface-100">Driver & Delivery Dispatches</div>
                    <div className="flex justify-center">
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input type="checkbox" className="sr-only peer" checked={notificationSettings.dispatchAudio} onChange={(e) => setNotificationSettings({...notificationSettings, dispatchAudio: e.target.checked})} />
                        <div className="w-11 h-6 bg-surface-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-500"></div>
                      </label>
                    </div>
                    <div className="flex justify-center">
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input type="checkbox" className="sr-only peer" checked={notificationSettings.dispatchChat} onChange={(e) => setNotificationSettings({...notificationSettings, dispatchChat: e.target.checked})} />
                        <div className="w-11 h-6 bg-surface-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-pink-500"></div>
                      </label>
                    </div>
                    <div className="flex justify-center">
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input type="checkbox" className="sr-only peer" checked={notificationSettings.dispatchSms} onChange={(e) => setNotificationSettings({...notificationSettings, dispatchSms: e.target.checked})} />
                        <div className="w-11 h-6 bg-surface-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-500"></div>
                      </label>
                    </div>
                  </div>

                  {/* Subscriptions */}
                  <div className="grid grid-cols-4 gap-4 items-center py-4 border-b border-surface-700/50 text-xs sm:text-sm">
                    <div className="font-medium text-surface-100">Subscriptions & Memberships</div>
                    <div className="flex justify-center">
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input type="checkbox" className="sr-only peer" checked={notificationSettings.subscriptionsAudio} onChange={(e) => setNotificationSettings({...notificationSettings, subscriptionsAudio: e.target.checked})} />
                        <div className="w-11 h-6 bg-surface-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-500"></div>
                      </label>
                    </div>
                    <div className="flex justify-center">
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input type="checkbox" className="sr-only peer" checked={notificationSettings.subscriptionsChat} onChange={(e) => setNotificationSettings({...notificationSettings, subscriptionsChat: e.target.checked})} />
                        <div className="w-11 h-6 bg-surface-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-pink-500"></div>
                      </label>
                    </div>
                    <div className="flex justify-center">
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input type="checkbox" className="sr-only peer" checked={notificationSettings.subscriptionsSms} onChange={(e) => setNotificationSettings({...notificationSettings, subscriptionsSms: e.target.checked})} />
                        <div className="w-11 h-6 bg-surface-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-500"></div>
                      </label>
                    </div>
                  </div>

                  {/* Chats */}
                  <div className="grid grid-cols-4 gap-4 items-center py-4 border-b border-surface-700/50 text-xs sm:text-sm">
                    <div className="font-medium text-surface-100">Live Chat Messages</div>
                    <div className="flex justify-center">
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input type="checkbox" className="sr-only peer" checked={notificationSettings.chatsAudio} onChange={(e) => setNotificationSettings({...notificationSettings, chatsAudio: e.target.checked})} />
                        <div className="w-11 h-6 bg-surface-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-500"></div>
                      </label>
                    </div>
                    <div className="flex justify-center">
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input type="checkbox" className="sr-only peer" checked={notificationSettings.chatsChat} onChange={(e) => setNotificationSettings({...notificationSettings, chatsChat: e.target.checked})} />
                        <div className="w-11 h-6 bg-surface-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-pink-500"></div>
                      </label>
                    </div>
                    <div className="flex justify-center">
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input type="checkbox" className="sr-only peer" checked={notificationSettings.chatsSms} onChange={(e) => setNotificationSettings({...notificationSettings, chatsSms: e.target.checked})} />
                        <div className="w-11 h-6 bg-surface-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-500"></div>
                      </label>
                    </div>
                  </div>

                  {/* AI Proposals & Staged Actions */}
                  <div className="grid grid-cols-4 gap-4 items-center py-4 border-b border-surface-700/50 text-xs sm:text-sm">
                    <div className="font-medium text-surface-100 flex items-center gap-1.5">
                      <span>AI Copilot Proposals & Outbox</span>
                      <span className="text-[10px] bg-violet-500/10 text-violet-400 border border-violet-500/20 px-1.5 py-0.2 rounded font-mono">AI</span>
                    </div>
                    <div className="flex justify-center">
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input type="checkbox" className="sr-only peer" checked={(notificationSettings as any).aiAudio ?? true} onChange={(e) => setNotificationSettings({...notificationSettings, aiAudio: e.target.checked} as any)} />
                        <div className="w-11 h-6 bg-surface-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-500"></div>
                      </label>
                    </div>
                    <div className="flex justify-center">
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input type="checkbox" className="sr-only peer" checked={(notificationSettings as any).aiChat ?? true} onChange={(e) => setNotificationSettings({...notificationSettings, aiChat: e.target.checked} as any)} />
                        <div className="w-11 h-6 bg-surface-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-pink-500"></div>
                      </label>
                    </div>
                    <div className="flex justify-center">
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input type="checkbox" className="sr-only peer" checked={(notificationSettings as any).aiSms ?? false} onChange={(e) => setNotificationSettings({...notificationSettings, aiSms: e.target.checked} as any)} />
                        <div className="w-11 h-6 bg-surface-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-500"></div>
                      </label>
                    </div>
                  </div>

                  {/* Incoming Lead Emails */}
                  <div className="grid grid-cols-4 gap-4 items-center py-4 border-b border-surface-700/50 text-xs sm:text-sm">
                    <div className="font-medium text-surface-100 flex items-center gap-1.5">
                      <span>Incoming Lead Emails</span>
                      <span className="text-[10px] bg-primary-500/10 text-primary-400 border border-primary-500/20 px-1.5 py-0.2 rounded font-mono">NEW</span>
                    </div>
                    <div className="flex justify-center">
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input type="checkbox" className="sr-only peer" checked={(notificationSettings as any).emailsAudio ?? true} onChange={(e) => setNotificationSettings({...notificationSettings, emailsAudio: e.target.checked} as any)} />
                        <div className="w-11 h-6 bg-surface-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-500"></div>
                      </label>
                    </div>
                    <div className="flex justify-center">
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input type="checkbox" className="sr-only peer" checked={(notificationSettings as any).emailsChat ?? true} onChange={(e) => setNotificationSettings({...notificationSettings, emailsChat: e.target.checked} as any)} />
                        <div className="w-11 h-6 bg-surface-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-pink-500"></div>
                      </label>
                    </div>
                    <div className="flex justify-center">
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input type="checkbox" className="sr-only peer" checked={(notificationSettings as any).emailsSms ?? false} onChange={(e) => setNotificationSettings({...notificationSettings, emailsSms: e.target.checked} as any)} />
                        <div className="w-11 h-6 bg-surface-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-500"></div>
                      </label>
                    </div>
                  </div>
                </div>
                  
                  {/* Mobile Hardware Gateway Routing & Provider Selector */}
                  <div className="pt-6 space-y-6">
                    <div className="border-t border-surface-700/60 pt-6">
                      <div className="flex items-center gap-2 mb-2">
                        <Smartphone className="w-5 h-5 text-primary-400" />
                        <h3 className="text-base font-bold text-surface-100">Mobile Hardware Gateway Provider</h3>
                      </div>
                      <p className="text-xs text-surface-400 mb-4">
                        Choose which mobile hardware device routes automated SMS messages, intake alerts, and customer text notifications.
                      </p>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                        {/* Android Gateway */}
                        <div 
                          onClick={() => setNotificationSettings({...notificationSettings, mobileGatewayProvider: 'android'})}
                          className={`p-4 rounded-xl border-2 transition-all cursor-pointer flex flex-col justify-between ${
                            (notificationSettings.mobileGatewayProvider || 'android') === 'android'
                              ? 'bg-blue-500/10 border-blue-500 text-surface-100'
                              : 'bg-surface-950/60 border-surface-700/60 text-surface-400 hover:border-surface-600'
                          }`}
                        >
                          <div>
                            <div className="flex items-center justify-between mb-2">
                              <span className="text-lg">🤖</span>
                              {(notificationSettings.mobileGatewayProvider || 'android') === 'android' && (
                                <span className="w-2 h-2 rounded-full bg-blue-500 animate-pulse"></span>
                              )}
                            </div>
                            <h4 className="text-sm font-bold text-surface-100">Android Gateway</h4>
                            <p className="text-xs text-surface-400 mt-1">SMSGate App on Android phone</p>
                          </div>
                          <span className="text-[10px] font-mono text-blue-400 mt-3 block">Direct SIM SMS</span>
                        </div>

                        {/* Apple Gateway */}
                        <div 
                          onClick={() => setNotificationSettings({...notificationSettings, mobileGatewayProvider: 'apple'})}
                          className={`p-4 rounded-xl border-2 transition-all cursor-pointer flex flex-col justify-between ${
                            notificationSettings.mobileGatewayProvider === 'apple'
                              ? 'bg-pink-500/10 border-pink-500 text-surface-100'
                              : 'bg-surface-950/60 border-surface-700/60 text-surface-400 hover:border-surface-600'
                          }`}
                        >
                          <div>
                            <div className="flex items-center justify-between mb-2">
                              <span className="text-lg">🍎</span>
                              {notificationSettings.mobileGatewayProvider === 'apple' && (
                                <span className="w-2 h-2 rounded-full bg-pink-500 animate-pulse"></span>
                              )}
                            </div>
                            <h4 className="text-sm font-bold text-surface-100">Apple Gateway</h4>
                            <p className="text-xs text-surface-400 mt-1">Pushcut / iOS Shortcuts on iPhone</p>
                          </div>
                          <span className="text-[10px] font-mono text-pink-400 mt-3 block">Shortcuts & Webhooks</span>
                        </div>

                        {/* Dual Gateways */}
                        <div 
                          onClick={() => setNotificationSettings({...notificationSettings, mobileGatewayProvider: 'both'})}
                          className={`p-4 rounded-xl border-2 transition-all cursor-pointer flex flex-col justify-between ${
                            notificationSettings.mobileGatewayProvider === 'both'
                              ? 'bg-purple-500/10 border-purple-500 text-surface-100'
                              : 'bg-surface-950/60 border-surface-700/60 text-surface-400 hover:border-surface-600'
                          }`}
                        >
                          <div>
                            <div className="flex items-center justify-between mb-2">
                              <span className="text-lg">🔄</span>
                              {notificationSettings.mobileGatewayProvider === 'both' && (
                                <span className="w-2 h-2 rounded-full bg-purple-500 animate-pulse"></span>
                              )}
                            </div>
                            <h4 className="text-sm font-bold text-surface-100">Dual Mobile</h4>
                            <p className="text-xs text-surface-400 mt-1">Dispatches to Android & Apple</p>
                          </div>
                          <span className="text-[10px] font-mono text-purple-400 mt-3 block">Dual Redundancy</span>
                        </div>

                        {/* PWA Only */}
                        <div 
                          onClick={() => setNotificationSettings({...notificationSettings, mobileGatewayProvider: 'none'})}
                          className={`p-4 rounded-xl border-2 transition-all cursor-pointer flex flex-col justify-between ${
                            notificationSettings.mobileGatewayProvider === 'none'
                              ? 'bg-surface-700 border-surface-500 text-surface-100'
                              : 'bg-surface-950/60 border-surface-700/60 text-surface-400 hover:border-surface-600'
                          }`}
                        >
                          <div>
                            <div className="flex items-center justify-between mb-2">
                              <span className="text-lg">🔕</span>
                              {notificationSettings.mobileGatewayProvider === 'none' && (
                                <span className="w-2 h-2 rounded-full bg-surface-300"></span>
                              )}
                            </div>
                            <h4 className="text-sm font-bold text-surface-100">PWA Only</h4>
                            <p className="text-xs text-surface-400 mt-1">Browser push & chime only</p>
                          </div>
                          <span className="text-[10px] font-mono text-surface-500 mt-3 block">No Hardware Gateway</span>
                        </div>
                      </div>
                    </div>

                    {/* Common Admin Phone Field */}
                    <div>
                      <div className="flex items-center justify-between max-w-md mb-1">
                        <label className="block text-sm font-medium text-surface-400">Admin Phone Number (for alerts)</label>
                        {['android', 'both'].includes(notificationSettings.mobileGatewayProvider || 'android') && (
                          <button
                            type="button"
                            onClick={handleTestSms}
                            disabled={testingSms || !notificationSettings.adminPhone?.trim()}
                            className="text-xs bg-surface-800 hover:bg-surface-700 text-blue-400 border border-surface-700 px-2.5 py-1 rounded-md transition-colors disabled:opacity-50 cursor-pointer flex items-center gap-1.5"
                            title="Send a test SMS to check SMS Gate connection"
                          >
                            {testingSms ? (
                              <>
                                <div className="w-3 h-3 border-2 border-blue-400/30 border-t-blue-400 rounded-full animate-spin"></div>
                                Testing Android Gateway...
                              </>
                            ) : (
                              'Test Android SMS'
                            )}
                          </button>
                        )}
                      </div>
                      <input 
                        type="text" 
                        placeholder="+1234567890"
                        value={notificationSettings.adminPhone || ''}
                        onChange={(e) => setNotificationSettings({...notificationSettings, adminPhone: e.target.value})}
                        className="w-full max-w-md bg-surface-950 border border-surface-700 rounded-lg px-4 py-2 text-surface-100 focus:outline-none focus:border-blue-500 transition-colors"
                      />
                      {testSmsStatus && (
                        <div className={`mt-2 text-xs p-2.5 rounded-lg max-w-md flex items-start gap-2 ${
                          testSmsStatus.success 
                            ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' 
                            : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                        }`}>
                          <span>{testSmsStatus.success ? '✓' : '⚠️'}</span>
                          <span>{testSmsStatus.message}</span>
                        </div>
                      )}
                    </div>

                    {/* Android Gateway Details */}
                    {['android', 'both'].includes(notificationSettings.mobileGatewayProvider || 'android') && (
                      <div className="p-4 bg-surface-950/70 border border-blue-500/30 rounded-xl space-y-3">
                        <div className="flex items-center gap-2">
                          <span className="text-base">🤖</span>
                          <h4 className="text-sm font-bold text-surface-100">Android Gateway Settings (SMSGate)</h4>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-medium text-surface-400 mb-1">SMSGate Username</label>
                            <input
                              type="text"
                              placeholder="e.g. your_username"
                              value={notificationSettings.smsGatewayUser || ''}
                              onChange={(e) => setNotificationSettings({...notificationSettings, smsGatewayUser: e.target.value})}
                              className="w-full bg-surface-900 border border-surface-800 rounded-lg px-3 py-2 text-xs text-surface-100 focus:outline-none focus:border-blue-500"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-medium text-surface-400 mb-1">SMSGate Password / API Key</label>
                            <input
                              type="password"
                              placeholder="••••••••"
                              value={notificationSettings.smsGatewayPass || ''}
                              onChange={(e) => setNotificationSettings({...notificationSettings, smsGatewayPass: e.target.value})}
                              className="w-full bg-surface-900 border border-surface-800 rounded-lg px-3 py-2 text-xs text-surface-100 focus:outline-none focus:border-blue-500"
                            />
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Apple Gateway Details */}
                    {['apple', 'both'].includes(notificationSettings.mobileGatewayProvider || 'android') && (
                      <div className="p-4 bg-surface-950/70 border border-pink-500/30 rounded-xl space-y-3">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="text-base">🍎</span>
                            <h4 className="text-sm font-bold text-surface-100">Apple Gateway Settings (Pushcut / iOS Shortcuts)</h4>
                          </div>
                          <button
                            type="button"
                            onClick={handleTestAppleGateway}
                            disabled={testingApple || !notificationSettings.applePushcutUrl?.trim()}
                            className="text-xs bg-surface-800 hover:bg-surface-700 text-pink-400 border border-surface-700 px-2.5 py-1 rounded-md transition-colors disabled:opacity-50 cursor-pointer flex items-center gap-1.5"
                          >
                            {testingApple ? (
                              <>
                                <div className="w-3 h-3 border-2 border-pink-400/30 border-t-pink-400 rounded-full animate-spin"></div>
                                Testing Apple Gateway...
                              </>
                            ) : (
                              'Test Apple Webhook'
                            )}
                          </button>
                        </div>

                        {testAppleStatus && (
                          <div className={`text-xs p-2.5 rounded-lg flex items-start gap-2 ${
                            testAppleStatus.success 
                              ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' 
                              : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                          }`}>
                            <span>{testAppleStatus.success ? '✓' : '⚠️'}</span>
                            <span>{testAppleStatus.message}</span>
                          </div>
                        )}

                        <div className="space-y-3">
                          <div>
                            <label className="block text-xs font-medium text-surface-400 mb-1">Pushcut Webhook URL or iOS Shortcuts Automation URL</label>
                            <input
                              type="url"
                              placeholder="https://api.pushcut.io/v1/notifications/YourNotificationName"
                              value={notificationSettings.applePushcutUrl || ''}
                              onChange={(e) => setNotificationSettings({...notificationSettings, applePushcutUrl: e.target.value})}
                              className="w-full bg-surface-900 border border-surface-800 rounded-lg px-3 py-2 text-xs text-surface-100 focus:outline-none focus:border-pink-500 font-mono"
                            />
                            <p className="text-[11px] text-surface-500 mt-1">
                              Paste your Pushcut Notification Webhook URL from the Pushcut app, or a web-trigger URL for an Apple Shortcuts automation on your iPhone.
                            </p>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                              <label className="block text-xs font-medium text-surface-400 mb-1">Optional Webhook Secret / Bearer Token</label>
                              <input
                                type="password"
                                placeholder="Optional secret..."
                                value={notificationSettings.appleSecret || ''}
                                onChange={(e) => setNotificationSettings({...notificationSettings, appleSecret: e.target.value})}
                                className="w-full bg-surface-900 border border-surface-800 rounded-lg px-3 py-2 text-xs text-surface-100 focus:outline-none focus:border-pink-500"
                              />
                            </div>
                            <div>
                              <label className="block text-xs font-medium text-surface-400 mb-1">iOS Shortcut Name (Reference)</label>
                              <input
                                type="text"
                                placeholder="e.g. BCOS Intake Dispatcher"
                                value={notificationSettings.appleShortcutName || ''}
                                onChange={(e) => setNotificationSettings({...notificationSettings, appleShortcutName: e.target.value})}
                                className="w-full bg-surface-900 border border-surface-800 rounded-lg px-3 py-2 text-xs text-surface-100 focus:outline-none focus:border-pink-500"
                              />
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    <div>
                      <label className="block text-sm font-medium text-surface-400 mb-1">Client Welcome SMS Template (Sent on Opt-in)</label>
                      <textarea 
                        rows={3}
                        value={notificationSettings.smsWelcomeTemplate || ''}
                        onChange={(e) => setNotificationSettings({...notificationSettings, smsWelcomeTemplate: e.target.value})}
                        className="w-full bg-surface-950 border border-surface-700 rounded-lg px-4 py-2 text-surface-100 focus:outline-none focus:border-blue-500 transition-colors"
                      />
                      <p className="text-xs text-surface-500 mt-1">This message is sent immediately when a client opts into text updates at checkout or booking.</p>
                    </div>
                  </div>

                </div>
                <div className="pt-2">
                  <button type="submit" className="bg-pink-500 hover:bg-pink-400 text-white font-medium px-6 py-2 rounded-lg transition-colors shadow-lg shadow-pink-500/20">
                    Save Notification Settings
                  </button>
                </div>
              </form>
              </>
            )}
          </section>


        )}

        <hr className="border-surface-700/50 my-10" />

            {/* Delivery Settings */}
            {canManage('canManageDelivery') && (
              <section>
                <div className="flex items-center justify-between gap-4 mb-6">
                  <div className="flex items-center gap-3 cursor-pointer select-none flex-1 min-w-0" onClick={() => toggleSection('delivery')}>
                    <div className="w-12 h-12 rounded-xl bg-purple-500/10 flex items-center justify-center border border-purple-500/20 shrink-0">
                      <Truck className="w-6 h-6 text-purple-500" />
                    </div>
                    <div>
                      <h2 className="text-2xl font-bold text-surface-100">Delivery Settings</h2>
                      <p className="text-surface-400 text-xs sm:text-sm">Configure your local delivery parameters.</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleSection('delivery')}
                    className="p-2 text-surface-400 hover:text-surface-200 hover:bg-surface-800 rounded-xl transition-colors border border-surface-800 cursor-pointer"
                    title={isSectionRetracted('delivery') ? "Expand section" : "Collapse section"}
                  >
                    <ChevronDown className={`w-5 h-5 transition-transform duration-200 ${isSectionRetracted('delivery') ? '' : 'rotate-180'}`} />
                  </button>
                </div>

                {!isSectionRetracted('delivery') && (

                <div className="bg-surface-900 border border-surface-800 rounded-2xl p-6 shadow-xl">
                  <form onSubmit={handleUpdateDeliverySettings} className="space-y-4 max-w-md">
                    <label className="flex items-center gap-3 text-surface-200 font-medium cursor-pointer mb-2">
                      <input 
                        type="checkbox"
                        checked={deliverySettings.enabled}
                        onChange={(e) => setDeliverySettings({...deliverySettings, enabled: e.target.checked})}
                        className="w-5 h-5 rounded border-surface-700 text-purple-500 focus:ring-purple-500 bg-surface-950"
                      />
                      Enable Store Delivery
                    </label>
                    
                    {deliverySettings.enabled && (
                      <div className="space-y-4 pl-8 border-l-2 border-surface-800">
                        <div>
                          <label className="block text-sm font-medium text-surface-400 mb-1">Max Delivery Radius (Miles)</label>
                          <input 
                            type="number" 
                            min="1"
                            value={deliverySettings.maxMiles}
                            onChange={(e) => setDeliverySettings({...deliverySettings, maxMiles: Number(e.target.value)})}
                            className="w-full bg-surface-950 border border-surface-800 rounded-lg px-4 py-2 text-surface-100 focus:outline-none focus:border-purple-500 transition-colors"
                          />
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-surface-400 mb-1">Delivery Fee ($)</label>
                          <input 
                            type="number" 
                            min="0"
                            step="0.01"
                            value={deliverySettings.fee}
                            onChange={(e) => setDeliverySettings({...deliverySettings, fee: Number(e.target.value)})}
                            className="w-full bg-surface-950 border border-surface-800 rounded-lg px-4 py-2 text-surface-100 focus:outline-none focus:border-purple-500 transition-colors"
                          />
                        </div>
                      </div>
                    )}

                    <div className="pt-4 border-t border-surface-800 space-y-2">
                      <label className="block text-sm font-semibold text-surface-200">Standard Shipping Flat Fee ($)</label>
                      <p className="text-xs text-surface-400">Flat rate paid by the customer when choosing postal shipping at store checkout.</p>
                      <input 
                        type="number" 
                        min="0"
                        step="0.01"
                        value={deliverySettings.shippingFee ?? 5.00}
                        onChange={(e) => setDeliverySettings({...deliverySettings, shippingFee: Number(e.target.value)})}
                        className="w-full bg-surface-950 border border-surface-800 rounded-lg px-4 py-2 text-surface-100 focus:outline-none focus:border-purple-500 transition-colors"
                        placeholder="5.00"
                      />
                    </div>

                    <button type="submit" className="bg-purple-500 hover:bg-purple-400 text-surface-900 font-medium px-6 py-2 rounded-lg transition-colors shadow-lg shadow-purple-500/20 mt-4">
                      Save Delivery & Shipping Rules
                    </button>
                  </form>
                </div>
                )}
              </section>


            )}

            {/* Customer Loyalty & Rewards Program Settings */}
            {canManage('canManageLoyalty') && (
              <section>
                <div className="flex items-center justify-between gap-4 mb-6">
                  <div className="flex items-center gap-3 cursor-pointer select-none flex-1 min-w-0" onClick={() => toggleSection('loyalty')}>
                    <div className="w-12 h-12 rounded-xl bg-amber-500/10 flex items-center justify-center border border-amber-500/20 shrink-0">
                      <Star className="w-6 h-6 text-amber-400 fill-amber-400" />
                    </div>
                    <div>
                      <h2 className="text-2xl font-bold text-surface-100 flex items-center gap-2">
                        Customer Loyalty & Rewards Program
                        <span className={`text-xs font-mono px-2 py-0.5 rounded-full border ${loyaltySettings.enabled ? 'bg-amber-500/20 text-amber-300 border-amber-500/30' : 'bg-surface-800 text-surface-400 border-surface-700'}`}>
                          {loyaltySettings.enabled ? 'Active' : 'Disabled'}
                        </span>
                      </h2>
                      <p className="text-surface-400 text-xs sm:text-sm">Configure global points-per-dollar earning rules, cash vs online eligibility, and point value.</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleSection('loyalty')}
                    className="p-2 text-surface-400 hover:text-surface-200 hover:bg-surface-800 rounded-xl transition-colors border border-surface-800 cursor-pointer"
                    title={isSectionRetracted('loyalty') ? "Expand section" : "Collapse section"}
                  >
                    <ChevronDown className={`w-5 h-5 transition-transform duration-200 ${isSectionRetracted('loyalty') ? '' : 'rotate-180'}`} />
                  </button>
                </div>

                {!isSectionRetracted('loyalty') && (

                <div className="bg-surface-900 border border-surface-800 rounded-2xl p-6 shadow-xl">
                  <form onSubmit={handleUpdateLoyaltySettings} className="space-y-6 max-w-2xl">
                    <div className="flex items-center justify-between p-4 bg-surface-950 rounded-xl border border-surface-800">
                      <div>
                        <p className="text-sm font-bold text-surface-100">Enable Loyalty Program</p>
                        <p className="text-xs text-surface-400 mt-0.5">When active, purchases automatically calculate and award points to customer accounts.</p>
                      </div>
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input
                          type="checkbox"
                          checked={loyaltySettings.enabled}
                          onChange={(e) => setLoyaltySettings({ ...loyaltySettings, enabled: e.target.checked })}
                          className="sr-only peer"
                        />
                        <div className="w-11 h-6 bg-surface-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-amber-500"></div>
                      </label>
                    </div>

                    {loyaltySettings.enabled && (
                      <div className="space-y-4">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div>
                            <label className="block text-xs font-semibold text-surface-300 uppercase tracking-wider mb-1.5">
                              Points Earned Per $1.00 Spent
                            </label>
                            <div className="relative">
                              <input
                                type="number"
                                min="0.1"
                                step="0.1"
                                required
                                value={loyaltySettings.pointsPerDollar}
                                onChange={(e) => setLoyaltySettings({ ...loyaltySettings, pointsPerDollar: Math.max(0, parseFloat(e.target.value) || 0) })}
                                className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-surface-100 text-sm font-bold focus:outline-none focus:border-amber-500"
                              />
                              <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs text-surface-500 font-bold">pts / $1</span>
                            </div>
                            <p className="text-[11px] text-surface-500 mt-1">e.g. 1 pt per $1 spent means a $50 purchase awards 50 points.</p>
                          </div>

                          <div>
                            <label className="block text-xs font-semibold text-surface-300 uppercase tracking-wider mb-1.5">
                              Minimum Order Spend to Earn Points
                            </label>
                            <div className="relative">
                              <input
                                type="number"
                                min="0"
                                step="1"
                                value={loyaltySettings.minimumSpend}
                                onChange={(e) => setLoyaltySettings({ ...loyaltySettings, minimumSpend: Math.max(0, parseFloat(e.target.value) || 0) })}
                                className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-surface-100 text-sm font-bold focus:outline-none focus:border-amber-500"
                              />
                              <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs text-surface-500 font-bold">$ USD</span>
                            </div>
                            <p className="text-[11px] text-surface-500 mt-1">Set to 0 to award points on all orders regardless of total.</p>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-surface-800">
                          <label className="flex items-center justify-between p-3 bg-surface-950/60 rounded-xl border border-surface-800/80 cursor-pointer">
                            <div>
                              <span className="text-xs font-bold text-surface-200 block">Cash & In-Person Purchases</span>
                              <span className="text-[11px] text-surface-400">Award points for in-person cash, card, and POS orders</span>
                            </div>
                            <input
                              type="checkbox"
                              checked={loyaltySettings.cashEarnsPoints}
                              onChange={(e) => setLoyaltySettings({ ...loyaltySettings, cashEarnsPoints: e.target.checked })}
                              className="w-4 h-4 rounded border-surface-700 text-amber-500 focus:ring-amber-500 bg-surface-900 ml-3"
                            />
                          </label>

                          <label className="flex items-center justify-between p-3 bg-surface-950/60 rounded-xl border border-surface-800/80 cursor-pointer">
                            <div>
                              <span className="text-xs font-bold text-surface-200 block">Online & Web Purchases</span>
                              <span className="text-[11px] text-surface-400">Award points for store checkout and portal orders</span>
                            </div>
                            <input
                              type="checkbox"
                              checked={loyaltySettings.onlineEarnsPoints}
                              onChange={(e) => setLoyaltySettings({ ...loyaltySettings, onlineEarnsPoints: e.target.checked })}
                              className="w-4 h-4 rounded border-surface-700 text-amber-500 focus:ring-amber-500 bg-surface-900 ml-3"
                            />
                          </label>
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-surface-300 uppercase tracking-wider mb-1.5">
                            Point Redemption Value (Dollar Value per Point)
                          </label>
                          <div className="relative max-w-xs">
                            <input
                              type="number"
                              min="0.001"
                              step="0.001"
                              value={loyaltySettings.redemptionRate}
                              onChange={(e) => setLoyaltySettings({ ...loyaltySettings, redemptionRate: Math.max(0, parseFloat(e.target.value) || 0) })}
                              className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-surface-100 text-sm font-bold focus:outline-none focus:border-amber-500"
                            />
                            <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs text-surface-500 font-bold">$/pt</span>
                          </div>
                          <p className="text-[11px] text-surface-500 mt-1">
                            At ${(loyaltySettings.redemptionRate || 0.01).toFixed(3)}/pt, 100 points = ${((loyaltySettings.redemptionRate || 0.01) * 100).toFixed(2)} in reward discount.
                          </p>
                        </div>
                      </div>
                    )}

                    <div className="flex items-center gap-3 pt-2">
                      <button
                        type="submit"
                        disabled={savingLoyalty}
                        className="bg-amber-500 hover:bg-amber-400 text-surface-950 font-bold px-6 py-2.5 rounded-xl transition-colors shadow-lg shadow-amber-500/20 disabled:opacity-50 text-sm cursor-pointer"
                      >
                        {savingLoyalty ? 'Saving...' : saveLoyaltySuccess ? 'Saved Successfully!' : 'Save Loyalty Rules'}
                      </button>
                    </div>
                  </form>
                </div>
                )}
              </section>


            )}

            <hr className="border-surface-700/50 my-10" />

            {/* Business Hours */}
            {canManage('canManageHours') && (
              <section>
                <div className="flex items-center justify-between gap-4 mb-6">
                  <div className="flex items-center gap-3 cursor-pointer select-none flex-1 min-w-0" onClick={() => toggleSection('hours')}>
                    <div className="w-12 h-12 rounded-xl bg-orange-500/10 flex items-center justify-center border border-orange-500/20 shrink-0">
                      <Calendar className="w-6 h-6 text-orange-500" />
                    </div>
                    <div>
                      <h2 className="text-2xl font-bold text-surface-100">Business Hours</h2>
                      <p className="text-surface-400 text-xs sm:text-sm">Configure availability for bookings and local delivery.</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleSection('hours')}
                    className="p-2 text-surface-400 hover:text-surface-200 hover:bg-surface-800 rounded-xl transition-colors border border-surface-800 cursor-pointer"
                    title={isSectionRetracted('hours') ? "Expand section" : "Collapse section"}
                  >
                    <ChevronDown className={`w-5 h-5 transition-transform duration-200 ${isSectionRetracted('hours') ? '' : 'rotate-180'}`} />
                  </button>
                </div>

                {!isSectionRetracted('hours') && (

              <div className="bg-surface-900 border border-surface-800 rounded-2xl p-6 shadow-xl">
                <form onSubmit={handleUpdateAvailability} className="space-y-4">
                  <div className="flex flex-col gap-4 bg-surface-950 p-4 rounded-xl border border-surface-800 mb-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="text-white font-bold">Booking Duration</h3>
                        <p className="text-sm text-surface-400">Default duration for new appointments</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          min="15"
                          max="240"
                          step="15"
                          value={availability.bookingDuration || 60}
                          onChange={(e) => setAvailability({ ...availability, bookingDuration: parseInt(e.target.value) || 60 })}
                          className="w-24 bg-surface-900 border border-surface-700 rounded-lg px-3 py-2 text-white focus:ring-2 focus:ring-orange-500 focus:border-transparent"
                        />
                        <span className="text-surface-400 text-sm">minutes</span>
                      </div>
                    </div>
                    
                    <div className="pt-4 border-t border-surface-800 space-y-4">
                      <div>
                        <div className="flex items-center justify-between">
                          <h3 className="text-white font-bold flex items-center gap-2">
                            <Calendar className="w-4 h-4 text-orange-400" />
                            Google Calendar Two-Way Sync
                          </h3>
                          <button
                            type="button"
                            onClick={handleTestCalendarSync}
                            disabled={testingCalendar}
                            className="text-xs px-3 py-1.5 rounded-lg bg-orange-500/20 text-orange-400 hover:bg-orange-500/30 border border-orange-500/30 flex items-center gap-1.5 transition-colors disabled:opacity-50 font-medium"
                          >
                            <RefreshCw className={`w-3.5 h-3.5 ${testingCalendar ? 'animate-spin' : ''}`} />
                            {testingCalendar ? 'Testing Sync...' : 'Test Calendar Sync'}
                          </button>
                        </div>
                        <p className="text-sm text-surface-400 mt-1">
                          Personal events and appointments on your Google Calendar will automatically block those time slots from client bookings in real-time.
                        </p>
                      </div>

                      {testCalendarResult && (
                        <div className={`p-3 rounded-lg text-sm border flex items-start gap-2.5 ${
                          testCalendarResult.success 
                            ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300' 
                            : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
                        }`}>
                          {testCalendarResult.success ? (
                            <CheckCircle2 className="w-5 h-5 flex-shrink-0 text-emerald-400 mt-0.5" />
                          ) : (
                            <AlertCircle className="w-5 h-5 flex-shrink-0 text-rose-400 mt-0.5" />
                          )}
                          <div className="space-y-1">
                            <p className="font-medium">{testCalendarResult.message}</p>
                            {testCalendarResult.busySlots && testCalendarResult.busySlots.length > 0 && (
                              <ul className="text-xs list-disc list-inside space-y-0.5 opacity-90">
                                {testCalendarResult.busySlots.map((slot, idx) => (
                                  <li key={idx}>
                                    {new Date(slot.start).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} - {new Date(slot.end).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>
                        </div>
                      )}

                      <div className="space-y-1.5">
                        <label className="text-xs font-semibold text-surface-300 uppercase tracking-wider block">
                          Your Google Calendar Account Email (Calendar ID)
                        </label>
                        <input
                          type="text"
                          placeholder="e.g. admin@seventy1.net"
                          value={availability.googleCalendarId || ''}
                          onChange={(e) => {
                            const val = e.target.value.trim();
                            if (val.startsWith('http://') || val.startsWith('https://')) {
                              // If user accidentally pastes an appointment URL, save URL separately and keep valid calendar email
                              setAvailability({ 
                                ...availability, 
                                googleCalendarId: 'admin@seventy1.net',
                                googleCalendarAppointmentUrl: val 
                              });
                            } else {
                              setAvailability({ ...availability, googleCalendarId: e.target.value });
                            }
                          }}
                          className="w-full bg-surface-900 border border-surface-700 rounded-lg px-4 py-2 text-white focus:ring-2 focus:ring-orange-500 focus:border-transparent text-sm"
                        />
                        <p className="text-xs text-surface-500">
                          Must be your Google account email address (e.g. <span className="text-surface-300 font-mono">{siteConfig.email || 'your-email@gmail.com'}</span>), <strong className="text-amber-400">not</strong> an appointment schedule link.
                        </p>
                      </div>

                      <div className="bg-surface-900/60 border border-surface-800 rounded-xl p-3.5 space-y-2">
                        <span className="text-xs font-medium text-surface-400 block">
                          Service Account Email (Share your calendar with this email in Google Calendar settings):
                        </span>
                        <div className="flex items-center gap-2 bg-surface-950 p-2.5 rounded-lg border border-surface-800/80">
                          <code className="text-xs text-orange-300 font-mono flex-1 select-all break-all">
                            {`firebase-adminsdk-fbsvc@${siteConfig.firebase?.projectId || 'services-95ecc'}.iam.gserviceaccount.com`}
                          </code>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard.writeText(`firebase-adminsdk-fbsvc@${siteConfig.firebase?.projectId || 'services-95ecc'}.iam.gserviceaccount.com`);
                              setCopiedServiceAccount(true);
                              setTimeout(() => setCopiedServiceAccount(false), 2000);
                            }}
                            className="p-1.5 rounded-md hover:bg-surface-800 text-surface-400 hover:text-white transition-colors"
                            title="Copy Service Account Email"
                          >
                            {copiedServiceAccount ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                          </button>
                        </div>
                        <span className="text-xs text-surface-500">
                          Permission needed: <span className="text-surface-300 font-medium">"Make changes to events"</span> (or "See all event details").
                        </span>
                      </div>
                    </div>
                  </div>

                  {['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'].map((day) => {
                    const dayKey = day as keyof typeof availability;
                    const dayData = availability[dayKey] as { isOpen: boolean, open: string, close: string };
                    if (!dayData || typeof dayData !== 'object') return null;
                    return (
                      <div key={day} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-surface-950 p-4 rounded-xl border border-surface-800">
                        <label className="flex items-center gap-3 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={dayData.isOpen}
                            onChange={(e) => setAvailability({
                              ...availability,
                              [dayKey]: { ...dayData, isOpen: e.target.checked }
                            })}
                            className="w-4 h-4 rounded border-surface-700 text-orange-500 focus:ring-orange-500 bg-surface-900"
                          />
                          <span className="text-surface-100 capitalize font-medium">{day}</span>
                        </label>
                        
                        {dayData.isOpen ? (
                          <div className="flex items-center gap-2">
                            <input
                              type="time"
                              value={dayData.open}
                              onChange={(e) => setAvailability({
                                ...availability,
                                [dayKey]: { ...dayData, open: e.target.value }
                              })}
                              className="bg-surface-900 border border-surface-800 rounded-lg px-3 py-1.5 text-surface-100 focus:outline-none focus:border-orange-500"
                            />
                            <span className="text-surface-500">to</span>
                            <input
                              type="time"
                              value={dayData.close}
                              onChange={(e) => setAvailability({
                                ...availability,
                                [dayKey]: { ...dayData, close: e.target.value }
                              })}
                              className="bg-surface-900 border border-surface-800 rounded-lg px-3 py-1.5 text-surface-100 focus:outline-none focus:border-orange-500"
                            />
                          </div>
                        ) : (
                          <span className="text-surface-500 text-sm">Closed</span>
                        )}
                      </div>
                    );
                  })}
                  
                  <div className="pt-4">
                    <button type="submit" className="bg-orange-500 hover:bg-orange-400 text-surface-900 font-medium px-6 py-2 rounded-lg transition-colors shadow-lg shadow-orange-500/20">
                      Save Business Hours
                    </button>
                  </div>
                </form>
              </div>
                )}
              </section>


            )}

            {/* Custom Role Manager */}
            {canManage('canManageRoles') && (
              <section>
                <div className="flex items-center justify-between gap-4 mb-6">
                  <div className="flex items-center gap-3 cursor-pointer select-none flex-1 min-w-0" onClick={() => toggleSection('roles')}>
                    <div className="w-12 h-12 rounded-xl bg-amber-500/10 flex items-center justify-center border border-amber-500/20 shrink-0">
                      <Key className="w-6 h-6 text-amber-500" />
                    </div>
                    <div>
                      <h2 className="text-2xl font-bold text-surface-100">Role Manager</h2>
                      <p className="text-surface-400 text-xs sm:text-sm">Create custom roles with granular permissions.</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleSection('roles')}
                    className="p-2 text-surface-400 hover:text-surface-200 hover:bg-surface-800 rounded-xl transition-colors border border-surface-800 cursor-pointer"
                    title={isSectionRetracted('roles') ? "Expand section" : "Collapse section"}
                  >
                    <ChevronDown className={`w-5 h-5 transition-transform duration-200 ${isSectionRetracted('roles') ? '' : 'rotate-180'}`} />
                  </button>
                </div>

                {!isSectionRetracted('roles') && (

                <div className="bg-surface-900 border border-surface-800 rounded-2xl overflow-hidden shadow-xl p-6">
                  
                  {!isCreatingRole ? (
                    <div>
                      <button 
                        onClick={() => {
                          setEditingRole({ id: '', name: '', permissions: { ...DEFAULT_PERMISSIONS } });
                          setIsCreatingRole(true);
                        }}
                        className="bg-amber-500 hover:bg-amber-400 text-surface-900 font-medium px-4 py-2 rounded-lg mb-6 transition-colors"
                      >
                        + Create Custom Role
                      </button>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {roles.map(r => (
                          <div key={r.id} className="bg-surface-950 border border-surface-800 rounded-xl p-4 flex justify-between items-center">
                            <div>
                              <h4 className="font-bold text-surface-100">{r.name}</h4>
                              <p className="text-xs text-surface-500">{Object.values(r.permissions).filter(Boolean).length} permissions active</p>
                            </div>
                            <div className="flex gap-2">
                              <button onClick={() => { setEditingRole(r); setIsCreatingRole(true); }} className="p-2 text-surface-400 hover:text-primary-400 transition-colors"><Edit2 className="w-4 h-4" /></button>
                              <button onClick={() => handleDeleteRole(r.id)} className="p-2 text-surface-400 hover:text-red-400 transition-colors"><Trash2 className="w-4 h-4" /></button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <form onSubmit={handleSaveRole} className="space-y-6">
                      <div>
                        <label className="block text-sm font-medium text-surface-400 mb-1">Role Title</label>
                        <input 
                          type="text" 
                          required
                          value={editingRole?.name}
                          onChange={(e) => setEditingRole(prev => prev ? {...prev, name: e.target.value} : null)}
                          placeholder="e.g. Cashier, Event Manager"
                          className="w-full max-w-md bg-surface-950 border border-surface-800 rounded-lg px-4 py-2 text-surface-100 focus:outline-none focus:border-amber-500 transition-colors"
                        />
                      </div>

                      <div>
                        <h4 className="font-bold text-surface-200 mb-3">Module Access</h4>
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                          {MODULE_PERMISSIONS.map(({ key, label }) => (
                            <label key={key} className="flex items-center gap-2 text-surface-300 text-sm hover:text-white cursor-pointer">
                              <input 
                                type="checkbox" 
                                checked={editingRole?.permissions[key] || false}
                                onChange={(e) => setEditingRole(prev => prev ? {...prev, permissions: {...prev.permissions, [key]: e.target.checked}} : null)}
                                className="w-4 h-4 rounded border-surface-700 bg-surface-950 text-amber-500 focus:ring-amber-500 focus:ring-offset-surface-900"
                              />
                              {label}
                            </label>
                          ))}
                        </div>
                      </div>

                      {/* Settings Granular Sub-Permissions */}
                      <div className="bg-surface-950 p-4 rounded-xl border border-surface-800 space-y-3">
                        <h4 className="font-bold text-amber-400 text-sm uppercase tracking-wider flex items-center gap-2">
                          <Settings className="w-4 h-4 text-amber-400" /> Settings Sub-Permissions (Granular Controls)
                        </h4>
                        <p className="text-xs text-surface-400">Specify which setting panels staff members can access if they have Settings enabled.</p>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
                          {SETTINGS_SUB_PERMISSIONS.map(({ key, label, description }) => (
                            <label key={key} className="flex items-start gap-2.5 bg-surface-900 p-3 rounded-lg border border-surface-800 cursor-pointer hover:border-amber-500/50 transition-colors">
                              <input 
                                type="checkbox" 
                                checked={editingRole?.permissions[key] || false}
                                onChange={(e) => setEditingRole(prev => prev ? {...prev, permissions: {...prev.permissions, [key]: e.target.checked}} : null)}
                                className="w-4 h-4 mt-0.5 rounded border-surface-700 bg-surface-950 text-amber-500 focus:ring-amber-500"
                              />
                              <div>
                                <div className="font-bold text-sm text-surface-100">{label}</div>
                                <div className="text-xs text-surface-400">{description}</div>
                              </div>
                            </label>
                          ))}
                        </div>
                      </div>

                      <div>
                        <h4 className="font-bold text-red-400 mb-3">Destructive Permissions (Danger)</h4>
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                          {['canDeleteEvents', 'canDeleteBookings', 'canDeleteOrders'].map(perm => (
                            <label key={perm} className="flex items-center gap-2 text-surface-300 text-sm">
                              <input 
                                type="checkbox" 
                                checked={editingRole?.permissions[perm as keyof CustomRole['permissions']] || false}
                                onChange={(e) => setEditingRole(prev => prev ? {...prev, permissions: {...prev.permissions, [perm]: e.target.checked}} : null)}
                                className="w-4 h-4 rounded border-surface-700 bg-surface-950 text-red-500 focus:ring-red-500 focus:ring-offset-surface-900"
                              />
                              {perm.replace('canDelete', 'Delete ')}
                            </label>
                          ))}
                        </div>
                      </div>

                      <div className="flex gap-3">
                        <button type="submit" className="bg-amber-500 hover:bg-amber-400 text-surface-900 font-medium px-6 py-2 rounded-lg transition-colors">
                          Save Role
                        </button>
                        <button type="button" onClick={() => setIsCreatingRole(false)} className="bg-surface-800 hover:bg-surface-700 text-surface-300 font-medium px-6 py-2 rounded-lg transition-colors">
                          Cancel
                        </button>
                      </div>
                    </form>
                  )}
                </div>
                )}
              </section>


            )}

            {/* Team Management */}
            {canManage('canManageTeam') && (
              <section>
                <div className="flex items-center justify-between gap-4 mb-6">
                  <div className="flex items-center gap-3 cursor-pointer select-none flex-1 min-w-0" onClick={() => toggleSection('team')}>
                    <div className="w-12 h-12 rounded-xl bg-indigo-500/10 flex items-center justify-center border border-indigo-500/20 shrink-0">
                      <Shield className="w-6 h-6 text-indigo-500" />
                    </div>
                    <div>
                      <h2 className="text-2xl font-bold text-surface-100">Team Management</h2>
                      <p className="text-surface-400 text-xs sm:text-sm">Add or remove staff and assign custom roles.</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleSection('team')}
                    className="p-2 text-surface-400 hover:text-surface-200 hover:bg-surface-800 rounded-xl transition-colors border border-surface-800 cursor-pointer"
                    title={isSectionRetracted('team') ? "Expand section" : "Collapse section"}
                  >
                    <ChevronDown className={`w-5 h-5 transition-transform duration-200 ${isSectionRetracted('team') ? '' : 'rotate-180'}`} />
                  </button>
                </div>

                {!isSectionRetracted('team') && (

              <div className="bg-surface-900 border border-surface-800 rounded-2xl overflow-hidden shadow-xl">
                <div className="p-6 border-b border-surface-800 bg-surface-800/20">
                  <h3 className="text-sm font-medium text-surface-300 mb-4 flex items-center gap-2">
                    <UserPlus className="w-4 h-4" /> Invite Team Member
                  </h3>
                  <form onSubmit={handleAddTeamMember} className="flex flex-col sm:flex-row gap-3">
                    <input 
                      type="email" 
                      required
                      value={newMemberEmail}
                      onChange={(e) => setNewMemberEmail(e.target.value)}
                      placeholder="Email Address"
                      className="flex-1 bg-surface-950 border border-surface-800 rounded-lg px-4 py-2 text-surface-100 focus:outline-none focus:border-indigo-500 transition-colors"
                    />
                    <select
                      value={newMemberRole}
                      onChange={(e) => setNewMemberRole(e.target.value)}
                      className="bg-surface-950 border border-surface-800 rounded-lg px-4 py-2 text-surface-100 focus:outline-none focus:border-indigo-500 outline-none w-full sm:w-auto"
                    >
                      {adminRole === 'owner' && <option value="owner">Owner (God Mode)</option>}
                      {roles.map(r => (
                        <option key={r.id} value={r.id}>{r.name}</option>
                      ))}
                    </select>
                    <button type="submit" className="bg-indigo-500 hover:bg-indigo-400 text-white font-medium px-6 py-2 rounded-lg transition-colors">
                      Add User
                    </button>
                  </form>
                </div>

                <div className="divide-y divide-surface-800">
                  {teamMembers.map((member: any) => {
                    const memberRoleObj = roles.find(r => r.id === member.role);
                    const roleName = member.role === 'owner' ? 'Owner' : (memberRoleObj?.name || 'Unknown Role');
                    const canRemoveMember = member.email !== adminEmail && (member.role !== 'owner' || adminRole === 'owner');
                    return (
                      <div key={member.id} className="p-4 flex items-center justify-between hover:bg-surface-800/30 transition-colors">
                        <div className="flex items-center gap-4">
                          <div className="relative w-10 h-10">
                            <div className="w-full h-full rounded-full bg-surface-800 flex items-center justify-center shadow-inner overflow-hidden border border-surface-700">
                              {member.photoURL ? (
                                <img src={member.photoURL} alt={member.displayName} className="w-full h-full object-cover" />
                              ) : (
                                <span className="text-surface-300 font-medium">{member.displayName?.charAt(0).toUpperCase()}</span>
                              )}
                            </div>
                            <div className={`absolute -bottom-1 -right-1 w-3.5 h-3.5 rounded-full border-2 border-surface-900 ${member.status === 'online' ? 'bg-green-500' : 'bg-surface-500'} z-10`}></div>
                          </div>
                          <div>
                            <p className="text-surface-100 font-medium">{member.displayName} {member.email === adminEmail && <span className="text-surface-500 text-xs ml-2">(You)</span>}</p>
                            <p className="text-surface-400 text-sm">
                              {member.email}
                              {member.status === 'offline' && member.lastActive?.toDate && (
                                <span className="ml-2 text-xs text-surface-500">• Last seen: {member.lastActive.toDate().toLocaleString([], {month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'})}</span>
                              )}
                            </p>
                          </div>
                        </div>
                        
                        <div className="flex items-center gap-4">
                          <span className={`px-2.5 py-1 rounded-full text-xs font-medium uppercase tracking-wider ${
                            member.role === 'owner' ? 'bg-primary-500/10 text-primary-500 border border-primary-500/20' : 'bg-surface-800 text-surface-400 border border-surface-700'
                          }`}>
                            {roleName}
                          </span>
                          
                          {canRemoveMember && (
                            <div className="flex gap-2">
                              <button 
                                onClick={() => handleRemoveTeamMember(member.email)}
                                className="p-2 text-surface-500 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors"
                                title="Remove User"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
                )}
              </section>


          )}
            
            {/* Advanced Database Admin */}
            {adminRole === 'owner' && (
              <section>
                <div className="flex items-center justify-between gap-4 mb-6">
                  <div className="flex items-center gap-3 cursor-pointer select-none flex-1 min-w-0" onClick={() => toggleSection('db_tools')}>
                    <div className="w-12 h-12 rounded-xl bg-red-500/10 flex items-center justify-center border border-red-500/20 shrink-0">
                      <Database className="w-6 h-6 text-red-500" />
                    </div>
                    <div>
                      <h2 className="text-2xl font-bold text-surface-100">Advanced Database Tools</h2>
                      <p className="text-red-400 text-xs sm:text-sm">Warning: These tools perform deep mutations on the live database. Use with caution.</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleSection('db_tools')}
                    className="p-2 text-surface-400 hover:text-surface-200 hover:bg-surface-800 rounded-xl transition-colors border border-surface-800 cursor-pointer"
                    title={isSectionRetracted('db_tools') ? "Expand section" : "Collapse section"}
                  >
                    <ChevronDown className={`w-5 h-5 transition-transform duration-200 ${isSectionRetracted('db_tools') ? '' : 'rotate-180'}`} />
                  </button>
                </div>

                {!isSectionRetracted('db_tools') && (
                
                <div className="bg-surface-900 border border-surface-800 rounded-2xl overflow-hidden shadow-xl p-6">
                  <button 
                    onClick={async () => {
                      if (window.confirm("Are you sure you want to run the Customer Merge utility? This will merge duplicate CRM entries.")) {
                        try {
                          const res = await executeMerge();
                          alert(`Merge complete! Merged ${res.mergedCount} clients and removed ${res.deletedCount} duplicates.`);
                        } catch (err) {
                          console.error(err);
                          alert("Failed to run merge utility.");
                        }
                      }
                    }}
                    className="w-full sm:w-auto bg-red-500 hover:bg-red-600 text-white font-bold py-2 px-4 rounded-xl transition-colors"
                  >
                    Run Customer Merge Utility
                  </button>
                </div>
                )}
              </section>


            )}

            {/* Data Exports */}
            {adminRole === 'owner' && (
              <section className="mt-12">
                <div className="flex items-center justify-between gap-4 mb-6">
                  <div className="flex items-center gap-3 cursor-pointer select-none flex-1 min-w-0" onClick={() => toggleSection('exports')}>
                    <div className="w-12 h-12 rounded-xl bg-green-500/10 flex items-center justify-center border border-green-500/20 shrink-0">
                      <Download className="w-6 h-6 text-green-500" />
                    </div>
                    <div>
                      <h2 className="text-2xl font-bold text-surface-100">Data Exports</h2>
                      <p className="text-surface-400 text-xs sm:text-sm">Sync database to external services.</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleSection('exports')}
                    className="p-2 text-surface-400 hover:text-surface-200 hover:bg-surface-800 rounded-xl transition-colors border border-surface-800 cursor-pointer"
                    title={isSectionRetracted('exports') ? "Expand section" : "Collapse section"}
                  >
                    <ChevronDown className={`w-5 h-5 transition-transform duration-200 ${isSectionRetracted('exports') ? '' : 'rotate-180'}`} />
                  </button>
                </div>

                {!isSectionRetracted('exports') && (
                
                <div className="bg-surface-900 border border-surface-800 rounded-2xl overflow-hidden shadow-xl p-6">
                  <button 
                    onClick={async () => {
                      try {
                        alert("Starting Google Sheets Sync...");
                        const token = await auth.currentUser?.getIdToken();
                        const res = await fetch('/api/sync-sheets', { 
                          method: 'POST',
                          headers: { 
                            'Authorization': `Bearer ${token}` 
                          }
                        });
                        const data = await res.json();
                        if (data.success) {
                          alert("Sync complete! Your Google Sheet has been updated.");
                        } else {
                          alert(`Sync failed: ${data.error}`);
                        }
                      } catch (err) {
                        console.error(err);
                        alert("Failed to run Google Sheets Sync.");
                      }
                    }}
                    className="w-full sm:w-auto bg-green-500 hover:bg-green-600 text-white font-bold py-2 px-4 rounded-xl transition-colors"
                  >
                    Sync to Google Sheets
                  </button>
                </div>
                )}
              </section>


            )}

                        {/* 1. Dynamic Module Visibility & Access Control Section (Owner Only) */}
            {adminRole === 'owner' && (
              <section className="mt-12">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
                  <div className="flex items-center gap-3 cursor-pointer select-none" onClick={toggleModulesRetracted}>
                    <div className="w-12 h-12 rounded-xl bg-amber-500/10 flex items-center justify-center border border-amber-500/20 shrink-0">
                      <Lock className="w-6 h-6 text-amber-500" />
                    </div>
                    <div>
                      <h2 className="text-xl sm:text-2xl font-bold text-surface-100 flex items-center gap-2">
                        Module Visibility & Access Control
                      </h2>
                      <p className="text-xs sm:text-sm text-surface-400">
                        Dynamically reads system modules from siteConfig & custom modules. Control Owner-Only restriction and dashboard visibility.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
                    <button
                      type="button"
                      onClick={() => toggleSection('modules')}
                      className="p-2 text-surface-400 hover:text-surface-200 hover:bg-surface-800 rounded-xl transition-colors border border-surface-800 cursor-pointer"
                      title={isSectionRetracted('modules') ? "Expand section" : "Collapse section"}
                    >
                      <ChevronDown className={`w-5 h-5 transition-transform duration-200 ${isSectionRetracted('modules') ? '' : 'rotate-180'}`} />
                    </button>
                    {!isModulesRetracted && allowCustomModules !== false && (
                      <button
                        type="button"
                        onClick={() => setShowAddModuleModal(true)}
                        className="flex items-center gap-2 px-4 py-2.5 bg-surface-800 hover:bg-surface-700 text-surface-200 border border-surface-700 font-medium rounded-xl transition-all text-sm"
                      >
                        <Plus className="w-4 h-4 text-amber-400" />
                        Add Custom Module
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleSaveModuleSettings}
                      disabled={savingModules}
                      className="flex items-center justify-center gap-2 px-5 py-2.5 bg-amber-500 hover:bg-amber-400 text-surface-950 font-bold rounded-xl transition-all shadow-lg shadow-amber-500/20 disabled:opacity-50"
                    >
                      {savingModules ? (
                        <RefreshCw className="w-4 h-4 animate-spin" />
                      ) : saveModulesSuccess ? (
                        <Check className="w-4 h-4 text-emerald-900" />
                      ) : (
                        <Save className="w-4 h-4" />
                      )}
                      {saveModulesSuccess ? 'Settings Saved!' : 'Save Module Visibility'}
                    </button>
                  </div>
                </div>

                {!isModulesRetracted && (
                  <>

                {/* Add Custom Module Modal */}
                {showAddModuleModal && allowCustomModules !== false && (
                  <div className="mb-6 p-6 bg-surface-900 border border-amber-500/40 rounded-2xl shadow-2xl">
                    <div className="flex items-center justify-between pb-3 mb-4 border-b border-surface-800">
                      <h3 className="text-lg font-bold text-surface-100 flex items-center gap-2">
                        <Layers className="w-5 h-5 text-amber-400" /> Register New Dynamic Client Module
                      </h3>
                      <button onClick={() => setShowAddModuleModal(false)} className="text-surface-400 hover:text-surface-100">
                        <X className="w-5 h-5" />
                      </button>
                    </div>
                    <form onSubmit={handleAddCustomModule} className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div>
                        <label className="block text-xs font-mono text-surface-400 mb-1">Module ID (e.g. affiliates)</label>
                        <input
                          type="text"
                          required
                          value={newModuleId}
                          onChange={(e) => setNewModuleId(e.target.value)}
                          placeholder="client_feature"
                          className="w-full bg-surface-950 border border-surface-800 rounded-lg px-3 py-2 text-sm text-surface-100 font-mono focus:border-amber-500 outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-mono text-surface-400 mb-1">Display Label</label>
                        <input
                          type="text"
                          required
                          value={newModuleLabel}
                          onChange={(e) => setNewModuleLabel(e.target.value)}
                          placeholder="Affiliate Portal"
                          className="w-full bg-surface-950 border border-surface-800 rounded-lg px-3 py-2 text-sm text-surface-100 focus:border-amber-500 outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-mono text-surface-400 mb-1">Description</label>
                        <input
                          type="text"
                          value={newModuleDesc}
                          onChange={(e) => setNewModuleDesc(e.target.value)}
                          placeholder="Client partner referrals & payouts"
                          className="w-full bg-surface-950 border border-surface-800 rounded-lg px-3 py-2 text-sm text-surface-100 focus:border-amber-500 outline-none"
                        />
                      </div>
                      <div className="sm:col-span-3 flex justify-end gap-3 mt-2">
                        <button
                          type="button"
                          onClick={() => setShowAddModuleModal(false)}
                          className="px-4 py-2 bg-surface-800 hover:bg-surface-700 text-surface-300 rounded-xl text-sm"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          className="px-5 py-2 bg-amber-500 hover:bg-amber-400 text-surface-950 font-bold rounded-xl text-sm shadow-lg shadow-amber-500/20"
                        >
                          Add Module
                        </button>
                      </div>
                    </form>
                  </div>
                )}

                <div className="bg-surface-900 border border-surface-800 rounded-2xl overflow-hidden shadow-xl">
                  <div className="p-4 bg-surface-850/60 border-b border-surface-800 text-xs text-surface-400 flex items-center justify-between">
                    <span>Automatically lists all authorized modules from your license in real time.</span>
                    <span className="font-mono text-amber-400 font-medium">Auto-configured in Dashboard</span>
                  </div>

                  <div className="divide-y divide-surface-800">
                    {[...getSystemModules(), ...(customModules || []).map(m => ({ ...m, category: 'Custom Module', isBuiltin: false }))]
                      .filter(mod => {
                        const effective = allowedModules || getLicensedModules();
                        if (effective && Array.isArray(effective) && effective.length > 0) {
                          return mod.id === 'settings' || effective.includes(mod.id);
                        }
                        return true; // Grandfathered / Full Access
                      })
                      .map((mod) => {
                      const isSettings = mod.id === 'settings';
                      const isOwnerOnly = !!(ownerOnlyModules && ownerOnlyModules[mod.id]);
                      const isHidden = !isSettings && !!(hiddenModules && hiddenModules[mod.id]);

                      return (
                        <div key={mod.id} className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-surface-800/30 transition-colors">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2.5 flex-wrap">
                              <span className="font-medium text-surface-100 text-sm md:text-base">{mod.label}</span>
                              <span className="text-xs font-mono text-surface-500 bg-surface-950 px-2 py-0.5 rounded border border-surface-800">id: {mod.id}</span>
                              <span className="text-xs text-surface-400 bg-surface-800 px-2 py-0.5 rounded">{mod.category}</span>
                              {!mod.isBuiltin && (
                                <span className="text-xs bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 px-2 py-0.5 rounded-full font-semibold">Custom</span>
                              )}
                              {isOwnerOnly && (
                                <span className="text-xs bg-amber-500/10 text-amber-400 border border-amber-500/20 px-2 py-0.5 rounded-full flex items-center gap-1 font-semibold">
                                  <Lock className="w-3 h-3" /> Owner Only
                                </span>
                              )}
                              {isHidden && (
                                <span className="text-xs bg-red-500/10 text-red-400 border border-red-500/20 px-2 py-0.5 rounded-full flex items-center gap-1 font-semibold">
                                  <EyeOff className="w-3 h-3" /> Hidden from Dashboard
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-surface-400 mt-1">{mod.desc}</p>
                            {MODULE_SERVICE_REQUIREMENTS[mod.id] && MODULE_SERVICE_REQUIREMENTS[mod.id].length > 0 && (
                              <div className="flex items-center gap-1.5 flex-wrap mt-2">
                                <span className="text-[11px] font-mono text-surface-500">Requires to operate:</span>
                                {MODULE_SERVICE_REQUIREMENTS[mod.id].map(req => (
                                  <span key={req.key} className="inline-flex items-center gap-1 text-[10px] font-mono bg-surface-950 text-surface-300 border border-surface-800 px-2 py-0.5 rounded-md">
                                    <span className="w-1.5 h-1.5 rounded-full bg-sky-400"></span>
                                    {req.name}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>

                          <div className="flex items-center gap-3 shrink-0 self-end md:self-auto flex-wrap sm:flex-nowrap">
                            {/* Toggle 1: Owner Only */}
                            <button
                              type="button"
                              role="switch"
                              aria-checked={isOwnerOnly}
                              onClick={() => {
                                setOwnerOnlyModules(prev => ({
                                  ...(prev || {}),
                                  [mod.id]: !isOwnerOnly
                                }));
                              }}
                              className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border transition-all cursor-pointer ${
                                isOwnerOnly
                                  ? 'bg-amber-500/10 border-amber-500/40 text-amber-300'
                                  : 'bg-surface-950/70 border-surface-800 text-surface-400 hover:border-surface-700'
                              }`}
                              title="Restrict visibility to Owner role only"
                            >
                              <Lock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                              <span className="text-xs font-medium">Owner Only</span>
                              <div className={`w-8 h-4 rounded-full transition-colors relative flex items-center p-0.5 shrink-0 ${
                                isOwnerOnly ? 'bg-amber-500 justify-end' : 'bg-surface-700 justify-start'
                              }`}>
                                <div className="w-3 h-3 bg-white rounded-full shadow-sm"></div>
                              </div>
                            </button>

                            {/* Toggle 2: Dashboard Visibility */}
                            <button
                              type="button"
                              role="switch"
                              aria-checked={!isHidden}
                              disabled={isSettings}
                              onClick={() => {
                                if (isSettings) return;
                                setHiddenModules(prev => ({
                                  ...(prev || {}),
                                  [mod.id]: !isHidden
                                }));
                              }}
                              className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border transition-all ${
                                isSettings
                                  ? 'opacity-60 cursor-not-allowed bg-surface-950/40 border-surface-800 text-surface-400'
                                  : isHidden
                                  ? 'bg-red-500/10 border-red-500/30 text-red-400 cursor-pointer hover:border-red-500/50'
                                  : 'bg-emerald-500/10 border-emerald-500/40 text-emerald-300 cursor-pointer hover:border-emerald-500/60'
                              }`}
                              title={isSettings ? "Settings is required for system configuration" : "Toggle visibility in dashboard sidebar and menu"}
                            >
                              {!isHidden ? <Eye className="w-3.5 h-3.5 text-emerald-400 shrink-0" /> : <EyeOff className="w-3.5 h-3.5 text-red-400 shrink-0" />}
                              <span className="text-xs font-medium">{!isHidden ? 'Visible' : 'Hidden'}</span>
                              <div className={`w-8 h-4 rounded-full transition-colors relative flex items-center p-0.5 shrink-0 ${
                                !isHidden ? 'bg-emerald-500 justify-end' : 'bg-surface-700 justify-start'
                              }`}>
                                <div className="w-3 h-3 bg-white rounded-full shadow-sm"></div>
                              </div>
                            </button>

                            {!mod.isBuiltin && (
                              <button
                                type="button"
                                onClick={() => handleDeleteCustomModule(mod.id)}
                                className="p-1.5 text-surface-500 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors cursor-pointer"
                                title="Remove Custom Module"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
                </>
                )}
              </section>


            )}

            {/* 2. Dynamic Homepage Navigation & Hamburger Menu Visibility Section */}
            {adminRole === 'owner' && (
              <section className="mt-12">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
                  <div className="flex items-center gap-3 cursor-pointer select-none" onClick={toggleNavRetracted}>
                    <div className="w-12 h-12 rounded-xl bg-primary-500/10 flex items-center justify-center border border-primary-500/20 shrink-0">
                      <MenuIcon className="w-6 h-6 text-primary-500" />
                    </div>
                    <div>
                      <h2 className="text-xl sm:text-2xl font-bold text-surface-100 flex items-center gap-2">
                        Homepage Navigation & Menu
                      </h2>
                      <p className="text-xs sm:text-sm text-surface-400">
                        Dynamically reads pages from siteConfig & custom client links. Toggles propagate instantly to homepage navbar & mobile menu.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
                    <button
                      type="button"
                      onClick={() => toggleSection('navigation')}
                      className="p-2 text-surface-400 hover:text-surface-200 hover:bg-surface-800 rounded-xl transition-colors border border-surface-800 cursor-pointer"
                      title={isSectionRetracted('navigation') ? "Expand section" : "Collapse section"}
                    >
                      <ChevronDown className={`w-5 h-5 transition-transform duration-200 ${isSectionRetracted('navigation') ? '' : 'rotate-180'}`} />
                    </button>
                    {!isNavRetracted && (
                      <button
                        type="button"
                        onClick={() => setShowAddNavModal(true)}
                        className="flex items-center gap-2 px-4 py-2.5 bg-surface-800 hover:bg-surface-700 text-surface-200 border border-surface-700 font-medium rounded-xl transition-all text-sm"
                      >
                        <Plus className="w-4 h-4 text-primary-400" />
                        Add Navigation Link
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleSaveHomepageNav}
                      disabled={savingNav}
                      className="flex items-center justify-center gap-2 px-5 py-2.5 bg-primary-500 hover:bg-primary-400 text-surface-950 font-bold rounded-xl transition-all shadow-lg shadow-primary-500/20 disabled:opacity-50"
                    >
                      {savingNav ? (
                        <RefreshCw className="w-4 h-4 animate-spin" />
                      ) : saveNavSuccess ? (
                        <Check className="w-4 h-4 text-emerald-900" />
                      ) : (
                        <Save className="w-4 h-4" />
                      )}
                      {saveNavSuccess ? 'Navigation Saved!' : 'Save Navigation Visibility'}
                    </button>
                  </div>
                </div>

                {!isNavRetracted && (
                  <>

                {/* Add Custom Navigation Link Modal */}
                {showAddNavModal && (
                  <div className="mb-6 p-6 bg-surface-900 border border-primary-500/40 rounded-2xl shadow-2xl">
                    <div className="flex items-center justify-between pb-3 mb-4 border-b border-surface-800">
                      <h3 className="text-lg font-bold text-surface-100 flex items-center gap-2">
                        <Globe className="w-5 h-5 text-primary-400" /> Add Dynamic Navigation Link
                      </h3>
                      <button onClick={() => setShowAddNavModal(false)} className="text-surface-400 hover:text-surface-100">
                        <X className="w-5 h-5" />
                      </button>
                    </div>
                    <form onSubmit={handleAddCustomNavLink} className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                      <div>
                        <label className="block text-xs font-mono text-surface-400 mb-1">ID (e.g. podcast)</label>
                        <input
                          type="text"
                          required
                          value={newNavId}
                          onChange={(e) => setNewNavId(e.target.value)}
                          placeholder="podcast"
                          className="w-full bg-surface-950 border border-surface-800 rounded-lg px-3 py-2 text-sm text-surface-100 font-mono focus:border-primary-500 outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-mono text-surface-400 mb-1">Display Label</label>
                        <input
                          type="text"
                          required
                          value={newNavLabel}
                          onChange={(e) => setNewNavLabel(e.target.value)}
                          placeholder="Podcast & Media"
                          className="w-full bg-surface-950 border border-surface-800 rounded-lg px-3 py-2 text-sm text-surface-100 focus:border-primary-500 outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-mono text-surface-400 mb-1">Destination Path / URL</label>
                        <input
                          type="text"
                          required
                          value={newNavPath}
                          onChange={(e) => setNewNavPath(e.target.value)}
                          placeholder="/podcast or https://..."
                          className="w-full bg-surface-950 border border-surface-800 rounded-lg px-3 py-2 text-sm text-surface-100 focus:border-primary-500 outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-mono text-surface-400 mb-1">Description</label>
                        <input
                          type="text"
                          value={newNavDesc}
                          onChange={(e) => setNewNavDesc(e.target.value)}
                          placeholder="Weekly client interviews"
                          className="w-full bg-surface-950 border border-surface-800 rounded-lg px-3 py-2 text-sm text-surface-100 focus:border-primary-500 outline-none"
                        />
                      </div>
                      <div className="sm:col-span-4 flex justify-end gap-3 mt-2">
                        <button
                          type="button"
                          onClick={() => setShowAddNavModal(false)}
                          className="px-4 py-2 bg-surface-800 hover:bg-surface-700 text-surface-300 rounded-xl text-sm"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          className="px-5 py-2 bg-primary-500 hover:bg-primary-400 text-surface-950 font-bold rounded-xl text-sm shadow-lg shadow-primary-500/20"
                        >
                          Add Navigation Link
                        </button>
                      </div>
                    </form>
                  </div>
                )}

                <div className="bg-surface-900 border border-surface-800 rounded-2xl overflow-hidden shadow-xl">
                  <div className="p-4 bg-surface-850/60 border-b border-surface-800 text-xs text-surface-400 flex items-center justify-between">
                    <span>Dynamic menu items render in desktop navbar and mobile hamburger menu automatically.</span>
                    <span className="font-mono text-primary-400 font-medium">Collection: settings/homepage_nav</span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:gap-px bg-surface-800">
                    {[...getBaseNavItems(), ...(customNavItems || []).map(n => ({ ...n, isBuiltin: false }))].map((item) => {
                      const isVisible = navVisibleItems ? navVisibleItems[item.id] !== false : true;

                      return (
                        <div key={item.id} className="p-4 bg-surface-900 flex items-center justify-between gap-4 hover:bg-surface-850/80 transition-colors">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-medium text-surface-100 text-sm">{item.label}</span>
                              <span className="text-xs font-mono text-surface-500 bg-surface-950 px-1.5 py-0.5 rounded border border-surface-800">{item.id}</span>
                              {item.path && <span className="text-xs text-surface-400 font-mono truncate">{item.path}</span>}
                              {!item.isBuiltin && (
                                <span className="text-xs bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 px-1.5 py-0.5 rounded-full font-semibold">Custom</span>
                              )}
                            </div>
                            <p className="text-xs text-surface-400 mt-1 truncate">{item.desc}</p>
                          </div>

                          <div className="flex items-center gap-3 shrink-0">
                            <button
                              type="button"
                              role="switch"
                              aria-checked={isVisible}
                              onClick={() => {
                                setNavVisibleItems(prev => ({
                                  ...(prev || {}),
                                  [item.id]: !isVisible
                                }));
                              }}
                              className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border transition-all cursor-pointer ${
                                isVisible
                                  ? 'bg-primary-500/10 border-primary-500/40 text-primary-300 hover:border-primary-500/60'
                                  : 'bg-surface-950/70 border-surface-800 text-surface-400 hover:border-surface-700'
                              }`}
                              title={isVisible ? "Currently visible in menu" : "Currently hidden from menu"}
                            >
                              <span className="text-xs font-semibold">
                                {isVisible ? 'Shown' : 'Hidden'}
                              </span>
                              <div className={`w-8 h-4 rounded-full transition-colors relative flex items-center p-0.5 shrink-0 ${
                                isVisible ? 'bg-primary-500 justify-end' : 'bg-surface-700 justify-start'
                              }`}>
                                <div className="w-3 h-3 bg-white rounded-full shadow-sm"></div>
                              </div>
                            </button>

                            {!item.isBuiltin && (
                              <button
                                type="button"
                                onClick={() => handleDeleteCustomNavLink(item.id)}
                                className="p-1.5 text-surface-500 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors cursor-pointer"
                                title="Remove Link"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
                </>
                )}
              </section>


            )}

            {/* Dynamic Business Identity & Branding Section */}
            {adminRole === 'owner' && (
              <section className="mt-12">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
                  <div className="flex items-center gap-3 cursor-pointer select-none" onClick={toggleBrandingRetracted}>
                    <div className="w-12 h-12 rounded-xl bg-amber-500/10 flex items-center justify-center border border-amber-500/20 shrink-0">
                      <Building2 className="w-6 h-6 text-amber-400" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h2 className="text-xl sm:text-2xl font-bold text-surface-100 flex items-center gap-2">
                          Business Identity & Dynamic Branding
                        </h2>
                        <span className="text-xs bg-amber-500/20 text-amber-300 border border-amber-500/30 font-mono px-2 py-0.5 rounded-full">
                          Dynamic Cloud Sync
                        </span>
                        
                      </div>
                      <p className="text-xs sm:text-sm text-surface-400">
                        Customize your business name, legal entity, and contact numbers. Live-synced across Video Rooms, invites, and notifications. 100% immune to git upstream updates.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
                    <button
                      type="button"
                      onClick={() => toggleSection('branding')}
                      className="p-2 text-surface-400 hover:text-surface-200 hover:bg-surface-800 rounded-xl transition-colors border border-surface-800 cursor-pointer"
                      title={isSectionRetracted('branding') ? "Expand section" : "Collapse section"}
                    >
                      <ChevronDown className={`w-5 h-5 transition-transform duration-200 ${isSectionRetracted('branding') ? '' : 'rotate-180'}`} />
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveBranding}
                      disabled={savingBranding}
                      className="flex items-center justify-center gap-2 px-5 py-2.5 bg-amber-500 hover:bg-amber-400 text-surface-950 font-bold rounded-xl transition-all shadow-lg shadow-amber-500/20 disabled:opacity-50 cursor-pointer"
                    >
                      {savingBranding ? (
                        <RefreshCw className="w-4 h-4 animate-spin" />
                      ) : saveBrandingSuccess ? (
                        <>
                          <Check className="w-4 h-4 text-surface-950 stroke-[3]" />
                          <span>Branding Saved!</span>
                        </>
                      ) : (
                        <>
                          <Save className="w-4 h-4" />
                          <span>Save Branding</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {!isBrandingRetracted && (
                  <div className="bg-surface-900 border border-surface-800 rounded-2xl p-6 shadow-xl space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      {/* Business Display Name */}
                      <div>
                        <label className="block text-xs font-semibold uppercase tracking-wider text-surface-400 mb-1.5">
                          Business Display Name
                        </label>
                        <input
                          type="text"
                          value={brandingName}
                          onChange={(e) => setBrandingName(e.target.value)}
                          placeholder="e.g. Acme Studio"
                          className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-surface-100 text-sm focus:outline-none focus:border-amber-500"
                        />
                        <p className="text-[11px] text-surface-500 mt-1">Displayed in Video Call rooms, navigation headers, and SMS invites.</p>
                      </div>

                      {/* Corporate / Legal Entity Name */}
                      <div>
                        <label className="block text-xs font-semibold uppercase tracking-wider text-surface-400 mb-1.5">
                          Legal Entity Name
                        </label>
                        <input
                          type="text"
                          value={brandingLegalName}
                          onChange={(e) => setBrandingLegalName(e.target.value)}
                          placeholder="e.g. Acme Studio LLC"
                          className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-surface-100 text-sm focus:outline-none focus:border-amber-500"
                        />
                        <p className="text-[11px] text-surface-500 mt-1">Displayed on formal contracts, invoices, and Video Call room footers.</p>
                      </div>

                      {/* Tagline */}
                      <div className="md:col-span-2">
                        <label className="block text-xs font-semibold uppercase tracking-wider text-surface-400 mb-1.5">
                          Tagline / Slogan
                        </label>
                        <input
                          type="text"
                          value={brandingTagline}
                          onChange={(e) => setBrandingTagline(e.target.value)}
                          placeholder="e.g. Modern Digital Infrastructure & Creative Systems"
                          className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-surface-100 text-sm focus:outline-none focus:border-amber-500"
                        />
                      </div>

                      {/* Public Contact Phone */}
                      <div>
                        <label className="block text-xs font-semibold uppercase tracking-wider text-surface-400 mb-1.5">
                          Primary Business Phone
                        </label>
                        <input
                          type="text"
                          value={brandingPhone}
                          onChange={(e) => setBrandingPhone(e.target.value)}
                          placeholder="e.g. (555) 000-0000"
                          className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-surface-100 text-sm focus:outline-none focus:border-amber-500"
                        />
                        <div className="mt-2.5 flex items-center gap-2">
                          <input
                            type="checkbox"
                            id="brandingIsTextable"
                            checked={brandingIsTextable}
                            onChange={(e) => setBrandingIsTextable(e.target.checked)}
                            className="rounded border-surface-700 bg-surface-950 text-amber-500 focus:ring-0 w-4 h-4 cursor-pointer"
                          />
                          <label htmlFor="brandingIsTextable" className="text-xs text-surface-300 cursor-pointer select-none">
                            This number can receive SMS text messages (uncheck if landline)
                          </label>
                        </div>
                      </div>

                      {/* Dedicated SMS Phone (if different) */}
                      <div>
                        <label className="block text-xs font-semibold uppercase tracking-wider text-surface-400 mb-1.5">
                          Dedicated SMS / Text Number <span className="text-surface-500 normal-case font-normal">(Optional)</span>
                        </label>
                        <input
                          type="text"
                          value={brandingSmsPhone}
                          onChange={(e) => setBrandingSmsPhone(e.target.value)}
                          placeholder="Leave blank if primary number is textable"
                          className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-surface-100 text-sm focus:outline-none focus:border-amber-500"
                        />
                        <p className="text-[11px] text-surface-500 mt-1">If set, AI and contact buttons route text messages to this number instead of calling.</p>
                      </div>

                      {/* Public Contact Email */}
                      <div>
                        <label className="block text-xs font-semibold uppercase tracking-wider text-surface-400 mb-1.5">
                          Public Contact Email
                        </label>
                        <input
                          type="email"
                          value={brandingEmail}
                          onChange={(e) => setBrandingEmail(e.target.value)}
                          placeholder="contact@yourdomain.com"
                          className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-surface-100 text-sm focus:outline-none focus:border-amber-500"
                        />
                      </div>

                      {/* Custom Logo URL */}
                      <div>
                        <label className="block text-xs font-semibold uppercase tracking-wider text-surface-400 mb-1.5">
                          Custom Logo URL or Image Path <span className="text-surface-500 normal-case font-normal">(Optional)</span>
                        </label>
                        <input
                          type="text"
                          value={brandingLogo}
                          onChange={(e) => setBrandingLogo(e.target.value)}
                          placeholder="e.g. /images/logo.png or https://..."
                          className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-surface-100 text-sm focus:outline-none focus:border-amber-500"
                        />
                        {brandingLogo && (
                          <div className="mt-2 flex items-center gap-2">
                            <span className="text-[11px] text-surface-500">Preview:</span>
                            <img src={brandingLogo} alt="Logo Preview" className="h-6 w-auto object-contain max-w-[100px] rounded" onError={(e) => { (e.target as HTMLElement).style.display = 'none'; }} />
                          </div>
                        )}
                      </div>

                      {/* Physical Address Section */}
                      <div className="md:col-span-2 pt-4 border-t border-surface-800">
                        <div className="flex items-center gap-2 mb-3">
                          <MapPin className="w-4 h-4 text-amber-400" />
                          <h4 className="text-xs font-bold uppercase tracking-wider text-surface-200">
                            Physical Headquarters / Studio Address
                          </h4>
                          <span className="text-[10px] text-surface-500 font-mono">
                            Live-synced across In-Person Bookings, Google Maps directions, and legal policies
                          </span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                          <div className="sm:col-span-2 md:col-span-2">
                            <label className="block text-[11px] font-semibold uppercase tracking-wider text-surface-400 mb-1">
                              Street Address
                            </label>
                            <AddressAutocompleteInput
                              value={brandingStreet}
                              onChange={(e) => setBrandingStreet(e.target.value)}
                              onAddressSelect={(parsed) => {
                                setBrandingStreet(parsed.street || parsed.fullAddress);
                                if (parsed.city) setBrandingCity(parsed.city);
                                if (parsed.state) setBrandingState(parsed.state);
                                if (parsed.zip) setBrandingZip(parsed.zip);
                              }}
                              placeholder="e.g. 123 Business Way, Suite 100"
                              className="w-full bg-surface-950 border border-surface-800 rounded-xl py-2 text-surface-100 text-sm focus:outline-none focus:border-amber-500"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-semibold uppercase tracking-wider text-surface-400 mb-1">
                              City
                            </label>
                            <input
                              type="text"
                              value={brandingCity}
                              onChange={(e) => setBrandingCity(e.target.value)}
                              placeholder="e.g. Newark"
                              className="w-full bg-surface-950 border border-surface-800 rounded-xl px-3.5 py-2 text-surface-100 text-sm focus:outline-none focus:border-amber-500"
                            />
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <label className="block text-[11px] font-semibold uppercase tracking-wider text-surface-400 mb-1">
                                State
                              </label>
                              <input
                                type="text"
                                value={brandingState}
                                onChange={(e) => setBrandingState(e.target.value)}
                                placeholder="NJ"
                                maxLength={2}
                                className="w-full bg-surface-950 border border-surface-800 rounded-xl px-3 py-2 text-surface-100 text-sm uppercase focus:outline-none focus:border-amber-500"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-semibold uppercase tracking-wider text-surface-400 mb-1">
                                ZIP Code
                              </label>
                              <input
                                type="text"
                                value={brandingZip}
                                onChange={(e) => setBrandingZip(e.target.value)}
                                placeholder="07102"
                                className="w-full bg-surface-950 border border-surface-800 rounded-xl px-3 py-2 text-surface-100 text-sm focus:outline-none focus:border-amber-500"
                              />
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </section>


            )}

            {/* Admin Appearance & Personalization Section */}
            {adminRole === 'owner' && (
              <section className="mt-12">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
                  <div className="flex items-center gap-3 cursor-pointer select-none" onClick={toggleAppearanceRetracted}>
                    <div className="w-12 h-12 rounded-xl bg-violet-500/10 flex items-center justify-center border border-violet-500/20 shrink-0">
                      <Sparkles className="w-6 h-6 text-violet-400" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h2 className="text-xl sm:text-2xl font-bold text-surface-100 flex items-center gap-2">
                          Admin Theme & Appearance
                        </h2>
                        <span className="text-xs font-mono px-2 py-0.5 rounded-full border bg-violet-500/20 text-violet-300 border-violet-500/30">
                          Immune to Upstream Syncs
                        </span>
                      </div>
                      <p className="text-surface-400 text-xs sm:text-sm">
                        Personalize dashboard accent colors, command center header banner, and layout styling.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => toggleSection('appearance')}
                      className="p-2 text-surface-400 hover:text-surface-200 hover:bg-surface-800 rounded-xl transition-colors border border-surface-800 cursor-pointer"
                      title={isSectionRetracted('appearance') ? "Expand section" : "Collapse section"}
                    >
                      <ChevronDown className={`w-5 h-5 transition-transform duration-200 ${isSectionRetracted('appearance') ? '' : 'rotate-180'}`} />
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveAppearanceSettings}
                      disabled={savingAppearance}
                      className="flex items-center justify-center gap-2 px-5 py-2.5 bg-violet-600 hover:bg-violet-500 text-white font-bold rounded-xl transition-all shadow-lg shadow-violet-600/20 disabled:opacity-50 cursor-pointer"
                    >
                      {savingAppearance ? (
                        <RefreshCw className="w-4 h-4 animate-spin" />
                      ) : saveAppearanceSuccess ? (
                        <>
                          <Check className="w-4 h-4 text-white" />
                          <span>Appearance Saved!</span>
                        </>
                      ) : (
                        <>
                          <Save className="w-4 h-4" />
                          <span>Save Appearance</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {!isAppearanceRetracted && (
                  <div className="bg-surface-900 border border-surface-800 rounded-2xl p-6 shadow-xl space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      {/* Theme Accent Color */}
                      <div className="md:col-span-2">
                        <label className="block text-xs font-semibold uppercase tracking-wider text-surface-400 mb-2">
                          Dashboard Primary Accent Theme
                        </label>
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
                          {[
                            { id: 'sky', label: 'Sky Blue', hex: '#0284c7', ring: 'ring-sky-500', bg: 'bg-sky-500' },
                            { id: 'emerald', label: 'Emerald Green', hex: '#059669', ring: 'ring-emerald-500', bg: 'bg-emerald-500' },
                            { id: 'violet', label: 'Royal Violet', hex: '#7c3aed', ring: 'ring-violet-500', bg: 'bg-violet-500' },
                            { id: 'rose', label: 'Crimson Rose', hex: '#e11d48', ring: 'ring-rose-500', bg: 'bg-rose-500' },
                            { id: 'amber', label: 'Amber Gold', hex: '#d97706', ring: 'ring-amber-500', bg: 'bg-amber-500' },
                            { id: 'slate', label: 'Midnight Slate', hex: '#475569', ring: 'ring-slate-500', bg: 'bg-slate-500' },
                          ].map(t => (
                            <button
                              key={t.id}
                              type="button"
                              onClick={() => setAdminThemeAccent(t.id)}
                              className={`p-3 rounded-xl border flex items-center gap-2.5 transition-all cursor-pointer ${
                                adminThemeAccent === t.id
                                  ? `border-white ring-2 ${t.ring} bg-surface-950`
                                  : 'border-surface-800 bg-surface-950/60 hover:border-surface-700'
                              }`}
                            >
                              <div className={`w-4 h-4 rounded-full ${t.bg} shrink-0`} />
                              <span className="text-xs font-medium text-surface-200">{t.label}</span>
                            </button>
                          ))}
                        </div>
                        <p className="text-[11px] text-surface-500 mt-2">
                          Controls the primary accent color across active buttons, badges, and dashboard headers.
                        </p>
                      </div>

                      {/* Custom Header Tagline */}
                      <div>
                        <label className="block text-xs font-semibold uppercase tracking-wider text-surface-400 mb-1.5">
                          Admin Command Center Subtitle / Tagline
                        </label>
                        <input
                          type="text"
                          value={adminHeaderTagline}
                          onChange={(e) => setAdminHeaderTagline(e.target.value)}
                          placeholder="e.g. Executive Command Center & Operations"
                          className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-surface-100 text-sm focus:outline-none focus:border-violet-500"
                        />
                        <p className="text-[11px] text-surface-500 mt-1">Displays beneath the Applications title in the admin center.</p>
                      </div>

                      {/* Navigation Density */}
                      <div>
                        <label className="block text-xs font-semibold uppercase tracking-wider text-surface-400 mb-1.5">
                          Sidebar Navigation Style
                        </label>
                        <select
                          value={adminNavDensity}
                          onChange={(e: any) => setAdminNavDensity(e.target.value)}
                          className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-surface-100 text-sm focus:outline-none focus:border-violet-500"
                        >
                          <option value="standard">Standard (Full Icon & Subtitle)</option>
                          <option value="compact">Compact Minimalist</option>
                        </select>
                        <p className="text-[11px] text-surface-500 mt-1">Adjusts spacing and visual density for admin sidebars.</p>
                      </div>
                    </div>
                  </div>
                )}
              </section>


            )}

            {/* Live Chat Widget Display Controls Section */}
            {adminRole === 'owner' && (
              <section className="mt-12">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
                  <div className="flex items-center gap-3 cursor-pointer select-none" onClick={toggleChatRetracted}>
                    <div className="w-12 h-12 rounded-xl bg-emerald-500/10 flex items-center justify-center border border-emerald-500/20 shrink-0">
                      <MessageSquare className="w-6 h-6 text-emerald-400" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h2 className="text-xl sm:text-2xl font-bold text-surface-100 flex items-center gap-2">
                          Live Chat Widget Display
                        </h2>
                        <span className={`text-xs font-mono px-2 py-0.5 rounded-full border ${
                          chatWidgetEnabled ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30' : 'bg-red-500/20 text-red-300 border-red-500/30'
                        }`}>
                          {chatWidgetEnabled ? '● Master Active' : '○ Master Disabled'}
                        </span>
                        
                      </div>
                      <p className="text-xs sm:text-sm text-surface-400">
                        Enable or disable the floating chat widget globally, or choose precisely which pages display it. Real-time updates without rebuilding.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
                    <button
                      type="button"
                      onClick={() => toggleSection('chat')}
                      className="p-2 text-surface-400 hover:text-surface-200 hover:bg-surface-800 rounded-xl transition-colors border border-surface-800 cursor-pointer"
                      title={isSectionRetracted('chat') ? "Expand section" : "Collapse section"}
                    >
                      <ChevronDown className={`w-5 h-5 transition-transform duration-200 ${isSectionRetracted('chat') ? '' : 'rotate-180'}`} />
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveChatWidgetSettings}
                      disabled={savingChatSettings}
                      className="flex items-center justify-center gap-2 px-5 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-surface-950 font-bold rounded-xl transition-all shadow-lg shadow-emerald-500/20 disabled:opacity-50 cursor-pointer"
                    >
                      {savingChatSettings ? (
                        <RefreshCw className="w-4 h-4 animate-spin" />
                      ) : saveChatSuccess ? (
                        <Check className="w-4 h-4 text-emerald-950" />
                      ) : (
                        <Save className="w-4 h-4" />
                      )}
                      {saveChatSuccess ? 'Chat Settings Saved!' : 'Save Chat Visibility'}
                    </button>
                  </div>
                </div>

                {!isChatRetracted && (
                  <div className="bg-surface-900 border border-surface-800 rounded-2xl p-6 shadow-xl space-y-6">
                    {/* Master Global Switch */}
                    <div className="p-4 rounded-xl bg-surface-950 border border-surface-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-base font-bold text-surface-100">Global Master Switch</h3>
                          <span className={`text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full border ${
                            chatWidgetEnabled ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30' : 'bg-red-500/20 text-red-300 border-red-500/30'
                          }`}>
                            {chatWidgetEnabled ? 'Live on Site' : 'Turned Off Entirely'}
                          </span>
                        </div>
                        <p className="text-xs text-surface-400 mt-1">
                          Master toggle for the entire website. When turned OFF, the chat widget is hidden everywhere immediately.
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => setChatWidgetEnabled(!chatWidgetEnabled)}
                        className={`relative inline-flex h-7 w-14 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                          chatWidgetEnabled ? 'bg-emerald-500' : 'bg-surface-700'
                        }`}
                      >
                        <span
                          className={`pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${
                            chatWidgetEnabled ? 'translate-x-7' : 'translate-x-0'
                          }`}
                        />
                      </button>
                    </div>

                    {/* Per-Page Visibility Controls */}
                    {chatWidgetEnabled ? (
                      <div className="space-y-4">
                        <div className="flex items-center justify-between pb-2 border-b border-surface-800">
                          <div>
                            <h4 className="text-sm font-bold text-surface-200">Per-Page Widget Visibility</h4>
                            <p className="text-xs text-surface-400 mt-0.5">
                              Toggle individual pages ON (visible) or OFF (hidden). Click any card to toggle visibility.
                            </p>
                          </div>
                          <span className="text-xs font-mono text-emerald-400 font-medium">
                            {CHAT_WIDGET_PAGES.filter(p => !chatDisabledPages.includes(p.path)).length} of {CHAT_WIDGET_PAGES.length} Visible
                          </span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {CHAT_WIDGET_PAGES.map((page) => {
                            const isPageVisible = !chatDisabledPages.includes(page.path);
                            return (
                              <div
                                key={page.path}
                                onClick={() => toggleChatPage(page.path)}
                                className={`p-4 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-3 ${
                                  isPageVisible
                                    ? 'bg-surface-950/80 border-surface-800 hover:border-emerald-500/40'
                                    : 'bg-surface-950/40 border-surface-800/50 opacity-60 hover:opacity-90'
                                }`}
                              >
                                <div className="min-w-0">
                                  <div className="flex items-center gap-2">
                                    <span className="font-semibold text-sm text-surface-100">{page.label}</span>
                                    <span className="text-[10px] font-mono bg-surface-900 text-surface-400 px-1.5 py-0.5 rounded border border-surface-800">
                                      {page.path}
                                    </span>
                                  </div>
                                  <p className="text-xs text-surface-400 truncate mt-0.5">{page.desc}</p>
                                </div>

                                <div className="shrink-0 flex items-center gap-2">
                                  <span className={`text-[11px] font-bold ${isPageVisible ? 'text-emerald-400' : 'text-surface-500'}`}>
                                    {isPageVisible ? 'Visible' : 'Hidden'}
                                  </span>
                                  <div className={`w-9 h-5 rounded-full p-0.5 transition-colors flex items-center ${
                                    isPageVisible ? 'bg-emerald-500 justify-end' : 'bg-surface-700 justify-start'
                                  }`}>
                                    <div className="w-4 h-4 bg-white rounded-full shadow-sm" />
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>

                        {/* Custom Route / Page Exclusion Input */}
                        <div className="pt-3 border-t border-surface-800">
                          <label className="block text-xs font-semibold text-surface-300 uppercase tracking-wider mb-2">
                            Add Custom Route to Exclude from Chat Widget
                          </label>
                          <form onSubmit={handleAddCustomChatRoute} className="flex gap-2 max-w-md">
                            <input
                              type="text"
                              value={customChatRoute}
                              onChange={(e) => setCustomChatRoute(e.target.value)}
                              placeholder="/special-offer or /event/vip"
                              className="flex-1 bg-surface-950 border border-surface-800 rounded-xl px-3.5 py-2 text-xs text-surface-100 font-mono focus:outline-none focus:border-emerald-500"
                            />
                            <button
                              type="submit"
                              className="px-4 py-2 bg-surface-800 hover:bg-surface-700 text-surface-200 border border-surface-700 rounded-xl text-xs font-semibold transition-colors cursor-pointer"
                            >
                              Add Exclusion
                            </button>
                          </form>
                          {chatDisabledPages.filter(p => !CHAT_WIDGET_PAGES.some(cp => cp.path === p)).length > 0 && (
                            <div className="mt-2 flex flex-wrap gap-2">
                              {chatDisabledPages.filter(p => !CHAT_WIDGET_PAGES.some(cp => cp.path === p)).map(customPath => (
                                <span key={customPath} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-red-500/10 text-red-300 border border-red-500/20 text-xs font-mono">
                                  <span>{customPath} (Hidden)</span>
                                  <button type="button" onClick={() => toggleChatPage(customPath)} className="text-red-400 hover:text-white">
                                    <X className="w-3 h-3" />
                                  </button>
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="p-4 rounded-xl bg-surface-950/60 border border-surface-800 text-center text-xs text-surface-400">
                        Chat widget is currently disabled globally. Turn ON the master switch above to configure per-page visibility.
                      </div>
                    )}
                  </div>
                )}
              </section>


            )}

            {/* Customer Portal & D2C Features Section */}
            {adminRole === 'owner' && (
              <section className="mt-12">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
                  <div className="flex items-center gap-3 cursor-pointer select-none" onClick={togglePortalRetracted}>
                    <div className="w-12 h-12 rounded-xl bg-rose-500/10 flex items-center justify-center border border-rose-500/20 shrink-0">
                      <Play className="w-6 h-6 text-rose-400" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h2 className="text-xl sm:text-2xl font-bold text-surface-100 flex items-center gap-2">
                          Customer Portal & D2C Feature Controls
                        </h2>
                        <span className={`text-xs font-mono px-2 py-0.5 rounded-full border ${
                          !isD2CLicensed
                            ? 'bg-amber-500/10 text-amber-400 border-amber-500/30'
                            : enableD2CInPortal
                              ? 'bg-rose-500/20 text-rose-300 border-rose-500/30'
                              : 'bg-surface-800 text-surface-400 border-surface-700'
                        }`}>
                          {!isD2CLicensed ? '🔒 D2C Disabled' : enableD2CInPortal ? '● D2C Enabled' : '○ D2C Hidden'}
                        </span>
                        
                      </div>
                      <p className="text-xs sm:text-sm text-surface-400">
                        Control customer-facing portal modules in real time without code redeployments.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
                    <button
                      type="button"
                      onClick={() => toggleSection('portal')}
                      className="p-2 text-surface-400 hover:text-surface-200 hover:bg-surface-800 rounded-xl transition-colors border border-surface-800 cursor-pointer"
                      title={isSectionRetracted('portal') ? "Expand section" : "Collapse section"}
                    >
                      <ChevronDown className={`w-5 h-5 transition-transform duration-200 ${isSectionRetracted('portal') ? '' : 'rotate-180'}`} />
                    </button>
                    <button
                      type="button"
                      onClick={handleSavePortalSettings}
                      disabled={savingPortalSettings}
                      className="flex items-center justify-center gap-2 px-5 py-2.5 bg-rose-500 hover:bg-rose-400 text-white font-bold rounded-xl transition-all shadow-lg shadow-rose-500/20 disabled:opacity-50 cursor-pointer"
                    >
                      {savingPortalSettings ? (
                        <RefreshCw className="w-4 h-4 animate-spin" />
                      ) : savePortalSuccess ? (
                        <Check className="w-4 h-4 text-white" />
                      ) : (
                        <Save className="w-4 h-4" />
                      )}
                      {savePortalSuccess ? 'Portal Settings Saved!' : 'Save Portal Settings'}
                    </button>
                  </div>
                </div>

                {!isPortalRetracted && (
                  <div className="bg-surface-900 border border-surface-800 rounded-2xl p-6 shadow-xl space-y-6">
                    <div className="p-4 rounded-xl bg-surface-950 border border-surface-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-base font-bold text-surface-100 flex items-center gap-2">
                            {!isD2CLicensed && <Lock className="w-4 h-4 text-amber-400" />}
                            Direct-to-Consumer (D2C) Digital Media & Drops
                          </h3>
                          <span className={`text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full border ${
                            !isD2CLicensed
                              ? 'bg-amber-500/10 text-amber-400 border-amber-500/30'
                              : enableD2CInPortal
                                ? 'bg-rose-500/20 text-rose-300 border-rose-500/30'
                                : 'bg-surface-800 text-surface-400 border-surface-700'
                          }`}>
                            {!isD2CLicensed ? 'Disabled' : enableD2CInPortal ? 'Visible in Portal' : 'Hidden from Portal'}
                          </span>
                        </div>
                        <p className="text-xs text-surface-400 mt-1 max-w-2xl">
                          {!isD2CLicensed
                            ? 'The Direct-to-Consumer (D2C) content module is disabled in your subscription plan. Contact your administrator to enable D2C Media Drops in your subscription.'
                            : 'When turned OFF, the "Digital Media & Drops" tab, drop counters, and media players are completely removed from the Customer Portal (/portal). Turn ON when you want to offer digital media drops, video courses, and gated media unlocks to clients.'
                          }
                        </p>
                      </div>

                      {isD2CLicensed ? (
                        <button
                          type="button"
                          onClick={() => setEnableD2CInPortal(prev => !prev)}
                          className={`shrink-0 flex items-center gap-3 px-4 py-2.5 rounded-xl border font-bold text-xs transition-all cursor-pointer ${
                            enableD2CInPortal
                              ? 'bg-rose-500/20 border-rose-500/40 text-rose-300 hover:bg-rose-500/30'
                              : 'bg-surface-800 border-surface-700 text-surface-400 hover:border-surface-600 hover:text-surface-200'
                          }`}
                        >
                          <div className={`w-9 h-5 rounded-full p-0.5 transition-colors flex items-center ${
                            enableD2CInPortal ? 'bg-rose-500 justify-end' : 'bg-surface-700 justify-start'
                          }`}>
                            <div className="w-4 h-4 bg-white rounded-full shadow-sm" />
                          </div>
                          <span>{enableD2CInPortal ? 'D2C Active in Portal' : 'D2C Hidden in Portal'}</span>
                        </button>
                      ) : (
                        <div className="shrink-0 flex items-center gap-2 px-3 py-2 rounded-xl border border-surface-800 bg-surface-900 text-surface-500 text-xs font-semibold">
                          <Lock className="w-3.5 h-3.5 text-surface-500" />
                          <span>Locked (Add-on Required)</span>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </section>


            )}

            {/* Google Business Profile & Maps Review Link Section */}
            {adminRole === 'owner' && (
              <section className="mt-12">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                  <div className="flex items-center gap-3 cursor-pointer select-none flex-1 min-w-0" onClick={() => toggleSection('reviews')}>
                    <div className="w-12 h-12 rounded-xl bg-yellow-500/10 flex items-center justify-center border border-yellow-500/20 shrink-0">
                      <Star className="w-6 h-6 text-yellow-400 fill-yellow-400" />
                    </div>
                    <div>
                      <h2 className="text-2xl font-bold text-surface-100 flex items-center gap-2">
                        Google Business Profile & Maps Review Link
                        <span className="text-xs bg-yellow-500/20 text-yellow-300 font-mono px-2 py-0.5 rounded-full border border-yellow-500/30">Dynamic Verification</span>
                      </h2>
                      <p className="text-surface-400 text-xs sm:text-sm">Validate your Google Maps review URL / Place ID and automatically reward customers with a dynamic review code upon checkout.</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleSection('reviews')}
                    className="p-2 text-surface-400 hover:text-surface-200 hover:bg-surface-800 rounded-xl transition-colors border border-surface-800 cursor-pointer"
                    title={isSectionRetracted('reviews') ? "Expand section" : "Collapse section"}
                  >
                    <ChevronDown className={`w-5 h-5 transition-transform duration-200 ${isSectionRetracted('reviews') ? '' : 'rotate-180'}`} />
                  </button>
                </div>

                {!isSectionRetracted('reviews') && (

                <div className="bg-surface-900 border border-surface-800 rounded-2xl p-6 shadow-xl space-y-4">
                  <form onSubmit={handleSaveReviewSettings} className="space-y-4">
                    <div>
                      <label className="block text-xs font-semibold text-surface-300 uppercase tracking-wider mb-2">
                        Google Review URL or Place ID *
                      </label>
                      <div className="flex flex-col sm:flex-row gap-3">
                        <input
                          type="text"
                          required
                          value={googleReviewUrl}
                          onChange={(e) => setGoogleReviewUrl(e.target.value)}
                          placeholder="https://g.page/r/.../review or https://maps.app.goo.gl/... or Place ID"
                          className="flex-1 bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-sm text-surface-100 focus:outline-none focus:border-yellow-500 font-mono"
                        />
                        <button
                          type="submit"
                          disabled={savingReviewSettings}
                          className="px-6 py-2.5 bg-yellow-500 hover:bg-yellow-400 text-surface-950 font-bold rounded-xl transition-all shadow-lg shadow-yellow-500/20 disabled:opacity-50 shrink-0 cursor-pointer"
                        >
                          {savingReviewSettings ? 'Saving...' : saveReviewSuccess ? 'Saved!' : 'Save Review Link'}
                        </button>
                      </div>

                      {/* Live Validation Indicator */}
                      {(() => {
                        const val = validateGoogleReviewUrl(googleReviewUrl);
                        if (!googleReviewUrl.trim()) return null;

                        return (
                          <div className={`mt-3 p-3 rounded-xl border flex items-center justify-between text-xs ${
                            val.isValid
                              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                              : 'bg-red-500/10 border-red-500/30 text-red-300'
                          }`}>
                            <div className="flex items-center gap-2">
                              {val.isValid ? <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" /> : <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />}
                              <span>{val.message}</span>
                            </div>
                            {val.isValid && (
                              <a
                                href={val.directUrl || googleReviewUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-emerald-400 hover:text-emerald-300 font-bold underline shrink-0 ml-2"
                              >
                                Test Google Link <ExternalLink className="w-3.5 h-3.5" />
                              </a>
                            )}
                          </div>
                        );
                      })()}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-surface-800">
                      <div>
                        <label className="block text-xs font-semibold text-surface-400 mb-1">
                          Dynamic Review Reward Incentive (% Off Next Purchase)
                        </label>
                        <div className="relative">
                          <input
                            type="number"
                            min="0"
                            max="100"
                            value={reviewDiscountPercent}
                            onChange={(e) => setReviewDiscountPercent(e.target.value)}
                            className="w-full bg-surface-950 border border-surface-800 rounded-xl px-3.5 py-2 text-sm text-surface-100 font-mono focus:border-yellow-500 outline-none"
                          />
                          <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-surface-500 text-xs font-bold">%</span>
                        </div>
                      </div>
                      <div className="flex items-end">
                        <p className="text-xs text-surface-400">
                          Customers who complete a purchase on Checkout, Invoices, or POS automatically receive a dynamic code with this incentive and a 1-click Google Maps review button.
                        </p>
                      </div>
                    </div>
                  </form>
                </div>
                )}
              </section>


            )}

            {/* In-Person Hardware & POS Terminal (Square) Section */}
            {adminRole === 'owner' && (
              <section className="mt-12">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                  <div className="flex items-center gap-3 cursor-pointer select-none flex-1 min-w-0" onClick={() => toggleSection('square')}>
                    <div className="w-12 h-12 rounded-xl bg-blue-500/10 flex items-center justify-center border border-blue-500/20 shrink-0">
                      <ScanLine className="w-6 h-6 text-blue-400" />
                    </div>
                    <div>
                      <h2 className="text-2xl font-bold text-surface-100 flex items-center gap-2">
                        In-Person POS Terminal (Square App-to-App)
                        <span className="text-xs bg-blue-500/20 text-blue-300 font-mono px-2 py-0.5 rounded-full border border-blue-500/30">Optional Handshake</span>
                      </h2>
                      <p className="text-surface-400 text-xs sm:text-sm">
                        Configure your private Square Application and Location credentials for in-person mobile tap to pay.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
                    <button
                      type="button"
                      onClick={() => toggleSection('square')}
                      className="p-2 text-surface-400 hover:text-surface-200 hover:bg-surface-800 rounded-xl transition-colors border border-surface-800 cursor-pointer"
                      title={isSectionRetracted('square') ? "Expand section" : "Collapse section"}
                    >
                      <ChevronDown className={`w-5 h-5 transition-transform duration-200 ${isSectionRetracted('square') ? '' : 'rotate-180'}`} />
                    </button>
                    <button
                      type="button"
                      onClick={handleSavePosSettings}
                      disabled={savingPosSettings}
                      className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold rounded-xl flex items-center gap-2 shadow-lg shadow-blue-600/20 disabled:opacity-50 transition-all cursor-pointer"
                    >
                      {savePosSuccess ? <Check className="w-4 h-4 text-emerald-300" /> : <Save className="w-4 h-4" />}
                      <span>{savingPosSettings ? 'Saving...' : savePosSuccess ? 'Saved!' : 'Save POS Settings'}</span>
                    </button>
                  </div>
                </div>

                {!isSectionRetracted('square') && (
                  <div className="bg-surface-900 border border-surface-800 rounded-2xl p-6 shadow-xl space-y-5">
                    <div className="p-4 bg-surface-950 border border-surface-800 rounded-xl space-y-2">
                      <div className="flex items-center gap-2 text-surface-200 text-sm font-semibold">
                        <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0" />
                        <span>Security & Multi-Tenant Isolation Guarantee</span>
                      </div>
                      <p className="text-xs text-surface-400 leading-relaxed">
                        Square credentials configured here are private to your system. Client template instances remain clean with no default or shared IDs. Specifying your <strong>Square Location ID</strong> locks transactions strictly to your business so employees cannot process payments into personal Square accounts.
                      </p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-surface-300 mb-1.5">
                          Square Application ID (Client ID)
                        </label>
                        <input
                          type="text"
                          value={squareAppId}
                          onChange={(e) => setSquareAppId(e.target.value)}
                          placeholder="sq0idp-..."
                          className="w-full bg-surface-950 border border-surface-800 rounded-xl px-3.5 py-2.5 text-sm text-surface-100 font-mono focus:border-blue-500 outline-none"
                        />
                        <p className="text-[11px] text-surface-500 mt-1">
                          Found in Square Developer Dashboard &gt; Applications &gt; Credentials.
                        </p>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-surface-300 mb-1.5">
                          Square Location ID (Recommended for Employee Lockout)
                        </label>
                        <input
                          type="text"
                          value={squareLocationId}
                          onChange={(e) => setSquareLocationId(e.target.value)}
                          placeholder="L..."
                          className="w-full bg-surface-950 border border-surface-800 rounded-xl px-3.5 py-2.5 text-sm text-surface-100 font-mono focus:border-blue-500 outline-none"
                        />
                        <p className="text-[11px] text-surface-500 mt-1">
                          Enforces that mobile app switches route only to this registered business location.
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </section>


            )}

            {/* 3. System & API Diagnostics / Configuration Test Suite Section */}
            {adminRole === 'owner' && (
              <section className="mt-12">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                  <div className="flex items-center gap-3 cursor-pointer select-none flex-1 min-w-0" onClick={() => toggleSection('diagnostics')}>
                    <div className="w-12 h-12 rounded-xl bg-sky-500/10 flex items-center justify-center border border-sky-500/20 shrink-0">
                      <Activity className="w-6 h-6 text-sky-400" />
                    </div>
                    <div>
                      <h2 className="text-2xl font-bold text-surface-100 flex items-center gap-2">
                        System & API Configuration Diagnostics
                        <span className="text-xs bg-sky-500/20 text-sky-300 font-mono px-2 py-0.5 rounded-full border border-sky-500/30">Live Engine</span>
                      </h2>
                      <p className="text-surface-400 text-xs sm:text-sm">Test live server configurations grouped by required architecture and operational dependencies.</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
                    <button
                      type="button"
                      onClick={() => toggleSection('diagnostics')}
                      className="p-2 text-surface-400 hover:text-surface-200 hover:bg-surface-800 rounded-xl transition-colors border border-surface-800 cursor-pointer"
                      title={isSectionRetracted('diagnostics') ? "Expand section" : "Collapse section"}
                    >
                      <ChevronDown className={`w-5 h-5 transition-transform duration-200 ${isSectionRetracted('diagnostics') ? '' : 'rotate-180'}`} />
                    </button>
                    <button
                      type="button"
                      onClick={() => runDiagnostics('all')}
                      disabled={diagnosticsLoading}
                      className="flex items-center justify-center gap-2 px-6 py-2.5 bg-sky-500 hover:bg-sky-400 text-surface-950 font-bold rounded-xl transition-all shadow-lg shadow-sky-500/20 disabled:opacity-50 shrink-0 hover:scale-[1.02] cursor-pointer text-sm"
                    >
                      <RefreshCw className={`w-4 h-4 ${diagnosticsLoading ? 'animate-spin' : ''}`} />
                      {diagnosticsLoading ? 'Running Diagnostics...' : 'Run Full Diagnostics (Test All)'}
                    </button>
                  </div>
                </div>

                {!isSectionRetracted('diagnostics') && (
                  <>

                {/* Sovereign Engine Update Gateway (Upstream seventy1.net) Dedicated Tester Card */}
                <div className="mb-6 p-6 bg-gradient-to-br from-surface-900 via-surface-900 to-surface-950 border border-amber-500/40 rounded-2xl shadow-2xl relative overflow-hidden">
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-surface-800">
                    <div className="flex items-start gap-3.5">
                      <div className="w-12 h-12 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center shrink-0 shadow-md">
                        <Server className="w-6 h-6 text-amber-400" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="text-lg font-bold text-surface-100">Sovereign Engine Update Gateway</h3>
                          <span className="text-[11px] font-mono px-2.5 py-0.5 rounded-full font-bold uppercase bg-amber-500/20 text-amber-300 border border-amber-500/30">
                            Upstream seventy1.net
                          </span>
                        </div>
                        <p className="text-xs text-surface-400 mt-1 max-w-2xl leading-relaxed">
                          Test the live serverless engine gateway (<code className="text-amber-300 font-mono">/api/router?path=engine-update</code>) that licensed client repositories connect to when running <code className="text-surface-200 font-mono bg-surface-950 px-1 py-0.5 rounded border border-surface-800">npm run update-engine</code>.
                        </p>
                      </div>
                    </div>

                    {/* Target Selector */}
                    <div className="flex items-center gap-2 self-start lg:self-auto bg-surface-950 p-1 rounded-xl border border-surface-800">
                      <button
                        type="button"
                        onClick={() => setEngineTestTarget('production')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                          engineTestTarget === 'production'
                            ? 'bg-amber-500 text-surface-950 shadow-sm'
                            : 'text-surface-400 hover:text-surface-200'
                        }`}
                      >
                        Live seventy1.net
                      </button>
                      <button
                        type="button"
                        onClick={() => setEngineTestTarget('current')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                          engineTestTarget === 'current'
                            ? 'bg-amber-500 text-surface-950 shadow-sm'
                            : 'text-surface-400 hover:text-surface-200'
                        }`}
                      >
                        Current Host
                      </button>
                    </div>
                  </div>

                  {/* Controls Bar */}
                  <div className="mt-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                    <div className="flex-1 relative">
                      <Globe className="w-4 h-4 text-surface-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={engineTestDomain}
                        onChange={(e) => setEngineTestDomain(e.target.value)}
                        placeholder="Enter Client Domain or Repo (e.g. test.com, or leave blank for raw gateway ping)"
                        className="w-full bg-surface-950 border border-surface-800 rounded-xl pl-10 pr-4 py-2.5 text-xs text-surface-100 font-mono placeholder:text-surface-600 focus:outline-none focus:border-amber-500 transition-colors"
                      />
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={engineTesting}
                        onClick={() => handleTestEngineGateway(false)}
                        className="flex-1 sm:flex-initial flex items-center justify-center gap-2 px-5 py-2.5 bg-amber-500 hover:bg-amber-400 text-surface-950 font-bold text-xs rounded-xl transition-all shadow-lg shadow-amber-500/20 disabled:opacity-50 cursor-pointer shrink-0"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${engineTesting ? 'animate-spin' : ''}`} />
                        <span>{engineTesting ? 'Testing Gateway...' : 'Test Engine Gateway'}</span>
                      </button>

                      <button
                        type="button"
                        disabled={engineTesting}
                        onClick={() => handleTestEngineGateway(true)}
                        className="flex items-center justify-center gap-1.5 px-3.5 py-2.5 bg-surface-800 hover:bg-surface-750 text-surface-200 border border-surface-700 font-semibold text-xs rounded-xl transition-all disabled:opacity-50 cursor-pointer shrink-0"
                        title="Ping gateway with no parameters to verify serverless router health"
                      >
                        <Activity className="w-3.5 h-3.5 text-sky-400" />
                        <span>Ping Health</span>
                      </button>
                    </div>
                  </div>

                  {/* Live Results Panel */}
                  {engineTestResult && (
                    <div className="mt-4 p-4 rounded-xl border bg-surface-950/80 space-y-3 border-surface-800">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          {/* Status Badge */}
                          {engineTestResult.status === 200 ? (
                            <span className="px-2.5 py-1 rounded-full text-xs font-mono font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 flex items-center gap-1.5">
                              <CheckCircle2 className="w-3.5 h-3.5" /> 200 OK — ELIGIBLE & STREAM READY
                            </span>
                          ) : engineTestResult.status === 400 ? (
                            <span className="px-2.5 py-1 rounded-full text-xs font-mono font-bold bg-sky-500/15 text-sky-400 border border-sky-500/30 flex items-center gap-1.5">
                              <CheckCircle2 className="w-3.5 h-3.5" /> 400 OK — GATEWAY ONLINE & VALIDATING
                            </span>
                          ) : engineTestResult.status === 403 ? (
                            <span className="px-2.5 py-1 rounded-full text-xs font-mono font-bold bg-amber-500/15 text-amber-400 border border-amber-500/30 flex items-center gap-1.5">
                              <AlertTriangle className="w-3.5 h-3.5" /> 403 FORBIDDEN — RETAINER SUSPENDED
                            </span>
                          ) : engineTestResult.status === 404 ? (
                            <span className="px-2.5 py-1 rounded-full text-xs font-mono font-bold bg-purple-500/15 text-purple-400 border border-purple-500/30 flex items-center gap-1.5">
                              <HelpCircle className="w-3.5 h-3.5" /> 404 NOT FOUND — UNREGISTERED IN CRM
                            </span>
                          ) : (
                            <span className="px-2.5 py-1 rounded-full text-xs font-mono font-bold bg-red-500/15 text-red-400 border border-red-500/30 flex items-center gap-1.5">
                              <XCircle className="w-3.5 h-3.5" /> {engineTestResult.status || 'ERROR'} — INVOCATION FAILED
                            </span>
                          )}

                          <span className="text-xs text-surface-400 font-mono">
                            Latency: <strong className="text-surface-200">{engineTestResult.latencyMs}ms</strong>
                          </span>
                          <span className="text-[11px] text-surface-500 font-mono">
                            {engineTestResult.timestamp}
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => setShowEngineRawJson(!showEngineRawJson)}
                          className="text-xs text-amber-400 hover:text-amber-300 font-semibold self-start sm:self-auto cursor-pointer flex items-center gap-1"
                        >
                          {showEngineRawJson ? 'Hide Response' : 'View Raw Response'} ▾
                        </button>
                      </div>

                      {/* Human Readable Verdict */}
                      <div className="p-3 rounded-lg bg-surface-900 border border-surface-800 text-xs">
                        <p className="text-surface-200 leading-relaxed">
                          {engineTestResult.data?.error || engineTestResult.error || (
                            engineTestResult.data?.eligible 
                              ? `Client "${engineTestResult.data.clientName || 'Verified'}" has an ACTIVE retainer. Gateway is ready to stream ${engineTestResult.data.totalFiles || Object.keys(engineTestResult.data.files || {}).length || 31} core engine files.`
                              : 'Gateway endpoint responded successfully.'
                          )}
                        </p>
                        <p className="text-[11px] text-surface-500 font-mono mt-1 truncate">
                          Target URL: {engineTestResult.url}
                        </p>
                      </div>

                      {/* Raw JSON Accordion */}
                      {showEngineRawJson && (
                        <div className="relative mt-2">
                          <div className="absolute right-3 top-3">
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard.writeText(JSON.stringify(engineTestResult, null, 2));
                                setCopiedEngineJson(true);
                                setTimeout(() => setCopiedEngineJson(false), 2000);
                              }}
                              className="px-2.5 py-1 bg-surface-800 hover:bg-surface-700 text-surface-300 text-[11px] font-bold rounded flex items-center gap-1 border border-surface-700 cursor-pointer"
                            >
                              {copiedEngineJson ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                              {copiedEngineJson ? 'Copied' : 'Copy JSON'}
                            </button>
                          </div>
                          <pre className="p-3.5 bg-surface-950 border border-surface-800 rounded-lg text-[11px] font-mono text-surface-300 overflow-x-auto max-h-60 custom-scrollbar">
                            {JSON.stringify(engineTestResult, null, 2)}
                          </pre>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Error Banner */}
                {diagnosticsError && (
                  <div className="mb-6 p-4 bg-red-500/10 border border-red-500/30 rounded-xl flex items-start gap-3 text-red-300 text-sm">
                    <AlertCircle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-bold">Diagnostics Execution Error:</span> {diagnosticsError}
                    </div>
                  </div>
                )}

                {/* Summary Banner */}
                {diagnosticsSummary && (
                  <div className="mb-6 p-6 bg-surface-900 border border-surface-800 rounded-2xl shadow-xl">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-surface-800">
                      <div className="flex items-center gap-3">
                        <span className={`text-sm sm:text-base font-black px-3.5 py-1.5 rounded-xl uppercase flex items-center gap-2 ${
                          diagnosticsSummary.overallStatus === 'pass'
                            ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                            : diagnosticsSummary.overallStatus === 'warn'
                            ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                            : 'bg-red-500/20 text-red-400 border border-red-500/30'
                        }`}>
                          {diagnosticsSummary.overallStatus === 'pass' ? (
                            <>
                              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                              <span>ALL SERVICES PASS (100% OPERATIONAL)</span>
                            </>
                          ) : diagnosticsSummary.overallStatus === 'warn' ? (
                            <>
                              <AlertTriangle className="w-4 h-4 text-amber-400" />
                              <span>SYSTEM DEGRADED ({diagnosticsSummary.warn} WARNINGS)</span>
                            </>
                          ) : (
                            <>
                              <XCircle className="w-4 h-4 text-red-400" />
                              <span>DIAGNOSTICS FAILED ({diagnosticsSummary.fail} ERRORS)</span>
                            </>
                          )}
                        </span>
                        {lastDiagnosticsRun && (
                          <span className="text-xs text-surface-400 font-mono">
                            Last verified: <strong>{lastDiagnosticsRun}</strong> {lastDiagnosticsAdmin && `by ${lastDiagnosticsAdmin}`}
                          </span>
                        )}
                      </div>
                      <span className="text-xs font-mono text-surface-400">Total Latency: {diagnosticsSummary.durationMs}ms</span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 mt-4">
                      <div className="bg-surface-950/70 p-3 rounded-xl border border-surface-800 flex flex-col items-center justify-center">
                        <span className="text-surface-400 text-xs">Total Services</span>
                        <span className="text-2xl font-bold text-surface-100">{diagnosticsSummary.total}</span>
                      </div>
                      <div className="bg-surface-950/70 p-3 rounded-xl border border-emerald-500/20 flex flex-col items-center justify-center">
                        <span className="text-emerald-400 text-xs flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Operational
                        </span>
                        <span className="text-2xl font-bold text-emerald-400">{diagnosticsSummary.pass}</span>
                      </div>
                      <div className="bg-surface-950/70 p-3 rounded-xl border border-surface-800 flex flex-col items-center justify-center">
                        <span className="text-surface-400 text-xs flex items-center gap-1">
                          <span className="w-2 h-2 rounded-full bg-surface-500"></span> Disabled in Plan
                        </span>
                        <span className="text-2xl font-bold text-surface-300">{diagnosticsSummary.disabled || 0}</span>
                      </div>
                      <div className="bg-surface-950/70 p-3 rounded-xl border border-amber-500/20 flex flex-col items-center justify-center">
                        <span className="text-amber-400 text-xs flex items-center gap-1">
                          <AlertTriangle className="w-3.5 h-3.5" /> Warnings
                        </span>
                        <span className="text-2xl font-bold text-amber-400">{diagnosticsSummary.warn}</span>
                      </div>
                      <div className="bg-surface-950/70 p-3 rounded-xl border border-red-500/20 flex flex-col items-center justify-center">
                        <span className="text-red-400 text-xs flex items-center gap-1">
                          <XCircle className="w-3.5 h-3.5" /> Failed / Broken
                        </span>
                        <span className="text-2xl font-bold text-red-400">{diagnosticsSummary.fail}</span>
                      </div>
                    </div>
                  </div>
                )}

                {/* Automated Health-Gate (Circuit Breaker) Card */}
                <div className="mb-6 p-5 bg-surface-900 border border-surface-800 rounded-2xl shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
                      enableHealthGate ? 'bg-amber-500/10 border-amber-500/30 text-amber-400' : 'bg-surface-950 border-surface-800 text-surface-500'
                    }`}>
                      <ShieldAlert className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-bold text-surface-100 text-sm">Automated Health-Gate (Circuit Breaker)</h3>
                        <span className={`text-[10px] font-mono px-2 py-0.5 rounded-full font-bold uppercase ${
                          enableHealthGate ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30' : 'bg-surface-800 text-surface-400'
                        }`}>
                          {enableHealthGate ? 'ACTIVE' : 'OFF'}
                        </span>
                      </div>
                      <p className="text-xs text-surface-400 mt-1 max-w-xl leading-relaxed">
                        When enabled, any module whose integration test fails will automatically be placed into graceful maintenance mode sitewide to protect customers from failed payments or booking errors.
                      </p>
                      {enableHealthGate && Object.keys(healthGatedModules).length > 0 && (
                        <div className="mt-2.5 flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-semibold text-red-400 flex items-center gap-1">
                            <AlertCircle className="w-3.5 h-3.5" /> Circuit Breakers Tripped:
                          </span>
                          {Object.keys(healthGatedModules).map(modId => (
                            <span key={modId} className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-red-500/20 text-red-300 text-[11px] font-mono border border-red-500/30">
                              <span>{modId}</span>
                              <button
                                type="button"
                                onClick={() => handleBypassHealthGate(modId)}
                                className="text-red-400 hover:text-white font-bold ml-1 text-xs"
                                title="Bypass Circuit Breaker for this module"
                              >
                                ×
                              </button>
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={enableHealthGate}
                    onClick={handleToggleHealthGate}
                    className={`flex items-center gap-2.5 px-4 py-2 rounded-xl border transition-all cursor-pointer self-start md:self-auto shrink-0 ${
                      enableHealthGate
                        ? 'bg-amber-500/10 border-amber-500/40 text-amber-300'
                        : 'bg-surface-950 border-surface-800 text-surface-400 hover:border-surface-700'
                    }`}
                  >
                    <span className="text-xs font-bold">{enableHealthGate ? 'Circuit Breaker Enabled' : 'Enable Circuit Breaker'}</span>
                    <div className={`w-8 h-4 rounded-full transition-colors relative flex items-center p-0.5 shrink-0 ${
                      enableHealthGate ? 'bg-amber-500 justify-end' : 'bg-surface-700 justify-start'
                    }`}>
                      <div className="w-3 h-3 bg-white rounded-full shadow-sm"></div>
                    </div>
                  </button>
                </div>

                {/* Service Cards Grid */}
                {/* Diagnostic Test Suites Grouped by Architecture & Requirements */}
                <div className="space-y-8">
                  {DIAGNOSTIC_GROUPS.map((group) => {
                    const GroupIcon = 
                      group.id === 'core' ? Database :
                      group.id === 'payments' ? CreditCard :
                      group.id === 'logistics' ? Truck :
                      group.id === 'scheduling' ? Calendar :
                      group.id === 'communications' ? Send :
                      Sparkles;

                    return (
                      <div key={group.id} className="space-y-3">
                        <div className="flex items-center gap-2.5 pb-2 border-b border-surface-800">
                          <div className="p-1.5 rounded-lg bg-surface-900 border border-surface-800 text-sky-400">
                            <GroupIcon className="w-4 h-4" />
                          </div>
                          <div>
                            <h3 className="text-sm font-bold text-surface-100">{group.title}</h3>
                            <p className="text-[11px] text-surface-400">{group.desc}</p>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 gap-4">
                          {group.services.map((service) => {
                            const result = diagnosticsResults ? diagnosticsResults[service.key] : null;
                            const isTestingThis = diagnosticsLoading && (activeTestService === service.key || activeTestService === 'all');
                            const effectiveAllowed = allowedModules || getLicensedModules();
                            const deps = SERVICE_DEPENDENT_MODULES[service.key] || [];
                            const isServiceDisabledByPlan = Boolean(
                              effectiveAllowed &&
                              Array.isArray(effectiveAllowed) &&
                              effectiveAllowed.length > 0 &&
                              deps.length > 0 &&
                              !deps.some(m => effectiveAllowed.includes(m))
                            );

                            let statusBadge = (
                              <span className="px-2.5 py-1 rounded-full text-xs font-mono bg-surface-800 text-surface-400 border border-surface-700">
                                Untested
                              </span>
                            );

                            if (result) {
                              if (result.status === 'pass') {
                                statusBadge = (
                                  <span className="px-2.5 py-1 rounded-full text-xs font-mono font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 flex items-center gap-1.5">
                                    <CheckCircle2 className="w-3.5 h-3.5" /> Operational
                                  </span>
                                );
                              } else if (result.status === 'disabled') {
                                statusBadge = (
                                  <span className="px-2.5 py-1 rounded-full text-xs font-mono font-medium bg-surface-800 text-surface-400 border border-surface-700 flex items-center gap-1.5" title="This service is not included in your active subscription tier.">
                                    <span className="w-2 h-2 rounded-full bg-surface-500"></span> Disabled in Plan
                                  </span>
                                );
                              } else if (result.status === 'warn') {
                                statusBadge = (
                                  <span className="px-2.5 py-1 rounded-full text-xs font-mono font-bold bg-amber-500/15 text-amber-400 border border-amber-500/30 flex items-center gap-1.5">
                                    <AlertTriangle className="w-3.5 h-3.5" /> Degraded
                                  </span>
                                );
                              } else {
                                statusBadge = (
                                  <span className="px-2.5 py-1 rounded-full text-xs font-mono font-bold bg-red-500/15 text-red-400 border border-red-500/30 flex items-center gap-1.5">
                                    <XCircle className="w-3.5 h-3.5" /> Failed
                                  </span>
                                );
                              }
                            } else if (isServiceDisabledByPlan) {
                              statusBadge = (
                                <span className="px-2.5 py-1 rounded-full text-xs font-mono font-medium bg-surface-800 text-surface-400 border border-surface-700 flex items-center gap-1.5" title="This service is not included in your active subscription tier.">
                                  <span className="w-2 h-2 rounded-full bg-surface-500"></span> Disabled in Plan
                                </span>
                              );
                            }

                            return (
                              <div
                                key={service.key}
                                className={`p-5 rounded-2xl border transition-all ${
                                  result?.status === 'pass'
                                    ? 'bg-surface-900/90 border-emerald-500/30'
                                    : result?.status === 'disabled' || (isServiceDisabledByPlan && !result)
                                    ? 'bg-surface-900/40 border-surface-800 opacity-75'
                                    : result?.status === 'warn'
                                    ? 'bg-surface-900/90 border-amber-500/30'
                                    : result?.status === 'fail'
                                    ? 'bg-surface-900/90 border-red-500/40'
                                    : 'bg-surface-900/60 border-surface-800'
                                }`}
                              >
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                  <div>
                                    <div className="flex items-center gap-2.5 flex-wrap">
                                      <h4 className="font-bold text-surface-100 text-sm md:text-base">{service.name}</h4>
                                      {statusBadge}
                                      {result?.latencyMs !== undefined && (
                                        <span className="text-xs text-surface-400 font-mono">
                                          ({result.latencyMs}ms)
                                        </span>
                                      )}
                                    </div>
                                    <p className="text-xs text-surface-400 mt-1 max-w-2xl">{service.defaultDesc}</p>

                                    {/* Dependent Modules Indicator */}
                                    {deps.length > 0 && (
                                      <div className="mt-2.5 flex items-center gap-1.5 flex-wrap">
                                        <span className="text-[11px] font-mono text-surface-500">Required by:</span>
                                        {deps.map(modId => (
                                          <span
                                            key={modId}
                                            className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-surface-950 text-surface-300 border border-surface-800 flex items-center gap-1"
                                          >
                                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                                            {MODULE_LABEL_MAP[modId] || modId}
                                          </span>
                                        ))}
                                      </div>
                                    )}
                                  </div>

                                  <div className="flex items-center gap-2 self-start sm:self-center shrink-0">
                                    {(result?.status === 'disabled' || (isServiceDisabledByPlan && !result)) ? (
                                      <button
                                        type="button"
                                        disabled={true}
                                        className="px-3 py-1.5 bg-surface-950 text-surface-500 text-xs font-medium rounded-lg border border-surface-850 opacity-60 cursor-not-allowed flex items-center gap-1.5"
                                        title="Module is disabled in your subscription plan."
                                      >
                                        <Lock className="w-3.5 h-3.5 text-surface-500" />
                                        Disabled in Plan
                                      </button>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() => runDiagnostics(service.key)}
                                        disabled={diagnosticsLoading}
                                        className="px-3 py-1.5 bg-surface-800 hover:bg-surface-700 text-surface-200 text-xs font-medium rounded-lg transition-colors border border-surface-700 disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
                                      >
                                        <RefreshCw className={`w-3.5 h-3.5 ${isTestingThis ? 'animate-spin' : ''}`} />
                                        Test Service
                                      </button>
                                    )}
                                  </div>
                                </div>

                                {/* Result Details & Fix Guidance with Direct Links */}
                                {result && (
                                  <div className="mt-4 pt-4 border-t border-surface-800 space-y-2">
                                    <div className="flex items-start gap-2 text-sm text-surface-200">
                                      <span className="font-medium text-surface-400 shrink-0">Report:</span>
                                      <span>{result.message}</span>
                                    </div>

                                    {/* Details object if any */}
                                    {result.details && Object.keys(result.details).length > 0 && (
                                      <div className="bg-surface-950/80 p-3 rounded-xl border border-surface-800 font-mono text-xs text-surface-300 overflow-x-auto custom-scrollbar">
                                        <span className="text-surface-500 block mb-1">Configuration Diagnostics Snapshot:</span>
                                        {Object.entries(result.details)
                                          .filter(([k]) => result.status !== 'pass' || (k !== 'httpStatus' && !k.toLowerCase().includes('error')))
                                          .map(([k, v]) => (
                                            <div key={k} className="flex gap-2">
                                              <span className="text-sky-400">{k}:</span>
                                              <span>{typeof v === 'object' ? JSON.stringify(v) : String(v)}</span>
                                            </div>
                                          ))}
                                      </div>
                                    )}

                                    {/* Fix Guidance Banner with Clickable Links */}
                                    {result.status !== 'pass' && result.fixGuidance && (
                                      <div className="p-3 bg-amber-500/10 border border-amber-500/30 rounded-xl text-xs text-amber-300 flex flex-col sm:flex-row sm:items-center justify-between gap-3 mt-2">
                                        <div className="flex items-start gap-2">
                                          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                                          <div>
                                            <span className="font-bold">Actionable Fix Guidance:</span> {result.fixGuidance}
                                          </div>
                                        </div>
                                        {result.linkUrl && (
                                          <a
                                            href={result.linkUrl}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-surface-950 hover:bg-surface-800 text-amber-300 border border-amber-500/40 rounded-lg text-xs font-semibold transition-colors shrink-0 self-start sm:self-center"
                                          >
                                            <span>{result.linkText || 'Open Configuration Console'}</span>
                                            <ExternalLink className="w-3.5 h-3.5" />
                                          </a>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
                </>
              )}
              </section>
            )}

      </div>
    </div>
  );
}
