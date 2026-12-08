import 'dotenv/config';
import { getAdminDb } from './utils/firebaseAdmin.js';
import { sendGoogleChatMessage } from './utils/googleChat.js';

export default async function handler(req: any, res: any) {
  try {
    const db = getAdminDb();
    if (!db) {
      return res.status(500).json({ error: 'Database not initialized' });
    }

    let body = req.body;
    if (typeof body === 'string') {
      try { body = JSON.parse(body); } catch (e) {}
    }
    const action = req.query?.action || body?.action || 'sync';

    // ─────────────────────────────────────────────────────────────────────────
    // ACTION: MARK EMAIL AS READ
    // ─────────────────────────────────────────────────────────────────────────
    if (action === 'mark_read') {
      const { emailId, customerId } = body || req.query || {};
      if (!emailId) {
        return res.status(400).json({ error: 'Missing emailId' });
      }

      const batch = db.batch();
      batch.update(db.collection('inbound_emails').doc(emailId), { unread: false, readAt: new Date() });

      if (customerId) {
        const custEmailRef = db.collection('pos_customers').doc(customerId).collection('email_messages').doc(emailId);
        batch.set(custEmailRef, { read: true }, { merge: true });
        batch.update(db.collection('pos_customers').doc(customerId), { hasUnreadEmail: false });
      }

      await batch.commit();
      return res.status(200).json({ success: true, markedRead: emailId });
    }

    // ─────────────────────────────────────────────────────────────────────────
    // ACTION: MANUALLY LOG AN INBOUND EMAIL FROM A LEAD
    // ─────────────────────────────────────────────────────────────────────────
    if (action === 'log_manual') {
      const { customerId, fromEmail, fromName, subject, bodyText, receivedAt } = body || {};
      if (!fromEmail || !bodyText) {
        return res.status(400).json({ error: 'Missing fromEmail or bodyText' });
      }

      const emailLower = String(fromEmail).toLowerCase().trim();
      const date = receivedAt ? new Date(receivedAt) : new Date();
      const emailId = `em_manual_${Date.now()}`;
      const snippet = String(bodyText).slice(0, 180).replace(/\s+/g, ' ');

      // Find or create customer
      let targetCustId = customerId;
      let targetCustName = fromName || fromEmail;

      if (!targetCustId) {
        const custSnap = await db.collection('pos_customers').where('email', '==', emailLower).limit(1).get();
        if (!custSnap.empty) {
          targetCustId = custSnap.docs[0].id;
          targetCustName = custSnap.docs[0].data().name || targetCustName;
        } else {
          targetCustId = emailLower;
          const nameParts = (targetCustName || '').split(' ');
          const firstName = nameParts[0] || 'Client';
          const lastName = nameParts.slice(1).join(' ') || '';
          await db.collection('pos_customers').doc(targetCustId).set({
            firstName,
            lastName,
            name: targetCustName,
            email: emailLower,
            source: 'Manual Inbound Log',
            lifecycleStatus: 'lead',
            isLead: true,
            createdAt: date,
            lastEmailMessage: snippet,
            lastEmailAt: date,
            hasUnreadEmail: true,
            lastActivity: date,
            tags: ['Inbound Email', 'Lead'],
            notes: `[Manual Email Log ${date.toLocaleDateString()}]: ${snippet}`
          }, { merge: true });
        }
      }

      // Add to customer subcollection
      await db.collection('pos_customers').doc(targetCustId).collection('email_messages').doc(emailId).set({
        id: emailId,
        direction: 'inbound',
        from: emailLower,
        fromName: targetCustName,
        subject: subject || '(No Subject)',
        text: bodyText,
        snippet,
        date,
        createdAt: new Date(),
        read: false
      });

      // Update customer profile
      await db.collection('pos_customers').doc(targetCustId).set({
        lastEmailMessage: snippet,
        lastEmailAt: date,
        hasUnreadEmail: true,
        lastActivity: new Date()
      }, { merge: true });

      // Save to top-level inbound_emails for global notifications
      await db.collection('inbound_emails').doc(emailId).set({
        id: emailId,
        customerId: targetCustId,
        customerName: targetCustName,
        fromEmail: emailLower,
        fromName: targetCustName,
        subject: subject || '(No Subject)',
        snippet,
        body: bodyText,
        date,
        unread: true,
        createdAt: new Date()
      });

      // Notify Google Chat
      const dashboardUrl = process.env.DASHBOARD_URL || 'https://www.seventy1.net/dashboard';
      try {
        await sendGoogleChatMessage(
          `📨 *New Email Logged from Lead!* \n*From:* ${targetCustName} (${emailLower})\n*Subject:* "${subject || '(No Subject)'}"\n*Snippet:* "${snippet}"\n*View Lead in CRM:* ${dashboardUrl}?tab=crm`
        );
      } catch (e) {}

      return res.status(200).json({ success: true, emailId, customerId: targetCustId });
    }

    // ─────────────────────────────────────────────────────────────────────────
    // ACTION: IMAP INBOX SYNC & AUTOMATIC LEAD EMAIL DETECTION
    // ─────────────────────────────────────────────────────────────────────────
    const user = process.env.EMAIL_USER;
    const pass = (process.env.EMAIL_PASS || '').replace(/\s+/g, '');

    if (!user || !pass) {
      return res.status(400).json({
        success: false,
        error: 'EMAIL_USER or EMAIL_PASS not configured in environment variables.'
      });
    }

    const { ImapFlow } = await import('imapflow');
    const { simpleParser } = await import('mailparser');

    const client = new ImapFlow({
      host: process.env.IMAP_HOST || 'imap.gmail.com',
      port: Number(process.env.IMAP_PORT) || 993,
      secure: true,
      auth: { user, pass },
      tls: { rejectUnauthorized: false },
      logger: false
    });

    await client.connect();
    const lock = await client.getMailboxLock('INBOX');

    const newEmailsRecorded: any[] = [];
    const dashboardUrl = process.env.DASHBOARD_URL || 'https://www.seventy1.net/dashboard';
    const siteDomain = (process.env.SITE_DOMAIN || 'seventy1.net').toLowerCase();

    try {
      const status = await client.status('INBOX', { messages: true });
      const totalMessages = (status && typeof status === 'object' && 'messages' in status) ? ((status as any).messages || 0) : 0;
      const fetchLimit = Math.min(Number(req.query?.limit || body?.limit) || 15, 40);
      const startSeq = Math.max(1, totalMessages - fetchLimit + 1);

      // Cache existing customer emails for instant lookup
      const custSnap = await db.collection('pos_customers').limit(300).get();
      const customerMap = new Map<string, { id: string; name: string }>();
      custSnap.forEach((docSnap: any) => {
        const d = docSnap.data();
        if (d.email) {
          customerMap.set(d.email.toLowerCase().trim(), {
            id: docSnap.id,
            name: d.name || d.fullName || d.email
          });
        }
      });

      // Fetch recent messages
      for await (const msg of client.fetch(`${startSeq}:*`, { source: true, envelope: true })) {
        try {
          const emailId = `em_${msg.uid}`;

          // Check if already in inbound_emails
          const existingSnap = await db.collection('inbound_emails').doc(emailId).get();
          if (existingSnap.exists) {
            continue; // Already processed
          }

          const parsed = await simpleParser(msg.source);
          const fromAddr = parsed.from?.value?.[0]?.address?.toLowerCase().trim() || '';
          const fromName = parsed.from?.value?.[0]?.name || fromAddr;
          const subject = parsed.subject || '(No Subject)';
          const textBody = (parsed.text || parsed.html || '').trim();
          const snippet = textBody.slice(0, 180).replace(/\s+/g, ' ');
          const date = parsed.date || new Date();

          // 1. Skip emails sent by ourselves
          if (!fromAddr || fromAddr === user.toLowerCase().trim()) {
            continue;
          }

          // 2. Skip automated alerts originating from our own website notification system
          if (
            fromAddr.includes(siteDomain) ||
            subject.startsWith('New Website Chat') ||
            subject.startsWith('New Message from') ||
            subject.startsWith('Live Chat Started')
          ) {
            continue;
          }

          // 3. Match or create customer in CRM
          let customerId = '';
          let customerName = fromName;

          if (customerMap.has(fromAddr)) {
            const match = customerMap.get(fromAddr)!;
            customerId = match.id;
            customerName = match.name;
          } else {
            // Check pos_leads
            const leadSnap = await db.collection('pos_leads').where('email', '==', fromAddr).limit(1).get();
            if (!leadSnap.empty) {
              customerId = leadSnap.docs[0].id;
              customerName = leadSnap.docs[0].data().name || customerName;
            } else {
              // Create new lead profile in pos_customers
              customerId = fromAddr;
              const nameParts = (customerName || '').split(' ');
              const firstName = nameParts[0] || 'Client';
              const lastName = nameParts.slice(1).join(' ') || '';
              await db.collection('pos_customers').doc(customerId).set({
                firstName,
                lastName,
                name: customerName,
                email: fromAddr,
                source: 'Inbound Email Detector',
                lifecycleStatus: 'lead',
                isLead: true,
                createdAt: date,
                lastEmailMessage: snippet,
                lastEmailAt: date,
                hasUnreadEmail: true,
                lastActivity: date,
                tags: ['Inbound Email', 'Lead'],
                notes: `[Inbound Email ${new Date(date).toLocaleDateString()}]: ${snippet}`
              }, { merge: true });
              customerMap.set(fromAddr, { id: customerId, name: customerName });
            }
          }

          // 4. Record email message in customer subcollection
          await db.collection('pos_customers').doc(customerId).collection('email_messages').doc(emailId).set({
            id: emailId,
            uid: msg.uid,
            direction: 'inbound',
            from: fromAddr,
            fromName: customerName,
            to: user,
            subject,
            text: textBody,
            snippet,
            date,
            createdAt: new Date(),
            read: false
          });

          // 5. Update customer profile metadata
          await db.collection('pos_customers').doc(customerId).set({
            lastEmailMessage: snippet,
            lastEmailAt: date,
            hasUnreadEmail: true,
            lastActivity: new Date()
          }, { merge: true });

          // 6. Save to top-level inbound_emails for real-time site notifications
          const inboundPayload = {
            id: emailId,
            uid: msg.uid,
            customerId,
            customerName,
            fromEmail: fromAddr,
            fromName: customerName,
            to: user,
            subject,
            snippet,
            body: textBody,
            date,
            unread: true,
            createdAt: new Date()
          };

          await db.collection('inbound_emails').doc(emailId).set(inboundPayload);
          newEmailsRecorded.push(inboundPayload);

          // 7. Dispatch instant Google Chat ping to staff
          try {
            await sendGoogleChatMessage(
              `📨 *New Email Received from Lead!* \n*From:* ${customerName} (${fromAddr})\n*Subject:* "${subject}"\n*Snippet:* "${snippet}"\n*View Lead in CRM:* ${dashboardUrl}?tab=crm`
            );
          } catch (chatPingErr) {
            console.warn('[Email Sync] Google Chat alert failed:', chatPingErr);
          }
        } catch (msgErr) {
          console.error('[Email Sync] Error parsing message seq', msg.seq, msgErr);
        }
      }

      // Update email_sync settings state
      await db.collection('settings').doc('email_sync').set({
        lastSyncAt: new Date(),
        totalMessages,
        lastCheckedRange: `${startSeq} to ${totalMessages}`,
        detectedInboundCount: newEmailsRecorded.length
      }, { merge: true });

    } finally {
      lock.release();
    }

    await client.logout();

    return res.status(200).json({
      success: true,
      newEmailsFound: newEmailsRecorded.length,
      emails: newEmailsRecorded
    });

  } catch (error: any) {
    console.error('[Email Sync Fatal Error]:', error);
    return res.status(500).json({
      error: 'Failed to sync inbound emails',
      details: error.message,
      stack: error.stack
    });
  }
}
