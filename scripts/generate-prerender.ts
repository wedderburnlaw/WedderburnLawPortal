/**
 * Static Prerender Generator
 * Runs during the build pipeline after `vite build`.
 * Reads compiled `dist/index.html` and outputs static HTML files with custom
 * <head> metadata, OpenGraph tags, JSON-LD schemas, and semantic <body> content
 * for all known public routes. Also generates canonical `dist/sitemap.xml` and `dist/robots.txt`.
 */

import fs from 'fs';
import path from 'path';
import {
  STATIC_SEO_ROUTES,
  injectSeoIntoHtml,
  generateSitemapXml,
  generateRobotsTxt,
  getBaseUrl,
} from '../src/utils/seoCatalog';

async function runPrerender() {
  const distDir = path.resolve(process.cwd(), 'dist');
  const indexHtmlPath = path.join(distDir, 'index.html');

  if (!fs.existsSync(indexHtmlPath)) {
    console.error('[Prerender] Error: dist/index.html not found. Run `vite build` first.');
    process.exit(1);
  }

  const templateHtml = fs.readFileSync(indexHtmlPath, 'utf-8');
  const baseUrl = getBaseUrl();
  console.log(`[Prerender] Generating static prerendered HTML files for base URL: ${baseUrl}`);

  let generatedCount = 0;

  for (const [routePath, seoData] of Object.entries(STATIC_SEO_ROUTES)) {
    const prerendered = injectSeoIntoHtml(templateHtml, seoData, baseUrl);

    if (routePath === '/') {
      // Overwrite the root index.html with the homepage prerender
      fs.writeFileSync(indexHtmlPath, prerendered, 'utf-8');
      generatedCount++;
    } else {
      // Create subfolder, e.g. dist/services/index.html
      const cleanSubPath = routePath.replace(/^\/+/, '');
      const targetDir = path.join(distDir, cleanSubPath);
      if (!fs.existsSync(targetDir)) {
        fs.mkdirSync(targetDir, { recursive: true });
      }

      const targetIndexPath = path.join(targetDir, 'index.html');
      fs.writeFileSync(targetIndexPath, prerendered, 'utf-8');

      // Also write dist/services.html for hosts that prefer clean rewrite matching
      const targetFlatPath = path.join(distDir, `${cleanSubPath}.html`);
      fs.writeFileSync(targetFlatPath, prerendered, 'utf-8');

      generatedCount++;
    }
  }

  // Generate canonical sitemap.xml in dist
  const sitemapXml = generateSitemapXml(baseUrl);
  fs.writeFileSync(path.join(distDir, 'sitemap.xml'), sitemapXml, 'utf-8');

  // Generate canonical robots.txt in dist
  const robotsTxt = generateRobotsTxt(baseUrl);
  fs.writeFileSync(path.join(distDir, 'robots.txt'), robotsTxt, 'utf-8');

  console.log(`[Prerender] Successfully generated ${generatedCount} route pages, dist/sitemap.xml, and dist/robots.txt.`);
}

runPrerender().catch((err) => {
  console.error('[Prerender] Fatal build error:', err);
  process.exit(1);
});
