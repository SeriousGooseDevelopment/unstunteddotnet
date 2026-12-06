/* =====================================================================
   POST /api/drive/upload?parent=<id|root>
   Body: raw file bytes, streamed straight into R2 (no buffering).
   Headers: Authorization: Bearer <token>, X-File-Name: <encodeURIComponent(name)>
   The browser sets Content-Type from the File's own .type automatically.
   ===================================================================== */

import { requireUser, json, unauthorized } from '../../_lib/firebaseAuth.js';
import { genId, rowToItem, normalizeParent, isValidParent } from '../../_lib/driveItems.js';
import { PLAN_LIMITS, getPlan, getUsage, GB, unlimited } from '../../_lib/plans.js';

export async function onRequestPost({ request, env }) {
  if (!env.DB) return json({ error: 'D1 binding (DB) not configured' }, 500);
  if (!env.DRIVE) return json({ error: 'R2 binding (DRIVE) not configured' }, 500);
  const user = await requireUser(request);
  if (!user) return unauthorized();

  const url = new URL(request.url);
  const parent = normalizeParent(url.searchParams.get('parent'));
  if (!(await isValidParent(env.DB, user.uid, parent))) {
    return json({ error: 'Destination folder not found' }, 400);
  }

  let name = '';
  try { name = decodeURIComponent(request.headers.get('X-File-Name') || '').trim().slice(0, 255); } catch (_) {}
  if (!name) return json({ error: 'Missing X-File-Name header' }, 400);
  if (!request.body) return json({ error: 'Empty request body' }, 400);

  // enforce the plan's storage limit (block once already at/over the cap)
  const plan = await getPlan(env, user.uid);
  const lim = PLAN_LIMITS[plan] || PLAN_LIMITS.free;
  if (!unlimited(lim.storageGB)) {
    const usage = await getUsage(env, user.uid);
    if (usage.storageBytes >= lim.storageGB * GB) {
      return json({ error: 'limit', code: 'storage', plan,
        message: `You're out of storage on the ${lim.label} plan (${lim.storageGB} GB). Upgrade or free up space to upload more.` }, 402);
    }
  }

  const mime = request.headers.get('Content-Type') || 'application/octet-stream';
  const id = genId();
  const r2Key = user.uid + '/' + id;

  try {
    const obj = await env.DRIVE.put(r2Key, request.body, { httpMetadata: { contentType: mime } });
    const size = obj && typeof obj.size === 'number' ? obj.size : 0;
    const now = Date.now();
    await env.DB.prepare(
      `INSERT INTO drive_items (id, owner_uid, parent_id, type, name, mime, size, r2_key, starred, trashed, created_at, updated_at)
       VALUES (?, ?, ?, 'file', ?, ?, ?, ?, 0, 0, ?, ?)`
    ).bind(id, user.uid, parent, name, mime, size, r2Key, now, now).run();
    const { results } = await env.DB.prepare('SELECT * FROM drive_items WHERE id = ?').bind(id).all();
    return json({ item: rowToItem(results[0]) }, 201);
  } catch (e) {
    try { await env.DRIVE.delete(r2Key); } catch (_) {}
    return json({ error: String(e && e.message || e) }, 500);
  }
}
