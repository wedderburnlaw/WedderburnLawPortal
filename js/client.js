/* WEDDERBURN LAW — Client login ("Your appointments").
   Step 1: the client enters their email; we send a sign-in link.
   Step 2: the link (client.html?t=…) shows their appointments. Text from the server is inserted with textContent. */
(function () {
  const PHONE = '(201) 898-0287';
  const area = document.getElementById('cl-area');
  const qs = new URLSearchParams(location.search);
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/New_York';
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const when = (iso) => new Intl.DateTimeFormat('en-US', { timeZone: tz, weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }).format(new Date(iso));
  async function api(payload) {
    const r = await fetch('/api/client', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.error || `Something went wrong. Please call ${PHONE}.`);
    return d;
  }

  /* Step 1 */
  const form = document.getElementById('cl-form');
  if (form) form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const status = form.querySelector('.form-status');
    const email = form.email.value.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { status.textContent = 'Please enter a valid email address.'; status.className = 'form-status err'; form.email.focus(); return; }
    const btn = form.querySelector('button[type=submit]');
    btn.disabled = true; btn.textContent = 'Sending…';
    try {
      await api({ action: 'send-link', email });
      area.textContent = '';
      const box = el('div', 'cl-form');
      box.append(el('h2', 'cl-h', 'Check your email.'));
      const p = el('p'); p.append(document.createTextNode('If we have appointments for '), el('strong', null, email), document.createTextNode(', we just sent a sign-in link to it. Open the email and press “See my appointments”.'));
      box.append(p, el('p', 'form-note', 'It can take a minute to arrive. If you don’t see it, check your junk or spam folder.'));
      area.append(box);
    } catch (err) {
      status.textContent = err.message; status.className = 'form-status err';
      btn.disabled = false; btn.textContent = 'Email me a sign-in link';
    }
  });

  /* Step 2 */
  const token = qs.get('t');
  if (!token) return;
  area.textContent = '';
  area.append(el('p', 'bk-status', 'Opening your appointments…'));
  api({ action: 'list', token }).then((d) => {
    area.textContent = '';
    const top = el('div', 'cl-top');
    top.append(el('h2', 'cl-h', d.name ? `Hello, ${d.name}.` : 'Your appointments'));
    const book = el('a', 'btn', 'Book a new appointment'); book.href = '/book.html';
    top.append(book);
    area.append(top);
    area.append(el('p', 'muted', `Signed in as ${d.email}. Times are shown in your time zone.`));

    const card = (x, past) => {
      const a = el('article', `cl-appt${past ? ' past' : ''}`);
      a.append(el('h3', null, x.typeName));
      a.append(el('p', 'when', `${when(x.start)} · ${x.durationMin} minutes`));
      if (x.locationText) a.append(el('p', 'where', x.locationText));
      const badge = x.status === 'cancelled' ? el('span', 'cl-badge grey', 'Cancelled')
        : past ? el('span', 'cl-badge grey', 'Past')
        : x.suggested ? el('span', 'cl-badge gold', 'Kimberly suggested a new time — please choose')
        : x.pending ? el('span', 'cl-badge gold', 'Waiting for Kimberly to confirm')
        : el('span', 'cl-badge', 'Confirmed');
      const row = el('p'); row.append(badge); a.append(row);
      if (!past) {
        const acts = el('div', 'btn-row');
        if (x.joinUrl) { const j = el('a', 'btn-outline', 'Join video call'); j.href = x.joinUrl; j.target = '_blank'; j.rel = 'noopener'; acts.append(j); }
        const m = el('a', 'btn', x.suggested ? 'Choose a new time' : 'Reschedule or cancel'); m.href = x.manageUrl;
        acts.append(m);
        a.append(acts);
      }
      return a;
    };

    area.append(el('h2', 'cl-h', 'Coming up'));
    const up = el('div', 'cl-list');
    if (d.upcoming.length) d.upcoming.forEach((x) => up.append(card(x, false)));
    else up.append(el('p', 'lead', 'You have no upcoming appointments.'));
    area.append(up);
    if (d.past.length) {
      area.append(el('h2', 'cl-h', 'Earlier'));
      const pl = el('div', 'cl-list');
      d.past.forEach((x) => pl.append(card(x, true)));
      area.append(pl);
    }
    history.replaceState(null, '', location.pathname + location.search); // keep link usable on refresh
  }).catch((err) => {
    area.textContent = '';
    const box = el('div', 'cl-form');
    box.append(el('h2', 'cl-h', 'This link has expired.'));
    box.append(el('p', null, err.message));
    const again = el('a', 'btn', 'Get a new sign-in link'); again.href = '/client.html';
    box.append(again);
    area.append(box);
  });
})();
