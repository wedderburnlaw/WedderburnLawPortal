// POST /api/contact — the "Request Consultation" form on the home page.
// Saves the request in Firebase, emails the office, and sends the person a confirmation.
import { db, FieldValue, logActivity } from './_lib/firebase.js';
import { sendMail } from './_lib/mail.js';
import { inquiryEmails } from './_lib/emails.js';
import { json, body, clean, isEmail } from './_lib/http.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return json(res, 405, { ok: false, error: 'Method not allowed' });
  const b = body(req);
  if (b.website) return json(res, 200, { ok: true }); // hidden field filled in by a bot

  const inq = {
    name: clean(b.name, 120),
    email: clean(b.email, 200).toLowerCase(),
    phone: clean(b.phone, 40),
    service: clean(b.service, 60),
  };
  if (!inq.name) return json(res, 400, { ok: false, error: 'Please enter your name.' });
  if (!isEmail(inq.email)) return json(res, 400, { ok: false, error: 'Please check your email address.' });

  try {
    const ref = await db().collection('inquiries').add({ ...inq, status: 'new', source: 'website', createdAt: FieldValue.serverTimestamp() });
    await db().collection('contacts').doc(inq.email).set(
      { name: inq.name, email: inq.email, phone: inq.phone, lastSeen: FieldValue.serverTimestamp(), inquiryCount: FieldValue.increment(1) },
      { merge: true }
    );
    await logActivity({ action: 'inquiry.created', by: 'public', inquiryId: ref.id, details: `${inq.name} — ${inq.service || 'no topic'}` });

    const { staff, client } = inquiryEmails(inq);
    const notify = process.env.MAIL_NOTIFY || process.env.MAIL_SENDER;
    const staffSent = notify
      ? await sendMail({ to: notify, ...staff, type: 'inquiry', refs: { inquiryId: ref.id }, replyTo: inq.email })
      : { ok: false };
    await sendMail({ to: inq.email, ...client, type: 'inquiry-confirmation', refs: { inquiryId: ref.id }, replyTo: process.env.MAIL_SENDER });
    await ref.update({ officeNotified: staffSent.ok });
    return json(res, 200, { ok: true });
  } catch (err) {
    console.error('contact failed', err);
    return json(res, 500, { ok: false, error: 'Something went wrong — please call (201) 898-0287.' });
  }
}
