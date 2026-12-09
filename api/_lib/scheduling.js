// Scheduling engine: meeting types, open times, and double-booking protection.
// Open times = the meeting type's hours, minus Outlook busy times, minus existing bookings
// (with their buffers), minus days off, within notice/window/daily limits.
import { calendlyTimes } from './calendly.js';
import { db } from './firebase.js';
import { graph, graphConfigured } from './graph.js';
import { TZ, addDays, dayKey, localDate, zonedToUtc, toMin, toHM } from './time.js';

const MIN = 60_000;

export const DEFAULT_SETTINGS = {
  timezone: TZ,
  outlookSync: false, // off until switched on in Availability & settings
  calendarUser: '',
  extraCalendars: [], // more mailboxes whose busy times also block booking (appointments still go on calendarUser)
  hostName: 'Kimberly Wedderburn Henderson, Esq.',
  daysOff: [], // [{ date: 'YYYY-MM-DD', note }]
};

export async function getSettings() {
  const snap = await db().collection('settings').doc('scheduling').get();
  const s = { ...DEFAULT_SETTINGS, ...(snap.exists ? snap.data() : {}) };
  // Tolerate several addresses typed into the one-mailbox field: the first is the main calendar, the rest are extra.
  const split = (v) => String(v || '').split(/[\s,;]+/).map((x) => x.trim().toLowerCase()).filter((x) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x));
  const main = split(s.calendarUser);
  s.calendarUser = main[0] || process.env.CALENDAR_USER || '';
  s.extraCalendars = [...new Set([...main.slice(1), ...(Array.isArray(s.extraCalendars) ? s.extraCalendars : split(s.extraCalendars))].map((x) => String(x).toLowerCase()))]
    .filter((x) => x && x !== s.calendarUser);
  return s;
}

// Fill in defaults so older or partial meeting types still work.
export function normalizeType(id, t) {
  return {
    id,
    name: t.name || 'Meeting',
    slug: t.slug || id,
    description: t.description || '',
    durationMin: Number(t.durationMin) || 30,
    color: t.color || '#5c2d91',
    active: t.active !== false,
    // Who can book: 'public' (listed on the booking page), 'link' (anyone with the link), 'office' (staff only)
    bookingMode: ['public', 'link', 'office'].includes(t.bookingMode) ? t.bookingMode : (t.hidden ? 'link' : 'public'),
    hidden: Boolean(t.hidden),
    locations: Array.isArray(t.locations) && t.locations.length ? t.locations : [{ kind: 'phone_invitee' }],
    schedule: t.schedule || {},
    dateOverrides: Array.isArray(t.dateOverrides) ? t.dateOverrides : [],
    bufferBeforeMin: Number(t.bufferBeforeMin) || 0,
    bufferAfterMin: Number(t.bufferAfterMin) || 0,
    minNoticeMin: t.minNoticeMin == null ? 240 : Number(t.minNoticeMin),
    maxPerDay: t.maxPerDay ? Number(t.maxPerDay) : null,
    windowDays: Number(t.windowDays) || 60,
    // Optional fixed booking period (like Calendly's "within a date range"): 'YYYY-MM-DD' or ''.
    rangeStart: /^\d{4}-\d{2}-\d{2}$/.test(t.rangeStart || '') ? t.rangeStart : '',
    rangeEnd: /^\d{4}-\d{2}-\d{2}$/.test(t.rangeEnd || '') ? t.rangeEnd : '',
    incrementMin: Number(t.incrementMin) || 30,
    questions: Array.isArray(t.questions) ? t.questions : [],
    reminders: Array.isArray(t.reminders) ? t.reminders.map(Number) : [1440, 60],
    confirmationNote: t.confirmationNote || '',
    // true = new bookings from the website wait for the firm to confirm them (the time is still held)
    requiresApproval: Boolean(t.requiresApproval),
    // When set, Calendly decides the open times (its rules + every calendar connected to it).
    calendlyUrl: typeof t.calendlyUrl === 'string' ? t.calendlyUrl.trim().slice(0, 300) : '',
    sortOrder: Number(t.sortOrder) || 0,
  };
}

export async function getTypeBySlug(slug) {
  const snap = await db().collection('meetingTypes').where('slug', '==', slug).limit(1).get();
  if (snap.empty) return null;
  return normalizeType(snap.docs[0].id, snap.docs[0].data());
}

// What visitors may see about a meeting type (no Zoom links, no phone numbers until booked).
export function publicType(t) {
  const labels = {
    in_person: (l) => l.label || 'In person',
    zoom: () => 'Zoom video call',
    teams: () => 'Microsoft Teams video call',
    phone_invitee: () => 'Phone call — we call you',
    phone_host: () => 'Phone call — you call us',
    custom: (l) => l.label || 'Other',
  };
  return {
    slug: t.slug, name: t.name, description: t.description, durationMin: t.durationMin, color: t.color,
    windowDays: t.windowDays, requiresApproval: t.requiresApproval,
    locations: t.locations.map((l, i) => ({ index: i, kind: l.kind, label: (labels[l.kind] || labels.custom)(l), area: l.kind === 'in_person' ? (l.address || '') : '' })),
    questions: t.questions.map((q) => ({ id: q.id, label: q.label, type: q.type || 'text', required: Boolean(q.required), options: q.options || [] })),
  };
}

// The open intervals (minutes after midnight, New York time) for one date.
export function hoursFor(type, settings, ymd) {
  if ((settings.daysOff || []).some((d) => d.date === ymd)) return [];
  const override = type.dateOverrides.find((o) => o.date === ymd);
  const list = override ? (override.intervals || []) : (type.schedule[dayKey(ymd)] || []);
  const ivs = list
    .filter((iv) => iv.start && iv.end && toMin(iv.end) > toMin(iv.start))
    .map((iv) => [toMin(iv.start), toMin(iv.end)])
    .sort((a, b) => a[0] - b[0]);
  // Join ranges that touch or overlap (e.g. 8:30–10:00 and 10:00–11:30 → 8:30–11:30), as Calendly does.
  const merged = [];
  for (const iv of ivs) {
    const last = merged[merged.length - 1];
    if (last && iv[0] <= last[1]) last[1] = Math.max(last[1], iv[1]);
    else merged.push([...iv]);
  }
  return merged;
}

const overlaps = (a0, a1, b0, b1) => a0 < b1 && b0 < a1;

// Outlook busy times for the firm calendar between two instants: [{start, end}] in ms.
// Busy times from the main calendar plus any extra calendars. A problem with an extra calendar is
// reported (opts.report) but never stops booking; a problem with the main calendar does.
export async function outlookBusy(settings, fromMs, toMs, opts = {}) {
  if (!settings.outlookSync) return [];
  if (!settings.calendarUser || !graphConfigured()) {
    throw new Error('Outlook calendar is not connected (set the calendar mailbox in Settings and the Microsoft keys in Vercel).');
  }
  const iso = (ms) => new Date(ms).toISOString().slice(0, 19);
  const out = [];
  // getSchedule accepts up to 62 days per request.
  for (let s = fromMs; s < toMs; s += 60 * 24 * 60 * MIN) {
    const e = Math.min(toMs, s + 60 * 24 * 60 * MIN);
    const data = await graph('POST', `/users/${encodeURIComponent(settings.calendarUser)}/calendar/getSchedule`, {
      schedules: [settings.calendarUser, ...(settings.extraCalendars || [])],
      startTime: { dateTime: iso(s), timeZone: 'UTC' },
      endTime: { dateTime: iso(e), timeZone: 'UTC' },
      availabilityViewInterval: 15,
    });
    for (const [i, sched] of (data?.value || []).entries()) {
      const who = sched.scheduleId || (i ? settings.extraCalendars[i - 1] : settings.calendarUser);
      if (sched?.error) {
        if (i === 0) throw new Error(`Outlook: ${sched.error.message || 'calendar not readable'}`);
        console.warn('extra calendar not readable', who, sched.error.message);
        if (opts.report) opts.report[who] = { error: sched.error.message || 'not readable' };
        continue;
      }
      let n = 0;
      for (const it of sched?.scheduleItems || []) {
        if (!['busy', 'oof', 'tentative'].includes(it.status)) continue;
        const toMs2 = (x) => Date.parse(x.dateTime.endsWith('Z') ? x.dateTime : `${x.dateTime}Z`);
        out.push({ start: toMs2(it.start), end: toMs2(it.end) });
        n++;
      }
      if (opts.report) opts.report[who] = { busy: (opts.report[who]?.busy || 0) + n };
    }
  }
  return out;
}

// Confirmed bookings (all meeting types) whose blocked time touches [fromMs, toMs).
export async function bookingsBetween(fromMs, toMs) {
  const snap = await db().collection('bookings')
    .where('blockStart', '>=', new Date(fromMs - 24 * 60 * MIN).toISOString())
    .where('blockStart', '<', new Date(toMs).toISOString())
    .get();
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }))
    .filter((b) => b.status === 'confirmed' && Date.parse(b.blockEnd) > fromMs);
}

/**
 * Open start times for a meeting type between two New York dates (inclusive).
 * @returns {Promise<{ slots: string[] }>} ISO UTC start times
 * opts.exclude = a booking being rescheduled (its own time doesn't count as busy).
 */
export async function openSlots(type, settings, fromYmd, toYmd, opts = {}) {
  const now = opts.now ?? Date.now();
  const today = localDate(new Date(now));
  const viaCalendly = Boolean(type.calendlyUrl);
  let lastDay = addDays(today, viaCalendly ? 120 : type.windowDays); // Calendly applies its own booking window
  if (type.rangeEnd && !viaCalendly) lastDay = type.rangeEnd; // a fixed period replaces "days ahead"
  if (fromYmd < today) fromYmd = today;
  if (type.rangeStart && !viaCalendly && fromYmd < type.rangeStart) fromYmd = type.rangeStart;
  if (toYmd > lastDay) toYmd = lastDay;
  if (fromYmd > toYmd) return { slots: [] };

  const rangeStart = zonedToUtc(fromYmd, '00:00').getTime();
  const rangeEnd = zonedToUtc(addDays(toYmd, 1), '00:00').getTime();
  const pad = (type.bufferBeforeMin + type.bufferAfterMin + type.durationMin) * MIN;

  const ex = opts.exclude;
  const bookings = (opts.bookings || (await bookingsBetween(rangeStart - pad, rangeEnd + pad)))
    .filter((b) => !ex || b.id !== ex.id);
  // Calendly already accounts for every connected calendar, so Outlook isn't asked separately.
  let busy = opts.busy || (viaCalendly ? [] : await outlookBusy(settings, rangeStart - pad, rangeEnd + pad));
  if (ex) busy = busy.filter((x) => !(x.start === Date.parse(ex.start) && x.end === Date.parse(ex.end)));

  const blocks = [
    ...busy,
    ...bookings.map((b) => ({ start: Date.parse(b.blockStart), end: Date.parse(b.blockEnd) })),
  ];
  const perDay = {};
  for (const b of bookings) if (b.typeId === type.id) perDay[b.localDate] = (perDay[b.localDate] || 0) + 1;

  if (viaCalendly) {
    // Calendly's open times, minus anything already booked on this website (in case it hasn't reached a calendar yet).
    const times = opts.calendlyTimes || (await calendlyTimes(type.calendlyUrl, rangeStart, rangeEnd));
    const slots = [...new Set(times)].filter((iso) => {
      const start = Date.parse(iso);
      if (start < now || start < rangeStart || start >= rangeEnd) return false;
      const b0 = start - type.bufferBeforeMin * MIN;
      const b1 = start + (type.durationMin + type.bufferAfterMin) * MIN;
      return !blocks.some((x) => overlaps(b0, b1, x.start, x.end));
    }).sort();
    return { slots, source: 'calendly' };
  }

  const earliest = now + type.minNoticeMin * MIN;
  const slots = [];
  for (let ymd = fromYmd; ymd <= toYmd; ymd = addDays(ymd, 1)) {
    if (type.maxPerDay && (perDay[ymd] || 0) >= type.maxPerDay) continue;
    for (const [open, close] of hoursFor(type, settings, ymd)) {
      for (let m = open; m + type.durationMin <= close; m += type.incrementMin) {
        const start = zonedToUtc(ymd, toHM(m)).getTime();
        if (start < earliest) continue;
        const end = start + type.durationMin * MIN;
        const b0 = start - type.bufferBeforeMin * MIN;
        const b1 = end + type.bufferAfterMin * MIN;
        if (blocks.some((x) => overlaps(b0, b1, x.start, x.end))) continue;
        slots.push(new Date(start).toISOString());
      }
    }
  }
  return { slots };
}

// Times a booking holds on the calendar.
export function bookingTimes(type, startIso) {
  const start = Date.parse(startIso);
  const end = start + type.durationMin * MIN;
  return {
    start: new Date(start).toISOString(),
    end: new Date(end).toISOString(),
    blockStart: new Date(start - type.bufferBeforeMin * MIN).toISOString(),
    blockEnd: new Date(end + type.bufferAfterMin * MIN).toISOString(),
    localDate: localDate(new Date(start)),
  };
}

/* ── Outlook calendar events for bookings ── */
function eventBody(type, booking, loc) {
  const lines = [
    `<p><b>${esc(booking.invitee.name)}</b><br>${esc(booking.invitee.email)}${booking.invitee.phone ? `<br>${esc(booking.invitee.phone)}` : ''}</p>`,
    `<p>Location: ${esc(loc.text)}</p>`,
    ...Object.entries(booking.answersLabeled || {}).map(([k, v]) => `<p><b>${esc(k)}</b><br>${esc(v)}</p>`),
    '<p style="color:#888">Booked through the Wedderburn Law website.</p>',
  ];
  return lines.join('');
}
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export async function createOutlookEvent(settings, type, booking, loc) {
  if (!settings.outlookSync || !settings.calendarUser || !graphConfigured()) return null;
  const ev = await graph('POST', `/users/${encodeURIComponent(settings.calendarUser)}/events`, {
    subject: `${type.name}: ${booking.invitee.name}`,
    body: { contentType: 'HTML', content: eventBody(type, booking, loc) },
    start: { dateTime: booking.start.slice(0, 19), timeZone: 'UTC' },
    end: { dateTime: booking.end.slice(0, 19), timeZone: 'UTC' },
    location: { displayName: loc.text.slice(0, 250) },
    showAs: 'busy',
    categories: ['Website booking'],
    transactionId: booking.id,
    ...(loc.kind === 'teams' ? { isOnlineMeeting: true, onlineMeetingProvider: 'teamsForBusiness' } : {}),
  });
  return { id: ev.id, joinUrl: ev.onlineMeeting?.joinUrl || null, webLink: ev.webLink || null };
}

export async function moveOutlookEvent(settings, booking) {
  if (!booking.outlookEventId || !settings.calendarUser || !graphConfigured()) return;
  await graph('PATCH', `/users/${encodeURIComponent(settings.calendarUser)}/events/${encodeURIComponent(booking.outlookEventId)}`, {
    start: { dateTime: booking.start.slice(0, 19), timeZone: 'UTC' },
    end: { dateTime: booking.end.slice(0, 19), timeZone: 'UTC' },
  });
}

export async function deleteOutlookEvent(settings, booking) {
  if (!booking.outlookEventId || !settings.calendarUser || !graphConfigured()) return;
  try {
    await graph('DELETE', `/users/${encodeURIComponent(settings.calendarUser)}/events/${encodeURIComponent(booking.outlookEventId)}`);
  } catch (err) {
    if (err.status !== 404) throw err; // already gone is fine
  }
}

// Words for where the meeting happens, for emails and the calendar.
export function locationText(loc, booking) {
  switch (loc.kind) {
    case 'in_person': return [loc.label, loc.address].filter(Boolean).join(' — ') || 'In person';
    case 'zoom': return booking?.joinUrl || loc.url ? `Zoom: ${booking?.joinUrl || loc.url}` : 'Zoom (link will be sent before the meeting)';
    case 'teams': return booking?.joinUrl ? `Microsoft Teams: ${booking.joinUrl}` : 'Microsoft Teams (link will be sent)';
    case 'phone_invitee': return `Phone call — we will call you at ${booking?.invitee?.phone || 'your number'}`;
    case 'phone_host': return `Phone call — please call ${loc.number || '(201) 898-0287'}`;
    default: return [loc.label, loc.details].filter(Boolean).join(': ') || 'To be confirmed';
  }
}
