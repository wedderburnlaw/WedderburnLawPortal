// POST /api/admin/tools — dashboard helpers (admin sign-in required).
// { action: 'seed' }          → create the firm's starting meeting types (only if none exist)
// { action: 'test-outlook' }  → check the Outlook calendar connection
// { action: 'test-email', to } → send a test email from MAIL_SENDER
import { db, FieldValue, logActivity, requireAdmin } from '../_lib/firebase.js';
import { json, body, clean, isEmail } from '../_lib/http.js';
import { getSettings, outlookBusy } from '../_lib/scheduling.js';
import { sendMail } from '../_lib/mail.js';
import { nyDate, addDays, nyToUtc } from '../_lib/time.js';

const OFFICE = { kind: 'in_person', label: 'Wedderburn Law office', address: '576 Central Avenue, Third Floor, East Orange, NJ 07018' };
const ZOOM = { kind: 'zoom', url: '' };
const hours = (days, start = '09:00', end = '17:00') => Object.fromEntries(days.map((d) => [d, [{ start, end }]]));
const WEEKDAYS = ['mon', 'tue', 'wed', 'thu', 'fri'];
const ALL = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const base = { active: true, hidden: false, bufferBeforeMin: 0, bufferAfterMin: 15, minNoticeMin: 1440, maxPerDay: null, windowDays: 60, incrementMin: 30, reminders: [1440, 60], dateOverrides: [], confirmationNote: '' };
const ASK_TOPIC = { id: 'topic', label: 'What would you like to discuss?', type: 'textarea', required: false };

// From the firm's Calendly meeting types (December 2026). Hours start as 9–5 and should be adjusted.
const STARTERS = [
  { name: 'Initial Estate Planning Session', slug: 'initial-estate-planning-session', durationMin: 60, locations: [OFFICE, ZOOM], schedule: hours(WEEKDAYS), questions: [ASK_TOPIC], color: '#5c2d91' },
  { name: '15-minute Introduction Phone Call', slug: 'introduction-call', durationMin: 15, locations: [{ kind: 'phone_invitee' }], schedule: hours(['tue', 'wed', 'thu', 'fri']), incrementMin: 15, bufferAfterMin: 5, minNoticeMin: 240, questions: [ASK_TOPIC], color: '#b09a5e' },
  { name: 'Wedderburn Law Meeting', slug: 'meeting', durationMin: 30, locations: [OFFICE, ZOOM], schedule: hours(WEEKDAYS), questions: [], color: '#7b4cc4' },
  { name: 'Client Design Meeting', slug: 'client-design-meeting', durationMin: 60, locations: [ZOOM], schedule: hours(ALL), questions: [], color: '#9b6cd4', hidden: true },
  { name: 'Seminar Attendee Initial Planning Session', slug: 'seminar-attendee-session', durationMin: 60, locations: [OFFICE, ZOOM], schedule: hours(ALL), questions: [{ id: 'seminar', label: 'Which seminar did you attend?', type: 'text', required: false }, ASK_TOPIC], color: '#5c2d91', hidden: true },
  { name: 'Founding Local Partner Conversation', slug: 'local-partner-conversation', durationMin: 45, locations: [ZOOM], schedule: hours(ALL), questions: [{ id: 'org', label: 'Your organization', type: 'text', required: true }], color: '#1a1228', hidden: true },
  { name: 'New York Signing Ceremony', slug: 'ny-signing-ceremony', durationMin: 120, locations: [{ kind: 'in_person', label: 'New York signing location', address: '' }], schedule: hours(['mon', 'tue', 'wed', 'sat']), incrementMin: 60, bufferBeforeMin: 15, bufferAfterMin: 30, maxPerDay: 2, questions: [], color: '#b09a5e', hidden: true },
];

export default async function handler(req, res) {
  if (req.method !== 'POST') return json(res, 405, { error: 'Method not allowed' });
  const admin = await requireAdmin(req);
  if (!admin) return json(res, 403, { error: 'Not allowed' });
  const b = body(req);

  if (b.action === 'seed') {
    const existing = await db().collection('meetingTypes').limit(1).get();
    if (!existing.empty) return json(res, 409, { error: 'Meeting types already exist.' });
    let order = 0;
    for (const t of STARTERS) {
      await db().collection('meetingTypes').add({ ...base, ...t, sortOrder: order++, description: '', createdAt: FieldValue.serverTimestamp(), createdBy: admin });
    }
    const settingsRef = db().collection('settings').doc('scheduling');
    if (!(await settingsRef.get()).exists) {
      await settingsRef.set({ timezone: 'America/New_York', outlookSync: false, calendarUser: admin, hostName: 'Kimberly Wedderburn Henderson, Esq.', daysOff: [] });
    }
    await logActivity({ action: 'types.seeded', by: admin, details: `${STARTERS.length} meeting types` });
    return json(res, 200, { ok: true, created: STARTERS.length });
  }

  if (b.action === 'test-outlook') {
    try {
      const s = await getSettings();
      const from = nyToUtc(nyDate(), '00:00').getTime();
      const busy = await outlookBusy({ ...s, outlookSync: true }, from, nyToUtc(addDays(nyDate(), 7), '00:00').getTime());
      return json(res, 200, { ok: true, message: `Connected to ${s.calendarUser}. Found ${busy.length} busy time${busy.length === 1 ? '' : 's'} in the next 7 days.` });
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
