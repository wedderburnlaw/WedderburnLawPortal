// GET /api/types            → meeting types shown on the scheduling page
// GET /api/types?slug=xyz   → one meeting type (secret types work by direct link)
import { db, requireAdmin } from './_lib/firebase.js';
import { json } from './_lib/http.js';
import { normalizeType, publicType, getTypeBySlug } from './_lib/scheduling.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') return json(res, 405, { error: 'Method not allowed' });
  try {
    const slug = typeof req.query?.slug === 'string' ? req.query.slug : '';
    if (slug) {
      const t = await getTypeBySlug(slug);
      if (!t || !t.active) return json(res, 404, { error: 'This meeting type is not available.' });
      if (t.bookingMode === 'office' && !(req.headers.authorization && (await requireAdmin(req)))) {
        return json(res, 404, { error: 'This meeting is scheduled by our office. Please call (201) 898-0287.' });
      }
      return json(res, 200, { type: publicType(t) });
    }
    const snap = await db().collection('meetingTypes').get();
    const types = snap.docs.map((d) => normalizeType(d.id, d.data()))
      .filter((t) => t.active && t.bookingMode === 'public')
      .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name))
      .map(publicType);
    return json(res, 200, { types });
  } catch (err) {
    console.error(err);
    return json(res, 500, { error: 'Scheduling is unavailable right now. Please call (201) 898-0287.' });
  }
}
