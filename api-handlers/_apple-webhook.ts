import { getAdminDb } from './utils/firebaseAdmin.js';
import { sendApplePushNotification } from './utils/appleHelper.js';

export default async function handler(req: any, res: any) {
  if (req.method === 'GET') {
    return res.status(200).json({
      status: 'active',
      gateway: 'Apple Shortcuts & Pushcut Gateway',
      timestamp: new Date().toISOString()
    });
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  try {
    const body = req.body || {};
    const db = getAdminDb();

    // Verify optional secret token if configured
    let configuredSecret = process.env.APPLE_GATEWAY_SECRET;
    if (!configuredSecret && db) {
      try {
        const notifSnap = await db.collection('settings').doc('notifications').get();
        if (notifSnap.exists) {
          configuredSecret = notifSnap.data()?.appleSecret;
        }
      } catch (e) {
        // ignore
      }
    }

    if (configuredSecret) {
      const reqSecret = req.headers['x-apple-secret'] || req.headers['authorization']?.replace('Bearer ', '') || body.secret;
      if (reqSecret !== configuredSecret) {
        return res.status(401).json({ error: 'Unauthorized: Invalid Apple Gateway secret' });
      }
    }

    // Action 1: Outbound dispatch from shortcut or system
    if (body.action === 'dispatch' || body.sendPush) {
      const result = await sendApplePushNotification({
        title: body.title,
        message: body.message || body.text,
        phone: body.phone,
        url: body.url
      });
      return res.status(result.success ? 200 : 500).json(result);
    }

    // Action 2: Incoming reply or interaction from iOS Shortcut
    if (body.sender && body.message && db) {
      const sender = String(body.sender).trim();
      const rawPhone = sender.replace(/\D/g, '');
      const e164Phone = `+${rawPhone}`;
      const customersRef = db.collection('pos_customers');

      const [s1, s2] = await Promise.all([
        customersRef.where('phone', '==', rawPhone).get(),
        customersRef.where('phone', '==', e164Phone).get()
      ]);

      const docs = [...s1.docs, ...s2.docs];
      if (docs.length > 0) {
        await docs[0].ref.update({
          lastSmsMessage: body.message,
          lastSmsAt: new Date(),
          lastActivity: new Date()
        });
        await docs[0].ref.collection('sms_messages').add({
          direction: 'inbound',
          channel: 'apple_shortcut',
          message: body.message,
          timestamp: new Date()
        });
      }
    }

    return res.status(200).json({
      success: true,
      received: true,
      timestamp: new Date().toISOString()
    });
  } catch (error: any) {
    console.error('Apple Webhook Error:', error);
    return res.status(500).json({ error: error.message || 'Internal server error' });
  }
}
