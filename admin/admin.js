// Wedderburn Law — firm dashboard (scheduling).
// Sign-in: Microsoft (wedderburnlaw.com) through Firebase Authentication.
// Meeting types and settings are edited directly in Firebase; booking, cancelling and emails
// go through the website's server so Outlook and email stay in step.
import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js';
import {
  getAuth, OAuthProvider, GoogleAuthProvider, signInWithPopup, signInWithRedirect, getRedirectResult, onAuthStateChanged, signOut,
  signInWithEmailAndPassword, sendPasswordResetEmail, sendEmailVerification,
} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';
import {
  getFirestore, collection, doc, getDoc, getDocs, addDoc, setDoc, updateDoc, deleteDoc, query, where, orderBy, limit, serverTimestamp,
} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const TZ = 'America/New_York';
const DAYS = [['mon', 'Monday'], ['tue', 'Tuesday'], ['wed', 'Wednesday'], ['thu', 'Thursday'], ['fri', 'Friday'], ['sat', 'Saturday'], ['sun', 'Sunday']];
const REMINDERS = [[10080, '1 week before'], [4320, '3 days before'], [2880, '2 days before'], [1440, '1 day before'], [240, '4 hours before'], [60, '1 hour before'], [15, '15 minutes before']];
const LOC_KINDS = [['in_person', 'In person'], ['zoom', 'Zoom (your meeting link)'], ['teams', 'Microsoft Teams (link made automatically)'], ['phone_invitee', 'Phone — you call the client'], ['phone_host', 'Phone — client calls you'], ['custom', 'Other']];
const views = ['signin', 'bookings', 'newbooking', 'types', 'type', 'settings', 'posts', 'post', 'inquiries', 'email', 'activity'];

let auth, db, me = null;
let types = [];          // [{id, ...}]
let settings = {};
let editing = null;      // meeting type being edited (object) or null for new
let when = 'upcoming';

/* ── helpers ── */
function show(view) {
  views.forEach((v) => { $(`view-${v}`).hidden = v !== view; });
  const tab = view === 'type' ? 'types' : view === 'newbooking' ? 'bookings' : view === 'post' ? 'posts' : view;
  document.querySelectorAll('#tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
  window.scrollTo(0, 0);
}
function toast(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => t.classList.remove('show'), 3800);
}
const fmt = (iso, opts) => new Intl.DateTimeFormat('en-US', { timeZone: TZ, ...opts }).format(new Date(iso));
const dayLabel = (iso) => fmt(iso, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
const timeLabel = (iso) => fmt(iso, { hour: 'numeric', minute: '2-digit' });
const stamp = (ts) => (ts?.toDate ? ts.toDate().toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '');
function nyToIso(date, time) {
  const guess = new Date(`${date}T${time}:00Z`);
  const off = new Date(guess.toLocaleString('en-US', { timeZone: TZ })) - new Date(guess.toLocaleString('en-US', { timeZone: 'UTC' }));
  return new Date(guess.getTime() - off).toISOString();
}
const pill = (label, cls = '') => `<span class="pill-s ${cls}">${esc(label)}</span>`;
const statusPill = (s) => ({
  confirmed: pill('Confirmed'), completed: pill('Completed', 'green'), no_show: pill('No-show', 'gold'), cancelled: pill('Cancelled', 'red'),
  sent: pill('Sent', 'green'), failed: pill('Failed', 'red'), skipped: pill('Skipped', 'grey'), sending: pill('Sending', 'grey'),
}[s] || pill(s || '—', 'grey'));
const slugify = (s) => String(s).toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/[\s_]+/g, '-').replace(/-+/g, '-').slice(0, 60);
const siteBase = () => location.origin;
const bookLink = (t) => `${siteBase()}/book.html?type=${encodeURIComponent(t.slug)}`;
async function copy(text, what) {
  try { await navigator.clipboard.writeText(text); toast(`${what} copied.`); } catch { window.prompt('Copy this link:', text); }
}

async function api(path, payload) {
  const token = await auth.currentUser.getIdToken();
  const res = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify(payload) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}
async function apiGet(path) {
  const token = await auth.currentUser.getIdToken();
  const res = await fetch(path, { headers: { Authorization: `Bearer ${token}` } });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}
const log = (action, details, extra = {}) => addDoc(collection(db, 'activity'), { action, details, by: me, at: serverTimestamp(), ...extra }).catch(() => {});

/* ── start & sign-in ── */
async function start() {
  let cfg;
  try { cfg = await (await fetch('/api/config')).json(); } catch { cfg = {}; }
  if (!cfg.firebase) {
    $('signin-msg').textContent = 'The dashboard is not connected to Firebase yet (FIREBASE_WEB_CONFIG is missing in Vercel).';
    $('sign-in').disabled = true;
    $('sign-in-google').disabled = true;
    $('email-signin').querySelectorAll('input,button').forEach((x) => { x.disabled = true; });
    return;
  }
  const app = initializeApp(cfg.firebase);
  auth = getAuth(app);
  db = getFirestore(app);
  const microsoft = new OAuthProvider('microsoft.com');
  microsoft.setCustomParameters({ prompt: 'select_account', ...(cfg.msTenantId ? { tenant: cfg.msTenantId } : {}) });
  const google = new GoogleAuthProvider();
  google.setCustomParameters({ prompt: 'select_account' });
  const msg = $('signin-msg');

  const popup = async (provider) => {
    msg.textContent = '';
    try { await signInWithPopup(auth, provider); } catch (err) {
      if (err.code === 'auth/popup-blocked' || err.code === 'auth/cancelled-popup-request') return signInWithRedirect(auth, provider);
      if (err.code === 'auth/account-exists-with-different-credential') { msg.textContent = 'That email already signs in another way (for example Microsoft). Use that button instead.'; return; }
      if (err.code === 'auth/operation-not-allowed') { msg.textContent = 'This sign-in method is not switched on in Firebase yet (Authentication → Sign-in method).'; return; }
      if (err.code !== 'auth/popup-closed-by-user') msg.textContent = `Sign-in failed: ${err.message}`;
    }
  };
  $('sign-in').addEventListener('click', () => popup(microsoft));
  $('sign-in-google').addEventListener('click', () => popup(google));

  $('email-signin').addEventListener('submit', async (e) => {
    e.preventDefault();
    msg.textContent = '';
    const f = e.target;
    try {
      await signInWithEmailAndPassword(auth, f.elements.email.value.trim(), f.elements.password.value);
    } catch (err) {
      const known = { 'auth/invalid-credential': 'Wrong email or password.', 'auth/wrong-password': 'Wrong email or password.', 'auth/user-not-found': 'Wrong email or password.', 'auth/too-many-requests': 'Too many tries. Wait a few minutes, or use "Forgot or set your password".', 'auth/operation-not-allowed': 'Email sign-in is not switched on in Firebase yet (Authentication → Sign-in method).' };
      msg.textContent = known[err.code] || `Sign-in failed: ${err.message}`;
    }
  });
  $('forgot').addEventListener('click', async () => {
    const email = $('email-signin').elements.email.value.trim();
    if (!email) { msg.textContent = 'Type your email address first, then click this again.'; return; }
    try { await sendPasswordResetEmail(auth, email); } catch { /* same message either way */ }
    msg.className = 'ad-msg ok';
    msg.textContent = `If ${email} has a dashboard account, a link to set a new password is on its way. Check spam too.`;
    setTimeout(() => { msg.className = 'ad-msg'; }, 15000);
  });
  $('verify-resend').addEventListener('click', async () => {
    try { await sendEmailVerification(auth.currentUser); $('verify-msg').textContent = 'Sent again. Check your inbox (and spam).'; } catch (err) { $('verify-msg').textContent = err.message; }
  });
  $('verify-done').addEventListener('click', async () => {
    await auth.currentUser.reload();
    await auth.currentUser.getIdToken(true);
    onUser(auth.currentUser);
  });
  getRedirectResult(auth).catch((err) => { msg.textContent = `Sign-in failed: ${err.message}`; });
  $('sign-out').addEventListener('click', () => signOut(auth));

  onAuthStateChanged(auth, onUser);
}

async function onUser(user) {
  me = null;
  $('tabs').hidden = true;
  $('user-box').hidden = true;
  $('verify-box').hidden = true;
  if (!user) return show('signin');
  const email = (user.email || '').toLowerCase();
  const viaMicrosoft = user.providerData.some((p) => p.providerId === 'microsoft.com');
  // Google and email/password sign-ins must prove they own the address.
  if (!viaMicrosoft && !user.emailVerified) {
    show('signin');
    try { await sendEmailVerification(user); } catch { /* may be rate-limited; resend button is there */ }
    $('verify-box').hidden = false;
    $('verify-msg').textContent = `We sent a link to ${email}. Click it to confirm this is your address, then click "I've clicked the link".`;
    return;
  }
  let allowed = false;
  try { allowed = (await getDoc(doc(db, 'admins', email))).exists(); } catch { allowed = false; }
  if (!allowed) {
    await signOut(auth);
    $('signin-msg').textContent = `${email || 'This account'} is not on the dashboard's admin list. Add it in Firebase (admins collection) first.`;
    return show('signin');
  }
  me = email;
  $('user-email').textContent = email;
  $('tabs').hidden = false;
  $('user-box').hidden = false;
  await loadCommon();
  loadBookings();
}

async function loadCommon() {
  const [tSnap, sSnap] = await Promise.all([getDocs(collection(db, 'meetingTypes')), getDoc(doc(db, 'settings', 'scheduling'))]);
  types = tSnap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0) || a.name.localeCompare(b.name));
  settings = { outlookSync: false, calendarUser: me, hostName: '', daysOff: [], ...(sSnap.exists() ? sSnap.data() : {}) };
}

/* ── Appointments ── */
function proposalLine(b) {
  const p = b.proposal;
  if (!p || b.status !== 'confirmed') return '';
  if (p.status === 'open') return `<div class="line">${pill('Waiting for client to pick a new time', 'gold')}</div>`;
  if (p.status === 'accepted') return `<div class="line">${pill('Client accepted your new time', 'green')}</div>`;
  if (p.status === 'declined') return `<div class="line">${pill('Client kept the original time', 'grey')}</div>`;
  return '';
}
function proposeForm(b) {
  const tomorrow = tzDay(new Date(Date.now() + 864e5).toISOString());
  const row = (i) => `<div class="ad-prop-row"><label><span>Choice ${i + 1}${i ? ' <small>(optional)</small>' : ''}</span><input type="date" name="d${i}" min="${tomorrow}"></label><label><span>Start time</span><input type="time" name="t${i}" step="300"></label></div>`;
  return `<form class="ad-propose" data-propose="${b.id}" hidden>
    <h3>Suggest new times to ${esc(b.invitee?.name || 'the client')}</h3>
    <p class="ad-sub">New York time. The client gets an email with a button for each time and picks one. The current time stays booked until they do.</p>
    ${!b.invitee?.email ? '<p class="ad-warn">This client has no email address, so please call them instead.</p>' : ''}
    ${[0, 1, 2].map(row).join('')}
    <label><span>Message to the client <small>(optional)</small></span><textarea name="note" rows="2" placeholder="For example: I have a court date that morning."></textarea></label>
    <div class="ad-actions"><button type="submit" class="btn-primary ad-small">Email these times</button><button type="button" class="ad-link" data-close-propose>Close</button></div>
  </form>`;
}
async function loadBookings() {
  show('bookings');
  $('bookings-list').innerHTML = '<p class="ad-sub">Loading…</p>';
  const nowIso = new Date().toISOString();
  let q;
  if (when === 'upcoming') q = query(collection(db, 'bookings'), where('start', '>=', nowIso), orderBy('start'), limit(300));
  else q = query(collection(db, 'bookings'), where('start', '<', when === 'past' ? nowIso : '9999'), orderBy('start', 'desc'), limit(300));
  const snap = await getDocs(q);
  let rows = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  if (when === 'cancelled') rows = rows.filter((b) => b.status === 'cancelled');
  else rows = rows.filter((b) => b.status !== 'cancelled');

  // Stats for upcoming
  if (when === 'upcoming') {
    const wk = Date.now() + 7 * 864e5;
    const today = fmt(nowIso, { year: 'numeric', month: '2-digit', day: '2-digit' });
    const stat = (n, l) => `<div class="ad-stat"><div class="n">${n}</div><div class="l">${esc(l)}</div></div>`;
    $('booking-stats').innerHTML = stat(rows.filter((b) => fmt(b.start, { year: 'numeric', month: '2-digit', day: '2-digit' }) === today).length, 'today')
      + stat(rows.filter((b) => Date.parse(b.start) < wk).length, 'next 7 days') + stat(rows.length, 'upcoming in total')
      + stat(rows.filter((b) => b.approval === 'pending' && b.status === 'confirmed').length, 'waiting for you to confirm');
  } else $('booking-stats').innerHTML = '';

  const warn = [];
  if (!types.length) warn.push('<div class="ad-note">You have no meeting types yet. Go to <strong>Meeting types</strong> to add yours.</div>');
  if (!settings.outlookSync) warn.push('<div class="ad-note">Outlook checking is <strong>off</strong>: only appointments made here block times. Turn it on in <strong>Availability &amp; settings</strong> once Microsoft is set up.</div>');
  const failed = rows.filter((b) => b.outlookError);
  if (failed.length) warn.push(`<div class="ad-warn">${failed.length} appointment(s) could not be added to Outlook. Open them for details.</div>`);

  if (!rows.length) { $('bookings-list').innerHTML = warn.join('') + '<div class="ad-empty">Nothing here.</div>'; return; }
  let html = warn.join('');
  let lastDay = '';
  for (const b of rows) {
    const d = dayLabel(b.start);
    if (d !== lastDay) { html += `<p class="ad-day">${esc(d)}</p>`; lastDay = d; }
    const color = types.find((t) => t.id === b.typeId)?.color || '#5c2d91';
    const answers = Object.entries(b.answersLabeled || {}).map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('');
    const rem = Object.entries(b.remindersSent || {}).map(([k, v]) => `${k.replace('m', '')} min: ${v.status}`).join(', ');
    const future = Date.parse(b.start) > Date.now();
    html += `<article class="ad-appt ${b.status === 'cancelled' ? 'cancelled' : ''}" style="border-left-color:${esc(color)}">
      <div class="t">${esc(timeLabel(b.start))}<small>${b.durationMin} min</small></div>
      <div>
        <div class="who">${esc(b.invitee?.name)}</div>
        <div class="line">${esc(b.typeName)} · ${b.status === 'confirmed' && b.approval === 'pending' ? pill('Needs your confirmation', 'gold') : statusPill(b.status)}</div>
        ${proposalLine(b)}
        <div class="line">${esc(b.locationText)}</div>
        <details>
          <summary>Details</summary>
          <dl>
            <dt>Email</dt><dd><a href="mailto:${esc(b.invitee?.email)}">${esc(b.invitee?.email)}</a></dd>
            <dt>Phone</dt><dd>${esc(b.invitee?.phone || '—')}</dd>
            <dt>Their time zone</dt><dd>${esc(b.invitee?.timezone || '')}</dd>
            ${answers}
            <dt>Booked</dt><dd>${esc(stamp(b.createdAt))}</dd>
            <dt>Confirmation</dt><dd>${statusPill(b.confirmation || 'sending')}</dd>
            <dt>Reminders</dt><dd>${esc(rem || 'not yet')}</dd>
            ${(b.history || []).length ? `<dt>Moved</dt><dd>${(b.history || []).map((h) => esc(`${dayLabel(h.from)} ${timeLabel(h.from)} → ${timeLabel(h.to)}`)).join('<br>')}</dd>` : ''}
            ${b.cancelReason ? `<dt>Cancel reason</dt><dd>${esc(b.cancelReason)}</dd>` : ''}
            ${b.outlookError ? `<dt>Outlook</dt><dd style="color:#9b2c2c">${esc(b.outlookError)}</dd>` : ''}
          </dl>
          ${(b.proposal?.times || []).length ? `<p class="ad-sub" style="margin-top:8px"><strong>Times you suggested:</strong> ${b.proposal.times.map((t) => esc(`${dayLabel(t)} ${timeLabel(t)}`)).join('; ')}${b.proposal.note ? `<br>Your note: ${esc(b.proposal.note)}` : ''}</p>` : ''}
          ${b.status !== 'cancelled' ? `<label class="ad-sub" style="display:block;margin-top:10px">Private notes<textarea data-notes="${b.id}">${esc(b.hostNotes || '')}</textarea></label>` : ''}
        </details>
        ${future && b.status === 'confirmed' ? proposeForm(b) : ''}
      </div>
      <div class="side">
        ${b.status === 'cancelled' ? '' : `
          ${b.joinUrl ? `<a class="ad-link" href="${esc(b.joinUrl)}" target="_blank" rel="noopener">Join link</a>` : ''}
          ${future && b.status === 'confirmed' && b.approval === 'pending' ? `<button class="btn-primary ad-small" data-act="approve" data-id="${b.id}">Confirm</button>` : ''}
          ${future && b.status === 'confirmed' ? `<button class="ad-link" data-act="propose" data-id="${b.id}">Suggest new times</button>` : ''}
          <button class="ad-link" data-act="link" data-id="${b.id}">Copy reschedule link</button>
          ${!future && b.status === 'confirmed' ? `<button class="ad-link" data-act="completed" data-id="${b.id}">Mark completed</button><button class="ad-link" data-act="no_show" data-id="${b.id}">Mark no-show</button>` : ''}
          ${b.status !== 'confirmed' ? `<button class="ad-link" data-act="confirmed" data-id="${b.id}">Undo mark</button>` : ''}
          ${future ? `<button class="ad-link danger" data-act="cancel" data-id="${b.id}">Cancel</button>` : ''}`}
      </div></article>`;
  }
  $('bookings-list').innerHTML = html;
  $('bookings-list')._rows = rows;
}

$('view-bookings').addEventListener('click', async (e) => {
  const seg = e.target.closest('[data-when]');
  if (seg) {
    when = seg.dataset.when;
    document.querySelectorAll('.ad-seg button').forEach((b) => b.classList.toggle('on', b === seg));
    return loadBookings().catch((err) => toast(err.message));
  }
  const btn = e.target.closest('button[data-act]');
  if (!btn) return;
  const b = ($('bookings-list')._rows || []).find((r) => r.id === btn.dataset.id);
  if (!b) return;
  const act = btn.dataset.act;
  try {
    if (act === 'approve') {
      const notify = b.invitee?.email ? window.confirm(`Confirm ${b.invitee?.name}'s ${b.typeName} on ${dayLabel(b.start)} at ${timeLabel(b.start)}?\n\nPress OK to confirm and email them, or Cancel to stop.`) : true;
      if (!notify) return;
      btn.disabled = true;
      const r = await api('/api/booking', { action: 'approve', id: b.id });
      toast(r.emailed ? 'Confirmed. The client was emailed.' : 'Confirmed.');
      return loadBookings();
    }
    if (act === 'propose') {
      const f = document.querySelector(`form[data-propose="${b.id}"]`);
      f.hidden = !f.hidden;
      if (!f.hidden) f.querySelector('input[type=date]').focus();
      return;
    }
    if (act === 'link') return copy(`${siteBase()}/manage.html?b=${encodeURIComponent(b.id)}&t=${encodeURIComponent(b.token)}`, 'Reschedule link');
    if (['completed', 'no_show', 'confirmed'].includes(act)) {
      await updateDoc(doc(db, 'bookings', b.id), { status: act, updatedAt: serverTimestamp(), updatedBy: me });
      await log(`booking.${act}`, b.invitee?.name, { bookingId: b.id });
      return loadBookings();
    }
    if (act === 'cancel') {
      if (!window.confirm(`Cancel ${b.invitee?.name}'s ${b.typeName} on ${dayLabel(b.start)} at ${timeLabel(b.start)}?\nIt will also be removed from Outlook.`)) return;
      const reason = window.prompt('Optional message to the client (for example, why, or to rebook):', '') ?? '';
      const notify = window.confirm(`Email ${b.invitee?.name} that it is cancelled?`);
      btn.disabled = true;
      await api('/api/booking', { action: 'cancel', id: b.id, reason, notify });
      toast('Appointment cancelled.');
      return loadBookings();
    }
  } catch (err) { toast(`Could not do that: ${err.message}`); btn.disabled = false; }
});
$('bookings-list').addEventListener('change', async (e) => {
  const ta = e.target.closest('textarea[data-notes]');
  if (!ta) return;
  try {
    await updateDoc(doc(db, 'bookings', ta.dataset.notes), { hostNotes: ta.value.slice(0, 3000), updatedAt: serverTimestamp(), updatedBy: me });
    toast('Notes saved.');
  } catch (err) { toast(`Could not save notes: ${err.message}`); }
});

$('bookings-list').addEventListener('submit', async (e) => {
  const f = e.target.closest('form[data-propose]');
  if (!f) return;
  e.preventDefault();
  const times = [0, 1, 2].map((i) => [f.elements[`d${i}`].value, f.elements[`t${i}`].value]).filter(([d, t]) => d && t).map(([d, t]) => nyToIso(d, t));
  if (!times.length) return toast('Choose at least one date and start time.');
  const btn = f.querySelector('button[type=submit]');
  btn.disabled = true;
  try {
    const r = await api('/api/booking', { action: 'propose', id: f.dataset.propose, times, note: f.elements.note.value.trim() });
    toast(r.emailed ? 'Sent. The client was emailed your suggested times.' : 'Saved, but the email could not be sent — check the Email log.');
    loadBookings();
  } catch (err) { toast(err.message); btn.disabled = false; }
});
$('bookings-list').addEventListener('click', (e) => {
  const c = e.target.closest('[data-close-propose]');
  if (c) c.closest('form').hidden = true;
});

const modeOf = (t) => t.bookingMode || (t.hidden ? 'link' : 'public');
const modeLabel = (t) => ({ public: 'Public', link: 'Link only', office: 'Office books' }[modeOf(t)]);

/* ── Book for a client ── */
let nbSlot = null;
const tzDay = (iso) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date(iso));
function nbType() { return types.find((t) => t.id === $('nb-type').value); }
async function openNewBooking(typeId) {
  if (!types.length) await loadCommon();
  show('newbooking');
  const f = $('nb-form');
  f.reset();
  $('nb-msg').textContent = '';
  $('nb-type').innerHTML = types.filter((t) => t.active !== false).map((t) => `<option value="${t.id}">${esc(t.name)} (${t.durationMin} min)</option>`).join('');
  if (typeId) $('nb-type').value = typeId;
  $('nb-date').value = tzDay(new Date(Date.now() + 864e5).toISOString());
  nbTypeChanged();
}
function nbTypeChanged() {
  const t = nbType();
  if (!t) return;
  const locNames = { in_person: (l) => [l.label || 'In person', l.address].filter(Boolean).join(' — '), zoom: () => 'Zoom', teams: () => 'Microsoft Teams (link made automatically)', phone_invitee: () => 'Phone — we call the client', phone_host: (l) => `Phone — client calls ${l.number || 'us'}`, custom: (l) => l.label || 'Other' };
  $('nb-loc').innerHTML = (t.locations || []).map((l, i) => `<option value="${i}">${esc((locNames[l.kind] || locNames.custom)(l))}</option>`).join('');
  $('nb-questions').innerHTML = (t.questions || []).map((q) => q.type === 'select'
    ? `<label class="wide">${esc(q.label)}<select data-q="${esc(q.id)}"><option value=""></option>${(q.options || []).map((o) => `<option>${esc(o)}</option>`).join('')}</select></label>`
    : `<label class="wide">${esc(q.label)}${q.type === 'textarea' ? `<textarea data-q="${esc(q.id)}" rows="3"></textarea>` : `<input data-q="${esc(q.id)}">`}</label>`).join('');
  nbLoadTimes();
}
async function nbLoadTimes() {
  nbSlot = null;
  const any = $('nb-any').checked;
  $('nb-custom').hidden = !any;
  const box = $('nb-times');
  if (any) { box.innerHTML = '<p>Choose a start time below. Other appointments still can’t overlap it.</p>'; return; }
  const t = nbType();
  const d = $('nb-date').value;
  if (!t || !d) { box.innerHTML = ''; return; }
  box.innerHTML = '<p>Checking open times…</p>';
  try {
    const r = await apiGet(`/api/availability?type=${encodeURIComponent(t.slug)}&from=${d}&to=${d}`);
    const slots = r.slots.filter((s) => tzDay(s) === d);
    box.innerHTML = slots.length
      ? slots.map((s) => `<button type="button" data-slot="${s}">${esc(timeLabel(s))}</button>`).join('')
      : '<p>No open times that day for this meeting type. Pick another date, or tick “Pick any time”.</p>';
  } catch (err) { box.innerHTML = `<p>${esc(err.message)}</p>`; }
}
$('nb-type').addEventListener('change', nbTypeChanged);
$('nb-date').addEventListener('change', nbLoadTimes);
$('nb-any').addEventListener('change', nbLoadTimes);
$('nb-times').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-slot]');
  if (!b) return;
  nbSlot = b.dataset.slot;
  $('nb-times').querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
});
$('new-booking').addEventListener('click', () => openNewBooking());
$('nb-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target;
  const msg = $('nb-msg');
  msg.textContent = '';
  const t = nbType();
  let start = nbSlot;
  if ($('nb-any').checked) {
    const tm = f.elements.time.value;
    if (!tm || !f.elements.date.value) { msg.textContent = 'Choose a date and start time.'; return; }
    // New York wall-clock → UTC (the server double-checks)
    start = nyToIso(f.elements.date.value, tm);
  }
  if (!start) { msg.textContent = 'Choose a time.'; return; }
  if (!f.elements.name.value.trim()) { msg.textContent = 'Enter the client’s name.'; return; }
  if (!f.elements.email.value.trim() && f.elements.phone.value.replace(/\D/g, '').length < 10) { msg.textContent = 'Enter an email address or a phone number.'; return; }
  const answers = Object.fromEntries([...$('nb-questions').querySelectorAll('[data-q]')].map((x) => [x.dataset.q, x.value.trim()]));
  const btn = f.querySelector('button[type=submit]');
  btn.disabled = true;
  try {
    const r = await api('/api/book', {
      type: t.slug, start, timezone: TZ, name: f.elements.name.value.trim(), email: f.elements.email.value.trim(), phone: f.elements.phone.value.trim(),
      locationIndex: Number(f.elements.location.value || 0), answers, notes: f.elements.notes.value.trim(),
      sendEmail: f.elements.sendEmail.checked, anyTime: $('nb-any').checked,
    });
    toast(r.emailed ? 'Booked. The client was emailed a confirmation.' : 'Booked.');
    when = 'upcoming';
    loadBookings();
  } catch (err) {
    msg.textContent = err.message;
  } finally { btn.disabled = false; }
});

/* ── Meeting types list ── */
async function loadTypes() {
  show('types');
  await loadCommon();
  if (!types.length) {
    $('types-list').innerHTML = `<div class="ad-empty"><p>No meeting types yet.</p>
      <p style="margin-top:10px">Start with your seven Calendly meeting types, copied with their exact hours, locations, buffers, notice and reminders.</p>
      <p style="margin-top:16px"><button type="button" class="btn-primary" id="seed">Add my Calendly meeting types</button></p></div>`;
    $('seed').addEventListener('click', (e) => seedTypes(e.currentTarget));
    return;
  }
  const locShort = (t) => [...new Set((t.locations || []).map((l) => ({ in_person: 'In person', zoom: 'Zoom', teams: 'Teams', phone_invitee: 'Phone', phone_host: 'Phone' }[l.kind] || l.label || 'Other')))].join(' or ');
  const dayShort = (t) => DAYS.filter(([k]) => (t.schedule?.[k] || []).length).map(([, n]) => n.slice(0, 3)).join(', ') || 'No hours set';
  $('types-list').innerHTML = `<div class="ad-types">${types.map((t) => {
    const warn = (t.locations || []).some((l) => l.kind === 'zoom' && !l.url) ? '<span class="pill-s red">Add Zoom link</span>' : '';
    const warn2 = (t.locations || []).some((l) => l.kind === 'in_person' && !l.address) ? '<span class="pill-s red">Add address</span>' : '';
    return `<article class="ad-type ${t.active === false ? 'off' : ''}" style="border-top-color:${esc(t.color || '#5c2d91')}">
      <h2>${esc(t.name)}</h2>
      <div class="line">${t.durationMin} min · ${esc(locShort(t))}</div>
      <div class="line">${esc(dayShort(t))}</div>
      <div class="tags">${t.active === false ? pill('Off', 'grey') : pill('On', 'green')}${pill(modeLabel(t), modeOf(t) === 'public' ? '' : 'gold')}${warn}${warn2}</div>
      <div class="row">
        <button class="ad-link" data-tact="edit" data-id="${t.id}">Edit</button>
        ${modeOf(t) === 'office' ? `<button class="ad-link" data-tact="book" data-id="${t.id}">Book for a client</button>` : `<button class="ad-link" data-tact="copy" data-id="${t.id}">Copy link</button>
        <a class="ad-link" href="${esc(bookLink(t))}" target="_blank" rel="noopener">Open</a>`}
        <button class="ad-link" data-tact="toggle" data-id="${t.id}">${t.active === false ? 'Turn on' : 'Turn off'}</button>
      </div></article>`;
  }).join('')}</div>`;
}
$('types-list').addEventListener('click', async (e) => {
  const b = e.target.closest('button[data-tact]');
  if (!b) return;
  const t = types.find((x) => x.id === b.dataset.id);
  if (b.dataset.tact === 'edit') return openType(t);
  if (b.dataset.tact === 'copy') return copy(bookLink(t), 'Booking link');
  if (b.dataset.tact === 'book') return openNewBooking(t.id);
  if (b.dataset.tact === 'toggle') {
    await updateDoc(doc(db, 'meetingTypes', t.id), { active: t.active === false, updatedAt: serverTimestamp(), updatedBy: me });
    await log('type.toggled', `${t.name}: ${t.active === false ? 'on' : 'off'}`);
    loadTypes();
  }
});
$('new-type').addEventListener('click', () => openType(null));
async function seedTypes(btn) {
  if (!window.confirm('Copy your 7 Calendly meeting types (hours, locations, buffers, notice, questions, reminders)?\n\nMeeting types with the same name are updated; your own changes to those will be replaced. Zoom links you entered are kept.')) return;
  btn.disabled = true;
  try { const r = await api('/api/admin/tools', { action: 'seed' }); toast(`Done: ${r.created} added, ${r.updated} updated.`); loadTypes(); }
  catch (err) { toast(err.message); } finally { btn.disabled = false; }
}
$('seed-types').addEventListener('click', (e) => seedTypes(e.currentTarget));

/* ── Meeting type editor ── */
function rangeRow(r = { start: '09:00', end: '17:00' }, withDate = false) {
  const row = document.createElement('div');
  row.className = 'ad-range';
  row.innerHTML = `${withDate ? '' : ''}<input type="time" class="rs" value="${esc(r.start)}" aria-label="From" step="900"> to <input type="time" class="re" value="${esc(r.end)}" aria-label="Until" step="900"> <button type="button" class="ad-x" aria-label="Remove time range">×</button>`;
  row.querySelector('.ad-x').addEventListener('click', () => { const parent = row.parentElement; row.remove(); parent.dispatchEvent(new Event('ranges-changed')); });
  return row;
}
function weekEditor(schedule) {
  const box = $('week');
  box.innerHTML = '';
  for (const [key, name] of DAYS) {
    const ranges = schedule?.[key] || [];
    const row = document.createElement('div');
    row.className = 'ad-wk';
    row.dataset.day = key;
    row.innerHTML = `<label class="dname"><input type="checkbox" ${ranges.length ? 'checked' : ''}> ${name}</label><div class="ad-ranges"></div>`;
    const list = row.querySelector('.ad-ranges');
    const cb = row.querySelector('input');
    const paint = () => {
      if (!cb.checked) { list.innerHTML = '<div class="ad-closed">Closed</div>'; return; }
      if (!list.querySelector('.ad-range')) { list.innerHTML = ''; list.append(rangeRow()); }
      if (!list.querySelector('.add')) {
        const add = document.createElement('button');
        add.type = 'button'; add.className = 'ad-link add'; add.textContent = '+ Add time range';
        add.addEventListener('click', () => add.before(rangeRow({ start: '13:00', end: '17:00' })));
        list.append(add);
      }
    };
    ranges.forEach((r) => list.append(rangeRow(r)));
    cb.addEventListener('change', () => { list.innerHTML = ''; paint(); });
    list.addEventListener('ranges-changed', () => { if (!list.querySelector('.ad-range')) { cb.checked = false; list.innerHTML = ''; paint(); } });
    paint();
    box.append(row);
  }
}
function readWeek() {
  const out = {};
  for (const row of $('week').querySelectorAll('.ad-wk')) {
    if (!row.querySelector('.dname input').checked) continue;
    out[row.dataset.day] = [...row.querySelectorAll('.ad-range')].map((r) => ({ start: r.querySelector('.rs').value, end: r.querySelector('.re').value }));
  }
  return out;
}
function overrideRow(o = { date: '', intervals: [] }) {
  const row = document.createElement('div');
  row.className = 'ad-item';
  row.innerHTML = `<div class="ad-sublist">
      <div class="ad-range"><input type="date" class="od" value="${esc(o.date)}" aria-label="Date">
        <label class="ad-checks"><input type="checkbox" class="oc" ${o.intervals?.length ? '' : 'checked'}> Closed all day</label></div>
      <div class="ad-ranges"></div></div>
    <button type="button" class="ad-x" aria-label="Remove date">×</button>`;
  const list = row.querySelector('.ad-ranges');
  const oc = row.querySelector('.oc');
  const paint = () => {
    list.innerHTML = '';
    if (oc.checked) return;
    (o.intervals?.length ? o.intervals : [{ start: '09:00', end: '12:00' }]).forEach((r) => list.append(rangeRow(r)));
    const add = document.createElement('button');
    add.type = 'button'; add.className = 'ad-link'; add.textContent = '+ Add time range';
    add.addEventListener('click', () => add.before(rangeRow({ start: '13:00', end: '17:00' })));
    list.append(add);
  };
  oc.addEventListener('change', () => { o.intervals = []; paint(); });
  row.querySelector(':scope > .ad-x').addEventListener('click', () => row.remove());
  paint();
  return row;
}
function readOverrides() {
  return [...$('overrides').querySelectorAll('.ad-item')].map((r) => ({
    date: r.querySelector('.od').value,
    intervals: r.querySelector('.oc').checked ? [] : [...r.querySelectorAll('.ad-range')].filter((x) => x.querySelector('.rs')).map((x) => ({ start: x.querySelector('.rs').value, end: x.querySelector('.re').value })),
  })).filter((o) => o.date);
}
function locRow(l = { kind: 'in_person' }) {
  const row = document.createElement('div');
  row.className = 'ad-item';
  const opts = LOC_KINDS.map(([k, n]) => `<option value="${k}" ${l.kind === k ? 'selected' : ''}>${esc(n)}</option>`).join('');
  row.innerHTML = `<div class="fields">
      <label class="wide">Type<select class="lk">${opts}</select></label>
      <label class="f-label">Name shown<input class="ll" value="${esc(l.label || '')}" placeholder="Wedderburn Law office"></label>
      <label class="f-address">Address<input class="la" value="${esc(l.address || '')}" placeholder="Street, city, state ZIP"></label>
      <label class="wide f-url">Zoom meeting link<input class="lu" type="url" value="${esc(l.url || '')}" placeholder="https://zoom.us/j/…"></label>
      <label class="f-number">Number to call<input class="ln" value="${esc(l.number || '')}" placeholder="(201) 898-0287"></label>
      <label class="wide f-details">Details sent after booking<input class="lx" value="${esc(l.details || '')}"></label>
    </div><button type="button" class="ad-x" aria-label="Remove location">×</button>`;
  const paint = () => {
    const k = row.querySelector('.lk').value;
    row.querySelector('.f-label').hidden = !['in_person', 'custom'].includes(k);
    row.querySelector('.f-address').hidden = k !== 'in_person';
    row.querySelector('.f-url').hidden = k !== 'zoom';
    row.querySelector('.f-number').hidden = k !== 'phone_host';
    row.querySelector('.f-details').hidden = k !== 'custom';
  };
  row.querySelector('.lk').addEventListener('change', paint);
  row.querySelector('.ad-x').addEventListener('click', () => row.remove());
  paint();
  return row;
}
function readLocs() {
  return [...$('loc-list').querySelectorAll('.ad-item')].map((r) => {
    const kind = r.querySelector('.lk').value;
    const l = { kind };
    if (['in_person', 'custom'].includes(kind)) l.label = r.querySelector('.ll').value.trim();
    if (kind === 'in_person') l.address = r.querySelector('.la').value.trim();
    if (kind === 'zoom') l.url = r.querySelector('.lu').value.trim();
    if (kind === 'phone_host') l.number = r.querySelector('.ln').value.trim();
    if (kind === 'custom') l.details = r.querySelector('.lx').value.trim();
    return l;
  });
}
function qRow(q = { id: '', label: '', type: 'text', required: false, options: [] }) {
  const row = document.createElement('div');
  row.className = 'ad-item';
  row.dataset.qid = q.id || '';
  row.innerHTML = `<div class="fields">
      <label class="wide">Question<input class="ql" value="${esc(q.label)}" maxlength="200"></label>
      <label>Answer type<select class="qt">
        <option value="text" ${q.type === 'text' ? 'selected' : ''}>One line</option>
        <option value="textarea" ${q.type === 'textarea' ? 'selected' : ''}>Paragraph</option>
        <option value="select" ${q.type === 'select' ? 'selected' : ''}>Choose from a list</option></select></label>
      <label class="ad-checks" style="flex-direction:row;align-items:center;gap:8px"><input type="checkbox" class="qr" ${q.required ? 'checked' : ''}> Required</label>
      <label class="wide f-opts">Choices <small>(one per line)</small><textarea class="qo" rows="3">${esc((q.options || []).join('\n'))}</textarea></label>
    </div><button type="button" class="ad-x" aria-label="Remove question">×</button>`;
  const paint = () => { row.querySelector('.f-opts').hidden = row.querySelector('.qt').value !== 'select'; };
  row.querySelector('.qt').addEventListener('change', paint);
  row.querySelector('.ad-x').addEventListener('click', () => row.remove());
  paint();
  return row;
}
function readQs() {
  return [...$('q-list').querySelectorAll('.ad-item')].map((r, i) => {
    const label = r.querySelector('.ql').value.trim();
    const type = r.querySelector('.qt').value;
    return {
      id: r.dataset.qid || (slugify(label).slice(0, 30) || `q${i + 1}`),
      label, type, required: r.querySelector('.qr').checked,
      options: type === 'select' ? r.querySelector('.qo').value.split('\n').map((s) => s.trim()).filter(Boolean) : [],
    };
  }).filter((q) => q.label);
}

function openType(t) {
  editing = t;
  const f = $('type-form');
  f.reset();
  $('type-msg').textContent = '';
  $('type-title').textContent = t ? `Edit: ${t.name}` : 'New meeting type';
  const v = t || { durationMin: 30, color: '#5c2d91', active: true, bookingMode: 'office', bufferBeforeMin: 0, bufferAfterMin: 15, incrementMin: 30, minNoticeMin: 1440, windowDays: 60, reminders: [1440, 60], sortOrder: types.length, locations: [{ kind: 'zoom', url: '' }], schedule: Object.fromEntries(['mon', 'tue', 'wed', 'thu', 'fri'].map((d) => [d, [{ start: '09:00', end: '17:00' }]])) };
  f.elements.name.value = v.name || '';
  f.elements.slug.value = v.slug || '';
  f.elements.slug.dataset.touched = t ? '1' : '';
  f.elements.durationMin.value = v.durationMin;
  f.elements.description.value = v.description || '';
  f.elements.color.value = /^#[0-9a-f]{6}$/i.test(v.color || '') ? v.color : '#5c2d91';
  f.elements.sortOrder.value = v.sortOrder ?? 0;
  f.elements.active.checked = v.active !== false;
  f.elements.bookingMode.value = v.bookingMode || (v.hidden ? 'link' : 'public');
  f.elements.bufferBeforeMin.value = v.bufferBeforeMin ?? 0;
  f.elements.bufferAfterMin.value = v.bufferAfterMin ?? 0;
  f.elements.incrementMin.value = String(v.incrementMin ?? 30);
  f.elements.minNoticeHours.value = Math.round((v.minNoticeMin ?? 240) / 60);
  f.elements.windowDays.value = v.windowDays ?? 60;
  f.elements.rangeStart.value = v.rangeStart || '';
  f.elements.rangeEnd.value = v.rangeEnd || '';
  f.elements.maxPerDay.value = v.maxPerDay ?? '';
  f.elements.confirmationNote.value = v.confirmationNote || '';
  f.elements.requiresApproval.checked = Boolean(v.requiresApproval);
  f.elements.calendlyUrl.value = v.calendlyUrl || '';

  $('loc-list').innerHTML = '';
  (v.locations || []).forEach((l) => $('loc-list').append(locRow(l)));
  weekEditor(v.schedule || {});
  $('overrides').innerHTML = '';
  (v.dateOverrides || []).forEach((o) => $('overrides').append(overrideRow(o)));
  $('q-list').innerHTML = '';
  (v.questions || []).forEach((q) => $('q-list').append(qRow(q)));
  const rem = new Set((v.reminders || []).map(Number));
  $('reminder-checks').innerHTML = REMINDERS.map(([m, n]) => `<label><input type="checkbox" value="${m}" ${rem.has(m) ? 'checked' : ''}> ${n}</label>`).join('');
  $('dup-type').hidden = !t;
  $('del-type').hidden = !t;
  show('type');
}
$('type-form').elements.name.addEventListener('input', (e) => {
  const s = $('type-form').elements.slug;
  if (!s.dataset.touched) s.value = slugify(e.target.value);
});
$('type-form').elements.slug.addEventListener('input', (e) => { e.target.dataset.touched = '1'; });
$('add-loc').addEventListener('click', () => $('loc-list').append(locRow({ kind: 'in_person' })));
$('add-override').addEventListener('click', () => $('overrides').append(overrideRow({ date: '', intervals: [] })));
$('add-q').addEventListener('click', () => $('q-list').append(qRow()));

$('type-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target;
  const msg = $('type-msg');
  msg.textContent = '';
  const num = (k, d = 0) => { const x = parseInt(f.elements[k].value, 10); return Number.isFinite(x) ? x : d; };
  const data = {
    name: f.elements.name.value.trim(),
    slug: slugify(f.elements.slug.value),
    durationMin: num('durationMin', 30),
    description: f.elements.description.value.trim(),
    color: f.elements.color.value,
    sortOrder: num('sortOrder', 0),
    active: f.elements.active.checked,
    bookingMode: f.elements.bookingMode.value,
    hidden: f.elements.bookingMode.value !== 'public',
    locations: readLocs(),
    schedule: readWeek(),
    dateOverrides: readOverrides(),
    bufferBeforeMin: num('bufferBeforeMin'),
    bufferAfterMin: num('bufferAfterMin'),
    incrementMin: num('incrementMin', 30),
    minNoticeMin: num('minNoticeHours', 4) * 60,
    windowDays: num('windowDays', 60),
    rangeStart: f.elements.rangeStart.value || '',
    rangeEnd: f.elements.rangeEnd.value || '',
    maxPerDay: f.elements.maxPerDay.value ? num('maxPerDay') : null,
    questions: readQs(),
    reminders: [...$('reminder-checks').querySelectorAll('input:checked')].map((i) => Number(i.value)),
    confirmationNote: f.elements.confirmationNote.value.trim(),
    requiresApproval: f.elements.requiresApproval.checked,
    calendlyUrl: f.elements.calendlyUrl.value.trim(),
    updatedAt: serverTimestamp(),
    updatedBy: me,
  };
  const problems = [];
  if (!data.name) problems.push('Give it a name.');
  if (!data.slug) problems.push('Give it a link name.');
  if (types.some((t) => t.slug === data.slug && t.id !== editing?.id)) problems.push('Another meeting type already uses that link name.');
  if (!data.locations.length) problems.push('Add at least one location.');
  if (data.rangeStart && data.rangeEnd && data.rangeEnd < data.rangeStart) problems.push('The last booking day must be after the first.');
  for (const [day, list] of Object.entries(data.schedule)) for (const r of list) if (!r.start || !r.end || r.end <= r.start) problems.push(`Check the hours on ${DAYS.find(([k]) => k === day)[1]}: the end must be after the start.`);
  for (const o of data.dateOverrides) for (const r of o.intervals) if (r.end <= r.start) problems.push(`Check the hours on ${o.date}.`);
  if (data.locations.some((l) => l.kind === 'zoom' && l.url && !/^https:\/\//.test(l.url))) problems.push('The Zoom link should start with https://');
  if (problems.length) { msg.textContent = problems[0]; return; }

  const btn = f.querySelector('button[type=submit]');
  btn.disabled = true;
  try {
    if (editing) {
      // Full replace (not merge) so removed days, dates and questions really go away.
      await setDoc(doc(db, 'meetingTypes', editing.id), { ...data, createdAt: editing.createdAt ?? serverTimestamp(), createdBy: editing.createdBy ?? me });
      await log('type.updated', data.name);
    } else {
      await addDoc(collection(db, 'meetingTypes'), { ...data, createdAt: serverTimestamp(), createdBy: me });
      await log('type.created', data.name);
    }
    toast('Meeting type saved.');
    loadTypes();
  } catch (err) {
    msg.textContent = `Could not save: ${err.message}`;
  } finally {
    btn.disabled = false;
  }
});
$('dup-type').addEventListener('click', () => {
  if (!editing) return;
  const { id, createdAt, createdBy, ...rest } = editing;
  openType({ ...rest, name: `${editing.name} (copy)`, slug: `${editing.slug}-copy`, active: false });
  editing = null; // saving creates a new meeting type
  $('type-title').textContent = 'New meeting type (copy)';
  $('dup-type').hidden = true;
  $('del-type').hidden = true;
});
$('del-type').addEventListener('click', async () => {
  if (!editing) return;
  if (!window.confirm(`Delete "${editing.name}"? Existing appointments stay, but no one can book it any more.\n\nTip: "Turn off" keeps it for later instead.`)) return;
  await deleteDoc(doc(db, 'meetingTypes', editing.id));
  await log('type.deleted', editing.name);
  toast('Deleted.');
  loadTypes();
});

/* ── Settings ── */
function dayOffRow(d = { date: '', note: '' }) {
  const row = document.createElement('div');
  row.className = 'ad-range';
  row.innerHTML = `<input type="date" class="dd" value="${esc(d.date)}" aria-label="Date"><input class="dn" value="${esc(d.note || '')}" placeholder="Note (e.g. Christmas)" aria-label="Note" style="flex:1;min-width:180px;font-size:16px;border:1px solid #c8c4be;padding:10px;min-height:46px"><button type="button" class="ad-x" aria-label="Remove">×</button>`;
  row.querySelector('.ad-x').addEventListener('click', () => row.remove());
  return row;
}
async function loadSettings() {
  show('settings');
  await loadCommon();
  const f = $('settings-form');
  f.elements.outlookSync.checked = Boolean(settings.outlookSync);
  f.elements.calendarUser.value = settings.calendarUser || me;
  f.elements.extraCalendars.value = (settings.extraCalendars || []).join('\n');
  f.elements.hostName.value = settings.hostName || '';
  f.elements.testTo.value = me;
  $('daysoff').innerHTML = '';
  const today = new Date().toISOString().slice(0, 10);
  (settings.daysOff || []).filter((d) => d.date >= today).sort((a, b) => a.date.localeCompare(b.date)).forEach((d) => $('daysoff').append(dayOffRow(d)));
  $('outlook-msg').textContent = '';
  $('email-msg').textContent = '';
}
$('add-dayoff').addEventListener('click', () => $('daysoff').append(dayOffRow()));
$('settings-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target;
  const data = {
    outlookSync: f.elements.outlookSync.checked,
    calendarUser: f.elements.calendarUser.value.trim().toLowerCase().split(/[\s,;]+/)[0] || '',
    extraCalendars: [...new Set(`${f.elements.calendarUser.value.trim().toLowerCase().split(/[\s,;]+/).slice(1).join(' ')} ${f.elements.extraCalendars.value}`.toLowerCase().split(/[\s,;]+/).filter((x) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x)))],
    hostName: f.elements.hostName.value.trim(),
    timezone: TZ,
    daysOff: [...$('daysoff').querySelectorAll('.ad-range')].map((r) => ({ date: r.querySelector('.dd').value, note: r.querySelector('.dn').value.trim() })).filter((d) => d.date),
    updatedAt: serverTimestamp(), updatedBy: me,
  };
  if (data.outlookSync && !data.calendarUser) { $('settings-msg').textContent = 'Enter the calendar mailbox.'; return; }
  try {
    await setDoc(doc(db, 'settings', 'scheduling'), data, { merge: true });
    await log('settings.updated', `Outlook ${data.outlookSync ? 'on' : 'off'}; ${data.daysOff.length} days off`);
    toast('Settings saved.');
    $('settings-msg').textContent = '';
  } catch (err) { $('settings-msg').textContent = `Could not save: ${err.message}`; }
});
$('test-outlook').addEventListener('click', async () => {
  $('outlook-msg').textContent = 'Checking… (save first if you changed the mailbox)';
  $('outlook-msg').className = 'ad-msg ok';
  try {
    const r = await api('/api/admin/tools', { action: 'test-outlook' });
    $('outlook-msg').textContent = r.message;
    $('outlook-msg').className = r.ok ? 'ad-msg ok' : 'ad-msg';
  } catch (err) { $('outlook-msg').textContent = err.message; $('outlook-msg').className = 'ad-msg'; }
});
$('test-calendly').addEventListener('click', async () => {
  const box = $('calendly-msg');
  box.textContent = 'Checking…'; box.className = 'ad-msg ok';
  try {
    const r = await api('/api/admin/tools', { action: 'test-calendly' });
    box.className = r.ok ? 'ad-msg ok' : 'ad-msg';
    box.textContent = r.message;
    if (r.types?.length) {
      const ul = document.createElement('ul');
      ul.style.cssText = 'margin:8px 0 0 18px;list-style:disc';
      for (const t of r.types) { const li = document.createElement('li'); li.textContent = `${t.name} (${t.durationMin} min) — ${t.link}`; ul.append(li); }
      box.append(ul);
    }
  } catch (err) { box.textContent = err.message; box.className = 'ad-msg'; }
});
$('test-email').addEventListener('click', async () => {
  $('email-msg').textContent = 'Sending…';
  $('email-msg').className = 'ad-msg ok';
  try {
    const r = await api('/api/admin/tools', { action: 'test-email', to: $('settings-form').elements.testTo.value.trim() });
    $('email-msg').textContent = r.message;
    $('email-msg').className = r.ok ? 'ad-msg ok' : 'ad-msg';
  } catch (err) { $('email-msg').textContent = err.message; $('email-msg').className = 'ad-msg'; }
});

/* ── Contact requests, email log, activity ── */
async function loadInquiries() {
  show('inquiries');
  const snap = await getDocs(query(collection(db, 'inquiries'), orderBy('createdAt', 'desc'), limit(200)));
  const rows = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  const labels = { 'estate-planning': 'Estate Planning', 'elder-law': 'Elder Law', 'small-business': 'Small Business', unsure: 'Not sure yet' };
  const st = { new: 'New', contacted: 'Contacted', booked: 'Consult booked', closed: 'Closed' };
  $('inquiries-table').innerHTML = rows.length ? `<div class="ad-scroll"><table class="ad-table">
    <thead><tr><th>Received</th><th>Name</th><th>Contact</th><th>Planning for</th><th>Status</th></tr></thead><tbody>
    ${rows.map((q) => `<tr><td>${esc(stamp(q.createdAt))}</td><td data-l="Name"><strong>${esc(q.name)}</strong></td>
      <td data-l="Contact"><a href="mailto:${esc(q.email)}">${esc(q.email)}</a><div class="muted">${esc(q.phone)}</div></td>
      <td data-l="Planning for">${esc(labels[q.service] || q.service || '—')}</td>
      <td data-l="Status"><select data-inq="${q.id}" aria-label="Status for ${esc(q.name)}">${Object.entries(st).map(([k, n]) => `<option value="${k}" ${q.status === k ? 'selected' : ''}>${n}</option>`).join('')}</select></td></tr>`).join('')}
    </tbody></table></div>` : '<div class="ad-empty">No requests yet.</div>';
}
$('inquiries-table').addEventListener('change', async (e) => {
  const s = e.target.closest('select[data-inq]');
  if (!s) return;
  try {
    await updateDoc(doc(db, 'inquiries', s.dataset.inq), { status: s.value, updatedAt: serverTimestamp(), updatedBy: me });
    await log('inquiry.status', s.value, { inquiryId: s.dataset.inq });
    toast('Status saved.');
  } catch (err) { toast(`Could not save: ${err.message}`); }
});
async function loadEmailLog() {
  show('email');
  const snap = await getDocs(query(collection(db, 'emailLog'), orderBy('sentAt', 'desc'), limit(200)));
  const rows = snap.docs.map((d) => d.data());
  $('email-table').innerHTML = rows.length ? `<div class="ad-scroll"><table class="ad-table">
    <thead><tr><th>When</th><th>To</th><th>Type</th><th>Subject</th><th>Result</th></tr></thead><tbody>
    ${rows.map((m) => `<tr><td>${esc(stamp(m.sentAt))}</td><td data-l="To">${esc(m.to)}</td><td data-l="Type">${esc(m.type)}</td>
      <td data-l="Subject">${esc(m.subject)}${m.mode === 'log' ? '<div class="muted">Test mode — not actually sent</div>' : ''}</td>
      <td data-l="Result">${statusPill(m.status)}${m.error ? `<div class="muted">${esc(m.error)}</div>` : ''}</td></tr>`).join('')}
    </tbody></table></div>` : '<div class="ad-empty">No emails sent yet.</div>';
}
async function loadActivity() {
  show('activity');
  const snap = await getDocs(query(collection(db, 'activity'), orderBy('at', 'desc'), limit(200)));
  const rows = snap.docs.map((d) => d.data());
  $('activity-table').innerHTML = rows.length ? `<div class="ad-scroll"><table class="ad-table">
    <thead><tr><th>When</th><th>Who</th><th>What</th><th>Details</th></tr></thead><tbody>
    ${rows.map((a) => `<tr><td>${esc(stamp(a.at))}</td><td data-l="Who">${esc(a.by)}</td><td data-l="What">${esc(a.action)}</td><td data-l="Details">${esc(a.details)}</td></tr>`).join('')}
    </tbody></table></div>` : '<div class="ad-empty">Nothing yet.</div>';
}

/* ── Blog posts ── */
let posts = [];
let editingPost = null;
const prettyDate = (d) => (d ? new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', month: 'long', day: 'numeric', year: 'numeric' }).format(new Date(`${d}T12:00:00Z`)) : '');
async function loadPosts() {
  show('posts');
  $('posts-list').innerHTML = '<p class="ad-sub">Loading…</p>';
  const r = await apiGet('/api/admin/posts');
  posts = r.posts;
  const importBox = r.existingAvailable ? `<div class="ad-note">Your Mother's Day post from the old website isn't in your list yet.
    <button type="button" class="btn-primary ad-small" id="import-posts" style="margin-left:10px">Add my existing post</button></div>` : '';
  if (!posts.length) {
    $('posts-list').innerHTML = importBox + '<div class="ad-empty">No posts yet. Press <strong>Write a new post</strong> to start.</div>';
  } else {
    $('posts-list').innerHTML = importBox + `<div class="ad-posts">${posts.map((p) => `<article class="ad-post">
      <div><h2>${esc(p.title)}</h2>
        <div class="line">${p.status === 'published' ? pill('Published', 'green') : pill('Draft', 'grey')} ${esc(p.category || '')} · ${esc(prettyDate(p.date))}</div></div>
      <div class="row">
        <button class="ad-link" data-pact="edit" data-id="${p.id}">Edit</button>
        ${p.status === 'published' ? `<a class="ad-link" href="/blog/${esc(p.slug)}" target="_blank" rel="noopener">View</a>` : ''}
      </div></article>`).join('')}</div>`;
  }
  const imp = $('import-posts');
  if (imp) imp.addEventListener('click', async () => {
    imp.disabled = true;
    try { const x = await api('/api/admin/posts', { action: 'import-existing' }); toast(`Added ${x.added} post.`); loadPosts(); }
    catch (err) { toast(err.message); imp.disabled = false; }
  });
}
function openPost(p) {
  editingPost = p || null;
  show('post');
  const f = $('post-form');
  f.reset();
  $('post-msg').textContent = '';
  $('post-preview').hidden = true;
  $('post-title').textContent = p ? 'Edit post' : 'New post';
  const v = p || { category: 'Estate Planning', date: tzDay(new Date().toISOString()) };
  for (const k of ['title', 'category', 'date', 'slug', 'excerpt', 'seoDescription', 'body']) f.elements[k].value = v[k] || '';
  $('post-delete').hidden = !p;
  $('post-view').hidden = !(p && p.status === 'published');
  if (p) $('post-view').href = `/blog/${p.slug}`;
  f.elements.title.focus();
}
$('new-post').addEventListener('click', () => openPost(null));
$('posts-list').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-pact]');
  if (b) openPost(posts.find((p) => p.id === b.dataset.id));
});
$('post-preview-btn').addEventListener('click', async () => {
  const box = $('post-preview');
  try {
    const r = await api('/api/admin/posts', { action: 'preview', body: $('post-form').elements.body.value });
    box.innerHTML = r.html || '<p>(Nothing written yet.)</p>';   // the server escapes everything before formatting
    box.hidden = false;
  } catch (err) { toast(err.message); }
});
$('post-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target;
  const status = e.submitter?.dataset.status || 'draft';
  const post = Object.fromEntries(['title', 'category', 'date', 'slug', 'excerpt', 'seoDescription', 'body'].map((k) => [k, f.elements[k].value]));
  if (!post.title.trim()) { $('post-msg').textContent = 'Please give the post a title.'; return; }
  if (status === 'published' && !window.confirm(editingPost?.status === 'published' ? 'Save your changes to the live post?' : 'Publish this post on your website now?')) return;
  const btns = f.querySelectorAll('button[type=submit]');
  btns.forEach((b) => { b.disabled = true; });
  try {
    const r = await api('/api/admin/posts', { action: 'save', post: { ...post, id: editingPost?.id, status } });
    toast(status === 'published' ? 'Published. It will show on your blog within a minute.' : 'Draft saved.');
    await loadPosts();
    openPost(posts.find((p) => p.id === r.id));
  } catch (err) { $('post-msg').textContent = err.message; }
  finally { btns.forEach((b) => { b.disabled = false; }); }
});
$('post-delete').addEventListener('click', async () => {
  if (!editingPost || !window.confirm(`Delete "${editingPost.title}"? This cannot be undone.`)) return;
  try { await api('/api/admin/posts', { action: 'delete', id: editingPost.id }); toast('Post deleted.'); loadPosts(); }
  catch (err) { toast(err.message); }
});

/* ── navigation ── */
const loaders = { newbooking: () => openNewBooking(), posts: loadPosts, bookings: loadBookings, types: loadTypes, settings: loadSettings, inquiries: loadInquiries, email: loadEmailLog, activity: loadActivity };
$('tabs').addEventListener('click', (e) => {
  const t = e.target.closest('button[data-tab]');
  if (t) loaders[t.dataset.tab]().catch((err) => toast(`Could not load: ${err.message}`));
});
document.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => loaders[b.dataset.go]()));

start();
