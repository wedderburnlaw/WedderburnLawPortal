import Stripe from 'stripe';

const stripe = new Stripe((process.env.STRIPE_SECRET_KEY || 'sk_test_missing') as string, {
  apiVersion: '2024-12-18.acacia' as any,
});

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  try {
    const { accountId, refreshUrl, returnUrl } = req.body;
    if (!accountId) {
      return res.status(400).json({ error: 'Missing accountId parameter' });
    }
    const accountLink = await stripe.accountLinks.create({
      account: accountId,
      refresh_url: refreshUrl,
      return_url: returnUrl,
      type: 'account_onboarding',
    });
    return res.status(200).json({ url: accountLink.url });
  } catch (error: any) {
    console.error("Create Account Link error:", error);
    return res.status(400).json({ error: error.message || 'Failed to create account link' });
  }
}
