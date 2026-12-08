import Stripe from 'stripe';

const stripe = new Stripe((process.env.STRIPE_SECRET_KEY || 'sk_test_missing') as string, {
  apiVersion: '2024-12-18.acacia' as any,
});

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  try {
    const { paymentIntentId } = req.body;

    if (!paymentIntentId) {
      return res.status(400).json({ error: 'Missing paymentIntentId' });
    }

    // Issue a full refund for the payment intent
    const refund = await stripe.refunds.create({
      payment_intent: paymentIntentId,
    });

    res.status(200).json({ success: true, refund });
  } catch (err: any) {
    console.error("Refund Payment Error:", err);
    res.status(500).json({ error: err.message });
  }
}
