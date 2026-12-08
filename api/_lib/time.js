// Date and time helpers. The firm's hours are set in New York time.
export const TZ = 'America/New_York';
export const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

const fmtCache = new Map();
function partsIn(d, tz) {
  const key = tz;
  if (!fmtCache.has(key)) {
    fmtCache.set(key, new Intl.DateTimeFormat('en-US', {
      timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', weekday: 'short',
    }));
  }
  return Object.fromEntries(fmtCache.get(key).formatToParts(d).map((p) => [p.type, p.value]));
}

// "YYYY-MM-DD" for an instant, as seen in a time zone (default New York).
export function localDate(d = new Date(), tz = TZ) {
  const p = partsIn(d, tz);
  return `${p.year}-${p.month}-${p.day}`;
}
export const nyDate = (d = new Date()) => localDate(d, TZ);

// Add days to a "YYYY-MM-DD" string.
export function addDays(ymd, days) {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

// Day key ('mon'...) for a "YYYY-MM-DD".
export function dayKey(ymd) {
  const [y, m, d] = ymd.split('-').map(Number);
  return DAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
}

// The UTC instant for a wall-clock date and time in a time zone (default New York).
export function zonedToUtc(ymd, hm = '00:00', tz = TZ) {
  const [y, mo, d] = ymd.split('-').map(Number);
  const [h, mi] = hm.split(':').map(Number);
  const wanted = Date.UTC(y, mo - 1, d, h, mi);
  let guess = wanted;
  for (let i = 0; i < 3; i++) {
    const p = partsIn(new Date(guess), tz);
    const seen = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute);
    if (seen === wanted) break;
    guess += wanted - seen;
  }
  return new Date(guess);
}
export const nyToUtc = (ymd, hm) => zonedToUtc(ymd, hm, TZ);

// "HH:MM" → minutes after midnight, and back.
export const toMin = (hm) => { const [h, m] = hm.split(':').map(Number); return h * 60 + m; };
export const toHM = (min) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;

export function isValidTz(tz) {
  try { new Intl.DateTimeFormat('en-US', { timeZone: tz }); return true; } catch { return false; }
}

// "Tuesday, January 12, 2027 at 2:00 PM Eastern Standard Time"
export function fmtWhen(iso, tz = TZ) {
  const d = new Date(iso);
  const date = new Intl.DateTimeFormat('en-US', { timeZone: tz, weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }).format(d);
  const time = new Intl.DateTimeFormat('en-US', { timeZone: tz, hour: 'numeric', minute: '2-digit' }).format(d);
  const zone = new Intl.DateTimeFormat('en-US', { timeZone: tz, timeZoneName: 'long' }).formatToParts(d).find((p) => p.type === 'timeZoneName')?.value || tz;
  return { date, time, zone, full: `${date} at ${time} ${zone}` };
}
