/* =====================================================================
   /api/drive/items   (D1-backed metadata + R2-backed blobs, per-user)
   GET  -> list a folder's children, or search / starred / trash views
   POST -> create a folder { name, parent }
   Every query is scoped to the verified Firebase uid — a user can only
   ever see or touch rows where owner_uid = their own uid.
   ===================================================================== */

import { requireUser, json, unauthorized } from '../../_lib/firebaseAuth.js';
import { genId, rowToItem, normalizeParent, isValidParent, getBreadcrumb } from '../../_lib/driveItems.js';

export async function onRequestGet({ request, env }) {
  if (!env.DB) return json({ error: 'D1 binding (DB) not configured' }, 500);
  const user = await requireUser(request);
  if (!user) return unauthorized();

  const url = new URL(request.url);
  const q = (url.searchParams.get('q') || '').trim();
  const trashedView = url.searchParams.get('trashed') === '1';
  const starredView = url.searchParams.get('starred') === '1';

  try {
    if (trashedView) {
      const { results } = await env.DB.prepare(
        'SELECT * FROM drive_items WHERE owner_uid = ? AND trashed = 1 ORDER BY updated_at DESC'
      ).bind(user.uid).all();
      return json({ items: (results || []).map(rowToItem), view: 'trash' });
    }

    if (starredView) {
      const { results } = await env.DB.prepare(
        'SELECT * FROM drive_items WHERE owner_uid = ? AND starred = 1 AND trashed = 0 ORDER BY updated_at DESC'
      ).bind(user.uid).all();
      return json({ items: (results || []).map(rowToItem), view: 'starred' });
    }

    if (q) {
      const { results } = await env.DB.prepare(
        'SELECT * FROM drive_items WHERE owner_uid = ? AND trashed = 0 AND name LIKE ? ESCAPE \'\\\' ORDER BY updated_at DESC LIMIT 200'
      ).bind(user.uid, '%' + q.replace(/[\\%_]/g, c => '\\' + c) + '%').all();
      return json({ items: (results || []).map(rowToItem), view: 'search', q });
    }

    const parent = normalizeParent(url.searchParams.get('parent'));
    const { results } = await env.DB.prepare(
      `SELECT * FROM drive_items WHERE owner_uid = ? AND trashed = 0 AND parent_id IS ?
       ORDER BY type DESC, name COLLATE NOCASE ASC`
    ).bind(user.uid, parent).all();

    const breadcrumb = await getBreadcrumb(env.DB, user.uid, parent);
    return json({ items: (results || []).map(rowToItem), breadcrumb, view: 'folder', parentId: parent });
  } catch (e) {
    return json({ error: String(e && e.message || e) }, 500);
  }
}

export async function onRequestPost({ request, env }) {
  if (!env.DB) return json({ error: 'D1 binding (DB) not configured' }, 500);
  const user = await requireUser(request);
  if (!user) return unauthorized();

  let b;
  try { b = await request.json(); } catch (_) { return json({ error: 'Invalid JSON body' }, 400); }

  const name = (b.name || '').toString().trim().slice(0, 255);
  if (!name) return json({ error: 'Name is required' }, 400);

  const parent = normalizeParent(b.parent);
  if (!(await isValidParent(env.DB, user.uid, parent))) {
    return json({ error: 'Parent folder not found' }, 400);
  }

  const now = Date.now();
  const id = genId();
  try {
    await env.DB.prepare(
      `INSERT INTO drive_items (id, owner_uid, parent_id, type, name, mime, size, r2_key, starred, trashed, created_at, updated_at)
       VALUES (?, ?, ?, 'folder', ?, NULL, 0, NULL, 0, 0, ?, ?)`
    ).bind(id, user.uid, parent, name, now, now).run();
    const { results } = await env.DB.prepare('SELECT * FROM drive_items WHERE id = ?').bind(id).all();
    return json({ item: rowToItem(results[0]) }, 201);
  } catch (e) {
    return json({ error: String(e && e.message || e) }, 500);
  }
}
