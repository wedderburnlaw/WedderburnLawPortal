// POST /api/admin/tools — dashboard helpers (admin sign-in required).
// { action: 'seed' }          → create the firm's starting meeting types (only if none exist)
// { action: 'test-outlook' }  → check the Outlook calendar connection
// { action: 'test-email', to } → send a test email from MAIL_SENDER
// { action: 'test-calendly' }  → check the Calendly connection and list its event types with their links
import { db, FieldValue, logActivity, requireAdmin } from '../_lib/firebase.js';
import { json, body, clean, isEmail } from '../_lib/http.js';
import { getSettings, outlookBusy } from '../_lib/scheduling.js';
import { sendMail } from '../_lib/mail.js';
import { nyDate, addDays, nyToUtc } from '../_lib/time.js';
import { calendlyConnected, calendlyEventTypes } from '../_lib/calendly.js';

// Copied from the firm's Calendly event types (December 8, 2026).
const h = (spec) => Object.fromEntries(Object.entries(spec).map(([d, txt]) => [d, txt.split(',').map((r) => { const [start, end] = r.split('-'); return { start, end }; })]));
const OFFICE = { kind: 'in_person', label: 'Wedderburn Law office', address: '576 Central Avenue, Third Floor, East Orange, NJ 07018' };
const ZOOM = { kind: 'zoom', url: '' };   // add your Zoom meeting link in the dashboard
const WE_CALL = { kind: 'phone_invitee' };
const PREP = { id: 'prep', label: 'Please share anything that will help prepare for our meeting.', type: 'textarea', required: false };
const STANDARD_WEEK = h({ mon: '12:00-14:00', tue: '09:30-11:30,14:00-16:00', wed: '09:00-11:00,12:00-14:00', thu: '08:30-10:00,10:00-11:30,13:00-14:30,15:30-17:00', fri: '12:00-14:30' });
const FULL_WEEK = { ...STANDARD_WEEK, ...h({ sun: '14:00-16:00', sat: '09:00-11:00,12:00-14:00,15:00-17:00,18:00-20:00' }) };
const day = (date, ranges) => ({ date, intervals: ranges ? ranges.split(',').map((r) => { const [start, end] = r.split('-'); return { start, end }; }) : [] });
const base = { active: true, bookingMode: 'office', bufferBeforeMin: 0, bufferAfterMin: 0, minNoticeMin: 240, maxPerDay: null, windowDays: 60, incrementMin: 30, reminders: [1440], dateOverrides: [], rangeStart: '', rangeEnd: '', confirmationNote: '', description: '', questions: [PREP] };

const STARTERS = [
  { name: 'Introductory Call', slug: 'introduction-call', bookingMode: 'public', durationMin: 15, color: '#b09a5e',
    locations: [WE_CALL], schedule: h({ tue: '09:30-11:30,14:00-16:00', wed: '09:00-10:00,12:00-14:00', thu: '08:30-10:00,10:00-11:30,13:00-14:30,15:30-17:00', fri: '12:00-14:30' }),
    description: 'A short, free phone call to get to know you and see how we can help. We will call you at the number you give.' },
  { name: 'Initial Estate Planning Session', slug: 'initial-estate-planning-session', durationMin: 60, color: '#5c2d91',
    locations: [ZOOM, OFFICE], schedule: STANDARD_WEEK, bufferBeforeMin: 30, bufferAfterMin: 15, incrementMin: 60, minNoticeMin: 14400,
    rangeStart: '2027-01-01', rangeEnd: '2027-02-28', reminders: [4320, 1440],
    questions: [{ ...PREP, required: true }],
    dateOverrides: [day('2026-12-08'), day('2026-12-15', '09:30-11:30'), day('2027-01-12'), day('2027-01-15'), day('2027-01-19', '09:30-11:30'), day('2027-01-26', '15:00-16:00'), day('2027-02-06'), day('2027-02-07'), day('2027-02-16'), day('2027-02-23'), day('2027-02-25', '08:30-10:00,15:30-17:00')] },
  { name: 'Wedderburn Law Meeting', slug: 'meeting', durationMin: 30, color: '#7b4cc4',
    locations: [ZOOM, WE_CALL], schedule: { ...STANDARD_WEEK, ...h({ mon: '10:00-14:00' }) }, minNoticeMin: 8640, windowDays: 30 },
  { name: 'Client Design Meeting', slug: 'client-design-meeting', durationMin: 60, color: '#9b6cd4',
    locations: [ZOOM], schedule: FULL_WEEK },
  { name: 'Seminar Attendee Initial Planning Session', slug: 'seminar-attendee-session', durationMin: 60, color: '#5c2d91',
    locations: [ZOOM, OFFICE], schedule: FULL_WEEK, windowDays: 20 },
  { name: 'Founding Local Partner Conversation', slug: 'local-partner-conversation', durationMin: 45, color: '#1a1228',
    locations: [ZOOM], schedule: FULL_WEEK, windowDays: 21 },
  { name: 'New York Signing Ceremony', slug: 'ny-signing-ceremony', durationMin: 120, color: '#b09a5e',
    locations: [{ kind: 'in_person', label: 'Brooklyn signing location', address: '300 Cadman Plaza W, Brooklyn, NY 11201' }],
    schedule: h({ mon: '10:30-12:30', tue: '10:00-12:00,13:00-15:00', wed: '10:00-12:00', sat: '09:00-11:00' }),
    bufferBeforeMin: 60, bufferAfterMin: 60, incrementMin: 120, rangeStart: '2027-01-19', rangeEnd: '2027-02-23',
    description: 'Please choose a signing ceremony date that works with your schedule.\n\nTuesdays are the preferred signing ceremony days. If you are running late, please contact our office as soon as possible.',
    confirmationNote: 'If you need to reschedule, please provide at least 3 business days’ notice to avoid a $200 reprinting fee, which may also apply to cancellations or changes made after your documents have been finalized.\n\nDigital copies of your signed documents will be provided as soon as final processing is complete and may not be available the same day.' },
];

export default async function handler(req, res) {
  if (req.method !== 'POST') return json(res, 405, { error: 'Method not allowed' });
  const admin = await requireAdmin(req);
  if (!admin) return json(res, 403, { error: 'Not allowed' });
  const b = body(req);

  if (b.action === 'seed') {
    // Create the Calendly meeting types, or update ones with the same name (re-runnable).
    const snap = await db().collection('meetingTypes').get();
    const byName = new Map(snap.docs.map((d) => [String(d.data().name || '').trim().toLowerCase(), d]));
    const slugs = new Set(snap.docs.map((d) => d.data().slug));
    let created = 0, updated = 0, order = 0;
    // If Calendly is connected, link the Introductory Call to its 15-minute Calendly event type.
    let calendlyIntro = '';
    if (calendlyConnected()) {
      try { calendlyIntro = (await calendlyEventTypes()).find((e) => e.active && e.durationMin === 15)?.link || ''; } catch (err) { console.error('calendly lookup failed', err); }
    }
    for (const t of STARTERS) {
      const data = { ...base, ...t, sortOrder: order++, updatedAt: FieldValue.serverTimestamp(), updatedBy: admin };
      if (t.slug === 'introduction-call' && calendlyIntro) data.calendlyUrl = calendlyIntro;
      const existing = byName.get(t.name.toLowerCase());
      if (existing) {
        // keep its link and any Zoom link already entered
        const old = existing.data();
        data.slug = old.slug || data.slug;
        if (old.calendlyUrl) data.calendlyUrl = old.calendlyUrl;
        data.locations = data.locations.map((l) => (l.kind === 'zoom' ? { ...l, url: (old.locations || []).find((x) => x.kind === 'zoom')?.url || '' } : l));
        await existing.ref.set({ ...data, createdAt: old.createdAt || FieldValue.serverTimestamp() });
        updated++;
      } else {
        if (slugs.has(data.slug)) data.slug = `${data.slug}-2`;
        await db().collection('meetingTypes').add({ ...data, createdAt: FieldValue.serverTimestamp(), createdBy: admin });
        created++;
      }
    }
    const settingsRef = db().collection('settings').doc('scheduling');
    if (!(await settingsRef.get()).exists) {
      await settingsRef.set({ timezone: 'America/New_York', outlookSync: false, calendarUser: admin, hostName: 'Kimberly Wedderburn Henderson, Esq.', daysOff: [] });
    }
    await logActivity({ action: 'types.seeded', by: admin, details: `${created} created, ${updated} updated from Calendly copy` });
    return json(res, 200, { ok: true, created, updated });
  }

  if (b.action === 'test-outlook') {
    try {
      const s = await getSettings();
      const from = nyToUtc(nyDate(), '00:00').getTime();
      const report = {};
      await outlookBusy({ ...s, outlookSync: true }, from, nyToUtc(addDays(nyDate(), 7), '00:00').getTime(), { report });
      const lines = [s.calendarUser, ...s.extraCalendars].map((who) => {
        const r = report[who] || { busy: 0 };
        return r.error ? `${who}: could not read it (${r.error})` : `${who}: connected, ${r.busy} busy time${r.busy === 1 ? '' : 's'} in the next 7 days${who === s.calendarUser ? ' (appointments are added here)' : ''}`;
      });
      const bad = lines.some((l) => l.includes('could not read'));
      return json(res, 200, { ok: !bad, message: lines.join('\n') });
    } catch (err) {
      return json(res, 200, { ok: false, message: String(err.message || err) });
    }
  }

  if (b.action === 'test-calendly') {
    if (!calendlyConnected()) return json(res, 200, { ok: false, message: 'Calendly is not connected yet. Add CALENDLY_TOKEN in Vercel → Settings → Environment Variables, then redeploy.' });
    try {
      const types = (await calendlyEventTypes()).filter((e) => e.active);
      return json(res, 200, { ok: true, message: `Connected to Calendly. ${types.length} active event type${types.length === 1 ? '' : 's'}:`, types });
    } catch (err) {
      return json(res, 200, { ok: false, message: String(err.message || err) });
    }
  }

  if (b.action === 'test-email') {
    const to = clean(b.to, 200) || admin;
    if (!isEmail(to)) return json(res, 400, { error: 'Enter a valid email address.' });
    const r = await sendMail({ to, subject: 'Test email from your website', html: '<p style="font-size:18px">This test email was sent by the Wedderburn Law website. Email is working.</p>', type: 'test' });
    return json(res, 200, { ok: r.ok, message: r.ok ? `Sent to ${to}.` : r.error });
  }

  return json(res, 400, { error: 'Unknown action' });
}
