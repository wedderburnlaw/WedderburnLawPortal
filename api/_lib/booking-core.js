// Shared booking steps: lock-and-check against double booking, and sending notices.
import { db, FieldValue } from './firebase.js';
import { sendMail } from './mail.js';
import { confirmEmail, rescheduledEmail, cancelledEmail, hostNotice, bookingIcs, approvedEmail, proposalEmail } from './emails.js';
import { addDays } from './time.js';

const MIN = 60_000;

/**
 * Inside a Firestore transaction: lock the day(s) the booking touches, then make sure no other
 * confirmed booking overlaps it and the daily limit isn't reached. Two people trying to book the
 * same time at once are handled one after the other, so only one of them gets it.
 * Returns an error message, or null if the time is free.
 */
export async function checkFreeInTx(tx, type, times, excludeId = null) {
  const days = [...new Set([times.localDate, addDays(times.localDate, -1), addDays(times.localDate, 1)])].sort();
  const lockRefs = days.map((d) => db().collection('scheduleLocks').doc(d));
  for (const r of lockRefs) await tx.get(r);

  const from = Date.parse(times.blockStart) - 24 * 60 * MIN;
  const q = db().collection('bookings')
    .where('blockStart', '>=', new Date(from).toISOString())
    .where('blockStart', '<', times.blockEnd);
  const snap = await tx.get(q);
  const others = snap.docs.map((d) => ({ id: d.id, ...d.data() })).filter((b) => b.status === 'confirmed' && b.id !== excludeId);
  const b0 = Date.parse(times.blockStart);
  const b1 = Date.parse(times.blockEnd);
  if (others.some((b) => b0 < Date.parse(b.blockEnd) && Date.parse(b.blockStart) < b1)) {
    return 'Sorry — that time was just taken. Please choose another time.';
  }
  if (type.maxPerDay) {
    const dayCount = (await tx.get(db().collection('bookings').where('localDate', '==', times.localDate))).docs
      .filter((d) => d.data().status === 'confirmed' && d.data().typeId === type.id && d.id !== excludeId).length;
    if (dayCount >= type.maxPerDay) return 'Sorry — that day is now fully booked. Please choose another day.';
  }
  for (const r of lockRefs) tx.set(r, { touchedAt: FieldValue.serverTimestamp(), touches: FieldValue.increment(1) }, { merge: true });
  return null;
}

const notifyTo = () => process.env.MAIL_NOTIFY || process.env.MAIL_SENDER;
const refs = (b) => ({ bookingId: b.id });

export async function sendNewBookingMail(b, { tellClient = true, tellFirm = true } = {}) {
  const r = tellClient && b.invitee.email
    ? await sendMail({ to: b.invitee.email, ...confirmEmail(b), type: 'confirmation', refs: refs(b), replyTo: process.env.MAIL_SENDER, attachments: [bookingIcs(b)] })
    : { ok: false, skipped: true };
  if (tellFirm && notifyTo()) await sendMail({ to: notifyTo(), ...hostNotice('new', b), type: 'host-new', refs: refs(b), replyTo: b.invitee.email || undefined });
  return r;
}

export async function sendRescheduleMail(b, oldStart, { tellFirm: firm = true } = {}) {
  if (b.invitee.email) await sendMail({ to: b.invitee.email, ...rescheduledEmail(b, oldStart), type: 'rescheduled', refs: refs(b), replyTo: process.env.MAIL_SENDER, attachments: [bookingIcs(b)] });
  if (firm && notifyTo()) await sendMail({ to: notifyTo(), ...hostNotice('rescheduled', b, `<p style="margin:0">Previous time: ${new Date(oldStart).toLocaleString('en-US', { timeZone: 'America/New_York', dateStyle: 'full', timeStyle: 'short' })}</p>`), type: 'host-rescheduled', refs: refs(b), replyTo: b.invitee.email || undefined });
}

export async function sendCancelMail(b, { byFirm, tellInvitee = true, tellFirm = true }) {
  if (tellInvitee && b.invitee.email) await sendMail({ to: b.invitee.email, ...cancelledEmail(b, byFirm), type: 'cancelled', refs: refs(b), replyTo: process.env.MAIL_SENDER, attachments: [bookingIcs(b, 'CANCEL')] });
  if (tellFirm && notifyTo()) await sendMail({ to: notifyTo(), ...hostNotice('cancelled', b, b.cancelReason ? `<p style="margin:0">Reason: ${String(b.cancelReason).replace(/[<>&]/g, '')}</p>` : ''), type: 'host-cancelled', refs: refs(b), replyTo: b.invitee.email || undefined });
}

export async function sendApprovedMail(b) {
  if (!b.invitee.email) return { ok: false, skipped: true };
  return sendMail({ to: b.invitee.email, ...approvedEmail(b), type: 'approved', refs: refs(b), replyTo: process.env.MAIL_SENDER, attachments: [bookingIcs(b)] });
}

export async function sendProposalMail(b) {
  return sendMail({ to: b.invitee.email, ...proposalEmail(b), type: 'proposal', refs: refs(b), replyTo: process.env.MAIL_SENDER });
}

export async function tellFirm(kind, b, extra = '') {
  if (notifyTo()) await sendMail({ to: notifyTo(), ...hostNotice(kind, b, extra), type: `host-${kind}`, refs: refs(b), replyTo: b.invitee.email || undefined });
}
