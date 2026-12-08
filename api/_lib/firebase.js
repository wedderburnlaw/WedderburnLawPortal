// Connects the server to Firebase with the service account key stored in Vercel.
import { initializeApp, getApps, cert } from 'firebase-admin/app';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { getAuth } from 'firebase-admin/auth';

function readServiceAccount() {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!raw) return null;
  const text = raw.trim().startsWith('{') ? raw : Buffer.from(raw, 'base64').toString('utf8');
  const parsed = JSON.parse(text);
  if (parsed.private_key) parsed.private_key = parsed.private_key.replace(/\\n/g, '\n');
  return parsed;
}

function app() {
  if (getApps().length) return getApps()[0];
  const sa = readServiceAccount();
  if (sa) return initializeApp({ credential: cert(sa), projectId: sa.project_id });
  // Local testing against the Firebase emulator.
  if (process.env.FIRESTORE_EMULATOR_HOST) {
    return initializeApp({ projectId: process.env.FIREBASE_PROJECT_ID || 'demo-wedderburn' });
  }
  throw new Error('FIREBASE_SERVICE_ACCOUNT is not set in Vercel.');
}

export const db = () => getFirestore(app());
export const auth = () => getAuth(app());
export { FieldValue };

// Write one line to the activity log. Never throws: logging must not break the action.
export async function logActivity(entry) {
  try {
    await db().collection('activity').add({ ...entry, at: FieldValue.serverTimestamp() });
  } catch (err) {
    console.error('activity log failed', err);
  }
}

// Checks the "Authorization: Bearer <token>" header from the admin dashboard.
// Returns the admin's email, or null if the caller is not an admin.
export async function requireAdmin(req) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token) return null;
  try {
    const decoded = await auth().verifyIdToken(token);
    const provider = decoded.firebase?.sign_in_provider;
    const email = (decoded.email || '').toLowerCase();
    // Microsoft (firm accounts) always; Google or email/password only once the address is verified.
    if (!email || !['microsoft.com', 'google.com', 'password'].includes(provider)) return null;
    if (provider !== 'microsoft.com' && decoded.email_verified !== true) return null;
    const adminDoc = await db().collection('admins').doc(email).get();
    return adminDoc.exists ? email : null;
  } catch {
    return null;
  }
}
