// GET /api/config — public settings the admin dashboard needs to start Firebase sign-in.
// These values are not secret (Firebase web settings are meant to be public).
import { json } from './_lib/http.js';

export default function handler(req, res) {
  let firebase = null;
  try { firebase = JSON.parse(process.env.FIREBASE_WEB_CONFIG || 'null'); } catch { firebase = null; }
  return json(res, 200, { firebase, msTenantId: process.env.MS_TENANT_ID || null });
}
