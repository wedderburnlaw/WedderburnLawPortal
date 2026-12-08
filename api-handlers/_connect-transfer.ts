import Stripe from 'stripe';

const stripe = new Stripe((process.env.STRIPE_SECRET_KEY || 'sk_test_missing') as string, {
  apiVersion: '2024-12-18.acacia' as any,
});

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  try {
    const { accountId, amount, description } = req.body;
    if (!accountId || !amount) {
      return res.status(400).json({ error: 'Missing accountId or amount parameter' });
    }
    const transfer = await stripe.transfers.create({
      amount: Math.round(amount * 100),
      currency: 'usd',
      destination: accountId,
      description: description || 'Payroll Payout',
    });
    return res.status(200).json({ success: true, transfer: transfer.id });
  } catch (error: any) {
    console.error("Connect Transfer error:", error);
    return res.status(400).json({ error: error.message || 'Failed to execute transfer' });
  }
}
