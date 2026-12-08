// scripts/generate-prerender.ts
import fs from "fs";
import path from "path";

// src/siteConfig.ts
import {
  HeartHandshake,
  Music4,
  Code,
  Mic,
  Palette,
  Cpu,
  Users,
  Settings,
  Lightbulb,
  Sliders,
  Code2,
  Mic2,
  Sparkles,
  Gamepad2,
  Award
} from "lucide-react";
var getEnv = (key) => {
  if (typeof import.meta !== "undefined" && import.meta.env?.[key]) {
    return import.meta.env[key];
  }
  if (typeof process !== "undefined" && process.env?.[key]) {
    return process.env[key];
  }
  return "";
};
var siteConfig = {
  // ─── Agency Hub vs Standard Client ──────────────────────────
  isAgency: true,
  // Personal-Hub is the sovereign agency hub
  // ─── Feature Flags & Optional Add-ons ───────────────────────
  features: {
    isAgency: true,
    enableVendorW9: true,
    enableNfcProducts: true,
    enableAudioEngineering: true,
    enableAICreative: true,
    enableBCOSGuide: true
    // Agency-only BCOS guide for Seventy One Services
  },
  // ─── Theme ──────────────────────────────────────────────────
  theme: {
    primary: "amber",
    // Change to "blue", "emerald", "rose", etc.
    surface: "zinc"
    // Change to "slate", "gray", "neutral", "stone"
  },
  // ─── Identity ───────────────────────────────────────────────
  name: getEnv("VITE_SITE_NAME") || getEnv("VITE_BUSINESS_NAME") || "71",
  fullName: getEnv("VITE_FULL_NAME") || "Jean-Luc Alexander",
  legalName: getEnv("VITE_LEGAL_NAME") || getEnv("VITE_BUSINESS_LEGAL_NAME") || "Seventy One Services LLC",
  tagline: getEnv("VITE_TAGLINE") || "Digital Solutions & Creative Services",
  heroDescription: getEnv("VITE_HERO_DESCRIPTION") || "Providing community-centered digital solutions and creative services\u2014from web and software systems to audio engineering, interactive games, AI-powered visuals, and strategic technology consulting.",
  // ─── Corporate Tax & W-9 Configuration ──────────────────────
  tax: {
    enabled: true,
    legalName: getEnv("VITE_TAX_LEGAL_NAME") || getEnv("VITE_FULL_NAME") || "Jean-Luc Alexander",
    businessName: getEnv("VITE_TAX_BUSINESS_NAME") || getEnv("VITE_LEGAL_NAME") || "Seventy One Services LLC",
    taxClassification: "individual",
    address: getEnv("VITE_TAX_ADDRESS") || getEnv("VITE_ADDRESS_STREET") || "60 Franklin Street",
    cityStateZip: getEnv("VITE_TAX_CITY_STATE_ZIP") || "East Orange, NJ 07017",
    ein: getEnv("VITE_TAX_EIN") || "42-4381382",
    signeeName: getEnv("VITE_TAX_SIGNEE_NAME") || getEnv("VITE_FULL_NAME") || "Jean-Luc Alexander",
    signeeTitle: getEnv("VITE_TAX_SIGNEE_TITLE") || "Founder / Principal Engineer"
  },
  // ─── Contact ────────────────────────────────────────────────
  email: getEnv("VITE_CONTACT_EMAIL") || getEnv("VITE_EMAIL") || "admin@seventy1.net",
  phone: getEnv("VITE_PHONE") || "+19717711710",
  phoneFormatted: getEnv("VITE_PHONE_FORMATTED") || "(971) 771-1710",
  phoneDisplay: getEnv("VITE_PHONE_DISPLAY") || "+1 (971) 771-1710",
  isTextable: true,
  // Whether primary phone can receive SMS text messages (set false for landlines)
  smsPhone: getEnv("VITE_SMS_PHONE") || "",
  // Optional dedicated SMS/text number if different from primary voice phone
  smsPhoneFormatted: getEnv("VITE_SMS_PHONE_FORMATTED") || "",
  // Formatted display for dedicated SMS number (e.g. "(971) 771-1710")
  // ─── Location ───────────────────────────────────────────────
  address: {
    street: getEnv("VITE_ADDRESS_STREET") || "60 Franklin Street",
    city: getEnv("VITE_ADDRESS_CITY") || "East Orange",
    state: getEnv("VITE_ADDRESS_STATE") || "NJ",
    zip: getEnv("VITE_ADDRESS_ZIP") || "07017",
    country: getEnv("VITE_ADDRESS_COUNTRY") || "United States",
    full: getEnv("VITE_BUSINESS_ADDRESS") || `${getEnv("VITE_ADDRESS_STREET") || "60 Franklin Street"}, ${getEnv("VITE_ADDRESS_CITY") || "East Orange"}, ${getEnv("VITE_ADDRESS_STATE") || "NJ"} ${getEnv("VITE_ADDRESS_ZIP") || "07017"}`,
    googleMapsUrl: getEnv("VITE_GOOGLE_MAPS_URL") || `https://maps.google.com/?q=${encodeURIComponent(getEnv("VITE_BUSINESS_ADDRESS") || "60 Franklin Street, East Orange, NJ 07017")}`,
    appleMapsUrl: getEnv("VITE_APPLE_MAPS_URL") || `http://maps.apple.com/?q=${encodeURIComponent(getEnv("VITE_BUSINESS_ADDRESS") || "60 Franklin Street, East Orange, NJ 07017")}`
  },
  // ─── Web ────────────────────────────────────────────────────
  domain: getEnv("VITE_DOMAIN") || "seventy1.net",
  websiteUrl: getEnv("VITE_APP_URL") || "https://www.Seventy1.net",
  dashboardUrl: getEnv("VITE_DASHBOARD_URL") || (getEnv("VITE_APP_URL") ? `${getEnv("VITE_APP_URL")}/dashboard` : "https://seventy1.net/dashboard"),
  loginUrl: getEnv("VITE_LOGIN_URL") || (getEnv("VITE_APP_URL") ? `${getEnv("VITE_APP_URL")}/login` : "https://seventy1.net/login"),
  faviconUrl: "https://i.ibb.co/RTfBwBjt/71img-removebg-preview.png",
  // ─── Branding / Images ─────────────────────────────────────
  logo: "/images/logo.png",
  selfie: "/images/selfie.png",
  cardFront: "/images/card_front.jpg",
  cardBack: "/images/card_back.jpg",
  // ─── Badges (shown in hero section) ─────────────────────────
  badges: [
    { icon: Code, label: "Software Engineer", iconColor: "text-primary-500" },
    { icon: Mic, label: "Audio Engineer (PSDBHS)", iconColor: "text-primary-400" },
    { icon: HeartHandshake, label: "Community Mentor", iconColor: "text-primary-500" },
    { icon: Gamepad2, label: "Game Developer", iconColor: "text-amber-400", link: "/games" },
    { icon: Music4, label: "Creative Contributor", iconColor: "text-primary-500" },
    { icon: Palette, label: "AI Artist", iconColor: "text-primary-500" },
    { icon: Cpu, label: "Tech Consultant", iconColor: "text-primary-600" },
    { icon: Award, label: "East Orange, NJ", iconColor: "text-surface-400" }
  ],
  // ─── Urban Enterprise Zone (UEZ) & Civic Affiliations ────────
  uez: {
    certified: true,
    sealImage: "/images/east-orange-seal.png",
    city: "City of East Orange",
    badgeLabel: "Local Business Registry & UEZ Member",
    title: "City of East Orange & Local Business Community",
    subtitle: "Urban Enterprise Zone (UEZ) \u2022 East Orange Chamber of Commerce",
    summary: "Seventy One Services LLC is registered with the City of East Orange and participates in New Jersey's Urban Enterprise Zone (UEZ) program. Qualifying in-person retail transactions benefit from New Jersey's reduced 3.3125% sales tax rate. We also stay engaged with our neighborhood business community alongside the East Orange Chamber of Commerce.",
    link: "https://www.eastorange-nj.gov/234/Urban-Enterprise-Zone",
    chamberLink: "https://www.eastorangechamber.org",
    benefits: [
      {
        title: "City of East Orange Registry",
        desc: "Registered and operating in good standing with the City of East Orange municipal commerce guidelines."
      },
      {
        title: "East Orange Chamber of Commerce",
        desc: "Engaged with the East Orange Chamber of Commerce to support grassroots neighborhood commerce and business networking."
      },
      {
        title: "Urban Enterprise Zone (UEZ) Tax Rate",
        desc: "Eligible in-person retail sales qualify for New Jersey's reduced 3.3125% sales tax rate (instead of standard 6.625%)."
      },
      {
        title: "Community-Focused Approach",
        desc: "Dedicated to local community impact, practical technology consulting, and creative youth mentorship."
      }
    ]
  },
  // ─── Games Showcase ─────────────────────────────────────────
  games: [
    {
      id: "castcade",
      title: "Castcade",
      subtitle: "Dice Battle Game",
      description: "A strategic dice-based card battle game developed by 71. Players construct custom fighters, balance health and attack stats, and map action strategies across dice faces to compete.",
      badge: "External Web App",
      buttonText: "Learn More",
      link: "https://newcastcade.web.app/how-to-play",
      isExternal: true
    },
    {
      id: "uno",
      title: "UNO Card Game",
      subtitle: "Classic Card Game",
      description: "Play UNO directly on the site with friends, AI bots, or in custom multiplayer rooms.",
      badge: "Playable On-Site",
      buttonText: "Play Now",
      link: "/uno",
      isExternal: false
    }
  ],
  // ─── Skills / Contributions Grid ────────────────────────────
  skills: [
    {
      icon: Code,
      label: "Web & Software Solutions",
      colorClasses: "hover:border-primary-500/50",
      iconBg: "bg-primary-500/10 group-hover:bg-primary-500/20",
      iconColor: "text-primary-500",
      link: "/platform"
    },
    {
      icon: Mic,
      label: "Audio Recording & Production",
      colorClasses: "hover:border-primary-500/50",
      iconBg: "bg-primary-500/10 group-hover:bg-primary-500/20",
      iconColor: "text-primary-500",
      link: "/audio"
    },
    {
      icon: Sliders,
      label: "Mixing & Mastering",
      colorClasses: "hover:border-primary-500/50",
      iconBg: "bg-primary-500/10 group-hover:bg-primary-500/20",
      iconColor: "text-primary-500",
      link: "/audio"
    },
    {
      icon: Palette,
      label: "AI-Powered Creative Assets",
      colorClasses: "hover:border-primary-400/50",
      iconBg: "bg-primary-500/10 group-hover:bg-primary-500/20",
      iconColor: "text-primary-500",
      link: "/ai-art"
    },
    {
      icon: Cpu,
      label: "Technology Consulting",
      colorClasses: "hover:border-primary-400/50",
      iconBg: "bg-primary-400/10 group-hover:bg-primary-400/20",
      iconColor: "text-primary-400",
      link: "/services#technology-consulting"
    },
    {
      icon: Settings,
      label: "Workflow Optimization",
      colorClasses: "hover:border-primary-400/50",
      iconBg: "bg-primary-400/10 group-hover:bg-primary-400/20",
      iconColor: "text-primary-400",
      link: "/services#technology-consulting"
    },
    {
      icon: Lightbulb,
      label: "Project Planning & Strategy",
      colorClasses: "hover:border-primary-500/50",
      iconBg: "bg-primary-100 group-hover:bg-primary-200",
      iconColor: "text-primary-600",
      link: "/services#technology-consulting"
    },
    {
      icon: Users,
      label: "Mentorship & Youth Engagement",
      colorClasses: "hover:border-primary-500/50",
      iconBg: "bg-primary-100 group-hover:bg-primary-200",
      iconColor: "text-primary-600",
      link: "https://psdbhs.org",
      external: true
    },
    {
      icon: HeartHandshake,
      label: "Community Contributions",
      colorClasses: "hover:border-primary-400/50",
      iconBg: "bg-primary-400/10 group-hover:bg-primary-400/20",
      iconColor: "text-primary-400",
      link: "https://psdbhs.org",
      external: true
    }
  ],
  // ─── Bio ────────────────────────────────────────────────────
  bio: [
    "My name is 71, and I am passionate about helping young people develop the skills they need to succeed in the real world. Throughout my life, I have believed that education extends beyond the classroom and that future generations benefit most when they have access to practical knowledge, mentorship, and creative opportunities.",
    "My professional experience includes customer service and delivery work, where I learned the importance of communication, responsibility, adaptability, and building positive relationships with people from diverse backgrounds. These experiences helped me develop strong interpersonal skills and a deeper understanding of the challenges many people face in their daily lives.",
    "One of my strongest passions is music production and audio engineering. I earned a Pro Tools 101 certification and have developed the ability to create complete songs from start to finish, including recording, editing, mixing, and mastering. Through music, I have learned the value of creativity, patience, discipline, and self-expression.",
    "As a lifelong learner, I enjoy exploring new ideas and gaining knowledge across many different subjects. I believe that curiosity, critical thinking, and problem-solving are essential skills that can help young people navigate an increasingly complex world."
  ],
  quote: "I am driven by curiosity, creativity, and a deep commitment to continuous learning. Balancing analytical thinking with artistic expression, my goal is to make a meaningful impact through technology, art, and community empowerment.",
  // ─── Partnerships & Affiliations ─────────────────────────────
  partnerships: [
    {
      id: "psdbhs",
      badgeIcon: HeartHandshake,
      badgeLabel: "Official In-House Affiliation & Behavioral Support",
      name: "PSDBHS",
      fullName: "Prodigal Sons and Daughters Behavioral Health Services",
      title: "Prodigal Sons and Daughters Behavioral Health Services (PSDBHS)",
      subtitle: "In-House Audio Engineer & Behavioral Assistant \u2022 Silver Stars Multimedia Complex",
      image: "/images/psdbhs.webp",
      imageBg: "bg-white",
      imageCropped: false,
      link: "https://psdbhs.org",
      linkText: "Visit psdbhs.org",
      secondaryLink: "https://psdbhs.org/booking",
      secondaryLinkText: "Book Studio Space (60 Franklin St)",
      summary: "71 serves as the in-house audio engineer and behavioral assistant for PSDBHS at the Silver Stars Multimedia Complex located at 60 Franklin Street, East Orange, NJ. In this role, 71 operates the professional recording studio facility, produces high-fidelity multimedia, and leads behavioral support and creative education workshops for children and teens.",
      highlightsHeader: "Actual Affiliation & Responsibilities with PSDBHS:",
      highlights: [
        {
          title: "In-House Audio Engineer (Silver Stars Complex)",
          desc: "Resident recording engineer at 60 Franklin St, East Orange, NJ. Book studio time at psdbhs.org/booking for tracking, mixing, and mastering with 71."
        },
        {
          title: "Youth Mentorship & Behavioral Guidance",
          desc: "Providing hands-on behavioral assistance, constructive mentorship, and emotional development support for youth in our community."
        },
        {
          title: "Creative Technology Workshops",
          desc: "Empowering young creators through structured music production, audio engineering, and digital media education."
        },
        {
          title: "Community Health & Family Support",
          desc: "Collaborating with PSDBHS clinicians and mentors to promote holistic behavioral health, wellness, and youth opportunity."
        }
      ]
    },
    {
      id: "uez",
      badgeIcon: Award,
      badgeLabel: "Local Civic & Business Registry \u2022 East Orange, NJ",
      name: "City of East Orange",
      fullName: "City of East Orange Business Registry & UEZ",
      title: "City of East Orange & Local Business Community",
      subtitle: "Urban Enterprise Zone (UEZ) \u2022 East Orange Chamber of Commerce",
      image: "/images/east-orange-seal.png",
      imageBg: "bg-white",
      imageCropped: true,
      // circle actively cropping the image
      link: "https://www.eastorange-nj.gov/234/Urban-Enterprise-Zone",
      linkText: "City of East Orange UEZ",
      secondaryLink: "https://www.eastorangechamber.org",
      secondaryLinkText: "East Orange Chamber of Commerce",
      tertiaryLink: "https://www.nj.gov/dca/uez/",
      tertiaryLinkText: "NJ State UEZ",
      summary: "Seventy One Services LLC maintains local municipal business registration in East Orange and participates in New Jersey's Urban Enterprise Zone (UEZ) initiative. Through this municipal registration, eligible in-person retail transactions benefit from New Jersey's reduced 3.3125% sales tax rate. We also remain actively engaged with our local business and neighborhood community alongside the East Orange Chamber of Commerce.",
      highlightsHeader: "Civic Registry & Local Network:",
      highlights: [
        {
          title: "East Orange Chamber of Commerce",
          desc: "Connected with the local Chamber of Commerce to support neighborhood commerce, community relationships, and local business networking."
        },
        {
          title: "Urban Enterprise Zone (UEZ) Participation",
          desc: "Enrolled in the official NJ UEZ program, providing qualifying in-person retail sales at the reduced 3.3125% sales tax rate (instead of standard 6.625%)."
        },
        {
          title: "City of East Orange Registry",
          desc: "Maintains active business registration in good standing with City of East Orange municipal commerce guidelines."
        },
        {
          title: "Local Technology & Mentorship",
          desc: "Dedicated to local community engagement, practical software development, and youth mentorship across Essex County."
        }
      ]
    }
  ],
  // ─── Booking Services & Pricing ─────────────────────────────
  bookingServices: [
    {
      id: "consultation",
      title: "Discovery & Needs Consultation",
      duration: "30 min",
      price: 0,
      description: "Initial introductory discussion to review your project, business needs, and software architecture."
    },
    {
      id: "tech-strategy",
      title: "Platform Strategy & Architecture Audit",
      duration: "60 min",
      price: 0,
      description: "Comprehensive 1-on-1 technical review, SaaS cost elimination strategy, and custom platform design."
    },
    {
      id: "studio-recording",
      title: "Studio Recording & Creative Session",
      duration: "60 min",
      price: 0,
      description: "Creative session, vocal production review, or project collaboration."
    },
    {
      id: "audio-consultation",
      title: "Audio Engineering & Mixing Review",
      duration: "45 min",
      price: 0,
      description: "Session playback review, stem critique, vocal alignment, and production guidance."
    }
  ],
  // ─── Services ───────────────────────────────────────────────
  serviceCategories: [
    {
      title: "Website & Software Services",
      icon: Code2,
      color: "text-primary-500",
      bgColor: "bg-primary-500/10",
      borderColor: "border-primary-500/20",
      description: "Full-stack custom web development and in-house digital software systems. We build modern, high-speed custom web applications that eliminate expensive third-party SaaS subscriptions, keep 100% of your business data in-house, and unify your operational workflow into one tailored platform.",
      problemsSolved: [
        "Expensive Monthly SaaS Subscriptions: Paying hundreds or thousands monthly for separate third-party tools (CRM, booking, POS, invoicing, forms, courier dispatch).",
        "Data Hostage & Privacy Risks: Storing customer profiles, notes, and financial records on external cloud platforms with zero true data ownership.",
        "Disconnected Tools & Operational Friction: Disjointed software creating manual data entry, missed customer leads, and communication gaps between staff and drivers."
      ],
      solutionsProvided: [
        "Full-Stack Web & Software System: Fully customized website integrated with payments, online booking, CRM, inventory, and automated ordering.",
        "100% In-House Data Ownership: Keep full privacy and ownership over all customer profiles, sales, dispatch, and operational records on private infrastructure.",
        "Courier Dispatch & Local Logistics: Real-time dispatch app for independent couriers with batch route optimization and photo proof-of-delivery.",
        "Unified POS & Invoicing: Process online orders via Stripe and in-person sales via integrated Square Hardware without extra platform licensing fees.",
        "AI-Ready Data Architecture: Cleanly structured data foundation so AI assistants, automated SMS/email blasts, and custom workflows plug in seamlessly."
      ],
      items: [
        { name: "Zero Monthly SaaS Subscriptions", desc: "Owned custom websites & software built to eliminate recurring third-party software licensing fees forever." },
        { name: "Smart Business Cards & CRM", desc: "Durable NFC tap cards with contactless 2-way contact exchange synced natively to your in-house CRM." },
        { name: "Direct-to-Consumer Content & D2C", desc: "Native video streaming, courses, audio, and gated member portals keeping 100% of sales revenue." },
        { name: "Unified POS & In-House Ownership", desc: "Stripe & Square tap to pay on phone, mobile employee time clock, and total private data vault control." }
      ]
    },
    {
      title: "Audio Engineering",
      icon: Mic2,
      color: "text-primary-500",
      bgColor: "bg-primary-500/10",
      borderColor: "border-primary-500/20",
      description: "Pro Tools certified studio recording, editing, mixing, mastering, and audio restoration services. In-house recording engineer for Silver Stars Multimedia Complex located at 60 Franklin Street, East Orange, NJ. Book studio space at psdbhs.org/booking for a chance to work with 71 as your engineer.",
      problemsSolved: [
        "Unprofessional sound quality: Muddy mixes, background hiss, harsh frequencies, or inconsistent volume in music and podcasts.",
        "Streaming playback penalties: Tracks sounding quiet, distorted, or flat when published to Spotify, Apple Music, or YouTube.",
        "Finding Professional Studio Space: Accessing a top-tier studio complex with an experienced in-house Pro Tools engineer."
      ],
      solutionsProvided: [
        "Silver Stars Multimedia Complex (East Orange, NJ): In-house studio engineer at 60 Franklin Street, East Orange, NJ. Book studio time at psdbhs.org/booking for a chance to work directly with 71.",
        "Pro Tools Certified Mix & Master: Industry-standard multi-track mixing and precision mastering optimized for all streaming platforms.",
        "Spectral Noise & Echo Restoration: Advanced audio cleaning to salvage noisy voiceovers, room echo, and low-quality recordings.",
        "Full Production & Arrangement: End-to-end beat/song production, vocal tuning, timing alignment, and commercial sound design."
      ],
      items: [
        { name: "Silver Stars Multimedia Studio", desc: "In-house recording engineer at 60 Franklin St, East Orange, NJ. Book studio time at psdbhs.org/booking for a chance to get 71 as your engineer." },
        { name: "Recording & Production", desc: "High-quality studio recording and complete production for music, podcasts, voiceovers, and spoken word." },
        { name: "Mixing & Mastering", desc: "Pro Tools certified mixing and precision mastering tuned for Spotify, Apple Music, and broadcast." },
        { name: "Editing & Restoration", desc: "Clean and refine recordings by removing noise, correcting timing, and restoring damaged audio." }
      ]
    },
    {
      title: "AI-Powered Creative Services",
      icon: Sparkles,
      color: "text-primary-500",
      bgColor: "bg-primary-500/10",
      borderColor: "border-primary-500/20",
      description: "Custom visual creation, character design, and image enhancement using modern AI generative pipelines. High-impact branding assets delivered rapidly with full ownership.",
      problemsSolved: [
        "High graphic design costs: Expensive per-asset pricing and slow turnaround times for marketing graphics and brand artwork.",
        "Generic stock image look: Using overused stock photos that fail to represent your unique identity or custom concept.",
        "Limited design iterations: Inability to quickly explore dozens of visual concepts before committing to a final campaign theme."
      ],
      solutionsProvided: [
        "Bespoke Visual & Character Generation: Original digital art, brand logos, character avatars, and custom visual assets.",
        "Rapid Design Iteration: Generate and compare multiple stylized variations in minutes to select the perfect concept.",
        "Subject Isolation & Resolution Upscaling: Clean subject extraction, background removal, and print-ready high-definition enhancements."
      ],
      items: [
        { name: "Custom Visuals & Concept Design", desc: "Develop original digital assets, stylized characters, and visual concepts for your creative projects or branding." },
        { name: "Image Enhancement & Editing", desc: "Cleanly isolate subjects, remove backgrounds, and transform existing images into new visual styles." },
        { name: "Creative Variations", desc: "Generate multiple design variations from a single concept to easily test ideas and branding options." }
      ]
    },
    {
      title: "Technology & Consulting",
      icon: Lightbulb,
      color: "text-primary-500",
      bgColor: "bg-primary-400/10",
      borderColor: "border-primary-400/20",
      description: "Strategic digital architecture and IT consulting to help companies phase out third-party vendor lock-in, build custom in-house software systems, and streamline business workflows.",
      problemsSolved: [
        "Third-party vendor dependency: Vulnerability to vendor price hikes, policy changes, data breaches, and feature deprecations.",
        "Siloed technology stack: Isolated software tools that cannot share data automatically, wasting staff time and causing errors.",
        "Lack of internal tech vision: Struggling to digitize manual business processes or build scalable internal software."
      ],
      solutionsProvided: [
        "In-House Migration Strategy: Comprehensive technical audit to migrate key business operations off third-party SaaS onto owned systems.",
        "Custom Database & System Architecture: Tailored database design, API integrations, and secure role-based access control.",
        "White-Label Software Deployment: Deploy customized, branded software solutions tailored specifically to your company's workflow."
      ],
      items: [
        { name: "Digital Infrastructure Strategy", desc: "Comprehensive audits and actionable roadmaps to replace costly, disjointed subscriptions with unified platforms." },
        { name: "Custom System Architecture", desc: "End-to-end design of bespoke databases, role-based access systems, and automated real-time operations." },
        { name: "White-Label Deployment", desc: "Seamless deployment of proprietary software ecosystems specifically branded for your enterprise." }
      ]
    }
  ],
  // ─── Firebase (Client-Side Config) ──────────────────────────
  firebase: {
    apiKey: "AIzaSyCrE-Nbe9jPNYn1sGJISNmcXjLdtvwnPvs",
    authDomain: "services-95ecc.firebaseapp.com",
    projectId: "services-95ecc",
    storageBucket: "services-95ecc.firebasestorage.app",
    messagingSenderId: "33212044123",
    appId: "1:33212044123:web:5caa40a8d78e6713f4407e",
    measurementId: "G-R8P9S8G3B6"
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
    d2c_content: true,
    ai_assistant: true
  },
  // ─── Master BCOS System Modules (Dynamic Registry) ──────────
  systemModules: [
    { id: "chats", name: "Live Chat Inbox", desc: "Real-time customer web chat & instant messaging", category: "Customer Care" },
    { id: "crm", name: "Customer Database (CRM)", desc: "Client profiles, customer tags, and interaction logs", category: "Client Records" },
    { id: "ai_assistant", name: "AI Operations & Workflows", desc: "AI Copilot, staged proposals, and automated lead follow-ups", category: "Automation" },
    { id: "booking", name: "Appointments & Booking", desc: "Calendar scheduling and consultation reservations", category: "Scheduling" },
    { id: "video_rooms", name: "Video Conferencing Rooms", desc: "Browser-to-browser P2P encrypted video call rooms", category: "Communications" },
    { id: "events", name: "Events & Ticketing", desc: "Ticket sales, passes, and event attendee registration", category: "Events" },
    { id: "ticket_scanner", name: "QR Door Scanner", desc: "Camera QR code ticket check-in at event venue doors", category: "Access Control" },
    { id: "forms", name: "Custom Forms & Intakes", desc: "Contact intakes, feedback forms, and questionnaire builder", category: "Data Collection" },
    { id: "inventory", name: "Inventory & Barcode Scanning", desc: "Stock quantities, SKU tracking, and low stock alerts", category: "Stock Control" },
    { id: "pos", name: "Point of Sale (POS)", desc: "In-person terminal payments, barcode scan, and cash register", category: "In-Store Checkout" },
    { id: "orders", name: "Online Store & Orders", desc: "Order tracking, itemized sales, and fulfillment status", category: "E-Commerce" },
    { id: "invoices", name: "Digital Invoices & Estimates", desc: "Client estimates, deposits, and payable invoices", category: "Billing" },
    { id: "gift_cards", name: "Gift Cards & Loyalty Rewards", desc: "Digital voucher issuance, balances, and redemption", category: "Retention" },
    { id: "subscriptions", name: "Memberships & VIP Tiers", desc: "Recurring member management, active perks, VIP passes", category: "Recurring Revenue" },
    { id: "discounts", name: "Promo Codes & Discounts", desc: "Percentage and fixed dollar coupon codes and expiration", category: "Marketing" },
    { id: "reviews", name: "Customer Reviews & Feedback", desc: "Customer ratings, survey feedback, and testimonials", category: "Reputation" },
    { id: "fulfillment", name: "Order Fulfillment & Packing", desc: "Shippo labels, packing slips, tracking updates", category: "Operations" },
    { id: "deliveries", name: "Live Delivery & Driver Dispatch", desc: "Driver dispatch, live routing, courier tracking", category: "Logistics" },
    { id: "blog", name: "Blog & Content CMS", desc: "Publish articles, insights, and media posts", category: "Publishing" },
    { id: "d2c_content", name: "Direct-to-Consumer (D2C) Content", desc: "Digital asset distribution and exclusive content unlocks", category: "Digital Media" },
    { id: "email_blasts", name: "Automated Email Blasts", desc: "Broadcast mass newsletters to subscribed audiences", category: "Marketing" },
    { id: "sms_blasts", name: "SMS Marketing Blasts", desc: "Targeted SMS notifications and text campaigns via SMSGate", category: "Marketing" },
    { id: "social_media", name: "Social Media Auto-Publishing", desc: "Connect Facebook, Instagram, LinkedIn feeds", category: "Marketing" },
    { id: "analytics", name: "Real-Time Sales Analytics", desc: "Revenue charts, traffic, and sales performance", category: "Reports" },
    { id: "payroll", name: "Staff Payroll Calculation", desc: "Wage rates, logged hours, and staff payout summaries", category: "Human Resources" },
    { id: "timeclock", name: "Employee Time Clock", desc: "Staff shift clock-in / clock-out interface", category: "Time Tracking" },
    { id: "contracts", name: "Digital Contracts & E-Signatures", desc: "MSA, SOW, and digital contract signing vault with audit trails", category: "Legal & HR" },
    { id: "menu", name: "Restaurant Digital Menu", desc: "Categorized food & drink menu with allergen badges and out-of-stock toggles", category: "In-Store Checkout" },
    { id: "agency_subscriptions", name: "Agency Retainers & Cloud Care", desc: "Client cloud care retainer tracking and pay-as-you-go overhaul manager", category: "Operations" },
    { id: "card", name: "Smart NFC Business Card", desc: "Contactless NFC vCard tap and 2-way lead capture into CRM", category: "Client Records" },
    { id: "location", name: "Multi-Location Branch Switcher", desc: "Multi-branch operations, location-filtered orders, and inventory", category: "Operations" },
    { id: "upstream_sync", name: "Sovereign Upstream Engine Sync", desc: "Living software architecture syncing core engine updates to client deployments", category: "Automation" },
    { id: "audio_studio", name: "Audio Studio & Recording", desc: "Silver Stars Multimedia Complex Pro Tools recording sessions", category: "Media & Creative" },
    { id: "uno", name: "UNO Card Game", desc: "Multiplayer card game for waiting room entertainment", category: "Entertainment" },
    { id: "castcade", name: "Castcade Dice Battle Game", desc: "Strategic dice-based card battle game developed by 71", category: "Entertainment" }
  ],
  // ─── Homepage Navigation & Menu Registry (Dynamic) ──────────
  navigationItems: [
    { id: "demo", label: "Demos & Showcase", path: "/demo", desc: "Interactive technology previews and feature demos (/demo)" },
    { id: "bcos", label: "BCOS Guide", path: "/bcos", desc: "Run your business on your phone: 34+ modules & custom fit (/bcos)" },
    { id: "services", label: "Services", path: "/services", desc: "Service offerings, pricing packages, and solutions (/services)" },
    { id: "blog", label: "Blog", path: "/blog", desc: "Articles, news, and published guides (/blog)" },
    { id: "connect", label: "Connect Modal", action: "modal", modalId: "connect", desc: "Quick pop-up modal to capture client contact details" },
    { id: "meeting", label: "Request a Meeting", path: "/booking", desc: "Direct link in hamburger menu to booking request (/booking)" },
    { id: "media", label: "Digital Media Drops", path: "/media", desc: "Direct-to-consumer digital media, podcasts, masterclasses, and downloads (/media)" },
    { id: "card", label: "Digital Business Card", path: "/card", desc: "Virtual vCard contact exchange profile (/card)" },
    { id: "store", label: "Online Store", path: "/store", desc: "Product catalog and merchandise storefront (/store)" },
    { id: "events", label: "Events & Tickets", path: "/events", desc: "Public event showcase and ticket checkout (/events)" },
    { id: "booking", label: "Booking & Consultations", path: "/booking", desc: "Online consultation scheduling calendar (/booking)" },
    { id: "portal", label: "Client Portal", path: "/portal/login", desc: "Secure client login and project dashboard (/portal/login)" },
    { id: "admin", label: "Admin Login", path: "/login", desc: "Staff and owner management dashboard login (/login)" }
  ],
  // ─── Master Groups & Inventory-Aligned Catalog ─────────
  bcosFeatureGroups: [
    { id: "setup", name: "Foundations & Architecture", count: 2, description: "Core business discovery, brand design, staging domain configuration, and sovereign private data vault" },
    { id: "operations", name: "Operational Business Modules", count: 8, description: "Point of Sale, inventory, CRM, calendar scheduling, driver dispatch, timeclock, memberships, and marketing" }
  ],
  bcosFeaturesCatalog: [
    // ─── Group 1: Foundations & Architecture (2) ─────────────────
    {
      id: "bcos-foundation",
      name: "Discovery, Needs Analysis, Digital Asset Intake & Brand Integration",
      groupId: "setup",
      groupName: "Foundations & Architecture",
      category: "Foundations & Architecture",
      price: 195,
      isBaseCore: true,
      highlight: "Required Entry Baseline",
      description: "Comprehensive operational workflow audit, customer journey mapping, brand requirements intake, high-resolution vector logos, typography, color palette, custom responsive mobile-first architecture, and design system calibration.",
      deliverables: [
        "Comprehensive operational workflow audit & requirements intake",
        "Customer journey mapping and technical feasibility blueprint",
        "Brand asset ingestion, vector logo (SVG/PNG) optimization & styling",
        "Bespoke typography, color palette, and UI design system styling",
        "Custom multi-page website architecture & responsive mobile-first styling",
        "Custom domain DNS routing roadmap & SEO metadata structure",
        "Up to two (2) complimentary rounds of visual alignment revisions"
      ]
    },
    {
      id: "bcos-cloud-infra",
      name: "Sovereign Cloud Data Infrastructure & Server Configuration",
      groupId: "setup",
      groupName: "Foundations & Architecture",
      category: "Foundations & Architecture",
      price: 75,
      highlight: "Required Baseline for Operational Data Modules",
      description: "Dedicated Google Firebase Firestore, Auth, and Storage infrastructure owned 100% by you, paired with custom domain registrar DNS routing, automated SSL provisioning, and serverless edge deployment. Zero third-party lock-in and zero recurring SaaS software fees.",
      deliverables: [
        "Dedicated Firebase database, authentication & storage setup",
        "100% Private Root Ownership: you hold master keys and credentials",
        "Zero provider peeking guarantee (no backdoors or shared databases)",
        "Hardened Firestore security rules protecting client and order data",
        "Custom domain registrar DNS alignment (Cloudflare / GoDaddy / Namecheap)",
        "Automated SSL certificate provisioning and HTTPS enforcement",
        "Production DNS cutover and serverless cloud edge deployment",
        "Required foundational infrastructure for POS, CRM, Inventory & Store"
      ]
    },
    // ─── Group 2: Operational Business Modules (8) ──────────────
    {
      id: "bcos-crm",
      name: "CRM & Customer Portal Module",
      groupId: "operations",
      groupName: "Operational Business Modules",
      category: "Operational Modules",
      price: 250,
      requiresCloud: true,
      subscriptionText: "Optional $150/mo Cloud Care (5 updates/mo + Upstream Updates) or $50 Pay-As-You-Go",
      description: "Full Customer Relationship Management system, self-service client account portal (/portal), smart NFC contactless business cards, and client spend history.",
      deliverables: [
        "Central customer profile directory (/dashboard -> CRM)",
        "Self-service customer portal (/portal) with phone OTP sign-in",
        "Smart NFC business card & contactless 2-way contact exchange (/card)",
        "Lifetime spend, ticket average, and visit frequency tracking",
        "Staff notes, custom tags, and automated customer segmenting"
      ]
    },
    {
      id: "bcos-pos",
      name: "POS, Financial & Unified Payments Module",
      groupId: "operations",
      groupName: "Operational Business Modules",
      category: "Operational Modules",
      price: 200,
      requiresCloud: true,
      description: "Touch-optimized point-of-sale register, hardware-free Tap to Pay on Phone (iOS/Android), merchant processor connection (Stripe, Square), direct bank deposit routing, and regional sales tax rules.",
      deliverables: [
        "In-store register screen (/dashboard -> POS) with rapid touch checkout",
        "Hardware-Free Tap to Pay on Phone for iOS and Android",
        "Merchant processor gateway keys connection (Stripe, Square POS)",
        "Bank payout routing configuration for automated direct deposits",
        "Cash tender logging, change calculation, and configurable sales tax presets",
        "Square Terminal hardware integration & direct receipt delivery",
        "Unified payment records syncing directly to CRM ledger"
      ]
    },
    {
      id: "bcos-inventory",
      name: "Inventory & Fulfillment Module",
      groupId: "operations",
      groupName: "Operational Business Modules",
      category: "Operational Modules",
      price: 200,
      requiresCloud: true,
      description: "Real-time stock tracking with barcode scanning, automated out-of-stock protections, and a dedicated warehouse packing & fulfillment queue.",
      deliverables: [
        "Unified inventory manager with SKU & stock counts across web & POS",
        "Webcam & smartphone camera barcode scanner support",
        "Dedicated warehouse packing queue (/dashboard -> Fulfillment)",
        "Order packing checklists and printable pick-slips",
        "Automatic out-of-stock cart locking and refund safeguards"
      ]
    },
    {
      id: "bcos-booking",
      name: "Booking & Event Management Module",
      groupId: "operations",
      groupName: "Operational Business Modules",
      category: "Operational Modules",
      price: 150,
      requiresCloud: true,
      requiresCrm: true,
      description: "2-way Google Calendar appointment booking, ticketed event registrations with QR passes, smartphone door ticket scanner, and dynamic intake forms.",
      deliverables: [
        "Online appointment booking calendar (/booking) with buffer rules",
        "2-way real-time Google Calendar conflict synchronization",
        "Event listing & registration pages (/events) with QR pass issuance",
        "Mobile door scanner interface (/dashboard -> Scanner)",
        "Dynamic custom forms and client intake questionnaires (/forms)",
        "Prerequisite: Customer CRM & Client Profiles (for attendee & booking logs)"
      ]
    },
    {
      id: "bcos-dispatch",
      name: "Driver Dispatch & Delivery Module",
      groupId: "operations",
      groupName: "Operational Business Modules",
      category: "Operational Modules",
      price: 200,
      requiresCloud: true,
      requiresCrm: true,
      description: "Turnkey mobile driver app (/driver) with turn-by-turn routing, photo proof-of-delivery, live customer tracking map (/track/:orderId), and Shippo postage.",
      deliverables: [
        "Turnkey mobile driver fleet application (/driver) with route navigation",
        "Photo proof-of-delivery upload with GPS timestamp",
        "Customer-facing live delivery tracking map (/track/:orderId)",
        "Google Maps delivery radius verification & dynamic mileage fees",
        "Dimensional package postage engine & Shippo label printing",
        "Prerequisite: Customer CRM & Client Profiles (for customer addresses & recipient logs)"
      ]
    },
    {
      id: "bcos-timeclock",
      name: "Employee Timeclock & Payroll Module",
      groupId: "operations",
      groupName: "Operational Business Modules",
      category: "Operational Modules",
      price: 125,
      requiresCloud: true,
      description: "Mobile employee punch clock with personal PINs, break tracking, shift management, and automated timesheet payroll wage calculation with CSV export.",
      deliverables: [
        "Mobile employee punch clock interface (/dashboard -> Timeclock)",
        "Personal employee PIN codes and break timer tracking",
        "Automated shift duration, overtime, and wage calculations",
        "Payroll calculation review (/dashboard -> Payroll) with CSV export",
        "Stripe Connect direct deposit payout integration"
      ]
    },
    {
      id: "bcos-subscriptions",
      name: "Subscriptions & Recurring Revenue Module",
      groupId: "operations",
      groupName: "Operational Business Modules",
      category: "Operational Modules",
      price: 150,
      requiresCloud: true,
      requiresCrm: true,
      subscriptionText: "Optional $150/mo Cloud Care (5 updates/mo + Upstream Updates) or $50 Pay-As-You-Go",
      description: "Create recurring revenue streams with tiered memberships, paywalled media/video streaming, digital gift cards, and digital invoicing suite.",
      deliverables: [
        "Tiered recurring membership plan manager (/dashboard -> Subscriptions)",
        "Direct-to-Consumer (D2C) paywalled video and audio player",
        "Digital invoice and estimate builder (INV-XXXX / EST-XXXX)",
        "Omnichannel digital gift cards and store credit codes",
        "Promo codes and marketing discount rules",
        "Prerequisite: Customer CRM & Loyalty Records Module"
      ]
    },
    {
      id: "bcos-marketing",
      name: "Marketing Automation (Email/SMS/Chat) Module",
      groupId: "operations",
      groupName: "Operational Business Modules",
      category: "Operational Modules",
      price: 125,
      requiresCloud: true,
      requiresCrm: true,
      description: "2-way live website chat with SMS staff routing, automated email blasts via private SMTP, TCPA-compliant SMS marketing, social scheduler, and Google review gate.",
      deliverables: [
        "Floating website live chat widget with 2-way SMS smartphone routing",
        "Email marketing campaigns via private SMTP without Mailchimp fees",
        'Broadcast promotional SMS with automated TCPA "STOP" compliance',
        "Multi-channel social scheduler (Facebook, Instagram, X, YouTube)",
        "Smart 5-star Google review reputation gate",
        "Real-time operational alerts sent to Google Chat and Slack"
      ]
    },
    {
      id: "bcos-ai-copilot",
      name: "Autonomous AI Operations Copilot Module",
      groupId: "operations",
      groupName: "Operational Business Modules",
      category: "Operational Modules",
      price: 200,
      requiresCloud: true,
      description: "Autonomous multi-model AI assistant integrated directly into the dashboard. Dispatches natural language website updates, executes inventory audits, checks order statuses, and handles customer support routing.",
      deliverables: [
        "Dashboard AI Copilot interface (/copilot and floating assistant widget)",
        "Multi-model fallback engine (Gemini 2.5 Flash, Claude 3.5 Sonnet, GPT-4o)",
        "Natural-language website editing and copy adjustment execution",
        "Live CRM lookup, order status verification, and inventory queries",
        "Strict role-based privacy fence preventing client data leakage to third parties"
      ]
    },
    {
      id: "bcos-video-rooms",
      name: "Native WebRTC Video Consultation Module",
      groupId: "operations",
      groupName: "Operational Business Modules",
      category: "Operational Modules",
      price: 150,
      requiresCloud: true,
      description: "Native browser-to-browser encrypted video consultation rooms (/call/:roomId) with screen sharing, participant chat, and zero Zoom/Google Meet licensing fees.",
      deliverables: [
        "Encrypted peer-to-peer WebRTC video consultation rooms (/call/:roomId)",
        "Zero software downloads or client account requirements needed",
        "High-resolution desktop and window screen sharing capabilities",
        "Integrated in-call text chat and participant signaling",
        "Automated video consultation link generator embedded into booking confirmations"
      ]
    },
    {
      id: "bcos-contracts",
      name: "Digital Contracts & Legal E-Signatures Module",
      groupId: "operations",
      groupName: "Operational Business Modules",
      category: "Operational Modules",
      price: 150,
      requiresCloud: true,
      description: "Native legally-binding electronic signature engine and contract vault. Create, send, countersign, and archive Master Service Agreements and Statements of Work with complete IP audit trails.",
      deliverables: [
        "Legally-binding digital signature capture pad and agreement vault",
        "Pre-loaded MSA, SOW, and Maintenance Renewal agreement templates",
        "Timestamped signing audit log with IP address tracking and immutable hashes",
        "Automated PDF contract generation and multi-party countersigning flow",
        "Client portal contract review and signed agreement storage (/portal)"
      ]
    },
    {
      id: "bcos-blog",
      name: "Publishing & Blog CMS Engine Module",
      groupId: "operations",
      groupName: "Operational Business Modules",
      category: "Operational Modules",
      price: 125,
      requiresCloud: true,
      description: "Long-form article publishing engine with Markdown editor, cover art CDN hosting, category tagging, and automated SEO metadata generation.",
      deliverables: [
        "Rich Markdown and WYSIWYG article creator (/dashboard -> Blog)",
        "CDN-hosted cover photography and embedded media support",
        "SEO-optimized public article listing and responsive reader views (/blog)",
        "Taxonomy tagging, categories, and author profile attribution",
        "Automated OpenGraph and Twitter card social sharing previews"
      ]
    },
    {
      id: "bcos-upstream-sync",
      name: "Sovereign Upstream Engine Sync Gateway Module",
      groupId: "operations",
      groupName: "Operational Business Modules",
      category: "Operational Modules",
      price: 175,
      requiresCloud: true,
      description: "Living software architecture that bridges the client\u2019s sovereign Git repository with the master BCOS engine. Receive core speed improvements, security patches, and edge releases automatically without platform lock-in.",
      deliverables: [
        "Sovereign GitHub repository configuration linked to client edge hosting",
        "Living software architecture: continuous upstream BCOS engine feature upgrades",
        "Zero platform rot: your software remains perpetually modernized",
        "One-click automated Vercel serverless edge deployment sync",
        "100% independence: retain full rights to fork or detach at any time"
      ]
    }
  ],
  // ─── Pre-Configured Turnkey Bundles ──────────────────────────
  bcosBundles: [
    {
      id: "foundation_core",
      name: "Foundations & Cloud Vault Baseline",
      badge: "Entry Baseline",
      price: 100,
      description: "The essential core foundation with 100% Free Sovereign Cloud Data Vault, discovery, brand styling, and staging domain configuration.",
      featureIds: ["bcos-foundation", "bcos-cloud-infra"]
    },
    {
      id: "commerce_starter",
      name: "In-Store & Online Commerce Bundle",
      badge: "Retail & Storefront",
      price: 450,
      savings: "Save vs. Individual Modules",
      description: "Everything needed to sell products: Foundational Core + Free Cloud Vault, POS, Financial & Unified Payments Module, and Inventory & Fulfillment Module.",
      featureIds: ["bcos-foundation", "bcos-cloud-infra", "bcos-pos", "bcos-inventory"]
    },
    {
      id: "services_starter",
      name: "Service Business & Booking Bundle",
      badge: "Appointments & Care",
      price: 450,
      savings: "Save vs. Individual Modules",
      description: "Automate client appointments and relationships: Foundational Core + Free Cloud Vault, CRM & Customer Portal Module, and Booking & Event Management Module.",
      featureIds: ["bcos-foundation", "bcos-cloud-infra", "bcos-crm", "bcos-booking"]
    },
    {
      id: "complete_turnkey",
      name: "Complete Sovereign OS (All Modules)",
      badge: "Full Turnkey Suite",
      price: 1250,
      savings: "Save $600 vs. Individual Modules",
      description: "The entire end-to-end operational operating system. All setup architecture and operational modules fully deployed with zero recurring SaaS fees.",
      featureIds: "ALL"
    }
  ],
  // ─── CTA Section ────────────────────────────────────────────
  ctaHeading: "Ready to bring your ideas to life?",
  ctaDescription: "Whether you need a custom website, professional audio production, or strategic consulting, I'm here to help."
};

// src/utils/seoCatalog.ts
function getBaseUrl() {
  const domain = siteConfig?.domain || "seventy1.net";
  const clean = domain.replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/.*$/, "");
  return `https://www.${clean}`;
}
function getDefaultOgImage() {
  const base = getBaseUrl();
  if (siteConfig?.selfie) {
    const s = siteConfig.selfie;
    return s.startsWith("http") ? s : `${base}${s.startsWith("/") ? "" : "/"}${s}`;
  }
  if (siteConfig?.cardFront) {
    const cf = siteConfig.cardFront;
    return cf.startsWith("http") ? cf : `${base}${cf.startsWith("/") ? "" : "/"}${cf}`;
  }
  return `${base}/favicon.ico`;
}
var STATIC_SEO_ROUTES = {
  "/": {
    path: "/",
    title: `${siteConfig.legalName || siteConfig.name} | ${siteConfig.tagline}`,
    description: siteConfig.heroDescription || `${siteConfig.legalName || siteConfig.name} - Digital Solutions, Web & Software Development, Audio Engineering, and Creative Services in East Orange, NJ.`,
    keywords: [
      siteConfig.legalName || "Seventy One Services",
      siteConfig.name,
      "Digital Solutions",
      "Software Engineer",
      "Web Development",
      "Audio Engineering",
      "AI Art",
      "East Orange NJ",
      "Urban Enterprise Zone UEZ",
      "Tech Consulting"
    ],
    ogType: "website",
    priority: 1,
    changefreq: "daily",
    renderSemanticBody: (cfg) => `
      <header>
        <h1>${cfg.legalName || cfg.name} - ${cfg.tagline}</h1>
        <p>${cfg.heroDescription}</p>
        <p>Location: ${cfg.address?.full || "East Orange, NJ 07017"}</p>
        <p>Contact: <a href="mailto:${cfg.email}">${cfg.email}</a> | <a href="tel:${cfg.phone}">${cfg.phoneFormatted || cfg.phone}</a></p>
      </header>
      <main>
        <section>
          <h2>Core Services</h2>
          <ul>
            <li>Web & Custom Software Development</li>
            <li>Audio Engineering & Music Production</li>
            <li>Interactive Digital Experiences & Games</li>
            <li>AI Visual Creation & Creative Branding</li>
            <li>Strategic Technology Consulting & Urban Enterprise Partner</li>
          </ul>
        </section>
        <section>
          <h2>Urban Enterprise Zone (UEZ) Certified</h2>
          <p>Certified business partner based in East Orange, New Jersey providing community-centered digital infrastructure and modern enterprise technology.</p>
        </section>
        <nav>
          <h3>Explore Site</h3>
          <ul>
            <li><a href="/services">Our Services</a></li>
            <li><a href="/store">Store & Merchandise</a></li>
            <li><a href="/booking">Book a Consultation or Studio Session</a></li>
            <li><a href="/blog">Articles & Engineering Updates</a></li>
            <li><a href="/platform">Business Core OS Platform</a></li>
            <li><a href="/contact">Get In Touch</a></li>
          </ul>
        </nav>
      </main>
    `
  },
  "/services": {
    path: "/services",
    title: `Professional Services | ${siteConfig.legalName || siteConfig.name}`,
    description: `Explore digital solutions and creative services by ${siteConfig.legalName || siteConfig.name}: full-stack web and app engineering, audio recording and mixing, smart NFC tech, and AI media.`,
    keywords: ["Web Development Services", "Audio Mixing Studio", "AI Generative Visuals", "Consulting Services", "Software Solutions"],
    ogType: "website",
    priority: 0.9,
    changefreq: "weekly",
    renderSemanticBody: (cfg) => `
      <header>
        <h1>Services - ${cfg.legalName || cfg.name}</h1>
        <p>Comprehensive digital, creative, and technical solutions built for sovereign independence and modern performance.</p>
      </header>
      <main>
        <section>
          <h2>Web & Software Engineering</h2>
          <p>Modern web applications, high-performance APIs, automated workflows, and sovereign digital hubs built with React, Node.js, and cloud backends.</p>
        </section>
        <section>
          <h2>Audio Engineering & Studio Production</h2>
          <p>Professional tracking, vocal tuning, stem mixing, and mastering backed by certified audio engineering training (PSDBHS).</p>
        </section>
        <section>
          <h2>AI Creative & Visual Direction</h2>
          <p>Custom AI-generated branding, concept photography, digital avatars, and high-resolution commercial visual assets.</p>
        </section>
        <section>
          <h2>Smart NFC Hardware & Identity</h2>
          <p>Physical bamboo and metal NFC smart cards, instant vCard exchange, and digital storefront connectivity.</p>
        </section>
        <p><a href="/booking">Book a Service Now</a> or <a href="/contact">Inquire for Custom Projects</a></p>
      </main>
    `
  },
  "/contact": {
    path: "/contact",
    title: `Contact Us | ${siteConfig.legalName || siteConfig.name}`,
    description: `Get in touch with ${siteConfig.legalName || siteConfig.name}. Reach out for web development, audio engineering inquiries, studio booking, or technical partnerships.`,
    keywords: ["Contact", "East Orange NJ Business", "Inquire", "Phone", "Email", "Customer Support"],
    ogType: "website",
    priority: 0.8,
    changefreq: "monthly",
    renderSemanticBody: (cfg) => `
      <header>
        <h1>Contact ${cfg.legalName || cfg.name}</h1>
        <p>We are available for consulting, project inquiries, and creative collaborations.</p>
      </header>
      <main>
        <address>
          <p><strong>Physical Address:</strong> ${cfg.address?.full || "Corporate Headquarters"}</p>
          <p><strong>Direct Telephone:</strong> <a href="tel:${cfg.phone}">${cfg.phoneFormatted || cfg.phone}</a></p>
          <p><strong>Email Address:</strong> <a href="mailto:${cfg.email}">${cfg.email}</a></p>
        </address>
        <p><a href="/booking">Schedule a Meeting or Session Online</a></p>
      </main>
    `
  },
  "/store": {
    path: "/store",
    title: `Official Store & Catalog | ${siteConfig.legalName || siteConfig.name}`,
    description: `Shop products, custom smart NFC cards, studio merchandise, and digital assets from ${siteConfig.legalName || siteConfig.name}.`,
    keywords: ["Online Store", "Smart NFC Cards", "Merchandise", "Digital Products", "Studio Gear"],
    ogType: "website",
    priority: 0.9,
    changefreq: "daily",
    renderSemanticBody: (cfg) => `
      <header>
        <h1>Store & Hardware Catalog - ${cfg.legalName || cfg.name}</h1>
        <p>Explore custom hardware, smart NFC products, official apparel, and digital service packages.</p>
      </header>
      <main>
        <section>
          <h2>Featured Products</h2>
          <article>
            <h3>Smart NFC Metal & Bamboo Cards</h3>
            <p>Tap-to-connect physical cards encoding your digital hub, contact vCard, and direct checkout.</p>
          </article>
          <article>
            <h3>Creative & Audio Production Packages</h3>
            <p>Studio time, track mixing blocks, and visual branding packages delivered with enterprise precision.</p>
          </article>
        </section>
        <p>Visit the live storefront to purchase with secure card checkout or Apple Pay / Google Pay.</p>
      </main>
    `
  },
  "/booking": {
    path: "/booking",
    title: `Book an Appointment or Studio Session | ${siteConfig.legalName || siteConfig.name}`,
    description: `Schedule an appointment with ${siteConfig.legalName || siteConfig.name}. Book professional audio engineering studio time, technology consulting sessions, or project onboarding.`,
    keywords: ["Studio Booking", "Consultation", "Audio Recording Schedule", "East Orange NJ Studio"],
    ogType: "website",
    priority: 0.8,
    changefreq: "weekly",
    renderSemanticBody: (cfg) => `
      <header>
        <h1>Online Booking & Scheduling</h1>
        <p>Reserve studio recording sessions, mixing time, software consulting, or project discovery meetings.</p>
      </header>
      <main>
        <p>Choose an available date and time slot from our live calendar. Instant email confirmation and calendar invite (.ics) delivered immediately.</p>
      </main>
    `
  },
  "/call": {
    path: "/call",
    title: `Live Video Consultation Room | ${siteConfig.legalName || siteConfig.name}`,
    description: `Enter live encrypted WebRTC video conference consultation room with ${siteConfig.legalName || siteConfig.name}. High-definition browser-to-browser video, screen sharing, and real-time AI meeting minutes.`,
    keywords: ["Video Consultation", "Live Video Room", "WebRTC Video Conference", "Client Meeting"],
    ogType: "website",
    priority: 0.5,
    changefreq: "monthly"
  },
  "/blog": {
    path: "/blog",
    title: `Articles, Insights & Engineering Updates | ${siteConfig.legalName || siteConfig.name}`,
    description: `Read technical articles, creative breakdowns, audio engineering techniques, and business updates from ${siteConfig.legalName || siteConfig.name}.`,
    keywords: ["Tech Blog", "Software Engineering Blog", "Audio Production Tips", "East Orange Business Insights"],
    ogType: "website",
    priority: 0.8,
    changefreq: "weekly",
    renderSemanticBody: (cfg) => `
      <header>
        <h1>Blog & Knowledge Base - ${cfg.legalName || cfg.name}</h1>
        <p>Articles on modern software architecture, sovereign platform independence, audio engineering, and community enterprise.</p>
      </header>
      <main>
        <p>Read the latest perspectives and documentation from our engineering team.</p>
      </main>
    `
  },
  "/faq": {
    path: "/faq",
    title: `Frequently Asked Questions | ${siteConfig.legalName || siteConfig.name}`,
    description: `Answers to frequently asked questions about our services, studio bookings, software platforms, payment methods, and turnaround times.`,
    keywords: ["FAQ", "Questions", "Customer Help", "Service Questions", "Studio Policies"],
    ogType: "website",
    priority: 0.7,
    changefreq: "monthly",
    renderSemanticBody: (cfg) => `
      <header>
        <h1>Frequently Asked Questions</h1>
        <p>Find answers to common questions about working with ${cfg.legalName || cfg.name}.</p>
      </header>
      <main>
        <dl>
          <dt>What services do you provide?</dt>
          <dd>We offer full-stack software development, audio engineering and studio recording, custom NFC business cards, AI creative direction, and technical consulting.</dd>
          <dt>Where are you located?</dt>
          <dd>We are based at ${cfg.address?.full || "our corporate office location"}.</dd>
          <dt>How do I book a session or project?</dt>
          <dd>You can book directly via our online booking portal at /booking or contact us at ${cfg.email}.</dd>
        </dl>
      </main>
    `
  },
  "/platform": {
    path: "/platform",
    title: `Business Core OS Platform | Sovereign Enterprise Operating System`,
    description: `Discover Business Core OS - the modular, sovereign operating system for small businesses, agencies, and creators. POS, CRM, Invoicing, AI Copilot, and Booking all in one place.`,
    keywords: ["Business Core OS", "Business Software", "Sovereign CRM", "AI Operations", "Open Source POS"],
    ogType: "website",
    priority: 0.8,
    changefreq: "weekly",
    renderSemanticBody: () => `
      <header>
        <h1>Business Core OS Platform</h1>
        <p>The sovereign digital hub and business operating system engineered for complete data ownership and operational speed.</p>
      </header>
      <main>
        <section>
          <h2>Built-In Modules</h2>
          <ul>
            <li>Point of Sale & Online E-Commerce Catalog</li>
            <li>CRM Customer Relationship Management with AI Lead Nurturing</li>
            <li>Automated Invoice Dispatch & Stripe Checkout</li>
            <li>Interactive Booking Calendar with Google Calendar Sync</li>
            <li>AI Operations Center with Draft Approval Queue and Admin Copilot</li>
          </ul>
        </section>
      </main>
    `
  },
  "/bcos": {
    path: "/bcos",
    title: `Business Core OS (BCOS) Capabilities | Run Your Entire Business On Your Phone`,
    description: `Complete guide and technical specification for Business Core OS (BCOS): 34+ modular engines, phone-first business operations (Tap to Pay POS, driver GPS dispatch, time clock, CRM, e-contracts), infinite custom modularity, and zero monthly SaaS fees.`,
    keywords: [
      "Business Core OS",
      "BCOS",
      "Run Business On Phone",
      "Mobile POS Tap to Pay",
      "Sovereign Business Operating System",
      "Custom Business Software",
      "Zero SaaS Subscriptions",
      "Driver Dispatch App",
      "Mobile CRM",
      "Digital Contracts E-Sign",
      "Dynamic Custom Modules",
      "Living Software Architecture",
      "East Orange NJ Tech",
      "Seventy One Services"
    ],
    ogType: "website",
    priority: 0.9,
    changefreq: "weekly",
    renderSemanticBody: (cfg) => `
      <header>
        <h1>Business Core OS (BCOS) - The Sovereign Operating System for Modern Business</h1>
        <p>Run your entire enterprise from your smartphone. Eliminate $400+/month in fragmented SaaS subscriptions. Infinitely extensible with dynamic custom modules.</p>
        <p>Published by ${cfg.legalName || cfg.name} (${cfg.address?.full || "East Orange, NJ"}).</p>
      </header>
      <main>
        <section>
          <h2>Core Philosophy: Run Your Entire Business From Your Phone</h2>
          <p>BCOS is built with a mobile-first reactive architecture so business owners and staff can execute all daily operations directly on any modern smartphone:</p>
          <ul>
            <li><strong>Mobile Point of Sale (POS) & Tap to Pay:</strong> Turn any iPhone or Android into a payment terminal. Accepts Apple Pay, Google Pay, and contactless cards via Stripe Terminal and Square POS deep links. Features cash tendered calculator with automatic change breakdown and instant SMS digital receipts.</li>
            <li><strong>Live Courier Dispatch & Driver Turn-by-Turn GPS:</strong> Dispatched delivery drivers access an exclusive mobile view with 1-tap Google/Apple Maps turn-by-turn routing, customer calling, and on-screen signature or photo proof of delivery.</li>
            <li><strong>Employee Time Clock & Geotagged Shifts:</strong> Staff clock in and out on their phones with GPS geofencing, shift duration timers, break tracking, and automated wage calculations.</li>
            <li><strong>Mobile CRM & Smart NFC vCard Tap:</strong> Tap physical bamboo or metal smart business cards against any smartphone to download vCard contact files and initiate 2-way lead capture into the customer database.</li>
            <li><strong>Digital Contracts & Finger E-Signatures:</strong> Present proposals, NDAs, or waivers directly on your phone screen. Clients sign with their finger right on the glass, generating timestamped PDF audit trails with IP logs.</li>
            <li><strong>Instant Mobile Invoicing & Text-to-Pay:</strong> Generate itemized estimates and invoices on the road in under 60 seconds, dispatching text-to-pay Stripe links.</li>
            <li><strong>QR Camera Door Scanner:</strong> Transform phone cameras into high-speed event door scanners to validate attendee QR code tickets and VIP passes.</li>
            <li><strong>Mobile Client Portal & PWA:</strong> Customers track orders, review invoices, access VIP media, and book appointments from their mobile browser or installed Progressive Web App.</li>
          </ul>
        </section>

        <section>
          <h2>Virtually Everything Can Fit: Infinitely Extensible Custom Functionality</h2>
          <p>Unlike rigid off-the-shelf software, BCOS features a built-in Dynamic Custom Module Builder (<code>DynamicCustomModuleView</code>). Define custom schemas with text, numbers, currency, dates, image URLs, dropdown status tags, and boolean flags that automatically provision indexed Firestore collections without writing backend code.</p>
          <h3>Vertical Playbooks:</h3>
          <dl>
            <dt>Retail & Boutiques:</dt>
            <dd>POS Tap to Pay, barcode scanning, SKU inventory alerts, gift cards, discounts, and in-store pickup.</dd>
            <dt>Restaurants, Cafes & Food Trucks:</dt>
            <dd>Digital QR menus, allergen badges, 86'd out-of-stock toggles, tip calculations, and New Jersey UEZ 3.3125% reduced sales tax.</dd>
            <dt>Barbershops, Salons & Spas:</dt>
            <dd>Online booking calendar, chair management, deposit collection, timeclock, and commission payroll.</dd>
            <dt>Consultants, Agencies & Legal:</dt>
            <dd>Digital MSA/SOW contracts, finger e-signing, WebRTC video rooms with AI minutes, and retainer management.</dd>
            <dt>Couriers, Contractors & Field Crew:</dt>
            <dd>GPS driver dispatch, turn-by-turn routing, customer signature on site, and text-to-pay invoices.</dd>
            <dt>Creators, Musicians & Media Studios:</dt>
            <dd>D2C paywalled media drops, Pro Tools session booking, VIP memberships, and live tipping.</dd>
          </dl>
        </section>

        <section>
          <h2>Financial Sovereignty: Zero Monthly SaaS Subscription Tax</h2>
          <p>Traditional fragmented software stacks cost between $250 and $650+ every month (Shopify $39-$399, Square $60, Calendly $16/seat, DocuSign $40, Mailchimp $65, Zoom $15, Toast $79). BCOS eliminates recurring software licensing fees permanently. You own the code, database, and customer relationships.</p>
        </section>

        <section>
          <h2>Living Software Architecture: Sovereign Upstream Engine Sync</h2>
          <p>Deployments stay perpetually modern with <code>npm run update-engine</code>, pulling core updates, security patches, and new modules from the upstream repository without overwriting custom styling, products, custom modules, or customer databases.</p>
        </section>

        <section>
          <h2>34+ Native Operational Modules Directory</h2>
          <ol>
            <li>Point of Sale (POS) & Tap to Pay</li>
            <li>Customer Database (CRM) & 2-Way Contact Capture</li>
            <li>Employee Time Clock & Shift Tracking</li>
            <li>Live Delivery Dispatch & Driver App</li>
            <li>Digital Contracts & Finger E-Signatures</li>
            <li>Digital Invoices, Estimates & Text-to-Pay</li>
            <li>Appointments, Consultations & Calendar Sync</li>
            <li>Video Conferencing Rooms & AI Meeting Minutes</li>
            <li>QR Door Scanner & Event Access Control</li>
            <li>Events & Ticketing Showcase</li>
            <li>Direct-to-Consumer (D2C) Media Vault</li>
            <li>VIP Memberships & Recurring Billing</li>
            <li>Restaurant & Hospitality Digital Menu</li>
            <li>Inventory Management & Barcode Scanning</li>
            <li>Online E-Commerce Store & Order Tracking</li>
            <li>Omnichannel Digital Gift Cards</li>
            <li>Promo Codes & Marketing Coupons</li>
            <li>AI Operations Copilot & Automation Workflows</li>
            <li>Real-Time Live Web Chat Inbox</li>
            <li>Custom Forms, Questionnaires & Intake Builder</li>
            <li>Customer Reviews & Google Maps Review Booster</li>
            <li>Order Fulfillment, Shippo Labels & Packing Slips</li>
            <li>Publishing CMS & SEO Blog Engine</li>
            <li>Staff Payroll & Wage Disbursement Calculations</li>
            <li>Automated Email Marketing & Newsletters</li>
            <li>Targeted SMS Marketing Blasts (SMSGate)</li>
            <li>Social Media Auto-Publishing & Multi-Channel Feed</li>
            <li>Real-Time Sales, Traffic & Revenue Analytics</li>
            <li>Agency Retainers & Cloud Care Management</li>
            <li>Smart NFC Business Card & Virtual vCard</li>
            <li>Multi-Location Branch Switcher</li>
            <li>Sovereign Upstream Engine Sync</li>
            <li>Audio Studio & Recording Session Management</li>
            <li>Client Engagement Games (UNO & Castcade)</li>
            <li>Dynamic Custom Module Engine</li>
          </ol>
        </section>
        <p><a href="/booking">Book a BCOS Architecture Consultation</a> | <a href="/demo">Try the Live Demo</a></p>
      </main>
    `
  },
  "/audio": {
    path: "/audio",
    title: `Audio Engineering & Studio Production | ${siteConfig.legalName || siteConfig.name}`,
    description: `Professional audio engineering, vocal tracking, stem mixing, and mastering studio services in East Orange, NJ by certified engineer Jean-Luc Alexander.`,
    keywords: ["Audio Engineer East Orange", "Vocal Tracking Studio", "Mixing and Mastering", "PSDBHS Certified"],
    ogType: "website",
    priority: 0.8,
    changefreq: "weekly",
    renderSemanticBody: (cfg) => `
      <header>
        <h1>Audio Engineering & Studio Production</h1>
        <p>High-fidelity audio recording, creative mixing, and pristine mastering powered by top-tier analog modeling and acoustic calibration.</p>
      </header>
      <main>
        <p>Book studio time or submit your stems online for mixing and mastering.</p>
        <p><a href="/booking">Book Studio Time</a></p>
      </main>
    `
  },
  "/ai-art": {
    path: "/ai-art",
    title: `AI Creative Direction & Generative Visuals | ${siteConfig.legalName || siteConfig.name}`,
    description: `High-resolution AI concept art, digital avatars, commercial product photography, and brand media directed by ${siteConfig.legalName || siteConfig.name}.`,
    keywords: ["AI Art", "Generative Media", "Digital Photography", "Creative Branding"],
    ogType: "website",
    priority: 0.7,
    changefreq: "weekly",
    renderSemanticBody: () => `
      <header>
        <h1>AI Creative Direction & Generative Visuals</h1>
        <p>Custom stylized artwork, character design, and commercial aesthetic generation built for modern brands.</p>
      </header>
    `
  },
  "/nfc": {
    path: "/nfc",
    title: `Smart NFC Products & Digital Identity | ${siteConfig.legalName || siteConfig.name}`,
    description: `Custom bamboo, wood, and metal smart NFC business cards. Instant contact exchange, digital wallet profiles, and live CRM sync with a single tap.`,
    keywords: ["NFC Business Card", "Metal NFC Card", "Bamboo Smart Card", "Digital Business Card", "Tap to Connect"],
    ogType: "product",
    priority: 0.8,
    changefreq: "weekly",
    renderSemanticBody: () => `
      <header>
        <h1>Smart NFC Hardware & Digital Identity</h1>
        <p>Ditch paper business cards. Tap your phone to instantly download vCards, exchange contact details, and route customers to your custom catalog.</p>
      </header>
    `
  },
  "/business-plan": {
    path: "/business-plan",
    title: `Interactive Strategic Business Plan | ${siteConfig.legalName || siteConfig.name}`,
    description: `Executive summary, market validation, operating framework, and growth roadmap for ${siteConfig.legalName || siteConfig.name}.`,
    keywords: ["Business Plan", "Executive Summary", "Market Strategy", "Financial Projections"],
    ogType: "article",
    priority: 0.7,
    changefreq: "monthly"
  },
  "/events": {
    path: "/events",
    title: `Events & Ticket Reservations | ${siteConfig.legalName || siteConfig.name}`,
    description: `Upcoming community workshops, tech demonstrations, studio showcases, and creative gatherings hosted by ${siteConfig.legalName || siteConfig.name}.`,
    keywords: ["Events", "Community Workshops", "Tickets", "East Orange Events"],
    ogType: "website",
    priority: 0.7,
    changefreq: "weekly"
  },
  "/terms": {
    path: "/terms",
    title: `Terms of Service | ${siteConfig.legalName || siteConfig.name}`,
    description: `Terms and conditions governing the use of services, website, and digital products provided by ${siteConfig.legalName || siteConfig.name}.`,
    keywords: ["Terms of Service", "Legal", "User Agreement"],
    ogType: "website",
    priority: 0.4,
    changefreq: "yearly"
  },
  "/privacy": {
    path: "/privacy",
    title: `Privacy Policy | ${siteConfig.legalName || siteConfig.name}`,
    description: `Privacy policy detailing data protection, cookie usage, customer privacy, and security practices of ${siteConfig.legalName || siteConfig.name}.`,
    keywords: ["Privacy Policy", "Data Security", "GDPR", "Customer Privacy"],
    ogType: "website",
    priority: 0.4,
    changefreq: "yearly"
  },
  "/aup": {
    path: "/aup",
    title: `Acceptable Use Policy | ${siteConfig.legalName || siteConfig.name}`,
    description: `Acceptable use guidelines for platform infrastructure, API access, and communications services.`,
    keywords: ["Acceptable Use Policy", "AUP", "Usage Guidelines"],
    ogType: "website",
    priority: 0.3,
    changefreq: "yearly"
  }
};
function buildBusinessSchema(seo) {
  const base = getBaseUrl();
  const orgSchema = {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    name: siteConfig.legalName || siteConfig.name,
    alternateName: siteConfig.name,
    description: siteConfig.heroDescription || siteConfig.tagline,
    url: base,
    telephone: siteConfig.phone,
    email: siteConfig.email,
    address: {
      "@type": "PostalAddress",
      streetAddress: siteConfig.address?.street || "",
      addressLocality: siteConfig.address?.city || "",
      addressRegion: siteConfig.address?.state || "",
      postalCode: siteConfig.address?.zip || "",
      addressCountry: "US"
    },
    geo: {
      "@type": "GeoCoordinates",
      latitude: "40.7681",
      longitude: "-74.2082"
    },
    priceRange: "$$",
    image: getDefaultOgImage()
  };
  if (seo.schema) {
    return {
      "@context": "https://schema.org",
      "@graph": [orgSchema, seo.schema]
    };
  }
  return orgSchema;
}
function injectSeoIntoHtml(templateHtml, seo, canonicalBase = getBaseUrl()) {
  const fullUrl = `${canonicalBase}${seo.path === "/" ? "" : seo.path}`;
  const ogImg = seo.ogImage || getDefaultOgImage();
  const schemaObj = buildBusinessSchema(seo);
  const jsonLd = JSON.stringify(schemaObj);
  const seoHeadChunk = `
    <!-- Comprehensive Prerendered SEO & Social Meta Tags -->
    <title>${escapeHtml(seo.title)}</title>
    <meta name="description" content="${escapeHtml(seo.description)}" />
    <meta name="keywords" content="${escapeHtml((seo.keywords || []).join(", "))}" />
    <meta name="robots" content="index, follow" />
    <link rel="canonical" href="${fullUrl}" />

    <!-- OpenGraph / Facebook / LinkedIn / WhatsApp -->
    <meta property="og:type" content="${seo.ogType || "website"}" />
    <meta property="og:site_name" content="${escapeHtml(siteConfig.legalName || siteConfig.name)}" />
    <meta property="og:title" content="${escapeHtml(seo.title)}" />
    <meta property="og:description" content="${escapeHtml(seo.description)}" />
    <meta property="og:url" content="${fullUrl}" />
    <meta property="og:image" content="${ogImg}" />
    <meta property="og:image:alt" content="${escapeHtml(seo.title)}" />

    <!-- Twitter / X Cards -->
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${escapeHtml(seo.title)}" />
    <meta name="twitter:description" content="${escapeHtml(seo.description)}" />
    <meta name="twitter:image" content="${ogImg}" />
    <meta name="twitter:url" content="${fullUrl}" />

    <!-- Structured Data (JSON-LD) -->
    <script type="application/ld+json">${jsonLd}</script>
  `.trim();
  let modifiedHtml = templateHtml;
  modifiedHtml = modifiedHtml.replace(/<title>.*?<\/title>/is, "");
  modifiedHtml = modifiedHtml.replace(/<meta\s+name=["']description["'][^>]*>/is, "");
  modifiedHtml = modifiedHtml.replace(/<meta\s+name=["']robots["'][^>]*>/is, "");
  modifiedHtml = modifiedHtml.replace(/<link\s+rel=["']canonical["'][^>]*>/is, "");
  modifiedHtml = modifiedHtml.replace(/<!-- Comprehensive Prerendered SEO[\s\S]*?<\/script>/is, "");
  modifiedHtml = modifiedHtml.replace("</head>", `${seoHeadChunk}
  </head>`);
  if (seo.renderSemanticBody) {
    const semanticContent = `
      <div id="prerender-seo-content" style="opacity: 1;" class="prerendered-content">
        ${seo.renderSemanticBody(siteConfig)}
      </div>
    `.trim();
    modifiedHtml = modifiedHtml.replace(/<div id="root">[\s\S]*?<\/div>/, `<div id="root">${semanticContent}</div>`);
  } else {
    modifiedHtml = modifiedHtml.replace(/<div id="root">[\s\S]*?<\/div>/, '<div id="root"></div>');
  }
  return modifiedHtml;
}
function generateSitemapXml(canonicalBase = getBaseUrl(), additionalRoutes = []) {
  const nowIso = (/* @__PURE__ */ new Date()).toISOString().split("T")[0];
  const routesMap = /* @__PURE__ */ new Map();
  for (const [path2, data] of Object.entries(STATIC_SEO_ROUTES)) {
    routesMap.set(path2, {
      lastmod: nowIso,
      changefreq: data.changefreq || "weekly",
      priority: data.priority || 0.8
    });
  }
  for (const r of additionalRoutes) {
    const clean = (r.path.split("?")[0] || "/").replace(/\/+$/, "") || "/";
    routesMap.set(clean, {
      lastmod: r.lastmod || nowIso,
      changefreq: r.changefreq || "weekly",
      priority: r.priority || 0.7
    });
  }
  let xml = `<?xml version="1.0" encoding="UTF-8"?>
`;
  xml += `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
`;
  for (const [path2, meta] of routesMap.entries()) {
    const loc = `${canonicalBase}${path2 === "/" ? "" : path2}`;
    xml += `  <url>
`;
    xml += `    <loc>${escapeXml(loc)}</loc>
`;
    xml += `    <lastmod>${meta.lastmod}</lastmod>
`;
    xml += `    <changefreq>${meta.changefreq}</changefreq>
`;
    xml += `    <priority>${meta.priority.toFixed(1)}</priority>
`;
    xml += `  </url>
`;
  }
  xml += `</urlset>`;
  return xml;
}
function generateRobotsTxt(canonicalBase = getBaseUrl()) {
  return `# Robots.txt for ${siteConfig.legalName || siteConfig.name}
User-agent: *
Allow: /
Disallow: /dashboard
Disallow: /portal
Disallow: /login
Disallow: /forms/session/
Disallow: /api/
Disallow: /sign/
Disallow: /call/
Disallow: /driver

# Host & Sitemap Directives
Host: ${canonicalBase.replace(/^https?:\/\//, "")}
Sitemap: ${canonicalBase}/sitemap.xml
`;
}
function escapeHtml(str) {
  return str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
function escapeXml(str) {
  return str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
}

// scripts/generate-prerender.ts
async function runPrerender() {
  const distDir = path.resolve(process.cwd(), "dist");
  const indexHtmlPath = path.join(distDir, "index.html");
  if (!fs.existsSync(indexHtmlPath)) {
    console.error("[Prerender] Error: dist/index.html not found. Run `vite build` first.");
    process.exit(1);
  }
  const templateHtml = fs.readFileSync(indexHtmlPath, "utf-8");
  const baseUrl = getBaseUrl();
  console.log(`[Prerender] Generating static prerendered HTML files for base URL: ${baseUrl}`);
  let generatedCount = 0;
  for (const [routePath, seoData] of Object.entries(STATIC_SEO_ROUTES)) {
    const prerendered = injectSeoIntoHtml(templateHtml, seoData, baseUrl);
    if (routePath === "/") {
      fs.writeFileSync(indexHtmlPath, prerendered, "utf-8");
      generatedCount++;
    } else {
      const cleanSubPath = routePath.replace(/^\/+/, "");
      const targetDir = path.join(distDir, cleanSubPath);
      if (!fs.existsSync(targetDir)) {
        fs.mkdirSync(targetDir, { recursive: true });
      }
      const targetIndexPath = path.join(targetDir, "index.html");
      fs.writeFileSync(targetIndexPath, prerendered, "utf-8");
      const targetFlatPath = path.join(distDir, `${cleanSubPath}.html`);
      fs.writeFileSync(targetFlatPath, prerendered, "utf-8");
      generatedCount++;
    }
  }
  const sitemapXml = generateSitemapXml(baseUrl);
  fs.writeFileSync(path.join(distDir, "sitemap.xml"), sitemapXml, "utf-8");
  const robotsTxt = generateRobotsTxt(baseUrl);
  fs.writeFileSync(path.join(distDir, "robots.txt"), robotsTxt, "utf-8");
  console.log(`[Prerender] Successfully generated ${generatedCount} route pages, dist/sitemap.xml, and dist/robots.txt.`);
}
runPrerender().catch((err) => {
  console.error("[Prerender] Fatal build error:", err);
  process.exit(1);
});
