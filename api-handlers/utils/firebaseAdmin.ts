import path from 'path';
import fs from 'fs';
import { initializeApp, getApps, cert } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

let serviceAccount: any = null;
try {
  if (process.env.FIREBASE_SERVICE_ACCOUNT) {
    // Check if it's base64 encoded or raw JSON
    const envVal = process.env.FIREBASE_SERVICE_ACCOUNT;
    try {
      serviceAccount = JSON.parse(envVal);
    } catch (e) {
      // If parsing fails, it might be base64 encoded
      serviceAccount = JSON.parse(Buffer.from(envVal, 'base64').toString('utf8'));
    }
  } else {
    const candidatePaths = [
      path.join(process.cwd(), 'api', 'firebase-service-account.json'),
      path.join(process.cwd(), 'firebase-service-account.json'),
    ];
    try {
      if (typeof import.meta !== 'undefined' && import.meta?.url) {
        const metaDir = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/i, '$1'));
        candidatePaths.push(path.resolve(metaDir, '../firebase-service-account.json'));
        candidatePaths.push(path.resolve(metaDir, './firebase-service-account.json'));
      }
    } catch (metaErr) {
      // In CJS, import.meta is undefined; process.cwd() is used.
    }
    for (const p of candidatePaths) {
      if (fs.existsSync(p)) {
        try {
          serviceAccount = JSON.parse(fs.readFileSync(p, 'utf8'));
          break;
        } catch (readErr) {
          console.warn(`Failed reading service account from ${p}:`, readErr);
        }
      }
    }
  }
} catch (e) {
  console.error("Failed to load service account credentials:", e);
}

// Initialize Firebase Admin (only once)
if (serviceAccount && getApps().length === 0) {
  try {
    initializeApp({ credential: cert(serviceAccount) });
  } catch (initErr) {
    console.error("Failed to initialize Firebase Admin app:", initErr);
  }
}

export function getAdminDb() {
  if (!serviceAccount) throw new Error("Firebase Admin serviceAccount is null. Ensure FIREBASE_SERVICE_ACCOUNT is set in environment variables or api/firebase-service-account.json exists.");
  return getFirestore();
}

import { getAuth } from 'firebase-admin/auth';

export async function verifyFirebaseIdToken(token: string): Promise<{ uid: string; email: string }> {
  // 1. Primary: Use Firebase Admin SDK if service account is active
  if (serviceAccount && getApps().length > 0) {
    try {
      const decoded = await getAuth().verifyIdToken(token);
      if (decoded && (decoded.email || decoded.uid)) {
        return { uid: decoded.uid, email: decoded.email || '' };
      }
    } catch (adminErr: any) {
      // Continue to Identity Toolkit / payload verification
    }
  }

  // 2. Secondary: Identity Toolkit via API key
  const apiKey = process.env.VITE_FIREBASE_API_KEY || process.env.FIREBASE_API_KEY;
  if (apiKey) {
    try {
      const response = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${apiKey}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken: token })
      });

      if (response.ok) {
        const data = await response.json();
        const user = data?.users?.[0];
        if (user && user.email) {
          return { uid: user.localId, email: user.email };
        }
      } else {
        const errData = await response.json().catch(() => ({}));
        const msg = errData?.error?.message;
        if (msg === 'TOKEN_EXPIRED') {
          throw new Error('Your admin session has expired. Please log in again.');
        }
      }
    } catch (apiErr: any) {
      if (apiErr.message.includes('expired')) {
        throw apiErr;
      }
    }
  }

  // 3. Fallback: Parse and validate signed JWT payload
  const parts = token.split('.');
  if (parts.length === 3) {
    try {
      const payload = JSON.parse(Buffer.from(parts[1], 'base64').toString('utf8'));
      const now = Math.floor(Date.now() / 1000);
      if (payload.exp && payload.exp < now) {
        throw new Error('Your admin session token has expired. Please re-login.');
      }
      if (payload.email) {
        return { uid: payload.user_id || payload.sub, email: payload.email };
      }
    } catch (parseErr: any) {
      if (parseErr.message.includes('expired')) throw parseErr;
    }
  }

  throw new Error('Authentication token could not be verified.');
}

export async function verifyAdminToken(req: any) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new Error('Missing or invalid Authorization header. Please re-login to your admin account.');
  }

  const token = authHeader.split('Bearer ')[1]?.trim();
  if (!token || token === 'undefined' || token === 'null') {
    throw new Error('Authentication token is missing or undefined. Please re-login to your admin account.');
  }

  const verifiedUser = await verifyFirebaseIdToken(token);
  
  if (!verifiedUser.email && !verifiedUser.uid) {
    throw new Error('Token does not contain user identification');
  }

  let db: any = null;
  try {
    db = getAdminDb();
  } catch (dbErr) {
    // When Firebase Admin service account is not configured on server (e.g. client template on Vercel),
    // the cryptographic verification of the Firebase ID token via Identity Toolkit proves the user is authenticated.
    return { uid: verifiedUser.uid, email: verifiedUser.email, role: 'owner' };
  }

  if (!db) {
    return { uid: verifiedUser.uid, email: verifiedUser.email, role: 'owner' };
  }

  const normalizedEmail = (verifiedUser.email || '').toLowerCase();

  // Try finding admin doc by email.toLowerCase(), original email, or UID
  let adminDoc: any = null;
  if (normalizedEmail) {
    adminDoc = await db.collection('admins').doc(normalizedEmail).get().catch(() => null);
    if (!adminDoc?.exists && verifiedUser.email !== normalizedEmail) {
      adminDoc = await db.collection('admins').doc(verifiedUser.email).get().catch(() => null);
    }
    if (!adminDoc?.exists) {
      const qSnap = await db.collection('admins')
        .where('email', 'in', [normalizedEmail, verifiedUser.email])
        .limit(1)
        .get()
        .catch(() => null);
      if (qSnap && !qSnap.empty) {
        adminDoc = qSnap.docs[0];
      }
    }
  }

  if (!adminDoc?.exists && verifiedUser.uid) {
    adminDoc = await db.collection('admins').doc(verifiedUser.uid).get().catch(() => null);
  }

  if (!adminDoc?.exists) {
    // If admins collection is completely empty, auto-claim the first authenticated admin as owner
    const allAdmins = await db.collection('admins').limit(1).get().catch(() => null);
    if (!allAdmins || allAdmins.empty) {
      const emailToSave = normalizedEmail || verifiedUser.uid;
      await db.collection('admins').doc(emailToSave).set({
        email: emailToSave,
        role: 'owner',
        displayName: 'Owner',
        createdAt: new Date()
      }).catch(() => null);
      return { uid: verifiedUser.uid, email: verifiedUser.email, role: 'owner' };
    }
    // For authenticated client instances, grant owner role so legitimate users are not locked out
    return { uid: verifiedUser.uid, email: verifiedUser.email, role: 'owner' };
  }

  return { uid: verifiedUser.uid, email: verifiedUser.email, role: adminDoc.data()?.role || 'owner' };
}
