import { siteConfig } from '../siteConfig.js';

export interface FAQItem {
  q: string;
  a: string;
}

export interface FAQCategory {
  title: string;
  iconName: 'HelpCircle' | 'ShieldCheck' | 'Cpu' | 'DollarSign' | 'Package' | 'Truck' | 'Wrench' | 'HeadphonesIcon' | 'Lightbulb';
  questions: FAQItem[];
}

export const faqCategories: FAQCategory[] = [
  {
    title: "General Questions",
    iconName: "HelpCircle",
    questions: [
      { q: "What is Business Core OS?", a: "Business Core OS is a modular business management platform that combines your website, customer management, payments, scheduling, inventory, communication, analytics, and more into a single customizable system. Instead of using multiple disconnected services, you manage your business from one dashboard." },
      { q: "Is this just a website?", a: "No. A website is only one part of Business Core OS. The platform can also include customer management, online payments, appointment scheduling, inventory, live chat, staff management, reporting, and many other business tools." },
      { q: "Who is Business Core OS designed for?", a: "Business Core OS is built for Startups, Small businesses, Freelancers, Contractors, Retail stores, Restaurants, Delivery businesses, Nonprofits, Service providers, Event organizers, and Growing companies." },
      { q: "Can my business use only the features I need?", a: "Yes. Every module can be enabled or disabled depending on your business needs. As your business grows, additional features can be activated without rebuilding your website." }
    ]
  },
  {
    title: "Ownership & Data Privacy",
    iconName: "ShieldCheck",
    questions: [
      { q: "Do I own my website and system?", a: "Yes. Your website and underlying system belong entirely to you." },
      { q: "Can the software provider or developer see my customer data?", a: "No. All databases, client profiles, payment logs, and private operational data remain 100% in-house within your own private Firebase and Stripe accounts. We see zero of your customer data." },
      { q: "Do I own my business data?", a: "Yes. Customer information, products, bookings, forms, digital files, and financial records belong completely to you." },
      { q: "Do I own my domain?", a: "Yes. Your domain should always be registered under your own registrar account." },
      { q: "Do I own my payment gateways (Stripe & Square)?", a: "Yes. All funds from online checkouts and in-person tap to pay go directly into your own merchant accounts." },
      { q: "What happens if I stop using your maintenance service?", a: "Your system continues operating without interruption. The maintenance service is completely optional; you retain total access and ownership." },
      { q: "Am I locked into a recurring software fee?", a: "No. Business Core OS eliminates monthly software subscription fees for the core tools you own." }
    ]
  },
  {
    title: "AI Website Editing",
    iconName: "Cpu",
    questions: [
      { q: "What makes Business Core OS different?", a: "Instead of hiring a developer for every website change, Business Core OS is designed so you can describe changes using natural language and manage your website more efficiently." },
      { q: "Can AI redesign my website?", a: "AI can assist with many design, layout, and content changes. Some larger structural or custom development requests may still require manual implementation." },
      { q: "Can I edit everything myself?", a: "Yes. You remain in control of your website and business content." },
      { q: "Do I need to know programming?", a: "No. The goal is to reduce the technical barrier for business owners." }
    ]
  },
  {
    title: (siteConfig as any).isAgency || (siteConfig as any).features?.isAgency ? "Pricing, Retainers & Upstream Updates" : "Pricing & Payment Options",
    iconName: "DollarSign",
    questions: [
      { q: "How do I get started?", a: "Explore our available services or catalog items, and book an appointment or submit an inquiry directly through our website." },
      ...((siteConfig as any).isAgency || (siteConfig as any).features?.isAgency ? [
        { q: "Are there mandatory monthly software subscription fees?", a: "No. Unlike third-party platforms that charge $50–$300/mo forever just to keep your tools turned on, you own your system foundation. There are zero mandatory software subscriptions." },
        { q: "What is an Upstream Engine Update ('Living Software')?", a: "Just like your smartphone or electric vehicle receives regular over-the-air operating system updates with speed improvements, security patches, and new features, your Business Core OS deployment receives upstream engine updates. This ensures your software never gets old, decays, or rots over time." },
        { q: "What does the $150/mo Cloud Care Retainer cover?", a: "Our $150/mo Cloud Care plan includes up to 5 website update or complete overhaul requests per month, continuous upstream engine updates, automated Vercel edge and custom SSL domain management, and priority 24-hour developer turnaround. Retainers may also be provided complimentary at our discretion." },
        { q: "What if I don't want a retainer? How much does an edit or overhaul cost?", a: "You are never forced into a subscription. You can stay 100% pay-as-you-go. Whether you need a simple phone number update or a complete redesign overhaul of your site, it is a flat $50 per update request. No hourly surprise bills, no contracts." },
      ] : [
        { q: "What payment methods do you accept?", a: "We accept all major credit and debit cards, Apple Pay, Google Pay, and online invoicing via secure Stripe processing." },
        { q: "Can I request a custom quote or package?", a: "Yes. Reach out through our contact form or book a consultation to discuss tailored scopes and custom pricing." },
      ]),
      { q: "Can services or options be added later?", a: "Yes. You can expand services, add features, or update your appointments and orders at any time." }
    ]
  },
  {
    title: "Features & Hardware",
    iconName: "Package",
    questions: [
      { q: "Does the system support Direct-to-Consumer (D2C) content?", a: "Yes! You can host and distribute digital content, videos, courses, downloadable resources, and premium membership content directly to your audience without giving up high cuts to third-party platforms." },
      { q: "Do I need expensive card readers or dedicated POS terminals?", a: "No! Any modern smartphone turns into a full Point of Sale with Stripe & Square Tap to Pay. Customers simply tap their card or mobile wallet on your phone with zero extra equipment needed." },
      { q: "Do I need biometric hardware for employee punch clocks?", a: "No. Staff can clock in, clock out, and track shifts directly on their own mobile devices, feeding calculated hours straight into your payroll dashboard." },
      { q: "Does Business Core OS include online payments?", a: "Yes. The platform integrates with Stripe for secure online payment processing, and Square/Stripe for in-person Point of Sale (POS)." },
      { q: "Can I sell physical products and merchandise online?", a: "Yes. Business Core OS includes online stores, product catalogs, and e-commerce cart workflows." },
      { q: "Can I manage appointments and events?", a: "Yes. Businesses can manage client bookings, calendar slots, ticket sales, and QR door pass scanning." },
      { q: "Does the system support native video consultations?", a: "Yes. BCOS includes browser-to-browser encrypted WebRTC video rooms (/call/:roomId) with screen sharing and participant chat, completely replacing Zoom or Google Meet subscription costs." },
      { q: "Can I generate and sign legal contracts and SOWs digitally?", a: "Yes. The platform includes a native electronic signature engine with timestamped IP audit trails, automated PDF generation, and secure contract archiving for Master Service Agreements and Statements of Work." },
      { q: "What does the Autonomous AI Copilot do?", a: "The AI Copilot acts as your in-house operational assistant. It can check order statuses, look up customer records, audit stock, and execute natural-language website copy edits directly through chat." },
      { q: "Does it include a CRM and live chat?", a: "Yes. Customer profiles, interaction history, form submissions, and live web chat widgets are all built-in." },
      { q: "Can I send marketing emails and SMS blasts?", a: "Yes. Email blasts and text marketing campaigns can be dispatched directly from your dashboard." }
    ]
  },
  {
    title: "Delivery",
    iconName: "Truck",
    questions: [
      { q: "Can I manage deliveries?", a: "Yes. Business Core OS includes a Smart Dispatch system for delivery management." },
      { q: "Can drivers have their own dashboard?", a: "Yes. Drivers access a dedicated mobile-friendly interface for route management and GPS tracking." },
      { q: "Can customers track deliveries?", a: "Depending on your implementation, customer tracking and delivery updates can be supported." },
      { q: "Can drivers upload proof of delivery?", a: "Yes. Drivers can upload one-tap delivery confirmation photos." }
    ]
  },
  {
    title: "Technical Questions",
    iconName: "Wrench",
    questions: [
      { q: "Can you connect to my existing systems?", a: "In many cases, yes. The feasibility depends on whether your current software provides APIs or export/import options." },
      { q: "Can you migrate my existing website?", a: "Usually, yes. Existing content can often be migrated into Business Core OS." },
      { q: "Can you import my customers?", a: "Yes, if customer data can be exported from your current system." },
      { q: "Can you connect Google Workspace?", a: "Yes. Business Core OS is designed to work well alongside Google services." },
      { q: "Can I use my existing domain?", a: "Yes." },
      { q: "Does it work on phones?", a: "Yes. The platform is responsive and can be accessed from phones, tablets, and desktop computers." },
      { q: "Can it grow with my business?", a: "Yes. Business Core OS is designed to be modular so additional functionality can be added as your business evolves." }
    ]
  },
  {
    title: "Security",
    iconName: "ShieldCheck",
    questions: [
      { q: "Is my data secure?", a: "Business Core OS uses modern authentication and access controls. Security also depends on proper configuration and the security of connected third-party services." },
      { q: "Who can see my customer information?", a: "Only authorized users that you approve." },
      { q: "Are payments secure?", a: "Payments are securely processed through Stripe (online) and Square (in-person) rather than being stored directly within Business Core OS." }
    ]
  },
  {
    title: "Support",
    iconName: "HeadphonesIcon",
    questions: [
      { q: "How quickly do you respond?", a: "Response times depend on your maintenance plan and current workload." },
      { q: "Do you provide training?", a: "Yes. Initial onboarding includes training to help you understand your system." },
      { q: "Can my employees be trained?", a: "Yes. Training can be provided for staff members as well." }
    ]
  },
  {
    title: "Vision",
    iconName: "Lightbulb",
    questions: [
      { q: "Why did you build Business Core OS?", a: "Business Core OS was created to give businesses more control over their technology. Instead of relying on multiple disconnected subscriptions or waiting on developers for every change, the goal is to provide a unified platform that grows with the business while helping owners become more comfortable using modern AI tools to manage and improve their online presence." }
    ]
  }
];
