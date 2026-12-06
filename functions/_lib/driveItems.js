/* =====================================================================
   Shared helpers for the Drive API — row shaping + folder-tree walks.
   Every function here is scoped by owner_uid; callers must always pass
   the verified uid from firebaseAuth.js, never a client-supplied one.
   ===================================================================== */

export function genId() {
  return 'di_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

export function rowToItem(r) {
  return {
    id: r.id,
    type: r.type,
    name: r.name,
    mime: r.mime || null,
    size: r.size || 0,
    parentId: r.parent_id || null,
    starred: !!r.starred,
    trashed: !!r.trashed,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

/** Normalizes an incoming parent value: 'root' / '' / null / undefined -> null. */
export function normalizeParent(p) {
  if (p == null || p === 'root' || p === '') return null;
  return String(p);
}

/** Confirms `parentId` (already normalized) is either root (null) or a
 *  non-trashed folder owned by `ownerUid`. Returns true/false. */
export async function isValidParent(db, ownerUid, parentId) {
  if (parentId == null) return true;
  const { results } = await db.prepare(
    'SELECT type, trashed FROM drive_items WHERE id = ? AND owner_uid = ?'
  ).bind(parentId, ownerUid).all();
  const row = results && results[0];
  return !!row && row.type === 'folder' && !row.trashed;
}

/** BFS over the subtree rooted at `rootId` (exclusive). Returns every
 *  descendant row (folders + files) owned by `ownerUid`. Depth-limited
 *  as a defensive guard against any accidental cycle. */
export async function getDescendants(db, ownerUid, rootId) {
  const all = [];
  let frontier = [rootId];
  let depth = 0;
  while (frontier.length && depth < 64) {
    const placeholders = frontier.map(() => '?').join(',');
    const { results } = await db.prepare(
      `SELECT * FROM drive_items WHERE owner_uid = ? AND parent_id IN (${placeholders})`
    ).bind(ownerUid, ...frontier).all();
    if (!results || !results.length) break;
    all.push(...results);
    frontier = results.filter(r => r.type === 'folder').map(r => r.id);
    depth++;
  }
  return all;
}

/** Walks parent_id up to the root, returning [{id:null,name:'My Drive'}, ...ancestors, self]. */
export async function getBreadcrumb(db, ownerUid, itemId) {
  const crumb = [];
  let currentId = itemId;
  let depth = 0;
  while (currentId != null && depth < 64) {
    const { results } = await db.prepare(
      'SELECT id, name, parent_id FROM drive_items WHERE id = ? AND owner_uid = ?'
    ).bind(currentId, ownerUid).all();
    const row = results && results[0];
    if (!row) break;
    crumb.unshift({ id: row.id, name: row.name });
    currentId = row.parent_id;
    depth++;
  }
  crumb.unshift({ id: null, name: 'My Drive' });
  return crumb;
}
