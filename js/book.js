/* ============================================================
   WEDDERBURN LAW — Scheduling (book.html & manage.html)
   Reads open times from /api/availability, books through /api/book,
   reschedules / cancels through /api/booking.
   Server text is always inserted with textContent, never as HTML.
   ============================================================ */
(function () {
  const PHONE = '(201) 898-0287';
  const FIRM_TZ = 'America/New_York';
  const page = document.body.dataset.page;
  const qs = new URLSearchParams(location.search);
  let viewerTz = Intl.DateTimeFormat().resolvedOptions().timeZone || FIRM_TZ;

  /* ── helpers ── */
  const $ = (id) => document.getElementById(id);
  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  async function api(url, payload) {
    const res = await fetch(url, payload ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) } : undefined);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `Something went wrong. Please call ${PHONE}.`);
    return data;
  }
  const ymdIn = (d, tz) => new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
  const timeIn = (iso, tz) => new Intl.DateTimeFormat('en-US', { timeZone: tz, hour: 'numeric', minute: '2-digit' }).format(new Date(iso));
  const dateIn = (iso, tz) => new Intl.DateTimeFormat('en-US', { timeZone: tz, weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }).format(new Date(iso));
  const zoneName = (tz) => new Intl.DateTimeFormat('en-US', { timeZone: tz, timeZoneName: 'long' }).formatToParts(new Date()).find((p) => p.type === 'timeZoneName')?.value || tz;
  const ymdLong = (ymd) => new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', weekday: 'long', month: 'long', day: 'numeric' }).format(new Date(ymd + 'T12:00:00Z'));
  const addDays = (ymd, n) => { const [y, m, d] = ymd.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10); };
  function failMsg(msg) {
    const p = el('p', 'bk-status');
    p.append(document.createTextNode(`${msg || 'Scheduling is not available right now.'} You can also call `));
    const a = el('a', null, PHONE); a.href = 'tel:+12018980287';
    p.append(a, document.createTextNode('.'));
    return p;
  }
  const locIcon = { in_person: 'In person', zoom: 'Zoom', teams: 'Teams', phone_invitee: 'Phone', phone_host: 'Phone', custom: '' };
  const locSummary = (t) => t.locations.map((l) => locIcon[l.kind] || l.label).filter(Boolean).filter((v, i, a) => a.indexOf(v) === i).join(' or ');

  /* ── Time zone picker ── */
  function tzSelect(onChange) {
    const wrap = el('div', 'bk-tz');
    const id = 'tz-' + Math.random().toString(36).slice(2, 7);
    const lab = el('label', null, 'Times shown in:'); lab.htmlFor = id;
    const sel = el('select'); sel.id = id;
    const common = ['America/New_York', 'America/Chicago', 'America/Denver', 'America/Los_Angeles', 'America/Puerto_Rico', 'America/Jamaica', 'Europe/London', 'Africa/Lagos', 'Asia/Kolkata'];
    let all = [];
    try { all = Intl.supportedValuesOf('timeZone'); } catch { all = common; }
    const list = [viewerTz, ...common.filter((z) => z !== viewerTz), ...all.filter((z) => z !== viewerTz && !common.includes(z))];
    for (const z of list) {
      let label = z.replace(/_/g, ' ');
      try { label = `${zoneName(z)} (${z.split('/').pop().replace(/_/g, ' ')})`; } catch { /* keep */ }
      sel.append(new Option(label, z));
    }
    sel.value = viewerTz;
    sel.addEventListener('change', () => { viewerTz = sel.value; onChange(); });
    wrap.append(lab, sel);
    return wrap;
  }

  /* ── Date & time picker ── */
  function picker(host, { slug, extra = '', onPick, heading }) {
    host.textContent = '';
    if (heading) host.append(el('h3', null, heading));
    const box = el('div', 'bk-pick');
    const calCol = el('div');
    const timeCol = el('div', 'bk-times');
    box.append(calCol, timeCol);
    host.append(box);

    const todayYmd = ymdIn(new Date(), viewerTz);
    let month = todayYmd.slice(0, 7); // YYYY-MM shown
    let selected = null;
    const cache = {}; // month → { byDate: {ymd: [iso]} }
    let autoAdvance = 2;

    async function loadMonth(m) {
      if (cache[m]) return cache[m];
      const from = addDays(`${m}-01`, -1);
      const to = addDays(`${m}-01`, 32);
      const data = await api(`/api/availability?type=${encodeURIComponent(slug)}&from=${from}&to=${to}${extra}`);
      cache[m] = data.slots;
      return data.slots;
    }
    function group(slots) {
      const byDate = {};
      for (const iso of slots) (byDate[ymdIn(new Date(iso), viewerTz)] ||= []).push(iso);
      return byDate;
    }

    async function render() {
      calCol.textContent = '';
      timeCol.textContent = '';
      calCol.append(el('p', 'bk-empty', 'Checking open times…'));
      let slots;
      try {
        slots = await loadMonth(month);
      } catch (err) {
        calCol.textContent = '';
        calCol.append(failMsg(err.message));
        return;
      }
      const byDate = group(slots);
      const inMonth = Object.keys(byDate).filter((d) => d.startsWith(month));
      if (!inMonth.length && autoAdvance > 0 && !selected) {
        autoAdvance--;
        month = addDays(`${month}-01`, 32).slice(0, 7);
        return render();
      }
      autoAdvance = 0;

      calCol.textContent = '';
      const head = el('div', 'bk-cal-head');
      const prev = el('button', 'bk-nav', '‹'); prev.type = 'button'; prev.setAttribute('aria-label', 'Previous month');
      const next = el('button', 'bk-nav', '›'); next.type = 'button'; next.setAttribute('aria-label', 'Next month');
      prev.disabled = month <= todayYmd.slice(0, 7);
      const title = el('div', 'month', new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', month: 'long', year: 'numeric' }).format(new Date(`${month}-15T12:00:00Z`)));
      title.setAttribute('aria-live', 'polite');
      head.append(prev, title, next);
      prev.addEventListener('click', () => { month = addDays(`${month}-01`, -1).slice(0, 7); selected = null; render(); });
      next.addEventListener('click', () => { month = addDays(`${month}-01`, 32).slice(0, 7); selected = null; render(); });

      const grid = el('div', 'bk-cal');
      grid.setAttribute('role', 'grid');
      ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].forEach((d) => grid.append(el('div', 'dow', d)));
      const first = new Date(`${month}-01T12:00:00Z`).getUTCDay();
      for (let i = 0; i < first; i++) grid.append(el('div'));
      for (let d = `${month}-01`; d.startsWith(month); d = addDays(d, 1)) {
        const open = Boolean(byDate[d]);
        const btn = el('button', 'bk-day' + (open ? ' open' : '') + (d === selected ? ' on' : '') + (d === todayYmd ? ' today' : ''), String(Number(d.slice(8))));
        btn.type = 'button';
        btn.disabled = !open;
        btn.setAttribute('aria-label', `${ymdLong(d)}${open ? ', times available' : ', no times'}`);
        if (open) btn.addEventListener('click', () => { selected = d; render(); });
        grid.append(btn);
      }
      calCol.append(head, grid, tzSelect(() => { selected = null; render(); }));
      if (!inMonth.length) calCol.append(el('p', 'bk-empty', 'No open times this month. Try the next month, or call us.'));

      // Times for the chosen day
      if (selected && byDate[selected]) {
        timeCol.append(el('h4', null, ymdLong(selected)));
        const list = el('div', 'list');
        for (const iso of byDate[selected]) {
          const b = el('button', 'bk-time', timeIn(iso, viewerTz)); b.type = 'button';
          b.addEventListener('click', () => {
            list.querySelectorAll('.bk-time-row').forEach((r) => r.replaceWith(r._orig));
            const row = el('div', 'bk-time-row'); row._orig = b;
            const s = el('button', 'bk-time sel', timeIn(iso, viewerTz)); s.type = 'button'; s.tabIndex = -1;
            const go = el('button', 'bk-time go', 'Next'); go.type = 'button';
            go.setAttribute('aria-label', `Choose ${timeIn(iso, viewerTz)} on ${ymdLong(selected)}`);
            go.addEventListener('click', () => onPick(iso));
            row.append(s, go);
            b.replaceWith(row);
            go.focus();
          });
          list.append(b);
        }
        timeCol.append(list);
      } else if (inMonth.length) {
        timeCol.append(el('p', 'bk-empty', 'Choose a highlighted day to see open times.'));
      }
    }
    render();
  }

  /* ── Calendar links for the confirmation screen ── */
  function calendarLinks(title, startIso, endIso, where, details) {
    const z = (iso) => new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
    const g = new URL('https://calendar.google.com/calendar/render');
    g.searchParams.set('action', 'TEMPLATE');
    g.searchParams.set('text', title);
    g.searchParams.set('dates', `${z(startIso)}/${z(endIso)}`);
    g.searchParams.set('location', where);
    g.searchParams.set('details', details);
    const o = new URL('https://outlook.live.com/calendar/0/action/compose');
    o.searchParams.set('subject', title);
    o.searchParams.set('startdt', startIso);
    o.searchParams.set('enddt', endIso);
    o.searchParams.set('location', where);
    o.searchParams.set('body', details);
    const wrap = el('div', 'bk-actions');
    const a1 = el('a', 'btn-ghost', 'Add to Google Calendar'); a1.href = g.toString(); a1.target = '_blank'; a1.rel = 'noopener';
    const a2 = el('a', 'btn-ghost', 'Add to Outlook'); a2.href = o.toString(); a2.target = '_blank'; a2.rel = 'noopener';
    wrap.append(a1, a2);
    return wrap;
  }

  function summaryBox(typeName, startIso, durationMin, where) {
    const box = el('div', 'bk-summary');
    const p1 = el('p'); p1.append(el('strong', null, typeName)); box.append(p1);
    box.append(el('p', null, dateIn(startIso, viewerTz)));
    box.append(el('p', null, `${timeIn(startIso, viewerTz)} (${zoneName(viewerTz)}) · ${durationMin} minutes`));
    if (where) box.append(el('p', null, where));
    return box;
  }

  /* ── book.html ── */
  async function bookPage() {
    const slug = qs.get('type');
    const main = $('bk-main-area');
    if (!slug) return listTypes(main);

    let type;
    try { ({ type } = await api(`/api/types?slug=${encodeURIComponent(slug)}`)); } catch (err) {
      main.textContent = ''; main.append(failMsg(err.message)); return;
    }
    document.title = `${type.name} | Wedderburn Law`;
    $('page-title').textContent = type.name;
    $('page-subtitle').textContent = `${type.durationMin} minutes · ${locSummary(type)}`;

    main.textContent = '';
    const grid = el('div', 'bk-grid');
    const side = el('aside', 'bk-side');
    const area = el('section', 'bk-main');
    area.setAttribute('aria-live', 'polite');
    grid.append(side, area);
    main.append(grid);

    side.append(el('p', 'eyebrow', 'Wedderburn Law'), el('h2', null, type.name));
    const facts = el('ul', 'bk-facts');
    facts.append(el('li', null, `${type.durationMin} minutes`));
    type.locations.forEach((l) => facts.append(el('li', null, l.area ? `${l.label} — ${l.area}` : l.label)));
    const whenLi = el('li', 'chosen'); whenLi.hidden = true;
    facts.append(whenLi);
    side.append(facts);
    if (type.description) side.append(el('p', 'desc', type.description));

    const showPicker = () => {
      whenLi.hidden = true;
      picker(area, { slug, heading: 'Choose a day and time', onPick: showForm });
    };

    function showForm(iso) {
      whenLi.hidden = false;
      whenLi.textContent = `${dateIn(iso, viewerTz)}, ${timeIn(iso, viewerTz)} (${zoneName(viewerTz)})`;
      area.textContent = '';
      const back = el('button', 'bk-back', '← Choose a different time'); back.type = 'button';
      back.addEventListener('click', showPicker);
      area.append(back, el('h3', null, 'Your details'));

      const f = el('form', 'bk-form'); f.noValidate = true;
      const field = (id, label, type2, opts = {}) => {
        const wrap = el('div');
        const lab = el('label', null, label); lab.htmlFor = id;
        if (opts.optional) lab.append(' ', el('span', 'opt', '(optional)'));
        const input = type2 === 'textarea' ? el('textarea') : el('input');
        if (type2 !== 'textarea') input.type = type2;
        input.id = id; input.name = id;
        if (opts.autocomplete) input.autocomplete = opts.autocomplete;
        if (opts.inputmode) input.inputMode = opts.inputmode;
        wrap.append(lab, input);
        return wrap;
      };
      f.append(field('f-name', 'Your full name', 'text', { autocomplete: 'name' }));
      f.append(field('f-email', 'Email address', 'email', { autocomplete: 'email', inputmode: 'email' }));
      const needsPhone = () => type.locations[Number(f.querySelector('input[name=loc]:checked')?.value ?? 0)]?.kind === 'phone_invitee';
      const phoneWrap = field('f-phone', 'Phone number', 'tel', { autocomplete: 'tel', inputmode: 'tel' });
      f.append(phoneWrap);

      if (type.locations.length > 1) {
        const fs = el('fieldset');
        fs.append(el('legend', null, 'Where would you like to meet?'));
        type.locations.forEach((l, i) => {
          const lab = el('label', 'bk-choice');
          const r = el('input'); r.type = 'radio'; r.name = 'loc'; r.value = String(i); if (i === 0) r.checked = true;
          const t = el('span', null, l.label);
          if (l.area) t.append(el('small', null, l.area));
          lab.append(r, t);
          fs.append(lab);
        });
        f.append(fs);
      }
      const phoneOpt = () => {
        const lab = phoneWrap.querySelector('label');
        lab.textContent = needsPhone() ? 'Phone number (we will call you here)' : 'Phone number ';
        if (!needsPhone()) lab.append(el('span', 'opt', '(optional)'));
      };
      f.addEventListener('change', (e) => { if (e.target.name === 'loc') phoneOpt(); });
      phoneOpt();

      for (const q of type.questions) {
        const id = `q-${q.id}`;
        if (q.type === 'select') {
          const wrap = el('div');
          const lab = el('label', null, q.label); lab.htmlFor = id;
          if (!q.required) lab.append(' ', el('span', 'opt', '(optional)'));
          const s = el('select'); s.id = id; s.name = id;
          s.append(new Option('Choose one', ''));
          q.options.forEach((o) => s.append(new Option(o, o)));
          wrap.append(lab, s);
          f.append(wrap);
        } else {
          f.append(field(id, q.label, q.type === 'textarea' ? 'textarea' : 'text', { optional: !q.required }));
        }
      }
      const hp = el('div', 'bk-hp'); hp.setAttribute('aria-hidden', 'true');
      const hpi = el('input'); hpi.name = 'website'; hpi.tabIndex = -1; hpi.autocomplete = 'off';
      hp.append(hpi);
      f.append(hp);
      const err = el('p', 'bk-error'); err.setAttribute('role', 'alert');
      const submit = el('button', 'btn-primary', 'Schedule appointment'); submit.type = 'submit';
      f.append(err, submit, el('p', 'bk-fine', 'Scheduling a meeting does not create an attorney-client relationship. Please don’t include confidential details here.'));
      area.append(f);
      f.querySelector('#f-name').focus();

      f.addEventListener('submit', async (e) => {
        e.preventDefault();
        err.textContent = '';
        const val = (id) => (f.querySelector('#' + id)?.value || '').trim();
        const payload = {
          type: slug, start: iso, timezone: viewerTz,
          name: val('f-name'), email: val('f-email'), phone: val('f-phone'),
          locationIndex: Number(f.querySelector('input[name=loc]:checked')?.value ?? 0),
          answers: Object.fromEntries(type.questions.map((q) => [q.id, val(`q-${q.id}`)])),
          website: hpi.value,
        };
        if (!payload.name) { err.textContent = 'Please enter your name.'; return; }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(payload.email)) { err.textContent = 'Please check your email address.'; return; }
        if (needsPhone() && payload.phone.replace(/\D/g, '').length < 10) { err.textContent = 'Please give the phone number we should call.'; return; }
        const missing = type.questions.find((q) => q.required && !payload.answers[q.id]);
        if (missing) { err.textContent = `Please answer: ${missing.label}`; return; }
        submit.disabled = true; submit.textContent = 'Scheduling…';
        try {
          const r = await api('/api/book', payload);
          showDone(r, payload);
        } catch (ex) {
          err.textContent = ex.message;
          submit.disabled = false; submit.textContent = 'Schedule appointment';
          if (/no longer available|just taken|fully booked/.test(ex.message)) {
            const again = el('button', 'bk-back', 'Choose another time'); again.type = 'button';
            again.addEventListener('click', showPicker);
            err.after(again);
          }
        }
      });
    }

    function showDone(r, payload) {
      area.textContent = '';
      const done = el('div', 'bk-done');
      done.append(el('h3', null, r.pending ? 'Request received — this time is held for you.' : 'You’re scheduled.'));
      done.append(el('p', null, r.pending
        ? `Kimberly will confirm it by email shortly. We sent the details to ${payload.email}.`
        : `A confirmation has been sent to ${payload.email}, with a calendar invitation.`));
      done.append(summaryBox(type.name, r.start, type.durationMin, r.locationText));
      if (r.joinUrl) {
        const j = el('p'); const a = el('a', 'bk-link', 'Video call link'); a.href = r.joinUrl; a.target = '_blank'; a.rel = 'noopener';
        j.append(a); done.append(j);
      }
      done.append(calendarLinks(`${type.name} — Wedderburn Law`, r.start, r.end, r.locationText || '', `Questions: ${PHONE}`));
      const m = el('p', 'bk-fine');
      m.append(document.createTextNode('Need to change it? '));
      const ml = el('a', 'bk-link', 'Reschedule or cancel'); ml.href = `manage.html?b=${encodeURIComponent(r.id)}&t=${encodeURIComponent(r.token)}`;
      m.append(ml, document.createTextNode(' — the same link is in your email.'));
      done.append(m);
      area.append(done);
      whenLi.hidden = true;
      area.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    showPicker();
  }

  async function listTypes(main) {
    let types;
    try { ({ types } = await api('/api/types')); } catch (err) { main.textContent = ''; main.append(failMsg(err.message)); return; }
    main.textContent = '';
    if (!types.length) { main.append(failMsg('Online scheduling is not open right now.')); return; }
    if (types.length === 1) { location.replace(`book.html?type=${encodeURIComponent(types[0].slug)}`); return; }
    const grid = el('div', 'bk-types');
    for (const t of types) {
      const card = el('article', 'bk-type');
      card.style.borderTopColor = /^#[0-9a-f]{3,8}$/i.test(t.color) ? t.color : '';
      card.append(el('h2', null, t.name));
      card.append(el('p', 'meta', `${t.durationMin} minutes · ${locSummary(t)}`));
      if (t.description) card.append(el('p', 'desc', t.description.length > 220 ? t.description.slice(0, 217) + '…' : t.description));
      const a = el('a', 'btn-primary', 'Choose a time');
      a.href = `book.html?type=${encodeURIComponent(t.slug)}`;
      a.setAttribute('aria-label', `Choose a time for ${t.name}`);
      card.append(a);
      grid.append(card);
    }
    main.append(grid);
  }

  /* ── manage.html ── */
  async function managePage() {
    const id = qs.get('b') || '';
    const token = qs.get('t') || '';
    const main = $('bk-main-area');
    let data;
    try { data = await api('/api/booking', { action: 'lookup', id, token }); } catch (err) {
      main.textContent = ''; main.append(failMsg(err.message)); return;
    }
    const bk = data.booking;
    if (!bk) { main.textContent = ''; main.append(failMsg('We could not find that appointment. Please use the link in your confirmation email.')); return; }
    if (bk.timezone) viewerTz = bk.timezone;
    const area = el('section', 'bk-main');
    area.setAttribute('aria-live', 'polite');
    const wrap = el('div', 'bk-grid'); wrap.style.gridTemplateColumns = '1fr';
    wrap.append(area);
    main.textContent = '';
    main.append(wrap);

    function overview(note) {
      area.textContent = '';
      area.append(el('h3', null, bk.status === 'cancelled' ? 'This appointment is cancelled.' : `Hello ${bk.name}.`));
      if (note) area.append(el('p', 'bk-notice', note));
      if (bk.status !== 'cancelled' && bk.pending && bk.canChange) area.append(el('p', 'bk-status', 'We are holding this time for you. Kimberly will confirm it by email shortly.'));
      area.append(summaryBox(bk.typeName, bk.start, bk.durationMin, bk.status === 'cancelled' ? '' : bk.locationText));
      if (bk.canChange && bk.proposal && bk.proposal.times.length) { proposalBox(); return; }
      const acts = el('div', 'bk-actions');
      if (bk.status === 'cancelled') {
        const a = el('a', 'btn-primary', 'Book a new time'); a.href = `book.html?type=${encodeURIComponent(bk.typeSlug)}`;
        acts.append(a);
      } else if (bk.canChange) {
        if (data.type) {
          const r = el('button', 'btn-primary', 'Reschedule'); r.type = 'button';
          r.addEventListener('click', reschedule);
          acts.append(r);
        }
        const c = el('button', 'btn-ghost danger', 'Cancel appointment'); c.type = 'button';
        c.addEventListener('click', cancel);
        acts.append(c);
      } else {
        area.append(failMsg('This appointment can no longer be changed online.'));
      }
      area.append(acts);
    }

    // Kimberly suggested other times: one big button per time, then a clear "yes" step.
    function proposalBox() {
      const box = el('div', 'bk-proposal');
      box.append(el('h3', null, 'Kimberly suggested a new time'));
      if (bk.proposal.note) { const n = el('p', 'bk-note'); n.append(el('strong', null, 'Her message: '), document.createTextNode(bk.proposal.note)); box.append(n); }
      box.append(el('p', null, 'Choose the time that works for you:'));
      const list = el('div', 'bk-prop-list');
      bk.proposal.times.forEach((iso, i) => {
        const b = el('button', 'bk-prop-time', `${dateIn(iso, viewerTz)} at ${timeIn(iso, viewerTz)}`); b.type = 'button';
        b.addEventListener('click', () => acceptStep(i, iso));
        list.append(b);
      });
      box.append(list);
      const keep = el('button', 'btn-ghost', 'None of these work — keep my current time'); keep.type = 'button';
      keep.addEventListener('click', async () => {
        keep.disabled = true;
        try { await api('/api/booking', { action: 'keep-original', id, token }); bk.proposal = null; overview('Thank you. We let Kimberly know you would like to keep your current time. She will be in touch.'); }
        catch (ex) { keep.disabled = false; area.append(failMsg(ex.message)); }
      });
      const acts = el('div', 'bk-actions'); acts.append(keep);
      box.append(acts);
      box.append(el('p', 'bk-fine', `Times are shown in ${zoneName(viewerTz)}.`));
      area.append(box);
      const pre = Number(qs.get('accept'));
      if (qs.has('accept') && bk.proposal.times[pre]) acceptStep(pre, bk.proposal.times[pre]);
    }

    function acceptStep(i, iso) {
      area.textContent = '';
      area.append(el('h3', null, 'Move your appointment to this time?'));
      area.append(summaryBox(bk.typeName, iso, bk.durationMin, bk.locationText));
      const err = el('p', 'bk-error'); err.setAttribute('role', 'alert');
      const yes = el('button', 'btn-primary', 'Yes, this time works'); yes.type = 'button';
      const no = el('button', 'btn-ghost', 'Go back'); no.type = 'button';
      no.addEventListener('click', () => { history.replaceState(null, '', location.pathname + `?b=${encodeURIComponent(id)}&t=${encodeURIComponent(token)}`); qs.delete('accept'); overview(); });
      yes.addEventListener('click', async () => {
        yes.disabled = true; yes.textContent = 'Saving…';
        try {
          const r = await api('/api/booking', { action: 'accept-proposal', id, token, index: i });
          bk.start = r.start; bk.proposal = null; bk.pending = false; qs.delete('accept');
          overview('Done — your appointment is confirmed for the new time. We emailed you the details and a calendar invitation.');
        } catch (ex) { err.textContent = ex.message; yes.disabled = false; yes.textContent = 'Yes, this time works'; }
      });
      const acts = el('div', 'bk-actions'); acts.append(yes, no);
      area.append(err, acts);
    }

    function reschedule() {
      area.textContent = '';
      const back = el('button', 'bk-back', '← Keep my current time'); back.type = 'button';
      back.addEventListener('click', () => overview());
      const holder = el('div');
      area.append(back, holder);
      picker(holder, {
        slug: data.type.slug,
        extra: `&b=${encodeURIComponent(id)}&t=${encodeURIComponent(token)}`,
        heading: 'Choose a new day and time',
        onPick: async (iso) => {
          holder.textContent = '';
          holder.append(el('h3', null, 'Confirm the new time'));
          holder.append(summaryBox(bk.typeName, iso, bk.durationMin, bk.locationText));
          const err = el('p', 'bk-error'); err.setAttribute('role', 'alert');
          const ok = el('button', 'btn-primary', 'Confirm new time'); ok.type = 'button';
          const no = el('button', 'btn-ghost', 'Pick another time'); no.type = 'button';
          no.addEventListener('click', reschedule);
          const acts = el('div', 'bk-actions'); acts.append(ok, no);
          holder.append(err, acts);
          ok.addEventListener('click', async () => {
            ok.disabled = true; ok.textContent = 'Saving…';
            try {
              const r = await api('/api/booking', { action: 'reschedule', id, token, start: iso });
              bk.start = r.start;
              overview('Your appointment has been moved. We emailed you the new details and calendar invitation.');
            } catch (ex) { err.textContent = ex.message; ok.disabled = false; ok.textContent = 'Confirm new time'; }
          });
        },
      });
    }

    function cancel() {
      area.textContent = '';
      area.append(el('h3', null, 'Cancel this appointment?'));
      area.append(summaryBox(bk.typeName, bk.start, bk.durationMin, bk.locationText));
      const f = el('form', 'bk-form'); f.noValidate = true;
      const lab = el('label', null, 'Reason '); lab.htmlFor = 'c-reason'; lab.append(el('span', 'opt', '(optional)'));
      const ta = el('textarea'); ta.id = 'c-reason'; ta.maxLength = 500;
      const err = el('p', 'bk-error'); err.setAttribute('role', 'alert');
      const yes = el('button', 'btn-primary', 'Yes, cancel it'); yes.type = 'submit';
      const no = el('button', 'btn-ghost', 'No, keep it'); no.type = 'button';
      no.addEventListener('click', () => overview());
      const acts = el('div', 'bk-actions'); acts.append(yes, no);
      const d = el('div'); d.append(lab, ta);
      f.append(d, err, acts);
      area.append(f);
      f.addEventListener('submit', async (e) => {
        e.preventDefault();
        yes.disabled = true; yes.textContent = 'Cancelling…';
        try {
          await api('/api/booking', { action: 'cancel', id, token, reason: ta.value.trim() });
          bk.status = 'cancelled';
          overview('We emailed you a confirmation of the cancellation.');
        } catch (ex) { err.textContent = ex.message; yes.disabled = false; yes.textContent = 'Yes, cancel it'; }
      });
    }

    overview();
  }

  if (page === 'book') bookPage();
  if (page === 'manage') managePage();
})();
