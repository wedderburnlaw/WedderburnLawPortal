import Stripe from 'stripe';
import { sendGoogleChatMessage, getNotificationSettings } from './utils/googleChat.js';

const stripe = new Stripe((process.env.STRIPE_SECRET_KEY || 'sk_test_missing') as string, {
  apiVersion: '2024-12-18.acacia' as any,
});

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  try {
    const { paymentIntentId, amountToCapture } = req.body;

    if (!paymentIntentId) {
      return res.status(400).json({ error: 'Missing paymentIntentId' });
    }

    // Capture the payment
    const captureOptions: any = {};
    if (amountToCapture && amountToCapture > 0) {
      captureOptions.amount_to_capture = Math.round(amountToCapture * 100);
    }

    const intent = await stripe.paymentIntents.capture(paymentIntentId, captureOptions);

    // Google Chat & SMS Notification
    try {
      const settings = await getNotificationSettings();
      if (settings) {
        const amount = ((amountToCapture || intent.amount) / 100).toFixed(2);
        const phone = intent.metadata?.phone;
        const smsOptIn = intent.metadata?.smsOptIn === 'true';
        const email = intent.metadata?.email;
        const type = intent.metadata?.type || 'Store Checkout';

        // Admin Google Chat
        if (settings.ordersChat !== false || settings.salesChat !== false) {
          await sendGoogleChatMessage(`💰 *New Sale / Order Processed!*\n*Amount:* $${amount}\n*Type:* ${type}\n*Customer:* ${email || 'Customer'}\n*Payment Intent:* ${paymentIntentId}`);
        }

        // Admin SMS
        if (settings.ordersSms === true && settings.adminPhone) {
          const { sendSmsMessage } = await import('./utils/smsHelper');
          await sendSmsMessage(settings.adminPhone, `New Order Received! Amount: $${amount}. Type: ${type}`);
        }

        // Client SMS Opt-In
        if (phone && smsOptIn) {
          const { getAdminDb } = await import('./utils/firebaseAdmin');
          const { sendSmsMessage } = await import('./utils/smsHelper');
          
          const db = getAdminDb();
          if (db) {
            // Save to sms_subscribers
            await db.collection('sms_subscribers').doc(phone.replace(/[^0-9]/g, '')).set({
              phone,
              email: email || '',
              optedInAt: new Date().toISOString()
            }, { merge: true });
          }

          // Send welcome message + confirmation
          const welcomeTemplate = settings.smsWelcomeTemplate || 'Thank you for opting in to SMS updates!';
          const clientMsg = `Order Confirmed: Your payment of $${amount} was successful!\n\n${welcomeTemplate}`;
          await sendSmsMessage(phone, clientMsg);
        }
      }
    } catch (e) {
      console.error("Failed to send notifications for order:", e);
    }

    return res.status(200).json({ success: true, intent });
  } catch (err: any) {
    console.error('Error capturing payment:', err);
    return res.status(500).json({ error: err.message });
  }
}
