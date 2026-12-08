// POST /api/book — book a meeting.
// { type: slug, start: ISO, timezone, name, email, phone, locationIndex, answers: {questionId: value}, website (honeypot) }
// From the dashboard (admin sign-in): also { sendEmail, notes, anyTime } — office-only meeting types can only be
// booked this way; anyTime = the office chose a time outside the usual hours (other appointments still can't overlap).
import crypto from 'node:crypto';
import { db, FieldValue, logActivity, requireAdmin } from './_lib/firebase.js';
import { json, body, clean, isEmail, digits } from './_lib/http.js';
import { getSettings, getTypeBySlug, openSlots, bookingTimes, createOutlookEvent, locationText } from './_lib/scheduling.js';
import { checkFreeInTx, sendNewBookingMail } from './_lib/booking-core.js';
import { localDate, isValidTz, TZ } from './_lib/time.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return json(res, 405, { error: 'Method not allowed' });
  const b = body(req);
  if (b.website) return json(res, 200, { ok: true });

  const admin = req.headers.authorization ? await requireAdmin(req) : null;
  if (req.headers.authorization && !admin) return json(res, 403, { error: 'Not allowed' });

  const type = await getTypeBySlug(clean(b.type, 100)).catch(() => null);
  if (!type || (!type.active && !admin)) return json(res, 404, { error: 'This meeting type is not available.' });
  if (type.bookingMode === 'office' && !admin) return json(res, 404, { error: 'This meeting is scheduled by our office. Please call (201) 898-0287.' });
  const anyTime = Boolean(admin && b.anyTime);

  const startMs = Date.parse(b.start);
  if (!startMs) return json(res, 400, { error: 'Please choose a time.' });
  const invitee = {
    name: clean(b.name, 120),
    email: clean(b.email, 200).toLowerCase(),
    phone: clean(b.phone, 40),
    timezone: isValidTz(b.timezone) ? b.timezone : TZ,
  };
  if (!invitee.name) return json(res, 400, { error: 'Please enter your name.' });
  if (invitee.email ? !isEmail(invitee.email) : !admin) return json(res, 400, { error: 'Please check the email address.' });
  if (!invitee.email && digits(invitee.phone).length < 10) return json(res, 400, { error: 'Please give an email address or a phone number.' });

  const li = Number.isInteger(b.locationIndex) ? b.locationIndex : parseInt(b.locationIndex, 10) || 0;
  const loc = type.locations[li];
  if (!loc) return json(res, 400, { error: 'Please choose where to meet.' });
  if (loc.kind === 'phone_invitee' && digits(invitee.phone).length < 10) return json(res, 400, { error: 'Please give the phone number we should call.' });

  const answers = {};
  const answersLabeled = {};
  for (const q of type.questions) {
    const v = clean(b.answers?.[q.id], q.type === 'textarea' ? 3000 : 300);
    if (q.required && !v && !admin) return json(res, 400, { error: `Please answer: ${q.label}` });
    if (q.type === 'select' && v && !(q.options || []).includes(v)) return json(res, 400, { error: `Please choose an answer for: ${q.label}` });
    if (v) { answers[q.id] = v; answersLabeled[q.label] = v; }
  }

  const settings = await getSettings();
  const times = bookingTimes(type, new Date(startMs).toISOString());

  // 1) Is the time open (hours, notice, Outlook, other bookings, daily limit)?
  //    Skipped when the office deliberately picks a time outside the usual hours.
  if (!anyTime) try {
    const { slots } = await openSlots(type, settings, times.localDate, times.localDate);
    if (!slots.includes(times.start)) return json(res, 409, { error: 'Sorry — that time is no longer available. Please choose another time.' });
  } catch (err) {
    console.error('availability check failed', err);
    return json(res, 503, { error: 'We could not check the calendar just now. Please try again in a minute, or call (201) 898-0287.' });
  }

  // 2) Claim it, so nobody else can book the same time.
  const ref = db().collection('bookings').doc();
  const booking = {
    id: ref.id,
    typeId: type.id, typeSlug: type.slug, typeName: type.name, durationMin: type.durationMin,
    ...times,
    status: 'confirmed',
    // Held for this client either way; 'pending' = waiting for the firm to confirm it.
    approval: type.requiresApproval && !admin ? 'pending' : 'approved',
    invitee,
    location: { kind: loc.kind, index: li },
    locationText: locationText(loc, { invitee }),
    answers, answersLabeled,
    confirmationNote: type.confirmationNote,
    reminders: type.reminders,
    remindersSent: {},
    token: crypto.randomBytes(18).toString('base64url'),
    sequence: 0,
    source: admin ? 'office' : 'website',
    bookedBy: admin || null,
    hostNotes: admin ? clean(b.notes, 3000) : '',
    outlookEventId: null, joinUrl: null,
  };
  let error;
  try {
    error = await db().runTransaction(async (tx) => {
      const msg = await checkFreeInTx(tx, type, times);
      if (msg) return msg;
      const { id, ...data } = booking;
      tx.set(ref, { ...data, createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() });
      return null;
    });
  } catch (err) {
    console.error('booking transaction failed', err);
    return json(res, 500, { error: 'Something went wrong. Please call (201) 898-0287.' });
  }
  if (error) return json(res, 409, { error });

  // 3) Put it on the Outlook calendar (and create the Teams link if chosen).
  try {
    const ev = await createOutlookEvent(settings, type, booking, { kind: loc.kind, text: booking.locationText });
    if (ev) {
      booking.outlookEventId = ev.id;
      if (ev.joinUrl) booking.joinUrl = ev.joinUrl;
    }
  } catch (err) {
    console.error('outlook event failed', err);
    booking.outlookError = String(err.message || err);
  }
  if (loc.kind === 'zoom' && loc.url) booking.joinUrl = loc.url;
  booking.locationText = locationText(loc, booking);
  await ref.update({
    outlookEventId: booking.outlookEventId, joinUrl: booking.joinUrl, locationText: booking.locationText,
    outlookError: booking.outlookError || null,
  });

  if (invitee.email) await db().collection('contacts').doc(invitee.email).set({
    name: invitee.name, email: invitee.email, phone: invitee.phone, lastSeen: FieldValue.serverTimestamp(),
    bookingCount: FieldValue.increment(1),
  }, { merge: true });
  await logActivity({ action: 'booking.created', by: admin || invitee.email, bookingId: ref.id, details: `${type.name} — ${times.localDate}${admin ? ' (booked by office)' : ''}` });

  // 4) Emails (the office can choose not to email the client, and a client may have no email).
  const tellClient = Boolean(invitee.email) && (!admin || b.sendEmail !== false);
  const mail = await sendNewBookingMail(booking, { tellClient, tellFirm: !admin });
  await ref.update({ confirmation: tellClient ? (mail.ok ? 'sent' : 'failed') : 'skipped' });

  return json(res, 200, { ok: true, id: ref.id, token: booking.token, start: booking.start, end: booking.end, pending: booking.approval === 'pending', locationText: booking.locationText, joinUrl: booking.joinUrl, emailed: tellClient && mail.ok });
}
