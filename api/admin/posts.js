// /api/admin/posts — the blog, managed from the dashboard (admin sign-in required).
// GET                                  → all posts, newest first (drafts included)
// POST { action: 'save', post }        → create or update. post: { id?, title, slug?, category, date, status, excerpt, seoDescription, body }
// POST { action: 'delete', id }
// POST { action: 'preview', body }     → { html } exactly as the website will show it
// POST { action: 'import-existing' }   → copy the post that was on the old website into the database
import { db, FieldValue, logActivity, requireAdmin } from '../_lib/firebase.js';
import { json, body as readBody, clean } from '../_lib/http.js';
import { toHtml, toPlain, slugify } from '../_lib/markdown.js';
import { SEED_POSTS } from '../_lib/seed-posts.js';

const col = () => db().collection('posts');
const longText = (v, max) => String(v ?? '').replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b-\u001f]/g, ' ').slice(0, max);
const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s);
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date());

export function shapePost(p) {
  return {
    title: clean(p.title, 200),
    slug: slugify(p.slug || p.title || ''),
    category: clean(p.category, 60) || 'Estate Planning',
    date: isDate(p.date) ? p.date : today(),
    status: p.status === 'published' ? 'published' : 'draft',
    excerpt: clean(p.excerpt, 400),
    seoDescription: clean(p.seoDescription, 300),
    author: clean(p.author, 120) || 'Kimberly Wedderburn Henderson, Esq.',
    body: longText(p.body, 60000),
  };
}

export default async function handler(req, res) {
  const admin = await requireAdmin(req);
  if (!admin) return json(res, 403, { error: 'Please sign in again.' });

  if (req.method === 'GET') {
    const snap = await col().get();
    const posts = snap.docs.map((d) => {
      const p = d.data();
      return { id: d.id, title: p.title, slug: p.slug, category: p.category, date: p.date, status: p.status, excerpt: p.excerpt, seoDescription: p.seoDescription, author: p.author, body: p.body };
    }).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    return json(res, 200, { posts, existingAvailable: SEED_POSTS.filter((s) => !posts.some((p) => p.slug === s.slug)).length });
  }
  if (req.method !== 'POST') return json(res, 405, { error: 'Method not allowed' });
  const b = readBody(req);

  if (b.action === 'preview') return json(res, 200, { html: toHtml(longText(b.body, 60000)) });

  if (b.action === 'save') {
    const post = shapePost(b.post || {});
    if (!post.title) return json(res, 400, { error: 'Please give the post a title.' });
    if (!post.slug) return json(res, 400, { error: 'Please give the post a web address (or a title with letters in it).' });
    if (post.status === 'published' && post.body.trim().length < 20) return json(res, 400, { error: 'The post needs some text before it can be published.' });
    if (!post.excerpt) post.excerpt = toPlain(post.body);
    const id = clean(b.post?.id, 100);
    const clash = await col().where('slug', '==', post.slug).limit(2).get();
    if (clash.docs.some((d) => d.id !== id)) return json(res, 409, { error: 'Another post already uses this web address. Please change it.' });
    let ref;
    if (id) {
      ref = col().doc(id);
      const old = await ref.get();
      if (!old.exists) return json(res, 404, { error: 'This post was deleted.' });
      await ref.update({ ...post, updatedAt: FieldValue.serverTimestamp(), updatedBy: admin, ...(post.status === 'published' && !old.data().publishedAt ? { publishedAt: FieldValue.serverTimestamp() } : {}) });
    } else {
      ref = col().doc();
      await ref.set({ ...post, createdAt: FieldValue.serverTimestamp(), createdBy: admin, updatedAt: FieldValue.serverTimestamp(), ...(post.status === 'published' ? { publishedAt: FieldValue.serverTimestamp() } : {}) });
    }
    await logActivity({ action: id ? 'post.updated' : 'post.created', by: admin, details: `${post.title} (${post.status})` });
    return json(res, 200, { ok: true, id: ref.id, slug: post.slug, status: post.status });
  }

  if (b.action === 'delete') {
    const ref = col().doc(clean(b.id, 100));
    const snap = await ref.get();
    if (!snap.exists) return json(res, 200, { ok: true });
    await ref.delete();
    await logActivity({ action: 'post.deleted', by: admin, details: snap.data().title || '' });
    return json(res, 200, { ok: true });
  }

  if (b.action === 'import-existing') {
    let added = 0;
    for (const s of SEED_POSTS) {
      const has = await col().where('slug', '==', s.slug).limit(1).get();
      if (!has.empty) continue;
      await col().doc().set({ ...shapePost(s), createdAt: FieldValue.serverTimestamp(), createdBy: admin, updatedAt: FieldValue.serverTimestamp(), publishedAt: FieldValue.serverTimestamp() });
      added++;
    }
    await logActivity({ action: 'post.imported', by: admin, details: `${added} existing post(s)` });
    return json(res, 200, { ok: true, added });
  }

  return json(res, 400, { error: 'Unknown action' });
}
