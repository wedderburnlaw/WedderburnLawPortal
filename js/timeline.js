/* ============================================================
   WEDDERBURN LAW — Interactive lifetime timeline
   Fills every <div data-wl-timeline></div> on the page.
   Words come from the firm's "Lifetime Timeline" deck.
   ============================================================ */
(function () {
  'use strict';

  // Slide order = the "Next" order. card: words on the timeline; zoom: words on the enlarged card.
  var PLANS = [
    { id: 'kids-protection-plan', cls: 'p-kids', o: 'o1', kind: '', card: ['Children · 0–18', 'Kids Protection Plan', 'Name a guardian for your Gen Alpha children'],
      zoom: ['Children · Ages 0–18', 'Kids Protection Plan', 'Name a guardian for your Gen Alpha children',
        ["Choose who raises your children if you can't", 'Name a backup guardian and someone to manage their money', "Make the choice yours, not the court's"]] },
    { id: 'young-adult-life-plan', cls: 'p-ya', o: 'o2', kind: '', card: ['Young Adults · 18–30', 'Young Adult Life Plan', 'Essential estate plan and emergency documents'],
      zoom: ['Young Adults · Ages 18–30', 'Young Adult Life Plan', 'Essential estate plan and emergency documents',
        ['At 18, parents can no longer make decisions automatically', 'Power of attorney and health care proxy for emergencies', 'A simple will for the assets they own', 'College Preparedness Kit for students leaving home']] },
    { id: 'young-adult-launch', cls: 'p-launch', o: 'o3', kind: 'k-launch', card: ['', 'Young Adult Launch', 'Guardrails and training in managing the family legacy'],
      zoom: ['Guardrails and Training', 'Young Adult Launch', 'Guardrails and training in managing the family legacy',
        ["Parents' trust with guardrails and provisions", 'Trustee training for the next generation', 'Support through life changes, from single to married']] },
    { id: 'alpha-legacy-plan', cls: 'p-alpha', o: 'o4', kind: '', card: ['Young Families · 30–50', 'Alpha Legacy Plan', 'Family living trust and will with guardianship'],
      zoom: ['Young Families · Ages 30–50', 'Alpha Legacy Plan', "Protect the family you're building",
        ['Family revocable living trust', 'Will with guardianship for your minor children', "Ready to serve as trustee for your parents' trust"]] },
    { id: 'next-generation-plan', cls: 'p-next', o: 'o5', kind: '', card: ['Pre-Retirement · 50–60', 'NeXt Generation Plan', 'Life and legacy planning for you and your young adult children'],
      zoom: ['Pre-Retirement · Ages 50–60', 'NeXt Generation Plan', 'Life and legacy planning for you and the next generation',
        ['Get your young adult children set up', 'Trusts with guardrails for your young adults', 'Plan for taking care of your own parents', 'Update your own plan for the years ahead']] },
    { id: 'elder-law', cls: 'p-elder', o: 'o6', kind: '', card: ['Ages 60–75', 'Elder Law', 'Make long-term care decisions before you need them'],
      zoom: ['Ages 60–75', 'Elder Law', 'Make long-term care planning decisions before you need them',
        ['Medicaid planning', 'Get your wishes in writing', "Preserve your dignity, protect what you've built"]] },
    { id: 'elder-care-and-legacy', cls: 'p-care', o: 'o7', kind: '', card: ['Ages 75+', 'Elder Care and Legacy', 'Age with dignity, support your family, protect a lifetime of hard work'],
      zoom: ['Ages 75+', 'Elder Care and Legacy', 'Age with dignity, support your family, protect a lifetime of hard work',
        ['Make sure your legacy is established', 'Get the care you need to age with dignity', 'Name a guardian before you need one', 'Let trusted loved ones know where things are']] },
    { id: 'special-needs-adults', cls: 'p-sn', o: 'o8', kind: 'k-any', card: ['At Any Stage of Life', 'Special Needs Adults', 'Guardianship and special needs trusts that protect benefits and name trusted decision makers for life'],
      zoom: ['At Any Stage of Life', 'Special Needs Adults', 'Lifelong protection for the people who need it most',
        ['Guardianship for adults who need support', 'Special needs trusts that protect benefits', 'Trusted decision makers named for life']] },
    { id: 'independent-adults', cls: 'p-ind', o: 'o9', kind: 'k-any', card: ['At Any Stage of Life', 'Independent Adults', 'Choose your people, family or friends. Leave a legacy where you choose: charities, nieces, nephews, godchildren'],
      zoom: ['At Any Stage of Life', 'Independent Adults', 'Choose your people, family or friends',
        ['Name your decision makers in an emergency', 'Leave a legacy where you want it: charities, nieces, nephews, godchildren', 'Peace of mind to live impactful and independent']] },
    { id: 'business-owners', cls: 'p-biz', o: 'o10', kind: 'k-any', card: ['Business Legacy Blueprint', 'Business Owners', 'Treat your business as an asset. Succession plan and operating agreement. Build multigenerational wealth.'],
      zoom: ['Business Legacy Blueprint', 'Business Owners', "Treat your business as an asset, not just today's income",
        ['Succession plan', 'Operating agreement', 'Turn your small business into a multigenerational wealth builder']] },
    { id: 'be-your-familys-pioneer', pioneer: true, kind: 'k-pioneer',
      zoom: ['Wedderburn Law', 'Every family. Every generation. Every individual.', '', []] },
  ];
  var BOOK = '/book.html';
  var ZOOM_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M15.5 15.5L20 20M10.5 7.5v6M7.5 10.5h6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>';
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function band() {
    var b = el('div', 'wl-tl-band');
    b.setAttribute('aria-hidden', 'true');
    b.innerHTML =
      '<svg viewBox="0 0 1000 170" preserveAspectRatio="none">' +
      '<line class="ruler" x1="0" y1="36" x2="1000" y2="36"/>' +
      '<path class="path p-i" d="M300,36 C318,36 312,70 334,70 L566,70 C588,70 584,36 600,36"/>' +
      '<path class="path p-b" d="M250,36 C266,36 262,104 288,104 L712,104 C738,104 734,36 750,36"/>' +
      '<path class="path p-s" d="M180,36 C196,70 190,140 228,140"/>' +
      '<path class="path p-s" d="M0,140 L990,140"/>' +
      '</svg>';
    [0, 18, 25, 30, 50, 60, 75, 100].forEach(function (a) {
      var n = el('span', 'node'); n.style.left = a + '%'; b.appendChild(n);
      if (a !== 25) { var t = el('span', 'age', String(a)); t.style.left = a + '%'; b.appendChild(t); }
    });
    [['l-i', 'Independent adults', '33.6%', '44px'], ['l-b', 'Business owners', '29.4%', '78px'], ['l-s', 'Special needs adults', '23.4%', '114px']].forEach(function (l) {
      var s = el('span', 'lab ' + l[0], l[1]); s.style.left = l[2]; s.style.top = l[3]; b.appendChild(s);
    });
    var arrow = el('span'); arrow.style.cssText = 'position:absolute;right:-4px;top:131px;width:0;height:0;border-left:16px solid #c9adf0;border-top:9px solid transparent;border-bottom:9px solid transparent;';
    b.appendChild(arrow);
    return b;
  }

  function build(root) {
    root.classList.add('wl-timeline');
    root.setAttribute('aria-label', 'Lifetime planning timeline');
    var inner = el('div', 'wl-tl-inner');
    var head = el('div', 'wl-tl-head');
    head.appendChild(el('p', 'wl-tl-kicker', 'Wedderburn Law'));
    var h = el('h2', 'wl-tl-title', 'Every family. Every generation. Every individual.');
    head.appendChild(h);
    var hint = el('p', 'wl-tl-hint', 'Click any plan to zoom in');
    var hw = el('div'); hw.appendChild(hint); head.appendChild(hw);
    inner.appendChild(head);

    var board = el('div', 'wl-tl-board');
    var cards = {};
    PLANS.forEach(function (p) {
      if (p.pioneer) return;
      var c = el('button', 'wl-card ' + p.cls + ' ' + p.o + (p.kind ? ' ' + p.kind : ''));
      c.type = 'button';
      c.setAttribute('aria-haspopup', 'dialog');
      c.setAttribute('aria-label', p.card[1] + ': zoom in');
      if (p.card[0]) c.appendChild(el('span', 'eb', p.card[0]));
      c.appendChild(el('span', 'tt', p.card[1]));
      c.appendChild(el('span', 'st', p.card[2]));
      var z = el('span', 'zoom'); z.innerHTML = ZOOM_ICON; c.appendChild(z);
      c.addEventListener('click', function () { open(root, p.id, c); });
      cards[p.id] = c;
      board.appendChild(c);
    });
    board.insertBefore(band(), cards['young-adult-life-plan']);
    inner.appendChild(board);

    var foot = el('div', 'wl-tl-foot');
    foot.appendChild(el('p', 'eb', 'Every path leads to one calling'));
    var pio = el('button', 'wl-pioneer');
    pio.type = 'button';
    pio.setAttribute('aria-haspopup', 'dialog');
    pio.appendChild(document.createTextNode("Be Your Family's\u00a0"));
    var last = el('span', 'nw'); last.appendChild(document.createTextNode('Pioneer\u00a0')); last.appendChild(el('span', null, '→'));
    pio.appendChild(last);
    pio.addEventListener('click', function () { open(root, 'be-your-familys-pioneer', pio); });
    cards['be-your-familys-pioneer'] = pio;
    foot.appendChild(pio);
    inner.appendChild(foot);
    root.appendChild(inner);
    root._wlCards = cards;
  }

  /* ── Zoom ── */
  var state = null; // { root, idx, zoom, panel, body }

  function fill(body, panel, p) {
    body.textContent = '';
    panel.className = 'wl-panel' + (p.kind ? ' ' + p.kind : '');
    var z = p.zoom;
    if (z[0]) body.appendChild(el('p', 'eb', z[0]));
    var h = el('h2', null, z[1]); h.id = 'wl-zoom-title'; h.tabIndex = -1; body.appendChild(h);
    if (z[2]) body.appendChild(el('p', 'st', z[2]));
    if (z[3].length) {
      var ul = el('ul');
      z[3].forEach(function (t) { ul.appendChild(el('li', null, t)); });
      body.appendChild(ul);
    }
    if (p.pioneer) {
      var a = el('a', 'book', 'Schedule your Legacy Planning Meeting'); a.href = BOOK; body.appendChild(a);
      var c = el('p', 'contact');
      var tel = el('a', null, '(201) 898-0287'); tel.href = 'tel:+12018980287';
      c.appendChild(tel); c.appendChild(document.createTextNode('   ·   wedderburnlaw.com'));
      c.appendChild(el('br')); c.appendChild(document.createTextNode('576 Central Avenue, 3rd Floor, East Orange, NJ 07018'));
      body.appendChild(c);
    }
    var nav = el('div', 'wl-panel-nav');
    var back = el('button', 'wl-back', '←  Back to timeline'); back.type = 'button';
    back.addEventListener('click', close);
    nav.appendChild(back);
    if (!p.pioneer) {
      var next = el('button', 'wl-next', 'Next  →'); next.type = 'button';
      next.addEventListener('click', function () { go(state.idx + 1); });
      nav.appendChild(next);
    }
    body.appendChild(nav);
  }

  // Animate the panel from a box (the clicked card) to its own place, or back.
  function flip(panel, from, toBox, done) {
    if (reduce || !from) { if (done) done(); return; }
    var to = panel.getBoundingClientRect();
    var a = from.getBoundingClientRect();
    var sx = a.width / to.width, sy = a.height / to.height;
    var dx = a.left - to.left, dy = a.top - to.top;
    var start = 'translate(' + dx + 'px,' + dy + 'px) scale(' + sx + ',' + sy + ')';
    var frames = toBox ? [{ transform: 'none', opacity: 1 }, { transform: start, opacity: 0.4 }] : [{ transform: start, opacity: 0.6 }, { transform: 'none', opacity: 1 }];
    var anim = panel.animate(frames, { duration: toBox ? 320 : 460, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'both' });
    anim.onfinish = function () { if (done) done(); };
  }

  function open(root, id, fromEl) {
    var idx = PLANS.findIndex(function (p) { return p.id === id; });
    if (idx < 0) return;
    if (state) { go(idx); return; }
    var zoom = el('div', 'wl-zoom');
    zoom.setAttribute('role', 'dialog');
    zoom.setAttribute('aria-modal', 'true');
    zoom.setAttribute('aria-labelledby', 'wl-zoom-title');
    var bg = el('div', 'wl-zoom-bg');
    bg.addEventListener('click', close);
    var panel = el('div', 'wl-panel');
    var body = el('div', 'wl-panel-body');
    panel.appendChild(body);
    zoom.appendChild(bg); zoom.appendChild(panel);
    fill(body, panel, PLANS[idx]);
    document.body.appendChild(zoom);
    document.documentElement.classList.add('wl-locked');
    state = { root: root, idx: idx, zoom: zoom, panel: panel, body: body, opener: fromEl };
    body.style.opacity = '0';
    requestAnimationFrame(function () {
      zoom.classList.add('open');
      flip(panel, fromEl, false);
      setTimeout(function () { body.style.opacity = '1'; }, reduce ? 0 : 160);
      var t = document.getElementById('wl-zoom-title'); if (t) t.focus({ preventScroll: true });
    });
    setHash(PLANS[idx].id);
    document.addEventListener('keydown', onKey);
  }

  function go(idx) {
    if (!state || idx < 0 || idx >= PLANS.length) return;
    state.idx = idx;
    var b = state.body;
    b.style.opacity = '0';
    setTimeout(function () {
      fill(b, state.panel, PLANS[idx]);
      state.panel.scrollTop = 0;
      b.style.opacity = '1';
      var t = document.getElementById('wl-zoom-title'); if (t) t.focus({ preventScroll: true });
    }, reduce ? 0 : 200);
    setHash(PLANS[idx].id);
  }

  function close() {
    if (!state) return;
    var s = state; state = null;
    document.removeEventListener('keydown', onKey);
    var home = s.root._wlCards[PLANS[s.idx].id] || s.opener;
    if (home && home.scrollIntoView && !reduce) home.scrollIntoView({ block: 'nearest' });
    s.zoom.classList.remove('open');
    s.body.style.opacity = '0';
    flip(s.panel, home, true, function () {
      s.zoom.remove();
      document.documentElement.classList.remove('wl-locked');
      if (home) home.focus({ preventScroll: true });
    });
    if (reduce) { s.zoom.remove(); document.documentElement.classList.remove('wl-locked'); if (home) home.focus(); }
    setHash('');
  }

  function onKey(e) {
    if (!state) return;
    if (e.key === 'Escape') { e.preventDefault(); close(); }
    if (e.key === 'ArrowRight' && PLANS[state.idx + 1]) { go(state.idx + 1); }
    if (e.key === 'ArrowLeft' && state.idx > 0) { go(state.idx - 1); }
    if (e.key === 'Tab') {
      var f = state.zoom.querySelectorAll('a[href], button, [tabindex="-1"]');
      if (!f.length) return;
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  }

  function setHash(id) {
    try { history.replaceState(null, '', id ? '#' + id : location.pathname + location.search); } catch (e) { /* ignore */ }
  }

  function init() {
    var roots = document.querySelectorAll('[data-wl-timeline]');
    roots.forEach(build);
    var id = (location.hash || '').slice(1);
    if (roots.length && id && PLANS.some(function (p) { return p.id === id; })) {
      var card = roots[0]._wlCards[id];
      if (card) { card.scrollIntoView({ block: 'center' }); setTimeout(function () { open(roots[0], id, card); }, reduce ? 0 : 350); }
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
