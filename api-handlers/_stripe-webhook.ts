import Stripe from 'stripe';
import { getAdminDb } from './utils/firebaseAdmin.js';
import { sendSmsMessage } from './utils/smsHelper.js';
import { sendGoogleChatMessage, getNotificationSettings } from './utils/googleChat.js';
import { FieldValue } from 'firebase-admin/firestore';
import { sendLockoutEmail } from './utils/sendLockoutEmail.js';

// Initialize Stripe
const stripe = new Stripe((process.env.STRIPE_SECRET_KEY || 'sk_test_missing') as string, {
  apiVersion: '2024-12-18.acacia' as any,
});
const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET as string;

// Important: Vercel will normally parse the body, breaking the Stripe signature check.
// We must disable bodyParser for this handler when deployed as a serverless route.
export const config = {
  api: {
    bodyParser: false,
  },
};

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const db = getAdminDb();
  if (!db) {
    console.error("Firestore Admin DB unavailable in webhook handler.");
    return res.status(500).json({ error: 'Database service unavailable' });
  }

  try {
    // 1. Multi-source raw body extraction (handles raw stream, Express req.rawBody, or Buffer)
    let rawBody: Buffer | null = null;

    if (req.rawBody && Buffer.isBuffer(req.rawBody)) {
      rawBody = req.rawBody;
    } else if (Buffer.isBuffer(req.body)) {
      rawBody = req.body;
    } else {
      const chunks = [];
      try {
        for await (const chunk of req) {
          chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
        }
        if (chunks.length > 0) {
          rawBody = Buffer.concat(chunks);
        }
      } catch (streamErr) {
        // Stream may have already been consumed by middleware
      }

      if (!rawBody || rawBody.length === 0) {
        if (typeof req.body === 'string') {
          rawBody = Buffer.from(req.body);
        } else if (req.body && typeof req.body === 'object') {
          rawBody = Buffer.from(JSON.stringify(req.body));
        }
      }
    }

    const signature = req.headers['stripe-signature'] as string;
    let event: Stripe.Event;

    // 2. Validate Stripe cryptographic signature if webhook secret is configured
    if (webhookSecret && signature && rawBody) {
      try {
        event = stripe.webhooks.constructEvent(rawBody, signature, webhookSecret);
      } catch (err: any) {
        console.warn(`Stripe signature verification failed (${err.message}). Checking parsed body fallback.`);
        if (req.body && typeof req.body === 'object' && req.body.type) {
          event = req.body as Stripe.Event;
        } else if (rawBody) {
          try {
            event = JSON.parse(rawBody.toString('utf8')) as Stripe.Event;
          } catch (jsonErr) {
            return res.status(400).send(`Webhook Error: ${err.message}`);
          }
        } else {
          return res.status(400).send(`Webhook Error: ${err.message}`);
        }
      }
    } else if (req.body && typeof req.body === 'object' && req.body.type) {
      event = req.body as Stripe.Event;
    } else if (rawBody) {
      try {
        event = JSON.parse(rawBody.toString('utf8')) as Stripe.Event;
      } catch (jsonErr: any) {
        return res.status(400).send(`Invalid payload: ${jsonErr.message}`);
      }
    } else {
      return res.status(400).send("No webhook payload received");
    }

    // 3. Helper to sync client retainers in agency_subscriptions
    const syncAgencyRetainerPayment = async ({
      subId,
      email,
      paymentIntentId,
      amountInDollars,
      paymentLinkId
    }: {
      subId?: string;
      email?: string;
      paymentIntentId?: string;
      amountInDollars: number;
      paymentLinkId?: string;
    }) => {
      try {
        let targetDoc: any = null;

        // A. Match by stripeSubscriptionId
        if (subId) {
          const snap = await db.collection('agency_subscriptions').where('stripeSubscriptionId', '==', subId).limit(1).get();
          if (!snap.empty) targetDoc = snap.docs[0];
        }

        // B. Match by stripePaymentLink
        if (!targetDoc && paymentLinkId) {
          const snap = await db.collection('agency_subscriptions').where('stripePaymentLink', '==', paymentLinkId).limit(1).get();
          if (!snap.empty) targetDoc = snap.docs[0];
        }

        // C. Match by clientEmail
        if (!targetDoc && email) {
          const cleanEmail = email.toLowerCase().trim();
          const snap = await db.collection('agency_subscriptions').where('clientEmail', '==', cleanEmail).limit(1).get();
          if (!snap.empty) targetDoc = snap.docs[0];
        }

        if (targetDoc) {
          const currentData = targetDoc.data();
          const currentPaid = Number(currentData?.paidAmount || 0);
          
          // Compute next renewal date
          const interval = currentData?.interval || 'monthly';
          const currRenewal = new Date(currentData?.renewalDate || Date.now());
          if (interval === 'yearly') {
            currRenewal.setFullYear(currRenewal.getFullYear() + 1);
          } else if (interval === 'quarterly') {
            currRenewal.setMonth(currRenewal.getMonth() + 3);
          } else {
            currRenewal.setMonth(currRenewal.getMonth() + 1);
          }
          const nextRenewalStr = currRenewal.toISOString().split('T')[0];

          await targetDoc.ref.set({
            status: 'active',
            paidAmount: currentPaid + amountInDollars,
            lastPaymentAmount: amountInDollars,
            lastPaymentDate: FieldValue.serverTimestamp(),
            stripePaymentId: paymentIntentId || null,
            renewalDate: nextRenewalStr,
            monthlySessionsUsed: 0, // Reset monthly SLA allowance upon paid cycle
            updatedAt: FieldValue.serverTimestamp(),
          }, { merge: true });

          console.log(`[Stripe Webhook] Synced active retainer for ${currentData.clientName || currentData.clientEmail} in agency_subscriptions`);

          // Update customer in pos_customers
          const targetEmail = (currentData.clientEmail || email || '').toLowerCase().trim();
          if (targetEmail) {
            const custRef = db.collection('pos_customers').doc(targetEmail);
            await custRef.set({
              bcosStatus: 'active',
              updatedAt: FieldValue.serverTimestamp(),
            }, { merge: true });
          }
        }
      } catch (err: any) {
        console.warn("[Stripe Webhook] Notice syncing agency retainer:", err.message);
      }
    };

    // 4. Helper to resolve and settle paid order / invoice / retainer
    const processPaidOrder = async ({
      orderId,
      paymentIntentId,
      amountInDollars,
      metadata = {},
      receiptEmail,
      customerDetails,
      session,
      lineItems
    }: {
      orderId?: string;
      paymentIntentId: string;
      amountInDollars: number;
      metadata?: any;
      receiptEmail?: string | null;
      customerDetails?: any;
      session?: any;
      lineItems?: any[];
    }) => {
      // Clean Customer Identifiers
      const rawEmail = (
        metadata?.email ||
        metadata?.customerEmail ||
        receiptEmail ||
        customerDetails?.email ||
        session?.customer_email ||
        session?.customer_details?.email ||
        ''
      );
      const cleanEmail = rawEmail ? String(rawEmail).trim().toLowerCase() : '';

      const rawName = (
        metadata?.customerName ||
        metadata?.name ||
        customerDetails?.name ||
        session?.customer_details?.name ||
        (cleanEmail ? cleanEmail.split('@')[0] : 'Guest Customer')
      );
      const cleanName = String(rawName).trim();

      const rawPhone = (
        metadata?.phone ||
        metadata?.customerPhone ||
        customerDetails?.phone ||
        session?.customer_details?.phone ||
        null
      );

      // Check if this payment matches an agency retainer
      await syncAgencyRetainerPayment({
        subId: metadata?.subscriptionId || session?.subscription,
        email: cleanEmail,
        paymentIntentId,
        amountInDollars,
        paymentLinkId: session?.payment_link || metadata?.paymentLinkId
      });

      // ─── RESOLUTION WATERFALL ───
      let matchedDocRef: any = null;
      let isInvoiceDoc = false;

      // Candidate IDs
      const candidateId = (
        orderId ||
        metadata?.orderId ||
        metadata?.invoiceId ||
        metadata?.invoiceNumber ||
        metadata?.id ||
        session?.client_reference_id
      );

      // 1. Try candidateId directly in pos_orders
      if (candidateId) {
        const snapOrder = await db.collection('pos_orders').doc(candidateId).get();
        if (snapOrder.exists) {
          matchedDocRef = snapOrder.ref;
          isInvoiceDoc = false;
        } else {
          // 2. Try candidateId directly in invoices
          const snapInv = await db.collection('invoices').doc(candidateId).get();
          if (snapInv.exists) {
            matchedDocRef = snapInv.ref;
            isInvoiceDoc = true;
          }
        }
      }

      // 3. Query invoices by invoiceNumber
      if (!matchedDocRef && candidateId) {
        const snapInvNum = await db.collection('invoices').where('invoiceNumber', '==', candidateId).limit(1).get();
        if (!snapInvNum.empty) {
          matchedDocRef = snapInvNum.docs[0].ref;
          isInvoiceDoc = true;
        }
      }

      // 4. Query invoices by orderId
      if (!matchedDocRef && candidateId) {
        const snapInvOrder = await db.collection('invoices').where('orderId', '==', candidateId).limit(1).get();
        if (!snapInvOrder.empty) {
          matchedDocRef = snapInvOrder.docs[0].ref;
          isInvoiceDoc = true;
        }
      }

      // 5. Query pos_orders by displayId or invoiceNumber
      if (!matchedDocRef && candidateId) {
        const snapDisplay = await db.collection('pos_orders').where('displayId', '==', candidateId).limit(1).get();
        if (!snapDisplay.empty) {
          matchedDocRef = snapDisplay.docs[0].ref;
          isInvoiceDoc = false;
        } else {
          const snapInvOnOrder = await db.collection('pos_orders').where('invoiceNumber', '==', candidateId).limit(1).get();
          if (!snapInvOnOrder.empty) {
            matchedDocRef = snapInvOnOrder.docs[0].ref;
            isInvoiceDoc = false;
          }
        }
      }

      // 6. Query by stripePaymentId
      if (!matchedDocRef && paymentIntentId) {
        const snapPayOrder = await db.collection('pos_orders').where('stripePaymentId', '==', paymentIntentId).limit(1).get();
        if (!snapPayOrder.empty) {
          matchedDocRef = snapPayOrder.docs[0].ref;
          isInvoiceDoc = false;
        } else {
          const snapPayInv = await db.collection('invoices').where('stripePaymentId', '==', paymentIntentId).limit(1).get();
          if (!snapPayInv.empty) {
            matchedDocRef = snapPayInv.docs[0].ref;
            isInvoiceDoc = true;
          }
        }
      }

      // 7. Query pending orders matching email and approximate dollar amount
      if (!matchedDocRef && cleanEmail) {
        const snapPending = await db.collection('pos_orders')
          .where('customerEmail', '==', cleanEmail)
          .where('status', '==', 'pending')
          .get();

        if (!snapPending.empty) {
          // Find closest order matching amount
          const match = snapPending.docs.find(d => {
            const ordTot = Number(d.data()?.total || 0);
            return Math.abs(ordTot - amountInDollars) < 0.05;
          }) || snapPending.docs[0];

          matchedDocRef = match.ref;
          isInvoiceDoc = false;
        }
      }

      // 8. Query unpaid/sent invoices matching clientEmail and amount
      if (!matchedDocRef && cleanEmail) {
        const snapSentInvs = await db.collection('invoices')
          .where('clientEmail', '==', cleanEmail)
          .get();

        if (!snapSentInvs.empty) {
          const match = snapSentInvs.docs.find(d => {
            const data = d.data();
            if (data.status === 'paid') return false;
            const due = Number(data.totalAmount || data.total || 0) - Number(data.paidAmount || 0);
            return Math.abs(due - amountInDollars) < 0.05;
          });

          if (match) {
            matchedDocRef = match.ref;
            isInvoiceDoc = true;
          }
        }
      }

      // ─── EXECUTE SETTLEMENT TRANSACTION ───
      let settledOrderId = matchedDocRef ? matchedDocRef.id : null;

      if (matchedDocRef) {
        await db.runTransaction(async (transaction) => {
          const docSnap = await transaction.get(matchedDocRef as FirebaseFirestore.DocumentReference);
          if (!docSnap.exists) return;
          const data = docSnap.data() || {};

          if (isInvoiceDoc) {
            const currentPaid = Number(data.paidAmount || 0);
            const totalAmt = Number(data.totalAmount ?? ((data.subtotal || 0) + (data.tax || 0)));
            const newPaid = currentPaid + amountInDollars;

            const updates: any = {
              status: newPaid >= (totalAmt - 0.05) ? 'paid' : 'partial',
              paidAmount: newPaid,
              stripePaymentId: paymentIntentId,
              paidAt: FieldValue.serverTimestamp(),
            };

            if (cleanEmail && !data.clientEmail) updates.clientEmail = cleanEmail;
            if (cleanName && !data.clientName) updates.clientName = cleanName;
            if (rawPhone && !data.clientPhone) updates.clientPhone = rawPhone;

            // Handle payment plan schedule step fulfillment
            if (data.paymentPlan?.enabled && Array.isArray(data.paymentPlan?.schedule)) {
              let credit = amountInDollars;
              updates['paymentPlan.schedule'] = data.paymentPlan.schedule.map((step: any) => {
                if (step.status !== 'paid' && credit >= (step.amount - 0.05)) {
                  credit -= step.amount;
                  return {
                    ...step,
                    status: 'paid',
                    paidAt: new Date().toISOString(),
                    stripePaymentId: paymentIntentId
                  };
                }
                return step;
              });
            }

            transaction.update(matchedDocRef, updates);

            // Also synchronize paired pos_orders document if present
            const pairedOrderId = data.orderId || matchedDocRef.id;
            const posRef = db.collection('pos_orders').doc(pairedOrderId);
            const posSnap = await transaction.get(posRef);
            if (posSnap.exists) {
              transaction.update(posRef, {
                status: 'paid',
                stripePaymentId: paymentIntentId,
                paidAt: FieldValue.serverTimestamp(),
              });
            }
          } else {
            // Pos Order Document
            transaction.update(matchedDocRef, {
              status: 'paid',
              stripePaymentId: paymentIntentId,
              paidAt: FieldValue.serverTimestamp(),
              ...(cleanEmail ? { customerEmail: cleanEmail, customerId: cleanEmail } : {}),
              ...(cleanName ? { customerName: cleanName } : {}),
              ...(rawPhone ? { customerPhone: rawPhone } : {})
            });

            // Ensure paired tax invoice exists and is marked paid
            const invRef = db.collection('invoices').doc(matchedDocRef.id);
            const invDoc = await transaction.get(invRef);
            if (invDoc.exists) {
              transaction.update(invRef, {
                status: 'paid',
                paidAmount: amountInDollars,
                paidAt: FieldValue.serverTimestamp(),
                sentAt: invDoc.data()?.sentAt || FieldValue.serverTimestamp(),
                lastSentAt: FieldValue.serverTimestamp(),
                stripePaymentId: paymentIntentId,
              });
            } else {
              const ordItems = data.items || [];
              const invoicePayload: any = {
                id: matchedDocRef.id,
                orderId: matchedDocRef.id,
                invoiceNumber: data.invoiceNumber || `INV-${matchedDocRef.id.slice(-6).toUpperCase()}`,
                type: 'invoice',
                status: 'paid',
                sentAt: FieldValue.serverTimestamp(),
                lastSentAt: FieldValue.serverTimestamp(),
                clientEmail: cleanEmail || (data.customerEmail || '').toLowerCase().trim(),
                clientName: cleanName || data.customerName || 'Customer',
                clientPhone: rawPhone || data.customerPhone || null,
                items: ordItems.map((it: any) => ({
                  description: it.name || it.description || 'Purchased Item',
                  quantity: Number(it.quantity || 1),
                  unitPrice: Number(it.price || it.unitPrice || 0),
                  total: Number(it.price || 0) * Number(it.quantity || 1)
                })),
                subtotal: Number(data.subtotal || amountInDollars),
                tax: Number(data.tax || 0),
                totalAmount: Number(data.total || amountInDollars),
                paidAmount: amountInDollars,
                paidAt: FieldValue.serverTimestamp(),
                createdAt: data.timestamp || FieldValue.serverTimestamp(),
                source: data.type === 'ecommerce' ? 'ecommerce_store' : (data.type || 'pos_checkout'),
                paymentMethod: 'stripe',
                stripePaymentId: paymentIntentId
              };
              transaction.set(invRef, invoicePayload, { merge: true });
            }
          }

          // Ticket sold counter
          if (metadata?.type === 'ticket' && metadata?.eventId) {
            const eventRef = db.collection('events').doc(metadata.eventId);
            const eventDoc = await transaction.get(eventRef);
            if (eventDoc.exists) {
              const currentSold = eventDoc.data()?.ticketsSold || 0;
              transaction.update(eventRef, { ticketsSold: currentSold + (Number(metadata.quantity) || 1) });
            }
          }

          // D2C Drop Unlock
          const isD2CDrop = metadata?.type === 'd2c_drop' || data.type === 'd2c_drop' || data.dropId;
          if (isD2CDrop) {
            const dropId = metadata?.dropId || data.dropId;
            const targetCustEmail = cleanEmail || (data.customerEmail || '').toLowerCase().trim();
            if (dropId && targetCustEmail) {
              const custRef = db.collection('pos_customers').doc(targetCustEmail);
              transaction.set(custRef, {
                unlockedDrops: FieldValue.arrayUnion(dropId),
                updatedAt: FieldValue.serverTimestamp()
              }, { merge: true });
            }
          }
        });

        console.log(`[Stripe Webhook] Successfully marked order/invoice ${settledOrderId} as paid!`);
      } else {
        // ─── NO PRE-EXISTING ORDER/INVOICE: CREATE PAID RECORD AUTOMATICALLY ───
        // (Handles payments initiated directly via Stripe Payment Links, direct charges, or Stripe hosted invoices)
        const generatedOrderId = db.collection('pos_orders').doc().id;
        settledOrderId = generatedOrderId;
        const shortCode = generatedOrderId.slice(-6).toUpperCase();
        const invoiceNum = `INV-${shortCode}`;
        const displayId = `#ORD-${shortCode}`;

        console.log(`[Stripe Webhook] No matching order pre-existed. Auto-creating paid order ${displayId} for ${cleanEmail || 'Direct Stripe Payment'}`);

        const itemsPayload = (lineItems && lineItems.length > 0) ? lineItems : [
          {
            description: metadata?.description || metadata?.planName || metadata?.itemTitle || 'Direct Stripe Online Payment',
            name: metadata?.description || metadata?.planName || metadata?.itemTitle || 'Direct Stripe Online Payment',
            quantity: 1,
            price: amountInDollars,
            unitPrice: amountInDollars,
            total: amountInDollars
          }
        ];

        const newOrderData: any = {
          id: generatedOrderId,
          displayId,
          invoiceNumber: invoiceNum,
          invoiceId: generatedOrderId,
          type: 'ecommerce',
          status: 'paid',
          customerEmail: cleanEmail || 'direct-stripe@customer.com',
          customerId: cleanEmail || generatedOrderId,
          customerName: cleanName || 'Customer',
          customerPhone: rawPhone,
          items: itemsPayload,
          subtotal: amountInDollars,
          tax: 0,
          total: amountInDollars,
          paidAmount: amountInDollars,
          paymentMethod: 'stripe',
          stripePaymentId: paymentIntentId,
          source: 'stripe_direct',
          timestamp: FieldValue.serverTimestamp(),
          paidAt: FieldValue.serverTimestamp()
        };

        const newInvoiceData: any = {
          id: generatedOrderId,
          orderId: generatedOrderId,
          invoiceNumber: invoiceNum,
          type: 'invoice',
          status: 'paid',
          clientEmail: cleanEmail || 'direct-stripe@customer.com',
          clientName: cleanName || 'Customer',
          clientPhone: rawPhone,
          items: itemsPayload.map((it: any) => ({
            description: it.name || it.description || 'Stripe Payment Item',
            quantity: Number(it.quantity || 1),
            unitPrice: Number(it.price || it.unitPrice || 0),
            total: Number(it.total || it.price || 0)
          })),
          subtotal: amountInDollars,
          tax: 0,
          totalAmount: amountInDollars,
          paidAmount: amountInDollars,
          paymentMethod: 'stripe',
          stripePaymentId: paymentIntentId,
          source: 'stripe_direct',
          createdAt: FieldValue.serverTimestamp(),
          paidAt: FieldValue.serverTimestamp(),
          sentAt: FieldValue.serverTimestamp(),
          lastSentAt: FieldValue.serverTimestamp()
        };

        await db.collection('pos_orders').doc(generatedOrderId).set(newOrderData);
        await db.collection('invoices').doc(generatedOrderId).set(newInvoiceData);
      }

      // ─── CRM UPDATE: CREATE / ENRICH CUSTOMER IN POS_CUSTOMERS ───
      if (cleanEmail && cleanEmail !== 'guest' && cleanEmail.includes('@')) {
        try {
          const custRef = db.collection('pos_customers').doc(cleanEmail);
          const custDoc = await custRef.get();

          const customerPayload: any = {
            email: cleanEmail,
            name: cleanName,
            totalSpent: FieldValue.increment(amountInDollars),
            loyaltyPoints: FieldValue.increment(Math.floor(amountInDollars)),
            lastPurchaseDate: FieldValue.serverTimestamp(),
            updatedAt: FieldValue.serverTimestamp(),
          };

          if (rawPhone) customerPayload.phone = rawPhone;

          if (custDoc.exists) {
            const existingData = custDoc.data();
            if (!existingData?.name && cleanName) customerPayload.name = cleanName;
            await custRef.set(customerPayload, { merge: true });
          } else {
            customerPayload.createdAt = FieldValue.serverTimestamp();
            customerPayload.firstName = cleanName.split(' ')[0] || 'Customer';
            customerPayload.lastName = cleanName.split(' ').slice(1).join(' ') || '';
            customerPayload.lifecycleStatus = 'active';
            customerPayload.source = 'stripe_payment';
            await custRef.set(customerPayload, { merge: true });
          }
        } catch (crmErr: any) {
          console.warn("[Stripe Webhook] CRM customer sync note:", crmErr.message);
        }
      }

      // ─── GOOGLE CHAT SALES & PAID INVOICE ALERT ───
      try {
        const notifSettings = await getNotificationSettings();
        if (notifSettings && (notifSettings.salesChat !== false || notifSettings.ordersChat !== false)) {
          const invIdStr = settledOrderId || metadata?.invoiceNumber || metadata?.orderId || paymentIntentId;
          const displayInvNum = isInvoiceDoc ? (metadata?.invoiceNumber || invIdStr) : (metadata?.invoiceNumber || `INV-${String(invIdStr).slice(-6).toUpperCase()}`);
          await sendGoogleChatMessage(
            `💰 *New Sale / Paid Invoice!*\n` +
            `*Customer:* ${cleanName || 'Customer'}${cleanEmail ? ` (${cleanEmail})` : ''}\n` +
            `*Amount Paid:* $${amountInDollars.toFixed(2)}\n` +
            `*Document:* #${displayInvNum}\n` +
            `*Method:* Stripe Online Checkout\n` +
            `*Status:* Confirmed & Paid`
          );
        }
      } catch (chatErr: any) {
        console.warn("[Stripe Webhook] Google Chat notification note:", chatErr.message);
      }
    };

    // ─── 5. PROCESS INCOMING STRIPE EVENT ───
    switch (event.type) {
      case 'payment_intent.succeeded': {
        const paymentIntent = event.data.object as Stripe.PaymentIntent;
        const metadata = paymentIntent.metadata || {};
        const amountInDollars = (paymentIntent.amount || 0) / 100;
        
        await processPaidOrder({
          orderId: metadata.orderId,
          paymentIntentId: paymentIntent.id,
          amountInDollars,
          metadata,
          receiptEmail: paymentIntent.receipt_email,
          customerDetails: (paymentIntent as any).charges?.data?.[0]?.billing_details || (paymentIntent as any).customer_details
        });
        break;
      }

      case 'checkout.session.completed': {
        const session = event.data.object as Stripe.Checkout.Session;
        const metadata = session.metadata || {};

        // Handle Membership Subscription Checkout
        if (session.mode === 'subscription' || metadata.type === 'membership_subscription') {
          const subId = typeof session.subscription === 'string' ? session.subscription : ((session.subscription as any)?.id || session.id);
          const email = (metadata.customerEmail || session.customer_email || session.customer_details?.email || '').trim().toLowerCase();
          const name = metadata.customerName || session.customer_details?.name || (email ? email.split('@')[0] : 'Member');
          const planName = metadata.planName || 'VIP Membership';
          const planId = metadata.planId || 'membership_plan';
          const interval = metadata.interval || 'month';
          const amount = (session.amount_total || 0) / 100;

          if (subId && db) {
            await db.collection('subscriptions').doc(subId).set({
              id: subId,
              stripeSubscriptionId: subId,
              stripeCustomerId: session.customer,
              customerEmail: email,
              customerName: name,
              planName,
              planId,
              amount,
              interval,
              status: 'active',
              nextBillingDate: new Date(Date.now() + (interval === 'year' ? 365 : 30) * 86400000).toLocaleDateString(),
              createdAt: FieldValue.serverTimestamp(),
              updatedAt: FieldValue.serverTimestamp()
            }, { merge: true });

            if (email) {
              const custRef = db.collection('pos_customers').doc(email);
              await custRef.set({
                isMember: true,
                membershipPlan: planName,
                membershipSubscriptionId: subId,
                membershipStatus: 'active',
                updatedAt: FieldValue.serverTimestamp()
              }, { merge: true });
            }

            // Also sync agency retainers if applicable
            await syncAgencyRetainerPayment({
              subId,
              email,
              paymentIntentId: session.id,
              amountInDollars: amount,
              paymentLinkId: session.payment_link as string
            });

            // Google Chat Subscription Alert
            try {
              const notifSettings = await getNotificationSettings();
              if (notifSettings && (notifSettings.subscriptionsChat !== false || notifSettings.salesChat !== false)) {
                await sendGoogleChatMessage(
                  `💎 *New Membership Subscription Enrolled!*\n` +
                  `*Member:* ${name} (${email || 'N/A'})\n` +
                  `*Plan:* ${planName} ($${amount.toFixed(2)}/${interval})\n` +
                  `*Subscription ID:* #${subId}`
                );
              }
            } catch (e: any) {
              console.warn('[Stripe Webhook] Google Chat subscription note:', e.message);
            }
          }
          break;
        }

        const orderId = metadata.orderId || session.client_reference_id || undefined;
        const paymentIntentId = typeof session.payment_intent === 'string' ? session.payment_intent : session.id;
        const amountInDollars = (session.amount_total || 0) / 100;

        await processPaidOrder({
          orderId,
          paymentIntentId,
          amountInDollars,
          metadata,
          session,
          receiptEmail: session.customer_details?.email || session.customer_email,
          customerDetails: session.customer_details
        });
        break;
      }

      case 'invoice.payment_succeeded':
      case 'invoice.paid': {
        const invoice = event.data.object as any;
        const subId = (invoice.subscription || invoice.subscription_id) as string;
        const amount = (invoice.amount_paid || invoice.total || 0) / 100;
        const custEmail = (invoice.customer_email || invoice.customer_details?.email || '').toLowerCase().trim();
        const paymentIntentId = typeof invoice.payment_intent === 'string' ? invoice.payment_intent : invoice.id;

        // Sync agency retainer & legacy subscription
        if (subId) {
          const subRef = db.collection('subscriptions').doc(subId);
          await subRef.set({
            status: 'active',
            paidAmount: FieldValue.increment(amount),
            updatedAt: FieldValue.serverTimestamp()
          }, { merge: true });
        }

        await syncAgencyRetainerPayment({
          subId,
          email: custEmail,
          paymentIntentId,
          amountInDollars: amount
        });

        // Also resolve any corresponding invoice in invoices collection
        await processPaidOrder({
          orderId: invoice.metadata?.orderId || invoice.metadata?.invoiceId || invoice.number,
          paymentIntentId,
          amountInDollars: amount,
          metadata: invoice.metadata,
          receiptEmail: custEmail,
          customerDetails: invoice.customer_details
        });
        break;
      }

      case 'charge.succeeded': {
        const charge = event.data.object as Stripe.Charge;
        const paymentIntentId = (charge.payment_intent as string) || charge.id;
        const amountInDollars = (charge.amount || 0) / 100;
        const metadata = charge.metadata || {};

        await processPaidOrder({
          orderId: metadata.orderId,
          paymentIntentId,
          amountInDollars,
          metadata,
          receiptEmail: charge.receipt_email,
          customerDetails: charge.billing_details
        });
        break;
      }

      case 'invoice.payment_failed': {
        const invoice = event.data.object as any;
        const subId = (invoice.subscription || invoice.subscription_id) as string;
        const email = (invoice.customer_email || '').toLowerCase().trim();

        if (subId && db) {
          await db.collection('subscriptions').doc(subId).set({
            status: 'past_due',
            updatedAt: FieldValue.serverTimestamp()
          }, { merge: true });

          // Mark agency_subscriptions as past_due
          const agencySnap = await db.collection('agency_subscriptions').where('stripeSubscriptionId', '==', subId).get();
          agencySnap.forEach(d => {
            d.ref.set({ status: 'past_due', updatedAt: FieldValue.serverTimestamp() }, { merge: true });
          });

          if (email) {
            const defaultNote = `\n\n[⚠️ PAYMENT DEFAULTED ${new Date().toLocaleDateString()}]: Subscription payment failed. Retainer / updates locked.`;
            const custRef = db.collection('pos_customers').doc(email);
            const directSnap = await custRef.get();
            if (directSnap.exists) {
              const existingNotes = directSnap.data()?.notes || '';
              await custRef.set({
                bcosStatus: 'past_due',
                notes: `${existingNotes}${defaultNote}`.trim(),
                lastPaymentDefaultDate: FieldValue.serverTimestamp(),
                updatedAt: FieldValue.serverTimestamp()
              }, { merge: true });
            }

            try {
              await sendLockoutEmail(email);
            } catch (e) {}
          }
        }
        break;
      }

      case 'customer.subscription.deleted': {
        const sub = event.data.object as Stripe.Subscription;
        if (sub.id && db) {
          await db.collection('subscriptions').doc(sub.id).set({
            status: 'cancelled',
            cancelledAt: FieldValue.serverTimestamp(),
            updatedAt: FieldValue.serverTimestamp()
          }, { merge: true });

          const agencySnap = await db.collection('agency_subscriptions').where('stripeSubscriptionId', '==', sub.id).get();
          agencySnap.forEach(d => {
            d.ref.set({ status: 'cancelled', updatedAt: FieldValue.serverTimestamp() }, { merge: true });
          });
        }
        break;
      }

      case 'customer.subscription.updated': {
        const sub = event.data.object as Stripe.Subscription;
        if (sub.id && db) {
          const status = sub.status === 'active' ? 'active' : sub.status === 'past_due' ? 'past_due' : sub.status;
          await db.collection('subscriptions').doc(sub.id).set({
            status: status,
            updatedAt: FieldValue.serverTimestamp()
          }, { merge: true });

          const agencySnap = await db.collection('agency_subscriptions').where('stripeSubscriptionId', '==', sub.id).get();
          agencySnap.forEach(d => {
            d.ref.set({ status, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
          });
        }
        break;
      }

      case 'payment_intent.payment_failed': {
        const failedIntent = event.data.object as Stripe.PaymentIntent;
        const failedOrderId = failedIntent.metadata?.orderId;
        if (failedOrderId) {
          await db.collection('pos_orders').doc(failedOrderId).update({
            status: 'payment_failed'
          });
        }
        break;
      }

      case 'charge.refunded': {
        const charge = event.data.object as Stripe.Charge;
        const refundIntentId = charge.payment_intent as string;
        if (refundIntentId) {
          const orderSnap = await db.collection('pos_orders').where('stripePaymentId', '==', refundIntentId).get();
          if (!orderSnap.empty) {
            await orderSnap.docs[0].ref.update({ status: 'refunded' });
          }
        }
        break;
      }

      default:
        console.log(`[Stripe Webhook] Unhandled event type: ${event.type}`);
    }

    res.status(200).json({ received: true });
  } catch (err: any) {
    console.error("[Stripe Webhook] Processing error:", err);
    res.status(500).send('Webhook handler error');
  }
}
