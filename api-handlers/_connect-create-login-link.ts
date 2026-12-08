import Stripe from 'stripe';

const stripe = new Stripe((process.env.STRIPE_SECRET_KEY || 'sk_test_missing') as string, {
  apiVersion: '2024-12-18.acacia' as any,
});

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  try {
    const { accountId } = req.body;
    if (!accountId) {
      return res.status(400).json({ error: 'Missing accountId parameter' });
    }
    const loginLink = await stripe.accounts.createLoginLink(accountId);
    return res.status(200).json({ url: loginLink.url });
  } catch (error: any) {
    console.error("Create Login Link error:", error);
    return res.status(400).json({ error: error.message || 'Failed to create login link' });
  }
}
