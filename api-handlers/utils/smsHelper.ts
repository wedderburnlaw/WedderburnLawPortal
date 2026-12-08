import { sendApplePushNotification } from './appleHelper.js';

export interface SmsSendResult {
  success: boolean;
  error?: string;
  formattedPhone?: string;
  statusCode?: number;
  routedVia?: string;
}

export async function sendSmsWithDetails(phone: string, message: string): Promise<SmsSendResult> {
  if (!phone || !message) {
    console.error("sendSmsMessage: Missing phone or message");
    return { success: false, error: "Missing phone number or message" };
  }

  // Strictly strip all non-digit characters
  const clean = String(phone).replace(/\D/g, '');
  if (!clean || clean.length < 7) {
    console.error("sendSmsMessage: Invalid phone number:", phone);
    return { success: false, error: `Invalid phone number format: "${phone}"` };
  }
  const formattedPhone = clean.length === 10 ? `+1${clean}` : `+${clean}`;

  // Check notification settings for dynamic routing
  let provider = 'android';
  let gatewayUrl = process.env.SMS_GATEWAY_URL || 'https://api.sms-gate.app/3rdparty/v1/message';
  let gatewayUser = process.env.SMS_GATEWAY_USER;
  let gatewayPass = process.env.SMS_GATEWAY_PASS;

  try {
    const { getAdminDb } = await import('./firebaseAdmin.js');
    const db = getAdminDb();
    if (db) {
      const snap = await db.collection('settings').doc('notifications').get();
      if (snap.exists) {
        const data = snap.data();
        if (data?.mobileGatewayProvider) provider = data.mobileGatewayProvider;
        if (data?.smsGatewayUser) gatewayUser = data.smsGatewayUser;
        if (data?.smsGatewayPass) gatewayPass = data.smsGatewayPass;
        if (data?.smsGatewayUrl) gatewayUrl = data.smsGatewayUrl;
      }
    }
  } catch (e) {
    // fallback to env
  }

  // If Apple-only gateway route
  if (provider === 'apple') {
    const appleRes = await sendApplePushNotification({
      phone: formattedPhone,
      message,
      title: 'Automated SMS / Dispatch'
    });
    return {
      success: appleRes.success,
      error: appleRes.error,
      formattedPhone,
      routedVia: 'apple'
    };
  }

  // If dual gateway route: send to Apple in background
  if (provider === 'both') {
    sendApplePushNotification({
      phone: formattedPhone,
      message,
      title: 'Automated SMS / Dispatch'
    }).catch(err => console.error('Apple dispatch error in dual mode:', err));
  }

  if (provider === 'none') {
    return {
      success: true,
      formattedPhone,
      routedVia: 'pwa_only',
      error: 'Simulated: Mobile gateway provider set to none'
    };
  }

  if (!gatewayUser || !gatewayPass) {
    console.warn(`[SMS SIMULATION] Gateway credentials not configured. Message to ${phone}: "${message}"`);
    return { success: true, error: "Simulated: Gateway credentials not configured in environment or settings", formattedPhone, routedVia: 'simulated' };
  }

  const credentials = Buffer.from(`${gatewayUser}:${gatewayPass}`).toString('base64');

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 12000);

    const response = await fetch(gatewayUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Basic ${credentials}`
      },
      body: JSON.stringify({
        message: message,
        phoneNumbers: [formattedPhone]
      }),
      signal: controller.signal
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      const errorText = await response.text();
      const errorMsg = `SMS Gateway returned HTTP ${response.status}: ${errorText || response.statusText}`;
      console.error(errorMsg);
      return { success: false, error: errorMsg, statusCode: response.status, formattedPhone, routedVia: 'android' };
    }
    
    return { success: true, formattedPhone, statusCode: response.status, routedVia: 'android' };
  } catch (error: any) {
    const isTimeout = error.name === 'AbortError';
    const errorMsg = isTimeout 
      ? 'SMS Gateway request timed out after 12 seconds. Phone may be sleeping or offline.' 
      : (error.message || 'Unknown network error');
    console.error("Failed to send SMS via helper:", errorMsg);
    return { success: false, error: errorMsg, formattedPhone, routedVia: 'android' };
  }
}

export async function sendSmsMessage(phone: string, message: string): Promise<boolean> {
  const result = await sendSmsWithDetails(phone, message);
  return result.success;
}
