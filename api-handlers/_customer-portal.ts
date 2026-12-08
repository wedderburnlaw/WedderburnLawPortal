import Stripe from 'stripe';

const stripe = new Stripe((process.env.STRIPE_SECRET_KEY || 'sk_test_missing') as string, {
  apiVersion: '2024-12-18.acacia' as any,
});

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  try {
    const { customerEmail, returnUrl } = req.body || {};
    if (!customerEmail) {
      return res.status(400).json({ error: 'customerEmail is required' });
    }

    const cleanEmail = customerEmail.trim().toLowerCase();
    const existing = await stripe.customers.list({ email: cleanEmail, limit: 1 });

    if (!existing.data || existing.data.length === 0) {
      return res.status(404).json({ error: 'No active Stripe customer found for this email.' });
    }

    const origin = returnUrl || req.headers.origin || process.env.VITE_APP_URL || 'https://seventy1.net';
    const portalSession = await stripe.billingPortal.sessions.create({
      customer: existing.data[0].id,
      return_url: `${origin}/portal/dashboard`
    });

    return res.status(200).json({ url: portalSession.url });
  } catch (err: any) {
    console.error('Customer billing portal error:', err);
    return res.status(500).json({ error: err.message || 'Failed to generate billing portal session' });
  }
}
