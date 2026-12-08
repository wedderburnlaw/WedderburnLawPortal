#!/usr/bin/env python3
"""Builds the Wedderburn Law pages from one shared layout.

Run from the repository root:   python3 tools/build_site.py
Edit the page text in this file, run it, then commit the .html files it writes.
"""
import pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
LOGO_NAV = (ROOT / 'tools/logo_nav.svg').read_text()
LOGO_FOOT = (ROOT / 'tools/logo_footer.svg').read_text()
PHONE, PHONE_HREF, EMAIL = '(201) 898-0287', 'tel:+12018980287', 'info@wedderburnlaw.com'
BOOK = 'book.html'

NAV = [('services.html', 'Services'), ('about.html', 'About'), ('blog.html', 'Blog'), ('index.html#contact', 'Contact')]


def head(title, desc, url, og_title=None, og_desc=None, extra_css='', robots=''):
    og = '' if robots else f'''
  <meta property="og:title" content="{og_title or title}" />
  <meta property="og:description" content="{og_desc or desc}" />
  <meta property="og:type" content="website" />
  <meta property="og:url" content="https://wedderburnlaw.com/{url}" />
  <link rel="canonical" href="https://wedderburnlaw.com/{url}" />'''
    return f'''<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>{title}</title>
  <meta name="description" content="{desc}" />
  <meta name="author" content="Kimberly Wedderburn Henderson, Esq." />{robots}{og}
  <link rel="icon" type="image/svg+xml" href="images/favicon.svg" />
  <link rel="stylesheet" href="css/styles.css" />{extra_css}
</head>
'''


def header(active):
    links = ''.join(
        f'<li><a href="{h}"{" aria-current=\"page\"" if h == active else ""}>{t}</a></li>' for h, t in NAV)
    return f'''<body>
  <a class="skip-link" href="#main">Skip to main content</a>
  <header class="site-nav" role="banner">
    <div class="wrap">
      <a href="index.html" class="nav-logo" aria-label="Wedderburn Law — home">
        {LOGO_NAV}
        <span class="nav-wordmark"><span class="name">Wedderburn</span><span class="rule-row"><span class="rule-line"></span><span class="law">Law</span></span></span>
      </a>
      <button class="nav-toggle" type="button" aria-expanded="false" aria-controls="site-menu"><span class="bars" aria-hidden="true"><span></span><span></span><span></span></span><span class="label">Menu</span></button>
      <nav aria-label="Main" id="site-menu" class="nav-links-wrap" style="display:contents">
        <ul class="nav-links">{links}</ul>
        <div class="nav-cta"><a class="btn" href="{BOOK}">Book a free call</a></div>
      </nav>
    </div>
  </header>
'''


def cta_band(title_html, text):
    return f'''
  <section class="cta-band" aria-label="Book a call">
    <div class="wrap">
      <div>
        <h2>{title_html}</h2>
        <p>{text}</p>
      </div>
      <div class="btn-row">
        <a class="btn btn-light" href="{BOOK}">Book a free 15-minute call</a>
        <a class="btn-outline" style="border-color:#fff;color:#fff" href="{PHONE_HREF}">Call {PHONE}</a>
      </div>
    </div>
  </section>
'''


FOOTER = f'''
  <footer class="site-footer" role="contentinfo">
    <div class="wrap">
      <div class="footer-main">
        <div>
          <div class="footer-logo">
            {LOGO_FOOT}
            <div class="footer-wordmark"><div class="name">Wedderburn</div><div class="law">Law</div></div>
          </div>
          <p>Inclusive legacy planning for every generation, every family, every individual.</p>
          <p>Licensed in New York &amp; New Jersey. Video conferencing consultations available.</p>
        </div>
        <div>
          <p class="footer-col-title">Services</p>
          <ul class="footer-links">
            <li><a href="services.html#estate-planning">Estate Planning</a></li>
            <li><a href="services.html#elder-law">Elder Law</a></li>
            <li><a href="services.html#small-business">Small Business Planning</a></li>
            <li><a href="services.html#life-stages">Who We Serve</a></li>
          </ul>
        </div>
        <div>
          <p class="footer-col-title">Contact</p>
          <ul class="footer-links">
            <li><a href="{PHONE_HREF}">{PHONE}</a></li>
            <li><a href="mailto:{EMAIL}">{EMAIL}</a></li>
            <li><a href="{BOOK}">Book a free call →</a></li>
          </ul>
          <address style="margin-top:14px">576 Central Avenue, Third Floor<br>East Orange, NJ 07018</address>
        </div>
        <div>
          <p class="footer-col-title">More</p>
          <ul class="footer-links">
            <li><a href="about.html">About Kimberly</a></li>
            <li><a href="blog.html">Blog</a></li>
            <li><a href="privacy.html">Privacy Policy</a></li>
            <li><a href="admin/">Firm login</a></li>
          </ul>
        </div>
      </div>
      <div class="footer-bottom">
        <p class="footer-copy">&copy; 2026 Wedderburn Law LLC. All rights reserved.</p>
        <p class="footer-legal-heading">Attorney Advertising.</p>
        <p class="footer-legal">This website is maintained by Wedderburn Law for informational purposes and constitutes
          attorney advertising under applicable rules. The content is intended for viewers in New York and New Jersey and is not a
          solicitation in any jurisdiction where this website or its content fails to comply with applicable laws, rules,
          regulations, or ethical requirements.</p>
        <p class="footer-legal"><strong>No legal advice; no attorney-client relationship.</strong> The information on this website
          is general in nature and is not legal advice. Viewing this website, using information from it, or contacting Wedderburn Law
          through this website, email links, forms, chat, messaging, or any other method does not create an attorney-client
          relationship. An attorney-client relationship is formed only by a written engagement agreement signed by Wedderburn Law
          and the client, after any required conflict checks.</p>
      </div>
    </div>
  </footer>
'''


def page(fname, head_html, active, main_html, scripts=('js/main.js',)):
    tags = ''.join(f'\n  <script src="{s}"></script>' for s in scripts)
    html = head_html + header(active) + '\n  <main id="main">\n' + main_html + '\n  </main>\n' + FOOTER + tags + '\n</body>\n</html>\n'
    (ROOT / fname).write_text(html, encoding='utf-8')
    print('wrote', fname)


# ════════════════════════════════════════════════════════════════════
# HOME
# ════════════════════════════════════════════════════════════════════
home = f'''
  <section class="hero" aria-label="Introduction">
    <div class="hero-grid">
      <div class="hero-text">
        <p class="eyebrow">Legacy Planning for Modern Families</p>
        <h1>Inclusive Estate Planning Attorney Serving <em>New Jersey</em> &amp; New York</h1>
        <p class="lead">At Wedderburn Law, I help individuals and families in New Jersey and New York protect what matters most.
          Whether you're planning for your children, supporting aging parents, or building generational wealth, you deserve
          guidance that is clear, compassionate, and culturally aware.</p>
        <ul class="tag-list" aria-label="Communities we serve">
          <li>People of Color</li><li>Women</li><li>LGBTQ+ Families</li>
          <li>First-Gen Professionals</li><li>Entrepreneurs</li><li>Immigrant Communities</li>
        </ul>
        <div class="btn-row">
          <a class="btn" href="{BOOK}">Book a free 15-minute call</a>
          <a class="btn-outline" href="services.html">Explore services</a>
        </div>
        <p class="hero-call">Prefer to talk now? Call <a href="{PHONE_HREF}">{PHONE}</a></p>
      </div>
      <div class="hero-photo">
        <img src="images/hero-families.jpg" alt="A collage of diverse families — the communities Wedderburn Law is proud to serve" />
      </div>
    </div>
  </section>

  <section class="stats" aria-label="Firm overview">
    <ul class="wrap">
      <li><div class="num">3</div><div class="label">Practice Areas</div></li>
      <li><div class="num">5</div><div class="label">Life Stages Served</div></li>
      <li><div class="num">6+</div><div class="label">Communities Centered</div></li>
      <li><div class="num">1</div><div class="label">Attorney Dedicated to You</div></li>
    </ul>
  </section>

  <section class="section section-white" id="mission" aria-labelledby="mission-h">
    <div class="wrap split">
      <div>
        <p class="eyebrow">Our Mission</p>
        <h2 id="mission-h">Your legacy. <em>Drafted</em> with care.</h2>
      </div>
      <div>
        <p class="lead">Wedderburn Law is a compassionate, client-focused firm centered on providing inclusive estate planning for
          modern individuals and families. As a <strong>"Legacy Architect,"</strong> we specialize in serving the diverse needs of
          people of color, women, LGBTQ+ families, first-generation professionals, entrepreneurs, and multigenerational immigrant
          communities — ensuring that the fruits of their labor are protected and their wishes honored.</p>
        <div class="outcomes" role="list" aria-label="What we provide for each client">
          <div class="outcome" role="listitem"><div class="who">Young Adults</div><div class="what">Protection</div></div>
          <div class="outcome" role="listitem"><div class="who">Families</div><div class="what">Peace of Mind</div></div>
          <div class="outcome" role="listitem"><div class="who">Individuals</div><div class="what">Choice</div></div>
          <div class="outcome" role="listitem"><div class="who">Elders</div><div class="what">Dignity</div></div>
          <div class="outcome" role="listitem"><div class="who">Future Generations</div><div class="what">A Smoother Path</div></div>
        </div>
      </div>
    </div>
  </section>

  <section class="section" id="services" aria-labelledby="services-h">
    <div class="wrap">
      <div class="section-head-row">
        <div><p class="eyebrow">What We Do</p><h2 id="services-h">Practice Areas</h2></div>
        <a class="text-link" href="services.html">View all services →</a>
      </div>
      <div class="grid-3">
        <article class="card card-accent">
          <div class="num-badge">01</div>
          <h3>Estate Planning</h3>
          <p>Carefully structured to meet your family's individual needs. Every plan includes expertly drafted wills and trusts,
            ancillary documents for times of crisis, and plain-language explanations with diagrams. All packages include supervised
            execution and storage guidance so your documents are usable when it matters most.</p>
          <ul class="chip-list" aria-label="Estate planning services"><li>Wills &amp; Trusts</li><li>Powers of Attorney</li><li>Healthcare Proxy</li><li>Guardianship</li></ul>
          <a class="text-link" href="services.html#estate-planning">Learn more about Estate Planning →</a>
        </article>
        <article class="card card-accent">
          <div class="num-badge">02</div>
          <h3>Elder Law</h3>
          <p>Highly specialized services to ensure elders make choices that uphold their dignity, care, and the security they have
            worked their whole lives for — whether entering retirement or facing an immediate need for long-term care.</p>
          <ul class="chip-list" aria-label="Elder law services"><li>Irrevocable Trusts</li><li>Crisis Medicaid Planning</li><li>Advance Directives</li><li>Pour-Over Will</li></ul>
          <a class="text-link" href="services.html#elder-law">Learn more about Elder Law →</a>
        </article>
        <article class="card card-accent">
          <div class="num-badge">03</div>
          <h3>Small Business Planning</h3>
          <p>Thoughtful planning for solo practitioners, consultants, creatives, and family enterprises — protecting your business
            today and positioning it as a valuable, transferable part of your legacy for tomorrow.</p>
          <ul class="chip-list" aria-label="Small business planning services"><li>Business Trusts</li><li>Succession Planning</li><li>Powers of Attorney</li></ul>
          <a class="text-link" href="services.html#small-business">Learn more about Small Business Planning →</a>
        </article>
      </div>
    </div>
  </section>

  <section class="section section-pale" id="who-we-serve" aria-labelledby="serve-h">
    <div class="wrap">
      <div class="section-head">
        <p class="eyebrow">Who We Serve</p>
        <h2 id="serve-h">Who We Serve</h2>
        <p class="lead">I proudly support modern families of all kinds — young parents, first-generation professionals, LGBTQ+
          families, immigrant communities, caregivers, and elders seeking dignity and protection across New Jersey and New York.</p>
      </div>
      <div class="grid-5" role="list">
        <div class="stage" role="listitem"><h3>Young Adults</h3><p>Independence, early wealth-building, digital assets, and first major life decisions.</p></div>
        <div class="stage" role="listitem"><h3>Independent Adults</h3><p>Chosen family, nontraditional networks, charitable giving, and ensuring your wishes are honored without default assumptions.</p></div>
        <div class="stage" role="listitem"><h3>Growing Families</h3><p>Blended, chosen, LGBTQ+, single-parent — guardianship and protection for every family form.</p></div>
        <div class="stage" role="listitem"><h3>Midlife Adults</h3><p>Pre-retirement, adult children, business succession, and coordinating care for aging parents.</p></div>
        <div class="stage" role="listitem"><h3>Elders</h3><p>Long-term care, Medicaid strategy, and planning that preserves dignity and long-term security.</p></div>
      </div>
    </div>
  </section>

  <section class="section section-white" aria-labelledby="about-h">
    <div class="wrap split">
      <div>
        <p class="eyebrow">About Wedderburn Law</p>
        <h2 id="about-h">Your Legacy, <em>Protected With Care.</em></h2>
        <div class="btn-row" style="margin-top:28px"><a class="btn-outline" href="about.html">Meet Kimberly</a></div>
      </div>
      <div>
        <p class="quote">"Planning never makes the journey any less fun."</p>
        <p style="margin-top:20px">These were my mother's words — a mantra she carried from a sermon that stayed with her, and that she
          passed on to me. I didn't become an estate planning attorney for several decades after, but those lessons ring loudly as
          I serve my clients today.</p>
        <p class="lead" style="margin-top:20px"><strong>Estate planning is not just about death. It is about how you and your family will live — for generations to come.</strong></p>
        <p style="margin-top:16px">Clients at Wedderburn Law receive a comprehensive, individualized plan that provides the security to keep building, keep living, and stay prepared.</p>
      </div>
    </div>
  </section>

  <section class="section section-pale" id="contact" aria-labelledby="start-h">
    <div class="wrap">
      <div class="section-head">
        <p class="eyebrow">Start Here</p>
        <h2 id="start-h">Schedule a Consultation</h2>
        <p class="lead">Consultations are available via video conference to clients across New York and New Jersey. Choose whichever is easiest for you.</p>
      </div>
      <div class="start-grid">
        <div class="start-card primary">
          <h3>Book a free 15-minute call</h3>
          <p>Pick a day and time that suits you. We will call you at the number you give, get to know your situation, and explain
            the next step. You'll get a confirmation by email right away.</p>
          <a class="btn" href="{BOOK}">See open times</a>
          <div class="contact-lines">
            <span>Or call <a href="{PHONE_HREF}">{PHONE}</a></span>
            <span>Email <a href="mailto:{EMAIL}">{EMAIL}</a></span>
          </div>
        </div>
        <div class="start-card">
          <h3>Send us a message</h3>
          <p>Tell us what you're planning for and we'll get back to you within one business day.</p>
          <form class="form contact-form" novalidate>
            <label>Your name<input type="text" name="name" autocomplete="name" required /></label>
            <label>Email address<input type="email" name="email" autocomplete="email" inputmode="email" required /></label>
            <label>Phone number <span class="opt">(optional)</span><input type="tel" name="phone" autocomplete="tel" inputmode="tel" /></label>
            <label>What are you planning for?
              <select name="service">
                <option value="" selected>Choose one</option>
                <option value="estate-planning">Estate Planning</option>
                <option value="elder-law">Elder Law</option>
                <option value="small-business">Small Business Planning</option>
                <option value="unsure">Not sure yet</option>
              </select>
            </label>
            <div class="hp" aria-hidden="true"><label>Leave empty<input type="text" name="website" tabindex="-1" autocomplete="off" /></label></div>
            <p class="form-status" role="status" aria-live="polite"></p>
            <button type="submit" class="btn">Send message</button>
            <p class="form-note">Please don't include confidential details. Contacting us does not create an attorney-client relationship.</p>
          </form>
        </div>
      </div>
    </div>
  </section>
'''
page('index.html', head('Wedderburn Law | Inclusive Estate Planning · NY &amp; NJ',
     'Wedderburn Law provides inclusive estate planning, elder law, and Medicaid planning for New Jersey and New York families. Protect your legacy with a compassionate attorney.',
     '', 'Wedderburn Law — Inclusive Estate Planning',
     'Clear, compassionate estate planning and elder law for New Jersey and New York families. Protect your legacy with a plan built for your life, your values, and your future.'),
     'index.html', home)

# ════════════════════════════════════════════════════════════════════
# ABOUT
# ════════════════════════════════════════════════════════════════════
receive = [
    ('A plan to age with dignity', 'The legal framework to access long-term care without surrendering the assets you have worked a lifetime to build.'),
    ('Protection for minor children', 'A guardianship plan ensuring children are cared for by a trusted person and financially supported to maintain their quality of life.'),
    ('A secured business legacy', 'Your small business positioned as a valuable, transferable asset — a meaningful part of the legacy you pass down.'),
    ('Protected digital assets', 'Ensuring your digital assets are not lost — they can be accessed, used, and maintained by the people you choose.'),
    ('Plain-language clarity', 'Every legal document comes with plain-language explanations, visuals, digital storage guidance, supervised execution, and clear next steps.'),
]
about = f'''
  <section class="page-head" aria-label="About the attorney">
    <div class="wrap page-head-grid">
      <div>
        <p class="eyebrow">About the Attorney</p>
        <h1>Your Legacy <em>Architect.</em></h1>
        <p class="lead">Kimberly Wedderburn Henderson, Esq. is the principal attorney and founder of Wedderburn Law — an estate planning
          and elder law practice dedicated to securing legacies and protecting multigenerational families.</p>
        <dl class="facts">
          <div><dt>Education</dt><dd>Fordham University School of Law</dd></div>
          <div><dt>Licensed In</dt><dd>New York &amp; New Jersey</dd></div>
          <div><dt>Experience</dt><dd>Nearly 20 Years</dd></div>
          <div><dt>Background</dt><dd>Education &amp; Special Education Law</dd></div>
        </dl>
      </div>
      <figure>
        <div class="page-head-photo"><img src="images/kimberly-headshot-v2.jpg" alt="Kimberly Wedderburn Henderson, Esq., principal attorney and founder of Wedderburn Law, smiling in a navy blazer" /></div>
        <figcaption class="page-head-caption"><strong>Kimberly Wedderburn Henderson, Esq.</strong><br>Principal Attorney &amp; Founder · Licensed in NY &amp; NJ</figcaption>
      </figure>
    </div>
  </section>

  <section class="section section-white" aria-labelledby="story-h">
    <div class="wrap split">
      <aside>
        <p class="eyebrow">Kimberly is a</p>
        <ul class="identity">
          <li><strong>Daughter &amp; Sister</strong><span>Brooklyn-raised, Caribbean roots</span></li>
          <li><strong>Wife &amp; Mother</strong><span>Raising her family in Essex County, NJ</span></li>
          <li><strong>2nd Gen Immigrant</strong><span>Jamaican &amp; Barbadian heritage</span></li>
          <li><strong>First-Gen Professional</strong><span>Teacher turned Fordham-trained attorney</span></li>
          <li><strong>Business Owner</strong><span>Wife of a business owner</span></li>
          <li><strong>Legacy Architect</strong><span>Principal Attorney &amp; Founder</span></li>
        </ul>
      </aside>
      <div class="prose">
        <p class="eyebrow">Her Story</p>
        <h2 id="story-h">"Planning never makes the <em>journey</em> any less fun."</h2>
        <div style="margin-top:24px">
          <p>This was my mother's favorite quote when I was a child, and she still recites it to my children and nieces today. I remember
            hearing it most often during summer breaks. I'd wake up late with grand ideas of spontaneous trips to the beach or an amusement
            park, hoping she'd say yes and let the day unfold without a plan.</p>
          <p>She never did. She would smile, say "no, not today," offer a day in the future, and then recite her mantra.</p>
          <p>Through those moments, she taught me that planning ahead — preparing for the worst, hoping for the best, and starting early to
            make room for the unexpected — doesn't take away from the joy of the journey. It can actually enhance it.</p>
          <p>The lessons in her mantra ring loudly now, and they've become the foundation of how I support my clients today.</p>
        </div>
        <p class="quote" style="margin:32px 0">"I've witnessed the loss of property, wealth, security — and even family relationships — that comes from the lack of planning. That loss is preventable. That's why I built this firm."</p>
        <p>Kimberly Wedderburn Henderson is the youngest child and only daughter of Caribbean immigrants from Jamaica and Barbados. Born and
          raised in Brooklyn, she comes from a large extended family that started out all living in Brooklyn and has slowly migrated to New
          Jersey. She has been proud to call Essex County, NJ home since 2020, where she is raising her own family. She is a mother of two, a
          wife, a business owner, and a dear friend and sister to many first-generation professionals, parents, and individuals from all walks of life.</p>
        <p>Kimberly's professional career spans nearly 20 years, beginning as a New York City Special Education teacher. Her passion for
          teaching and guidance carried her to Fordham University School of Law, where she earned her J.D. and transitioned into special
          education law before ultimately founding Wedderburn Law. She is licensed to practice law in both New York and New Jersey.</p>
        <p>Personally, Kimberly has always been passionate about financial literacy, wealth-building, and the importance of collaboration and
          communication in multigenerational families. She understands what it is like to be in the sandwich generation, to witness family
          assets lost, and to have needs go unheard. A passion for serving her community — and a deep desire to help others avoid the losses
          that come without a plan — led to the birth of Wedderburn Law.</p>
      </div>
    </div>
  </section>

  <section class="section section-dark" aria-labelledby="vision-h">
    <div class="wrap split">
      <div>
        <p class="eyebrow">The Vision</p>
        <h2 id="vision-h">Estate Planning is Not Just About Death. It is about how you and your family will <em>Live</em> — for generations to come.</h2>
        <div style="margin-top:24px">
          <p>Clients at Wedderburn Law receive the legal framework to age with dignity, access the care they need in their later years without
            surrendering hard-earned assets, and secure a future for their minor children.</p>
          <p>Small businesses are positioned as valuable, transferable assets. Digital assets are protected and preserved. Every client leaves
            with an intentional plan — made long before a crisis — for how the legacy of their hard work will be passed down.</p>
          <p>Wedderburn Law also supports people already in crisis, providing the tools and strategies needed to access care and protect assets
            when the unexpected happens without a plan in place.</p>
        </div>
      </div>
      <div>
        <p class="eyebrow">What Every Client Receives</p>
        <ol class="receive">
          {''.join(f'<li><span class="n">0{i}</span><div><strong>{t}</strong><p>{d}</p></div></li>' for i, (t, d) in enumerate(receive, 1))}
        </ol>
      </div>
    </div>
  </section>

  <section class="section" aria-labelledby="serves-h">
    <div class="wrap">
      <div class="section-head"><p class="eyebrow">Who She Serves</p><h2 id="serves-h">Built intentionally for <em>our communities.</em></h2></div>
      <div class="grid-2">
        <article class="card"><h3>Immigrant Communities</h3><p>First, second, and third generation families navigating wealth-building in a new country — protecting what they have built and creating a foundation for the generations that follow.</p></article>
        <article class="card"><h3>Small Business Owners</h3><p>Solo practitioners, creatives, consultants, and family enterprises — your business is your legacy. Thoughtful planning ensures it is protected today and transferable tomorrow.</p></article>
        <article class="card"><h3>Young Families</h3><p>Blended, chosen, LGBTQ+, single-parent, and growing families in all forms — guardianship planning, protection for minor children, and a secure financial future for the people you love most.</p></article>
        <article class="card"><h3>People of Color</h3><p>Communities historically excluded from estate planning deserve access to the same powerful legal tools — and an attorney who understands their experience, their families, and what is at stake.</p></article>
      </div>
    </div>
  </section>
''' + cta_band("Ready to build your <em>family's legacy?</em>",
               "Schedule a consultation with Kimberly and take the first step toward clarity, protection, and a plan built around your family's unique story. Video conferencing available to clients across New York and New Jersey.")
page('about.html', head('About | Wedderburn Law',
     'Meet Kimberly Wedderburn Henderson, Esq. — founder of Wedderburn Law, estate planning and elder law attorney licensed in New York and New Jersey.',
     'about.html', 'About Kimberly Wedderburn Henderson, Esq. | Wedderburn Law',
     'A Legacy Architect dedicated to inclusive estate planning for immigrant communities, small business owners, young families, and people of color.'),
     'about.html', about)

# ════════════════════════════════════════════════════════════════════
# SERVICES
# ════════════════════════════════════════════════════════════════════
def service_block(sid, num, title_html, intro, items, note, dark=False):
    cls = 'section section-dark service-block' if dark else ('section section-white service-block' if num != '02' else 'section service-block')
    its = ''.join(f'<article class="service-item"><h3>{t}</h3><p>{d}</p></article>' for t, d in items)
    return f'''
  <section class="{cls}" id="{sid}" aria-labelledby="{sid}-h">
    <div class="wrap split">
      <div class="service-intro">
        <div class="num-badge">{num}</div>
        <h2 id="{sid}-h">{title_html}</h2>
        <p>{intro}</p>
        <div class="btn-row" style="margin-top:24px"><a class="{'btn btn-light' if dark else 'btn'}" href="{BOOK}">Book a free call</a></div>
      </div>
      <div class="service-list">
        {its}
        <div class="callout">{note}</div>
      </div>
    </div>
  </section>'''

life = [
    ('Young Adults', ['Healthcare Proxy', 'HIPAA Release', 'Digital Assets', 'Power of Attorney'], 'Planning for independence, early wealth-building, and first major life decisions. Young adults are often the most overlooked — and the most in need of basic protections.'),
    ('Independent Adults', ['Chosen Family', 'Charitable Giving', 'Pet Planning', 'Digital Privacy'], 'Adults who are not partnered, not married, or not parenting — including those with chosen family or nontraditional networks — often have the most urgent planning needs and the fewest default protections.'),
    ('Growing Families', ['Guardianship', 'Blended Families', 'LGBTQ+ Planning', 'Non-Bio Parents'], 'Families in all forms — blended, chosen, LGBTQ+, single-parent, co-parenting. Guardianship planning and protection for every child, regardless of family structure.'),
    ('Midlife Adults', ['Pre-Retirement', 'Business Succession', 'Second Marriages', 'Aging Parents'], 'Adults balancing caregiving for aging parents while planning for retirement. Often the most complex stage — with the most to protect and the most people depending on a plan.'),
    ('Elders', ['Long-Term Care', 'Medicaid Planning', 'Irrevocable Trusts', 'Advance Directives'], 'Planning that preserves dignity, autonomy, and long-term security. From proactive retirement planning to crisis Medicaid strategy — we meet elders wherever they are in the process.'),
    ('Entrepreneurs', ['Business Trusts', 'Succession Planning', 'Asset Protection', 'Legacy Transfer'], 'Solo practitioners, multigenerational business owners, and first-generation entrepreneurs building something that lasts. Your business deserves a plan as intentional as the work you put into building it.'),
]
steps = [
    ('Consultation', 'We begin by getting to know you — your family, your goals, your concerns, and your life. No templates. No assumptions.'),
    ('Custom Drafting', 'Every document is drafted specifically for you — your circumstances, your family structure, your assets, and your wishes.'),
    ('Plain-Language Review', 'We walk through every document together using plain-language summaries and visuals so you understand exactly what you are signing.'),
    ('Supervised Execution', 'We oversee the signing and notarization process, provide polished hard copies, digital storage guidance, and clear next steps.'),
]
services = f'''
  <section class="page-head" aria-label="Services">
    <div class="wrap">
      <p class="eyebrow">What We Do</p>
      <h1>Comprehensive. <em>Tailored.</em> Expertly drafted.</h1>
      <p class="lead">Wedderburn Law provides full-service estate planning, elder law, and small business planning — designed to meet the needs
        of every generation, every family, and every individual. Planning never makes the journey any less fun.</p>
      <nav class="jump" aria-label="Jump to a service">
        <a href="#estate-planning">Estate Planning</a><a href="#elder-law">Elder Law</a><a href="#small-business">Small Business</a><a href="#life-stages">Life Stages</a>
      </nav>
    </div>
  </section>
''' + service_block('estate-planning', '01', 'Estate <em>Planning</em>',
    "We offer comprehensive estate planning services carefully structured to meet your family's individual needs. Every plan includes expertly drafted documents, plain-language explanations and diagrams, supervised execution, and guidance on storage — so your documents are usable and accessible when the time comes.",
    [('Will', 'A legally binding document that directs how your assets are distributed, names guardians for minor children, and designates an executor to carry out your wishes. Every will we draft is tailored to your family structure, assets, and long-term goals — never a template.'),
     ('Trust', 'Trust instruments designed for your unique circumstances — whether you need to protect assets for minor children, plan for a blended family, provide for a loved one with special needs, or maintain privacy in the transfer of your estate. We explain every provision in plain language.'),
     ('Power of Attorney', 'Designating a trusted individual to manage your financial and legal affairs if you are unable to do so. A durable power of attorney ensures that your bills get paid, your accounts are managed, and your affairs are handled by someone you choose — not the court.'),
     ('Healthcare Proxy &amp; Advance Directive', 'Clear, legally binding instructions about your medical care and who will speak for you in the event of incapacity. These documents ensure your healthcare decisions are honored and your chosen decision-maker is empowered to act on your behalf.'),
     ('Guardianship Planning', 'Make the intentional choice now about who will care for your children if a crisis were to occur. Guardianship planning provides the peace of mind that your child will be physically cared for by a person you trust and financially supported to maintain their quality of life. Essential for anyone with minor children.')],
    '<strong>Every estate planning package includes:</strong> supervised execution, polished hard copies of all documents, plain-language written summaries and diagrams, digital storage guidance, and a clear plan for next steps. Even the simplest will package is delivered with the tools to make it usable.'
) + service_block('elder-law', '02', 'Elder <em>Law</em>',
    'Highly specialized services to ensure elders make choices that uphold their dignity, care, and the security they have worked their whole lives for. Whether you are just entering retirement or facing an immediate need for long-term care, we provide expert planning tools to support you through this stage in life.',
    [('Irrevocable Trust', 'Through careful legal guidance and well-crafted trust documents, we provide your family with the foundation needed to secure long-term care in the future without sacrificing the assets you have spent a lifetime building. Irrevocable trusts are a cornerstone of long-term Medicaid planning when done early.'),
     ('Crisis Medicaid Planning', 'When long-term care is needed now and a plan is not yet in place, strategic use of Medicaid annuities, spend-downs, and gifting can expedite Medicaid eligibility and preserve assets whenever possible. We support families navigating this process under pressure with clarity and expertise.'),
     ('Healthcare Proxy &amp; Advance Directives', 'Make choices about what happens to you and who calls the shots in the event of incapacitation. These documents are often the first and most important step in elder law planning — ensuring your medical wishes are honored and your chosen decision-maker is legally empowered to act.'),
     ('Pour-Over Will', 'A safeguard that ensures any assets not already titled in your trust are transferred into it upon your passing — so nothing falls outside your plan. Typically used alongside a trust as part of a comprehensive elder law strategy.')],
    '<strong>Planning early makes the biggest difference.</strong> The earlier long-term care planning begins, the more options are available to protect your assets and ensure Medicaid eligibility. We also support families who are already in crisis — providing the tools and strategies needed to act quickly and protect what remains.',
    dark=True
) + service_block('small-business', '03', 'Small Business <em>Planning</em>',
    'Closely held businesses — whether you are a solo practitioner, consultant, creative, or running a family enterprise — require thoughtful planning to ensure the business remains a source of stability today and a legacy for tomorrow. We use trusts, succession planning, and strategic documents to protect the security and longevity of your business while you focus on running it.',
    [('Business Trusts', 'Trusts can provide privacy and liability protection while helping structure ownership and the future transfer of your business. We work with you to determine whether a trust structure makes sense for your business and draft the documents to carry it out.'),
     ('Succession Planning', 'Plan for the future of your business so that it can become a meaningful part of your legacy. Whether you intend to pass it to a family member, a trusted employee, or wind it down on your own terms, a succession plan ensures the transition happens the way you intend.'),
     ('Business Power of Attorney', 'Ensure your business can keep running even when you are unable to run it. A business power of attorney designates a trusted individual to make financial and operational decisions on behalf of your business if you become incapacitated — protecting your clients, employees, and income.')],
    '<strong>Your business is your legacy.</strong> Too many closely held businesses are lost — to illness, to family conflict, to a lack of planning — when a clear succession plan could have preserved everything. We help entrepreneurs build businesses that outlast them.'
) + f'''
  <section class="section section-pale" aria-labelledby="how-h">
    <div class="wrap">
      <div class="section-head"><p class="eyebrow">How We Work</p><h2 id="how-h">Every plan begins with <em>listening.</em></h2></div>
      <ol class="steps">
        {''.join(f'<li class="step"><span class="n">{i}</span><h3>{t}</h3><p>{d}</p></li>' for i, (t, d) in enumerate(steps, 1))}
      </ol>
    </div>
  </section>

  <section class="section section-white" id="life-stages" aria-labelledby="life-h">
    <div class="wrap">
      <div class="section-head"><p class="eyebrow">Generational &amp; Life-Stage Guidance</p><h2 id="life-h">Because planning is not <em>one-size-fits-all.</em></h2></div>
      <div class="grid-3">
        {''.join(f'<article class="life-card"><h3>{t}</h3><ul class="chip-list">{"".join(f"<li>{c}</li>" for c in chips)}</ul><p>{d}</p></article>' for t, chips, d in life)}
      </div>
    </div>
  </section>
''' + cta_band("Ready to build a plan that <em>actually fits your life?</em>",
               'Schedule a consultation with Kimberly — available via video conference to clients across New York and New Jersey. Every consultation begins with listening.')
page('services.html', head('Services | Wedderburn Law',
     'Wedderburn Law services — estate planning, elder law, and small business planning. Comprehensive, individually tailored, expertly drafted. Licensed in New York and New Jersey.',
     'services.html', 'Services | Wedderburn Law',
     'Full-service estate planning, elder law, and small business planning — tailored to your family, your generation, and your goals.'),
     'services.html', services)

# ════════════════════════════════════════════════════════════════════
# BLOG
# ════════════════════════════════════════════════════════════════════
blog = f'''
  <section class="page-head" aria-label="Blog">
    <div class="wrap page-head-grid">
      <div>
        <p class="eyebrow">Wedderburn Law</p>
        <h1>Legacy Planning <em>Insights.</em></h1>
        <p class="lead">Practical guidance on estate planning, elder law, and building generational wealth — written for modern families in New Jersey and New York.</p>
      </div>
      <figure>
        <div class="page-head-photo"><img src="images/kimberly-at-desk.jpg" alt="Kimberly Wedderburn Henderson, Esq. at her desk — estate planning attorney in New Jersey and New York" /></div>
        <figcaption class="page-head-caption"><strong>Kimberly Wedderburn Henderson, Esq.</strong><br>Principal Attorney &amp; Founder · Licensed in NY &amp; NJ</figcaption>
      </figure>
    </div>
  </section>

  <section class="section tight" aria-labelledby="latest-h">
    <div class="wrap">
      <div class="section-head"><p class="eyebrow">Latest Posts</p><h2 id="latest-h">From the Legacy Architect.</h2></div>
      <article class="post-card">
        <p class="post-meta"><span class="cat">Estate Planning</span>May 11, 2026</p>
        <h3 style="font-size:clamp(26px,3vw,34px)">The One Gift Every Mother Deserves: A Plan That Protects Her and the People She Loves</h3>
        <p>Happy Mother's Day to all the mothers, grandmothers, aunties, bonus moms, double-mommy families, daughters caring for parents, and every
          woman who holds a family together with love, labor, and quiet strength. Mothers often carry the institutional knowledge of a family —
          but what happens if she cannot? This Mother's Day, the most meaningful gift may be a plan that protects her.</p>
        <a class="text-link" href="#full-post">Read the full post →</a>
      </article>
    </div>
  </section>

  <section class="section section-white" id="full-post" aria-labelledby="post-h">
    <article class="wrap article">
      <p class="post-meta"><span class="cat">Estate Planning</span>May 11, 2026</p>
      <h2 id="post-h" style="margin-top:10px;font-size:clamp(34px,4.2vw,48px)">The One Gift Every Mother Deserves: <em>A Plan That Protects Her and the People She Loves</em></h2>
      <p class="post-meta" style="margin-bottom:28px">By Kimberly Wedderburn Henderson, Esq. · May 11, 2026</p>
      <p>Happy Mother's Day to all the mothers, grandmothers, aunties, bonus moms, double-mommy families, daughters caring for parents, and every woman who holds a family together with love, labor, and quiet strength.</p>
      <p>Years ago, I saw a Mother's Day cartoon meme with something along the lines of: "Job Description: Mother. You work all year, including evenings and weekends. You get one vacation day, and technically you have to work that day too."</p>
      <p>It was funny, in a tragically accurate way — and I forwarded it to a few mom friends. But the sentiment behind it raises a deeper question: How are mothers and their loved ones cared for and protected when they cannot do so themselves?</p>
      <h2>The Invisible Architecture Mothers Build</h2>
      <p>Mothers often carry the institutional knowledge of a family. They know:</p>
      <ul><li>the school contacts</li><li>the medical history</li><li>the extracurricular schedule</li><li>the caregiving needs of aging parents</li><li>the financial rhythms of the household</li></ul>
      <p>And they do all of this while contributing essential income to the household — but at what cost?</p>
      <ul>
        <li>Mothers lose an estimated $295,000 in lifetime earnings due to unpaid caregiving responsibilities across generations (AARP, 2023).</li>
        <li>Women who take time out of the workforce for caregiving experience an average 15 percent reduction in lifetime earnings (U.S. Department of Labor, 2022).</li>
        <li>Nearly one in four caregivers is a millennial or Gen X mother caring for both young children and aging parents (Pew Research Center, 2023).</li>
      </ul>
      <p>These losses compound over time, affecting retirement security, long-term care options, and the financial stability of the entire family.</p>
      <h2>The Superwoman Illusion</h2>
      <p>The mother who remembers every appointment, manages every detail, and supports multiple generations looks unstoppable. And in many ways, she is.</p>
      <p class="callout" style="margin:22px 0">But if she becomes incapacitated, even temporarily, the question becomes: who steps into her role, and how can they begin to fill her void?</p>
      <p>No legal document can replace a mother. But the right plan can protect her, preserve her knowledge, and ensure her family is supported if the unexpected happens. This is where thoughtful estate planning becomes an act of care.</p>
      <h2>Essential Estate Planning Tools for Mothers</h2>
      <h3>1. Guardianship Planning and Letter of Intent</h3>
      <p>Parents can name a guardian in their will and set up a trust to ensure financial support for their children. The guardian cares for the child; the trust specifies what funds are available for childcare, managed by a responsible adult. However, legal documents don't fully capture daily routines and values — a Letter of Intent addresses this gap. It covers educational preferences, medical needs, cultural values, schedules, contacts, and expectations, providing continuity and encouraging mothers to share responsibilities.</p>
      <h3>2. Power of Attorney (POA)</h3>
      <p>A Power of Attorney allows a mother to appoint someone she trusts to manage financial and legal matters if she cannot do so herself. A well-drafted POA can ensure continuity in managing household finances, business interests, and personal affairs.</p>
      <h3>3. Health Care Proxy and Living Will</h3>
      <p>These documents allow a mother to designate a health care agent and outline her preferences for medical treatment. They reduce confusion during emergencies and help ensure that her wishes are respected.</p>
      <h3>4. Revocable Living Trust</h3>
      <p>A revocable living trust provides seamless management of assets during incapacity and efficient distribution after death. The mother can serve as her own trustee and appoint a successor trustee to step in if needed. Trusts are flexible and can be tailored to specific family structures — including blended families, single-parent households, and multigenerational caregiving arrangements.</p>
      <h3>5. Beneficiary Designations</h3>
      <p>Beneficiary designations on life insurance, retirement accounts, and other financial instruments should be reviewed regularly. These designations often override the terms of a will or trust, so alignment is essential. Common issues include:</p>
      <ul><li>ex-spouses still listed</li><li>parents listed instead of a current partner</li><li>minor children named outright</li></ul>
      <p>A beneficiary review ensures the plan works as intended.</p>
      <h2>A Mother's Day Gift That Actually Helps</h2>
      <p>Gifts are wonderful. Flowers are lovely. Brunch is appreciated.</p>
      <p>But the most meaningful support often comes from doing, not asking. Instead of saying "Let me know if you need anything," consider:</p>
      <ul><li>helping her schedule her estate planning consultation</li><li>taking a task off her plate</li><li>helping her gather documents</li><li>encouraging her to protect what she has built</li></ul>
      <p>Mothers take care of everyone else first. Sometimes the best gift is helping her take care of herself.</p>
      <p class="signoff">To every mother — new, seasoned, single, partnered, chosen, adoptive, grand, great-grand, and everything in between — thank you for the work you do that no one sees and the love you give that holds entire worlds together.</p>
      <p><strong>Happy Mother's Day 2026.</strong></p>
      <p class="signoff">When you are ready to protect the legacy you are building, Wedderburn Law is here to support you with warmth, clarity, and a plan that honors everything you pour into your family. — Kimberly Wedderburn Henderson, Esq.</p>
    </article>
  </section>
''' + cta_band("Ready to build your <em>family's legacy?</em>",
               "Schedule a consultation with Kimberly and take the first step toward clarity, protection, and a plan built around your family's unique story. Video conferencing available to clients across New York and New Jersey.")
page('blog.html', head('Blog | Wedderburn Law',
     'Estate planning insights, elder law guidance, and legacy planning tips from Kimberly Wedderburn Henderson, Esq. — serving New Jersey and New York families.',
     'blog.html', 'Blog | Wedderburn Law', 'Practical estate planning and elder law insights for modern families in New Jersey and New York.'),
     'blog.html', blog)

# ════════════════════════════════════════════════════════════════════
# PRIVACY
# ════════════════════════════════════════════════════════════════════
privacy = f'''
  <section class="page-head" aria-label="Privacy policy">
    <div class="wrap">
      <p class="eyebrow">Legal</p>
      <h1>Privacy <em>Policy.</em></h1>
      <p class="lead">Wedderburn Law LLC is committed to protecting your privacy and maintaining compliance with applicable attorney advertising rules in New York and New Jersey.</p>
      <p style="margin-top:22px;color:var(--gold-light);font-size:16px">Effective Date: May 11, 2026 · Wedderburn Law LLC</p>
    </div>
  </section>
  <section class="section section-white">
    <div class="wrap policy">
      <p class="callout"><strong>Important:</strong> Do not send confidential, time-sensitive, or privileged information through this website — including through contact forms, chat, messaging, or email links — unless and until Wedderburn Law LLC confirms in writing that an attorney-client relationship has been established. Unsolicited information sent before such confirmation may not be treated as confidential.</p>
      <h2>1. Attorney Advertising; Legal Compliance</h2>
      <p><strong>Attorney advertising notice.</strong> This website constitutes attorney advertising under applicable rules. The following notice applies to all pages of this website: "Attorney Advertising."</p>
      <p><strong>Jurisdiction and purpose.</strong> This website is maintained by Wedderburn Law LLC for informational purposes and constitutes attorney advertising under applicable rules. The content is intended for viewers in New York and New Jersey and is not a solicitation in any jurisdiction where this website or its content fails to comply with applicable laws, rules, regulations, or ethical requirements.</p>
      <h2>2. No Legal Advice; No Attorney-Client Relationship</h2>
      <p>The information on this website is general in nature and is not legal advice. Viewing this website, using information from it, or contacting Wedderburn Law LLC through this website, email links, forms, chat, messaging, or any other method does not create an attorney-client relationship.</p>
      <p>An attorney-client relationship is formed only by a written engagement agreement signed by Wedderburn Law LLC and the client, after any required conflict checks.</p>
      <h2>3. Accuracy; No Warranties; Limitation Regarding Reliance</h2>
      <p>While Wedderburn Law LLC endeavors to keep website content current, Wedderburn Law LLC makes no representation or warranty regarding the accuracy or completeness of any information on this website. All content is provided "as is," and Wedderburn Law LLC disclaims any implied warranties to the maximum extent permitted by law.</p>
      <p>Wedderburn Law LLC shall have no liability for errors or omissions in website content or for any business, legal, or other decisions made by any viewer in reliance on such content.</p>
      <h2>4. Electronic Communications; Confidentiality Warning</h2>
      <p class="callout">Do not send confidential information through this website — including through contact forms, chat, messaging, or email links — unless and until Wedderburn Law LLC confirms in writing that an attorney-client relationship has been established. Unsolicited information sent before such confirmation may not be treated as confidential.</p>
      <p style="margin-top:18px">Wedderburn Law LLC will not use website forms, messaging, or email functionality to send unsolicited spam where prohibited by applicable law, and will not use this website to conduct illegal or immoral activities under current applicable law.</p>
      <h2>5. Unsubscribe Requests</h2>
      <p>If this website permits subscription to newsletters, alerts, or marketing communications, Wedderburn Law LLC will respect recipients' privacy wishes and requests to unsubscribe, and will honor unsubscribe requests within a commercially reasonable time.</p>
      <h2>6. Privacy</h2>
      <p>Wedderburn Law LLC is committed to protecting your privacy. Information you submit through this website — including your name, email address, and phone number — is used solely to respond to your inquiry and to communicate with you about our services. We do not sell, rent, or share your personal information with third parties for marketing purposes.</p>
      <p>This website may collect certain information automatically, including your IP address, browser type, and pages visited, to improve the site experience. You may contact us at any time to request access to, correction of, or deletion of your personal information.</p>
      <h2>Questions? Contact Us.</h2>
      <p>If you have any questions about this policy, please contact us:</p>
      <div class="card" style="margin-top:16px">
        <p><strong>Wedderburn Law LLC</strong><br>576 Central Avenue, Third Floor<br>East Orange, NJ 07018</p>
        <p><a href="{PHONE_HREF}">{PHONE}</a><br><a href="mailto:{EMAIL}">{EMAIL}</a></p>
      </div>
    </div>
  </section>
''' + cta_band('Ready to protect <em>what matters most?</em>', 'Schedule a consultation with Kimberly. Video conferencing available to clients across New York and New Jersey.')
page('privacy.html', head('Privacy Policy | Wedderburn Law', 'Privacy Policy for Wedderburn Law — how we collect, use, and protect your information.',
     'privacy.html', robots='\n  <meta name="robots" content="noindex" />'), '', privacy)

# ════════════════════════════════════════════════════════════════════
# SCHEDULING PAGES
# ════════════════════════════════════════════════════════════════════
book = '''
  <section class="page-head" aria-label="Schedule">
    <div class="wrap">
      <p class="eyebrow" id="page-eyebrow">Schedule</p>
      <h1 id="page-title">Book a free <em>15-minute call.</em></h1>
      <p class="lead" id="page-subtitle">Pick a day and time that works for you. You will get a confirmation by email right away.</p>
    </div>
  </section>
  <section class="section" aria-label="Choose a time">
    <div class="wrap">
      <div id="bk-main-area" aria-live="polite"><p class="bk-status">Loading…</p></div>
      <p class="bk-help">Need help? Call <a href="tel:+12018980287">(201) 898-0287</a> and we'll book it for you.</p>
    </div>
  </section>
'''
page('book.html', head('Book a Free Call | Wedderburn Law',
     'Book a free 15-minute introduction call with Wedderburn Law — estate planning and elder law for New Jersey and New York families.',
     'book.html', extra_css='\n  <link rel="stylesheet" href="css/book.css" />').replace('<body>', '<body>'),
     'book.html', book, scripts=('js/main.js', 'js/book.js'))
# data-page attributes for the booking script
for f, key in (('book.html', 'book'),):
    p = ROOT / f
    p.write_text(p.read_text().replace('<body>', f'<body data-page="{key}">', 1))

manage = '''
  <section class="page-head" aria-label="Your appointment">
    <div class="wrap">
      <p class="eyebrow">Your appointment</p>
      <h1>Reschedule or <em>cancel.</em></h1>
    </div>
  </section>
  <section class="section" aria-label="Manage your appointment">
    <div class="wrap">
      <div id="bk-main-area" aria-live="polite"><p class="bk-status">Looking up your appointment…</p></div>
      <p class="bk-help">Questions? Call <a href="tel:+12018980287">(201) 898-0287</a>.</p>
    </div>
  </section>
'''
page('manage.html', head('Your Appointment | Wedderburn Law', 'Reschedule or cancel your appointment with Wedderburn Law.', 'manage.html',
     extra_css='\n  <link rel="stylesheet" href="css/book.css" />', robots='\n  <meta name="robots" content="noindex" />'),
     '', manage, scripts=('js/main.js', 'js/book.js'))
p = ROOT / 'manage.html'
p.write_text(p.read_text().replace('<body>', '<body data-page="manage">', 1))
