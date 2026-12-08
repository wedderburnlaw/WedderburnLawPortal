import { siteConfig } from '../../src/siteConfig.js';

/**
 * Dynamically resolves the base URL for the running application.
 * Prioritizes active request origin/headers, then environment variables, then siteConfig.
 * Never falls back to a hardcoded external domain.
 */
export function getBaseUrl(req?: any): string {
  // 1. Check browser origin header from active request
  if (req?.headers?.origin) {
    return req.headers.origin;
  }
  // 2. Check host header (works with Vercel or Express behind reverse proxy)
  if (req?.headers?.host) {
    const proto = req.headers['x-forwarded-proto'] || (req.headers.host.includes('localhost') ? 'http' : 'https');
    return `${proto}://${req.headers.host}`;
  }
  // 3. Check environment variables
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, '');
  if (process.env.VITE_APP_URL) return process.env.VITE_APP_URL.replace(/\/$/, '');
  if (process.env.SITE_URL) return process.env.SITE_URL.replace(/\/$/, '');
  if (process.env.BUSINESS_WEBSITE) return process.env.BUSINESS_WEBSITE.replace(/\/$/, '');

  // 4. Check dynamic siteConfig
  if (siteConfig?.domain && siteConfig.domain !== 'yourdomain.com') {
    const clean = siteConfig.domain.replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/.*$/, '');
    return `https://${clean}`;
  }
  if (siteConfig?.websiteUrl && !siteConfig.websiteUrl.includes('yourdomain.com')) {
    return siteConfig.websiteUrl.replace(/\/$/, '');
  }

  // 5. Safe local fallback
  return 'http://localhost:5173';
}

/**
 * Returns dynamic business contact and identity information,
 * prioritizing database settings, environment variables, and siteConfig.
 */
export function getBusinessDefaults() {
  const sc: any = siteConfig || {};
  return {
    name: process.env.BUSINESS_NAME || process.env.VITE_COMPANY_NAME || process.env.SITE_NAME || sc.name || 'Business Core OS',
    shortName: process.env.BUSINESS_SHORT_NAME || process.env.SITE_NAME || sc.name || 'Business',
    legalName: process.env.BUSINESS_LEGAL_NAME || sc.legalName || 'Your Business LLC',
    phone: process.env.BUSINESS_PHONE || process.env.VITE_COMPANY_PHONE || sc.phoneFormatted || sc.phone || '(555) 000-0000',
    email: process.env.BUSINESS_EMAIL || process.env.VITE_CONTACT_EMAIL || process.env.EMAIL_USER || process.env.SMTP_USER || sc.email || 'contact@yourdomain.com',
    website: process.env.BUSINESS_WEBSITE || process.env.SITE_URL || sc.websiteUrl || 'https://yourdomain.com',
    address: process.env.BUSINESS_ADDRESS || sc.address?.full || '123 Innovation Way, New York, NY 10001',
  };
}
