/* WEDDERBURN LAW — menu and contact form */
document.addEventListener('DOMContentLoaded', function () {
  const nav = document.querySelector('.site-nav');
  const toggle = document.querySelector('.nav-toggle');
  if (toggle && nav) {
    toggle.addEventListener('click', function () {
      const open = nav.classList.toggle('nav-open');
      toggle.setAttribute('aria-expanded', String(open));
    });
    document.querySelectorAll('.nav-links a').forEach((a) => a.addEventListener('click', () => {
      nav.classList.remove('nav-open'); toggle.setAttribute('aria-expanded', 'false');
    }));
  }

  const form = document.querySelector('.contact-form');
  if (!form) return;
  const status = form.querySelector('.form-status');
  const say = (msg, kind) => { status.textContent = msg; status.className = 'form-status ' + kind; };

  form.addEventListener('submit', async function (e) {
    e.preventDefault();
    const name = form.name.value.trim(), email = form.email.value.trim();
    if (!name) { say('Please enter your name.', 'err'); form.name.focus(); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { say('Please enter a valid email address.', 'err'); form.email.focus(); return; }
    const btn = form.querySelector('button[type="submit"]');
    btn.disabled = true; btn.textContent = 'Sending…'; say('', '');
    try {
      const resp = await fetch('/api/contact', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, phone: form.phone.value, service: form.service.value, website: form.website ? form.website.value : '' }),
      });
      const result = await resp.json().catch(() => ({}));
      if (resp.ok && result.ok) {
        form.reset();
        say("Thank you — your message was sent. We'll be in touch within one business day.", 'ok');
      } else {
        say((result.error || 'Something went wrong.') + ' You can also call (201) 898-0287.', 'err');
      }
    } catch {
      say('We could not send your message. Please call (201) 898-0287.', 'err');
    }
    btn.disabled = false; btn.textContent = 'Send message';
  });
});
