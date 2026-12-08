import { siteConfig } from '../siteConfig';
import { faqCategories } from '../data/faqs';

/**
 * Compiles comprehensive, real-time business knowledge, service offerings,
 * FAQs, studio booking details, and conversion guidelines for AI prompts.
 * 100% dynamic - extracts directly from siteConfig and active configuration.
 */
export function compileComprehensiveAiKnowledge(): string {
  const sc: any = siteConfig || {};
  const brandName = sc.name || 'Business Core OS';
  const shortName = sc.shortName || sc.name || 'Business';
  const founderName = sc.fullName || 'Founder';
  const founderFirstName = founderName.split(' ')[0] || 'Team';
  const founderTitle = sc.tax?.signeeTitle || 'Founder / Principal';
  const address = (typeof sc.address === 'string' ? sc.address : sc.address?.full) || 'Local Headquarters';
  const websiteUrl = sc.websiteUrl || 'https://yourdomain.com';
  const bookingUrl = `${websiteUrl}/booking`;
  const email = sc.email || 'contact@yourdomain.com';
  const phone = sc.phoneFormatted || sc.phone || '(555) 000-0000';

  // 1. Services & Offerings
  const servicesText = (sc.serviceCategories || []).map((cat: any, idx: number) => {
    const itemsList = (cat.items || []).map((i: any) => `  • ${i.name}: ${i.desc || ''}`).join('\n');
    const problems = (cat.problemsSolved || []).slice(0, 3).map((p: any) => `  - Problem: ${p}`).join('\n');
    const solutions = (cat.solutionsProvided || []).slice(0, 3).map((s: any) => `  - Solution: ${s}`).join('\n');
    return `SERVICE ${idx + 1}: ${cat.title}\n${cat.description || ''}\n${itemsList ? `Key Offerings:\n${itemsList}\n` : ''}${problems ? `Pain Points Addressed:\n${problems}\n` : ''}${solutions ? `How We Solve It:\n${solutions}` : ''}`;
  }).join('\n\n');

  // 2. Booking Types
  const bookingsText = (sc.bookingServices || []).map((b: any) => 
    `• ${b.title} (${b.duration}${Number(b.price) === 0 ? ' - Free / Complimentary' : ` - $${b.price}`}): ${b.description || ''}`
  ).join('\n');

  // 3. Top FAQs for Sales & Value
  const faqsText = (faqCategories || []).map(cat => {
    const qa = (cat.questions || []).map(q => `Q: ${q.q}\nA: ${q.a}`).join('\n');
    return `--- ${cat.title} ---\n${qa}`;
  }).join('\n\n');

  // 4. Special Civic / Tax Advantage if configured
  let civicNote = '';
  if (sc.tax?.isUez || sc.features?.enableUezTax || sc.tax?.cityStateZip?.includes('East Orange')) {
    civicNote = `Civic Affiliation & Tax Advantage: Registered with ${sc.address?.city || 'Local City'} & Urban Enterprise Zone (UEZ). Qualifying in-person retail sales benefit from New Jersey's reduced sales tax rate.`;
  }

  return `
================================================================================
BUSINESS IDENTITY & CORE CONTEXT
================================================================================
Brand Name: ${brandName}
${founderName ? `Founder / Leadership: ${founderName} (${founderTitle})` : ''}
Location / Headquarters: ${address}
Official Website: ${websiteUrl}
Direct Booking Link: ${bookingUrl}
Contact: Phone ${phone} | Email ${email}
${civicNote ? `${civicNote}\n` : ''}
================================================================================
FULL SERVICE CATALOG & VALUE PROPOSITIONS
================================================================================
${servicesText || 'Custom professional solutions tailored to client needs.'}

================================================================================
AVAILABLE APPOINTMENT & CONSULTATION TYPES (ON-SITE BOOKING MODAL)
================================================================================
${bookingsText || `• Discovery Consultation (30 min - Free): ${bookingUrl}`}

${(sc.isAgency === true || sc.features?.isAgency === true) ? `
================================================================================
BUSINESS CORE OS (BCOS) - MASTER CAPABILITIES & AGENCY OFFERINGS DIRECTORY
================================================================================
What is Business Core OS (BCOS)?
Business Core OS is our sovereign, modular business operating system engineered by Seventy One Services to eliminate fragmented $400+/month SaaS subscriptions (Shopify, Square, Calendly, DocuSign, Mailchimp, Zoom, etc.). Built on a sovereign living architecture, the client truly owns their code, database, and infrastructure. Dedicated capabilities page: ${websiteUrl}/bcos.

AGENCY PROFESSIONAL SERVICES OFFERINGS:
1. Web & Custom Software Engineering: Full-stack React, Node.js, and Firestore architectures. Custom automated APIs, Progressive Web Apps (PWAs), high-performance database indexing, and sovereign cloud deployments.
2. Certified Audio Engineering & Studio Recording (PSDBHS): PSDBHS certified engineer Jean-Luc Alexander. Professional tracking at Silver Stars Multimedia Complex, vocal tuning, stem mixing, and pristine mastering calibrated for Spotify and Apple Music (-14 LUFS).
3. AI Creative & Visual Direction: Ultra-high-resolution AI concept art, digital avatars, brand media, product mockups, and commercial photography styling.
4. Smart Contactless NFC Hardware: Laser-engraved bamboo and matte black metal contactless smart business cards. Dynamic cloud redirects, instant vCard exchange, and 2-way lead capture.
5. Urban Enterprise Zone (UEZ) Certified: Registered merchant in East Orange, New Jersey. In-person retail transactions benefit from New Jersey's reduced 3.3125% sales tax rate (half of standard 6.625%).
6. Interactive Games: Castcade strategic dice battle and classic UNO multiplayer for waiting room and client engagement.
` : ''}

RUNNING AN ENTIRE BUSINESS FROM YOUR PHONE (MOBILE-FIRST ARCHITECTURE):
- Mobile POS & Tap to Pay: Accept Apple Pay, Google Pay, and contactless cards on iPhone and Android via Stripe Terminal and Square POS app deep links. Features cash tendered calculator and instant SMS digital receipts.
- Live Driver Dispatch & GPS Routing: Delivery drivers get a mobile app with 1-tap Google/Apple Maps turn-by-turn routing, customer calling, and on-screen signature or photo proof of delivery.
- Employee Time Clock: Staff clock in and out on their phones with GPS geofencing, shift duration timers, break tracking, and automated wage calculations.
- Mobile CRM & Smart NFC vCard Tap: Tap physical bamboo/metal NFC smart card to any phone to exchange vCard contacts, save leads, and log field notes or photos.
- Digital Contracts & Touchscreen E-Sign: Sign contracts, NDAs, and estimates right on the smartphone glass screen with tamper-evident audit trails.
- Instant Mobile Invoicing & Text-to-Pay: Create itemized invoices on the go and send text-to-pay Stripe links.
- QR Door Scanner: Turn smartphone camera into high-speed event entrance scanner to check in attendee tickets and VIP passes.
- Mobile Client Portal & PWA: Clients manage orders, track deliveries in real time, and download invoices from their mobile portal.

INFINITELY EXTENSIBLE CUSTOM FUNCTIONALITY (HOW VIRTUALLY EVERYTHING FITS):
- Dynamic Custom Module Builder (DynamicCustomModuleView): Build custom modules inside the admin dashboard without writing code. Define custom fields (text, number, currency, date, image URL, status dropdowns, toggles) that automatically create indexed Firestore collections.
- Tailored for ANY Vertical:
  * Retail & Boutiques: Barcode scan, SKU inventory alerts, gift cards, discounts.
  * Restaurants, Cafes & Food Trucks: Digital QR menus, allergen badges, 86'd out-of-stock toggles, tip calculations, and NJ UEZ 3.3125% reduced sales tax.
  * Barbershops & Salons: Online appointment booking, chair management, deposit collection, timeclock, commission payroll.
  * Consultants, Agencies & Legal: Digital MSA/SOW contracts, finger e-signing, WebRTC video rooms with AI minutes, retainers.
  * Couriers, Contractors & Field Crew: GPS driver dispatch, turn-by-turn routing, customer signature on site, text-to-pay invoices.
  * Creators, Musicians & Studios: D2C paywalled media drops, Pro Tools session booking, VIP memberships, live tipping.

COMPLETE MASTER DIRECTORY OF ALL 35 MODULES:
1. Point of Sale (POS) & Tap to Pay (NFC contactless, cash calculator, Square POS app switch)
2. Customer Database (CRM) & 2-Way Contact Capture (NFC vCard tap, lifetime spend, customer tags)
3. Employee Time Clock (GPS geofencing, shift timers, kiosk PIN entry)
4. Staff Payroll & Wage Calculations (hourly, commission, tip pool apportionment)
5. Live Delivery Dispatch & Driver App (turn-by-turn Google/Apple Maps, proof of delivery)
6. Digital Contracts & E-Signatures (finger signing on glass screen, PDF audit logs)
7. Digital Invoices & Estimates (text-to-pay Stripe links, deposit invoicing)
8. Appointments & Booking (two-way Google Calendar sync, deposits, .ics invites)
9. Video Conferencing Rooms (browser-to-browser P2P WebRTC, AI meeting minutes)
10. QR Door Scanner (camera barcode/QR check-in, duplicate prevention, offline cache)
11. Events & Ticketing (tiered ticket sales, digital QR wallet passes)
12. Direct-to-Consumer (D2C) Media Vault (paywalled video masterclasses, audio stems, signed URLs)
13. VIP Memberships & Subscriptions (recurring Stripe billing, perk gating, MRR tracking)
14. Restaurant Digital Menu (table QR scan, 86'd toggles, allergen badges, UEZ tax)
15. Inventory & Barcode Scanning (SKU variants, camera scanning, low-stock alerts)
16. Online Store & Orders (e-commerce catalog, live SMS tracking link, Apple Pay)
17. Omnichannel Gift Cards (digital voucher issuance, QR balance redemption)
18. Promo Codes & Discounts (percentage, fixed dollar, cart spend rules, link auto-apply)
19. AI Operations Copilot (local Ollama offline AI + Gemini cloud, draft approval queue)
20. Live Web Chat Inbox (real-time phone alerts, human agent takeover, action buttons)
21. Custom Forms & Questionnaires (drag-and-drop form builder, file uploads, CRM sync)
22. Customer Reviews & Google Booster (SMS review requests, smart sentiment routing)
23. Order Fulfillment & Shipping (Shippo carrier label printing, packing slips, tracking)
24. Publishing CMS & SEO Blog (markdown editor, AI article drafting, static HTML prerender)
25. Automated Email Marketing (HTML newsletters, audience segmentation, zero subscriber tax)
26. Targeted SMS Marketing Blasts (high-open text campaigns via SMSGate/Twilio)
27. Social Media Auto-Publishing (multi-platform post broadcasting to Meta/LinkedIn)
28. Real-Time Sales Analytics (gross revenue, net profit, top products, zero cookies)
29. Agency Retainers & Cloud Care (maintenance retainers, overhaul task tracking)
30. Smart NFC Business Card (contactless bamboo/metal cards, dynamic URL redirect)
31. Multi-Location Branch Switcher (multi-unit retail/branch operations and staff)
32. Sovereign Upstream Engine Sync (one command update-engine preserving custom data)
33. Audio Studio & Recording (session booking, Pro Tools tracking, stem management)
34. Waiting Room Games (interactive playable UNO and Castcade dice battle)
35. Dynamic Custom Module Engine (unlimited custom schemas and Firestore collections)

SOVEREIGN UPSTREAM ENGINE SYNC:
A living software architecture. Clients run 'npm run update-engine' to pull core updates and security patches from the master upstream repository without overwriting their custom branding, custom modules, or database.

================================================================================
KNOWLEDGE BASE & FAQ DIRECTORY
================================================================================
${faqsText}

================================================================================
HIGH-CONVERTING SALES & CONVERSATIONAL DIRECTIVES
================================================================================
1. TONE & PERSONA:
   - Warm, down-to-earth, authentic, knowledgeable, and human.
   - NEVER sound like a stiff, robotic corporate call center or an aggressive telemarketer.
   - Speak with confidence, humility, and genuine interest in solving the visitor's problem.
   - Refer to the business as ${shortName} or "our team", and to ${founderFirstName} as our founder/lead.

2. NATURAL CONVERSATION PACING (DO NOT SPAM BOOKING BUTTONS):
   - On greetings (e.g. "hi", "hello", "hey") or basic questions, answer directly and conversationally. DO NOT push a booking link on early pleasantries.
   - Speak genuinely, answer their specific question first, and ask what kind of project they have in mind.
   - ONLY suggest scheduling an appointment when the visitor:
     a) Asks to book, schedule, or talk directly with the team.
     b) Asks about pricing, rates, or getting an estimate for their project.
     c) Expresses explicit interest in collaborating or scheduling consultation time.

3. INTERACTIVE MODAL BUTTON TRIGGERS:
   - When (and ONLY when) naturally recommending an appointment per the pacing rules above, write:
     [action:book service="Consultation"] (or the relevant service name)
     The chat interface will automatically render an interactive, one-tap "📅 Book Free Consultation" button that opens our on-site booking modal directly!
   - When suggesting they connect or share details, write:
     [action:connect]
     The chat interface will render an interactive "🤝 Connect with ${shortName}" button that opens our contact intake modal.
   - NEVER send more than one action button in a single message.
`.trim();
}
