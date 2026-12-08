/* ============================================================
   WEDDERBURN LAW — Main JavaScript
   ============================================================ */

document.addEventListener('DOMContentLoaded', function () {

  /* ── Mobile nav toggle ── */
  const nav = document.querySelector('.site-nav');
  const toggle = document.querySelector('.nav-toggle');

  if (toggle) {
    toggle.addEventListener('click', function () {
      nav.classList.toggle('nav-open');
      const isOpen = nav.classList.contains('nav-open');
      toggle.setAttribute('aria-expanded', isOpen);
    });
  }

  /* Close mobile nav when a link is clicked */
  document.querySelectorAll('.nav-links a').forEach(link => {
    link.addEventListener('click', () => nav.classList.remove('nav-open'));
  });

  /* ── Active nav link on scroll ── */
  const sections = document.querySelectorAll('section[id]');
  const navLinks = document.querySelectorAll('.nav-links a[href^="#"]');

  function setActiveLink() {
    let current = '';
    sections.forEach(section => {
      const sectionTop = section.offsetTop - 100;
      if (window.scrollY >= sectionTop) current = section.getAttribute('id');
    });
    navLinks.forEach(link => {
      link.classList.remove('active');
      if (link.getAttribute('href') === '#' + current) link.classList.add('active');
    });
  }
  window.addEventListener('scroll', setActiveLink);

  /* ── Fade-in on scroll ── */
  const fadeEls = document.querySelectorAll('.fade-in');
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12 });

  fadeEls.forEach(el => observer.observe(el));

  /* ── Contact form submission (Resend via /api/contact) ── */
  const form = document.querySelector('.contact-form');
  if (form) {
    form.addEventListener('submit', async function (e) {
      e.preventDefault();
      const btn = form.querySelector('button[type="submit"]');
      const original = btn.textContent;
      btn.disabled = true;
      btn.textContent = 'Sending…';

      const payload = {
        name: form.name.value,
        email: form.email.value,
        phone: form.phone.value,
        service: form.service.value,
        website: form.website ? form.website.value : '',
      };

      try {
        const resp = await fetch('/api/contact', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const result = await resp.json().catch(() => ({}));

        if (resp.ok && result.ok) {
          btn.textContent = "Request sent — We'll be in touch.";
          btn.style.background = '#2d6e3e';
          form.reset();
        } else {
          btn.textContent = result.error || 'Something went wrong.';
          btn.style.background = '#9b2c2c';
          btn.disabled = false;
          setTimeout(() => { btn.textContent = original; btn.style.background = ''; }, 4000);
        }
      } catch {
        btn.textContent = 'Network error — please call (201) 898-0287.';
        btn.style.background = '#9b2c2c';
        btn.disabled = false;
        setTimeout(() => { btn.textContent = original; btn.style.background = ''; }, 4000);
      }
    });
  }

});
