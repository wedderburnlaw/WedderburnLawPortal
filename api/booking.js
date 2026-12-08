// POST /api/booking — look up and change a booking.
// Client (link from their email): { action, id, token, ... }
//   'lookup'                     → details for the manage page
//   'cancel'          { reason }
//   'reschedule'      { start }  → pick any open time
//   'accept-proposal' { index }  → take one of the times the firm suggested
//   'keep-original'              → none of the suggested times work; keep the booked time
// Dashboard (admin sign-in token): { action, id, ... }
//   'cancel'  { reason, notify }
//   'approve'                    → confirm a booking that was waiting for approval
//   'propose' { times: [ISO], note } → email the client up to 3 other times to choose from
import { db, FieldValue, logActivity, requireAdmin } from './_lib/firebase.js';
import { json, body, clean } from './_lib/http.js';
import { getSettings, normalizeType, publicType, openSlots, bookingTimes, moveOutlookEvent, deleteOutlookEvent } from './_lib/scheduling.js';
import { checkFreeInTx, sendRescheduleMail, sendCancelMail, sendApprovedMail, sendProposalMail, tellFirm } from './_lib/booking-core.js';

const PHONE = '(201) 898-0287';
const openProposal = (bk) => (bk.proposal && bk.proposal.status === 'open' ? bk.proposal : null);

export default async function handler(req, res) {
  if (req.method !== 'POST') return json(res, 405, { error: 'Method not allowed' });
  const b = body(req);
  const admin = req.headers.authorization ? await requireAdmin(req) : null;
  if (req.headers.authorization && !admin) return json(res, 403, { error: 'Not allowed' });

  const ref = db().collection('bookings').doc(clean(b.id, 100));
  const snap = await ref.get();
  if (!snap.exists || (!admin && snap.data().token !== b.token)) {
    return json(res, 404, { error: `We could not find this appointment. Please call ${PHONE}.` });
  }
  const bk = { id: snap.id, ...snap.data() };
  const typeSnap = await db().collection('meetingTypes').doc(bk.typeId).get();
  const type = typeSnap.exists ? normalizeType(typeSnap.id, typeSnap.data()) : null;
  const started = Date.parse(bk.start) <= Date.now();
  const live = bk.status === 'confirmed' && !started;

  if (b.action === 'lookup') {
    const p = openProposal(bk);
    return json(res, 200, {
      booking: {
        typeName: bk.typeName, typeSlug: bk.typeSlug, start: bk.start, end: bk.end, durationMin: bk.durationMin,
        status: bk.status, pending: bk.approval === 'pending', name: bk.invitee.name, timezone: bk.invitee.timezone,
        locationText: bk.locationText, joinUrl: bk.joinUrl,
        canChange: live,
        proposal: p && live ? { times: p.times.filter((t) => Date.parse(t) > Date.now()), note: p.note || '' } : null,
      },
      // Office-only types can't be rebooked online, but suggested times still can be accepted.
      type: type && type.active && type.bookingMode !== 'office' ? publicType(type) : null,
    });
  }

  const settings = await getSettings();

  // Move the booking to new times (shared by 'reschedule' and 'accept-proposal').
  async function moveTo(times, extra, who) {
    const oldStart = bk.start;
    const error = await db().runTransaction(async (tx) => {
      const msg = await checkFreeInTx(tx, type, times, bk.id);
      if (msg) return msg;
      tx.update(ref, {
        ...times, ...extra, sequence: (bk.sequence || 0) + 1, remindersSent: {},
        history: FieldValue.arrayUnion({ from: oldStart, to: times.start, at: new Date().toISOString(), by: who }),
        updatedAt: FieldValue.serverTimestamp(),
      });
      return null;
    });
    if (error) return { error };
    Object.assign(bk, times, { sequence: (bk.sequence || 0) + 1 });
    try { await moveOutlookEvent(settings, bk); } catch (err) { console.error('outlook move failed', err); await ref.update({ outlookError: String(err.message) }); }
    return { oldStart };
  }

  if (b.action === 'cancel') {
    if (bk.status !== 'confirmed') return json(res, 200, { ok: true, already: true });
    if (started && !admin) return json(res, 409, { error: `This appointment has already started. Please call ${PHONE}.` });
    const reason = clean(b.reason, 500);
    await ref.update({ status: 'cancelled', cancelReason: reason, cancelledBy: admin || 'invitee', cancelledAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() });
    bk.cancelReason = reason;
    try { await deleteOutlookEvent(settings, bk); } catch (err) { console.error('outlook delete failed', err); }
    await logActivity({ action: 'booking.cancelled', by: admin || bk.invitee.email, bookingId: bk.id, details: reason || '' });
    await sendCancelMail(bk, { byFirm: Boolean(admin), tellInvitee: admin ? b.notify !== false : true, tellFirm: !admin });
    return json(res, 200, { ok: true });
  }

  /* ── Firm actions ── */
  if (b.action === 'approve') {
    if (!admin) return json(res, 403, { error: 'Not allowed' });
    if (!live) return json(res, 409, { error: 'This appointment is cancelled or already past.' });
    if (bk.approval !== 'pending') return json(res, 200, { ok: true, already: true });
    await ref.update({ approval: 'approved', approvedBy: admin, approvedAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() });
    bk.approval = 'approved';
    await logActivity({ action: 'booking.approved', by: admin, bookingId: bk.id, details: `${bk.typeName} — ${bk.invitee.name}` });
    const mail = b.notify === false ? { skipped: true } : await sendApprovedMail(bk);
    return json(res, 200, { ok: true, emailed: Boolean(mail.ok) });
  }

  if (b.action === 'propose') {
    if (!admin) return json(res, 403, { error: 'Not allowed' });
    if (!live) return json(res, 409, { error: 'This appointment is cancelled or already past.' });
    if (!bk.invitee.email) return json(res, 400, { error: 'This client has no email address. Please call them to agree a new time, then cancel and rebook.' });
    if (!type) return json(res, 409, { error: 'This meeting type was deleted, so the appointment cannot be moved.' });
    const list = [...new Set((Array.isArray(b.times) ? b.times : []).map((t) => Date.parse(t)).filter(Boolean))]
      .sort((x, y) => x - y).slice(0, 3).map((ms) => new Date(ms).toISOString());
    if (!list.length) return json(res, 400, { error: 'Please choose at least one time to suggest.' });
    for (const iso of list) {
      if (Date.parse(iso) <= Date.now()) return json(res, 400, { error: 'One of the suggested times has already passed.' });
      const times = bookingTimes(type, iso);
      // Check against other appointments now (the times are not held until the client accepts).
      const msg = await db().runTransaction((tx) => checkFreeInTx(tx, type, times, bk.id));
      if (msg) return json(res, 409, { error: `${new Date(iso).toLocaleString('en-US', { timeZone: 'America/New_York', dateStyle: 'medium', timeStyle: 'short' })} overlaps another appointment. Please choose a different time.` });
    }
    const proposal = { times: list, note: clean(b.note, 1000), status: 'open', by: admin, at: new Date().toISOString() };
    await ref.update({ proposal, updatedAt: FieldValue.serverTimestamp() });
    bk.proposal = proposal;
    const mail = await sendProposalMail(bk);
    await logActivity({ action: 'booking.proposed', by: admin, bookingId: bk.id, details: `${list.length} time(s) suggested to ${bk.invitee.name}` });
    return json(res, 200, { ok: true, emailed: Boolean(mail.ok) });
  }

  /* ── Client actions ── */
  if (admin) return json(res, 400, { error: 'Please use "Suggest new times" to move an appointment.' });

  if (b.action === 'accept-proposal') {
    const p = openProposal(bk);
    if (!live || !p) return json(res, 409, { error: `These suggested times are no longer available. Please call ${PHONE}.` });
    const iso = p.times[Number(b.index)];
    if (!iso || Date.parse(iso) <= Date.now()) return json(res, 409, { error: 'That time has passed. Please choose another.' });
    if (!type) return json(res, 409, { error: `Please call ${PHONE} to change this appointment.` });
    const r = await moveTo(bookingTimes(type, iso), { approval: 'approved', 'proposal.status': 'accepted', 'proposal.acceptedAt': new Date().toISOString() }, bk.invitee.email);
    if (r.error) return json(res, 409, { error: `Sorry — that time was just taken. Please call ${PHONE} and we'll find another.` });
    bk.approval = 'approved';
    await logActivity({ action: 'booking.proposal-accepted', by: bk.invitee.email, bookingId: bk.id, details: `${r.oldStart} → ${bk.start}` });
    await sendRescheduleMail(bk, r.oldStart, { tellFirm: false });
    await tellFirm('accepted', bk, `<p style="margin:0">Previous time: ${new Date(r.oldStart).toLocaleString('en-US', { timeZone: 'America/New_York', dateStyle: 'full', timeStyle: 'short' })}</p>`);
    return json(res, 200, { ok: true, start: bk.start });
  }

  if (b.action === 'keep-original') {
    const p = openProposal(bk);
    if (!live || !p) return json(res, 200, { ok: true, already: true });
    await ref.update({ 'proposal.status': 'declined', 'proposal.declinedAt': new Date().toISOString(), updatedAt: FieldValue.serverTimestamp() });
    await logActivity({ action: 'booking.proposal-declined', by: bk.invitee.email, bookingId: bk.id, details: 'Client kept the original time' });
    await tellFirm('kept', bk, '<p style="margin:0">None of your suggested times worked for the client. They would like to keep the time above. Please confirm it, or call them to agree another.</p>');
    return json(res, 200, { ok: true });
  }

  if (b.action === 'reschedule') {
    if (!live) return json(res, 409, { error: `This appointment can no longer be changed online. Please call ${PHONE}.` });
    if (!type || !type.active || type.bookingMode === 'office') return json(res, 409, { error: `This meeting is scheduled by our office. Please call ${PHONE} to change it.` });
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
    const extra = openProposal(bk) ? { 'proposal.status': 'declined', 'proposal.declinedAt': new Date().toISOString() } : {};
    const r = await moveTo(times, extra, bk.invitee.email);
    if (r.error) return json(res, 409, { error: r.error });
    await logActivity({ action: 'booking.rescheduled', by: bk.invitee.email, bookingId: bk.id, details: `${r.oldStart} → ${times.start}` });
    await sendRescheduleMail(bk, r.oldStart);
    return json(res, 200, { ok: true, start: bk.start });
  }

  return json(res, 400, { error: 'Unknown action' });
}
