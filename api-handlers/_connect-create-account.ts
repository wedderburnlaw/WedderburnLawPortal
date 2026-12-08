import Stripe from 'stripe';

const stripe = new Stripe((process.env.STRIPE_SECRET_KEY || 'sk_test_missing') as string, {
  apiVersion: '2024-12-18.acacia' as any,
});

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  try {
    const { email } = req.body;
    const account = await stripe.accounts.create({
      type: 'express',
      email: email,
    });
    return res.status(200).json({ accountId: account.id });
  } catch (error: any) {
    console.error("Create Connect Account error:", error);
    return res.status(400).json({ error: error.message || 'Failed to create Stripe account' });
  }
}
