import { getAdminDb } from './utils/firebaseAdmin.js';
import { sendGoogleChatMessage, getNotificationSettings } from './utils/googleChat.js';
import { sendSmsMessage } from './utils/smsHelper.js';
import { getBaseUrl, getBusinessDefaults } from './utils/urlHelper.js';
import nodemailer from 'nodemailer';

export default async function handler(req: any, res: any) {
  if (req.method === 'GET') {
    try {
      const db = getAdminDb();
      let isAiActive = false;
      if (db) {
        const aiSnap = await db.collection('settings').doc('ai_automation').get().catch(() => null);
        const aiSettings = aiSnap?.exists ? aiSnap.data() : null;
        isAiActive = aiSettings?.enableAiLiveChat === true;
      }
      return res.status(200).json({ success: true, isAiActive });
    } catch (e) {
      return res.status(200).json({ success: true, isAiActive: false });
    }
  }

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

    const { action, sessionId, name, phone, email, text, senderName, senderContact, subscribeToNewsletter } = body || {};

    if (action === 'status') {
      let isAiActive = false;
      try {
        const aiSnap = await db.collection('settings').doc('ai_automation').get().catch(() => null);
        const aiSettings = aiSnap?.exists ? aiSnap.data() : null;
        isAiActive = aiSettings?.enableAiLiveChat === true;
      } catch (e) {}
      return res.status(200).json({ success: true, isAiActive });
    }

    if (!sessionId) {
      return res.status(400).json({ error: 'sessionId is required' });
    }

    if (action === 'start') {
      const trimmedName = (name || 'Visitor').trim();
      const trimmedPhone = (phone || '').trim();
      const trimmedEmail = (email || '').trim().toLowerCase();
      const contactParts = [trimmedPhone, trimmedEmail].filter(Boolean);
      const combinedContactInfo = contactParts.join(' • ') || 'N/A';
      const contactMethod = trimmedPhone && trimmedEmail ? 'both' : (trimmedEmail ? 'email' : 'sms');

      const customersRef = db.collection('pos_customers');
      let existingCustomerDoc: any = null;

      // 1. Search existing CRM records by email or phone to prevent duplicate entries
      if (trimmedEmail) {
        const emailSnap = await customersRef.where('email', '==', trimmedEmail).limit(1).get();
        if (!emailSnap.empty) {
          existingCustomerDoc = emailSnap.docs[0];
        }
      }

      if (!existingCustomerDoc && trimmedPhone) {
        const rawDigits = trimmedPhone.replace(/\D/g, '');
        const e164 = `+${rawDigits}`;
        const [snap1, snap2, snap3] = await Promise.all([
          customersRef.where('phone', '==', trimmedPhone).limit(1).get(),
          rawDigits ? customersRef.where('phone', '==', rawDigits).limit(1).get() : { empty: true, docs: [] },
          rawDigits ? customersRef.where('phone', '==', e164).limit(1).get() : { empty: true, docs: [] }
        ]);

        if (!snap1.empty) existingCustomerDoc = snap1.docs[0];
        else if (!snap2.empty) existingCustomerDoc = snap2.docs[0];
        else if (!snap3.empty) existingCustomerDoc = snap3.docs[0];
      }

      let crmDocId = '';
      let isExisting = false;

      if (existingCustomerDoc) {
        // Reuse existing customer profile
        crmDocId = existingCustomerDoc.id;
        isExisting = true;
        const existingData = existingCustomerDoc.data();

        const existingTags = existingData.tags || [];
        const updatePayload: any = {
          lastActivity: new Date(),
          lastChatAt: new Date(),
          tags: Array.from(new Set([...existingTags, 'Live Chat', 'Lead']))
        };
        // Update contact details if missing
        if (!existingData.email && trimmedEmail) updatePayload.email = trimmedEmail;
        if (!existingData.phone && trimmedPhone) updatePayload.phone = trimmedPhone;
        if (subscribeToNewsletter) {
          if (trimmedEmail) updatePayload.emailOptIn = true;
          if (trimmedPhone) updatePayload.smsOptIn = true;
        }

        await customersRef.doc(crmDocId).set(updatePayload, { merge: true });
      } else {
        // Create new customer profile with canonical email or phone key
        crmDocId = trimmedEmail || (trimmedPhone ? `phone_${trimmedPhone.replace(/\D/g, '')}` : `lead_${sessionId}`);

        const nameParts = (trimmedName && trimmedName !== 'Visitor') ? trimmedName.split(' ') : [];
        const firstName = nameParts[0] || '';
        const lastName = nameParts.slice(1).join(' ') || '';

        const newCustomerPayload: any = {
          source: 'Live Chat (Guest)',
          leadType: 'live_chat',
          lastActivity: new Date(),
          createdAt: new Date(),
          lastChatAt: new Date(),
          tags: ['Live Chat', 'Lead']
        };
        if (firstName) newCustomerPayload.firstName = firstName;
        if (lastName) newCustomerPayload.lastName = lastName;
        if (trimmedName && trimmedName !== 'Visitor') newCustomerPayload.name = trimmedName;

        if (trimmedEmail) {
          newCustomerPayload.email = trimmedEmail;
          if (subscribeToNewsletter) newCustomerPayload.emailOptIn = true;
        }
        if (trimmedPhone) {
          newCustomerPayload.phone = trimmedPhone;
          if (subscribeToNewsletter) newCustomerPayload.smsOptIn = true;
        }

        await customersRef.doc(crmDocId).set(newCustomerPayload, { merge: true });
      }

      // 2. Newsletter subscriber check
      if (subscribeToNewsletter && trimmedEmail) {
        try {
          const snap = await db.collection('subscribers').where('email', '==', trimmedEmail).get();
          if (snap.empty) {
            await db.collection('subscribers').add({
              email: trimmedEmail,
              name: trimmedName,
              phone: trimmedPhone || null,
              createdAt: new Date(),
              source: 'Live Chat'
            });
          }
        } catch (e) {
          console.warn("Subscriber save warning:", e);
        }
      }

      // 3. Customer & Session association
      // PRIVACY & SECURITY ENFORCEMENT:
      // Anonymous visitors must NEVER receive or inherit an existing session ID
      // simply because they submitted an existing customer's email or phone number.
      // Reusing past session IDs for anonymous callers would expose private chat history
      // and transcripts without proper authentication.
      //
      // Therefore, each guest conversation ALWAYS keeps its own fresh, unique sessionId.
      // It is linked to crmDocId (customerId) so staff in the CRM dashboard sees all
      // chat sessions unified under the customer's profile without creating duplicate leads,
      // while the anonymous visitor can only see the messages from their own active session.
      const finalSessionId = sessionId;

      let isAiActive = false;
      try {
        const aiSnap = await db.collection('settings').doc('ai_automation').get().catch(() => null);
        const aiSettings = aiSnap?.exists ? aiSnap.data() : null;
        isAiActive = aiSettings?.enableAiLiveChat === true;
      } catch (e) {}

      const sessionData: any = {
        sessionId: finalSessionId,
        customerId: crmDocId,
        contactName: trimmedName,
        contactInfo: combinedContactInfo,
        contactMethod: contactMethod === 'both' ? 'email' : contactMethod,
        phone: trimmedPhone || '',
        email: trimmedEmail || '',
        lastMessage: 'Chat Started',
        lastMessageAt: new Date(),
        status: 'open',
        hasUnreadAdmin: true,
        source: 'Live Chat',
        isAiActive
      };

      await Promise.all([
        db.collection('activeSessions').doc(finalSessionId).set(sessionData, { merge: true }),
        db.collection('chats').doc(finalSessionId).set(sessionData, { merge: true }),
        customersRef.doc(crmDocId).set({ activeChatSessionId: finalSessionId }, { merge: true })
      ]);

      // 4. Send admin notification
      sendNotification({
        sessionId: finalSessionId,
        message: isExisting ? `Existing CRM client (${trimmedName}) started a live chat` : 'Guest started live chat',
        isFirstMessage: true,
        contactName: trimmedName,
        contactInfo: combinedContactInfo,
        req
      }).catch(console.warn);

      return res.status(200).json({
        success: true,
        sessionId: finalSessionId,
        customerId: crmDocId,
        isExistingCustomer: isExisting,
        isAiActive
      });
    }

    if (action === 'message') {
      const messageText = (text || '').trim();
      if (!messageText) {
        return res.status(400).json({ error: 'Message text is required' });
      }

      const sender = senderName || 'Visitor';
      const contact = senderContact || 'N/A';

      // Add to messages subcollection via Admin SDK
      await db.collection('chats').doc(sessionId).collection('messages').doc(`msg_${Date.now()}`).set({
        text: messageText,
        sender: 'user',
        senderName: sender,
        createdAt: new Date()
      });

      // Update session status
      const updateData = {
        lastMessage: `${sender}: ${messageText}`,
        lastMessageAt: new Date(),
        hasUnreadAdmin: true,
        status: 'open'
      };

      await Promise.all([
        db.collection('activeSessions').doc(sessionId).set(updateData, { merge: true }),
        db.collection('chats').doc(sessionId).set(updateData, { merge: true })
      ]);

      sendNotification({
        sessionId,
        message: messageText,
        isFirstMessage: false,
        contactName: sender,
        contactInfo: contact,
        req
      }).catch(console.warn);

      return res.status(200).json({ success: true });
    }

    return res.status(400).json({ error: 'Invalid action. Use "start" or "message"' });
  } catch (err: any) {
    console.error("Chat Session API Error:", err);
    return res.status(500).json({ error: err.message });
  }
}

async function sendNotification({ sessionId, message, isFirstMessage, contactName, contactInfo, req }: any) {
  try {
    const emailUser = process.env.EMAIL_USER;
    const emailPass = process.env.EMAIL_PASS;
    const defaults = getBusinessDefaults();
    const dashboardUrl = process.env.DASHBOARD_URL || `${getBaseUrl(req)}/dashboard`;

    // Email
    if (emailUser && emailPass) {
      const transporter = nodemailer.createTransport({
        service: "gmail",
        auth: { user: emailUser, pass: emailPass }
      });
      await transporter.sendMail({
        from: `"${defaults.name} Chat" <${emailUser}>`,
        to: process.env.NOTIFICATION_EMAIL || emailUser,
        subject: isFirstMessage ? `New Live Chat Started by ${contactName}!` : `New Message from ${contactName}`,
        text: `A visitor sent a message:\n\nName: ${contactName}\nContact: ${contactInfo}\n\nMessage:\n"${message}"\n\nReply here: ${dashboardUrl}`
      }).catch(console.warn);
    }

    // Google Chat & SMS
    const settings = await getNotificationSettings();
    if (settings) {
      if (settings.chatsChat !== false) {
        await sendGoogleChatMessage(`*${isFirstMessage ? "New Website Chat Started!" : "New Website Chat Message"}*\n*From:* ${contactName}\n*Contact:* ${contactInfo}\n*Message:* "${message}"\n\n_Reply here:_ ${dashboardUrl}`);
      }
      if (settings.chatsSms === true && settings.adminPhone) {
        await sendSmsMessage(settings.adminPhone, `New Live Chat from ${contactName}: "${message.substring(0, 100)}..."`);
      }
    }
  } catch (e) {
    console.warn("Notification send warning:", e);
  }
}
