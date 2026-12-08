import { initializeApp, getApps, cert } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import * as dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });
dotenv.config({ path: path.resolve(process.cwd(), '.env.local') });

let serviceAccount = null;
if (process.env.FIREBASE_SERVICE_ACCOUNT) {
  try {
    serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);
  } catch (e) {
    try {
      serviceAccount = JSON.parse(Buffer.from(process.env.FIREBASE_SERVICE_ACCOUNT, 'base64').toString('utf8'));
    } catch (e2) {}
  }
}

if (!serviceAccount) {
  const candidatePaths = [
    path.join(process.cwd(), 'api', 'firebase-service-account.json'),
    path.join(process.cwd(), 'firebase-service-account.json'),
  ];
  for (const p of candidatePaths) {
    if (fs.existsSync(p)) {
      try {
        serviceAccount = JSON.parse(fs.readFileSync(p, 'utf8'));
        break;
      } catch (err) {}
    }
  }
}

if (getApps().length === 0) {
  if (serviceAccount) {
    initializeApp({ credential: cert(serviceAccount) });
  } else if (process.env.VITE_FIREBASE_PROJECT_ID) {
    initializeApp({ projectId: process.env.VITE_FIREBASE_PROJECT_ID });
  } else {
    initializeApp();
  }
}

const db = getFirestore();

export const DEFAULT_SYSTEM_MODULES = [
  { id: 'chats', label: 'Live Chats & AI Inbox', desc: 'Customer live support, session assignment & automated AI agent responses', category: 'Customer Support' },
  { id: 'crm', label: 'CRM & Client Database', desc: 'Central customer profile directory, NFC cards, and spend ledger', category: 'Customer Management' },
  { id: 'booking', label: 'Booking & Appointments', desc: 'Appointment calendar, automated reminders, and client scheduling', category: 'Operations' },
  { id: 'video_rooms', label: 'Video Consultation Rooms', desc: 'HD video consultations and client screen sharing', category: 'Operations' },
  { id: 'events', label: 'Events & Ticketing', desc: 'Paid and free events, QR ticket issuing, and capacity limits', category: 'Events & Media' },
  { id: 'ticket_scanner', label: 'Door Ticket Scanner', desc: 'Live camera scanner for event check-in and QR verification', category: 'Events & Media' },
  { id: 'forms', label: 'Custom Forms & Questionnaires', desc: 'Custom lead capture forms and customer intake questionnaires', category: 'Customer Management' },
  { id: 'inventory', label: 'Inventory & Product Catalog', desc: 'Product catalog, low-stock alerts, and variant management', category: 'Commerce' },
  { id: 'pos', label: 'Point of Sale (POS)', desc: 'Unified register, barcode scan, and hardware-free Tap to Pay', category: 'Commerce' },
  { id: 'orders', label: 'Orders & Sales History', desc: 'Order tracking, receipt generation, and fulfillment statuses', category: 'Commerce' },
  { id: 'invoices', label: 'Invoices & Estimates', desc: 'Digital PDF invoices, line items, and instant Stripe payment links', category: 'Finance' },
  { id: 'contracts', label: 'Documents & E-Signatures', desc: 'Legal agreements, proposal contracts, and tamper-proof e-signatures', category: 'Finance' },
  { id: 'gift_cards', label: 'Gift Cards & Vouchers', desc: 'Digital gift certificates, balance lookup, and checkout redemption', category: 'Commerce' },
  { id: 'subscriptions', label: 'Memberships & Subscriptions', desc: 'Recurring billing, membership tiers, and automated renewals', category: 'Finance' },
  { id: 'discounts', label: 'Promo Codes & Discounts', desc: 'Percentage and fixed promo codes, expirations, and usage limits', category: 'Marketing' },
  { id: 'reviews', label: 'Reviews & Feedback Loop', desc: 'Automated 5-star Google review requests and discount incentives', category: 'Marketing' },
  { id: 'fulfillment', label: 'Fulfillment & Shipping', desc: 'Shippo label generation, batch packing slips, and tracking emails', category: 'Logistics' },
  { id: 'deliveries', label: 'Dispatch & Deliveries', desc: 'Real-time courier routing, delivery radius, and driver assignment', category: 'Logistics' },
  { id: 'driver_app', label: 'Driver App', desc: 'Mobile delivery courier interface with GPS turn-by-turn navigation', category: 'Logistics' },
  { id: 'blog', label: 'Blog CMS', desc: 'SEO blog publisher, tag taxonomy, and Gemini AI auto-generation', category: 'Marketing' },
  { id: 'd2c_content', label: 'D2C Media Vault', desc: 'Paywalled audio streams, media drops, and digital downloads', category: 'Events & Media' },
  { id: 'email_blasts', label: 'Email Marketing', desc: 'Targeted broadcast newsletters, opt-in tracking, and analytics', category: 'Marketing' },
  { id: 'sms_blasts', label: 'SMS Marketing', desc: 'Broadcast text promotions via SMS gateway to customer base', category: 'Marketing' },
  { id: 'payroll', label: 'Payroll & Hourly Wages', desc: 'Automated hour calculation, hourly wages, and pay disbursements', category: 'Human Resources' },
  { id: 'timeclock', label: 'Timeclock', desc: 'Employee shift clock-in / clock-out with geolocation stamps', category: 'Human Resources' },
  { id: 'analytics', label: 'Business Analytics', desc: 'Gross revenue, conversion rate, customer lifetime value, and trends', category: 'Operations' },
  { id: 'settings', label: 'Settings & Security', desc: 'System configuration, team management, permissions, and health gate', category: 'System' }
];

export const DEFAULT_BASE_NAV_ITEMS = [
  { id: 'home', label: 'Homepage', path: '/' },
  { id: 'services', label: 'Services', path: '/services' },
  { id: 'booking', label: 'Book Appointment', path: '/booking' },
  { id: 'events', label: 'Events & Tickets', path: '/events' },
  { id: 'store', label: 'Store & POS', path: '/store' },
  { id: 'blog', label: 'Blog & Articles', path: '/blog' },
  { id: 'connect', label: 'Connect & Contact', path: '/connect' },
  { id: 'portal', label: 'Client Portal', path: '/portal' },
  { id: 'card', label: 'Digital Business Card', path: '/card' },
  { id: 'terms', label: 'Terms & Privacy', path: '/terms' },
  { id: 'admin', label: 'Admin Dashboard', path: '/dashboard' }
];

const DEFAULT_ROLES = [
  {
    id: 'manager',
    name: 'Operations Manager',
    description: 'High-level operational access across appointments, CRM, orders, and delivery dispatch.',
    permissions: {
      canViewChats: true,
      canViewCRM: true,
      canManageAppointments: true,
      canManageEvents: true,
      canManageForms: true,
      canManageInventory: true,
      canManagePOS: true,
      canManageOrders: true,
      canManageInvoices: true,
      canManageContracts: true,
      canManageGiftCards: true,
      canManageSubscriptions: true,
      canManageDiscounts: true,
      canManageReviews: true,
      canManageFulfillment: true,
      canManageDeliveries: true,
      canManageBlog: true,
      canManageD2C: true,
      canManageMarketing: true,
      canManagePayroll: false,
      canManageTimeclock: true,
      canManageAnalytics: true,
      canManageSettings: false,
      canManageDelivery: true,
      canManageHours: true,
      canManageNotifications: true,
      canManageCustomerMerge: true,
      canManageRoles: false,
      canManageTeam: false
    }
  },
  {
    id: 'staff',
    name: 'Standard Staff',
    description: 'Everyday operational staff: customer inquiries, appointment booking, POS checkout, and timeclock.',
    permissions: {
      canViewChats: true,
      canViewCRM: true,
      canManageAppointments: true,
      canManageEvents: false,
      canManageForms: false,
      canManageInventory: false,
      canManagePOS: true,
      canManageOrders: true,
      canManageInvoices: false,
      canManageContracts: false,
      canManageGiftCards: false,
      canManageSubscriptions: false,
      canManageDiscounts: false,
      canManageReviews: false,
      canManageFulfillment: false,
      canManageDeliveries: false,
      canManageBlog: false,
      canManageD2C: false,
      canManageMarketing: false,
      canManagePayroll: false,
      canManageTimeclock: true,
      canManageAnalytics: false,
      canManageSettings: false,
      canManageDelivery: false,
      canManageHours: false,
      canManageNotifications: false,
      canManageCustomerMerge: false,
      canManageRoles: false,
      canManageTeam: false
    }
  },
  {
    id: 'courier',
    name: 'Delivery Driver / Courier',
    description: 'Access to the Driver Mobile App and order delivery dispatch.',
    permissions: {
      canViewChats: false,
      canViewCRM: false,
      canManageAppointments: false,
      canManageEvents: false,
      canManageForms: false,
      canManageInventory: false,
      canManagePOS: false,
      canManageOrders: false,
      canManageInvoices: false,
      canManageContracts: false,
      canManageGiftCards: false,
      canManageSubscriptions: false,
      canManageDiscounts: false,
      canManageReviews: false,
      canManageFulfillment: false,
      canManageDeliveries: true,
      canManageBlog: false,
      canManageD2C: false,
      canManageMarketing: false,
      canManagePayroll: false,
      canManageTimeclock: true,
      canManageAnalytics: false,
      canManageSettings: false,
      canManageDelivery: false,
      canManageHours: false,
      canManageNotifications: false,
      canManageCustomerMerge: false,
      canManageRoles: false,
      canManageTeam: false
    }
  }
];

async function seed() {
  console.log('🌱 Starting Master Database Seeding for Business Core OS...');

  try {
    // 1. Seed settings/modules
    console.log('📦 Seeding settings/modules (27 system modules)...');
    const modulesRef = db.collection('settings').doc('modules');
    const modulesSnap = await modulesRef.get();
    const existingModules = modulesSnap.exists ? modulesSnap.data() : {};

    await modulesRef.set({
      hiddenModules: existingModules.hiddenModules || {},
      ownerOnlyModules: {
        settings: true,
        payroll: true,
        ...(existingModules.ownerOnlyModules || {})
      },
      customModules: existingModules.customModules || [],
      seededAt: new Date(),
      updatedAt: new Date()
    }, { merge: true });
    console.log('   ✅ settings/modules seeded successfully.');

    // 2. Seed settings/homepage_nav
    console.log('🧭 Seeding settings/homepage_nav (11 base navigation pages)...');
    const navRef = db.collection('settings').doc('homepage_nav');
    const navSnap = await navRef.get();
    const existingNav = navSnap.exists ? navSnap.data() : {};
    
    const visibleItems = { ...(existingNav.visibleItems || {}) };
    DEFAULT_BASE_NAV_ITEMS.forEach(item => {
      if (visibleItems[item.id] === undefined) {
        visibleItems[item.id] = true;
      }
    });

    await navRef.set({
      visibleItems,
      customItems: existingNav.customItems || [],
      seededAt: new Date(),
      updatedAt: new Date()
    }, { merge: true });
    console.log('   ✅ settings/homepage_nav seeded successfully.');

    // 3. Seed roles collection
    console.log('🛡️  Seeding roles collection (manager, staff, courier)...');
    for (const r of DEFAULT_ROLES) {
      await db.collection('roles').doc(r.id).set(r, { merge: true });
      console.log(`   ✅ Role '${r.id}' initialized.`);
    }

    // 4. Seed settings/general
    console.log('⚙️  Seeding settings/general...');
    const generalRef = db.collection('settings').doc('general');
    await generalRef.set({
      businessName: process.env.VITE_BUSINESS_NAME || 'Business Core OS',
      primaryEmail: process.env.OWNER_EMAIL || process.env.BUSINESS_EMAIL || '',
      phone: process.env.BUSINESS_PHONE || '',
      initializedAt: new Date(),
      updatedAt: new Date()
    }, { merge: true });
    console.log('   ✅ settings/general seeded successfully.');

    console.log('\n🎉 Master database seeding completed successfully!');
    console.log('   All 27 operational modules, 11 navigation pages, and security roles are active.');
    process.exit(0);
  } catch (err) {
    console.error('\n❌ Database seeding failed:', err);
    process.exit(1);
  }
}

seed();
