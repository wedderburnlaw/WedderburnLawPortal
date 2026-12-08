import { getAdminDb, verifyFirebaseIdToken } from './utils/firebaseAdmin.js';

export default async function handler(req: any, res: any) {
  // Allow GET to check status (does system have an owner)
  if (req.method === 'GET') {
    try {
      const db = getAdminDb();
      const existingAdmins = await db.collection('admins').limit(1).get();
      return res.status(200).json({
        hasOwner: !existingAdmins.empty
      });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Authentication required. Please log in first.' });
    }

    const token = authHeader.split('Bearer ')[1]?.trim();
    const verifiedUser = await verifyFirebaseIdToken(token);
    if (!verifiedUser?.email) {
      return res.status(400).json({ error: 'User does not have an associated email address.' });
    }

    const db = getAdminDb();
    const adminsRef = db.collection('admins');

    // Safety check: Only allow claiming if the admins collection has NO documents yet
    const existingAdmins = await adminsRef.limit(1).get();
    if (!existingAdmins.empty) {
      return res.status(403).json({
        error: 'An Owner already exists for this system. Please contact the existing Owner to invite you.'
      });
    }

    const email = verifiedUser.email.toLowerCase();
    const displayName = (req.body?.displayName || 'Owner').trim();

    await adminsRef.doc(email).set({
      email: email,
      role: 'owner',
      displayName: displayName,
      status: 'online',
      requiresPasswordChange: false,
      createdAt: new Date().toISOString()
    });

    return res.status(200).json({
      success: true,
      message: "Account " + email + " has been successfully initialized as the Sovereign Owner!",
      role: 'owner',
      email: email
    });
  } catch (error: any) {
    console.error('Error claiming owner account:', error);
    return res.status(500).json({ error: error.message || 'Failed to claim owner account' });
  }
}
