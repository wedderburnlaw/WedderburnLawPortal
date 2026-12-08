import { siteConfig } from '../../src/siteConfig.js';
import { faqCategories } from '../../src/data/faqs.js';
import { STATIC_SEO_ROUTES } from '../../src/utils/seoCatalog.js';
import { getBaseUrl, getBusinessDefaults } from './urlHelper.js';

export interface DynamicPageEntry {
  path: string;
  title: string;
  description: string;
  isCustom?: boolean;
}

export interface DynamicBusinessProfile {
  name: string;
  shortName: string;
  legalName: string;
  tagline: string;
  description: string;
  founderName: string;
  founderFirstName: string;
  founderTitle: string;
  email: string;
  phone: string;
  isTextable?: boolean;
  smsPhone?: string;
  smsPhoneFormatted?: string;
  address: string;
  websiteUrl: string;
  bookingUrl: string;
  services: Array<{ title: string; description: string; items?: string[] }>;
  bookingServices: Array<{ title: string; duration: string; price: number | string; description: string }>;
  faqs: Array<{ category: string; questions: Array<{ q: string; a: string }> }>;
  pages: Array<DynamicPageEntry>;
  taxOrCivicNotes?: string;
  customRules?: string;
  isAgency?: boolean;
}

/**
 * Dynamically resolves complete business intelligence across 3 tiers:
 * 1. Live Firestore collections (settings/business_profile, settings/booking, settings/ai_automation, settings/custom_pages, settings/homepage_nav, items)
 * 2. Active client siteConfig, faqs & prerendered SEO routes (template source of truth)
 * 3. Environment variables & fallback defaults
 */
export async function resolveDynamicBusinessProfile(db?: any, req?: any): Promise<DynamicBusinessProfile> {
  const sc: any = siteConfig || {};
  const defaults = getBusinessDefaults();
  const baseUrl = getBaseUrl(req);

  // 1. Initial baseline from siteConfig & environment
  let isAgency = sc.isAgency === true || sc.features?.isAgency === true;
  let name = process.env.BUSINESS_NAME || sc.name || defaults.name || 'Business Core OS';
  let shortName = process.env.BUSINESS_SHORT_NAME || sc.shortName || sc.name || name;
  let legalName = process.env.BUSINESS_LEGAL_NAME || sc.legalName || defaults.legalName || 'Your Business LLC';
  let tagline = process.env.BUSINESS_TAGLINE || sc.tagline || 'Modern Digital Infrastructure & Sovereign Solutions';
  let description = process.env.BUSINESS_DESCRIPTION || sc.heroDescription || sc.bioDescription || 'Professional services and solutions tailored to your operational needs.';
  
  let founderName = process.env.BUSINESS_FOUNDER || sc.fullName || sc.tax?.signeeName || 'Founder';
  let founderTitle = sc.tax?.signeeTitle || 'Founder / Principal';
  let founderFirstName = founderName.split(' ')[0] || 'Team';

  let email = process.env.BUSINESS_EMAIL || sc.email || defaults.email || 'contact@yourdomain.com';
  let phone = process.env.BUSINESS_PHONE || sc.phoneFormatted || sc.phone || defaults.phone || '(555) 000-0000';
  let isTextable = sc.isTextable !== false;
  let smsPhone = sc.smsPhone || '';
  let smsPhoneFormatted = sc.smsPhoneFormatted || sc.phoneFormatted || phone;
  
  let address = process.env.BUSINESS_ADDRESS || (typeof sc.address === 'string' ? sc.address : sc.address?.full) || defaults.address;
  let websiteUrl = baseUrl || sc.websiteUrl || 'https://yourdomain.com';
  let bookingUrl = `${websiteUrl}/booking`;

  // Dynamic services catalog from siteConfig
  let services: Array<{ title: string; description: string; items?: string[] }> = [];
  if (Array.isArray(sc.serviceCategories) && sc.serviceCategories.length > 0) {
    services = sc.serviceCategories.map((cat: any) => ({
      title: cat.title || 'Service',
      description: cat.description || '',
      items: Array.isArray(cat.items) ? cat.items.map((i: any) => `${i.name}: ${i.desc || ''}`) : []
    }));
  }

  // Dynamic booking appointments from siteConfig
  let bookingServices: Array<{ title: string; duration: string; price: number | string; description: string }> = [];
  if (Array.isArray(sc.bookingServices) && sc.bookingServices.length > 0) {
    bookingServices = sc.bookingServices.map((b: any) => ({
      title: b.title || 'Appointment',
      duration: b.duration || '30 min',
      price: b.price ?? 0,
      description: b.description || ''
    }));
  }

  // Dynamic FAQs from data/faqs
  let faqs: Array<{ category: string; questions: Array<{ q: string; a: string }> }> = [];
  if (Array.isArray(faqCategories) && faqCategories.length > 0) {
    faqs = faqCategories.map((cat: any) => ({
      category: cat.title || 'FAQ',
      questions: Array.isArray(cat.questions) ? cat.questions.map((q: any) => ({ q: q.q, a: q.a })) : []
    }));
  }

  // Dynamic Prerendered Pages from static SEO route catalog
  let pages: Array<DynamicPageEntry> = [];
  try {
    if (STATIC_SEO_ROUTES && typeof STATIC_SEO_ROUTES === 'object') {
      const legalExcluded = new Set(['/privacy', '/terms', '/aup']);
      pages = Object.entries(STATIC_SEO_ROUTES)
        .filter(([routePath]) => !legalExcluded.has(routePath))
        .map(([routePath, seoData]: [string, any]) => ({
          path: routePath,
          title: (seoData.title || routePath).split('|')[0].trim(),
          description: seoData.description || 'Prerendered website page',
          isCustom: false
        }));
    }
  } catch (err) {
    console.warn('[KnowledgeBase] Non-fatal error loading static routes:', err);
  }

  // Special civic/tax notes if configured in siteConfig
  let taxOrCivicNotes = '';
  if (sc.tax?.cityStateZip && sc.tax?.businessName) {
    if (sc.tax.cityStateZip.includes('East Orange') || sc.tax.address?.includes('Franklin')) {
      taxOrCivicNotes = `Civic Affiliation & Tax Advantage: Registered with the City of East Orange and enrolled in New Jersey's Urban Enterprise Zone (UEZ) program. Qualifying in-person retail sales benefit from New Jersey's reduced 3.3125% sales tax rate (instead of standard 6.625%).`;
    }
  }

  let customRules = '';

  // 2. Overlay live Firestore database records if available
  if (db) {
    try {
      const [bizSnap, bookingSnap, aiSnap, itemsSnap, customPagesSnap, navSnap] = await Promise.all([
        db.collection('settings').doc('business_profile').get().catch(() => null),
        db.collection('settings').doc('booking').get().catch(() => null),
        db.collection('settings').doc('ai_automation').get().catch(() => null),
        db.collection('items').limit(20).get().catch(() => ({ docs: [] })),
        db.collection('settings').doc('custom_pages').get().catch(() => null),
        db.collection('settings').doc('homepage_nav').get().catch(() => null)
      ]);

      // Overlay business profile if set in DB
      if (bizSnap?.exists) {
        const bd = bizSnap.data();
        if (bd.name) name = bd.name;
        if (bd.shortName) shortName = bd.shortName;
        if (bd.legalName) legalName = bd.legalName;
        if (bd.tagline) tagline = bd.tagline;
        if (bd.description) description = bd.description;
        if (bd.founderName) {
          founderName = bd.founderName;
          founderFirstName = founderName.split(' ')[0] || 'Team';
        }
        if (bd.email) email = bd.email;
        if (bd.phone) phone = bd.phone;
        if (bd.isTextable !== undefined) isTextable = Boolean(bd.isTextable);
        if (bd.smsPhone !== undefined) smsPhone = bd.smsPhone;
        if (bd.smsPhoneFormatted) smsPhoneFormatted = bd.smsPhoneFormatted;
        if (bd.address) address = bd.address;
        if (bd.websiteUrl) websiteUrl = bd.websiteUrl;
      }

      // Overlay booking services if customized in DB
      if (bookingSnap?.exists) {
        const bkData = bookingSnap.data();
        if (Array.isArray(bkData.services) && bkData.services.length > 0) {
          bookingServices = bkData.services.map((b: any) => ({
            title: b.title || b.name || 'Appointment',
            duration: b.duration || '30 min',
            price: b.price ?? 0,
            description: b.description || ''
          }));
        }
      }

      // Overlay AI Automation custom rules
      if (aiSnap?.exists) {
        const aiData = aiSnap.data();
        if (aiData.liveChatPromptRules) {
          customRules = String(aiData.liveChatPromptRules).trim();
        } else if (aiData.customPromptRules) {
          customRules = String(aiData.customPromptRules).trim();
        }
      }

      // Overlay custom pages from custom_pages document
      if (customPagesSnap?.exists) {
        const cpData = customPagesSnap.data();
        if (Array.isArray(cpData.pages) && cpData.pages.length > 0) {
          cpData.pages.forEach((p: any) => {
            if (p.path && p.title) {
              const existingIdx = pages.findIndex(entry => entry.path === p.path);
              if (existingIdx >= 0) {
                pages[existingIdx] = {
                  path: p.path,
                  title: p.title,
                  description: p.description || pages[existingIdx].description,
                  isCustom: true
                };
              } else {
                pages.push({
                  path: p.path,
                  title: p.title,
                  description: p.description || '',
                  isCustom: true
                });
              }
            }
          });
        }
      }

      // Overlay custom navigation links from homepage_nav document
      if (navSnap?.exists) {
        const navData = navSnap.data();
        if (Array.isArray(navData.customItems) && navData.customItems.length > 0) {
          navData.customItems.forEach((item: any) => {
            if (item.path && !pages.some(p => p.path === item.path)) {
              pages.push({
                path: item.path,
                title: item.label || item.id,
                description: item.desc || 'Custom Navigation Page',
                isCustom: true
              });
            }
          });
        }
      }

      // Append live catalog items from POS/inventory if available
      if (itemsSnap?.docs?.length > 0) {
        const liveItems = itemsSnap.docs
          .map((doc: any) => {
            const data = doc.data();
            const itemName = data.name || data.title;
            if (!itemName) return null;
            const priceStr = data.price ? `$${(data.price / (data.price > 1000 ? 100 : 1)).toFixed(2)}` : '';
            return `${itemName}${priceStr ? ` (${priceStr})` : ''}: ${data.description || 'Available in catalog'}`;
          })
          .filter(Boolean);

        if (liveItems.length > 0) {
          services.push({
            title: 'Live Catalog & Available Products/Services',
            description: 'Current real-time catalog items available for order or booking:',
            items: liveItems
          });
        }
      }
    } catch (dbErr) {
      console.warn('[KnowledgeBase] Non-fatal error overlaying DB records:', dbErr);
    }
  }

  return {
    name,
    shortName,
    legalName,
    tagline,
    description,
    founderName,
    founderFirstName,
    founderTitle,
    email,
    phone,
    isTextable,
    smsPhone,
    smsPhoneFormatted,
    address,
    websiteUrl,
    bookingUrl,
    services,
    bookingServices,
    faqs,
    pages,
    taxOrCivicNotes,
    customRules,
    isAgency
  };
}

/**
 * Concise, highly-targeted dynamic knowledge base for live visitor conversations.
 * Includes dynamic services, booking sessions, and prerendered exploration pages.
 */
export function getDynamicLiveChatKnowledge(profile: DynamicBusinessProfile): string {
  const servicesSnippet = profile.services
    .slice(0, 5)
    .map((s, idx) => {
      const topItems = (s.items || []).slice(0, 3).map(i => `     - ${i}`).join('\n');
      return `  ${idx + 1}. ${s.title}: ${s.description}${topItems ? `\n${topItems}` : ''}`;
    })
    .join('\n');

  const bookingsSnippet = profile.bookingServices
    .slice(0, 5)
    .map(b => `  • ${b.title} (${b.duration}${Number(b.price) === 0 ? ' - Free / Complimentary' : ` - $${b.price}`}): ${b.description}`)
    .join('\n');

  const pagesSnippet = (profile.pages || [])
    .slice(0, 10)
    .map(p => `  • ${p.title} (${p.path}): ${p.description}`)
    .join('\n');

  return `
BRAND IDENTITY & CONTEXT:
Brand Name: ${profile.name}
${profile.founderName ? `Founder / Leadership: ${profile.founderName} (${profile.founderTitle})` : ''}
${profile.address ? `Headquarters / Location: ${profile.address}` : ''}
Official Website: ${profile.websiteUrl}
Direct Booking Link: ${profile.bookingUrl}
Contact: Phone ${profile.phone} | ${(profile.isTextable !== false || profile.smsPhone) ? `SMS: ${profile.smsPhoneFormatted || profile.smsPhone || profile.phone} (Textable)` : 'SMS: Not Available (Landline / Voice Only)'} | Email: ${profile.email}
${profile.taxOrCivicNotes ? `Special Affiliations: ${profile.taxOrCivicNotes}` : ''}

CORE SOLUTIONS & OFFERINGS:
${servicesSnippet || '  • Custom solutions and professional services tailored to client needs.'}

AVAILABLE APPOINTMENTS & SESSIONS (Free Consultations Available):
${bookingsSnippet || `  • Discovery Consultation (30 min - Free / Complimentary): ${profile.bookingUrl}`}

WEBSITE PAGES & EXPLORATION DIRECTORY (Prerendered HTML Pages):
${pagesSnippet || `  • Home (/): Main platform overview.`}
`.trim();
}

/**
 * Comprehensive Dynamic Knowledge Base & Sales Directives for Server-Side AI Engines.
 * Used for AI Copilot, Cold Lead Follow-ups, and in-depth business consultations.
 */
export function getDynamicComprehensiveBusinessKnowledge(profile: DynamicBusinessProfile): string {
  const servicesText = profile.services
    .map((cat, idx) => {
      const itemsList = (cat.items || []).map(i => `  • ${i}`).join('\n');
      return `SERVICE ${idx + 1}: ${cat.title}\n${cat.description}\n${itemsList ? `Key Offerings:\n${itemsList}` : ''}`;
    })
    .join('\n\n');

  const bookingsText = profile.bookingServices
    .map(b => `• ${b.title} (${b.duration}${Number(b.price) === 0 ? ' - Free / Complimentary' : ` - $${b.price}`}): ${b.description}`)
    .join('\n');

  const pagesText = (profile.pages || [])
    .map(p => `• ${p.title} (${p.path}): ${p.description}`)
    .join('\n');

  const faqsText = profile.faqs
    .slice(0, 4)
    .map(cat => {
      const qa = (cat.questions || []).slice(0, 4).map(q => `Q: ${q.q}\nA: ${q.a}`).join('\n');
      return `--- ${cat.category} ---\n${qa}`;
    })
    .join('\n\n');

  return `
================================================================================
BUSINESS IDENTITY & FOUNDER CONTEXT
================================================================================
Brand Name: ${profile.name}
Legal Name: ${profile.legalName}
${profile.founderName ? `Founder / Leadership: ${profile.founderName} (${profile.founderTitle})` : ''}
${profile.address ? `Location: ${profile.address}` : ''}
Official Website: ${profile.websiteUrl}
Direct Booking Link: ${profile.bookingUrl}
Contact Voice: ${profile.phone}
Contact SMS / Text: ${(profile.isTextable !== false || profile.smsPhone) ? `${profile.smsPhoneFormatted || profile.smsPhone || profile.phone} (Enabled)` : 'Disabled (Voice Landline Only - No SMS)'}
Contact Email: ${profile.email}
${profile.taxOrCivicNotes ? `Special Context: ${profile.taxOrCivicNotes}` : ''}

================================================================================
CORE SERVICE CATEGORIES & SOLUTIONS
================================================================================
${servicesText || 'Professional bespoke services tailored to client requirements.'}
${profile.isAgency ? `
================================================================================
AGENCY MAINTENANCE PLAN (SEVENTY ONE SERVICES LLC)
================================================================================
We offer exactly ONE maintenance plan for deployed client systems:
- Official Title: "Cloud Care & System Maintenance" (or "Business Core OS Cloud Care Retainer")
- Pricing: Standard $150.00 / month, OR $0.00 / Free (Complimentary Retainer) at owner's discretion.
- Pay-As-You-Go Ad-Hoc Rate: Clients without a monthly plan may request updates or complete overhauls at a flat $50.00 per request.
- Standard Terms: Month-to-month, cancellable anytime with 30 days notice. Zero mandatory software fees.
- Scope & Included Deliverables:
  1. Vercel deployment, custom domain DNS pointing, and automated TLS/SSL certificate renewal.
  2. Dedicated Cloud Infrastructure Monitoring (Firebase / Firestore performance & health).
  3. Automated Cloud Backups & Disaster Recovery readiness checks.
  4. Security Patching & API Compatibility (Stripe, Shippo, SMTP).
  5. Website Updates & Overhauls: Up to 5 dedicated website update or overhaul requests per month (included with $150 retainer).
  6. Priority Technical Support (guaranteed 24 business hour developer response time).
- Free / Included Retainers: Retainers can be marked as Free ($0 / Complimentary) whenever granted to a client (e.g. bundled with initial implementation or promotional agreement).` : ''}

================================================================================
AVAILABLE APPOINTMENTS & CONSULTATIONS (BOOKING MODAL)
================================================================================
${bookingsText || `• Discovery Consultation (30 min - Free): ${profile.bookingUrl}`}

================================================================================
WEBSITE PAGES & EXPLORATION DIRECTORY (PRERENDERED HTML PAGES)
================================================================================
${pagesText || `• Home (/): Platform overview`}

================================================================================
TOP FREQUENTLY ASKED QUESTIONS (FAQS)
================================================================================
${faqsText || `Q: How do I book an appointment?\nA: Visit ${profile.bookingUrl} to schedule a session directly.`}

================================================================================
CONVERSATIONAL SALES STRATEGY & NATURAL PACING RULES
================================================================================
1. TONE & PERSONA:
   - Be warm, authentic, down-to-earth, human, and genuinely helpful.
   - DO NOT sound like a pushy sales bot or telemarketer.
   - Keep answers concise, natural, and conversational (2 to 4 sentences).
   - Refer to the brand simply as ${profile.shortName || profile.name} or "our team", and ${profile.founderFirstName} as our founder/lead.

2. PACING DIRECTIVES (CRITICAL: DO NOT PUSH BOOKING ON EVERY MESSAGE):
   - On simple greetings (e.g. "hi", "hello", "hey") or basic inquiries, answer directly, warmly, and conversationally. DO NOT include any booking link or action tag on casual greetings.
   - First answer their specific question clearly. If relevant, ask an engaging follow-up question to learn about what they're working on.
   - When a visitor asks about topics covered in our page directory (e.g. software platform, audio engineering, smart cards, store, booking), recommend the relevant page path (e.g. "/platform" or "/audio") so they can explore more details.
   - ONLY present a booking suggestion when:
     a) The visitor explicitly asks to book, schedule, or meet.
     b) The visitor asks about pricing, rates, or custom quotes for their specific project.
     c) The conversation reaches a point where reviewing their needs 1-on-1 is the next logical step.

3. INTERACTIVE ACTION BUTTON TRIGGERS:
   - When (and ONLY when) naturally recommending an appointment per the pacing rules above, write:
     [action:book service="Consultation"] (or specific service name like "${profile.bookingServices[0]?.title || 'Consultation'}")
     The chat widget will render a convenient one-tap "📅 Book Consultation" button that opens our on-site booking modal.
   - If they prefer to leave their contact info or request a callback, write:
     [action:connect]
     The chat widget will render a "🤝 Connect with ${profile.shortName || profile.name}" button that opens our contact intake modal.
   - If they ask for direct phone contact or prefer a quick phone call, write:
     [action:call]
     The chat widget will render a "📞 Call Us" button opening their phone app.
   ${(profile.isTextable !== false || profile.smsPhone) ? `- If they ask to text us, request mobile SMS, or ask if they can text our number, write:
     [action:text]
     The chat widget will render a "💬 Text Us" button opening their SMS messaging app directly with ${profile.smsPhoneFormatted || profile.smsPhone || profile.phone}.` : `- CRITICAL NOTE ON TEXTING / SMS: Our business phone is a landline/voice-only line and CANNOT receive text messages. NEVER suggest texting or emit [action:text]. Offer [action:call] or [action:email] instead.`}
   - If they prefer email or want details sent to their inbox, write:
     [action:email]
     The chat widget will render an "✉️ Email Us" button opening their mail client.
   - NEVER send more than one action button in a single message.
`.trim();
}

/**
 * Backwards-compatible synchronous helper.
 * If a pre-resolved profile is passed, uses it dynamically; otherwise resolves synchronously from siteConfig.
 */
export function getLiveChatKnowledge(profile?: DynamicBusinessProfile): string {
  if (profile) return getDynamicLiveChatKnowledge(profile);
  const sc: any = siteConfig || {};
  const defaults = getBusinessDefaults();
  const fallbackProfile: DynamicBusinessProfile = {
    name: sc.name || defaults.name || 'Business Core OS',
    shortName: sc.shortName || sc.name || 'Business',
    legalName: sc.legalName || defaults.legalName || 'Your Business LLC',
    tagline: sc.tagline || 'Modern Digital Infrastructure',
    description: sc.heroDescription || '',
    founderName: sc.fullName || 'Founder',
    founderFirstName: (sc.fullName || 'Team').split(' ')[0],
    founderTitle: sc.tax?.signeeTitle || 'Founder',
    email: sc.email || defaults.email || 'contact@yourdomain.com',
    phone: sc.phoneFormatted || sc.phone || defaults.phone || '(555) 000-0000',
    isTextable: sc.isTextable !== false,
    smsPhone: sc.smsPhone || '',
    smsPhoneFormatted: sc.smsPhoneFormatted || sc.phoneFormatted || sc.phone || '(555) 000-0000',
    address: (typeof sc.address === 'string' ? sc.address : sc.address?.full) || defaults.address,
    websiteUrl: sc.websiteUrl || 'https://yourdomain.com',
    bookingUrl: `${sc.websiteUrl || 'https://yourdomain.com'}/booking`,
    services: (sc.serviceCategories || []).map((cat: any) => ({
      title: cat.title,
      description: cat.description,
      items: (cat.items || []).map((i: any) => `${i.name}: ${i.desc || ''}`)
    })),
    bookingServices: (sc.bookingServices || []).map((b: any) => ({
      title: b.title,
      duration: b.duration,
      price: b.price,
      description: b.description
    })),
    faqs: (faqCategories || []).map((cat: any) => ({
      category: cat.title,
      questions: cat.questions
    })),
    pages: []
  };
  return getDynamicLiveChatKnowledge(fallbackProfile);
}

/**
 * Backwards-compatible synchronous helper for comprehensive business knowledge.
 */
export function getComprehensiveBusinessKnowledge(profile?: DynamicBusinessProfile): string {
  if (profile) return getDynamicComprehensiveBusinessKnowledge(profile);
  const sc: any = siteConfig || {};
  const defaults = getBusinessDefaults();
  const fallbackProfile: DynamicBusinessProfile = {
    name: sc.name || defaults.name || 'Business Core OS',
    shortName: sc.shortName || sc.name || 'Business',
    legalName: sc.legalName || defaults.legalName || 'Your Business LLC',
    tagline: sc.tagline || 'Modern Digital Infrastructure',
    description: sc.heroDescription || '',
    founderName: sc.fullName || 'Founder',
    founderFirstName: (sc.fullName || 'Team').split(' ')[0],
    founderTitle: sc.tax?.signeeTitle || 'Founder',
    email: sc.email || defaults.email || 'contact@yourdomain.com',
    phone: sc.phoneFormatted || sc.phone || defaults.phone || '(555) 000-0000',
    address: (typeof sc.address === 'string' ? sc.address : sc.address?.full) || defaults.address,
    websiteUrl: sc.websiteUrl || 'https://yourdomain.com',
    bookingUrl: `${sc.websiteUrl || 'https://yourdomain.com'}/booking`,
    services: (sc.serviceCategories || []).map((cat: any) => ({
      title: cat.title,
      description: cat.description,
      items: (cat.items || []).map((i: any) => `${i.name}: ${i.desc || ''}`)
    })),
    bookingServices: (sc.bookingServices || []).map((b: any) => ({
      title: b.title,
      duration: b.duration,
      price: b.price,
      description: b.description
    })),
    faqs: (faqCategories || []).map((cat: any) => ({
      category: cat.title,
      questions: cat.questions
    })),
    pages: []
  };
  return getDynamicComprehensiveBusinessKnowledge(fallbackProfile);
}
