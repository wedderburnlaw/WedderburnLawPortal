// GET /api/config — public settings the admin dashboard needs to start Firebase sign-in.
// These values are not secret (Firebase web settings are meant to be public).
import { json } from './_lib/http.js';

// FIREBASE_WEB_CONFIG may be pasted exactly as Firebase shows it, e.g.
//   const firebaseConfig = { apiKey: "…", authDomain: "…", … };
// or as plain JSON. Both work.
export function parseWebConfig(raw) {
  if (!raw) return null;
  let text = String(raw).trim();
  const a = text.indexOf('{');
  const b = text.lastIndexOf('}');
  if (a === -1 || b === -1) return null;
  text = text.slice(a, b + 1)
    .replace(/^\s*\/\/.*$/gm, '')                     // drop whole-line // comments
    .replace(/([{,]\s*)([A-Za-z_$][\w$]*)\s*:/g, '$1"$2":') // quote keys
    .replace(/'([^']*)'/g, '"$1"')                       // single → double quotes
    .replace(/,\s*}/g, '}');                             // trailing comma
  try {
    const cfg = JSON.parse(text);
    return cfg.apiKey && cfg.projectId ? cfg : null;
  } catch {
    return null;
  }
}

export default function handler(req, res) {
  return json(res, 200, { firebase: parseWebConfig(process.env.FIREBASE_WEB_CONFIG), msTenantId: process.env.MS_TENANT_ID || null });
}
