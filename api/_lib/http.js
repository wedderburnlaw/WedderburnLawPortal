// Small request helpers shared by the API functions.
export function json(res, status, data) {
  res.status(status);
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(data));
}

export function body(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  try { return JSON.parse(req.body || '{}'); } catch { return {}; }
}

export const clean = (v, max = 200) => String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max);
export const isEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
export const digits = (v) => String(v || '').replace(/\D/g, '');

// Public view of an event: only what visitors may see.
export function publicEvent(id, ev) {
  const capacity = ev.capacity ?? null;
  const taken = ev.registeredCount || 0;
  return {
    id,
    title: ev.title,
    summary: ev.summary || '',
    description: ev.description || '',
    date: ev.date,
    startTime: ev.startTime || '',
    endTime: ev.endTime || '',
    locationName: ev.locationName || '',
    address: ev.address || '',
    isOnline: Boolean(ev.onlineUrl),
    capacity,
    spotsLeft: capacity == null ? null : Math.max(0, capacity - taken),
    status: ev.status,
  };
}
