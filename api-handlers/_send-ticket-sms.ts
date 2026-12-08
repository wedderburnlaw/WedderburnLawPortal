import { getAdminDb } from './utils/firebaseAdmin.js';
import { sendSmsMessage } from './utils/smsHelper.js';

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  try {
    const { orderId, phone, customerId } = req.body;
    
    if (!orderId || !phone || !customerId) {
      return res.status(400).json({ error: 'Missing orderId, phone, or customerId' });
    }

    const db = getAdminDb();
    if (!db) {
      return res.status(500).json({ error: 'Database not initialized' });
    }

    const orderRef = db.collection('pos_orders').doc(orderId);
    const orderDoc = await orderRef.get();

    if (!orderDoc.exists) {
      return res.status(404).json({ error: 'Order not found' });
    }

    const order = orderDoc.data();
    
    // Security check: Only allow sending if the order belongs to the requester
    if (order?.customerId !== customerId.toLowerCase() && order?.customerEmail !== customerId.toLowerCase()) {
      return res.status(403).json({ error: 'Unauthorized: This order does not belong to you' });
    }

    if (order?.type !== 'ticket') {
      return res.status(400).json({ error: 'Order is not a ticket' });
    }

    const portalLink = process.env.VITE_APP_URL || 'https://your-site.com';
    const message = `Here is your ticket for ${order.eventTitle}! Access it at your Client Portal: ${portalLink}/portal`;

    const success = await sendSmsMessage(phone, message);

    if (success) {
      return res.status(200).json({ success: true, message: 'Ticket sent via SMS' });
    } else {
      return res.status(500).json({ error: 'Failed to send SMS via gateway' });
    }

  } catch (err: any) {
    console.error("Send Ticket SMS Error:", err);
    res.status(500).json({ error: err.message });
  }
}
