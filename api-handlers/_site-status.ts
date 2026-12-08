import { getAdminDb } from './utils/firebaseAdmin.js';
import { Request, Response } from 'express';

/**
 * Site status endpoint used by client front‑end to determine if the site should be locked.
 * Query param `repo` (optional) can be used to scope the lookup; currently it's ignored and we
 * assume a single subscription per deployment.
 */
export default async function handler(req: Request, res: Response) {
  const { repo } = req.query as { repo?: string };
  const db = getAdminDb();
  if (!db) {
    return res.status(500).json({ error: 'Database not initialized' });
  }

  try {
    // In this implementation the subscription document ID is the repo identifier if supplied,
    // otherwise we fetch the first subscription document (there should be only one per deployment).
    let subDoc;
    if (repo) {
      const snap = await db.collection('subscriptions').doc(String(repo)).get();
      if (snap.exists) subDoc = snap;
    } else {
      const snap = await db.collection('subscriptions').limit(1).get();
      if (!snap.empty) subDoc = snap.docs[0];
    }

    if (!subDoc) {
      return res.status(404).json({ error: 'Subscription not found' });
    }

    const data = subDoc.data() || {};
    const status = data.status || 'unknown';
    // Normal active status is "active"; anything else means lockout.
    const response = { status: status === 'active' ? 'active' : 'payment_required' };
    return res.status(200).json(response);
  } catch (err: any) {
    console.error('Site status error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
}
