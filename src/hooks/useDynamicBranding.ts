import React, { useState, useEffect, createContext, useContext } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '../utils/firebase';
import { siteConfig } from '../siteConfig';

export interface DynamicBrandingAddress {
  street: string;
  city: string;
  state: string;
  zip: string;
  full: string;
  googleMapsUrl: string;
  appleMapsUrl: string;
}

export interface DynamicBranding {
  name: string;
  companyName?: string;
  legalName: string;
  tagline: string;
  logo: string;
  logoUrl?: string;
  phone: string;
  phoneFormatted: string;
  phoneDisplay: string;
  isTextable: boolean;
  smsPhone: string;
  smsPhoneFormatted: string;
  email: string;
  domain: string;
  address: DynamicBrandingAddress;
}

const getEnv = (key: string): string => {
  if (typeof import.meta !== 'undefined' && (import.meta as any).env?.[key]) {
    return (import.meta as any).env[key];
  }
  if (typeof process !== 'undefined' && process.env?.[key]) {
    return process.env[key];
  }
  return '';
};

export function getStaticBranding(): DynamicBranding {
  const envName = getEnv('VITE_BUSINESS_NAME') || getEnv('VITE_SITE_NAME');
  const envLegal = getEnv('VITE_LEGAL_NAME') || getEnv('VITE_BUSINESS_LEGAL_NAME');
  const envTagline = getEnv('VITE_TAGLINE');
  const envLogo = getEnv('VITE_SITE_LOGO') || getEnv('VITE_LOGO_URL');
  const envPhone = getEnv('VITE_CONTACT_PHONE');
  const envPhoneDisplay = getEnv('VITE_CONTACT_PHONE_DISPLAY') || envPhone;
  const envIsTextable = getEnv('VITE_PHONE_IS_TEXTABLE');
  const envSmsPhone = getEnv('VITE_SMS_PHONE');
  const envEmail = getEnv('VITE_CONTACT_EMAIL');
  const envDomain = getEnv('VITE_SITE_DOMAIN');

  const street = siteConfig.address?.street || '123 Innovation Way';
  const city = siteConfig.address?.city || 'New York';
  const state = siteConfig.address?.state || 'NY';
  const zip = siteConfig.address?.zip || '10001';
  const full = siteConfig.address?.full || `${street}, ${city}, ${state} ${zip}`;
  const googleMapsUrl = siteConfig.address?.googleMapsUrl || `https://maps.google.com/?q=${encodeURIComponent(full)}`;
  const appleMapsUrl = siteConfig.address?.appleMapsUrl || `http://maps.apple.com/?q=${encodeURIComponent(full)}`;

  return {
    name: envName || siteConfig.name || 'Business Core OS',
    companyName: envName || siteConfig.name || 'Business Core OS',
    legalName: envLegal || siteConfig.legalName || siteConfig.name || 'Your Business LLC',
    tagline: envTagline || siteConfig.tagline || '',
    logo: envLogo || (siteConfig as any).logo || '',
    logoUrl: envLogo || (siteConfig as any).logo || '/images/logo.png',
    phone: envPhone || siteConfig.phone || '',
    phoneFormatted: siteConfig.phoneFormatted || siteConfig.phone || '',
    phoneDisplay: envPhoneDisplay || siteConfig.phoneDisplay || siteConfig.phoneFormatted || siteConfig.phone || '',
    isTextable: envIsTextable !== '' ? envIsTextable !== 'false' : ((siteConfig as any).isTextable !== false),
    smsPhone: envSmsPhone || (siteConfig as any).smsPhone || '',
    smsPhoneFormatted: (siteConfig as any).smsPhoneFormatted || envSmsPhone || '',
    email: envEmail || siteConfig.email || '',
    domain: envDomain || siteConfig.domain || '',
    address: {
      street,
      city,
      state,
      zip,
      full: (full && full !== 'Main Location' && full !== 'Business Location') ? full : `${street}, ${city}, ${state} ${zip}`,
      googleMapsUrl,
      appleMapsUrl,
    },
  };
}

function useInternalDynamicBrandingListener(): DynamicBranding {
  const [branding, setBranding] = useState<DynamicBranding>(getStaticBranding);

  useEffect(() => {
    // Real-time synchronization from Firestore settings/branding
    const unsub = onSnapshot(doc(db, 'settings', 'branding'), (snapshot) => {
      const fallback = getStaticBranding();
      if (snapshot.exists()) {
        const d = snapshot.data();
        const street = d.street || d.address || fallback.address.street;
        const city = d.city || fallback.address.city;
        const state = d.state || fallback.address.state;
        const zip = d.zip || fallback.address.zip;
        const rawFull = d.fullAddress || d.addressFull || (street ? `${street}, ${city}, ${state} ${zip}`.trim() : fallback.address.full);
        const full = (rawFull && rawFull.trim() && rawFull !== 'Main Location' && rawFull !== 'Business Location' && rawFull !== 'Business Headquarters')
          ? rawFull.trim()
          : (fallback.address.full || `${street}, ${city}, ${state} ${zip}`);
        const googleMapsUrl = d.googleMapsUrl || `https://maps.google.com/?q=${encodeURIComponent(full)}`;
        const appleMapsUrl = d.appleMapsUrl || `http://maps.apple.com/?q=${encodeURIComponent(full)}`;

        setBranding({
          name: d.name || fallback.name,
          legalName: d.legalName || d.name || fallback.legalName,
          tagline: d.tagline !== undefined ? d.tagline : fallback.tagline,
          logo: d.logo !== undefined ? d.logo : fallback.logo,
          phone: d.phone || fallback.phone,
          phoneFormatted: d.phoneFormatted || d.phone || fallback.phoneFormatted,
          phoneDisplay: d.phoneDisplay || d.phoneFormatted || d.phone || fallback.phoneDisplay,
          isTextable: d.isTextable !== undefined ? Boolean(d.isTextable) : fallback.isTextable,
          smsPhone: d.smsPhone !== undefined ? d.smsPhone : fallback.smsPhone,
          smsPhoneFormatted: d.smsPhoneFormatted !== undefined ? d.smsPhoneFormatted : fallback.smsPhoneFormatted,
          email: d.email || fallback.email,
          domain: d.domain || fallback.domain,
          address: {
            street,
            city,
            state,
            zip,
            full,
            googleMapsUrl,
            appleMapsUrl,
          },
        });
      } else {
        setBranding(fallback);
      }
    }, (err) => {
      console.warn('Real-time branding snapshot warning (using static fallback):', err);
    });

    return () => unsub();
  }, []);

  return branding;
}

const DynamicBrandingContext = createContext<DynamicBranding | null>(null);

export const DynamicBrandingProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const branding = useInternalDynamicBrandingListener();
  return React.createElement(DynamicBrandingContext.Provider, { value: branding }, children);
};

export function useDynamicBranding(): DynamicBranding {
  const context = useContext(DynamicBrandingContext);
  if (context) return context;
  // Fallback for components rendered outside the provider
  return useInternalDynamicBrandingListener();
}
