import { getAdminDb, verifyFirebaseIdToken } from './utils/firebaseAdmin.js';
import { FieldValue } from 'firebase-admin/firestore';

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  try {
    const db = getAdminDb();
    if (!db) {
      return res.status(500).json({ error: 'Admin database not initialized' });
    }

    let body = req.body;
    if (typeof body === 'string') {
      try { body = JSON.parse(body); } catch (e) {}
    }

    const { action, pageId, data } = body || {};

    if (action === 'save') {
      if (!pageId || !data) {
        return res.status(400).json({ error: 'pageId and data are required for save action' });
      }

      const pageRef = db.collection('store_pages').doc(pageId);
      const existingDoc = await pageRef.get();

      const payload: any = {
        name: (data.name || '').trim(),
        slug: (data.slug || '').trim().toLowerCase(),
        visibility: data.visibility || 'hidden',
        headline: (data.headline || '').trim(),
        description: (data.description || '').trim(),
        updatedAt: FieldValue.serverTimestamp()
      };

      if (!existingDoc.exists) {
        payload.createdAt = FieldValue.serverTimestamp();
      }

      await pageRef.set(payload, { merge: true });

      return res.status(200).json({
        success: true,
        message: 'Store page saved successfully',
        pageId
      });
    }

    if (action === 'delete') {
      if (!pageId) {
        return res.status(400).json({ error: 'pageId is required for delete action' });
      }

      await db.collection('store_pages').doc(pageId).delete();

      return res.status(200).json({
        success: true,
        message: 'Store page deleted successfully',
        pageId
      });
    }

    return res.status(400).json({ error: 'Invalid action. Supported: save, delete' });
  } catch (err: any) {
    console.error('Error in store-pages handler:', err);
    return res.status(500).json({ error: err.message || 'Internal server error' });
  }
}
