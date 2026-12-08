// GET /api/cron/reminders — run on a schedule by Vercel (see vercel.json).
// Sends each booking's reminders (e.g. 24 hours and 1 hour before) when they come due.
// CRON_INTERVAL_MIN must match how often the job runs (1440 = once a day, 15 = every 15 minutes).
// Each reminder goes out at the last run before its time, so it is never late and never sent twice.
import { db, FieldValue, logActivity } from '../_lib/firebase.js';
import { sendMail } from '../_lib/mail.js';
import { reminderEmailFor } from '../_lib/emails.js';
import { json } from '../_lib/http.js';

const MIN = 60_000;

export default async function handler(req, res) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.authorization !== `Bearer ${secret}`) return json(res, 401, { error: 'Unauthorized' });

  const interval = Math.max(5, parseInt(process.env.CRON_INTERVAL_MIN || '1440', 10));
  const now = Date.now();
  const horizon = now + (10080 + interval) * MIN; // furthest reminder: 1 week
  const snap = await db().collection('bookings')
    .where('start', '>', new Date(now).toISOString())
    .where('start', '<', new Date(horizon).toISOString())
    .get();

  const summary = { sent: 0, failed: 0, skipped: 0, intervalMin: interval };
  for (const doc of snap.docs) {
    const b = { id: doc.id, ...doc.data() };
    if (b.status !== 'confirmed' || b.approval === 'pending' || !b.invitee?.email) continue;
    const startMs = Date.parse(b.start);
    // Reminders shorter than the run interval can't be timed properly; on a daily run only the
    // longest such reminder is sent (as a "your appointment is tomorrow" note).
    let offsets = (b.reminders || []).map(Number).filter((o) => o > 0).sort((x, y) => y - x);
    const timely = offsets.filter((o) => o >= interval);
    offsets = timely.length ? timely : offsets.slice(0, 1);

    // Only the most recent due reminder is sent, so a late run doesn't send several at once.
    const due = offsets.filter((o) => startMs - o * MIN - interval * MIN <= now && !(b.remindersSent || {})[`m${o}`]);
    if (!due.length) continue;
    const o = Math.min(...due);
    const key = `m${o}`;

    const claimed = await db().runTransaction(async (tx) => {
      const fresh = (await tx.get(doc.ref)).data();
      if (fresh.status !== 'confirmed' || fresh.start !== b.start || fresh.remindersSent?.[key]) return false;
      const mark = Object.fromEntries(due.map((d) => [`remindersSent.m${d}`, d === o ? { status: 'sending', at: new Date().toISOString() } : { status: 'skipped' }]));
      tx.update(doc.ref, mark);
      return true;
    });
    if (!claimed) { summary.skipped++; continue; }

    const mail = reminderEmailFor(b, now);
    const r = await sendMail({ to: b.invitee.email, ...mail, type: 'reminder', refs: { bookingId: b.id }, replyTo: process.env.MAIL_SENDER });
    await doc.ref.update({ [`remindersSent.${key}`]: { status: r.ok ? 'sent' : 'failed', at: new Date().toISOString(), logId: r.logId }, updatedAt: FieldValue.serverTimestamp() });
    r.ok ? summary.sent++ : summary.failed++;
  }
  if (summary.sent || summary.failed) {
    await logActivity({ action: 'reminders.run', by: 'scheduler', details: `${summary.sent} sent, ${summary.failed} failed` });
  }
  return json(res, 200, summary);
}
