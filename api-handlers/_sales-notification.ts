import { sendGoogleChatMessage, getNotificationSettings } from './utils/googleChat.js';
import { sendSmsMessage } from './utils/smsHelper.js';

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  try {
    let body = req.body;
    if (typeof body === 'string') {
      try { body = JSON.parse(body); } catch (e) {}
    }

    const {
      amount,
      customerName,
      customerEmail,
      customerPhone,
      invoiceNumber,
      orderId,
      method = 'In-Person / Card',
      type = 'Sale',
      items = [],
      notes
    } = body || {};

    const numAmount = typeof amount === 'number' ? amount : parseFloat(String(amount || '0').replace(/[^0-9.]/g, '')) || 0;
    const formattedAmount = numAmount.toFixed(2);
    const cleanCustomer = customerName || (customerEmail ? customerEmail.split('@')[0] : 'Client');
    const docIdentifier = invoiceNumber || (orderId ? `#${String(orderId).slice(-6).toUpperCase()}` : 'Direct Transaction');

    // Fetch site notification preferences
    const settings = await getNotificationSettings();

    // 1. Google Chat Notification
    let chatSent = false;
    const isChatEnabled = !settings || (settings.salesChat !== false && settings.ordersChat !== false);
    if (isChatEnabled) {
      let itemSummary = '';
      if (Array.isArray(items) && items.length > 0) {
        const itemNames = items.slice(0, 3).map((it: any) => `• ${it.description || it.name || 'Item'} (x${it.quantity || 1})`).join('\n');
        itemSummary = `\n*Items:*\n${itemNames}${items.length > 3 ? `\n_...and ${items.length - 3} more_` : ''}`;
      }

      const chatMessage = 
        `💰 *New Sale / Paid Transaction Recorded!*\n` +
        `*Amount:* $${formattedAmount}\n` +
        `*Type:* ${type}\n` +
        `*Document:* ${docIdentifier}\n` +
        `*Customer:* ${cleanCustomer}${customerEmail ? ` (${customerEmail})` : ''}\n` +
        `*Payment Method:* ${method}${itemSummary}` +
        (notes ? `\n*Notes:* _${notes}_` : '');

      try {
        await sendGoogleChatMessage(chatMessage);
        chatSent = true;
      } catch (chatErr: any) {
        console.warn("[Sales Notification] Failed to send Google Chat message:", chatErr.message);
      }
    }

    // 2. Admin SMS Notification
    let smsSent = false;
    if (settings && (settings.salesSms === true || settings.ordersSms === true) && settings.adminPhone) {
      try {
        const smsText = `New Sale! Amount: $${formattedAmount}. Doc: ${docIdentifier}. Customer: ${cleanCustomer}. Method: ${method}`;
        await sendSmsMessage(settings.adminPhone, smsText);
        smsSent = true;
      } catch (smsErr: any) {
        console.warn("[Sales Notification] Failed to send admin SMS:", smsErr.message);
      }
    }

    return res.status(200).json({
      success: true,
      chatSent,
      smsSent,
      amount: formattedAmount
    });
  } catch (err: any) {
    console.error("[Sales Notification] Uncaught error:", err);
    return res.status(500).json({ error: err.message || 'Internal error' });
  }
}
