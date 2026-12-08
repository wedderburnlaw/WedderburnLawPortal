// POST /api/client — client login ("Your appointments"). No passwords: we email a sign-in link.
// { action: 'send-link', email, website (honeypot) } → always answers ok (never reveals whether an address has appointments)
// { action: 'list', token }                         → the client's appointments, with their reschedule/cancel links
import crypto from 'node:crypto';
import { db, FieldValue } from './_lib/firebase.js';
import { json, body, clean, isEmail } from './_lib/http.js';
import { sendMail } from './_lib/mail.js';
import { clientLinkEmail, siteUrl, manageLink } from './_lib/emails.js';

const DAY = 24 * 3600 * 1000;
const bookingsFor = async (email) => (await db().collection('bookings').where('invitee.email', '==', email).get())
  .docs.map((d) => ({ id: d.id, ...d.data() }));

export default async function handler(req, res) {
  if (req.method !== 'POST') return json(res, 405, { error: 'Method not allowed' });
  const b = body(req);

  if (b.action === 'send-link') {
    if (b.website) return json(res, 200, { ok: true });
    const email = clean(b.email, 200).toLowerCase();
    if (!isEmail(email)) return json(res, 400, { error: 'Please check the email address.' });
    // One email per address every 2 minutes.
    const rateRef = db().collection('clientLoginRate').doc(crypto.createHash('sha256').update(email).digest('hex'));
    const rate = await rateRef.get();
    if (rate.exists && Date.now() - rate.data().at < 120_000) return json(res, 200, { ok: true });
    await rateRef.set({ at: Date.now() });

    const found = (await bookingsFor(email)).length > 0;
    let link = '';
    if (found) {
      const token = crypto.randomBytes(24).toString('base64url');
      await db().collection('clientLogins').doc(token).set({ email, expires: Date.now() + DAY, createdAt: FieldValue.serverTimestamp() });
      link = `${siteUrl()}/client.html?t=${token}`;
    }
    await sendMail({ to: email, ...clientLinkEmail(link, found), type: found ? 'client-link' : 'client-link-none', replyTo: process.env.MAIL_SENDER });
    return json(res, 200, { ok: true });
  }

  if (b.action === 'list') {
    const token = clean(b.token, 100);
    const snap = token ? await db().collection('clientLogins').doc(token).get() : null;
    if (!snap || !snap.exists || snap.data().expires < Date.now()) {
      return json(res, 401, { error: 'This sign-in link has expired. Please ask for a new one.' });
    }
    const { email } = snap.data();
    const now = Date.now();
    const all = await bookingsFor(email);
    const view = (x) => ({
      typeName: x.typeName, start: x.start, end: x.end, durationMin: x.durationMin, locationText: x.locationText,
      joinUrl: x.status === 'confirmed' ? x.joinUrl || null : null,
      status: x.status, pending: x.approval === 'pending',
      suggested: Boolean(x.proposal && x.proposal.status === 'open'),
      manageUrl: manageLink(x),
    });
    const upcoming = all.filter((x) => x.status === 'confirmed' && Date.parse(x.end || x.start) > now).sort((a, z) => a.start.localeCompare(z.start)).map(view);
    const past = all.filter((x) => !(x.status === 'confirmed' && Date.parse(x.end || x.start) > now)).sort((a, z) => z.start.localeCompare(a.start)).slice(0, 10).map(view);
    const name = all.sort((a, z) => z.start.localeCompare(a.start))[0]?.invitee?.name || '';
    return json(res, 200, { email, name, upcoming, past });
  }

  return json(res, 400, { error: 'Unknown action' });
}
