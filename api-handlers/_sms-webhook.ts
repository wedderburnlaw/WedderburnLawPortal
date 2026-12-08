import { getAdminDb } from './utils/firebaseAdmin.js';

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  try {
    const data = req.body;
    
    // Make sure this is an incoming SMS event
    if (data.event !== 'sms:received' || !data.payload) {
      return res.status(200).json({ status: 'ignored' });
    }

    const db = getAdminDb();
    if (!db) {
      return res.status(500).json({ error: 'Database not initialized' });
    }

    const { message, sender } = data.payload;
    if (!message || !sender) {
      return res.status(400).json({ error: 'Missing message or sender' });
    }

    const text = message.trim().toLowerCase();
    
    // Check if the message is an opt-out keyword
    if (text === 'stop' || text === 'unsubscribe' || text === 'cancel' || text === 'quit') {
      console.log(`[SMS Webhook] Received opt-out from ${sender}`);

      // sender is usually in E.164 format (e.g., +19717711710)
      // Our database might store it without the plus sign.
      const rawPhone = sender.replace(/\D/g, ''); 
      const e164Phone = `+${rawPhone}`;

      // We need to query pos_customers where phone matches rawPhone or e164Phone
      const customersRef = db.collection('pos_customers');
      
      // Since Firestore doesn't support OR queries perfectly on single fields without composite indexes,
      // we'll run two queries or just fetch and filter. Actually, 'phone' is stored as a string or number.
      const snapshot1 = await customersRef.where('phone', '==', rawPhone).get();
      const snapshot2 = await customersRef.where('phone', '==', e164Phone).get();
      const snapshot3 = await customersRef.where('phone', '==', Number(rawPhone)).get(); // In case it's a number

      const docs = [...snapshot1.docs, ...snapshot2.docs, ...snapshot3.docs];
      
      if (docs.length === 0) {
        console.log(`[SMS Webhook] No matching customer found for ${sender}`);
        return res.status(200).json({ status: 'no_match' });
      }

      // Opt-out all matching documents
      const batch = db.batch();
      let updatedCount = 0;
      
      const uniqueIds = new Set();
      docs.forEach(doc => {
        if (!uniqueIds.has(doc.id)) {
          uniqueIds.add(doc.id);
          batch.update(doc.ref, { smsOptIn: false });
          updatedCount++;
        }
      });

      await batch.commit();
      console.log(`[SMS Webhook] Successfully opted out ${updatedCount} profiles for ${sender}`);
      
      return res.status(200).json({ status: 'opted_out', count: updatedCount });
    }

    // 2. Detect and process incoming conversation messages from CRM customers
    const rawPhone = sender.replace(/\D/g, ''); 
    const e164Phone = `+${rawPhone}`;
    const customersRef = db.collection('pos_customers');

    const [snapshot1, snapshot2] = await Promise.all([
      customersRef.where('phone', '==', rawPhone).get(),
      customersRef.where('phone', '==', e164Phone).get()
    ]);

    const docs = [...snapshot1.docs, ...snapshot2.docs];
    let customerName = 'SMS Visitor';
    let customerDocId = `lead_${rawPhone}`;

    if (docs.length > 0) {
      const custData = docs[0].data();
      customerName = custData.name || custData.fullName || custData.email || 'Customer';
      customerDocId = docs[0].id;

      // Update customer profile with incoming SMS
      await docs[0].ref.update({
        lastSmsMessage: message,
        lastSmsAt: new Date(),
        hasUnreadSms: true,
        lastActivity: new Date()
      });

      // Save to customer's sms_messages subcollection
      await docs[0].ref.collection('sms_messages').add({
        direction: 'inbound',
        sender,
        message,
        createdAt: new Date(),
        read: false
      });
    } else {
      // Auto-create new CRM lead from incoming SMS
      customerName = `Lead (${e164Phone})`;
      await customersRef.doc(customerDocId).set({
        name: customerName,
        phone: e164Phone,
        source: 'SMS Gate Inbound',
        createdAt: new Date(),
        lastSmsMessage: message,
        lastSmsAt: new Date(),
        hasUnreadSms: true,
        smsOptIn: true
      }, { merge: true });
    }

    // Sync to active chats inbox so admin receives real-time audio chime & PWA mobile push
    const sessionData = {
      sessionId: `sms_${rawPhone}`,
      contactName: customerName,
      contactInfo: e164Phone,
      contactMethod: 'sms',
      lastMessage: `${customerName}: ${message}`,
      lastMessageAt: new Date(),
      hasUnreadAdmin: true,
      status: 'open',
      source: 'SMS Gate Inbound'
    };

    await Promise.all([
      db.collection('activeSessions').doc(`sms_${rawPhone}`).set(sessionData, { merge: true }),
      db.collection('chats').doc(`sms_${rawPhone}`).set(sessionData, { merge: true }),
      db.collection('chats').doc(`sms_${rawPhone}`).collection('messages').add({
        sender: 'user',
        senderName: customerName,
        text: message,
        createdAt: new Date()
      })
    ]);

    return res.status(200).json({ status: 'received', customer: customerName, sender });
    
  } catch (err: any) {
    console.error("SMS Webhook Error:", err);
    res.status(500).json({ error: err.message });
  }
}
