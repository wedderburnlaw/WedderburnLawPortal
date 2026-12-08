import { getAdminDb } from './utils/firebaseAdmin.js';

export const ALLOWED_ENGINE_SYNC_PATHS = [
  // API Router & Core Handlers
  'api/router.ts',
  'api-handlers/_admin-client-update.ts',
  'api-handlers/_ai-automation.ts',
  'api-handlers/_apple-webhook.ts',
  'api-handlers/_booking-cancel.ts',
  'api-handlers/_booking-email.ts',
  'api-handlers/_booking-request.ts',
  'api-handlers/_booking-reschedule.ts',
  'api-handlers/_calendar-freebusy.ts',
  'api-handlers/_calendar-insert.ts',
  'api-handlers/_capture-payment.ts',
  'api-handlers/_chat-notification.ts',
  'api-handlers/_chat-session.ts',
  'api-handlers/_claim-owner.ts',
  'api-handlers/_connect-create-account-link.ts',
  'api-handlers/_connect-create-account.ts',
  'api-handlers/_connect-create-login-link.ts',
  'api-handlers/_connect-transfer.ts',
  'api-handlers/_contact.ts',
  'api-handlers/_contract-send.ts',
  'api-handlers/_crm-email.ts',
  'api-handlers/_customer-portal.ts',
  'api-handlers/_email-blast.ts',
  'api-handlers/_email-inbound.ts',
  'api-handlers/_email-sync.ts',
  'api-handlers/_engine-download.ts',
  'api-handlers/_engine-update.ts',
  'api-handlers/_exchange-contact.ts',
  'api-handlers/_fetch-ical.ts',
  'api-handlers/_inactivity-email.ts',
  'api-handlers/_invite-staff.ts',
  'api-handlers/_invoice-send.ts',
  'api-handlers/_refund-payment.ts',
  'api-handlers/_request-implementation-invoice.ts',
  'api-handlers/_send-sms.ts',
  'api-handlers/_send-ticket-sms.ts',
  'api-handlers/_shippo.ts',
  'api-handlers/_site-status.ts',
  'api-handlers/_sitemap.ts',
  'api-handlers/_sms-blast.ts',
  'api-handlers/_sms-register-webhook.ts',
  'api-handlers/_sms-webhook.ts',
  'api-handlers/_sms-welcome.ts',
  'api-handlers/_social.ts',
  'api-handlers/_store-pages.ts',
  'api-handlers/_stripe-intent.ts',
  'api-handlers/_stripe-webhook.ts',
  'api-handlers/_subscription-checkout.ts',
  'api-handlers/_sync-sheets.ts',
  'api-handlers/_system-diagnostics.ts',
  'api-handlers/_vcard.ts',
  'api-handlers/_verify-license.ts',
  'api-handlers/_video-summarize.ts',

  // API Utilities
  'api-handlers/utils/aiCaller.ts',
  'api-handlers/utils/appleHelper.ts',
  'api-handlers/utils/brandingHelper.ts',
  'api-handlers/utils/firebaseAdmin.ts',
  'api-handlers/utils/googleChat.ts',
  'api-handlers/utils/knowledgeBase.ts',
  'api-handlers/utils/sendLockoutEmail.ts',
  'api-handlers/utils/smsHelper.ts',
  'api-handlers/utils/urlHelper.ts',

  // Store Front-end & Direct Link Architecture
  'src/pages/StorePage.tsx',
  'src/views/store/StoreProductCard.tsx',
  'src/views/store/ProductDetailsModal.tsx',
  'src/views/store/StoreAddonsModal.tsx',
  'src/views/store/StoreHeader.tsx',
  'src/views/store/StoreQuoteModal.tsx',

  // Customer Portal & Invoicing/Orders Views
  'src/pages/PortalDashboard.tsx',
  'src/pages/PortalLogin.tsx',
  'src/views/portal/PortalLoginCardView.tsx',
  'src/components/modals/InvoiceModal.tsx',
  'src/components/RequestInvoiceModal.tsx',

  // Sovereign Dashboard, Booking & Service Views
  'src/views/dashboard/InventoryMetricsView.tsx',
  'src/views/dashboard/agency-subscriptions/AgencySubscriptionsStatsView.tsx',
  'src/views/dashboard/ai-automation/AIAutomationHeaderView.tsx',
  'src/views/dashboard/analytics/AnalyticsKpiCardsView.tsx',
  'src/views/dashboard/blog/BlogPostsGridView.tsx',
  'src/views/dashboard/booking/BookingStatsView.tsx',
  'src/views/dashboard/chat/ChatConversationsListView.tsx',
  'src/views/dashboard/contracts/ContractsStatsView.tsx',
  'src/views/dashboard/crm/CrmCustomerProfileView.tsx',
  'src/views/dashboard/crm/CrmStatsCardsView.tsx',
  'src/views/dashboard/d2c-content/D2CHeaderView.tsx',
  'src/views/dashboard/d2c-content/D2CStatsCardsView.tsx',
  'src/views/dashboard/deliveries/DeliveriesCardsListView.tsx',
  'src/views/dashboard/discounts/DiscountsTableView.tsx',
  'src/views/dashboard/email-blasts/EmailSubscribersListView.tsx',
  'src/views/dashboard/events/EventsGridView.tsx',
  'src/views/dashboard/events/EventsHeaderView.tsx',
  'src/views/dashboard/forms/FormsGridView.tsx',
  'src/views/dashboard/fulfillment/FulfillmentOrdersGridView.tsx',
  'src/views/dashboard/gift-cards/GiftCardsStatsView.tsx',
  'src/views/dashboard/invoicing/InvoicingStatsView.tsx',
  'src/views/dashboard/menu/MenuHeaderView.tsx',
  'src/views/dashboard/orders/OrdersStatsView.tsx',
  'src/views/dashboard/payroll/PayrollSummaryTableView.tsx',
  'src/views/dashboard/pos/PosCartSummaryView.tsx',
  'src/views/dashboard/reviews/ReviewsMetricsCardsView.tsx',
  'src/views/dashboard/settings/SettingsHeaderView.tsx',
  'src/views/dashboard/sms-blasts/SMSSubscribersListView.tsx',
  'src/views/dashboard/social-media/SocialMediaStatsView.tsx',
  'src/views/dashboard/subscriptions/SubscriptionsStatsView.tsx',
  'src/views/dashboard/ticket-scanner/TicketScannerStatsView.tsx',
  'src/views/dashboard/timeclock/TimeclockRecentActivityView.tsx',
  'src/views/dashboard/video-rooms/VideoRoomsHeaderView.tsx',
  'src/views/booking/BookingFormView.tsx',
  'src/views/booking/BookingHeaderView.tsx',
  'src/views/booking/BookingSuccessView.tsx',
  'src/views/services/ServicesCategorySection.tsx',
  'src/views/services/ServicesCtaSection.tsx',
  'src/views/services/ServicesHeroView.tsx',

  // Customization & Protection System
  '.bcosignore',
  '.cursorrules',
  'AGENTS.md',
  'GEMINI.md',

  // Core Services
  'src/services/authService.ts',
  'src/services/crmService.ts',
  'src/services/orderService.ts',
  'src/services/bookingService.ts',
  'src/services/customerService.ts',
  'src/services/inventoryService.ts',
  'src/services/loyaltyService.ts',
  'src/services/couponService.ts',
  'src/services/eventService.ts',
  'src/services/chatService.ts',
  'src/services/videoCallService.ts',
  'src/services/transcriptionService.ts',
  'src/services/w9Service.ts',

  // Notifications, Hooks & Utilities
  'src/hooks/useGlobalNotifications.ts',
  'src/hooks/useChats.ts',
  'src/hooks/useCacheBuster.ts',
  'src/hooks/useAutofill.ts',
  'src/utils/autofill.ts',
  'src/utils/aiKnowledge.ts',
  'src/data/faqs.ts',

  // Dashboard Modules
  'src/modules/dashboard/CrmModule.tsx',
  'src/modules/dashboard/ContractsModule.tsx',
  'src/modules/dashboard/SettingsModule.tsx',
  'src/modules/dashboard/InventoryModule.tsx',
  'src/modules/dashboard/AIAutomationModule.tsx',
  'src/modules/dashboard/VideoRoomsModule.tsx',
  'src/modules/dashboard/PosModule.tsx',
  'src/modules/dashboard/D2CContentModule.tsx',
  'src/modules/dashboard/DeliveriesModule.tsx',
  'src/modules/dashboard/FulfillmentModule.tsx',
  'src/modules/dashboard/InvoicingModule.tsx',
  'src/modules/dashboard/SubscriptionsModule.tsx',
  'src/modules/dashboard/DiscountsModule.tsx',
  'src/modules/dashboard/ReviewsModule.tsx',
  'src/modules/dashboard/BlogModule.tsx',
  'src/modules/dashboard/EventsModule.tsx',
  'src/modules/dashboard/FormsModule.tsx',
  'src/modules/dashboard/AnalyticsModule.tsx',
  'src/modules/dashboard/PayrollModule.tsx',
  'src/modules/dashboard/TimeclockModule.tsx',
  'src/modules/dashboard/GiftCardsModule.tsx',
  'src/modules/dashboard/TicketScannerModule.tsx',
  'src/modules/dashboard/SocialMediaModule.tsx',
  'src/modules/dashboard/SMSBlastsModule.tsx',
  'src/modules/dashboard/EmailBlastsModule.tsx',
  'src/modules/dashboard/MenuModule.tsx',
  'src/modules/dashboard/OrdersModule.tsx',
  'src/modules/dashboard/ChatModule.tsx',

  // Components & Pages
  'src/components/ChatWidget.tsx',
  'src/components/chat/ChatMessageRenderer.tsx',
  'src/components/BookingSettingsModal.tsx',
  'src/components/LiveStreamTipModal.tsx',
  'src/utils/seoCatalog.ts',
  'src/components/SEOHead.tsx',
  'scripts/generate-prerender.ts',
  'firestore.rules',
  'storage.rules',
  'src/types/index.ts',
  'scripts/pull-upstream-engine.mjs',
  'scripts/deploy-rules.mjs',
  'scripts/push-client-update.mjs',
  'src/pages/Dashboard.tsx',
  'src/pages/VideoCallPage.tsx',
  'src/pages/LiveStreamPage.tsx',
  'src/pages/D2CShowcasePage.tsx',
  'src/App.tsx',
  'src/utils/licenseHelper.ts',
  'src/config/bcos-license.json',

  // Client Documentation & Interactive Onboarding Tools
  'docs/client/CLIENT_ONBOARDING_GUIDE.html',
  'docs/client/CLIENT_SECRETS_ONBOARDING_GUIDE.html',
  'docs/client/HOW_TO_CUSTOMIZE_FRONTEND.html',
  'docs/client/HOW_TO_CUSTOMIZE_STORE_FRONTEND.html',
  'docs/client/HOW_TO_TRANSFER_REPO.html',
  'public/docs/CLIENT_ONBOARDING_GUIDE.html',
  'public/docs/CLIENT_SECRETS_ONBOARDING_GUIDE.html',
  'public/docs/HOW_TO_CUSTOMIZE_FRONTEND.html',
  'public/docs/HOW_TO_CUSTOMIZE_STORE_FRONTEND.html',
  'public/docs/HOW_TO_TRANSFER_REPO.html',
];

// Strict Security Blacklist: Under no circumstance will custom legal docs, private business plans, or user contracts ever be synced
export const FORBIDDEN_ENGINE_SYNC_PATHS = [
  'legal docs',
  'legal-doc-app',
  'docs/developer',
  'contracts',
  'src/data/legalTemplates.ts',
  'src/siteConfig.ts',
  'src/views/home',
  '.env',
  '.env.local',
  '.env.production'
];

export default async function handler(req: any, res: any) {
  // Set CORS headers so client AI editors and local dev runtimes can call it
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST' && req.method !== 'GET') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  try {
    const db = getAdminDb();

    const cleanHost = (val: string) => (val || '')
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, '')
      .replace(/\/.*$/, '')
      .replace(/^www\./, '');

    const key = (req.body?.key || req.query?.key || req.body?.licenseKey || req.query?.licenseKey || '').trim();
    const repo = (req.body?.repo || req.query?.repo || '').trim().toLowerCase();
    const rawDomain = (req.body?.domain || req.query?.domain || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
    const cleanDomain = cleanHost(rawDomain);
    const email = (req.body?.email || req.query?.email || '').trim().toLowerCase();
    const project = (req.body?.project || req.query?.project || req.body?.slug || req.query?.slug || '').trim().toLowerCase();

    if (!key && !repo && !cleanDomain && !email) {
      return res.status(400).json({
        eligible: false,
        error: 'Client license key, repository, domain, or email is required to request upstream engine updates.'
      });
    }

    // 1. Verify Client in Firestore Retainers (agency_subscriptions) first
    let customerDoc: any = null;
    let customerData: any = null;

    // A. Direct Lookup by License Key / Subscription Doc ID
    if (key) {
      const docDirect = await db.collection('agency_subscriptions').doc(key).get();
      if (docDirect.exists) {
        customerDoc = docDirect;
        customerData = docDirect.data();
      } else {
        const qStripe = await db.collection('agency_subscriptions').where('stripeSubscriptionId', '==', key).limit(1).get();
        if (!qStripe.empty) {
          customerDoc = qStripe.docs[0];
          customerData = customerDoc.data();
        }
      }
    }

    // B. Check agency_subscriptions by repo
    if (!customerData && repo) {
      const qAgencyRepo = await db.collection('agency_subscriptions').where('repo', '==', repo).limit(1).get();
      if (!qAgencyRepo.empty) {
        customerDoc = qAgencyRepo.docs[0];
        customerData = customerDoc.data();
      }
    }

    // C. Check agency_subscriptions by domain
    if (!customerData && cleanDomain) {
      const qAgencyDomain = await db.collection('agency_subscriptions').where('domain', '==', cleanDomain).limit(1).get();
      if (!qAgencyDomain.empty) {
        customerDoc = qAgencyDomain.docs[0];
        customerData = customerDoc.data();
      } else {
        const qAgencyDomainWww = await db.collection('agency_subscriptions').where('domain', '==', `www.${cleanDomain}`).limit(1).get();
        if (!qAgencyDomainWww.empty) {
          customerDoc = qAgencyDomainWww.docs[0];
          customerData = customerDoc.data();
        }
      }
    }

    // D. Check agency_subscriptions by email & multi-project resolution
    if (!customerData && email) {
      const qAgencyEmail = await db.collection('agency_subscriptions').where('clientEmail', '==', email).get();
      if (!qAgencyEmail.empty) {
        const matches = qAgencyEmail.docs.map(d => ({ doc: d, data: d.data() }));

        if (matches.length === 1 && !project) {
          customerDoc = matches[0].doc;
          customerData = matches[0].data;
        } else if (project) {
          const matched = matches.find(m => {
            const pSlug = (m.data.projectSlug || '').toLowerCase();
            const pName = (m.data.projectName || '').toLowerCase();
            const pRepo = (m.data.repo || '').toLowerCase();
            return pSlug === project || pName === project || pName.includes(project) || pRepo.includes(project);
          });
          if (matched) {
            customerDoc = matched.doc;
            customerData = matched.data;
          } else {
            return res.status(404).json({
              eligible: false,
              error: `Project "${project}" not found under email ${email}. Available sites: ${matches.map(m => m.data.projectSlug || m.data.projectName || m.doc.id).join(', ')}`,
              availableProjects: matches.map(m => ({ id: m.doc.id, name: m.data.projectName || 'Main Site', slug: m.data.projectSlug || m.doc.id }))
            });
          }
        } else {
          return res.status(400).json({
            eligible: false,
            error: `Multiple projects found for ${email}. Please specify which site to update using &project=<slug>`,
            availableProjects: matches.map(m => ({ id: m.doc.id, name: m.data.projectName || 'Main Site', slug: m.data.projectSlug || m.doc.id }))
          });
        }
      }
    }

    // D. Scan agency_subscriptions fallback if domain/repo had formatting or subdomain
    if (!customerData && (cleanDomain || repo)) {
      const allAgency = await db.collection('agency_subscriptions').get();
      for (const doc of allAgency.docs) {
        const d = doc.data();
        const r = (d.repo || '').toLowerCase();
        const dom = cleanHost(d.domain);
        if (repo && r === repo) {
          customerDoc = doc;
          customerData = d;
          break;
        }
        if (cleanDomain && (dom === cleanDomain || dom === `www.${cleanDomain}` || cleanDomain === `www.${dom}`)) {
          customerDoc = doc;
          customerData = d;
          break;
        }
      }
    }

    // E. Fallback: Check pos_customers
    if (!customerData && repo) {
      const qRepo = await db.collection('pos_customers').where('repo', '==', repo).limit(1).get();
      if (!qRepo.empty) {
        customerDoc = qRepo.docs[0];
        customerData = customerDoc.data();
      }
    }

    if (!customerData && cleanDomain) {
      const qDomain = await db.collection('pos_customers').where('domain', '==', cleanDomain).limit(1).get();
      if (!qDomain.empty) {
        customerDoc = qDomain.docs[0];
        customerData = customerDoc.data();
      } else {
        const qDomainWww = await db.collection('pos_customers').where('domain', '==', `www.${cleanDomain}`).limit(1).get();
        if (!qDomainWww.empty) {
          customerDoc = qDomainWww.docs[0];
          customerData = customerDoc.data();
        }
      }
    }

    // F. Fallback: Check legacy subscriptions collection
    if (!customerData) {
      if (repo) {
        const qSubRepo = await db.collection('subscriptions').where('repo', '==', repo).limit(1).get();
        if (!qSubRepo.empty) {
          customerDoc = qSubRepo.docs[0];
          customerData = customerDoc.data();
        }
      }
      if (!customerData && cleanDomain) {
        const qSubDom = await db.collection('subscriptions').where('domain', '==', cleanDomain).limit(1).get();
        if (!qSubDom.empty) {
          customerDoc = qSubDom.docs[0];
          customerData = customerDoc.data();
        }
      }
    }

    // G. Scan pos_customers fallback
    if (!customerData && (cleanDomain || repo)) {
      const allCust = await db.collection('pos_customers').get();
      for (const doc of allCust.docs) {
        const d = doc.data();
        const r = (d.repo || '').toLowerCase();
        const dom = cleanHost(d.domain);
        if (repo && r === repo) {
          customerDoc = doc;
          customerData = d;
          break;
        }
        if (cleanDomain && dom === cleanDomain) {
          customerDoc = doc;
          customerData = d;
          break;
        }
      }
    }

    if (!customerData) {
      return res.status(404).json({
        eligible: false,
        status: 'not_found',
        error: `Website (${cleanDomain || repo}) is not registered in the Agency CRM. Please contact SeventyOne.`
      });
    }

    // 2. Enforce Retainer Paywall: Must be active
    const retainerStatus = customerData.bcosStatus || customerData.status || 'not_enrolled';
    if (retainerStatus !== 'active') {
      return res.status(403).json({
        eligible: false,
        status: retainerStatus,
        error: `Upstream engine updates are suspended. Current retainer status: ${retainerStatus.toUpperCase()}. Please reactivate your retainer subscription with SeventyOne to receive updates.`
      });
    }

    // 3. Resolve GitHub Token to fetch from private Business-Core-OS-Template
    let token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
    if (!token) {
      try {
        const sysDoc = await db.collection('settings').doc('system').get();
        if (sysDoc.exists && sysDoc.data()?.githubToken) {
          token = sysDoc.data()?.githubToken;
        }
      } catch (e) {}
    }

    if (!token) {
      return res.status(500).json({
        eligible: true,
        error: 'Agency server missing GitHub Access Token to pull from Business-Core-OS-Template. Please configure GITHUB_TOKEN.'
      });
    }

    // 4. Fetch Whitelisted Engine Files directly from Business-Core-OS-Template
    const upstreamRepo = 'seventyxone/Business-Core-OS-Template';
    const files: Record<string, string> = {};
    const ghHeaders: Record<string, string> = {
      'Authorization': `Bearer ${token}`,
      'Accept': 'application/vnd.github.v3+json',
      'User-Agent': 'BCOS-Engine-Release'
    };

    const clientConfiguredModules: string[] | null = Array.isArray(customerData.configuredModules) && customerData.configuredModules.length > 0
      ? customerData.configuredModules
      : null; // null = Grandfathered / Full Access

    const MODULE_SPECIFIC_PATHS: Record<string, string> = {
      'src/modules/dashboard/InventoryModule.tsx': 'inventory',
      'src/views/dashboard/InventoryMetricsView.tsx': 'inventory',
      'src/modules/dashboard/ContractsModule.tsx': 'contracts',
      'src/views/dashboard/contracts/ContractsStatsView.tsx': 'contracts',
      'src/modules/dashboard/CrmModule.tsx': 'crm',
      'src/views/dashboard/crm/CrmStatsCardsView.tsx': 'crm',
      'src/views/dashboard/crm/CrmCustomerProfileView.tsx': 'crm',
      'src/modules/dashboard/AIAutomationModule.tsx': 'ai_assistant',
      'src/views/dashboard/ai-automation/AIAutomationHeaderView.tsx': 'ai_assistant',
      'src/components/BookingSettingsModal.tsx': 'booking',
      'src/views/booking/BookingFormView.tsx': 'booking',
      'src/views/booking/BookingHeaderView.tsx': 'booking',
      'src/views/booking/BookingSuccessView.tsx': 'booking',
      'src/modules/dashboard/BookingModule.tsx': 'booking',
      'src/views/dashboard/booking/BookingStatsView.tsx': 'booking',
      'src/views/services/ServicesCategorySection.tsx': 'services',
      'src/views/services/ServicesCtaSection.tsx': 'services',
      'src/views/services/ServicesHeroView.tsx': 'services',
      'api-handlers/_contract-send.ts': 'contracts',
      'api-handlers/_ai-automation.ts': 'ai_assistant',
      'api-handlers/_booking-request.ts': 'booking',
      'api-handlers/_calendar-insert.ts': 'booking',
      'src/modules/dashboard/VideoRoomsModule.tsx': 'video_rooms',
      'src/views/dashboard/video-rooms/VideoRoomsHeaderView.tsx': 'video_rooms',
      'src/pages/VideoCallPage.tsx': 'video_rooms',
      'src/pages/LiveStreamPage.tsx': 'video_rooms',
      'src/components/LiveStreamTipModal.tsx': 'video_rooms',
      'src/services/videoCallService.ts': 'video_rooms',
      'src/services/transcriptionService.ts': 'video_rooms',
      'src/modules/dashboard/D2CContentModule.tsx': 'd2c_content',
      'src/views/dashboard/d2c-content/D2CHeaderView.tsx': 'd2c_content',
      'src/views/dashboard/d2c-content/D2CStatsCardsView.tsx': 'd2c_content',
      'src/pages/D2CShowcasePage.tsx': 'd2c_content',
      'src/modules/dashboard/PosModule.tsx': 'pos',
      'src/views/dashboard/pos/PosCartSummaryView.tsx': 'pos',
      'src/modules/dashboard/DeliveriesModule.tsx': 'deliveries',
      'src/views/dashboard/deliveries/DeliveriesCardsListView.tsx': 'deliveries',
      'src/modules/dashboard/FulfillmentModule.tsx': 'fulfillment',
      'src/views/dashboard/fulfillment/FulfillmentOrdersGridView.tsx': 'fulfillment',
      'api-handlers/_shippo.ts': 'fulfillment',
      'src/modules/dashboard/InvoicingModule.tsx': 'invoicing',
      'src/views/dashboard/invoicing/InvoicingStatsView.tsx': 'invoicing',
      'src/modules/dashboard/SubscriptionsModule.tsx': 'subscriptions',
      'src/views/dashboard/subscriptions/SubscriptionsStatsView.tsx': 'subscriptions',
      'src/modules/dashboard/DiscountsModule.tsx': 'discounts',
      'src/views/dashboard/discounts/DiscountsTableView.tsx': 'discounts',
      'src/modules/dashboard/ReviewsModule.tsx': 'reviews',
      'src/views/dashboard/reviews/ReviewsMetricsCardsView.tsx': 'reviews',
      'src/modules/dashboard/BlogModule.tsx': 'blog',
      'src/views/dashboard/blog/BlogPostsGridView.tsx': 'blog',
      'src/modules/dashboard/EventsModule.tsx': 'events',
      'src/views/dashboard/events/EventsHeaderView.tsx': 'events',
      'src/views/dashboard/events/EventsGridView.tsx': 'events',
      'src/modules/dashboard/FormsModule.tsx': 'forms',
      'src/views/dashboard/forms/FormsGridView.tsx': 'forms',
      'src/modules/dashboard/AnalyticsModule.tsx': 'analytics',
      'src/views/dashboard/analytics/AnalyticsKpiCardsView.tsx': 'analytics',
      'src/modules/dashboard/PayrollModule.tsx': 'payroll',
      'src/views/dashboard/payroll/PayrollSummaryTableView.tsx': 'payroll',
      'src/modules/dashboard/TimeclockModule.tsx': 'timeclock',
      'src/views/dashboard/timeclock/TimeclockRecentActivityView.tsx': 'timeclock',
      'src/modules/dashboard/GiftCardsModule.tsx': 'gift_cards',
      'src/views/dashboard/gift-cards/GiftCardsStatsView.tsx': 'gift_cards',
      'src/modules/dashboard/TicketScannerModule.tsx': 'ticket_scanner',
      'src/views/dashboard/ticket-scanner/TicketScannerStatsView.tsx': 'ticket_scanner',
      'src/modules/dashboard/SocialMediaModule.tsx': 'social_media',
      'src/views/dashboard/social-media/SocialMediaStatsView.tsx': 'social_media',
      'src/modules/dashboard/SMSBlastsModule.tsx': 'sms_blasts',
      'src/views/dashboard/sms-blasts/SMSSubscribersListView.tsx': 'sms_blasts',
      'src/modules/dashboard/EmailBlastsModule.tsx': 'email_blasts',
      'src/views/dashboard/email-blasts/EmailSubscribersListView.tsx': 'email_blasts',
      'src/modules/dashboard/MenuModule.tsx': 'menu',
      'src/views/dashboard/menu/MenuHeaderView.tsx': 'menu',
      'src/modules/dashboard/OrdersModule.tsx': 'orders',
      'src/views/dashboard/orders/OrdersStatsView.tsx': 'orders',
      'src/modules/dashboard/ChatModule.tsx': 'chats',
      'src/views/dashboard/chat/ChatConversationsListView.tsx': 'chats',
    };

    for (const relPath of ALLOWED_ENGINE_SYNC_PATHS) {
      if (FORBIDDEN_ENGINE_SYNC_PATHS.some(f => relPath === f || relPath.startsWith(`${f}/`) || relPath.startsWith(`${f}\\`))) {
        console.warn(`[EngineUpdate] Blocked forbidden path from engine sync: ${relPath}`);
        continue;
      }

      // If client has an explicit module configuration, skip disabled module files
      const requiredMod = MODULE_SPECIFIC_PATHS[relPath];
      if (requiredMod && clientConfiguredModules && !clientConfiguredModules.includes(requiredMod)) {
        console.log(`[EngineUpdate] Skipping ${relPath} - '${requiredMod}' not in client's configured modules.`);
        continue;
      }

      let fileContent: string | null = null;
      const candidateRepos = [
        'seventyxone/Business-Core-OS-Template',
        'seventyxone/personahub'
      ];

      for (const candidate of candidateRepos) {
        try {
          const fileUrl = `https://api.github.com/repos/${candidate}/contents/${relPath}?ref=main`;
          const fileRes = await fetch(fileUrl, { headers: ghHeaders });
          if (fileRes.ok) {
            const data = await fileRes.json();
            if (data && data.content) {
              const cleanBase64 = data.content.replace(/\n/g, '');
              fileContent = Buffer.from(cleanBase64, 'base64').toString('utf8');
              break;
            }
          }
        } catch (err: any) {
          // Fallback to next candidate
        }
      }

      if (fileContent !== null) {
        files[relPath] = fileContent;
      } else {
        console.warn(`[EngineUpdate] Could not fetch ${relPath} from any candidate repository.`);
      }
    }

    // Always synthesize client-specific license manifest into src/config/bcos-license.json
    files['src/config/bcos-license.json'] = JSON.stringify({
      syncedAt: new Date().toISOString(),
      domain: customerData.domain || cleanDomain || '',
      key: key || customerDoc?.id || '',
      email: customerData.clientEmail || email || '',
      projectName: customerData.projectName || 'Main Site',
      projectSlug: customerData.projectSlug || 'default',
      configuredModules: clientConfiguredModules || null,
      allowedModules: clientConfiguredModules || null,
      allowCustomModules: customerData.allowCustomModules !== false,
      engineVersion: '2.5.0',
      updateSequence: 105,
      hasActiveSubscription: true,
      lastEngineSync: new Date().toISOString()
    }, null, 2);

    return res.status(200).json({
      eligible: true,
      status: 'active',
      upstreamRepo,
      engineVersion: '2.5.0',
      updateSequence: 105,
      releaseNotes: 'AI-safe .incoming merge staging, sovereign SEO, and living software update tracking.',
      fileCount: Object.keys(files).length,
      timestamp: new Date().toISOString(),
      configuredModules: clientConfiguredModules,
      allowCustomModules: customerData.allowCustomModules !== false,
      projectName: customerData.projectName || 'Main Site',
      projectSlug: customerData.projectSlug || 'default',
      clientConfig: {
        allowedModules: clientConfiguredModules,
        allowCustomModules: customerData.allowCustomModules !== false,
        clientName: customerData.clientName || '',
        projectName: customerData.projectName || 'Main Site',
        projectSlug: customerData.projectSlug || 'default',
        domain: customerData.domain || cleanDomain || '',
        engineVersion: '2.5.0',
        updateSequence: 105
      },
      files
    });
  } catch (err: any) {
    console.error('[EngineUpdate] Error handling request:', err);
    return res.status(500).json({
      eligible: false,
      error: `Internal server error: ${err.message}`
    });
  }
}
