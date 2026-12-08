import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { collection, query, where, orderBy, onSnapshot, serverTimestamp, doc, setDoc, getDoc } from 'firebase/firestore';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { auth, db } from '../utils/firebase';
import { Menu, MessageSquare, Settings, Users, Calendar, CalendarDays, ClipboardList, Package, ShoppingCart, BarChart3, Receipt, Truck, Box, FileText, Mail, DollarSign, Smartphone, Radio, MessageCircle, LogOut, LayoutGrid, Clock, BookOpen, Ticket, CreditCard, Home, QrCode, FileSpreadsheet, Gift, Tag, Star, RefreshCw, Share2, Gamepad2, Video, Play, Scale, Sparkles, ShieldCheck } from 'lucide-react';
import { LocationSwitcher } from '../components/LocationSwitcher';
import { ChatModule } from '../modules/dashboard/ChatModule';
import { SettingsModule, CustomRole } from '../modules/dashboard/SettingsModule';
import { PosModule } from '../modules/dashboard/PosModule';
import { InventoryModule } from '../modules/dashboard/InventoryModule';
import { BookingModule } from '../modules/dashboard/BookingModule';
import { VideoRoomsModule } from '../modules/dashboard/VideoRoomsModule';
import { CrmModule } from '../modules/dashboard/CrmModule';
import { AIAutomationModule } from '../modules/dashboard/AIAutomationModule';
import { MenuModule } from '../modules/dashboard/MenuModule';
import { EventsModule } from '../modules/dashboard/EventsModule';
import { FormsModule } from '../modules/dashboard/FormsModule';
import { OrdersModule } from '../modules/dashboard/OrdersModule';
import { AnalyticsModule } from '../modules/dashboard/AnalyticsModule';
import { DeliveriesModule } from '../modules/dashboard/DeliveriesModule';
import { FulfillmentModule } from '../modules/dashboard/FulfillmentModule';
import { BlogModule } from '../modules/dashboard/BlogModule';
import { D2CContentModule } from '../modules/dashboard/D2CContentModule';
import { DynamicCustomModuleView } from '../modules/dashboard/DynamicCustomModuleView';
import { EmailBlastsModule } from '../modules/dashboard/EmailBlastsModule';
import { SMSBlastsModule } from '../modules/dashboard/SMSBlastsModule';
import { TimeclockModule } from '../modules/dashboard/TimeclockModule';
import { TicketScannerModule } from '../modules/dashboard/TicketScannerModule';
import { InvoicingModule } from '../modules/dashboard/InvoicingModule';
import { ContractsModule } from '../modules/dashboard/ContractsModule';
import { GiftCardsModule } from '../modules/dashboard/GiftCardsModule';
import { SubscriptionsModule } from '../modules/dashboard/SubscriptionsModule';
import { AgencySubscriptionsModule } from '../modules/dashboard/AgencySubscriptionsModule';
import { DiscountsModule } from '../modules/dashboard/DiscountsModule';
import { ReviewsModule } from '../modules/dashboard/ReviewsModule';
import { SocialMediaModule } from '../modules/dashboard/SocialMediaModule';

import { PayrollModule } from '../modules/dashboard/PayrollModule';
import { useAdminAuth } from '../hooks/useAdminAuth';
import { useAdminChats } from '../hooks/useChats';
import { useAdminTeam } from '../hooks/useAdminTeam';
import { useGlobalNotifications } from '../hooks/useGlobalNotifications';
import { siteConfig } from '../siteConfig';
import { getLicensedModules, isCustomModulesAllowed, syncLicenseToFirestore } from '../utils/licenseHelper';

type ModuleType = 'menu' | 'chats' | 'ai_assistant' | 'settings' | 'crm' | 'booking' | 'video_rooms' | 'events' | 'forms' | 'inventory' | 'pos' | 'orders' | 'analytics' | 'deliveries' | 'fulfillment' | 'blog' | 'd2c_content' | 'email_blasts' | 'sms_blasts' | 'payroll' | 'timeclock' | 'driver_app' | 'ticket_scanner' | 'invoices' | 'contracts' | 'gift_cards' | 'subscriptions' | 'agency_subscriptions' | 'discounts' | 'reviews' | 'social_media' | string;

export function Dashboard() {
  const navigate = useNavigate();
  const [currentView, setCurrentView] = useState<ModuleType>('menu');
  const [visitedViews, setVisitedViews] = useState<Set<ModuleType>>(new Set(['menu']));
  
  useEffect(() => {
    setVisitedViews(prev => new Set(prev).add(currentView));
  }, [currentView]);
  
  const { loading, adminRole, adminName, adminEmail, handleLogout, setAdminName } = useAdminAuth();
  
  const { sessions } = useAdminChats(adminEmail);
  const { teamMembers } = useAdminTeam(adminEmail);
  useGlobalNotifications(adminEmail);

  // Real-time listener for pending AI Review Queue drafts
  const [pendingAiDraftCount, setPendingAiDraftCount] = useState<number>(0);
  useEffect(() => {
    const q = query(collection(db, 'ai_review_queue'), where('status', '==', 'pending_review'));
    const unsub = onSnapshot(q, (snap) => {
      setPendingAiDraftCount(snap.size);
    }, (err) => console.warn('AI review queue count warning:', err));
    return () => unsub();
  }, []);

  // Real-time listener for pending bookings awaiting confirmation
  const [pendingBookingsCount, setPendingBookingsCount] = useState<number>(0);
  const [latestPendingBooking, setLatestPendingBooking] = useState<{ id: string; name: string; service?: string; date?: string; time?: string } | null>(null);
  useEffect(() => {
    const q = query(collection(db, 'bookings'), where('status', '==', 'pending'));
    const unsub = onSnapshot(q, (snap) => {
      setPendingBookingsCount(snap.size);
      if (!snap.empty) {
        const firstDoc = snap.docs[0].data();
        setLatestPendingBooking({
          id: snap.docs[0].id,
          name: firstDoc.name || 'Visitor',
          service: firstDoc.service || (Array.isArray(firstDoc.services) ? firstDoc.services.join(', ') : 'Consultation'),
          date: firstDoc.date,
          time: firstDoc.time,
        });
      } else {
        setLatestPendingBooking(null);
      }
    }, (err) => console.warn('Pending bookings count warning:', err));
    return () => unsub();
  }, []);

  const [moduleSettings, setModuleSettings] = useState<{
    ownerOnlyModules?: Record<string, boolean>;
    hiddenModules?: Record<string, boolean>;
    allowedModules?: string[];
    allowCustomModules?: boolean;
    customModules?: Array<{ id: string; label: string; desc?: string }>;
  }>(() => {
    const licensed = getLicensedModules();
    return {
      allowedModules: licensed || undefined,
      allowCustomModules: isCustomModulesAllowed()
    };
  });

  const [appearanceSettings, setAppearanceSettings] = useState<{
    accentTheme?: string;
    headerTagline?: string;
    navDensity?: 'standard' | 'compact';
  }>({});

  useEffect(() => {
    const unsub = onSnapshot(doc(db, 'settings', 'modules'), (snap) => {
      if (snap.exists()) {
        const data = snap.data() as any;
        setModuleSettings(data);
        if (!data?.allowedModules || !Array.isArray(data.allowedModules) || data.allowedModules.length === 0) {
          syncLicenseToFirestore(db, null);
        }
      } else {
        syncLicenseToFirestore(db, null);
      }
    }, (err) => {
      console.error("Error loading module settings:", err);
    });

    const unsubApp = onSnapshot(doc(db, 'settings', 'appearance'), (snap) => {
      if (snap.exists()) {
        setAppearanceSettings(snap.data() as any);
      }
    }, (err) => console.warn("Error loading appearance settings:", err));

    return () => {
      unsub();
      unsubApp();
    };
  }, []);

  useEffect(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      if (Notification.permission === 'default') {
        Notification.requestPermission().catch(() => {});
      }
    }
  }, []);

  // Inactivity Timer (Global)
  useEffect(() => {
    if (loading || !adminEmail || sessions.length === 0) return;
    const interval = setInterval(() => {
      const now = Date.now();
      sessions.forEach(async (session) => {
        if (session.status === 'open' && session.assignedTo === adminEmail && session.lastMessageAt?.toDate) {
          const lastMsgTime = session.lastMessageAt.toDate().getTime();
          if (now - lastMsgTime > 15 * 60 * 1000) {
            try {
              await setDoc(doc(db, 'activeSessions', session.id), {
                status: 'closed',
                lastMessage: 'Chat closed due to inactivity.',
                lastMessageAt: serverTimestamp()
              }, { merge: true });
              await setDoc(doc(collection(db, 'chats', session.sessionId, 'messages'), `msg_${Date.now()}`), {
                text: 'Chat closed due to inactivity.',
                sender: 'system',
                createdAt: serverTimestamp(),
              });
              fetch('/api/inactivity-email', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ session, adminEmail })
              }).catch(e => console.error("Inactivity email error", e));
            } catch (err) {
              console.error("Error auto-closing inactive chat", err);
            }
          }
        }
      });
    }, 60000);
    return () => clearInterval(interval);
  }, [loading, adminEmail, sessions]);


  if (loading) {
    return <div className="min-h-screen bg-surface-950 flex items-center justify-center text-primary-500">Authenticating...</div>;
  }

  const allOnlineStaff = teamMembers.filter(m => m.status === 'online');

  const ALL_SIDEBAR_ITEMS = [
    { id: 'home', label: 'Return Home', icon: Home, reqPerm: null, color: 'text-surface-100', bg: 'bg-surface-800' },
    { id: 'menu', label: 'Menu', icon: LayoutGrid, reqPerm: null, color: 'text-surface-100', bg: 'bg-surface-800' },
    { id: 'chats', label: 'Live Chats', icon: MessageCircle, reqPerm: 'canViewChats', color: 'text-primary-500', bg: 'bg-primary-500/10' },
    { id: 'crm', label: 'CRM', icon: Users, reqPerm: 'canViewCRM', color: 'text-blue-500', bg: 'bg-blue-500/10' },
    { id: 'ai_assistant', label: 'AI Operations', icon: Sparkles, reqPerm: null, color: 'text-violet-400', bg: 'bg-violet-500/10' },
    { id: 'booking', label: 'Booking', icon: Calendar, reqPerm: 'canViewBookings', color: 'text-emerald-500', bg: 'bg-emerald-500/10' },
    { id: 'video_rooms', label: 'Video Rooms', icon: Video, reqPerm: null, color: 'text-amber-400', bg: 'bg-amber-500/10' },
    { id: 'events', label: 'Events', icon: Ticket, reqPerm: 'canViewEvents', color: 'text-purple-500', bg: 'bg-purple-500/10' },
    { id: 'ticket_scanner', label: 'Door Scanner', icon: QrCode, reqPerm: 'canViewTicketScanner', color: 'text-emerald-400', bg: 'bg-emerald-500/10' },
    { id: 'forms', label: 'Forms', icon: FileText, reqPerm: 'canViewForms', color: 'text-pink-500', bg: 'bg-pink-500/10' },
    { id: 'inventory', label: 'Inventory', icon: Package, reqPerm: 'canViewInventory', color: 'text-amber-500', bg: 'bg-amber-500/10' },
    { id: 'pos', label: 'POS', icon: CreditCard, reqPerm: 'canViewPOS', color: 'text-green-500', bg: 'bg-green-500/10' },
    { id: 'orders', label: 'Orders', icon: Receipt, reqPerm: 'canViewOrders', color: 'text-indigo-500', bg: 'bg-indigo-500/10' },
    { id: 'invoices', label: 'Invoices', icon: FileSpreadsheet, reqPerm: 'canViewInvoices', color: 'text-sky-400', bg: 'bg-sky-500/10' },
    { id: 'contracts', label: 'Documents', icon: Scale, reqPerm: 'canViewInvoices', color: 'text-amber-400', bg: 'bg-amber-500/10' },
    ...(Boolean((siteConfig as any).isAgency) ? [{ id: 'agency_subscriptions', label: 'Client Retainers', icon: ShieldCheck, reqPerm: 'canViewInvoices', color: 'text-emerald-400', bg: 'bg-emerald-500/10' }] : []),
    { id: 'gift_cards', label: 'Gift Cards', icon: Gift, reqPerm: 'canViewGiftCards', color: 'text-pink-400', bg: 'bg-pink-500/10' },
    { id: 'subscriptions', label: 'Memberships', icon: RefreshCw, reqPerm: 'canViewSubscriptions', color: 'text-emerald-400', bg: 'bg-emerald-500/10' },
    { id: 'discounts', label: 'Promo Codes', icon: Tag, reqPerm: 'canViewDiscounts', color: 'text-amber-400', bg: 'bg-amber-500/10' },
    { id: 'reviews', label: 'Reviews & Feedback', icon: Star, reqPerm: 'canViewReviews', color: 'text-yellow-400', bg: 'bg-yellow-500/10' },
    { id: 'fulfillment', label: 'Fulfillment', icon: Package, reqPerm: 'canViewFulfillment', color: 'text-cyan-500', bg: 'bg-cyan-500/10' },
    { id: 'deliveries', label: 'Dispatch', icon: Radio, reqPerm: 'canViewDeliveries', color: 'text-orange-500', bg: 'bg-orange-500/10' },
    { id: 'blog', label: 'Blog CMS', icon: BookOpen, reqPerm: 'canViewBlog', color: 'text-yellow-500', bg: 'bg-yellow-500/10' },
    { id: 'd2c_content', label: 'D2C Media', icon: Play, reqPerm: 'canViewD2C', color: 'text-rose-400', bg: 'bg-rose-500/10' },
    { id: 'email_blasts', label: 'Email Blasts', icon: Mail, reqPerm: 'canViewEmailBlasts', color: 'text-violet-500', bg: 'bg-violet-500/10' },
    { id: 'sms_blasts', label: 'SMS Blasts', icon: Smartphone, reqPerm: 'canViewEmailBlasts', color: 'text-violet-400', bg: 'bg-violet-500/10' },
    { id: 'social_media', label: 'Social Media', icon: Share2, reqPerm: 'canViewAnalytics', color: 'text-pink-500', bg: 'bg-pink-500/10' },
    { id: 'analytics', label: 'Analytics', icon: BarChart3, reqPerm: 'canViewAnalytics', color: 'text-rose-500', bg: 'bg-rose-500/10' },
    { id: 'payroll', label: 'Payroll & Time', icon: Clock, reqPerm: 'canViewPayroll', color: 'text-teal-500', bg: 'bg-teal-500/10' },
    { id: 'timeclock', label: 'Time Clock', icon: Clock, reqPerm: null, color: 'text-emerald-500', bg: 'bg-emerald-500/10' },
    { id: 'driver_app', label: 'Driver App', icon: Truck, reqPerm: 'canViewDriverApp', color: 'text-orange-400', bg: 'bg-orange-500/10' },
    { id: 'uno', label: 'Play UNO Game', icon: Gamepad2, reqPerm: null, color: 'text-amber-400', bg: 'bg-amber-500/10' },
    { id: 'settings', label: 'Settings', icon: Settings, reqPerm: 'canViewSettings', color: 'text-surface-400', bg: 'bg-surface-800' },
  ];

  // Dynamic Custom Modules injection from Firestore settings
  const dynamicCustomSidebarItems = (
    moduleSettings.allowCustomModules !== false ? (moduleSettings.customModules || []) : []
  ).map((m: any) => ({
    id: m.id,
    label: m.label || m.name,
    icon: LayoutGrid,
    reqPerm: null,
    color: 'text-primary-400',
    bg: 'bg-primary-500/10'
  }));

  const COMBINED_SIDEBAR_ITEMS = [...ALL_SIDEBAR_ITEMS, ...dynamicCustomSidebarItems];

  // Filter sidebar based on RBAC, module settings, licensed allowedModules, and enabledModules config
  const SIDEBAR_ITEMS = COMBINED_SIDEBAR_ITEMS.filter(item => {
    // Hidden modules & Licensed modules filter (applies across dashboard)
    if (item.id !== 'home' && item.id !== 'menu' && item.id !== 'settings') {
      // 1. Licensed / Allowed Modules check (enforced from Firestore or local license manifest)
      const effectiveAllowed = moduleSettings.allowedModules || getLicensedModules();
      if (Array.isArray(effectiveAllowed) && effectiveAllowed.length > 0) {
        if (!effectiveAllowed.includes(item.id)) {
          return false;
        }
      }

      // 2. Hidden modules toggle
      if (moduleSettings.hiddenModules?.[item.id] === true) {
        return false;
      }
      // 3. Owner-only restriction: hide from all non-owners
      if (moduleSettings.ownerOnlyModules?.[item.id] === true && adminRole !== 'owner') {
        return false;
      }
    }

    // Check if module is disabled globally in static config
    if (item.id !== 'home' && item.id !== 'menu' && item.id !== 'settings' && item.id !== 'uno') {
      const isEnabled = (siteConfig as any).enabledModules?.[item.id] ?? true;
      if (!isEnabled) return false;
    }

    if (!item.reqPerm) return true; // Always show Menu, Chats, Forms
    if (adminRole === 'owner') return true; // Owner sees all
    if (adminRole && typeof adminRole !== 'string') {
      return (adminRole.permissions as any)[item.reqPerm] === true;
    }
    return false; // Fallback
  });

  return (
    <div className="h-screen h-[100dvh] w-full bg-surface-950 flex flex-col md:flex-row min-h-0 overflow-hidden relative">
      
      {/* Sidebar Navigation (Desktop) */}
      <div className="w-20 border-r border-surface-800 bg-surface-900 flex-col items-center py-6 gap-3 z-10 shrink-0 hidden md:flex overflow-y-auto custom-scrollbar">
        {SIDEBAR_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = currentView === item.id;
          const isChatsNotif = item.id === 'chats' && sessions.some(s => s.status === 'open' && (!s.assignedTo || (s.assignedTo === adminEmail && s.hasUnreadAdmin)));
          const isAiNotif = item.id === 'ai_assistant' && pendingAiDraftCount > 0;
          const isBookingNotif = item.id === 'booking' && pendingBookingsCount > 0;
          const hasNotification = isChatsNotif || isAiNotif || isBookingNotif;
          const badgeCount = item.id === 'booking' ? pendingBookingsCount : item.id === 'ai_assistant' ? pendingAiDraftCount : undefined;
          
          // Subtle category dividers to group admin modules
          const isDividerBefore = ['chats', 'ai_assistant', 'inventory', 'booking', 'email_blasts', 'payroll', 'uno', 'settings'].includes(item.id);

          return (
            <React.Fragment key={item.id}>
              {isDividerBefore && <div className="w-8 h-px bg-surface-800/80 my-1 shrink-0" />}
              <button
                type="button"
                onClick={() => {
                  if (item.id === 'driver_app') {
                    navigate('/driver');
                  } else if (item.id === 'uno') {
                    navigate('/uno');
                  } else if (item.id === 'home') {
                    navigate('/');
                  } else {
                    setCurrentView(item.id);
                  }
                }}
                className={`relative p-3 rounded-xl transition-all group ${
                  isActive 
                    ? 'bg-surface-800 text-surface-100 shadow-sm' 
                    : 'text-surface-400 hover:bg-surface-800/60 hover:text-surface-200'
                }`}
                title={item.label}
              >
                <Icon className={`w-5 h-5 ${isActive ? 'text-primary-500' : ''}`} />
                {hasNotification && (
                  <span className={`absolute -top-1 -right-1 ${badgeCount && badgeCount > 0 ? 'min-w-[18px] h-[18px] px-1 text-[10px]' : 'w-2.5 h-2.5'} bg-red-500 text-white font-extrabold rounded-full border-2 border-surface-900 flex items-center justify-center animate-pulse shadow-sm`}>
                    {badgeCount && badgeCount > 0 ? (badgeCount > 9 ? '9+' : badgeCount) : ''}
                  </span>
                )}
                <div className="absolute left-full ml-4 px-2 py-1 bg-surface-800 text-surface-100 text-xs rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none z-50">
                  {item.label}
                </div>
              </button>
            </React.Fragment>
          );
        })}
        

          <>
            <div className="w-10 h-px bg-surface-800 my-2"></div>
            <div className="flex flex-col gap-4 w-full items-center mb-4">
              {allOnlineStaff.map(staff => (
                <div key={staff.id} className="relative w-10 h-10 group cursor-help" title={`${staff.displayName} is Online${staff.isDriving ? ' (Driving)' : ''}`}>
                  <div className={`w-full h-full rounded-full bg-surface-800 flex items-center justify-center shadow-inner overflow-hidden border-2 transition-transform group-hover:scale-110 ${staff.isDriving ? 'border-orange-500 shadow-[0_0_10px_rgba(249,115,22,0.5)]' : 'border-surface-700'}`}>
                    {staff.photoURL ? (
                      <img src={staff.photoURL} alt={staff.displayName} className="w-full h-full object-cover" />
                    ) : (
                      <span className="text-surface-300 font-medium">{staff.displayName?.charAt(0).toUpperCase()}</span>
                    )}
                  </div>
                  <div className="absolute -bottom-1 -right-1 w-3.5 h-3.5 rounded-full border-2 border-surface-900 bg-green-500 z-10"></div>
                </div>
              ))}
            </div>
          </>

        <div className="flex-1 min-h-[2rem]"></div>
        <button 
          onClick={handleLogout}
          className="p-3 rounded-xl text-surface-400 hover:bg-red-500/10 hover:text-red-400 transition-all relative group"
        >
          <LogOut className="w-6 h-6" />
          <div className="absolute left-full ml-4 px-2 py-1 bg-surface-800 text-surface-100 text-xs rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none z-50">
            Log Out
          </div>
        </button>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0 w-full md:h-full overflow-hidden relative">
        {/* Pending Bookings Alert Banner */}
        {pendingBookingsCount > 0 && currentView !== 'booking' && (
          <div className="bg-gradient-to-r from-amber-500/20 via-amber-500/10 to-surface-900 border-b border-amber-500/30 px-4 py-2 flex items-center justify-between gap-3 z-40 text-xs shrink-0 shadow-sm">
            <div className="flex items-center gap-2.5 text-amber-200 min-w-0">
              <Calendar className="w-4 h-4 text-amber-400 shrink-0 animate-pulse" />
              <span className="truncate">
                <strong className="text-amber-300 font-bold">{pendingBookingsCount} Pending Booking{pendingBookingsCount > 1 ? 's' : ''}</strong>
                {latestPendingBooking ? `: ${latestPendingBooking.name} (${latestPendingBooking.service || 'Appointment'} on ${latestPendingBooking.date} at ${latestPendingBooking.time})` : ' awaiting your confirmation'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setCurrentView('booking')}
              className="px-3 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-surface-950 font-bold text-xs transition-all shadow shrink-0 cursor-pointer"
            >
              Review & Confirm
            </button>
          </div>
        )}

        <div className="absolute top-4 right-4 z-50">
          <LocationSwitcher />
        </div>
        <div className={currentView === 'menu' ? 'flex-1 flex flex-col min-w-0 min-h-0 h-full w-full overflow-hidden' : 'hidden'}>
          {visitedViews.has('menu') && (
            <MenuModule
              setCurrentView={setCurrentView}
              items={SIDEBAR_ITEMS.map(i =>
                i.id === 'booking'
                  ? { ...i, badgeCount: pendingBookingsCount }
                  : i.id === 'ai_assistant'
                  ? { ...i, badgeCount: pendingAiDraftCount }
                  : i
              )}
            />
          )}
        </div>
        <div className={currentView === 'chats' ? 'flex-1 flex flex-col min-w-0 min-h-0 h-full w-full overflow-hidden' : 'hidden'}>
          {visitedViews.has('chats') && <ChatModule sessions={sessions} adminEmail={adminEmail} adminName={adminName} adminRole={adminRole === 'owner' ? 'owner' : 'staff'} teamMembers={teamMembers} />}
        </div>
        <div className={currentView === 'settings' ? 'flex-1 flex flex-col min-w-0 min-h-0 h-full w-full overflow-hidden' : 'hidden'}>
          {visitedViews.has('settings') && <SettingsModule adminEmail={adminEmail} adminName={adminName} setAdminName={setAdminName} adminRole={adminRole === 'owner' ? 'owner' : 'staff'} teamMembers={teamMembers} />}
        </div>
        <div className={currentView === 'crm' ? 'flex-1 flex flex-col min-w-0 min-h-0 h-full w-full overflow-hidden' : 'hidden'}>
          {visitedViews.has('crm') && <CrmModule />}
        </div>
        <div className={currentView === 'ai_assistant' ? 'flex-1 flex flex-col min-w-0 min-h-0 h-full w-full overflow-hidden' : 'hidden'}>
          {visitedViews.has('ai_assistant') && <AIAutomationModule adminEmail={adminEmail} />}
        </div>
        <div className={currentView === 'booking' ? 'flex-1 flex flex-col min-w-0 min-h-0 h-full w-full overflow-hidden' : 'hidden'}>
          {visitedViews.has('booking') && <BookingModule adminRole={adminRole} />}
        </div>
        <div className={currentView === 'video_rooms' ? 'flex-1 flex flex-col min-w-0 min-h-0 h-full w-full overflow-hidden' : 'hidden'}>
          {visitedViews.has('video_rooms') && <VideoRoomsModule />}
        </div>
        <div className={currentView === 'events' ? 'flex-1 flex flex-col min-w-0 min-h-0 h-full w-full overflow-hidden' : 'hidden'}>
          {visitedViews.has('events') && <EventsModule adminRole={adminRole === 'owner' ? 'owner' : 'staff'} customRole={typeof adminRole !== 'string' ? adminRole : null} />}
        </div>
        <div className={currentView === 'forms' ? 'flex-1 flex flex-col min-w-0 min-h-0 h-full w-full overflow-hidden' : 'hidden'}>
          {visitedViews.has('forms') && <FormsModule />}
        </div>
        <div className={currentView === 'orders' ? 'flex-1 flex flex-col min-w-0 min-h-0 h-full w-full overflow-hidden' : 'hidden'}>
          {visitedViews.has('orders') && <OrdersModule adminRole={adminRole === 'owner' ? 'owner' : 'staff'} customRole={typeof adminRole !== 'string' ? adminRole : null} />}
        </div>
        <div className={currentView === 'deliveries' ? 'flex-1 flex flex-col min-w-0 min-h-0 h-full w-full overflow-hidden' : 'hidden'}>
          {visitedViews.has('deliveries') && <DeliveriesModule adminEmail={adminEmail} />}
        </div>
        <div className={currentView === 'fulfillment' ? 'flex-1 flex flex-col min-w-0 min-h-0 h-full w-full overflow-hidden' : 'hidden'}>
          {visitedViews.has('fulfillment') && <FulfillmentModule adminRole={adminRole === 'owner' ? 'owner' : 'staff'} customRole={typeof adminRole !== 'string' ? adminRole : null} />}
        </div>
        <div className={currentView === 'inventory' ? 'flex-1 flex flex-col min-w-0 min-h-0 h-full w-full overflow-hidden' : 'hidden'}>
          {visitedViews.has('inventory') && <InventoryModule />}
        </div>
        <div className={currentView === 'pos' ? 'flex-1 flex flex-col min-w-0 min-h-0 h-full w-full overflow-hidden' : 'hidden'}>
          {visitedViews.has('pos') && <PosModule adminName={adminName} />}
        </div>
        <div className={currentView === 'analytics' ? 'flex-1 flex flex-col min-w-0 min-h-0 h-full w-full overflow-hidden' : 'hidden'}>
          {visitedViews.has('analytics') && <AnalyticsModule />}
        </div>
        <div className={currentView === 'blog' ? 'flex-1 flex flex-col min-w-0 min-h-0 h-full w-full overflow-hidden' : 'hidden'}>
          {visitedViews.has('blog') && <BlogModule />}
        </div>
        <div className={currentView === 'd2c_content' ? 'flex-1 flex flex-col min-w-0 min-h-0 h-full w-full overflow-hidden' : 'hidden'}>
          {visitedViews.has('d2c_content') && <D2CContentModule adminRole={adminRole} />}
        </div>
        <div className={currentView === 'email_blasts' ? 'flex-1 flex flex-col min-w-0 min-h-0 h-full w-full overflow-hidden' : 'hidden'}>
          {visitedViews.has('email_blasts') && <EmailBlastsModule />}
        </div>
        <div className={currentView === 'sms_blasts' ? 'flex-1 flex flex-col min-w-0 min-h-0 h-full w-full overflow-hidden' : 'hidden'}>
          {visitedViews.has('sms_blasts') && <SMSBlastsModule />}
        </div>
        <div className={currentView === 'payroll' ? 'flex-1 flex flex-col min-w-0 min-h-0 h-full w-full overflow-hidden' : 'hidden'}>
          {visitedViews.has('payroll') && <PayrollModule adminRole={adminRole === 'owner' ? 'owner' : 'staff'} customRole={typeof adminRole !== 'string' ? adminRole : null} />}
        </div>
        <div className={currentView === 'timeclock' ? 'flex-1 flex flex-col min-w-0 min-h-0 h-full w-full overflow-hidden' : 'hidden'}>
          {visitedViews.has('timeclock') && <TimeclockModule />}
        </div>
        <div className={currentView === 'ticket_scanner' ? 'flex-1 flex flex-col min-w-0 min-h-0 h-full w-full overflow-hidden' : 'hidden'}>
          {visitedViews.has('ticket_scanner') && <TicketScannerModule adminEmail={adminEmail} />}
        </div>
        <div className={currentView === 'invoices' ? 'flex-1 flex flex-col min-w-0 min-h-0 h-full w-full overflow-hidden' : 'hidden'}>
          {visitedViews.has('invoices') && <InvoicingModule adminEmail={adminEmail} />}
        </div>
        <div className={currentView === 'contracts' ? 'flex-1 flex flex-col min-w-0 min-h-0 h-full w-full overflow-hidden' : 'hidden'}>
          {visitedViews.has('contracts') && <ContractsModule adminEmail={adminEmail} />}
        </div>
        <div className={currentView === 'gift_cards' ? 'flex-1 flex flex-col min-w-0 min-h-0 h-full w-full overflow-hidden' : 'hidden'}>
          {visitedViews.has('gift_cards') && <GiftCardsModule />}
        </div>
        <div className={currentView === 'subscriptions' ? 'flex-1 flex flex-col min-w-0 min-h-0 h-full w-full overflow-hidden' : 'hidden'}>
          {visitedViews.has('subscriptions') && <SubscriptionsModule />}
        </div>
        <div className={currentView === 'agency_subscriptions' ? 'flex-1 flex flex-col min-w-0 min-h-0 h-full w-full overflow-hidden' : 'hidden'}>
          {visitedViews.has('agency_subscriptions') && <AgencySubscriptionsModule adminEmail={adminEmail} />}
        </div>
        <div className={currentView === 'discounts' ? 'flex-1 flex flex-col min-w-0 min-h-0 h-full w-full overflow-hidden' : 'hidden'}>
          {visitedViews.has('discounts') && <DiscountsModule />}
        </div>
        <div className={currentView === 'reviews' ? 'flex-1 flex flex-col min-w-0 min-h-0 h-full w-full overflow-hidden' : 'hidden'}>
          {visitedViews.has('reviews') && <ReviewsModule />}
        </div>
        <div className={currentView === 'social_media' ? 'flex-1 flex flex-col min-w-0 min-h-0 h-full w-full overflow-hidden' : 'hidden'}>
          {visitedViews.has('social_media') && <SocialMediaModule />}
        </div>

        {/* Dynamic Custom Modules Fallback */}
        {moduleSettings.customModules?.map((cMod: any) => (
          <div key={cMod.id} className={currentView === cMod.id ? 'flex-1 flex flex-col min-w-0 min-h-0 h-full w-full overflow-hidden' : 'hidden'}>
            {visitedViews.has(cMod.id) && <DynamicCustomModuleView module={cMod} />}
          </div>
        ))}
      </div>
      
      {/* Mobile Bottom Navigation */}
      <div className="w-full h-[calc(4rem+env(safe-area-inset-bottom))] bg-surface-900 border-t border-surface-800 flex md:hidden items-center justify-start shrink-0 z-40 px-2 pb-[env(safe-area-inset-bottom)] overflow-x-auto overflow-y-hidden custom-scrollbar">
        <div className="flex items-center gap-1 min-w-max mx-auto px-1">
          {SIDEBAR_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = currentView === item.id;
            const hasNotification = (item.id === 'chats' && sessions.some(s => s.status === 'open' && (!s.assignedTo || (s.assignedTo === adminEmail && !s.lastMessage?.startsWith('You:'))))) || (item.id === 'ai_assistant' && pendingAiDraftCount > 0);

            return (
              <button
                key={item.id}
                onClick={() => {
                  if (item.id === 'driver_app') {
                    navigate('/driver');
                  } else if (item.id === 'uno') {
                    navigate('/uno');
                  } else if (item.id === 'home') {
                    navigate('/');
                  } else {
                    setCurrentView(item.id);
                  }
                }}
                className={`relative flex flex-col items-center gap-1 p-2 w-[4.5rem] rounded-xl transition-colors shrink-0 ${
                  isActive ? 'text-primary-500 bg-surface-800/50' : 'text-surface-500 hover:text-surface-300'
                }`}
              >
                <div className="relative">
                  <Icon className="w-5 h-5" />
                  {hasNotification && (
                    <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-red-500 rounded-full border-2 border-surface-900 animate-pulse"></span>
                  )}
                </div>
                <span className="text-[10px] font-medium truncate w-full text-center">{item.label}</span>
              </button>
            );
          })}
          
          <div className="w-px h-8 bg-surface-800 mx-1"></div>
          
          <button
            onClick={handleLogout}
            className="flex flex-col items-center gap-1 p-2 w-[4.5rem] rounded-xl transition-colors shrink-0 text-surface-500 hover:text-red-400 hover:bg-red-500/10"
          >
            <LogOut className="w-5 h-5" />
            <span className="text-[10px] font-medium truncate w-full text-center">Log Out</span>
          </button>
        </div>
      </div>

    </div>
  );
}
