/* =====================================================================
   /api/drive/items/:id
   PATCH  -> rename / move / star / trash / restore
   DELETE -> permanently delete (recursive for folders; removes R2 blobs)
   ===================================================================== */

import { requireUser, json, unauthorized } from '../../../_lib/firebaseAuth.js';
import { rowToItem, normalizeParent, isValidParent, getDescendants } from '../../../_lib/driveItems.js';

async function getOwnedRow(db, ownerUid, id) {
  const { results } = await db.prepare(
    'SELECT * FROM drive_items WHERE id = ? AND owner_uid = ?'
  ).bind(id, ownerUid).all();
  return (results && results[0]) || null;
}

export async function onRequestPatch({ request, params, env }) {
  if (!env.DB) return json({ error: 'D1 binding (DB) not configured' }, 500);
  const user = await requireUser(request);
  if (!user) return unauthorized();

  const row = await getOwnedRow(env.DB, user.uid, params.id);
  if (!row) return json({ error: 'Not found' }, 404);

  let b; try { b = await request.json(); } catch (_) { b = {}; }
  const now = Date.now();
  const sets = [], vals = [];

  if (typeof b.name === 'string') {
    const name = b.name.trim().slice(0, 255);
    if (!name) return json({ error: 'Name cannot be empty' }, 400);
    sets.push('name = ?'); vals.push(name);
  }

  if (b.parent !== undefined) {
    const parent = normalizeParent(b.parent);
    if (parent === row.id) return json({ error: 'A folder cannot be moved into itself' }, 400);
    if (!(await isValidParent(env.DB, user.uid, parent))) return json({ error: 'Destination folder not found' }, 400);
    if (row.type === 'folder' && parent != null) {
      const descendants = await getDescendants(env.DB, user.uid, row.id);
      if (descendants.some(d => d.id === parent)) {
        return json({ error: 'Cannot move a folder into its own subfolder' }, 400);
      }
    }
    sets.push('parent_id = ?'); vals.push(parent);
  }

  if (typeof b.starred === 'boolean') {
    sets.push('starred = ?'); vals.push(b.starred ? 1 : 0);
  }

  let trashCascadeIds = null;
  if (typeof b.trashed === 'boolean') {
    if (b.trashed) {
      sets.push('trashed = 1');
      if (row.type === 'folder') {
        const descendants = await getDescendants(env.DB, user.uid, row.id);
        trashCascadeIds = descendants.map(d => d.id);
      }
    } else {
      sets.push('trashed = 0');
      // Restoring out from under a still-trashed (or now-missing) parent
      // pops the item back to root, matching Drive's own restore behavior.
      if (row.parent_id != null) {
        const parentRow = await getOwnedRow(env.DB, user.uid, row.parent_id);
        if (!parentRow || parentRow.trashed) { sets.push('parent_id = NULL'); }
      }
    }
  }

  if (!sets.length) return json({ item: rowToItem(row) });

  sets.push('updated_at = ?'); vals.push(now);
  vals.push(row.id);

  try {
    await env.DB.prepare(`UPDATE drive_items SET ${sets.join(', ')} WHERE id = ?`).bind(...vals).run();
    if (trashCascadeIds && trashCascadeIds.length) {
      const placeholders = trashCascadeIds.map(() => '?').join(',');
      await env.DB.prepare(
        `UPDATE drive_items SET trashed = 1, updated_at = ? WHERE owner_uid = ? AND id IN (${placeholders})`
      ).bind(now, user.uid, ...trashCascadeIds).run();
    }
    const { results } = await env.DB.prepare('SELECT * FROM drive_items WHERE id = ?').bind(row.id).all();
    return json({ item: rowToItem(results[0]) });
  } catch (e) {
    return json({ error: String(e && e.message || e) }, 500);
  }
}

export async function onRequestDelete({ request, params, env }) {
  if (!env.DB) return json({ error: 'D1 binding (DB) not configured' }, 500);
  if (!env.DRIVE) return json({ error: 'R2 binding (DRIVE) not configured' }, 500);
  const user = await requireUser(request);
  if (!user) return unauthorized();

  const row = await getOwnedRow(env.DB, user.uid, params.id);
  if (!row) return json({ error: 'Not found' }, 404);

  try {
    const toDelete = [row];
    if (row.type === 'folder') {
      const descendants = await getDescendants(env.DB, user.uid, row.id);
      toDelete.push(...descendants);
    }

    const r2Keys = toDelete.filter(r => r.type === 'file' && r.r2_key).map(r => r.r2_key);
    await Promise.all(r2Keys.map(k => env.DRIVE.delete(k)));

    const ids = toDelete.map(r => r.id);
    const placeholders = ids.map(() => '?').join(',');
    await env.DB.prepare(
      `DELETE FROM drive_items WHERE owner_uid = ? AND id IN (${placeholders})`
    ).bind(user.uid, ...ids).run();

    return json({ ok: true, deleted: ids.length });
  } catch (e) {
    return json({ error: String(e && e.message || e) }, 500);
  }
}
