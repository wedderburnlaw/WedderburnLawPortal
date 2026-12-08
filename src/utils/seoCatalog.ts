/**
 * SEO & Prerendering Catalog
 * Provides dynamic route metadata, OpenGraph tags, JSON-LD structured data,
 * and semantic HTML body generators for search engine crawlers and social scrapers.
 * 
 * 100% Dynamic & White-Label:
 * - All metadata is derived dynamically from siteConfig.
 * - Clients can override any route's SEO directly in siteConfig.ts via `seo.routes`.
 * - Upstream engine updates will never overwrite client customizations.
 */

import { siteConfig } from '../siteConfig.js';

export interface SEORouteData {
  path: string;
  title: string;
  description: string;
  keywords?: string[];
  ogType?: 'website' | 'article' | 'product' | 'profile' | 'business.business';
  ogImage?: string;
  changefreq?: 'always' | 'hourly' | 'daily' | 'weekly' | 'monthly' | 'yearly' | 'never';
  priority?: number;
  schema?: Record<string, any>;
  renderSemanticBody?: (config: any) => string;
}

export const CRAWLER_USER_AGENTS = [
  'googlebot',
  'bingbot',
  'yandex',
  'baiduspider',
  'duckduckbot',
  'twitterbot',
  'facebookexternalhit',
  'facebot',
  'linkedinbot',
  'slackbot',
  'discordbot',
  'whatsapp',
  'telegrambot',
  'applebot',
  'pinterest',
  'skypeuripreview',
  'embedly',
  'quora link preview',
  'outbrain',
  'rogerbot',
  'vkshare',
  'w3c_validator',
];

export function isCrawlerUserAgent(userAgent?: string | null): boolean {
  if (!userAgent) return false;
  const ua = userAgent.toLowerCase();
  return CRAWLER_USER_AGENTS.some((bot) => ua.includes(bot));
}

export function getBaseUrl(): string {
  const domain = (siteConfig as any)?.domain;
  if (domain && domain !== 'yourdomain.com') {
    const clean = domain.replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/.*$/, '');
    return `https://www.${clean}`;
  }
  const webUrl = (siteConfig as any)?.websiteUrl;
  if (webUrl && !webUrl.includes('yourdomain.com')) {
    return webUrl.replace(/\/$/, '');
  }
  return 'https://yourdomain.com';
}

export function getDefaultOgImage(): string {
  const base = getBaseUrl();
  if ((siteConfig as any)?.selfie) {
    const s = (siteConfig as any).selfie;
    return s.startsWith('http') ? s : `${base}${s.startsWith('/') ? '' : '/'}${s}`;
  }
  if ((siteConfig as any)?.cardFront) {
    const cf = (siteConfig as any).cardFront;
    return cf.startsWith('http') ? cf : `${base}${cf.startsWith('/') ? '' : '/'}${cf}`;
  }
  return `${base}/favicon.ico`;
}

// ─── Dynamic Route Catalog Builder ────────────────────────────
export function buildStaticRoutesCatalog(cfg: any = siteConfig): Record<string, SEORouteData> {
  const brandName = cfg.legalName || cfg.name || 'Business Core OS';
  const shortName = cfg.name || 'Business';
  const tagline = cfg.tagline || 'Modern Digital Infrastructure & Business Solutions';
  const heroDescription = cfg.heroDescription || `${brandName} - Quality products, reliable services, and tailored customer solutions.`;
  const locationStr = typeof cfg.address === 'string' ? cfg.address : (cfg.address?.full || (cfg.address?.city ? `${cfg.address.city}, ${cfg.address.state || ''}` : ''));
  const phoneFormatted = cfg.phoneFormatted || cfg.phone || '';
  const email = cfg.email || '';
  const isAgency = cfg.isAgency === true || cfg.features?.isAgency === true;

  const baseKeywords = [
    cfg.legalName,
    cfg.name,
    ...(Array.isArray(cfg.keywords) ? cfg.keywords : []),
    ...(cfg.address?.city ? [cfg.address.city, `${cfg.address.city} ${cfg.address.state || ''}`] : []),
  ].filter(Boolean);

  // Derive service names for descriptions
  const serviceTitles = (cfg.serviceCategories || []).map((c: any) => c.title || c.name).filter(Boolean);
  const serviceSummary = serviceTitles.length > 0
    ? serviceTitles.slice(0, 4).join(', ')
    : 'comprehensive solutions tailored to your operational needs';

  const routes: Record<string, SEORouteData> = {
    '/': {
      path: '/',
      title: `${brandName} | ${tagline}`,
      description: heroDescription,
      keywords: [
        ...baseKeywords,
        'Official Website',
        'Customer Portal',
        'Services',
        'Online Orders',
      ],
      ogType: 'website',
      priority: 1.0,
      changefreq: 'daily',
      renderSemanticBody: (c) => `
        <header>
          <h1>${c.legalName || c.name} - ${c.tagline || ''}</h1>
          <p>${c.heroDescription || ''}</p>
          ${locationStr ? `<p>Location: ${locationStr}</p>` : ''}
          ${(email || phoneFormatted) ? `<p>Contact: ${email ? `<a href="mailto:${email}">${email}</a>` : ''} ${phoneFormatted ? `| <a href="tel:${c.phone}">${phoneFormatted}</a>` : ''}</p>` : ''}
        </header>
        <main>
          ${serviceTitles.length > 0 ? `
          <section>
            <h2>Core Offerings</h2>
            <ul>
              ${serviceTitles.map((t: string) => `<li>${t}</li>`).join('\n              ')}
            </ul>
          </section>` : ''}
          ${(c.features?.enableUezTax || c.tax?.cityStateZip?.includes('East Orange')) ? `
          <section>
            <h2>Urban Enterprise Zone (UEZ) Certified</h2>
            <p>Certified business partner providing community-centered infrastructure and reduced retail sales tax benefits.</p>
          </section>` : ''}
          <nav>
            <h3>Explore Site</h3>
            <ul>
              <li><a href="/services">Our Services</a></li>
              <li><a href="/store">Store & Catalog</a></li>
              <li><a href="/booking">Book an Appointment</a></li>
              <li><a href="/blog">Articles & Updates</a></li>
              <li><a href="/contact">Get In Touch</a></li>
            </ul>
          </nav>
        </main>
      `,
    },

    '/services': {
      path: '/services',
      title: `Professional Services & Solutions | ${brandName}`,
      description: `Explore offerings and solutions by ${brandName}: ${serviceSummary}.`,
      keywords: [...baseKeywords, 'Services', 'Consulting', 'Solutions', 'Custom Packages'],
      ogType: 'website',
      priority: 0.9,
      changefreq: 'weekly',
      renderSemanticBody: (c) => `
        <header>
          <h1>Services - ${c.legalName || c.name}</h1>
          <p>Comprehensive digital, creative, and technical solutions built for sovereign independence and modern performance.</p>
        </header>
        <main>
          ${(c.serviceCategories || []).map((cat: any) => `
          <section>
            <h2>${cat.title || cat.name}</h2>
            <p>${cat.description || ''}</p>
            ${Array.isArray(cat.items) && cat.items.length > 0 ? `
            <ul>
              ${cat.items.map((i: any) => `<li><strong>${i.name || i.title}:</strong> ${i.desc || i.description || ''}</li>`).join('\n              ')}
            </ul>` : ''}
          </section>`).join('\n')}
          <p><a href="/booking">Book a Service Now</a> or <a href="/contact">Inquire for Custom Projects</a></p>
        </main>
      `,
    },

    '/contact': {
      path: '/contact',
      title: `Contact Us | ${brandName}`,
      description: `Get in touch with ${brandName}. Reach out for inquiries, scheduling, customer support, or technical partnerships.`,
      keywords: [...baseKeywords, 'Contact', 'Customer Support', 'Inquire', 'Phone', 'Email'],
      ogType: 'website',
      priority: 0.8,
      changefreq: 'monthly',
      renderSemanticBody: (c) => `
        <header>
          <h1>Contact ${c.legalName || c.name}</h1>
          <p>We are available for consulting, project inquiries, and customer collaborations.</p>
        </header>
        <main>
          <address>
            ${locationStr ? `<p><strong>Physical Address:</strong> ${locationStr}</p>` : ''}
            ${phoneFormatted ? `<p><strong>Direct Telephone:</strong> <a href="tel:${c.phone}">${phoneFormatted}</a></p>` : ''}
            ${email ? `<p><strong>Email Address:</strong> <a href="mailto:${email}">${email}</a></p>` : ''}
          </address>
          <p><a href="/booking">Schedule an Appointment or Session Online</a></p>
        </main>
      `,
    },

    '/store': {
      path: '/store',
      title: `Official Store & Catalog | ${brandName}`,
      description: `Shop products, merchandise, and digital assets directly from ${brandName}.`,
      keywords: [...baseKeywords, 'Online Store', 'Products', 'Catalog', 'Merchandise', 'Checkout'],
      ogType: 'website',
      priority: 0.9,
      changefreq: 'daily',
      renderSemanticBody: (c) => `
        <header>
          <h1>Store & Catalog - ${c.legalName || c.name}</h1>
          <p>Explore custom products, official merchandise, and service packages available for instant purchase.</p>
        </header>
        <main>
          <p>Visit the live storefront to purchase with secure checkout, credit card, Apple Pay, or Google Pay.</p>
        </main>
      `,
    },

    '/booking': {
      path: '/booking',
      title: `Book an Appointment | ${brandName}`,
      description: `Schedule an appointment with ${brandName}. Choose your session, view real-time availability, and receive instant confirmation.`,
      keywords: [...baseKeywords, 'Online Booking', 'Appointments', 'Schedule Consultation', 'Calendar'],
      ogType: 'website',
      priority: 0.8,
      changefreq: 'weekly',
      renderSemanticBody: () => `
        <header>
          <h1>Online Booking & Scheduling</h1>
          <p>Reserve consultation time, service sessions, or discovery meetings directly on our live calendar.</p>
        </header>
        <main>
          <p>Choose an available date and time slot. Instant email confirmation and calendar invite (.ics) delivered immediately.</p>
        </main>
      `,
    },

    '/call': {
      path: '/call',
      title: `Live Video Consultation Room | ${brandName}`,
      description: `Enter live encrypted WebRTC video conference consultation room with ${brandName}. High-definition browser video, screen sharing, and interactive meeting tools.`,
      keywords: [...baseKeywords, 'Video Consultation', 'Live Video Room', 'WebRTC Video Conference', 'Client Meeting'],
      ogType: 'website',
      priority: 0.5,
      changefreq: 'monthly',
    },

    '/blog': {
      path: '/blog',
      title: `Articles, Insights & Updates | ${brandName}`,
      description: `Read articles, technical insights, and company updates from ${brandName}.`,
      keywords: [...baseKeywords, 'Blog', 'Articles', 'News', 'Company Insights'],
      ogType: 'website',
      priority: 0.8,
      changefreq: 'weekly',
      renderSemanticBody: (c) => `
        <header>
          <h1>Blog & Knowledge Base - ${c.legalName || c.name}</h1>
          <p>Articles, news, and perspectives from our team.</p>
        </header>
      `,
    },

    '/faq': {
      path: '/faq',
      title: `Frequently Asked Questions | ${brandName}`,
      description: `Answers to frequently asked questions about ${brandName} products, services, payments, and appointments.`,
      keywords: [...baseKeywords, 'FAQ', 'Frequently Asked Questions', 'Help Center', 'Policies'],
      ogType: 'website',
      priority: 0.7,
      changefreq: 'monthly',
      renderSemanticBody: (c) => `
        <header>
          <h1>Frequently Asked Questions</h1>
          <p>Find answers to common questions about working with ${c.legalName || c.name}.</p>
        </header>
      `,
    },

    '/terms': {
      path: '/terms',
      title: `Terms of Service | ${brandName}`,
      description: `Terms and conditions governing the use of services, website, and digital products provided by ${brandName}.`,
      keywords: ['Terms of Service', 'Legal', 'User Agreement'],
      ogType: 'website',
      priority: 0.4,
      changefreq: 'yearly',
    },

    '/privacy': {
      path: '/privacy',
      title: `Privacy Policy | ${brandName}`,
      description: `Privacy policy detailing data protection, cookie usage, customer privacy, and security practices of ${brandName}.`,
      keywords: ['Privacy Policy', 'Data Security', 'GDPR', 'Customer Privacy'],
      ogType: 'website',
      priority: 0.4,
      changefreq: 'yearly',
    },

    '/aup': {
      path: '/aup',
      title: `Acceptable Use Policy | ${brandName}`,
      description: `Acceptable use guidelines for platform infrastructure, API access, and communications services.`,
      keywords: ['Acceptable Use Policy', 'AUP', 'Usage Guidelines'],
      ogType: 'website',
      priority: 0.3,
      changefreq: 'yearly',
    },

    '/events': {
      path: '/events',
      title: `Events & Ticket Reservations | ${brandName}`,
      description: `Upcoming events, demonstrations, showcases, and gatherings hosted by ${brandName}.`,
      keywords: [...baseKeywords, 'Events', 'Workshops', 'Tickets', 'Reservations'],
      ogType: 'website',
      priority: 0.7,
      changefreq: 'weekly',
    },
  };

  // Optional Feature Routes: Only provision if enabled or if agency hub
  if (isAgency || cfg.features?.enableBCOSGuide) {
    routes['/platform'] = {
      path: '/platform',
      title: `Business Core OS Platform | Sovereign Enterprise Operating System`,
      description: `Discover Business Core OS - the modular, sovereign operating system for small businesses, agencies, and creators. POS, CRM, Invoicing, AI Copilot, and Booking all in one place.`,
      keywords: ['Business Core OS', 'Business Software', 'Sovereign CRM', 'AI Operations', 'Open Source POS'],
      ogType: 'website',
      priority: 0.8,
      changefreq: 'weekly',
    };

    routes['/bcos'] = {
      path: '/bcos',
      title: `Business Core OS (BCOS) Capabilities | Sovereign Mobile-First Architecture`,
      description: `Complete guide and technical specification for Business Core OS (BCOS): 34+ modular engines, phone-first operations, tap-to-pay POS, and zero mandatory SaaS subscriptions.`,
      keywords: ['Business Core OS', 'BCOS', 'Sovereign Business Operating System', 'Zero SaaS Subscriptions'],
      ogType: 'website',
      priority: 0.9,
      changefreq: 'weekly',
    };
  }

  // Merge any custom route overrides defined in siteConfig.seo.routes
  if (cfg.seo?.routes && typeof cfg.seo.routes === 'object') {
    for (const [customPath, customData] of Object.entries(cfg.seo.routes)) {
      if (customData && typeof customData === 'object') {
        const baseRoute: SEORouteData = routes[customPath] || {
          path: customPath,
          title: `${brandName} | ${customPath.replace(/^\//, '').replace(/[-_]/g, ' ') || 'Home'}`,
          description: heroDescription,
          priority: 0.7,
          changefreq: 'weekly' as const,
        };
        const override = customData as Partial<SEORouteData>;
        routes[customPath] = {
          ...baseRoute,
          ...override,
          title: override.title || baseRoute.title,
          description: override.description || baseRoute.description,
        };
      }
    }
  }

  return routes;
}

// Global static routes export (lazily compiled from active siteConfig)
export const STATIC_SEO_ROUTES: Record<string, SEORouteData> = buildStaticRoutesCatalog(siteConfig);

/**
 * Resolves SEO metadata for any requested path (static or dynamic).
 * Gives top priority to siteConfig.seo overrides, followed by standard catalog, followed by dynamic data.
 */
export function getSeoForPath(
  pathname: string,
  dynamicData?: { title?: string; description?: string; image?: string; ogType?: string; schema?: any }
): SEORouteData {
  const cleanPath = (pathname.split('?')[0].split('#')[0] || '/').replace(/\/+$/, '') || '/';
  const brandName = siteConfig.legalName || siteConfig.name || 'Business Core OS';

  // 1. Direct match in client custom overrides (siteConfig.seo.routes)
  const clientCustom = (siteConfig as any)?.seo?.routes?.[cleanPath];
  if (clientCustom) {
    const merged = { ...clientCustom, path: cleanPath };
    if (dynamicData) {
      return {
        ...merged,
        title: dynamicData.title ? `${dynamicData.title} | ${brandName}` : merged.title,
        description: dynamicData.description || merged.description,
        ogImage: dynamicData.image || merged.ogImage,
        ogType: (dynamicData.ogType as any) || merged.ogType,
        schema: dynamicData.schema || merged.schema,
      };
    }
    return merged;
  }

  // 2. Direct match in compiled catalog
  const catalog = buildStaticRoutesCatalog(siteConfig);
  if (catalog[cleanPath]) {
    const base = catalog[cleanPath];
    if (dynamicData) {
      return {
        ...base,
        title: dynamicData.title ? `${dynamicData.title} | ${brandName}` : base.title,
        description: dynamicData.description || base.description,
        ogImage: dynamicData.image || base.ogImage,
        ogType: (dynamicData.ogType as any) || base.ogType,
        schema: dynamicData.schema || base.schema,
      };
    }
    return base;
  }

  // 3. Dynamic routes: /store/:slug
  if (cleanPath.startsWith('/store/')) {
    const slug = cleanPath.replace('/store/', '');
    const formattedSlug = slug.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
    const title = dynamicData?.title || `${formattedSlug} | Store | ${brandName}`;
    const desc = dynamicData?.description || `Purchase ${formattedSlug} directly from ${brandName}. Secure checkout and fast delivery.`;
    return {
      path: cleanPath,
      title,
      description: desc,
      ogType: 'product',
      ogImage: dynamicData?.image || getDefaultOgImage(),
      changefreq: 'weekly',
      priority: 0.8,
      schema: dynamicData?.schema || {
        '@context': 'https://schema.org',
        '@type': 'Product',
        name: title,
        description: desc,
        brand: {
          '@type': 'Brand',
          name: brandName,
        },
      },
    };
  }

  // 4. Dynamic routes: /blog/:id
  if (cleanPath.startsWith('/blog/')) {
    const id = cleanPath.replace('/blog/', '');
    const formattedId = id.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
    const title = dynamicData?.title || `${formattedId} | Blog | ${brandName}`;
    const desc = dynamicData?.description || `Read articles and updates on ${formattedId} by ${brandName}.`;
    return {
      path: cleanPath,
      title,
      description: desc,
      ogType: 'article',
      ogImage: dynamicData?.image || getDefaultOgImage(),
      changefreq: 'monthly',
      priority: 0.7,
      schema: dynamicData?.schema || {
        '@context': 'https://schema.org',
        '@type': 'BlogPosting',
        headline: title,
        description: desc,
        author: {
          '@type': 'Person',
          name: (siteConfig as any)?.fullName || brandName,
        },
      },
    };
  }

  // 5. Global fallback
  const fallbackTitle = dynamicData?.title || `${brandName} | ${siteConfig.tagline || 'Official Site'}`;
  const fallbackDesc = dynamicData?.description || siteConfig.heroDescription || `${brandName} - Quality products, reliable services, and customer solutions.`;
  return {
    path: cleanPath,
    title: fallbackTitle,
    description: fallbackDesc,
    ogType: 'website',
    priority: 0.5,
    changefreq: 'monthly',
  };
}

/**
 * Builds Schema.org JSON-LD structured data dynamically for the business
 */
export function buildBusinessSchema(seo: SEORouteData): object {
  const base = getBaseUrl();
  const brandName = siteConfig.legalName || siteConfig.name || 'Business Core OS';

  const orgSchema: Record<string, any> = {
    '@context': 'https://schema.org',
    '@type': 'LocalBusiness',
    name: brandName,
    alternateName: siteConfig.name || brandName,
    description: siteConfig.heroDescription || siteConfig.tagline || '',
    url: base,
    telephone: siteConfig.phone || '',
    email: siteConfig.email || '',
    address: {
      '@type': 'PostalAddress',
      streetAddress: siteConfig.address?.street || '',
      addressLocality: siteConfig.address?.city || '',
      addressRegion: siteConfig.address?.state || '',
      postalCode: siteConfig.address?.zip || '',
      addressCountry: siteConfig.address?.country || 'US',
    },
    priceRange: '$$',
    image: getDefaultOgImage(),
  };

  // Add coordinates only if explicitly provided in siteConfig
  if ((siteConfig.address as any)?.geo) {
    orgSchema.geo = {
      '@type': 'GeoCoordinates',
      latitude: (siteConfig.address as any).geo.latitude,
      longitude: (siteConfig.address as any).geo.longitude,
    };
  }

  if (seo.schema) {
    return {
      '@context': 'https://schema.org',
      '@graph': [orgSchema, seo.schema],
    };
  }

  return orgSchema;
}

/**
 * Injects SEO tags into an HTML template string.
 */
export function injectSeoIntoHtml(templateHtml: string, seo: SEORouteData, canonicalBase: string = getBaseUrl()): string {
  const fullUrl = `${canonicalBase}${seo.path === '/' ? '' : seo.path}`;
  const ogImg = seo.ogImage || getDefaultOgImage();
  const schemaObj = buildBusinessSchema(seo);
  const jsonLd = JSON.stringify(schemaObj);
  const brandName = siteConfig.legalName || siteConfig.name || 'Business Core OS';

  // Replacement head meta block
  const seoHeadChunk = `
    <!-- Comprehensive Prerendered SEO & Social Meta Tags -->
    <title>${escapeHtml(seo.title)}</title>
    <meta name="description" content="${escapeHtml(seo.description)}" />
    <meta name="keywords" content="${escapeHtml((seo.keywords || []).join(', '))}" />
    <meta name="robots" content="index, follow" />
    <link rel="canonical" href="${fullUrl}" />

    <!-- OpenGraph / Facebook / LinkedIn / WhatsApp -->
    <meta property="og:type" content="${seo.ogType || 'website'}" />
    <meta property="og:site_name" content="${escapeHtml(brandName)}" />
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

  // Replace existing <title> and generic description
  modifiedHtml = modifiedHtml.replace(/<title>.*?<\/title>/is, '');
  modifiedHtml = modifiedHtml.replace(/<meta\s+name=["']description["'][^>]*>/is, '');
  modifiedHtml = modifiedHtml.replace(/<meta\s+name=["']robots["'][^>]*>/is, '');
  modifiedHtml = modifiedHtml.replace(/<link\s+rel=["']canonical["'][^>]*>/is, '');
  modifiedHtml = modifiedHtml.replace(/<!-- Comprehensive Prerendered SEO[\s\S]*?<\/script>/is, '');

  // Inject before </head>
  modifiedHtml = modifiedHtml.replace('</head>', `${seoHeadChunk}\n  </head>`);

  // Inject semantic prerender body into <div id="root"></div>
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

/**
 * Generates dynamic XML Sitemap listing all discoverable URLs.
 */
export function generateSitemapXml(
  canonicalBase: string = getBaseUrl(),
  additionalRoutes: Array<{ path: string; lastmod?: string; changefreq?: string; priority?: number }> = []
): string {
  const nowIso = new Date().toISOString().split('T')[0];
  const catalog = buildStaticRoutesCatalog(siteConfig);

  const routesMap = new Map<string, { lastmod: string; changefreq: string; priority: number }>();

  for (const [path, data] of Object.entries(catalog)) {
    routesMap.set(path, {
      lastmod: nowIso,
      changefreq: data.changefreq || 'weekly',
      priority: data.priority || 0.8,
    });
  }

  for (const r of additionalRoutes) {
    const clean = (r.path.split('?')[0] || '/').replace(/\/+$/, '') || '/';
    routesMap.set(clean, {
      lastmod: r.lastmod || nowIso,
      changefreq: (r.changefreq as any) || 'weekly',
      priority: r.priority || 0.7,
    });
  }

  let xml = `<?xml version="1.0" encoding="UTF-8"?>\n`;
  xml += `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n`;

  for (const [path, meta] of routesMap.entries()) {
    const loc = `${canonicalBase}${path === '/' ? '' : path}`;
    xml += `  <url>\n`;
    xml += `    <loc>${escapeXml(loc)}</loc>\n`;
    xml += `    <lastmod>${meta.lastmod}</lastmod>\n`;
    xml += `    <changefreq>${meta.changefreq}</changefreq>\n`;
    xml += `    <priority>${meta.priority.toFixed(1)}</priority>\n`;
    xml += `  </url>\n`;
  }

  xml += `</urlset>`;
  return xml;
}

/**
 * Generates standard robots.txt with disallows for admin / private portals.
 */
export function generateRobotsTxt(canonicalBase: string = getBaseUrl()): string {
  const brandName = siteConfig.legalName || siteConfig.name || 'Business Core OS';
  return `# Robots.txt for ${brandName}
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
Host: ${canonicalBase.replace(/^https?:\/\//, '')}
Sitemap: ${canonicalBase}/sitemap.xml
`;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}
