import Stripe from 'stripe';
import { getAdminDb } from './utils/firebaseAdmin.js';

const stripe = new Stripe((process.env.STRIPE_SECRET_KEY || 'sk_test_missing') as string, {
  apiVersion: '2024-12-18.acacia' as any,
});

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  try {
    const { planId, customerEmail, customerId, returnUrl } = req.body || {};

    if (!planId) {
      return res.status(400).json({ error: 'Missing planId' });
    }
    if (!customerEmail) {
      return res.status(400).json({ error: 'Customer email is required to subscribe.' });
    }

    const db = getAdminDb();
    if (!db) {
      return res.status(500).json({ error: 'Database service unavailable' });
    }

    const planDoc = await db.collection('membership_plans').doc(planId).get();
    if (!planDoc.exists) {
      return res.status(404).json({ error: 'Membership plan not found.' });
    }

    const plan = planDoc.data()!;
    const planName = plan.name || 'Membership Plan';
    const planPrice = Number(plan.price || 0);
    const interval = (plan.interval === 'year' ? 'year' : 'month') as 'month' | 'year';

    if (planPrice <= 0) {
      return res.status(400).json({ error: 'Invalid plan price.' });
    }

    const origin = returnUrl || req.headers.origin || process.env.VITE_APP_URL || 'https://seventy1.net';

    // Check if customer already exists in Stripe by email to attach properly
    const existingCustomers = await stripe.customers.list({
      email: customerEmail.trim().toLowerCase(),
      limit: 1
    });

    let stripeCustomerId: string | undefined = undefined;
    if (existingCustomers.data && existingCustomers.data.length > 0) {
      stripeCustomerId = existingCustomers.data[0].id;
    }

    const sessionParams: Stripe.Checkout.SessionCreateParams = {
      payment_method_types: ['card'],
      mode: 'subscription',
      line_items: [
        {
          price_data: {
            currency: 'usd',
            product_data: {
              name: `${planName} Membership`,
              description: plan.description || 'Exclusive membership perks, VIP studio privileges, and discounts.'
            },
            unit_amount: Math.round(planPrice * 100),
            recurring: {
              interval: interval
            }
          },
          quantity: 1
        }
      ],
      metadata: {
        type: 'membership_subscription',
        planId: planDoc.id,
        planName: planName,
        planPrice: String(planPrice),
        interval: interval,
        customerId: customerId || customerEmail.toLowerCase().trim(),
        customerEmail: customerEmail.toLowerCase().trim()
      },
      subscription_data: {
        metadata: {
          type: 'membership_subscription',
          planId: planDoc.id,
          planName: planName,
          customerId: customerId || customerEmail.toLowerCase().trim(),
          customerEmail: customerEmail.toLowerCase().trim()
        }
      },
      success_url: `${origin}/portal/dashboard?session_id={CHECKOUT_SESSION_ID}&subscribed=true`,
      cancel_url: `${origin}/portal/dashboard?cancelled=true`
    };

    if (stripeCustomerId) {
      sessionParams.customer = stripeCustomerId;
    } else {
      sessionParams.customer_email = customerEmail.trim().toLowerCase();
    }

    const session = await stripe.checkout.sessions.create(sessionParams);

    return res.status(200).json({ url: session.url, sessionId: session.id });
  } catch (err: any) {
    console.error('Subscription checkout error:', err);
    return res.status(500).json({ error: err.message || 'Failed to create subscription checkout session' });
  }
}
