import 'dotenv/config';
import { getAdminDb } from './utils/firebaseAdmin.js';
import { sendGoogleChatMessage } from './utils/googleChat.js';

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  try {
    const db = getAdminDb();
    if (!db) {
      return res.status(500).json({ error: 'Database not initialized' });
    }

    let body = req.body;
    if (typeof body === 'string') {
      try { body = JSON.parse(body); } catch (e) {}
    }

    // Support standard webhook formats (SendGrid Inbound, Mailgun, Resend, Postmark, custom)
    const rawFrom = body?.from || body?.sender || body?.From || body?.['sender_email'] || '';
    const rawTo = body?.to || body?.recipient || body?.To || '';
    const subject = body?.subject || body?.Subject || '(No Subject)';
    const textBody = body?.text || body?.body || body?.['stripped-text'] || body?.plain || body?.html || '';
    const rawDate = body?.date || body?.Date || body?.timestamp || new Date();

    // Extract email from "First Last <email@domain.com>"
    let fromEmail = '';
    let fromName = '';
    const emailMatch = String(rawFrom).match(/<([^>]+)>/);
    if (emailMatch) {
      fromEmail = emailMatch[1].toLowerCase().trim();
      fromName = String(rawFrom).replace(/<[^>]+>/, '').trim().replace(/^"|"$/g, '');
    } else {
      fromEmail = String(rawFrom).toLowerCase().trim();
      fromName = fromEmail;
    }

    if (!fromEmail) {
      return res.status(400).json({ error: 'Missing from/sender email in payload' });
    }

    const emailId = `em_wh_${Date.now()}`;
    const date = new Date(rawDate);
    const snippet = String(textBody).slice(0, 180).replace(/\s+/g, ' ');

    // 1. Find or create customer in CRM
    const custSnap = await db.collection('pos_customers').where('email', '==', fromEmail).limit(1).get();
    let customerId = '';
    let customerName = fromName;

    if (!custSnap.empty) {
      customerId = custSnap.docs[0].id;
      customerName = custSnap.docs[0].data().name || customerName;
    } else {
      // Check pos_leads
      const leadSnap = await db.collection('pos_leads').where('email', '==', fromEmail).limit(1).get();
      if (!leadSnap.empty) {
        customerId = leadSnap.docs[0].id;
        customerName = leadSnap.docs[0].data().name || customerName;
      } else {
        // Create new lead profile in pos_customers
        customerId = fromEmail;
        const nameParts = (customerName || '').split(' ');
        const firstName = nameParts[0] || 'Client';
        const lastName = nameParts.slice(1).join(' ') || '';
        await db.collection('pos_customers').doc(customerId).set({
          firstName,
          lastName,
          name: customerName,
          email: fromEmail,
          source: 'Inbound Email Webhook',
          lifecycleStatus: 'lead',
          isLead: true,
          createdAt: date,
          lastEmailMessage: snippet,
          lastEmailAt: date,
          hasUnreadEmail: true,
          lastActivity: date,
          tags: ['Inbound Email', 'Lead'],
          notes: `[Inbound Email Webhook ${date.toLocaleDateString()}]: ${snippet}`
        }, { merge: true });
      }
    }

    // 2. Add to customer subcollection
    await db.collection('pos_customers').doc(customerId).collection('email_messages').doc(emailId).set({
      id: emailId,
      direction: 'inbound',
      from: fromEmail,
      fromName: customerName,
      to: rawTo,
      subject,
      text: textBody,
      snippet,
      date,
      createdAt: new Date(),
      read: false
    });

    // 3. Update customer profile metadata
    await db.collection('pos_customers').doc(customerId).set({
      lastEmailMessage: snippet,
      lastEmailAt: date,
      hasUnreadEmail: true,
      lastActivity: new Date()
    }, { merge: true });

    // 4. Save to top-level inbound_emails for real-time site notifications
    const inboundPayload = {
      id: emailId,
      customerId,
      customerName,
      fromEmail,
      fromName: customerName,
      to: rawTo,
      subject,
      snippet,
      body: textBody,
      date,
      unread: true,
      createdAt: new Date()
    };

    await db.collection('inbound_emails').doc(emailId).set(inboundPayload);

    // 5. Dispatch instant Google Chat ping
    const dashboardUrl = process.env.DASHBOARD_URL || 'https://www.seventy1.net/dashboard';
    try {
      await sendGoogleChatMessage(
        `📨 *New Email Received from Lead!* \n*From:* ${customerName} (${fromEmail})\n*Subject:* "${subject}"\n*Snippet:* "${snippet}"\n*View Lead in CRM:* ${dashboardUrl}?tab=crm`
      );
    } catch (e) {}

    return res.status(200).json({ success: true, emailId, customerId });
  } catch (error: any) {
    console.error('[Inbound Email Webhook Error]:', error);
    return res.status(500).json({ error: error.message });
  }
}
