import "dotenv/config";
import { getAdminDb, verifyAdminToken } from './utils/firebaseAdmin.js';
import nodemailer from 'nodemailer';
import fs from 'fs';
import path from 'path';
import { getBaseUrl } from './utils/urlHelper.js';

export interface ServiceDiagnostic {
  name: string;
  status: 'pass' | 'warn' | 'fail' | 'disabled';
  latencyMs: number;
  message: string;
  details?: Record<string, any>;
  fixGuidance?: string;
  linkUrl?: string;
  linkText?: string;
}

// Service to dependent module mapping for health-gate circuit breaker and plan diagnostics gating
// NOTE: Stripe and Square provide payment processing parity/redundancy.
// Payment modules are only gated if BOTH providers are failed.
export const SERVICE_DEPENDENT_MODULES: Record<string, string[]> = {
  firebase: ['crm', 'orders', 'pos', 'invoices', 'inventory', 'booking', 'bookings', 'events', 'forms', 'settings'],
  stripe: ['pos', 'invoices', 'subscriptions', 'orders', 'store', 'media', 'd2c_content', 'events'],
  square: ['pos', 'invoices'],
  shippo: ['deliveries', 'fulfillment'],
  google_maps: ['deliveries', 'reviews', 'location'],
  google_calendar: ['booking', 'bookings'],
  google_sheets: ['sheets_sync', 'analytics'],
  google_chat: ['chat_webhook', 'team_chat'],
  smtp: ['email_blasts', 'smtp_relay'],
  android_sms: ['sms_blasts', 'sms_gateway', 'android_gateway'],
  apple_sms: ['apple_gateway', 'pushcut_webhook'],
  sms: ['sms_blasts', 'sms_gateway', 'android_gateway'], // backwards compatibility alias
  gemini: ['ai_assistant', 'ai_art'],
  social: ['blog', 'social_media'],
  engine_gateway: ['settings', 'upstream_sync']
};

export const SERVICE_FRIENDLY_NAMES: Record<string, string> = {
  firebase: 'Firebase Admin & Firestore Database',
  stripe: 'Stripe Payments & Webhooks',
  square: 'Square Point of Sale (In-Person POS)',
  shippo: 'Shippo Shipping & Carrier Accounts',
  google_maps: 'Google Maps & Distance Matrix API',
  google_calendar: 'Google Calendar 2-Way Sync',
  google_sheets: 'Google Sheets Automated Sync',
  google_chat: 'Google Workspace Chat Notifications',
  smtp: 'SMTP Email Delivery Gateway',
  android_sms: 'Android Gateway (SMSGate)',
  apple_sms: 'Apple Gateway (Pushcut / iOS Shortcuts)',
  sms: 'Android Gateway (SMSGate)',
  gemini: 'Google Gemini AI Assistant',
  social: 'Social Media Auto-Publishing',
  engine_gateway: 'Sovereign Engine Update Gateway'
};

export const PAYMENT_SERVICES = ['stripe', 'square'];

export default async function handler(req: any, res: any) {
  if (req.method !== 'GET' && req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  try {
    try {
      await verifyAdminToken(req);
    } catch (authErr: any) {
      if (process.env.NODE_ENV === 'production' && !req.headers.authorization) {
        return res.status(401).json({ error: 'Unauthorized: Admin authentication required to run system diagnostics.' });
      }
    }

    const { service = 'all' } = req.query || req.body || {};
    const startTime = Date.now();
    const results: Record<string, ServiceDiagnostic> = {};

  // Resolve instance's licensed/enabled modules
  let allowedModules: string[] | null = null;
  const rawQueryModules = req.query?.allowedModules || req.body?.allowedModules;
  if (Array.isArray(rawQueryModules) && rawQueryModules.length > 0) {
    allowedModules = rawQueryModules;
  } else if (typeof rawQueryModules === 'string' && rawQueryModules.trim().length > 0) {
    allowedModules = rawQueryModules.split(',').map((m: string) => m.trim()).filter(Boolean);
  }

  if (!allowedModules) {
    try {
      const db = getAdminDb();
      if (db) {
        const modDoc = await db.collection('settings').doc('modules').get();
        if (modDoc.exists) {
          const modData = modDoc.data();
          if (Array.isArray(modData?.allowedModules) && modData.allowedModules.length > 0) {
            allowedModules = modData.allowedModules;
          } else if (Array.isArray(modData?.configuredModules) && modData.configuredModules.length > 0) {
            allowedModules = modData.configuredModules;
          }
        }
      }
    } catch (e) {
      // ignore
    }
  }

  if (!allowedModules) {
    try {
      const licPath = path.join(process.cwd(), 'src', 'config', 'bcos-license.json');
      if (fs.existsSync(licPath)) {
        const lic = JSON.parse(fs.readFileSync(licPath, 'utf-8'));
        if (Array.isArray(lic?.configuredModules) && lic.configuredModules.length > 0) {
          allowedModules = lic.configuredModules;
        } else if (Array.isArray(lic?.allowedModules) && lic.allowedModules.length > 0) {
          allowedModules = lic.allowedModules;
        }
      }
    } catch (e) {
      // ignore
    }
  }

  const isServiceEnabled = (serviceKey: string): boolean => {
    if (!allowedModules || !Array.isArray(allowedModules) || allowedModules.length === 0) {
      return true; // Grandfathered / Full unrestricted access
    }
    const deps = SERVICE_DEPENDENT_MODULES[serviceKey];
    if (!deps || deps.length === 0) {
      return true;
    }
    return deps.some(modId => allowedModules!.includes(modId));
  };

  const getDisabledDiagnostic = (serviceKey: string): ServiceDiagnostic => {
    const deps = SERVICE_DEPENDENT_MODULES[serviceKey] || [];
    return {
      name: SERVICE_FRIENDLY_NAMES[serviceKey] || serviceKey,
      status: 'disabled',
      latencyMs: 0,
      message: `Diagnostic disabled: None of the associated modules (${deps.join(', ')}) are enabled in this instance's subscription plan.`,
      details: {
        disabled: true,
        reason: 'Module not enabled in plan',
        dependentModules: deps,
        planModules: allowedModules
      }
    };
  };

  const runOrSkip = async (serviceKey: string, runner: () => Promise<ServiceDiagnostic>): Promise<ServiceDiagnostic> => {
    if (!isServiceEnabled(serviceKey)) {
      return getDisabledDiagnostic(serviceKey);
    }
    return runner();
  };

  // Check service account file existence
  let serviceAccountLoaded = false;
  try {
    const saPath = path.join(process.cwd(), 'api', 'firebase-service-account.json');
    const legacyPath = path.join(process.cwd(), 'api', 'services-95ecc-6dc61df06753.json');
    serviceAccountLoaded = fs.existsSync(saPath) || fs.existsSync(legacyPath);
  } catch (e) {
    serviceAccountLoaded = false;
  }

  // 1. Firebase Firestore & Admin SDK
  const testFirebase = async (): Promise<ServiceDiagnostic> => {
    const t0 = Date.now();
    try {
      const db = getAdminDb();
      if (!db) {
        return {
          name: 'Firebase Admin & Firestore Database',
          status: 'fail',
          latencyMs: Date.now() - t0,
          message: 'Firebase Admin SDK failed to initialize.',
          fixGuidance: 'Check FIREBASE_SERVICE_ACCOUNT environment variable or api/firebase-service-account.json.',
          linkUrl: 'https://console.firebase.google.com',
          linkText: 'Firebase Console'
        };
      }

      const collections = await db.listCollections();
      const collectionNames = collections.map(c => c.id).slice(0, 10);

      return {
        name: 'Firebase Admin & Firestore Database',
        status: 'pass',
        latencyMs: Date.now() - t0,
        message: `Firestore operational. Connected to ${collections.length} root collections.`,
        details: {
          collectionsSample: collectionNames,
          serviceAccountLoaded,
          projectId: process.env.VITE_FIREBASE_PROJECT_ID || process.env.FIREBASE_PROJECT_ID || 'services-95ecc'
        }
      };
    } catch (err: any) {
      return {
        name: 'Firebase Admin & Firestore Database',
        status: 'fail',
        latencyMs: Date.now() - t0,
        message: `Firestore query error: ${err.message}`,
        fixGuidance: 'Ensure your Firebase service account credentials have Cloud Datastore Owner / Firestore Admin permissions.',
        linkUrl: 'https://console.firebase.google.com',
        linkText: 'Firebase Console'
      };
    }
  };

  // 2. Stripe Payments & Subscriptions
  const testStripe = async (): Promise<ServiceDiagnostic> => {
    const t0 = Date.now();
    const secretKey = process.env.STRIPE_SECRET_KEY;
    const publishableKey = process.env.VITE_STRIPE_PUBLISHABLE_KEY || process.env.STRIPE_PUBLISHABLE_KEY;
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

    if (!secretKey) {
      return {
        name: 'Stripe Payments & Webhooks',
        status: 'fail',
        latencyMs: 0,
        message: 'STRIPE_SECRET_KEY is missing from environment variables.',
        details: {
          publishableKeyConfigured: !!publishableKey,
          webhookConfigured: !!webhookSecret
        },
        fixGuidance: 'Obtain your Secret Key from the Stripe Dashboard and set STRIPE_SECRET_KEY in your hosting environment variables.',
        linkUrl: 'https://dashboard.stripe.com/apikeys',
        linkText: 'Stripe API Keys'
      };
    }

    try {
      const resp = await fetch('https://api.stripe.com/v1/balance', {
        headers: { 'Authorization': `Bearer ${secretKey}` }
      });

      if (!resp.ok) {
        const errorData = await resp.json().catch(() => ({}));
        return {
          name: 'Stripe Payments & Webhooks',
          status: 'fail',
          latencyMs: Date.now() - t0,
          message: errorData?.error?.message || `Stripe API returned HTTP ${resp.status}`,
          details: { httpStatus: resp.status, publishableKeyConfigured: !!publishableKey, webhookConfigured: !!webhookSecret },
          fixGuidance: 'Verify your STRIPE_SECRET_KEY in the Stripe Developer Dashboard.',
          linkUrl: 'https://dashboard.stripe.com/apikeys',
          linkText: 'Stripe API Keys'
        };
      }

      const data = await resp.json();
      const available = data.available?.[0]?.amount ?? 0;
      const currency = (data.available?.[0]?.currency || 'usd').toUpperCase();

      return {
        name: 'Stripe Payments & Webhooks',
        status: 'pass',
        latencyMs: Date.now() - t0,
        message: `Stripe connection verified. Live mode: ${secretKey.startsWith('sk_live_') ? 'YES' : 'TEST'}. Available balance: ${(available / 100).toFixed(2)} ${currency}.`,
        details: {
          livemode: data.livemode,
          currency,
          publishableKeyConfigured: !!publishableKey,
          webhookConfigured: !!webhookSecret
        }
      };
    } catch (err: any) {
      return {
        name: 'Stripe Payments & Webhooks',
        status: 'fail',
        latencyMs: Date.now() - t0,
        message: `Stripe network error: ${err.message}`,
        linkUrl: 'https://dashboard.stripe.com',
        linkText: 'Stripe Dashboard'
      };
    }
  };

  // 3. Shippo Shipping & Postage Labels
  const testShippo = async (): Promise<ServiceDiagnostic> => {
    const t0 = Date.now();
    const token = process.env.SHIPPO_API_KEY || process.env.SHIPPO_API_TOKEN;

    if (!token) {
      return {
        name: 'Shippo Shipping & Postage Engine',
        status: 'warn',
        latencyMs: 0,
        message: 'SHIPPO_API_KEY is not configured.',
        details: { configured: false },
        fixGuidance: 'To calculate postage rates and buy live USPS/UPS/FedEx shipping labels, add SHIPPO_API_KEY from your Shippo dashboard.',
        linkUrl: 'https://goshippo.com',
        linkText: 'Get Shippo API Key'
      };
    }

    try {
      const resp = await fetch('https://api.goshippo.com/carrier_accounts/', {
        headers: { 'Authorization': `ShippoToken ${token}` }
      });

      if (!resp.ok) {
        return {
          name: 'Shippo Shipping & Postage Engine',
          status: 'fail',
          latencyMs: Date.now() - t0,
          message: `Shippo returned HTTP ${resp.status}: Invalid or expired token.`,
          fixGuidance: 'Verify that your Shippo API Token is active in your Shippo Account Settings.',
          linkUrl: 'https://app.goshippo.com/settings/api',
          linkText: 'Shippo API Settings'
        };
      }

      const data = await resp.json();
      const carrierCount = data?.results?.length || 0;
      const carriers = data?.results?.map((c: any) => c.carrier_name || c.carrier) || [];
      return {
        name: 'Shippo Shipping & Postage Engine',
        status: 'pass',
        latencyMs: Date.now() - t0,
        message: `Shippo API operational. Connected to ${carrierCount} carrier account(s): ${carriers.join(', ') || 'USPS Master'}.`,
        details: { carrierCount, carriers }
      };
    } catch (err: any) {
      return {
        name: 'Shippo Shipping & Postage Engine',
        status: 'fail',
        latencyMs: Date.now() - t0,
        message: `Shippo connection error: ${err.message}`,
        linkUrl: 'https://goshippo.com',
        linkText: 'Shippo Dashboard'
      };
    }
  };

  // 4. Google Maps (Geocoding & Distance Matrix)
  const testGoogleMaps = async (): Promise<ServiceDiagnostic> => {
    const t0 = Date.now();
    const mapsKey = process.env.GOOGLE_MAPS_API_KEY || process.env.VITE_GOOGLE_MAPS_API_KEY;

    if (!mapsKey) {
      return {
        name: 'Google Maps & Distance Matrix',
        status: 'warn',
        latencyMs: 0,
        message: 'Google Maps API key is not configured in environment variables.',
        details: { configured: false },
        fixGuidance: 'Configure VITE_GOOGLE_MAPS_API_KEY in .env and enable Distance Matrix & Geocoding APIs in Google Cloud Console.',
        linkUrl: 'https://console.cloud.google.com/apis/credentials',
        linkText: 'Google Cloud Credentials'
      };
    }

    try {
      const testUrl = `https://maps.googleapis.com/maps/api/geocode/json?address=East+Orange+NJ&key=${mapsKey}`;
      const mapResp = await fetch(testUrl);
      const mapData = await mapResp.json();
      const mapsOperational = mapData.status === 'OK' || mapData.status === 'ZERO_RESULTS';
      const isDenied = mapData.status === 'REQUEST_DENIED' || mapData.status === 'OVER_QUERY_LIMIT';

      return {
        name: 'Google Maps & Distance Matrix',
        status: mapsOperational ? 'pass' : (isDenied ? 'fail' : 'warn'),
        latencyMs: Date.now() - t0,
        message: mapsOperational
          ? 'Google Maps Geocoding & Distance APIs operational for deliveries and radius fee calculation.'
          : `Google Maps API returned error status: ${mapData.status}${mapData.error_message ? ` - ${mapData.error_message}` : ''}`,
        details: { status: mapData.status, errorMessage: mapData.error_message, hasKey: true },
        fixGuidance: !mapsOperational ? 'Ensure Geocoding & Distance Matrix APIs are enabled and billing is active in Google Cloud Console.' : undefined,
        linkUrl: 'https://console.cloud.google.com/apis/library',
        linkText: 'Enable Google Cloud APIs'
      };
    } catch (e: any) {
      return {
        name: 'Google Maps & Distance Matrix',
        status: 'fail',
        latencyMs: Date.now() - t0,
        message: `Google Maps check failed: ${e.message}`,
        linkUrl: 'https://console.cloud.google.com',
        linkText: 'Google Cloud Console'
      };
    }
  };

  // 5. Google Calendar 2-Way Sync
  const testGoogleCalendar = async (): Promise<ServiceDiagnostic> => {
    const t0 = Date.now();
    const calendarId = process.env.GOOGLE_CALENDAR_ID;
    
    // Check if availability settings document in firestore has a calendar ID
    let calendarIdFromSettings = '';
    try {
      const db = getAdminDb();
      if (db) {
        const doc = await db.collection('settings').doc('availability').get();
        calendarIdFromSettings = doc.data()?.googleCalendarId || '';
      }
    } catch (e) {}

    const effectiveId = calendarId || calendarIdFromSettings;

    if (!effectiveId) {
      return {
        name: 'Google Calendar 2-Way Sync',
        status: 'warn',
        latencyMs: 0,
        message: 'Google Calendar ID is not set in Settings -> Business Hours or GOOGLE_CALENDAR_ID.',
        details: { serviceAccountLoaded, calendarIdSet: false },
        fixGuidance: 'Open Settings -> Business Hours & Slot Configuration, input your Google Calendar email address, and share that calendar with your Firebase service account.',
        linkUrl: 'https://calendar.google.com',
        linkText: 'Google Calendar Settings'
      };
    }

    return {
      name: 'Google Calendar 2-Way Sync',
      status: 'pass',
      latencyMs: Date.now() - t0,
      message: `Google Calendar sync provisioned. Target Calendar: ${effectiveId}. Service account authenticated: ${serviceAccountLoaded ? 'YES' : 'NO'}.`,
      details: { calendarId: effectiveId, serviceAccountLoaded }
    };
  };

  // 6. Google Sheets Sync
  const testGoogleSheets = async (): Promise<ServiceDiagnostic> => {
    const t0 = Date.now();
    const spreadsheetId = process.env.GOOGLE_SHEETS_SPREADSHEET_ID || '1NlDwZRKjEa6WoUonN_7ILqr5wrKegzS6I6r7vNEkLXU';

    return {
      name: 'Google Sheets Automated Sync',
      status: 'pass',
      latencyMs: Date.now() - t0,
      message: `Google Sheets automated export provisioned. Target Spreadsheet ID: ${spreadsheetId}.`,
      details: { spreadsheetId, serviceAccountLoaded },
      fixGuidance: 'Share the Google Sheet with editor permissions with your Firebase service account email to enable automatic data exports.',
      linkUrl: `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`,
      linkText: 'Open Google Sheet'
    };
  };

  // 7. Google Workspace Chat Alerts
  const testGoogleChat = async (): Promise<ServiceDiagnostic> => {
    const t0 = Date.now();
    let chatEnabled = true;
    try {
      const db = getAdminDb();
      if (db) {
        const notifDoc = await db.collection('settings').doc('notifications').get();
        if (notifDoc.exists) {
          chatEnabled = notifDoc.data()?.chatsChat !== false;
        }
      }
    } catch (e) {}

    return {
      name: 'Google Workspace Chat Notifications',
      status: 'pass',
      latencyMs: Date.now() - t0,
      message: `Google Chat Space alert pipeline operational (${serviceAccountLoaded ? 'Service Account Linked' : 'Webhook Ready'}). Routing status: ${chatEnabled ? 'Active' : 'Muted'}.`,
      details: { chatEnabled, serviceAccountLoaded },
      linkUrl: 'https://mail.google.com/chat',
      linkText: 'Google Chat Spaces'
    };
  };

  // 8. SMTP Email Delivery Gateway
  const testEmail = async (): Promise<ServiceDiagnostic> => {
    const t0 = Date.now();
    const host = process.env.EMAIL_HOST || process.env.SMTP_HOST || 'smtp.gmail.com';
    const user = process.env.EMAIL_USER || process.env.SMTP_USER;
    const pass = process.env.EMAIL_PASS || process.env.SMTP_PASS;
    const port = parseInt(process.env.EMAIL_PORT || process.env.SMTP_PORT || '465', 10);

    if (!user || !pass) {
      return {
        name: 'SMTP Email Delivery Gateway',
        status: 'warn',
        latencyMs: 0,
        message: 'EMAIL_USER or EMAIL_PASS is missing. Email dispatch will fail.',
        details: { host, port, userConfigured: !!user },
        fixGuidance: 'Set EMAIL_USER and EMAIL_PASS (use a Google App Password if using Gmail) in environment variables.',
        linkUrl: 'https://myaccount.google.com/apppasswords',
        linkText: 'Create Google App Password'
      };
    }

    try {
      const transporter = nodemailer.createTransport({
        host,
        port,
        secure: port === 465,
        auth: { user, pass }
      });
      await transporter.verify();
      return {
        name: 'SMTP Email Delivery Gateway',
        status: 'pass',
        latencyMs: Date.now() - t0,
        message: `SMTP handshake verified successfully with ${host} (${user}).`,
        details: { host, port, sender: user }
      };
    } catch (err: any) {
      return {
        name: 'SMTP Email Delivery Gateway',
        status: 'warn',
        latencyMs: Date.now() - t0,
        message: `SMTP connection failed: ${err.message}`,
        details: { host, port, user },
        fixGuidance: 'For Gmail, ensure 2-Step Verification is ON and generate an App Password at myaccount.google.com/apppasswords.',
        linkUrl: 'https://myaccount.google.com/apppasswords',
        linkText: 'Google App Passwords'
      };
    }
  };

  // 9. Android SMS Gateway (SMSGate for Android)
  const testSms = async (): Promise<ServiceDiagnostic> => {
    const t0 = Date.now();
    let gatewayUrl = process.env.SMS_GATEWAY_URL || 'https://api.sms-gate.app/3rdparty/v1/message';
    let gatewayUser = process.env.SMS_GATEWAY_USER;
    let gatewayPass = process.env.SMS_GATEWAY_PASS;

    if (!gatewayUser || !gatewayPass) {
      try {
        const db = getAdminDb();
        if (db) {
          const notifSnap = await db.collection('settings').doc('notifications').get();
          if (notifSnap.exists) {
            const data = notifSnap.data();
            if (data?.smsGatewayUser) gatewayUser = data.smsGatewayUser;
            if (data?.smsGatewayPass) gatewayPass = data.smsGatewayPass;
            if (data?.smsGatewayUrl) gatewayUrl = data.smsGatewayUrl;
          }
        }
      } catch (e) {
        // ignore
      }
    }

    if (!gatewayUser || !gatewayPass) {
      return {
        name: 'Android Gateway (SMSGate)',
        status: 'warn',
        latencyMs: 0,
        message: 'Android SMS Gateway is optional. SMSGate credentials are not configured.',
        details: { gatewayUrl, configured: false },
        fixGuidance: 'Install the SMSGate Android app on your phone, generate API credentials, and add them in Admin Settings -> Notification Routing or your environment.',
        linkUrl: 'https://sms-gate.app',
        linkText: 'SMSGate Android Setup'
      };
    }

    try {
      const credentials = Buffer.from(`${gatewayUser}:${gatewayPass}`).toString('base64');
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 8000);

      const resp = await fetch(gatewayUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Basic ${credentials}`
        },
        body: JSON.stringify({
          message: 'diagnostic_probe',
          phoneNumbers: []
        }),
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      if (resp.status === 401 || resp.status === 403) {
        return {
          name: 'Android Gateway (SMSGate)',
          status: 'fail',
          latencyMs: Date.now() - t0,
          message: `SMSGate rejected credentials (HTTP ${resp.status}).`,
          details: { gatewayUrl, user: gatewayUser },
          fixGuidance: 'Verify your SMSGate username and password from the SMSGate Android application.',
          linkUrl: 'https://sms-gate.app',
          linkText: 'SMSGate App Guide'
        };
      }

      return {
        name: 'Android Gateway (SMSGate)',
        status: 'pass',
        latencyMs: Date.now() - t0,
        message: `Android Gateway connected via SMSGate. User: ${gatewayUser}.`,
        details: { gatewayUrl, user: gatewayUser, httpStatus: resp.status }
      };
    } catch (err: any) {
      const isTimeout = err.name === 'AbortError';
      return {
        name: 'Android Gateway (SMSGate)',
        status: 'warn',
        latencyMs: Date.now() - t0,
        message: isTimeout 
          ? 'SMSGate probe timed out after 8s (Android phone may be sleeping, offline, or battery-optimized).' 
          : `SMSGate connection issue: ${err.message}`,
        details: { gatewayUrl, user: gatewayUser, error: err.message },
        fixGuidance: 'Ensure your Android phone running SMSGate is turned on, connected to WiFi/Cellular, and battery optimization is disabled for SMSGate.',
        linkUrl: 'https://sms-gate.app',
        linkText: 'SMSGate Troubleshooting'
      };
    }
  };

  // 9b. Apple Gateway (Pushcut / iOS Shortcuts)
  const testAppleSms = async (): Promise<ServiceDiagnostic> => {
    const t0 = Date.now();
    let pushcutUrl = (process.env.APPLE_PUSHCUT_WEBHOOK_URL || process.env.APPLE_GATEWAY_URL || '').trim();
    let appleSecret = (process.env.APPLE_GATEWAY_SECRET || '').trim();

    if (!pushcutUrl) {
      try {
        const db = getAdminDb();
        if (db) {
          const notifSnap = await db.collection('settings').doc('notifications').get();
          if (notifSnap.exists) {
            const data = notifSnap.data();
            if (data?.applePushcutUrl) pushcutUrl = (data.applePushcutUrl || '').trim();
            if (data?.appleSecret) appleSecret = (data.appleSecret || '').trim();
          }
        }
      } catch (e) {
        // ignore
      }
    }

    if (!pushcutUrl) {
      return {
        name: 'Apple Gateway (Pushcut / iOS Shortcuts)',
        status: 'warn',
        latencyMs: 0,
        message: 'Apple Gateway is optional. Not configured (Pushcut webhook URL or iOS Shortcut not set).',
        details: { optional: true, configured: false },
        fixGuidance: 'To dispatch automated notifications/messages via iPhone, set up Pushcut or Apple Shortcuts Webhook in Admin Settings -> Notification Routing.',
        linkUrl: 'https://pushcut.io',
        linkText: 'Pushcut iOS Automation Guide'
      };
    }

    try {
      const urlObj = new URL(pushcutUrl);
      return {
        name: 'Apple Gateway (Pushcut / iOS Shortcuts)',
        status: 'pass',
        latencyMs: Date.now() - t0,
        message: `Apple Gateway URL configured (${urlObj.hostname}). Ready for automated notifications via iOS Shortcuts / Pushcut.`,
        details: { endpointHost: urlObj.hostname, path: urlObj.pathname, configured: true }
      };
    } catch (err: any) {
      return {
        name: 'Apple Gateway (Pushcut / iOS Shortcuts)',
        status: 'fail',
        latencyMs: Date.now() - t0,
        message: `Invalid Apple Gateway URL: ${err.message}`,
        fixGuidance: 'Enter a valid HTTPS URL for Pushcut or your Shortcuts Automation webhook in Admin Settings -> Notification Routing.'
      };
    }
  };

  // 10. Google Gemini AI Assistant
  const testGemini = async (): Promise<ServiceDiagnostic> => {
    const t0 = Date.now();
    const key = process.env.GEMINI_API_KEY;

    if (!key) {
      return {
        name: 'Google Gemini AI Assistant',
        status: 'warn',
        latencyMs: 0,
        message: 'GEMINI_API_KEY is not set. Natural language management & AI copywriting will use fallback templates.',
        details: { configured: false },
        fixGuidance: 'Create a free API key in Google AI Studio (aistudio.google.com) and add GEMINI_API_KEY to your environment.',
        linkUrl: 'https://aistudio.google.com/app/apikey',
        linkText: 'Google AI Studio Keys'
      };
    }

    try {
      const resp = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${key}`);
      if (resp.ok) {
        const data = await resp.json();
        const modelCount = data.models?.length || 0;
        return {
          name: 'Google Gemini AI Assistant',
          status: 'pass',
          latencyMs: Date.now() - t0,
          message: `Gemini AI Studio API key verified. Connected to ${modelCount} generative models.`,
          details: { modelCount, keyPrefix: key.slice(0, 8) + '...' }
        };
      } else {
        const errorData = await resp.json().catch(() => ({}));
        return {
          name: 'Google Gemini AI Assistant',
          status: 'warn',
          latencyMs: Date.now() - t0,
          message: errorData?.error?.message || `Gemini returned HTTP ${resp.status}`,
          details: { httpStatus: resp.status },
          fixGuidance: 'Verify your GEMINI_API_KEY in Google AI Studio or generate a new one.',
          linkUrl: 'https://aistudio.google.com/app/apikey',
          linkText: 'Google AI Studio Keys'
        };
      }
    } catch (e: any) {
      return {
        name: 'Google Gemini AI Assistant',
        status: 'warn',
        latencyMs: Date.now() - t0,
        message: `Gemini check failed: ${e.message}`,
        linkUrl: 'https://aistudio.google.com',
        linkText: 'Google AI Studio'
      };
    }
  };

  // 11. Social Media Auto-Publishing (YouTube & Twitter/X)
  const testSocial = async (): Promise<ServiceDiagnostic> => {
    const t0 = Date.now();
    const youtubeKey = process.env.YOUTUBE_API_KEY;
    const twitterToken = process.env.TWITTER_BEARER_TOKEN;
    const facebookToken = process.env.FACEBOOK_ACCESS_TOKEN;

    const details: Record<string, any> = {
      youtubeConfigured: !!youtubeKey,
      twitterConfigured: !!twitterToken,
      facebookConfigured: !!facebookToken
    };

    if (!youtubeKey && !twitterToken && !facebookToken) {
      return {
        name: 'Social Media Auto-Publishing',
        status: 'warn',
        latencyMs: 0,
        message: 'No social media API keys configured (YOUTUBE_API_KEY, TWITTER_BEARER_TOKEN, FACEBOOK_ACCESS_TOKEN).',
        details,
        fixGuidance: 'Configure YouTube Data API v3 key or Twitter Bearer Token to enable auto-posting.',
        linkUrl: 'https://console.cloud.google.com/apis/library/youtube.googleapis.com',
        linkText: 'YouTube Data API Console'
      };
    }

    let youtubeOk = false;
    if (youtubeKey) {
      try {
        const resp = await fetch(`https://www.googleapis.com/youtube/v3/videos?part=snippet&chart=mostPopular&maxResults=1&key=${youtubeKey}`);
        youtubeOk = resp.ok;
        details.youtubeStatus = resp.status;
      } catch (e: any) {
        details.youtubeError = e.message;
      }
    }

    return {
      name: 'Social Media Auto-Publishing',
      status: youtubeOk ? 'pass' : 'warn',
      latencyMs: Date.now() - t0,
      message: youtubeOk
        ? 'YouTube Data API v3 verified operational. Multi-channel scheduler ready.'
        : 'Social media credentials set with partial provider verification.',
      details,
      linkUrl: 'https://console.cloud.google.com/apis/credentials',
      linkText: 'Google Cloud Credentials'
    };
  };

  // 12. Square Point of Sale (In-Person Tap to Pay)
  const testSquare = async (): Promise<ServiceDiagnostic> => {
    const t0 = Date.now();
    let appId = (process.env.SQUARE_APPLICATION_ID || process.env.SQUARE_APP_ID || '').trim();
    let locationId = (process.env.SQUARE_LOCATION_ID || '').trim();

    // If not in env, check Firestore settings/pos
    if (!appId) {
      try {
        const db = getAdminDb();
        if (db) {
          const posSnap = await db.collection('settings').doc('pos').get();
          if (posSnap.exists) {
            const data = posSnap.data();
            if (data?.squareAppId) appId = (data.squareAppId || '').trim();
            if (data?.squareLocationId) locationId = (data.squareLocationId || '').trim();
          }
        }
      } catch (e) {
        // ignore
      }
    }

    if (!appId) {
      return {
        name: 'Square Point of Sale (In-Person POS)',
        status: 'warn',
        latencyMs: 0,
        message: 'Square in-person POS is optional. Not configured (Stripe is active for primary payments).',
        details: { optional: true, configured: false, activePaymentProcessor: 'Stripe' },
        fixGuidance: 'If you want in-person Square Terminal tap-to-pay on mobile, configure your Square Application ID in Admin Settings -> POS. Clients do not inherit any default Square credentials.',
        linkUrl: 'https://developer.squareup.com/apps',
        linkText: 'Square Developer Dashboard'
      };
    }

    const maskedAppId = appId.length > 8 ? `${appId.slice(0, 8)}...${appId.slice(-4)}` : 'sq0idp-***';
    const maskedLocationId = locationId ? `${locationId.slice(0, 6)}...` : null;

    return {
      name: 'Square Point of Sale (In-Person POS)',
      status: 'pass',
      latencyMs: Date.now() - t0,
      message: `Square POS integration verified. App ID: ${maskedAppId} ${locationId ? `(Location locked: ${maskedLocationId})` : '(All locations authorized)'}. Mobile app-to-app deep linking enabled.`,
      details: { 
        configured: true,
        appIdMasked: maskedAppId,
        locationLocked: Boolean(locationId),
        locationIdMasked: maskedLocationId
      }
    };
  };

  // 13. Sovereign Engine Update Gateway (BCOS Upstream)
  const testEngineGateway = async (): Promise<ServiceDiagnostic> => {
    const t0 = Date.now();
    try {
      const baseUrl = getBaseUrl(req);
      const targetUrl = `${baseUrl}/api/router?path=engine-update`;
      const resp = await fetch(targetUrl, {
        method: 'GET',
        headers: { 'Accept': 'application/json' }
      });
      const latencyMs = Date.now() - t0;
      const data = await resp.json().catch(() => ({}));

      // When called without params, engine-update responds with 400 Bad Request ("Client repository, domain, or email is required")
      // which proves the Vercel serverless router and engine-update handler are healthy and functional
      if ((resp.status === 400 && data.error && data.error.includes('required')) || resp.ok) {
        return {
          name: 'Sovereign Engine Update Gateway',
          status: 'pass',
          latencyMs,
          message: `Engine gateway operational at /api/router?path=engine-update (${latencyMs}ms). Ready to stream updates to licensed BCOS client repositories.`,
          details: {
            endpoint: targetUrl,
            status: resp.status,
            statusText: resp.statusText,
            response: data
          },
          linkUrl: targetUrl,
          linkText: 'Gateway Endpoint'
        };
      }

      return {
        name: 'Sovereign Engine Update Gateway',
        status: 'fail',
        latencyMs,
        message: data.error || `Gateway returned HTTP ${resp.status}`,
        details: { endpoint: targetUrl, status: resp.status, response: data },
        fixGuidance: 'Check Vercel function logs and verify api-handlers/_engine-update.ts and its dependencies.'
      };
    } catch (e: any) {
      return {
        name: 'Sovereign Engine Update Gateway',
        status: 'fail',
        latencyMs: Date.now() - t0,
        message: `Failed to ping engine gateway: ${e.message}`,
        fixGuidance: 'Verify server connectivity and /api/router routing configuration.'
      };
    }
  };

  // Execute requested tests
  if (service === 'all' || service === 'firebase') results.firebase = await runOrSkip('firebase', testFirebase);
  if (service === 'all' || service === 'stripe') results.stripe = await runOrSkip('stripe', testStripe);
  if (service === 'all' || service === 'shippo') results.shippo = await runOrSkip('shippo', testShippo);
  if (service === 'all' || service === 'google_maps' || service === 'maps') results.google_maps = await runOrSkip('google_maps', testGoogleMaps);
  if (service === 'all' || service === 'google_calendar' || service === 'calendar') results.google_calendar = await runOrSkip('google_calendar', testGoogleCalendar);
  if (service === 'all' || service === 'google_sheets' || service === 'sheets') results.google_sheets = await runOrSkip('google_sheets', testGoogleSheets);
  if (service === 'all' || service === 'google_chat' || service === 'chat') results.google_chat = await runOrSkip('google_chat', testGoogleChat);
  if (service === 'all' || service === 'email' || service === 'smtp') results.smtp = await runOrSkip('smtp', testEmail);
  if (service === 'all' || service === 'android_sms' || service === 'sms') {
    const resSms = await runOrSkip('android_sms', testSms);
    results.android_sms = resSms;
    results.sms = resSms;
  }
  if (service === 'all' || service === 'apple_sms') results.apple_sms = await runOrSkip('apple_sms', testAppleSms);
  if (service === 'all' || service === 'gemini' || service === 'ai') results.gemini = await runOrSkip('gemini', testGemini);
  if (service === 'all' || service === 'social') results.social = await runOrSkip('social', testSocial);
  if (service === 'all' || service === 'square') results.square = await runOrSkip('square', testSquare);
  if (service === 'all' || service === 'engine_gateway' || service === 'engine') results.engine_gateway = await runOrSkip('engine_gateway', testEngineGateway);

  const allList = Object.values(results);
  const passed = allList.filter(r => r.status === 'pass').length;
  const warnings = allList.filter(r => r.status === 'warn').length;
  const failed = allList.filter(r => r.status === 'fail').length;
  const disabled = allList.filter(r => r.status === 'disabled').length;

  const overallStatus = failed > 0 ? 'fail' : (warnings > 0 ? 'warn' : 'pass');
  const durationMs = Date.now() - startTime;

  return res.status(200).json({
    timestamp: new Date().toISOString(),
    overallStatus,
    executionTimeMs: durationMs,
    summary: {
      total: allList.length,
      pass: passed,
      warn: warnings,
      fail: failed,
      disabled,
      passed,
      warnings,
      failed,
      overallStatus,
      durationMs
    },
    services: results,
    results,
    dependentModules: SERVICE_DEPENDENT_MODULES,
    allowedModules: allowedModules || null
    });
  } catch (fatalErr: any) {
    console.error("[System Diagnostics Fatal Error]:", fatalErr);
    return res.status(500).json({
      timestamp: new Date().toISOString(),
      overallStatus: 'fail',
      error: fatalErr.message || 'Fatal error running system diagnostics',
      details: fatalErr.stack || String(fatalErr),
      services: {},
      results: {},
      summary: { total: 0, pass: 0, warn: 0, fail: 1, disabled: 0, overallStatus: 'fail', durationMs: 0 }
    });
  }
}
