import 'dotenv/config';
import { getAdminDb } from './utils/firebaseAdmin.js';
import { getBaseUrl } from './utils/urlHelper.js';

const STATIC_ROUTES: Array<{ path: string; priority: number; changefreq: string; lastmod?: string }> = [
  { path: '/', priority: 1.0, changefreq: 'weekly' },
  { path: '/services', priority: 0.9, changefreq: 'weekly' },
  { path: '/store', priority: 0.9, changefreq: 'daily' },
  { path: '/contact', priority: 0.8, changefreq: 'monthly' },
  { path: '/booking', priority: 0.8, changefreq: 'weekly' },
  { path: '/blog', priority: 0.8, changefreq: 'weekly' },
  { path: '/platform', priority: 0.8, changefreq: 'monthly' },
  { path: '/audio', priority: 0.7, changefreq: 'monthly' },
  { path: '/ai-art', priority: 0.7, changefreq: 'monthly' },
  { path: '/nfc', priority: 0.7, changefreq: 'monthly' },
  { path: '/faq', priority: 0.6, changefreq: 'monthly' },
  { path: '/events', priority: 0.6, changefreq: 'weekly' },
  { path: '/business-plan', priority: 0.5, changefreq: 'monthly' },
  { path: '/terms', priority: 0.3, changefreq: 'yearly' },
  { path: '/privacy', priority: 0.3, changefreq: 'yearly' },
  { path: '/aup', priority: 0.3, changefreq: 'yearly' },
];

function buildSitemapXml(baseUrl: string, additionalRoutes: Array<{ path: string; lastmod?: string; changefreq?: string; priority?: number }>): string {
  const allRoutes = [...STATIC_ROUTES, ...additionalRoutes];
  const today = new Date().toISOString().split('T')[0];
  const urlEntries = allRoutes.map((r) => {
    const loc = `${baseUrl.replace(/\/$/, '')}${r.path}`;
    const lastmod = r.lastmod || today;
    const changefreq = r.changefreq || 'weekly';
    const priority = r.priority !== undefined ? r.priority.toFixed(1) : '0.7';
    return `  <url>\n    <loc>${loc}</loc>\n    <lastmod>${lastmod}</lastmod>\n    <changefreq>${changefreq}</changefreq>\n    <priority>${priority}</priority>\n  </url>`;
  }).join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urlEntries}\n</urlset>`;
}

function buildRobotsTxt(baseUrl: string): string {
  const cleanBase = baseUrl.replace(/\/$/, '');
  return `User-agent: *\nAllow: /\nDisallow: /dashboard\nDisallow: /portal\nDisallow: /login\nDisallow: /forms/session/\nDisallow: /api/\nDisallow: /sign/\nDisallow: /call/\nDisallow: /driver\n\nSitemap: ${cleanBase}/sitemap.xml\n`;
}

export default async function handler(req: any, res: any) {
  try {
    const baseUrl = getBaseUrl(req);

    if (req.query.robots === 'true' || req.query.format === 'robots') {
      res.setHeader('Content-Type', 'text/plain');
      return res.status(200).send(buildRobotsTxt(baseUrl));
    }

    const additionalRoutes: Array<{ path: string; lastmod?: string; changefreq?: string; priority?: number }> = [];

    // Query Firestore for store products & blog posts if available
    try {
      const db = getAdminDb();
      if (db) {
        // 1. Store items
        const itemsSnap = await db.collection('items').limit(150).get().catch(() => null);
        if (itemsSnap && !itemsSnap.empty) {
          itemsSnap.forEach((docSnap: any) => {
            const data = docSnap.data();
            if (data.active !== false && data.archived !== true) {
              const slug = data.slug || docSnap.id;
              additionalRoutes.push({
                path: `/store/${slug}`,
                lastmod: data.updatedAt ? new Date(data.updatedAt).toISOString().split('T')[0] : undefined,
                changefreq: 'weekly',
                priority: 0.8,
              });
            }
          });
        }

        // 2. Blog posts
        const blogSnap = await db.collection('posts').limit(150).get().catch(() => null);
        if (blogSnap && !blogSnap.empty) {
          blogSnap.forEach((docSnap: any) => {
            const data = docSnap.data();
            if (data.published !== false && data.status !== 'draft') {
              const slug = data.slug || docSnap.id;
              additionalRoutes.push({
                path: `/blog/${slug}`,
                lastmod: data.updatedAt ? new Date(data.updatedAt).toISOString().split('T')[0] : undefined,
                changefreq: 'monthly',
                priority: 0.7,
              });
            }
          });
        }
      }
    } catch (dbErr) {
      console.warn('[Sitemap] Database lookup warning, using static routes:', dbErr);
    }

    const sitemapXml = buildSitemapXml(baseUrl, additionalRoutes);

    if (req.query.format === 'json') {
      return res.status(200).json({
        baseUrl,
        totalUrls: STATIC_ROUTES.length + additionalRoutes.length,
        routes: [...STATIC_ROUTES.map((r) => r.path), ...additionalRoutes.map((r) => r.path)],
      });
    }

    res.setHeader('Content-Type', 'application/xml');
    res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=86400');
    return res.status(200).send(sitemapXml);
  } catch (error: any) {
    console.error('[Sitemap] Error generating sitemap:', error);
    return res.status(500).json({ error: error.message || 'Failed to generate sitemap' });
  }
}
