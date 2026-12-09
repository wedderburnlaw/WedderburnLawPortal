// Calendly "guard": read open times from Calendly so the firm's Calendly rules
// (hours, early-leave days, buffers, notice) and every calendar connected to Calendly
// (both Outlook calendars and Gmail) decide what the website offers.
// Needs CALENDLY_TOKEN (a Calendly personal access token) in Vercel's environment variables.
const API = 'https://api.calendly.com';
const DAY = 24 * 3600 * 1000;

// Accept the name in any letter case (e.g. Calendly_Token).
const token = () => process.env.CALENDLY_TOKEN
  || Object.entries(process.env).find(([k]) => k.toUpperCase() === 'CALENDLY_TOKEN')?.[1] || '';
export const calendlyConnected = () => Boolean(token());

async function call(path, params = {}) {
  const url = new URL(path.startsWith('http') ? path : `${API}${path}`);
  for (const [k, v] of Object.entries(params)) if (v != null) url.searchParams.set(k, v);
  const r = await fetch(url, { headers: { Authorization: `Bearer ${token()}`, 'Content-Type': 'application/json' } });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) {
    const err = new Error(`Calendly ${r.status}: ${data.message || data.title || r.statusText}`);
    err.status = r.status;
    throw err;
  }
  return data;
}

let meCache = null;
export async function calendlyMe() {
  if (!meCache) meCache = (await call('/users/me')).resource;
  return meCache;
}

export async function calendlyEventTypes() {
  const me = await calendlyMe();
  const out = [];
  let next = `${API}/event_types?user=${encodeURIComponent(me.uri)}&count=100`;
  while (next) {
    const d = await call(next);
    out.push(...d.collection.map((e) => ({ name: e.name, uri: e.uri, link: e.scheduling_url, durationMin: e.duration, active: e.active })));
    next = d.pagination?.next_page || null;
  }
  return out;
}

const norm = (s) => String(s || '').trim().toLowerCase().replace(/[?#].*$/, '').replace(/\/+$/, '');
const typeCache = new Map();
// The meeting type stores the Calendly link (e.g. https://calendly.com/wedderburnlaw/introduction-call).
export async function resolveCalendlyType(link) {
  const key = norm(link);
  if (typeCache.has(key)) return typeCache.get(key);
  const found = (await calendlyEventTypes()).find((e) => norm(e.link) === key || norm(e.uri) === key);
  if (!found) throw new Error(`No Calendly event type matches ${link}`);
  typeCache.set(key, found);
  return found;
}

// Start times Calendly would offer for this event type between two instants (ms).
export async function calendlyTimes(link, fromMs, toMs) {
  if (!calendlyConnected()) throw new Error('Calendly is not connected (CALENDLY_TOKEN is missing).');
  const et = await resolveCalendlyType(link);
  const starts = [];
  let a = Math.max(fromMs, Date.now() + 60_000);   // Calendly only accepts future start times
  while (a < toMs) {
    const b = Math.min(toMs, a + 7 * DAY - 60_000); // at most one week per request
    const d = await call('/event_type_available_times', { event_type: et.uri, start_time: new Date(a).toISOString(), end_time: new Date(b).toISOString() });
    for (const s of d.collection || []) if (s.status === 'available') starts.push(new Date(s.start_time).toISOString());
    a = b;
  }
  return starts;
}
