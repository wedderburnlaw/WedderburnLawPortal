// GET /blog            → list of published posts
// GET /blog/<slug>     → one post
// (vercel.json sends those addresses here.) Pages are built on the server, so search engines
// and link previews see the full text. Posts come from the database; if it has none yet,
// the post that was on the old website is shown so the blog is never empty.
import { db } from './_lib/firebase.js';
import { toHtml, toPlain } from './_lib/markdown.js';
import { SEED_POSTS } from './_lib/seed-posts.js';
import { TOP, BOTTOM, CTA, TIMELINE_CSS, TIMELINE_JS } from './_lib/site-shell.js';

const SITE = 'https://wedderburnlaw.com';
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const longDate = (d) => new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', month: 'long', day: 'numeric', year: 'numeric' }).format(new Date(`${d}T12:00:00Z`));

export async function publishedPosts() {
  try {
    const snap = await db().collection('posts').get();
    if (snap.empty) return SEED_POSTS;
    return snap.docs.map((d) => d.data()).filter((p) => p.status === 'published' && p.slug)
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  } catch (err) {
    console.error('blog: database unavailable', err);
    return SEED_POSTS;
  }
}

function page(res, status, { title, desc, path, ogType = 'website', main, extraHead = '' }) {
  const html = TOP
    .replace('__TITLE__', esc(title))
    .replace(/__OGTITLE__/g, esc(title))
    .replace(/__DESC__/g, esc(desc))
    .replace(/https:\/\/wedderburnlaw\.com\/__URL__/g, `${SITE}${path}`)
    .replace('__OGTYPE__', ogType)
    .replace('</head>', `${extraHead}</head>`)
    + main + CTA + BOTTOM;
  res.status(status);
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', status === 200 ? 'public, s-maxage=60, stale-while-revalidate=600' : 'no-store');
  res.end(html);
}

const head = (eyebrow, h1, lead, photo = true) => `
  <section class="page-head" aria-label="Blog">
    <div class="wrap ${photo ? 'page-head-grid' : ''}">
      <div>
        <p class="eyebrow">${eyebrow}</p>
        <h1>${h1}</h1>
        ${lead ? `<p class="lead">${lead}</p>` : ''}
      </div>
      ${photo ? `<figure>
        <div class="page-head-photo"><img src="/images/kimberly-at-desk.jpg" alt="Kimberly Wedderburn Henderson, Esq. at her desk — estate planning attorney in New Jersey and New York" /></div>
        <figcaption class="page-head-caption"><strong>Kimberly Wedderburn Henderson, Esq.</strong><br>Principal Attorney &amp; Founder · Licensed in NY &amp; NJ</figcaption>
      </figure>` : ''}
    </div>
  </section>`;

function listPage(res, posts) {
  const cards = posts.map((p) => `
      <article class="post-card">
        <p class="post-meta"><span class="cat">${esc(p.category)}</span>${esc(longDate(p.date))}</p>
        <h3 class="post-title"><a href="/blog/${esc(p.slug)}">${esc(p.title)}</a></h3>
        <p>${esc(p.excerpt || toPlain(p.body))}</p>
        <a class="text-link" href="/blog/${esc(p.slug)}" aria-label="Read the full post: ${esc(p.title)}">Read the full post →</a>
      </article>`).join('');
  const main = head('Wedderburn Law', 'Legacy Planning <em>Insights.</em>',
    'Practical guidance on estate planning, elder law, and building generational wealth — written for modern families in New Jersey and New York.') + `
  <section class="section" aria-labelledby="latest-h">
    <div class="wrap">
      <div class="section-head"><p class="eyebrow">Latest Posts</p><h2 id="latest-h">From the Legacy Architect.</h2></div>
      <div class="post-list">${cards || '<p class="lead">New posts are on the way. Please check back soon.</p>'}</div>
    </div>
  </section>`;
  page(res, 200, {
    title: 'Blog | Wedderburn Law',
    desc: 'Estate planning insights, elder law guidance, and legacy planning tips from Kimberly Wedderburn Henderson, Esq. — serving New Jersey and New York families.',
    path: '/blog', main,
  });
}

// A line containing only [[timeline]] in a post shows the interactive lifetime timeline there.
const TIMELINE_TAG = /<p>\s*\[\[timeline\]\]\s*<\/p>/gi;

function postPage(res, p, others) {
  const desc = p.seoDescription || p.excerpt || toPlain(p.body, 160);
  const ld = { '@context': 'https://schema.org', '@type': 'BlogPosting', headline: p.title, datePublished: p.date, description: desc,
    author: { '@type': 'Person', name: p.author || 'Kimberly Wedderburn Henderson, Esq.' },
    publisher: { '@type': 'LegalService', name: 'Wedderburn Law LLC', url: SITE }, mainEntityOfPage: `${SITE}/blog/${p.slug}` };
  let bodyHtml = toHtml(p.body);
  TIMELINE_TAG.lastIndex = 0;
  const hasTimeline = TIMELINE_TAG.test(bodyHtml);
  if (hasTimeline) bodyHtml = bodyHtml.replace(TIMELINE_TAG, '<div data-wl-timeline></div>');
  const more = others.slice(0, 3).map((o) => `<li><a class="text-link" href="/blog/${esc(o.slug)}">${esc(o.title)}</a></li>`).join('');
  const main = `
  <section class="page-head" aria-label="Post">
    <div class="wrap">
      <p class="eyebrow"><a href="/blog" style="color:inherit">← All posts</a> · ${esc(p.category)}</p>
      <h1 class="post-h1">${esc(p.title)}</h1>
      <p class="lead">By ${esc(p.author || 'Kimberly Wedderburn Henderson, Esq.')} · ${esc(longDate(p.date))}</p>
    </div>
  </section>
  <section class="section section-white">
    <article class="wrap article">
      ${bodyHtml}
      ${more ? `<aside class="more-posts"><h2>More from the blog</h2><ul>${more}</ul></aside>` : ''}
    </article>
  </section>`;
  page(res, 200, {
    title: `${p.title} | Wedderburn Law`, desc, path: `/blog/${p.slug}`, ogType: 'article', main,
    extraHead: `  <script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>\n${hasTimeline ? TIMELINE_CSS + TIMELINE_JS : ''}`,
  });
}

export default async function handler(req, res) {
  const slug = String(req.query?.slug || '').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 80);
  const posts = await publishedPosts();
  if (!slug) return listPage(res, posts);
  const p = posts.find((x) => x.slug === slug);
  if (!p) {
    return page(res, 404, { title: 'Post not found | Wedderburn Law', desc: 'This post could not be found.', path: '/blog',
      main: head('Blog', 'We couldn’t find <em>that post.</em>', 'It may have moved. <a href="/blog" style="color:#fff;text-decoration:underline">See all posts</a>.', false) });
  }
  return postPage(res, p, posts.filter((x) => x.slug !== slug));
}
