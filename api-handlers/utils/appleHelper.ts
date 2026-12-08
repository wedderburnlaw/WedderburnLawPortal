export interface AppleNotificationPayload {
  title?: string;
  text?: string;
  message?: string;
  phone?: string;
  url?: string;
  sound?: string;
  input?: Record<string, any>;
}

export async function sendApplePushNotification(payload: AppleNotificationPayload) {
  let webhookUrl = process.env.APPLE_PUSHCUT_WEBHOOK_URL || process.env.APPLE_GATEWAY_URL;
  let secret = process.env.APPLE_GATEWAY_SECRET;

  if (!webhookUrl) {
    try {
      const { getAdminDb } = await import('./firebaseAdmin.js');
      const db = getAdminDb();
      if (db) {
        const snap = await db.collection('settings').doc('notifications').get();
        if (snap.exists) {
          const data = snap.data();
          if (data?.applePushcutUrl) webhookUrl = data.applePushcutUrl;
          if (data?.appleSecret) secret = data.appleSecret;
        }
      }
    } catch (e) {
      // ignore
    }
  }

  if (!webhookUrl) {
    console.warn('[Apple Gateway] No Pushcut/Shortcuts webhook URL configured.');
    return { success: false, error: 'Apple Gateway webhook URL not configured' };
  }

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 12000);

    const headers: Record<string, string> = {
      'Content-Type': 'application/json'
    };
    if (secret) {
      headers['X-Apple-Secret'] = secret;
      headers['Authorization'] = `Bearer ${secret}`;
    }

    const response = await fetch(webhookUrl, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        title: payload.title || 'Business Core OS Alert',
        text: payload.text || payload.message || '',
        message: payload.message || payload.text || '',
        phone: payload.phone || '',
        url: payload.url || '',
        input: payload.input || {}
      }),
      signal: controller.signal
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      const txt = await response.text();
      return { success: false, error: `Apple Gateway returned HTTP ${response.status}: ${txt}` };
    }

    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}
