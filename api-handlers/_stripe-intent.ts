import Stripe from 'stripe';
import { getAdminDb } from './utils/firebaseAdmin.js';

// Initialize Stripe with the secret key
const stripe = new Stripe((process.env.STRIPE_SECRET_KEY || 'sk_test_missing') as string, {
  apiVersion: '2024-12-18.acacia' as any, // latest version
});

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  try {
    const db = getAdminDb();
    
    let { orderId, metadata, quantity } = req.body;
    if (!metadata) metadata = {};

    let amount = 0;
    let finalOrderId = orderId;
    let customerEmail = (metadata?.email || metadata?.customerEmail || req.body?.email || req.body?.customerEmail || '').trim().toLowerCase();

    if (metadata?.type === 'invoice' || metadata?.invoiceId) {
      // Securely fetch invoice total
      const invId = metadata.invoiceId || orderId;
      if (!invId) {
        return res.status(400).json({ error: "Missing invoice ID" });
      }

      let invoiceDoc = await db.collection('invoices').doc(invId).get();
      if (!invoiceDoc.exists) {
        // Query by invoiceNumber in case invId is an invoiceNumber (e.g. INV-123456)
        const qSnap = await db.collection('invoices').where('invoiceNumber', '==', invId).limit(1).get();
        if (!qSnap.empty) {
          invoiceDoc = qSnap.docs[0];
        }
      }

      if (!invoiceDoc.exists) {
        return res.status(404).json({ error: "Invoice not found" });
      }

      const invoiceData = invoiceDoc.data();
      if (invoiceData?.status === 'paid') {
        return res.status(400).json({ error: "Invoice is already paid." });
      }

      const totalAmount = Number(invoiceData?.totalAmount ?? ((invoiceData?.subtotal || 0) + (invoiceData?.tax || 0)));
      const paidAmount = Number(invoiceData?.paidAmount || 0);
      const balanceDue = totalAmount > paidAmount ? (totalAmount - paidAmount) : totalAmount;
      const depositRequired = Number(invoiceData?.depositAmount || 0);

      // Support custom payment amount, deposit payment, or full balance
      let payableAmount = balanceDue;
      const requestedAmount = Number(req.body.paymentAmount);
      const paymentType = req.body.paymentType; // 'deposit' | 'full' | 'custom'

      if (paymentType === 'deposit' && depositRequired > 0 && paidAmount === 0) {
        payableAmount = Math.min(balanceDue, depositRequired);
      } else if (!isNaN(requestedAmount) && requestedAmount > 0) {
        // Enforce valid bounds: cannot exceed remaining balance
        if (requestedAmount > balanceDue) {
          return res.status(400).json({ error: `Payment amount ($${requestedAmount.toFixed(2)}) cannot exceed remaining balance ($${balanceDue.toFixed(2)}).` });
        }
        // If a mobilization deposit was required and no prior payment was made, enforce deposit as the floor
        if (depositRequired > 0 && paidAmount === 0 && requestedAmount < depositRequired && requestedAmount < balanceDue) {
          return res.status(400).json({ error: `Initial payment must be at least the mobilization deposit amount of $${depositRequired.toFixed(2)}.` });
        }
        payableAmount = requestedAmount;
      }

      amount = payableAmount;
      finalOrderId = invoiceDoc.id;
      metadata.orderId = invoiceDoc.id;
      metadata.invoiceId = invoiceDoc.id;
      metadata.invoiceNumber = invoiceData?.invoiceNumber;
      metadata.type = 'invoice';
      metadata.paymentAmount = amount.toString();
      metadata.isPartialPayment = (amount < balanceDue).toString();
      metadata.remainingBalance = Math.max(0, balanceDue - amount).toString();
      if (invoiceData?.clientEmail && !customerEmail) {
        customerEmail = invoiceData.clientEmail.trim().toLowerCase();
      }

    } else if (metadata?.type === 'ticket' && metadata.eventId) {
      // Securely fetch event price
      const eventDoc = await db.collection('events').doc(metadata.eventId).get();
      if (!eventDoc.exists) {
        return res.status(404).json({ error: "Event not found" });
      }
      
      const eventData = eventDoc.data();
      const ticketQty = parseInt(quantity) || 1;
      amount = (eventData?.price || 0) * ticketQty;
      
      // Pass the quantity to the webhook so it knows how many tickets to generate/increment
      metadata.quantity = ticketQty;

      // Generate a new orderId for the ticket so the frontend can show the QR code
      finalOrderId = db.collection('pos_orders').doc().id;
      metadata.orderId = finalOrderId;
      metadata.eventTitle = eventData.title || 'Unknown Event';

    } else if (metadata?.type === 'angel_backing' || metadata?.type === 'patron_backing' || (!orderId && (req.body.amount || req.body.paymentAmount))) {
      const parsedAmount = Number(req.body.amount || req.body.paymentAmount);
      if (isNaN(parsedAmount) || parsedAmount < 1) {
        return res.status(400).json({ error: "Backing amount must be at least $1.00." });
      }
      amount = parsedAmount;
      finalOrderId = db ? db.collection('pos_orders').doc().id : `patron_${Date.now()}`;
      if (!metadata) metadata = {};
      metadata.orderId = finalOrderId;
      metadata.type = metadata?.type || 'angel_backing';
    } else if (orderId) {
      // Securely fetch store order total
      const orderDoc = await db.collection('pos_orders').doc(orderId).get();
      
      if (!orderDoc.exists) {
        return res.status(404).json({ error: "Order not found" });
      }

      const orderData = orderDoc.data();
      
      if (orderData?.status !== 'pending') {
        return res.status(400).json({ error: "Order is no longer pending or already paid." });
      }

      amount = orderData?.total;
      metadata.orderId = orderId;
      if (orderData?.type && !metadata.type) metadata.type = orderData.type;
      if (orderData?.dropId && !metadata.dropId) metadata.dropId = orderData.dropId;
      if (orderData?.customerEmail && !metadata.email) metadata.email = orderData.customerEmail;
      if ((orderData?.customerEmail || orderData?.clientEmail) && !customerEmail) {
        customerEmail = (orderData.customerEmail || orderData.clientEmail).trim().toLowerCase();
      }
    } else {
      return res.status(400).json({ error: "Missing orderId, invoiceId, or valid ticket metadata" });
    }

    if (!amount || amount <= 0) {
      return res.status(400).json({ error: "Invalid order amount" });
    }

    // Create a PaymentIntent with the order amount and currency
    const paymentIntent = await stripe.paymentIntents.create({
      amount: Math.round(amount * 100), // Stripe requires amount in cents
      currency: 'usd',
      metadata: { 
        ...metadata, 
        orderId: finalOrderId,
        email: customerEmail || metadata?.email || '',
        customerEmail: customerEmail || metadata?.customerEmail || '',
        customerId: customerEmail || metadata?.customerId || ''
      },
      ...(customerEmail ? { receipt_email: customerEmail } : {})
    });

    res.status(200).json({
      clientSecret: paymentIntent.client_secret,
      id: paymentIntent.id,
      orderId: finalOrderId
    });
  } catch (err: any) {
    console.error("Stripe Intent Error:", err);
    res.status(500).json({ error: err.message });
  }
}
