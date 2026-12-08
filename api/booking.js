// POST /api/booking — look up, cancel, or reschedule a booking.
// Client (link from their email): { action, id, token, ... }
// Dashboard (admin sign-in token): { action: 'cancel', id, reason, notify }
//   action 'lookup'                      → details for the manage page
//   action 'cancel'     { reason }
//   action 'reschedule' { start }
import { db, FieldValue, logActivity, requireAdmin } from './_lib/firebase.js';
import { json, body, clean } from './_lib/http.js';
import { getSettings, normalizeType, publicType, openSlots, bookingTimes, moveOutlookEvent, deleteOutlookEvent } from './_lib/scheduling.js';
import { checkFreeInTx, sendRescheduleMail, sendCancelMail } from './_lib/booking-core.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return json(res, 405, { error: 'Method not allowed' });
  const b = body(req);
  const admin = req.headers.authorization ? await requireAdmin(req) : null;
  if (req.headers.authorization && !admin) return json(res, 403, { error: 'Not allowed' });

  const ref = db().collection('bookings').doc(clean(b.id, 100));
  const snap = await ref.get();
  if (!snap.exists || (!admin && snap.data().token !== b.token)) {
    return json(res, 404, { error: 'We could not find this appointment. Please call (201) 898-0287.' });
  }
  const bk = { id: snap.id, ...snap.data() };
  const typeSnap = await db().collection('meetingTypes').doc(bk.typeId).get();
  const type = typeSnap.exists ? normalizeType(typeSnap.id, typeSnap.data()) : null;
  const started = Date.parse(bk.start) <= Date.now();

  if (b.action === 'lookup') {
    return json(res, 200, {
      booking: {
        typeName: bk.typeName, typeSlug: bk.typeSlug, start: bk.start, end: bk.end, durationMin: bk.durationMin,
        status: bk.status, name: bk.invitee.name, timezone: bk.invitee.timezone, locationText: bk.locationText, joinUrl: bk.joinUrl,
        canChange: bk.status === 'confirmed' && !started,
      },
      type: type && type.active ? publicType(type) : null,
    });
  }

  const settings = await getSettings();

  if (b.action === 'cancel') {
    if (bk.status !== 'confirmed') return json(res, 200, { ok: true, already: true });
    if (started && !admin) return json(res, 409, { error: 'This appointment has already started. Please call (201) 898-0287.' });
    const reason = clean(b.reason, 500);
    await ref.update({ status: 'cancelled', cancelReason: reason, cancelledBy: admin || 'invitee', cancelledAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() });
    bk.cancelReason = reason;
    try { await deleteOutlookEvent(settings, bk); } catch (err) { console.error('outlook delete failed', err); }
    await logActivity({ action: 'booking.cancelled', by: admin || bk.invitee.email, bookingId: bk.id, details: reason || '' });
    await sendCancelMail(bk, { byFirm: Boolean(admin), tellInvitee: admin ? b.notify !== false : true, tellFirm: !admin });
    return json(res, 200, { ok: true });
  }

  if (b.action === 'reschedule') {
    if (admin) return json(res, 400, { error: 'To move an appointment, send the client their reschedule link.' });
    if (bk.status !== 'confirmed' || started) return json(res, 409, { error: 'This appointment can no longer be changed online. Please call (201) 898-0287.' });
    if (!type || !type.active) return json(res, 409, { error: 'This meeting type is no longer offered online. Please call (201) 898-0287.' });
    const startMs = Date.parse(b.start);
    if (!startMs) return json(res, 400, { error: 'Please choose a new time.' });
    const times = bookingTimes(type, new Date(startMs).toISOString());
    try {
      const { slots } = await openSlots(type, settings, times.localDate, times.localDate, { exclude: bk });
      if (!slots.includes(times.start)) return json(res, 409, { error: 'Sorry — that time is no longer available. Please choose another time.' });
    } catch (err) {
      console.error(err);
      return json(res, 503, { error: 'We could not check the calendar just now. Please try again in a minute.' });
    }
    const oldStart = bk.start;
    const error = await db().runTransaction(async (tx) => {
      const msg = await checkFreeInTx(tx, type, times, bk.id);
      if (msg) return msg;
      tx.update(ref, {
        ...times, sequence: (bk.sequence || 0) + 1, remindersSent: {},
        history: FieldValue.arrayUnion({ from: oldStart, to: times.start, at: new Date().toISOString() }),
        updatedAt: FieldValue.serverTimestamp(),
      });
      return null;
    });
    if (error) return json(res, 409, { error });
    Object.assign(bk, times, { sequence: (bk.sequence || 0) + 1 });
    try { await moveOutlookEvent(settings, bk); } catch (err) { console.error('outlook move failed', err); await ref.update({ outlookError: String(err.message) }); }
    await logActivity({ action: 'booking.rescheduled', by: bk.invitee.email, bookingId: bk.id, details: `${oldStart} → ${times.start}` });
    await sendRescheduleMail(bk, oldStart);
    return json(res, 200, { ok: true, start: bk.start });
  }

  return json(res, 400, { error: 'Unknown action' });
}
