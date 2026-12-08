// GET /api/availability?type=slug&from=YYYY-MM-DD&to=YYYY-MM-DD[&b=bookingId&t=token]
// Open start times (UTC) for a meeting type. With b & t, the caller's own booking is ignored (for rescheduling).
import { db, requireAdmin } from './_lib/firebase.js';
import { json } from './_lib/http.js';
import { getSettings, getTypeBySlug, openSlots } from './_lib/scheduling.js';
import { addDays, nyDate } from './_lib/time.js';

const ymd = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(v || '') ? v : null);

export default async function handler(req, res) {
  if (req.method !== 'GET') return json(res, 405, { error: 'Method not allowed' });
  const q = req.query || {};
  try {
    const type = await getTypeBySlug(String(q.type || ''));
    if (!type || !type.active) return json(res, 404, { error: 'This meeting type is not available.' });
    if (type.bookingMode === 'office' && !(req.headers.authorization && (await requireAdmin(req)))) {
      return json(res, 404, { error: 'This meeting is scheduled by our office. Please call (201) 898-0287.' });
    }
    const from = ymd(q.from) || nyDate();
    let to = ymd(q.to) || addDays(from, 34);
    if (to > addDays(from, 42)) to = addDays(from, 42);

    let exclude = null;
    if (q.b && q.t) {
      const snap = await db().collection('bookings').doc(String(q.b)).get();
      if (snap.exists && snap.data().token === q.t) exclude = { id: snap.id, ...snap.data() };
    }
    const settings = await getSettings();
    const { slots } = await openSlots(type, settings, from, to, { exclude });
    res.setHeader('Cache-Control', 'no-store');
    return json(res, 200, { slots, from, to, timezone: settings.timezone });
  } catch (err) {
    console.error('availability failed', err);
    return json(res, 503, { error: 'We could not check the calendar just now. Please try again in a minute, or call (201) 898-0287.' });
  }
}
