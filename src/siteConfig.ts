// ╔══════════════════════════════════════════════════════════════╗
// ║  SITE CONFIGURATION TEMPLATE                                 ║
// ║                                                               ║
// ║  Copy this file to `siteConfig.ts` in the same directory      ║
// ║  and fill in your own personal information.                   ║
// ║                                                               ║
// ║  cp src/siteConfig.template.ts src/siteConfig.ts              ║
// ╚══════════════════════════════════════════════════════════════╝

import {
  HeartHandshake,
  Code,
  Palette,
  Cpu,
  Users,
  Settings,
  Lightbulb,
  Code2,
  Sparkles,
  Layers,
  ShieldCheck,
  Globe,
} from "lucide-react";

// ─── Environment Variable Resolver ────────────────────────────
// Resolves environment variables seamlessly in both Vite client (import.meta.env) and Node server (process.env)
const getEnv = (key: string): string => {
  if (typeof import.meta !== 'undefined' && (import.meta as any).env?.[key]) {
    return (import.meta as any).env[key];
  }
  if (typeof process !== 'undefined' && process.env?.[key]) {
    return process.env[key];
  }
  return '';
};

// ─── Dynamic Value Computation Helpers ────────────────────────
const configuredDomain = getEnv('VITE_SITE_DOMAIN') || "yourdomain.com";
const cleanDomain = (configuredDomain || '').replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/.*$/, '');
const isPlaceholderDomain = !cleanDomain || cleanDomain === 'yourdomain.com';
const resolvedWebUrl = isPlaceholderDomain ? "https://yourdomain.com" : `https://${cleanDomain}`;

const street = "123 Innovation Way";
const city = "New York";
const state = "NY";
const zip = "10001";
const country = "United States";
const fullAddress = `${street}, ${city}, ${state} ${zip}`;
const encodedAddress = encodeURIComponent(fullAddress);

const firebaseProjectId = getEnv('VITE_FIREBASE_PROJECT_ID') || "your-project-id";

export const siteConfig = {
  // ─── Feature Flags & Optional Add-ons ───────────────────────
  features: {
    enableVendorW9: false, // Default false: corporate W-9 tax center is hidden for client templates
    enableNfcProducts: false, // Default false: Smart NFC hardware pages hidden unless enabled
    enableAudioEngineering: false, // Default false: Audio recording pages hidden unless enabled
    enableAICreative: false, // Default false: AI artwork pages hidden unless enabled
    enableBCOSGuide: false, // Default false: BCOS capabilities guide is agency-only
  },

  // ─── Theme ──────────────────────────────────────────────────
  theme: {
    primary: "amber", // Change to "blue", "emerald", "rose", etc.
    surface: "zinc",  // Change to "slate", "gray", "neutral", "stone"
  },

  // ─── Identity ───────────────────────────────────────────────
  name: getEnv('VITE_SITE_NAME') || getEnv('VITE_BUSINESS_NAME') || "Business Core OS",
  shortName: getEnv('VITE_SHORT_NAME') || getEnv('VITE_SITE_NAME') || "Business Core OS",
  brandName: getEnv('VITE_BRAND_NAME') || getEnv('VITE_SITE_NAME') || "Business Core OS",
  legalName: getEnv('VITE_LEGAL_NAME') || getEnv('VITE_BUSINESS_LEGAL_NAME') || "Your Business LLC",
  tagline: getEnv('VITE_TAGLINE') || "Modern Digital Infrastructure & Sovereign Solutions",
  heroDescription: getEnv('VITE_HERO_DESCRIPTION') || "We provide comprehensive professional services and digital solutions tailored to help businesses, creators, and organizations operate efficiently and achieve their goals.",

  // ─── Contact ────────────────────────────────────────────────
  email: getEnv('VITE_CONTACT_EMAIL') || "contact@yourdomain.com",
  adminEmail: getEnv('VITE_ADMIN_EMAIL') || getEnv('VITE_CONTACT_EMAIL') || "contact@yourdomain.com",
  phone: getEnv('VITE_CONTACT_PHONE') || "+15550000000",
  phoneFormatted: getEnv('VITE_CONTACT_PHONE_FORMATTED') || "(555) 000-0000",
  phoneDisplay: getEnv('VITE_CONTACT_PHONE_DISPLAY') || "+1 (555) 000-0000",
  isTextable: getEnv('VITE_PHONE_IS_TEXTABLE') === 'false' ? false : true,
  smsPhone: getEnv('VITE_SMS_PHONE') || "",
  smsPhoneFormatted: getEnv('VITE_SMS_PHONE_FORMATTED') || "",

  // ─── Square Point of Sale (Optional In-Person Mobile Register) ───
  square: {
    appId: getEnv('VITE_SQUARE_APP_ID') || '',
    locationId: getEnv('VITE_SQUARE_LOCATION_ID') || '',
  },

  // ─── Location ───────────────────────────────────────────────
  // Map URLs and full address are automatically computed dynamically from the street, city, state, and zip.
  address: {
    street,
    city,
    state,
    zip,
    country,
    full: fullAddress,
    googleMapsUrl: `https://maps.google.com/?q=${encodedAddress}`,
    appleMapsUrl: `https://maps.apple.com/?q=${encodedAddress}`,
  },

  // ─── Web ────────────────────────────────────────────────────
  // All URLs automatically compute from domain. You only need to change configuredDomain above!
  domain: cleanDomain || "yourdomain.com",
  websiteUrl: resolvedWebUrl,
  dashboardUrl: `${resolvedWebUrl}/dashboard`,
  loginUrl: `${resolvedWebUrl}/login`,
  faviconUrl: "/images/logo.png",

  // ─── Corporate Tax & Form W-9 Settings ─────────────────────
  // Used to automatically generate certified PDF Form W-9 for commercial accounts ($600+ spend)
  tax: {
    enabled: true,
    legalName: "Your Legal Name or Business LLC",
    businessName: "Your Business LLC",
    taxClassification: "llc" as const,
    address: street,
    cityStateZip: `${city}, ${state} ${zip}`,
    ein: "00-0000000",
    signeeName: "Authorized Officer",
    signeeTitle: "Owner / Principal",
  },

  // ─── Branding / Images ─────────────────────────────────────
  // Place your logo and profile photo in public/images/
  logo: "/images/logo.png",
  selfie: "/images/selfie.png",

  // ─── Badges (shown in hero section) ─────────────────────────
  // Add/remove badges to match your skills. Each needs a lucide icon.
  badges: [
    { icon: HeartHandshake, label: "Trusted Partner", iconColor: "text-primary-500" },
    { icon: Cpu, label: "Modern Solutions", iconColor: "text-primary-500" },
    { icon: Code, label: "Custom Software", iconColor: "text-primary-500" },
    { icon: Settings, label: "Workflow Automation", iconColor: "text-primary-400" },
    { icon: Palette, label: "Brand & UI/UX Design", iconColor: "text-primary-500" },
    { icon: Users, label: "Cloud Systems", iconColor: "text-primary-600" },
  ],

  // ─── Skills / Contributions Grid ────────────────────────────
  // These appear on the home page. Link them to service anchors or external URLs.
  skills: [
    {
      icon: Code,
      label: "Custom Web Applications",
      colorClasses: "hover:border-primary-500/50",
      iconBg: "bg-primary-500/10 group-hover:bg-primary-500/20",
      iconColor: "text-primary-500",
      link: "/services#digital-web-solutions",
    },
    {
      icon: Settings,
      label: "Workflow Automation",
      colorClasses: "hover:border-primary-500/50",
      iconBg: "bg-primary-500/10 group-hover:bg-primary-500/20",
      iconColor: "text-primary-500",
      link: "/services#strategy-technology-consulting",
    },
    {
      icon: Cpu,
      label: "Cloud Architecture",
      colorClasses: "hover:border-primary-500/50",
      iconBg: "bg-primary-500/10 group-hover:bg-primary-500/20",
      iconColor: "text-primary-500",
      link: "/services#managed-cloud-services-support",
    },
    {
      icon: Palette,
      label: "Brand & UI/UX Design",
      colorClasses: "hover:border-primary-400/50",
      iconBg: "bg-primary-500/10 group-hover:bg-primary-500/20",
      iconColor: "text-primary-500",
      link: "/services#creative-brand-design",
    },
    {
      icon: Lightbulb,
      label: "Technology Consulting",
      colorClasses: "hover:border-primary-400/50",
      iconBg: "bg-primary-400/10 group-hover:bg-primary-400/20",
      iconColor: "text-primary-400",
      link: "/services#strategy-technology-consulting",
    },
    {
      icon: Layers,
      label: "Systems Optimization",
      colorClasses: "hover:border-primary-400/50",
      iconBg: "bg-primary-400/10 group-hover:bg-primary-400/20",
      iconColor: "text-primary-400",
      link: "/services#strategy-technology-consulting",
    },
    {
      icon: Users,
      label: "Client Advisory",
      colorClasses: "hover:border-primary-500/50",
      iconBg: "bg-primary-100 group-hover:bg-primary-200",
      iconColor: "text-primary-600",
      link: "/services#strategy-technology-consulting",
    },
    {
      icon: ShieldCheck,
      label: "Enterprise Support",
      colorClasses: "hover:border-primary-400/50",
      iconBg: "bg-primary-400/10 group-hover:bg-primary-400/20",
      iconColor: "text-primary-400",
      link: "/services#managed-cloud-services-support",
    },
  ],

  // ─── Bio ────────────────────────────────────────────────────
  // Each string is a paragraph displayed in the "About Me" section.
  bio: [
    "We specialize in building modern digital infrastructure, streamlined workflows, and high-performance web applications that empower independent businesses and organizations to thrive.",
    "With a focus on engineering precision, user-centric design, and scalable cloud architectures, we deliver customized systems tailored to your specific operational needs.",
    "From direct-to-consumer platforms and client management portals to continuous technical advisory and maintenance, our mission is to eliminate technical friction and foster long-term growth.",
    "Partner with us to transform your digital presence, automate repetitive operations, and unlock true data sovereignty.",
  ],
  quote: "Empowering businesses through sovereign technology, resilient architectures, and intentional design.",

  // ─── Partnerships ───────────────────────────────────────────
  // Organizations you are affiliated with. Remove or add as needed.
  partnerships: [
    {
      name: "Partner A",
      fullName: "Strategic Technology Partner",
      link: "https://example.org",
      image: "/images/logo.png",
      roles: ["Technology Partner"],
      description: "Collaborative systems architecture and cloud integrations.",
      hoverColor: "group-hover:text-primary-500",
    },
    {
      name: "Partner B",
      fullName: "Solutions Network Partner",
      link: "https://example.org",
      image: "/images/logo.png",
      roles: ["Solutions Partner"],
      description: "Enterprise workflow advisory and deployment support.",
      hoverColor: "group-hover:text-primary-400",
    },
  ],

  // ─── Services ───────────────────────────────────────────────
  // These are your service categories displayed on the /services page and digital business card.
  // Each category has a title, icon, colors, description, and list of service items.
  serviceCategories: [
    {
      title: "Digital & Web Solutions",
      icon: Code2,
      color: "text-primary-500",
      bgColor: "bg-primary-500/10",
      borderColor: "border-primary-500/20",
      description: "Tailored full-stack platforms, client portals, and e-commerce architectures engineered for speed, conversion, and reliability.",
      items: [
        { name: "Custom Web Applications", desc: "Bespoke web applications built for speed, conversion, and user delight." },
        { name: "Client Management Portals", desc: "Centralized workspaces for invoices, contracts, deliverables, and communication." },
        { name: "E-Commerce & Digital POS", desc: "Frictionless checkout experiences, digital inventory tracking, and payment gateways." },
        { name: "API & System Integrations", desc: "Seamless interoperability across Stripe, logistics, communication, and analytics APIs." },
      ],
    },
    {
      title: "Strategy & Technology Consulting",
      icon: Lightbulb,
      color: "text-primary-500",
      bgColor: "bg-primary-500/10",
      borderColor: "border-primary-500/20",
      description: "Strategic guidance to optimize operations, streamline digital toolchains, and design resilient technology roadmaps.",
      items: [
        { name: "Workflow Optimization", desc: "Automate repetitive administrative workflows to save hours every business week." },
        { name: "Tech Stack Advisory", desc: "Objective architectural guidance to eliminate unnecessary subscription overhead." },
        { name: "Architecture Planning", desc: "Scalable infrastructure roadmaps designed to support sustained long-term growth." },
        { name: "Digital Transformation", desc: "Modernize legacy operational workflows into responsive, cloud-native platforms." },
      ],
    },
    {
      title: "Creative & Brand Design",
      icon: Palette,
      color: "text-primary-500",
      bgColor: "bg-primary-500/10",
      borderColor: "border-primary-500/20",
      description: "Comprehensive visual branding, intuitive UX/UI design, and engaging digital media assets that establish market credibility.",
      items: [
        { name: "Brand Identity Systems", desc: "Memorable logos, color palettes, and typographic design guidelines." },
        { name: "UI/UX Interface Design", desc: "Intuitive, clean interface design crafted for maximum usability and engagement." },
        { name: "Marketing Collateral", desc: "High-impact visual assets, pitch decks, social graphics, and digital media." },
        { name: "Content Production", desc: "Polished multi-channel creative content tailored to resonate with your target audience." },
      ],
    },
    {
      title: "Managed Cloud Services & Support",
      icon: Cpu,
      color: "text-primary-500",
      bgColor: "bg-primary-400/10",
      borderColor: "border-primary-400/20",
      description: "Enterprise-grade serverless deployments, continuous performance monitoring, automated backups, and priority support.",
      items: [
        { name: "Cloud Infrastructure Setup", desc: "Dedicated serverless deployments with enterprise-grade uptime and global edge caching." },
        { name: "Security & Performance Audits", desc: "Proactive vulnerability scanning, data encryption, and performance benchmarking." },
        { name: "Automated Maintenance", desc: "Scheduled cloud backups, health checks, domain renewals, and software updates." },
        { name: "Dedicated Client Support", desc: "Responsive, personalized technical support to ensure uninterrupted day-to-day operations." },
      ],
    },
  ],

  // ─── Firebase (Client-Side Config) ──────────────────────────
  // Automatically reads from Vite environment variables (Vercel / .env) or fallback defaults
  firebase: {
    apiKey: getEnv('VITE_FIREBASE_API_KEY') || "YOUR_FIREBASE_API_KEY",
    authDomain: getEnv('VITE_FIREBASE_AUTH_DOMAIN') || `${firebaseProjectId}.firebaseapp.com`,
    projectId: getEnv('VITE_FIREBASE_PROJECT_ID') || firebaseProjectId,
    storageBucket: getEnv('VITE_FIREBASE_STORAGE_BUCKET') || `${firebaseProjectId}.firebasestorage.app`,
    messagingSenderId: getEnv('VITE_FIREBASE_MESSAGING_SENDER_ID') || "000000000000",
    appId: getEnv('VITE_FIREBASE_APP_ID') || "1:000000000000:web:your_app_id",
    measurementId: getEnv('VITE_FIREBASE_MEASUREMENT_ID') || "G-XXXXXXXXXX",
  },

  // ─── Enabled BCOS Modules (White-label Configuration) ────────
  // Toggling any module to false will hide it from the Admin Dashboard sidebar and menus.
  enabledModules: {
    chats: true,
    crm: true,
    booking: true,
    events: true,
    ticket_scanner: true,
    forms: true,
    inventory: true,
    pos: true,
    orders: true,
    invoices: true,
    gift_cards: true,
    subscriptions: true,
    discounts: true,
    reviews: true,
    fulfillment: true,
    deliveries: true,
    blog: true,
    email_blasts: true,
    sms_blasts: true,
    social_media: true,
    analytics: true,
    payroll: true,
    timeclock: true,
    driver_app: true,
    ai_assistant: true,
  },

  // ─── Master System Feature Modules Catalog ─────────────────
  systemModules: [
    { id: 'chats', label: 'Live Chats & AI Inbox', desc: 'Customer live support, session assignment & automated AI agent responses', category: 'Customer Support' },
    { id: 'crm', label: 'CRM & Client Database', desc: 'Central customer profile directory, NFC cards, and spend ledger', category: 'Customer Management' },
    { id: 'ai_assistant', label: 'AI Operations & Workflows', desc: 'Cold-lead staging queue, review outbox, and Agentic Admin Copilot', category: 'Operations' },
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
  ],

  // ─── Master Homepage Pages & Navigation Catalog ────────────
  navigationItems: [
    { id: 'home', label: 'Homepage', path: '/', desc: 'Primary landing page with hero, services, and bio' },
    { id: 'services', label: 'Services', path: '/services', desc: 'Full service menu, pricing, and inquiry forms' },
    { id: 'booking', label: 'Book Appointment', path: '/booking', desc: 'Client appointment scheduler and consultation booking' },
    { id: 'events', label: 'Events & Tickets', path: '/events', desc: 'Upcoming scheduled events and ticket sales' },
    { id: 'store', label: 'Store & POS', path: '/store', desc: 'Online product catalog and digital store' },
    { id: 'blog', label: 'Blog & Articles', path: '/blog', desc: 'Public insights, tutorials, and business news' },
    { id: 'connect', label: 'Connect & Contact', path: '/connect', desc: 'Contact inquiry form and vCard download' },
    { id: 'portal', label: 'Client Portal', path: '/portal', desc: 'Customer self-service portal for invoices, orders, and documents' },
    { id: 'card', label: 'Digital Business Card', path: '/card', desc: 'NFC tap landing page with contact card and payment links' },
    { id: 'terms', label: 'Terms & Privacy', path: '/terms', desc: 'Legally compliant terms of service and privacy disclosures' },
    { id: 'admin', label: 'Admin Dashboard', path: '/dashboard', desc: 'Secure staff and owner management portal' }
  ],

  // ─── CTA Section ────────────────────────────────────────────
  ctaHeading: "Ready to scale your business operations?",
  ctaDescription: "Get in touch with our team today to discuss your project requirements and receive a personalized proposal.",
};
