import { getAdminDb } from './firebaseAdmin.js';
import { siteConfig } from '../../src/siteConfig.js';

export interface BackendBrandingAddress {
  street: string;
  city: string;
  state: string;
  zip: string;
  full: string;
  googleMapsUrl: string;
}

export interface BackendBranding {
  businessName: string;
  shortName: string;
  legalName: string;
  tagline: string;
  email: string;
  phone: string;
  phoneFormatted: string;
  isTextable: boolean;
  smsPhone: string;
  address: BackendBrandingAddress;
  originUrl: string;
  domain?: string;
}

/**
 * Loads dynamic business branding & address settings directly from Firebase Firestore (settings/branding & settings/tax).
 * Falls back gracefully to process.env and siteConfig defaults.
 */
export async function getBackendBranding(customDb?: any): Promise<BackendBranding> {
  const fallbackStreet = siteConfig.address?.street || process.env.VITE_ADDRESS_STREET || '123 Innovation Way';
  const fallbackCity = siteConfig.address?.city || process.env.VITE_ADDRESS_CITY || 'New York';
  const fallbackState = siteConfig.address?.state || process.env.VITE_ADDRESS_STATE || 'NY';
  const fallbackZip = siteConfig.address?.zip || process.env.VITE_ADDRESS_ZIP || '10001';
  const fallbackFull = siteConfig.address?.full || process.env.BUSINESS_ADDRESS || process.env.VITE_BUSINESS_ADDRESS || (fallbackStreet ? `${fallbackStreet}, ${fallbackCity}, ${fallbackState} ${fallbackZip}` : '123 Innovation Way, New York, NY 10001');
  const fallbackOrigin = process.env.VITE_APP_URL || process.env.APP_URL || (typeof siteConfig !== 'undefined' ? (siteConfig as any).websiteUrl : '') || 'http://localhost:5173';

  let businessName = process.env.BUSINESS_NAME || process.env.SITE_NAME || process.env.VITE_SITE_NAME || siteConfig.name || 'Business Core OS';
  let shortName = process.env.BUSINESS_SHORT_NAME || process.env.SITE_NAME || process.env.VITE_SITE_NAME || siteConfig.name || 'Business';
  let legalName = process.env.BUSINESS_LEGAL_NAME || process.env.VITE_LEGAL_NAME || siteConfig.legalName || siteConfig.name || 'Your Business LLC';
  let tagline = process.env.VITE_TAGLINE || siteConfig.tagline || '';
  let email = process.env.BUSINESS_EMAIL || process.env.VITE_CONTACT_EMAIL || process.env.EMAIL_USER || process.env.SMTP_USER || siteConfig.email || 'info@domain.com';
  let phone = process.env.BUSINESS_PHONE || process.env.VITE_PHONE || siteConfig.phone || '';
  let phoneFormatted = siteConfig.phoneFormatted || phone;
  let isTextable = true;
  let smsPhone = process.env.VITE_SMS_PHONE || '';
  let street = fallbackStreet;
  let city = fallbackCity;
  let state = fallbackState;
  let zip = fallbackZip;
  let fullAddress = fallbackFull;
  let originUrl = fallbackOrigin;

  try {
    let db = customDb;
    if (!db) {
      try {
        db = getAdminDb();
      } catch (adminErr) {
        // Admin db unavailable, continue with fallbacks
      }
    }

    if (db) {
      // 1. Fetch settings/branding
      const brandingSnap = await db.collection('settings').doc('branding').get();
      if (brandingSnap.exists) {
        const b = brandingSnap.data();
        if (b?.name) businessName = b.name;
        if (b?.shortName) shortName = b.shortName;
        if (b?.legalName) legalName = b.legalName;
        if (b?.tagline !== undefined) tagline = b.tagline;
        if (b?.email) email = b.email;
        if (b?.phone) phone = b.phone;
        if (b?.phoneDisplay || b?.phoneFormatted) phoneFormatted = b.phoneDisplay || b.phoneFormatted || b.phone;
        if (b?.isTextable !== undefined) isTextable = Boolean(b.isTextable);
        if (b?.smsPhone) smsPhone = b.smsPhone;
        if (b?.street || b?.address) street = b.street || b.address;
        if (b?.city) city = b.city;
        if (b?.state) state = b.state;
        if (b?.zip) zip = b.zip;
        const candidateFull = b?.fullAddress || b?.addressFull;
        if (candidateFull && candidateFull.trim() && candidateFull !== 'Main Location' && candidateFull !== 'Business Location' && candidateFull !== 'Business Headquarters') {
          fullAddress = candidateFull.trim();
        }
        if (b?.websiteUrl || b?.domain) originUrl = b.websiteUrl || `https://${b.domain}`;
      }

      // 2. Fallback to settings/tax for address if not populated in branding
      if (!street || street === fallbackStreet || fullAddress === fallbackFull) {
        const taxSnap = await db.collection('settings').doc('tax').get();
        if (taxSnap.exists) {
          const t = taxSnap.data();
          if (t?.address) street = t.address;
          if (t?.cityStateZip) {
            fullAddress = street ? `${street}, ${t.cityStateZip}` : t.cityStateZip;
          }
          if (!legalName && t?.legalName) legalName = t.legalName;
          if (!businessName && t?.businessName) businessName = t.businessName;
        }
      }
    }
  } catch (err) {
    console.warn('[getBackendBranding] Warning fetching Firestore settings:', err);
  }

  if (street && (!fullAddress || fullAddress === fallbackFull || fullAddress === 'Business Location' || fullAddress === 'Main Location')) {
    fullAddress = `${street}${city ? `, ${city}` : ''}${state ? `, ${state}` : ''}${zip ? ` ${zip}` : ''}`.trim();
  }

  if (!fullAddress || fullAddress === 'Business Location' || fullAddress === 'Main Location' || fullAddress === 'Business Headquarters') {
    fullAddress = fallbackFull;
  }

  const googleMapsUrl = fullAddress ? `https://maps.google.com/?q=${encodeURIComponent(fullAddress)}` : '';

  return {
    businessName,
    shortName,
    legalName,
    tagline,
    email,
    phone,
    phoneFormatted,
    isTextable,
    smsPhone,
    address: {
      street,
      city,
      state,
      zip,
      full: fullAddress,
      googleMapsUrl,
    },
    originUrl,
    domain: (process.env.VITE_SITE_DOMAIN || originUrl.replace(/^https?:\/\//, '').replace(/\/.*$/, '') || 'localhost:5173'),
  };
}
